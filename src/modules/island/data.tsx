import { createContext, useContext, type ReactNode } from "react";
import { islandApi } from "./api";
import { useIslandSnapshot, usePolled } from "./hooks";
import type { IslandClaude, IslandSnapshot, IslandStats, IslandWarning } from "./types";

export interface IslandData {
  stats: IslandStats | null;
  claude: IslandClaude | null;
  warnings: IslandWarning[];
  snapshot: IslandSnapshot | null;
}

const EMPTY: IslandData = { stats: null, claude: null, warnings: [], snapshot: null };
const IslandDataContext = createContext<IslandData>(EMPTY);

export function IslandDataProvider({ children }: { children: ReactNode }) {
  const stats = usePolled(islandApi.stats, 2000);
  const claude = usePolled(islandApi.claude, 1500);
  const warnings = usePolled(islandApi.warnings, 5000) ?? EMPTY.warnings;
  const snapshot = useIslandSnapshot();
  return (
    <IslandDataContext.Provider value={{ stats, claude, warnings, snapshot }}>{children}</IslandDataContext.Provider>
  );
}

export function useIslandData(): IslandData {
  return useContext(IslandDataContext);
}
