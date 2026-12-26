import { ArrowDownLeft, ArrowRightLeft, CreditCard } from "lucide-react";
import { KIND_BADGE, txKind } from "../lib/txKind";

const ICONS = { "arrow-right-left": ArrowRightLeft, "credit-card": CreditCard, "arrow-down-left": ArrowDownLeft } as const;
const STYLE = {
  transfer: "bg-sky-50 text-sky-800 border-sky-200",
  card_bill: "bg-violet-50 text-violet-800 border-violet-200",
  income: "bg-emerald-50 text-emerald-800 border-emerald-200",
} as const;

const NOT_COUNTED: Record<string, { label: string; hint: string }> = {
  card_bill: { label: "Card bill · not counted", hint: "Paying a credit-card bill. The card purchases are already counted as your spending, so this isn't counted again." },
  refund: { label: "Refund · reduces the purchase", hint: "Money back for a purchase. It lowers that purchase's spending instead of counting as income." },
  refund_unlinked: { label: "Refund · link to a purchase", hint: "Not counted as income. Open it and choose the purchase it was for, so that spending goes down." },
  excluded: { label: "Not counted", hint: "You chose to leave this out of income and spending totals." },
};

/** Word + icon (never colour alone) saying what kind of row this is. Plain spending shows no badge. */
export function TxKindBadge({ tx, notCounted, refunded, splitParts }: { tx: Parameters<typeof txKind>[0]; notCounted?: string; refunded?: number; splitParts?: Array<{ category: string; amount: number }> }) {
  if (splitParts && splitParts.length > 1) {
    const text = splitParts.map((p) => `${p.category} ₹${Math.round(p.amount).toLocaleString("en-IN")}`).join(" · ");
    return <span title={`Split across categories: ${text}`} className="inline-flex max-w-full items-center truncate text-[11px] font-bold px-1.5 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-slate-700">Split · {text}</span>;
  }
  if (notCounted && NOT_COUNTED[notCounted]) {
    const n = NOT_COUNTED[notCounted];
    return <span title={n.hint} className="inline-flex items-center text-[11px] font-bold px-1.5 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-slate-700">{n.label}</span>;
  }
  if (refunded && refunded > 0) {
    return <span title="Part of this purchase was refunded. Totals count only what you kept." className="inline-flex items-center text-[11px] font-bold px-1.5 py-0.5 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800">₹{Math.round(refunded).toLocaleString("en-IN")} refunded</span>;
  }
  const kind = txKind(tx);
  const b = KIND_BADGE[kind];
  if (!b || kind === "spend") return null;
  const Icon = ICONS[b.icon as keyof typeof ICONS];
  return (
    <span title={b.hint} className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${STYLE[kind as keyof typeof STYLE]}`}>
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      {b.label}{kind === "transfer" ? " · not counted" : ""}
    </span>
  );
}

import { sourceBadge } from "../lib/txSource";

/** How the entry got here (voice, scanned, imported, from a bank message, auto-recorded). Typed-in and older rows show nothing. */
export function TxSourceBadge({ tx }: { tx: { source?: string; autoDebited?: boolean } }) {
  const b = sourceBadge(tx);
  if (!b) return null;
  return <span title={b.hint} className="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-slate-600">{b.label}</span>;
}
