import { useState, useMemo, useEffect } from "react";
import {
  CreditCard as CreditCardIcon,
  Plus,
  Pencil,
  Trash2,
  ShieldCheck,
  CalendarDays,
  AlertCircle,
  Wallet,
  Plane,
  Building2,
  Fuel,
  Smartphone,
  Sparkles,
  Percent,
  X,
  Loader2,
  Globe,
  Coins,
  ShieldAlert,
  WalletCards,
  ChevronDown,
  CheckCircle2
} from "lucide-react";
import { useStore, type CreditCard, type CreditCardType, type CardNetwork, type Tx } from "../../store";
import { Header, Screen } from "../Shell";
import { inr } from "../types";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { cardDueWarning } from "../../lib/cardDue";
import { cardDueMonthKey, buildObligations, isCreditCardType } from "../../lib/obligations";
import { cardSummaries, cycleRows, type CardSummary } from "../../lib/cardSummary";

// Color palettes for card skins
const CARD_THEMES = [
  { id: "obsidian", label: "Obsidian", color: "#18181B" },
  { id: "indigo", label: "Royal Indigo", color: "#4338CA" },
  { id: "navy", label: "Midnight Navy", color: "#1E3A8A" },
  { id: "emerald", label: "Emerald Elite", color: "#065F46" },
  { id: "gold", label: "Amex Gold", color: "#B45309" },
  { id: "titanium", label: "Titanium Gray", color: "#475569" },
  { id: "crimson", label: "Ruby Crimson", color: "#9F1239" },
  { id: "violet", label: "Sunset Violet", color: "#6D28D9" },
  { id: "sapphire", label: "Sapphire Blue", color: "#0284C7" },
  { id: "metal", label: "Stealth Metal", color: "#334155" },
];

export const CARD_TYPES: { id: CreditCardType; label: string; icon: any; desc: string }[] = [
  { id: "credit", label: "Credit Card", icon: CreditCardIcon, desc: "Rewards, cashback, EMI & credit line" },
  { id: "debit", label: "Debit Card", icon: Wallet, desc: "Linked to savings/salary bank account" },
  { id: "forex", label: "Forex & Travel", icon: Globe, desc: "Zero forex markup, multi-currency card" },
  { id: "rupay_upi", label: "RuPay UPI", icon: Smartphone, desc: "UPI linked credit on QR scan" },
  { id: "corporate", label: "Corporate / Business", icon: Building2, desc: "Company expense & GST claim" },
  { id: "prepaid", label: "Prepaid / Virtual", icon: CreditCardIcon, desc: "Digital wallet & burner card" },
  { id: "fuel", label: "Fuel & Co-Branded", icon: Fuel, desc: "Fuel surcharge waiver & fleet rewards" },
  { id: "transit", label: "Transit / Metro (NCMC)", icon: Coins, desc: "Metro, bus & toll mobility tap card" },
  { id: "other", label: "Other Card", icon: CreditCardIcon, desc: "Custom card format" },
];

export const CARD_NETWORKS: { id: CardNetwork; label: string }[] = [
  { id: "visa", label: "Visa" },
  { id: "mastercard", label: "Mastercard" },
  { id: "rupay", label: "RuPay" },
  { id: "amex", label: "American Express" },
  { id: "diners", label: "Diners Club" },
  { id: "discover", label: "Discover" },
  { id: "other", label: "Other Network" },
];

