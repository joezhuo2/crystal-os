import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { m } from "framer-motion";
import {
  ArrowLeftRight,
  ClipboardPaste,
  Copy,
  Download,
  FileUp,
  FolderOpen,
  MousePointerClick,
  Play,
  RefreshCw,
  RotateCw,
  ScrollText,
  SlidersHorizontal,
  TriangleAlert,
  Undo2,
  X,
  ClipboardCopy,
  type LucideIcon,
} from "lucide-react";
import { GlideEffect } from "@/components/crystal/GlideEffect";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Button } from "@/components/ui/button";
import { GlassTip } from "@/components/ui/glass-tooltip";
import { IconButton } from "@/components/ui/icon-button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { converterApi } from "../converter/api";
import { composePreset, targetLabel, toggleChoice } from "../converter/compose";
import { fileLabel, timeLeft } from "../converter/format";
import { CategoryIcon, ChoiceIcon } from "../converter/icons";
import { ProgressCheck } from "../converter/ProgressCheck";
import { ConvertPanel, converterFiles, useConverter, useConverterFiles, useNow } from "../converter/useConverter";
import type { Choice, ConverterState, Inspection, Kind, ToolStatus } from "../converter/types";
import { fileName, useFileDrop } from "../fileDrop";

type Say = (notice: string | null) => void;

const ICON_BUTTON = "h-7 w-7 rounded-full border-0 bg-white/10 text-white hover:bg-white/20 hover:text-white [&>svg]:size-3.5";
const ROTATIONS = [90, 180, 270];
const KINDS: { id: Kind; label: string; Icon: LucideIcon }[] = [
  { id: "convert", label: "Convert", Icon: ArrowLeftRight },
  { id: "modify", label: "Edit", Icon: SlidersHorizontal },
];
const MAX_CHIPS = 3;

let ffmpegInstall: Promise<void> | null = null;

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));
const needsValue = (choice: Choice) => !choice.custom && choice.preset.rotate !== 0;
const rotated = (choice: Choice, deg: number): Choice => ({
  ...choice,
  id: `${choice.id}:${deg}`,
  preset: { ...choice.preset, rotate: deg, name: `Rotate ${deg}°` },
});

function SourceButtons({ say }: { say: Say }) {
  const load = (get: () => Promise<string[] | null>, empty?: string) =>
    get().then(
      (paths) => (paths?.length ? converterFiles.add(paths) : empty && say(empty)),
      (err) => say(errorText(err)),
    );
  return (
    <div className="flex items-center gap-1">
      <IconButton icon={FolderOpen} label="Browse" variant="ghost" className={ICON_BUTTON} onClick={() => void load(converterApi.browse)} />
      <IconButton
        icon={MousePointerClick}
        label="From Explorer selection"
        variant="ghost"
        className={ICON_BUTTON}
        onClick={() => void load(converterApi.importSelection, "Nothing selected in Explorer")}
      />
      <IconButton
        icon={ClipboardPaste}
        label="From clipboard"
        variant="ghost"
        className={ICON_BUTTON}
        onClick={() => void load(converterApi.importClipboard, "Nothing to convert on the clipboard")}
      />
    </div>
  );
}

