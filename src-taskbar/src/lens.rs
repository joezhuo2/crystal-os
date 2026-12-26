use crate::geom::Rect;
use std::sync::OnceLock;

const REACH: f32 = 1.18;
const SPLIT: f32 = 0.03;
const CLEAR: f32 = 0.8;
const CARD_RIM: f32 = 40.0;
const CARD_FADE: f32 = 20.0;
const FROST_LIFT: f32 = 0.004;
const FROST_MOST: [f32; 2] = [0.15, 0.12];
const FROST_BLUR: [f32; 2] = [0.5, 0.75];
const VEIL: f32 = 0.36;
const GRAIN: f32 = 0.05;
const BLUR_STEP: usize = 4;
const ROUGH: f32 = 2.0;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Kind {
  Bar,
  Panel,
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Look {
  pub kind: Kind,
  pub dark: bool,
  pub scale: f32,
  pub fine: bool,
}

pub struct Scene {
  pub w: usize,
  pub h: usize,
  pixels: Vec<[u8; 4]>,
  soft: Vec<[f32; 3]>,
  soft_w: usize,
  soft_h: usize,
}

struct Tables {
  linear: [f32; 256],
  encoded: Vec<u8>,
}

fn tables() -> &'static Tables {
  static T: OnceLock<Tables> = OnceLock::new();
  T.get_or_init(|| {
    let mut linear = [0f32; 256];
    for (i, v) in linear.iter_mut().enumerate() {
      let c = i as f32 / 255.0;
      *v = if c <= 0.04045 { c / 12.92 } else { ((c + 0.055) / 1.055).powf(2.4) };
    }
    let encoded = (0..=4095)
      .map(|i| {
        let c = i as f32 / 4095.0;
        let s = if c <= 0.0031308 { c * 12.92 } else { 1.055 * c.powf(1.0 / 2.4) - 0.055 };
        (s.clamp(0.0, 1.0) * 255.0).round() as u8
      })
      .collect();
    Tables { linear, encoded }
  })
}

fn encode(v: f32) -> u8 {
  tables().encoded[(v.clamp(0.0, 1.0) * 4095.0) as usize]
}

fn smoothstep(a: f32, b: f32, x: f32) -> f32 {
  let t = ((x - a) / (b - a)).clamp(0.0, 1.0);
  t * t * (3.0 - 2.0 * t)
}

fn mix(a: f32, b: f32, t: f32) -> f32 {
  a + (b - a) * t
}

fn luma(c: [f32; 3]) -> f32 {
  c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722
}

impl Scene {
  pub fn new(w: usize, h: usize, bgra: &[u8]) -> Scene {
    let pixels: Vec<[u8; 4]> = bgra.chunks_exact(4).map(|p| [p[0], p[1], p[2], p[3]]).collect();
    assert_eq!(pixels.len(), w * h);
    let (soft_w, soft_h) = (w.div_ceil(BLUR_STEP).max(1), h.div_ceil(BLUR_STEP).max(1));
    let t = tables();
    let mut soft = vec![[0f32; 3]; soft_w * soft_h];
    for sy in 0..soft_h {
      for sx in 0..soft_w {
        let (mut sum, mut n) = ([0f32; 3], 0f32);
        for y in (sy * BLUR_STEP..((sy + 1) * BLUR_STEP).min(h)).step_by(4) {
          for x in (sx * BLUR_STEP..((sx + 1) * BLUR_STEP).min(w)).step_by(4) {
            let p = pixels[y * w + x];
            for c in 0..3 {
              sum[c] += t.linear[p[2 - c] as usize];
            }
            n += 1.0;
          }
        }
        soft[sy * soft_w + sx] = sum.map(|v| v / n.max(1.0));
      }
    }
    soft = blur(&soft, soft_w, soft_h);
    Scene { w, h, pixels, soft, soft_w, soft_h }
  }

  pub fn flat(w: usize, h: usize, bgr: [u8; 3]) -> Scene {
    Scene::new(w, h, &[bgr[0], bgr[1], bgr[2], 255].repeat(w * h))
  }

  fn at(&self, x: f32, y: f32, channel: usize) -> f32 {
    let t = &tables().linear;
    let (x, y) = ((x - 0.5).clamp(0.0, (self.w - 1) as f32), (y - 0.5).clamp(0.0, (self.h - 1) as f32));
    let (x0, y0) = (x as usize, y as usize);
    let (x1, y1) = ((x0 + 1).min(self.w - 1), (y0 + 1).min(self.h - 1));
    let (fx, fy) = (x - x0 as f32, y - y0 as f32);
    let p = |x: usize, y: usize| t[self.pixels[y * self.w + x][2 - channel] as usize];
    mix(mix(p(x0, y0), p(x1, y0), fx), mix(p(x0, y1), p(x1, y1), fx), fy)
  }

