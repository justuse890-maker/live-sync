import { ChevronRight } from "lucide-react";

/** One line on Home: the most urgent money warning, or that there is none. */
export function HomeMoneyCheck({ red, amber, headline, onOpen }: { red: number; amber: number; headline: string; onOpen: () => void }) {
  const tone = red > 0 ? "bg-destructive/10" : amber > 0 ? "bg-warning/15" : "bg-card border border-border";
  const label = red > 0 ? `Money check · ${red} red ${red === 1 ? "flag" : "flags"}` : amber > 0 ? `Money check · ${amber} to watch` : "Money check";
  return (
    <button onClick={onOpen} className={`flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left active:scale-[0.99] transition-transform ${tone}`}>
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-muted-foreground">{label}</span>
        <span className="block text-[13px] font-semibold text-foreground">{headline}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
}
