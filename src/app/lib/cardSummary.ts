/**
 * cardSummary.ts — one line per credit card for Home and the Cards tab.
 *
 * Due dates and statement amounts are read from the same obligations list that
 * drives reminders (id `card:<cardId>`), so a card can never show one date here
 * and another in a notification. A card with a due day but no obligation has
 * had this cycle's bill marked paid.
 */
import { isCreditCardType } from "./obligations";

export type CardSummaryInput = {
  id: string; bankName: string; cardName: string; last4Digits: string;
  cardType?: string; creditLimit?: number; statementDate?: number; dueDate?: number;
};

export type CardSummary = {
  id: string;
  /** Card name, or "Bank ••1234" when the name is blank. */
  label: string;
  status: "overdue" | "paid" | "due_soon" | "due" | "no_due_date";
  /** Statement amount when the user entered one for this cycle. */
  due: number | null;
  /** Whole days until the due date; negative once it has passed. */
  dueInDays: number | null;
  /** "YYYY-MM-DD" of the due date; its first seven characters are the month a payment is stamped with. */
  dueOn: string | null;
  /** "YYYY-MM-DD" the current billing cycle began (the 1st when the card has no statement day). */
  cycleFrom: string;
  spentThisCycle: number;
  /** 0–100, capped; null when the card has no limit recorded. */
  limitUsedPct: number | null;
};

type TxRow = { type: string; amount: number; date: string; creditCardId?: string; isTransfer?: boolean };
type DueRow = { id: string; dueAt: Date; amount?: number };

const DUE_SOON_DAYS = 5;
const DAY_MS = 86_400_000;
const ORDER: Record<CardSummary["status"], number> = { overdue: 0, due_soon: 1, due: 2, no_due_date: 3, paid: 4 };

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** First day of the billing cycle that contains `now`. */
function cycleStart(statementDate: number | undefined, now: Date): Date {
  if (!statementDate || statementDate < 1) return new Date(now.getFullYear(), now.getMonth(), 1);
  const day = Math.min(Math.floor(statementDate), 28);
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), day);
  return thisMonth <= startOfDay(now) ? thisMonth : new Date(now.getFullYear(), now.getMonth() - 1, day);
}

/** This card's spending rows from `from` up to today. The spend total and the list on the Cards tab both come from here. */
export function cycleRows<T extends TxRow>(cardId: string, txs: T[], from: string, now: Date = new Date()): T[] {
  const today = ymd(now);
  return txs.filter((t) => {
    if (t.creditCardId !== cardId || t.type !== "expense" || t.isTransfer) return false;
    const day = String(t.date).slice(0, 10);
    return day >= from && day <= today;
  });
}

/**
 * @param opts.includeNonCredit also return debit, forex and prepaid cards (for the Cards tab). They carry
 *   spend only: no bill status and no limit-used figure, because their limit is not a credit line.
 */
export function cardSummaries(cards: CardSummaryInput[], txs: TxRow[], obligations: DueRow[], now: Date = new Date(), opts: { includeNonCredit?: boolean } = {}): CardSummary[] {
  const out = cards
    .filter((c) => opts.includeNonCredit || isCreditCardType(c.cardType))
    .map((c): CardSummary => {
      const credit = isCreditCardType(c.cardType);
      const from = ymd(cycleStart(credit ? c.statementDate : undefined, now));
      // Expenses are stored with either sign.
      const spent = cycleRows(c.id, txs, from, now).reduce((sum, t) => sum + Math.abs(Number(t.amount) || 0), 0);
      const limit = credit && c.creditLimit && c.creditLimit > 0 ? c.creditLimit : null;
      const ob = credit ? obligations.find((o) => o.id === `card:${c.id}`) : undefined;
      const dueInDays = ob ? Math.round((startOfDay(ob.dueAt).getTime() - startOfDay(now).getTime()) / DAY_MS) : null;
      const status: CardSummary["status"] = !credit || !c.dueDate ? "no_due_date" : !ob ? "paid" : dueInDays! < 0 ? "overdue" : dueInDays! <= DUE_SOON_DAYS ? "due_soon" : "due";
      const billed = status !== "paid" && status !== "no_due_date";
      return {
        id: c.id,
        label: c.cardName?.trim() || `${c.bankName} ••${c.last4Digits}`,
        status,
        due: billed && ob?.amount && ob.amount > 0 ? ob.amount : null,
        dueInDays: billed ? dueInDays : null,
        dueOn: billed && ob ? ymd(ob.dueAt) : null,
        cycleFrom: from,
        spentThisCycle: spent,
        limitUsedPct: limit ? Math.min(100, Math.round((spent / limit) * 100)) : null,
      };
    });
  return out.sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.dueInDays ?? 0) - (b.dueInDays ?? 0));
}
