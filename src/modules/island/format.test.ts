import { describe, expect, it } from "vitest";
import {
  filterProcesses,
  formatPercent,
  formatRate,
  formatSignedPercent,
  parseTicker,
  sortProcesses,
  sparklinePoints,
} from "./format";

const procs = [
  { pid: 1, name: "chrome", cpu: 5, memory: 300 },
  { pid: 2, name: "Code", cpu: 20, memory: 100 },
  { pid: 3, name: "node", cpu: 5, memory: 200 },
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

  it("filters and sorts processes", () => {
    expect(filterProcesses(procs, " CO ").map((p) => p.pid)).toEqual([2]);
    expect(filterProcesses(procs, "").length).toBe(3);
    expect(sortProcesses(procs, "cpu", "desc").map((p) => p.pid)).toEqual([2, 1, 3]);
    expect(sortProcesses(procs, "memory", "asc").map((p) => p.pid)).toEqual([2, 3, 1]);
    expect(sortProcesses(procs, "name", "asc").map((p) => p.pid)).toEqual([1, 2, 3]);
  });

  it("validates tickers", () => {
    expect(parseTicker(" brk-b ")).toBe("BRK-B");
    expect(parseTicker("^gspc")).toBe("^GSPC");
    expect(parseTicker("")).toBeNull();
    expect(parseTicker("TOOLONGSYMBOL1")).toBeNull();
    expect(parseTicker("a b")).toBeNull();
  });
});
