import { useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { islandApi } from "../api";
import { useIslandData } from "../data";
import { formatDuration, formatPercent } from "../format";
import { Orb } from "../Orb";
import { mostUrgentSession, STATUS_COLOR } from "../status";
import type { IslandSession } from "../types";

function HooksInstall() {
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const install = () => {
    setBusy(true);
    islandApi.claudeHooks(true).then(
      () => setResult({ ok: true, text: "Hooks installed. Sessions appear as Claude Code runs." }),
      (e) => setResult({ ok: false, text: String(e) }),
    ).finally(() => setBusy(false));
  };
  return (
    <div className="space-y-2 rounded-lg border border-white/10 bg-white/5 p-3 text-xs">
      <p className="text-white/70">Session tracking needs Claude Code hooks. Installing them edits your Claude Code settings.</p>
      <Button size="sm" className="h-7 px-3 text-xs" onClick={install} disabled={busy}>
        Install hooks
      </Button>
      {result && (
        <p role="status" className={result.ok ? "text-green-300" : "text-red-300"}>
          {result.text}
        </p>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-white/50">{label}</dt>
      <dd className="min-w-0 truncate text-right text-white/90">{children}</dd>
    </div>
  );
}

function SessionCard({ session: s }: { session: IslandSession }) {
  const color = STATUS_COLOR[s.status];
  const inStatus = Math.max(0, Date.now() - s.statusSince);
  return (
    <div
      className={cn(
        "space-y-2 rounded-lg border bg-white/5 p-3 text-xs",
        s.status === "approval" ? "border-amber-400" : "border-white/10",
      )}
    >
      <div className="flex items-center gap-2">
        <Orb status={s.status} subagents={s.agents.length} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-white">{s.project}</div>
          <div className="truncate text-white/60" title={s.title}>
            {s.title}
          </div>
        </div>
        <span className="font-medium capitalize" style={{ color }}>
          {s.status}
        </span>
      </div>
      {s.status === "approval" && <p className="font-medium text-amber-300">Claude needs you</p>}
      {s.status === "error" && s.error && <p className="break-words text-red-300">{s.error}</p>}
      <dl className="space-y-1">
        {s.activity && <Row label="Activity">{s.activity}</Row>}
        {s.tool && <Row label="Tool">{s.tool}</Row>}
        <Row label="In this status">{formatDuration(inStatus)}</Row>
        <Row label="Working / waiting">
          {formatDuration(s.workingMs)} / {formatDuration(s.waitingMs)}
        </Row>
        <Row label="Tool calls">{s.toolCount}</Row>
      </dl>
      {s.contextPct !== null && (
        <div className="space-y-1">
          <div className="flex justify-between text-white/50">
            <span>Context used</span>
            <span className="text-white/90">{formatPercent(s.contextPct)}</span>
          </div>
          <Progress value={s.contextPct} className="h-1.5" aria-label="Context used" />
        </div>
      )}
      {s.filesEdited.length > 0 && (
        <div>
          <div className="text-white/50">Recent edits</div>
          <ul className="space-y-0.5">
            {s.filesEdited.slice(-4).map((f) => (
              <li key={f} className="truncate text-white/80" title={f}>
                {f.split(/[\\/]/).pop()}
              </li>
            ))}
          </ul>
        </div>
      )}
      {s.agents.length > 0 && (
        <div>
          <div className="text-white/50">Subagents</div>
          <ul className="space-y-0.5">
            {s.agents.map((a) => (
              <li key={a.id} className="flex gap-2">
                <span className="shrink-0 text-white/90">{a.name}</span>
                <span className="min-w-0 flex-1 truncate text-white/60" title={a.task}>
                  {a.task}
                </span>
                <span className="shrink-0 text-white/50">{a.state}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ClaudeTab() {
  const { claude } = useIslandData();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!claude) return <p className="p-3 text-xs text-white/60">Loading Claude sessions...</p>;

  const sessions = claude.sessions;
  const found = sessions.findIndex((s) => s.id === selectedId);
  const urgent = mostUrgentSession(sessions);
  const index = found >= 0 ? found : urgent ? sessions.indexOf(urgent) : -1;
  const session = index >= 0 ? sessions[index] : null;

  const move = (delta: number) => {
    if (sessions.length === 0) return;
    setSelectedId(sessions[(index + delta + sessions.length) % sessions.length].id);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === "ArrowLeft") move(-1);
    else if (e.key === "ArrowRight") move(1);
    else return;
    e.preventDefault();
  };

  return (
    <ScrollArea className="h-full">
      <div className="space-y-2 p-2" tabIndex={0} onKeyDown={onKeyDown} aria-label="Claude sessions">
        {claude.error && <p className="text-xs text-red-300">{claude.error}</p>}
        {!claude.hooksInstalled && <HooksInstall />}
        {session ? (
          <>
            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Previous session"
                disabled={sessions.length < 2}
                onClick={() => move(-1)}
              >
                <ChevronLeft />
              </Button>
              <span className="text-xs text-white/60" aria-live="polite">
                {index + 1} / {sessions.length}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Next session"
                disabled={sessions.length < 2}
                onClick={() => move(1)}
              >
                <ChevronRight />
              </Button>
            </div>
            <SessionCard session={session} />
          </>
        ) : (
          <p className="p-3 text-center text-xs text-white/60">No Claude Code sessions running.</p>
        )}
      </div>
    </ScrollArea>
  );
}
