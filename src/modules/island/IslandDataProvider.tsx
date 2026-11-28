import { useMemo, type ReactNode } from "react";
import { islandApi } from "./api";
import { EMPTY_ISLAND_DATA, IslandDataContext } from "./data";
import { useIslandSnapshot, usePolled } from "./hooks";
import { useIslandSettings } from "./settings";

export function IslandDataProvider({ children }: { children: ReactNode }) {
  const stats = usePolled(islandApi.stats, 2000);
  const claude = usePolled(islandApi.claude, 1500);
  const warnings = usePolled(islandApi.warnings, 5000);
  const snapshot = useIslandSnapshot();
  const [settings] = useIslandSettings();
  const wanted = useMemo(() => (warnings ?? EMPTY_ISLAND_DATA.warnings).filter((w) => settings.warnings[w.kind]), [warnings, settings]);
  return (
    <IslandDataContext.Provider
      value={{
        stats,
        claude,
        warnings: wanted,
        warningsReady: warnings !== null,
        snapshot,
      }}
    >
      {children}
    </IslandDataContext.Provider>
  );
}
