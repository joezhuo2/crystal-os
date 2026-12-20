import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProgressCheck } from "./ProgressCheck";

const ring = (el: HTMLElement) => el.querySelector("[data-ring]")!;

describe("ProgressCheck", () => {
  it("fills the ring to the fraction", () => {
    render(<ProgressCheck fraction={0.62} done={false} size={24} />);
    const svg = screen.getByRole("img", { name: "62%" });
    expect(Number(ring(svg).getAttribute("stroke-dashoffset"))).toBeCloseTo(0.38);
    expect(svg.querySelector("path")).toBeNull();
  });

  it("spins while the fraction is unknown", () => {
    render(<ProgressCheck fraction={null} done={false} size={24} />);
    const svg = screen.getByRole("img", { name: "Preparing" });
    expect(svg.querySelector(".convert-spin")).not.toBeNull();
  });

  it("closes the ring and draws a check when done", () => {
    render(<ProgressCheck fraction={0.4} done size={24} />);
    const svg = screen.getByRole("img", { name: "Done" });
    expect(ring(svg).getAttribute("stroke-dashoffset")).toBe("0");
    expect(svg.querySelector('[data-mark="check"]')).not.toBeNull();
    expect(svg.querySelector(".convert-spin")).toBeNull();
  });

  it("draws a cross when the job failed", () => {
    render(<ProgressCheck fraction={null} done={false} failed size={24} />);
    const svg = screen.getByRole("img", { name: "Failed" });
    expect(svg.querySelector('[data-mark="cross"]')).not.toBeNull();
    expect(svg.querySelector('[data-mark="check"]')).toBeNull();
  });
});
