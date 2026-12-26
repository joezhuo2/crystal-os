use super::stats::{self, Process, Stats};
use super::warnings::{self, Warning};
use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::time::Duration;
use windows::core::w;
use windows::Win32::System::Registry::{RegNotifyChangeKeyValue, RegOpenKeyExW, HKEY, HKEY_CURRENT_USER, KEY_NOTIFY, REG_NOTIFY_CHANGE_LAST_SET, REG_NOTIFY_CHANGE_NAME};

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Load {
  pub cpu: f32,
  pub ram: f32,
  pub down: u64,
  pub up: u64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Level {
  Off,
  Bar,
  Full,
}

pub enum Told {
  Load(Load),
  Full(Box<Stats>, Option<Vec<Process>>),
  Health(Vec<Warning>, Option<stats::Battery>, Vec<stats::Disk>),
}

const BAR_EVERY: Duration = Duration::from_secs(3);
const FULL_EVERY: Duration = Duration::from_millis(1500);
const HEALTH_EVERY: Duration = Duration::from_secs(300);

pub fn start(tell: impl Fn(Told) + Send + 'static) -> Sender<Level> {
  let (tx, rx) = channel();
  super::worker("load", move || {
    let mut level = Level::Off;
    let mut health = None::<std::time::Instant>;
    loop {
      match level {
        Level::Off => {}
        Level::Bar | Level::Full => {
          let s = stats::sample();
          tell(Told::Load(Load { cpu: s.cpu / 100.0, ram: s.ram / 100.0, down: s.net_down, up: s.net_up }));
          tell(Told::Full(Box::new(s), (level == Level::Full).then(stats::top_processes)));
        }
      }
      if health.is_none_or(|h| h.elapsed() >= HEALTH_EVERY) {
        health = Some(std::time::Instant::now());
        let light = Stats { disks: stats::disks(), battery: stats::battery(), ..Default::default() };
        tell(Told::Health(warnings::evaluate(&light, &[], &[]), light.battery, light.disks));
      }
      let wait = match level {
        Level::Off => HEALTH_EVERY,
        Level::Bar => BAR_EVERY,
        Level::Full => FULL_EVERY,
      };
      match rx.recv_timeout(wait) {
        Ok(l) => level = l,
        Err(RecvTimeoutError::Timeout) => {}
        Err(RecvTimeoutError::Disconnected) => return,
      }
      while let Ok(l) = rx.try_recv() {
        level = l;
      }
    }
  });
  tx
}

pub fn watch_privacy(tell: impl Fn(Vec<String>, Vec<String>) + Send + 'static) {
  super::worker("privacy", move || unsafe {
    let mut key = HKEY::default();
    let path = w!("Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore");
    if RegOpenKeyExW(HKEY_CURRENT_USER, path, None, KEY_NOTIFY, &mut key).is_err() {
      return;
    }
    loop {
      tell(warnings::apps_in_use("microphone"), warnings::apps_in_use("webcam"));
      if RegNotifyChangeKeyValue(key, true, REG_NOTIFY_CHANGE_LAST_SET | REG_NOTIFY_CHANGE_NAME, None, false).is_err() {
        return;
      }
      std::thread::sleep(Duration::from_millis(300));
    }
  });
}
