import { useEffect, useState } from "react";
import { Copy, FolderOpen, X } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";
import { converterApi } from "./api";
import { fileLabel, timeLeft } from "./format";
import { ProgressCheck } from "./ProgressCheck";
import { useNow } from "./useConverter";
import type { ConverterState } from "./types";

const DONE_DELAY_MS = 1500;
const BUTTON = "h-6 w-6 shrink-0 rounded-full border-0 bg-white/10 text-white hover:bg-white/20 hover:text-white [&>svg]:size-3";

const quietly = (job: Promise<unknown>) => void job.catch(() => undefined);

export function PillConverter({ state, held }: { state: ConverterState; held: boolean }) {
  const done = state.phase === "done";
  const failed = state.phase === "failed";
  const job = state.phase === "running" ? state.job : null;
  const now = useNow(job !== null);
  const [delay, setDelay] = useState<number | null>(null);

  useEffect(() => {
    if (!done) return setDelay(null);
    let alive = true;
    converterApi
      .config()
      .then(
        (config) => config.close_delay_ms,
        () => DONE_DELAY_MS,
      )
      .then((ms) => alive && setDelay(ms));
    return () => {
      alive = false;
    };
  }, [done]);

  useEffect(() => {
    if (!done || held || delay === null) return;
    const id = window.setTimeout(() => quietly(converterApi.dismiss()), delay);
    return () => window.clearTimeout(id);
  }, [done, held, delay]);

  if (state.phase === "idle") return null;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const result = state.result;
  const left = job ? timeLeft(job.started_at, job.fraction, now) : null;
  const ended = done || failed;
  const text = failed ? (result?.error ?? result?.message) : result?.message;

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 text-xs font-medium">
      <ProgressCheck fraction={job?.fraction ?? null} done={done} failed={failed} still={still} size={18} />
      {ended ? (
        <>
          <span key="ended" role="status" title={text} className={cn("min-w-0 flex-1 truncate", !still && "island-enter", failed && "text-red-300")}>
            {text}
          </span>
          {done && result && result.outputs.length > 0 && (
            <>
              <IconButton icon={FolderOpen} label="Show in folder" variant="ghost" className={BUTTON} onClick={() => quietly(converterApi.reveal(result.outputs[0]))} />
              <IconButton icon={Copy} label="Copy" hint="Copies the files" variant="ghost" className={BUTTON} onClick={() => quietly(converterApi.copy(result.outputs))} />
            </>
          )}
          {failed && <IconButton icon={X} label="Dismiss" variant="ghost" className={BUTTON} onClick={() => quietly(converterApi.dismiss())} />}
        </>
      ) : (
        job && (
          <>
            {job.fraction !== null && <AnimatedNumber value={job.fraction * 100} format={(v) => `${Math.round(v)}%`} className="tabular-nums" />}
            <span className="flex min-w-0 flex-1 items-center gap-1" title={`${job.name} to ${job.target}`}>
              <span className="min-w-0 truncate">{fileLabel(job.name)}</span>
              <span className="text-white/45" aria-label="to">
                →
              </span>
              <span className="shrink-0 text-white/70">{job.target}</span>
            </span>
            {left && <span className="shrink-0 tabular-nums text-white/60">{left}</span>}
            {state.waiting > 0 && <span className="shrink-0 text-white/60">+{state.waiting}</span>}
          </>
        )
      )}
    </div>
  );
}
