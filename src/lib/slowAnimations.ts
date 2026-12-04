import { appActivity } from "@/lib/appActivity";
import { perfSettings } from "@/lib/perfSettings";

const FPS: Record<string, number> = {
  "portal-text": 12,
  "terminal-glitch-slice": 20,
  "terminal-glitch-echo": 20,
  "terminal-glitch-text-a": 20,
  "terminal-glitch-text-b": 20,
};
const TICK_MS = 50;
const driven = new WeakSet<Animation>();

export const quantize = (now: number, fps: number) => Math.floor((now * fps) / 1000) * (1000 / fps);

export function tickSlowAnimations(now: number) {
  for (const animation of document.getAnimations()) {
    const fps = FPS[(animation as CSSAnimation).animationName];
    if (!fps) continue;
    if (animation.playState === "running") {
      animation.pause();
      driven.add(animation);
    }
    if (!driven.has(animation)) continue;
    const time = quantize(now, fps);
    if (animation.currentTime !== time) animation.currentTime = time;
  }
}

export function startSlowAnimations() {
  if (typeof document === "undefined" || !document.getAnimations) return;
  let timer: number | undefined;
  const sync = () => {
    window.clearInterval(timer);
    const on = appActivity.getState().visible && !perfSettings.getState().reduceTransitions;
    timer = on ? window.setInterval(() => tickSlowAnimations(performance.now()), TICK_MS) : undefined;
  };
  sync();
  appActivity.subscribe(sync);
  perfSettings.subscribe(sync);
}
