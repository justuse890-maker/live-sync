/**
 * moneyCheck.ts — the "money mentor": plain warnings about the situations that most often push
 * people into debt, worked out only from what they have recorded.
 *
 *   runway     how long savings would last if income stopped (job loss, illness)
 *   emi        share of income already promised to loan EMIs
 *   overspend  months where spending was more than income
 *   card:*     an overdue card bill, or most of a card's limit in use
 *   debt       owing more than you own
 *   cover:*    no health insurance, or no life cover while others depend on you
 *
 * Thresholds are common rules of thumb (3–6 months of savings, EMIs under 30–50% of income,
 * card use under 30% of the limit). They are guides, stated as such, not personal advice.
 */
import type { CardSummary } from "./cardSummary";
import type { CoverNote } from "./insuranceSummary";

export type CheckLevel = "red" | "amber" | "green" | "unknown";
export type MoneyCheckItem = { id: string; level: CheckLevel; title: string; detail: string; screen: string };
type Month = { income: number; expense: number };

const ORDER: Record<CheckLevel, number> = { red: 0, amber: 1, unknown: 2, green: 3 };
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const one = (n: number) => String(Number(n.toFixed(1)));
const COVER_TITLE: Record<string, string> = { health: "No health insurance", life: "No life cover" };

export function moneyCheck(input: {
  runwayMonths: number | null; liquid: number; avgMonthlyExpense: number | null; avgMonthlyIncome: number | null; totalEmi: number;
  series: Month[]; totalAssets: number; totalLiab: number; cards: CardSummary[]; coverNotes: CoverNote[];
}) {
  const checks: MoneyCheckItem[] = [];
  const { runwayMonths: m, avgMonthlyExpense: spend, avgMonthlyIncome: income } = input;

  // If income stopped tomorrow, how long could you keep going?
  if (m === null || !(input.liquid > 0) || !spend) {
    checks.push({ id: "runway", level: "unknown", title: "Job-loss safety: not known yet", detail: "Add your savings balance (under Net worth) and a month of spending to see how long you could manage without income.", screen: "networth" });
  } else {
    const range = `${inr(spend * 3)}–${inr(spend * 6)}`;
    const title = `Savings would last ${one(m)} ${one(m) === "1" ? "month" : "months"} without income`;
    if (m < 1) checks.push({ id: "runway", level: "red", title, detail: `Less than a month. A job loss or a hospital bill would push you to borrow. Building 3 months of spending (${inr(spend * 3)}) comes before investing more or any new purchase on EMI.`, screen: "emergency" });
    else if (m < 3) checks.push({ id: "runway", level: "amber", title, detail: `Under 3 months. Aim for 3–6 months of spending (${range}) in a savings account or FD you can reach in a day.`, screen: "emergency" });
    else checks.push({ id: "runway", level: "green", title, detail: m < 6 ? `A good cushion. 6 months (${inr(spend * 6)}) is safer if your job or income is uncertain.` : "A solid cushion for a job loss or emergency. Keep it somewhere you can reach within a day.", screen: "emergency" });
  }

  // How much of income is already promised to EMIs?
  if (input.totalEmi > 0) {
    if (!income) {
      checks.push({ id: "emi", level: "unknown", title: "EMI load: add your income", detail: "Record your salary or other income to see what share of it goes to EMIs.", screen: "transactions" });
    } else {
      const pct = Math.round((input.totalEmi / income) * 100);
      const title = `EMIs take ${pct}% of your income`;
      if (pct > 50) checks.push({ id: "emi", level: "red", title, detail: `${inr(input.totalEmi)} of ${inr(income)} a month. Above half leaves little for daily life or savings, and lenders treat it as overstretched. Avoid any new loan or "no-cost EMI", and put spare money towards the highest-interest loan first.`, screen: "loans" });
      else if (pct >= 30) checks.push({ id: "emi", level: "amber", title, detail: `${inr(input.totalEmi)} of ${inr(income)} a month. Under 30% is comfortable. Think twice before taking on another EMI.`, screen: "loans" });
      else checks.push({ id: "emi", level: "green", title, detail: "Comfortable. You have room in your income for savings.", screen: "loans" });
    }
  }

  // Spending more than income, recently?
  // The month in progress is left out: salary may not have arrived yet, which would look like overspending.
  const recent = input.series.slice(0, -1).filter((x) => x.income > 0).slice(-3);
  if (recent.length >= 2) {
    const over = recent.filter((x) => x.expense > x.income).length;
    if (over >= 2) checks.push({ id: "overspend", level: "red", title: `Spent more than you earned in ${over} of the last ${recent.length} months`, detail: "That gap is usually paid from savings or credit cards, and it grows quietly. Check the biggest categories in Activity and set a budget for them.", screen: "budgets" });
    else if (over === 1) checks.push({ id: "overspend", level: "amber", title: `Spent more than you earned in 1 of the last ${recent.length} months`, detail: "One heavy month happens. If it repeats, set a budget for the categories that went over.", screen: "spending-patterns" });
    else checks.push({ id: "overspend", level: "green", title: `Spent less than you earned in each of the last ${recent.length} months`, detail: "Good. Moving the difference to savings or an SIP on payday makes it stick.", screen: "transactions" });
  }

  // Credit cards: late bills and heavy use.
  for (const c of input.cards) {
    if (c.status === "overdue") {
      checks.push({ id: `card:${c.id}`, level: "red", title: `${c.label} bill is overdue`, detail: "Pay at least the minimum today to avoid a late fee and a mark on your credit score. Paying the full amount avoids interest, which on cards is among the most expensive borrowing there is.", screen: "cards" });
    } else if (c.limitUsedPct !== null && c.limitUsedPct >= 75) {
      checks.push({ id: `card:${c.id}`, level: "red", title: `${c.label}: ${c.limitUsedPct}% of the limit used this cycle`, detail: "Using most of a card's limit can lower your credit score, even if you pay in full. Try to keep it under 30%, or ask the bank for a higher limit. Never pay only the minimum: the rest attracts heavy interest.", screen: "cards" });
    } else if (c.limitUsedPct !== null && c.limitUsedPct >= 30) {
      checks.push({ id: `card:${c.id}`, level: "amber", title: `${c.label}: ${c.limitUsedPct}% of the limit used this cycle`, detail: "Keeping card use under 30% of the limit is better for your credit score. Pay it in full each month.", screen: "cards" });
    }
  }

  if (input.totalLiab > 0 && input.totalLiab > input.totalAssets) {
    checks.push({ id: "debt", level: "red", title: "You owe more than you own", detail: `Your loans and dues (${inr(input.totalLiab)}) are more than everything you've recorded owning (${inr(input.totalAssets)}). If a loan paid for a home or vehicle, add it under Net worth so this is accurate. Otherwise, pay down the costliest debt before new spending or investing.`, screen: "networth" });
  }

  for (const n of input.coverNotes) {
    if (n.level !== "warn") continue;
    checks.push({ id: `cover:${n.id}`, level: "amber", title: COVER_TITLE[n.id] ?? "Policy ending soon", detail: n.text, screen: "insurance" });
  }

  checks.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
  const red = checks.filter((c) => c.level === "red").length;
  const amber = checks.filter((c) => c.level === "amber").length;
  const known = checks.filter((c) => c.level !== "unknown").length;
  const headline = red + amber > 0 ? checks[0].title : known === 0 ? "Add income, spending and savings to get your money check" : "No red flags in what you've recorded";
  return { checks, red, amber, known, headline };
}
