import { useEffect, useRef, useState } from "react";

export const NOTE_ATTACHMENT = /\.(pdf|png|jpe?g)$/i;

export const fileName = (path: string) => path.split(/[\\/]/).pop() || path;

export const quotePath = (path: string) => (/\s/.test(path) ? `"${path}"` : path);

export function withPaths(draft: string, paths: string[]): string {
  return [draft.trimEnd(), ...paths.map(quotePath)].filter(Boolean).join(" ");
}

export function useFileDrop<T extends HTMLElement>(onDrop: (paths: string[]) => void) {
  const ref = useRef<T>(null);
  const [state, setState] = useState<"idle" | "dragging" | "over">("idle");
  const handler = useRef(onDrop);
  handler.current = onDrop;

  useEffect(() => {
    let alive = true;
    let stop = () => {};
    const inside = (position: { x: number; y: number }) => {
      const hit = document.elementFromPoint(position.x / window.devicePixelRatio, position.y / window.devicePixelRatio);
      const zone = ref.current?.closest("[data-drop-zone]") ?? ref.current;
      return !!hit && !!zone?.contains(hit);
    };
    import("@tauri-apps/api/webview")
      .then(({ getCurrentWebview }) =>
        getCurrentWebview().onDragDropEvent(({ payload }) => {
          if (payload.type === "leave") return setState("idle");
          const over = inside(payload.position);
          if (payload.type !== "drop") return setState(over ? "over" : "dragging");
          setState("idle");
          if (over && payload.paths.length) handler.current(payload.paths);
        }),
      )
      .then((unlisten) => (alive ? (stop = unlisten) : unlisten()))
      .catch(() => undefined);
    return () => {
      alive = false;
      stop();
    };
  }, []);

  return { ref, state };
}
