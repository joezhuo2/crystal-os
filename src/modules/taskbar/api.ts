import type { QuoteRange, StockQuote, Stocks, TaskbarInfo } from "./types";

export const TASKBAR_ACTION_EVENT = "taskbar://action";
export const TASKBAR_CHANGED_EVENT = "taskbar://changed";

export async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(command, args);
}

export const taskbarApi = {
  info: () => call<TaskbarInfo>("taskbar_info"),
  set: (changes: Record<string, unknown>) => call<TaskbarInfo>("taskbar_set", { changes }),
  share: (key: "snapshot" | "today", value: unknown) => call<void>("taskbar_share", { key, value }),
  reply: (id: number, value: unknown, error: string | null) => call<void>("taskbar_reply", { id, value: value ?? null, error }),
  hooksInstalled: () => call<boolean>("taskbar_claude_hooks_installed"),
  setHooks: (install: boolean) => call<void>("taskbar_claude_hooks", { install }),
  quote: (symbol: string, range: QuoteRange) => call<StockQuote>("stock_quote", { symbol, range }),
  stocks: () => call<Stocks>("stocks_get"),
  setStocks: (stocks: Stocks) => call<void>("stocks_set", { stocks }),
};
