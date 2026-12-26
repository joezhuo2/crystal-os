use super::{pictures, text, windows as win};
use crate::canvas::Image;
use std::cell::RefCell;
use std::ffi::c_void;
use std::sync::atomic::{AtomicIsize, Ordering};
use std::sync::mpsc::{channel, Sender};
use std::sync::Mutex;
use windows::core::{w, BOOL};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, RECT, WPARAM};
use windows::Win32::System::DataExchange::COPYDATASTRUCT;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::WindowsAndMessaging::*;

const SIGNATURE: u32 = 0x3475_3423;
const ADD: u32 = 0;
const MODIFY: u32 = 1;
const DELETE: u32 = 2;
const SET_VERSION: u32 = 4;
const HAS_MESSAGE: u32 = 1;
const HAS_ICON: u32 = 2;
const HAS_TIP: u32 = 4;
const HAS_STATE: u32 = 8;
const HAS_GUID: u32 = 32;
const HIDDEN: u32 = 1;
const STOP: u32 = WM_APP + 1;
const ANNOUNCE: u32 = WM_APP + 2;

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Tray {
  pub key: String,
  pub owner: isize,
  pub id: u32,
  pub callback: u32,
  pub version: u32,
  pub tip: String,
  pub exe: String,
  pub hidden: bool,
}

pub enum Told {
  Icon(String, Image),
  All(Vec<Tray>),
}

#[derive(Debug, Default, PartialEq)]
struct Data {
  message: u32,
  owner: u32,
  id: u32,
  flags: u32,
  callback: u32,
  icon: u32,
  tip: String,
  state: u32,
  mask: u32,
  version: u32,
  guid: [u8; 16],
}

fn parse(b: &[u8]) -> Option<Data> {
  let at = |i: usize| b.get(i..i + 4).map(|v| u32::from_le_bytes(v.try_into().unwrap_or_default()));
  let words = |i: usize, n: usize| text(&b.get(i..(i + n * 2).min(b.len())).unwrap_or_default().chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect::<Vec<_>>());
  if at(0)? != SIGNATURE {
    return None;
  }
  let n = 8;
  Some(Data {
    message: at(4)?,
    owner: at(n + 4)?,
    id: at(n + 8)?,
    flags: at(n + 12)?,
    callback: at(n + 16)?,
    icon: at(n + 20).unwrap_or(0),
    tip: words(n + 24, 128),
    state: at(n + 280).unwrap_or(0),
    mask: at(n + 284).unwrap_or(0),
    version: at(n + 800).unwrap_or(0),
    guid: b.get(n + 936..n + 952).and_then(|g| g.try_into().ok()).unwrap_or_default(),
  })
}

pub fn doubled(key: &str) -> bool {
  ["73", "74", "75"].iter().any(|n| key.strip_prefix(n) == Some("ae2078e323294282c1e41cb67d5b9c"))
}

fn key(d: &Data) -> String {
  if d.flags & HAS_GUID != 0 && d.guid != [0; 16] {
    return d.guid.iter().map(|b| format!("{b:02x}")).collect();
  }
  format!("{}:{}", d.owner, d.id)
}

struct Shelf {
  icons: Vec<Tray>,
  tell: Box<dyn Fn(Told)>,
}

thread_local!(static LATER: RefCell<Option<Sender<(usize, Vec<u8>)>>> = const { RefCell::new(None) });
thread_local!(static SHELF: RefCell<Option<Shelf>> = const { RefCell::new(None) });
static OURS: AtomicIsize = AtomicIsize::new(0);
static TRIES: AtomicIsize = AtomicIsize::new(0);
static ASIDE: Mutex<()> = Mutex::new(());
static CLICKED: Mutex<Option<(isize, u32, RECT)>> = Mutex::new(None);
pub const OUR_WORD: usize = 0x4c75;
const SOON: u32 = 300;
const LOOK_AGAIN: u32 = 1200;
const ROUNDS: isize = 3;
static ROUND: AtomicIsize = AtomicIsize::new(0);

