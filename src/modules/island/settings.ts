import { useMemo } from "react";
import { useStored } from "./hooks";
import { SOUND_SETTINGS } from "./sounds";
import type { IslandTab, IslandWarningKind } from "./types";

export const ISLAND_SETTINGS_KEY = "island.settings";

export const PILL_ITEMS = ["cpu", "ram", "igpu", "dgpu", "timer", "orb", "ticker", "moments", "converter"] as const;
export type PillItem = (typeof PILL_ITEMS)[number];

export const ISLAND_TABS: readonly IslandTab[] = ["home", "claude", "system", "stocks", "focus", "notes", "convert"];
export const ISLAND_WARNING_KINDS: readonly IslandWarningKind[] = ["mic", "camera", "battery", "temp", "disk", "memory"];

export interface IslandSettings {
  pill: Record<PillItem, boolean>;
  tabs: Record<IslandTab, boolean>;
  warnings: Record<IslandWarningKind, boolean>;
  sounds: Record<(typeof SOUND_SETTINGS)[number], boolean>;
}

function allOn<K extends string>(keys: readonly K[]): Record<K, boolean> {
  return Object.fromEntries(keys.map((k) => [k, true])) as Record<K, boolean>;
}

export const DEFAULT_ISLAND_SETTINGS: IslandSettings = {
  pill: allOn(PILL_ITEMS),
  tabs: allOn(ISLAND_TABS),
  warnings: allOn(ISLAND_WARNING_KINDS),
  sounds: allOn(SOUND_SETTINGS),
};

function mergeGroup<K extends string>(raw: unknown, keys: readonly K[]): Record<K, boolean> {
  const group = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(keys.map((k) => [k, typeof group[k] === "boolean" ? group[k] : true])) as Record<K, boolean>;
}

export function mergeIslandSettings(raw: unknown): IslandSettings {
  const root = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    pill: mergeGroup(root.pill, PILL_ITEMS),
    tabs: mergeGroup(root.tabs, ISLAND_TABS),
    warnings: mergeGroup(root.warnings, ISLAND_WARNING_KINDS),
    sounds: mergeGroup(root.sounds, SOUND_SETTINGS),
  };
}

export function visibleTabs(settings: IslandSettings): IslandTab[] {
  const tabs = ISLAND_TABS.filter((t) => settings.tabs[t]);
  return tabs.length > 0 ? tabs : ["home"];
}

export function useIslandSettings(): [IslandSettings, (next: IslandSettings) => void] {
  const [raw, setRaw] = useStored<unknown>(ISLAND_SETTINGS_KEY, null);
  const key = JSON.stringify(raw ?? null);
  const settings = useMemo(() => mergeIslandSettings(JSON.parse(key)), [key]);
  return [settings, setRaw];
}
