import { describe, expect, it } from "vitest";
import { DEFAULT_ISLAND_SETTINGS, mergeIslandSettings, visibleTabs } from "./settings";

describe("mergeIslandSettings", () => {
  it("returns the defaults for nothing or junk", () => {
    for (const raw of [undefined, null, 5, "x", []]) {
      expect(mergeIslandSettings(raw)).toEqual(DEFAULT_ISLAND_SETTINGS);
    }
  });

  it("fills missing groups and keys", () => {
    const merged = mergeIslandSettings({ pill: { cpu: false }, tabs: { notes: false } });
    expect(merged.pill.cpu).toBe(false);
    expect(merged.pill.ram).toBe(true);
    expect(merged.tabs.notes).toBe(false);
    expect(merged.tabs.home).toBe(true);
    expect(merged.tabs.convert).toBe(true);
    expect(merged.warnings).toEqual(DEFAULT_ISLAND_SETTINGS.warnings);
  });

  it("replaces values of the wrong type", () => {
    const merged = mergeIslandSettings({ pill: { cpu: "no", ram: 0 }, tabs: "none", warnings: { mic: false } });
    expect(merged.pill.cpu).toBe(true);
    expect(merged.pill.ram).toBe(true);
    expect(merged.tabs).toEqual(DEFAULT_ISLAND_SETTINGS.tabs);
    expect(merged.warnings.mic).toBe(false);
  });

  it("ignores extra keys", () => {
    const merged = mergeIslandSettings({ extra: 1, pill: { bogus: false } });
    expect(merged).toEqual(DEFAULT_ISLAND_SETTINGS);
    expect("bogus" in merged.pill).toBe(false);
  });
});

describe("visibleTabs", () => {
  it("lists tabs in the fixed order", () => {
    expect(visibleTabs(DEFAULT_ISLAND_SETTINGS)).toEqual(["home", "claude", "system", "stocks", "focus", "notes", "convert"]);
  });

  it("skips hidden tabs", () => {
    const settings = mergeIslandSettings({ tabs: { home: false, system: false } });
    expect(visibleTabs(settings)).toEqual(["claude", "stocks", "focus", "notes", "convert"]);
  });

  it("falls back to home when every tab is off", () => {
    const off = { home: false, claude: false, system: false, stocks: false, focus: false, notes: false, convert: false };
    expect(visibleTabs(mergeIslandSettings({ tabs: off }))).toEqual(["home"]);
  });
});
