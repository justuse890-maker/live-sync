/**
 * commitments.ts — "what must I pay every month?" and "can I afford this?".
 *
 * Built only from what the person recorded, on the phone. Card bills are left out on purpose:
 * a card bill pays for spending that is already counted when it happens.
 */
import { detectRecurring } from "./recurring";
import { preEmiAmount } from "./loanEngine";
import { nextChitDue, type Chit } from "./chit";
import { yearlyPremium, nextPremiumDue } from "./insuranceSummary";
import { normKey } from "./safeText";
import type { ScreenId } from "../components/types";

export type CommitmentKind = "emi" | "bnpl" | "insurance" | "subscription" | "sip" | "chit" | "repeat";
export type Commitment = { id: string; kind: CommitmentKind; name: string; monthly: number; note?: string; screen: ScreenId };

export const KIND_LABEL: Record<CommitmentKind, string> = {
  emi: "Loan EMIs", bnpl: "Pay-later", insurance: "Insurance", subscription: "Subscriptions",
  sip: "SIPs (savings)", chit: "Chit funds", repeat: "Other bills that repeat",
};

type Row = { type: string; amount: number; date: string; title?: unknown; merchant?: unknown; category?: string; isTransfer?: boolean };
export type CommitmentInput = {
  structuredLoans: any[];
  subscriptions: Array<{ id: string; name: string; cost: number; status?: string; period?: string }>;
  insurance: any[];
  sips: Array<{ id: string; fundName: string; amount: number; frequency?: string }>;
  chits?: Chit[];
  transactions: Row[];
};

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
// Payments in these categories belong to the records above, so they are not listed a second time.
const COVERED = /emi|loan|insurance|premium|subscription|sip|invest|mutual|chit|credit card|card bill|saving/i;
// Everyday spending is a choice each time, not a commitment, even when the amount happens to repeat.
const EVERYDAY = /food|dining|grocer|shopping|travel|transport|fuel|cash|medical|festival|gift/i;

export function monthlyCommitments(input: CommitmentInput, now: Date = new Date()): { items: Commitment[]; total: number; emiTotal: number; notInEntries: number } {
  const items: Commitment[] = [];
  const add = (c: Commitment) => { if (c.monthly > 0) items.push({ ...c, monthly: Math.round(c.monthly) }); };

  for (const l of input.structuredLoans) {
    if (l.closed) continue;
    const pre = l.phase === "pre_emi";
    add({ id: `emi:${l.id}`, kind: l.loanType === "bnpl" ? "bnpl" : "emi", name: l.lenderName, screen: "loans",
      monthly: num(pre ? preEmiAmount(l.disbursedAmount ?? 0, l.interestRatePA ?? 0) : l.emiAmount), note: pre ? "Pre-EMI interest" : undefined });
  }
  for (const p of input.insurance) {
    if (!nextPremiumDue(p, now)) continue;
    const yearly = yearlyPremium(p);
    add({ id: `ins:${p.id}`, kind: "insurance", name: p.name, monthly: yearly / 12, screen: "insurance",
      note: p.premiumFrequency === "monthly" ? undefined : "Set aside each month" });
  }
  for (const s of input.subscriptions) {
    if (s.status && /cancel|paused|inactive/i.test(s.status)) continue;
    const yearly = /year|annual/i.test(s.period || "");
    add({ id: `sub:${s.id}`, kind: "subscription", name: s.name, monthly: num(s.cost) / (yearly ? 12 : 1), screen: "subscriptions", note: yearly ? "Yearly plan, per month" : undefined });
  }
  for (const s of input.sips) {
    add({ id: `sip:${s.id}`, kind: "sip", name: s.fundName, monthly: num(s.amount) / (s.frequency === "quarterly" ? 3 : 1), screen: "investments" });
  }
  for (const c of input.chits ?? []) {
    const next = nextChitDue({ ...c, entries: c.entries || [] });
    if (next) add({ id: `chit:${c.id}`, kind: "chit", name: c.name, monthly: num(next.amount), screen: "chits" });
  }

  // Bills only visible from payment history (rent, internet…): same amount, month after month.
  const known = items.map((i) => ({ name: normKey(i.name), monthly: i.monthly }));
  const covered = new Set(input.transactions.filter((t) => COVERED.test(t.category || "") || EVERYDAY.test(t.category || "")).map((t) => normKey(t.merchant || t.title)));
  for (const s of detectRecurring(input.transactions, now)) {
    if (s.status !== "mature" || !s.fixedAmount) continue;
    const key = normKey(s.label);
    if (covered.has(key)) continue;
    if (known.some((k) => (k.name && (key.includes(k.name) || k.name.includes(key))) || k.monthly === Math.round(s.lastAmount))) continue;
    add({ id: `rep:${s.key}`, kind: "repeat", name: s.label, monthly: num(s.lastAmount), screen: "transactions", note: "Seen in your entries" });
  }

  items.sort((a, b) => b.monthly - a.monthly);
  const sum = (list: Commitment[]) => list.reduce((s, i) => s + i.monthly, 0);
  // Commitments with no matching payment in recent entries are missing from "usual spending", so the
  // affordability check has to add them on top.
  const since = new Date(now.getFullYear(), now.getMonth() - 3, 1);
  const recent = input.transactions.filter((t) => t.type === "expense" && !t.isTransfer && new Date(t.date) >= since);
  const inEntries = (c: Commitment) => c.kind === "repeat" || recent.some((t) => {
    const who = normKey(t.merchant || t.title);
    const name = normKey(c.name);
    return Math.round(Math.abs(t.amount)) === c.monthly || (who !== "" && name !== "" && (who.includes(name) || name.includes(who)));
  });
  return { items, total: sum(items), emiTotal: sum(items.filter((i) => i.kind === "emi" || i.kind === "bnpl")), notInEntries: sum(items.filter((i) => !inEntries(i))) };
}

