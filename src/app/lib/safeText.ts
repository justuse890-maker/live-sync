/**
 * safeText.ts — read a text field that might not be text.
 *
 * Saved records are user data and can hold anything (a transaction once had the NUMBER 453453 as its title). Calling
 * .trim() on such a value throws, and because the same key-building code runs while the app loads, one odd record made
 * the whole app look empty. Use these wherever a title / merchant / name is turned into a key or label.
 */
export const safeText = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : "");

/** Trimmed, lower-cased comparison key for any value. */
export const normKey = (v: unknown): string => safeText(v).trim().toLowerCase();

const TEXT_FIELDS = ["title", "merchant", "category", "subcategory", "notes", "scope", "account", "accountId"] as const;

/**
 * Makes an entry's text fields real text, in memory only (what's stored is left alone).
 * A number becomes its digits; anything else that isn't text (an object, a list) is dropped,
 * and a missing category becomes "Other". Rows that are already clean are returned unchanged.
 */
export function cleanTextFields<T extends Record<string, any>>(row: T): T {
  if (!row || typeof row !== "object") return row;
  let out: Record<string, any> | null = null;
  for (const key of TEXT_FIELDS) {
    const v = row[key];
    if (v == null || typeof v === "string") continue;
    out ??= { ...row };
    if (typeof v === "number" || typeof v === "boolean") out[key] = String(v);
    else delete out[key];
  }
  if (typeof (out ?? row).category !== "string" || !(out ?? row).category.trim()) {
    out ??= { ...row };
    out.category = "Other";
  }
  return (out ?? row) as T;
}
