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
