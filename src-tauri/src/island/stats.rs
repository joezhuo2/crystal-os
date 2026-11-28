use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde::Serialize;
use sysinfo::{
  CpuRefreshKind, DiskRefreshKind, Disks, Networks, ProcessRefreshKind, ProcessesToUpdate, System,
};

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

const CACHE_TTL: Duration = Duration::from_millis(1000);

struct Sampler {
  sys: System,
  networks: Networks,
  last_net: Instant,
  last: Option<(Instant, IslandStats)>,
  #[cfg(windows)]
  gpu: Option<win::Gpu>,
}

impl Sampler {
  fn new() -> Self {
    let mut sys = System::new();
    sys.refresh_cpu_usage();
    Self {
      sys,
      networks: Networks::new_with_refreshed_list(),
      last_net: Instant::now(),
      last: None,
      #[cfg(windows)]
      gpu: win::Gpu::new(),
    }
  }

  fn sample(&mut self) -> IslandStats {
    if let Some((at, stats)) = &self.last {
      if at.elapsed() < CACHE_TTL {
        return stats.clone();
      }
    }
    self.sys.refresh_cpu_usage();
    self.sys.refresh_memory();
    self.networks.refresh(true);
    let secs = self.last_net.elapsed().as_secs_f64().max(0.001);
    self.last_net = Instant::now();
    let (down, up) = self
      .networks
      .iter()
      .fold((0u64, 0u64), |(d, u), (_, n)| (d + n.received(), u + n.transmitted()));

    let ram_total = self.sys.total_memory();
    let ram_used = self.sys.used_memory();

    #[cfg(windows)]
    let (gpus, cpu_temp) = self.gpu.as_ref().map(win::Gpu::read).unwrap_or_default();
    #[cfg(not(windows))]
    let (gpus, cpu_temp) = (Vec::new(), None);

    let stats = IslandStats {
      cpu: self.sys.global_cpu_usage().clamp(0.0, 100.0),
      cpu_temp,
      ram: percent(ram_used, ram_total),
      ram_used,
      ram_total,
      gpus,
      disks: disks(),
      net_down: rate(down, secs),
      net_up: rate(up, secs),
      battery: battery(),
    };
    self.last = Some((Instant::now(), stats.clone()));
    stats
  }
}

fn percent(used: u64, total: u64) -> f32 {
  if total == 0 {
    0.0
  } else {
    (used as f64 / total as f64 * 100.0).clamp(0.0, 100.0) as f32
  }
}

fn rate(bytes: u64, secs: f64) -> u64 {
  (bytes as f64 / secs) as u64
}

fn disks() -> Vec<IslandDisk> {
  let mut out: Vec<IslandDisk> =
    Disks::new_with_refreshed_list_specifics(DiskRefreshKind::nothing().with_storage())
      .iter()
      .filter(|d| d.total_space() > 0 && !d.is_removable())
      .map(|d| {
        let mount = d.mount_point().to_string_lossy().into_owned();
        IslandDisk {
          name: mount.trim_end_matches(['\\', '/']).to_string(),
          mount,
          used: d.total_space().saturating_sub(d.available_space()),
          total: d.total_space(),
        }
      })
      .collect();
  out.sort_by(|a, b| a.mount.cmp(&b.mount));
  out
}

#[cfg(windows)]
fn battery() -> Option<IslandBattery> {
  use windows_sys::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
  const NO_BATTERY: u8 = 128;
  const CHARGING: u8 = 8;
  const UNKNOWN: u8 = 255;
  let mut s: SYSTEM_POWER_STATUS = unsafe { std::mem::zeroed() };
  let ok = unsafe { GetSystemPowerStatus(&mut s) } != 0;
  (ok && s.BatteryFlag != UNKNOWN && s.BatteryFlag & NO_BATTERY == 0 && s.BatteryLifePercent <= 100)
    .then(|| IslandBattery {
      percent: f32::from(s.BatteryLifePercent),
      charging: s.ACLineStatus == 1 || s.BatteryFlag & CHARGING != 0,
    })
}

#[cfg(not(windows))]
fn battery() -> Option<IslandBattery> {
  None
}

