use std::sync::mpsc::{channel, Sender};
use std::time::Duration;
use windows::Win32::Foundation::RECT;
use windows::Win32::UI::Shell::{SHAppBarMessage, ABE_BOTTOM, ABE_TOP, ABM_NEW, ABM_REMOVE, ABM_SETPOS, APPBARDATA};
use windows::Win32::UI::WindowsAndMessaging::WM_APP;

pub const TOLD: u32 = WM_APP + 9;
const LONGEST_WAIT: Duration = Duration::from_millis(1500);

pub struct Strip {
  pub window: isize,
  pub at: RECT,
  pub top: bool,
}

pub enum Ask {
  Hold(Vec<Strip>),
  Free(Sender<()>),
}

fn send(message: u32, s: &Strip) {
  let mut d = APPBARDATA {
    cbSize: size_of::<APPBARDATA>() as u32,
    hWnd: crate::sys::windows::handle(s.window),
    uCallbackMessage: TOLD,
    uEdge: if s.top { ABE_TOP } else { ABE_BOTTOM },
    rc: s.at,
    ..Default::default()
  };
  unsafe { SHAppBarMessage(message, &mut d) };
}

pub fn start() -> Sender<Ask> {
  let (tx, rx) = channel();
  crate::sys::worker("dock", move || {
    let mut held: Vec<Strip> = vec![];
    while let Ok(ask) = rx.recv() {
      let (list, done) = match ask {
        Ask::Hold(l) => (l, None),
        Ask::Free(done) => (vec![], Some(done)),
      };
      crate::sys::tray::aside(|| {
        held.iter().filter(|h| !list.iter().any(|s| s.window == h.window)).for_each(|h| send(ABM_REMOVE, h));
        for s in &list {
          if !held.iter().any(|h| h.window == s.window) {
            send(ABM_NEW, s);
          }
          send(ABM_SETPOS, s);
        }
      });
      held = list;
      if let Some(done) = done {
        let _ = done.send(());
      }
    }
  });
  tx
}

pub fn free(dock: &Sender<Ask>) {
  let (tx, rx) = channel();
  if dock.send(Ask::Free(tx)).is_ok() {
    let _ = rx.recv_timeout(LONGEST_WAIT);
  }
}
