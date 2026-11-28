use serde::Serialize;

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IslandQuote {
  pub symbol: String,
  pub range: String,
  pub price: f64,
  pub change_pct: f64,
  pub currency: Option<String>,
  pub points: Vec<f64>,
}

#[tauri::command]
pub async fn island_quote(symbol: String, range: String) -> Result<IslandQuote, String> {
  let _ = (symbol, range);
  Err("not implemented".into())
}
