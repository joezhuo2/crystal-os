use crate::config::write_whole;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

const KEEP_DAYS: usize = 60;
const AWAY_AFTER: i64 = 300;
const SAVE_EVERY: i64 = 120;

#[derive(Default, Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct Days(pub BTreeMap<String, BTreeMap<String, i64>>);

pub struct Clock {
  file: PathBuf,
  pub days: Days,
  now: Option<(String, i64)>,
  saved: i64,
  dirty: bool,
}

impl Clock {
  pub fn load(dir: &Path, at: i64) -> Clock {
    let file = dir.join("screen-time.json");
    let days = std::fs::read(&file).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
    Clock { file, days, now: None, saved: at, dirty: false }
  }

  pub fn front(&mut self, app: Option<String>, at: i64, day: &str, idle: i64) {
    self.settle(at, day, idle);
    self.now = app.map(|a| (a, at));
  }

  pub fn settle(&mut self, at: i64, day: &str, idle: i64) {
    let Some((app, since)) = &mut self.now else { return };
    let until = if idle >= AWAY_AFTER { at - idle } else { at };
    let spent = (until - *since).clamp(0, 86400);
    *since = at;
    if spent == 0 {
      return;
    }
    *self.days.0.entry(day.into()).or_default().entry(app.clone()).or_default() += spent;
    while self.days.0.len() > KEEP_DAYS {
      self.days.0.pop_first();
    }
    self.dirty = true;
    if at - self.saved >= SAVE_EVERY {
      self.save(at);
    }
  }

  pub fn save(&mut self, at: i64) {
    if self.dirty && write_whole(&self.file, &serde_json::to_vec(&self.days).unwrap_or_default()).is_ok() {
      self.dirty = false;
    }
    self.saved = at;
  }

  pub fn total(&self, day: &str) -> i64 {
    self.days.0.get(day).map(|d| d.values().sum()).unwrap_or(0)
  }

  pub fn top(&self, day: &str) -> Vec<(String, i64)> {
    let mut list: Vec<_> = self.days.0.get(day).into_iter().flatten().map(|(a, s)| (a.clone(), *s)).collect();
    list.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    list
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn counts_time_and_leaves_out_time_away() {
    let dir = tempfile::tempdir().unwrap();
    let mut c = Clock::load(dir.path(), 0);
    c.front(Some("code".into()), 0, "2026-12-25", 0);
    c.front(Some("web".into()), 100, "2026-12-25", 0);
    c.settle(1100, "2026-12-25", 600);
    c.front(None, 1200, "2026-12-26", 0);
    assert_eq!(c.top("2026-12-25"), [("web".to_string(), 400), ("code".to_string(), 100)]);
    assert_eq!(c.total("2026-12-26"), 100);
    c.save(1200);
    assert_eq!(Clock::load(dir.path(), 0).days, c.days);
  }

  #[test]
  fn a_damaged_file_starts_fresh() {
    let dir = tempfile::tempdir().unwrap();
    std::fs::write(dir.path().join("screen-time.json"), "{oops").unwrap();
    assert_eq!(Clock::load(dir.path(), 0).total("x"), 0);
  }
}
