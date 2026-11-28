use serde::Serialize;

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

#[tauri::command]
pub async fn island_claude() -> IslandClaude {
  IslandClaude::default()
}

#[tauri::command]
pub async fn island_claude_hooks(install: bool) -> Result<(), String> {
  let _ = install;
  Err("not implemented".into())
}
