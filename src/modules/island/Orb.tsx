import { ThinkingOrb } from "thinking-orbs";
import { ORB_FOR_STATUS, STATUS_COLOR } from "./status";
import type { ClaudeStatus } from "./types";

export function Orb({ status, subagents = 0, paused = false }: { status: ClaudeStatus; subagents?: number; paused?: boolean }) {
  return (
    <ThinkingOrb
      state={subagents > 0 && status === "working" ? "weaving" : ORB_FOR_STATUS[status]}
      size={20}
      theme="dark"
      color={STATUS_COLOR[status]}
      paused={paused}
      aria-label={`Claude ${status}`}
    />
  );
}
