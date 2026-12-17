import { useEffect, useId, useState } from "react";

const RENDER_MS = 200;

async function draw(id: string, code: string): Promise<string> {
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "dark", suppressErrorRendering: true });
  return (await mermaid.render(id, code)).svg;
}

export default function Diagram({ code }: { code: string }) {
  const id = `diagram-${useId().replace(/\W/g, "")}`;
  const [svg, setSvg] = useState("");

  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      draw(id, code).then(
        (next) => live && setSvg(next),
        () => {},
      );
    }, RENDER_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [id, code]);

  if (!svg) return <pre className="font-mono"><code>{code}</code></pre>;
  return <div role="img" aria-label="Diagram" className="not-prose my-3 overflow-x-auto rounded-md bg-background/60 p-3 [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}
