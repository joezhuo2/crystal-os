import { useMemo, type ReactNode } from "react";
import { islandApi } from "./api";
import { EMPTY_ISLAND_DATA, IslandDataContext } from "./data";
import { islandIntervals, useIslandClaude, useIslandHidden, useIslandSnapshot, usePolled } from "./hooks";
import { useIslandSettings } from "./settings";

export function IslandDataProvider({ expanded, children }: { expanded: boolean; children: ReactNode }) {
  const hidden = useIslandHidden();
  const every = islandIntervals(expanded, hidden);
  const stats = usePolled(islandApi.stats, every.stats ?? 0, every.stats !== null, "", true);
  const claude = useIslandClaude(every.claude);
  const warnings = usePolled(islandApi.warnings, every.warnings ?? 0, every.warnings !== null, "", true);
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
        hidden,
      }}
    >
      {children}
    </IslandDataContext.Provider>
  );
}
