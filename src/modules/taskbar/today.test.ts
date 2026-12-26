import { describe, expect, it } from "vitest";
import type { Task } from "@/contexts/AppContext";
import type { CalendarEvent } from "@/hooks/useGoogleCalendar";
import type { MailItem } from "@/lib/mail";
import type { TradeEvent } from "@/lib/trades";
import { LIMITS, eventsPart, gapPart, githubPart, ledgerPart, mailPart, moneyPart, orbitPart, pagesPart, parseQuizId, quizId, weatherIcon } from "./today";

const now = new Date(2026, 11, 10, 10, 0).getTime();
const task = (over: Partial<Task>): Task => ({ id: "t", name: "Task", startDate: "2026-12-10", startTime: "09:00", endDate: "2026-12-10", endTime: "17:00", priority: "medium", categoryId: "", completed: false, ...over });
const event = (start: string, end: string): CalendarEvent => ({
  id: "e", calendarId: "c", summary: "Meet", description: "", location: "", allDay: false, startDate: "2026-12-10", startTime: start, endDate: "2026-12-10", endTime: end,
  startISO: `2026-12-10T${start}:00`, endISO: `2026-12-10T${end}:00`, recurrence: null, recurringEventId: null, htmlLink: "",
});

describe("today parts", () => {
  it("picks an icon from the weather code", () => {
    expect([0, 30, 2, 12, 16, 19, 24, 43].map(weatherIcon)).toEqual(["sun", "moon", "partly", "rain", "snow", "storm", "fog", "wind"]);
  });

  it("marks review requests and issues", () => {
    const item = { number: 1, title: "x", url: "https://github.com/a/b/pull/1", repo: "a/b", updatedAt: "" };
    const part = githubPart({ reviews: [item], issues: [item] });
    expect([part.unread, part.items.map((i) => i.kind)]).toEqual([2, ["pr", "issue"]]);
  });

  it("merges events and open tasks as millisecond times and caps them", () => {
    const list = eventsPart([event("11:00", "12:00")], [task({}), task({ id: "done", completed: true })], now);
    expect(list.map((e) => [e.kind, e.at])).toEqual([["event", new Date(2026, 11, 10, 11).getTime()], ["task", new Date(2026, 11, 10, 17).getTime()]]);
    expect(eventsPart([], [task({ repeat: { kind: "every", days: 1 } as unknown as Task["repeat"] }), ...Array.from({ length: 400 }, (_, i) => task({ id: `${i}` }))], now)).toHaveLength(LIMITS.events);
  });

  it("finds the gap before the next event with a task that fits", () => {
    const window = { start: 540, end: 1020 };
    const gap = gapPart([event("11:00", "12:00")], [task({ id: "long", priority: "urgent", estimateMinutes: 120 }), task({ id: "short", estimateMinutes: 30 })], window, now);
    expect(gap).toEqual({ until: new Date(2026, 11, 10, 11).getTime(), task: { id: "short", title: "Task", minutes: 30 } });
    expect(gapPart([event("09:30", "10:30")], [], window, now)).toBeNull();
  });

  it("reports habits due today with their streak", () => {
    const habit = { id: "h", name: "Read", color: "", position: 0, createdAt: "2026-12-01T00:00:00Z", archivedAt: null };
    const part = orbitPart([habit], [{ habitId: "h", day: "2026-12-09" }, { habitId: "h", day: "2026-12-10" }], 4, "2026-12-10");
    expect(part).toEqual({ habits: [{ id: "h", name: "Read", done: true, streak: 2 }], mood: 4 });
  });

  it("totals only what closed today", () => {
    const fill = (id: string, side: "buy" | "sell", price: number, time: string): TradeEvent => ({ id, source: "csv", account: "TFSA", status: "filled", side, orderType: "market", symbol: "NVDA", quantity: 2, price, currency: "USD", time } as TradeEvent);
    const part = ledgerPart([fill("1", "buy", 10, "2026-12-09T15:00:00Z"), fill("2", "sell", 15, "2026-12-10T15:00:00Z")], [], now);
    expect([part?.pl, part?.symbols, part?.fills.map((f) => f.id)]).toEqual([10, [{ symbol: "NVDA", pl: 10 }], ["2", "1"]]);
    expect(ledgerPart([], [], now)).toBeNull();
  });

  it("keeps interviews, follow-ups and coming deliveries", () => {
    const mail = (id: string, over: Partial<MailItem>) => ({ id, subject: id, from: id, fromAddress: id, receivedAt: "2026-12-09T12:00:00Z", category: "job", company: id, ...over }) as MailItem;
    const list = mailPart([mail("a", { jobStatus: "interview" }), mail("b", { jobStatus: "applied", receivedAt: "2026-11-01T12:00:00Z" }), mail("c", { category: "order", deliveryDate: "2026-12-11" })], now);
    expect(list.map((m) => [m.id, m.kind])).toEqual([["c", "delivery"], ["a", "interview"], ["b", "followup"]]);
  });

  it("is null with no cards or budgets", () => {
    expect(moneyPart([], [], [], now)).toBeNull();
  });

  it("caps pages and round-trips quiz ids", () => {
    const notes = Array.from({ length: 400 }, (_, i) => ({ path: `${i}.md`, title: `${i}` }));
    expect(pagesPart([{ id: "home", label: "Home" }], [task({})], notes)).toHaveLength(LIMITS.pages);
    expect(parseQuizId(quizId("ECE150", "trees", "q1", null))).toEqual({ course: "ECE150", topic: "trees", question: "q1", deadline: null });
    expect(parseQuizId("nope")).toBeNull();
  });
});
