import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { ColorPicker } from "./color-picker";

test("the popover opens and the keyboard changes the colour", async () => {
  const onChange = vi.fn();
  const { rerender } = render(<ColorPicker value="#ff0000" onChange={onChange} label="Habit colour" />);
  expect(document.querySelector('input[type="color"]')).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Pick any colour" }));
  const hue = await screen.findByRole("slider", { name: "Hue" });
  expect(hue).toHaveAttribute("aria-valuenow", "0");

  fireEvent.keyDown(hue, { key: "ArrowRight", shiftKey: true });
  expect(onChange).toHaveBeenLastCalledWith("#ff2a00");
  rerender(<ColorPicker value="#ff2a00" onChange={onChange} label="Habit colour" />);
  expect(hue).toHaveAttribute("aria-valuenow", "10");

  const sv = screen.getByRole("slider", { name: "Saturation and brightness" });
  fireEvent.keyDown(sv, { key: "ArrowDown", shiftKey: true });
  expect(onChange).toHaveBeenLastCalledWith("#e62600");
  rerender(<ColorPicker value="#e62600" onChange={onChange} label="Habit colour" />);
  expect(screen.getByLabelText("Hex code")).toHaveValue("#e62600");
});
