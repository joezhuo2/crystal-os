import type {
  IslandAction,
  IslandClaude,
  IslandProcess,
  IslandQuote,
  IslandStats,
  IslandWarning,
  IslandStocks,
  QuoteRange,
} from "./types";

export const ISLAND_SNAPSHOT_EVENT = "island://snapshot";
export const ISLAND_REQUEST_EVENT = "island://request-snapshot";
export const ISLAND_ACTION_EVENT = "island://action";
export const ISLAND_NOTE_RESULT_EVENT = "island://note-result";
export const ISLAND_MARKER = "__CRYSTAL_ISLAND__";

export async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(command, args);
}

export const islandApi = {
  stats: () => call<IslandStats>("island_stats"),
  processes: () => call<IslandProcess[]>("island_processes"),
  endProcess: (name: string) => call<number>("island_end_process", { name }),
  warnings: () => call<IslandWarning[]>("island_warnings"),
  claude: () => call<IslandClaude>("island_claude"),
  claudeHooks: (install: boolean) => call<void>("island_claude_hooks", { install }),
  claudeOpen: (session: string) => call<void>("island_claude_open", { session }),
  claudeDecide: (request: number, allow: boolean, answers?: Record<string, string>) =>
    call<void>("island_claude_decide", { request, allow, answers: answers ?? null }),
  claudeSend: (session: string, text: string) => call<void>("island_claude_send", { session, text }),
  claudeUnqueue: (session: string) => call<void>("island_claude_unqueue", { session }),
  quote: (symbol: string, range: QuoteRange) => call<IslandQuote>("island_quote", { symbol, range }),
  openTab: (tab: string) => call<void>("island_open_tab", { tab }),
  setExpanded: (expanded: boolean) => call<void>("island_set_expanded", { expanded }),
  enabled: () => call<boolean>("island_enabled"),
  setEnabled: (enabled: boolean) => call<void>("island_set_enabled", { enabled }),
  stocks: () => call<IslandStocks | null>("island_stocks"),
  setStocks: (stocks: IslandStocks) => call<void>("island_set_stocks", { stocks }),
};

export async function sendIslandAction(action: IslandAction): Promise<void> {
  const { emit } = await import("@tauri-apps/api/event");
  await emit(ISLAND_ACTION_EVENT, action);
}
