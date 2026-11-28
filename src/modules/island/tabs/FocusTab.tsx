import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/pomodoro";
import { sendIslandAction } from "../api";
import { useIslandData } from "../data";
import { formatDuration } from "../format";
import type { IslandAction } from "../types";

type Op = Extract<IslandAction, { type: "pomodoro" }>["op"];

const send = (op: Op) => void sendIslandAction({ type: "pomodoro", op }).catch(() => undefined);

export function FocusTab() {
  const { snapshot } = useIslandData();
  if (!snapshot) return <div className="p-3 text-xs text-white/60">Loading focus timer...</div>;

  const { pomodoro, focusTodaySeconds, focusTodaySessions } = snapshot;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-white">
      <div className="text-[11px] uppercase tracking-wide text-white/60">{pomodoro.phase === "focus" ? "Focus" : "Break"}</div>
      <div className="text-5xl font-semibold tabular-nums" aria-live="off">
        {formatClock(pomodoro.remaining)}
      </div>
      <div className="h-4 max-w-full truncate px-4 text-xs text-white/60">{pomodoro.task?.title ?? ""}</div>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => send(pomodoro.running ? "pause" : "start")}>
          {pomodoro.running ? <Pause /> : <Play />}
          {pomodoro.running ? "Pause" : "Start"}
        </Button>
        <Button size="sm" variant="outline" onClick={() => send("reset")}>
          <RotateCcw />
          Reset
        </Button>
        <Button size="sm" variant="outline" onClick={() => send("skip")}>
          <SkipForward />
          Skip
        </Button>
      </div>
      <div className="text-xs text-white/60">
        Today: {formatDuration(focusTodaySeconds * 1000)} in {focusTodaySessions} {focusTodaySessions === 1 ? "session" : "sessions"}
      </div>
    </div>
  );
}
