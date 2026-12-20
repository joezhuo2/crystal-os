use std::collections::HashMap;
use std::path::PathBuf;

use serde::Serialize;
use tauri::AppHandle;

use super::config::{self, Category, Config, Preset, WheelKind};
use super::queue::{self, text, ConverterState};
use super::tools::{self, Tool};
use super::{check_presets, convert, entry, formats, import, is_active, load_config, save_config, sys};

#[derive(Serialize)]
pub struct FileInfo {
  path: String,
  name: String,
  size: u64,
  category: Option<Category>,
}

#[derive(Serialize)]
pub struct Choice {
  id: String,
  kind: WheelKind,
  preset: Preset,
  custom: bool,
  needs: Option<String>,
}

#[derive(Serialize)]
pub struct Inspection {
  files: Vec<FileInfo>,
  category: Option<Category>,
  ext: String,
  skipped: usize,
  choices: Vec<Choice>,
}

#[derive(Serialize)]
pub struct ToolStatus {
  id: &'static str,
  name: &'static str,
  purpose: &'static str,
  licence: &'static str,
  page: &'static str,
  found: bool,
  path: Option<String>,
  installable: bool,
}

async fn blocking<T: Send + 'static>(work: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String> {
  tauri::async_runtime::spawn_blocking(work)
    .await
    .map_err(|e| e.to_string())?
}

fn expand(paths: Vec<PathBuf>) -> Vec<PathBuf> {
  let mut out = Vec::new();
  for path in paths {
    if path.is_dir() {
      if let Ok(entries) = std::fs::read_dir(&path) {
        let mut inner: Vec<PathBuf> = entries
          .filter_map(|e| e.ok().map(|e| e.path()))
          .filter(|p| p.is_file())
          .collect();
        inner.sort();
        out.extend(inner);
      }
    } else if path.is_file() {
      out.push(path);
    }
  }
  out
}

pub(crate) fn pick(paths: Vec<PathBuf>) -> (Vec<PathBuf>, Option<Category>, usize) {
  let files = expand(paths);
  let all = files.len();
  let detected: Vec<(PathBuf, Option<Category>)> = files
    .into_iter()
    .map(|f| {
      let category = formats::detect(&f);
      (f, category)
    })
    .collect();
  let mut counts: HashMap<Category, usize> = HashMap::new();
  for category in detected.iter().filter_map(|(_, c)| *c) {
    *counts.entry(category).or_default() += 1;
  }
  let category = detected.iter().filter_map(|(_, c)| *c).max_by_key(|c| counts[c]);
  let kept: Vec<PathBuf> = detected
    .into_iter()
    .filter(|(_, c)| c.is_some() && *c == category)
    .map(|(f, _)| f)
    .collect();
  let skipped = all - kept.len();
  (kept, category, skipped)
}

fn needs(preset: &Preset, category: Category, ext: &str, ffmpeg: bool, office: bool) -> Option<String> {
  let format = if preset.format.is_empty() {
    ext
  } else {
    preset.format.as_str()
  };
  let native = matches!(format, "zip" | "nobg")
    || (category == Category::Image && preset.strip_gps && !preset.favicon && !preset.lossless);
  if !ffmpeg && !native && matches!(category, Category::Image | Category::Video | Category::Audio) {
    return Some("Needs ffmpeg".into());
  }
  let own_engine =
    format == "zip" || ext == "md" || (ext == "pdf" && matches!(format, "merge" | "txt" | "pdf" | "png" | "jpg"));
  if !office && !own_engine && category == Category::Document {
    return Some("Needs LibreOffice".into());
  }
  let tool = match (category, format) {
    (_, "nobg") => Tool::Rembg,
    (Category::Document, "pdf") if ext == "pdf" => Tool::Ghostscript,
    (Category::Audio, "srt") => Tool::Whisper,
    _ => return None,
  };
  if tools::find(tool).is_none() {
    return Some(format!("Needs {}", tool.name()));
  }
  let model = config::whisper_model();
  (tool == Tool::Whisper && !tools::model_path(&model).exists())
    .then(|| format!("Needs the {} whisper model", tools::model(&model).0))
}

