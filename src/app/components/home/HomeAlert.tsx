import { ChevronRight } from "lucide-react";
import type { HomeAlert as Alert } from "../../lib/homeAlert";

/** The single most urgent thing, or nothing at all. */
export function HomeAlert({ alert, onOpen }: { alert: Alert | null; onOpen: (target: Alert["target"]) => void }) {
  if (!alert) return null;
  const tone = alert.kind === "overdue" ? "bg-destructive/10 text-destructive" : "bg-warning/15 text-foreground";
  return (
    <button onClick={() => onOpen(alert.target)} className={`flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-[13px] font-semibold active:scale-[0.99] transition-transform ${tone}`}>
      <span className="min-w-0">{alert.text}</span>
      <ChevronRight className="size-4 shrink-0" aria-hidden />
    </button>
  );
}
