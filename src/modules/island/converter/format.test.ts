import { describe, expect, it } from "vitest";
import { fileLabel, timeLeft, vkFromCode, vkName } from "./format";

describe("timeLeft", () => {
  it("projects the rest of the job from the time so far", () => {
    expect(timeLeft(0, 0.5, 40_000)).toBe("00:40");
    expect(timeLeft(1000, 0.25, 31_000)).toBe("01:30");
    expect(timeLeft(0, 1, 9000)).toBe("00:00");
  });

  it("says nothing until there is enough progress to go on", () => {
    expect(timeLeft(0, null, 5000)).toBeNull();
    expect(timeLeft(0, 0.02, 5000)).toBeNull();
    expect(timeLeft(0, 0.03, 3000)).toBe("01:37");
  });
});

describe("fileLabel", () => {
  it("shows the file name and keeps the end of a long one", () => {
    expect(fileLabel("C:\\Users\\Joe\\clip.webm")).toBe("clip.webm");
    expect(fileLabel("/tmp/a.mp4")).toBe("a.mp4");
    const long = fileLabel("C:\\x\\a-very-long-recording-from-the-meeting-final.webm");
    expect(long).toHaveLength(32);
    expect(long.endsWith("-final.webm")).toBe(true);
    expect(long).toContain("…");
  });
});

describe("quick key codes", () => {
  it("maps a key to its Windows virtual-key code and back", () => {
    expect(vkFromCode("KeyQ")).toBe(0x51);
    expect(vkFromCode("Digit7")).toBe(0x37);
    expect(vkFromCode("Numpad3")).toBe(0x63);
    expect(vkFromCode("F12")).toBe(0x7b);
    expect(vkFromCode("BracketLeft")).toBe(0xdb);
    expect(vkFromCode("NumpadEnter")).toBe(0x0d);
    expect(vkFromCode("IntlBackslash")).toBe(0xe2);
    expect(vkFromCode("ShiftLeft")).toBeNull();
    expect([0x51, 0x37, 0x63, 0x7b, 0xdb].map(vkName)).toEqual(["Q", "7", "Num 3", "F12", "["]);
    expect(vkName(0xff)).toBe("Key 0xFF");
  });
});
