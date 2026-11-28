import { useRef, useState, type ReactNode } from "react";
import { ArrowDownUp, ChevronDown, CircuitBoard, Cpu, HardDrive, MemoryStick, Microchip, Search } from "lucide-react";
import { GlideEffect } from "@/components/crystal/GlideEffect";
import { GlassTip } from "@/components/ui/glass-tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { islandApi } from "../api";
import { useIslandData } from "../data";
import {
  PROCESS_CATEGORIES,
  PROCESS_PAGE,
  filterProcesses,
  formatBytes,
  formatGhz,
  formatPercent,
  formatProcessValue,
  formatRate,
  processWindow,
  sortProcesses,
  type ProcessCategory,
} from "../format";
import { usePolled, useStored } from "../hooks";
import { RING_ACCENT, RING_STROKE, tempArc, type RingArc } from "../levels";
import { Ring } from "../Rings";
import type { IslandGpu, IslandProcess, IslandStats } from "../types";

const GB = 1024 ** 3;
const NET_FLOOR = 256 * 1024;
const RING_SIZE = 42;
const ICON = 14;

const temp = (value: number | null) => (value === null ? "—" : `${Math.round(value)}°C`);

function Tile({ label, tip, lines, outer, inner, icon }: { label: string; tip: string; lines: string[]; outer: RingArc; inner?: RingArc; icon: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1">
      <GlassTip label={label} hint={tip}>
        <span tabIndex={0} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/70">
          <Ring label={`${label}: ${tip}`} outer={outer} inner={inner} size={RING_SIZE} stroke={inner ? RING_STROKE.stripPair : RING_STROKE.strip} icon={icon} />
        </span>
      </GlassTip>
      <span className="text-[10px] font-medium text-white/55">{label}</span>
      <span className="flex w-full flex-col items-center text-[10px] leading-tight tabular-nums text-white/90">
        {lines.map((line, i) => (
          <span key={i} className="max-w-full truncate whitespace-nowrap">
            {line}
          </span>
        ))}
      </span>
    </div>
  );
}

function gpuTile(gpu: IslandGpu | undefined, label: string, accent: string, icon: ReactNode) {
  return (
    <Tile
      label={label}
      tip={gpu ? `${gpu.name}, ${formatPercent(gpu.usage)}, ${temp(gpu.temp)}` : "Not present"}
      lines={gpu ? [formatPercent(gpu.usage), temp(gpu.temp)] : ["--", "—"]}
      outer={{ value: gpu ? gpu.usage : null, accent }}
      inner={tempArc(gpu ? gpu.temp : null, accent)}
      icon={icon}
    />
  );
}

function StatRings({ stats }: { stats: IslandStats }) {
  const peak = useRef(NET_FLOOR);
  peak.current = Math.max(NET_FLOOR, peak.current * 0.98, stats.netDown, stats.netUp);
  const integrated = stats.gpus.find((g) => g.kind === "integrated");
  const discrete = stats.gpus.find((g) => g.kind === "discrete");
  const ram = `${(stats.ramUsed / GB).toFixed(0)}/${(stats.ramTotal / GB).toFixed(0)} GB`;
  return (
    <div className="grid grid-cols-6 gap-1">
      <Tile
        label="CPU"
        tip={`${formatPercent(stats.cpu)}, ${formatGhz(stats.cpuMhz)}, ${temp(stats.cpuTemp)}`}
        lines={[formatPercent(stats.cpu), formatGhz(stats.cpuMhz), temp(stats.cpuTemp)]}
        outer={{ value: stats.cpu, accent: RING_ACCENT.cpu }}
        inner={tempArc(stats.cpuTemp, RING_ACCENT.cpu)}
        icon={<Cpu size={ICON} aria-hidden />}
      />
      <Tile label="RAM" tip={`${ram} in use`} lines={[ram]} outer={{ value: stats.ram, accent: RING_ACCENT.ram }} icon={<MemoryStick size={ICON} aria-hidden />} />
      {gpuTile(integrated, "iGPU", RING_ACCENT.igpu, <Microchip size={ICON} aria-hidden />)}
      {gpuTile(discrete, "dGPU", RING_ACCENT.dgpu, <CircuitBoard size={ICON} aria-hidden />)}
      <Tile
        label="Disk"
        tip={stats.diskActive === null ? "Activity unknown" : `${formatPercent(stats.diskActive)} active`}
        lines={[stats.diskActive === null ? "--" : formatPercent(stats.diskActive)]}
        outer={{ value: stats.diskActive, accent: RING_ACCENT.disk }}
        icon={<HardDrive size={ICON} aria-hidden />}
      />
      <Tile
        label="Network"
        tip={`Down ${formatRate(stats.netDown)}, up ${formatRate(stats.netUp)}`}
        lines={[`↓ ${formatRate(stats.netDown)}`, `↑ ${formatRate(stats.netUp)}`]}
        outer={{ value: stats.netDown, scale: peak.current, accent: RING_ACCENT.net, levels: false }}
        inner={{ value: stats.netUp, scale: peak.current, accent: RING_ACCENT.net, levels: false }}
        icon={<ArrowDownUp size={ICON} aria-hidden />}
      />
    </div>
  );
}

