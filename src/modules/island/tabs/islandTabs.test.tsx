import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { pageOf } from "../format";
import type { IslandProcess } from "../types";

const endProcess = vi.fn((_name: string) => Promise.resolve(3));
vi.mock("../api", () => ({ islandApi: { endProcess: (name: string) => endProcess(name) }, sendIslandAction: vi.fn() }));

const { ProcessRow } = await import("./SystemTab");

const row = (p: IslandProcess) => render(<TooltipProvider><ul><ProcessRow p={p} category="cpu" /></ul></TooltipProvider>);
const chrome = { name: "chrome", count: 3, pid: 10, cpu: 4, memory: 1024, gpu: 0, disk: 0, network: 0, path: null } as IslandProcess;

describe("ProcessRow", () => {
  it("ends a process group only after the second click", async () => {
    row(chrome);
    fireEvent.click(screen.getByRole("button", { name: "End chrome" }));
    expect(endProcess).not.toHaveBeenCalled();
    expect(screen.getByText(/End chrome ×3\?/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(endProcess).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "End chrome" }));
    fireEvent.click(screen.getByRole("button", { name: "End" }));
    expect(endProcess).toHaveBeenCalledWith("chrome");
  });

  it("shows why a process could not be ended", async () => {
    endProcess.mockRejectedValueOnce("csrss is a Windows system process");
    row({ ...chrome, name: "csrss", count: 1 });
    fireEvent.click(screen.getByRole("button", { name: "End csrss" }));
    fireEvent.click(screen.getByRole("button", { name: "End" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("csrss is a Windows system process"));
  });
});

describe("pageOf", () => {
  it("pages sessions two or one at a time around the selected one", () => {
    expect(pageOf(["a", "b", "c"], 2, 2)).toEqual({ page: 1, pages: 2, shown: ["c"] });
    expect(pageOf(["a", "b", "c"], 1, 2)).toEqual({ page: 0, pages: 2, shown: ["a", "b"] });
    expect(pageOf(["a", "b", "c"], 1, 1)).toEqual({ page: 1, pages: 3, shown: ["b"] });
    expect(pageOf([], -1, 2)).toEqual({ page: 0, pages: 0, shown: [] });
  });
});