// Popular Indian & International Banks with preset card suggestions
const POPULAR_BANKS: { name: string; cards: string[] }[] = [
  {
    name: "HDFC Bank",
    cards: ["Infinia Metal", "Regalia Gold", "Millennia", "Tata Neu Infinity RuPay", "Swiggy HDFC", "MoneyBack+", "EasyShop Platinum Debit"]
  },
  {
    name: "ICICI Bank",
    cards: ["Amazon Pay ICICI", "Sapphiro", "Emeralde", "Coral RuPay", "Rubyx", "Platinum Chip", "Expressions Debit"]
  },
  {
    name: "SBI Card",
    cards: ["SBI Cashback", "SimplyCLICK", "SimplySAVE", "BPCL Octane", "Prime", "Elite", "SBI Global International Debit"]
  },
  {
    name: "Axis Bank",
    cards: ["Magnus", "Atlas", "Flipkart Axis", "Airtel Axis", "Ace Card", "Neo", "Burgundy Debit", "Liberty Debit"]
  },
  {
    name: "American Express",
    cards: ["Amex Platinum Travel", "Membership Rewards (MRCC)", "Gold Card", "Platinum Charge Card", "SmartEarn"]
  },
  {
    name: "Kotak Mahindra",
    cards: ["Kotak League", "Kotak Zen", "Mojo Platinum", "White Reserve", "Myntra Kotak", "Kotak 811 Virtual Debit"]
  },
  {
    name: "IDFC FIRST Bank",
    cards: ["IDFC FIRST Wealth", "IDFC FIRST Select", "Club Vistara IDFC", "IDFC FIRST WOW (FD Card)", "FIRST Classic"]
  },
  {
    name: "OneCard",
    cards: ["OneCard Metal Credit", "OneCard Lite (FD Backed)"]
  },
  {
    name: "AU Small Finance",
    cards: ["AU Zenith+", "AU Vetta", "AU Altura+", "AU LIT Customizable", "Ixigo AU Credit"]
  },
  {
    name: "Standard Chartered",
    cards: ["Ultimate", "Smart Credit Card", "Super Value Titanium", "DigiSmart"]
  },
  {
    name: "HSBC Bank",
    cards: ["HSBC Cashback", "HSBC Live+", "HSBC Premier Mastercard"]
  },
  {
    name: "RBL Bank",
    cards: ["RBL ShopRite", "RBL World Safari Forex", "Play Credit Card", "Bajaj Finserv RBL SuperCard"]
  },
  {
    name: "IndusInd Bank",
    cards: ["IndusInd Legend", "Tiger Credit Card", "Pinnacle", "Platinum Aura Edge", "EazyDiner IndusInd"]
  },
  {
    name: "Federal Bank",
    cards: ["Celesta", "Imperio", "Signet", "Scapia Federal Forex", "Fi Money Federal Debit"]
  },
  {
    name: "Niyo",
    cards: ["Niyo Global DCB Forex", "Niyo Global Equitas Forex", "BookMyForex Card"]
  },
  {
    name: "Jupiter / Fi",
    cards: ["Jupiter CSB Edge RuPay", "Fi Federal Credit", "Jupiter Visa Debit"]
  }
];

type CardDraft = Omit<CreditCard, "id">;

const emptyDraft = (): CardDraft => ({
  bankName: "HDFC Bank",
  cardName: "Regalia Gold",
  cardType: "credit",
  network: "visa",
  last4Digits: "",
  creditLimit: 250000,
  statementDate: 15,
  dueDate: 5,
  expiryMonth: "12",
  expiryYear: "28",
  annualFee: 0,
  isLifetimeFree: true,
  rewardType: "points",
  rewardRate: 3.3,
  color: CARD_THEMES[1].color,
  notes: "",
});

