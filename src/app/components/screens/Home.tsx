import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowUpRight, ChevronLeft, ChevronRight, FileText, MessageSquareText, Mic, User } from "lucide-react";
import { useStore, type Tx } from "../../store";
import { inr, ScreenId } from "../types";
import { TransactionIcon } from "../TransactionIcon";
import { Screen } from "../Shell";
import { AnswerHeader, Bar, Big, Caption, Glass, TINT, WarmPage } from "../glass";
import { NotificationBell } from "../NotificationBell";
import { api } from "../../lib/api";
import { formatMonthName, shiftMonth, getDayOfMonth, getMonthKey, todayISO } from "../../lib/dateUtils";
import { buildObligations, dueLabel } from "../../lib/obligations";
import { useMonthMoney } from "../../lib/useMonthMoney";
import { dailyAllowance, categoryTotals, spentOn } from "../../lib/answers";
import { detectLeaks } from "../../lib/intelligence";
import { applyFixes } from "../../lib/leakSavings";
import { useLeakFixes } from "../../lib/useLeakFixes";
import { monthEndOutlook } from "../../lib/outlook";
import { cardSummaries } from "../../lib/cardSummary";
import { pickHomeAlert, HomeAlert as Alert } from "../../lib/homeAlert";
import { unusualSpending } from "../../lib/unusualSpending";
import { tap } from "../../lib/feedback";
import { SafeToSpendSheet } from "../SafeToSpendSheet";
import { ReviewSheet, useReviewItems } from "../ReviewSheet";
import { EditTransaction } from "../EditTransaction";
import { HomeCards } from "../home/HomeCards";
import { HomeAlert } from "../home/HomeAlert";
import { HomeSplit } from "../home/HomeSplit";
import { HomeMoneyCheck } from "../home/HomeMoneyCheck";
import { useMoneyCheck } from "../../lib/useMoneyCheck";
import { useSplit } from "../../lib/useSplit";
import { myPosition } from "../../lib/splitMath";