export function monthlyEmi(principal: number, ratePA: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = ratePA / 1200;
  if (r === 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

export type Plan = { price: number } & ({ mode: "full" } | { mode: "emi"; months: number; ratePA: number; fee: number });
export type Money = { income: number; spend: number; savings: number | null; emiTotal: number };
export type Verdict = "yes" | "careful" | "no" | "unknown";
export type Answer = {
  verdict: Verdict;
  reasons: string[];
  emi?: { monthly: number; totalPaid: number; extra: number; emiShare: number | null };
  savingsAfter: number | null;
  monthsOfSavings: number | null;
  leftEachMonth: number | null;
};

const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const months = (n: number) => `${n < 0 ? 0 : Math.round(n * 10) / 10} ${Math.round(n * 10) / 10 === 1 ? "month" : "months"}`;

export function canAfford(plan: Plan, money: Money): Answer {
  const { income, spend, savings, emiTotal } = money;
  const surplus = income > 0 ? income - spend : null;
  const reasons: string[] = [];
  let level = 0; // 0 fine, 1 careful, 2 no
  const flag = (l: number, text: string) => { level = Math.max(level, l); reasons.push(text); };

  if (plan.mode === "full") {
    const savingsAfter = savings === null ? null : savings - plan.price;
    const cushion = savingsAfter === null || spend <= 0 ? null : Math.max(0, savingsAfter) / spend;
    const fromMonth = surplus !== null && plan.price <= surplus;

    if (savingsAfter !== null && savingsAfter < 0 && !fromMonth) flag(2, `It costs more than your recorded savings of ${rupees(savings!)}.`);
    else if (cushion !== null && !fromMonth) {
      if (cushion < 1) flag(2, `Your savings would cover less than 1 month of spending afterwards.`);
      else if (cushion < 3) flag(1, `Your savings would cover only ${months(cushion)} afterwards. 3 months or more is safer.`);
      else reasons.push(`Your savings would still cover ${months(cushion)} of spending.`);
    }
    if (fromMonth) reasons.push(`It fits inside the ${rupees(surplus!)} you usually have left in a month.`);
    else if (surplus !== null && surplus <= 0) flag(1, "You usually spend all you earn, so this comes out of savings and is hard to rebuild.");
    else if (surplus !== null) reasons.push(`It is about ${months(plan.price / surplus)} of what you usually have left.`);

    if (savings === null && !fromMonth) {
      return { verdict: "unknown", reasons: [...reasons, "Add your savings balance under Net worth to get an answer."], savingsAfter: null, monthsOfSavings: null, leftEachMonth: surplus };
    }
    return { verdict: (["yes", "careful", "no"] as const)[level], reasons, savingsAfter: fromMonth ? savings : savingsAfter, monthsOfSavings: fromMonth ? (savings === null || spend <= 0 ? null : savings / spend) : cushion, leftEachMonth: surplus };
  }

  const monthly = monthlyEmi(plan.price, plan.ratePA, plan.months);
  const totalPaid = monthly * plan.months + plan.fee;
  const extra = totalPaid - plan.price;
  const emiShare = income > 0 ? ((emiTotal + monthly) / income) * 100 : null;
  const left = surplus === null ? null : surplus - monthly;
  const emi = { monthly: Math.round(monthly), totalPaid: Math.round(totalPaid), extra: Math.round(extra), emiShare: emiShare === null ? null : Math.round(emiShare) };

  if (extra >= 1) reasons.push(`Paying in parts costs ${rupees(extra)} more than paying once.`);
  const cushion = savings === null || spend <= 0 ? null : savings / spend;
  if (emiShare === null) {
    return { verdict: "unknown", reasons: [...reasons, "Record your income to see whether this EMI fits."], emi, savingsAfter: savings, monthsOfSavings: cushion, leftEachMonth: null };
  }
  if (emiShare > 50) flag(2, `All EMIs together would take ${emi.emiShare}% of your income. Above half is overstretched.`);
  else if (emiShare > 30) flag(1, `All EMIs together would take ${emi.emiShare}% of your income. Under 30% is comfortable.`);
  else reasons.push(`All EMIs together would take ${emi.emiShare}% of your income.`);
  if (left! < 0) flag(2, `Your usual spending plus this EMI is ${rupees(-left!)} more than you earn each month.`);
  else if (left! < income * 0.1) flag(1, `Only ${rupees(left!)} would be left each month.`);
  else reasons.push(`About ${rupees(left!)} would still be left each month.`);
  if (cushion !== null && cushion < 3) flag(1, `Your savings cover only ${months(cushion)}. A job loss would make this EMI hard to pay.`);

  return { verdict: (["yes", "careful", "no"] as const)[level], reasons, emi, savingsAfter: savings, monthsOfSavings: cushion, leftEachMonth: left };
}