fn inspect(app: &AppHandle, paths: Vec<String>) -> Inspection {
  let (files, category, skipped) = pick(paths.into_iter().map(PathBuf::from).collect());
  let ext = files.first().map(|f| formats::ext_of(f)).unwrap_or_default();
  let mut choices = Vec::new();
  if let Some(category) = category {
    let office = convert::soffice().is_some();
    let ffmpeg = convert::find_ffmpeg().is_some();
    for (kind, label) in [(WheelKind::Convert, "convert"), (WheelKind::Modify, "modify")] {
      for preset in formats::slices(kind, category, &ext, office, &[], files.len()) {
        choices.push(Choice {
          id: format!("{label}:{}", queue::target(&preset)),
          kind,
          needs: needs(&preset, category, &ext, ffmpeg, office),
          preset,
          custom: false,
        });
      }
    }
    for (i, preset) in load_config(app).presets.into_iter().enumerate() {
      if preset.matches(category) {
        choices.push(Choice {
          id: format!("preset:{i}"),
          kind: preset.wheel,
          needs: needs(&preset, category, &ext, ffmpeg, office),
          preset,
          custom: true,
        });
      }
    }
  }
  let files = files
    .iter()
    .map(|f| FileInfo {
      path: text(f),
      name: convert::file_name(f),
      size: f.metadata().map_or(0, |m| m.len()),
      category,
    })
    .collect();
  Inspection {
    files,
    category,
    ext,
    skipped,
    choices,
  }
}

fn estimate(paths: Vec<String>, preset: Preset) -> Option<String> {
  let first = PathBuf::from(paths.first()?);
  if !matches!(
    formats::detect(&first),
    Some(Category::Image | Category::Video | Category::Audio)
  ) {
    return None;
  }
  let size = first.metadata().ok()?.len();
  let (info, dims) = convert::probe_meta(&first).ok()?;
  convert::estimate(&preset, size, &info, dims)
}

fn store(app: &AppHandle, config: &Config) -> Result<(), String> {
  check_presets(&config.presets)?;
  let _apply = entry::serial();
  save_config(app, config)?;
  if is_active() {
    entry::apply(config);
  }
  Ok(())
}

fn status(
  id: &'static str,
  name: &'static str,
  purpose: &'static str,
  licence: &'static str,
  page: &'static str,
  path: Option<PathBuf>,
  installable: bool,
) -> ToolStatus {
  ToolStatus {
    id,
    name,
    purpose,
    licence,
    page,
    found: path.is_some(),
    path: path.map(|p| text(&p)),
    installable,
  }
}

fn tool_statuses() -> Vec<ToolStatus> {
  let mut list = vec![
    status(
      "ffmpeg",
      "ffmpeg",
      "Images, audio and video",
      "GPL-3.0",
      "https://ffmpeg.org/download.html",
      convert::find_ffmpeg(),
      true,
    ),
    status(
      "libreoffice",
      "LibreOffice",
      "Documents, spreadsheets and slides",
      "MPL-2.0",
      "https://www.libreoffice.org/download/download-libreoffice/",
      convert::soffice(),
      true,
    ),
  ];
  for (id, tool) in [
    ("ghostscript", Tool::Ghostscript),
    ("whisper", Tool::Whisper),
    ("rembg", Tool::Rembg),
  ] {
    let installable = tool != Tool::Rembg || tools::on_path("pip");
    let mut row = status(
      id,
      tool.name(),
      tool.purpose(),
      tool.licence(),
      tool.page(),
      tools::find(tool),
      installable,
    );
    if tool == Tool::Whisper && !tools::model_path(&config::whisper_model()).exists() {
      row.found = false;
      row.path = None;
    }
    list.push(row);
  }
  list
}

pub(crate) fn with_ole(read: fn() -> Vec<PathBuf>) -> Vec<PathBuf> {
  use windows::Win32::System::Ole::{OleInitialize, OleUninitialize};
  let ready = unsafe { OleInitialize(None) }.is_ok();
  let paths = read();
  if ready {
    unsafe { OleUninitialize() };
  }
  paths
}

fn texts(paths: Vec<PathBuf>) -> Vec<String> {
  paths.iter().map(|p| text(p)).collect()
}

#[tauri::command]
pub async fn converter_inspect(app: AppHandle, paths: Vec<String>) -> Result<Inspection, String> {
  blocking(move || Ok(inspect(&app, paths))).await
}

#[tauri::command]
pub async fn converter_estimate(paths: Vec<String>, preset: Preset) -> Result<Option<String>, String> {
  blocking(move || Ok(estimate(paths, preset))).await
}

#[tauri::command]
pub async fn converter_start(app: AppHandle, paths: Vec<String>, preset: Preset) -> Result<u64, String> {
  check_presets(std::slice::from_ref(&preset))?;
  let files: Vec<PathBuf> = paths.into_iter().map(PathBuf::from).filter(|p| p.is_file()).collect();
  if files.is_empty() {
    return Err("Nothing to convert.".into());
  }
  Ok(queue::start(&app, files, preset))
}

