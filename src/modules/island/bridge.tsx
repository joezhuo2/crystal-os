import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTasks } from "@/contexts/AppContext";
import { calendarEventsQuery, calendarWasConnected, useCalendarStatus } from "@/hooks/useGoogleCalendar";
import { usePomodoro } from "@/hooks/usePomodoro";
import { useVaultNotes, useVaultStatus } from "@/hooks/useVault";
import { db } from "@/lib/localDb";
import { isDesktop, usesSidecar } from "@/lib/platform";
import { toLocalDateStr } from "@/lib/utils";
import { pomodoro } from "@/lib/pomodoro";
import { NativeVaultError, createNoteNative, importVaultFile, readRawNoteNative, saveNoteNative, type RawNote } from "@/lib/vaultNative";
import {
  ISLAND_ACTION_EVENT,
  ISLAND_NOTE_RESULT_EVENT,
  ISLAND_REQUEST_EVENT,
  ISLAND_SNAPSHOT_EVENT,
} from "./api";
import { converterApi } from "./converter/api";
import { restoreStocks, useIslandEnabled } from "./hooks";
import { attachmentPath, composeNote, converterActiveMirror, focusTasks, islandListening, parseNoteFile, selectUpcoming } from "./bridgeHelpers";
import { useIslandSettings } from "./settings";
import type { IslandAction, IslandNoteResult, IslandSnapshot } from "./types";

const CALENDAR_STORAGE_KEY = "crystal-os-google-calendar";
const TICK_MS = 30_000;
const FOCUS_TODAY_KEY = ["island", "focus-today"];

async function focusToday(day: string): Promise<{ seconds: number; sessions: number }> {
  const since = new Date(`${day}T00:00:00`).toISOString();
  const { data, error } = await db.from("focus_sessions").select("seconds").gte("ended_at", since).limit(1000);
  if (error) throw error;
  const rows = (data ?? []) as Array<{ seconds: number }>;
  return { seconds: rows.reduce((sum, row) => sum + Number(row.seconds), 0), sessions: rows.length };
}

function selectedCalendar(): string {
  try {
    return localStorage.getItem(CALENDAR_STORAGE_KEY) ?? "all";
  } catch {
    return "all";
  }
}

async function writeNote(action: Extract<IslandAction, { type: "note" }>): Promise<IslandNoteResult> {
  const fail = (error: string): IslandNoteResult => ({ requestId: action.requestId, ok: false, path: null, error });
  const parsed = parseNoteFile(action.file);
  if ("error" in parsed) return fail(parsed.error);
  const attachments = action.attachments ?? [];
  if (!action.text.trim() && !attachments.length) return fail("Note is empty");
  try {
    const embeds: string[] = [];
    for (const source of attachments) {
      const saved = await importVaultFile(source, attachmentPath(parsed.path, source)).catch((err) => {
        if (!(err instanceof NativeVaultError && err.code === "conflict")) throw err;
        return importVaultFile(source, attachmentPath(parsed.path, source, `-${Date.now()}`));
      });
      embeds.push(`![[${saved.path}]]`);
    }
    const text = [action.text.trim(), embeds.join("\n")].filter(Boolean).join("\n\n");
    let existing: RawNote | null = null;
    try {
      existing = await readRawNoteNative(parsed.path);
    } catch (err) {
      if (!(err instanceof NativeVaultError && err.code === "not_found")) throw err;
    }
    const content = composeNote(existing?.content ?? null, text, action.tags);
    const written = existing
      ? await saveNoteNative({ path: parsed.path, content, expectedMtime: existing.mtime })
      : await createNoteNative({ path: parsed.path, content, overwrite: false });
    return { requestId: action.requestId, ok: true, path: written.path, error: null };
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Could not save the note");
  }
}

function useConverterActive() {
  const [enabled] = useIslandEnabled();
  const [settings] = useIslandSettings();
  const active = enabled === true && settings.tabs.convert;
  const [mirror] = useState(() =>
    converterActiveMirror(converterApi.setActive, async () => {
      const { listen, emit } = await import("@tauri-apps/api/event");
      return islandListening(listen, emit);
    }),
  );
  useEffect(() => {
    if (enabled !== null) mirror(active);
  }, [mirror, enabled, active]);
}

