use super::*;
use crate::act::Field;
use crate::search::app_hit;

const CELL: f32 = 88.0;

pub fn draw(u: &mut Ui, a: &App, r: Rect) -> f32 {
  let r = r.pad(PAD);
  let top = rect(r.x, r.y, r.w, ROW);
  u.field(Field::Start, top, "Search apps, files, settings and the web", Some('\u{E721}'));
  let foot = rect(r.x, r.b() - BUTTON, r.w, BUTTON);
  let area = rect(r.x, top.b() + S16, r.w, foot.y - S16 - top.b() - S16);
  let find = a.text(Field::Start).trim();
  if find.is_empty() { home(u, a, area) } else { found(u, a, area) }
  let power = [('\u{E72E}', "Lock", "lock"), ('\u{E708}', "Sleep", "sleep"), ('\u{E777}', "Restart", "restart"), ('\u{E7E8}', "Shut down", "shutdown")];
  u.line_of_buttons("power", foot, true, power.into_iter().map(|(i, n, p)| (b(i, n), Act::Page(p))).collect());
  u.line_of_buttons("go", foot, false, vec![(b('\u{E713}', "Windows settings"), Act::Url("ms-settings:".into())), (b('\u{E8B7}', "Files"), Act::Url("explorer.exe".into())), (b('\u{E756}', "Terminal"), Act::Url("wt.exe".into()))]);
  620.0
}

fn found(u: &mut Ui, a: &App, r: Rect) {
  u.scroll("found", r, |u, r| {
    let mut c = Col::new(r);
    for (i, h) in a.hits.iter().enumerate() {
      let at = rect(r.x, c.y, r.w, 48.0);
      c.skip(48.0 + S4);
      if i == a.pick {
        let y = u.spring("pick", at.y - r.y, crate::anim::QUICK);
        u.c.fill(rect(r.x, r.y + y, r.w, at.h), ROUND, u.t.press);
      }
      let front = match &h.picture {
        Some(p) => Front::Picture(p, h.icon),
        None => Front::Icon(h.icon, u.t.text),
      };
      let k = format!("h{i}");
      row(u, a, &k, at, front, &h.title, &h.detail, Act::RunIndex(i));
      if let (Some(app), Some(hit)) = (&h.app, u.m.hits.last_mut()) {
        hit.menu = Some(Act::AppMenu(app.clone()));
        hit.drag = Some(Drag::Pin(app.clone()));
      }
    }
    if crate::sys::files::FIRST.load(std::sync::atomic::Ordering::Relaxed) {
      let at = rect(r.x + S12, c.y, r.w - S24, 32.0);
      c.skip(32.0 + S4);
      u.text("Listing every file for the first time. More results come soon.", at, SMALL, u.t.soft);
    }
    (c.y - r.y - S4).max(0.0)
  });
}

fn tile(u: &mut Ui, a: &App, k: &str, at: Rect, h: &crate::search::Hit) {
  if !u.visible(at.y, at.h) {
    return;
  }
  u.feel(k, at, ROUND, true);
  let icon = rect(at.x + (at.w - 36.0) / 2.0, at.y + S12, 36.0, 36.0);
  u.picture_or(h.picture.as_ref().and_then(|p| a.picture(p)), icon, 0.0, h.icon);
  u.text(&h.title, rect(at.x + S4, at.y + 54.0, at.w - S8, 28.0), SMALL.mid(), u.t.text);
  let hit = u.hit(k, at, h.act.clone(), Role::Button, &h.title);
  hit.menu = h.app.clone().map(Act::AppMenu);
  hit.drag = h.app.clone().map(Drag::Pin);
}

fn home(u: &mut Ui, a: &App, r: Rect) {
  u.scroll("home", r, |u, r| {
    let mut c = Col::new(r);
    if a.installed.is_empty() {
      u.loading(r, 6);
      return 0.0;
    }
    let mut often: Vec<_> = a.installed.iter().filter_map(|x| a.saved.used.get(&x.id).map(|n| (*n, x))).collect();
    often.sort_by(|x, y| y.0.cmp(&x.0).then(x.1.name.cmp(&y.1.name)));
    let pins = a.pins();
    let mut first: Vec<_> = pins.iter().filter_map(|p| a.installed.iter().find(|x| x.id.eq_ignore_ascii_case(p))).collect();
    first.extend(often.iter().map(|x| x.1).filter(|x| !pins.contains(&x.id)));
    first.truncate(14);
    let n = 7;
    let grid = |u: &mut Ui, c: &mut Col, name: &str, list: &[&crate::sys::apps::App]| {
      if list.is_empty() {
        return;
      }
      section(u, c, name);
      for (i, line) in list.chunks(n).enumerate() {
        let at = c.take(CELL);
        for (j, x) in line.iter().enumerate() {
          tile(u, a, &format!("{name}{i}.{j}"), at.columns(n, 0.0)[j], &app_hit(x, ""));
        }
      }
    };
    grid(u, &mut c, "Yours", &first);
    grid(u, &mut c, "Games", &a.games.iter().collect::<Vec<_>>());
    grid(u, &mut c, "All apps", &a.installed.iter().collect::<Vec<_>>());
    c.used()
  });
}
