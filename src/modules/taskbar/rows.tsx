import type { ComponentType, ReactNode } from "react";

export type RowComponent = ComponentType<{ title: string; description: string; children: ReactNode }>;

export function Heading({ children }: { children: string }) {
  return <h3 className="pb-1 pt-5 text-xs uppercase tracking-widest text-muted-foreground">{children}</h3>;
}
