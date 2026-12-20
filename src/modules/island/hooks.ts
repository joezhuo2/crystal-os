import { useCallback, useEffect, useRef, useState } from "react";
import { ISLAND_REQUEST_EVENT, ISLAND_SNAPSHOT_EVENT, islandApi } from "./api";
import type { IslandClaude, IslandQuote, IslandSnapshot, IslandStocks, QuoteRange } from "./types";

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

export interface IslandIntervals {
  stats: number | null;
  warnings: number | null;
  claude: number | null;
}

export function islandIntervals(expanded: boolean, hidden: boolean): IslandIntervals {
  if (hidden) return { stats: null, warnings: null, claude: null };
  return expanded ? { stats: 2000, warnings: 5000, claude: 2000 } : { stats: 5000, warnings: 15_000, claude: null };
}

const ISLAND_CLAUDE_EVENT = "island://claude";

export function useIslandClaude(intervalMs: number | null): IslandClaude | null {
  const [claude, setClaude] = useState<IslandClaude | null>(null);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    import("@tauri-apps/api/event").then(async ({ listen }) => {
      const stop = await listen<IslandClaude>(ISLAND_CLAUDE_EVENT, (e) => setClaude(e.payload));
      if (cancelled) return stop();
      unlisten = stop;
      islandApi.claude().then((next) => !cancelled && setClaude(next), () => undefined);
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    if (intervalMs === null) return;
    let alive = true;
    const tick = () => islandApi.claude().then((next) => alive && setClaude(next), () => undefined);
    tick();
    const timer = window.setInterval(tick, intervalMs);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [intervalMs]);

  return claude;
}

const ISLAND_VISIBILITY_EVENT = "island://visibility";

export function useIslandHidden(): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    import("@tauri-apps/api/event").then(async ({ listen }) => {
      const stop = await listen<boolean>(ISLAND_VISIBILITY_EVENT, (e) => setHidden(!e.payload));
      if (cancelled) return stop();
      unlisten = stop;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  return hidden;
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

const ENABLED_EVENT = "island:enabled";

export function useIslandEnabled(): [boolean | null, (on: boolean) => Promise<void>] {
  const [enabled, setEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    const sync = () =>
      islandApi.enabled().then(
        (on) => alive && setEnabled(on),
        () => alive && setEnabled(null),
      );
    sync();
    window.addEventListener(ENABLED_EVENT, sync);
    return () => {
      alive = false;
      window.removeEventListener(ENABLED_EVENT, sync);
    };
  }, []);

  const change = useCallback(async (on: boolean) => {
    await islandApi.setEnabled(on);
    window.dispatchEvent(new Event(ENABLED_EVENT));
  }, []);

  return [enabled, change];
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
      if (Object.values(STOCK_KEYS).includes(key)) mirrorStocks();
    },
    [key],
  );

  return [value, store];
}

export const ISLAND_TAB_KEY = "island.tab";
export const TICKERS_KEY = "island.tickers";
export const PINNED_TICKER_KEY = "island.pinnedTicker";
export const QUOTE_RANGE_KEY = "island.quoteRange";

const STOCK_KEYS: Record<keyof IslandStocks, string> = {
  tickers: TICKERS_KEY,
  pinnedTicker: PINNED_TICKER_KEY,
  quoteRange: QUOTE_RANGE_KEY,
};

function readStored(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

// WebView2 localStorage has lost the watchlist across app updates (issue 170), so it is mirrored to settings.json.
function mirrorStocks() {
  const tickers = readStored(TICKERS_KEY);
  const pinned = readStored(PINNED_TICKER_KEY);
  const range = readStored(QUOTE_RANGE_KEY);
  islandApi
    .setStocks({
      tickers: Array.isArray(tickers) ? tickers : [],
      pinnedTicker: typeof pinned === "string" ? pinned : null,
      quoteRange: typeof range === "string" ? (range as QuoteRange) : null,
    })
    .catch(() => undefined);
}

export async function restoreStocks(): Promise<void> {
  const saved = await islandApi.stocks().catch(() => null);
  const keys = Object.entries(STOCK_KEYS) as [keyof IslandStocks, string][];
  if (!saved) {
    if (keys.some(([, key]) => readStored(key) !== undefined)) mirrorStocks();
    return;
  }
  let restored = false;
  for (const [field, key] of keys) {
    if (saved[field] == null || readStored(key) !== undefined) continue;
    try {
      localStorage.setItem(key, JSON.stringify(saved[field]));
      restored = true;
    } catch {
      return;
    }
  }
  if (restored) window.dispatchEvent(new Event(STORED_EVENT));
}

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
