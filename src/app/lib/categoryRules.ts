/**
 * categoryRules.ts — remember the category the person chose for a payee, on this phone only.
 *
 * When someone changes an entry's category (say ₹8,000 to "Rahul" → Rent), the app offers to apply it to
 * the other spending from that payee and to new entries from them. Rules are per person and never leave
 * the device: another person's payments to a "Rahul" are unaffected.
 */
import { safeText } from "./safeText";

export type CategoryRule = { id: string; key: string; category: string; createdAt: string };
type Row = { id: string; type: string; category?: string; title?: unknown; merchant?: unknown; isTransfer?: boolean };

/** Payee name reduced to lower-case words, so "Rahul  Sharma" and "rahul sharma" match. Digits-only names give "". */
export function ruleKey(t: Pick<Row, "title" | "merchant">): string {
  const k = safeText(t.merchant || t.title).toLowerCase().replace(/[^a-zऀ-ॿ]+/g, " ").trim();
  return k.length >= 2 ? k : "";
}

/** Other spending from the same payee whose category differs from `category`. */
export function similarEntries<T extends Row>(all: T[], changed: T, category: string): T[] {
  const k = ruleKey(changed);
  if (!k) return [];
  return all.filter((t) => t.id !== changed.id && t.type === "expense" && !t.isTransfer && t.category !== category && ruleKey(t) === k);
}

export function upsertRule(rules: CategoryRule[], t: Pick<Row, "title" | "merchant">, category: string, now: string = new Date().toISOString()): CategoryRule[] {
  const key = ruleKey(t);
  if (!key) return rules;
  return [...rules.filter((r) => r.key !== key), { id: key, key, category, createdAt: now }];
}

/** Gives new spending the category the person chose for that payee before. Income and transfers are left alone. */
export function applyRules<T extends Row>(t: T, rules: CategoryRule[]): T {
  if (t.type !== "expense" || t.isTransfer || rules.length === 0) return t;
  const key = ruleKey(t);
  const rule = key ? rules.find((r) => r.key === key) : undefined;
  return rule ? { ...t, category: rule.category } : t;
}
