import { formatClock } from "@/lib/pomodoro";
import { fileName } from "../fileDrop";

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
