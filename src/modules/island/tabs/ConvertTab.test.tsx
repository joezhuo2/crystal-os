import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DEFAULT_PRESET } from "../converter/compose";
import type { Choice, ConverterState, Inspection, Preset, ToolStatus } from "../converter/types";

const api = vi.hoisted(() => ({
  inspect: vi.fn(),
  estimate: vi.fn(),
  start: vi.fn(),
  cancel: vi.fn(),
  state: vi.fn(),
  dismiss: vi.fn(),
  undo: vi.fn(),
  reveal: vi.fn(),
  copy: vi.fn(),
  copyError: vi.fn(),
  openLog: vi.fn(),
  tools: vi.fn(),
  installTool: vi.fn(),
  importSelection: vi.fn(),
  importClipboard: vi.fn(),
  browse: vi.fn(),
}));
const drag = vi.hoisted(() => ({ handler: null as null | ((e: { payload: unknown }) => void) }));
const events = vi.hoisted(() => new Map<string, (e: { payload: unknown }) => void>());

vi.mock("../converter/api", () => ({ converterApi: api, CONVERTER_STATE_EVENT: "converter://state", CONVERTER_FILES_EVENT: "converter://files" }));
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async (name: string, cb: (e: { payload: unknown }) => void) => {
    events.set(name, cb);
    return () => events.delete(name);
  }),
}));
vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: () => ({
    onDragDropEvent: async (cb: (e: { payload: unknown }) => void) => {
      drag.handler = cb;
      return () => undefined;
    },
  }),
}));

const { ConvertTab } = await import("./ConvertTab");
const { ConvertPanel, IDLE_STATE, converterFiles } = await import("../converter/useConverter");

const preset = (over: Partial<Preset>): Preset => ({ ...DEFAULT_PRESET, ...over });
const choice = (id: string, kind: Choice["kind"], over: Partial<Preset>, needs: string | null = null): Choice => ({
  id,
  kind,
  preset: preset(over),
  custom: false,
  needs,
});
const CLIP = "C:\\v\\clip.mp4";
const VIDEO: Inspection = {
  files: [{ path: CLIP, name: "clip.mp4", size: 1000, category: "video" }],
  category: "video",
  ext: "mp4",
  skipped: 0,
  choices: [
    choice("convert:webm", "convert", { name: "WEBM", wheel: "convert", format: "webm" }),
    choice("convert:mp4", "convert", { name: "MP4", wheel: "convert", format: "mp4" }),
    choice("convert:srt", "convert", { name: "SRT", wheel: "convert", format: "srt" }, "Needs whisper.cpp"),
    choice("modify:8 MB", "modify", { name: "8 MB", category: "video", max_size_mb: 8 }),
    choice("modify:Mute", "modify", { name: "Mute", category: "video", mute: true }),
  ],
};
const tool = (over: Partial<ToolStatus>): ToolStatus => ({
  id: "ffmpeg",
  name: "ffmpeg",
  purpose: "Images, audio and video",
  licence: "GPL-3.0",
  page: "",
  found: true,
  path: "C:\\ffmpeg.exe",
  installable: true,
  ...over,
});

const close = vi.fn();
const settle = () => act(async () => {});
const view = async () => {
  render(
    <TooltipProvider>
      <ConvertPanel.Provider value={{ close }}>
        <ConvertTab />
      </ConvertPanel.Provider>
    </TooltipProvider>,
  );
  await settle();
};
const withState = (over: Partial<ConverterState>) => api.state.mockResolvedValue({ ...IDLE_STATE, ...over });
const addFiles = async (paths: string[]) => {
  await act(async () => converterFiles.add(paths));
  await settle();
};
const loadClip = async () => {
  await addFiles([CLIP]);
  await screen.findByRole("radio", { name: "Convert" });
};

beforeEach(() => {
  vi.clearAllMocks();
  converterFiles.clear();
  withState({});
  api.tools.mockResolvedValue([tool({})]);
  api.inspect.mockResolvedValue(VIDEO);
  api.estimate.mockResolvedValue(null);
  api.start.mockResolvedValue(1);
  for (const fn of [api.cancel, api.dismiss, api.undo, api.reveal, api.copy, api.copyError, api.openLog]) fn.mockResolvedValue(undefined);
});

