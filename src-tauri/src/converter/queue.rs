use std::collections::VecDeque;
use std::panic::AssertUnwindSafe;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use windows::Win32::Foundation::HWND;

use super::config::{self, Category, Config, OutputMode, Preset};
use super::convert::{self, Event, Job};
use super::import;
use super::sys::{self, Sound};

const STATE_EVENT: &str = "converter://state";
const THROTTLE: Duration = Duration::from_millis(100);
const TOAST_AFTER: f64 = 10.0;
const RECENT_MAX: usize = 8;

#[derive(Serialize, Clone, Copy, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Phase {
  Idle,
  Running,
  Done,
  Failed,
}

#[derive(Serialize, Clone)]
pub struct JobView {
  id: u64,
  name: String,
  target: String,
  index: usize,
  total: usize,
  fraction: Option<f32>,
  speed: Option<f32>,
  started_at: u64,
}

#[derive(Serialize, Clone)]
pub struct ResultView {
  outputs: Vec<String>,
  failed: Vec<String>,
  total: usize,
  message: String,
  error: Option<String>,
  seconds: f64,
}

#[derive(Serialize, Clone)]
pub struct ConverterState {
  phase: Phase,
  job: Option<JobView>,
  waiting: usize,
  result: Option<ResultView>,
  recent: Vec<String>,
  can_undo: bool,
}

struct Pending {
  id: u64,
  files: Vec<PathBuf>,
  preset: Preset,
}

struct Queue {
  pending: VecDeque<Pending>,
  cancel: Option<Arc<AtomicBool>>,
  recent: Vec<PathBuf>,
  last: Vec<PathBuf>,
  state: ConverterState,
  next_id: u64,
}

static QUEUE: Mutex<Queue> = Mutex::new(Queue {
  pending: VecDeque::new(),
  cancel: None,
  recent: Vec::new(),
  last: Vec::new(),
  state: ConverterState {
    phase: Phase::Idle,
    job: None,
    waiting: 0,
    result: None,
    recent: Vec::new(),
    can_undo: false,
  },
  next_id: 1,
});
static WAKE: Condvar = Condvar::new();

fn lock() -> MutexGuard<'static, Queue> {
  QUEUE.lock().unwrap_or_else(PoisonError::into_inner)
}

pub(crate) fn text(path: &Path) -> String {
  path.to_string_lossy().into_owned()
}

fn now_ms() -> u64 {
  SystemTime::now()
    .duration_since(UNIX_EPOCH)
    .map_or(0, |d| d.as_millis() as u64)
}

pub(crate) fn target(preset: &Preset) -> String {
  let format = preset.format.as_str();
  if preset.name.eq_ignore_ascii_case(format) {
    return preset.format.clone();
  }
  let special = matches!(format, "" | "nobg" | "merge" | "zip" | "extract" | "txt")
    || (format == "pdf" && preset.category == Category::Document)
    || !preset.op.is_empty()
    || preset.favicon;
  if special {
    preset.name.clone()
  } else {
    format!("{format} + {}", preset.name)
  }
}

pub(crate) fn owner(app: &AppHandle) -> HWND {
  app
    .get_webview_window(crate::island::window::LABEL)
    .or_else(|| app.get_webview_window("main"))
    .and_then(|w| w.hwnd().ok())
    .unwrap_or_default()
}

pub(crate) fn log_path() -> PathBuf {
  config::dir().join("last-error.txt")
}

fn update<T>(app: &AppHandle, change: impl FnOnce(&mut Queue) -> T) -> T {
  let mut guard = lock();
  let q = &mut *guard;
  let out = change(&mut *q);
  q.state.waiting = q.pending.len();
  q.state.recent = q.recent.iter().map(|p| text(p)).collect();
  q.state.can_undo = !q.last.is_empty();
  crate::island::window::set_wide(q.state.phase != Phase::Idle);
  let _ = app.emit(STATE_EVENT, q.state.clone());
  out
}

pub fn state() -> ConverterState {
  lock().state.clone()
}

pub fn start(app: &AppHandle, files: Vec<PathBuf>, preset: Preset) -> u64 {
  let id = update(app, |q| {
    let id = q.next_id;
    q.next_id += 1;
    q.pending.push_back(Pending { id, files, preset });
    id
  });
  WAKE.notify_one();
  id
}

pub fn cancel() {
  if let Some(flag) = &lock().cancel {
    flag.store(true, Ordering::Relaxed);
  }
}

pub fn shutdown() {
  lock().pending.clear();
  cancel();
  let until = Instant::now() + Duration::from_secs(2);
  while lock().cancel.is_some() && Instant::now() < until {
    std::thread::sleep(Duration::from_millis(50));
  }
}

pub fn dismiss(app: &AppHandle) {
  update(app, |q| {
    if matches!(q.state.phase, Phase::Done | Phase::Failed) {
      q.state.phase = Phase::Idle;
    }
    q.state.result = None;
  });
}

pub fn undo(app: &AppHandle) {
  let last = std::mem::take(&mut lock().last);
  sys::recycle(&last);
  update(app, |q| q.recent.retain(|r| !last.contains(r)));
}

