export type Category = "image" | "video" | "audio" | "document" | "archive" | "any";
export type Kind = "convert" | "modify";

export interface Preset {
  name: string;
  wheel: Kind;
  category: Category;
  format: string;
  max_size_mb: number;
  max_dim: number;
  scale_pct: number;
  quality: number;
  bitrate_kbps: number;
  fps: number;
  rotate: number;
  volume_db: number;
  normalize: boolean;
  trim_silence: boolean;
  mono: boolean;
  mute: boolean;
  strip_metadata: boolean;
  trim_start: number;
  trim_end: number;
  op: string;
  crop: string;
  grayscale: boolean;
  favicon: boolean;
  lossless: boolean;
  strip_gps: boolean;
  fade_s: number;
  speed: number;
  cut_start: number;
  cut_len: number;
  key: number;
  args: string;
}

export interface ConverterConfig {
  selection_key: number;
  clipboard_key: number;
  close_delay_ms: number;
  sounds: boolean;
  copy_to_clipboard: boolean;
  output_mode: "next_to_original" | "folder";
  output_folder: string;
  hardware_encoding: boolean;
  parallel_jobs: number;
  replace_original: boolean;
  context_menu: boolean;
  whisper_model: string;
  presets: Preset[];
}

export interface FileInfo {
  path: string;
  name: string;
  size: number;
  category: Category | null;
}

export interface Choice {
  id: string;
  kind: Kind;
  preset: Preset;
  custom: boolean;
  needs: string | null;
}

export interface Inspection {
  files: FileInfo[];
  category: Category | null;
  ext: string;
  skipped: number;
  choices: Choice[];
}

export interface JobView {
  id: number;
  name: string;
  target: string;
  index: number;
  total: number;
  fraction: number | null;
  speed: number | null;
  started_at: number;
}

export interface ResultView {
  outputs: string[];
  failed: string[];
  total: number;
  message: string;
  error: string | null;
  seconds: number;
}

export interface ConverterState {
  phase: "idle" | "running" | "done" | "failed";
  job: JobView | null;
  waiting: number;
  result: ResultView | null;
  recent: string[];
  can_undo: boolean;
}

export interface ToolStatus {
  id: "ffmpeg" | "libreoffice" | "ghostscript" | "whisper" | "rembg";
  name: string;
  purpose: string;
  licence: string;
  page: string;
  found: boolean;
  path: string | null;
  installable: boolean;
}
