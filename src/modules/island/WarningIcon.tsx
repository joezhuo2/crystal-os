import { useRef, useState } from "react";
import { Camera, HardDrive, MemoryStick, Mic, Thermometer, TriangleAlert, BatteryWarning, type LucideIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { IslandWarning, IslandWarningKind } from "./types";

const THEME: Record<IslandWarningKind, { Icon: LucideIcon; color: string; label: string }> = {
  mic: { Icon: Mic, color: "#f87171", label: "Microphone" },
  camera: { Icon: Camera, color: "#fb923c", label: "Camera" },
  battery: { Icon: BatteryWarning, color: "#fbbf24", label: "Battery" },
  temp: { Icon: Thermometer, color: "#f97316", label: "Temperature" },
  disk: { Icon: HardDrive, color: "#bae6fd", label: "Disk" },
  memory: { Icon: MemoryStick, color: "#38bdf8", label: "Memory" },
};

export function WarningIcon({ warnings }: { warnings: IslandWarning[] }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number>();
  if (warnings.length === 0) return null;

  const show = () => {
    window.clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), 150);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${warnings.length} ${warnings.length === 1 ? "warning" : "warnings"}`}
          onMouseEnter={show}
          onMouseLeave={hide}
          onFocus={show}
          onBlur={hide}
          className="flex h-6 w-6 items-center justify-center rounded-full text-amber-400 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <TriangleAlert className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        onMouseEnter={show}
        onMouseLeave={hide}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="w-64 max-h-60 space-y-1.5 overflow-y-auto border-white/10 bg-black/80 p-2 text-xs text-white backdrop-blur-xl"
      >
        {warnings.map((w, i) => {
          const { Icon, color, label } = THEME[w.kind];
          return (
            <div
              key={`${w.kind}-${i}`}
              className="flex items-start gap-2 rounded-md border px-2 py-1.5"
              style={{ borderColor: `${color}55`, backgroundColor: `${color}1a` }}
            >
              <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color }} aria-label={label} />
              <div className="min-w-0">
                <div className="font-medium">{w.message}</div>
                {w.detail && <div className="text-white/60">{w.detail}</div>}
              </div>
            </div>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