fn sampler() -> &'static Mutex<Sampler> {
  static S: OnceLock<Mutex<Sampler>> = OnceLock::new();
  S.get_or_init(|| Mutex::new(Sampler::new()))
}

pub fn sample() -> IslandStats {
  sampler().lock().map(|mut s| s.sample()).unwrap_or_default()
}

fn procs() -> &'static Mutex<System> {
  static P: OnceLock<Mutex<System>> = OnceLock::new();
  P.get_or_init(|| {
    let mut sys = System::new();
    sys.refresh_cpu_list(CpuRefreshKind::nothing());
    Mutex::new(sys)
  })
}

fn top_processes() -> Vec<IslandProcess> {
  let Ok(mut sys) = procs().lock() else {
    return Vec::new();
  };
  sys.refresh_processes_specifics(
    ProcessesToUpdate::All,
    true,
    ProcessRefreshKind::nothing().with_cpu().with_memory(),
  );
  let cores = sys.cpus().len().max(1) as f32;
  let mut list: Vec<IslandProcess> = sys
    .processes()
    .values()
    .map(|p| IslandProcess {
      pid: p.pid().as_u32(),
      name: p.name().to_string_lossy().into_owned(),
      cpu: (p.cpu_usage() / cores).clamp(0.0, 100.0),
      memory: p.memory(),
    })
    .collect();
  list.sort_by(|a, b| b.cpu.total_cmp(&a.cpu).then(b.memory.cmp(&a.memory)));
  list.truncate(50);
  list
}

#[tauri::command]
pub async fn island_stats() -> IslandStats {
  tauri::async_runtime::spawn_blocking(sample)
    .await
    .unwrap_or_default()
}

#[tauri::command]
pub async fn island_processes() -> Vec<IslandProcess> {
  tauri::async_runtime::spawn_blocking(top_processes)
    .await
    .unwrap_or_default()
}

#[cfg(windows)]
mod win {
  use std::collections::HashMap;

  use windows_sys::Win32::System::Performance::{
    PDH_FMT_COUNTERVALUE_ITEM_W, PDH_FMT_DOUBLE, PDH_MORE_DATA,
    PdhAddEnglishCounterW, PdhCloseQuery, PdhCollectQueryData, PdhGetFormattedCounterArrayW,
    PdhOpenQueryW,
  };

  use super::IslandGpu;

  const THERMAL: usize = 0;
  const ENGINE: usize = 1;
  const VRAM: usize = 2;
  const PATHS: [&str; 3] = [
    r"\Thermal Zone Information(*)\High Precision Temperature",
    r"\GPU Engine(*)\Utilization Percentage",
    r"\GPU Adapter Memory(*)\Dedicated Usage",
  ];
  const INTEGRATED_BELOW: u64 = 1024 * 1024 * 1024;

  type QueryHandle = isize;
  type CounterHandle = isize;

  struct Query {
    query: QueryHandle,
    counters: Vec<Option<CounterHandle>>,
  }

  unsafe impl Send for Query {}

  impl Query {
    fn new() -> Option<Self> {
      unsafe {
        let mut query: QueryHandle = std::mem::zeroed();
        if PdhOpenQueryW(std::ptr::null(), 0, &mut query) != 0 {
          return None;
        }
        let counters = PATHS
          .iter()
          .map(|p| {
            let mut c: CounterHandle = std::mem::zeroed();
            let path: Vec<u16> = p.encode_utf16().chain(std::iter::once(0)).collect();
            (PdhAddEnglishCounterW(query, path.as_ptr(), 0, &mut c) == 0).then_some(c)
          })
          .collect();
        PdhCollectQueryData(query);
        Some(Self { query, counters })
      }
    }

    fn collect(&self) -> bool {
      unsafe { PdhCollectQueryData(self.query) == 0 }
    }

