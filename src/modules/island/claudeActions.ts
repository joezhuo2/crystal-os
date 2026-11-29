import type { MouseEvent } from "react";
import { islandApi } from "./api";
import type { IslandSession } from "./types";

export function openClaudeChat(session: IslandSession) {
  islandApi.claudeOpen(session.id).catch(() => undefined);
}

export function openOnCardClick(session: IslandSession) {
  return (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, input, textarea, a, [role=tab]")) return;
    openClaudeChat(session);
  };
}

export function toggleAnswer(current: string | undefined, label: string, multi: boolean): string | undefined {
  if (!multi) return current === label ? undefined : label;
  const picked = current ? current.split(", ") : [];
  const next = picked.includes(label) ? picked.filter((p) => p !== label) : [...picked, label];
  return next.length ? next.join(", ") : undefined;
}
