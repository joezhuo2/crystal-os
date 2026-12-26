use super::*;
use crate::anim::{BOUNCE, QUICK, SOFT};
use crate::app::{volume_icon, Slot};
use crate::canvas::Gpu;
use crate::config::Edge;
use crate::pill::{self, Lead, Show};
use crate::sys::windows::Screen;
use crate::when;

const CELL: f32 = 40.0;
const PILL_LEAST: f32 = 160.0;
const PILL_MOST: f32 = 420.0;

pub struct Entry {
  pub key: String,
  pub icon: Option<char>,
  pub part: Option<f32>,
  pub text: String,
  pub more: String,
  pub name: String,
  pub act: Act,
  pub w: f32,
}

pub struct Plan {
  pub apps: Rect,
  pub pill: Rect,
  pub items: Rect,
  pub slots: Vec<Slot>,
  pub cell: f32,
  pub show: Show,
  pub entries: Vec<Entry>,
  pub tray: Vec<String>,
  pub overflow: bool,
  pub quick: f32,
}

fn percent(v: f32) -> String {
  format!("{:.0}%", v * 100.0)
}

fn entries(a: &App, g: &Gpu) -> Vec<Entry> {
  let mut out: Vec<Entry> = vec![];
  let mut add = |key: &str, icon: Option<char>, part: Option<f32>, text: String, more: String, name: String, act: Act| {
    let lead = if icon.is_some() || part.is_some() { 18.0 } else { 0.0 };
    let gap = if lead > 0.0 && !text.is_empty() { 6.0 } else { 0.0 };
    let words = g.width(&text, STRONG).max(if more.is_empty() { 0.0 } else { g.width(&more, SMALL) }).ceil();
    out.push(Entry { key: key.into(), icon, part, text, more, name, act, w: S8 * 2.0 + lead + gap + words });
  };
  let d = &a.today_data;
  for i in &a.cfg.items {
    match i.as_str() {
      "weather" => match &d.weather {
        Some(w) => {
          let t = w.temp.map(|t| format!("{t:.0}°")).unwrap_or_default();
          add("weather", Some(small::sky(&w.icon)), None, t.clone(), String::new(), format!("{} {t} in {}", w.condition, w.place), Act::Open(Panel::Weather));
        }
        None => add("weather", Some('\u{E753}'), None, String::new(), String::new(), "Weather".into(), Act::Open(Panel::Weather)),
      },
      "system" => {
        let act = pill::tab(crate::act::Tab::System);
        add("cpu", None, Some(a.load.cpu), percent(a.load.cpu), String::new(), format!("Processor {}", percent(a.load.cpu)), act.clone());
        add("ram", None, Some(a.load.ram), percent(a.load.ram), String::new(), format!("Memory {}", percent(a.load.ram)), act);
      }
      "disks" => {
        let all = a.stats.as_ref().map(|s| s.disks.clone()).unwrap_or_default();
        let list = if all.is_empty() { a.disks() } else { all };
        if let Some((x, p)) = list.iter().map(|x| (x, x.used as f32 / x.total.max(1) as f32)).max_by(|x, y| x.1.total_cmp(&y.1)) {
          add("disks", Some('\u{EDA2}'), None, percent(p), String::new(), format!("Disk {} is {} full", x.name, percent(p)), pill::tab(crate::act::Tab::System));
        }
      }
      "network" => add("network", Some('\u{E896}'), None, format!("{}/s", bytes(a.load.down)), String::new(), format!("Down {}/s, up {}/s", bytes(a.load.down), bytes(a.load.up)), pill::tab(crate::act::Tab::System)),
      "limits" => {
        let all = a.limits();
        let worst = all.iter().flat_map(|l| l.windows.iter().map(move |w| (l, w))).max_by(|x, y| x.1.used.total_cmp(&y.1.used));
        if let Some((l, w)) = worst {
          add("limits", None, Some(w.used as f32), percent(w.used as f32), String::new(), format!("{} {} limit {} used", crate::app::capital(&l.provider), w.label, percent(w.used as f32)), Act::Open(Panel::Limits));
        } else {
          add("limits", Some('\u{E9D9}'), None, String::new(), String::new(), "AI plan limits".into(), Act::Open(Panel::Limits));
        }
      }
      "github" => {
        let n = d.github.as_ref().map(|g| g.unread).unwrap_or(0);
        add("github", Some('\u{E943}'), None, if n > 0 { n.to_string() } else { String::new() }, String::new(), if n > 0 { format!("{n} waiting on GitHub") } else { "GitHub".into() }, Act::Open(Panel::Github));
      }
      "time" => add("time", Some('\u{E916}'), None, span(a.clock.total(&a.today.key())), String::new(), "Screen time today".into(), Act::Open(Panel::Time)),
      "wallpaper" => add("wallpaper", Some('\u{EB9F}'), None, String::new(), String::new(), "Wallpaper".into(), Act::Open(Panel::Wallpaper)),
      "clock" => add("clock", None, None, when::time(a.now), a.today.short(), a.today.written("dddd d MMMM yyyy"), Act::Open(Panel::Calendar)),
      _ => {}
    }
  }
  out
}