#[tauri::command]
pub async fn converter_cancel() -> Result<(), String> {
  queue::cancel();
  Ok(())
}

#[tauri::command]
pub async fn converter_state() -> Result<ConverterState, String> {
  Ok(queue::state())
}

#[tauri::command]
pub async fn converter_dismiss(app: AppHandle) -> Result<(), String> {
  queue::dismiss(&app);
  Ok(())
}

#[tauri::command]
pub async fn converter_undo(app: AppHandle) -> Result<(), String> {
  blocking(move || {
    queue::undo(&app);
    Ok(())
  })
  .await
}

#[tauri::command]
pub async fn converter_reveal(path: String) -> Result<(), String> {
  let path = PathBuf::from(path);
  if !path.exists() {
    return Err("That file is no longer there.".into());
  }
  sys::reveal(&path);
  Ok(())
}

#[tauri::command]
pub async fn converter_copy(app: AppHandle, paths: Vec<String>) -> Result<(), String> {
  let files: Vec<PathBuf> = paths.into_iter().map(PathBuf::from).filter(|p| p.exists()).collect();
  if files.is_empty() || !sys::copy_files(queue::owner(&app), &files) {
    return Err("Could not copy to the clipboard.".into());
  }
  Ok(())
}

#[tauri::command]
pub async fn converter_copy_error(app: AppHandle) -> Result<(), String> {
  let error = std::fs::read_to_string(queue::log_path()).map_err(|_| "There is no error to copy.".to_string())?;
  if !sys::copy_text(queue::owner(&app), &error) {
    return Err("Could not copy to the clipboard.".into());
  }
  Ok(())
}

#[tauri::command]
pub async fn converter_open_log() -> Result<(), String> {
  let path = queue::log_path();
  if !path.exists() {
    return Err("There is no log yet.".into());
  }
  sys::open(&path.to_string_lossy());
  Ok(())
}

#[tauri::command]
pub async fn converter_config(app: AppHandle) -> Result<Config, String> {
  Ok(load_config(&app))
}

#[tauri::command]
pub async fn converter_set_config(app: AppHandle, config: Config) -> Result<Config, String> {
  store(&app, &config)?;
  Ok(config)
}

#[tauri::command]
pub async fn converter_presets_export(app: AppHandle) -> Result<String, String> {
  Ok(config::export_presets(&load_config(&app).presets))
}

#[tauri::command]
pub async fn converter_presets_import(app: AppHandle, text: String) -> Result<Vec<Preset>, String> {
  let mut config = load_config(&app);
  config.presets.extend(config::import_presets(&text)?);
  store(&app, &config)?;
  Ok(config.presets)
}

#[tauri::command]
pub async fn converter_restore_presets(app: AppHandle) -> Result<Vec<Preset>, String> {
  let mut config = load_config(&app);
  config.presets = config::default_presets();
  store(&app, &config)?;
  Ok(config.presets)
}

#[tauri::command]
pub async fn converter_tools() -> Result<Vec<ToolStatus>, String> {
  blocking(|| Ok(tool_statuses())).await
}

#[tauri::command]
pub async fn converter_install_tool(id: String) -> Result<(), String> {
  blocking(move || match id.as_str() {
    "ffmpeg" => sys::winget_install("Gyan.FFmpeg"),
    "libreoffice" => sys::winget_install("TheDocumentFoundation.LibreOffice"),
    "ghostscript" => sys::winget_install("ArtifexSoftware.GhostScript"),
    "whisper" => tools::install_whisper(&config::whisper_model(), &mut |_, _| {}),
    "rembg" => {
      tools::launch_installer(Tool::Rembg);
      Ok(())
    }
    _ => Err(format!("Unknown tool: {id}")),
  })
  .await
}

#[tauri::command]
pub async fn converter_import_selection() -> Result<Vec<String>, String> {
  blocking(|| Ok(texts(with_ole(import::explorer_selection)))).await
}

#[tauri::command]
pub async fn converter_import_clipboard() -> Result<Vec<String>, String> {
  blocking(|| Ok(texts(with_ole(import::clipboard)))).await
}

#[tauri::command]
pub async fn converter_set_active(app: AppHandle, active: bool) -> Result<(), String> {
  let held = {
    let _apply = entry::serial();
    super::set_active(active);
    if active {
      entry::apply(&load_config(&app));
      entry::take_held()
    } else {
      entry::remove();
      Vec::new()
    }
  };
  if !held.is_empty() {
    super::deliver_files(&app, held);
  }
  Ok(())
}
