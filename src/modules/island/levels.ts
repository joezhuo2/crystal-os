export const LEVEL_YELLOW = "#facc15";
export const LEVEL_RED = "#f87171";
export const TEMP_SCALE = 105;

export type RingLevel = "normal" | "warning" | "critical";

export function ringLevel(value: number, scale: number): RingLevel {
  const ratio = scale > 0 ? value / scale : 0;
  return ratio > 0.9 ? "critical" : ratio > 0.7 ? "warning" : "normal";
}

export function levelColor(value: number, scale: number, normal: string): string {
  const level = ringLevel(value, scale);
  return level === "critical" ? LEVEL_RED : level === "warning" ? LEVEL_YELLOW : normal;
}

export const RING_ACCENT = {
  cpu: "#64D2FF",
  ram: "#5E5CE6",
  igpu: "#66D4CF",
  dgpu: "#30D158",
  disk: "#BF5AF2",
  net: "#0A84FF",
} as const;

export const RING_STROKE = { pill: 3.6, pillPair: 2.4, strip: 6.5, stripPair: 4 } as const;

export interface RingArc {
  value: number | null;
  accent: string;
  scale?: number;
  levels?: boolean;
}

export const tempArc = (temp: number | null, accent: string): RingArc => ({ value: temp, accent, scale: TEMP_SCALE });
