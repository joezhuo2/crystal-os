import type { Category, Choice, Preset } from "./types";

export const DEFAULT_PRESET: Preset = {
  name: "New preset",
  wheel: "modify",
  category: "any",
  format: "",
  max_size_mb: 0,
  max_dim: 0,
  scale_pct: 0,
  quality: 0,
  bitrate_kbps: 0,
  fps: 0,
  rotate: 0,
  volume_db: 0,
  normalize: false,
  trim_silence: false,
  mono: false,
  mute: false,
  strip_metadata: false,
  trim_start: 0,
  trim_end: 0,
  op: "",
  crop: "",
  grayscale: false,
  favicon: false,
  lossless: false,
  strip_gps: false,
  fade_s: 0,
  speed: 1,
  cut_start: 0,
  cut_len: 0,
  key: 0,
  args: "",
};

const MAX_NAME = 64;
const IGNORED = new Set<keyof Preset>(["name", "wheel", "category", "key"]);
const SHARED: Partial<Record<keyof Preset, string>> = {
  max_dim: "dims",
  scale_pct: "dims",
  volume_db: "loudness",
  normalize: "loudness",
  trim_start: "trim",
  trim_end: "trim",
  cut_start: "trim",
  cut_len: "trim",
};
const FIELDS = (Object.keys(DEFAULT_PRESET) as (keyof Preset)[]).filter((k) => !IGNORED.has(k));

const changed = (preset: Preset) => FIELDS.filter((k) => preset[k] !== DEFAULT_PRESET[k]);

export function slotsOf(preset: Preset): string[] {
  return [...new Set(changed(preset).map((k) => SHARED[k] ?? k))];
}

const standsAlone = (choice: Choice) => choice.custom || choice.preset.op !== "";

export function toggleChoice(selected: Choice[], choice: Choice): Choice[] {
  if (selected.some((c) => c.id === choice.id)) return selected.filter((c) => c.id !== choice.id);
  if (standsAlone(choice) || selected.some(standsAlone)) return [choice];
  const slots = slotsOf(choice.preset);
  return [...selected.filter((c) => !slotsOf(c.preset).some((s) => slots.includes(s))), choice];
}

export function composePreset(selected: Choice[], category: Category): Preset | null {
  if (selected.length === 0) return null;
  if (selected.length === 1) return selected[0].preset;
  const merged: Preset = { ...DEFAULT_PRESET };
  for (const { preset } of selected) for (const k of changed(preset)) Object.assign(merged, { [k]: preset[k] });
  const edits = selected.filter((c) => c.kind === "modify");
  return {
    ...merged,
    name: (edits.length ? edits : selected).map((c) => c.preset.name).join(" ").slice(0, MAX_NAME),
    wheel: edits.length ? "modify" : "convert",
    category,
  };
}

const label = (p: Preset) => (p.name.toLowerCase() === p.format.toLowerCase() ? p.format : p.name);

export function targetLabel(selected: Choice[]): string {
  const ordered = [...selected.filter((c) => c.kind === "convert"), ...selected.filter((c) => c.kind !== "convert")];
  return ordered.map((c) => label(c.preset)).join(" + ");
}
