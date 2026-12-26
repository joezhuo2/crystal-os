use super::files;
use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::time::Duration;
use windows::core::{w, BSTR, GUID, PCWSTR};
use windows::Win32::System::Com::{CLSIDFromProgID, CoCreateInstance, IDispatch, CLSCTX_INPROC_SERVER, DISPATCH_FLAGS, DISPATCH_METHOD, DISPATCH_PROPERTYGET, DISPPARAMS};
use windows::Win32::System::Variant::VARIANT;

#[derive(Clone, Debug, PartialEq)]
pub struct Found {
  pub path: String,
  pub name: String,
  pub inside: bool,
  pub score: i32,
}

const FIRST_LIST: Duration = Duration::from_secs(30);
const NAMES: usize = 20;
const INSIDE: usize = 8;
const MOST: usize = 40;
const OWN: i32 = 50;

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

fn question(words: &str, most: usize, inside: bool) -> Option<String> {
  let clean: Vec<String> = words
    .split_whitespace()
    .map(|w| w.chars().filter(|c| c.is_alphanumeric() || matches!(c, '-' | '_' | '.' | '&' | '+')).collect::<String>())
    .filter(|w| !w.is_empty())
    .take(8)
    .collect();
  if clean.is_empty() {
    return None;
  }
  let each: Vec<String> = clean.iter().map(|w| if inside { format!("CONTAINS(System.Search.Contents, '\"{w}*\"')") } else { format!("System.FileName LIKE '%{}%'", w.replace('_', "[_]")) }).collect();
  Some(format!("SELECT TOP {most} System.ItemPathDisplay, System.ItemNameDisplay FROM SystemIndex WHERE SCOPE='file:' AND {} ORDER BY System.DateModified DESC", each.join(" AND ")))
}

fn ask(c: &IDispatch, words: &str, most: usize, inside: bool) -> Option<Vec<Found>> {
  let rows = object(call(c, "Execute", DISPATCH_METHOD, &mut [VARIANT::from(BSTR::from(question(words, most, inside)?))])?)?;
  let mut out = vec![];
  while out.len() < most && bool::try_from(&call(&rows, "EOF", DISPATCH_PROPERTYGET, &mut [])?).ok() == Some(false) {
    let cell = |i: i32| {
      let fields = object(call(&rows, "Fields", DISPATCH_PROPERTYGET, &mut [])?)?;
      let field = object(call(&fields, "Item", DISPATCH_PROPERTYGET, &mut [VARIANT::from(i)])?)?;
      BSTR::try_from(&call(&field, "Value", DISPATCH_PROPERTYGET, &mut [])?).ok().map(|s| s.to_string())
    };
    if let (Some(path), Some(name)) = (cell(0), cell(1)) {
      out.push(Found { score: if inside { 0 } else { files::score(&name, words) + OWN }, path, name, inside });
    }
    call(&rows, "MoveNext", DISPATCH_METHOD, &mut [])?;
  }
  Some(out)
}

fn together(lists: [Vec<Found>; 2]) -> Vec<Found> {
  let mut seen = HashSet::new();
  let mut all = lists.concat();
  all.sort_by_key(|f| -f.score);
  all.into_iter().filter(|f| seen.insert(f.path.to_lowercase())).take(MOST).collect()
}

pub fn start(list: PathBuf, tell: impl Fn(String, Vec<Found>) + Send + 'static) -> Sender<String> {
  let (tx, rx) = channel::<String>();
  super::worker("find", move || {
    let mut c = None;
    if let Err(RecvTimeoutError::Timeout) = rx.recv_timeout(FIRST_LIST) {
      files::keep_fresh(&list);
    }
    while let Ok(mut words) = rx.recv() {
      while let Ok(newer) = rx.recv_timeout(Duration::from_millis(90)) {
        words = newer;
      }
      if words.is_empty() {
        c = None;
        files::keep_fresh(&list);
        continue;
      }
      c = c.or_else(connect);
      let known = c.as_ref().and_then(|c| ask(c, &words, NAMES, false));
      if known.is_none() {
        c = None;
      }
      let named = together([known.unwrap_or_default(), files::search(&list, &words, MOST)]);
      tell(words.clone(), named.clone());
      let inside = c.as_ref().and_then(|c| ask(c, &words, INSIDE, true)).unwrap_or_default();
      if !inside.is_empty() {
        let mut all = named;
        all.extend(inside.into_iter().filter(|f| !all.iter().any(|x| x.path.eq_ignore_ascii_case(&f.path))).collect::<Vec<_>>());
        tell(words, all);
      }
    }
  });
  tx
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn typed_words_cannot_change_the_question() {
    let q = question("a' OR '1'='1 -- x_y", 5, false).unwrap();
    assert_eq!(q.matches('\'').count(), 2 + 2 * 5);
    assert!(q.contains("'%x[_]y%'") && !q.contains("OR '"));
    assert_eq!(question(" '' ", 5, false), None);
    assert!(question("tax' 20\"26", 5, true).unwrap().contains("CONTAINS(System.Search.Contents, '\"tax*\"') AND CONTAINS(System.Search.Contents, '\"2026*\"')"));
  }

  #[test]
  fn the_best_name_comes_first_and_only_once() {
    let f = |path: &str, score| Found { path: path.into(), name: path.into(), inside: false, score };
    let all = together([vec![f("c:\\new", 450), f("C:\\Same", 850)], vec![f("c:\\same", 800), f("c:\\best", 1000)]]);
    assert_eq!(all.iter().map(|f| f.path.as_str()).collect::<Vec<_>>(), ["c:\\best", "C:\\Same", "c:\\new"]);
  }

  #[test]
  fn asking_windows_never_panics() {
    crate::sys::com_worker();
    if let Some(c) = connect() {
      let _ = ask(&c, "readme", 5, false);
      let t = std::time::Instant::now();
      println!("inside: {:?} in {:?}", ask(&c, "readme", 5, true).map(|f| f.len()), t.elapsed());
    }
  }
}
