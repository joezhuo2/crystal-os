use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use tauri::{
  AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, Runtime, WebviewUrl, WebviewWindow,
  WebviewWindowBuilder,
};

const LABEL: &str = "island";
const MARKER: &str = "window.__CRYSTAL_ISLAND__ = true;";
const SETTINGS_KEY: &str = "islandEnabled";
const COLLAPSED: (f64, f64) = (300.0, 36.0);
const EXPANDED: (f64, f64) = (440.0, 400.0);
const TOP_MARGIN: f64 = 6.0;
const POLL: Duration = Duration::from_millis(100);
const OUTSIDE_EVENT: &str = "island://pointer-out";
const OUTSIDE_TICKS: u32 = 3;

static EXPANDED_NOW: AtomicBool = AtomicBool::new(false);
static POLLING: AtomicBool = AtomicBool::new(false);

fn enabled_flag<R: Runtime>(app: &AppHandle<R>) -> bool {
  crate::settings::get_bool(app, SETTINGS_KEY).unwrap_or(false)
}

fn place<R: Runtime>(window: &WebviewWindow<R>, (width, height): (f64, f64)) {
  let _ = window.set_size(LogicalSize::new(width, height));
  let monitor = window
    .primary_monitor()
    .ok()
    .flatten()
    .or_else(|| window.current_monitor().ok().flatten());
  if let Some(monitor) = monitor {
    let scale = monitor.scale_factor();
    let size = monitor.size();
    let x = monitor.position().x + ((size.width as f64 - width * scale) / 2.0).round() as i32;
    let y = monitor.position().y + (TOP_MARGIN * scale).round() as i32;
    let _ = window.set_position(PhysicalPosition::new(x, y));
  }
}

fn create<R: Runtime>(app: &AppHandle<R>) {
  if let Some(window) = app.get_webview_window(LABEL) {
    let _ = window.show();
    return;
  }
  let app = app.clone();
  std::thread::spawn(move || {
    let built = WebviewWindowBuilder::new(&app, LABEL, WebviewUrl::App("index.html".into()))
      .title("Crystal OS island")
      .initialization_script(MARKER)
      .additional_browser_args(crate::window::MAIN_BROWSER_ARGS)
      .inner_size(COLLAPSED.0, COLLAPSED.1)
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
        EXPANDED_NOW.store(false, Ordering::SeqCst);
        place(&window, COLLAPSED);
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

fn watch_pointer<R: Runtime>(app: AppHandle<R>) {
  if POLLING.swap(true, Ordering::SeqCst) {
    return;
  }
  std::thread::spawn(move || {
    let mut outside = 0u32;
    while EXPANDED_NOW.load(Ordering::SeqCst) {
      std::thread::sleep(POLL);
      let Some(window) = app.get_webview_window(LABEL) else { break };
      let (Ok(cursor), Ok(origin), Ok(size)) =
        (window.cursor_position(), window.outer_position(), window.outer_size())
      else {
        continue;
      };
      let inside = cursor.x >= origin.x as f64
        && cursor.x < origin.x as f64 + size.width as f64
        && cursor.y >= origin.y as f64
        && cursor.y < origin.y as f64 + size.height as f64;
      if inside {
        outside = 0;
      } else {
        outside += 1;
        if outside >= OUTSIDE_TICKS {
          let _ = window.emit(OUTSIDE_EVENT, ());
        }
      }
    }
    POLLING.store(false, Ordering::SeqCst);
  });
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
    EXPANDED_NOW.store(false, Ordering::SeqCst);
    window.destroy().map_err(|e| e.to_string())?;
  }
  Ok(())
}

#[tauri::command]
pub async fn island_set_expanded<R: Runtime>(app: AppHandle<R>, expanded: bool) -> Result<(), String> {
  let Some(window) = app.get_webview_window(LABEL) else {
    return Ok(());
  };
  EXPANDED_NOW.store(expanded, Ordering::SeqCst);
  place(&window, if expanded { EXPANDED } else { COLLAPSED });
  if expanded {
    watch_pointer(app);
  }
  Ok(())
}
