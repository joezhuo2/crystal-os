import { m } from "framer-motion";

export function PillTabs<T extends string>({
  items,
  value,
  onChange,
  label,
  pillId,
  radio,
  className = "flex-wrap",
}: {
  items: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  pillId: string;
  radio?: boolean;
  className?: string;
}) {
  return (
    <div role={radio ? "radiogroup" : "tablist"} aria-label={label} className={`inline-flex max-w-full glass-card p-1 gap-1 self-start ${className}`}>
      {items.map((s) => {
        const active = s.id === value;
        return (
          <button
            key={s.id}
            type="button"
            role={radio ? "radio" : "tab"}
            aria-selected={radio ? undefined : active}
            aria-checked={radio ? active : undefined}
            onClick={() => onChange(s.id)}
            className={`relative rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {active && <m.span layoutId={pillId} className="absolute inset-0 rounded-lg bg-primary" transition={{ type: "spring", bounce: 0, duration: 0.3 }} />}
            <span className="relative z-10">
              {s.label}
              {!!s.count && <span className="ml-1.5 text-xs opacity-70">{s.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