impl Shelf {
  fn take(&mut self, d: Data) -> bool {
    let k = key(&d);
    let at = self.icons.iter().position(|i| i.key == k || (i.owner == d.owner as isize && i.id == d.id));
    match d.message {
      DELETE => {
        let Some(i) = at else { return false };
        self.icons.remove(i);
      }
      SET_VERSION => {
        let Some(i) = at else { return false };
        self.icons[i].version = d.version;
      }
      ADD | MODIFY => {
        let i = match at {
          Some(i) => i,
          None if d.message == ADD => {
            let exe = win::exe_of(win::process_of(win::handle(d.owner as isize)));
            self.icons.push(Tray { key: k, owner: d.owner as isize, id: d.id, exe, ..Default::default() });
            self.icons.len() - 1
          }
          None => return false,
        };
        let t = &mut self.icons[i];
        if d.flags & HAS_MESSAGE != 0 {
          t.callback = d.callback;
        }
        if d.flags & HAS_TIP != 0 {
          t.tip = d.tip;
        }
        if d.flags & HAS_STATE != 0 && d.mask & HIDDEN != 0 {
          t.hidden = d.state & HIDDEN != 0;
        }
        if d.flags & HAS_ICON != 0 && d.icon != 0 {
          if let Some(image) = pictures::from_icon(HICON(d.icon as usize as *mut c_void)) {
            (self.tell)(Told::Icon(t.key.clone(), image));
          }
        }
      }
      _ => return true,
    }
    self.icons.retain(|i| unsafe { IsWindow(Some(win::handle(i.owner))) }.as_bool());
    (self.tell)(Told::All(self.icons.clone()));
    true
  }
}

fn place_asked(b: &[u8], (owner, id, r): &(isize, u32, RECT)) -> Option<isize> {
  let at = |i: usize| Some(u32::from_le_bytes(b.get(i..i + 4)?.try_into().ok()?));
  let given = b.get(24..40).is_some_and(|g| g.iter().any(|b| *b != 0));
  if at(16)? != 0 && at(16)? != *owner as u32 || !given && at(20)? != *id {
    return None;
  }
  let (x, y) = if at(4)? == 1 { (r.left, r.top) } else { (r.right - r.left, r.bottom - r.top) };
  Some((x as u16 as u32 | (y as u16 as u32) << 16) as i32 as isize)
}

fn windows_own() -> Option<HWND> {
  let mut after = None;
  loop {
    let w = unsafe { FindWindowExW(None, after, w!("Shell_TrayWnd"), None) }.ok()?;
    if w.0 as isize != OURS.load(Ordering::Relaxed) {
      return Some(w);
    }
    after = Some(w);
  }
}

fn pass_on(m: u32, a: WPARAM, l: LPARAM) -> LRESULT {
  let mut out = 0usize;
  if let Some(w) = windows_own() {
    unsafe { SendMessageTimeoutW(w, m, a, l, SMTO_ABORTIFHUNG, 1500, Some(&mut out)) };
  }
  LRESULT(out as isize)
}

unsafe extern "system" fn proc(w: HWND, m: u32, a: WPARAM, l: LPARAM) -> LRESULT {
  match m {
    WM_COPYDATA => {
      let c = &*(l.0 as *const COPYDATASTRUCT);
      if c.dwData == 3 && !c.lpData.is_null() {
        let b = std::slice::from_raw_parts(c.lpData as *const u8, c.cbData as usize);
        if let Some(at) = CLICKED.lock().ok().and_then(|c| place_asked(b, &(*c)?)) {
          return LRESULT(at);
        }
      }
      if c.dwData != 1 || c.lpData.is_null() {
        return pass_on(m, a, l);
      }
      let b = std::slice::from_raw_parts(c.lpData as *const u8, c.cbData as usize);
      let ours = parse(b).is_some_and(|d| SHELF.with_borrow_mut(|s| s.as_mut().is_some_and(|s| s.take(d))));
      LATER.with_borrow(|l| l.as_ref().map(|l| l.send((a.0, b.to_vec()))));
      LRESULT(ours as isize)
    }
    WM_TIMER => {
      let left = TRIES.fetch_sub(1, Ordering::Relaxed);
      if explorer_answers() {
        let empty = SHELF.with_borrow(|s| s.as_ref().is_none_or(|s| s.icons.is_empty()));
        let round = ROUND.fetch_add(1, Ordering::Relaxed);
        if round < ROUNDS || empty {
          announce(round + 1 >= ROUNDS);
        }
        if round + 1 >= ROUNDS && !empty || left <= 1 {
          let _ = KillTimer(Some(w), 1);
          return LRESULT(0);
        }
      } else if left <= 1 {
        let _ = KillTimer(Some(w), 1);
        return LRESULT(0);
      }
      SetTimer(Some(w), 1, LOOK_AGAIN, None);
      LRESULT(0)
    }
    ANNOUNCE => {
      announce_until_settled(w);
      LRESULT(0)
    }
    STOP => {
      let _ = DestroyWindow(w);
      LRESULT(0)
    }
    WM_DESTROY => {
      PostQuitMessage(0);
      LRESULT(0)
    }
    WM_ACTIVATEAPP | WM_ACTIVATE | WM_COMMAND | WM_SYSCOMMAND => pass_on(m, a, l),
    _ if (WM_USER..0xC000).contains(&m) => pass_on(m, a, l),
    _ => DefWindowProcW(w, m, a, l),
  }
}

