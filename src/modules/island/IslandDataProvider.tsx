import type { ReactNode } from "react";
import { islandApi } from "./api";
import { EMPTY_ISLAND_DATA, IslandDataContext } from "./data";
import { useIslandSnapshot, usePolled } from "./hooks";

export function IslandDataProvider({ children }: { children: ReactNode }) {
  const stats = usePolled(islandApi.stats, 2000);
  const claude = usePolled(islandApi.claude, 1500);
  const warnings = usePolled(islandApi.warnings, 5000);
  const snapshot = useIslandSnapshot();
  return (
    <IslandDataContext.Provider
      value={{
        stats,
        claude,
        warnings: warnings ?? EMPTY_ISLAND_DATA.warnings,
        warningsReady: warnings !== null,
        snapshot,
      }}
    >
      {children}
    </IslandDataContext.Provider>
  );
}
