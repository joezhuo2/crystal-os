use serde::Serialize;

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IslandGpu {
  pub name: String,
  pub kind: String,
  pub usage: f32,
  pub temp: Option<f32>,
  pub vram_used: Option<u64>,
  pub vram_total: Option<u64>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IslandDisk {
  pub name: String,
  pub mount: String,
  pub used: u64,
  pub total: u64,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IslandBattery {
  pub percent: f32,
  pub charging: bool,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IslandStats {
  pub cpu: f32,
  pub cpu_temp: Option<f32>,
  pub ram: f32,
  pub ram_used: u64,
  pub ram_total: u64,
  pub gpus: Vec<IslandGpu>,
  pub disks: Vec<IslandDisk>,
  pub net_down: u64,
  pub net_up: u64,
  pub battery: Option<IslandBattery>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IslandProcess {
  pub pid: u32,
  pub name: String,
  pub cpu: f32,
  pub memory: u64,
}

#[tauri::command]
pub async fn island_stats() -> IslandStats {
  IslandStats::default()
}

#[tauri::command]
pub async fn island_processes() -> Vec<IslandProcess> {
  Vec::new()
}