  fn soft_at(&self, x: f32, y: f32) -> [f32; 3] {
    let k = BLUR_STEP as f32;
    let (x, y) = ((x / k - 0.5).clamp(0.0, (self.soft_w - 1) as f32), (y / k - 0.5).clamp(0.0, (self.soft_h - 1) as f32));
    let (x0, y0) = (x as usize, y as usize);
    let (x1, y1) = ((x0 + 1).min(self.soft_w - 1), (y0 + 1).min(self.soft_h - 1));
    let (fx, fy) = (x - x0 as f32, y - y0 as f32);
    let p = |x: usize, y: usize| self.soft[y * self.soft_w + x];
    let (a, b, c, d) = (p(x0, y0), p(x1, y0), p(x0, y1), p(x1, y1));
    std::array::from_fn(|i| mix(mix(a[i], b[i], fx), mix(c[i], d[i], fx), fy))
  }
}

fn blur(src: &[[f32; 3]], w: usize, h: usize) -> Vec<[f32; 3]> {
  let pass = |src: &[[f32; 3]], dx: isize, dy: isize| -> Vec<[f32; 3]> {
    let mut out = vec![[0f32; 3]; src.len()];
    for y in 0..h as isize {
      for x in 0..w as isize {
        let mut sum = [0f32; 3];
        for k in -2..=2isize {
          let (px, py) = ((x + dx * k).clamp(0, w as isize - 1), (y + dy * k).clamp(0, h as isize - 1));
          let p = src[(py * w as isize + px) as usize];
          for c in 0..3 {
            sum[c] += p[c] / 5.0;
          }
        }
        out[(y * w as isize + x) as usize] = sum;
      }
    }
    out
  };
  pass(&pass(src, 1, 0), 0, 1)
}

fn edge(px: f32, py: f32, half: (f32, f32), r: f32) -> f32 {
  let (cx, cy) = (px.abs() - half.0 + r, py.abs() - half.1 + r);
  cx.max(0.0).hypot(cy.max(0.0)) + cx.max(cy).min(0.0) - r
}

fn bend(d: f32, tall: f32) -> f32 {
  1.0 - 0.93 / (1.0 + (1.7 * (d / tall + 0.035) / 0.145).exp())
}

fn folded(p: f32, half: f32) -> f32 {
  let span = half * 4.0;
  let t = p + half;
  let w = t - span * (t / span).floor();
  half - (w - half * 2.0).abs()
}

fn outward(px: f32, py: f32, half: (f32, f32), r: f32) -> (f32, f32) {
  let (cx, cy) = (px.abs() - half.0 + r, py.abs() - half.1 + r);
  let (x, y) = if cx.min(cy) > 0.0 {
    let l = cx.hypot(cy).max(0.001);
    (cx / l, cy / l)
  } else if cx > cy {
    (1.0, 0.0)
  } else {
    (0.0, 1.0)
  };
  (x * px.signum(), y * py.signum())
}

fn frost(c: [f32; 3], most: f32) -> [f32; 3] {
  let l = luma(c);
  let to = FROST_LIFT + (most - FROST_LIFT) * (1.0 - (-l / most).exp());
  c.map(|v| if l > 0.0005 { v * to / l } else { to })
}

fn grain(x: usize, y: usize) -> f32 {
  let n = (x as u32).wrapping_mul(0x9e37_79b1) ^ (y as u32).wrapping_mul(0x85eb_ca77);
  let n = (n ^ n >> 15).wrapping_mul(0xc2b2_ae3d);
  (n >> 16) as f32 / 65535.0 - 0.5
}

