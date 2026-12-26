use super::*;
use crate::when;
use serde_json::json;

const MOODS: [&str; 5] = ["Awful", "Bad", "Okay", "Good", "Great"];

pub fn draw(u: &mut Ui, a: &App, r: Rect) -> f32 {
  let d = &a.today_data;
  if d.at == 0 {
    return if a.luma_up {
      u.loading(r, 5);
      240.0
    } else {
      need_luma(u, r, "Luma is not running")
    };
  }
  u.scroll("list", r, |u, r| {
    let mut c = Col::new(r);
    if !a.luma_up {
      let at = c.take(ROW);
      row(u, a, "stale", at, Front::Icon('\u{E946}', u.t.warn), &format!("From {} ago, Luma is closed", when::ago(d.at / 1000, a.now)), "", Act::OpenLuma(""));
    }
    if let Some(l) = &d.ledger {
      section(u, &mut c, "Ledger");
      if let Some(pl) = l.pl {
        let at = c.take(TALL_ROW);
        u.card(at);
        let ink = if a.cfg.private { u.t.text } else if pl < 0.0 { u.t.bad } else { u.t.good };
        u.text(&a.money(pl, &l.currency), at.pad2(S16, 0.0), TITLE, ink);
        u.text("Today", at.pad2(S16, 0.0), SMALL.end(), u.t.soft);
        u.feel("pl", at, ROUND, true);
        u.hit("pl", at, Act::OpenLuma("ledger"), Role::Button, "Profit and loss today");
      }
      for (i, f) in l.fills.iter().take(3).enumerate() {
        let at = c.take(ROW);
        let text = if a.cfg.private { "Order filled" } else { &f.text };
        row(u, a, &format!("fill{i}"), at, Front::Icon('\u{E9D9}', u.t.accent), text, &when::ago(f.at / 1000, a.now), Act::OpenLuma("ledger"));
      }
    }
    if let Some(g) = &d.gap {
      if g.until / 1000 > a.now {
        section(u, &mut c, "Free time");
        let at = c.take(TALL_ROW);
        let more = g.task.as_ref().map(|t| if t.minutes > 0 { format!("{} fits, about {}", t.title, span(t.minutes * 60)) } else { format!("{} fits", t.title) }).unwrap_or_default();
        row(u, a, "gap", at, Front::Icon('\u{E823}', u.t.accent), &format!("Free until {}", when::soon(g.until / 1000, a.now)), &more, Act::OpenLuma("engine"));
      }
    }
    if !d.mail.is_empty() {
      section(u, &mut c, "Courier");
      for (i, m) in d.mail.iter().take(5).enumerate() {
        let at = c.take(TALL_ROW);
        let icon = match m.kind.as_str() {
          "delivery" => '\u{E7B8}',
          "followup" => '\u{E8F2}',
          _ => '\u{E715}',
        };
        let (t, s) = if a.cfg.private { ("Hidden in privacy mode", "") } else { (m.title.as_str(), m.detail.as_str()) };
        row(u, a, &format!("mail{i}"), at, Front::Icon(icon, u.t.accent), t, s, Act::OpenLuma("mail"));
      }
    }
    if let Some(m) = d.money.as_ref().filter(|m| !m.cards.is_empty() || !m.budgets.is_empty()) {
      section(u, &mut c, "Vault");
      for (i, k) in m.cards.iter().take(3).enumerate() {
        let at = c.take(ROW);
        let days = when::local(k.due / 1000).day.number() - a.today.number();
        let due = match days {
          ..0 => "overdue".to_string(),
          0 => "due today".into(),
          1 => "due tomorrow".into(),
          n => format!("due in {n} days"),
        };
        let ink = if days <= 3 { u.t.warn } else { u.t.accent };
        let sum = k.amount.map(|v| format!("{} · ", a.money(v, &m.currency))).unwrap_or_default();
        let name = if a.cfg.private { "Card" } else { &k.name };
        row(u, a, &format!("card{i}"), at, Front::Icon('\u{E8C7}', ink), name, &format!("{sum}{due}"), Act::OpenLuma("vault"));
      }
      for (i, k) in m.budgets.iter().take(6).enumerate() {
        let at = c.take(36.0);
        let ink = if k.used >= 1.0 { u.t.bad } else if k.used >= 0.8 { u.t.warn } else { u.t.accent };
        let line = rect(at.x + S12, at.y, at.w - S24, 20.0);
        u.text(if a.cfg.private { "Budget" } else { &k.name }, line, SMALL, u.t.text);
        u.text(&if a.cfg.private { "•••".into() } else { format!("{:.0}%", k.used * 100.0) }, line, SMALL.end(), ink);
        let part = if a.cfg.private { 0.0 } else { k.used as f32 };
        u.meter(&format!("budget{i}"), rect(line.x, line.b() + S4, line.w, 4.0), part, ink);
      }
    }
    if let Some(s) = d.study.as_ref().filter(|s| s.exam.is_some() || s.due > 0 || s.quiz.is_some()) {
      section(u, &mut c, "Observatory");
      if let Some(e) = &s.exam {
        let days = when::local(e.at / 1000).day.number() - a.today.number();
        let at = c.take(TALL_ROW);
        let left = match days {
          0 => "today".to_string(),
          1 => "tomorrow".into(),
          n => format!("in {n} days"),
        };
        row(u, a, "exam", at, Front::Icon('\u{E7BE}', if days <= 3 { u.t.warn } else { u.t.accent }), &e.name, &format!("{left}, {}", when::soon(e.at / 1000, a.now)), Act::OpenLuma("observatory"));
      }
      if s.due > 0 {
        let at = c.take(ROW);
        let n = if s.due == 1 { "1 review due".into() } else { format!("{} reviews due", s.due) };
        row(u, a, "due", at, Front::Icon('\u{E82D}', u.t.accent), &n, "", Act::OpenLuma("observatory"));
      }
      if let Some(q) = &s.quiz {
        let w = r.w - S32;
        let f = BODY.lines(6);
        let front = u.height(&q.front, STRONG.lines(6), w);
        let back = if a.shown_quiz { u.height(&q.back, f, w) + S12 } else { 0.0 };
        let at = c.take(front + back + S32 + S12 + BUTTON);
        u.card(at);
        let inner = at.pad(S16);
        u.text(&q.front, rect(inner.x, inner.y, w, front), STRONG.lines(6), u.t.text);
        if a.shown_quiz {
          u.text(&q.back, rect(inner.x, inner.y + front + S12, w, back - S12), f, u.t.soft);
        }
        let foot = rect(inner.x, inner.b() - BUTTON, w, BUTTON);
        if a.shown_quiz {
          let grade = |g: &str| Act::Many(vec![Act::Luma(json!({ "type": "review", "id": q.id, "grade": g })), Act::Reveal(false)]);
          u.line_of_buttons("grade", foot, false, vec![(words("Again"), grade("again")), (words("Hard"), grade("hard")), (words("Good").kind(Kind::Main), grade("good")), (words("Easy"), grade("easy"))]);
        } else {
          u.line_of_buttons("grade", foot, false, vec![(words("Show the answer"), Act::Reveal(true))]);
        }
      }
    }
    if let Some(o) = &d.orbit {
      section(u, &mut c, "Orbit");
      let at = c.take(ROW);
      u.text("Mood", at.left(60.0), BODY, u.t.text);
      let cells = at.after(72.0).columns(5, S8);
      for (i, name) in MOODS.iter().enumerate() {
        let on = o.mood == Some(i as i64 + 1);
        let s = words(name).kind(if on { Kind::Main } else { Kind::Soft }).when(a.luma_up);
        u.button(&format!("mood{i}"), cells[i].boxed(cells[i].w, BUTTON), s, Act::Luma(json!({ "type": "mood", "value": i + 1 })));
      }
      for (i, h) in o.habits.iter().take(12).enumerate() {
        let at = c.take(ROW);
        let more = if h.streak > 1 { format!("{} days in a row", h.streak) } else { String::new() };
        two_lines(u, at.pad2(S12, 0.0).before(56.0), &h.name, &more);
        u.switch(&format!("habit{i}"), at.pad2(S12, 0.0), h.done, &h.name, Act::Luma(json!({ "type": "habit", "id": h.id, "done": !h.done })));
      }
    }
    c.used()
  });
  u.full("list")
}
