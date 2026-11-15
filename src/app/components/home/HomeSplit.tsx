import { Plus } from "lucide-react";
import { splitInr, type MyPerson } from "../../lib/splitMath";

/** Split on Home: what friends owe you, what you owe them, and the two largest balances. */
export function HomeSplit({ owed, owe, people, hasGroups, onOpen, onOpenGroup }: {
  owed: number; owe: number; people: MyPerson[]; hasGroups: boolean; onOpen: () => void; onOpenGroup: (groupId: string) => void;
}) {
  return (
    <section aria-label="Split">
      <h2 className="mb-2 text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>Split</h2>
      {!hasGroups ? (
        <button onClick={onOpen} className="flex w-full items-center gap-2 rounded-2xl border border-dashed border-border px-4 py-4 text-sm font-semibold text-foreground active:scale-[0.99] transition-transform">
          <Plus className="size-4" aria-hidden /> Split a bill
        </button>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <button onClick={onOpen} className="flex w-full gap-6 px-4 py-3 text-left active:bg-muted transition-colors">
            <span>
              <span className="block text-xs text-muted-foreground">You're owed</span>
              <span className="block text-base font-semibold text-foreground" style={{ fontVariantNumeric: "tabular-nums" }}>{splitInr(owed)}</span>
            </span>
            <span>
              <span className="block text-xs text-muted-foreground">You owe</span>
              <span className={`block text-base font-semibold ${owe > 0 ? "text-destructive" : "text-foreground"}`} style={{ fontVariantNumeric: "tabular-nums" }}>{splitInr(owe)}</span>
            </span>
          </button>
          {people.slice(0, 2).map((p) => (
            <button key={`${p.groupId}-${p.memberId}`} onClick={() => onOpenGroup(p.groupId)} className="flex w-full items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-left text-[13px] active:bg-muted transition-colors">
              <span className="min-w-0 truncate text-foreground">{p.name} <span className="text-muted-foreground">· {p.groupName}</span></span>
              <span className={`shrink-0 font-semibold ${p.amount < 0 ? "text-destructive" : "text-foreground"}`} style={{ fontVariantNumeric: "tabular-nums" }}>{p.amount < 0 ? "you owe " : "owes you "}{splitInr(p.amount)}</span>
            </button>
          ))}
          {people.length === 0 && <p className="border-t border-border px-4 py-2.5 text-[13px] text-muted-foreground">Everyone is settled up.</p>}
        </div>
      )}
    </section>
  );
}