fn pill_width(a: &App, g: &Gpu, s: &Show) -> f32 {
  let words = g.width(&s.text, STRONG).max(g.width(&s.detail, SMALL)).ceil() + 2.0;
  let buttons: f32 = s.buttons.iter().map(|(l, ..)| g.width(l, STRONG) + S24 + S8).sum();
  let tail = if s.lead == Lead::Cover { 40.0 } else { 0.0 } + if a.mic.is_empty() && a.camera.is_empty() { 0.0 } else { S16 };
  (S12 + 24.0 + S8 + words + S16 + buttons + tail).clamp(PILL_LEAST, PILL_MOST)
}

pub fn plan(a: &App, g: &Gpu, screen: &Screen, w: f32, y: f32) -> Plan {
  let mut slots = a.slots_on(screen.id);
  let mut entries = entries(a, g);
  let show = pill::pick(a);
  let mut pill = pill_width(a, g, &show);
  let seen: Vec<String> = a.tray.iter().filter(|t| !t.hidden && a.cfg.tray_pins.iter().any(|p| p.eq_ignore_ascii_case(&tray_name(t)))).map(|t| t.key.clone()).collect();
  let overflow = a.tray.iter().filter(|t| !t.hidden).count() > seen.len();
  let quick = S8 * 2.0 + 18.0 * (1 + a.net.wifi.is_some() as usize + a.battery.is_some() as usize) as f32 + 6.0 * (a.net.wifi.is_some() as usize + a.battery.is_some() as usize) as f32;
  let mut cell = CELL;
  let room = w - S16;
  let extra = seen.len() as f32 * 32.0 + if overflow { 28.0 } else { 0.0 } + quick;
  let total = |cell: f32, n: usize, pill: f32, e: &[Entry]| S8 + (n + 1) as f32 * cell + GAP + pill + GAP + S8 + e.iter().map(|x| x.w).sum::<f32>() + extra;
  if total(cell, slots.len(), pill, &entries) > room {
    pill = pill.min(240.0);
  }
  while total(cell, slots.len(), pill, &entries) > room && entries.iter().any(|e| e.key != "clock") {
    let i = entries.iter().rposition(|e| e.key != "clock").unwrap_or(0);
    entries.remove(i);
  }
  while total(cell, slots.len(), pill, &entries) > room && cell > 32.0 {
    cell -= 2.0;
  }
  while total(cell, slots.len(), pill, &entries) > room && slots.len() > 1 {
    let i = slots.iter().rposition(|s| s.windows.is_empty()).unwrap_or(slots.len() - 1);
    slots.remove(i);
  }
  let apps_w = S8 + (slots.len() + 1) as f32 * cell;
  let items_w = S8 + entries.iter().map(|e| e.w).sum::<f32>() + extra;
  let mut x = ((w - apps_w - pill - items_w - GAP * 2.0) / 2.0).max(S8).round();
  let mut piece = |width: f32| {
    let r = rect(x, y + (BAR - PIECE) / 2.0, width, PIECE);
    x += width + GAP;
    r
  };
  let (apps, pill, items) = (piece(apps_w), piece(pill), piece(items_w));
  Plan { apps, pill, items, slots, cell, show, entries, tray: seen, overflow, quick }
}

