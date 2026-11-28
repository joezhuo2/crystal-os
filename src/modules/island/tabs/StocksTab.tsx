import { useState, type FormEvent } from "react";
import { Pin, PinOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlideEffect } from "@/components/crystal/GlideEffect";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatSignedPercent, parseTicker } from "../format";
import { PINNED_TICKER_KEY, QUOTE_RANGE_KEY, TICKERS_KEY, useQuote, useStored } from "../hooks";
import { Sparkline } from "../Sparkline";
import { QUOTE_RANGES, type QuoteRange } from "../types";

const iconButton =
  "inline-flex size-6 items-center justify-center rounded text-white/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function formatPrice(price: number, currency: string | null): string {
  try {
    return new Intl.NumberFormat(undefined, currency ? { style: "currency", currency } : { maximumFractionDigits: 2 }).format(price);
  } catch {
    return `${price.toFixed(2)} ${currency ?? ""}`.trim();
  }
}

function TickerRow({
  symbol,
  range,
  pinned,
  onPin,
  onRemove,
}: {
  symbol: string;
  range: QuoteRange;
  pinned: boolean;
  onPin: () => void;
  onRemove: () => void;
}) {
  const { quote, stale } = useQuote(symbol, range);
  const up = quote !== null && quote.changePct >= 0;

  return (
    <li className="island-enter flex items-center gap-2 rounded-lg bg-white/5 px-2 py-1 text-xs">
      <span className="w-16 shrink-0 truncate font-medium text-white">{symbol}</span>
      {quote ? (
        <span className={cn("island-enter flex min-w-0 flex-1 items-center gap-2 transition-opacity duration-200 ease-out", stale && "opacity-40")}>
          <AnimatedNumber
            value={quote.price}
            format={(value) => formatPrice(value, quote.currency)}
            className="min-w-0 flex-1 truncate text-white/90"
          />
          <AnimatedNumber
            value={quote.changePct}
            format={formatSignedPercent}
            className={cn("w-16 shrink-0 text-right transition-colors duration-200", up ? "text-green-300" : "text-red-300")}
          />
          <Sparkline key={quote.range} values={quote.points} up={up} label={`${symbol} ${quote.range} price graph`} />
        </span>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-2" role="status" aria-label={`Loading ${symbol}`}>
          <Skeleton className="h-3 flex-1" />
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-5 w-16" />
        </span>
      )}
      <button
        type="button"
        className={cn(iconButton, pinned && "text-amber-300")}
        aria-label={pinned ? `Unpin ${symbol}` : `Pin ${symbol}`}
        aria-pressed={pinned}
        onClick={onPin}
      >
        {pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
      </button>
      <button type="button" className={iconButton} aria-label={`Remove ${symbol}`} onClick={onRemove}>
        <X className="size-3.5" />
      </button>
    </li>
  );
}

export function StocksTab() {
  const [tickers, setTickers] = useStored(TICKERS_KEY, [] as string[]);
  const [range, setRange] = useStored<QuoteRange>(QUOTE_RANGE_KEY, "1d");
  const [pinned, setPinned] = useStored(PINNED_TICKER_KEY, null as string | null);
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
    <div className="min-w-0">
      <div className="space-y-2 p-2">
        <form onSubmit={add} className="flex gap-2">
          <label htmlFor="island-ticker-input" className="sr-only">
            Add ticker
          </label>
          <Input
            id="island-ticker-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add ticker, e.g. AAPL"
            maxLength={24}
            aria-invalid={error !== null}
            aria-describedby={error ? "island-ticker-error" : undefined}
            className="h-7 bg-white/5 px-2 text-xs md:text-xs"
          />
          <Button type="submit" size="sm" className="h-7 px-3 text-xs">
            Add
          </Button>
        </form>
        {error && (
          <p id="island-ticker-error" role="alert" className="island-enter text-xs text-red-300">
            {error}
          </p>
        )}
        <GlideEffect role="group" aria-label="Price range" className="island-glide flex gap-1">
          {QUOTE_RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={r === range}
              data-active={r === range}
              onClick={() => setRange(r)}
              className={cn(
                "flex-1 rounded-full px-1 py-0.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                r === range ? "text-white" : "text-white/60 hover:text-white",
              )}
            >
              {r}
            </button>
          ))}
        </GlideEffect>
        {tickers.length === 0 ? (
          <p className="island-enter p-3 text-center text-xs text-white/60">Add a ticker to start a watchlist.</p>
        ) : (
          <ul className="space-y-1">
            {tickers.map((symbol) => (
              <TickerRow
                key={symbol}
                symbol={symbol}
                range={range}
                pinned={pinned === symbol}
                onPin={() => setPinned(pinned === symbol ? null : symbol)}
                onRemove={() => remove(symbol)}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
