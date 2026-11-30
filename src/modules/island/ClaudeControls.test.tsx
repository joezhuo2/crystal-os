import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ClaudeControls } from "./ClaudeControls";
import type { IslandSession } from "./types";

const claudeSend = vi.fn(() => Promise.resolve());
vi.mock("./api", () => ({ islandApi: { claudeSend: (...a: unknown[]) => claudeSend(...(a as [])), claudeUnqueue: vi.fn(() => Promise.resolve()) } }));

const session = (queued: string[]) => ({ id: "s1", project: "demo", pending: null, queued }) as unknown as IslandSession;

describe("ClaudeControls", () => {
  it("lists the messages waiting for Claude", () => {
    render(<ClaudeControls session={session(["first note", "second note"])} />);
    expect(screen.getByText("Waiting for Claude's next step")).toBeTruthy();
    expect(screen.getByText("first note")).toBeTruthy();
    expect(screen.getByText("second note")).toBeTruthy();
  });

  it("sends from the icon button and swaps it to a sent check", async () => {
    render(<ClaudeControls session={session([])} />);
    fireEvent.change(screen.getByLabelText("Message Claude in demo"), { target: { value: " hello " } });
    fireEvent.click(screen.getByLabelText("Send message"));
    expect(claudeSend).toHaveBeenCalledWith("s1", "hello");
    await waitFor(() => expect(screen.getByLabelText("Message sent")).toBeTruthy());
  });
});