function ToolNotice({ tool, onInstalled, say }: { tool: ToolStatus; onInstalled: () => void; say: Say }) {
  const [busy, setBusy] = useState(ffmpegInstall !== null);
  const follow = (job: Promise<void>) => {
    setBusy(true);
    job.then(onInstalled, (err) => say(errorText(err))).finally(() => setBusy(false));
  };
  useEffect(() => {
    if (ffmpegInstall) follow(ffmpegInstall);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const install = () => {
    ffmpegInstall = converterApi.installTool(tool.id).finally(() => {
      ffmpegInstall = null;
    });
    follow(ffmpegInstall);
  };
  return (
    <div role="status" className="island-enter flex items-center gap-2 rounded-lg bg-amber-400/10 px-2 py-1.5 text-[11px] text-amber-100">
      <TriangleAlert className="size-3.5 shrink-0 text-amber-300" aria-hidden />
      <span className="min-w-0 flex-1">
        {tool.name} is not installed. {tool.purpose} need it.
      </span>
      {tool.installable && (
        <GlassTip label={`Install ${tool.name}`} hint="Uses winget. It can take a few minutes.">
          <Button size="sm" variant="outline" className="h-6 shrink-0 gap-1 px-2 text-[11px]" disabled={busy} onClick={install}>
            {busy ? <RefreshCw className="size-3 motion-safe:animate-spin" aria-hidden /> : <Download className="size-3" aria-hidden />}
            {busy ? "Installing…" : "Install"}
          </Button>
        </GlassTip>
      )}
    </div>
  );
}

function JobPanel({ state, say }: { state: ConverterState; say: Say }) {
  const running = state.phase === "running" && state.job !== null;
  const now = useNow(running);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [wasRunning, setWasRunning] = useState(running);
  const [morph, setMorph] = useState(false);
  if (running !== wasRunning) {
    setWasRunning(running);
    setMorph(!running && state.phase === "done" && !still);
  }
  const act = (job: Promise<unknown>) => void job.catch((err) => say(errorText(err)));

  if (running) {
    const job = state.job!;
    const left = timeLeft(job.started_at, job.fraction, now);
    return (
      <section aria-label="Current job" className="island-enter space-y-1.5 rounded-xl bg-white/5 p-2">
        <div className="flex items-center gap-2">
          <ProgressCheck fraction={job.fraction} done={false} still={still} size={22} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium" title={job.name}>
              {job.name}
            </p>
            <p className="truncate text-[11px] text-white/60">
              to {job.target}
              {job.total > 1 && ` · file ${job.index + 1} of ${job.total}`}
            </p>
          </div>
          <IconButton icon={X} label="Cancel" variant="ghost" className={ICON_BUTTON} onClick={() => act(converterApi.cancel())} />
        </div>
        <Progress value={(job.fraction ?? 0) * 100} aria-label="Progress" className="h-1.5 bg-white/10" />
        <p className="flex items-center gap-2 text-[11px] tabular-nums text-white/60">
          {job.fraction !== null && <AnimatedNumber value={job.fraction * 100} format={(v) => `${Math.round(v)}%`} className="text-white" />}
          {left && <span>{left} left</span>}
          {job.speed !== null && <span>{job.speed.toFixed(1)}×</span>}
          {state.waiting > 0 && <span className="ml-auto">+{state.waiting} waiting</span>}
        </p>
      </section>
    );
  }

  const result = state.result;
  if (!result) return null;
  const failed = state.phase === "failed";
  return (
    <section aria-label="Last job" className="island-enter relative space-y-1 rounded-xl bg-white/5 p-2">
      {morph && <Progress value={100} aria-hidden className="convert-bar-out absolute inset-x-2 top-9 h-1.5 bg-white/10" onAnimationEnd={() => setMorph(false)} />}
      <div className="flex items-center gap-2">
        <ProgressCheck fraction={1} done={!failed} failed={failed} still={still} size={22} />
        <p role="status" className="min-w-0 flex-1 truncate font-medium" title={result.message}>
          {result.message}
        </p>
        {result.outputs.length > 0 && (
          <>
            <IconButton icon={FolderOpen} label="Show in folder" variant="ghost" className={ICON_BUTTON} onClick={() => act(converterApi.reveal(result.outputs[0]))} />
            <IconButton icon={Copy} label="Copy" hint="Copies the files" variant="ghost" className={ICON_BUTTON} onClick={() => act(converterApi.copy(result.outputs))} />
          </>
        )}
        {state.can_undo && (
          <IconButton icon={Undo2} label="Undo" hint="Moves the new files to the Recycle Bin" variant="ghost" className={ICON_BUTTON} onClick={() => act(converterApi.undo())} />
        )}
        <IconButton icon={X} label="Dismiss" variant="ghost" className={ICON_BUTTON} onClick={() => act(converterApi.dismiss())} />
      </div>
      {result.error && (
        <div className="flex items-center gap-1">
          <p className="min-w-0 flex-1 break-words text-[11px] text-red-300">{result.error}</p>
          <IconButton icon={ClipboardCopy} label="Copy error" variant="ghost" className={ICON_BUTTON} onClick={() => act(converterApi.copyError())} />
          <IconButton icon={ScrollText} label="Open log" variant="ghost" className={ICON_BUTTON} onClick={() => act(converterApi.openLog())} />
        </div>
      )}
    </section>
  );
}

function DropBox({ slim, state, say }: { slim: boolean; state: "idle" | "dragging" | "over"; say: Say }) {
  return (
    <div
      className={cn(
        "flex items-center justify-center gap-2 rounded-xl border border-dashed transition-colors",
        slim ? "px-3 py-1.5" : "min-h-[120px] flex-1 flex-col",
        state === "over" ? "border-white/70 bg-white/10 text-white" : state === "dragging" ? "border-white/45 text-white/80" : "border-white/20 text-white/60",
      )}
    >
      <FileUp className={cn(slim ? "size-4" : "size-6", state !== "idle" && "convert-bob")} aria-hidden />
      <p className={slim ? "flex-1 text-[11px]" : "text-xs"}>Drop files here</p>
      <SourceButtons say={say} />
    </div>
  );
}

function Recent({ state, say }: { state: ConverterState; say: Say }) {
  if (!state.recent.length && !state.can_undo) return null;
  const act = (job: Promise<unknown>) => void job.catch((err) => say(errorText(err)));
  return (
    <section aria-label="Recent" className="min-h-0 space-y-1">
      <div className="flex items-center justify-between text-[11px] text-white/60">
        <span>Recent</span>
        {state.can_undo && (
          <IconButton icon={Undo2} label="Undo" hint="Moves the last job's files to the Recycle Bin" variant="ghost" className={ICON_BUTTON} onClick={() => act(converterApi.undo())} />
        )}
      </div>
      <ul className="space-y-0.5">
        {state.recent.map((path) => (
          <li key={path}>
            <button
              type="button"
              title={path}
              aria-label={`Show ${fileName(path)} in folder`}
              onClick={() => act(converterApi.reveal(path))}
              className="flex w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-white/80 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
            >
              <FolderOpen className="size-3 shrink-0 text-white/50" aria-hidden />
              <span className="min-w-0 truncate">{fileLabel(path)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Tile({ choice, selected, hint, onPick, onPeek }: { choice: Choice; selected: boolean; hint?: string; onPick: () => void; onPeek: () => void }) {
  const blocked = choice.needs !== null;
  return (
    <GlassTip label={choice.preset.name} hint={choice.needs ?? hint}>
      <m.button
        type="button"
        aria-label={choice.preset.name}
        aria-pressed={selected}
        aria-disabled={blocked || undefined}
        whileHover={blocked ? undefined : "hover"}
        variants={{ hover: { y: -2 } }}
        onPointerEnter={onPeek}
        onFocus={onPeek}
        onClick={() => {
          if (!blocked) onPick();
        }}
        className={cn(
          "flex h-12 min-w-0 items-center justify-center rounded-lg px-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/70",
          blocked ? "cursor-not-allowed bg-white/5 text-white/35" : selected ? "bg-white text-black" : "bg-white/5 text-white/80 hover:bg-white/15 hover:text-white",
        )}
      >
        <ChoiceIcon choice={choice} />
      </m.button>
    </GlassTip>
  );
}

function Picker({ inspection, stale, say }: { inspection: Inspection; stale: boolean; say: Say }) {
  const { close } = useContext(ConvertPanel);
  const paths = useMemo(() => inspection.files.map((f) => f.path), [inspection]);
  const counts = { convert: 0, modify: 0 };
  inspection.choices.forEach((c) => counts[c.kind]++);
  const [kind, setKind] = useState<Kind>(counts.convert ? "convert" : "modify");
  const [selected, setSelected] = useState<Choice[]>([]);
  const [rotateFor, setRotateFor] = useState<string | null>(null);
  const [estimates, setEstimates] = useState<Record<string, string | null>>({});
  const [estimate, setEstimate] = useState<string | null>(null);
  const asked = useRef(new Set<string>());
  const media = inspection.category === "image" || inspection.category === "video" || inspection.category === "audio";
  const composed = useMemo(() => composePreset(selected, inspection.category ?? "any"), [selected, inspection.category]);
  const composedKey = JSON.stringify(composed);

  useEffect(() => {
    setSelected((list) => list.filter((c) => inspection.choices.some((n) => c.id === n.id || c.id.startsWith(`${n.id}:`))));
    setEstimates({});
    asked.current.clear();
    if (!inspection.choices.some((c) => c.kind === kind)) setKind(kind === "convert" ? "modify" : "convert");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inspection]);

  useEffect(() => {
    setEstimate(null);
    if (!composed || !media) return;
    let alive = true;
    converterApi.estimate(paths, composed).then((e) => alive && setEstimate(e), () => undefined);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composedKey, paths, media]);

  const peek = (choice: Choice) => {
    if (!media || choice.needs || asked.current.has(choice.id)) return;
    asked.current.add(choice.id);
    converterApi.estimate(paths, choice.preset).then(
      (e) => setEstimates((all) => ({ ...all, [choice.id]: e })),
      () => undefined,
    );
  };

  const pick = (choice: Choice) => {
    if (needsValue(choice)) return setRotateFor(rotateFor === choice.id ? null : choice.id);
    setRotateFor(null);
    setSelected((list) => toggleChoice(list, choice));
  };

  const start = () => {
    if (!composed || stale) return;
    converterApi.start(paths, composed).then(
      () => {
        setSelected([]);
        converterFiles.clear();
        close();
      },
      (err) => say(errorText(err)),
    );
  };

  const remove = (path: string) => converterFiles.replace(paths.filter((p) => p !== path));
  const rotateChoice = inspection.choices.find((c) => c.id === rotateFor);
  const shown = inspection.choices.filter((c) => c.kind === kind);
  const extra = inspection.files.length - MAX_CHIPS;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <ul aria-label="Files" className="flex min-w-0 flex-wrap items-center gap-1">
        {inspection.files.slice(0, MAX_CHIPS).map((f) => (
          <li key={f.path} title={f.path} className="island-enter flex min-w-0 max-w-[9rem] items-center gap-1 rounded-full bg-white/10 px-2 py-0.5">
            <CategoryIcon category={inspection.category} className="size-3 shrink-0 text-white/60" />
            <span className="min-w-0 truncate">{f.name}</span>
            <button
              type="button"
              aria-label={`Remove ${f.name}`}
              onClick={() => remove(f.path)}
              className="shrink-0 rounded-full outline-none hover:text-red-300 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3" aria-hidden />
            </button>
          </li>
        ))}
        {extra > 0 && <li className="rounded-full bg-white/10 px-2 py-0.5 text-white/70">+{extra}</li>}
        {inspection.skipped > 0 && (
          <li className="text-[11px] text-white/50">
            {inspection.skipped} of another type left out
          </li>
        )}
      </ul>

      <div className="flex items-center gap-2">
        <GlideEffect role="radiogroup" aria-label="What to do" className="island-glide flex gap-0.5 rounded-full bg-white/5 p-0.5">
          {KINDS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={kind === id}
              data-active={kind === id}
              disabled={!counts[id]}
              onClick={() => setKind(id)}
              className={cn(
                "flex h-6 items-center gap-1 rounded-full px-2.5 text-[11px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-35",
                kind === id ? "text-white" : "text-white/55 enabled:hover:text-white",
              )}
            >
              <Icon className="size-3" aria-hidden />
              {label}
            </button>
          ))}
        </GlideEffect>
        <span className="ml-auto" />
        <SourceButtons say={say} />
        <IconButton icon={X} label="Clear files" variant="ghost" className={ICON_BUTTON} onClick={() => converterFiles.clear()} />
      </div>

      <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-6 gap-1 overflow-y-auto p-0.5">
        {shown.map((choice) => (
          <Tile
            key={choice.id}
            choice={choice}
            selected={selected.some((c) => c.id === choice.id || c.id.startsWith(`${choice.id}:`)) || rotateFor === choice.id}
            hint={estimates[choice.id] ?? undefined}
            onPick={() => pick(choice)}
            onPeek={() => peek(choice)}
          />
        ))}
      </div>

      {rotateChoice && (
        <div role="group" aria-label="Rotate by" className="island-enter flex items-center gap-1">
          {ROTATIONS.map((deg) => {
            const option = rotated(rotateChoice, deg);
            const on = selected.some((c) => c.id === option.id);
            return (
              <GlassTip key={deg} label={option.preset.name}>
                <m.button
                  type="button"
                  aria-label={option.preset.name}
                  aria-pressed={on}
                  whileHover="hover"
                  onClick={() => {
                    setSelected((list) => toggleChoice(list, option));
                    setRotateFor(null);
                  }}
                  className={cn(
                    "flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/70",
                    on ? "bg-white text-black" : "bg-white/10 text-white/80 hover:bg-white/20 hover:text-white",
                  )}
                >
                  <m.span className="inline-flex" variants={{ hover: { rotate: 45 } }}>
                    <RotateCw className="size-3.5" style={{ transform: `rotate(${deg - 90}deg)` }} aria-hidden />
                  </m.span>
                  {deg}°
                </m.button>
              </GlassTip>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-[11px] text-white/60" title={targetLabel(selected)}>
          {selected.length ? targetLabel(selected) : "Pick a format or edits"}
          {estimate && <span className="ml-1.5 text-white/80">{estimate}</span>}
        </p>
        <Button size="sm" className="h-7 gap-1 px-3 text-xs" disabled={!composed || stale} onClick={start}>
          <Play className="size-3" aria-hidden />
          Start
        </Button>
      </div>
    </div>
  );
}

function PickerSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-6 w-44" />
      <div className="grid grid-cols-6 gap-1">
        {Array.from({ length: 12 }, (_, i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    </div>
  );
}

export function ConvertTab() {
  const state = useConverter();
  const paths = useConverterFiles();
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [inspected, setInspected] = useState<string[]>([]);
  const [tools, setTools] = useState<ToolStatus[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const drop = useFileDrop<HTMLDivElement>((dropped) => {
    setNotice(null);
    converterFiles.add(dropped);
  });

  useEffect(() => {
    converterApi.tools().then(setTools, () => undefined);
  }, [refresh]);

  useEffect(() => {
    if (!paths.length) return setInspection(null);
    let alive = true;
    setNotice(null);
    converterApi.inspect(paths).then(
      (next) => {
        if (!alive) return;
        if (next.category === null) {
          setNotice("Nothing here can be converted");
          converterFiles.clear();
        } else {
          setInspection(next);
          setInspected(paths);
        }
      },
      (err) => alive && setNotice(errorText(err)),
    );
    return () => {
      alive = false;
    };
  }, [paths, refresh]);

  const ffmpeg = tools.find((t) => t.id === "ffmpeg");
  const picking = paths.length > 0;

  return (
    <div ref={drop.ref} onClickCapture={() => setNotice(null)} className="flex h-full min-w-0 flex-col gap-2 p-1 text-xs text-white">
      {ffmpeg && !ffmpeg.found && <ToolNotice tool={ffmpeg} onInstalled={() => setRefresh((n) => n + 1)} say={setNotice} />}
      {state.phase !== "idle" && <JobPanel state={state} say={setNotice} />}
      {picking ? (
        inspection ? (
          <Picker inspection={inspection} stale={inspected !== paths} say={setNotice} />
        ) : (
          <PickerSkeleton />
        )
      ) : (
        <DropBox slim={state.phase !== "idle"} state={drop.state} say={setNotice} />
      )}
      {picking && drop.state !== "idle" && <DropBox slim state={drop.state} say={setNotice} />}
      {!picking && state.phase === "idle" && <Recent state={state} say={setNotice} />}
      {notice && (
        <p key={notice} role="alert" className="island-enter break-words text-[11px] text-red-300">
          {notice}
        </p>
      )}
    </div>
  );
}
