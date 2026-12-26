#![windows_subsystem = "windows"]

mod act;
mod anim;
mod app;
mod canvas;
mod config;
mod data;
mod dock;
mod edit;
mod geom;
mod guard;
mod keys;
mod lens;
#[cfg(test)]
mod looks;
mod link;
mod pane;
mod pill;
mod run;
mod search;
mod store;
mod sums;
mod sys;
mod theme;
mod ui;
mod uia;
mod views;
mod when;

fn main() {
  let args: Vec<String> = std::env::args().skip(1).collect();
  let first = args.first().map(String::as_str).unwrap_or("");
  match first {
    "--restore" => {
      if !guard::restore() {
        guard::show_bars();
      }
    }
    "--guard" => {
      if let Some(pid) = args.get(1).and_then(|p| p.parse().ok()) {
        guard::watch(pid, "");
      }
    }
    "--quit" => {
      if let Some(w) = run::running() {
        let _ = unsafe { windows::Win32::UI::WindowsAndMessaging::PostMessageW(Some(w), windows::Win32::UI::WindowsAndMessaging::WM_CLOSE, Default::default(), Default::default()) };
      }
    }
    _ => bar(first == "--try"),
  }
}

fn bar(trial: bool) {
  if !trial && !config::Config::load(&config::dir()).enabled {
    return;
  }
  if !guard::single("LumaBar") {
    return;
  }
  let _ = unsafe { windows::Win32::System::Ole::OleInitialize(None) };
  if !trial {
    guard::restore();
  }
  match run::Host::new(trial) {
    Ok(h) => h.run(),
    Err(e) => {
      eprintln!("The bar could not start: {e}");
      std::process::exit(2);
    }
  }
}