pub fn spawn(app: AppHandle) {
  std::thread::spawn(move || loop {
    let mut q = lock();
    let pending = loop {
      if let Some(pending) = q.pending.pop_front() {
        break pending;
      }
      q = WAKE.wait(q).unwrap_or_else(PoisonError::into_inner);
    };
    drop(q);
    if std::panic::catch_unwind(AssertUnwindSafe(|| run(&app, pending))).is_err() {
      update(&app, |q| {
        q.cancel = None;
        q.state.phase = Phase::Idle;
        q.state.job = None;
      });
    }
  });
}

fn run(app: &AppHandle, pending: Pending) {
  let config = super::load_config(app);
  let flag = Arc::new(AtomicBool::new(false));
  let started = Instant::now();
  let first = pending.files.first().map(|f| convert::file_name(f)).unwrap_or_default();
  update(app, |q| {
    q.cancel = Some(flag.clone());
    q.state.phase = Phase::Running;
    q.state.job = Some(JobView {
      id: pending.id,
      name: first,
      target: target(&pending.preset),
      index: 0,
      total: pending.files.len(),
      fraction: None,
      speed: None,
      started_at: now_ms(),
    });
  });
  if config.sounds {
    sys::play(Sound::Start);
  }
  let out_dir = (config.output_mode == OutputMode::Folder && !config.output_folder.trim().is_empty())
    .then(|| PathBuf::from(config.output_folder.trim()))
    .or_else(|| {
      pending
        .files
        .iter()
        .any(|f| import::is_staged(f))
        .then(import::pictures_dir)
        .flatten()
    });
  let job = Job {
    files: pending.files,
    preset: pending.preset,
    out_dir,
    hardware: config.hardware_encoding,
    parallel: config.parallel_jobs as usize,
    replace_original: config.replace_original,
  };
  let _awake = sys::keep_awake();
  let mut shown: Option<Instant> = None;
  convert::run(job, &flag, &mut |event| match event {
    Event::Progress {
      index,
      total,
      fraction,
      name,
      speed,
    } => {
      if shown.is_some_and(|at| at.elapsed() < THROTTLE) {
        return;
      }
      shown = Some(Instant::now());
      update(app, |q| {
        if let Some(job) = q.state.job.as_mut() {
          job.index = index;
          job.total = total;
          job.fraction = fraction;
          job.name = name;
          job.speed = speed;
        }
      });
    }
    Event::Done { outputs, failed, total } => finish(app, &config, started, outputs, failed, total),
    Event::Failed(message) => {
      let failed: Vec<String> = message.lines().map(String::from).collect();
      let total = failed.len().max(1);
      finish(app, &config, started, Vec::new(), failed, total);
    }
    Event::Cancelled => update(app, |q| {
      q.cancel = None;
      q.state.phase = Phase::Idle;
      q.state.job = None;
    }),
  });
}

fn finish(
  app: &AppHandle,
  config: &Config,
  started: Instant,
  outputs: Vec<PathBuf>,
  failed: Vec<String>,
  total: usize,
) {
  let seconds = started.elapsed().as_secs_f64();
  let ok = !outputs.is_empty();
  if !failed.is_empty() {
    let _ = std::fs::create_dir_all(config::dir());
    let _ = std::fs::write(log_path(), failed.join("\n"));
  }
  let message = match (failed.len(), outputs.as_slice()) {
    (0 | 1, []) => "Failed".to_string(),
    (0, [one]) => format!("{} saved", convert::file_name(one)),
    (0, many) => format!("{} files saved", many.len()),
    (n, _) => format!("{} of {total} done, {n} failed", total.saturating_sub(n)),
  };
  let error = failed.first().cloned();
  if ok && config.copy_to_clipboard {
    sys::copy_files(owner(app), &outputs);
  }
  if config.sounds {
    sys::play(if ok { Sound::Done } else { Sound::Error });
  }
  if seconds >= TOAST_AFTER && crate::island::window::is_hidden(app) {
    sys::toast(&message, error.as_deref().unwrap_or(""));
  }
  update(app, |q| {
    if ok {
      for output in outputs.iter().rev() {
        q.recent.retain(|r| r != output);
        q.recent.insert(0, output.clone());
      }
      q.recent.truncate(RECENT_MAX);
      q.last = outputs.clone();
    }
    q.cancel = None;
    q.state.phase = if ok { Phase::Done } else { Phase::Failed };
    q.state.job = None;
    q.state.result = Some(ResultView {
      outputs: outputs.iter().map(|p| text(p)).collect(),
      failed,
      total,
      message,
      error,
      seconds,
    });
  });
}

#[cfg(test)]
mod tests {
  use super::target;
  use crate::converter::config::{Category, Preset};

  #[test]
  fn labels_conversions_edits_and_both() {
    let with = |format: &str, name: &str, category| Preset { format: format.into(), ..Preset::named(name, category) };
    assert_eq!(target(&Preset::convert_to("webm")), "webm");
    assert_eq!(target(&Preset::named("8 MB", Category::Video)), "8 MB");
    assert_eq!(target(&with("webm", "8 MB Mute", Category::Video)), "webm + 8 MB Mute");
    assert_eq!(target(&with("pdf", "Screen", Category::Document)), "Screen");
    assert_eq!(target(&with("nobg", "No background", Category::Image)), "No background");
    assert_eq!(target(&Preset { op: "thumb".into(), ..with("jpg", "Thumbnail", Category::Video) }), "Thumbnail");
  }
}