    fn items(&self, index: usize) -> Vec<(String, f64)> {
      let Some(Some(counter)) = self.counters.get(index).copied() else {
        return Vec::new();
      };
      unsafe {
        let (mut size, mut count) = (0u32, 0u32);
        let r = PdhGetFormattedCounterArrayW(
          counter,
          PDH_FMT_DOUBLE,
          &mut size,
          &mut count,
          std::ptr::null_mut(),
        );
        if r != PDH_MORE_DATA || size == 0 {
          return Vec::new();
        }
        let item = std::mem::size_of::<PDH_FMT_COUNTERVALUE_ITEM_W>();
        let mut buf: Vec<PDH_FMT_COUNTERVALUE_ITEM_W> =
          vec![std::mem::zeroed(); (size as usize).div_ceil(item)];
        if PdhGetFormattedCounterArrayW(
          counter,
          PDH_FMT_DOUBLE,
          &mut size,
          &mut count,
          buf.as_mut_ptr(),
        ) != 0
        {
          return Vec::new();
        }
        buf[..count as usize]
          .iter()
          .filter(|i| i.FmtValue.CStatus == 0)
          .map(|i| {
            let mut len = 0;
            while *i.szName.add(len) != 0 {
              len += 1;
            }
            let name = String::from_utf16_lossy(std::slice::from_raw_parts(i.szName, len));
            (name, i.FmtValue.Anonymous.doubleValue)
          })
          .collect()
      }
    }
  }

  impl Drop for Query {
    fn drop(&mut self) {
      unsafe {
        PdhCloseQuery(self.query);
      }
    }
  }

  struct Adapter {
    key: String,
    luid: (i32, u32),
    name: String,
    dedicated: u64,
  }

  pub struct Gpu {
    query: Query,
    adapters: Vec<Adapter>,
  }

  impl Gpu {
    pub fn new() -> Option<Self> {
      Some(Self {
        query: Query::new()?,
        adapters: adapters(),
      })
    }

    pub fn read(&self) -> (Vec<IslandGpu>, Option<f32>) {
      if !self.query.collect() {
        return (Vec::new(), None);
      }
      let usage = usage_by_adapter(&self.query.items(ENGINE));
      let vram = vram_by_adapter(&self.query.items(VRAM));
      let cpu_temp = self
        .query
        .items(THERMAL)
        .into_iter()
        .filter_map(|(_, dk)| decikelvin_to_c(dk))
        .reduce(f32::max);
      let gpus = self
        .adapters
        .iter()
        .map(|a| IslandGpu {
          name: a.name.clone(),
          kind: kind_for(a.dedicated).to_string(),
          usage: usage.get(&a.key).copied().unwrap_or(0.0),
          temp: adapter_temp(a.luid),
          vram_used: vram.get(&a.key).copied(),
          vram_total: (a.dedicated > 0).then_some(a.dedicated),
        })
        .collect();
      (gpus, cpu_temp)
    }
  }

