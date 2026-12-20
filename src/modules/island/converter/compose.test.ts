import { describe, expect, it } from "vitest";
import { DEFAULT_PRESET, composePreset, slotsOf, targetLabel, toggleChoice } from "./compose";
import type { Choice, Preset } from "./types";

const preset = (over: Partial<Preset>): Preset => ({ ...DEFAULT_PRESET, ...over });
const convert = (format: string): Choice => ({
  id: `convert:${format}`,
  kind: "convert",
  preset: preset({ name: format.toUpperCase(), wheel: "convert", format }),
  custom: false,
  needs: null,
});
const modify = (name: string, over: Partial<Preset>): Choice => ({
  id: `modify:${name}`,
  kind: "modify",
  preset: preset({ name, category: "video", ...over }),
  custom: false,
  needs: null,
});

const webm = convert("webm");
const mp4 = convert("mp4");
const mb8 = modify("8 MB", { max_size_mb: 8 });
const mb25 = modify("25 MB", { max_size_mb: 25 });
const mute = modify("Mute", { mute: true });
const thumb = modify("Thumbnail", { op: "thumb", format: "jpg" });
const custom: Choice = { id: "preset:0", kind: "modify", preset: preset({ name: "Discord 10 MB", format: "mp4", max_size_mb: 10 }), custom: true, needs: null };
const ids = (list: Choice[]) => list.map((c) => c.id);

describe("slotsOf", () => {
  it("lists the non-default fields, leaving out name, wheel, category and key", () => {
    expect(slotsOf(DEFAULT_PRESET)).toEqual([]);
    expect(slotsOf(preset({ name: "x", wheel: "convert", category: "image", key: 65 }))).toEqual([]);
    expect(slotsOf(webm.preset)).toEqual(["format"]);
    expect(slotsOf(preset({ format: "ico", favicon: true }))).toEqual(["format", "favicon"]);
  });

  it("groups fields that set the same thing", () => {
    expect(slotsOf(preset({ max_dim: 1920 }))).toEqual(["dims"]);
    expect(slotsOf(preset({ scale_pct: 50 }))).toEqual(["dims"]);
    expect(slotsOf(preset({ volume_db: 6 }))).toEqual(["loudness"]);
    expect(slotsOf(preset({ normalize: true }))).toEqual(["loudness"]);
    for (const field of ["trim_start", "trim_end", "cut_start", "cut_len"] as const) {
      expect(slotsOf(preset({ [field]: 30 }))).toEqual(["trim"]);
    }
    expect(slotsOf(preset({ speed: 1.5 }))).toEqual(["speed"]);
  });
});

describe("toggleChoice", () => {
  it("removes a choice that is already selected", () => {
    expect(ids(toggleChoice([webm, mute], mute))).toEqual(["convert:webm"]);
  });

  it("drops selected choices that share a slot", () => {
    expect(ids(toggleChoice([mb8], mb25))).toEqual(["modify:25 MB"]);
    expect(ids(toggleChoice([webm], mp4))).toEqual(["convert:mp4"]);
    expect(ids(toggleChoice([webm, mb8], mute))).toEqual(["convert:webm", "modify:8 MB", "modify:Mute"]);
  });

  it("lets a preset or an operation stand alone", () => {
    expect(ids(toggleChoice([webm, mute], custom))).toEqual(["preset:0"]);
    expect(ids(toggleChoice([webm, mute], thumb))).toEqual(["modify:Thumbnail"]);
    expect(ids(toggleChoice([custom], mute))).toEqual(["modify:Mute"]);
    expect(ids(toggleChoice([thumb], webm))).toEqual(["convert:webm"]);
  });
});

describe("composePreset", () => {
  it("gives nothing for nothing and a lone choice unchanged", () => {
    expect(composePreset([], "video")).toBeNull();
    expect(composePreset([mb8], "video")).toBe(mb8.preset);
    expect(composePreset([webm], "video")?.wheel).toBe("convert");
  });

  it("merges a format and edits into one preset", () => {
    expect(composePreset([webm, mb8, mute], "video")).toEqual({
      ...DEFAULT_PRESET,
      format: "webm",
      max_size_mb: 8,
      mute: true,
      wheel: "modify",
      name: "8 MB Mute",
      category: "video",
    });
  });

  it("keeps the name within the 64 characters a preset allows", () => {
    const many = Array.from({ length: 8 }, (_, i) => modify(`Long edit name ${i}`, { fps: i + 1 }));
    expect(composePreset(many, "image")!.name).toHaveLength(64);
  });
});

describe("targetLabel", () => {
  it("names the target the way the queue does", () => {
    expect(targetLabel([webm])).toBe("webm");
    expect(targetLabel([mb8, mute])).toBe("8 MB + Mute");
    expect(targetLabel([mb8, webm, mute])).toBe("webm + 8 MB + Mute");
    expect(targetLabel([])).toBe("");
  });
});
