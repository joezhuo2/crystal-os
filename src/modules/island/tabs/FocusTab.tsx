import { useId, useRef, useState, type ReactNode } from "react";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { GlassTip } from "@/components/ui/glass-tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { formatClock } from "@/lib/pomodoro";
import { sendIslandAction } from "../api";
import { useIslandData } from "../data";
import { cn } from "@/lib/utils";
import type { IslandAction, IslandFocusTask } from "../types";

const NO_TASK: IslandFocusTask = { id: "none", title: "No task" };
const CLOCK = "text-5xl font-semibold tabular-nums outline-none";

const send = (action: IslandAction) => void sendIslandAction(action).catch(() => undefined);

function Clock({ remaining, running }: { remaining: number; running: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const minutes = Number(draft?.trim());
    if (Number.isInteger(minutes) && minutes >= 1 && minutes <= 1439) send({ type: "pomodoro-duration", seconds: minutes * 60 });
    setDraft(null);
  };
  if (draft !== null)
    return (
      <input
        autoFocus
        inputMode="numeric"
        maxLength={4}
        placeholder="min"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") {
            e.stopPropagation();
            setDraft(null);
          }
        }}
        aria-label="Phase length in minutes"
        className={`${CLOCK} island-enter w-40 border-b border-white/40 bg-transparent text-center text-white`}
      />
    );
  return (
    <GlassTip label="Click to set minutes" side="bottom">
      <button
        type="button"
        disabled={running}
        onClick={() => setDraft(String(Math.floor(remaining / 60)))}
        className={`${CLOCK} island-enter rounded-lg px-2 transition-colors enabled:hover:text-white/75 focus-visible:ring-2 focus-visible:ring-white/70`}
      >
        {formatClock(remaining)}
      </button>
    </GlassTip>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <GlassTip label={label} side="bottom">
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="inline-flex size-9 items-center justify-center rounded-full bg-white/10 text-white outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/70 [&_svg]:size-4"
      >
        {children}
      </button>
    </GlassTip>
  );
}

function TaskPicker({ task, tasks }: { task: IslandFocusTask | null; tasks: IslandFocusTask[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const needle = query.trim().toLowerCase();
  const results = [NO_TASK, ...tasks].filter((t) => t.title.toLowerCase().includes(needle)).slice(0, 50);

  const pick = (t: IslandFocusTask | undefined) => {
    if (!t) return;
    send({ type: "pomodoro-task", task: t === NO_TASK ? null : t });
    inputRef.current?.blur();
  };

  return (
    <div className="relative w-40">
      <input
        ref={inputRef}
        role="combobox"
        aria-label="Task this focus counts toward"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
        value={open ? query : (task?.title ?? "")}
        placeholder={(open && task?.title) || "Search tasks"}
        onFocus={() => {
          setQuery("");
          setActive(0);
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActive((i) => Math.max(0, Math.min(results.length - 1, i + step)));
          } else if (e.key === "Enter") {
            pick(results[active]);
          } else if (e.key === "Escape") {
            e.stopPropagation();
            e.currentTarget.blur();
          }
        }}
        className="h-8 w-full min-w-0 truncate rounded-lg bg-white/10 px-3 text-center text-xs text-white outline-none placeholder:text-white/50 focus-visible:ring-2 focus-visible:ring-white/70"
      />
      <div data-open={open} className="island-drop absolute left-1/2 top-full z-20 mt-1 w-64 -translate-x-1/2">
        <div>
          <ul id={listId} role="listbox" className="max-h-28 overflow-y-auto rounded-lg border border-white/10 bg-[rgb(20,20,28)] p-1 text-xs">
            {results.map((t, i) => (
              <li
                key={t.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={t.id === (task?.id ?? NO_TASK.id)}
                onPointerDown={(e) => e.preventDefault()}
                onPointerEnter={() => setActive(i)}
                onClick={() => pick(t)}
                className={cn("cursor-pointer truncate rounded-md px-2 py-1.5", i === active ? "bg-white/15 text-white" : "text-white/75")}
              >
                {t.title}
              </li>
            ))}
            {results.length === 0 && <li className="px-2 py-1.5 text-white/50">No matching task</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function FocusTab() {
  const { snapshot } = useIslandData();
  if (!snapshot)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3" role="status" aria-label="Loading focus timer">
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-12 w-40" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-8 w-48" />
      </div>
    );

  const { pomodoro, tasks } = snapshot;
  const options = pomodoro.task && !tasks.some((t) => t.id === pomodoro.task?.id) ? [pomodoro.task, ...tasks] : tasks;

  return (
    <div className="flex h-full min-w-0 flex-col items-center justify-center gap-3 text-white">
      <div key={pomodoro.phase} className="island-enter text-[11px] uppercase tracking-wide text-white/60">
        {pomodoro.phase === "focus" ? "Focus" : "Break"}
      </div>
      <Clock remaining={pomodoro.remaining} running={pomodoro.running} />
      <TaskPicker task={pomodoro.task} tasks={options} />
      <div className="flex gap-2">
        <IconButton label={pomodoro.running ? "Pause" : "Start"} onClick={() => send({ type: "pomodoro", op: pomodoro.running ? "pause" : "start" })}>
          {pomodoro.running ? <Pause aria-hidden /> : <Play aria-hidden />}
        </IconButton>
        <IconButton label="Reset" onClick={() => send({ type: "pomodoro", op: "reset" })}>
          <RotateCcw aria-hidden />
        </IconButton>
        <IconButton label="Skip" onClick={() => send({ type: "pomodoro", op: "skip" })}>
          <SkipForward aria-hidden />
        </IconButton>
      </div>
    </div>
  );
}
