import { Plus } from "lucide-react";
import type { CardSummary } from "../../lib/cardSummary";
import { inr } from "../types";

const MAX_ROWS = 3;

function dueText(c: CardSummary): string {
  if (c.status === "paid") return "Paid";
  if (c.status === "no_due_date") return "Set due date";
  if (c.status === "overdue") return c.dueInDays === -1 ? "Overdue by 1 day" : `Overdue by ${-(c.dueInDays ?? 0)} days`;
  if (c.dueInDays === 0) return "Due today";
  return c.dueInDays === 1 ? "Due tomorrow" : `Due in ${c.dueInDays} days`;
}

const barTone = (pct: number) => (pct >= 75 ? "bg-destructive" : pct >= 30 ? "bg-warning" : "bg-brand");

/** Credit cards on Home: what is due, when, and how much of the limit is used. */
export function HomeCards({ cards, onOpen, onAdd }: { cards: CardSummary[]; onOpen: () => void; onAdd: () => void }) {
  return (
    <section aria-label="Cards">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>Cards</h2>
        {cards.length > MAX_ROWS && <button onClick={onOpen} className="text-xs font-semibold text-foreground">See all cards</button>}
      </div>
      {cards.length === 0 ? (
        <button onClick={onAdd} className="flex w-full items-center gap-2 rounded-2xl border border-dashed border-border px-4 py-4 text-sm font-semibold text-foreground active:scale-[0.99] transition-transform">
          <Plus className="size-4" aria-hidden /> Add a card
        </button>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          {cards.slice(0, MAX_ROWS).map((c) => (
            <button key={c.id} onClick={onOpen} className="block w-full px-4 py-3 text-left active:bg-muted transition-colors">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-sm font-semibold text-foreground">{c.label}</span>
                <span className="shrink-0 text-sm font-semibold text-foreground" style={{ fontVariantNumeric: "tabular-nums" }}>
                  {c.due !== null ? inr(c.due) : <>{inr(c.spentThisCycle)} <span className="text-xs font-normal text-muted-foreground">spent</span></>}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span className={c.status === "due_soon" || c.status === "overdue" ? "font-semibold text-destructive" : ""}>{dueText(c)}</span>
                {c.limitUsedPct !== null && <span>{c.limitUsedPct}% of limit</span>}
              </div>
              {c.limitUsedPct !== null && (
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className={`h-full rounded-full ${barTone(c.limitUsedPct)}`} style={{ width: `${Math.max(c.limitUsedPct, 2)}%` }} />
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
