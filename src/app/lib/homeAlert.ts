/**
 * homeAlert.ts — Home shows at most one alert. This picks it.
 * Order of urgency: an overdue bill, then entries that need a second look, then a blown budget,
 * then a category running well above usual.
 */
import { inr } from "../components/types";

export type HomeAlert = {
  kind: "overdue" | "review" | "budget" | "unusual";
  text: string;
  target: "notes" | "review-sheet" | "budgets" | "activity";
  category?: string;
};

export function pickHomeAlert({ overdue, reviewCount, overBudget, unusual = [] }: {
  overdue: Array<{ title: string; amount?: number }>;
  reviewCount: number;
  overBudget: Array<{ category: string; over: number }>;
  unusual?: Array<{ category: string; percent: number; extra: number }>;
}): HomeAlert | null {
  if (overdue.length > 1) return { kind: "overdue", text: `${overdue.length} bills are overdue`, target: "notes" };
  if (overdue.length === 1) {
    const { title, amount } = overdue[0];
    return { kind: "overdue", text: amount && amount > 0 ? `${title} is overdue · ${inr(amount)}` : `${title} is overdue`, target: "notes" };
  }
  if (reviewCount > 0) return { kind: "review", text: reviewCount === 1 ? "1 entry needs a second look" : `${reviewCount} entries need a second look`, target: "review-sheet" };
  if (overBudget.length > 1) return { kind: "budget", text: `${overBudget.length} budgets are over`, target: "budgets" };
  if (overBudget.length === 1) return { kind: "budget", text: `${overBudget[0].category} is over budget by ${inr(overBudget[0].over)}`, target: "budgets" };
  if (unusual.length > 0) {
    const top = unusual[0];
    return { kind: "unusual", text: `${top.category} is ${top.percent}% above usual · ${inr(top.extra)} more`, target: "activity", category: top.category };
  }
  return null;
}
