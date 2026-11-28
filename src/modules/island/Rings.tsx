import type { ReactNode } from "react";
import { levelColor, tempArc, type RingArc, RING_ACCENT, RING_STROKE } from "./levels";
import type { PillItem } from "./settings";
import type { IslandGpu, IslandStats } from "./types";

const TRACK = "rgba(255,255,255,0.13)";

function ArcCircle({ arc, r, c, stroke }: { arc: RingArc; r: number; c: number; stroke: number }) {
  const scale = arc.scale ?? 100;
  const missing = arc.value === null;
  const pct = Math.round(Math.max(0, Math.min(1, (arc.value ?? 0) / scale)) * 100);
  const circumference = 2 * Math.PI * r;
  return (
    <>
      <circle cx={c} cy={c} r={r} fill="none" stroke={TRACK} strokeWidth={stroke} strokeDasharray={missing ? "2 3" : undefined} />
      {!missing && (
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke={arc.levels === false ? arc.accent : levelColor(arc.value ?? 0, scale, arc.accent)}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - pct / 100)}
          transform={`rotate(-90 ${c} ${c})`}
          className="motion-safe:transition-[stroke-dashoffset,stroke] motion-safe:duration-300 motion-safe:ease-out"
        />
      )}
    </>
  );
}

export function Ring({
  outer,
  inner,
  size,
  stroke,
  label,
  icon,
}: {
  outer: RingArc;
  inner?: RingArc;
  size: number;
  stroke: number;
  label: string;
  icon?: ReactNode;
}) {
  const c = size / 2;
  const rOuter = c - stroke / 2;
  const rInner = rOuter - stroke - 1.5;
  const missing = outer.value === null && (!inner || inner.value === null);
  return (
    <span
      role="img"
      aria-label={label}
      className={`relative inline-flex shrink-0 ${missing ? "opacity-40" : ""}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <ArcCircle arc={outer} r={rOuter} c={c} stroke={stroke} />
        {inner && rInner > 0 && <ArcCircle arc={inner} r={rInner} c={c} stroke={stroke} />}
      </svg>
      {icon && <span className="absolute inset-0 flex items-center justify-center text-white/60">{icon}</span>}
    </span>
  );
}

const describe = (name: string, usage: number, temp: number | null) =>
  `${name} ${Math.round(usage)}%${temp !== null ? `, ${Math.round(temp)} °C` : ""}`;

function GpuRing({ gpu, name, accent }: { gpu: IslandGpu; name: string; accent: string }) {
  return (
    <Ring
      label={describe(name, gpu.usage, gpu.temp)}
      outer={{ value: gpu.usage, accent }}
      inner={tempArc(gpu.temp, accent)}
      size={20}
      stroke={RING_STROKE.pillPair}
    />
  );
}

export function Rings({ stats, show }: { stats: IslandStats | null; show: Record<PillItem, boolean> }) {
  if (!stats) return null;
  const integrated = stats.gpus.find((g) => g.kind === "integrated");
  const discrete = stats.gpus.find((g) => g.kind === "discrete");
  return (
    <>
      {show.cpu && (
        <Ring
          label={describe("CPU", stats.cpu, stats.cpuTemp)}
          outer={{ value: stats.cpu, accent: RING_ACCENT.cpu }}
          inner={tempArc(stats.cpuTemp, RING_ACCENT.cpu)}
          size={20}
          stroke={RING_STROKE.pillPair}
        />
      )}
      {show.ram && (
        <Ring label={`RAM ${Math.round(stats.ram)}%`} outer={{ value: stats.ram, accent: RING_ACCENT.ram }} size={20} stroke={RING_STROKE.pill} />
      )}
      {show.igpu && integrated && <GpuRing gpu={integrated} name="Integrated GPU" accent={RING_ACCENT.igpu} />}
      {show.dgpu && discrete && <GpuRing gpu={discrete} name="Discrete GPU" accent={RING_ACCENT.dgpu} />}
    </>
  );
}
