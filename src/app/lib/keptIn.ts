/**
 * keptIn.ts — where the money saved towards a goal actually sits.
 *
 * LiveSync never holds or moves money. A saving recorded against a goal is a note that you have set
 * that amount aside; `keptIn` records where you put it (an account you have listed, cash, another bank).
 * Net worth uses the same field so money kept in a listed account is not counted twice, and savings with
 * no recorded place are left out until the person says where they are (lib/snapshot.ts).
 */
export type KeptIn = {
  /** "asset": an account or asset listed under Net worth. "cash": physical cash. "bank": a bank account not listed. "other": anything else. */
  kind: "asset" | "cash" | "bank" | "other";
  /** Set when kind is "asset". */
  assetId?: string;
  /** What to show: the account name, "Cash at home", a bank's name. */
  label: string;
};

export const NOT_RECORDED = "Where kept: not recorded";

export function keptInLabel(k?: KeptIn): string {
  return k?.label?.trim() || NOT_RECORDED;
}

/** A goal's savings grouped by where they are kept, largest first, with how each group reaches net worth. */
export function whereKept(rows: Array<{ amount: number; keptIn?: KeptIn }>): Array<{ label: string; amount: number; counted: string }> {
  const groups = new Map<string, { label: string; amount: number; counted: string }>();
  for (const r of rows) {
    const amount = Number(r.amount);
    if (!Number.isFinite(amount) || amount === 0) continue;
    const label = keptInLabel(r.keptIn);
    const inListed = r.keptIn?.kind === "asset" && !!r.keptIn.assetId;
    const counted = !r.keptIn ? "Not counted in net worth until you say where it is" : inListed ? "Counted in net worth as that account's balance" : "Counted in net worth as goal savings";
    const g = groups.get(label) ?? { label, amount: 0, counted };
    g.amount += amount;
    groups.set(label, g);
  }
  return [...groups.values()].sort((a, b) => b.amount - a.amount);
}
