import type {
  IslandAction,
  IslandClaude,
  IslandProcess,
  IslandQuote,
  IslandStats,
  IslandWarning,
  QuoteRange,
} from "./types";

export const ISLAND_SNAPSHOT_EVENT = "island://snapshot";
export const ISLAND_REQUEST_EVENT = "island://request-snapshot";
export const ISLAND_ACTION_EVENT = "island://action";
export const ISLAND_NOTE_RESULT_EVENT = "island://note-result";
export const ISLAND_MARKER = "__CRYSTAL_ISLAND__";

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(command, args);
}

export const islandApi = {
  stats: () => call<IslandStats>("island_stats"),
  processes: () => call<IslandProcess[]>("island_processes"),
  warnings: () => call<IslandWarning[]>("island_warnings"),
  claude: () => call<IslandClaude>("island_claude"),
  claudeHooks: (install: boolean) => call<void>("island_claude_hooks", { install }),
  quote: (symbol: string, range: QuoteRange) => call<IslandQuote>("island_quote", { symbol, range }),
  openTab: (tab: string) => call<void>("island_open_tab", { tab }),
  setExpanded: (expanded: boolean) => call<void>("island_set_expanded", { expanded }),
  enabled: () => call<boolean>("island_enabled"),
  setEnabled: (enabled: boolean) => call<void>("island_set_enabled", { enabled }),
};

export async function sendIslandAction(action: IslandAction): Promise<void> {
  const { emit } = await import("@tauri-apps/api/event");
  await emit(ISLAND_ACTION_EVENT, action);
}
