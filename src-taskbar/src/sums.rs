struct Reader<'a> {
  s: &'a [u8],
  i: usize,
  steps: usize,
  deep: usize,
}

impl Reader<'_> {
  fn peek(&mut self) -> Option<u8> {
    while self.s.get(self.i) == Some(&b' ') {
      self.i += 1;
    }
    self.s.get(self.i).copied()
  }

  fn eat(&mut self, c: u8) -> bool {
    let yes = self.peek() == Some(c);
    self.i += yes as usize;
    yes
  }

  fn sum(&mut self) -> Option<f64> {
    self.deep += 1;
    if self.deep > 64 {
      return None;
    }
    let mut v = self.product()?;
    loop {
      if self.eat(b'+') {
        v += self.product()?;
      } else if self.eat(b'-') {
        v -= self.product()?;
      } else {
        self.deep -= 1;
        return Some(v);
      }
      self.steps += 1;
    }
  }

  fn product(&mut self) -> Option<f64> {
    let mut v = self.sign()?;
    loop {
      if self.eat(b'*') {
        v *= self.sign()?;
      } else if self.eat(b'/') {
        v /= self.sign()?;
      } else if self.peek() == Some(b'(') {
        v *= self.sign()?;
      } else {
        return Some(v);
      }
      self.steps += 1;
    }
  }

  fn sign(&mut self) -> Option<f64> {
    if self.eat(b'-') {
      self.deep += 1;
      let v = if self.deep > 64 { None } else { self.sign().map(|v| -v) };
      self.deep -= 1;
      return v;
    }
    let v = self.value()?;
    if self.eat(b'^') {
      self.steps += 1;
      return Some(v.powf(self.sign()?));
    }
    Some(v)
  }

  fn value(&mut self) -> Option<f64> {
    if self.eat(b'(') {
      let v = self.sum()?;
      return self.eat(b')').then_some(v).and_then(|v| self.tail(v));
    }
    self.peek()?;
    let start = self.i;
    while self.s.get(self.i).is_some_and(|c| c.is_ascii_digit() || *c == b'.' || *c == b',') {
      self.i += 1;
    }
    if start != self.i {
      let v = std::str::from_utf8(&self.s[start..self.i]).ok()?.replace(',', "").parse().ok()?;
      return self.tail(v);
    }
    while self.s.get(self.i).is_some_and(|c| c.is_ascii_alphabetic()) {
      self.i += 1;
    }
    let word = std::str::from_utf8(&self.s[start..self.i]).ok()?.to_ascii_lowercase();
    self.steps += 1;
    match word.as_str() {
      "pi" => return Some(std::f64::consts::PI),
      "e" => return Some(std::f64::consts::E),
      _ => {}
    }
    if !self.eat(b'(') {
      return None;
    }
    let v = self.sum()?;
    if !self.eat(b')') {
      return None;
    }
    Some(match word.as_str() {
      "sqrt" => v.sqrt(),
      "sin" => v.sin(),
      "cos" => v.cos(),
      "tan" => v.tan(),
      "ln" => v.ln(),
      "log" => v.log10(),
      "abs" => v.abs(),
      "round" => v.round(),
      _ => return None,
    })
  }

  fn tail(&mut self, mut v: f64) -> Option<f64> {
    while self.peek() == Some(b'%') {
      self.i += 1;
      self.steps += 1;
      if self.peek().is_some_and(|c| c.is_ascii_digit()) {
        v %= self.value()?;
      } else {
        v /= 100.0;
      }
    }
    Some(v)
  }
}

pub fn work_out(text: &str) -> Option<String> {
  let text = text.trim().trim_start_matches('=').replace(['×', '·'], "*").replace('÷', "/").replace('−', "-");
  if text.len() > 200 || !text.is_ascii() {
    return None;
  }
  let mut r = Reader { s: text.as_bytes(), i: 0, steps: 0, deep: 0 };
  let v = r.sum()?;
  if r.peek().is_some() || r.steps == 0 || !v.is_finite() {
    return None;
  }
  Some(show(v))
}

fn show(v: f64) -> String {
  if v != 0.0 && !(1e-6..1e15).contains(&v.abs()) {
    return format!("{v:e}");
  }
  let s = format!("{v:.10}");
  let s = s.trim_end_matches('0').trim_end_matches('.');
  if s == "-0" { "0".into() } else { s.into() }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn works_sums_out() {
    for (q, a) in [("2+2*3", "8"), ("(2+3)*4", "20"), ("2^3^2", "512"), ("-2^2", "-4"), ("20% * 50", "10"), ("7 % 4", "3"), ("sqrt(16)/3", "1.3333333333"), ("0.1+0.2", "0.3"), ("1,200*2", "2400"), ("2(3)", "6"), ("3 × 4", "12")] {
      assert_eq!(work_out(q).as_deref(), Some(a), "{q}");
    }
  }

  #[test]
  fn leaves_words_and_plain_numbers_alone() {
    for q in ["", "42", "notes", "2026-", "1/0", "a+b", "(1+2", "1+2)", "...", "-5x", &"(".repeat(150), &"-".repeat(150)] {
      assert_eq!(work_out(q), None, "{q}");
    }
  }
}
