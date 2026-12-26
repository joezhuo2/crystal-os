import { describe, expect, it } from "vitest";
import { hourLater, readTyped } from "./when";

const today = "2026-12-23";

describe("readTyped", () => {
  it.each([
    ["Lunch at 1pm", "Lunch", null, "13:00"],
    ["Gym tomorrow 6:30 pm", "Gym", "2026-12-24", "18:30"],
    ["Call mom at 9:05 on friday", "Call mom", "2026-12-25", "09:05"],
    ["Standup next wednesday 12am", "Standup", "2026-12-30", "00:00"],
    ["Read  chapter 12", "Read chapter 12", null, null],
    ["Buy 3 pm batteries", "Buy 3 pm batteries", null, null],
    ["Meet at 13pm", "Meet at 13pm", null, null],
    ["tomorrow", "tomorrow", null, null],
    ["", "", null, null],
  ])("reads %j", (text, name, day, time) => {
    expect(readTyped(text, today)).toEqual({ name, day, time });
  });

  it("ends an hour later without crossing midnight", () => {
    expect([hourLater("09:30"), hourLater("22:59"), hourLater("23:10")]).toEqual(["10:30", "23:59", "23:59"]);
  });
});
