import { describe, expect, it } from "vitest";
import { islandIntervals } from "./hooks";

describe("islandIntervals", () => {
  it("keeps the full rates while expanded", () => {
    expect(islandIntervals(true, false)).toEqual({ stats: 2000, warnings: 5000, claude: 1500 });
  });

  it("slows down while collapsed to the pill", () => {
    expect(islandIntervals(false, false)).toEqual({ stats: 5000, warnings: 15_000, claude: 5000 });
  });

  it("stops polling while the island is hidden", () => {
    for (const expanded of [true, false]) {
      expect(islandIntervals(expanded, true)).toEqual({ stats: null, warnings: null, claude: null });
    }
  });
});