describe("ConvertTab", () => {
  it("shows the drop box, the import buttons and the recent files", async () => {
    withState({ recent: ["C:\\out\\a.webm"], can_undo: true });
    api.importSelection.mockResolvedValue([]);
    await view();
    expect(screen.getByText("Drop files here")).toBeInTheDocument();
    for (const name of ["Browse", "From Explorer selection", "From clipboard"]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
    const recent = await screen.findByRole("region", { name: "Recent" });
    fireEvent.click(within(recent).getByRole("button", { name: "Show a.webm in folder" }));
    expect(api.reveal).toHaveBeenCalledWith("C:\\out\\a.webm");
    expect(within(recent).getByRole("button", { name: "Undo" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "From Explorer selection" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Nothing selected in Explorer");

    api.browse.mockResolvedValue(null);
    fireEvent.click(screen.getByRole("button", { name: "Browse" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("lists one tile per choice of the chosen kind", async () => {
    await view();
    await loadClip();
    expect(api.inspect).toHaveBeenCalledWith([CLIP]);
    expect(screen.getByRole("radio", { name: "Edit" })).toBeInTheDocument();
    for (const name of ["WEBM", "MP4", "SRT"]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mute" })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Edit" }));
    for (const name of ["8 MB", "Mute"]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "WEBM" })).toBeNull();
  });

  it("says when nothing can be converted and keeps the drop box", async () => {
    api.inspect.mockResolvedValue({ files: [], category: null, ext: "", skipped: 1, choices: [] });
    await view();
    await addFiles(["C:\\v\\notes.xyz"]);
    expect((await screen.findByRole("alert")).textContent).toBe("Nothing here can be converted");
    expect(screen.getByText("Drop files here")).toBeInTheDocument();
  });

  it("dims a choice that needs a tool and keeps Start off until something is picked", async () => {
    await view();
    await loadClip();
    const start = screen.getByRole("button", { name: "Start" });
    expect(start).toBeDisabled();
    const srt = screen.getByRole("button", { name: "SRT" });
    expect(srt).toHaveAttribute("aria-disabled", "true");
    fireEvent.focus(srt);
    expect((await screen.findAllByText("Needs whisper.cpp")).length).toBeGreaterThan(0);
    fireEvent.click(srt);
    expect(start).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "WEBM" }));
    expect(start).toBeEnabled();
  });

  it("offers to install a missing ffmpeg and shows why the install failed", async () => {
    api.tools.mockResolvedValue([tool({ found: false, path: null })]);
    api.installTool.mockRejectedValue("winget is not available");
    await view();
    expect(await screen.findByText(/ffmpeg is not installed/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Install" }));
    expect(api.installTool).toHaveBeenCalledWith("ffmpeg");
    expect((await screen.findByRole("alert")).textContent).toBe("winget is not available");
  });

  it("starts the composed preset and clears the picking state", async () => {
    await view();
    await loadClip();
    fireEvent.click(screen.getByRole("button", { name: "WEBM" }));
    fireEvent.click(screen.getByRole("radio", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: "8 MB" }));
    fireEvent.click(screen.getByRole("button", { name: "Mute" }));
    expect(screen.getByText("webm + 8 MB + Mute")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(api.start).toHaveBeenCalledWith([CLIP], {
      ...DEFAULT_PRESET,
      format: "webm",
      max_size_mb: 8,
      mute: true,
      wheel: "modify",
      name: "8 MB Mute",
      category: "video",
    });
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(converterFiles.get()).toEqual([]);
    expect(await screen.findByText("Drop files here")).toBeInTheDocument();
  });

  describe("when the files change after a pick", () => {
    const B = "C:\\v\\b.mp4";
    const BOTH: Inspection = { ...VIDEO, files: [...VIDEO.files, { path: B, name: "b.mp4", size: 1000, category: "video" }] };
    let answer!: { resolve: (i: Inspection) => void; reject: (e: unknown) => void };

    const pickThenAdd = async () => {
      await view();
      await loadClip();
      fireEvent.click(screen.getByRole("button", { name: "WEBM" }));
      api.inspect.mockReturnValue(new Promise((resolve, reject) => (answer = { resolve, reject })));
      await addFiles([B]);
    };

    it("keeps Start off until the new files are inspected, then starts with them", async () => {
      await pickThenAdd();
      fireEvent.click(screen.getByRole("button", { name: "Start" }));
      expect(api.start).not.toHaveBeenCalled();
      await act(async () => answer.resolve(BOTH));
      fireEvent.click(screen.getByRole("button", { name: "Start" }));
      expect(api.start).toHaveBeenCalledWith([CLIP, B], expect.objectContaining({ format: "webm" }));
    });

    it("never starts with the old files after the new inspection fails", async () => {
      await pickThenAdd();
      await act(async () => answer.reject(new Error("cannot read b.mp4")));
      expect(screen.getByRole("alert")).toHaveTextContent("cannot read b.mp4");
      fireEvent.click(screen.getByRole("button", { name: "Start" }));
      expect(api.start).not.toHaveBeenCalled();
    });
  });

  it("asks for the angle before picking Rotate", async () => {
    api.inspect.mockResolvedValue({ ...VIDEO, choices: [choice("modify:Rotate", "modify", { name: "Rotate", category: "video", rotate: 90 })] });
    await view();
    await addFiles([CLIP]);
    fireEvent.click(await screen.findByRole("button", { name: "Rotate" }));
    fireEvent.click(screen.getByRole("button", { name: "Rotate 180°" }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(api.start).toHaveBeenCalledWith([CLIP], expect.objectContaining({ rotate: 180, name: "Rotate 180°" }));
    await waitFor(() => expect(close).toHaveBeenCalled());
  });

  it("shows a running job and still takes another drop", async () => {
    withState({
      phase: "running",
      job: { id: 1, name: "clip.mp4", target: "webm", index: 0, total: 1, fraction: 0.62, speed: 1.8, started_at: Date.now() - 10_000 },
      waiting: 2,
    });
    await view();
    const job = await screen.findByRole("region", { name: "Current job" });
    expect(within(job).getByText("clip.mp4")).toBeInTheDocument();
    expect(within(job).getByText("to webm")).toBeInTheDocument();
    expect(within(job).getAllByText("62%").length).toBeGreaterThan(0);
    expect(within(job).getByText(/left$/)).toBeInTheDocument();
    expect(within(job).getByText("1.8×")).toBeInTheDocument();
    expect(within(job).getByText("+2 waiting")).toBeInTheDocument();
    fireEvent.click(within(job).getByRole("button", { name: "Cancel" }));
    expect(api.cancel).toHaveBeenCalled();

    const box = screen.getByText("Drop files here");
    const original = document.elementFromPoint;
    document.elementFromPoint = () => box;
    try {
      await waitFor(() => expect(drag.handler).not.toBeNull());
      await act(async () => drag.handler!({ payload: { type: "drop", paths: ["C:\\v\\b.mp4"], position: { x: 1, y: 1 } } }));
      await settle();
      await waitFor(() => expect(api.inspect).toHaveBeenCalledWith(["C:\\v\\b.mp4"]));
    } finally {
      document.elementFromPoint = original;
    }
  });

  describe("when the job finishes", () => {
    const finish = async () => {
      withState({
        phase: "running",
        job: { id: 1, name: "clip.mp4", target: "webm", index: 0, total: 1, fraction: 0.9, speed: null, started_at: Date.now() },
      });
      await view();
      await screen.findByRole("progressbar");
      await act(async () =>
        events.get("converter://state")!({
          payload: { ...IDLE_STATE, phase: "done", result: { outputs: ["C:\\v\\clip.webm"], failed: [], total: 1, message: "clip.webm saved", error: null, seconds: 2 } },
        }),
      );
      expect(screen.getByRole("img", { name: "Done" })).toBeInTheDocument();
    };

    it("shrinks the bar into the check, then drops the bar", async () => {
      await finish();
      const bar = document.querySelector(".convert-bar-out");
      expect(bar).not.toBeNull();
      fireEvent.animationEnd(bar!);
      expect(document.querySelector('[role="progressbar"]')).toBeNull();
    });

    it("swaps the bar for the check with no motion when reduced motion is on", async () => {
      const matchMedia = window.matchMedia;
      window.matchMedia = ((query: string) => ({ ...matchMedia(query), matches: query.includes("reduce") })) as typeof window.matchMedia;
      try {
        await finish();
        expect(document.querySelector('[role="progressbar"]')).toBeNull();
        expect(document.querySelector(".convert-bar-out, .island-draw, .convert-ring")).toBeNull();
      } finally {
        window.matchMedia = matchMedia;
      }
    });
  });

  it("shows why a job failed with its log actions", async () => {
    withState({
      phase: "failed",
      result: { outputs: [], failed: [CLIP], total: 1, message: "clip.mp4 failed", error: "ffmpeg exited with code 1", seconds: 1 },
    });
    await view();
    expect(await screen.findByText("ffmpeg exited with code 1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy error" }));
    fireEvent.click(screen.getByRole("button", { name: "Open log" }));
    expect(api.copyError).toHaveBeenCalled();
    expect(api.openLog).toHaveBeenCalled();
  });

  it("shows a finished job with its file actions", async () => {
    withState({
      phase: "done",
      result: { outputs: ["C:\\v\\clip.webm"], failed: [], total: 1, message: "clip.webm saved", error: null, seconds: 2 },
      can_undo: true,
    });
    await view();
    const last = await screen.findByRole("region", { name: "Last job" });
    expect(within(last).getByText("clip.webm saved")).toBeInTheDocument();
    fireEvent.click(within(last).getByRole("button", { name: "Show in folder" }));
    fireEvent.click(within(last).getByRole("button", { name: "Copy" }));
    fireEvent.click(within(last).getByRole("button", { name: "Undo" }));
    expect(api.reveal).toHaveBeenCalledWith("C:\\v\\clip.webm");
    expect(api.copy).toHaveBeenCalledWith(["C:\\v\\clip.webm"]);
    expect(api.undo).toHaveBeenCalled();
  });
});
