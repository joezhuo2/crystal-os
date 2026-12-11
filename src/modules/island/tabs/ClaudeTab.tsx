import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { islandApi } from "../api";
import { useIslandData } from "../data";
import { GlassTip } from "@/components/ui/glass-tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { contextLevel, counted, formatPercent, pageOf, sessionTimesLine } from "../format";
import { LEVEL_RED, LEVEL_YELLOW } from "../levels";
import { ClaudeControls } from "../ClaudeControls";
import { openClaudeChat, openOnCardClick } from "../claudeActions";
import { Orb } from "../Orb";
import { useIslandSettings } from "../settings";
import { mostUrgentSession } from "../status";
import { toolIcon } from "../toolIcon";
import type { IslandSession } from "../types";

function HooksInstall() {
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const install = () => {
    setBusy(true);
    islandApi
      .claudeHooks(true)
      .then(
        () => setResult({ ok: true, text: "Hooks installed. Sessions appear as Claude Code runs." }),
        (e) => setResult({ ok: false, text: String(e) }),
      )
      .finally(() => setBusy(false));
  };
  return (
    <div className="space-y-2 rounded-lg bg-white/5 p-3 text-xs">
      <p className="text-white/70">Session tracking needs Claude Code hooks. Installing them edits your Claude Code settings.</p>
      <Button size="sm" className="h-7 px-3 text-xs" onClick={install} disabled={busy}>
        Install hooks
      </Button>
      {result && (
        <p role="status" className={cn("island-enter", result.ok ? "text-green-300" : "text-red-300")}>
          {result.text}
        </p>
      )}
    </div>
  );
}

function SoundToggle() {
  const [settings, setSettings] = useIslandSettings();
  const on = settings.sounds.enabled;
  const label = on ? "Mute Claude sounds" : "Unmute Claude sounds";
  const Icon = on ? Volume2 : VolumeX;
  return (
    <GlassTip label={label} side="bottom">
      <button
        type="button"
        aria-label={label}
        onClick={() => setSettings({ ...settings, sounds: { ...settings.sounds, enabled: !on } })}
        className={cn(
          "inline-flex size-6 shrink-0 items-center justify-center rounded-md outline-none transition-colors hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/70",
          on ? "text-white/70 hover:text-white" : "text-white/60",
        )}
      >
        <Icon className="size-3.5" aria-hidden />
      </button>
    </GlassTip>
  );
}

