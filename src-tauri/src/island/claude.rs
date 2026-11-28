use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
  collections::{BTreeMap, BTreeSet},
  fs,
  io::{Read, Write},
  net::{TcpListener, TcpStream},
  path::PathBuf,
  sync::{Mutex, OnceLock},
  time::{Duration, SystemTime, UNIX_EPOCH},
};

const ENDPOINT: &str = "http://127.0.0.1:47641/events";
const ADDRESS: &str = "127.0.0.1:47641";
const EVENTS: &[&str] = &[
  "SessionEnd",
  "UserPromptSubmit",
  "PreToolUse",
  "PostToolUse",
  "PostToolUseFailure",
  "PermissionRequest",
  "Notification",
  "SubagentStart",
  "SubagentStop",
  "Stop",
  "StopFailure",
  "Elicitation",
];
const FINISHED_TTL_MS: u64 = 30_000;
const STALE_TTL_MS: u64 = 2 * 60 * 60 * 1000;
const MAX_SESSIONS: usize = 100;
const MAX_BODY: usize = 65_536;

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IslandSubagent {
  pub id: String,
  pub name: String,
  pub task: String,
  pub state: String,
  pub tool: String,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IslandSession {
  pub id: String,
  pub cwd: String,
  pub project: String,
  pub title: String,
  pub status: String,
  pub activity: String,
  pub tool: String,
  pub agents: Vec<IslandSubagent>,
  pub updated_at: u64,
  pub last_prompt_at: u64,
  pub finished_at: Option<u64>,
  pub status_since: u64,
  pub working_ms: u64,
  pub waiting_ms: u64,
  pub context_pct: Option<f32>,
  pub error: Option<String>,
  pub tool_count: u32,
  pub files_edited: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IslandClaude {
  pub sessions: Vec<IslandSession>,
  pub hooks_installed: bool,
  pub error: Option<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct HookEvent {
  session_id: String,
  hook_event_name: String,
  #[serde(default)]
  cwd: String,
  #[serde(default)]
  tool_name: String,
  #[serde(default)]
  tool_input: Value,
  #[serde(default)]
  prompt: String,
  #[serde(default)]
  agent_id: String,
  #[serde(default)]
  agent_type: String,
  #[serde(default)]
  notification_type: String,
  #[serde(default)]
  error: Value,
  #[serde(default)]
  error_details: Value,
  #[serde(default)]
  is_interrupt: bool,
}

struct Tracked {
  session: IslandSession,
  pending_tasks: Vec<(String, String)>,
  files: BTreeSet<String>,
}

#[derive(Default)]
struct Activity {
  sessions: BTreeMap<String, Tracked>,
}

fn short(text: &str, max: usize) -> String {
  text.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(max).collect()
}

fn now() -> u64 {
  SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64
}

fn valid_session_id(id: &str) -> bool {
  !id.is_empty() && id.len() <= 128 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

fn error_text(event: &HookEvent) -> String {
  let text = |value: &Value| match value {
    Value::String(text) => short(text, 160),
    Value::Null => String::new(),
    other => short(&other.to_string(), 160),
  };
  match text(&event.error_details) {
    details if details.is_empty() => text(&event.error),
    details => details,
  }
}

impl Tracked {
  fn set_status(&mut self, status: &str, now: u64) {
    let s = &mut self.session;
    if s.status == status {
      return;
    }
    let elapsed = now.saturating_sub(s.status_since);
    match s.status.as_str() {
      "working" | "thinking" => s.working_ms += elapsed,
      "approval" => s.waiting_ms += elapsed,
      _ => {}
    }
    s.status = status.into();
    s.status_since = now;
  }

  fn clear_agents(&mut self) {
    self.session.agents.clear();
    self.pending_tasks.clear();
  }

  fn queue_task(&mut self, input: &Value) {
    let text = |key: &str| input.get(key).and_then(Value::as_str).map(|v| short(v, 90)).unwrap_or_default();
    let task = match text("description") {
      d if d.is_empty() => text("prompt"),
      d => d,
    };
    if self.pending_tasks.len() >= 32 {
      self.pending_tasks.remove(0);
    }
    self.pending_tasks.push((text("subagent_type"), task));
  }

  fn take_task(&mut self, kind: &str) -> String {
    let index = self.pending_tasks.iter().position(|(k, _)| k.is_empty() || kind.is_empty() || k == kind);
    index.map(|i| self.pending_tasks.remove(i).1).unwrap_or_default()
  }

  fn count_tool(&mut self, event: &HookEvent) {
    if event.tool_name.is_empty() {
      return;
    }
    self.session.tool_count = self.session.tool_count.saturating_add(1);
    if matches!(event.tool_name.as_str(), "Edit" | "Write" | "NotebookEdit") && self.files.len() < 200 {
      if let Some(path) = ["file_path", "notebook_path"]
        .iter()
        .find_map(|k| event.tool_input.get(*k).and_then(Value::as_str))
        .filter(|p| !p.is_empty() && p.len() <= 1024)
      {
        if self.files.insert(path.to_string()) {
          self.session.files_edited.push(path.to_string());
        }
      }
    }
  }

  fn track_agent(&mut self, event: &HookEvent) {
    if event.agent_id.is_empty() {
      return;
    }
    let (state, tool) = match event.hook_event_name.as_str() {
      "PreToolUse" => ("working", short(&event.tool_name, 80)),
      "PostToolUse" | "PostToolUseFailure" => ("thinking", String::new()),
      "PermissionRequest" => ("approval", short(&event.tool_name, 80)),
      _ => return,
    };
    if let Some(agent) = self.session.agents.iter_mut().find(|a| a.id == event.agent_id) {
      agent.state = state.into();
      agent.tool = tool;
    }
  }
}

impl Activity {
  fn apply(&mut self, event: HookEvent, now: u64) -> Result<(), String> {
    if !valid_session_id(&event.session_id) {
      return Err("Invalid session id".into());
    }
    let id = event.session_id.clone();
    let name = event.hook_event_name.as_str();
    if name == "SessionEnd" {
      if let Some(t) = self.sessions.get_mut(&id) {
        t.set_status("done", now);
        t.session.activity = "Session ended".into();
        t.session.finished_at = Some(now);
        t.session.tool.clear();
        t.clear_agents();
      }
      return Ok(());
    }
    if !self.sessions.contains_key(&id) && self.sessions.len() >= MAX_SESSIONS {
      if let Some(oldest) = self.sessions.values().min_by_key(|t| t.session.updated_at).map(|t| t.session.id.clone()) {
        self.sessions.remove(&oldest);
      }
    }
    let t = self.sessions.entry(id.clone()).or_insert_with(|| Tracked {
      session: IslandSession {
        project: event.cwd.trim_end_matches(['/', '\\']).rsplit(['/', '\\']).next().filter(|p| !p.is_empty()).unwrap_or("Claude").into(),
        cwd: event.cwd.clone(),
        title: "New conversation".into(),
        status: "working".into(),
        activity: "Getting ready".into(),
        id,
        updated_at: now,
        last_prompt_at: now,
        status_since: now,
        ..Default::default()
      },
      pending_tasks: Vec::new(),
      files: BTreeSet::new(),
    });
    t.session.updated_at = now;
    match name {
      "UserPromptSubmit" => {
        if t.session.title == "New conversation" {
          let title = short(&event.prompt, 90);
          if !title.is_empty() {
            t.session.title = title;
          }
        }
        t.session.last_prompt_at = now;
        t.set_status("thinking", now);
        t.session.finished_at = None;
        t.session.activity = "Thinking".into();
        t.session.error = None;
        t.session.tool.clear();
        t.clear_agents();
      }
      "PreToolUse" | "PostToolUse" => {
        t.set_status("working", now);
        t.session.finished_at = None;
        t.session.error = None;
        t.session.tool = short(&event.tool_name, 80);
        if name == "PreToolUse" {
          t.count_tool(&event);
          if matches!(event.tool_name.as_str(), "Agent" | "Task") {
            t.queue_task(&event.tool_input);
          }
        }
        let label = match event.tool_name.as_str() {
          "Read" | "Glob" | "Grep" => "Reading",
          "Edit" | "Write" | "NotebookEdit" => "Editing",
          "Bash" | "PowerShell" => "Running a command",
          "WebSearch" | "WebFetch" => "Researching",
          "Agent" | "Task" => "Delegating",
          _ => "Using a tool",
        };
        let detail = event.tool_input.get("description").and_then(Value::as_str).unwrap_or("");
        t.session.activity = if detail.is_empty() { label.into() } else { short(detail, 90) };
      }
      "PermissionRequest" | "Elicitation" => {
        t.set_status("approval", now);
        t.session.activity = "Waiting for your approval".into();
        t.session.tool = short(&event.tool_name, 80);
      }
      "Notification" if event.notification_type == "permission_prompt" => {
        t.set_status("approval", now);
        t.session.activity = "Waiting for your approval".into();
      }
      "SubagentStart" => {
        if !event.agent_id.is_empty() && !t.session.agents.iter().any(|a| a.id == event.agent_id) {
          let kind = short(&event.agent_type, 40);
          let task = t.take_task(&kind);
          t.session.agents.push(IslandSubagent {
            id: event.agent_id.clone(),
            name: if kind.is_empty() { "Agent".into() } else { kind },
            task,
            state: "starting".into(),
            tool: String::new(),
          });
        }
      }
      "SubagentStop" => t.session.agents.retain(|a| a.id != event.agent_id),
      "PostToolUseFailure" if event.is_interrupt => t.session.activity = "Interrupted".into(),
      "PostToolUseFailure" | "StopFailure" => {
        t.set_status("error", now);
        let tool = short(&event.tool_name, 80);
        t.session.activity = match (name, tool.is_empty()) {
          ("PostToolUseFailure", false) => format!("{tool} failed"),
          ("StopFailure", _) => "Claude stopped with an error".into(),
          _ => "Something needs attention".into(),
        };
        let detail = error_text(&event);
        t.session.error = Some(if detail.is_empty() { "No error details were reported".into() } else { detail });
        if name == "StopFailure" {
          t.session.finished_at = Some(now);
          t.clear_agents();
          t.session.tool.clear();
        }
      }
      "Stop" => {
        t.set_status("done", now);
        t.session.activity = "Finished".into();
        t.session.finished_at = Some(now);
        t.clear_agents();
        t.session.tool.clear();
      }
      _ => {}
    }
    t.track_agent(&event);
    Ok(())
  }

  fn visible(&mut self, now: u64) -> Vec<IslandSession> {
    self.sessions.retain(|_, t| match t.session.finished_at {
      Some(at) => now.saturating_sub(at) < FINISHED_TTL_MS,
      None => now.saturating_sub(t.session.updated_at) < STALE_TTL_MS,
    });
    let mut sessions: Vec<_> = self.sessions.values().map(|t| t.session.clone()).collect();
    sessions.sort_by_key(|s| (s.status != "approval", std::cmp::Reverse(s.updated_at)));
    sessions
  }
}

struct Shared {
  activity: Activity,
  listening: bool,
}

fn shared() -> &'static Mutex<Shared> {
  static SHARED: OnceLock<Mutex<Shared>> = OnceLock::new();
  SHARED.get_or_init(|| Mutex::new(Shared { activity: Activity::default(), listening: false }))
}

fn config_dir() -> PathBuf {
  std::env::var_os("CLAUDE_CONFIG_DIR").map(PathBuf::from).unwrap_or_else(|| {
    PathBuf::from(std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME")).unwrap_or_default()).join(".claude")
  })
}

fn token_in(dir: &std::path::Path) -> Result<String, String> {
  fs::create_dir_all(dir).map_err(|e| e.to_string())?;
  let path = dir.join("crystal-os-island-token");
  if let Ok(existing) = fs::read_to_string(&path) {
    let existing = existing.trim().to_string();
    if !existing.is_empty() && existing.chars().all(|c| c.is_ascii_hexdigit() || c == '-') {
      return Ok(existing);
    }
  }
  let token = uuid::Uuid::new_v4().to_string();
  fs::write(&path, &token).map_err(|e| e.to_string())?;
  Ok(token)
}

fn is_our_handler(hook: &Value) -> bool {
  hook.get("url").and_then(Value::as_str) == Some(ENDPOINT)
}

fn is_ours(group: &Value) -> bool {
  group.get("hooks").and_then(Value::as_array).is_some_and(|h| h.iter().any(is_our_handler))
}

fn merge_hooks(settings: &mut Value, token: &str, install: bool) -> Result<(), String> {
  let root = settings.as_object_mut().ok_or("Claude settings must be a JSON object")?;
  if !install && !root.contains_key("hooks") {
    return Ok(());
  }
  let hooks = root.entry("hooks").or_insert_with(|| json!({})).as_object_mut().ok_or("Claude hooks must be an object")?;
  for event in EVENTS {
    if !install && !hooks.contains_key(*event) {
      continue;
    }
    let groups = hooks.entry(*event).or_insert_with(|| json!([])).as_array_mut().ok_or("Hook event must be an array")?;
    let had_ours = groups.iter().any(is_ours);
    for group in groups.iter_mut().filter(|g| is_ours(g)) {
      if let Some(handlers) = group.get_mut("hooks").and_then(Value::as_array_mut) {
        handlers.retain(|h| !is_our_handler(h));
      }
    }
    groups.retain(|g| g.get("hooks").and_then(Value::as_array).is_none_or(|v| !v.is_empty()));
    if install {
      groups.push(json!({"hooks":[{
        "type":"http", "url":ENDPOINT, "timeout":1,
        "headers":{"Authorization":format!("Bearer {token}")}
      }]}));
    } else if had_ours && groups.is_empty() {
      hooks.remove(*event);
    }
  }
  if !install && hooks.is_empty() {
    root.remove("hooks");
  }
  Ok(())
}

fn read_settings(dir: &std::path::Path) -> Result<Value, String> {
  let path = dir.join("settings.json");
  if !path.exists() {
    return Ok(json!({}));
  }
  let contents = fs::read_to_string(&path).map_err(|e| e.to_string())?;
  serde_json::from_str(&contents).map_err(|e| format!("Claude settings were left unchanged: {e}"))
}

fn installed_in(dir: &std::path::Path) -> bool {
  read_settings(dir)
    .ok()
    .and_then(|v| v.get("hooks").and_then(Value::as_object).map(|m| m.values().any(|g| g.as_array().is_some_and(|g| g.iter().any(is_ours)))))
    .unwrap_or(false)
}

fn configure_in(dir: &std::path::Path, install: bool) -> Result<(), String> {
  let mut settings = read_settings(dir)?;
  let token = if install { token_in(dir)? } else { String::new() };
  merge_hooks(&mut settings, &token, install)?;
  fs::create_dir_all(dir).map_err(|e| e.to_string())?;
  let staging = dir.join("settings.crystal-os.tmp");
  fs::write(&staging, serde_json::to_string_pretty(&settings).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
  fs::rename(&staging, dir.join("settings.json")).map_err(|e| {
    let _ = fs::remove_file(&staging);
    e.to_string()
  })
}

fn respond(stream: &mut TcpStream, status: u16) {
  let text = match status {
    200 => "OK",
    400 => "Bad Request",
    403 => "Forbidden",
    404 => "Not Found",
    _ => "Payload Too Large",
  };
  let _ = write!(stream, "HTTP/1.1 {status} {text}\r\nContent-Type: application/json\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{{}}");
}

fn handle(stream: &mut TcpStream, expected: &str) {
  let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
  let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
  let mut buf = Vec::new();
  let mut chunk = [0u8; 4096];
  let head_end = loop {
    if let Some(i) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
      break i;
    }
    if buf.len() > MAX_BODY {
      return respond(stream, 413);
    }
    match stream.read(&mut chunk) {
      Ok(0) | Err(_) => return,
      Ok(n) => buf.extend_from_slice(&chunk[..n]),
    }
  };
  let head = String::from_utf8_lossy(&buf[..head_end]).into_owned();
  let mut lines = head.lines();
  let request_line = lines.next().unwrap_or("");
  let header = |name: &str| {
    lines.clone().find_map(|l| {
      let (k, v) = l.split_once(':')?;
      k.trim().eq_ignore_ascii_case(name).then(|| v.trim().to_string())
    })
  };
  if header("Authorization").as_deref() != Some(expected) || header("Origin").is_some() {
    return respond(stream, 403);
  }
  if request_line != "POST /events HTTP/1.1" && request_line != "POST /events HTTP/1.0" {
    return respond(stream, 404);
  }
  let length: usize = match header("Content-Length").and_then(|v| v.parse().ok()) {
    Some(n) if n <= MAX_BODY => n,
    Some(_) => return respond(stream, 413),
    None => return respond(stream, 400),
  };
  let mut body = buf[head_end + 4..].to_vec();
  while body.len() < length {
    match stream.read(&mut chunk) {
      Ok(0) | Err(_) => return respond(stream, 400),
      Ok(n) => body.extend_from_slice(&chunk[..n]),
    }
  }
  body.truncate(length);
  let status = match serde_json::from_slice::<HookEvent>(&body) {
    Ok(event) if EVENTS.contains(&event.hook_event_name.as_str()) => match shared().lock() {
      Ok(mut s) => match s.activity.apply(event, now()) {
        Ok(()) => 200,
        Err(_) => 400,
      },
      Err(_) => 400,
    },
    _ => 400,
  };
  respond(stream, status);
}

fn start_listener() -> Result<(), String> {
  let token = token_in(&config_dir())?;
  let listener = TcpListener::bind(ADDRESS).map_err(|e| format!("Claude activity listener could not bind: {e}"))?;
  let expected = format!("Bearer {token}");
  std::thread::spawn(move || {
    for stream in listener.incoming().flatten() {
      let mut stream = stream;
      handle(&mut stream, &expected);
    }
  });
  Ok(())
}

#[tauri::command]
pub async fn island_claude() -> IslandClaude {
  let mut error = None;
  let sessions = {
    let Ok(mut s) = shared().lock() else {
      return IslandClaude { error: Some("Claude activity state is unavailable".into()), ..Default::default() };
    };
    if !s.listening {
      match start_listener() {
        Ok(()) => s.listening = true,
        Err(e) => error = Some(e),
      }
    }
    s.activity.visible(now())
  };
  IslandClaude { sessions, hooks_installed: installed_in(&config_dir()), error }
}

#[tauri::command]
pub async fn island_claude_hooks(install: bool) -> Result<(), String> {
  configure_in(&config_dir(), install)
}

#[cfg(test)]
mod tests {
  use super::*;

  fn event(name: &str) -> HookEvent {
    HookEvent { session_id: "s-1".into(), hook_event_name: name.into(), cwd: "C:\\work\\proj".into(), ..Default::default() }
  }

  #[test]
  fn install_is_idempotent_and_remove_preserves_unrelated_settings() {
    let dir = tempfile::tempdir().unwrap();
    let original = json!({"theme":"dark","hooks":{"Stop":[{"hooks":[{"type":"command","command":"echo hi"}]}],"Other":[]}});
    fs::write(dir.path().join("settings.json"), serde_json::to_string(&original).unwrap()).unwrap();
    configure_in(dir.path(), true).unwrap();
    configure_in(dir.path(), true).unwrap();
    let settings = read_settings(dir.path()).unwrap();
    assert!(installed_in(dir.path()));
    assert_eq!(settings["theme"], "dark");
    assert_eq!(settings["hooks"]["Stop"].as_array().unwrap().len(), 2);
    assert_eq!(settings["hooks"]["PreToolUse"].as_array().unwrap().len(), 1);
    assert_eq!(settings["hooks"]["Stop"][0]["hooks"][0]["command"], "echo hi");
    configure_in(dir.path(), false).unwrap();
    configure_in(dir.path(), false).unwrap();
    assert!(!installed_in(dir.path()));
    assert_eq!(read_settings(dir.path()).unwrap(), original);
    assert!(!dir.path().join("settings.crystal-os.tmp").exists());
  }

  #[test]
  fn install_into_missing_file_and_remove_leaves_empty_object() {
    let dir = tempfile::tempdir().unwrap();
    configure_in(dir.path(), true).unwrap();
    assert!(installed_in(dir.path()));
    configure_in(dir.path(), false).unwrap();
    assert_eq!(read_settings(dir.path()).unwrap(), json!({}));
  }

  #[test]
  fn unparseable_settings_are_never_overwritten() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("settings.json");
    fs::write(&path, "{ not json").unwrap();
    assert!(configure_in(dir.path(), true).is_err());
    assert_eq!(fs::read_to_string(&path).unwrap(), "{ not json");
  }

  #[test]
  fn other_tools_hooks_are_left_alone() {
    let mut settings = json!({"hooks":{"Stop":[{"hooks":[{"type":"http","url":"http://127.0.0.1:47631/events"}]}]}});
    merge_hooks(&mut settings, "t", true).unwrap();
    merge_hooks(&mut settings, "t", false).unwrap();
    assert_eq!(settings["hooks"]["Stop"].as_array().unwrap().len(), 1);
  }

  #[test]
  fn events_map_to_statuses() {
    let mut a = Activity::default();
    let status = |a: &mut Activity, t| a.visible(t)[0].status.clone();
    let mut prompt = event("UserPromptSubmit");
    prompt.prompt = "Fix  the\nbug".into();
    a.apply(prompt, 1_000).unwrap();
    assert_eq!(status(&mut a, 1_000), "thinking");
    assert_eq!(a.visible(1_000)[0].title, "Fix the bug");
    assert_eq!(a.visible(1_000)[0].project, "proj");
    let mut tool = event("PreToolUse");
    tool.tool_name = "Edit".into();
    tool.tool_input = json!({"file_path":"a.rs"});
    a.apply(tool, 2_000).unwrap();
    let s = a.visible(2_000).remove(0);
    assert_eq!((s.status.as_str(), s.tool.as_str(), s.activity.as_str(), s.tool_count), ("working", "Edit", "Editing", 1));
    assert_eq!(s.files_edited, ["a.rs"]);
    a.apply(event("PermissionRequest"), 3_000).unwrap();
    assert_eq!(status(&mut a, 3_000), "approval");
    a.apply(event("PostToolUse"), 8_000).unwrap();
    assert_eq!(status(&mut a, 8_000), "working");
    let mut fail = event("PostToolUseFailure");
    fail.tool_name = "Bash".into();
    fail.error = json!("exit 1");
    a.apply(fail, 9_000).unwrap();
    let s = a.visible(9_000).remove(0);
    assert_eq!((s.status.as_str(), s.error.as_deref()), ("error", Some("exit 1")));
    a.apply(event("Stop"), 12_000).unwrap();
    let s = a.visible(12_000).remove(0);
    assert_eq!((s.status.as_str(), s.finished_at), ("done", Some(12_000)));
    assert_eq!((s.working_ms, s.waiting_ms), (3_000, 5_000));
    assert!(a.visible(12_000 + FINISHED_TTL_MS).is_empty());
  }

  #[test]
  fn interrupt_is_not_an_error_and_prompt_revives_finished_sessions() {
    let mut a = Activity::default();
    a.apply(event("Stop"), 100).unwrap();
    a.apply(event("UserPromptSubmit"), 200).unwrap();
    let mut interrupt = event("PostToolUseFailure");
    interrupt.is_interrupt = true;
    a.apply(interrupt, 300).unwrap();
    let s = a.visible(60_000).remove(0);
    assert_eq!(s.status, "thinking");
    assert!(s.finished_at.is_none() && s.error.is_none());
    assert!(a.apply(HookEvent { session_id: "../x".into(), ..event("Stop") }, 1).is_err());
  }

  #[test]
  fn subagents_follow_their_events() {
    let mut a = Activity::default();
    let mut delegate = event("PreToolUse");
    delegate.tool_name = "Agent".into();
    delegate.tool_input = json!({"description":"Audit it","subagent_type":"reviewer"});
    a.apply(delegate, 1).unwrap();
    let mut start = event("SubagentStart");
    start.agent_id = "a1".into();
    start.agent_type = "reviewer".into();
    a.apply(start.clone(), 2).unwrap();
    a.apply(start, 2).unwrap();
    let agent = a.visible(2)[0].agents[0].clone();
    assert_eq!((agent.name.as_str(), agent.task.as_str(), agent.state.as_str()), ("reviewer", "Audit it", "starting"));
    let mut ask = event("PermissionRequest");
    ask.agent_id = "a1".into();
    ask.tool_name = "Bash".into();
    a.apply(ask, 3).unwrap();
    assert_eq!(a.visible(3)[0].agents[0].state, "approval");
    let mut stop = event("SubagentStop");
    stop.agent_id = "a1".into();
    a.apply(stop, 4).unwrap();
    assert!(a.visible(4)[0].agents.is_empty());
  }
}
