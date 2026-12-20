import { formatClock } from "@/lib/pomodoro";
import { fileName } from "../fileDrop";
import type { Category, Kind } from "./types";

export function timeLeft(startedAt: number, fraction: number | null, now: number): string | null {
  if (fraction === null || fraction < 0.03 || fraction > 1) return null;
  const elapsed = Math.max(0, now - startedAt);
  return formatClock(Math.round((elapsed * (1 - fraction)) / fraction / 1000));
}

const MAX_NAME = 32;

export function fileLabel(path: string): string {
  const name = fileName(path);
  return name.length <= MAX_NAME ? name : `${name.slice(0, MAX_NAME - 13)}…${name.slice(-12)}`;
}

export const KEYS_NOTE = "Turn on the dynamic island and its Convert tab to use these.";

const NAMED_KEYS: Record<string, [number, string]> = {
  Backquote: [0xc0, "`"],
  Minus: [0xbd, "-"],
  Equal: [0xbb, "="],
  BracketLeft: [0xdb, "["],
  BracketRight: [0xdd, "]"],
  Backslash: [0xdc, "\\"],
  Semicolon: [0xba, ";"],
  Quote: [0xde, "'"],
  Comma: [0xbc, ","],
  Period: [0xbe, "."],
  Slash: [0xbf, "/"],
  Space: [0x20, "Space"],
  Enter: [0x0d, "Enter"],
  NumpadEnter: [0x0d, "Enter"],
  IntlBackslash: [0xe2, "\\"],
  Backspace: [0x08, "Backspace"],
  CapsLock: [0x14, "Caps Lock"],
  Insert: [0x2d, "Insert"],
  Delete: [0x2e, "Delete"],
  Home: [0x24, "Home"],
  End: [0x23, "End"],
  PageUp: [0x21, "Page Up"],
  PageDown: [0x22, "Page Down"],
  ArrowLeft: [0x25, "Left"],
  ArrowUp: [0x26, "Up"],
  ArrowRight: [0x27, "Right"],
  ArrowDown: [0x28, "Down"],
  NumpadMultiply: [0x6a, "Num *"],
  NumpadAdd: [0x6b, "Num +"],
  NumpadSubtract: [0x6d, "Num -"],
  NumpadDecimal: [0x6e, "Num ."],
  NumpadDivide: [0x6f, "Num /"],
};

export function vkFromCode(code: string): number | null {
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) return letter[1].charCodeAt(0);
  const digit = /^(Digit|Numpad)(\d)$/.exec(code);
  if (digit) return (digit[1] === "Digit" ? 0x30 : 0x60) + Number(digit[2]);
  const fn = /^F(\d{1,2})$/.exec(code);
  if (fn && Number(fn[1]) >= 1 && Number(fn[1]) <= 24) return 0x6f + Number(fn[1]);
  return NAMED_KEYS[code]?.[0] ?? null;
}

export function vkName(vk: number): string {
  if ((vk >= 0x30 && vk <= 0x39) || (vk >= 0x41 && vk <= 0x5a)) return String.fromCharCode(vk);
  if (vk >= 0x60 && vk <= 0x69) return `Num ${vk - 0x60}`;
  if (vk >= 0x70 && vk <= 0x87) return `F${vk - 0x6f}`;
  return Object.values(NAMED_KEYS).find(([code]) => code === vk)?.[1] ?? `Key 0x${vk.toString(16).toUpperCase().padStart(2, "0")}`;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  any: "Any",
  image: "Image",
  video: "Video",
  audio: "Audio",
  document: "Document",
  archive: "Archive",
};

export const KIND_LABELS: Record<Kind, string> = { convert: "Convert", modify: "Edit" };