pub fn tray_name(t: &crate::sys::tray::Tray) -> String {
  if t.exe.is_empty() { t.key.clone() } else { format!("{}:{}", crate::store::file_name(&t.exe), if t.key.contains(':') { t.id.to_string() } else { t.key.clone() }) }
}

pub fn settle(u: &mut Ui, p: &mut Plan) {
  for (k, r) in [("apps", &mut p.apps), ("pill", &mut p.pill), ("items", &mut p.items)] {
    r.x = u.spring(&format!("{k}~x"), r.x, SOFT);
    r.w = u.spring(&format!("{k}~w"), r.w, SOFT).max(r.h);
  }
}

pub fn draw(u: &mut Ui, a: &App, p: &Plan) {
  apps(u, a, p);
  the_pill(u, a, p);
  items(u, a, p);
}

fn opened(a: &App, key: &str) -> bool {
  a.open.as_ref().is_some_and(|o| o.from == key)
}

fn apps(u: &mut Ui, a: &App, p: &Plan) {
  let r = p.apps;
  let y = r.y;
  let c = p.cell;
  let at = rect(r.x + S4, y, c, r.h);
  let spot = at.boxed(c - S4, r.h - S4);
  if opened(a, "start") {
    u.c.fill(spot, 16.0, u.t.press);
  }
  u.feel("start", spot, 16.0, true);
  u.icon('\u{F0E2}', at, 18.0, u.t.accent);
  u.hit("start", at, Act::Open(Panel::Start), Role::Button, "Start").tip = true;
  for (i, s) in p.slots.iter().enumerate() {
    let to = r.x + S4 + (i + 1) as f32 * c;
    let k = format!("app:{}", s.id);
    let held = a.drag_pin.as_ref().filter(|d| d.0 == s.id).map(|d| d.1);
    let x = match held {
      Some(x) => {
        let key = u.key(&format!("{k}~x"));
        let x = (x - c / 2.0).clamp(r.x + S4 + c, r.r() - S4 - c);
        u.m.anims.jump(&key, x - r.x);
        x
      }
      None => r.x + u.spring(&format!("{k}~x"), to - r.x, SOFT),
    };
    let at = rect(x, y, c, r.h);
    let spot = at.boxed(c - S4, r.h - S4);
    let front = s.windows.contains(&a.front);
    let loud = s.windows.iter().any(|w| a.loud.contains(w));
    if front || held.is_some() {
      u.c.fill(spot, 12.0, u.t.hover);
    }
    let press = u.feel(&k, spot, 12.0, true);
    let pop = u.spring_from(&format!("{k}~pop"), 0.6, 1.0, BOUNCE);
    let size = 24.0 * pop - press * 2.0;
    let icon = rect(at.x + (at.w - size) / 2.0, at.y + (at.h - size) / 2.0 - 1.0, size, size);
    u.picture_or(a.picture(&format!("app:{}", s.id)).or_else(|| s.windows.first().and_then(|w| a.picture(&format!("win:{w}")))), icon, 0.0, '\u{E71D}');
    let wide = u.spring(&format!("{k}~run"), if s.windows.is_empty() { 0.0 } else if front { 16.0 } else if loud { 10.0 } else { 5.0 }, QUICK);
    if wide > 0.5 {
      let ink = if loud { u.t.warn } else if front { u.t.accent } else { u.t.soft };
      u.c.fill(rect(at.mid().0 - wide / 2.0, at.b() - 5.0, wide, 3.0), 1.5, ink);
    }
    let name = match s.windows.len() {
      0 | 1 => s.name.clone(),
      n => format!("{}, {n} windows", s.name),
    };
    let quiet = s.windows.is_empty();
    let hit = u.hit(&k, at, Act::App(s.id.clone()), Role::Toggle(front), &name);
    hit.tip = quiet;
    hit.menu = Some(Act::AppMenu(s.id.clone()));
    hit.middle = Some(Act::AppMiddle(s.id.clone()));
    if s.pinned {
      hit.drag = Some(Drag::Pin(s.id.clone()));
    }
  }
}

