import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ChevronLeft, ChevronRight, User } from "lucide-react";
import { useStore } from "../../store";
import { ScreenId } from "../types";
import { Screen } from "../Shell";
import { NotificationBell } from "../NotificationBell";
import { api } from "../../lib/api";
import { formatMonthName, shiftMonth, getCurrentMonthKey } from "../../lib/dateUtils";
import { computeSnapshot } from "../../lib/snapshot";
import { buildObligations } from "../../lib/obligations";
import { buildHero } from "../../lib/homeHero";
import { monthEndOutlook } from "../../lib/outlook";
import { cardSummaries } from "../../lib/cardSummary";
import { pickHomeAlert, HomeAlert as Alert } from "../../lib/homeAlert";
import { tap } from "../../lib/feedback";
import { SafeToSpendSheet } from "../SafeToSpendSheet";
import { ReviewSheet, useReviewItems } from "../ReviewSheet";
import { EditTransaction } from "../EditTransaction";
import { HomeSafeToSpend } from "../home/HomeSafeToSpend";
import { HomeCards } from "../home/HomeCards";
import { HomeAlert } from "../home/HomeAlert";
import { HomeSplit } from "../home/HomeSplit";
import { HomeMoneyCheck } from "../home/HomeMoneyCheck";
import { useMoneyCheck } from "../../lib/useMoneyCheck";
import { useSplit } from "../../lib/useSplit";
import { myPosition } from "../../lib/splitMath";

/**
 * Home answers four questions and nothing else: how much can I spend, what do I owe on my
 * cards, who owes whom, and is anything urgent. Every figure comes from the same on-device engines the rest
 * of the app uses (homeHero, obligations, cardSummary). The older, fuller Home lives on as
 * "Full overview" under More.
 */
