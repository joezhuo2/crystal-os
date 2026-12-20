import { describe, expect, it, vi } from "vitest";
import { attachmentPath, composeNote, converterActiveMirror, focusTasks, islandListening, parseNoteFile, selectUpcoming } from "./bridgeHelpers";

describe("attachmentPath", () => {
  it("puts a dropped file in an attachments folder beside the note", () => {
    expect(attachmentPath("Inbox.md", "C:/Users/me/My Shot.PNG")).toBe("attachments/My Shot.PNG");
    expect(attachmentPath("Ideas/Later.md", "/home/me/paper.pdf", "-2")).toBe("Ideas/attachments/paper-2.pdf");
  });
});

describe("parseNoteFile", () => {
  it("trims and adds .md", () => {
    expect(parseNoteFile("  Ideas/Later ")).toEqual({ ok: true, path: "Ideas/Later.md" });
    expect(parseNoteFile("Log.MD")).toEqual({ ok: true, path: "Log.MD" });
  });

  it.each(["", "  ", "../x", "a/../b", "C:\\x", "c:x", "/abs", "\\abs", "a\\b", "a?b", "a<b", "a|b", "a//b", "dir/", "x.", ".md"])(
    "rejects %j",
    (name) => {
      expect(parseNoteFile(name).ok).toBe(false);
    },
  );
});

describe("composeNote", () => {
  it("creates frontmatter and text", () => {
    expect(composeNote(null, " hi ", ["a", "#b"])).toBe("---\ntags: [a, b]\n---\n\nhi\n");
    expect(composeNote(null, "hi", [])).toBe("---\ntags: []\n---\n\nhi\n");
  });

  it("appends after a blank line without touching existing content", () => {
    expect(composeNote("old", "new", ["x", "y"])).toBe("old\n\nnew\n#x #y\n");
    expect(composeNote("old\n", "new", [])).toBe("old\n\nnew\n");
  });
});

describe("selectUpcoming", () => {
  const now = new Date("2026-11-28T10:00:00");
  const iso = (h: number, m = 0) => new Date(2026, 10, 28, h, m).toISOString();
  const ev = (id: string, s: string, e: string, allDay = false) => ({
    id,
    summary: id,
    location: "",
    description: "",
    allDay,
    startISO: s,
    endISO: e,
  });
  const task = (id: string, endTime: string, over = {}) => ({
    id,
    name: id,
    startDate: "2026-11-28",
    endDate: "2026-11-28",
    endTime,
    completed: false,
    ...over,
  });

  it("merges events and timed tasks soonest first, within 24 hours", () => {
    const out = selectUpcoming(
      [ev("late", iso(20), iso(21)), ev("soon", iso(10, 30), iso(11)), ev("past", iso(8), iso(9)), ev("allday", iso(0), iso(23), true)],
      [task("t", "10:15"), task("done", "10:20", { completed: true }), task("untimed", ""), task("tomorrow", "11:00", { startDate: "2026-11-29", endDate: "2026-11-29" })],
      now,
    );
    expect(out.map((i) => i.id)).toEqual(["t:2026-11-28", "soon", "late"]);
    expect(out[1]).toMatchObject({ kind: "event", end: iso(11) });
  });

  it("keeps a running event and caps the list", () => {
    expect(selectUpcoming([ev("run", iso(9), iso(11))], [], now).map((i) => i.id)).toEqual(["run"]);
    const many = Array.from({ length: 10 }, (_, i) => ev(`e${i}`, iso(11, i), iso(12)));
    expect(selectUpcoming(many, [], now)).toHaveLength(6);
  });
});

describe("focusTasks", () => {
  it("lists open tasks by id and name", () => {
    const tasks = [
      { id: "a", name: "Write report", completed: false },
      { id: "b", name: "Done already", completed: true },
      { id: "c", name: "Email", completed: false },
    ];
    expect(focusTasks(tasks)).toEqual([
      { id: "a", title: "Write report" },
      { id: "c", title: "Email" },
    ]);
    expect(focusTasks(tasks, 1)).toHaveLength(1);
  });
});

describe("converterActiveMirror", () => {
  const setup = () => {
    let ready: () => void = () => undefined;
    const setActive = vi.fn(() => Promise.resolve());
    const islandReady = vi.fn(() => new Promise<void>((resolve) => (ready = resolve)));
    return { setActive, islandReady, mirror: converterActiveMirror(setActive, islandReady), ready: () => ready() };
  };
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("turns the converter off at once and on only after the island listens", async () => {
    const { setActive, islandReady, mirror, ready } = setup();
    mirror(false);
    expect(setActive).toHaveBeenLastCalledWith(false);
    mirror(true);
    await flush();
    expect(islandReady).toHaveBeenCalledTimes(1);
    expect(setActive).toHaveBeenCalledTimes(1);
    ready();
    await flush();
    expect(setActive).toHaveBeenLastCalledWith(true);
    mirror(true);
    expect(setActive).toHaveBeenCalledTimes(2);
  });

  it("does not turn on when the flag went off while waiting", async () => {
    const { setActive, mirror, ready } = setup();
    mirror(true);
    mirror(false);
    ready();
    await flush();
    expect(setActive.mock.calls).toEqual([[false]]);
  });

  it("waits for the island again each time it turns back on", async () => {
    const { setActive, islandReady, mirror, ready } = setup();
    mirror(true);
    ready();
    await flush();
    mirror(false);
    mirror(true);
    expect(islandReady).toHaveBeenCalledTimes(2);
    ready();
    await flush();
    expect(setActive.mock.calls).toEqual([[true], [false], [true]]);
  });
});

describe("islandListening", () => {
  it("pings the island and resolves when it says it is listening", async () => {
    const handlers = new Map<string, () => void>();
    const unlisten = vi.fn();
    const listen = vi.fn(async (event: string, handler: () => void) => {
      handlers.set(event, handler);
      return unlisten;
    });
    const emit = vi.fn(async () => undefined);
    let done = false;
    const waiting = islandListening(listen, emit).then(() => (done = true));
    await vi.waitFor(() => expect(emit).toHaveBeenCalledWith("converter://ping"));
    expect(done).toBe(false);
    handlers.get("converter://ready")!();
    await waiting;
    expect(unlisten).toHaveBeenCalled();
  });

  it("gives up waiting after the timeout", async () => {
    vi.useFakeTimers();
    try {
      const unlisten = vi.fn();
      const waiting = islandListening(async () => unlisten, async () => undefined, 5000);
      await vi.advanceTimersByTimeAsync(5000);
      await waiting;
      expect(unlisten).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
