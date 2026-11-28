import { useCallback, useEffect, useRef, useState } from "react";
import { ISLAND_REQUEST_EVENT, ISLAND_SNAPSHOT_EVENT, islandApi } from "./api";
import type { IslandQuote, IslandSnapshot, QuoteRange } from "./types";

export function usePolled<T>(
  load: () => Promise<T>,
  intervalMs: number,
  enabled = true,
  key = "",
  keepPrevious = false,
): T | null {
  const [value, setValue] = useState<T | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (!keepPrevious) setValue(null);
    if (!enabled) return;
    let alive = true;
    const tick = () => {
      if (document.hidden) return;
      loadRef.current().then(
        (next) => alive && setValue(next),
        () => undefined,
      );
    };
    tick();
    const timer = window.setInterval(tick, intervalMs);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [intervalMs, enabled, key, keepPrevious]);

  return value;
}

export function useIslandSnapshot(): IslandSnapshot | null {
  const [snapshot, setSnapshot] = useState<IslandSnapshot | null>(null);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    import("@tauri-apps/api/event").then(async ({ listen, emit }) => {
      const stop = await listen<IslandSnapshot>(ISLAND_SNAPSHOT_EVENT, (e) => setSnapshot(e.payload));
      if (cancelled) return stop();
      unlisten = stop;
      await emit(ISLAND_REQUEST_EVENT);
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  return snapshot;
}

const STORED_EVENT = "island:stored";

export function useStored<T>(key: string, initial: T): [T, (next: T) => void] {
  const read = useCallback((): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const [value, setValue] = useState<T>(read);

  useEffect(() => {
    const sync = () => setValue(read());
    window.addEventListener(STORED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(STORED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [read]);

  const store = useCallback(
    (next: T) => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        return;
      }
      window.dispatchEvent(new Event(STORED_EVENT));
    },
    [key],
  );

  return [value, store];
}

export const ISLAND_TAB_KEY = "island.tab";
export const TICKERS_KEY = "island.tickers";
export const PINNED_TICKER_KEY = "island.pinnedTicker";
export const QUOTE_RANGE_KEY = "island.quoteRange";

export function useQuote(symbol: string | null, range: QuoteRange): { quote: IslandQuote | null; stale: boolean } {
  const loaded = usePolled(
    () => (symbol ? islandApi.quote(symbol, range) : Promise.resolve(null)),
    60_000,
    symbol !== null,
    `${symbol}:${range}`,
    true,
  ) as IslandQuote | null;
  const quote = symbol ? loaded : null;
  return { quote, stale: !quote || quote.symbol !== symbol || quote.range !== range };
}
