import { useSyncExternalStore } from "react";

export const LEDGER_SETTINGS_KEY = "crystal-os-ledger";

export type ResultUnit = "dollars" | "r";

export interface LedgerSettings {
  unit: ResultUnit;
  accountSize: number | null;
  benchmark: string;
}

export const DEFAULT_LEDGER_SETTINGS: LedgerSettings = { unit: "dollars", accountSize: null, benchmark: "SPY" };

const SYMBOL = /^[A-Z0-9.^=-]{1,12}$/;

export const cleanBenchmark = (raw: string): string | null => {
  const symbol = raw.trim().toUpperCase();
  return SYMBOL.test(symbol) ? symbol : null;
};

export function parseLedgerSettings(raw: string | null): LedgerSettings {
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }
  const s = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const size = typeof s.accountSize === "number" && Number.isFinite(s.accountSize) && s.accountSize > 0 ? s.accountSize : null;
  return {
    unit: s.unit === "r" ? "r" : "dollars",
    accountSize: size,
    benchmark: (typeof s.benchmark === "string" && cleanBenchmark(s.benchmark)) || DEFAULT_LEDGER_SETTINGS.benchmark,
  };
}

function load(): LedgerSettings {
  try {
    return parseLedgerSettings(localStorage.getItem(LEDGER_SETTINGS_KEY));
  } catch {
    return { ...DEFAULT_LEDGER_SETTINGS };
  }
}

let state: LedgerSettings = load();
const listeners = new Set<() => void>();

function set(patch: Partial<LedgerSettings>) {
  const next = { ...state, ...patch };
  if (next.unit === state.unit && next.accountSize === state.accountSize && next.benchmark === state.benchmark) return;
  state = next;
  try {
    localStorage.setItem(LEDGER_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: the change still applies for this session.
  }
  listeners.forEach((l) => l());
}

export const ledgerSettings = {
  getState: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  setUnit: (unit: ResultUnit) => set({ unit }),
  setAccountSize: (accountSize: number | null) => set({ accountSize: accountSize !== null && accountSize > 0 && Number.isFinite(accountSize) ? accountSize : null }),
  setBenchmark(raw: string): boolean {
    const symbol = cleanBenchmark(raw);
    if (!symbol) return false;
    set({ benchmark: symbol });
    return true;
  },
  _reset() {
    state = load();
    listeners.forEach((l) => l());
  },
};

export function useLedgerSettings(): LedgerSettings {
  return useSyncExternalStore(ledgerSettings.subscribe, ledgerSettings.getState);
}
