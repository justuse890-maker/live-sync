/** Shared by Home and the Money check screen so both always show the same verdict. */
import { useMemo } from "react";
import { useStore } from "../store";
import { computeSnapshot } from "./snapshot";
import { getCurrentMonthKey } from "./dateUtils";
import { buildObligations } from "./obligations";
import { cardSummaries } from "./cardSummary";
import { coverCheck } from "./insuranceSummary";
import { moneyCheck } from "./moneyCheck";

export function useMoneyCheck() {
  const store = useStore();
  const snap = useMemo(() => computeSnapshot(store as any, getCurrentMonthKey()), [
    store.transactions, store.assets, store.liabilities, store.investments, store.gold, store.properties,
    store.structuredLoans, store.loans, store.budgets, store.buckets, store.goals, store.sips, store.insurance,
    store.bucketContributions, store.creditCards, store.chits,
  ]);
  const cards = useMemo(() => {
    const dues = buildObligations(store as any, 45, 10).filter((o) => o.source === "card");
    return cardSummaries(store.creditCards, store.allTransactions as any, dues);
  }, [store.creditCards, store.allTransactions, store.notes, store.structuredLoans, store.subscriptions, store.insurance, store.householdReminders, store.societyNotices, store.loans]); // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => {
    const coverNotes = coverCheck({ policies: store.insurance, yearlyIncome: Math.round((snap.avgMonthlyIncome ?? 0) * 12), hasLoans: snap.netWorth.liabLines.length > 0 });
    return moneyCheck({
      runwayMonths: snap.runwayMonths, liquid: snap.liquid.total, avgMonthlyExpense: snap.avgMonthlyExpense, avgMonthlyIncome: snap.avgMonthlyIncome,
      totalEmi: snap.totalEmi, series: snap.series, totalAssets: snap.netWorth.totalAssets, totalLiab: snap.netWorth.totalLiab, cards, coverNotes,
    });
  }, [snap, cards, store.insurance]);
}
