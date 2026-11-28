use tauri::{AppHandle, Runtime};

pub fn init<R: Runtime>(app: &AppHandle<R>) {
  let _ = app;
}

#[tauri::command]
pub async fn island_enabled() -> bool {
  false
}

#[tauri::command]
pub async fn island_set_enabled<R: Runtime>(app: AppHandle<R>, enabled: bool) -> Result<(), String> {
  let _ = (app, enabled);
  Ok(())
}

#[tauri::command]
pub async fn island_set_expanded<R: Runtime>(app: AppHandle<R>, expanded: bool) -> Result<(), String> {
  let _ = (app, expanded);
  Ok(())
}
