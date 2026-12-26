import { useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowLeftRight, Ban, Crop, RectangleHorizontal, RectangleVertical, RotateCw, SlidersHorizontal, Square, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { NumberInput } from "@/components/ui/number-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { CATEGORY_LABELS, KEYS_NOTE, KIND_LABELS, vkFromCode, vkName } from "./format";
import { IconChoice } from "./IconChoice";
import type { Category, Kind, Preset } from "./types";

const RATIO_ICONS: Record<string, LucideIcon> = { "1:1": Square, "4:3": RectangleHorizontal, "16:9": RectangleHorizontal, "9:16": RectangleVertical };

const FORMATS: Record<Category, string[]> = {
  image: ["png", "jpg", "webp", "avif", "gif", "ico", "bmp", "pdf"],
  video: ["mp4", "webm", "mov", "mkv", "avi", "gif", "webp", "mp3", "m4a", "srt"],
  audio: ["mp3", "wav", "flac", "opus", "ogg", "m4a", "m4r"],
  document: ["pdf", "docx", "odt", "txt", "html"],
  archive: ["extract"],
  any: [],
};

const KEEP = "keep";

function formatOptions(category: Category, current: string): string[] {
  const list = category === "any" ? [...FORMATS.image, ...FORMATS.video, ...FORMATS.audio] : FORMATS[category];
  return [...new Set([...list, ...(current ? [current] : [])])];
}

const withCurrent = <T extends string | number>(list: T[], current: T) => (list.includes(current) ? list : [...list, current]);

const off = (unit: string) => (v: number) => (Math.round(v) === 0 ? "Off" : `${Math.round(v)}${unit}`);
const seconds = (v: number) => (v <= 0 ? "Off" : `${v} s`);

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="text-right text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function SliderField({ label, hint, value, min, max, step, format, onChange }: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <Field label={label} hint={hint}>
      <div className="flex items-center gap-3">
        <Slider className="flex-1" min={min} max={max} step={step} value={[value]} onValueChange={([v]) => onChange(v)} aria-label={label} />
        <span className="w-16 text-right text-xs tabular-nums text-muted-foreground">{format(value)}</span>
      </div>
    </Field>
  );
}