export function Home({ go, onAdd, onAddIncome, onSpeak }: { go: (id: ScreenId) => void; onAdd: () => void; onAddIncome: () => void; onSpeak: () => void }) {
  const store = useStore();
  const { ready, transactions, selectedMonth, setSelectedMonth } = store;
  const navigate = useNavigate();
  const [initial, setInitial] = useState("");
  const [name, setName] = useState("");

  useEffect(() => {
    api.session().then((s) => {
      const n = (s?.user?.user_metadata?.name as string | undefined)?.trim();
      if (n) { setInitial(n[0].toUpperCase()); setName(n.split(/\s+/)[0]); }
    }).catch(() => {});
  }, []);

  const monthFull = formatMonthName(selectedMonth, "full");
  const monthShort = formatMonthName(selectedMonth, "short");
  const { snap, upcoming, dueThisMonth, hero, isCurrentMonth } = useMonthMoney(selectedMonth);
  const dueDeps = [
    store.notes, store.structuredLoans, store.subscriptions, store.creditCards, store.insurance,
    store.householdReminders, store.societyNotices, store.loans, store.chits,
  ];
  // A card's next due date can sit just past 30 days; a wider window keeps it from reading as "Paid".
  const cardDues = useMemo(() => buildObligations(store as any, 45, 10).filter((o) => o.source === "card"), dueDeps); // eslint-disable-line react-hooks/exhaustive-deps

  const outlook = useMemo(
    () => (isCurrentMonth ? monthEndOutlook({ txs: store.transactions as any, incomeSoFar: hero.moneyIn, committedLeft: hero.stillToPay }) : undefined),
    [isCurrentMonth, store.transactions, hero.moneyIn, hero.stillToPay],
  );
  const dueItems = useMemo(() => dueThisMonth.map((o) => ({ title: o.title, amount: o.amount, overdue: o.overdue })), [dueThisMonth]);

  const cards = useMemo(() => cardSummaries(store.creditCards, store.allTransactions as any, cardDues), [store.creditCards, store.allTransactions, cardDues]);

  const check = useMoneyCheck();
  const split = useSplit();
  const splitPosition = useMemo(() => myPosition(split.groups, split.entries), [split.groups, split.entries]);

  const review = useReviewItems();
  const unusual = useMemo(() => unusualSpending(transactions, selectedMonth), [transactions, selectedMonth]);
  const alert = useMemo(() => pickHomeAlert({
    overdue: upcoming.filter((o) => o.overdue).map((o) => ({ title: o.title, amount: o.amount })),
    reviewCount: review.items.length,
    overBudget: snap.budget.rows.filter((r) => r.spent > r.limit).map((r) => ({ category: r.category, over: r.spent - r.limit })),
    unusual,
  }), [upcoming, review.items.length, snap.budget.rows, unusual]);

  const [mathOpen, setMathOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewEdit, setReviewEdit] = useState<Tx | null>(null);

  const openAlert = (target: Alert["target"]) => {
    tap();
    if (target === "activity" && alert?.category) navigate(`/transactions?category=${encodeURIComponent(alert.category)}`);
    else if (target === "review-sheet") setReviewOpen(true);
    else if (target === "notes") navigate("/notes?tab=reminders");
    else go("budgets");
  };

  const { recent, spendingTotal } = useMemo(() => {
    const monthEntries = transactions.filter((entry) => getMonthKey(entry.date) === selectedMonth);
    return {
      recent: [...monthEntries].sort((a, b) => getDayOfMonth(b.date) - getDayOfMonth(a.date) || (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, 4),
      spendingTotal: monthEntries.reduce((sum, e) => e.type === "expense" ? sum + Math.abs(e.amount) : sum, 0),
    };
  }, [transactions, selectedMonth]);

  // The four answers.
  const today = useMemo(() => spentOn(transactions, todayISO()).total, [transactions]);
  const allowance = dailyAllowance(hero.free, today);
  const topCategory = useMemo(() => categoryTotals(transactions, selectedMonth), [transactions, selectedMonth]);
  const nextDue = upcoming[0];
  const { fixes } = useLeakFixes();
  const leaks = useMemo(() => applyFixes(detectLeaks(transactions, store.subscriptions, store.assets, store.liabilities).leaks, fixes), [transactions, store.subscriptions, store.assets, store.liabilities, fixes]);
  const hasIncome = hero.moneyIn > 0;
  const headline = hasIncome
    ? (hero.free < 0 ? "Monthly shortfall" : isCurrentMonth ? "Money left this month" : "Income left after spending")
    : "Recorded spending";
  const say = !hasIncome ? "ask me anything" : hero.free < 0 ? "more out than in" : "you're doing fine";

  return (
    <WarmPage tint={TINT.peach}>
      <AnswerHeader
        title={name ? `Hi ${name}` : "Your money"}
        say={say}
        mood={hasIncome && hero.free < 0 ? "concerned" : "happy"}
        right={
          <div className="flex shrink-0 items-center gap-1">
            <NotificationBell />
            <button onClick={() => { tap(); go("profile"); }} aria-label="More" className="glass grid size-11 shrink-0 place-items-center !rounded-full text-sm font-extrabold">
              {initial || <User className="size-4" aria-hidden />}
            </button>
          </div>
        }
      />

      <Screen>
        <div className="mx-auto max-w-xl space-y-3 px-4 pb-6">
          {!ready ? (
            <div role="status" aria-label="Loading your expenses" className="h-48 rounded-3xl ls-skeleton" />
          ) : (
            <>
              <Glass label={headline}>
                <Caption left={headline} right={
                  <span className="-my-3 -mr-2 flex items-center" role="group" aria-label="Reporting month">
                    <button onClick={() => setSelectedMonth(shiftMonth(selectedMonth, -1))} className="grid size-11 place-items-center rounded-full" aria-label="Previous month"><ChevronLeft className="size-4" aria-hidden /></button>
                    <span className="whitespace-nowrap tabular-nums" aria-live="polite">{monthShort}</span>
                    <button onClick={() => setSelectedMonth(shiftMonth(selectedMonth, 1))} className="grid size-11 place-items-center rounded-full" aria-label="Next month"><ChevronRight className="size-4" aria-hidden /></button>
                  </span>
                } />
                <Big className="mt-1">{inr(hasIncome ? Math.abs(hero.free) : spendingTotal)}</Big>
                <Bar
                  className="mt-1 h-3"
                  whole={Math.max(hero.moneyIn, spendingTotal + hero.stillToPay)}
                  label={`Of ${inr(hero.moneyIn)} income: spent ${inr(spendingTotal)}, bills still to pay ${inr(hero.stillToPay)}, left ${inr(hero.free)}`}
                  parts={[{ value: hero.stillToPay, color: "#8A3B57" }, { value: spendingTotal, color: "#E9822F" }, { value: hasIncome ? Math.max(0, hero.free) : 0, color: "#2F6B57" }]}
                />
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {[
                    { label: "Bills to pay", value: hero.stillToPay, color: "#8A3B57", open: () => navigate("/notes?tab=reminders") },
                    { label: "Spent", value: spendingTotal, color: "#E9822F", open: () => navigate("/transactions?type=expense") },
                    { label: "Income", value: hero.moneyIn, color: "#2F6B57", open: () => navigate("/transactions?type=income") },
                  ].map((p) => (
                    <button key={p.label} onClick={p.open} className="min-h-11 rounded-lg text-left">
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span aria-hidden className="size-2 rounded-full" style={{ background: p.color }} />{p.label}</span>
                      <strong className="block text-sm tabular-nums">{inr(p.value)}</strong>
                    </button>
                  ))}
                </div>
                <button onClick={hasIncome ? () => setMathOpen(true) : onAddIncome} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold underline underline-offset-4">
                  {hasIncome ? "See calculation" : "Add income"} <ChevronRight className="size-4" aria-hidden />
                </button>
              </Glass>

              <HomeAlert alert={isCurrentMonth || alert?.kind === "budget" ? alert : null} onOpen={openAlert} />

              <div className="grid grid-cols-2 gap-3">
                <Question
                  q="What can I spend?" tint="rgba(205,232,218,0.8)" onOpen={() => { tap(); go("spend"); }}
                  value={!isCurrentMonth || !hasIncome ? "—" : inr(allowance.allowance)}
                  sub={!isCurrentMonth ? "Shown for this month only" : !hasIncome ? "Add your income first" : `a day, till the month ends`}
                />
                <Question
                  q="What do I owe?" tint="rgba(214,207,240,0.8)" onOpen={() => { tap(); go("owe"); }}
                  value={isCurrentMonth ? inr(hero.stillToPay) : "—"}
                  sub={nextDue ? `Next: ${nextDue.title}, ${dueLabel(nextDue.dueAt).toLowerCase()}` : "No bills coming up"}
                />
                <Question
                  q="Where did it go?" tint="rgba(251,215,181,0.8)" onOpen={() => { tap(); go("where"); }}
                  value={inr(spendingTotal)}
                  sub={unusual[0] ? `${unusual[0].category} is ${unusual[0].percent}% above usual` : topCategory[0] ? `${topCategory[0].category} leads, ${topCategory[0].pct}%` : "Nothing recorded yet"}
                />
                <Question
                  q="What's leaking?" tint="rgba(249,211,203,0.85)" onOpen={() => { tap(); go("leakage"); }}
                  value={inr(Math.round(leaks.openAnnual / 12))}
                  sub={leaks.open.length ? `a month, in ${leaks.open.length} ${leaks.open.length === 1 ? "place" : "places"}` : "No leaks found"}
                />
              </div>

              <div className="glass flex items-center gap-2 !rounded-full p-1.5">
                <button onClick={() => { tap(); go("coach"); }} className="min-h-11 flex-1 truncate pl-3 text-left text-sm font-semibold text-muted-foreground">Tell Chiku: spent 250 on lunch</button>
                <button onClick={() => { tap(); onSpeak(); }} aria-label="Speak an expense" className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-[#ffd873]"><Mic className="size-5" aria-hidden /></button>
              </div>

              <button onClick={() => go("bills-calendar")} className="flex w-full items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 text-left">
                <span><span className="block font-bold">Bills & calendar</span><span className="mt-1 block text-xs text-muted-foreground">{upcoming.length ? `${upcoming.length} upcoming or overdue · ${upcoming[0].title}` : "Add bills, reminders and payments"}</span></span><ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </button>

              <div>
                <section className="rounded-[24px] border border-[#e8e8f1] bg-card p-5 shadow-[0_8px_24px_-18px_rgba(45,46,80,0.3)]">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-base font-bold">Recent activity</h2>
                    <button onClick={() => go("transactions")} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold">
                      View all <ArrowUpRight className="size-4" aria-hidden />
                    </button>
                  </div>
                  {recent.length ? (
                    <ul className="divide-y divide-border">
                      {recent.map((entry) => (
                        <li key={entry.id}>
                          <button onClick={() => setReviewEdit(entry)} className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left hover:bg-muted/40">
                            <TransactionIcon merchant={entry.merchant || entry.title} category={entry.category} type={entry.type} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold">{entry.title || entry.category || "Transaction"}</span>
                              <span className="block truncate text-xs text-muted-foreground">{entry.category || "Other"}{entry.scope === "business" && " · Business"}</span>
                            </span>
                            <span className="shrink-0 text-sm font-semibold tabular-nums">{entry.type === "income" ? "+" : "−"}{inr(Math.abs(entry.amount), entry.type === "income" ? 2 : 0)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm leading-relaxed text-muted-foreground">{transactions.length ? "No entries in this month." : <>Add your first income or expense manually, by voice, or by scanning a receipt. <button onClick={onAdd} className="min-h-11 font-semibold underline">Add one</button></>}</p>
                  )}
                </section>
              </div>

              <section aria-labelledby="add-from-title" className="rounded-[24px] border border-[#e8e8f1] bg-card p-5 shadow-[0_8px_24px_-18px_rgba(45,46,80,0.3)]">
                <h2 id="add-from-title" className="text-base font-bold">Add transactions from your bank or UPI app</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Choose an alert or statement to review. LiveSync does not automatically read your UPI apps.</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <button type="button" onClick={() => go("paste")} className="flex min-h-14 items-center gap-3 rounded-xl border border-border px-3 py-2 text-left hover:bg-muted/40">
                    <MessageSquareText aria-hidden className="size-5 shrink-0 text-emerald-700" />
                    <span><span className="block text-sm font-semibold">Share or paste an alert</span><span className="block text-xs text-muted-foreground">Review a bank or UPI message</span></span>
                  </button>
                  <button type="button" onClick={() => go("import")} className="flex min-h-14 items-center gap-3 rounded-xl border border-border px-3 py-2 text-left hover:bg-muted/40">
                    <FileText aria-hidden className="size-5 shrink-0 text-blue-700" />
                    <span><span className="block text-sm font-semibold">Import a statement</span><span className="block text-xs text-muted-foreground">Review transactions from a CSV or PDF</span></span>
                  </button>
                </div>
              </section>

              {isCurrentMonth && (
                <section aria-labelledby="home-follow-up" className="space-y-3">
                  <h2 id="home-follow-up" className="text-base font-bold">Bills, cards and shared expenses</h2>
                  <HomeMoneyCheck red={check.red} amber={check.amber} headline={check.headline} onOpen={() => { tap(); go("money-check"); }} />
                  <div className="grid items-start gap-3 md:grid-cols-2">
                    <HomeCards cards={cards} onOpen={() => { tap(); go("cards"); }} onAdd={() => { tap(); go("cards"); }} />
                    <HomeSplit
                      owed={splitPosition.owed} owe={splitPosition.owe} people={splitPosition.people} hasGroups={split.groups.length > 0}
                      onOpen={() => { tap(); go("split"); }} onOpenGroup={(gid) => { tap(); navigate(`/split/${gid}`); }}
                    />
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </Screen>

      <SafeToSpendSheet open={mathOpen} onClose={() => setMathOpen(false)} hero={hero} dueItems={dueItems} isCurrentMonth={isCurrentMonth} monthLabel={monthFull} outlook={outlook} />
      <ReviewSheet open={reviewOpen} onClose={() => setReviewOpen(false)} onEdit={(t) => setReviewEdit(t)} items={review.items} dismiss={review.dismiss} />
      <EditTransaction tx={reviewEdit} onClose={() => setReviewEdit(null)} />
    </WarmPage>
  );
}

/** One of the four questions: the answer in a number, one line about it, and the screen behind it. */
function Question({ q, value, sub, tint, onOpen }: { q: string; value: string; sub: string; tint: string; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="glass flex min-h-36 flex-col gap-1 p-3.5 text-left active:scale-[0.99]" style={{ background: tint }}>
      <span className="flex items-center justify-between gap-1 text-[13px] font-extrabold">{q}<ChevronRight className="size-4 shrink-0" aria-hidden /></span>
      <span className="font-serif-display break-all text-2xl font-bold tabular-nums">{value}</span>
      <span className="line-clamp-2 text-xs text-muted-foreground">{sub}</span>
    </button>
  );
}
