import type { ReactNode } from "react";
import { levelColor, TEMP_SCALE } from "./levels";
import type { PillItem } from "./settings";
import type { IslandStats } from "./types";

export const RING_COLOR = "#e4e4e7";

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
const TRACK = "rgba(255,255,255,0.14)";

function Arc({ r, c, stroke, pct, color }: { r: number; c: number; stroke: number; pct: number; color: string }) {
  const circumference = 2 * Math.PI * r;
  return (
    <>
      <circle cx={c} cy={c} r={r} fill="none" stroke={TRACK} strokeWidth={stroke} />
      <circle
        cx={c}
        cy={c}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - pct / 100)}
        className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500"
      />
    </>
  );
}

export function Ring({
  label,
  value,
  temp = null,
  levels = true,
  size = 20,
  stroke = 3,
  icon,
  text,
}: {
  label: string;
  value: number;
  temp?: number | null;
  levels?: boolean;
  size?: number;
  stroke?: number;
  icon?: ReactNode;
  text?: string;
}) {
  const pct = clamp(value);
  const c = size / 2;
  const r = c - stroke / 2;
  const innerStroke = Math.max(1.5, stroke * 0.7);
  const innerR = r - stroke / 2 - 1 - innerStroke / 2;
  const description = text ?? `${label} ${pct}%${temp !== null ? `, ${Math.round(temp)} °C` : ""}`;
  return (
    <span role="img" aria-label={description} title={description} className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
        <Arc r={r} c={c} stroke={stroke} pct={pct} color={levels ? levelColor(pct, 100, RING_COLOR) : RING_COLOR} />
        {temp !== null && innerR > 0 && (
          <Arc r={innerR} c={c} stroke={innerStroke} pct={clamp((temp / TEMP_SCALE) * 100)} color={levelColor(temp, TEMP_SCALE, RING_COLOR)} />
        )}
      </svg>
      {icon && <span className="absolute inset-0 flex items-center justify-center text-white/70">{icon}</span>}
    </span>
  );
}

export function Rings({ stats, show }: { stats: IslandStats | null; show: Record<PillItem, boolean> }) {
  if (!stats) return null;
  const integrated = stats.gpus.find((g) => g.kind === "integrated");
  const discrete = stats.gpus.find((g) => g.kind === "discrete");
  return (
    <>
      {show.cpu && <Ring label="CPU" value={stats.cpu} temp={stats.cpuTemp} />}
      {show.ram && <Ring label="RAM" value={stats.ram} />}
      {show.igpu && integrated && (
        <Ring label="Integrated GPU" value={integrated.usage} temp={integrated.temp} />
      )}
      {show.dgpu && discrete && (
        <Ring label="Discrete GPU" value={discrete.usage} temp={discrete.temp} />
      )}
    </>
  );
}
