import { ChevronRight } from "lucide-react";
import type { Hero } from "../../lib/homeHero";
import { inr } from "../types";

/** The one number on Home: what is free to spend this month. Tapping it shows the working. */
export function HomeSafeToSpend({ hero, isCurrentMonth, monthLabel, onOpenMath, onAddIncome }: {
  hero: Hero; isCurrentMonth: boolean; monthLabel: string; onOpenMath: () => void; onAddIncome: () => void;
}) {
  if (!(hero.moneyIn > 0)) {
    return (
      <section aria-label="Safe to spend">
        <div className="text-[13px] text-muted-foreground">Safe to spend</div>
        <p className="mt-1 text-[15px] text-foreground leading-snug">No income added for {monthLabel} yet.</p>
        <button onClick={onAddIncome} className="mt-3 rounded-full bg-primary text-primary-foreground px-5 py-2.5 text-[13px] font-semibold active:scale-95 transition-transform">Add income</button>
      </section>
    );
  }
  const short = hero.free < 0;
  const parts = [`${inr(hero.moneyIn)} in`, `${inr(hero.spent)} spent`];
  if (isCurrentMonth) parts.push(`${inr(hero.stillToPay)} bills left`);
  return (
    <button onClick={onOpenMath} className="block w-full text-left active:opacity-80 transition-opacity" aria-label={`${short ? "Short by" : "Safe to spend"} ${inr(Math.abs(hero.free))}. Show how this is worked out`}>
      <div className="flex items-center gap-1 text-[13px] text-muted-foreground">{short ? "Short by" : "Safe to spend"} <ChevronRight className="size-3.5" aria-hidden /></div>
      <div className={`mt-0.5 whitespace-nowrap font-bold leading-none ${short ? "text-destructive" : "text-foreground"}`} style={{ fontSize: 44, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>
        {inr(Math.abs(hero.free))}
      </div>
      <div className="mt-2 text-xs text-muted-foreground">{parts.join(" · ")}</div>
      <div className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full bg-foreground" style={{ width: `${hero.spentPct}%` }} />
        <div className="h-full bg-warning" style={{ width: `${hero.duePct}%` }} />
        <div className="h-full bg-brand" style={{ width: `${hero.freePct}%` }} />
      </div>
    </button>
  );
}
