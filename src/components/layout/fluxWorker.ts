import { createFluxRenderer, type FluxMessage } from "./fluxRenderer";

let handle: ((message: FluxMessage) => void) | null = null;

self.onmessage = (event: MessageEvent<FluxMessage | { type: "init"; canvas: OffscreenCanvas }>) => {
  const message = event.data;
  if (message.type !== "init") return handle?.(message);
  handle = createFluxRenderer(message.canvas);
  if (!handle) self.postMessage("failed");
};
