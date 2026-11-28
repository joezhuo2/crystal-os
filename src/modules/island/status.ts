import type { OrbState } from "thinking-orbs";
import type { ClaudeStatus, IslandSession } from "./types";

export const ORB_FOR_STATUS: Record<ClaudeStatus, OrbState> = {
  working: "working",
  thinking: "solving",
  approval: "listening",
  done: "breathing",
  error: "shaping",
};

export const STATUS_COLOR: Record<ClaudeStatus, string> = {
  working: "#7dd3fc",
  thinking: "#c4b5fd",
  approval: "#fbbf24",
  done: "#86efac",
  error: "#fca5a5",
};

const URGENCY: Record<ClaudeStatus, number> = { approval: 0, error: 1, thinking: 2, working: 2, done: 3 };

export function mostUrgentSession(sessions: IslandSession[]): IslandSession | null {
  return [...sessions].sort((a, b) => URGENCY[a.status] - URGENCY[b.status] || b.updatedAt - a.updatedAt)[0] ?? null;
}
