import { useCallback, useEffect, useState, type ComponentType, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { islandApi } from "./api";
import { parseTicker } from "./format";
import { PINNED_TICKER_KEY, QUOTE_RANGE_KEY, TICKERS_KEY, useStored } from "./hooks";
import {
  ISLAND_TABS,
  ISLAND_WARNING_KINDS,
  PILL_ITEMS,
  useIslandSettings,
  visibleTabs,
  type IslandSettings,
  type PillItem,
} from "./settings";
import { CLAUDE_SOUNDS, type ClaudeSound } from "./sounds";
import { QUOTE_RANGES, type IslandTab, type IslandWarningKind, type QuoteRange } from "./types";

type RowComponent = ComponentType<{ title: string; description: string; children: ReactNode }>;

const PILL_LABELS: Record<PillItem, [string, string]> = {
  cpu: ["CPU ring", "Processor load."],
  ram: ["RAM ring", "Memory in use."],
  igpu: ["Integrated GPU ring", "Shown only when the PC has an integrated GPU."],
  dgpu: ["Discrete GPU ring", "Shown only when the PC has a discrete GPU."],
  timer: ["Focus timer", "The countdown while a Pomodoro phase runs."],
  orb: ["Claude orb", "Claude Code status, including the amber needs-you state and the waiting count."],
  ticker: ["Pinned ticker", "The pinned stock and its change."],
  moments: ["Live moments", "Short messages such as a finished Claude task or a warning. They are still kept for the Home tab."],
  converter: ["Conversion progress", "A running conversion, then its result. The pill widens until it is done."],
};

const TAB_LABELS: Record<IslandTab, string> = {
  home: "Home",
  claude: "Claude",
  system: "System",
  stocks: "Stocks",
  focus: "Focus",
  notes: "Notes",
  convert: "Convert",
};

const SOUND_LABELS: Record<ClaudeSound, string> = {
  done: "Claude finished",
  approval: "Claude needs approval",
  error: "Claude error",
};

const WARNING_LABELS: Record<IslandWarningKind, string> = {
  mic: "Microphone",
  camera: "Camera",
  battery: "Battery",
  temp: "Temperature",
  disk: "Disk",
  memory: "Memory",
};

function StocksRows({ Row }: { Row: RowComponent }) {
  const [tickers, setTickers] = useStored(TICKERS_KEY, [] as string[]);
  const [pinned, setPinned] = useStored(PINNED_TICKER_KEY, null as string | null);
  const [range, setRange] = useStored<QuoteRange>(QUOTE_RANGE_KEY, "1d");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const symbol = parseTicker(draft);
    if (!symbol) return setError("Use 1-12 letters, digits or . ^ = -");
    if (tickers.includes(symbol)) return setError(`${symbol} is already listed`);
    setTickers([...tickers, symbol]);
    setDraft("");
    setError(null);
  };

  const remove = (symbol: string) => {
    setTickers(tickers.filter((t) => t !== symbol));
    if (pinned === symbol) setPinned(null);
  };

  return (
    <>
      <Row title="Watchlist" description="Tickers shown in the Stocks tab.">
        <div className="flex flex-col items-end gap-2">
          <form onSubmit={add} className="flex gap-2">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-label="Add ticker"
              aria-invalid={error !== null}
              placeholder="AAPL"
              className="h-8 w-28 text-xs"
            />
            <Button type="submit" variant="outline" size="sm">
              Add
            </Button>
          </form>
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <ul className="flex max-w-xs flex-wrap justify-end gap-1">
            {tickers.map((symbol) => (
              <li key={symbol} className="flex items-center gap-1 rounded-md bg-white/5 py-0.5 pl-2 text-xs">
                {symbol}
                <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => remove(symbol)} aria-label={`Remove ${symbol}`}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </Row>
      <Row title="Pinned ticker" description="The one shown on the pill.">
        <Select value={pinned ?? "none"} onValueChange={(v) => setPinned(v === "none" ? null : v)}>
          <SelectTrigger className="h-8 w-32 text-xs" aria-label="Pinned ticker">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none" className="text-xs">
              None
            </SelectItem>
            {tickers.map((symbol) => (
              <SelectItem key={symbol} value={symbol} className="text-xs">
                {symbol}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Row>
      <Row title="Default range" description="The chart range for quotes.">
        <Select value={range} onValueChange={(v) => setRange(v as QuoteRange)}>
          <SelectTrigger className="h-8 w-32 text-xs" aria-label="Default range">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {QUOTE_RANGES.map((r) => (
              <SelectItem key={r} value={r} className="text-xs">
                {r}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Row>
    </>
  );
}

function HooksRow({ Row }: { Row: RowComponent }) {
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    () =>
      islandApi.claude().then(
        (c) => setInstalled(c.hooksInstalled),
        () => setInstalled(null),
      ),
    [],
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const change = async (install: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await islandApi.claudeHooks(install);
    } catch (err) {
      setError(String(err));
    }
    await refresh();
    setBusy(false);
  };

  return (
    <Row
      title="Claude Code hooks"
      description={`${installed === null ? "Status unknown." : installed ? "Installed." : "Not installed."} This edits the Claude Code settings file; session tracking needs it.${error ? ` Failed: ${error}` : ""}`}
    >
      <Button variant="outline" size="sm" disabled={busy || installed === true} onClick={() => change(true)}>
        Install
      </Button>
      <Button variant="outline" size="sm" disabled={busy || installed === false} onClick={() => change(false)}>
        Remove
      </Button>
    </Row>
  );
}

export function IslandSettingsSection({ Row }: { Row: RowComponent }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [settings, setSettings] = useIslandSettings();

  useEffect(() => {
    islandApi.enabled().then(setEnabled, () => setEnabled(null));
  }, []);

  if (enabled === null) return null;

  const changeEnabled = (on: boolean) =>
    islandApi.setEnabled(on).then(
      () => setEnabled(on),
      (err) => toast.error("Could not change the dynamic island", { description: String(err) }),
    );

  const lastTab = visibleTabs(settings).length === 1 ? visibleTabs(settings)[0] : null;

  const set = <G extends keyof IslandSettings>(group: G, key: keyof IslandSettings[G], on: boolean) =>
    setSettings({ ...settings, [group]: { ...settings[group], [key]: on } });

  return (
    <>
      <Row
        title="Dynamic island"
        description="A small pill at the top of your screen with system stats, Claude status, and a focus timer. Hover it to open."
      >
        <Switch checked={enabled} onCheckedChange={changeEnabled} aria-label="Dynamic island" />
      </Row>
      {enabled && (
        <>
          {PILL_ITEMS.map((item) => (
            <Row key={item} title={PILL_LABELS[item][0]} description={`On the pill. ${PILL_LABELS[item][1]}`}>
              <Switch checked={settings.pill[item]} onCheckedChange={(on) => set("pill", item, on)} aria-label={PILL_LABELS[item][0]} />
            </Row>
          ))}
          {ISLAND_TABS.map((tab) => (
            <Row key={tab} title={`${TAB_LABELS[tab]} tab`} description="In the expanded island. The last tab left on cannot be turned off.">
              <Switch
                checked={settings.tabs[tab]}
                disabled={lastTab === tab && settings.tabs[tab]}
                onCheckedChange={(on) => set("tabs", tab, on)}
                aria-label={`${TAB_LABELS[tab]} tab`}
              />
            </Row>
          ))}
          {ISLAND_WARNING_KINDS.map((kind) => (
            <Row key={kind} title={`${WARNING_LABELS[kind]} warning`} description="Show this warning on the island, including live moments.">
              <Switch checked={settings.warnings[kind]} onCheckedChange={(on) => set("warnings", kind, on)} aria-label={`${WARNING_LABELS[kind]} warning`} />
            </Row>
          ))}
          <Row title="Claude sounds" description="Chimes from the island for Claude Code sessions. Also on the Claude tab.">
            <Switch checked={settings.sounds.enabled} onCheckedChange={(on) => set("sounds", "enabled", on)} aria-label="Claude sounds" />
          </Row>
          {settings.sounds.enabled && CLAUDE_SOUNDS.map((sound) => (
            <Row key={sound} title={`${SOUND_LABELS[sound]} sound`} description="A short chime from the island when a Claude Code session reaches this state.">
              <Switch checked={settings.sounds[sound]} onCheckedChange={(on) => set("sounds", sound, on)} aria-label={`${SOUND_LABELS[sound]} sound`} />
            </Row>
          ))}
          <StocksRows Row={Row} />
          <HooksRow Row={Row} />
        </>
      )}
    </>
  );
}
