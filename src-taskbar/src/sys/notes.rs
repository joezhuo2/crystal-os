use crate::canvas::Image;
use crate::sys::{pictures, worker};
use std::sync::mpsc::{channel, Sender};
use std::time::Duration;
use windows::core::Result;
use windows::Foundation::Size;
use windows::Storage::Streams::DataReader;
use windows::UI::Notifications::Management::{UserNotificationListener, UserNotificationListenerAccessStatus};
use windows::UI::Notifications::{KnownNotificationBindings, NotificationKinds, UserNotification};

#[derive(Debug, Clone, PartialEq)]
pub struct Note {
  pub id: u32,
  pub app: String,
  pub app_name: String,
  pub title: String,
  pub body: String,
  pub at: i64,
}

pub enum Ask {
  Look,
  Remove(u32),
  Clear,
}

pub enum Told {
  Denied,
  All(Vec<Note>),
  Icon(String, Image),
}

fn read(n: &UserNotification) -> Result<Note> {
  let info = n.AppInfo().and_then(|a| Ok((a.AppUserModelId()?.to_string(), a.DisplayInfo()?.DisplayName()?.to_string())));
  let (app, app_name) = info.unwrap_or_default();
  let mut lines = vec![];
  if let Ok(b) = n.Notification()?.Visual()?.GetBinding(&KnownNotificationBindings::ToastGeneric()?) {
    for t in b.GetTextElements()? {
      let t = t.Text()?.to_string();
      if !t.trim().is_empty() {
        lines.push(t.trim().to_string());
      }
    }
  }
  let title = if lines.is_empty() { app_name.clone() } else { lines.remove(0) };
  let at = n.CreationTime()?.UniversalTime / 10_000_000 - 11_644_473_600;
  Ok(Note { id: n.Id()?, app, app_name, title, body: lines.join("\n"), at })
}

fn icon(n: &UserNotification) -> Option<Image> {
  let r = n.AppInfo().ok()?.DisplayInfo().ok()?.GetLogo(Size { Width: 48.0, Height: 48.0 }).ok()?;
  let s = r.OpenReadAsync().ok()?.join().ok()?;
  let len = s.Size().ok()?.min(4 << 20) as u32;
  let d = DataReader::CreateDataReader(&s).ok()?;
  d.LoadAsync(len).ok()?.join().ok()?;
  let mut b = vec![0u8; len as usize];
  d.ReadBytes(&mut b).ok()?;
  pictures::from_bytes(&b, 64).ok()
}

pub fn start(tell: impl Fn(Told) + Send + 'static) -> Sender<Ask> {
  let (tx, rx) = channel::<Ask>();
  let back = tx.clone();
  worker("notifications", move || {
    let Ok(l) = UserNotificationListener::Current() else { return tell(Told::Denied) };
    let allowed = l.RequestAccessAsync().and_then(|r| r.join()).is_ok_and(|s| s == UserNotificationListenerAccessStatus::Allowed);
    if !allowed {
      return tell(Told::Denied);
    }
    let store = std::path::PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join("Microsoft\\Windows\\Notifications");
    let t = back.clone();
    super::watch::folder(&store, move |_| {
      let _ = t.send(Ask::Look);
    });
    let _ = back.send(Ask::Look);
    let mut known: Vec<String> = vec![];
    let mut last: Option<Vec<Note>> = None;
    while let Ok(ask) = rx.recv() {
      match ask {
        Ask::Look => {
          std::thread::sleep(Duration::from_millis(150));
          while matches!(rx.try_recv(), Ok(Ask::Look)) {}
        }
        Ask::Remove(id) => {
          let _ = l.RemoveNotification(id);
        }
        Ask::Clear => {
          let _ = l.ClearNotifications();
        }
      }
      let Ok(all) = l.GetNotificationsAsync(NotificationKinds::Toast).and_then(|r| r.join()) else { continue };
      let mut notes = vec![];
      for n in all {
        let Ok(note) = read(&n) else { continue };
        if !note.app.is_empty() && !known.contains(&note.app) {
          known.push(note.app.clone());
          if let Some(i) = icon(&n) {
            tell(Told::Icon(note.app.clone(), i));
          }
        }
        notes.push(note);
      }
      notes.sort_by_key(|n| std::cmp::Reverse((n.at, n.id)));
      if last.as_ref() != Some(&notes) {
        last = Some(notes.clone());
        tell(Told::All(notes));
      }
    }
  });
  tx
}

