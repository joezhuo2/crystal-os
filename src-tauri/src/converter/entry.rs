use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard, OnceLock, PoisonError};

use tauri::AppHandle;

use super::config::Config;
use super::{hook, sys};

pub(crate) const CONVERT_ARG: &str = "--convert";

static APP: OnceLock<AppHandle> = OnceLock::new();
static HELD: Mutex<Vec<PathBuf>> = Mutex::new(Vec::new());
static APPLY: Mutex<()> = Mutex::new(());

pub(crate) fn init(app: &AppHandle) {
  let _ = APP.set(app.clone());
}

pub(crate) fn serial() -> MutexGuard<'static, ()> {
  APPLY.lock().unwrap_or_else(PoisonError::into_inner)
}

pub(crate) fn app() -> Option<&'static AppHandle> {
  APP.get()
}

pub fn apply(config: &Config) {
  sys::apply(config);
  hook::start(config.presets.clone());
}

pub fn remove() {
  sys::remove_menu();
  hook::stop();
}

pub fn paths_from_args(args: &[String]) -> Vec<PathBuf> {
  args
    .iter()
    .skip_while(|arg| arg.as_str() != CONVERT_ARG)
    .skip(1)
    .map(PathBuf::from)
    .filter(|path| path.exists())
    .collect()
}

pub fn hold(paths: Vec<PathBuf>) {
  HELD.lock().unwrap_or_else(PoisonError::into_inner).extend(paths);
}

pub(crate) fn take_held() -> Vec<PathBuf> {
  std::mem::take(&mut *HELD.lock().unwrap_or_else(PoisonError::into_inner))
}

#[cfg(test)]
mod tests {
  use super::paths_from_args;

  #[test]
  fn takes_the_existing_paths_after_the_flag() {
    let dir = tempfile::tempdir().unwrap();
    let folder = dir.path().join("a b");
    std::fs::create_dir(&folder).unwrap();
    let file = folder.join("ü&%.mp4");
    std::fs::write(&file, b"x").unwrap();
    let path = file.to_string_lossy().into_owned();
    let args = ["app.exe".to_string(), "--convert".to_string(), path.clone()];
    assert_eq!(paths_from_args(&args), vec![file]);
    assert!(paths_from_args(&["app.exe".to_string(), path]).is_empty());
    let missing = folder.join("gone.mp4").to_string_lossy().into_owned();
    assert!(paths_from_args(&["app.exe".to_string(), "--convert".to_string(), missing]).is_empty());
  }
}
