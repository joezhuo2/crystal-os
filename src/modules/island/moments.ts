import { useSyncExternalStore } from "react";
import type { LiveMoment } from "./types";

const MAX_MOMENTS = 10;
let moments: LiveMoment[] = [];
const listeners = new Set<() => void>();

export function pushMoments(next: LiveMoment[]): void {
  if (next.length === 0) return;
  moments = [...next].reverse().concat(moments).slice(0, MAX_MOMENTS);
  listeners.forEach((listener) => listener());
}

export function clearMoments(): void {
  moments = [];
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useMoments(): LiveMoment[] {
  return useSyncExternalStore(subscribe, () => moments);
}
