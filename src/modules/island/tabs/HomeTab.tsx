import { useEffect, useState } from "react";
import { CalendarClock, ListChecks, Timer } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { GlassTip } from "@/components/ui/glass-tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { isInstalled, useInstalledModules } from "@/lib/installedModules";
import { navLayout, useNavSettings } from "@/lib/navSettings";
import { formatClock } from "@/lib/pomodoro";
import { cn } from "@/lib/utils";
import { moduleById } from "@/modules/registry";
import { islandApi } from "../api";
import { useIslandData } from "../data";
import { formatSignedPercent } from "../format";
import { ISLAND_TAB_KEY, PINNED_TICKER_KEY, QUOTE_RANGE_KEY, useQuote, useStored } from "../hooks";
import { useMoments } from "../moments";
import { ClaudeControls } from "../ClaudeControls";
import { Orb } from "../Orb";
import { mostUrgentSession, STATUS_COLOR } from "../status";
import type { IslandTab, IslandUpcoming, QuoteRange } from "../types";
import { WarningIcon } from "../WarningIcon";

const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

function span(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

function countdown(iso: string, now: number): string {
  const minutes = Math.ceil((Date.parse(iso) - now) / 60000);
  return minutes <= 0 ? "now" : `in ${span(minutes)}`;
}

function ago(at: number, now: number): string {
  const minutes = Math.floor((now - at) / 60000);
  return minutes < 1 ? "just now" : `${span(minutes)} ago`;
}

function Next({ item, now }: { item: IslandUpcoming; now: number }) {
  const Icon = item.kind === "event" ? CalendarClock : ListChecks;
  return (
    <div className="island-enter rounded-lg bg-white/5 p-2.5">
      <div className="flex items-center justify-between gap-2 text-[11px] text-white/60">
        <span className="flex items-center gap-1">
          <Icon className="h-3 w-3" aria-hidden />
          {item.kind === "event" ? "Next event" : "Next task"}
        </span>
        <span className="font-medium text-white/90">{countdown(item.at, now)}</span>
      </div>
      <div className="mt-1 truncate text-sm font-medium text-white">{item.title}</div>
      <div className="truncate text-[11px] text-white/60">
        {clock(item.at)}
        {item.end ? ` - ${clock(item.end)}` : ""}
        {item.detail ? ` · ${item.detail}` : ""}
      </div>
    </div>
  );
}

const CARD = "w-full text-left outline-none transition-colors hover:brightness-125 focus-visible:ring-2 focus-visible:ring-white/70";

function Ticker({ onOpen }: { onOpen: () => void }) {
  const [symbol] = useStored<string | null>(PINNED_TICKER_KEY, null);
  const [range] = useStored<QuoteRange>(QUOTE_RANGE_KEY, "1d");
  const { quote, stale } = useQuote(symbol, range);
  if (!symbol) return null;
  const up = (quote?.changePct ?? 0) >= 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${symbol}, open Stocks`}
      className={cn(CARD, "island-enter flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5 text-xs")}
    >
      <span className="font-medium text-white">{symbol}</span>
      {quote ? (
        <AnimatedNumber
          value={quote.changePct}
          format={formatSignedPercent}
          className={cn("transition-[color,opacity] duration-200", up ? "text-emerald-400" : "text-red-400", stale && "opacity-50")}
        />
      ) : (
        <Skeleton className="h-3 w-12" />
      )}
    </button>
  );
}

function Packages() {
  const nav = useNavSettings();
  useInstalledModules();
  const { top, bottom } = navLayout(nav, isInstalled);
  return (
    <nav aria-label="Open in Crystal OS" className="flex max-h-[56px] flex-wrap gap-1 overflow-hidden p-0.5">
      {[...top, ...bottom].map((id) => {
        const { label, icon: Icon } = moduleById[id];
        return (
          <GlassTip key={id} label={label} side="bottom">
            <button
              type="button"
              aria-label={`Open ${label}`}
              onClick={() => void islandApi.openTab(id).catch(() => undefined)}
              className="inline-flex h-6 min-w-5 max-w-7 flex-1 items-center justify-center rounded-md bg-white/5 text-white/70 outline-none transition-colors hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
            >
              <Icon className="size-3.5" aria-hidden />
            </button>
          </GlassTip>
        );
      })}
    </nav>
  );
}

export function HomeTab() {
  const { claude, warnings, snapshot } = useIslandData();
  const moments = useMoments();
  const [, setTab] = useStored<IslandTab>(ISLAND_TAB_KEY, "home");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const upcoming = (snapshot?.upcoming ?? []).filter((u) => Date.parse(u.end ?? u.at) > now);
  const [next, ...rest] = upcoming;
  const sessions = claude?.sessions ?? [];
  const urgent = mostUrgentSession(sessions);
  const needing = sessions.filter((s) => s.status === "approval").length;
  const pomodoro = snapshot?.pomodoro;

  return (
      <div className="min-w-0 space-y-2 p-1 text-xs text-white">
        <Packages />
        <div className="flex justify-end empty:hidden">
          <WarningIcon warnings={warnings} />
        </div>

        {next ? (
          <Next key={`${next.kind}-${next.id}`} item={next} now={now} />
        ) : (
          <div className="rounded-lg bg-white/5 p-3 text-center text-white/60">
            {snapshot ? (
              "Nothing coming up in the next 24 hours."
            ) : (
              <span className="flex flex-col gap-1.5" role="status" aria-label="Loading upcoming items">
                <Skeleton className="h-2.5 w-20" />
                <Skeleton className="h-3.5 w-48" />
                <Skeleton className="h-2.5 w-32" />
              </span>
            )}
          </div>
        )}

        {rest.length > 0 && (
          <ul className="space-y-0.5">
            {rest.map((item) => (
              <li key={`${item.kind}-${item.id}`} className="island-enter flex items-center gap-2 px-1 text-[11px]">
                <span className="w-14 shrink-0 text-white/50">{clock(item.at)}</span>
                <span className="min-w-0 flex-1 truncate">{item.title}</span>
                <span className="shrink-0 text-white/50">{countdown(item.at, now)}</span>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={() => setTab("claude")}
          className={cn(CARD, "flex items-center gap-2 rounded-lg px-2.5 py-1.5 duration-200")}
          style={
            needing > 0
              ? { backgroundColor: `${STATUS_COLOR.approval}1f`, color: STATUS_COLOR.approval }
              : { backgroundColor: "rgba(255,255,255,0.05)" }
          }
        >
          {urgent ? <Orb status={urgent.status} subagents={urgent.agents.length} /> : <span className="h-5 w-5" />}
          <span className="font-medium">
            {needing > 0 ? `${needing} ${needing === 1 ? "needs" : "need"} you` : `${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}`}
          </span>
          {needing > 0 && <span className="ml-auto opacity-80">{sessions.length} total</span>}
        </button>
        {urgent && urgent.status !== "done" && (
          <div className="island-enter rounded-lg bg-white/5 p-2">
            <ClaudeControls key={urgent.id} session={urgent} />
          </div>
        )}

        {pomodoro && (pomodoro.running || pomodoro.remaining < (pomodoro.phase === "focus" ? pomodoro.workDuration : pomodoro.breakDuration)) && (
          <button type="button" onClick={() => setTab("focus")} className={cn(CARD, "island-enter flex items-center gap-2 rounded px-1 text-[11px]")}>
            <Timer className="h-3 w-3 text-white/80" aria-hidden />
            <span>{pomodoro.phase === "focus" ? "Focus" : "Break"}</span>
            <span className="tabular-nums text-white/80">{formatClock(pomodoro.remaining)}</span>
            {pomodoro.task && <span className="min-w-0 truncate text-white/50">{pomodoro.task.title}</span>}
          </button>
        )}

        <Ticker onOpen={() => setTab("stocks")} />

        {moments.length > 0 && (
          <ul className="space-y-0.5">
            {moments.slice(0, 4).map((m) => (
              <li key={m.id} className="island-enter flex items-center justify-between gap-2 px-1 text-[11px]">
                <span className="min-w-0 truncate">{m.text}</span>
                <span className="shrink-0 text-white/50">{ago(m.at, now)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
  );
}