function RingsSkeleton() {
  return (
    <div className="grid grid-cols-6 gap-1" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex flex-col items-center gap-1.5">
          <Skeleton className="h-[42px] w-[42px] rounded-full" />
          <Skeleton className="h-2 w-8" />
          <Skeleton className="h-2 w-10" />
        </div>
      ))}
    </div>
  );
}

function ProcessInfo({ p }: { p: IslandProcess }) {
  const rows: [string, string][] = [
    ["Processes", String(p.count)],
    ["PID", String(p.pid)],
    ["CPU", `${p.cpu.toFixed(1)}%`],
    ["RAM", formatBytes(p.memory)],
    ["GPU", `${p.gpu.toFixed(1)}%`],
    ["Disk", formatRate(p.disk)],
    ["Network", formatRate(p.network)],
  ];
  return (
    <span className="mt-1 block max-w-[260px] text-[11px]">
      {p.path && <span className="mb-1 block break-all opacity-70">{p.path}</span>}
      <span className="grid grid-cols-[auto_1fr] gap-x-3 tabular-nums">
        {rows.map(([label, value]) => (
          <span key={label} className="contents">
            <span className="opacity-70">{label}</span>
            <span className="text-right">{value}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

function Processes() {
  const [open, setOpen] = useStored("island.processesOpen", true);
  const [category, setCategory] = useStored<ProcessCategory>("island.processCategory", "cpu");
  const [query, setQuery] = useState("");
  const [pages, setPages] = useState(1);
  const processes = usePolled(islandApi.processes, 2000, open);
  const list = sortProcesses(filterProcesses(processes ?? [], query), category);
  const { count, canMore, canLess } = processWindow(list.length, pages);

  return (
    <section className="space-y-1.5 rounded-xl bg-white/5 p-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="island-processes"
          onClick={() => setOpen(!open)}
          className="flex shrink-0 items-center gap-1 rounded text-[10px] font-semibold uppercase tracking-wide text-white/60 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <ChevronDown className={cn("h-3 w-3 transition-transform", !open && "-rotate-90")} aria-hidden />
          Top processes
        </button>
        {open && (
          <GlideEffect role="group" aria-label="Sort processes by" className="island-glide island-enter ml-auto flex">
            {PROCESS_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={c === category}
                data-active={c === category}
                onClick={() => {
                  setCategory(c);
                  setPages(1);
                }}
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/70",
                  c === category ? "text-white" : "text-white/55 hover:text-white",
                )}
              >
                {c}
              </button>
            ))}
          </GlideEffect>
        )}
      </div>
      {open && (
        <div id="island-processes" className="island-enter space-y-1">
          <label className="flex items-center gap-1.5 rounded-lg bg-black/30 px-2 py-1">
            <Search className="h-3 w-3 shrink-0 text-white/50" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPages(1);
              }}
              placeholder="Search name or PID"
              aria-label="Search name or PID"
              className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-white/40"
            />
          </label>
          {processes === null ? (
            <div className="space-y-1.5 py-0.5" aria-label="Loading processes" role="status">
              {Array.from({ length: PROCESS_PAGE }, (_, i) => (
                <div key={i} className="flex items-center gap-2 px-1">
                  <Skeleton className="h-3 flex-1" />
                  <Skeleton className="h-3 w-10" />
                  <Skeleton className="h-3 w-12" />
                </div>
              ))}
            </div>
          ) : list.length === 0 ? (
            <p className="island-enter px-1 text-[11px] text-white/50">No matching processes.</p>
          ) : (
            <ul>
              {list.slice(0, count).map((p) => (
                <li key={p.name} className="island-enter">
                  <GlassTip label={p.name} detail={<ProcessInfo p={p} />} side="top">
                    <div
                      tabIndex={0}
                      className="flex items-center gap-2 rounded px-1 py-0.5 text-xs outline-none transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white/70"
                    >
                      <span className="min-w-0 flex-1 truncate text-white">
                        {p.name}
                        {p.count > 1 && <span className="ml-1 text-white/45">×{p.count}</span>}
                      </span>
                      <span className="shrink-0 font-medium tabular-nums text-white">{formatProcessValue(p, category)}</span>
                      {category !== "ram" && <span className="w-14 shrink-0 text-right tabular-nums text-white/50">{formatBytes(p.memory)}</span>}
                    </div>
                  </GlassTip>
                </li>
              ))}
            </ul>
          )}
          {(canMore || canLess) && (
            <div className="flex justify-center gap-3 text-[11px]">
              {canMore && (
                <button
                  type="button"
                  onClick={() => setPages(pages + 1)}
                  className="rounded text-white/60 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  Show 5 more
                </button>
              )}
              {canLess && (
                <button
                  type="button"
                  onClick={() => setPages(1)}
                  className="rounded text-white/60 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  Show less
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function SystemTab() {
  const { stats } = useIslandData();
  return (
    <div className="min-w-0 space-y-2 p-1">
      <div className="rounded-xl bg-white/5 p-2">{stats ? <StatRings stats={stats} /> : <RingsSkeleton />}</div>
      <Processes />
    </div>
  );
}