function ToggleField({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
}

function ChoiceField<T extends string>({ label, hint, value, options, onChange }: {
  label: string;
  hint?: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <Field label={label} hint={hint}>
      <Select value={value} onValueChange={(v) => onChange(v as T)}>
        <SelectTrigger className="h-9 text-sm" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([v, text]) => (
            <SelectItem key={v} value={v} className="text-sm">
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function KeyField({ value, disabled, onChange }: { value: number; disabled: boolean; onChange: (vk: number) => void }) {
  const [recording, setRecording] = useState(false);

  const capture = (e: KeyboardEvent) => {
    if (!recording || e.key === "Tab") return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") return setRecording(false);
    const vk = vkFromCode(e.code);
    if (vk === null) return;
    onChange(vk);
    setRecording(false);
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-w-28 justify-start"
        aria-label={`Quick key: ${recording ? "press a key" : value ? vkName(value) : "none"}`}
        aria-pressed={recording}
        disabled={disabled}
        data-popup={recording ? "" : undefined}
        onClick={() => setRecording(!recording)}
        onBlur={() => setRecording(false)}
        onKeyDown={capture}
      >
        {recording ? "Press a key" : value ? vkName(value) : "None"}
      </Button>
      {value !== 0 && !disabled && <IconButton icon={X} label="Clear quick key" variant="ghost" onClick={() => onChange(0)} />}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3 border-t border-white/[0.06] pt-4">
      <legend className="pr-2 text-xs uppercase tracking-widest text-muted-foreground">{title}</legend>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function PresetEditor({ preset, others, isNew, keysUsable, onSave, onClose }: {
  preset: Preset;
  others: Preset[];
  isNew: boolean;
  keysUsable: boolean;
  onSave: (preset: Preset) => Promise<string | null>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(preset);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Preset>(key: K, value: Preset[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const save = async () => {
    setSaving(true);
    setError(await onSave(draft));
    setSaving(false);
  };

  const clash = draft.key ? others.find((p) => p.key === draft.key) : undefined;
  const categories =withCurrent<Category>(["any", "image", "video", "audio", "document"], draft.category);

  return (
    <ModalDialog onClose={onClose} scrim="background" described className="max-h-[85vh] max-w-2xl space-y-5 overflow-y-auto p-6 scrollbar-thin">
      <div className="flex items-start justify-between gap-4">
        <div>
          <DialogTitle className="text-lg tracking-normal">{isNew ? "New preset" : "Edit preset"}</DialogTitle>
          <DialogDescription className="mt-0.5 text-xs">Settings left at Off or Keep leave that part of the file unchanged.</DialogDescription>
        </div>
        <IconButton icon={X} label="Close" variant="ghost" onClick={onClose} />
      </div>

      <Group title="Preset">
        <Field label="Name" hint="Shown on its tile">
          <Input value={draft.name} maxLength={64} onChange={(e) => set("name", e.target.value)} aria-label="Name" className="h-9" data-autofocus />
        </Field>
        <Field label="Kind" hint="Convert changes the format, Edit keeps it">
          <IconChoice<Kind>
            label="Kind"
            value={draft.wheel}
            options={[
              { value: "convert", label: KIND_LABELS.convert, icon: ArrowLeftRight },
              { value: "modify", label: KIND_LABELS.modify, icon: SlidersHorizontal },
            ]}
            onChange={(v) => set("wheel", v)}
          />
        </Field>
        <ChoiceField<Category>
          label="File type"
          value={draft.category}
          options={categories.map((c) => [c, CATEGORY_LABELS[c]])}
          onChange={(v) => set("category", v)}
        />
        <ChoiceField
          label="Output format"
          hint="Keep leaves it unchanged"
          value={draft.format || KEEP}
          options={[[KEEP, "Keep"], ...formatOptions(draft.category, draft.format).map((f): [string, string] => [f, f.toUpperCase()])]}
          onChange={(v) => set("format", v === KEEP ? "" : v)}
        />
        <Field label="Quick key" hint="Press while dragging a file to run this preset">
          <KeyField value={draft.key} disabled={!keysUsable} onChange={(vk) => set("key", vk)} />
          {!keysUsable && <p className="text-xs text-muted-foreground">{KEYS_NOTE}</p>}
          {clash && <p className="text-xs text-amber-400">Also used by {clash.name}</p>}
        </Field>
      </Group>

      <Group title="Size and quality">
        <SliderField label="Max size" hint="Video and audio target size" value={draft.max_size_mb} min={0} max={500} step={1} format={off(" MB")} onChange={(v) => set("max_size_mb", v)} />
        <SliderField label="Max dimension" hint="Longest edge" value={draft.max_dim} min={0} max={7680} step={20} format={off(" px")} onChange={(v) => set("max_dim", v)} />
        <SliderField label="Scale" hint="Percent of the original" value={draft.scale_pct} min={0} max={100} step={5} format={off("%")} onChange={(v) => set("scale_pct", v)} />
        <SliderField label="Quality" hint="Images and video, 1 to 100" value={draft.quality} min={0} max={100} step={1} format={off("")} onChange={(v) => set("quality", v)} />
        <SliderField label="Audio bitrate" value={draft.bitrate_kbps} min={0} max={320} step={8} format={off(" kbps")} onChange={(v) => set("bitrate_kbps", v)} />
        <SliderField label="Frame rate" value={draft.fps} min={0} max={120} step={1} format={off(" fps")} onChange={(v) => set("fps", v)} />
      </Group>

      <Group title="Picture">
        <Field label="Rotate">
          <IconChoice
            label="Rotate"
            value={String(draft.rotate)}
            options={withCurrent([0, 90, 180, 270], draft.rotate).map((d) => ({
              value: String(d),
              label: d === 0 ? "No rotation" : `Rotate ${d}°`,
              icon: d === 0 ? Ban : RotateCw,
              text: d === 0 ? undefined : `${d}°`,
            }))}
            onChange={(v) => set("rotate", Number(v))}
          />
        </Field>
        <Field label="Crop" hint="Centred, to this aspect ratio">
          <IconChoice
            label="Crop"
            value={draft.crop || "none"}
            options={[
              { value: "none", label: "No crop", icon: Ban },
              ...withCurrent(["1:1", "4:3", "16:9", "9:16"], draft.crop || "1:1").map((r) => ({
                value: r,
                label: `Crop ${r}`,
                icon: RATIO_ICONS[r] ?? Crop,
                text: r,
              })),
            ]}
            onChange={(v) => set("crop", v === "none" ? "" : v)}
          />
        </Field>
        <ToggleField label="Grayscale" checked={draft.grayscale} onChange={(on) => set("grayscale", on)} />
        <ToggleField label="Favicon" hint="Image to a multi-size ICO" checked={draft.favicon} onChange={(on) => set("favicon", on)} />
        <ToggleField label="Lossless" hint="Smaller PNG, same pixels" checked={draft.lossless} onChange={(on) => set("lossless", on)} />
      </Group>

      <Group title="Sound">
        <SliderField label="Volume" hint="Gain in decibels" value={draft.volume_db} min={-20} max={20} step={0.5} format={(v) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`} onChange={(v) => set("volume_db", v)} />
        <SliderField label="Fade" hint="Audio fade in and out" value={draft.fade_s} min={0} max={10} step={0.5} format={seconds} onChange={(v) => set("fade_s", v)} />
        <SliderField label="Speed" hint="Audio speed, pitch kept" value={draft.speed} min={0.5} max={2} step={0.05} format={(v) => (Math.abs(v - 1) < 0.01 ? "Off" : `${v.toFixed(2)}x`)} onChange={(v) => set("speed", v)} />
        <ToggleField label="Normalize loudness" checked={draft.normalize} onChange={(on) => set("normalize", on)} />
        <ToggleField label="Trim silence" checked={draft.trim_silence} onChange={(on) => set("trim_silence", on)} />
        <ToggleField label="Mono" checked={draft.mono} onChange={(on) => set("mono", on)} />
        <ToggleField label="Mute" checked={draft.mute} onChange={(on) => set("mute", on)} />
      </Group>

      <Group title="Length">
        <Field label="Trim start" hint="Seconds, 0 leaves it unchanged">
          <NumberInput className="h-9" min={0} max={86400} step={0.5} value={draft.trim_start} onChange={(e) => set("trim_start", Number(e.target.value) || 0)} aria-label="Trim start" />
        </Field>
        <Field label="Trim end" hint="Seconds, 0 leaves it unchanged">
          <NumberInput className="h-9" min={0} max={86400} step={0.5} value={draft.trim_end} onChange={(e) => set("trim_end", Number(e.target.value) || 0)} aria-label="Trim end" />
        </Field>
        <SliderField label="Cut start" hint="Audio, seconds to skip" value={draft.cut_start} min={0} max={600} step={1} format={seconds} onChange={(v) => set("cut_start", v)} />
        <SliderField label="Cut length" hint="Audio, seconds to keep" value={draft.cut_len} min={0} max={600} step={1} format={seconds} onChange={(v) => set("cut_len", v)} />
      </Group>

      <Group title="Metadata and advanced">
        <ToggleField label="Strip metadata" checked={draft.strip_metadata} onChange={(on) => set("strip_metadata", on)} />
        <ToggleField label="Remove GPS only" checked={draft.strip_gps} onChange={(on) => set("strip_gps", on)} />
        <div className="sm:col-span-2">
          <Field label="ffmpeg arguments" hint="Added before the output file">
            <Input
              value={draft.args}
              maxLength={1000}
              onChange={(e) => set("args", e.target.value)}
              aria-label="ffmpeg arguments"
              placeholder='-preset slow -metadata "title=x"'
              className="h-9 font-mono text-xs"
            />
          </Field>
        </div>
      </Group>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" disabled={saving} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </ModalDialog>
  );
}
