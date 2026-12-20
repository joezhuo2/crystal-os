export function ProgressCheck({ fraction, done, failed = false, still = false, size }: { fraction: number | null; done: boolean; failed?: boolean; still?: boolean; size: number }) {
  const stroke = Math.max(2, size / 12);
  const c = size / 2;
  const r = c - stroke / 2;
  const ended = done || failed;
  const waiting = !ended && fraction === null;
  const offset = ended ? 0 : waiting ? 0.72 : 1 - Math.min(Math.max(fraction ?? 0, 0), 1);
  const label = failed ? "Failed" : done ? "Done" : waiting ? "Preparing" : `${Math.round((fraction ?? 0) * 100)}%`;
  const at = (x: number, y: number) => `${x * size} ${y * size}`;
  const mark = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: stroke,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    pathLength: 1,
    className: still ? undefined : "island-draw",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      className={`shrink-0 ${failed ? "text-red-300" : "text-white"}`}
    >
      <circle cx={c} cy={c} r={r} fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth={stroke} />
      <g className={waiting && !still ? "convert-spin" : undefined}>
        <circle
          data-ring
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke={failed ? "currentColor" : "hsl(var(--primary))"}
          strokeWidth={stroke}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={offset}
          transform={`rotate(-90 ${c} ${c})`}
          className={still ? undefined : "convert-ring"}
        />
      </g>
      {failed ? (
        <path data-mark="cross" d={`M${at(0.36, 0.36)}L${at(0.64, 0.64)}M${at(0.64, 0.36)}L${at(0.36, 0.64)}`} {...mark} />
      ) : (
        done && <path data-mark="check" d={`M${at(0.3, 0.52)}L${at(0.44, 0.66)}L${at(0.71, 0.37)}`} {...mark} />
      )}
    </svg>
  );
}