pub fn start(tell: impl Fn(Told) + Send + 'static) {
  std::thread::spawn(move || unsafe {
    super::com_ui();
    LATER.set(Some(hand_on()));
    SHELF.set(Some(Shelf { icons: vec![], tell: Box::new(tell) }));
    let me = GetModuleHandleW(None).unwrap_or_default();
    let class = WNDCLASSW { lpfnWndProc: Some(proc), hInstance: me.into(), lpszClassName: w!("Shell_TrayWnd"), ..Default::default() };
    RegisterClassW(&class);
    let gate = ASIDE.lock();
    let Ok(w) = CreateWindowExW(WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, w!("Shell_TrayWnd"), w!(""), WS_POPUP, 0, 0, 0, 0, None, None, Some(me.into()), None) else { return };
    OURS.store(w.0 as isize, Ordering::Relaxed);
    let _ = ChangeWindowMessageFilterEx(w, WM_COPYDATA, MSGFLT_ALLOW, None);
    drop(gate);
    announce_until_settled(w);
    let mut m = MSG::default();
    while GetMessageW(&mut m, None, 0, 0).as_bool() {
      DispatchMessageW(&m);
    }
    OURS.store(0, Ordering::Relaxed);
    SHELF.set(None);
    LATER.set(None);
    let _ = UnregisterClassW(w!("Shell_TrayWnd"), Some(me.into()));
  });
}

fn announce_until_settled(w: HWND) {
  raise();
  TRIES.store(12, Ordering::Relaxed);
  ROUND.store(0, Ordering::Relaxed);
  unsafe { SetTimer(Some(w), 1, SOON, None) };
}

fn explorer_answers() -> bool {
  windows_own().is_none_or(|w| unsafe { SendMessageTimeoutW(w, WM_NULL, WPARAM(0), LPARAM(0), SMTO_ABORTIFHUNG | SMTO_BLOCK, 100, None) }.0 != 0)
}

fn announce(everyone: bool) {
  raise();
  unsafe extern "system" fn each(w: HWND, everyone: LPARAM) -> BOOL {
    if everyone.0 != 0 || !IsWindowVisible(w).as_bool() {
      let _ = SendNotifyMessageW(w, RegisterWindowMessageW(w!("TaskbarCreated")), WPARAM(OUR_WORD), LPARAM(0));
    }
    BOOL(1)
  }
  let _ = unsafe { EnumWindows(Some(each), LPARAM(everyone as isize)) };
}

fn hand_on() -> Sender<(usize, Vec<u8>)> {
  let (tx, rx) = channel::<(usize, Vec<u8>)>();
  super::worker("tray", move || {
    while let Ok((from, mut b)) = rx.recv() {
      let c = COPYDATASTRUCT { dwData: 1, cbData: b.len() as u32, lpData: b.as_mut_ptr() as *mut c_void };
      pass_on(WM_COPYDATA, WPARAM(from), LPARAM(&c as *const _ as isize));
    }
  });
  tx
}

