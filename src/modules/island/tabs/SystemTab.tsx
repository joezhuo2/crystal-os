import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { islandApi } from "../api";
import { useIslandData } from "../data";
import {
  filterProcesses,
  formatBytes,
  formatPercent,
  formatRate,
  sortProcesses,
  type ProcessSortKey,
  type SortDirection,
} from "../format";
import { usePolled } from "../hooks";

function Meter({ label, value, detail }: { label: string; value: number; detail: string }) {
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div className="space-y-0.5">
      <div className="flex justify-between gap-2 text-xs">
        <span className="min-w-0 truncate text-white/60">{label}</span>
        <span className="shrink-0 text-white/90">{detail}</span>
      </div>
      <Progress value={pct} className="h-1" aria-label={label} />
    </div>
  );
}

const usedPct = (used: number, total: number) => (total > 0 ? (used / total) * 100 : 0);

const COLUMNS: { key: ProcessSortKey; label: string; align: string }[] = [
  { key: "name", label: "Name", align: "text-left" },
  { key: "cpu", label: "CPU", align: "text-right" },
  { key: "memory", label: "Memory", align: "text-right" },
];

function Processes() {
  const processes = usePolled(islandApi.processes, 2000);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: ProcessSortKey; direction: SortDirection }>({ key: "cpu", direction: "desc" });
  const rows = useMemo(
    () => sortProcesses(filterProcesses(processes ?? [], query), sort.key, sort.direction),
    [processes, query, sort],
  );
  const toggle = (key: ProcessSortKey) =>
    setSort((s) => ({ key, direction: s.key === key && s.direction === "desc" ? "asc" : key === "name" && s.key !== key ? "asc" : "desc" }));

  return (
    <section className="space-y-1" aria-label="Top processes">
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filter processes"
        aria-label="Filter processes by name"
        className="h-7 bg-white/5 px-2 text-xs md:text-xs"
      />
      <table className="w-full table-fixed text-xs">
        <thead>
          <tr>
            {COLUMNS.map((c) => {
              const active = sort.key === c.key;
              return (
                <th
                  key={c.key}
                  scope="col"
                  className={`${c.align} ${c.key === "name" ? "" : "w-20"} font-normal`}
                  aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}
                >
                  <button
                    type="button"
                    onClick={() => toggle(c.key)}
                    className="inline-flex items-center gap-0.5 rounded px-1 text-white/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {c.label}
                    {active && (sort.direction === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.pid} className="text-white/90">
              <td className="truncate pr-2" title={`${p.name} (${p.pid})`}>
                {p.name}
              </td>
              <td className="text-right tabular-nums">{p.cpu.toFixed(1)}%</td>
              <td className="text-right tabular-nums">{formatBytes(p.memory)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {processes === null && <p className="text-xs text-white/60">Loading processes...</p>}
      {processes !== null && rows.length === 0 && <p className="text-xs text-white/60">No matching processes.</p>}
    </section>
  );
}

export function SystemTab() {
  const { stats } = useIslandData();

  return (
    <ScrollArea className="h-full">
      <div className="space-y-3 p-2">
        {!stats ? (
          <p className="text-xs text-white/60">Loading system stats...</p>
        ) : (
          <section className="space-y-1.5" aria-label="System usage">
            <Meter
              label="CPU"
              value={stats.cpu}
              detail={`${formatPercent(stats.cpu)}${stats.cpuTemp !== null ? ` · ${Math.round(stats.cpuTemp)}°C` : ""}`}
            />
            <Meter
              label="RAM"
              value={stats.ram}
              detail={`${formatBytes(stats.ramUsed)} / ${formatBytes(stats.ramTotal)}`}
            />
            {stats.gpus.map((g) => (
              <Meter
                key={g.name}
                label={`${g.name} (${g.kind})`}
                value={g.usage}
                detail={[
                  formatPercent(g.usage),
                  g.temp !== null && `${Math.round(g.temp)}°C`,
                  g.vramUsed !== null && g.vramTotal !== null && `${formatBytes(g.vramUsed)} / ${formatBytes(g.vramTotal)}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ))}
            {stats.disks.map((d) => (
              <Meter
                key={d.mount}
                label={`Disk ${d.mount || d.name}`}
                value={usedPct(d.used, d.total)}
                detail={`${formatBytes(d.used)} / ${formatBytes(d.total)}`}
              />
            ))}
            {stats.battery && (
              <Meter
                label="Battery"
                value={stats.battery.percent}
                detail={`${formatPercent(stats.battery.percent)}${stats.battery.charging ? " · charging" : ""}`}
              />
            )}
            <div className="flex justify-between text-xs">
              <span className="text-white/60">Network</span>
              <span className="text-white/90">
                ↓ {formatRate(stats.netDown)} · ↑ {formatRate(stats.netUp)}
              </span>
            </div>
          </section>
        )}
        <Processes />
      </div>
    </ScrollArea>
  );
}
