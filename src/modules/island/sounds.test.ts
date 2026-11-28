import { describe, expect, it } from "vitest";
import { claudeSoundFor } from "./sounds";

describe("claudeSoundFor", () => {
  it("maps Claude moments to their sound and ignores the rest", () => {
    expect(claudeSoundFor("claude-done")).toBe("done");
    expect(claudeSoundFor("claude-approval")).toBe("approval");
    expect(claudeSoundFor("claude-error")).toBe("error");
    expect(claudeSoundFor("timer")).toBeNull();
    expect(claudeSoundFor("warning")).toBeNull();
  });
});
