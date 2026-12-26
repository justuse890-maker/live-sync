import { useMemo, useState } from "react";
import { useStore, type Tx } from "../../store";
import { inr, type ScreenId } from "../types";
import { Screen } from "../Shell";
import { EditTransaction } from "../EditTransaction";
import { AnswerHeader, Bar, Big, Caption, cta, Glass, Line, TINT, WarmPage } from "../glass";
import { useMonthMoney } from "../../lib/useMonthMoney";
import { dailyAllowance, spentOn } from "../../lib/answers";
import { getCurrentMonthKey, todayISO } from "../../lib/dateUtils";

/** "What can I spend?": today's allowance, how it is worked out, and what has already gone today. */
export function Spend({ onBack, go, onAddIncome }: { onBack: () => void; go: (id: ScreenId) => void; onAddIncome: () => void }) {
  const { transactions } = useStore();
  // Always the current month: an allowance for today means nothing for any other.
  const { hero } = useMonthMoney(getCurrentMonthKey());
  const today = useMemo(() => spentOn(transactions, todayISO()), [transactions]);
  const [edit, setEdit] = useState<Tx | null>(null);
  const hasIncome = hero.moneyIn > 0;
  const a = dailyAllowance(hero.free, today.total);
  const short = hasIncome && hero.free < 0;

  return (
    <WarmPage tint={TINT.mint}>
      <AnswerHeader title="What can I spend?" say={!hasIncome ? "tell me what came in first" : short || a.over > 0 ? "go slow for now" : "there's room today"} mood={hasIncome && !short && a.over === 0 ? "happy" : "concerned"} onBack={onBack} />
      <Screen>
        <div className="mx-auto max-w-xl space-y-3 px-4 pb-8">
          {!hasIncome ? (
            <Glass>
              <p className="text-sm leading-relaxed">No income is recorded for this month, so I can't work out a daily amount. Add your salary or other money that came in.</p>
              <button onClick={onAddIncome} className={`${cta} mt-3`}>Add income</button>
            </Glass>
          ) : (
            <>
              <Glass label="Today">
                <Caption left="Today" right={`${a.days} ${a.days === 1 ? "day" : "days"} left this month`} />
                <Big>{inr(a.allowance)}</Big>
                <Bar className="h-2.5" whole={a.allowance || 1} label={`${inr(today.total)} of ${inr(a.allowance)} spent today`} parts={[{ value: today.total, color: a.over > 0 ? "#D94F4F" : "#2F6B57" }]} />
                <p className="mt-2 text-sm text-muted-foreground">{inr(today.total)} spent, {a.over > 0 ? `${inr(a.over)} over for today` : `${inr(a.leftToday)} still free today`}</p>
              </Glass>
              <Glass label="How this is worked out">
                <Caption left="How I worked it out" />
                <Line title="Income this month" amount={inr(hero.moneyIn)} dot="#2F6B57" />
                <Line title="Spent before today" amount={`− ${inr(Math.max(0, hero.spent - today.total))}`} dot="#E9822F" />
                <Line title="Bills still to pay" amount={`− ${inr(hero.stillToPay)}`} dot="#8A3B57" />
                <Line title="Shared over the days left" sub={short ? `Bills and spending are ${inr(-hero.free)} more than came in` : `${inr(hero.free + today.total)} over ${a.days} ${a.days === 1 ? "day" : "days"}`} amount={`${inr(a.allowance)} a day`} />
              </Glass>
            </>
          )}
          <Glass label="Spent today">
            <Caption left="Spent today" right={inr(today.total)} />
            {today.entries.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">Nothing recorded today.</p>
            ) : today.entries.map((t) => (
              <Line key={t.id} title={t.title || t.category} sub={t.category} amount={inr(Math.abs(t.amount))} dot="#E9822F" onClick={() => setEdit(t)} />
            ))}
          </Glass>
          <button onClick={() => go("commitments")} className={cta}>Can I buy something?</button>
          <p className="px-1 text-xs leading-relaxed text-muted-foreground">A guide from what you've recorded on this phone, not your bank balance. Income that hasn't arrived isn't counted.</p>
        </div>
      </Screen>
      <EditTransaction tx={edit} onClose={() => setEdit(null)} />
    </WarmPage>
  );
}
