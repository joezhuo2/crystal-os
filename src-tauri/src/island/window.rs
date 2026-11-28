use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::time::Duration;

use tauri::{
  AppHandle, Emitter, Manager, PhysicalPosition, Runtime, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

const LABEL: &str = "island";
const MARKER: &str = "window.__CRYSTAL_ISLAND__ = true;";
const SETTINGS_KEY: &str = "islandEnabled";
const PILL: (f64, f64) = (300.0, 36.0);
const PANEL: (f64, f64) = (440.0, 400.0);
const TOP_MARGIN: f64 = 6.0;
const POLL: Duration = Duration::from_millis(50);
const IN_EVENT: &str = "island://pointer-in";
const OUT_EVENT: &str = "island://pointer-out";
const OUTSIDE_TICKS: u32 = 6;

static EXPANDED_NOW: AtomicBool = AtomicBool::new(false);
static GENERATION: AtomicU32 = AtomicU32::new(0);

fn enabled_flag<R: Runtime>(app: &AppHandle<R>) -> bool {
  crate::settings::get_bool(app, SETTINGS_KEY).unwrap_or(false)
}

fn place<R: Runtime>(window: &WebviewWindow<R>) {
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
  let _ = window.set_ignore_cursor_events(!expanded);
}

fn hit(x: f64, y: f64, width: f64, height: f64, scale: f64, expanded: bool) -> bool {
  if expanded {
    return x >= 0.0 && x < width && y >= 0.0 && y < height;
  }
  let pill_width = PILL.0 * scale;
  let left = (width - pill_width) / 2.0;
  x >= left && x < left + pill_width && y >= 0.0 && y < PILL.1 * scale
}

fn watch_pointer<R: Runtime>(window: WebviewWindow<R>, generation: u32) {
  std::thread::spawn(move || {
    let mut outside = 0u32;
    while GENERATION.load(Ordering::SeqCst) == generation {
      std::thread::sleep(POLL);
      let (Ok(cursor), Ok(origin), Ok(size), Ok(scale)) = (
        window.cursor_position(),
        window.outer_position(),
        window.outer_size(),
        window.scale_factor(),
      ) else {
        continue;
      };
      let expanded = EXPANDED_NOW.load(Ordering::SeqCst);
      let inside = hit(
        cursor.x - origin.x as f64,
        cursor.y - origin.y as f64,
        size.width as f64,
        size.height as f64,
        scale,
        expanded,
      );
      if !expanded {
        outside = 0;
        if inside {
          set_expanded(&window, true);
          let _ = window.emit(IN_EVENT, ());
        }
      } else if inside {
        outside = 0;
      } else {
        outside += 1;
        if outside >= OUTSIDE_TICKS {
          let _ = window.emit(OUT_EVENT, ());
        }
      }
    }
  });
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

#[cfg(test)]
mod tests {
  use super::hit;

  #[test]
  fn collapsed_hit_area_is_the_centred_pill() {
    assert!(hit(220.0, 10.0, 440.0, 400.0, 1.0, false));
    assert!(!hit(60.0, 10.0, 440.0, 400.0, 1.0, false));
    assert!(!hit(220.0, 40.0, 440.0, 400.0, 1.0, false));
    assert!(hit(150.0, 60.0, 880.0, 800.0, 2.0, false));
  }

  #[test]
  fn expanded_hit_area_is_the_whole_window() {
    assert!(hit(60.0, 300.0, 440.0, 400.0, 1.0, true));
    assert!(!hit(-1.0, 10.0, 440.0, 400.0, 1.0, true));
    assert!(!hit(10.0, 400.0, 440.0, 400.0, 1.0, true));
  }
}