pub fn aside(f: impl FnOnce()) {
  let _gate = ASIDE.lock();
  let w = OURS.load(Ordering::Relaxed);
  if w != 0 {
    let _ = unsafe { SetWindowPos(win::handle(w), Some(HWND_BOTTOM), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE) };
  }
  f();
  if w != 0 {
    let _ = unsafe { PostMessageW(Some(win::handle(w)), ANNOUNCE, WPARAM(0), LPARAM(0)) };
  }
}

pub fn raise() {
  let w = OURS.load(Ordering::Relaxed);
  if w != 0 {
    let _ = unsafe { SetWindowPos(win::handle(w), Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS) };
  }
}

pub fn stop() {
  let w = OURS.load(Ordering::Relaxed);
  if w != 0 {
    let _ = unsafe { PostMessageW(Some(win::handle(w)), STOP, WPARAM(0), LPARAM(0)) };
  }
}

pub fn click(t: &Tray, right: bool, on: RECT) {
  if let Ok(mut c) = CLICKED.lock() {
    *c = Some((t.owner, t.id, on));
  }
  let mut at = POINT::default();
  unsafe {
    let _ = GetCursorPos(&mut at);
    let _ = AllowSetForegroundWindow(win::process_of(win::handle(t.owner)));
  }
  let send = |m: u32| {
    let (a, l) = if t.version >= 4 {
      ((at.x as u16 as usize) | ((at.y as u16 as usize) << 16), (m & 0xffff) as isize | ((t.id as u16 as isize) << 16))
    } else {
      (t.id as usize, m as isize)
    };
    let _ = unsafe { PostMessageW(Some(win::handle(t.owner)), t.callback, WPARAM(a), LPARAM(l)) };
  };
  if right {
    send(WM_RBUTTONDOWN);
    send(WM_RBUTTONUP);
    if t.version >= 3 {
      send(WM_CONTEXTMENU);
    }
  } else {
    send(WM_LBUTTONDOWN);
    send(WM_LBUTTONUP);
    if t.version >= 3 {
      send(WM_USER);
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn an_app_learns_where_its_clicked_icon_is() {
    let ask = |kind: u32, owner: u32, id: u32| [0x34753423, kind, 32, 0, owner, id, 0, 0, 0, 0].iter().flat_map(|v: &u32| v.to_le_bytes()).collect::<Vec<u8>>();
    let clicked = (77, 5, RECT { left: 100, top: 1740, right: 164, bottom: 1780 });
    assert_eq!(place_asked(&ask(1, 77, 5), &clicked), Some((1740 << 16) | 100));
    assert_eq!(place_asked(&ask(2, 77, 5), &clicked), Some((40 << 16) | 64));
    assert_eq!(place_asked(&ask(1, 77, 6), &clicked), None);
    assert_eq!(place_asked(&ask(1, 78, 5), &clicked), None);
    assert_eq!(place_asked(&[0; 9], &clicked), None);
  }

  fn message(kind: u32, flags: u32, tip: &str) -> Vec<u8> {
    let mut b = vec![0u8; 8 + 956];
    let mut put = |i: usize, v: u32| b[i..i + 4].copy_from_slice(&v.to_le_bytes());
    put(0, SIGNATURE);
    put(4, kind);
    put(8, 956);
    put(12, 77);
    put(16, 5);
    put(20, flags);
    put(24, 0x8001);
    put(8 + 800, 4);
    for (i, c) in tip.encode_utf16().enumerate() {
      b[32 + i * 2..34 + i * 2].copy_from_slice(&c.to_le_bytes());
    }
    b
  }

  #[test]
  fn reads_the_notification_area_layout() {
    let d = parse(&message(ADD, HAS_MESSAGE | HAS_TIP, "Volume: 40%")).unwrap();
    assert_eq!((d.message, d.owner, d.id, d.callback, d.version, d.tip.as_str()), (ADD, 77, 5, 0x8001, 4, "Volume: 40%"));
    assert_eq!(key(&d), "77:5");
  }

  #[test]
  fn short_or_foreign_messages_are_ignored() {
    assert!(parse(&[]).is_none());
    assert!(parse(&[1; 40]).is_none());
    let mut b = message(ADD, 0, "x");
    b.truncate(60);
    assert_eq!(parse(&b).unwrap().version, 0);
    b.truncate(12);
    assert!(parse(&b).is_none());
  }
}
