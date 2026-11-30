import { describe, expect, it } from "vitest";
import { islandIntervals } from "./hooks";

describe("islandIntervals", () => {
  it("keeps the full rates while expanded", () => {
    expect(islandIntervals(true, false)).toEqual({ stats: 2000, warnings: 5000, claude: 2000 });
  });

  it("slows down while collapsed to the pill and leaves Claude to its event", () => {
    expect(islandIntervals(false, false)).toEqual({ stats: 5000, warnings: 15_000, claude: null });
  });

  it("stops polling while the island is hidden", () => {
    for (const expanded of [true, false]) {
      expect(islandIntervals(expanded, true)).toEqual({ stats: null, warnings: null, claude: null });
    }
  });
});