export function CreditCards(_props: { onBack?: () => void }) {
  const store = useStore();
  const { creditCards, allTransactions, addCreditCard, updateCreditCard, removeCreditCard } = store;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CreditCard | null>(null);
  const [activeTab, setActiveTab] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Same engine as Home (lib/cardSummary.ts), so a card never shows one figure here and another there.
  const cardDues = useMemo(
    () => buildObligations(store as any, 45, 10).filter((o) => o.source === "card"),
    [store.notes, store.structuredLoans, store.subscriptions, store.creditCards, store.insurance, store.householdReminders, store.societyNotices, store.loans], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const summaries = useMemo(
    () => cardSummaries(creditCards, allTransactions as any, cardDues, new Date(), { includeNonCredit: true }),
    [creditCards, allTransactions, cardDues],
  );
  const creditSummaries = summaries.filter((s) => isCreditCardType(creditCards.find((c) => c.id === s.id)?.cardType));
  const totalSpent = creditSummaries.reduce((sum, s) => sum + s.spentThisCycle, 0);

  const count = (pred: (c: CreditCard) => boolean) => creditCards.filter(pred).length;
  const filters: Array<{ id: string; label: string; match: (c: CreditCard) => boolean }> = [
    { id: "all", label: "All", match: () => true },
    { id: "credit", label: "Credit", match: (c) => isCreditCardType(c.cardType) },
    { id: "debit", label: "Debit", match: (c) => c.cardType === "debit" },
    { id: "forex", label: "Forex", match: (c) => c.cardType === "forex" },
    { id: "other", label: "Other", match: (c) => !isCreditCardType(c.cardType) && c.cardType !== "debit" && c.cardType !== "forex" },
  ];
  const activeFilter = filters.find((f) => f.id === activeTab) ?? filters[0];
  const query = searchQuery.trim().toLowerCase();

  // Most urgent bill first: the order cardSummaries returns.
  const shown = summaries
    .map((s) => ({ summary: s, card: creditCards.find((c) => c.id === s.id) }))
    .filter((r): r is { summary: CardSummary; card: CreditCard } => !!r.card)
    .filter(({ card }) => activeFilter.match(card))
    .filter(({ card }) => !query || `${card.bankName} ${card.cardName} ${card.last4Digits} ${card.cardType ?? ""}`.toLowerCase().includes(query));

  const beginAdd = () => { setEditing(null); setOpen(true); };
  const beginEdit = (card: CreditCard) => { setEditing(card); setOpen(true); };

  return (
    <>
      <Header
        title="Cards"
        right={
          <button type="button" onClick={beginAdd} aria-label="Add card" className="size-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center active:scale-95 transition-transform">
            <Plus className="size-5" />
          </button>
        }
      />

      <Screen>
        <div className="px-5 pt-2 space-y-4">
          {creditSummaries.length > 1 && (
            <p className="text-[13px] text-muted-foreground">
              <span className="font-semibold text-foreground">{inr(totalSpent)}</span> spent this cycle across {creditSummaries.length} credit cards
            </p>
          )}

          {creditCards.length > 3 && (
            <div className="space-y-2">
              <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {filters.filter((f) => f.id === "all" || count(f.match) > 0).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setActiveTab(f.id)}
                    aria-pressed={activeTab === f.id}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${activeTab === f.id ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"}`}
                  >
                    {f.label} {count(f.match)}
                  </button>
                ))}
              </div>
              <Input placeholder="Search by bank, card name or last 4 digits" aria-label="Search cards" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="h-10 text-sm rounded-xl" />
            </div>
          )}

          {creditCards.length === 0 ? (
            <EmptyState onAdd={beginAdd} />
          ) : shown.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center">
              <div className="text-sm font-semibold text-foreground">No cards match</div>
              <button onClick={() => { setActiveTab("all"); setSearchQuery(""); }} className="mt-3 rounded-full bg-muted px-4 py-2 text-xs font-semibold text-foreground">Clear filters</button>
            </div>
          ) : (
            <div className="space-y-4">
              {shown.map(({ card, summary }) => (
                <CardTile
                  key={card.id}
                  card={card}
                  summary={summary}
                  rows={cycleRows(card.id, allTransactions, summary.cycleFrom)}
                  onUpdate={updateCreditCard}
                  onEdit={() => beginEdit(card)}
                  onRemove={() => removeCreditCard(card.id)}
                />
              ))}
              <button onClick={beginAdd} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border py-4 text-sm font-semibold text-foreground active:scale-[0.99] transition-transform">
                <Plus className="size-4" aria-hidden /> Add another card
              </button>
            </div>
          )}

          <p className="flex items-start gap-2 px-1 pb-2 text-xs leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            LiveSync never asks for full card numbers, CVV, PIN or OTP. Only the last four digits are kept, on this phone.
          </p>
        </div>
      </Screen>

      {/* Add / Edit Card Modal */}
      <CardForm
        open={open}
        onOpenChange={setOpen}
        card={editing}
        onSave={async (draft) => {
          if (editing) {
            await updateCreditCard({ ...draft, id: editing.id });
          } else {
            await addCreditCard(draft);
          }
          setOpen(false);
        }}
      />
    </>
  );
}

