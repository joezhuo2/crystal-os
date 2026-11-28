import { Bot, FileText, Globe, Pencil, Plug, Search, Terminal, Wrench } from "lucide-react";
import { describe, expect, it } from "vitest";
import { toolIcon } from "./toolIcon";

describe("toolIcon", () => {
  it("maps tool names to icons", () => {
    expect(toolIcon("Bash")).toBe(Terminal);
    expect(toolIcon("Read")).toBe(FileText);
    expect(toolIcon("Edit")).toBe(Pencil);
    expect(toolIcon("Write")).toBe(Pencil);
    expect(toolIcon("Grep")).toBe(Search);
    expect(toolIcon("Glob")).toBe(Search);
    expect(toolIcon("WebFetch")).toBe(Globe);
    expect(toolIcon("WebSearch")).toBe(Globe);
    expect(toolIcon("Agent")).toBe(Bot);
    expect(toolIcon("Task")).toBe(Bot);
    expect(toolIcon("mcp__github__list_prs")).toBe(Plug);
    expect(toolIcon("Something")).toBe(Wrench);
    expect(toolIcon("")).toBe(Wrench);
  });
});
