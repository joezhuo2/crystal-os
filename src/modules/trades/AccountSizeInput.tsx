import { useEffect, useState } from "react";
import { NumberInput } from "@/components/ui/number-input";

export function AccountSizeInput({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const [draft, setDraft] = useState(value === null ? "" : String(value));
  useEffect(() => setDraft(value === null ? "" : String(value)), [value]);
  const commit = () => {
    const next = draft.trim() === "" ? null : Number(draft);
    if (next !== null && !(next > 0)) return setDraft(value === null ? "" : String(value));
    if (next !== value) onChange(next);
  };
  return (
    <NumberInput
      aria-label="Account size"
      min={0}
      step="any"
      value={draft}
      placeholder="Not set"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className="w-36 text-right"
    />
  );
}
