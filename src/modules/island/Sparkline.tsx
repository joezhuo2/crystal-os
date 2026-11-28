import { sparklinePoints } from "./format";

export function Sparkline({
  values,
  up,
  label,
  width = 64,
  height = 22,
}: {
  values: number[];
  up: boolean;
  label: string;
  width?: number;
  height?: number;
}) {
  const points = sparklinePoints(values, width, height);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      {points && (
        <polyline
          points={points}
          pathLength={1}
          className="island-draw"
          fill="none"
          stroke={up ? "#86efac" : "#fca5a5"}
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