fn the_pill(u: &mut Ui, a: &App, p: &Plan) {
  let (r, s) = (p.pill, &p.show);
  if a.dropping.is_some() {
    u.c.outline(r.pad(1.0), r.h / 2.0, 2.0, u.t.accent);
  }
  u.feel("pill", r.pad(2.0), r.h / 2.0 - 2.0, true);
  let hit = u.hit("pill", r, s.act.clone(), Role::Button, &format!("{} {}", s.text, s.detail));
  hit.menu = Some(Act::BarMenu);
  if s.key == "shot" {
    if let Some(x) = &a.shot {
      hit.drag = Some(Drag::Files(vec![x.path.clone()]));
    }
  }
  let ink = colour(u, s.mood);
  let new = u.spring_from(&format!("say:{}", s.key), 0.0, 1.0, SOFT).clamp(0.0, 1.0);
  let (t, off, bounds, alive, fields) = (u.t, u.off, u.bounds, u.alive, u.fields);
  let m = &mut *u.m;
  let slide = (1.0 - new) * 8.0;
  u.c.clipped(r.pad(1.0), r.h / 2.0 - 1.0, 0.2 + new * 0.8, |c| {
    let u = &mut Ui { c, t, m, fields, off, bounds, alive };
    let lead = rect(r.x + S12 - 2.0, r.y + (r.h - 24.0) / 2.0 + slide, 24.0, 24.0);
    match &s.lead {
      Lead::Icon(i) => u.icon(*i, lead, 16.0, if s.mood == Mood::Plain { u.t.accent } else { ink }),
      Lead::Picture(k, i) => u.picture_or(a.picture(k), lead, 4.0, *i),
      Lead::Cover => u.picture_or(a.cover.as_ref(), lead, 6.0, '\u{E8D6}'),
      Lead::Part(v) => {
        let v = u.spring("part", *v, SOFT);
        u.c.ring(lead.mid(), 10.0, 3.0, v, u.t.accent, u.t.press);
      }
    }
    let mut right = r.r() - S12;
    for (i, (label, act, kind)) in s.buttons.iter().enumerate().rev() {
      let spec = words(label).kind(*kind);
      let w = u.button_width(&spec);
      right -= w;
      u.button(&format!("act{i}"), rect(right, r.y + S4, w, BUTTON), spec, act.clone());
      right -= S8;
    }
    for (list, ink, name) in [(&a.camera, u.t.good, "Camera"), (&a.mic, u.t.warn, "Microphone")] {
      if let Some(who) = list.first() {
        right -= 6.0;
        u.c.dot((right, r.mid().1), 3.0, ink);
        u.hit(&format!("dot{name}"), rect(right - 6.0, r.y, 12.0, r.h), Act::Page(if name == "Camera" { "privacy-webcam" } else { "privacy-microphone" }), Role::Button, &format!("{name} in use by {who}")).tip = true;
        right -= S8;
      }
    }
    if s.lead == Lead::Cover {
      right -= 26.0;
      home::wave(u, rect(right, r.y + 11.0, 26.0, 18.0), &a.wave);
      right -= S8;
    }
    let x = lead.r() + S8;
    let line = rect(x, r.y + slide, (right - x).max(0.0), r.h);
    let main = if s.mood == Mood::Bad { ink } else { u.t.text };
    if s.detail.is_empty() {
      u.text(&s.text, line, STRONG, main);
    } else {
      u.text(&s.text, rect(line.x, line.y + 3.0, line.w, 18.0), STRONG, main);
      u.text(&s.detail, rect(line.x, line.y + 20.0, line.w, 16.0), SMALL, u.t.soft);
    }
  });
}

