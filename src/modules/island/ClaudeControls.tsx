import { useEffect, useState, type FormEvent } from "react";
import { Check, Clock, Paperclip, SendHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { islandApi } from "./api";
import { toggleAnswer } from "./claudeActions";
import { useFileDrop, withPaths } from "./fileDrop";
import type { IslandPending, IslandSession } from "./types";

function Decision({ pending, onError }: { pending: IslandPending; onError: (text: string | null) => void }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const decide = (allow: boolean, withAnswers?: Record<string, string>) => {
    setBusy(true);
    onError(null);
    islandApi
      .claudeDecide(pending.id, allow, withAnswers)
      .catch((e) => onError(String(e)))
      .finally(() => setBusy(false));
  };

  if (pending.kind === "permission")
    return (
      <div className="island-enter space-y-1.5">
        <p className="min-w-0 break-words text-white/80">
          Allow <span className="font-medium text-white">{pending.tool}</span>
          {pending.detail && <span className="mt-0.5 block line-clamp-3 font-mono text-[11px] text-white/60">{pending.detail}</span>}
        </p>
        <div className="flex gap-1.5">
          <Button size="sm" className="h-7 flex-1 px-3 text-xs" disabled={busy} onClick={() => decide(true)}>
            Allow
          </Button>
          <Button size="sm" variant="outline" className="h-7 flex-1 px-3 text-xs" disabled={busy} onClick={() => decide(false)}>
            Deny
          </Button>
        </div>
      </div>
    );

  const complete = pending.questions.every((q) => answers[q.question]);
  return (
    <div className="island-enter space-y-2">
      {pending.questions.map((q) => (
        <fieldset key={q.question} className="min-w-0 space-y-1">
          <legend className="break-words text-white/80">{q.question}</legend>
          <div className="flex flex-wrap gap-1">
            {q.options.map((label) => {
              const on = (answers[q.question] ?? "").split(", ").includes(label);
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setAnswers((a) => {
                      const { [q.question]: current, ...rest } = a;
                      const next = toggleAnswer(current, label, q.multiSelect);
                      return next ? { ...rest, [q.question]: next } : rest;
                    })
                  }
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/70",
                    on ? "bg-white text-black" : "bg-white/10 text-white/80 hover:bg-white/20",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <Button size="sm" className="h-7 w-full px-3 text-xs" disabled={busy || !complete} onClick={() => decide(true, answers)}>
        Send answers
      </Button>
    </div>
  );
}

export function ClaudeControls({ session }: { session: IslandSession }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<{ text: string; at: number } | null>(null);
  const [flash, setFlash] = useState(false);
  const drop = useFileDrop<HTMLDivElement>((paths) => setDraft((current) => withPaths(current, paths)));

  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(false), 1500);
    return () => window.clearTimeout(id);
  }, [flash]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setError(null);
    islandApi.claudeSend(session.id, text).then(
      () => {
        setDraft("");
        setLast({ text, at: Date.now() });
        setFlash(true);
      },
      (err) => setError(String(err)),
    );
  };

  // A poll already in flight when the message was queued can still miss it, so it counts as waiting for one poll.
  const delivered = last && !session.queued.includes(last.text) && Date.now() - last.at > 2000 ? last.text : null;

  return (
    <div ref={drop.ref} className="min-w-0 space-y-1.5">
      {session.pending && <Decision key={session.pending.id} pending={session.pending} onError={setError} />}
      {drop.state !== "idle" && (
        <p
          className={cn(
            "island-enter flex items-center justify-center gap-1.5 rounded-md border border-dashed px-2 py-1.5 text-[11px] transition-colors",
            drop.state === "over" ? "border-white/70 bg-white/10 text-white" : "border-white/25 text-white/60",
          )}
        >
          <Paperclip className="size-3" aria-hidden />
          Drop files here to add their paths
        </p>
      )}
      <form onSubmit={send} className="flex gap-1.5">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={4000}
          title="Drop files on this card to add their paths"
          aria-label={`Message Claude in ${session.project}`}
          placeholder="Message Claude…"
          className="h-7 bg-white/5 px-2 text-xs md:text-xs"
        />
        <Button
          type="submit"
          size="icon"
          variant="outline"
          className="h-7 w-7 shrink-0"
          aria-label={flash ? "Message sent" : "Send message"}
          disabled={!draft.trim() && !flash}
        >
          {flash ? <Check key="sent" className="island-enter size-3.5 text-primary" aria-hidden /> : <SendHorizontal key="send" className="size-3.5" aria-hidden />}
        </Button>
      </form>
      {session.queued.length > 0 && (
        <div className="island-enter space-y-0.5 text-[11px] text-white/60" role="status">
          <p className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate">Waiting for Claude's next step</span>
            <button
              type="button"
              onClick={() => {
                setLast(null);
                islandApi.claudeUnqueue(session.id).catch(() => undefined);
              }}
              className="shrink-0 rounded px-1 text-white/70 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
            >
              Clear
            </button>
          </p>
          <ul className="space-y-0.5">
            {session.queued.map((text, i) => (
              <li key={i} className="island-enter flex min-w-0 items-center gap-1.5 text-white/75">
                <Clock className="size-3 shrink-0 text-white/50" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {delivered && (
        <p key={delivered} className="island-enter flex min-w-0 items-center gap-1.5 text-[11px] text-white/60" role="status">
          <Check className="size-3 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1 truncate">Sent to Claude: {delivered}</span>
        </p>
      )}
      {error && (
        <p role="alert" className="island-enter break-words text-[11px] text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
