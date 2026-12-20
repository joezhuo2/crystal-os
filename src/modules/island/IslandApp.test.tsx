import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

type Handler = (e: { payload: unknown }) => void;
const tauri = vi.hoisted(() => ({ events: new Map<string, Handler>(), drag: null as Handler | null, emitted: [] as string[] }));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async (name: string, cb: Handler) => {
    tauri.events.set(name, cb);
    return () => tauri.events.delete(name);
  }),
  emit: vi.fn(async (name: string) => void tauri.emitted.push(name)),
}));
vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: () => ({
    onDragDropEvent: async (cb: Handler) => {
      tauri.drag = cb;
      return () => undefined;
    },
  }),
}));
vi.mock("./api", () => ({ islandApi: { setExpanded: vi.fn(() => Promise.resolve()) }, call: vi.fn(() => new Promise(() => undefined)) }));
vi.mock("./IslandDataProvider", () => ({ IslandDataProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock("./Pill", () => ({ Pill: () => null }));
vi.mock("./tabs/HomeTab", () => ({ HomeTab: () => <p>home panel</p> }));
vi.mock("./tabs/ConvertTab", () => ({ ConvertTab: () => <p>convert panel</p> }));
vi.mock("./tabs/NotesTab", () => ({ NotesTab: () => <p>notes panel</p> }));

const { IslandApp } = await import("./IslandApp");
const { converterFiles } = await import("./converter/useConverter");

const emit = (name: string, payload: unknown = null) => act(() => tauri.events.get(name)!({ payload }));
const dragEnter = () => act(() => tauri.drag!({ payload: { type: "enter", paths: ["C:\\v\\clip.mp4"], position: { x: 10, y: 10 } } }));
const dragOver = () => act(() => tauri.drag!({ payload: { type: "over", position: { x: 10, y: 10 } } }));
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const selected = () => screen.getAllByRole("tab").find((t) => t.getAttribute("aria-selected") === "true")?.getAttribute("aria-label");

async function mount() {
  const view = render(<IslandApp />);
  await waitFor(() => expect(tauri.events.has("converter://files") && tauri.events.has("converter://state") && tauri.drag !== null).toBe(true));
  return view;
}

beforeEach(() => {
  localStorage.clear();
  converterFiles.clear();
  tauri.events.clear();
  tauri.drag = null;
  tauri.emitted = [];
});

describe("IslandApp converter handshake", () => {
  it("says it is listening for files once attached, and again when pinged", async () => {
    await mount();
    await waitFor(() => expect(tauri.emitted).toEqual(["converter://ready"]));
    emit("converter://ping");
    await waitFor(() => expect(tauri.emitted).toEqual(["converter://ready", "converter://ready"]));
  });
});

describe("IslandApp opening on Convert", () => {
  it("shows Convert when a file drag opens the collapsed island, without saving the tab", async () => {
    await mount();
    emit("island://pointer-in");
    dragEnter();
    await waitFor(() => expect(selected()).toBe("Convert"));
    expect(screen.getByText("convert panel")).toBeInTheDocument();
    expect(localStorage.getItem("island.tab")).toBeNull();
  });

  it("leaves the tab alone when a drag reaches an island that was already open", async () => {
    const { container } = await mount();
    emit("island://pointer-in");
    await screen.findByText("home panel");
    fireEvent.pointerMove(container.firstElementChild!);
    dragEnter();
    expect(selected()).toBe("Home");
    expect(screen.queryByText("convert panel")).toBeNull();
  });

  it("goes back to the remembered tab on the next opening", async () => {
    const { container } = await mount();
    emit("island://pointer-in");
    dragEnter();
    await screen.findByText("convert panel");
    await waitFor(() => expect(container.querySelector<HTMLElement>(".island-shell")!.style.clipPath).toBe("inset(0 round 20px)"));
    emit("island://pointer-out");
    await waitFor(() => expect(screen.queryAllByRole("tab")).toHaveLength(0));
    emit("island://pointer-in");
    expect(await screen.findByText("home panel")).toBeInTheDocument();
  });

  it("forgets a drag that left the collapsed island without opening it", async () => {
    await mount();
    dragEnter();
    act(() => tauri.drag!({ payload: { type: "leave" } }));
    emit("island://pointer-in");
    expect(await screen.findByText("home panel")).toBeInTheDocument();
    expect(selected()).toBe("Home");
  });

  it("does not switch tabs on a file drag when the Convert tab is off", async () => {
    localStorage.setItem("island.settings", JSON.stringify({ tabs: { convert: false } }));
    await mount();
    emit("island://pointer-in");
    dragEnter();
    expect(await screen.findByText("home panel")).toBeInTheDocument();
    expect(selected()).toBe("Home");
    expect(screen.queryByRole("tab", { name: "Convert" })).toBeNull();
  });

  describe("holding a file drag over a tab", () => {
    const original = document.elementFromPoint;
    let under: Element = document.body;

    beforeEach(() => {
      document.elementFromPoint = () => under;
    });
    afterEach(() => {
      vi.useRealTimers();
      document.elementFromPoint = original;
    });

    async function openOnConvert() {
      await mount();
      emit("island://pointer-in");
      dragEnter();
      await screen.findByText("convert panel");
      vi.useFakeTimers();
      return screen.getByRole("tab", { name: "Notes" });
    }

    it("switches to that tab after 400 ms, without saving it", async () => {
      under = (await openOnConvert()).firstElementChild!;
      dragOver();
      advance(399);
      dragOver();
      expect(selected()).toBe("Convert");
      advance(1);
      expect(selected()).toBe("Notes");
      expect(screen.getByText("notes panel")).toBeInTheDocument();
      expect(localStorage.getItem("island.tab")).toBeNull();
    });

    it("stays put when the drag moves off the tab sooner", async () => {
      under = await openOnConvert();
      dragOver();
      advance(300);
      under = document.body;
      dragOver();
      advance(1000);
      expect(selected()).toBe("Convert");
    });

    it("stays put when the drag leaves or drops sooner", async () => {
      under = await openOnConvert();
      dragOver();
      advance(300);
      act(() => tauri.drag!({ payload: { type: "leave" } }));
      advance(1000);
      expect(selected()).toBe("Convert");
    });
  });

  it("opens on Convert for files from Explorer and adds them to the ones already loaded", async () => {
    await mount();
    emit("converter://files", { paths: ["C:\\v\\a.mp4"] });
    await waitFor(() => expect(selected()).toBe("Convert"));
    emit("converter://files", { paths: ["C:\\v\\a.mp4", "C:\\v\\b.mp4"] });
    expect(converterFiles.get()).toEqual(["C:\\v\\a.mp4", "C:\\v\\b.mp4"]);
    expect(localStorage.getItem("island.tab")).toBeNull();
  });
});

describe("IslandApp pill width during a conversion", () => {
  const RUNNING = { phase: "running", job: null, waiting: 0, result: null, recent: [], can_undo: false };
  const clip = (container: HTMLElement) => (container.querySelector(".island-shell") as HTMLElement).style.clipPath;

  it("widens the pill while a job runs or shows its result, then narrows it", async () => {
    const { container } = await mount();
    expect(clip(container)).toBe("inset(0 70px 364px 70px round 18px)");
    emit("converter://state", RUNNING);
    expect(clip(container)).toBe("inset(0 10px 364px 10px round 18px)");
    emit("converter://state", { ...RUNNING, phase: "done" });
    expect(clip(container)).toBe("inset(0 10px 364px 10px round 18px)");
    emit("converter://state", { ...RUNNING, phase: "idle" });
    expect(clip(container)).toBe("inset(0 70px 364px 70px round 18px)");
  });

  it("widens the pill to match the hover area even when conversion progress is off", async () => {
    localStorage.setItem("island.settings", JSON.stringify({ pill: { converter: false } }));
    const { container } = await mount();
    emit("converter://state", RUNNING);
    expect(clip(container)).toBe("inset(0 10px 364px 10px round 18px)");
    emit("converter://state", { ...RUNNING, phase: "idle" });
    expect(clip(container)).toBe("inset(0 70px 364px 70px round 18px)");
  });
});