export function Home({ go, onAdd }: { go: (id: ScreenId) => void; onAdd: () => void }) {
  const store = useStore();
  const { ready, transactions, selectedMonth, setSelectedMonth } = store;
  const navigate = useNavigate();
  const [initial, setInitial] = useState("");

  useEffect(() => {
    api.session().then((s) => {
      const n = (s?.user?.user_metadata?.name as string | undefined)?.trim();
      if (n) setInitial(n[0].toUpperCase());
    }).catch(() => {});
  }, []);

  const monthFull = formatMonthName(selectedMonth, "full");
  const monthOnly = monthFull.split(" ")[0];
  const monthShort = formatMonthName(selectedMonth, "short").split(" ")[0];
  const isCurrentMonth = selectedMonth === getCurrentMonthKey();

  const snap = useMemo(() => computeSnapshot(store as any, selectedMonth), [
    store.transactions, store.assets, store.liabilities, store.investments, store.gold, store.properties,
    store.structuredLoans, store.loans, store.budgets, store.buckets, store.goals, store.sips, store.insurance, selectedMonth,
  ]);
  const dueDeps = [
    store.notes, store.structuredLoans, store.subscriptions, store.creditCards, store.insurance,
    store.householdReminders, store.societyNotices, store.loans,
  ];
  // Same window the reminders and the "how this is worked out" sheet use, so Safe to spend matches them exactly.
  const upcoming = useMemo(() => buildObligations(store as any, 30, 10), dueDeps); // eslint-disable-line react-hooks/exhaustive-deps
  // A card's next due date can sit just past 30 days; a wider window keeps it from reading as "Paid".
  const cardDues = useMemo(() => buildObligations(store as any, 45, 10).filter((o) => o.source === "card"), dueDeps); // eslint-disable-line react-hooks/exhaustive-deps

  const monthEnd = useMemo(() => {
    const [y, m] = selectedMonth.split("-").map(Number);
    return new Date(y, m, 0, 23, 59, 59, 999);
  }, [selectedMonth]);
  const dueThisMonth = useMemo(() => upcoming.filter((o) => o.overdue || o.dueAt <= monthEnd), [upcoming, monthEnd]);
  const hero = useMemo(() => buildHero({
    income: snap.current.income,
    expense: snap.current.expense,
    dueAmounts: dueThisMonth.filter((o) => o.amount).map((o) => o.amount as number),
    isCurrentMonth,
  }), [snap.current.income, snap.current.expense, dueThisMonth, isCurrentMonth]);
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
  const alert = useMemo(() => pickHomeAlert({
    overdue: upcoming.filter((o) => o.overdue).map((o) => ({ title: o.title, amount: o.amount })),
    reviewCount: review.items.length,
    overBudget: snap.budget.rows.filter((r) => r.spent > r.limit).map((r) => ({ category: r.category, over: r.spent - r.limit })),
  }), [upcoming, review.items.length, snap.budget.rows]);

  const [mathOpen, setMathOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewEdit, setReviewEdit] = useState<any>(null);

  const openAlert = (target: Alert["target"]) => {
    tap();
    if (target === "review-sheet") setReviewOpen(true);
    else if (target === "notes") navigate("/notes?tab=reminders");
    else go("budgets");
  };

  const emptyApp = ready && transactions.length === 0 && store.creditCards.length === 0 && split.groups.length === 0;

  return (
    <>
      <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-md">
        <div className="px-5 pt-4 pb-3 flex items-center justify-between">
          <button onClick={() => { tap(); go("profile"); }} aria-label="More" className="size-10 rounded-full bg-muted text-foreground flex items-center justify-center text-sm font-bold active:scale-95 transition-transform">
            {initial || <User className="size-4" aria-hidden />}
          </button>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-full bg-muted px-1.5 py-1">
              <button onClick={() => { tap(); setSelectedMonth(shiftMonth(selectedMonth, -1)); }} className="size-7 rounded-full flex items-center justify-center text-foreground active:scale-90" aria-label="Previous month">
                <ChevronLeft className="size-4" />
              </button>
              <span className="min-w-8 px-1 text-center text-xs font-semibold text-foreground">{monthShort}</span>
              <button onClick={() => { tap(); setSelectedMonth(shiftMonth(selectedMonth, 1)); }} className="size-7 rounded-full flex items-center justify-center text-foreground active:scale-90" aria-label="Next month">
                <ChevronRight className="size-4" />
              </button>
            </div>
            <NotificationBell />
          </div>
        </div>
      </div>

      <Screen>
        <div className="px-5 pt-4 space-y-6">
          {!ready ? (
            <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-28 rounded-2xl ls-skeleton" />)}</div>
          ) : emptyApp ? (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="text-base font-bold text-foreground">Start with your first entry</div>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">Add what came in or went out, and this screen shows what is safe to spend.</p>
              <button onClick={() => { tap(); onAdd(); }} className="mt-4 rounded-full bg-primary text-primary-foreground px-5 py-2.5 text-[13px] font-semibold active:scale-95 transition-transform">Add income or expense</button>
            </div>
          ) : (
            <>
              <HomeSafeToSpend hero={hero} isCurrentMonth={isCurrentMonth} monthLabel={monthOnly} onOpenMath={() => { tap(); setMathOpen(true); }} onAddIncome={() => { tap(); onAdd(); }} />
              <HomeMoneyCheck red={check.red} amber={check.amber} headline={check.headline} onOpen={() => { tap(); go("money-check"); }} />
              <HomeCards cards={cards} onOpen={() => { tap(); go("cards"); }} onAdd={() => { tap(); go("cards"); }} />
              <HomeSplit
                owed={splitPosition.owed} owe={splitPosition.owe} people={splitPosition.people} hasGroups={split.groups.length > 0}
                onOpen={() => { tap(); go("split"); }} onOpenGroup={(gid) => { tap(); navigate(`/split/${gid}`); }}
              />
              <HomeAlert alert={alert} onOpen={openAlert} />
            </>
          )}
        </div>
      </Screen>

      <SafeToSpendSheet open={mathOpen} onClose={() => setMathOpen(false)} hero={hero} dueItems={dueItems} isCurrentMonth={isCurrentMonth} monthLabel={monthFull} outlook={outlook} />
      <ReviewSheet open={reviewOpen} onClose={() => setReviewOpen(false)} onEdit={(t) => setReviewEdit(t)} items={review.items} dismiss={review.dismiss} />
      <EditTransaction tx={reviewEdit} onClose={() => setReviewEdit(null)} />
    </>
  );
}
