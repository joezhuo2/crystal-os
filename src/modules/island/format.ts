import { formatDuration } from "@/lib/daylight";
import { formatBytes } from "@/lib/installerNative";
import type { IslandProcess } from "./types";

export { formatBytes, formatDuration };

export function formatRate(bytesPerSec: number): string {
  return bytesPerSec > 0 ? `${formatBytes(bytesPerSec)}/s` : "0 B/s";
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

export type ProcessSortKey = "name" | "cpu" | "memory";
export type SortDirection = "asc" | "desc";

export function filterProcesses(processes: IslandProcess[], query: string): IslandProcess[] {
  const q = query.trim().toLowerCase();
  return q ? processes.filter((p) => p.name.toLowerCase().includes(q)) : processes;
}

export function sortProcesses(processes: IslandProcess[], key: ProcessSortKey, direction: SortDirection): IslandProcess[] {
  const sign = direction === "asc" ? 1 : -1;
  return [...processes].sort((a, b) =>
    key === "name" ? sign * a.name.localeCompare(b.name) : sign * (a[key] - b[key]) || a.name.localeCompare(b.name),
  );
}

const TICKER_PATTERN = /^[A-Za-z0-9.^=-]{1,12}$/;

export function parseTicker(input: string): string | null {
  const trimmed = input.trim();
  return TICKER_PATTERN.test(trimmed) ? trimmed.toUpperCase() : null;
}
