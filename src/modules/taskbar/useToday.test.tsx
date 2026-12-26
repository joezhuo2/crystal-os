import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const h = vi.hoisted(() => ({ addTask: vi.fn(), fetchInbox: vi.fn() }));

vi.mock("@/contexts/AppContext", () => {
  const none: never[] = [];
  return {
    useTasks: () => none,
    useTransactions: () => none,
    useFinancialCategories: () => none,
    useTaskCategories: () => none,
    useAppLoading: () => false,
    useAppActions: () => ({ addTask: h.addTask }),
  };
});
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/hooks/useWeather", async (load) => ({ ...(await load<typeof import("@/hooks/useWeather")>()), useWeather: () => ({ data: undefined }) }));
vi.mock("@/lib/github", () => ({ fetchInbox: h.fetchInbox }));

const { useToday, useTodayActions } = await import("./useToday");

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

describe("useToday", () => {
  it("stays empty, stable and quiet while off", () => {
    const { result, rerender } = renderHook(() => useToday(false), { wrapper });
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
    expect(first.at).toBe(0);
    expect(h.fetchInbox).not.toHaveBeenCalled();
  });

  it("keeps the same object while nothing changed", () => {
    const { result, rerender } = renderHook(() => useToday(true), { wrapper });
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
    expect(first.pages.length).toBeGreaterThan(0);
    expect(first.tasks).toEqual({ today: 0, all: 0 });
    expect(first.packages).toContain("mail");
  });

  it("rejects with a readable message when a task is not saved", async () => {
    h.addTask.mockResolvedValue(null);
    const { result } = renderHook(() => useTodayActions(), { wrapper });
    await expect(result.current({ type: "quick-add", text: "milk at 1pm", day: "2026-12-11" })).rejects.toThrow("could not save the task");
    expect(h.addTask).toHaveBeenCalledWith(expect.objectContaining({ name: "milk", startTime: "13:00", endTime: "14:00", startDate: "2026-12-11" }));
  });
});