pub fn render(scene: &Scene, shape: Rect, radius: f32, look: Look) -> (u32, u32, Vec<u8>) {
  let step = if look.fine { 1.0 } else { ROUGH };
  let (w, h) = ((shape.w / step).ceil().max(1.0) as usize, (shape.h / step).ceil().max(1.0) as usize);
  let half = (shape.w / 2.0, shape.h / 2.0);
  let r = radius.min(half.0).min(half.1);
  let card = look.kind == Kind::Panel;
  let tall = shape.w.min(shape.h).min(if card { CARD_RIM * look.scale } else { f32::MAX });
  let fade = half.0.min(half.1).min(CARD_FADE * look.scale);
  let (mx, my) = (shape.x + half.0, shape.y + half.1);
  let taps: &[(f32, f32)] = if look.fine { &[(-0.25, -0.25), (0.25, -0.25), (-0.25, 0.25), (0.25, 0.25)] } else { &[(0.0, 0.0)] };
  let line = |iy: usize, out: &mut [u8]| {
    let py = (iy as f32 + 0.5) * step - half.1;
    for ix in 0..w {
      let px = (ix as f32 + 0.5) * step - half.0;
      let d = edge(px, py, half, r);
      let soft = scene.soft_at(mx + px, my + py);
      let (bare, rim) = if card && d < -fade {
        (soft, 0.0)
      } else {
        let mut lensed = [0f32; 3];
        for (tx, ty) in taps {
          let (ax, ay) = (px + tx, py + ty);
          let (ox, oy) = if card { outward(ax, ay, half, r) } else { (ax / half.0, ay / half.1) };
          let k = bend(edge(ax, ay, half, r), tall) * REACH * tall;
          for (c, v) in lensed.iter_mut().enumerate() {
            let k = k * (1.0 - SPLIT * c as f32);
            *v += scene.at(mx + folded(ax + ox * k, half.0), my + folded(ay + oy * k, half.1), c);
          }
        }
        let rim = if card { (1.0 - smoothstep(0.0, 1.0, -d / fade)).powf(1.5) } else { smoothstep(0.12, 0.6, bend(d, tall)) };
        (lensed.map(|v| v / taps.len() as f32), rim)
      };
      let top = (0.5 - py / half.1 * 0.5).clamp(0.0, 1.0);
      let lit = smoothstep(0.01, 0.3, luma(soft));
      let hair = (d + 1.5).clamp(0.0, 1.0);
      let near = d / (0.16 * tall);
      let ring = hair * mix(0.01, 0.022, top) * (1.0 + lit) + 0.022 * (-near * near).exp() * lit;
      let speck = 1.0 + grain(ix, iy) * GRAIN * (1.0 - rim) * if look.dark { 1.0 } else { 0.25 };
      let sharp = |c: usize| scene.at(mx + px, my + py, c);
      let paper: [f32; 3] = if rim < 0.995 { std::array::from_fn(|c| mix(sharp(c), soft[c], FROST_BLUR[card as usize])) } else { soft };
      let milk = frost(paper, FROST_MOST[card as usize]);
      let i = ix * 4;
      for c in 0..3 {
        let v = if look.dark { mix(milk[c] * speck, bare[c] * CLEAR, rim) } else { veil(mix(paper[c], bare[c], rim), rim) * speck };
        out[i + 2 - c] = encode(mix(v, 1.0, ring));
      }
    }
  };
  let mut out = vec![255u8; w * h * 4];
  let hands = if w * h > 12_000 { std::thread::available_parallelism().map_or(2, |n| n.get().clamp(1, 6)) } else { 1 };
  let share = h.div_ceil(hands);
  std::thread::scope(|s| {
    for (n, part) in out.chunks_mut(share * w * 4).enumerate() {
      let mut work = move || part.chunks_mut(w * 4).enumerate().for_each(|(i, row)| line(n * share + i, row));
      if hands == 1 { work() } else { s.spawn(work); }
    }
  });
  (w as u32, h as u32, out)
}

