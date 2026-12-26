import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Screen } from "../Shell";
import { AnswerHeader, TINT, WarmPage } from "../glass";
import { inr, type ScreenId } from "../types";
import { useStore } from "../../store";
import { computeSnapshot } from "../../lib/snapshot";
import { getCurrentMonthKey } from "../../lib/dateUtils";
import { canAfford, monthlyCommitments, KIND_LABEL, type Plan, type Verdict } from "../../lib/commitments";

const VERDICT: Record<Verdict, { title: string; tone: string }> = {
  yes: { title: "Yes, this looks manageable", tone: "border-success/40 bg-success/10" },
  careful: { title: "Possible, but be careful", tone: "border-warning/40 bg-warning/15" },
  no: { title: "Better not right now", tone: "border-destructive/40 bg-destructive/10" },
  unknown: { title: "Not enough recorded to say", tone: "border-border bg-muted/50" },
};
const field = "w-full rounded-xl border border-border bg-background px-3 py-3 text-sm outline-none focus:border-primary";
const toNumber = (s: string) => Number(s.replace(/[^\d.]/g, "")) || 0;

/** Everything that must be paid each month, and whether one more thing fits. */
export function Commitments({ onBack, go }: { onBack: () => void; go: (id: ScreenId) => void }) {
  const store = useStore();
  const snap = useMemo(() => computeSnapshot(store as any, getCurrentMonthKey()), [store]);
  const fixed = useMemo(() => monthlyCommitments({
    structuredLoans: store.structuredLoans, subscriptions: store.subscriptions, insurance: store.insurance,
    sips: store.sips, chits: store.chits, transactions: store.transactions,
  }), [store.structuredLoans, store.subscriptions, store.insurance, store.sips, store.chits, store.transactions]);

  const income = Math.round(snap.avgMonthlyIncome ?? 0);
  const spend = Math.round(Math.max((snap.avgMonthlyExpense ?? 0) + fixed.notInEntries, fixed.total));
  const savings = snap.liquid.total > 0 ? snap.liquid.total : null;
  const share = income > 0 ? Math.round((fixed.total / income) * 100) : null;

  const [price, setPrice] = useState("");
  const [mode, setMode] = useState<"full" | "emi">("full");
  const [tenure, setTenure] = useState("12");
  const [rate, setRate] = useState("0");
  const [fee, setFee] = useState("");

  const answer = useMemo(() => {
    const p = toNumber(price);
    if (p <= 0) return null;
    const plan: Plan = mode === "full" ? { price: p, mode } : { price: p, mode, months: Math.max(1, Math.round(toNumber(tenure))), ratePA: toNumber(rate), fee: toNumber(fee) };
    return canAfford(plan, { income, spend, savings, emiTotal: fixed.emiTotal });
  }, [price, mode, tenure, rate, fee, income, spend, savings, fixed.emiTotal]);

  return (
    <WarmPage tint={TINT.mint}>
      <AnswerHeader title="Can I buy it?" say={answer ? (answer.verdict === "yes" ? "looks fine to me" : answer.verdict === "unknown" ? "I need a bit more to go on" : "let's think this one over") : "tell me the price"} mood={answer ? (answer.verdict === "yes" ? "happy" : answer.verdict === "unknown" ? "idle" : "concerned") : "thinking"} onBack={onBack} />
      <Screen>
        <div className="space-y-4 px-5 pb-10 pt-4">
          <section className="space-y-3 glass p-5">
            <h2 className="text-base font-bold">Can I afford it?</h2>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Price (₹)</span>
              <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={field} placeholder="For example 45000" />
            </label>
            <div role="group" aria-label="How you would pay" className="grid grid-cols-2 gap-2">
              {([["full", "Pay once"], ["emi", "Pay in EMIs"]] as const).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} className={`min-h-11 rounded-xl border text-sm font-semibold ${mode === id ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{label}</button>
              ))}
            </div>
            {mode === "emi" && (
              <div className="grid grid-cols-3 gap-2 text-sm">
                <label><span className="mb-1 block font-medium">Months</span><input inputMode="numeric" value={tenure} onChange={(e) => setTenure(e.target.value)} className={field} /></label>
                <label><span className="mb-1 block font-medium">Interest %</span><input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} className={field} /></label>
                <label><span className="mb-1 block font-medium">Fee (₹)</span><input inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} className={field} placeholder="0" /></label>
              </div>
            )}
            {answer && (
              <div role="status" className={`rounded-2xl border p-4 ${VERDICT[answer.verdict].tone}`}>
                <div className="text-base font-bold">{VERDICT[answer.verdict].title}</div>
                {answer.emi && <div className="mt-1 text-sm font-semibold tabular-nums">{inr(answer.emi.monthly)} a month · {inr(answer.emi.totalPaid)} in total</div>}
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
                  {answer.reasons.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">A guide worked out on this phone from what you've recorded, not financial advice. "No-cost EMI" often has a processing fee; enter it above.</p>
          </section>

          <section className="glass p-5">
            <div className="text-sm text-muted-foreground">You have to pay every month</div>
            <div className="mt-1 text-3xl font-bold tabular-nums">{inr(fixed.total)}</div>
            <p className="mt-1 text-sm text-muted-foreground">
              {share === null ? "Record your salary or other income to see what share this is." : `${share}% of your usual income of ${inr(income)}.`}
            </p>
            {share !== null && (
              <div aria-hidden className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                <div className={`h-full rounded-full ${share > 60 ? "bg-destructive" : share > 40 ? "bg-warning" : "bg-primary"}`} style={{ width: `${Math.min(100, share)}%` }} />
              </div>
            )}
          </section>

          <section className="glass">
            <h2 className="px-4 pt-4 text-base font-bold">What makes up the total</h2>
            {fixed.items.length === 0 ? (
              <div className="px-4 pb-4 pt-2 text-sm text-muted-foreground">
                Nothing recorded yet. Add your <button className="font-semibold text-primary underline" onClick={() => go("loans")}>loans</button>, <button className="font-semibold text-primary underline" onClick={() => go("subscriptions")}>subscriptions</button> or <button className="font-semibold text-primary underline" onClick={() => go("insurance")}>insurance</button>.
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-border">
                {fixed.items.map((i) => (
                  <li key={i.id}>
                    <button onClick={() => go(i.screen)} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-muted">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{i.name}</span>
                        <span className="block text-xs text-muted-foreground">{KIND_LABEL[i.kind]}{i.note ? ` · ${i.note}` : ""}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-sm font-semibold tabular-nums">{inr(i.monthly)} <ChevronRight className="size-4 text-muted-foreground" aria-hidden /></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className="text-xs leading-relaxed text-muted-foreground">Credit card bills are not listed: they pay for spending that is already counted. Rent and other bills appear once the same amount shows up three months in a row.</p>
        </div>
      </Screen>
    </WarmPage>
  );
}