function Bridge() {
  useConverterActive();
  const queryClient = useQueryClient();
  const tasks = useTasks();
  const timer = usePomodoro();
  const vault = useVaultStatus();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    void restoreStocks();
  }, []);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const status = useCalendarStatus(!usesSidecar() || calendarWasConnected());
  const hour = Math.floor(now / 3600000);
  const range = useMemo(
    () => ({
      calendarId: selectedCalendar(),
      timeMin: new Date(hour * 3600000).toISOString(),
      timeMax: new Date((hour + 50) * 3600000).toISOString(),
    }),
    [hour],
  );
  const events = useQuery({ ...calendarEventsQuery(range), enabled: status.data?.connected === true });

  const upcoming = useMemo(
    () => selectUpcoming(events.data?.events ?? [], tasks, new Date(now)),
    [events.data, tasks, now],
  );
  const vaultReady = !!vault.data?.path && vault.data.available;

  const today = toLocalDateStr(new Date(now));
  const focus = useQuery({
    queryKey: FOCUS_TODAY_KEY.concat(today),
    queryFn: () => focusToday(today),
    refetchInterval: 5 * 60_000,
  });
  useEffect(
    () =>
      pomodoro.onFocusLogged(() => {
        window.setTimeout(() => void queryClient.invalidateQueries({ queryKey: FOCUS_TODAY_KEY }), 2000);
      }),
    [queryClient],
  );
  const [wantTags, setWantTags] = useState(false);
  const notes = useVaultNotes({}, wantTags && vaultReady);
  const noteTags = useMemo(() => (notes.data?.allTags ?? []).slice(0, 12), [notes.data]);
  const focusList = useMemo(() => focusTasks(tasks), [tasks]);
  const focusSeconds = focus.data?.seconds ?? 0;
  const focusSessions = focus.data?.sessions ?? 0;

  const snapshot: IslandSnapshot = {
    pomodoro: timer,
    focusTodaySeconds: focusSeconds,
    focusTodaySessions: focusSessions,
    upcoming,
    vaultReady,
    tasks: focusList,
    noteTags,
  };
  const latest = useRef(snapshot);
  latest.current = snapshot;

  const emitRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    emitRef.current?.();
  }, [timer, upcoming, vaultReady, focusSeconds, focusSessions, focusList, noteTags]);

  useEffect(() => {
    let cancelled = false;
    const cleanups: Array<() => void> = [];
    void (async () => {
      const { emit, listen } = await import("@tauri-apps/api/event");
      if (cancelled) return;
      const send = () => void emit(ISLAND_SNAPSHOT_EVENT, latest.current).catch(() => undefined);
      emitRef.current = send;
      const stops = await Promise.all([
        listen(ISLAND_REQUEST_EVENT, send),
        listen<IslandAction>(ISLAND_ACTION_EVENT, (e) => {
          const action = e.payload;
          if (action.type === "pomodoro") {
            if (action.op === "start") pomodoro.start();
            else if (action.op === "pause") pomodoro.pause();
            else if (action.op === "skip") pomodoro.skip();
            else pomodoro.reset();
          } else if (action.type === "pomodoro-duration") {
            pomodoro.setDuration(action.seconds);
          } else if (action.type === "pomodoro-task") {
            pomodoro.setTask(action.task);
          } else if (action.type === "note-tags") {
            setWantTags(true);
          } else if (action.type === "note") {
            void writeNote(action).then((result) => {
              if (result.ok) void queryClient.invalidateQueries({ queryKey: ["vault"] });
              return emit(ISLAND_NOTE_RESULT_EVENT, result);
            });
          }
        }),
      ]);
      if (cancelled) stops.forEach((stop) => stop());
      else {
        cleanups.push(...stops);
        send();
      }
    })();
    return () => {
      cancelled = true;
      emitRef.current = null;
      cleanups.forEach((stop) => stop());
    };
  }, [queryClient]);

  return null;
}

export function IslandBridge() {
  return isDesktop() ? <Bridge /> : null;
}
