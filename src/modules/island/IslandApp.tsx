import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { LazyMotion, MotionConfig } from "framer-motion";
import { Activity, ArrowLeftRight, Bot, Home, NotebookPen, Timer, TrendingUp, type LucideIcon } from "lucide-react";
import { GlideEffect } from "@/components/crystal/GlideEffect";
import { GlassTip } from "@/components/ui/glass-tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import { IslandDataProvider } from "./IslandDataProvider";
import { islandApi } from "./api";
import { CONVERTER_FILES_EVENT, CONVERTER_PING_EVENT, CONVERTER_READY_EVENT } from "./converter/api";
import { ConvertPanel, converterFiles, useConverter, useConverterDismiss } from "./converter/useConverter";
import { ISLAND_TAB_KEY, useStored } from "./hooks";
import { Pill } from "./Pill";
import { useIslandSettings, visibleTabs } from "./settings";
import { ClaudeTab } from "./tabs/ClaudeTab";
import { ConvertTab } from "./tabs/ConvertTab";
import { FocusTab } from "./tabs/FocusTab";
import { HomeTab } from "./tabs/HomeTab";
import { NotesTab } from "./tabs/NotesTab";
import { StocksTab } from "./tabs/StocksTab";
import { SystemTab } from "./tabs/SystemTab";
import type { IslandTab } from "./types";
import "./island.css";

const POINTER_IN_EVENT = "island://pointer-in";
const POINTER_OUT_EVENT = "island://pointer-out";
const COLLAPSE_MS = 220;
const SPRING_MS = 400;
const PILL_CLIP = "inset(0 70px 364px 70px round 18px)";
const WIDE_PILL_CLIP = "inset(0 10px 364px 10px round 18px)";
const PANEL_CLIP = "inset(0 round 20px)";

const TABS: { id: IslandTab; label: string; Icon: LucideIcon; Panel: () => React.ReactNode }[] = [
  { id: "home", label: "Home", Icon: Home, Panel: HomeTab },
  { id: "claude", label: "Claude", Icon: Bot, Panel: ClaudeTab },
  { id: "system", label: "System", Icon: Activity, Panel: SystemTab },
  { id: "stocks", label: "Stocks", Icon: TrendingUp, Panel: StocksTab },
  { id: "focus", label: "Focus", Icon: Timer, Panel: FocusTab },
  { id: "notes", label: "Notes", Icon: NotebookPen, Panel: NotesTab },
  { id: "convert", label: "Convert", Icon: ArrowLeftRight, Panel: ConvertTab },
];

const loadMotionFeatures = () => import("@/lib/motionFeaturesLite").then((mod) => mod.default);

