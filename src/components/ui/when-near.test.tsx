import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { WhenNear } from "./when-near";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup(top: number) {
  let hit: (entries: { isIntersecting: boolean }[]) => void = () => {};
  vi.stubGlobal("IntersectionObserver", class {
    constructor(cb: typeof hit) { hit = cb; }
    observe() {}
    disconnect() {}
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top } as DOMRect);
  render(<WhenNear fallback={<p>Loading</p>}><p>Content</p></WhenNear>);
  return (isIntersecting: boolean) => act(() => hit([{ isIntersecting }]));
}

it("shows the placeholder far below the fold and the content once near", () => {
  const fire = setup(5000);
  expect(screen.getByText("Loading")).toBeInTheDocument();
  fire(false);
  expect(screen.queryByText("Content")).toBeNull();
  fire(true);
  expect(screen.getByText("Content")).toBeInTheDocument();
  expect(screen.queryByText("Loading")).toBeNull();
});

it("shows content already near at once", () => {
  setup(100);
  expect(screen.getByText("Content")).toBeInTheDocument();
});
