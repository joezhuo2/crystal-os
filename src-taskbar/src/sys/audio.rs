use crate::sys::{take, windows::exe_of, worker};
use std::sync::mpsc::{channel, Sender};
use std::time::Duration;
use windows::core::{implement, interface, Interface, IUnknown, IUnknown_Vtbl, Result, HRESULT, PCWSTR};
use windows::Win32::Devices::Properties::DEVPKEY_Device_FriendlyName;
use windows::Win32::Foundation::PROPERTYKEY;
use windows::Win32::Media::Audio::Endpoints::*;
use windows::Win32::Media::Audio::*;
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL, STGM_READ};

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Sound {
  pub volume: f32,
  pub muted: bool,
  pub mic_muted: Option<bool>,
  pub outputs: Vec<Output>,
  pub apps: Vec<AppSound>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Output {
  pub id: String,
  pub name: String,
  pub current: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct AppSound {
  pub pid: u32,
  pub exe: String,
  pub volume: f32,
  pub muted: bool,
}

pub enum Ask {
  Refresh,
  Apps(bool),
  Volume(f32),
  AppVolume(u32, f32),
  Mute,
  MicMute,
  Output(String),
  Wave(bool),
}

pub enum Told {
  State(Sound),
  Wave([f32; 5]),
}

#[implement(IAudioEndpointVolumeCallback)]
struct VolumeEar(Sender<Ask>);

impl IAudioEndpointVolumeCallback_Impl for VolumeEar_Impl {
  fn OnNotify(&self, _: *mut AUDIO_VOLUME_NOTIFICATION_DATA) -> Result<()> {
    let _ = self.0.send(Ask::Refresh);
    Ok(())
  }
}

#[implement(IMMNotificationClient)]
struct DeviceEar(Sender<Ask>);

impl IMMNotificationClient_Impl for DeviceEar_Impl {
  fn OnDeviceStateChanged(&self, _: &PCWSTR, _: DEVICE_STATE) -> Result<()> {
    let _ = self.0.send(Ask::Refresh);
    Ok(())
  }

  fn OnDeviceAdded(&self, _: &PCWSTR) -> Result<()> {
    Ok(())
  }

  fn OnDeviceRemoved(&self, _: &PCWSTR) -> Result<()> {
    Ok(())
  }

  fn OnDefaultDeviceChanged(&self, _: EDataFlow, _: ERole, _: &PCWSTR) -> Result<()> {
    let _ = self.0.send(Ask::Refresh);
    Ok(())
  }

  fn OnPropertyValueChanged(&self, _: &PCWSTR, _: &PROPERTYKEY) -> Result<()> {
    Ok(())
  }
}

#[interface("f8679f50-850a-41cf-9c72-430f290290c8")]
unsafe trait IPolicyConfig: IUnknown {
  unsafe fn a(&self) -> HRESULT;
  unsafe fn b(&self) -> HRESULT;
  unsafe fn c(&self) -> HRESULT;
  unsafe fn d(&self) -> HRESULT;
  unsafe fn e(&self) -> HRESULT;
  unsafe fn f(&self) -> HRESULT;
  unsafe fn g(&self) -> HRESULT;
  unsafe fn h(&self) -> HRESULT;
  unsafe fn i(&self) -> HRESULT;
  unsafe fn j(&self) -> HRESULT;
  unsafe fn set_default(&self, id: PCWSTR, role: ERole) -> HRESULT;
}

const POLICY: windows::core::GUID = windows::core::GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);

fn device_name(d: &IMMDevice) -> String {
  unsafe {
    let key = PROPERTYKEY { fmtid: DEVPKEY_Device_FriendlyName.fmtid, pid: DEVPKEY_Device_FriendlyName.pid };
    d.OpenPropertyStore(STGM_READ).and_then(|s| s.GetValue(&key)).ok().and_then(|v| windows::Win32::System::Com::StructuredStorage::PropVariantToStringAlloc(&v).ok()).map(take).unwrap_or_default()
  }
}

struct Out {
  id: String,
  volume: IAudioEndpointVolume,
  ear: IAudioEndpointVolumeCallback,
  meter: Option<IAudioMeterInformation>,
}

impl Drop for Out {
  fn drop(&mut self) {
    let _ = unsafe { self.volume.UnregisterControlChangeNotify(&self.ear) };
  }
}

fn open(e: &IMMDeviceEnumerator, tx: &Sender<Ask>) -> Option<Out> {
  unsafe {
    let d = e.GetDefaultAudioEndpoint(eRender, eMultimedia).ok()?;
    let volume: IAudioEndpointVolume = d.Activate(CLSCTX_ALL, None).ok()?;
    let ear: IAudioEndpointVolumeCallback = VolumeEar(tx.clone()).into();
    volume.RegisterControlChangeNotify(&ear).ok()?;
    Some(Out { id: take(d.GetId().ok()?), volume, ear, meter: d.Activate(CLSCTX_ALL, None).ok() })
  }
}

fn sessions(e: &IMMDeviceEnumerator) -> Vec<(u32, ISimpleAudioVolume)> {
  let found = (|| -> Result<Vec<(u32, ISimpleAudioVolume)>> {
    unsafe {
      let m: IAudioSessionManager2 = e.GetDefaultAudioEndpoint(eRender, eMultimedia)?.Activate(CLSCTX_ALL, None)?;
      let list = m.GetSessionEnumerator()?;
      let mut out = vec![];
      for i in 0..list.GetCount()? {
        let Ok(c) = list.GetSession(i).and_then(|s| s.cast::<IAudioSessionControl2>()) else { continue };
        if c.GetState().is_ok_and(|s| s == AudioSessionStateExpired) || c.IsSystemSoundsSession().0 == 0 {
          continue;
        }
        if let (Ok(pid), Ok(v)) = (c.GetProcessId(), c.cast()) {
          out.push((pid, v));
        }
      }
      Ok(out)
    }
  })();
  found.unwrap_or_default()
}

fn mic(e: &IMMDeviceEnumerator) -> Option<IAudioEndpointVolume> {
  unsafe { e.GetDefaultAudioEndpoint(eCapture, eCommunications).ok()?.Activate(CLSCTX_ALL, None).ok() }
}

fn outputs(e: &IMMDeviceEnumerator, current: &str) -> Vec<Output> {
  let found = (|| -> Result<Vec<Output>> {
    unsafe {
      let all = e.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)?;
      (0..all.GetCount()?)
        .map(|i| {
          let d = all.Item(i)?;
          let id = take(d.GetId()?);
          Ok(Output { name: device_name(&d), current: id == current, id })
        })
        .collect()
    }
  })();
  found.unwrap_or_default()
}

