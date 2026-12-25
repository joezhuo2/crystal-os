use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::time::{Duration, Instant};

use tauri::{
  AppHandle, Emitter, Manager, PhysicalPosition, Runtime, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

pub(crate) const LABEL: &str = "island";
const MARKER: &str = "window.__CRYSTAL_ISLAND__ = true;\
(function () {\
  var mark = function () {\
    var el = document.documentElement;\
    if (el) el.classList.add('island-window');\
    return !!el;\
  };\
  if (!mark()) new MutationObserver(function (_, o) { if (mark()) o.disconnect(); }).observe(document, { childList: true });\
})();";
const SETTINGS_KEY: &str = "islandEnabled";
const POSITION_KEY: &str = "islandPosition";
const SAVE_AFTER: Duration = Duration::from_millis(500);
const PILL: (f64, f64) = (300.0, 36.0);
const WIDE_PILL: f64 = 420.0;
const PANEL: (f64, f64) = (440.0, 400.0);
const TOP_MARGIN: f64 = 6.0;
const POLL_EXPANDED: Duration = Duration::from_millis(50);
const POLL_COLLAPSED: Duration = Duration::from_millis(125);
const POLL_HIDDEN: Duration = Duration::from_secs(1);
const IN_EVENT: &str = "island://pointer-in";
const OUT_EVENT: &str = "island://pointer-out";
const VISIBILITY_EVENT: &str = "island://visibility";

static EXPANDED_NOW: AtomicBool = AtomicBool::new(false);
static HIDDEN: AtomicBool = AtomicBool::new(false);
static WIDE: AtomicBool = AtomicBool::new(false);
static PINNED: AtomicBool = AtomicBool::new(false);
static GENERATION: AtomicU32 = AtomicU32::new(0);

fn enabled_flag<R: Runtime>(app: &AppHandle<R>) -> bool {
  crate::settings::get_bool(app, SETTINGS_KEY).unwrap_or(false)
}

fn saved_position<R: Runtime>(window: &WebviewWindow<R>) -> Option<PhysicalPosition<i32>> {
  let saved = crate::settings::get(window.app_handle(), POSITION_KEY)?;
  let (x, y) = (saved.get("x")?.as_i64()? as i32, saved.get("y")?.as_i64()? as i32);
  let monitors = window.available_monitors().ok()?;
  let pill_x = x + (PANEL.0 / 2.0) as i32;
  monitors
    .iter()
    .any(|m| {
      let (p, s) = (m.position(), m.size());
      pill_x >= p.x && pill_x < p.x + s.width as i32 && y >= p.y && y < p.y + s.height as i32
    })
    .then(|| PhysicalPosition::new(x, y))
}

fn place<R: Runtime>(window: &WebviewWindow<R>) {
  if let Some(position) = saved_position(window) {
    let _ = window.set_position(position);
    return;
  }
  let monitor = window
    .primary_monitor()
    .ok()
    .flatten()
    .or_else(|| window.current_monitor().ok().flatten());
  if let Some(monitor) = monitor {
    let scale = monitor.scale_factor();
    let size = monitor.size();
    let x = monitor.position().x + ((size.width as f64 - PANEL.0 * scale) / 2.0).round() as i32;
    let y = monitor.position().y + (TOP_MARGIN * scale).round() as i32;
    let _ = window.set_position(PhysicalPosition::new(x, y));
  }
}

fn set_expanded<R: Runtime>(window: &WebviewWindow<R>, expanded: bool) {
  EXPANDED_NOW.store(expanded, Ordering::SeqCst);
  if !expanded {
    PINNED.store(false, Ordering::SeqCst);
  }
  if !HIDDEN.load(Ordering::SeqCst) {
    let _ = window.set_ignore_cursor_events(!expanded);
  }
}

fn hit(x: f64, y: f64, width: f64, height: f64, scale: f64, expanded: bool, wide: bool) -> bool {
  if expanded {
    return x >= 0.0 && x < width && y >= 0.0 && y < height;
  }
  let pill_width = if wide { WIDE_PILL } else { PILL.0 } * scale;
  let left = (width - pill_width) / 2.0;
  x >= left && x < left + pill_width && y >= 0.0 && y < PILL.1 * scale
}

fn poll_interval(hidden: bool, expanded: bool) -> Duration {
  if hidden {
    POLL_HIDDEN
  } else if expanded {
    POLL_EXPANDED
  } else {
    POLL_COLLAPSED
  }
}

struct Pointer {
  cursor: (f64, f64),
  origin: PhysicalPosition<i32>,
  size: (f64, f64),
  scale: f64,
}

#[cfg(windows)]
fn pointer_reader<R: Runtime>(window: &WebviewWindow<R>) -> impl Fn() -> Option<Pointer> {
  use windows::Win32::Foundation::{POINT, RECT};
  use windows::Win32::UI::HiDpi::GetDpiForWindow;
  use windows::Win32::UI::WindowsAndMessaging::{GetCursorPos, GetWindowRect};

  let hwnd = window.hwnd().ok();
  move || unsafe {
    let (mut cursor, mut rect) = (POINT::default(), RECT::default());
    GetCursorPos(&mut cursor).ok()?;
    GetWindowRect(hwnd?, &mut rect).ok()?;
    let dpi = GetDpiForWindow(hwnd?);
    (dpi > 0).then(|| Pointer {
      cursor: (cursor.x.into(), cursor.y.into()),
      origin: PhysicalPosition::new(rect.left, rect.top),
      size: ((rect.right - rect.left).into(), (rect.bottom - rect.top).into()),
      scale: f64::from(dpi) / 96.0,
    })
  }
}

#[cfg(not(windows))]
fn pointer_reader<R: Runtime>(window: &WebviewWindow<R>) -> impl Fn() -> Option<Pointer> {
  let window = window.clone();
  move || {
    let cursor = window.cursor_position().ok()?;
    let size = window.outer_size().ok()?;
    Some(Pointer {
      cursor: (cursor.x, cursor.y),
      origin: window.outer_position().ok()?,
      size: (size.width as f64, size.height as f64),
      scale: window.scale_factor().ok()?,
    })
  }
}

fn watch_pointer<R: Runtime>(window: WebviewWindow<R>, generation: u32) {
  std::thread::spawn(move || {
    let read = pointer_reader(&window);
    let mut last = window.outer_position().ok();
    let mut moved_at: Option<Instant> = None;
    while GENERATION.load(Ordering::SeqCst) == generation {
      std::thread::sleep(poll_interval(HIDDEN.load(Ordering::SeqCst), EXPANDED_NOW.load(Ordering::SeqCst)));
      if HIDDEN.load(Ordering::SeqCst) {
        continue;
      }
      let Some(Pointer { cursor, origin, size, scale }) = read() else {
        continue;
      };
      let expanded = EXPANDED_NOW.load(Ordering::SeqCst);
      if last != Some(origin) {
        last = Some(origin);
        moved_at = expanded.then(Instant::now);
      } else if moved_at.is_some_and(|at| at.elapsed() >= SAVE_AFTER) {
        moved_at = None;
        let value = serde_json::json!({ "x": origin.x, "y": origin.y });
        if let Err(err) = crate::settings::set(window.app_handle(), POSITION_KEY, value) {
          log::warn!("[island] could not save the position: {err}");
        }
      }
      let inside = hit(
        cursor.0 - origin.x as f64,
        cursor.1 - origin.y as f64,
        size.0,
        size.1,
        scale,
        expanded,
        WIDE.load(Ordering::SeqCst),
      );
      if !expanded {
        if inside {
          set_expanded(&window, true);
          let _ = window.emit(IN_EVENT, ());
        }
      } else if inside {
        PINNED.store(false, Ordering::SeqCst);
      } else if !PINNED.load(Ordering::SeqCst) {
        let _ = window.emit(OUT_EVENT, ());
      }
    }
  });
}

// Both directions bypass tao: it re-applies its own visibility flag on every style change, so a tao
// hide undone by a raw show is hidden again by the next set_ignore_cursor_events (issue 168).
#[cfg(windows)]
fn show_quietly<R: Runtime>(window: &WebviewWindow<R>, visible: bool) {
  use windows::Win32::UI::WindowsAndMessaging::{ShowWindow, SW_HIDE, SW_SHOWNOACTIVATE};

  if let Ok(hwnd) = window.hwnd() {
    let _ = unsafe { ShowWindow(hwnd, if visible { SW_SHOWNOACTIVATE } else { SW_HIDE }) };
  }
}

#[cfg(not(windows))]
fn show_quietly<R: Runtime>(window: &WebviewWindow<R>, visible: bool) {
  let _ = if visible { window.show() } else { window.hide() };
}

pub fn toggle_visibility<R: Runtime>(app: &AppHandle<R>) {
  let Some(window) = app.get_webview_window(LABEL) else { return };
  if HIDDEN.fetch_xor(true, Ordering::SeqCst) {
    show_quietly(&window, true);
    set_expanded(&window, EXPANDED_NOW.load(Ordering::SeqCst));
    let _ = window.emit(VISIBILITY_EVENT, true);
  } else {
    if EXPANDED_NOW.load(Ordering::SeqCst) {
      set_expanded(&window, false);
      let _ = window.emit(OUT_EVENT, ());
    }
    show_quietly(&window, false);
    let _ = window.emit(VISIBILITY_EVENT, false);
  }
}

pub fn set_wide(wide: bool) {
  WIDE.store(wide, Ordering::SeqCst);
}

pub fn is_hidden<R: Runtime>(app: &AppHandle<R>) -> bool {
  HIDDEN.load(Ordering::SeqCst) || app.get_webview_window(LABEL).is_none()
}

pub fn pin_open<R: Runtime>(app: &AppHandle<R>) {
  let Some(window) = app.get_webview_window(LABEL) else { return };
  if HIDDEN.load(Ordering::SeqCst) {
    toggle_visibility(app);
  }
  PINNED.store(true, Ordering::SeqCst);
  set_expanded(&window, true);
  let _ = window.emit(IN_EVENT, ());
}

fn create<R: Runtime>(app: &AppHandle<R>) {
  if let Some(window) = app.get_webview_window(LABEL) {
    HIDDEN.store(false, Ordering::SeqCst);
    show_quietly(&window, true);
    let _ = window.emit(VISIBILITY_EVENT, true);
    return;
  }
  let app = app.clone();
  std::thread::spawn(move || {
    let built = WebviewWindowBuilder::new(&app, LABEL, WebviewUrl::App("lite.html".into()))
      .title("Luma island")
      .initialization_script(MARKER)
      .additional_browser_args(crate::window::MAIN_BROWSER_ARGS)
      .inner_size(PANEL.0, PANEL.1)
      .resizable(false)
      .decorations(false)
      .transparent(true)
      .shadow(false)
      .always_on_top(true)
      .skip_taskbar(true)
      .focused(false)
      .build();
    match built {
      Ok(window) => {
        place(&window);
        set_expanded(&window, false);
        watch_pointer(window, GENERATION.fetch_add(1, Ordering::SeqCst) + 1);
      }
      Err(err) => log::warn!("[island] could not open the island: {err}"),
    }
  });
}

pub fn init<R: Runtime>(app: &AppHandle<R>) {
  if enabled_flag(app) {
    create(app);
  }
}

#[tauri::command]
pub async fn island_enabled<R: Runtime>(app: AppHandle<R>) -> bool {
  enabled_flag(&app)
}

#[tauri::command]
pub async fn island_set_enabled<R: Runtime>(app: AppHandle<R>, enabled: bool) -> Result<(), String> {
  crate::settings::set(&app, SETTINGS_KEY, enabled.into())
    .map_err(|e| format!("Could not save the setting: {e}"))?;
  if enabled {
    create(&app);
  } else if let Some(window) = app.get_webview_window(LABEL) {
    GENERATION.fetch_add(1, Ordering::SeqCst);
    EXPANDED_NOW.store(false, Ordering::SeqCst);
    HIDDEN.store(false, Ordering::SeqCst);
    window.destroy().map_err(|e| e.to_string())?;
  }
  Ok(())
}

#[tauri::command]
pub async fn island_set_expanded<R: Runtime>(app: AppHandle<R>, expanded: bool) -> Result<(), String> {
  if let Some(window) = app.get_webview_window(LABEL) {
    set_expanded(&window, expanded);
  }
  Ok(())
}

#[tauri::command]
pub fn island_open_tab<R: Runtime>(app: AppHandle<R>, tab: String) {
  crate::window::open_tab(&app, &tab);
}

#[cfg(test)]
mod tests {
  use super::{hit, poll_interval, POLL_COLLAPSED, POLL_EXPANDED, POLL_HIDDEN};

  #[test]
  fn pointer_polls_fast_only_while_expanded() {
    assert_eq!(poll_interval(false, true), POLL_EXPANDED);
    assert_eq!(poll_interval(false, false), POLL_COLLAPSED);
    assert_eq!(poll_interval(true, true), POLL_HIDDEN);
    assert_eq!(poll_interval(true, false), POLL_HIDDEN);
  }

  #[test]
  fn collapsed_hit_area_is_the_centred_pill() {
    assert!(hit(220.0, 10.0, 440.0, 400.0, 1.0, false, false));
    assert!(!hit(60.0, 10.0, 440.0, 400.0, 1.0, false, false));
    assert!(!hit(220.0, 40.0, 440.0, 400.0, 1.0, false, false));
    assert!(hit(150.0, 60.0, 880.0, 800.0, 2.0, false, false));
  }

  #[test]
  fn wide_hit_area_is_the_centred_420_px_pill() {
    assert!(hit(60.0, 10.0, 440.0, 400.0, 1.0, false, true));
    assert!(hit(11.0, 10.0, 440.0, 400.0, 1.0, false, true));
    assert!(!hit(9.0, 10.0, 440.0, 400.0, 1.0, false, true));
    assert!(!hit(431.0, 10.0, 440.0, 400.0, 1.0, false, true));
    assert!(!hit(60.0, 40.0, 440.0, 400.0, 1.0, false, true));
    assert!(hit(30.0, 60.0, 880.0, 800.0, 2.0, false, true));
    assert!(!hit(30.0, 60.0, 880.0, 800.0, 2.0, false, false));
  }

  #[test]
  fn expanded_hit_area_is_the_whole_window() {
    assert!(hit(60.0, 300.0, 440.0, 400.0, 1.0, true, false));
    assert!(!hit(-1.0, 10.0, 440.0, 400.0, 1.0, true, false));
    assert!(!hit(10.0, 400.0, 440.0, 400.0, 1.0, true, true));
  }
}
