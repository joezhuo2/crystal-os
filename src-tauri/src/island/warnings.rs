use serde::Serialize;

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IslandWarning {
  pub kind: String,
  pub message: String,
  pub detail: Option<String>,
}

#[tauri::command]
pub async fn island_warnings() -> Vec<IslandWarning> {
  Vec::new()
}
