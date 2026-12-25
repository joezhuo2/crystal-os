import { describe, expect, it } from "vitest";
import type { IslandData } from "./data";
import { diffMoments } from "./momentsWatch";
import type { ClaudeStatus, IslandSession, IslandStats } from "./types";

const stats = {} as IslandStats;

function session(id: string, status: ClaudeStatus): IslandSession {
  return { id, project: id, title: id, status } as IslandSession;
}

function data(overrides: Partial<IslandData> = {}): IslandData {
  return { stats, claude: { sessions: [], hooksInstalled: true, error: null }, warnings: [], warningsReady: true, snapshot: null, hidden: false, ...overrides };
}

function withSessions(...sessions: IslandSession[]): IslandData {
  return data({ claude: { sessions, hooksInstalled: true, error: null } });
}

function withTimer(phase: "focus" | "break", running: boolean, remaining: number): IslandData {
  const pomodoro = { phase, running, remaining } as NonNullable<IslandData["snapshot"]>["pomodoro"];
  return data({ snapshot: { pomodoro } as IslandData["snapshot"] });
}

describe("diffMoments", () => {
  it("is silent on the first load", () => {
    expect(diffMoments(null, withSessions(session("a", "done")))).toEqual([]);
  });

  it("reports claude status changes worth a glance", () => {
    const prev = withSessions(session("a", "working"), session("b", "working"), session("c", "working"));
    const next = withSessions(session("a", "done"), session("b", "approval"), session("c", "thinking"));
    expect(diffMoments(prev, next).map((m) => m.kind)).toEqual(["claude-done", "claude-approval"]);
  });

  it("ignores sessions that are new or unchanged", () => {
    const prev = withSessions(session("a", "done"));
    const next = withSessions(session("a", "done"), session("b", "approval"));
    expect(diffMoments(prev, next)).toEqual([]);
  });

  it("reports a timer phase flip and a timer ending", () => {
    expect(diffMoments(withTimer("focus", true, 1), withTimer("break", true, 300))[0].text).toBe("Break time");
    expect(diffMoments(withTimer("focus", true, 0), withTimer("focus", false, 0))[0].text).toBe("Timer finished");
    expect(diffMoments(withTimer("focus", true, 9), withTimer("focus", true, 8))).toEqual([]);
  });

  it("stays quiet about warnings that were already active before the first warnings load", () => {
    const mic = { kind: "mic" as const, message: "Microphone in use", detail: null };
    expect(diffMoments(data({ warningsReady: false }), data({ warnings: [mic] }))).toEqual([]);
  });

  it("reports only warning kinds that are new", () => {
    const mic = { kind: "mic" as const, message: "Mic in use", detail: null };
    const disk = { kind: "disk" as const, message: "Disk almost full", detail: null };
    const moments = diffMoments(data({ warnings: [mic] }), data({ warnings: [mic, disk] }));
    expect(moments.map((m) => m.text)).toEqual(["Disk almost full"]);
  });
});
