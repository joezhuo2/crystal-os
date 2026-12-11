import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const updateFinancialCategory = vi.fn();

vi.mock("@/contexts/AppContext", () => ({
  useAppActions: () => ({
    updateFinancialCategory,
    addTaskCategory: vi.fn(),
    addFinancialCategory: vi.fn(),
    deleteTaskCategory: vi.fn(),
    deleteFinancialCategory: vi.fn(),
  }),
  useTaskCategories: () => [{ id: "t1", name: "Work", color: "#112233" }],
  useFinancialCategories: () => [{ id: "f1", name: "Dining", color: "#445566", budget: 200 }],
}));

const { default: CategoryManager, CategoryManagerButton } = await import("./CategoryManager");

beforeEach(() => updateFinancialCategory.mockClear());

describe("CategoryManager", () => {
  it("renames a financial category on blur", () => {
    render(<CategoryManager mode="financial" onClose={vi.fn()} />);
    const name = screen.getByDisplayValue("Dining");
    fireEvent.change(name, { target: { value: "Eating out" } });
    fireEvent.blur(name);
    expect(updateFinancialCategory).toHaveBeenCalledWith("f1", { name: "Eating out" });
  });

  it("clears the budget when the field is emptied", () => {
    render(<CategoryManager mode="financial" onClose={vi.fn()} />);
    const budget = screen.getByLabelText("Monthly budget for Dining");
    fireEvent.change(budget, { target: { value: "" } });
    fireEvent.blur(budget);
    expect(updateFinancialCategory).toHaveBeenCalledWith("f1", { budget: null });
  });

  it("is a labelled modal dialog that returns focus to its trigger", async () => {
    render(<CategoryManagerButton mode="task" />);
    const trigger = screen.getByRole("button", { name: "Categories" });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = await screen.findByRole("dialog", { name: "Task Categories" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleDescription("Add or remove categories");
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("renders no budget inputs for task categories", () => {
    render(<CategoryManager mode="task" onClose={vi.fn()} />);
    expect(screen.queryByPlaceholderText("Budget/mo")).toBeNull();
    expect(screen.getByText("Work")).toBeInTheDocument();
  });
});
