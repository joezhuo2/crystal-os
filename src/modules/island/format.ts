import { formatDuration } from "@/lib/daylight";
import { formatBytes } from "@/lib/installerNative";
import type { IslandProcess } from "./types";

export { formatBytes, formatDuration };

export function formatRate(bytesPerSec: number): string {
  return bytesPerSec > 0 ? `${formatBytes(bytesPerSec)}/s` : "0 B/s";
}

export function formatGhz(mhz: number | null): string {
  return mhz === null ? "—" : `${(mhz / 1000).toFixed(1)} GHz`;
}

export function contextLevel(pct: number): "normal" | "warning" | "critical" {
  return pct > 60 ? "critical" : pct > 40 ? "warning" : "normal";
}

export function formatPercent(value: number): string {
  return Number.isFinite(value) ? `${Math.round(value)}%` : "—";
}

export function formatSignedPercent(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const fixed = Math.abs(value).toFixed(2);
  if (Number(fixed) === 0) return "0.00%";
  return `${value > 0 ? "+" : "-"}${fixed}%`;
}

export function sparklinePoints(values: number[], width: number, height: number, pad = 1): string {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const span = Math.max(...values) - min;
  const innerH = height - pad * 2;
  const step = width / (values.length - 1);
  return values
    .map((v, i) => {
      const y = span === 0 ? height / 2 : pad + innerH - ((v - min) / span) * innerH;
      return `${+(i * step).toFixed(2)},${+y.toFixed(2)}`;
    })
    .join(" ");
}

export const PROCESS_CATEGORIES = ["cpu", "ram", "gpu", "disk", "network"] as const;
export type ProcessCategory = (typeof PROCESS_CATEGORIES)[number];
export const PROCESS_PAGE = 5;

export function processValue(p: IslandProcess, category: ProcessCategory): number {
  return category === "ram" ? p.memory : p[category];
}

export function formatProcessValue(p: IslandProcess, category: ProcessCategory): string {
  const value = processValue(p, category);
  if (category === "ram") return formatBytes(value);
  if (category === "disk" || category === "network") return formatRate(value);
  return `${value.toFixed(1)}%`;
}

export function filterProcesses(processes: IslandProcess[], query: string): IslandProcess[] {
  const q = query.trim().toLowerCase();
  return q ? processes.filter((p) => p.name.toLowerCase().includes(q) || String(p.pid).includes(q)) : processes;
}

export function sortProcesses(processes: IslandProcess[], category: ProcessCategory): IslandProcess[] {
  return [...processes].sort(
    (a, b) => processValue(b, category) - processValue(a, category) || a.name.localeCompare(b.name),
  );
}

export function processWindow(total: number, pages: number): { count: number; canMore: boolean; canLess: boolean } {
  const count = Math.min(total, pages * PROCESS_PAGE);
  return { count, canMore: total > count, canLess: pages > 1 };
}

export function pageOf<T>(items: T[], index: number, perPage: number) {
  const page = Math.max(0, Math.floor(index / perPage));
  return { page, pages: Math.ceil(items.length / perPage), shown: items.slice(page * perPage, (page + 1) * perPage) };
}

export function formatWorking(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export function sessionTimesLine(s: { workingMs: number; waitingMs: number; updatedAt: number }, now: number): string {
  return [
    `${formatWorking(s.workingMs)} working`,
    s.waitingMs >= 1000 && `${formatWorking(s.waitingMs)} waiting`,
    `active ${formatWorking(now - s.updatedAt)} ago`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export const counted = (one: string) => (value: number) => {
  const n = Math.round(value);
  return `${n} ${n === 1 ? one : `${one}s`}`;
};

export function sessionStatsLine(
  s: { workingMs: number; waitingMs: number; updatedAt: number; toolCount: number; filesEdited: string[] },
  now: number,
): string {
  return [sessionTimesLine(s, now), counted("tool")(s.toolCount), counted("file")(s.filesEdited.length)].join(" · ");
}

const TICKER_PATTERN = /^[A-Za-z0-9.^=-]{1,12}$/;

export function parseTicker(input: string): string | null {
  const trimmed = input.trim();
  return TICKER_PATTERN.test(trimmed) ? trimmed.toUpperCase() : null;
}
