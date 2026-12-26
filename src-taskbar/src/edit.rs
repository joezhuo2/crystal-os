#[derive(Clone, Debug, Default, PartialEq)]
pub struct Edit {
  pub text: String,
  pub caret: usize,
  pub anchor: usize,
  pub limit: usize,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Move {
  Left,
  Right,
  WordLeft,
  WordRight,
  Home,
  End,
}

impl Edit {
  pub fn with(text: &str) -> Edit {
    Edit { text: text.into(), caret: text.len(), anchor: text.len(), limit: 0 }
  }

  pub fn set(&mut self, text: &str) {
    *self = Edit { limit: self.limit, ..Edit::with(text) };
  }

  pub fn picked(&self) -> std::ops::Range<usize> {
    self.caret.min(self.anchor)..self.caret.max(self.anchor)
  }

  pub fn picked_text(&self) -> &str {
    &self.text[self.picked()]
  }

  pub fn insert(&mut self, s: &str) {
    let clean: String = s.chars().map(|c| if c == '\r' || c == '\n' || c == '\t' { ' ' } else { c }).filter(|c| !c.is_control()).collect();
    let r = self.picked();
    let limit = if self.limit == 0 { 20_000 } else { self.limit };
    let room = limit.saturating_sub(self.text.len() - r.len());
    let mut n = clean.len().min(room);
    while !clean.is_char_boundary(n) {
      n -= 1;
    }
    self.text.replace_range(r.clone(), &clean[..n]);
    self.caret = r.start + n;
    self.anchor = self.caret;
  }

  fn step(&self, from: usize, m: Move) -> usize {
    let word = |c: char| c.is_alphanumeric() || c == '_';
    match m {
      Move::Left => self.text[..from].chars().next_back().map_or(0, |c| from - c.len_utf8()),
      Move::Right => self.text[from..].chars().next().map_or(from, |c| from + c.len_utf8()),
      Move::Home => 0,
      Move::End => self.text.len(),
      Move::WordLeft => {
        let head = self.text[..from].trim_end_matches(|c| !word(c));
        head.trim_end_matches(word).len()
      }
      Move::WordRight => {
        let tail = self.text[from..].trim_start_matches(word);
        self.text.len() - tail.trim_start_matches(|c| !word(c)).len()
      }
    }
  }

  pub fn go(&mut self, m: Move, select: bool) {
    let r = self.picked();
    self.caret = match m {
      Move::Left if !select && !r.is_empty() => r.start,
      Move::Right if !select && !r.is_empty() => r.end,
      _ => self.step(self.caret, m),
    };
    if !select {
      self.anchor = self.caret;
    }
  }

  pub fn delete(&mut self, m: Move) {
    if self.picked().is_empty() {
      self.anchor = self.step(self.caret, m);
    }
    let r = self.picked();
    self.text.replace_range(r.clone(), "");
    self.caret = r.start;
    self.anchor = r.start;
  }

  pub fn all(&mut self) {
    self.anchor = 0;
    self.caret = self.text.len();
  }

  pub fn put(&mut self, at: usize, select: bool) {
    self.caret = at.min(self.text.len());
    if !select {
      self.anchor = self.caret;
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn typing_replaces_what_is_picked() {
    let mut e = Edit::with("hello world");
    e.go(Move::WordLeft, true);
    assert_eq!(e.picked_text(), "world");
    e.insert("né\n!");
    assert_eq!((e.text.as_str(), e.caret), ("hello né !", 11));
  }

  #[test]
  fn moves_by_whole_characters() {
    let mut e = Edit::with("aé🙂");
    e.go(Move::Left, false);
    assert_eq!(e.caret, 3);
    e.delete(Move::Left);
    assert_eq!(e.text, "a🙂");
    e.delete(Move::Right);
    assert_eq!(e.text, "a");
    e.delete(Move::Right);
    e.go(Move::Home, false);
    e.delete(Move::Left);
    assert_eq!(e.text, "a");
  }

  #[test]
  fn arrows_collapse_a_selection_to_its_side() {
    let mut e = Edit::with("abc");
    e.all();
    e.go(Move::Left, false);
    assert_eq!((e.caret, e.anchor), (0, 0));
  }

  #[test]
  fn the_limit_cuts_on_a_character() {
    let mut e = Edit { limit: 4, ..Default::default() };
    e.insert("abcé");
    assert_eq!(e.text, "abc");
  }
}
