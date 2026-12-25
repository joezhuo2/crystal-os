import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EMPTY_ISLAND_DATA, IslandDataContext } from "./data";
import { Orb } from "./Orb";

const clearRect = vi.fn();
let onSeen: (entries: { isIntersecting: boolean }[]) => void;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  clearRect.mockClear();
  const ctx = new Proxy({ clearRect }, { get: (t, k) => (k === "clearRect" ? t.clearRect : () => ctx), set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(fn: typeof onSeen) {
        onSeen = fn;
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const orb = (hidden: boolean) => (
  <IslandDataContext.Provider value={{ ...EMPTY_ISLAND_DATA, hidden }}>
    <Orb status="working" />
  </IslandDataContext.Provider>
);

function drawsInOneSecond() {
  clearRect.mockClear();
  act(() => void vi.advanceTimersByTime(1000));
  return clearRect.mock.calls.length;
}

it("draws about 30 times a second, and not at all while the island is hidden or the orb is out of view", () => {
  const { rerender, unmount } = render(orb(false));
  expect(drawsInOneSecond()).toBeGreaterThan(25);
  expect(drawsInOneSecond()).toBeLessThanOrEqual(33);

  onSeen([{ isIntersecting: false }]);
  expect(drawsInOneSecond()).toBe(0);
  onSeen([{ isIntersecting: true }]);
  expect(drawsInOneSecond()).toBeGreaterThan(25);

  rerender(orb(true));
  expect(drawsInOneSecond()).toBe(0);
  rerender(orb(false));
  expect(drawsInOneSecond()).toBeGreaterThan(25);

  unmount();
  expect(drawsInOneSecond()).toBe(0);
});
