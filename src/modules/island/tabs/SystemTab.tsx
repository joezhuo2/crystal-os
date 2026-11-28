import { useState, type ReactNode } from "react";
import { ArrowDownUp, ChevronDown, CircuitBoard, Cpu, HardDrive, MemoryStick, Monitor, Search } from "lucide-react";
import { GlideEffect } from "@/components/crystal/GlideEffect";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { islandApi } from "../api";
import { useIslandData } from "../data";
import {
  PROCESS_CATEGORIES,
  filterProcesses,
  formatBytes,
  formatPercent,
  formatProcessValue,
  formatRate,
  processWindow,
  sortProcesses,
  type ProcessCategory,
} from "../format";
import { usePolled, useStored } from "../hooks";
import { Ring } from "../Rings";
import type { IslandGpu, IslandProcess, IslandStats } from "../types";

const GB = 1024 ** 3;
const NET_FULL = 10 * 1024 * 1024;
const ICON = "h-3.5 w-3.5";

const temp = (value: number | null) => (value === null ? "—" : `${Math.round(value)}°C`);

function Tile({ label, lines, children }: { label: string; lines: string[]; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
      {children}
      <span className="text-[10px] text-white/55">{label}</span>
      <span className="w-full text-center text-[10px] leading-tight tabular-nums text-white/90">
        {lines.map((line, i) => (
          <span key={i} className="block truncate">
            {line}
          </span>
        ))}
      </span>
    </div>
  );
}

function GpuTile({ gpu, label, icon }: { gpu: IslandGpu; label: string; icon: ReactNode }) {
  return (
    <Tile label={label} lines={[formatPercent(gpu.usage), temp(gpu.temp)]}>
      <Ring label={`${label} (${gpu.name})`} value={gpu.usage} temp={gpu.temp} size={40} stroke={4} icon={icon} />
    </Tile>
  );
}

function StatRings({ stats }: { stats: IslandStats }) {
  const integrated = stats.gpus.find((g) => g.kind === "integrated");
  const discrete = stats.gpus.find((g) => g.kind === "discrete");
  const disk = stats.disks.reduce<{ name: string; pct: number } | null>((worst, d) => {
    const pct = d.total > 0 ? (d.used / d.total) * 100 : 0;
    return !worst || pct > worst.pct ? { name: d.name, pct } : worst;
  }, null);
  const net = Math.sqrt(Math.min(1, (stats.netDown + stats.netUp) / NET_FULL)) * 100;
  return (
    <div className="flex gap-1">
      <Tile label="CPU" lines={[formatPercent(stats.cpu), temp(stats.cpuTemp)]}>
        <Ring label="CPU" value={stats.cpu} temp={stats.cpuTemp} size={40} stroke={4} icon={<Cpu className={ICON} aria-hidden />} />
      </Tile>
      <Tile label="RAM" lines={[`${(stats.ramUsed / GB).toFixed(0)}/${(stats.ramTotal / GB).toFixed(0)} GB`]}>
        <Ring label="RAM" value={stats.ram} size={40} stroke={4} icon={<MemoryStick className={ICON} aria-hidden />} />
      </Tile>
      {integrated && <GpuTile gpu={integrated} label="iGPU" icon={<CircuitBoard className={ICON} aria-hidden />} />}
      {discrete && <GpuTile gpu={discrete} label="dGPU" icon={<Monitor className={ICON} aria-hidden />} />}
      {disk && (
        <Tile label="Disk" lines={[formatPercent(disk.pct)]}>
          <Ring label={`Disk ${disk.name}`} value={disk.pct} size={40} stroke={4} icon={<HardDrive className={ICON} aria-hidden />} />
        </Tile>
      )}
      <Tile label="Network" lines={[`↓ ${formatRate(stats.netDown)}`, `↑ ${formatRate(stats.netUp)}`]}>
        <Ring
          label="Network"
          text={`Network down ${formatRate(stats.netDown)}, up ${formatRate(stats.netUp)}`}
          value={net}
          levels={false}
          size={40}
          stroke={4}
          icon={<ArrowDownUp className={ICON} aria-hidden />}
        />
      </Tile>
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
    <div className="max-w-[260px] space-y-1 text-xs">
      <div className="font-medium">{p.name}</div>
      {p.path && <div className="break-all text-[10px] opacity-70">{p.path}</div>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 tabular-nums">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="opacity-70">{label}</dt>
            <dd className="text-right">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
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
          className="flex shrink-0 items-center gap-1 rounded text-[10px] font-semibold uppercase tracking-wide text-white/60 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <ChevronDown className={cn("h-3 w-3 transition-transform", !open && "-rotate-90")} aria-hidden />
          Top processes
        </button>
        {open && (
          <GlideEffect role="group" aria-label="Sort processes by" className="island-glide ml-auto flex">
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
        <div id="island-processes" className="space-y-1">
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
            <p className="px-1 text-[11px] text-white/50">Loading processes...</p>
          ) : list.length === 0 ? (
            <p className="px-1 text-[11px] text-white/50">No matching processes.</p>
          ) : (
            <TooltipProvider delayDuration={200}>
              <ul>
                {list.slice(0, count).map((p) => (
                  <li key={p.name}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div
                          tabIndex={0}
                          className="flex items-center gap-2 rounded px-1 py-0.5 text-xs outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white/70"
                        >
                          <span className="min-w-0 flex-1 truncate text-white">
                            {p.name}
                            {p.count > 1 && <span className="ml-1 text-white/45">×{p.count}</span>}
                          </span>
                          <span className="shrink-0 font-medium tabular-nums text-white">{formatProcessValue(p, category)}</span>
                          {category !== "ram" && (
                            <span className="w-14 shrink-0 text-right tabular-nums text-white/50">{formatBytes(p.memory)}</span>
                          )}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="top">
                        <ProcessInfo p={p} />
                      </TooltipContent>
                    </Tooltip>
                  </li>
                ))}
              </ul>
            </TooltipProvider>
          )}
          {(canMore || canLess) && (
            <div className="flex justify-center gap-3 text-[11px]">
              {canMore && (
                <button
                  type="button"
                  onClick={() => setPages(pages + 1)}
                  className="rounded text-white/60 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  Show 5 more
                </button>
              )}
              {canLess && (
                <button
                  type="button"
                  onClick={() => setPages(1)}
                  className="rounded text-white/60 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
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
      {stats ? <StatRings stats={stats} /> : <p className="p-2 text-xs text-white/60">Loading system stats...</p>}
      {stats?.battery && (
        <p className="px-1 text-[11px] text-white/60">
          Battery {formatPercent(stats.battery.percent)}
          {stats.battery.charging ? ", charging" : ""}
        </p>
      )}
      <Processes />
    </div>
  );
}
