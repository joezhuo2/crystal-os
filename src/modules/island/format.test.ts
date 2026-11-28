import { describe, expect, it } from "vitest";
import {
  contextLevel,
  filterProcesses,
  formatGhz,
  formatPercent,
  formatProcessValue,
  formatRate,
  formatSignedPercent,
  formatWorking,
  parseTicker,
  processWindow,
  sessionStatsLine,
  sortProcesses,
  sparklinePoints,
} from "./format";
import type { IslandProcess } from "./types";

const proc = (pid: number, name: string, over: Partial<IslandProcess> = {}): IslandProcess => ({
  name,
  count: 1,
  pid,
  cpu: 0,
  memory: 0,
  gpu: 0,
  disk: 0,
  network: 0,
  path: null,
  ...over,
});

const procs = [
  proc(1, "chrome", { cpu: 5, memory: 300, network: 10 }),
  proc(2, "Code", { cpu: 20, memory: 100, gpu: 3 }),
  proc(3, "node", { cpu: 5, memory: 200, disk: 50 }),
];

describe("island format", () => {
  it("formats rates and percents", () => {
    expect(formatRate(0)).toBe("0 B/s");
    expect(formatRate(2048)).toBe("2.0 KB/s");
    expect(formatPercent(41.6)).toBe("42%");
    expect(formatPercent(NaN)).toBe("—");
  });

  it("signs percent changes", () => {
    expect(formatSignedPercent(1.234)).toBe("+1.23%");
    expect(formatSignedPercent(-0.5)).toBe("-0.50%");
    expect(formatSignedPercent(0.001)).toBe("0.00%");
  });

  it("scales sparkline points into the box", () => {
    expect(sparklinePoints([1], 10, 10)).toBe("");
    expect(sparklinePoints([0, 10], 10, 10, 0)).toBe("0,10 10,0");
    expect(sparklinePoints([5, 5, 5], 10, 10)).toBe("0,5 5,5 10,5");
  });

  it("filters processes by name or pid", () => {
    expect(filterProcesses(procs, " CO ").map((p) => p.pid)).toEqual([2]);
    expect(filterProcesses(procs, "3").map((p) => p.pid)).toEqual([3]);
    expect(filterProcesses(procs, "").length).toBe(3);
  });

  it("sorts processes descending by category", () => {
    expect(sortProcesses(procs, "cpu").map((p) => p.pid)).toEqual([2, 1, 3]);
    expect(sortProcesses(procs, "ram").map((p) => p.pid)).toEqual([1, 3, 2]);
    expect(sortProcesses(procs, "gpu").map((p) => p.pid)).toEqual([2, 1, 3]);
    expect(sortProcesses(procs, "disk")[0].pid).toBe(3);
    expect(sortProcesses(procs, "network")[0].pid).toBe(1);
  });

  it("formats the category value", () => {
    expect(formatProcessValue(procs[0], "cpu")).toBe("5.0%");
    expect(formatProcessValue(procs[0], "ram")).toBe("300 B");
    expect(formatProcessValue(procs[0], "network")).toBe("10 B/s");
  });

  it("windows the visible rows five at a time", () => {
    expect(processWindow(3, 1)).toEqual({ count: 3, canMore: false, canLess: false });
    expect(processWindow(12, 1)).toEqual({ count: 5, canMore: true, canLess: false });
    expect(processWindow(12, 2)).toEqual({ count: 10, canMore: true, canLess: true });
    expect(processWindow(12, 3)).toEqual({ count: 12, canMore: false, canLess: true });
  });

  it("formats working time", () => {
    expect(formatWorking(272_000)).toBe("4m 32s");
    expect(formatWorking(9_000)).toBe("9s");
    expect(formatWorking(3_840_000)).toBe("1h 4m");
  });

  it("builds the session stats line", () => {
    const base = { workingMs: 960_000, waitingMs: 14_000, updatedAt: 9_000, toolCount: 21, filesEdited: ["a", "b", "c"] };
    expect(sessionStatsLine(base, 10_000)).toBe("16m 0s working · 14s waiting · active 1s ago · 21 tools · 3 files");
    expect(sessionStatsLine({ ...base, waitingMs: 0, toolCount: 1, filesEdited: ["a"] }, 9_000)).toBe(
      "16m 0s working · active 0s ago · 1 tool · 1 file",
    );
  });

  it("formats clock speed and grades context use", () => {
    expect(formatGhz(2000)).toBe("2.0 GHz");
    expect(formatGhz(null)).toBe("—");
    expect([40, 41, 60, 61].map(contextLevel)).toEqual(["normal", "warning", "warning", "critical"]);
  });

  it("validates tickers", () => {
    expect(parseTicker(" brk-b ")).toBe("BRK-B");
    expect(parseTicker("^gspc")).toBe("^GSPC");
    expect(parseTicker("")).toBeNull();
    expect(parseTicker("TOOLONGSYMBOL1")).toBeNull();
    expect(parseTicker("a b")).toBeNull();
  });
});