fn veil(v: f32, rim: f32) -> f32 {
  let base = mix(VEIL, 0.08, rim);
  base + v * (1.0 - base)
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::geom::rect;

  fn stripes(w: usize, h: usize) -> Scene {
    let px: Vec<u8> = (0..w * h).flat_map(|i| if (i % w) / 8 % 2 == 0 { [240, 240, 240, 255] } else { [20, 20, 20, 255] }).collect();
    Scene::new(w, h, &px)
  }

  fn look(kind: Kind, dark: bool) -> Look {
    Look { kind, dark, scale: 1.0, fine: true }
  }

  #[test]
  fn the_rim_bends_more_than_the_middle() {
    assert!(bend(0.0, 50.0) > 0.5);
    assert!(bend(-25.0, 50.0) < 0.12);
    assert!(bend(-5.0, 50.0) > bend(-15.0, 50.0));
  }

  #[test]
  #[ignore]
  fn time_the_glass() {
    let s = stripes(2880, 300);
    for fine in [true, false] {
      let t = std::time::Instant::now();
      for _ in 0..10 {
        for x in [300.0, 900.0, 1500.0, 2100.0] {
          render(&s, rect(x, 200.0, 560.0, 77.0), 38.0, Look { fine, scale: 1.75, ..look(Kind::Bar, true) });
        }
      }
      println!("four pieces, fine {fine}: {:?}", t.elapsed() / 10);
    }
  }

  #[test]
  fn moving_glass_is_drawn_at_half_size() {
    let s = stripes(400, 200);
    let (w, h, px) = render(&s, rect(20.0, 100.0, 301.0, 60.0), 30.0, Look { fine: false, ..look(Kind::Bar, true) });
    assert_eq!((w, h, px.len()), (151, 30, 151 * 30 * 4));
  }

  #[test]
  fn output_matches_the_shape_and_is_opaque() {
    let s = stripes(400, 200);
    for kind in [Kind::Bar, Kind::Panel] {
      let (w, h, px) = render(&s, rect(20.0, 100.0, 300.5, 60.0), 30.0, look(kind, true));
      assert_eq!((w, h, px.len()), (301, 60, 301 * 60 * 4));
      assert!(px.chunks(4).all(|p| p[3] == 255));
    }
  }

  #[test]
  fn light_glass_bends_at_the_rim() {
    let s = stripes(600, 400);
    let (w, h, px) = render(&s, rect(20.0, 20.0, 400.0, 300.0), 26.0, look(Kind::Panel, false));
    let spread = |y: u32| {
      let row: Vec<u8> = (40..w - 40).map(|x| px[((y * w + x) * 4) as usize]).collect();
      row.iter().max().unwrap() - row.iter().min().unwrap()
    };
    assert!(spread(2) > 60, "{}", spread(2));
    assert!(spread(h / 2) < spread(2), "{} {}", spread(h / 2), spread(2));
  }

  fn worst(paper: [u8; 3], dark: bool) -> f32 {
    let s = Scene::flat(600, 400, paper);
    let t = crate::theme::Theme::new(dark, false, crate::theme::hex(0x4f8cff));
    let ink = |c: crate::theme::Color, on: f32| {
      let l = crate::theme::Color { a: 1.0, ..c }.light();
      let back = if on <= 0.0031308 { on * 12.92 } else { 1.055 * on.powf(1.0 / 2.4) - 0.055 };
      let front = if l <= 0.0031308 { l * 12.92 } else { 1.055 * l.powf(1.0 / 2.4) - 0.055 };
      let v = back + (front - back) * c.a;
      let l = if v <= 0.04045 { v / 12.92 } else { ((v + 0.055) / 1.055).powf(2.4) };
      (l.max(on) + 0.05) / (l.min(on) + 0.05)
    };
    [(Kind::Bar, 52.0), (Kind::Panel, 300.0)].into_iter().fold(f32::MAX, |least, (kind, h)| {
      let (w, h, px) = render(&s, rect(20.0, 20.0, 400.0, h), 26.0, look(kind, dark));
      let on = tables().linear[px[((h / 2 * w + w / 2) * 4 + 1) as usize] as usize];
      assert!(ink(t.text, on) >= 4.5, "{kind:?} {paper:?} text {}", ink(t.text, on));
      least.min(ink(t.soft, on))
    })
  }

  #[test]
  fn text_stays_readable_on_any_wallpaper() {
    for paper in [[0, 0, 0], [255, 255, 255], [128, 128, 128], [40, 40, 40], [200, 200, 200]] {
      for dark in [true, false] {
        let soft = worst(paper, dark);
        assert!(soft >= 3.0, "{paper:?} dark {dark}: soft text {soft}");
      }
    }
  }

  #[test]
  fn a_dark_wallpaper_shows_through_almost_unchanged() {
    let s = Scene::flat(600, 400, [70, 40, 30]);
    let (w, h, px) = render(&s, rect(20.0, 20.0, 400.0, 52.0), 26.0, look(Kind::Bar, true));
    let mid = &px[((h / 2 * w + w / 2) * 4) as usize..][..3];
    assert!(mid.iter().zip([70u8, 40, 30]).all(|(a, b)| a.abs_diff(b) < 14), "{mid:?}");
  }

  #[test]
  fn a_shape_past_the_screen_edge_is_safe() {
    let s = stripes(100, 100);
    render(&s, rect(-30.0, 80.0, 90.0, 70.0), 40.0, look(Kind::Panel, true));
    render(&s, rect(90.0, 90.0, 1.0, 1.0), 40.0, look(Kind::Bar, false));
  }
}
