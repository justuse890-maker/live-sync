import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useStore, type Tx } from "../../store";
import { inr, type ScreenId } from "../types";
import { Screen } from "../Shell";
import { EditTransaction } from "../EditTransaction";
import { AnswerHeader, Bar, Big, Caption, cta, Glass, Line, TINT, WarmPage } from "../glass";
import { categoryTotals } from "../../lib/answers";
import { unusualSpending } from "../../lib/unusualSpending";
import { spendingByMerchant } from "../../lib/intelligence";
import { formatMonthName, getMonthKey, toISODate } from "../../lib/dateUtils";

const COLORS = ["#D94F4F", "#E9A13B", "#7D75B8", "#4E9C82", "#98A6B5", "#8A3B57"];

/** "Where did it go?": the month's spending by category and payee, with the latest entries. */
export function WhereItWent({ onBack, go }: { onBack: () => void; go: (id: ScreenId) => void }) {
  const { transactions, selectedMonth } = useStore();
  const navigate = useNavigate();
  const [edit, setEdit] = useState<Tx | null>(null);
  const cats = useMemo(() => categoryTotals(transactions, selectedMonth), [transactions, selectedMonth]);
  const unusual = useMemo(() => unusualSpending(transactions, selectedMonth), [transactions, selectedMonth]);
  const payees = useMemo(() => spendingByMerchant(transactions, selectedMonth).slice(0, 3), [transactions, selectedMonth]);
  const recent = useMemo(() => transactions
    .filter((t) => t.type === "expense" && getMonthKey(t.date) === selectedMonth)
    .sort((a, b) => toISODate(b.date).localeCompare(toISODate(a.date)) || (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, 5), [transactions, selectedMonth]);
  const total = cats.reduce((s, c) => s + c.total, 0);
  const month = formatMonthName(selectedMonth, "full");

  return (
    <WarmPage tint={TINT.peach}>
      <AnswerHeader title="Where did it go?" say={unusual[0] ? `${unusual[0].category.toLowerCase()} is the one to watch` : total ? "here's the whole picture" : "nothing to show yet"} mood={unusual[0] ? "concerned" : "idle"} onBack={onBack} />
      <Screen>
        <div className="mx-auto max-w-xl space-y-3 px-4 pb-8">
          <Glass label={`Spent in ${month}`}>
            <Caption left={`Spent in ${month}`} />
            <Big>{inr(total)}</Big>
            <Bar label={`Spending by category, ${inr(total)} in all`} parts={cats.map((c, i) => ({ value: c.total, color: COLORS[i % COLORS.length] }))} />
            {unusual[0] && <p className="mt-2 text-sm font-extrabold text-[#A3343B]">{unusual[0].category} is {unusual[0].percent}% above your usual</p>}
          </Glass>

          {cats.length > 0 && (
            <Glass label="By category">
              <Caption left="By category" />
              {cats.slice(0, 8).map((c, i) => (
                <button key={c.category} onClick={() => navigate(`/transactions?${new URLSearchParams({ category: c.category, type: "expense" })}`)} aria-label={`View ${c.category} entries, ${inr(c.total)}`} className="flex min-h-11 w-full items-center gap-2.5 text-left text-sm font-extrabold">
                  <span className="w-24 shrink-0 truncate">{c.category}</span>
                  <span className="flex-1"><Bar className="h-2" whole={cats[0].total} label={`${c.pct}% of spending`} parts={[{ value: c.total, color: COLORS[i % COLORS.length] }]} /></span>
                  <span className="w-20 shrink-0 text-right tabular-nums">{inr(c.total)}</span>
                </button>
              ))}
            </Glass>
          )}

          {payees.length > 0 && (
            <Glass label="Biggest payees">
              <Caption left="Biggest this month" />
              {payees.map((p) => <Line key={p.merchant} title={p.merchant} sub={`${p.category} · ${p.count} ${p.count === 1 ? "payment" : "payments"}`} amount={inr(p.total)} dot="#8A3B57" />)}
            </Glass>
          )}

          {recent.length > 0 && (
            <Glass label="Latest entries">
              <Caption left="Latest entries" />
              {recent.map((t) => <Line key={t.id} title={t.title || t.category} sub={t.category} amount={inr(Math.abs(t.amount))} dot="#E9822F" onClick={() => setEdit(t)} />)}
            </Glass>
          )}

          <button onClick={() => go("transactions")} className={cta}>See every entry</button>
        </div>
      </Screen>
      <EditTransaction tx={edit} onClose={() => setEdit(null)} />
    </WarmPage>
  );
}
