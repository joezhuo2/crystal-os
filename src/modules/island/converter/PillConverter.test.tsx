import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { ConverterState } from "./types";

const api = vi.hoisted(() => ({ config: vi.fn(), dismiss: vi.fn(), reveal: vi.fn(), copy: vi.fn() }));
vi.mock("./api", () => ({ converterApi: api, CONVERTER_STATE_EVENT: "converter://state" }));

const { PillConverter } = await import("./PillConverter");
const { IDLE_STATE } = await import("./useConverter");

const NOW = 1_800_000_000_000;
const RUNNING: ConverterState = {
  ...IDLE_STATE,
  phase: "running",
  waiting: 2,
  job: { id: 1, name: "clip.mp4", target: "webm", index: 0, total: 1, fraction: 0.5, speed: 1.2, started_at: NOW - 41_000 },
};
const DONE: ConverterState = {
  ...IDLE_STATE,
  phase: "done",
  result: { outputs: ["C:\\v\\clip.webm"], failed: [], total: 1, message: "clip.webm saved", error: null, seconds: 41 },
};
const FAILED: ConverterState = {
  ...IDLE_STATE,
  phase: "failed",
  result: { outputs: [], failed: ["C:\\v\\clip.mp4"], total: 1, message: "clip.mp4 failed", error: "ffmpeg exited with code 1", seconds: 3 },
};

const view = (state: ConverterState, held = false) => {
  const ui = (s: ConverterState, h: boolean) => (
    <TooltipProvider>
      <PillConverter state={s} held={h} />
    </TooltipProvider>
  );
  const result = render(ui(state, held));
  return { ...result, update: (s: ConverterState, h: boolean) => result.rerender(ui(s, h)) };
};
const flush = () => act(async () => {});
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  api.config.mockResolvedValue({ close_delay_ms: 1500 });
  for (const fn of [api.dismiss, api.reveal, api.copy]) fn.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PillConverter", () => {
  it("renders nothing while idle", () => {
    const { container } = view(IDLE_STATE);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the ring, the file, the target, the time left and the queue while running", () => {
    view(RUNNING);
    expect(screen.getByRole("img", { name: "50%" })).toBeInTheDocument();
    expect(screen.getByText("clip.mp4")).toBeInTheDocument();
    expect(screen.getByText("webm")).toBeInTheDocument();
    expect(screen.getByText("00:41")).toBeInTheDocument();
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("shows the check, the result and the file actions when done", async () => {
    view(DONE, true);
    await flush();
    expect(screen.getByRole("img", { name: "Done" })).toBeInTheDocument();
    expect(screen.getByRole("status").textContent).toBe("clip.webm saved");
    const folder = screen.getByRole("button", { name: "Show in folder" });
    fireEvent.focus(folder);
    await flush();
    expect(screen.getByRole("tooltip").textContent).toContain("Show in folder");
    fireEvent.click(folder);
    expect(api.reveal).toHaveBeenCalledWith("C:\\v\\clip.webm");
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(api.copy).toHaveBeenCalledWith(["C:\\v\\clip.webm"]);
  });

  it("dismisses the done state after the converter's close delay", async () => {
    view(DONE);
    await flush();
    advance(1499);
    expect(api.dismiss).not.toHaveBeenCalled();
    advance(1);
    expect(api.dismiss).toHaveBeenCalledTimes(1);
  });

  it("falls back to 1.5 s when the config cannot be read", async () => {
    api.config.mockRejectedValue(new Error("no config"));
    view(DONE);
    await flush();
    advance(1500);
    expect(api.dismiss).toHaveBeenCalledTimes(1);
  });

  it("holds the done state while hovered and starts the delay again when the pointer leaves", async () => {
    const { update } = view(DONE);
    await flush();
    advance(1000);
    update(DONE, true);
    advance(5000);
    expect(api.dismiss).not.toHaveBeenCalled();
    update(DONE, false);
    advance(1499);
    expect(api.dismiss).not.toHaveBeenCalled();
    advance(1);
    expect(api.dismiss).toHaveBeenCalledTimes(1);
  });

  it("shows why a job failed and never dismisses it on its own", async () => {
    view(FAILED);
    await flush();
    expect(screen.getByRole("img", { name: "Failed" })).toBeInTheDocument();
    expect(screen.getByRole("status").textContent).toBe("ffmpeg exited with code 1");
    advance(60_000);
    expect(api.dismiss).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(api.dismiss).toHaveBeenCalledTimes(1);
  });

  it("swaps to the done state with no motion when reduced motion is on", async () => {
    const matchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({ ...matchMedia(query), matches: query.includes("reduce") })) as typeof window.matchMedia;
    try {
      const { container, update } = view(RUNNING);
      update(DONE, true);
      await flush();
      expect(screen.getByRole("status").textContent).toBe("clip.webm saved");
      expect(container.querySelector(".island-enter, .island-draw, .convert-ring, .convert-spin")).toBeNull();
    } finally {
      window.matchMedia = matchMedia;
    }
  });
});
