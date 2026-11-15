import { ChevronRight } from "lucide-react";
import { Header, Screen } from "../Shell";
import { ScreenId } from "../types";
import { useMoneyCheck } from "../../lib/useMoneyCheck";
import type { CheckLevel } from "../../lib/moneyCheck";

const DOT: Record<CheckLevel, string> = { red: "bg-destructive", amber: "bg-warning", green: "bg-success", unknown: "bg-muted-foreground" };
const WORD: Record<CheckLevel, string> = { red: "Act now", amber: "Watch", green: "Fine", unknown: "Not known" };

/** The money mentor: what could hurt you, in order of urgency, with one thing to do about each. */
export function MoneyCheck({ onBack, go }: { onBack: () => void; go: (id: ScreenId) => void }) {
  const r = useMoneyCheck();
  return (
    <>
      <Header title="Money check" showBack onBack={onBack} right={<div className="size-8" />} />
      <Screen>
        <div className="px-5 pt-2 space-y-5">
          <div>
            <div className="text-[13px] text-muted-foreground">{r.red > 0 ? `${r.red} red ${r.red === 1 ? "flag" : "flags"}` : r.amber > 0 ? `${r.amber} to watch` : r.known === 0 ? "Not enough data yet" : "All clear"}</div>
            <h2 className="mt-1 text-xl font-bold leading-snug text-foreground">{r.headline}</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Worked out on this phone from what you've recorded. The more you add (income, savings, loans, cards, insurance), the more accurate this is.</p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
            {r.checks.map((c) => (
              <button key={c.id} onClick={() => go(c.screen as ScreenId)} className="block w-full px-4 py-4 text-left active:bg-muted transition-colors">
                <div className="flex items-start gap-3">
                  <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${DOT[c.level]}`} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{WORD[c.level]}</div>
                    <div className="mt-0.5 text-sm font-semibold text-foreground">{c.title}</div>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{c.detail}</p>
                  </div>
                  <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
                </div>
              </button>
            ))}
          </div>

          <p className="pb-2 text-xs leading-relaxed text-muted-foreground">These are general guides, not personal financial advice. For big decisions such as a loan or an investment, check with a qualified adviser.</p>
        </div>
      </Screen>
    </>
  );
}
