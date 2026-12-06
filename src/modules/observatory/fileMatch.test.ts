import { describe, expect, it } from "vitest";
import { findInPages, nameMatches, searchTerms } from "./fileMatch";

describe("file search", () => {
  it("matches every term against the title and file name", () => {
    const r = { name: "stewart-calculus.pdf", title: "Calculus: Early Transcendentals" };
    expect(nameMatches(r, searchTerms("calc  STEWART"))).toBe(true);
    expect(nameMatches(r, searchTerms("calc linear"))).toBe(false);
    expect(nameMatches(r, searchTerms("  "))).toBe(false);
  });

  it("finds the first page holding every term, with a snippet", () => {
    const pages = ["Limits and continuity", "The chain\nrule for derivatives", "chain rule again"];
    expect(findInPages(pages, searchTerms("rule chain"))).toEqual({ page: 2, snippet: "The chain rule for derivatives" });
    expect(findInPages(pages, searchTerms("integral"))).toBeNull();
  });

  it("marks cut text in the snippet", () => {
    const hit = findInPages([`${"a ".repeat(40)}target${" b".repeat(60)}`], ["target"]);
    expect(hit?.snippet.startsWith("…")).toBe(true);
    expect(hit?.snippet.endsWith("…")).toBe(true);
  });
});
