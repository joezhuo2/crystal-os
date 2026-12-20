import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { ConverterState } from "./types";

const api = vi.hoisted(() => ({ config: vi.fn(), dismiss: vi.fn() }));
vi.mock("./api", () => ({ converterApi: api, CONVERTER_STATE_EVENT: "converter://state" }));

const { useConverterDismiss, IDLE_STATE } = await import("./useConverter");

const DONE: ConverterState = {
  ...IDLE_STATE,
  phase: "done",
  result: { outputs: ["C:\\v\\clip.webm"], failed: [], total: 1, message: "clip.webm saved", error: null, seconds: 41 },
};
const FAILED: ConverterState = {
  ...IDLE_STATE,
  phase: "failed",
  result: { outputs: [], failed: ["C:\\v\\clip.mp4"], total: 1, message: "clip.mp4 failed", error: "ffmpeg exited with code 1", seconds: 3 },
};

type Props = { state: ConverterState; held: boolean; pill: boolean };
const setup = (props: Props) => renderHook((p: Props) => useConverterDismiss(p.state, p.held, p.pill), { initialProps: props });
const flush = () => act(async () => {});
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  api.config.mockResolvedValue({ close_delay_ms: 1500 });
  api.dismiss.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useConverterDismiss", () => {
  it("does nothing while idle", async () => {
    setup({ state: IDLE_STATE, held: false, pill: true });
    await flush();
    advance(60_000);
    expect(api.dismiss).not.toHaveBeenCalled();
  });

  it.each([true, false])("dismisses the done state after the close delay (pill item %s)", async (pill) => {
    setup({ state: DONE, held: false, pill });
    await flush();
    advance(1499);
    expect(api.dismiss).not.toHaveBeenCalled();
    advance(1);
    expect(api.dismiss).toHaveBeenCalledTimes(1);
  });

  it("falls back to 1.5 s when the config cannot be read", async () => {
    api.config.mockRejectedValue(new Error("no config"));
    setup({ state: DONE, held: false, pill: true });
    await flush();
    advance(1500);
    expect(api.dismiss).toHaveBeenCalledTimes(1);
  });

  it.each([true, false])("holds while the island is open and starts the delay again when it closes (pill item %s)", async (pill) => {
    const { rerender } = setup({ state: DONE, held: false, pill });
    await flush();
    advance(1000);
    rerender({ state: DONE, held: true, pill });
    advance(5000);
    expect(api.dismiss).not.toHaveBeenCalled();
    rerender({ state: DONE, held: false, pill });
    advance(1499);
    expect(api.dismiss).not.toHaveBeenCalled();
    advance(1);
    expect(api.dismiss).toHaveBeenCalledTimes(1);
  });

  it("never dismisses a failure on its own while the pill item is on", async () => {
    setup({ state: FAILED, held: false, pill: true });
    await flush();
    advance(60_000);
    expect(api.dismiss).not.toHaveBeenCalled();
  });

  it("keeps a failure until the island has been opened and closed when the pill item is off", async () => {
    const { rerender } = setup({ state: FAILED, held: false, pill: false });
    await flush();
    advance(60_000);
    expect(api.dismiss).not.toHaveBeenCalled();
    rerender({ state: FAILED, held: true, pill: false });
    advance(60_000);
    expect(api.dismiss).not.toHaveBeenCalled();
    rerender({ state: FAILED, held: false, pill: false });
    advance(1499);
    expect(api.dismiss).not.toHaveBeenCalled();
    advance(1);
    expect(api.dismiss).toHaveBeenCalledTimes(1);
  });
});
