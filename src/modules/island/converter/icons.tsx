import { m, type TargetAndTransition } from "framer-motion";
import {
  AppWindow,
  AudioLines,
  AudioWaveform,
  BellRing,
  Blend,
  Captions,
  Combine,
  Contrast,
  Crop,
  Eraser,
  EyeOff,
  FastForward,
  File,
  FileArchive,
  FileCode,
  FileImage,
  FileText,
  FileType,
  Film,
  GalleryHorizontal,
  Gauge,
  Gem,
  ImageDown,
  LayoutGrid,
  Link2,
  MapPinOff,
  Minimize2,
  Music,
  PackageOpen,
  Rabbit,
  RotateCw,
  Scaling,
  ScanText,
  Scissors,
  Snail,
  Sparkles,
  Speaker,
  Star,
  SunDim,
  Timer,
  Volume1,
  Volume2,
  VolumeX,
  Weight,
  type LucideIcon,
} from "lucide-react";
import type { Category, Choice, Preset } from "./types";

const CATEGORY_ICON: Record<Category, LucideIcon> = {
  image: FileImage,
  video: Film,
  audio: Music,
  document: FileText,
  archive: FileArchive,
  any: File,
};

const OP_ICON: Record<string, LucideIcon> = {
  thumb: ImageDown,
  sheet: LayoutGrid,
  slideshow: GalleryHorizontal,
  join: Link2,
  speed2: FastForward,
  hdr: SunDim,
};

const FORMAT_ICON: Record<string, LucideIcon> = {
  png: FileImage,
  jpg: FileImage,
  webp: FileImage,
  avif: FileImage,
  bmp: FileImage,
  gif: FileImage,
  ico: AppWindow,
  mp4: Film,
  webm: Film,
  mov: Film,
  mkv: Film,
  avi: Film,
  mp3: Music,
  wav: Music,
  flac: Music,
  opus: Music,
  ogg: Music,
  m4a: Music,
  m4r: BellRing,
  srt: Captions,
  txt: ScanText,
  pdf: FileText,
  docx: FileType,
  odt: FileType,
  html: FileCode,
  extract: PackageOpen,
  zip: FileArchive,
  merge: Combine,
  nobg: Eraser,
};

function editIcon(p: Preset): LucideIcon {
  if (p.format === "pdf" && p.quality) return Minimize2;
  if (p.max_size_mb) return Weight;
  if (p.max_dim || p.scale_pct) return Scaling;
  if (p.rotate) return RotateCw;
  if (p.crop) return Crop;
  if (p.grayscale) return Contrast;
  if (p.strip_gps) return MapPinOff;
  if (p.strip_metadata) return EyeOff;
  if (p.lossless) return Gem;
  if (p.quality || p.bitrate_kbps) return Gauge;
  if (p.fps) return Timer;
  if (p.mute) return VolumeX;
  if (p.volume_db) return p.volume_db > 0 ? Volume2 : Volume1;
  if (p.normalize) return AudioWaveform;
  if (p.trim_silence) return AudioLines;
  if (p.mono) return Speaker;
  if (p.fade_s) return Blend;
  if (p.speed !== 1) return p.speed < 1 ? Snail : Rabbit;
  if (p.trim_start || p.trim_end || p.cut_start || p.cut_len) return Scissors;
  return FORMAT_ICON[p.format] ?? Sparkles;
}

function iconFor(choice: Choice): LucideIcon {
  const p = choice.preset;
  if (choice.custom) return Star;
  if (OP_ICON[p.op]) return OP_ICON[p.op];
  if (p.favicon) return AppWindow;
  if (choice.kind === "convert") return FORMAT_ICON[p.format] ?? Sparkles;
  return editIcon(p);
}

function shortLabel(choice: Choice): string {
  const p = choice.preset;
  return p.name.toLowerCase() === p.format.toLowerCase() ? p.format.toUpperCase() : p.name;
}

const HOVER = new Map<LucideIcon, TargetAndTransition>([
  [RotateCw, { rotate: 90 }],
  [Scissors, { rotate: -20 }],
  [Rabbit, { x: 2 }],
  [FastForward, { x: 2 }],
  [Snail, { x: -2 }],
  [Film, { rotate: -8, y: -1 }],
  [Music, { rotate: -8, y: -1 }],
  [Star, { rotate: 72, scale: 1.1 }],
  [VolumeX, { rotate: -12 }],
]);
const DEFAULT_HOVER: TargetAndTransition = { scale: 1.18, y: -1 };

export function CategoryIcon({ category, className }: { category: Category | null; className?: string }) {
  const Icon = CATEGORY_ICON[category ?? "any"];
  return <Icon className={className} aria-hidden />;
}

export function ChoiceIcon({ choice }: { choice: Choice }) {
  const Icon = iconFor(choice);
  return (
    <span className="flex min-w-0 max-w-full flex-col items-center gap-0.5">
      <m.span
        className="inline-flex"
        variants={{ hover: HOVER.get(Icon) ?? DEFAULT_HOVER }}
        transition={{ type: "spring", stiffness: 420, damping: 14 }}
      >
        <Icon className="size-4" aria-hidden />
      </m.span>
      <span className="max-w-full truncate text-[9px] font-medium leading-tight tracking-wide">{shortLabel(choice)}</span>
    </span>
  );
}
