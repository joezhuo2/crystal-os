import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { ConverterState } from "./types";

const api = vi.hoisted(() => ({ config: vi.fn(), dismiss: vi.fn(), reveal: vi.fn(), copy: vi.fn() }));
vi.mock("./api", () => ({ converterApi: api, CONVERTER_STATE_EVENT: "converter://state" }));

const { PillConverter } = await import("./PillConverter");
const { IDLE_STATE, useConverterDismiss } = await import("./useConverter");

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

const view = (state: ConverterState) => {
  const ui = (s: ConverterState) => (
    <TooltipProvider>
      <PillConverter state={s} />
    </TooltipProvider>
  );
  const result = render(ui(state));
  return { ...result, update: (s: ConverterState) => result.rerender(ui(s)) };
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
    view(DONE);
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

  it("shows a queued second job's progress after the first one's Done and never dismisses it", async () => {
    const Island = ({ state }: { state: ConverterState }) => {
      useConverterDismiss(state, false);
      return <PillConverter state={state} />;
    };
    const ui = (state: ConverterState) => (
      <TooltipProvider>
        <Island state={state} />
      </TooltipProvider>
    );
    const { rerender } = render(ui({ ...RUNNING, waiting: 1 }));
    expect(screen.getByText("clip.mp4")).toBeInTheDocument();
    rerender(ui({ ...DONE, waiting: 1 }));
    await flush();
    expect(screen.getByRole("status").textContent).toBe("clip.webm saved");
    advance(1000);
    const second: ConverterState = {
      ...DONE,
      phase: "running",
      job: { id: 2, name: "talk.mp4", target: "mp3", index: 0, total: 1, fraction: 0.2, speed: null, started_at: NOW },
    };
    rerender(ui(second));
    await flush();
    expect(screen.getByRole("img", { name: "20%" })).toBeInTheDocument();
    expect(screen.getByText("talk.mp4")).toBeInTheDocument();
    expect(screen.getByText("mp3")).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
    advance(60_000);
    expect(api.dismiss).not.toHaveBeenCalled();
    rerender(ui({ ...DONE, result: { ...DONE.result!, outputs: ["C:\\v\\talk.mp3"], message: "talk.mp3 saved" } }));
    await flush();
    expect(screen.getByRole("status").textContent).toBe("talk.mp3 saved");
    advance(1500);
    expect(api.dismiss).toHaveBeenCalledTimes(1);
  });

  it("swaps to the done state with no motion when reduced motion is on", async () => {
    const matchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({ ...matchMedia(query), matches: query.includes("reduce") })) as typeof window.matchMedia;
    try {
      const { container, update } = view(RUNNING);
      update(DONE);
      await flush();
      expect(screen.getByRole("status").textContent).toBe("clip.webm saved");
      expect(container.querySelector(".island-enter, .island-draw, .convert-ring, .convert-spin")).toBeNull();
    } finally {
      window.matchMedia = matchMedia;
    }
  });
});
