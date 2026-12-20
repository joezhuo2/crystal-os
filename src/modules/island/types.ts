import type { PomodoroState } from "@/lib/pomodoro";

export interface IslandGpu {
  name: string;
  kind: "integrated" | "discrete";
  usage: number;
  temp: number | null;
  vramUsed: number | null;
  vramTotal: number | null;
}

export interface IslandDisk {
  name: string;
  mount: string;
  used: number;
  total: number;
}

export interface IslandStats {
  cpu: number;
  cpuTemp: number | null;
  cpuMhz: number | null;
  diskActive: number | null;
  ram: number;
  ramUsed: number;
  ramTotal: number;
  gpus: IslandGpu[];
  disks: IslandDisk[];
  netDown: number;
  netUp: number;
  battery: { percent: number; charging: boolean } | null;
}

export interface IslandProcess {
  name: string;
  count: number;
  pid: number;
  cpu: number;
  memory: number;
  gpu: number;
  disk: number;
  network: number;
  path: string | null;
}

export type IslandWarningKind = "mic" | "camera" | "battery" | "temp" | "disk" | "memory";

export interface IslandWarning {
  kind: IslandWarningKind;
  message: string;
  detail: string | null;
}

export type ClaudeStatus = "working" | "thinking" | "approval" | "done" | "error";

export interface IslandSubagent {
  id: string;
  name: string;
  task: string;
  state: "starting" | "working" | "thinking" | "approval";
  tool: string;
}

export interface IslandSession {
  id: string;
  cwd: string;
  project: string;
  title: string;
  status: ClaudeStatus;
  activity: string;
  tool: string;
  agents: IslandSubagent[];
  updatedAt: number;
  lastPromptAt: number;
  finishedAt: number | null;
  statusSince: number;
  workingMs: number;
  waitingMs: number;
  contextPct: number | null;
  error: string | null;
  toolCount: number;
  filesEdited: string[];
  pending: IslandPending | null;
  queued: string[];
}

export interface IslandQuestion {
  question: string;
  header: string;
  options: string[];
  multiSelect: boolean;
}

export interface IslandPending {
  id: number;
  kind: "permission" | "question";
  tool: string;
  detail: string;
  questions: IslandQuestion[];
}

export interface IslandClaude {
  sessions: IslandSession[];
  hooksInstalled: boolean;
  error: string | null;
}

export const QUOTE_RANGES = ["1d", "5d", "1m", "ytd", "1y", "all"] as const;
export type QuoteRange = (typeof QUOTE_RANGES)[number];

export interface IslandStocks {
  tickers: string[];
  pinnedTicker: string | null;
  quoteRange: QuoteRange | null;
}

export interface IslandQuote {
  symbol: string;
  range: QuoteRange;
  price: number;
  changePct: number;
  currency: string | null;
  points: number[];
}

export interface IslandUpcoming {
  kind: "event" | "task";
  id: string;
  title: string;
  at: string;
  end: string | null;
  detail: string | null;
}

export interface IslandFocusTask {
  id: string;
  title: string;
}

export interface IslandSnapshot {
  pomodoro: PomodoroState;
  focusTodaySeconds: number;
  focusTodaySessions: number;
  upcoming: IslandUpcoming[];
  vaultReady: boolean;
  tasks: IslandFocusTask[];
  noteTags: string[];
}

export type IslandAction =
  | { type: "pomodoro"; op: "start" | "pause" | "reset" | "skip" }
  | { type: "pomodoro-duration"; seconds: number }
  | { type: "pomodoro-task"; task: IslandFocusTask | null }
  | { type: "note-tags" }
  | { type: "note"; requestId: string; file: string; tags: string[]; text: string; attachments?: string[] };

export interface IslandNoteResult {
  requestId: string;
  ok: boolean;
  path: string | null;
  error: string | null;
}

export type IslandTab = "home" | "claude" | "system" | "stocks" | "focus" | "notes" | "convert";

export interface LiveMoment {
  id: string;
  kind: "claude-done" | "claude-approval" | "claude-error" | "timer" | "warning";
  text: string;
  at: number;
}
