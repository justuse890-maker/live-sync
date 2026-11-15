/**
 * insuranceSummary.ts — premiums and cover, in plain words.
 *
 * Premium dates step forward from the first due date by the premium frequency (older policies have
 * no frequency and are treated as yearly). An unpaid premium stays the current one for 30 days (the
 * usual insurer grace period) until it is marked paid, so a late payment is not silently skipped.
 *
 * Cover guidance uses common Indian rules of thumb, stated as guides, not advice: term life of about
 * 10 × yearly income for anyone with dependants, and at least ₹5 lakh of family health cover.
 */
import type { InsurancePolicy } from "../store";

const DAY = 86_400_000;
const STEP = { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 } as const;
const PER_YEAR = { monthly: 12, quarterly: 4, half_yearly: 2, yearly: 1 } as const;
export type PremiumFrequency = keyof typeof STEP;
export const FREQUENCY_LABEL: Record<PremiumFrequency, string> = { monthly: "a month", quarterly: "every 3 months", half_yearly: "every 6 months", yearly: "a year" };

const freq = (p: Pick<InsurancePolicy, "premiumFrequency">): PremiumFrequency => (p.premiumFrequency && p.premiumFrequency in STEP ? p.premiumFrequency : "yearly");
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (s?: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s ?? ""));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};
const addMonths = (from: Date, k: number) => {
  const d = new Date(from.getFullYear(), from.getMonth() + k, 1);
  d.setDate(Math.min(from.getDate(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d;
};

export function yearlyPremium(p: Pick<InsurancePolicy, "premiumAmount" | "premiumFrequency">): number {
  return Math.round((Number(p.premiumAmount) || 0) * PER_YEAR[freq(p)]);
}

/** "YYYY-MM-DD" of the next premium to pay, or null when the policy has ended or has no due date. */
export function nextPremiumDue(p: Pick<InsurancePolicy, "dueDate" | "expiryDate" | "premiumFrequency" | "lastPaidFor">, now: Date = new Date()): string | null {
  const first = parse(p.dueDate);
  if (!first) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = parse(p.expiryDate);
  if (end && end < today) return null;
  const step = STEP[freq(p)];
  const graceFrom = new Date(today.getTime() - 30 * DAY);
  let k = 0, d = first;
  while ((d < graceFrom || (p.lastPaidFor && ymd(d) <= p.lastPaidFor)) && k < 1200) { k += step; d = addMonths(first, k); }
  if (end && d > end) return null;
  return ymd(d);
}

/** ₹ in lakh / crore, the way people say it: ₹5 lakh, ₹1.2 Cr. */
export function inrShort(n: number): string {
  const t = (x: number) => String(Math.round(x * 10) / 10);
  if (n >= 1e7) return `₹${t(n / 1e7)} Cr`;
  if (n >= 1e5) return `₹${t(n / 1e5)} lakh`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export type CoverNote = { id: string; level: "warn" | "info"; text: string };

export function coverCheck({ policies, yearlyIncome, hasLoans }: { policies: InsurancePolicy[]; yearlyIncome: number; hasLoans: boolean }, now: Date = new Date()): CoverNote[] {
  const out: CoverNote[] = [];
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const live = policies.filter((p) => { const e = parse(p.expiryDate); return !e || e >= today; });
  const sum = (type: string) => live.filter((p) => p.type === type).reduce((s, p) => s + (Number(p.coverageAmount) || 0), 0);
  const life = sum("life"), health = sum("health");
  const lifeGuide = yearlyIncome * 10;

  if (life === 0) {
    out.push({
      id: "life", level: "warn",
      text: hasLoans
        ? "No life cover recorded, and you have loans. If someone depends on your income or co-signed a loan, a term plan at least as big as the loans protects them."
        : yearlyIncome > 0
          ? `No life cover recorded. If anyone depends on your income, a term plan of about ${inrShort(lifeGuide)} (10 × your yearly income) is the usual starting point.`
          : "No life cover recorded. If anyone depends on your income, a term plan is the cheapest way to protect them.",
    });
  } else if (yearlyIncome > 0 && life < lifeGuide) {
    out.push({ id: "life", level: "info", text: `Life cover is ${inrShort(life)}, about ${Math.round(life / yearlyIncome)} × your yearly income. 10 × (${inrShort(lifeGuide)}) is the usual guide.` });
  }

  if (health === 0) out.push({ id: "health", level: "warn", text: "No health insurance recorded. One hospital stay can cost lakhs. ₹5 lakh family cover is a sensible minimum." });
  else if (health < 500000) out.push({ id: "health", level: "info", text: `Health cover is ${inrShort(health)}. ₹5 lakh family cover is a sensible minimum.` });

  for (const p of live) {
    const e = parse(p.expiryDate);
    if (e && e.getTime() - today.getTime() <= 30 * DAY) {
      out.push({ id: `expiry:${p.id}`, level: "warn", text: `${p.name} ends on ${e.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}. Renew it before then so you're not left without cover.` });
    }
  }
  return out;
}
