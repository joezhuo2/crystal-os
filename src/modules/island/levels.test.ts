import { describe, expect, it } from "vitest";
import { LEVEL_RED, LEVEL_YELLOW, levelColor, ringLevel } from "./levels";

describe("ring levels", () => {
  it("switches at 70 and 90 percent of the scale", () => {
    expect(ringLevel(70, 100)).toBe("normal");
    expect(ringLevel(70.1, 100)).toBe("warning");
    expect(ringLevel(90, 100)).toBe("warning");
    expect(ringLevel(90.1, 100)).toBe("critical");
    expect(ringLevel(73, 105)).toBe("normal");
    expect(ringLevel(74, 105)).toBe("warning");
    expect(ringLevel(95, 105)).toBe("critical");
    expect(ringLevel(5, 0)).toBe("normal");
  });

  it("colours by level", () => {
    expect(levelColor(10, 100, "#7dd3fc")).toBe("#7dd3fc");
    expect(levelColor(80, 100, "#7dd3fc")).toBe(LEVEL_YELLOW);
    expect(levelColor(100, 100, "#7dd3fc")).toBe(LEVEL_RED);
  });
});
