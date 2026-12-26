use std::collections::HashMap;

#[derive(Clone, Copy, Debug)]
pub struct Feel {
  pub stiffness: f32,
  pub damping: f32,
}

pub const PANEL: Feel = Feel { stiffness: 260.0, damping: 26.0 };
pub const CLOSE: Feel = Feel { stiffness: 420.0, damping: 42.0 };
pub const QUICK: Feel = Feel { stiffness: 900.0, damping: 60.0 };
pub const SOFT: Feel = Feel { stiffness: 320.0, damping: 34.0 };
pub const BOUNCE: Feel = Feel { stiffness: 520.0, damping: 18.0 };

const STEP: f32 = 1.0 / 480.0;

#[derive(Clone, Copy, Debug)]
pub struct Spring {
  pub at: f32,
  speed: f32,
  pub to: f32,
  seen: u64,
}

impl Spring {
  pub fn rest(at: f32) -> Spring {
    Spring { at, speed: 0.0, to: at, seen: 0 }
  }

  pub fn settled(&self) -> bool {
    self.speed == 0.0 && self.at == self.to
  }

  pub fn step(&mut self, feel: Feel, dt: f32) {
    let mut left = dt.clamp(0.0, 0.05);
    while left > 0.0 {
      let h = left.min(STEP);
      self.speed += ((self.to - self.at) * feel.stiffness - self.speed * feel.damping) * h;
      self.at += self.speed * h;
      left -= h;
    }
    let near = (self.to.abs() * 1e-4).max(0.002);
    if (self.to - self.at).abs() < near && self.speed.abs() < near * 20.0 {
      self.at = self.to;
      self.speed = 0.0;
    }
  }
}

#[derive(Default)]
pub struct Anims {
  map: HashMap<String, Spring>,
  frame: u64,
  pub dt: f32,
  pub reduced: bool,
  pub calm: bool,
  pub pace: f32,
  pub busy: bool,
}

impl Anims {
  pub fn begin(&mut self, dt: f32) {
    self.frame += 1;
    self.dt = dt;
    self.busy = false;
  }

  pub fn end(&mut self) {
    let old = self.frame.saturating_sub(2);
    self.map.retain(|_, s| s.seen >= old);
  }

  pub fn go(&mut self, key: &str, to: f32, feel: Feel) -> f32 {
    self.go_from(key, to, to, feel)
  }

  pub fn go_from(&mut self, key: &str, start: f32, to: f32, feel: Feel) -> f32 {
    let frame = self.frame;
    if !self.map.contains_key(key) {
      self.map.insert(key.to_string(), Spring::rest(start));
    }
    let s = self.map.get_mut(key).unwrap();
    let repeat = s.seen == frame;
    s.seen = frame;
    s.to = to;
    if self.reduced {
      s.at = to;
      s.speed = 0.0;
      return to;
    }
    if !repeat {
      let feel = if self.calm { Feel { damping: feel.damping.max(2.0 * feel.stiffness.sqrt()), ..feel } } else { feel };
      s.step(feel, self.dt * self.pace.max(0.1));
    }
    if !s.settled() {
      self.busy = true;
    }
    s.at
  }

  pub fn jump(&mut self, key: &str, at: f32) {
    let frame = self.frame;
    self.map.insert(key.to_string(), Spring { seen: frame, ..Spring::rest(at) });
  }

  pub fn value(&self, key: &str) -> Option<f32> {
    self.map.get(key).map(|s| s.at)
  }

  pub fn forget(&mut self, prefix: &str) {
    self.map.retain(|k, _| !k.starts_with(prefix));
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  fn run(s: &mut Spring, feel: Feel, secs: f32) -> f32 {
    let mut peak = f32::MIN;
    for _ in 0..(secs * 60.0) as usize {
      s.step(feel, 1.0 / 60.0);
      peak = peak.max(s.at);
    }
    peak
  }

  #[test]
  fn springs_arrive_and_stop() {
    for feel in [PANEL, CLOSE, QUICK, SOFT, BOUNCE] {
      let mut s = Spring::rest(0.0);
      s.to = 300.0;
      run(&mut s, feel, 2.0);
      assert!(s.settled(), "{feel:?} {s:?}");
    }
  }

  #[test]
  fn closing_does_not_overshoot() {
    let mut s = Spring::rest(0.0);
    s.to = 100.0;
    assert!(run(&mut s, CLOSE, 1.0) <= 100.2);
  }

  #[test]
  fn a_new_target_keeps_the_speed() {
    let mut s = Spring::rest(0.0);
    s.to = 100.0;
    run(&mut s, PANEL, 0.1);
    let before = s.at;
    s.to = 0.0;
    s.step(PANEL, 1.0 / 120.0);
    assert!(s.at > before);
  }

  #[test]
  fn reduced_motion_arrives_at_once_and_unused_keys_go() {
    let mut a = Anims { pace: 1.0, ..Default::default() };
    a.begin(0.016);
    a.go_from("x", 0.0, 1.0, SOFT);
    assert!(a.busy);
    a.reduced = true;
    a.begin(0.016);
    assert_eq!(a.go("x", 1.0, SOFT), 1.0);
    assert!(!a.busy);
    for _ in 0..4 {
      a.begin(0.016);
      a.end();
    }
    assert!(a.value("x").is_none());
  }
}
