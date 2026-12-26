/**
 * investSummary.ts — plain-language figures for the Investments screen (holdings and SIPs together).
 *
 * "Market-linked" money (mutual funds, shares, ELSS, NPS) can rise or fall with the market. NPS can hold
 * up to 75% in shares, so it is market-linked even though it is retirement money.
 * "Fixed-return" money (FDs, PPF) grows at a set rate and does not fall.
 * Every figure uses only the values the person entered. Nothing is fetched from a market.
 */
import type { Investment, Sip } from "../store";

const MARKET = new Set(["mutual_fund", "stocks", "elss", "nps"]);
const FIXED = new Set(["fixed_deposit", "ppf"]);
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** What a holding is worth now: the current value entered (even ₹0), or what was put in when no value was entered. */
export const holdingValue = (i: Pick<Investment, "currentValue" | "investedAmount">) =>
  i.currentValue === undefined || i.currentValue === null || (i.currentValue as unknown) === "" ? n(i.investedAmount) : n(i.currentValue);

export function investMix(items: Investment[]) {
  let total = 0, invested = 0, marketLinked = 0, fixed = 0, other = 0;
  for (const i of items) {
    const v = holdingValue(i);
    total += v; invested += n(i.investedAmount);
    if (MARKET.has(i.type)) marketLinked += v; else if (FIXED.has(i.type)) fixed += v; else other += v;
  }
  const gain = total - invested;
  return {
    total, invested, gain,
    gainPct: invested > 0 ? Math.round((gain / invested) * 1000) / 10 : null,
    marketLinked, fixed, other,
    marketPct: pct(marketLinked, total), fixedPct: pct(fixed, total), otherPct: pct(other, total),
  };
}

/** Monthly cash going into SIPs; a quarterly SIP counts as a third of its amount each month. */
export function monthlySipTotal(sips: Array<Pick<Sip, "amount" | "frequency">>): number {
  return Math.round(sips.reduce((s, x) => s + (x.frequency === "quarterly" ? n(x.amount) / 3 : n(x.amount)), 0));
}

/** What a monthly amount could grow to, as a range, paid at the start of each month. Not a promise. */
export function sipFutureRange(monthly: number, years: number, lowRate = 8, highRate = 12) {
  if (!(monthly > 0) || !(years > 0)) return null;
  const months = Math.round(years * 12);
  const fv = (annual: number) => { const r = annual / 1200; return Math.round(monthly * ((Math.pow(1 + r, months) - 1) / r) * (1 + r)); };
  return { paidIn: Math.round(monthly * months), low: fv(lowRate), high: fv(highRate), lowRate, highRate };
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Next date money leaves for this SIP. Quarterly SIPs repeat every three months from their start month. */
export function nextSipDate(s: Pick<Sip, "deductionDate" | "frequency" | "startDate">, now: Date = new Date()): string {
  const day = Math.min(Math.max(1, Math.floor(n(s.deductionDate)) || 1), 28);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [sy, sm] = String(s.startDate || ymd(now)).split("-").map(Number);
  const start = new Date(sy, (sm || 1) - 1, day);
  const step = s.frequency === "quarterly" ? 3 : 1;
  let d = start;
  if (d < today) {
    const monthsSince = (today.getFullYear() - start.getFullYear()) * 12 + (today.getMonth() - start.getMonth());
    const k = Math.floor(monthsSince / step) * step;
    d = new Date(start.getFullYear(), start.getMonth() + k, day);
    if (d < today) d = new Date(start.getFullYear(), start.getMonth() + k + step, day);
  }
  return ymd(d);
}

/** A gentle warning when a value looks like a typing slip (10× up or 90% down). */
export function valueCheck(invested: number, current: number): string | null {
  if (!(invested > 0) || !(current > 0)) return null;
  const ratio = current / invested;
  if (ratio >= 5) return `That's about ${Math.round(ratio)}× what you put in. Check the current value is right.`;
  if (ratio <= 0.2) return `That's a ${Math.round((1 - ratio) * 100)}% fall. Check the current value is right.`;
  return null;
}
