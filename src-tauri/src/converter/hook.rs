use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};
use std::sync::{mpsc, Mutex, MutexGuard, PoisonError};

use windows::Win32::Foundation::{HINSTANCE, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON, VK_RBUTTON};
use windows::Win32::UI::WindowsAndMessaging::{
  CallNextHookEx, GetMessageW, PostThreadMessageW, SetWindowsHookExW, UnhookWindowsHookEx, HC_ACTION,
  KBDLLHOOKSTRUCT, LLKHF_INJECTED, MSG, WH_KEYBOARD_LL, WM_KEYDOWN, WM_QUIT, WM_SYSKEYDOWN,
};

use super::config::Preset;
use super::dropcatch;

static THREADS: Mutex<[u32; 2]> = Mutex::new([0; 2]);
static PRESETS: Mutex<Vec<Preset>> = Mutex::new(Vec::new());
pub(super) static HELD: AtomicUsize = AtomicUsize::new(0);

fn lock() -> MutexGuard<'static, [u32; 2]> {
  THREADS.lock().unwrap_or_else(PoisonError::into_inner)
}

fn quit(threads: &mut [u32; 2]) {
  for thread in threads.iter_mut().filter(|thread| **thread != 0) {
    let _ = unsafe { PostThreadMessageW(*thread, WM_QUIT, WPARAM(0), LPARAM(0)) };
    *thread = 0;
  }
}

fn spawn(run: fn(mpsc::Sender<u32>)) -> u32 {
  let (ready, id) = mpsc::channel();
  std::thread::spawn(move || run(ready));
  id.recv().unwrap_or(0)
}

pub(super) fn start(presets: Vec<Preset>) {
  let mut threads = lock();
  quit(&mut threads);
  if !presets.iter().any(|p| p.key != 0) {
    return;
  }
  *PRESETS.lock().unwrap_or_else(PoisonError::into_inner) = presets;
  let catcher = spawn(dropcatch::run);
  let hook = if catcher != 0 { spawn(run) } else { 0 };
  *threads = [hook, catcher];
  if hook == 0 {
    quit(&mut threads);
  }
}

pub(super) fn stop() {
  quit(&mut lock());
}

pub(super) fn preset(index: usize) -> Option<Preset> {
  PRESETS.lock().unwrap_or_else(PoisonError::into_inner).get(index).cloned()
}

fn run(ready: mpsc::Sender<u32>) {
  unsafe {
    let module: Option<HINSTANCE> = GetModuleHandleW(None).ok().map(Into::into);
    let hook = SetWindowsHookExW(WH_KEYBOARD_LL, Some(keyboard_proc), module, 0).ok();
    let _ = ready.send(hook.map_or(0, |_| GetCurrentThreadId()));
    if let Some(hook) = hook {
      let mut msg = MSG::default();
      while GetMessageW(&mut msg, None, 0, 0).0 > 0 {}
      let _ = UnhookWindowsHookEx(hook);
    }
    HELD.store(0, Relaxed);
  }
}

pub(super) fn mouse_down() -> bool {
  unsafe { GetAsyncKeyState(VK_LBUTTON.0 as i32) < 0 || GetAsyncKeyState(VK_RBUTTON.0 as i32) < 0 }
}

unsafe extern "system" fn keyboard_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
  if code == HC_ACTION as i32 {
    let kb = unsafe { &*(lparam.0 as *const KBDLLHOOKSTRUCT) };
    if kb.flags.0 & LLKHF_INJECTED.0 == 0 {
      let down = matches!(wparam.0 as u32, WM_KEYDOWN | WM_SYSKEYDOWN);
      let kind = PRESETS.try_lock().map_or(0, |presets| {
        presets.iter().position(|p| p.key == kb.vkCode).map_or(0, |i| i + 1)
      });
      if kind != 0 {
        let held = HELD.load(Relaxed);
        if down {
          if held == kind {
            return LRESULT(1);
          }
          if held == 0 && mouse_down() {
            HELD.store(kind, Relaxed);
            dropcatch::post(dropcatch::SHOW, kind - 1);
            return LRESULT(1);
          }
        } else if held == kind {
          HELD.store(0, Relaxed);
          dropcatch::post(dropcatch::HIDE, 0);
          return LRESULT(1);
        }
      }
    }
  }
  unsafe { CallNextHookEx(None, code, wparam, lparam) }
}