const shortDate = (ymd: string) => new Date(`${ymd}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function dueLine(s: CardSummary): string {
  const on = s.dueOn ? `Due ${shortDate(s.dueOn)}` : "Due";
  if (s.status === "overdue") return `${on} · overdue by ${-(s.dueInDays ?? 0)} ${s.dueInDays === -1 ? "day" : "days"}`;
  if (s.dueInDays === 0) return `${on} · today`;
  if (s.dueInDays === 1) return `${on} · tomorrow`;
  return `${on} · in ${s.dueInDays} days`;
}

const limitTone = (pct: number) => (pct >= 75 ? "bg-destructive" : pct >= 30 ? "bg-warning" : "bg-brand");

// ===================== ONE CARD =====================
/** Bill first (what is due, when, and the two things you can do about it), then limit used, then spending. Everything else sits behind Details. */
function CardTile({ card, summary, rows, onUpdate, onEdit, onRemove }: {
  card: CreditCard;
  summary: CardSummary;
  rows: Tx[];
  onUpdate: (c: CreditCard) => Promise<void>;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const [details, setDetails] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [billOpen, setBillOpen] = useState(false);
  const [bill, setBill] = useState("");
  const [billError, setBillError] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);

  const credit = isCreditCardType(card.cardType);
  const typeLabel = (CARD_TYPES.find((t) => t.id === card.cardType) || CARD_TYPES[0]).label;
  const networkLabel = (CARD_NETWORKS.find((n) => n.id === card.network) || CARD_NETWORKS[0]).label;
  const urgent = summary.status === "overdue" || summary.status === "due_soon";
  const dueMonth = summary.dueOn?.slice(0, 7);

  // Why the bill matters, in plain words, once it is within 10 days (wording from lib/cardDue.ts).
  const advice = summary.dueInDays !== null && summary.dueInDays <= 10
    ? cardDueWarning({
        daysLeft: summary.dueInDays,
        statementDue: summary.due ?? undefined,
        minDue: card.statementDueFor === dueMonth ? card.minDue : undefined,
        cardLabel: summary.label,
      }).body
    : null;

  const saveBill = async () => {
    const amount = Number(bill);
    if (!Number.isFinite(amount) || amount <= 0) { setBillError("Enter an amount above zero"); return; }
    if (!dueMonth) return;
    await onUpdate({ ...card, statementDue: amount, statementDueFor: dueMonth });
    setBillOpen(false); setBill(""); setBillError("");
  };

  const detailRows: Array<[string, string]> = [
    ["Type", typeLabel],
    ["Network", networkLabel],
    ...(card.statementDate ? [["Statement day", `${card.statementDate}${getOrdinal(card.statementDate)} of the month`] as [string, string]] : []),
    ...(card.dueDate ? [["Payment day", `${card.dueDate}${getOrdinal(card.dueDate)} of the month`] as [string, string]] : []),
    ...(card.expiryMonth || card.expiryYear ? [["Valid until", `${card.expiryMonth || "MM"}/${card.expiryYear || "YY"}`] as [string, string]] : []),
    ...(card.rewardRate ? [["Rewards", `${card.rewardRate}% ${card.rewardType || "rewards"}`] as [string, string]] : []),
    ["Annual fee", card.isLifetimeFree ? "Lifetime free" : card.annualFee ? inr(card.annualFee) : "None recorded"],
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="p-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-[15px] font-semibold text-foreground">{summary.label}</div>
            <div className="truncate text-xs text-muted-foreground">{card.bankName} ••{card.last4Digits || "0000"}</div>
          </div>
          {!credit && <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">{typeLabel}</span>}
        </div>

        {credit && (
          <div>
            {summary.status === "no_due_date" ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">No payment day set</span>
                <button onClick={onEdit} className="rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-foreground">Set due date</button>
              </div>
            ) : summary.status === "paid" ? (
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground"><CheckCircle2 className="size-4 text-success" aria-hidden /> Bill paid for this cycle</span>
                {card.statementPaidFor && (
                  <button onClick={() => onUpdate({ ...card, statementPaidFor: undefined })} className="rounded-full px-3 py-2 text-xs font-semibold text-muted-foreground underline underline-offset-2">Undo</button>
                )}
              </div>
            ) : (
              <>
                <div className="text-xs text-muted-foreground">Bill to pay</div>
                <div className="mt-0.5 font-bold leading-none text-foreground" style={{ fontSize: summary.due !== null ? 30 : 16, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>
                  {summary.due !== null ? inr(summary.due) : "Amount not added yet"}
                </div>
                <div className={`mt-1.5 text-xs ${urgent ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{dueLine(summary)}</div>
                {advice && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{advice}</p>}
                {card.statementPaidFor && dueMonth && card.statementPaidFor < dueMonth && (
                  <p className="mt-2 text-xs text-muted-foreground">Last bill marked paid · <button onClick={() => onUpdate({ ...card, statementPaidFor: undefined })} className="font-semibold underline underline-offset-2">Undo</button></p>
                )}

                {billOpen ? (
                  <div className="mt-3 space-y-2">
                    <div className="flex gap-2">
                      <Input
                        type="number" inputMode="decimal" min="0" autoFocus value={bill}
                        onChange={(e) => { setBill(e.target.value); setBillError(""); }}
                        onKeyDown={(e) => { if (e.key === "Enter") void saveBill(); }}
                        placeholder="Total due on the statement" aria-label="Bill amount"
                        aria-invalid={!!billError} className="h-10 flex-1 rounded-xl text-sm"
                      />
                      <button onClick={() => void saveBill()} className="rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground">Save</button>
                      <button onClick={() => { setBillOpen(false); setBill(""); setBillError(""); }} className="rounded-full bg-muted px-3 text-xs font-semibold text-foreground">Cancel</button>
                    </div>
                    {billError && <p role="alert" className="text-xs text-destructive">{billError}</p>}
                  </div>
                ) : (
                  <div className="mt-3 flex gap-2">
                    <button onClick={() => dueMonth && onUpdate({ ...card, statementPaidFor: dueMonth })} className="flex-1 rounded-full bg-primary py-2.5 text-[13px] font-semibold text-primary-foreground active:scale-[0.98] transition-transform">Mark paid</button>
                    <button onClick={() => { setBill(summary.due !== null ? String(summary.due) : ""); setBillOpen(true); }} className="flex-1 rounded-full border border-border py-2.5 text-[13px] font-semibold text-foreground active:scale-[0.98] transition-transform">
                      {summary.due !== null ? "Change amount" : "Enter bill amount"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <div>
          <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
            <span><span className="text-sm font-semibold text-foreground" style={{ fontVariantNumeric: "tabular-nums" }}>{inr(summary.spentThisCycle)}</span> spent since {shortDate(summary.cycleFrom)}</span>
            {summary.limitUsedPct !== null && card.creditLimit ? <span className="shrink-0">{summary.limitUsedPct}% of {inr(card.creditLimit)}</span> : null}
          </div>
          {summary.limitUsedPct !== null && (
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
              <div className={`h-full rounded-full ${limitTone(summary.limitUsedPct)}`} style={{ width: `${Math.max(summary.limitUsedPct, 2)}%` }} />
            </div>
          )}
        </div>

        {rows.length > 0 && (
          <div>
            <div className="divide-y divide-border">
              {(showAll ? rows : rows.slice(0, 5)).map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                  <span className="min-w-0 truncate text-foreground">{t.merchant || t.title || t.category} <span className="text-xs text-muted-foreground">· {shortDate(String(t.date).slice(0, 10))}</span></span>
                  <span className="shrink-0 font-semibold text-foreground" style={{ fontVariantNumeric: "tabular-nums" }}>{inr(Math.abs(t.amount))}</span>
                </div>
              ))}
            </div>
            {rows.length > 5 && (
              <button onClick={() => setShowAll((v) => !v)} className="mt-1 py-2 text-xs font-semibold text-foreground underline underline-offset-2">{showAll ? "Show fewer" : `Show all ${rows.length}`}</button>
            )}
          </div>
        )}
      </div>

      <button onClick={() => setDetails((v) => !v)} aria-expanded={details} className="flex min-h-12 w-full items-center justify-between border-t border-border px-4 text-[13px] font-semibold text-foreground active:bg-muted transition-colors">
        Details
        <ChevronDown className={`size-4 text-muted-foreground transition-transform duration-150 ${details ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {details && (
        <div className="border-t border-border bg-background/60 p-4 space-y-3">
          <dl className="space-y-1.5 text-[13px]">
            {detailRows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium text-foreground">{v}</dd></div>
            ))}
          </dl>
          {card.notes && <p className="text-xs leading-relaxed text-muted-foreground">{card.notes}</p>}
          {confirmRemove ? (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Remove this card? Expenses already recorded on it stay in Activity.</p>
              <div className="flex gap-2">
                <button onClick={() => setConfirmRemove(false)} className="flex-1 rounded-full bg-muted py-2.5 text-xs font-semibold text-foreground">Keep card</button>
                <button onClick={onRemove} className="flex-1 rounded-full bg-destructive py-2.5 text-xs font-semibold text-destructive-foreground">Remove card</button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button onClick={onEdit} className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border py-2.5 text-xs font-semibold text-foreground"><Pencil className="size-3.5" aria-hidden /> Edit card</button>
              <button onClick={() => setConfirmRemove(true)} className="flex items-center justify-center gap-1.5 rounded-full border border-border px-4 py-2.5 text-xs font-semibold text-destructive"><Trash2 className="size-3.5" aria-hidden /> Remove</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ===================== COMPREHENSIVE CARD FORM MODAL =====================
function CardForm({
  open,
  onOpenChange,
  card,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: CreditCard | null;
  onSave: (draft: CardDraft) => Promise<void>;
}) {
  const [draft, setDraft] = useState<CardDraft>(emptyDraft());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (card) {
        setDraft({ ...card });
      } else {
        setDraft(emptyDraft());
      }
    }
  }, [card, open]);

  const change = (key: keyof CardDraft, value: any) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const isCreditOrCorporate = !draft.cardType || draft.cardType === "credit" || draft.cardType === "corporate" || draft.cardType === "rupay_upi" || draft.cardType === "fuel";

  // Selected Bank's card presets
  const selectedBankObj = POPULAR_BANKS.find(b => b.name === draft.bankName);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (!draft.bankName.trim()) {
      setError("Please specify the issuing bank or institution.");
      return;
    }
    if (!draft.cardName.trim()) {
      setError("Please provide a card name or tier.");
      return;
    }
    if (!draft.last4Digits || draft.last4Digits.length !== 4) {
      setError("Please enter the 4 digits shown on the front/back of the card.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        ...draft,
        bankName: draft.bankName.trim(),
        cardName: draft.cardName.trim(),
        last4Digits: draft.last4Digits.trim(),
        creditLimit: draft.creditLimit ? Number(draft.creditLimit) : undefined,
        statementDate: draft.statementDate ? Number(draft.statementDate) : undefined,
        dueDate: draft.dueDate ? Number(draft.dueDate) : undefined,
        statementDue: draft.statementDue ? Number(draft.statementDue) : undefined,
        minDue: draft.statementDue && draft.minDue ? Number(draft.minDue) : undefined,
        statementDueFor: draft.statementDue && draft.dueDate ? cardDueMonthKey(Number(draft.dueDate), new Date(), draft.statementPaidFor) : undefined,
        annualFee: draft.annualFee ? Number(draft.annualFee) : 0,
        rewardRate: draft.rewardRate ? Number(draft.rewardRate) : undefined,
        notes: draft.notes ? draft.notes.trim() : undefined,
      });
    } catch (err: any) {
      setError(err?.message || "Could not save this card. Please check inputs and try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[300] flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      onClick={() => !saving && onOpenChange(false)}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-xs animate-in fade-in" />
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl bg-card p-5 pb-10 shadow-2xl animate-in slide-in-from-bottom duration-200 space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/70 pb-3">
          <div>
            <div className="font-display text-lg font-black text-foreground">
              {card ? "Edit Card Details" : "Add New Card to Desk"}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              Define credit, debit, forex, RuPay or corporate cards
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={saving}
            className="size-8 rounded-full bg-muted text-muted-foreground flex items-center justify-center hover:bg-muted/80"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Live Card Preview */}
        <div
          className="rounded-2xl p-4 text-white shadow-md relative overflow-hidden"
          style={{ background: `linear-gradient(135deg, ${draft.color || "#4338CA"} 0%, #0F172A 100%)` }}
        >
          <div className="flex justify-between items-start">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-white/70 font-bold">
                {draft.bankName || "Bank Name"}
              </div>
              <div className="font-display font-bold text-base text-white">
                {draft.cardName || "Card Tier / Name"}
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-white/20 border border-white/20">
              {CARD_TYPES.find(t => t.id === draft.cardType)?.label || "Credit"}
            </span>
          </div>

          <div className="flex justify-between items-end mt-6">
            <div className="font-mono tracking-[0.2em] text-xs text-white/90 font-bold">
              •••• •••• •••• {draft.last4Digits || "XXXX"}
            </div>
            <div className="text-[10px] uppercase font-bold text-white/80">
              {CARD_NETWORKS.find(n => n.id === draft.network)?.label || "Visa"}
            </div>
          </div>
        </div>

        {/* Form Fields */}
        <form onSubmit={submit} className="space-y-4">
          
          {/* Card Category / Type Selector */}
          <div>
            <label className="block text-xs font-bold text-muted-foreground mb-1.5">
              1. Card Category &amp; Purpose
            </label>
            <div className="grid grid-cols-3 gap-2">
              {CARD_TYPES.map((t) => {
                const Icon = t.icon;
                const isSelected = (draft.cardType || "credit") === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => change("cardType", t.id)}
                    className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-50/50 text-indigo-950 font-bold shadow-xs"
                        : "border-border bg-card text-muted-foreground hover:bg-muted/50"
                    }`}
                  >
                    <Icon className={`size-4 mb-1 ${isSelected ? "text-indigo-600" : "text-muted-foreground"}`} />
                    <span className="text-[11px] leading-tight font-semibold">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card Network Selector */}
          <div>
            <label className="block text-xs font-bold text-muted-foreground mb-1.5">
              2. Card Payment Network
            </label>
            <div className="flex gap-2 flex-wrap">
              {CARD_NETWORKS.map((net) => {
                const isSelected = (draft.network || "visa") === net.id;
                return (
                  <button
                    key={net.id}
                    type="button"
                    onClick={() => change("network", net.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                        : "border-border bg-card text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {net.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Bank Presets */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-bold text-muted-foreground">
                3. Issuing Bank / FinTech
              </label>
              <span className="text-[10px] text-indigo-600 font-semibold">Tap to select preset</span>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {POPULAR_BANKS.map((b) => (
                <button
                  key={b.name}
                  type="button"
                  onClick={() => {
                    change("bankName", b.name);
                    if (b.cards.length > 0 && !b.cards.includes(draft.cardName)) {
                      change("cardName", b.cards[0]);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap border transition ${
                    draft.bankName === b.name
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700 font-bold"
                      : "border-border bg-card text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 mt-2">
              <Field label="Bank / Institution Name">
                <Input
                  required
                  value={draft.bankName}
                  onChange={(e) => change("bankName", e.target.value)}
                  placeholder="e.g. HDFC Bank, SBI, ICICI"
                  className="rounded-xl"
                />
              </Field>

              <Field label="Card Model / Tier">
                <Input
                  required
                  value={draft.cardName}
                  onChange={(e) => change("cardName", e.target.value)}
                  placeholder="e.g. Infinia, Amazon Pay, Sapphiro"
                  className="rounded-xl"
                />
              </Field>
            </div>

            {/* Popular Card Model Suggestions */}
            {selectedBankObj && selectedBankObj.cards.length > 0 && (
              <div className="mt-2">
                <div className="text-[10px] text-muted-foreground mb-1">Popular {selectedBankObj.name} cards:</div>
                <div className="flex gap-1.5 flex-wrap">
                  {selectedBankObj.cards.map((cName) => (
                    <button
                      key={cName}
                      type="button"
                      onClick={() => change("cardName", cName)}
                      className={`text-[11px] px-2 py-0.5 rounded-md border transition ${
                        draft.cardName === cName
                          ? "border-indigo-500 bg-indigo-50 text-indigo-700 font-bold"
                          : "border-border/60 bg-muted/40 text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {cName}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Last 4 Digits & Limits */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Last 4 Digits (on card)">
              <Input
                required
                maxLength={4}
                inputMode="numeric"
                value={draft.last4Digits}
                onChange={(e) => change("last4Digits", e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="e.g. 4321"
                className="rounded-xl font-mono tracking-widest text-center font-bold text-base"
              />
            </Field>

            <Field label={isCreditOrCorporate ? "Total Credit Limit (₹)" : "Daily / Spend Limit (₹, Optional)"}>
              <Input
                type="number"
                inputMode="numeric"
                value={draft.creditLimit || ""}
                onChange={(e) => change("creditLimit", e.target.value)}
                placeholder={isCreditOrCorporate ? "e.g. 300000" : "Optional limit"}
                className="rounded-xl font-semibold"
              />
            </Field>
          </div>

          {/* Expiry Date (MM/YY) */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Expiry Month (MM)">
              <Input
                maxLength={2}
                inputMode="numeric"
                value={draft.expiryMonth || ""}
                onChange={(e) => change("expiryMonth", e.target.value.replace(/\D/g, "").slice(0, 2))}
                placeholder="MM (e.g. 08)"
                className="rounded-xl text-center"
              />
            </Field>

            <Field label="Expiry Year (YY)">
              <Input
                maxLength={2}
                inputMode="numeric"
                value={draft.expiryYear || ""}
                onChange={(e) => change("expiryYear", e.target.value.replace(/\D/g, "").slice(0, 2))}
                placeholder="YY (e.g. 29)"
                className="rounded-xl text-center"
              />
            </Field>
          </div>

          {/* Statement & Due Dates (Only for Credit / Corporate cards) */}
          {isCreditOrCorporate && (
            <div className="bg-muted/40 rounded-2xl p-3 border border-border/60 space-y-3">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <CalendarDays className="size-4 text-indigo-600" /> Billing Cycle &amp; Due Date Reminders
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Statement Date (Day of Month)">
                  <Input
                    min="1"
                    max="31"
                    type="number"
                    value={draft.statementDate || ""}
                    onChange={(e) => change("statementDate", e.target.value)}
                    placeholder="Day 1 to 31"
                    className="rounded-xl"
                  />
                </Field>

                <Field label="Payment Due Day (Day of Month)">
                  <Input
                    min="1"
                    max="31"
                    type="number"
                    value={draft.dueDate || ""}
                    onChange={(e) => change("dueDate", e.target.value)}
                    placeholder="Day 1 to 31"
                    className="rounded-xl"
                  />
                </Field>

                <Field label="Latest statement: total due (₹)">
                  <Input
                    min="0"
                    type="number"
                    inputMode="decimal"
                    value={draft.statementDue || ""}
                    onChange={(e) => change("statementDue", e.target.value)}
                    placeholder="From your statement"
                    className="rounded-xl"
                  />
                </Field>

                <Field label="Latest statement: minimum due (₹)">
                  <Input
                    min="0"
                    type="number"
                    inputMode="decimal"
                    value={draft.minDue || ""}
                    onChange={(e) => change("minDue", e.target.value)}
                    placeholder="Optional"
                    className="rounded-xl"
                  />
                </Field>
              </div>
            </div>
          )}

          {/* Rewards & Lifetime Free */}
          <div className="bg-muted/40 rounded-2xl p-3 border border-border/60 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-foreground">Is this Lifetime Free (LTF)?</span>
              <button
                type="button"
                onClick={() => change("isLifetimeFree", !draft.isLifetimeFree)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                  draft.isLifetimeFree
                    ? "bg-amber-500 text-white shadow-xs"
                    : "bg-muted text-muted-foreground border border-border"
                }`}
              >
                {draft.isLifetimeFree ? "👑 Yes, LTF" : "No, Has Annual Fee"}
              </button>
            </div>

            {!draft.isLifetimeFree && (
              <Field label="Annual Fee (₹)">
                <Input
                  type="number"
                  value={draft.annualFee || ""}
                  onChange={(e) => change("annualFee", e.target.value)}
                  placeholder="e.g. 1500"
                  className="rounded-xl"
                />
              </Field>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <Field label="Reward Type">
                <select
                  value={draft.rewardType || "points"}
                  onChange={(e) => change("rewardType", e.target.value)}
                  className="w-full h-10 rounded-xl border border-input bg-background px-3 py-2 text-xs font-semibold outline-none"
                >
                  <option value="cashback">Cashback (%)</option>
                  <option value="points">Reward Points</option>
                  <option value="miles">Air Miles / Vistara</option>
                  <option value="fuel">Fuel Surcharge Waiver</option>
                  <option value="none">No Specific Rewards</option>
                </select>
              </Field>

              <Field label="Reward Rate (% or multiplier)">
                <Input
                  type="number"
                  step="0.1"
                  value={draft.rewardRate || ""}
                  onChange={(e) => change("rewardRate", e.target.value)}
                  placeholder="e.g. 3.3"
                  className="rounded-xl"
                />
              </Field>
            </div>
          </div>

          {/* Theme Color Picker */}
          <div>
            <label className="block text-xs font-bold text-muted-foreground mb-1.5">
              Card Color Skin
            </label>
            <div className="flex gap-2 flex-wrap">
              {CARD_THEMES.map((theme) => {
                const isSelected = draft.color === theme.color;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => change("color", theme.color)}
                    className={`size-8 rounded-full transition-transform border-2 ${
                      isSelected ? "border-foreground scale-110 shadow-md" : "border-transparent"
                    }`}
                    style={{ background: theme.color }}
                    title={theme.label}
                  />
                );
              })}
            </div>
          </div>

          {/* Notes / Lounge Perks */}
          <Field label="Notes, Lounge Access, Milestone Waivers (Optional)">
            <Input
              value={draft.notes || ""}
              onChange={(e) => change("notes", e.target.value)}
              placeholder="e.g. 4 complimentary lounge visits/quarter, waive fee on ₹3L spend"
              className="rounded-xl text-xs"
            />
          </Field>

          {/* Safety Notice */}
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-[11px] text-amber-900 dark:text-amber-300 flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 text-amber-600 mt-0.5" />
            <span>
              <strong>Security reminder:</strong> Never enter your full 16-digit card number, CVV code, ATM PIN, or Netbanking passwords.
            </span>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 flex items-center gap-2">
              <ShieldAlert className="size-4 shrink-0" /> {error}
            </div>
          )}

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={saving}
            className="w-full rounded-2xl py-6 text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20"
          >
            {saving ? (
              <span className="flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" /> Saving Card to Desk...
              </span>
            ) : (
              card ? "Save Card Changes" : "Add Card to Desk"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}

// Helpers
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-bold text-muted-foreground space-y-1.5">
      <span>{label}</span>
      {children}
    </label>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
      <CreditCardIcon className="mx-auto size-7 text-muted-foreground" aria-hidden />
      <h2 className="mt-3 text-base font-semibold text-foreground" style={{ lineHeight: 1.3 }}>Add your first card</h2>
      <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-muted-foreground">See what is due and when, and how much of your limit is used.</p>
      <button onClick={onAdd} className="mt-4 rounded-full bg-primary px-5 py-2.5 text-[13px] font-semibold text-primary-foreground active:scale-95 transition-transform">Add a card</button>
    </div>
  );
}

function getOrdinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}
