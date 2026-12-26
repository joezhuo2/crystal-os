import { Suspense, lazy } from "react";
import { useTaskbar } from "./store";

const Bridge = lazy(() => import("./bridge"));

export function TaskbarBridge() {
  return useTaskbar()?.config.enabled ? (
    <Suspense fallback={null}>
      <Bridge />
    </Suspense>
  ) : null;
}