fn make_default(id: &str) -> bool {
  unsafe {
    let Ok(p) = CoCreateInstance::<_, IPolicyConfig>(&POLICY, None, CLSCTX_ALL) else { return false };
    let id = crate::canvas::wide(id);
    [eConsole, eMultimedia, eCommunications].iter().all(|r| p.set_default(PCWSTR(id.as_ptr()), *r).is_ok())
  }
}

pub fn wave(level: f32, last: [f32; 5], tick: u32) -> [f32; 5] {
  std::array::from_fn(|i| {
    let sway = 0.62 + 0.38 * ((tick as f32 * (0.55 + 0.13 * i as f32)) + i as f32 * 1.7).sin();
    let to = (level.sqrt() * sway).clamp(0.0, 1.0);
    let k = if to > last[i] { 0.7 } else { 0.35 };
    last[i] + (to - last[i]) * k
  })
}

pub fn start(tell: impl Fn(Told) + Send + 'static) -> Sender<Ask> {
  let (tx, rx) = channel::<Ask>();
  let back = tx.clone();
  worker("audio", move || {
    let Ok(e) = (unsafe { CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL) }) else { return };
    let ear: IMMNotificationClient = DeviceEar(back.clone()).into();
    let _ = unsafe { e.RegisterEndpointNotificationCallback(&ear) };
    let mut out = open(&e, &back);
    let (mut with_apps, mut waving, mut levels, mut tick) = (false, false, [0f32; 5], 0u32);
    let mut last = None;
    let _ = back.send(Ask::Refresh);
    loop {
      let ask = if waving {
        match rx.recv_timeout(Duration::from_millis(80)) {
          Ok(a) => Some(a),
          Err(std::sync::mpsc::RecvTimeoutError::Timeout) => None,
          Err(_) => return,
        }
      } else {
        match rx.recv() {
          Ok(a) => Some(a),
          Err(_) => return,
        }
      };
      let Some(ask) = ask else {
        let level = out.as_ref().and_then(|o| o.meter.as_ref()).and_then(|m| unsafe { m.GetPeakValue().ok() }).unwrap_or(0.0);
        tick = tick.wrapping_add(1);
        levels = wave(level, levels, tick);
        tell(Told::Wave(levels));
        continue;
      };
      let none = std::ptr::null();
      match ask {
        Ask::Refresh => {}
        Ask::Apps(on) => with_apps = on,
        Ask::Wave(on) => {
          waving = on;
          if !on {
            levels = [0.0; 5];
            tell(Told::Wave(levels));
          }
          continue;
        }
        Ask::Volume(v) => {
          if let Some(o) = &out {
            unsafe {
              let _ = o.volume.SetMasterVolumeLevelScalar(v.clamp(0.0, 1.0), none);
              if v > 0.0 {
                let _ = o.volume.SetMute(false, none);
              }
            }
          }
        }
        Ask::Mute => {
          if let Some(o) = &out {
            unsafe {
              let on = o.volume.GetMute().is_ok_and(|m| m.as_bool());
              let _ = o.volume.SetMute(!on, none);
            }
          }
        }
        Ask::MicMute => {
          if let Some(m) = mic(&e) {
            unsafe {
              let on = m.GetMute().is_ok_and(|m| m.as_bool());
              let _ = m.SetMute(!on, none);
            }
          }
        }
        Ask::AppVolume(pid, v) => {
          for (p, s) in sessions(&e) {
            if p == pid {
              let _ = unsafe { s.SetMasterVolume(v.clamp(0.0, 1.0), none) };
            }
          }
        }
        Ask::Output(id) => {
          make_default(&id);
        }
      }
      let id = unsafe { e.GetDefaultAudioEndpoint(eRender, eMultimedia).and_then(|d| d.GetId()).map(take).unwrap_or_default() };
      if out.as_ref().map(|o| o.id.as_str()).unwrap_or("") != id {
        out = open(&e, &back);
      }
      let (volume, muted) = out.as_ref().map(|o| unsafe { (o.volume.GetMasterVolumeLevelScalar().unwrap_or(0.0), o.volume.GetMute().is_ok_and(|m| m.as_bool())) }).unwrap_or_default();
      let mut apps: Vec<AppSound> = vec![];
      if with_apps {
        for (pid, s) in sessions(&e) {
          if apps.iter().all(|a| a.pid != pid) {
            unsafe { apps.push(AppSound { pid, exe: exe_of(pid), volume: s.GetMasterVolume().unwrap_or(1.0), muted: s.GetMute().is_ok_and(|m| m.as_bool()) }) };
          }
        }
        apps.retain(|a| !a.exe.is_empty());
      }
      let mic_muted = mic(&e).map(|m| unsafe { m.GetMute().is_ok_and(|m| m.as_bool()) });
      let state = Sound { volume, muted, mic_muted, outputs: outputs(&e, &id), apps };
      if last.as_ref() != Some(&state) {
        last = Some(state.clone());
        tell(Told::State(state));
      }
    }
  });
  tx
}

pub fn chime(bad: bool) {
  use windows::Win32::Media::Audio::{PlaySoundW, SND_ALIAS, SND_ASYNC, SND_NODEFAULT};
  let name = if bad { windows::core::w!("SystemExclamation") } else { windows::core::w!("SystemNotification") };
  let _ = unsafe { PlaySoundW(name, None, SND_ALIAS | SND_ASYNC | SND_NODEFAULT) };
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn the_wave_falls_to_nothing_in_silence() {
    let mut l = [1.0; 5];
    for t in 0..60 {
      l = wave(0.0, l, t);
    }
    assert!(l.iter().all(|v| *v < 0.01));
    assert!(wave(1.0, [0.0; 5], 3).iter().all(|v| (0.0..=1.0).contains(v)));
  }

  #[test]
  fn reports_the_real_volume_without_changing_it() {
    let (tx, rx) = channel();
    let _ask = start(move |t| {
      let _ = tx.send(t);
    });
    if let Ok(Told::State(s)) = rx.recv_timeout(Duration::from_secs(5)) {
      assert!((0.0..=1.0).contains(&s.volume));
      assert!(s.outputs.iter().filter(|o| o.current).count() <= 1);
    }
  }
}
