import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDialogExit } from "./useDialogExit";

afterEach(() => {
  vi.useRealTimers();
});

describe("useDialogExit", () => {
  it("closes at once and unmounts only after the exit has played", () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const { result } = renderHook(() => useDialogExit(onClose));
    expect(result.current[0]).toBe(true);
    act(() => result.current[1]());
    expect(result.current[0]).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(150));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
