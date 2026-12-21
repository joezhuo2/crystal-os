import { beforeEach, describe, expect, it } from "vitest";
import { OLD_SLUG, renameKeys } from "./legacy";
import { mergeToday, parseToday } from "./dailyNote";

describe("renameKeys", () => {
  beforeEach(() => localStorage.clear());

  it("moves old keys to the new prefix and keeps newer values", () => {
    localStorage.setItem(`${OLD_SLUG}-theme`, "dark");
    localStorage.setItem(`${OLD_SLUG}:mail-connected`, "1");
    localStorage.setItem(`${OLD_SLUG}-modules`, "old");
    localStorage.setItem("luma-modules", "new");
    localStorage.setItem("other", "x");
    renameKeys(localStorage);
    expect(localStorage.getItem("luma-theme")).toBe("dark");
    expect(localStorage.getItem("luma:mail-connected")).toBe("1");
    expect(localStorage.getItem("luma-modules")).toBe("new");
    expect(localStorage.getItem("other")).toBe("x");
    expect(Object.keys(localStorage).some((k) => k.startsWith(OLD_SLUG))).toBe(false);
  });
});

describe("old daily note blocks", () => {
  const old = `# Day\n\n<!-- ${OLD_SLUG}:today -->\n**Focus:** Old focus\n<!-- /${OLD_SLUG}:today -->\n`;

  it("are read and replaced, not duplicated", () => {
    expect(parseToday(old).focus).toBe("Old focus");
    const out = mergeToday(old, { focus: "New", mood: null, reflection: "" });
    expect(out).not.toContain(OLD_SLUG);
    expect(out.match(/luma:today/g)).toHaveLength(2);
    expect(parseToday(out).focus).toBe("New");
  });
});
