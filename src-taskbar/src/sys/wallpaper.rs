use crate::canvas::{pcw, wide};
use crate::lens::Scene;
use crate::sys::{pictures, take};
use windows::core::{Result, HSTRING};
use windows::Win32::Foundation::RECT;
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL};
use windows::Win32::UI::Shell::*;

fn desktop() -> Result<IDesktopWallpaper> {
  unsafe { CoCreateInstance(&DesktopWallpaper, None, CLSCTX_ALL) }
}

fn monitor_id(d: &IDesktopWallpaper, at: RECT) -> Option<Vec<u16>> {
  unsafe {
    (0..d.GetMonitorDevicePathCount().ok()?).find_map(|i| {
      let id = wide(&take(d.GetMonitorDevicePathAt(i).ok()?));
      let r = d.GetMonitorRECT(pcw(&id)).ok()?;
      (r.left == at.left && r.top == at.top).then_some(id)
    })
  }
}

pub fn placed(image: (f32, f32), screen: (f32, f32), how: DESKTOP_WALLPAPER_POSITION) -> (f32, f32, f32, f32) {
  let (iw, ih) = (image.0.max(1.0), image.1.max(1.0));
  let (sw, sh) = screen;
  let (w, h) = match how {
    DWPOS_STRETCH => (sw, sh),
    DWPOS_FIT => {
      let k = (sw / iw).min(sh / ih);
      (iw * k, ih * k)
    }
    DWPOS_CENTER | DWPOS_TILE => (iw, ih),
    _ => {
      let k = (sw / iw).max(sh / ih);
      (iw * k, ih * k)
    }
  };
  if how == DWPOS_TILE {
    (0.0, 0.0, w, h)
  } else {
    ((sw - w) / 2.0, (sh - h) / 2.0, w, h)
  }
}

pub fn scene(at: RECT) -> Scene {
  let (w, h) = ((at.right - at.left).max(1) as usize, (at.bottom - at.top).max(1) as usize);
  let mut ground = [28u8, 24, 24];
  let drawn = (|| -> Option<Scene> {
    let d = desktop().ok()?;
    let c = unsafe { d.GetBackgroundColor().ok()?.0 };
    ground = [(c >> 16) as u8, (c >> 8) as u8, c as u8];
    let id = monitor_id(&d, at)?;
    let path = take(unsafe { d.GetWallpaper(pcw(&id)).ok()? });
    if path.is_empty() {
      return None;
    }
    let how = unsafe { d.GetPosition().unwrap_or(DWPOS_FILL) };
    let (iw, ih) = pictures::size_of_file(&path).ok()?;
    let (span, off) = if how == DWPOS_SPAN {
      let all = unsafe { (0..d.GetMonitorDevicePathCount().ok()?).filter_map(|i| { let id = wide(&take(d.GetMonitorDevicePathAt(i).ok()?)); d.GetMonitorRECT(pcw(&id)).ok() }).collect::<Vec<_>>() };
      let (l, t) = (all.iter().map(|r| r.left).min()?, all.iter().map(|r| r.top).min()?);
      let (r, b) = (all.iter().map(|r| r.right).max()?, all.iter().map(|r| r.bottom).max()?);
      (((r - l) as f32, (b - t) as f32), ((at.left - l) as f32, (at.top - t) as f32))
    } else {
      ((w as f32, h as f32), (0.0, 0.0))
    };
    let (x, y, pw, ph) = placed((iw as f32, ih as f32), span, how);
    let img = pictures::from_file_exact(&path, pw.round() as u32, ph.round() as u32).ok()?;
    let (x, y) = ((x - off.0).round() as i64, (y - off.1).round() as i64);
    let mut px = [ground[0], ground[1], ground[2], 255].repeat(w * h);
    let (iw, ih) = (img.w as i64, img.h as i64);
    for row in 0..h as i64 {
      let mut sy = row - y;
      if how == DWPOS_TILE {
        sy = sy.rem_euclid(ih);
      }
      if sy < 0 || sy >= ih {
        continue;
      }
      for col in 0..w as i64 {
        let mut sx = col - x;
        if how == DWPOS_TILE {
          sx = sx.rem_euclid(iw);
        }
        if sx < 0 || sx >= iw {
          continue;
        }
        let (to, from) = (((row * w as i64 + col) * 4) as usize, ((sy * iw + sx) * 4) as usize);
        px[to..to + 3].copy_from_slice(&img.bgra[from..from + 3]);
      }
    }
    Some(Scene { w, h, bgra: px })
  })();
  drawn.unwrap_or_else(|| Scene::flat(w, h, ground))
}

pub fn current(at: RECT) -> Option<String> {
  let d = desktop().ok()?;
  let id = monitor_id(&d, at)?;
  Some(take(unsafe { d.GetWallpaper(pcw(&id)).ok()? })).filter(|p| !p.is_empty())
}

pub fn set(path: &str) -> bool {
  desktop().and_then(|d| unsafe { d.SetWallpaper(None, &HSTRING::from(path)) }).is_ok()
}

const PICTURES: [&str; 7] = ["jpg", "jpeg", "png", "bmp", "webp", "heic", "jfif"];

pub fn neighbours(path: &str) -> Vec<String> {
  let Some(dir) = std::path::Path::new(path).parent() else { return vec![] };
  let mut all: Vec<String> = std::fs::read_dir(dir)
    .into_iter()
    .flatten()
    .flatten()
    .map(|e| e.path())
    .filter(|p| p.extension().is_some_and(|e| PICTURES.contains(&e.to_string_lossy().to_lowercase().as_str())))
    .map(|p| p.to_string_lossy().into_owned())
    .take(400)
    .collect();
  all.sort_by_key(|p| p.to_lowercase());
  all
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn placement_follows_windows() {
    let s = (1920.0, 1080.0);
    assert_eq!(placed((1000.0, 1000.0), s, DWPOS_FILL), (0.0, -420.0, 1920.0, 1920.0));
    assert_eq!(placed((1000.0, 1000.0), s, DWPOS_FIT), (420.0, 0.0, 1080.0, 1080.0));
    assert_eq!(placed((1000.0, 500.0), s, DWPOS_STRETCH), (0.0, 0.0, 1920.0, 1080.0));
    assert_eq!(placed((100.0, 80.0), s, DWPOS_CENTER), (910.0, 500.0, 100.0, 80.0));
    assert_eq!(placed((100.0, 80.0), s, DWPOS_TILE), (0.0, 0.0, 100.0, 80.0));
  }

  #[test]
  fn an_unknown_screen_still_gets_a_ground() {
    crate::sys::com_worker();
    let s = scene(RECT { left: -99999, top: -99999, right: -99899, bottom: -99949 });
    assert_eq!((s.w, s.h), (100, 50));
  }
}
