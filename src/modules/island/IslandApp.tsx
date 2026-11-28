import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { IslandDataProvider } from "./IslandDataProvider";
import { islandApi } from "./api";
import { useStored } from "./hooks";
import { Pill } from "./Pill";
import { useIslandSettings, visibleTabs } from "./settings";
import { ClaudeTab } from "./tabs/ClaudeTab";
import { FocusTab } from "./tabs/FocusTab";
import { HomeTab } from "./tabs/HomeTab";
import { NotesTab } from "./tabs/NotesTab";
import { StocksTab } from "./tabs/StocksTab";
import { SystemTab } from "./tabs/SystemTab";
import type { IslandTab } from "./types";

const POINTER_OUT_EVENT = "island://pointer-out";

const TABS: { id: IslandTab; label: string; Panel: () => React.ReactNode }[] = [
  { id: "home", label: "Home", Panel: HomeTab },
  { id: "claude", label: "Claude", Panel: ClaudeTab },
  { id: "system", label: "System", Panel: SystemTab },
  { id: "stocks", label: "Stocks", Panel: StocksTab },
  { id: "focus", label: "Focus", Panel: FocusTab },
  { id: "notes", label: "Notes", Panel: NotesTab },
];

function typingInField(): boolean {
  const el = document.activeElement;
  return (
    document.hasFocus() &&
    (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el as HTMLElement | null)?.isContentEditable === true)
  );
}

function Island() {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useStored<IslandTab>("island.tab", "home");
  const [settings] = useIslandSettings();
  const tabs = useMemo(() => {
    const ids = visibleTabs(settings);
    return TABS.filter((t) => ids.includes(t.id));
  }, [settings]);
  const expandedRef = useRef(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const toggle = useCallback((next: boolean) => {
    expandedRef.current = next;
    setExpanded(next);
    islandApi.setExpanded(next).catch(() => undefined);
  }, []);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    import("@tauri-apps/api/event").then(async ({ listen }) => {
      const stop = await listen(POINTER_OUT_EVENT, () => {
        if (expandedRef.current && !typingInField()) toggle(false);
      });
      if (cancelled) return stop();
      unlisten = stop;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [toggle]);

  const active = tabs.find((t) => t.id === tab) ?? tabs[0];

  const onTabKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = tabs[(tabs.indexOf(active) + step + tabs.length) % tabs.length];
    setTab(next.id);
    tabRefs.current[next.id]?.focus();
  };

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden rounded-[20px] bg-[rgba(12,12,18,0.86)] text-white backdrop-blur-xl"
      onPointerEnter={() => !expandedRef.current && toggle(true)}
      onFocus={() => !expandedRef.current && toggle(true)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && expandedRef.current) toggle(false);
      }}
    >
      <div className="shrink-0 p-0.5">
        <Pill />
      </div>
      {expanded && (
        <div className="flex min-h-0 flex-1 flex-col px-2 pb-2">
          <div role="tablist" aria-label="Island sections" className="flex gap-1 pb-2" onKeyDown={onTabKey}>
            {tabs.map(({ id, label }) => (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[id] = el;
                }}
                type="button"
                role="tab"
                id={`island-tab-${id}`}
                aria-selected={active.id === id}
                aria-controls="island-panel"
                tabIndex={active.id === id ? 0 : -1}
                onClick={() => setTab(id)}
                className={`flex-1 rounded-full px-2 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/70 ${
                  active.id === id ? "bg-white/15 text-white" : "text-white/60 hover:bg-white/10 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            role="tabpanel"
            id="island-panel"
            aria-labelledby={`island-tab-${active.id}`}
            tabIndex={0}
            className="min-h-0 flex-1 overflow-y-auto rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <active.Panel />
          </div>
        </div>
      )}
    </div>
  );
}

export function IslandApp() {
  return (
    <IslandDataProvider>
      <Island />
    </IslandDataProvider>
  );
}
