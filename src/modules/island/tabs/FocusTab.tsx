import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatClock } from "@/lib/pomodoro";
import { sendIslandAction } from "../api";
import { useIslandData } from "../data";
import { formatDuration } from "../format";
import type { IslandAction } from "../types";

const NO_TASK = "none";
const BUTTON =
  "inline-flex h-8 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-medium text-white outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/70 [&_svg]:h-3.5 [&_svg]:w-3.5";

const send = (action: IslandAction) => void sendIslandAction(action).catch(() => undefined);

function Minutes({ seconds, disabled }: { seconds: number; disabled: boolean }) {
  const [draft, setDraft] = useState(String(Math.round(seconds / 60)));
  useEffect(() => setDraft(String(Math.round(seconds / 60))), [seconds]);
  const commit = () => {
    const minutes = Math.round(Number(draft));
    if (Number.isFinite(minutes) && minutes >= 1 && minutes <= 180) send({ type: "pomodoro-duration", seconds: minutes * 60 });
    else setDraft(String(Math.round(seconds / 60)));
  };
  return (
    <label className="flex items-center gap-1.5 text-xs text-white/60">
      <input
        type="number"
        min={1}
        max={180}
        value={draft}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        aria-label="Phase length in minutes"
        className="h-8 w-14 rounded-lg bg-white/10 px-2 text-center text-xs tabular-nums text-white outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-40"
      />
      min
    </label>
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

  const { pomodoro, focusTodaySeconds, focusTodaySessions, tasks } = snapshot;
  const duration = pomodoro.phase === "focus" ? pomodoro.workDuration : pomodoro.breakDuration;
  const options = pomodoro.task && !tasks.some((t) => t.id === pomodoro.task?.id) ? [pomodoro.task, ...tasks] : tasks;

  return (
    <div className="flex h-full min-w-0 flex-col items-center justify-center gap-3 text-white">
      <div className="text-[11px] uppercase tracking-wide text-white/60">{pomodoro.phase === "focus" ? "Focus" : "Break"}</div>
      <div className="text-5xl font-semibold tabular-nums" aria-live="off">
        {formatClock(pomodoro.remaining)}
      </div>
      <div className="flex w-full min-w-0 items-center justify-center gap-2 px-3">
        <Minutes seconds={duration} disabled={pomodoro.running} />
        <Select
          value={pomodoro.task?.id ?? NO_TASK}
          onValueChange={(id) => send({ type: "pomodoro-task", task: options.find((t) => t.id === id) ?? null })}
        >
          <SelectTrigger aria-label="Task this focus counts toward" className="h-8 min-w-0 flex-1 border-0 bg-white/10 text-xs">
            <SelectValue placeholder="No task" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_TASK}>No task</SelectItem>
            {options.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex gap-2">
        <button type="button" className={BUTTON} onClick={() => send({ type: "pomodoro", op: pomodoro.running ? "pause" : "start" })}>
          {pomodoro.running ? <Pause aria-hidden /> : <Play aria-hidden />}
          {pomodoro.running ? "Pause" : "Start"}
        </button>
        <button type="button" className={BUTTON} onClick={() => send({ type: "pomodoro", op: "reset" })}>
          <RotateCcw aria-hidden />
          Reset
        </button>
        <button type="button" className={BUTTON} onClick={() => send({ type: "pomodoro", op: "skip" })}>
          <SkipForward aria-hidden />
          Skip
        </button>
      </div>
      <div className="text-xs text-white/60">
        Today: {formatDuration(focusTodaySeconds * 1000)} in {focusTodaySessions} {focusTodaySessions === 1 ? "session" : "sessions"}
      </div>
    </div>
  );
}
