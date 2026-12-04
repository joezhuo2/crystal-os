import { describe, expect, it } from "vitest";
import { NOTE_ATTACHMENT, fileName, withPaths } from "./fileDrop";

describe("file drop helpers", () => {
  it("adds dropped paths to a draft and quotes the ones with spaces", () => {
    expect(withPaths("", ["C:\\a\\b.png"])).toBe("C:\\a\\b.png");
    expect(withPaths("look at ", ["C:\\My Files\\b.png", "D:\\c.txt"])).toBe('look at "C:\\My Files\\b.png" D:\\c.txt');
  });

  it("names a file from either slash and knows what a note can hold", () => {
    expect(fileName("C:\\a\\b.png")).toBe("b.png");
    expect(fileName("/home/a/c.pdf")).toBe("c.pdf");
    expect(["a.PDF", "b.jpeg", "c.png"].every((n) => NOTE_ATTACHMENT.test(n))).toBe(true);
    expect(["a.exe", "b.md", "c"].some((n) => NOTE_ATTACHMENT.test(n))).toBe(false);
  });
});
