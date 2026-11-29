import { describe, expect, it } from "vitest";
import { toggleAnswer } from "./claudeActions";

describe("toggleAnswer", () => {
  it("picks and unpicks one option for single-select questions", () => {
    expect(toggleAnswer(undefined, "A", false)).toBe("A");
    expect(toggleAnswer("A", "B", false)).toBe("B");
    expect(toggleAnswer("A", "A", false)).toBeUndefined();
  });

  it("joins multi-select labels with a comma", () => {
    expect(toggleAnswer("A", "B", true)).toBe("A, B");
    expect(toggleAnswer("A, B", "A", true)).toBe("B");
    expect(toggleAnswer("B", "B", true)).toBeUndefined();
  });
});