  pub fn kind_for(dedicated: u64) -> &'static str {
    if dedicated < INTEGRATED_BELOW {
      "integrated"
    } else {
      "discrete"
    }
  }

  pub fn decikelvin_to_c(dk: f64) -> Option<f32> {
    let c = dk / 10.0 - 273.15;
    (c > 0.0 && c < 150.0).then(|| ((c * 10.0).round() / 10.0) as f32)
  }

  pub fn luid_key(instance: &str) -> Option<String> {
    let lower = instance.to_ascii_lowercase();
    let rest = &lower[lower.find("luid_")? + 5..];
    let mut parts = rest.splitn(3, '_');
    let (high, low) = (parts.next()?, parts.next()?);
    let is_hex = |s: &str| {
      s.starts_with("0x") && s.len() > 2 && s[2..].chars().all(|c| c.is_ascii_hexdigit())
    };
    (is_hex(high) && is_hex(low)).then(|| format!("{high}_{low}"))
  }

  fn luid_key_from_parts(high: i32, low: u32) -> String {
    format!("0x{:08x}_0x{:08x}", high as u32, low)
  }

  pub fn usage_by_adapter(items: &[(String, f64)]) -> HashMap<String, f32> {
    let mut per_type: HashMap<(String, &str), f64> = HashMap::new();
    for (name, value) in items {
      let Some(luid) = luid_key(name) else { continue };
      let engtype = name.rsplit_once("engtype_").map_or("other", |(_, t)| t);
      *per_type.entry((luid, engtype)).or_default() += value.max(0.0);
    }
    let mut out: HashMap<String, f32> = HashMap::new();
    for ((luid, _), sum) in per_type {
      let slot = out.entry(luid).or_insert(0.0);
      *slot = slot.max(sum.min(100.0) as f32);
    }
    out
  }

  pub fn vram_by_adapter(items: &[(String, f64)]) -> HashMap<String, u64> {
    let mut out: HashMap<String, u64> = HashMap::new();
    for (name, value) in items {
      if let Some(luid) = luid_key(name) {
        *out.entry(luid).or_default() += value.max(0.0) as u64;
      }
    }
    out
  }

  fn adapters() -> Vec<Adapter> {
    use windows_sys::Wdk::Graphics::Direct3D::{
      D3DKMT_ADAPTERINFO, D3DKMT_ADAPTERREGISTRYINFO, D3DKMT_CLOSEADAPTER, D3DKMT_ENUMADAPTERS2,
      D3DKMT_QUERYADAPTERINFO, D3DKMT_SEGMENTSIZEINFO, D3DKMTCloseAdapter, D3DKMTEnumAdapters2,
      D3DKMTQueryAdapterInfo, KMTQAITYPE_ADAPTERREGISTRYINFO, KMTQAITYPE_GETSEGMENTSIZE,
    };
    let mut out = Vec::new();
    unsafe {
      let mut e: D3DKMT_ENUMADAPTERS2 = std::mem::zeroed();
      if D3DKMTEnumAdapters2(&mut e) != 0 || e.NumAdapters == 0 {
        return out;
      }
      let mut list: Vec<D3DKMT_ADAPTERINFO> = vec![std::mem::zeroed(); e.NumAdapters as usize];
      e.pAdapters = list.as_mut_ptr();
      if D3DKMTEnumAdapters2(&mut e) != 0 {
        return out;
      }
      for a in &list[..e.NumAdapters as usize] {
        let mut reg: D3DKMT_ADAPTERREGISTRYINFO = std::mem::zeroed();
        let mut q = D3DKMT_QUERYADAPTERINFO {
          hAdapter: a.hAdapter,
          Type: KMTQAITYPE_ADAPTERREGISTRYINFO,
          pPrivateDriverData: (&mut reg as *mut D3DKMT_ADAPTERREGISTRYINFO).cast(),
          PrivateDriverDataSize: std::mem::size_of::<D3DKMT_ADAPTERREGISTRYINFO>() as u32,
        };
        let name = if D3DKMTQueryAdapterInfo(&mut q) == 0 {
          let s = &reg.AdapterString;
          let len = s.iter().position(|&c| c == 0).unwrap_or(s.len());
          String::from_utf16_lossy(&s[..len]).trim().to_string()
        } else {
          String::new()
        };
        let mut seg: D3DKMT_SEGMENTSIZEINFO = std::mem::zeroed();
        let mut q = D3DKMT_QUERYADAPTERINFO {
          hAdapter: a.hAdapter,
          Type: KMTQAITYPE_GETSEGMENTSIZE,
          pPrivateDriverData: (&mut seg as *mut D3DKMT_SEGMENTSIZEINFO).cast(),
          PrivateDriverDataSize: std::mem::size_of::<D3DKMT_SEGMENTSIZEINFO>() as u32,
        };
        let dedicated = if D3DKMTQueryAdapterInfo(&mut q) == 0 {
          seg.DedicatedVideoMemorySize
        } else {
          0
        };
        D3DKMTCloseAdapter(&D3DKMT_CLOSEADAPTER {
          hAdapter: a.hAdapter,
        });
        if name.is_empty() || name.contains("Basic Render") {
          continue;
        }
        let luid = (a.AdapterLuid.HighPart, a.AdapterLuid.LowPart);
        out.push(Adapter {
          key: luid_key_from_parts(luid.0, luid.1),
          luid,
          name,
          dedicated,
        });
      }
    }
    out
  }

  fn adapter_temp(luid: (i32, u32)) -> Option<f32> {
    use windows_sys::Wdk::Graphics::Direct3D::{
      D3DKMT_ADAPTER_PERFDATA, D3DKMT_CLOSEADAPTER, D3DKMT_OPENADAPTERFROMLUID,
      D3DKMT_QUERYADAPTERINFO, D3DKMTCloseAdapter, D3DKMTOpenAdapterFromLuid,
      D3DKMTQueryAdapterInfo, KMTQAITYPE_ADAPTERPERFDATA,
    };
    use windows_sys::Win32::Foundation::LUID;
    unsafe {
      let mut open = D3DKMT_OPENADAPTERFROMLUID {
        AdapterLuid: LUID {
          LowPart: luid.1,
          HighPart: luid.0,
        },
        hAdapter: 0,
      };
      if D3DKMTOpenAdapterFromLuid(&mut open) != 0 {
        return None;
      }
      let mut perf: D3DKMT_ADAPTER_PERFDATA = std::mem::zeroed();
      let mut q = D3DKMT_QUERYADAPTERINFO {
        hAdapter: open.hAdapter,
        Type: KMTQAITYPE_ADAPTERPERFDATA,
        pPrivateDriverData: (&mut perf as *mut D3DKMT_ADAPTER_PERFDATA).cast(),
        PrivateDriverDataSize: std::mem::size_of::<D3DKMT_ADAPTER_PERFDATA>() as u32,
      };
      let ok = D3DKMTQueryAdapterInfo(&mut q) == 0;
      D3DKMTCloseAdapter(&D3DKMT_CLOSEADAPTER {
        hAdapter: open.hAdapter,
      });
      let c = perf.Temperature as f64 / 10.0;
      (ok && c > 0.0 && c < 150.0).then_some(c as f32)
    }
  }

  #[cfg(test)]
  mod tests {
    use super::*;

    #[test]
    fn classifies_adapter_kind() {
      assert_eq!(kind_for(0), "integrated");
      assert_eq!(kind_for(512 * 1024 * 1024), "integrated");
      assert_eq!(kind_for(8 * 1024 * 1024 * 1024), "discrete");
    }

    #[test]
    fn parses_luid_keys() {
      assert_eq!(
        luid_key("pid_12_luid_0x00000000_0x00012980_phys_0_eng_3_engtype_3D").as_deref(),
        Some("0x00000000_0x00012980")
      );
      assert_eq!(luid_key("_Total"), None);
      assert_eq!(luid_key_from_parts(0, 0x14A02), "0x00000000_0x00014a02");
    }

    #[test]
    fn converts_decikelvin() {
      assert_eq!(decikelvin_to_c(3231.5), Some(50.0));
      assert_eq!(decikelvin_to_c(0.0), None);
    }

    #[test]
    fn usage_is_busiest_engine_per_adapter() {
      let items = vec![
        ("pid_1_luid_0x00000000_0x0000000a_phys_0_eng_0_engtype_3D".to_string(), 30.0),
        ("pid_2_luid_0x00000000_0x0000000a_phys_0_eng_0_engtype_3D".to_string(), 20.0),
        ("pid_2_luid_0x00000000_0x0000000a_phys_0_eng_1_engtype_Copy".to_string(), 5.0),
      ];
      let u = usage_by_adapter(&items);
      assert_eq!(u["0x00000000_0x0000000a"], 50.0);
    }

    #[test]
    fn sums_vram_per_adapter() {
      let items = vec![
        ("luid_0x00000000_0x0000000a_phys_0".to_string(), 100.0),
        ("luid_0x00000000_0x0000000a_phys_1".to_string(), 50.0),
      ];
      assert_eq!(vram_by_adapter(&items)["0x00000000_0x0000000a"], 150);
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn samples_this_machine_without_panicking() {
    sample();
    std::thread::sleep(std::time::Duration::from_millis(1200));
    let stats = sample();
    assert!(stats.ram_total > 0);
    assert!((0.0..=100.0).contains(&stats.cpu));
    assert!(!top_processes().is_empty());
  }

  #[test]
  fn percent_handles_zero_total() {
    assert_eq!(percent(1, 0), 0.0);
    assert_eq!(percent(50, 200), 25.0);
  }

  #[test]
  fn rate_is_bytes_per_second() {
    assert_eq!(rate(4000, 2.0), 2000);
  }
}
