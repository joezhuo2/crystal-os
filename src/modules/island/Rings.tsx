import type { PillItem } from "./settings";
import type { IslandStats } from "./types";

const SIZE = 20;
const STROKE = 3;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function Ring({ label, value, color }: { label: string; value: number; color: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <svg
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={`${label} ${pct}%`}
      className="shrink-0 -rotate-90"
    >
      <title>{`${label} ${pct}%`}</title>
      <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={STROKE} />
      <circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        fill="none"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={CIRCUMFERENCE * (1 - pct / 100)}
        className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500"
      />
    </svg>
  );
}

export function Rings({ stats, show }: { stats: IslandStats | null; show: Record<PillItem, boolean> }) {
  if (!stats) return null;
  const integrated = stats.gpus.find((g) => g.kind === "integrated");
  const discrete = stats.gpus.find((g) => g.kind === "discrete");
  return (
    <>
      {show.cpu && <Ring label="CPU" value={stats.cpu} color="#7dd3fc" />}
      {show.ram && <Ring label="RAM" value={stats.ram} color="#c4b5fd" />}
      {show.igpu && integrated && <Ring label="Integrated GPU" value={integrated.usage} color="#86efac" />}
      {show.dgpu && discrete && <Ring label="Discrete GPU" value={discrete.usage} color="#f9a8d4" />}
    </>
  );
}
