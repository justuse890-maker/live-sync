import { useMemo } from "react";
import { useNavigate } from "react-router";
import { useStore } from "../../store";
import { inr, type ScreenId } from "../types";
import { Screen } from "../Shell";
import { AnswerHeader, Bar, Big, Caption, cta, Glass, Line, TINT, WarmPage } from "../glass";
import { useMonthMoney } from "../../lib/useMonthMoney";
import { dueLabel, type ObligationSource } from "../../lib/obligations";
import { getCurrentMonthKey } from "../../lib/dateUtils";

const DOT: Partial<Record<ObligationSource, string>> = { emi: "#7D75B8", loan: "#7D75B8", card: "#8A3B57", subscription: "#E9A13B", insurance: "#4E9C82" };
const dotOf = (s: ObligationSource) => DOT[s] ?? "#8A3B57";

/** "What do I owe?": what is still to be paid this month, what comes next, and what is left on loans. */
export function Owe({ onBack, go }: { onBack: () => void; go: (id: ScreenId) => void }) {
  const { structuredLoans } = useStore();
  const { upcoming, dueThisMonth, hero } = useMonthMoney(getCurrentMonthKey());
  const navigate = useNavigate();
  const overdue = upcoming.filter((o) => o.overdue).length;
  const unpriced = dueThisMonth.filter((o) => !o.amount).length;
  const loans = useMemo(() => structuredLoans.filter((l) => !l.closed && l.outstandingPrincipal > 0), [structuredLoans]);
  const outstanding = loans.reduce((s, l) => s + l.outstandingPrincipal, 0);

  return (
    <WarmPage tint={TINT.lilac}>
      <AnswerHeader title="What do I owe?" say={overdue ? "something is overdue" : upcoming.length ? "here's what's coming" : "nothing waiting right now"} mood={overdue ? "concerned" : "idle"} onBack={onBack} />
      <Screen>
        <div className="mx-auto max-w-xl space-y-3 px-4 pb-8">
          <Glass label="Still to pay this month">
            <Caption left="Still to pay this month" right={hero.moneyIn > 0 ? `${Math.round((hero.stillToPay / hero.moneyIn) * 100)}% of income` : undefined} />
            <Big>{inr(hero.stillToPay)}</Big>
            <Bar label={`Bills still to pay: ${inr(hero.stillToPay)}`} parts={dueThisMonth.filter((o) => o.amount).map((o) => ({ value: o.amount as number, color: dotOf(o.source) }))} />
            {unpriced > 0 && <p className="mt-2 text-xs text-muted-foreground">{unpriced} more with no amount, not included.</p>}
          </Glass>

          <Glass label="Coming up">
            <Caption left="Coming up" right="next 30 days" />
            {upcoming.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">No bills, EMIs or reminders are due. Add them in Bills & calendar.</p>
            ) : upcoming.map((o) => (
              <Line
                key={o.id}
                title={o.title}
                sub={o.overdue ? <span className="font-bold text-[#A3343B]">Overdue · {dueLabel(o.dueAt)}</span> : dueLabel(o.dueAt)}
                amount={o.amount ? inr(o.amount) : "—"}
                dot={o.overdue ? "#D94F4F" : dotOf(o.source)}
                onClick={() => (o.noteId ? navigate(`/notes?note=${o.noteId}`) : go(o.screen))}
              />
            ))}
          </Glass>

          {loans.length > 0 && (
            <Glass label="Left on loans">
              <Caption left="Left on loans" right={inr(outstanding)} />
              {loans.map((l) => (
                <button key={l.id} onClick={() => go("loans")} className="block w-full py-2 text-left">
                  <span className="flex items-baseline justify-between gap-2"><span className="truncate text-sm font-extrabold">{l.lenderName}</span><span className="font-serif-display shrink-0 text-base font-bold tabular-nums">{inr(l.outstandingPrincipal)}</span></span>
                  {l.totalEmis > 0 && (
                    <>
                      <Bar className="my-1 h-2" whole={l.totalEmis} label={`${l.emisPaid} of ${l.totalEmis} instalments paid`} parts={[{ value: l.emisPaid, color: "#7D75B8" }]} />
                      <span className="block text-xs text-muted-foreground">{l.emisPaid} of {l.totalEmis} paid</span>
                    </>
                  )}
                </button>
              ))}
            </Glass>
          )}

          <button onClick={() => go("commitments")} className={cta}>See every monthly commitment</button>
          <button onClick={() => go("bills-calendar")} className="min-h-12 w-full text-sm font-extrabold underline underline-offset-4">Bills & calendar</button>
        </div>
      </Screen>
    </WarmPage>
  );
}
