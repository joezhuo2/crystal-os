import { useEffect, useRef } from "react";
import { MODE_FRAMES, paintFrame, resolvePreset } from "thinking-orbs/engine";
import { startFrameLoop } from "@/lib/frameLoop";
import { useIslandData } from "./data";
import { ORB_FOR_STATUS, STATUS_COLOR } from "./status";
import type { ClaudeStatus } from "./types";

const SIZE = 20;
const FPS = 30;

export function Orb({ status, subagents = 0 }: { status: ClaudeStatus; subagents?: number }) {
  const { hidden } = useIslandData();
  const ref = useRef<HTMLCanvasElement>(null);
  const state = subagents > 0 && status === "working" ? "weaving" : ORB_FOR_STATUS[status];

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(SIZE * dpr);
    const { mode, speed, opts } = resolvePreset(state, SIZE);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(STATUS_COLOR[status].slice(i, i + 2), 16));
    const draw = (now: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, SIZE, SIZE);
      paintFrame(ctx, MODE_FRAMES[mode](SIZE, (now / 1000) * speed, opts), true, { r, g, b });
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop = () => {};
    let visible = true;
    const sync = () => {
      stop();
      stop = () => {};
      draw(reduced.matches ? 600 / speed : performance.now());
      if (visible && !hidden && !reduced.matches) stop = startFrameLoop(FPS, draw);
    };
    sync();
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    reduced.addEventListener("change", sync);
    return () => {
      stop();
      observer.disconnect();
      reduced.removeEventListener("change", sync);
    };
  }, [state, status, hidden]);

  return <canvas ref={ref} role="img" aria-label={`Claude ${status}`} className="block size-5" />;
}
