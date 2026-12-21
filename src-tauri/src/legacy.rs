use std::fs;
use std::path::{Path, PathBuf};

const OLD_ID: &str = "com.crystalos.desktop";
const NEW_ID: &str = "com.luma.desktop";
const OLD_SLUG: &str = "crystal-os";
const OLD_NAME: &str = "Crystal OS";
const OLD_MENU_KEY: &str = r"Software\Classes\*\shell\CrystalOS.Convert";

fn env_dir(var: &str) -> Option<PathBuf> {
  std::env::var_os(var).filter(|v| !v.is_empty()).map(PathBuf::from)
}

fn move_dir(from: &Path, to: &Path) -> bool {
  if !from.exists() || to.exists() {
    return false;
  }
  match fs::rename(from, to) {
    Ok(()) => true,
    Err(err) => {
      eprintln!("[legacy] could not move {} to {}: {err}", from.display(), to.display());
      false
    }
  }
}

pub fn migrate(claude_dir: &Path) {
  let roaming = env_dir("APPDATA");
  let moved = roaming.as_ref().is_some_and(|base| move_dir(&base.join(OLD_ID), &base.join(NEW_ID)));
  if let Some(base) = env_dir("LOCALAPPDATA") {
    move_dir(&base.join(OLD_ID), &base.join(NEW_ID));
  }
  if let Some(base) = &roaming {
    move_dir(&base.join(OLD_SLUG), &base.join("luma"));
  }
  let token = claude_dir.join(format!("{OLD_SLUG}-island-token"));
  let new_token = claude_dir.join("luma-island-token");
  if token.exists() && !new_token.exists() {
    let _ = fs::rename(&token, &new_token);
  }
  if moved {
    remove_old_registry();
  }
}

#[cfg(windows)]
fn remove_old_registry() {
  use windows::core::HSTRING;
  use windows::Win32::System::Registry::{RegDeleteKeyValueW, RegDeleteTreeW, HKEY_CURRENT_USER};
  unsafe {
    let _ = RegDeleteTreeW(HKEY_CURRENT_USER, &HSTRING::from(OLD_MENU_KEY));
    let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(r"Software\Microsoft\Windows\CurrentVersion\Run"), &HSTRING::from(OLD_NAME));
  }
}

#[cfg(not(windows))]
fn remove_old_registry() {
  let _ = (OLD_MENU_KEY, OLD_NAME);
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn moves_only_when_the_new_folder_is_missing() {
    let dir = tempfile::tempdir().unwrap();
    let (old, new) = (dir.path().join("old"), dir.path().join("new"));
    fs::create_dir(&old).unwrap();
    fs::write(old.join("a.txt"), "x").unwrap();
    assert!(move_dir(&old, &new));
    assert_eq!(fs::read_to_string(new.join("a.txt")).unwrap(), "x");
    fs::create_dir(&old).unwrap();
    assert!(!move_dir(&old, &new));
    assert!(old.exists());
  }
}
