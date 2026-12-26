#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Rect {
  pub x: f32,
  pub y: f32,
  pub w: f32,
  pub h: f32,
}

pub const fn rect(x: f32, y: f32, w: f32, h: f32) -> Rect {
  Rect { x, y, w, h }
}

impl Rect {
  pub fn r(&self) -> f32 {
    self.x + self.w
  }

  pub fn b(&self) -> f32 {
    self.y + self.h
  }

  pub fn mid(&self) -> (f32, f32) {
    (self.x + self.w * 0.5, self.y + self.h * 0.5)
  }

  pub fn within(self, o: Rect) -> Rect {
    let (x, y) = (self.x.max(o.x), self.y.max(o.y));
    rect(x, y, (self.r().min(o.r()) - x).max(0.0), (self.b().min(o.b()) - y).max(0.0))
  }

  pub fn has(&self, p: (f32, f32)) -> bool {
    p.0 >= self.x && p.0 < self.r() && p.1 >= self.y && p.1 < self.b()
  }

  pub fn pad(&self, d: f32) -> Rect {
    self.pad2(d, d)
  }

  pub fn pad2(&self, x: f32, y: f32) -> Rect {
    rect(self.x + x, self.y + y, (self.w - x * 2.0).max(0.0), (self.h - y * 2.0).max(0.0))
  }

  pub fn shift(&self, x: f32, y: f32) -> Rect {
    rect(self.x + x, self.y + y, self.w, self.h)
  }

  pub fn times(&self, k: f32) -> Rect {
    rect(self.x * k, self.y * k, self.w * k, self.h * k)
  }

  pub fn boxed(&self, w: f32, h: f32) -> Rect {
    let (cx, cy) = self.mid();
    rect(cx - w * 0.5, cy - h * 0.5, w, h)
  }

  pub fn meets(&self, o: &Rect) -> bool {
    self.x < o.r() && o.x < self.r() && self.y < o.b() && o.y < self.b()
  }

  pub fn left(&self, w: f32) -> Rect {
    rect(self.x, self.y, w.min(self.w), self.h)
  }

  pub fn right(&self, w: f32) -> Rect {
    let w = w.min(self.w);
    rect(self.r() - w, self.y, w, self.h)
  }

  pub fn after(&self, w: f32) -> Rect {
    rect(self.x + w, self.y, (self.w - w).max(0.0), self.h)
  }

  pub fn before(&self, w: f32) -> Rect {
    rect(self.x, self.y, (self.w - w).max(0.0), self.h)
  }

  pub fn columns(&self, n: usize, gap: f32) -> Vec<Rect> {
    let w = (self.w - gap * (n.max(1) - 1) as f32) / n.max(1) as f32;
    (0..n).map(|i| rect(self.x + i as f32 * (w + gap), self.y, w, self.h)).collect()
  }
}