fn items(u: &mut Ui, a: &App, p: &Plan) {
  let r = p.items;
  let mut x = r.x + S4;
  let (t, off, bounds, alive, fields) = (u.t, u.off, u.bounds, u.alive, u.fields);
  let m = &mut *u.m;
  u.c.clipped(r, r.h / 2.0, 1.0, |c| {
    let u = &mut Ui { c, t, m, fields, off, bounds, alive };
    let clock = p.entries.iter().position(|e| e.key == "clock");
    for (i, e) in p.entries.iter().enumerate() {
      if Some(i) != clock {
        entry(u, a, e, rect(x, r.y, e.w, r.h));
        x += e.w;
      }
    }
    for k in &p.tray {
      let Some(t) = a.tray.iter().find(|t| t.key == *k) else { continue };
      let at = rect(x, r.y, 32.0, r.h);
      let key = format!("tray:{k}");
      u.feel(&key, at.boxed(30.0, 32.0), 10.0, true);
      u.picture_or(a.picture(&key), at.boxed(16.0, 16.0), 0.0, '\u{E71D}');
      let hit = u.hit(&key, at, Act::Tray(k.clone(), false), Role::Button, if t.tip.is_empty() { "Notification icon" } else { &t.tip });
      hit.tip = true;
      hit.menu = Some(Act::Tray(k.clone(), true));
      hit.middle = Some(Act::TrayPin(tray_name(t)));
      x += 32.0;
    }
    if p.overflow {
      let at = rect(x, r.y, 28.0, r.h);
      if opened(a, "overflow") {
        u.c.fill(at.boxed(28.0, 32.0), 10.0, u.t.press);
      }
      u.feel("overflow", at.boxed(28.0, 32.0), 10.0, true);
      u.icon(if a.cfg.edge == Edge::Top { '\u{E70D}' } else { '\u{E70E}' }, at, 11.0, u.t.soft);
      u.hit("overflow", at, Act::Open(Panel::Overflow), Role::Button, "Hidden icons").tip = true;
      x += 28.0;
    }
    let at = rect(x, r.y, p.quick, r.h);
    if opened(a, "quick") {
      u.c.fill(at.boxed(at.w, 32.0), 16.0, u.t.press);
    }
    u.feel("quick", at.boxed(at.w, 32.0), 16.0, true);
    let mut icons = vec![];
    if let Some(on) = a.net.wifi {
      icons.push(if a.net.wired { '\u{E839}' } else if on && !a.net.ssid.is_empty() { '\u{E701}' } else { '\u{EB5E}' });
    }
    icons.push(volume_icon(a.sound.volume, a.sound.muted));
    let mut name = format!("Volume {}", percent(a.sound.volume));
    if !a.net.ssid.is_empty() {
      name = format!("{}, {name}", a.net.ssid);
    }
    if let Some(b) = &a.battery {
      let step = (b.percent / 10.0).round().clamp(0.0, 10.0) as u32;
      icons.push(char::from_u32(if b.charging { 0xEBAB } else { 0xEBA0 } + step).unwrap_or('\u{EBAA}'));
      name = format!("{name}, battery {:.0}%", b.percent);
    }
    for (i, g) in icons.iter().enumerate() {
      u.icon(*g, rect(at.x + S8 + i as f32 * 24.0, at.y, 18.0, at.h), 15.0, u.t.text);
    }
    u.hit("quick", at, Act::Open(Panel::Quick), Role::Button, &name).tip = true;
    x += p.quick;
    if let Some(i) = clock {
      let e = &p.entries[i];
      entry(u, a, e, rect(x, r.y, e.w, r.h));
    }
  });
}

fn entry(u: &mut Ui, a: &App, e: &Entry, r: Rect) {
  let spot = r.boxed(r.w, 32.0);
  if opened(a, &e.key) {
    u.c.fill(spot, 16.0, u.t.press);
  }
  u.feel(&e.key, spot, 16.0, true);
  let mut line = r.pad2(S8, 0.0);
  if let Some(i) = e.icon {
    u.icon(i, line.left(18.0), 15.0, u.t.accent);
    line = line.after(24.0);
  }
  if let Some(v) = e.part {
    let ink = if v >= 0.9 { u.t.bad } else if v >= 0.75 { u.t.warn } else { u.t.accent };
    let v = u.spring(&format!("{}~part", e.key), v, SOFT);
    u.c.ring((line.x + 9.0, r.mid().1), 7.0, 2.5, v, ink, u.t.press);
    line = line.after(24.0);
  }
  if e.more.is_empty() {
    u.text(&e.text, line, STRONG, u.t.text);
  } else {
    u.text(&e.text, rect(line.x, r.y + 3.0, line.w, 18.0), STRONG.end(), u.t.text);
    u.text(&e.more, rect(line.x, r.y + 20.0, line.w, 16.0), SMALL.end(), u.t.soft);
  }
  let hit = u.hit(&e.key, r, e.act.clone(), Role::Button, &e.name);
  hit.tip = true;
  hit.menu = Some(Act::BarMenu);
}
