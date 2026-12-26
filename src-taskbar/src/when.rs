use windows::core::PCWSTR;
use windows::Win32::Foundation::{FILETIME, SYSTEMTIME};
use windows::Win32::Globalization::{GetDateFormatEx, GetTimeFormatEx, DATE_SHORTDATE, TIME_FORMAT_FLAGS, TIME_NOMINUTESORSECONDS, TIME_NOSECONDS};
use windows::Win32::System::SystemInformation::GetSystemTimeAsFileTime;
use windows::Win32::System::Time::{FileTimeToSystemTime, SystemTimeToTzSpecificLocalTime};

const EPOCH: i64 = 11_644_473_600;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, PartialOrd, Ord)]
pub struct Day {
  pub y: i32,
  pub m: u32,
  pub d: u32,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Local {
  pub day: Day,
  pub h: u32,
  pub min: u32,
  pub s: u32,
}

impl Day {
  pub fn number(self) -> i64 {
    let y = self.y as i64 - (self.m <= 2) as i64;
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let doy = (153 * ((self.m as i64 + 9) % 12) + 2) / 5 + self.d as i64 - 1;
    era * 146_097 + yoe * 365 + yoe / 4 - yoe / 100 + doy - 719_468
  }

  pub fn from_number(n: i64) -> Day {
    let z = n + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    Day { y: (yoe + era * 400 + (m <= 2) as i64) as i32, m, d: (doy - (153 * mp + 2) / 5 + 1) as u32 }
  }

  pub fn weekday(self) -> usize {
    (self.number() + 3).rem_euclid(7) as usize
  }

  pub fn plus(self, days: i64) -> Day {
    Day::from_number(self.number() + days)
  }

  pub fn month(self, by: i32) -> Day {
    let n = self.y * 12 + self.m as i32 - 1 + by;
    Day { y: n.div_euclid(12), m: n.rem_euclid(12) as u32 + 1, d: 1 }
  }

  pub fn key(self) -> String {
    format!("{:04}-{:02}-{:02}", self.y, self.m, self.d)
  }

  fn system(self) -> SYSTEMTIME {
    SYSTEMTIME { wYear: self.y as u16, wMonth: self.m as u16, wDay: self.d as u16, ..Default::default() }
  }

  pub fn written(self, how: &str) -> String {
    let how: Vec<u16> = how.encode_utf16().chain([0]).collect();
    let mut out = [0u16; 80];
    let n = unsafe { GetDateFormatEx(PCWSTR::null(), Default::default(), Some(&self.system()), PCWSTR(how.as_ptr()), Some(&mut out), PCWSTR::null()) };
    if n > 0 { crate::sys::text(&out) } else { self.key() }
  }

  pub fn short(self) -> String {
    let mut out = [0u16; 80];
    let n = unsafe { GetDateFormatEx(PCWSTR::null(), DATE_SHORTDATE, Some(&self.system()), PCWSTR::null(), Some(&mut out), PCWSTR::null()) };
    if n > 0 { crate::sys::text(&out) } else { self.key() }
  }