function SessionCard({ session: s }: { session: IslandSession }) {
  const busy = s.status === "working" || s.status === "thinking";
  const ToolIcon = s.tool ? toolIcon(s.tool) : null;
  const heading = s.title ? `${s.project} · ${s.title}` : s.project;
  return (
    <div
      data-drop-zone
      onClick={openOnCardClick(s)}
      className={cn(
        "island-enter min-w-0 cursor-pointer space-y-1.5 rounded-xl p-3 text-xs transition-colors duration-200",
        s.status === "approval" ? "bg-amber-400/15" : "bg-white/5 hover:bg-white/[0.08]",
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <GlassTip label="Open chat" side="bottom">
          <button
            type="button"
            aria-label={`Open the ${s.project} chat`}
            onClick={() => openClaudeChat(s)}
            className="inline-flex shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <Orb status={s.status} subagents={s.agents.length} />
          </button>
        </GlassTip>
        <GlassTip label={heading} side="bottom">
          <div className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{heading}</div>
        </GlassTip>
        <SoundToggle />
      </div>
      {s.status === "approval" && <p className="island-enter font-medium text-amber-300">Claude needs you</p>}
      {s.status === "error" && s.error && <p className="island-enter line-clamp-2 break-words text-red-300">{s.error}</p>}
      <div className="flex min-w-0 gap-1.5">
        {ToolIcon && (
          <GlassTip label={s.tool}>
            <span
              role="img"
              aria-label={`Tool: ${s.tool}`}
              tabIndex={0}
              className="mt-0.5 inline-flex shrink-0 rounded text-white/70 outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              <ToolIcon className="h-3.5 w-3.5" aria-hidden />
            </span>
          </GlassTip>
        )}
        <p className={cn("line-clamp-3 min-h-[2lh] min-w-0 flex-1 break-words text-white/70", busy && "island-ripple")}>
          {s.activity || (s.status === "done" ? "Finished" : "Waiting for activity")}
        </p>
      </div>
      {s.agents.length > 0 && (
        <ul className="space-y-0.5 text-[11px]">
          {s.agents.map((a) => (
            <li key={a.id} className="island-enter flex min-w-0 gap-2">
              <span className="shrink-0 text-white/90">{a.name}</span>
              <GlassTip label={a.task || a.name}>
                <span className="min-w-0 flex-1 truncate text-white/60">{a.task}</span>
              </GlassTip>
              <span className="shrink-0 text-white/50">{a.state}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex min-w-0 items-baseline gap-3 text-[11px] text-white/60">
        <span className="min-w-0 flex-1 truncate">
          {sessionTimesLine(s, Date.now())} · <AnimatedNumber value={s.toolCount} format={counted("tool")} /> ·{" "}
          <AnimatedNumber value={s.filesEdited.length} format={counted("file")} />
        </span>
        {s.contextPct !== null && (
          <AnimatedNumber
            value={s.contextPct}
            format={(value) => `${formatPercent(value)} ctx`}
            className="shrink-0 text-white/80 transition-colors duration-200"
            style={{ color: { normal: undefined, warning: LEVEL_YELLOW, critical: LEVEL_RED }[contextLevel(s.contextPct)] }}
          />
        )}
      </div>
      <ClaudeControls session={s} />
    </div>
  );
}

export function ClaudeTab() {
  const { claude } = useIslandData();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [twoFit, setTwoFit] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => setTwoFit(true), [claude]);
  useLayoutEffect(() => {
    const scroller = rootRef.current?.closest('[role="tabpanel"]');
    if (twoFit && scroller && scroller.scrollHeight > scroller.clientHeight + 1) setTwoFit(false);
  }, [twoFit, claude]);

  if (!claude)
    return (
      <div className="space-y-2 rounded-xl bg-white/5 p-3" role="status" aria-label="Loading Claude sessions">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-3/4" />
        <Skeleton className="h-3 w-56" />
      </div>
    );

  const sessions = claude.sessions;
  const found = sessions.findIndex((s) => s.id === selectedId);
  const urgent = mostUrgentSession(sessions);
  const index = found >= 0 ? found : urgent ? sessions.indexOf(urgent) : -1;
  const { page, pages, shown } = pageOf(sessions, index, twoFit ? 2 : 1);

  const move = (delta: number) => {
    if (pages === 0) return;
    setSelectedId(sessions[((page + delta + pages) % pages) * (twoFit ? 2 : 1)].id);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === "ArrowLeft") move(-1);
    else if (e.key === "ArrowRight") move(1);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={rootRef} className="min-w-0 space-y-2 p-1 outline-none" tabIndex={0} onKeyDown={onKeyDown} aria-label="Claude sessions">
      {claude.error && <p className="break-words text-xs text-red-300">{claude.error}</p>}
      {!claude.hooksInstalled && <HooksInstall />}
      {shown.length > 0 ? (
        <>
          {shown.map((session) => (
            <SessionCard key={session.id} session={session} />
          ))}
          <div className="flex items-center justify-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              aria-label="Previous sessions"
              disabled={pages < 2}
              onClick={() => move(-1)}
            >
              <ChevronLeft />
            </Button>
            <span className="text-[11px] tabular-nums text-white/60" aria-live="polite">
              {page + 1} / {pages}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              aria-label="Next sessions"
              disabled={pages < 2}
              onClick={() => move(1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </>
      ) : (
        <div className="flex items-center justify-center gap-2 p-3 text-xs text-white/60">
          No Claude Code sessions running.
          <SoundToggle />
        </div>
      )}
    </div>
  );
}
