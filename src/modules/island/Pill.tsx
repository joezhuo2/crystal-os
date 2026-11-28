import { useEffect, useRef, useState } from "react";
import { formatClock } from "@/lib/pomodoro";
import { useIslandData, type IslandData } from "./data";
import { PINNED_TICKER_KEY, QUOTE_RANGE_KEY, useQuote, useStored } from "./hooks";
import { diffMoments } from "./momentsWatch";
import { pushMoments } from "./moments";
import { Orb } from "./Orb";
import { Rings } from "./Rings";
import { useIslandSettings } from "./settings";
import { STATUS_COLOR, mostUrgentSession } from "./status";
import type { QuoteRange } from "./types";

const MOMENT_MS = 4000;

function useLiveMoment(): string | null {
  const data = useIslandData();
  const prev = useRef<IslandData | null>(null);
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<number>();

  useEffect(() => {
    const ready = data.stats !== null || data.claude !== null || data.snapshot !== null;
    const moments = diffMoments(prev.current, data);
    if (ready) prev.current = data;
    if (moments.length === 0) return;
    pushMoments(moments);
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
  const quote = useQuote(symbol, range);
  if (!symbol || !quote) return null;
  const up = quote.changePct >= 0;
  return (
    <span
      className={`text-xs font-medium tabular-nums ${up ? "text-emerald-400" : "text-red-400"}`}
      aria-label={`${symbol} ${up ? "up" : "down"} ${Math.abs(quote.changePct).toFixed(2)} percent`}
    >
      {symbol} {up ? "+" : ""}
      {quote.changePct.toFixed(2)}%
    </span>
  );
}

export function Pill() {
  const { stats, claude, snapshot } = useIslandData();
  const [{ pill: show }] = useIslandSettings();
  const liveMoment = useLiveMoment();
  const moment = show.moments ? liveMoment : null;
  const sessions = claude?.sessions ?? [];
  const live = mostUrgentSession(sessions.filter((s) => s.status !== "done"));
  const waiting = sessions.filter((s) => s.status === "approval").length;
  const pomodoro = snapshot?.pomodoro;
  const amber = STATUS_COLOR.approval;

  return (
    <div
      className="flex h-8 items-center gap-2 rounded-full border px-3 text-white"
      style={
        waiting > 0 && show.orb
          ? { borderColor: amber, boxShadow: `0 0 10px ${amber}88` }
          : { borderColor: "rgba(255,255,255,0.12)" }
      }
      aria-label={waiting > 0 && show.orb ? `Claude needs you: ${waiting} waiting` : undefined}
    >
      <Rings stats={stats} show={show} />
      {moment ? (
        <span className="min-w-0 flex-1 truncate text-xs font-medium" role="status">
          {moment}
        </span>
      ) : (
        <>
          {show.timer && pomodoro?.running && (
            <span className="text-xs font-medium tabular-nums" aria-label={`Focus timer ${formatClock(pomodoro.remaining)}`}>
              {formatClock(pomodoro.remaining)}
            </span>
          )}
          <span className="ml-auto" />
          {show.ticker && <Ticker />}
        </>
      )}
      {show.orb && live && (
        <span className="relative flex shrink-0 items-center">
          <Orb status={live.status} subagents={live.agents.length} />
          {waiting > 1 && (
            <span
              className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-black"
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
