/**
 * unusualSpending.ts — "Food is up 60% on usual" alerts.
 *
 * A category is unusual when this month's spending so far is well above what was
 * usually spent by the same day in earlier months. Comparing by the same day keeps
 * a half-finished month from looking quiet, and a month-end bill from looking loud.
 * Pass the totals list (store.transactions) so refunds and card bills are already handled.
 */
import type { Tx } from "../store";
import { getDayOfMonth, getMonthKey, shiftMonth } from "./dateUtils";

export type UnusualSpend = {
  category: string;
  current: number;   // spent this month so far
  usual: number;     // average spent by the same day in earlier months
  extra: number;     // current - usual
  percent: number;   // how much higher, rounded
  count: number;     // entries this month in the category
  monthsCompared: number;
};

const LOOKBACK = 3;
const MIN_MONTHS = 2;
const MIN_EXTRA = 1000;
const MIN_RISE = 0.3;
const MIN_USUAL = 300;

const daysIn = (monthKey: string) => {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m, 0).getDate();
};

export function unusualSpending(transactions: Tx[], monthKey: string, today: Date = new Date()): UnusualSpend[] {
  const thisMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  // In the current month, compare up to today; for a past month, the whole month.
  const cutoff = monthKey === thisMonth ? today.getDate() : 31;

  const byMonth = new Map<string, Tx[]>();
  for (const t of transactions) {
    if (t.type !== "expense" || t.isTransfer) continue;
    const key = getMonthKey(t.date);
    (byMonth.get(key) ?? byMonth.set(key, []).get(key)!).push(t);
  }

  const sumUpTo = (key: string, day: number) => {
    const totals = new Map<string, { amount: number; count: number }>();
    for (const t of byMonth.get(key) ?? []) {
      if (getDayOfMonth(t.date) > day) continue;
      const cat = t.category || "Other";
      const row = totals.get(cat) ?? { amount: 0, count: 0 };
      row.amount += Math.abs(Number(t.amount) || 0);
      row.count += 1;
      totals.set(cat, row);
    }
    return totals;
  };

  // Only months the person was actually recording count as history.
  const earlier: Array<Map<string, { amount: number; count: number }>> = [];
  for (let i = 1; i <= LOOKBACK; i++) {
    const key = shiftMonth(monthKey, -i);
    if (!byMonth.has(key)) continue;
    earlier.push(sumUpTo(key, Math.min(cutoff, daysIn(key))));
  }
  if (earlier.length < MIN_MONTHS) return [];

  const found: UnusualSpend[] = [];
  for (const [category, now] of sumUpTo(monthKey, cutoff)) {
    const usual = earlier.reduce((s, m) => s + (m.get(category)?.amount ?? 0), 0) / earlier.length;
    if (usual < MIN_USUAL) continue;
    const extra = now.amount - usual;
    if (extra < MIN_EXTRA || extra / usual < MIN_RISE) continue;
    found.push({
      category,
      current: Math.round(now.amount),
      usual: Math.round(usual),
      extra: Math.round(extra),
      percent: Math.round((extra / usual) * 100),
      count: now.count,
      monthsCompared: earlier.length,
    });
  }
  return found.sort((a, b) => b.extra - a.extra);
}
