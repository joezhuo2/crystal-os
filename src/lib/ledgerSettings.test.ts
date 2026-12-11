import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_LEDGER_SETTINGS, LEDGER_SETTINGS_KEY, ledgerAi, ledgerSettings, parseLedgerSettings } from "./ledgerSettings";

beforeEach(() => {
  localStorage.clear();
  ledgerSettings._reset();
});

describe("ledger settings", () => {
  it("defaults to dollars, no account size and SPY", () => {
    expect(ledgerSettings.getState()).toEqual(DEFAULT_LEDGER_SETTINGS);
  });

  it("persists changes across a reload", () => {
    ledgerSettings.setUnit("r");
    ledgerSettings.setAccountSize(25_000);
    expect(ledgerSettings.setBenchmark(" qqq ")).toBe(true);
    ledgerSettings._reset();
    expect(ledgerSettings.getState()).toEqual({ ...DEFAULT_LEDGER_SETTINGS, unit: "r", accountSize: 25_000, benchmark: "QQQ" });
    expect(JSON.parse(localStorage.getItem(LEDGER_SETTINGS_KEY) ?? "null")).toEqual({ ...DEFAULT_LEDGER_SETTINGS, unit: "r", accountSize: 25_000, benchmark: "QQQ" });
  });

  it("refuses a bad benchmark and clears a non-positive account size", () => {
    expect(ledgerSettings.setBenchmark("A/B")).toBe(false);
    expect(ledgerSettings.setBenchmark("")).toBe(false);
    ledgerSettings.setAccountSize(1000);
    ledgerSettings.setAccountSize(-5);
    expect(ledgerSettings.getState()).toEqual(DEFAULT_LEDGER_SETTINGS);
  });

  it("falls back to defaults for anything malformed", () => {
    expect(parseLedgerSettings(null)).toEqual(DEFAULT_LEDGER_SETTINGS);
    expect(parseLedgerSettings("nope")).toEqual(DEFAULT_LEDGER_SETTINGS);
    expect(parseLedgerSettings(JSON.stringify({ unit: "euros", accountSize: "10", benchmark: "bad symbol" }))).toEqual(DEFAULT_LEDGER_SETTINGS);
    expect(parseLedgerSettings(JSON.stringify({ unit: "r", accountSize: 5000, benchmark: "^gspc" }))).toEqual({ ...DEFAULT_LEDGER_SETTINGS, unit: "r", accountSize: 5000, benchmark: "^GSPC" });
  });

  it("keeps AI off by default and stores the Ledger provider and model", () => {
    expect(ledgerAi()).toBeNull();
    ledgerSettings.setAiProvider("claude");
    ledgerSettings.setAiModel(" claude-haiku-5-5 ");
    ledgerSettings._reset();
    expect(ledgerAi()).toEqual({ provider: "claude", model: "claude-haiku-5-5" });
    ledgerSettings.setAiModel("bad model!");
    ledgerSettings.setAiProvider("none");
    expect(ledgerAi()).toBeNull();
    expect(ledgerSettings.getState().aiModel).toBe("");
    expect(parseLedgerSettings(JSON.stringify({ aiProvider: "gpt" })).aiProvider).toBe("none");
  });
});
