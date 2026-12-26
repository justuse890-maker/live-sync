/**
 * answers.ts — the sums behind the four questions on Home, and reading what someone types to Chiku.
 * Pure functions over the user's own entries; everything stays on the phone.
 */
import { parseFragment, splitFragments } from "./capture";
import { getMonthKey, toISODate, todayISO } from "./dateUtils";
import type { PaymentMode } from "../store";

type Row = { type: string; amount: number; date: string; category?: string; isTransfer?: boolean };

/** Days from today to the end of the month, today included. */
export const daysLeftInMonth = (now: Date = new Date()) => new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;

/** What can be spent each remaining day without touching bills. */
export const perDay = (free: number, now: Date = new Date()) => Math.floor(Math.max(0, free) / daysLeftInMonth(now));

/** Today's allowance, worked out before today's spending so that it does not shrink twice. */
export function dailyAllowance(free: number, spentToday: number, now: Date = new Date()) {
  const allowance = perDay(free + spentToday, now);
  return { allowance, leftToday: Math.max(0, allowance - spentToday), over: Math.max(0, spentToday - allowance), days: daysLeftInMonth(now) };
}

const isSpending = (t: Row) => t.type === "expense" && !t.isTransfer;

export function spentOn<T extends Row>(txs: T[], isoDay: string): { total: number; entries: T[] } {
  const entries = txs.filter((t) => isSpending(t) && toISODate(t.date) === isoDay);
  return { total: entries.reduce((s, t) => s + Math.abs(t.amount), 0), entries };
}

export function categoryTotals(txs: Row[], monthKey: string): Array<{ category: string; total: number; pct: number }> {
  const totals = new Map<string, number>();
  for (const t of txs) {
    if (!isSpending(t) || getMonthKey(t.date) !== monthKey) continue;
    const category = t.category || "Other";
    totals.set(category, (totals.get(category) ?? 0) + Math.abs(t.amount));
  }
  const whole = [...totals.values()].reduce((s, v) => s + v, 0) || 1;
  return [...totals].sort((a, b) => b[1] - a[1]).map(([category, total]) => ({ category, total, pct: Math.round((total / whole) * 100) }));
}

export type Draft = {
  title: string;
  merchant?: string;
  category: string;
  amount: number;
  type: "expense" | "income";
  date: string;
  /** Only set when the person said how they paid. */
  mode?: PaymentMode;
};

const QUESTION = /\?|^\s*(how|what|where|when|why|which|can|could|should|did|do|am|is|are|show|tell|give|summar|recap|explain)\b|\b(afford|buy|kitna|kitne|kahan|kaha|kya|kyun|khareed|kharid)\b|\b(how much|total|summary|recap|report|spending|expenses)\b/i;
const FILLER = /\b(spent|spend|paid|pay|for|on|at|from|to|received|credited|got|ka|ke|ki|mein|me|diya|kharch|rs|rupees|inr|cash|upi|gpay|phonepe|paytm|debit|credit|card|yesterday|today|aaj|kal)\b/gi;

function modeIn(text: string): PaymentMode | undefined {
  if (/\bcash\b/i.test(text)) return "cash";
  if (/\b(upi|gpay|phonepe|paytm)\b/i.test(text)) return "upi";
  if (/\bdebit\s*card\b/i.test(text)) return "debit";
  if (/\bcredit\s*card\b|\bcard\b/i.test(text)) return "credit";
  return undefined;
}

const titleCase = (s: string) => s.replace(/\S+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
const words = (s: string) => s.replace(/₹|[\d,]+(\.\d+)?(\/-)?/g, " ").replace(FILLER, " ").replace(/[^\p{L}\p{M}&' ]+/gu, " ").replace(/\s+/g, " ").trim();

/**
 * Entries described in a sentence such as "chai 40 aur auto 210 cash", or null when the text is a question
 * or has no amount. Nothing is saved from this: the person checks each entry first.
 */
export function draftsFromText(text: string, now: Date = new Date()): Draft[] | null {
  if (!/\d/.test(text) || QUESTION.test(text)) return null;
  const parts = splitFragments(text);
  const fragments = parts.length ? parts : [text];
  // One payment word for the whole sentence applies to every entry in it.
  const spoken = fragments.map(modeIn).filter(Boolean) as PaymentMode[];
  const shared = new Set(spoken).size === 1 ? spoken[0] : undefined;
  const drafts: Draft[] = [];
  for (const fragment of fragments) {
    const p = parseFragment(fragment);
    if (!p) continue;
    const merchant = p.merchant ? words(p.merchant) || undefined : undefined;
    const category = p.type === "income" ? "Income" : p.category || "Other";
    drafts.push({
      title: titleCase(merchant || words(fragment)) || (p.type === "income" ? "Income" : category),
      merchant,
      category,
      amount: p.amount,
      type: p.type,
      date: p.date || todayISO(now),
      mode: p.type === "income" ? undefined : modeIn(fragment) ?? shared,
    });
  }
  return drafts.length ? drafts : null;
}
