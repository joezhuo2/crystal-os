import type { IslandData } from "./data";
import type { LiveMoment } from "./types";

export function diffMoments(prev: IslandData | null, next: IslandData, at = Date.now()): LiveMoment[] {
  if (!prev) return [];
  const out: LiveMoment[] = [];

  if (prev.claude && next.claude) {
    const before = new Map(prev.claude.sessions.map((s) => [s.id, s.status]));
    for (const s of next.claude.sessions) {
      const was = before.get(s.id);
      if (was === undefined || was === s.status) continue;
      const name = s.project || s.title;
      if (s.status === "done") out.push({ id: `done:${s.id}:${at}`, kind: "claude-done", text: `${name} is done`, at });
      if (s.status === "approval")
        out.push({ id: `approval:${s.id}:${at}`, kind: "claude-approval", text: `${name} needs you`, at });
      if (s.status === "error")
        out.push({ id: `error:${s.id}:${at}`, kind: "claude-error", text: `${name} hit an error`, at });
    }
  }

  const a = prev.snapshot?.pomodoro;
  const b = next.snapshot?.pomodoro;
  if (a && b) {
    if (a.phase !== b.phase) {
      const text = b.phase === "break" ? "Break time" : "Back to focus";
      out.push({ id: `timer:${b.phase}:${at}`, kind: "timer", text, at });
    } else if (a.running && !b.running && b.remaining === 0) {
      out.push({ id: `timer:end:${at}`, kind: "timer", text: "Timer finished", at });
    }
  }

  if (prev.warningsReady) {
    const seen = new Set(prev.warnings.map((w) => w.kind));
    for (const w of next.warnings) {
      if (!seen.has(w.kind)) out.push({ id: `warning:${w.kind}:${at}`, kind: "warning", text: w.message, at });
    }
  }

  return out;
}
