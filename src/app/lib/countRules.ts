/**
 * countRules.ts — which entries count towards income and spending, and by how much.
 *
 * Stored entries are never changed. `forTotals` returns the list every total in the app is built from
 * (store.transactions): it leaves out what shouldn't count and nets refunds against their purchases.
 *
 *   transfer          own-account move: never counts (transfers.ts)
 *   countInTotals     the person's own choice: false leaves an entry out, true keeps it in
 *   card bill payment left out when card purchases are recorded too, otherwise the same spending counts
 *                     twice; kept when no card purchases are recorded, because the bill is then the only record
 *   refund            not income: it reduces the purchase it belongs to (chosen by the person, or matched by
 *                     merchant). A refund with no matching purchase is left out and flagged for review.
 */
import { isTransfer } from "./transfers";
import { txKind } from "./txKind";
import { normKey } from "./safeText";

type Row = {
  id: string; type: string; amount: number; date: string; title?: unknown; merchant?: unknown; category?: string;
  isTransfer?: boolean; creditCardId?: string; payments?: Array<{ mode?: string }>;
  countInTotals?: boolean; refundOf?: string;
  categorySplits?: CategorySplit[];
};

export type CategorySplit = { category: string; amount: number };
const paise = (n: number) => Math.round((Number(n) || 0) * 100);

/** Why a split can't be saved, or null when its parts add up to the entry's amount. */
export function splitProblem(total: number, parts: CategorySplit[]): string | null {
  if (parts.length < 2) return "Add at least two parts";
  if (parts.some((p) => !String(p.category || "").trim())) return "Choose a category for every part";
  if (parts.some((p) => !(paise(p.amount) > 0))) return "Every part needs an amount above zero";
  const gap = paise(Math.abs(total)) - parts.reduce((s, p) => s + paise(p.amount), 0);
  if (gap > 0) return `Parts are ₹${(gap / 100).toLocaleString("en-IN")} short of the total`;
  if (gap < 0) return `Parts are ₹${(-gap / 100).toLocaleString("en-IN")} over the total`;
  return null;
}

const REFUND_TEXT = /\b(refund(ed)?|reversal|reversed)\b/i;
const MATCH_DAYS = 120;
const DAY = 86_400_000;

export function isRefund(t: Row): boolean {
  if (t.type !== "income") return false;
  if (t.refundOf) return true;
  if (/^refund$/i.test(String(t.category ?? "").trim())) return true;
  return REFUND_TEXT.test(`${t.title ?? ""} ${t.merchant ?? ""}`);
}

const usesCard = (t: Row) => !!t.creditCardId || (t.payments ?? []).some((p) => p?.mode === "credit");

/** Whether the person records card purchases at all, which decides whether card bill payments count. */
export const recordsCardPurchases = (txs: Row[]) => txs.some((t) => t.type === "expense" && !isTransfer(t) && usesCard(t));

/** Whether one entry counts in totals, before refunds are netted. */
export function countsInTotals(t: Row, cardPurchasesRecorded: boolean): boolean {
  if (isTransfer(t)) return false;
  if (t.countInTotals === false) return false;
  if (t.countInTotals === true) return true;
  if (isRefund(t)) return false;
  if (t.type === "expense" && cardPurchasesRecorded && txKind(t as any) === "card_bill") return false;
  return true;
}

const keyOf = (t: Row) => normKey(t.merchant || t.title);
const day = (t: Row) => new Date(`${String(t.date).slice(0, 10)}T00:00:00`).getTime();

/** refund id → purchase id, for every refund that can be placed. */
export function refundLinks(txs: Row[]): Map<string, string> {
  const links = new Map<string, string>();
  const byId = new Map(txs.map((t) => [t.id, t]));
  const expenses = txs.filter((t) => t.type === "expense" && !isTransfer(t));
  for (const r of txs) {
    if (!isRefund(r)) continue;
    if (r.refundOf && byId.get(r.refundOf)?.type === "expense") { links.set(r.id, r.refundOf); continue; }
    const k = keyOf(r);
    if (!k) continue;
    const amt = Math.abs(Number(r.amount) || 0);
    const when = day(r);
    const match = expenses
      .filter((e) => keyOf(e) === k && Math.abs(Number(e.amount) || 0) >= amt && day(e) <= when && when - day(e) <= MATCH_DAYS * DAY)
      .sort((a, b) => day(b) - day(a))[0];
    if (match) links.set(r.id, match.id);
  }
  return links;
}

/** The entries every total is built from. Purchases with refunds come back as copies with the net amount. */
export function forTotals<T extends Row>(txs: T[]): T[] {
  const cards = recordsCardPurchases(txs);
  const refunded = new Map<string, number>();
  for (const [refundId, purchaseId] of refundLinks(txs)) {
    const r = txs.find((t) => t.id === refundId);
    refunded.set(purchaseId, (refunded.get(purchaseId) ?? 0) + Math.abs(Number(r?.amount) || 0));
  }
  const out: T[] = [];
  for (const t of txs) {
    if (!countsInTotals(t, cards)) continue;
    const back = refunded.get(t.id);
    let row: T = t;
    if (back && t.type === "expense") {
      const gross = Math.abs(Number(t.amount) || 0);
      const net = Math.max(0, gross - back);
      const sign = Number(t.amount) < 0 ? -1 : 1;
      row = { ...t, amount: sign * net, grossAmount: t.amount, refundedAmount: Math.min(back, gross) } as T;
    }
    const parts = t.categorySplits;
    if (t.type === "expense" && parts && !splitProblem(Number(t.amount), parts)) {
      // One entry, several categories: each part counts in its own category. A refund is shared in proportion.
      const ratio = Math.abs(Number(row.amount)) / Math.abs(Number(t.amount) || 1);
      const sign = Number(t.amount) < 0 ? -1 : 1;
      parts.forEach((p, i) => out.push({ ...row, id: `${t.id}#${i + 1}`, splitOf: t.id, category: p.category, amount: sign * Math.round(p.amount * ratio * 100) / 100 } as T));
    } else {
      out.push(row);
    }
  }
  return out;
}

/** Refunds that couldn't be matched to a purchase: shown for review so the person can link them. */
export function unlinkedRefunds<T extends Row>(txs: T[]): T[] {
  const links = refundLinks(txs);
  return txs.filter((t) => isRefund(t) && t.countInTotals !== true && !links.has(t.id));
}

export type NotCountedReason = "card_bill" | "refund" | "refund_unlinked" | "excluded";

/** Why each entry is left out of totals (transfers are shown separately and not listed). */
export function notCountedReasons(txs: Row[]): Map<string, NotCountedReason> {
  const cards = recordsCardPurchases(txs);
  const links = refundLinks(txs);
  const out = new Map<string, NotCountedReason>();
  for (const t of txs) {
    if (isTransfer(t) || countsInTotals(t, cards)) continue;
    if (t.countInTotals === false) out.set(t.id, "excluded");
    else if (isRefund(t)) out.set(t.id, links.has(t.id) ? "refund" : "refund_unlinked");
    else out.set(t.id, "card_bill");
  }
  return out;
}
