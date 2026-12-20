import { useEffect, useRef, useState } from "react";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { formatClock } from "@/lib/pomodoro";
import { useIslandData, type IslandData } from "./data";
import { formatSignedPercent } from "./format";
import { PINNED_TICKER_KEY, QUOTE_RANGE_KEY, useQuote, useStored } from "./hooks";
import { diffMoments } from "./momentsWatch";
import { pushMoments } from "./moments";
import { openClaudeChat } from "./claudeActions";
import { Orb } from "./Orb";
import { Rings } from "./Rings";
import { useIslandSettings } from "./settings";
import { PillConverter } from "./converter/PillConverter";
import type { ConverterState } from "./converter/types";
import { claudeSoundFor, playClaudeSound } from "./sounds";
import { STATUS_COLOR, mostUrgentSession } from "./status";
import type { QuoteRange } from "./types";

const MOMENT_MS = 4000;

function useLiveMoment(): string | null {
  const data = useIslandData();
  const [{ sounds }] = useIslandSettings();
  const soundsRef = useRef(sounds);
  soundsRef.current = sounds;
  const prev = useRef<IslandData | null>(null);
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<number>();

  useEffect(() => {
    const ready = data.stats !== null || data.claude !== null || data.snapshot !== null;
    const moments = diffMoments(prev.current, data);
    if (ready) prev.current = data;
    if (moments.length === 0) return;
    pushMoments(moments);
    const sound = moments.map((m) => claudeSoundFor(m.kind)).find((s) => s !== null && soundsRef.current.enabled && soundsRef.current[s]);
    if (sound) playClaudeSound(sound);
    setText(moments[moments.length - 1].text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setText(null), MOMENT_MS);
  }, [data]);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  return text;
}

function Ticker() {
  const [symbol] = useStored<string | null>(PINNED_TICKER_KEY, null);
  const [range] = useStored<QuoteRange>(QUOTE_RANGE_KEY, "1d");
  const { quote, stale } = useQuote(symbol, range);
  if (!symbol || !quote) return null;
  const up = quote.changePct >= 0;
  return (
    <AnimatedNumber
      value={quote.changePct}
      format={formatSignedPercent}
      className={`text-xs font-medium transition-[color,opacity] duration-200 ${up ? "text-emerald-400" : "text-red-400"} ${stale ? "opacity-50" : ""}`}
      aria-label={`${symbol} ${up ? "up" : "down"} ${Math.abs(quote.changePct).toFixed(2)} percent`}
    />
  );
}

export function Pill({ converter, held }: { converter: ConverterState; held: boolean }) {
  const { stats, claude, snapshot } = useIslandData();
  const [{ pill: show }] = useIslandSettings();
  const liveMoment = useLiveMoment();
  const moment = show.moments ? liveMoment : null;
  const sessions = claude?.sessions ?? [];
  const live = mostUrgentSession(sessions.filter((s) => s.status !== "done"));
  const waiting = sessions.filter((s) => s.status === "approval").length;
  const pomodoro = snapshot?.pomodoro;
  const amber = STATUS_COLOR.approval;
  const timerShown =
    show.timer &&
    pomodoro !== undefined &&
    (pomodoro.running || pomodoro.remaining < (pomodoro.phase === "focus" ? pomodoro.workDuration : pomodoro.breakDuration));

  const needsYou = waiting > 0 && show.orb;
  const converting = show.converter && converter.phase !== "idle";

  return (
    <div className="flex h-8 items-center gap-2 rounded-full px-3 text-white">
      <Rings stats={stats} show={show} />
      {converting ? (
        <PillConverter state={converter} held={held} />
      ) : moment ? (
        <span key={moment} className="island-enter min-w-0 flex-1 truncate text-xs font-medium" role="status">
          {moment}
        </span>
      ) : (
        <>
          {timerShown && (
            <span
              className={`island-enter text-xs font-medium tabular-nums transition-colors duration-200 ${pomodoro.running ? "" : "text-white/50"}`}
              aria-label={`Focus timer ${formatClock(pomodoro.remaining)}${pomodoro.running ? "" : ", paused"}`}
            >
              {formatClock(pomodoro.remaining)}
            </span>
          )}
          <span className="ml-auto" />
          {show.ticker && <Ticker />}
        </>
      )}
      {show.orb && live && (
        <span
          role={needsYou ? "group" : undefined}
          aria-label={needsYou ? `Claude needs you: ${waiting} waiting` : undefined}
          className="island-enter relative -mr-1 flex shrink-0 items-center rounded-full px-1 py-0.5 transition-colors duration-200"
          style={needsYou ? { backgroundColor: `${amber}33` } : undefined}
        >
          <button
            type="button"
            aria-label={`Open the ${live.project} chat`}
            onClick={() => openClaudeChat(live)}
            className="inline-flex rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <Orb status={live.status} subagents={live.agents.length} />
          </button>
          {needsYou && (
            <span
              className="island-enter absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-black"
              style={{ background: amber }}
              aria-hidden="true"
            >
              {waiting}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
