import { describe, expect, it } from "vitest";
import { fileLabel, timeLeft } from "./format";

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