pub fn login_code(text: &str) -> Option<String> {
  let low = text.to_lowercase();
  const HINTS: [&str; 14] = ["code", "verif", "otp", "one-time", "passcode", "pin", "2fa", "authenticat", "login", "log in", "sign in", "sign-in", "security", "confirm"];
  if !HINTS.iter().any(|h| low.contains(h)) {
    return None;
  }
  let near = |i: usize| HINTS.iter().filter_map(|h| low.find(h)).map(|h| h.abs_diff(i)).min().unwrap_or(usize::MAX);
  let mut best: Option<(usize, String)> = None;
  let words: Vec<(usize, &str)> = text.split(|c: char| c.is_whitespace() || matches!(c, ',' | ';' | ':' | '(' | ')' | '"' | '\'' | '<' | '>')).filter(|w| !w.is_empty()).map(|w| (w.as_ptr() as usize - text.as_ptr() as usize, w)).collect();
  let money = |i: usize| text[..i].trim_end().ends_with(['$', '€', '£', '#']);
  let mut consider = |i: usize, raw: &str| {
    let w = raw.trim_matches(|c: char| !c.is_alphanumeric());
    let w = w.split_once('-').filter(|(a, _)| a.len() == 1 && a.bytes().all(|c| c.is_ascii_uppercase())).map_or(w, |(_, b)| b);
    let digits: String = w.chars().filter(|c| c.is_ascii_digit()).collect();
    let plain = w.chars().all(|c| c.is_ascii_digit() || c == '-') && (4..=8).contains(&digits.len());
    let mixed = (5..=8).contains(&w.len()) && digits.len() >= 2 && w.chars().all(|c| c.is_ascii_digit() || c.is_ascii_uppercase());
    let year = digits.len() == 4 && (digits.starts_with("19") || digits.starts_with("20")) && w.len() == 4;
    let odd = raw.starts_with(['$', '€', '£', '#']) || raw.contains(['.', '/', '%']) && !raw.ends_with('.') || w.matches('-').count() > 1;
    if (plain || mixed) && !odd && !money(i) && !(year && (near(i) > 14 || text[..i].trim_end().ends_with(" in"))) {
      let code = if plain { digits } else { w.to_string() };
      if best.as_ref().is_none_or(|b| near(i) < b.0) {
        best = Some((near(i), code));
      }
    }
  };
  for pair in words.windows(2) {
    let ((i, a), (_, b)) = (pair[0], pair[1]);
    let b = b.trim_end_matches('.');
    if a.len() == 3 && b.len() == 3 && a.bytes().chain(b.bytes()).all(|c| c.is_ascii_digit()) {
      consider(i, &format!("{a}{b}"));
    }
  }
  for (i, w) in &words {
    consider(*i, w);
  }
  best.map(|b| b.1)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn finds_login_codes() {
    for (t, code) in [
      ("Your verification code is 483920", "483920"),
      ("G-204519 is your Google verification code.", "204519"),
      ("Use 123 456 to sign in", "123456"),
      ("Your code: 8H2K9Q. It expires in 10 minutes", "8H2K9Q"),
      ("Login code 4821 for order 99231 placed in 2026", "4821"),
      ("Your PIN is 123-456", "123456"),
    ] {
      assert_eq!(login_code(t).as_deref(), Some(code), "{t}");
    }
  }

  #[test]
  fn leaves_other_numbers_alone() {
    for t in ["Your package 483920 has shipped", "Code review at 10:30", "Use code SAVE for $1000 off", "Security update 24.10.1 installed", "Meeting about the pin in 2026", ""] {
      assert_eq!(login_code(t), None, "{t}");
    }
  }
}
