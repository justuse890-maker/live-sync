/**
 * useMonthMoney.ts — the month's money as Home shows it, so Home and the answer screens can never disagree.
 */
import { useMemo } from "react";
import { useStore } from "../store";
import { computeSnapshot } from "./snapshot";
import { buildObligations } from "./obligations";
import { buildHero } from "./homeHero";
import { getCurrentMonthKey } from "./dateUtils";

export function useMonthMoney(month: string) {
  const store = useStore();
  const isCurrentMonth = month === getCurrentMonthKey();
  const snap = useMemo(() => computeSnapshot(store as any, month), [
    store.transactions, store.assets, store.liabilities, store.investments, store.gold, store.properties,
    store.structuredLoans, store.loans, store.budgets, store.buckets, store.goals, store.sips, store.insurance, month,
  ]);
  // Same window the reminders and the "how this is worked out" sheet use, so Safe to spend matches them exactly.
  const upcoming = useMemo(() => buildObligations(store as any, 30, 10), [ // eslint-disable-line react-hooks/exhaustive-deps
    store.notes, store.structuredLoans, store.subscriptions, store.creditCards, store.insurance,
    store.householdReminders, store.societyNotices, store.loans, store.chits,
  ]);
  const dueThisMonth = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const monthEnd = new Date(y, m, 0, 23, 59, 59, 999);
    return upcoming.filter((o) => o.overdue || o.dueAt <= monthEnd);
  }, [upcoming, month]);
  const hero = useMemo(() => buildHero({
    income: snap.current.income,
    expense: snap.current.expense,
    dueAmounts: dueThisMonth.filter((o) => o.amount).map((o) => o.amount as number),
    isCurrentMonth,
  }), [snap.current.income, snap.current.expense, dueThisMonth, isCurrentMonth]);
  return { snap, upcoming, dueThisMonth, hero, isCurrentMonth };
}
