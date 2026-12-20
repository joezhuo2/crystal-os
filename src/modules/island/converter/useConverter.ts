import { createContext, useEffect, useState, useSyncExternalStore } from "react";
import { CONVERTER_STATE_EVENT, converterApi } from "./api";
import type { ConverterState } from "./types";

export const IDLE_STATE: ConverterState = { phase: "idle", job: null, waiting: 0, result: null, recent: [], can_undo: false };

export function useConverter(): ConverterState {
  const [state, setState] = useState(IDLE_STATE);
  useEffect(() => {
    let alive = true;
    let heard = false;
    let stop = () => {};
    import("@tauri-apps/api/event")
      .then(({ listen }) =>
        listen<ConverterState>(CONVERTER_STATE_EVENT, (e) => {
          heard = true;
          setState(e.payload);
        }),
      )
      .then((unlisten) => (alive ? (stop = unlisten) : unlisten()))
      .catch(() => undefined);
    converterApi
      .state()
      .then((s) => alive && !heard && setState(s))
      .catch(() => undefined);
    return () => {
      alive = false;
      stop();
    };
  }, []);
  return state;
}

const DONE_DELAY_MS = 1500;

export function useConverterDismiss(state: ConverterState, held: boolean, pill: boolean) {
  const done = state.phase === "done";
  const quiet = state.phase === "failed" && !pill;
  const ending = done || quiet;
  const [delay, setDelay] = useState<number | null>(null);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (!ending) return setDelay(null);
    let alive = true;
    converterApi
      .config()
      .then(
        (config) => config.close_delay_ms,
        () => DONE_DELAY_MS,
      )
      .then((ms) => alive && setDelay(ms));
    return () => {
      alive = false;
    };
  }, [ending]);

  useEffect(() => {
    if (!quiet) setOpened(false);
    else if (held) setOpened(true);
  }, [quiet, held]);

  useEffect(() => {
    if (!ending || held || delay === null || (quiet && !opened)) return;
    const id = window.setTimeout(() => void converterApi.dismiss().catch(() => undefined), delay);
    return () => window.clearTimeout(id);
  }, [ending, quiet, opened, held, delay]);
}

export function useNow(ticking: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [ticking]);
  return now;
}

let files: string[] = [];
const listeners = new Set<() => void>();
const set = (next: string[]) => {
  files = next;
  listeners.forEach((fn) => fn());
};

export const converterFiles = {
  get: () => files,
  add: (paths: string[]) => {
    const next = [...new Set([...files, ...paths])];
    if (next.length !== files.length) set(next);
  },
  replace: (paths: string[]) => set(paths),
  clear: () => {
    if (files.length) set([]);
  },
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
};

export const useConverterFiles = () => useSyncExternalStore(converterFiles.subscribe, converterFiles.get);

export const ConvertPanel = createContext<{ close: () => void }>({ close: () => undefined });
