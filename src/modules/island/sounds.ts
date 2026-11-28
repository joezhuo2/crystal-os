import type { LiveMoment } from "./types";

export const CLAUDE_SOUNDS = ["done", "approval", "error"] as const;
export type ClaudeSound = (typeof CLAUDE_SOUNDS)[number];
export const SOUND_SETTINGS = ["enabled", ...CLAUDE_SOUNDS] as const;

const NOTES: Record<ClaudeSound, number[]> = {
  done: [659.25, 880],
  approval: [880, 698.46, 880],
  error: [392, 261.63],
};
const STEP = 0.14;
const STALE_MS = 1500;

let context: AudioContext | null = null;

export function claudeSoundFor(kind: LiveMoment["kind"]): ClaudeSound | null {
  const sound = kind.replace("claude-", "") as ClaudeSound;
  return kind.startsWith("claude-") && CLAUDE_SOUNDS.includes(sound) ? sound : null;
}

export function playClaudeSound(sound: ClaudeSound) {
  try {
    const ctx = (context ??= new AudioContext());
    const asked = Date.now();
    void ctx
      .resume()
      .then(() => {
        if (Date.now() - asked > STALE_MS) return;
        NOTES[sound].forEach((frequency, i) => {
          const start = ctx.currentTime + i * STEP;
          const oscillator = ctx.createOscillator();
          const gain = ctx.createGain();
          oscillator.type = sound === "error" ? "triangle" : "sine";
          oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
          oscillator.connect(gain).connect(ctx.destination);
          oscillator.start(start);
          oscillator.stop(start + 0.26);
        });
      })
      .catch(() => undefined);
  } catch {
    return;
  }
}