  #[cfg(test)]
  pub fn start(self) -> i64 {
    use windows::Win32::System::Time::{SystemTimeToFileTime, TzSpecificLocalTimeToSystemTime};
    let mut out = SYSTEMTIME::default();
    let mut f = FILETIME::default();
    unsafe {
      if TzSpecificLocalTimeToSystemTime(None, &self.system(), &mut out).is_ok() && SystemTimeToFileTime(&out, &mut f).is_ok() {
        return seconds(f);
      }
    }
    self.number() * 86400
  }
}

fn seconds(f: FILETIME) -> i64 {
  (((f.dwHighDateTime as u64) << 32 | f.dwLowDateTime as u64) / 10_000_000) as i64 - EPOCH
}

pub fn now() -> i64 {
  seconds(unsafe { GetSystemTimeAsFileTime() })
}

pub fn local(at: i64) -> Local {
  let ticks = ((at + EPOCH).max(0) as u64) * 10_000_000;
  let f = FILETIME { dwLowDateTime: ticks as u32, dwHighDateTime: (ticks >> 32) as u32 };
  let (mut utc, mut l) = (SYSTEMTIME::default(), SYSTEMTIME::default());
  unsafe {
    if FileTimeToSystemTime(&f, &mut utc).is_err() || SystemTimeToTzSpecificLocalTime(None, &utc, &mut l).is_err() {
      return Local::default();
    }
  }
  Local { day: Day { y: l.wYear as i32, m: l.wMonth as u32, d: l.wDay as u32 }, h: l.wHour as u32, min: l.wMinute as u32, s: l.wSecond as u32 }
}

pub fn time(at: i64) -> String {
  clock(at, TIME_NOSECONDS)
}

pub fn hour(at: i64) -> String {
  clock(at, TIME_NOMINUTESORSECONDS)
}

fn clock(at: i64, how: TIME_FORMAT_FLAGS) -> String {
  let l = local(at);
  let s = SYSTEMTIME { wHour: l.h as u16, wMinute: l.min as u16, ..l.day.system() };
  let mut out = [0u16; 40];
  let n = unsafe { GetTimeFormatEx(PCWSTR::null(), how, Some(&s), PCWSTR::null(), Some(&mut out)) };
  if n > 0 { crate::sys::text(&out) } else { format!("{:02}:{:02}", l.h, l.min) }
}

pub fn ago(at: i64, now: i64) -> String {
  match now - at {
    ..60 => "now".into(),
    s => crate::ui::span(s),
  }
}

pub fn soon(at: i64, now: i64) -> String {
  let (day, today) = (local(at).day, local(now).day);
  match day.number() - today.number() {
    0 => time(at),
    1 => format!("Tomorrow {}", time(at)),
    2..7 => format!("{} {}", day.written("ddd"), time(at)),
    _ => day.written("d MMM"),
  }
}

pub fn market_open(at: i64) -> bool {
  let utc = at.div_euclid(86400);
  let y = Day::from_number(utc).y;
  let first = |m: u32, n: i64| {
    let d = Day { y, m, d: 1 };
    d.number() + (6 - d.weekday() as i64) + (n - 1) * 7
  };
  let summer = at >= first(3, 2) * 86400 + 7 * 3600 && at < first(11, 1) * 86400 + 6 * 3600;
  let there = at - if summer { 4 } else { 5 } * 3600;
  let day = Day::from_number(there.div_euclid(86400));
  let t = there.rem_euclid(86400);
  day.weekday() < 5 && (9 * 3600 + 1800..16 * 3600).contains(&t)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn days_count_both_ways() {
    for n in [-1, 0, 59, 60, 11_016, 20_812, 47_540] {
      assert_eq!(Day::from_number(n).number(), n);
    }
    let d = Day { y: 2026, m: 12, d: 25 };
    assert_eq!((d.weekday(), d.plus(7).key(), d.month(1).key(), d.month(-12).key()), (4, "2027-01-01".into(), "2027-01-01".into(), "2025-12-01".into()));
  }

  #[test]
  fn local_midnight_goes_there_and_back() {
    for d in [Day { y: 2026, m: 7, d: 1 }, Day { y: 2026, m: 12, d: 25 }] {
      let l = local(d.start());
      assert_eq!((l.day, l.h, l.min), (d, 0, 0));
    }
  }

  #[test]
  fn the_market_keeps_new_york_hours() {
    let utc = |y, m, d, h: i64, min: i64| Day { y, m, d }.number() * 86400 + h * 3600 + min * 60;
    assert!(market_open(utc(2026, 12, 23, 14, 30)));
    assert!(!market_open(utc(2026, 12, 23, 14, 29)));
    assert!(market_open(utc(2026, 7, 1, 13, 30)));
    assert!(!market_open(utc(2026, 7, 1, 20, 0)));
    assert!(!market_open(utc(2026, 12, 26, 16, 0)));
  }

  #[test]
  fn ages_read_short() {
    assert_eq!([ago(100, 130), ago(100, 400), ago(500, 400)], ["now", "5m", "now"]);
  }
}
