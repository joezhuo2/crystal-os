use std::sync::mpsc::{channel, Sender};
use windows::core::{w, BSTR, GUID, PCWSTR};
use windows::Win32::System::Com::{CLSIDFromProgID, CoCreateInstance, IDispatch, CLSCTX_INPROC_SERVER, DISPATCH_FLAGS, DISPATCH_METHOD, DISPATCH_PROPERTYGET, DISPPARAMS};
use windows::Win32::System::Variant::VARIANT;

#[derive(Clone, Debug, PartialEq)]
pub struct Found {
  pub path: String,
  pub name: String,
}

fn call(on: &IDispatch, name: &str, how: DISPATCH_FLAGS, args: &mut [VARIANT]) -> Option<VARIANT> {
  let wide: Vec<u16> = name.encode_utf16().chain([0]).collect();
  let mut id = 0;
  let mut out = VARIANT::default();
  args.reverse();
  let p = DISPPARAMS { rgvarg: args.as_mut_ptr(), cArgs: args.len() as u32, ..Default::default() };
  unsafe {
    on.GetIDsOfNames(&GUID::zeroed(), &PCWSTR(wide.as_ptr()), 1, 0, &mut id).ok()?;
    on.Invoke(id, &GUID::zeroed(), 0, how, &p, Some(&mut out), None, None).ok()?;
  }
  Some(out)
}

fn object(v: VARIANT) -> Option<IDispatch> {
  IDispatch::try_from(&v).ok()
}

fn connect() -> Option<IDispatch> {
  unsafe {
    let id = CLSIDFromProgID(w!("ADODB.Connection")).ok()?;
    let c: IDispatch = CoCreateInstance(&id, None, CLSCTX_INPROC_SERVER).ok()?;
    call(&c, "Open", DISPATCH_METHOD, &mut [VARIANT::from(BSTR::from("Provider=Search.CollatorDSO;Extended Properties='Application=Windows';"))])?;
    Some(c)
  }
}

pub fn question(words: &str, most: usize) -> Option<String> {
  let clean: Vec<String> = words
    .split_whitespace()
    .map(|w| w.chars().filter(|c| c.is_alphanumeric() || matches!(c, '-' | '_' | '.' | '&' | '+')).collect::<String>())
    .filter(|w| !w.is_empty())
    .take(8)
    .collect();
  if clean.is_empty() {
    return None;
  }
  let each: Vec<String> = clean.iter().map(|w| format!("System.FileName LIKE '%{}%'", w.replace('_', "[_]"))).collect();
  Some(format!("SELECT TOP {most} System.ItemPathDisplay, System.ItemNameDisplay FROM SystemIndex WHERE SCOPE='file:' AND {} ORDER BY System.DateModified DESC", each.join(" AND ")))
}

fn ask(c: &IDispatch, words: &str) -> Option<Vec<Found>> {
  let rows = object(call(c, "Execute", DISPATCH_METHOD, &mut [VARIANT::from(BSTR::from(question(words, 12)?))])?)?;
  let mut out = vec![];
  while out.len() < 12 && bool::try_from(&call(&rows, "EOF", DISPATCH_PROPERTYGET, &mut [])?).ok() == Some(false) {
    let cell = |i: i32| {
      let fields = object(call(&rows, "Fields", DISPATCH_PROPERTYGET, &mut [])?)?;
      let field = object(call(&fields, "Item", DISPATCH_PROPERTYGET, &mut [VARIANT::from(i)])?)?;
      BSTR::try_from(&call(&field, "Value", DISPATCH_PROPERTYGET, &mut [])?).ok().map(|s| s.to_string())
    };
    if let (Some(path), Some(name)) = (cell(0), cell(1)) {
      out.push(Found { path, name });
    }
    call(&rows, "MoveNext", DISPATCH_METHOD, &mut [])?;
  }
  Some(out)
}

pub fn start(tell: impl Fn(String, Vec<Found>) + Send + 'static) -> Sender<String> {
  let (tx, rx) = channel::<String>();
  super::worker("find", move || {
    let mut c = None;
    while let Ok(mut words) = rx.recv() {
      while let Ok(newer) = rx.recv_timeout(std::time::Duration::from_millis(90)) {
        words = newer;
      }
      if words.is_empty() {
        c = None;
        continue;
      }
      c = c.or_else(connect);
      let found = c.as_ref().and_then(|c| ask(c, &words));
      if found.is_none() {
        c = None;
      }
      tell(words, found.unwrap_or_default());
    }
  });
  tx
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn typed_words_cannot_change_the_question() {
    let q = question("a' OR '1'='1 -- x_y", 5).unwrap();
    assert_eq!(q.matches('\'').count(), 2 + 2 * 5);
    assert!(q.contains("'%x[_]y%'") && !q.contains("OR '"));
    assert_eq!(question(" '' ", 5), None);
  }

  #[test]
  fn asking_windows_never_panics() {
    crate::sys::com_worker();
    if let Some(c) = connect() {
      let _ = ask(&c, "readme");
    }
  }
}
