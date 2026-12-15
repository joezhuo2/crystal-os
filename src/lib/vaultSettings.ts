import { useSyncExternalStore } from "react";
import type { AiChoice, AiProvider } from "./ai";

export const VAULT_SETTINGS_KEY = "crystal-os-vault";

export interface VaultSettings {
  aiProvider: AiChoice;
  aiModel: string;
}

const AI_CHOICES: readonly AiChoice[] = ["none", "claude", "nim", "omniroute"];

export function parseVaultSettings(raw: string | null): VaultSettings {
  let s: Record<string, unknown> = {};
  try {
    const data: unknown = raw ? JSON.parse(raw) : null;
    if (data && typeof data === "object") s = data as Record<string, unknown>;
  } catch {
    s = {};
  }
  return {
    aiProvider: AI_CHOICES.includes(s.aiProvider as AiChoice) ? (s.aiProvider as AiChoice) : "none",
    aiModel: typeof s.aiModel === "string" && /^[\w.:/-]{0,120}$/.test(s.aiModel.trim()) ? s.aiModel.trim() : "",
  };
}

const load = () => {
  try {
    return parseVaultSettings(localStorage.getItem(VAULT_SETTINGS_KEY));
  } catch {
    return parseVaultSettings(null);
  }
};

let state = load();
const listeners = new Set<() => void>();

function set(patch: Partial<VaultSettings>) {
  state = parseVaultSettings(JSON.stringify({ ...state, ...patch }));
  try {
    localStorage.setItem(VAULT_SETTINGS_KEY, JSON.stringify(state));
  } catch {
    // Storage blocked: the change still applies for this session.
  }
  listeners.forEach((l) => l());
}

export const vaultSettings = {
  getState: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  setAiProvider: (aiProvider: AiChoice) => set({ aiProvider }),
  setAiModel: (aiModel: string) => set({ aiModel }),
};

export const useVaultSettings = () => useSyncExternalStore(vaultSettings.subscribe, vaultSettings.getState);

export const vaultAi = (): { provider: AiProvider; model: string } | null =>
  state.aiProvider === "none" ? null : { provider: state.aiProvider, model: state.aiModel };
