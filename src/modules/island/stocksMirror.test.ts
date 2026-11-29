import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ stocks: vi.fn(), setStocks: vi.fn() }));
vi.mock("./api", () => ({ islandApi: api }));

import { PINNED_TICKER_KEY, QUOTE_RANGE_KEY, TICKERS_KEY, restoreStocks } from "./hooks";

describe("restoreStocks", () => {
  beforeEach(() => {
    localStorage.clear();
    api.stocks.mockReset();
    api.setStocks.mockReset().mockResolvedValue(undefined);
  });

  it("refills missing keys from settings.json and keeps existing ones", async () => {
    localStorage.setItem(QUOTE_RANGE_KEY, JSON.stringify("5d"));
    api.stocks.mockResolvedValue({ tickers: ["AAPL", "MSFT"], pinnedTicker: "AAPL", quoteRange: "1y" });
    await restoreStocks();
    expect(JSON.parse(localStorage.getItem(TICKERS_KEY)!)).toEqual(["AAPL", "MSFT"]);
    expect(JSON.parse(localStorage.getItem(PINNED_TICKER_KEY)!)).toBe("AAPL");
    expect(JSON.parse(localStorage.getItem(QUOTE_RANGE_KEY)!)).toBe("5d");
    expect(api.setStocks).not.toHaveBeenCalled();
  });

  it("saves the current watchlist when settings.json has none yet", async () => {
    localStorage.setItem(TICKERS_KEY, JSON.stringify(["NVDA"]));
    api.stocks.mockResolvedValue(null);
    await restoreStocks();
    expect(api.setStocks).toHaveBeenCalledWith({ tickers: ["NVDA"], pinnedTicker: null, quoteRange: null });
  });

  it("does nothing when neither side has stocks", async () => {
    api.stocks.mockResolvedValue(null);
    await restoreStocks();
    expect(api.setStocks).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });
});
