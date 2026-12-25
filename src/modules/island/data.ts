import { createContext, useContext } from "react";
import type { IslandClaude, IslandSnapshot, IslandStats, IslandWarning } from "./types";

export interface IslandData {
  stats: IslandStats | null;
  claude: IslandClaude | null;
  warnings: IslandWarning[];
  warningsReady: boolean;
  snapshot: IslandSnapshot | null;
  hidden: boolean;
}

export const EMPTY_ISLAND_DATA: IslandData = {
  stats: null,
  claude: null,
  warnings: [],
  warningsReady: false,
  snapshot: null,
  hidden: false,
};

export const IslandDataContext = createContext<IslandData>(EMPTY_ISLAND_DATA);

export function useIslandData(): IslandData {
  return useContext(IslandDataContext);
}