function typingInField(): boolean {
  const el = document.activeElement;
  return (
    document.hasFocus() &&
    (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el as HTMLElement | null)?.isContentEditable === true)
  );
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Island() {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [tab, setTab] = useStored<IslandTab>(ISLAND_TAB_KEY, "home");
  const [opening, setOpening] = useState<IslandTab | null>(null);
  const dragOpens = useRef(false);
  const [settings] = useIslandSettings();
  const converter = useConverter();
  useConverterDismiss(converter, shown);
  const wide = converter.phase !== "idle";
  const tabs = useMemo(() => {
    const ids = visibleTabs(settings);
    return TABS.filter((t) => ids.includes(t.id));
  }, [settings]);
  const openRef = useRef(false);
  const shownRef = useRef(false);
  const closeTimer = useRef<number>();
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const show = useCallback((next: boolean) => {
    shownRef.current = next;
    setShown(next);
  }, []);

  const expand = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    if (openRef.current) return show(true);
    openRef.current = true;
    dragOpens.current = true;
    setOpen(true);
    islandApi.setExpanded(true).catch(() => undefined);
    requestAnimationFrame(() => openRef.current && show(true));
  }, [show]);

  const collapse = useCallback(() => {
    if (!openRef.current) return void islandApi.setExpanded(false).catch(() => undefined);
    if (!shownRef.current) return;
    show(false);
    islandApi.setExpanded(false).catch(() => undefined);
    closeTimer.current = window.setTimeout(
      () => {
        openRef.current = false;
        dragOpens.current = false;
        setOpen(false);
        setOpening(null);
      },
      reducedMotion() ? 0 : COLLAPSE_MS,
    );
  }, [show]);

  useEffect(() => {
    islandApi.setExpanded(false).catch(() => undefined);
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    import("@tauri-apps/api/event").then(async ({ listen, emit }) => {
      const ready = () => void emit(CONVERTER_READY_EVENT).catch(() => undefined);
      const stops = await Promise.all([
        listen(CONVERTER_PING_EVENT, ready),
        listen(POINTER_IN_EVENT, expand),
        listen(POINTER_OUT_EVENT, () => {
          if (!typingInField()) collapse();
        }),
        listen<{ paths: string[] }>(CONVERTER_FILES_EVENT, ({ payload }) => {
          converterFiles.add(payload.paths);
          setOpening("convert");
          expand();
        }),
      ]);
      const stop = () => stops.forEach((fn) => fn());
      if (cancelled) return stop();
      unlisten = stop;
      ready();
    });
    return () => {
      cancelled = true;
      unlisten?.();
      window.clearTimeout(closeTimer.current);
    };
  }, [expand, collapse]);

  useEffect(() => {
    let alive = true;
    let stop = () => {};
    let springTab: Element | null = null;
    let springTimer: number | undefined;
    const springTo = (position: { x: number; y: number } | null) => {
      const hit = position && document.elementFromPoint(position.x / window.devicePixelRatio, position.y / window.devicePixelRatio);
      const tab = hit?.closest('[role="tab"]') ?? null;
      if (tab === springTab) return;
      window.clearTimeout(springTimer);
      springTab = tab;
      if (tab) springTimer = window.setTimeout(() => setOpening(tab.id.replace("island-tab-", "") as IslandTab), SPRING_MS);
    };
    import("@tauri-apps/api/webview")
      .then(({ getCurrentWebview }) =>
        getCurrentWebview().onDragDropEvent(({ payload }) => {
          springTo(payload.type === "over" && openRef.current ? payload.position : null);
          if ((payload.type === "leave" || payload.type === "drop") && !openRef.current) {
            dragOpens.current = false;
            return setOpening(null);
          }
          const files = payload.type === "over" || (payload.type === "enter" && payload.paths.length > 0);
          if (!files || (openRef.current && !dragOpens.current)) return;
          dragOpens.current = false;
          setOpening("convert");
        }),
      )
      .then((unlisten) => (alive ? (stop = unlisten) : unlisten()))
      .catch(() => undefined);
    return () => {
      alive = false;
      stop();
      window.clearTimeout(springTimer);
    };
  }, []);

  const panel = useMemo(() => ({ close: collapse }), [collapse]);
  const active = tabs.find((t) => t.id === opening) ?? tabs.find((t) => t.id === tab) ?? tabs[0];
  const choose = (id: IslandTab) => {
    setOpening(null);
    setTab(id);
  };

  const onTabKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = tabs[(tabs.indexOf(active) + step + tabs.length) % tabs.length];
    choose(next.id);
    tabRefs.current[next.id]?.focus();
  };

  return (
    <IslandDataProvider expanded={open}>
    <div
      className="relative h-screen w-screen overflow-hidden"
      onPointerEnter={expand}
      onPointerMove={() => {
        dragOpens.current = false;
      }}
      onFocus={expand}
      onKeyDown={(e) => {
        if (e.key === "Escape") collapse();
      }}
    >
      <div
        className="island-shell absolute inset-0 flex flex-col bg-[rgba(12,12,18,0.92)] text-white"
        style={{ clipPath: shown ? PANEL_CLIP : wide ? WIDE_PILL_CLIP : PILL_CLIP }}
      >
        <div className={`mx-auto ${wide ? "w-[420px]" : "w-[300px]"} shrink-0 cursor-grab p-0.5`} data-tauri-drag-region="deep">
          <Pill converter={converter} />
        </div>
        {open && (
          <div
            className="island-panel flex min-h-0 flex-1 flex-col px-2 pb-2"
            style={{ opacity: shown ? 1 : 0, transform: shown ? "none" : "translateY(-6px)" }}
          >
            <GlideEffect role="tablist" aria-label="Island sections" className="island-glide mb-2 flex gap-1" onKeyDown={onTabKey}>
              {tabs.map(({ id, label, Icon }) => (
                <GlassTip key={id} label={label} side="bottom">
                <button
                  ref={(el) => {
                    tabRefs.current[id] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`island-tab-${id}`}
                  aria-label={label}
                  aria-selected={active.id === id}
                  aria-controls="island-panel"
                  tabIndex={active.id === id ? 0 : -1}
                  onClick={() => choose(id)}
                  className={`flex h-7 flex-1 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/70 ${
                    active.id === id ? "text-white" : "text-white/55 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </button>
                </GlassTip>
              ))}
            </GlideEffect>
            <div
              role="tabpanel"
              id="island-panel"
              aria-labelledby={`island-tab-${active.id}`}
              tabIndex={0}
              className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              <div key={active.id} className="island-enter h-full min-w-0">
                <ConvertPanel.Provider value={panel}>
                  <active.Panel />
                </ConvertPanel.Provider>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
    </IslandDataProvider>
  );
}

export function IslandApp() {
  return (
    <LazyMotion features={loadMotionFeatures}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider>
          <Island />
        </TooltipProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
