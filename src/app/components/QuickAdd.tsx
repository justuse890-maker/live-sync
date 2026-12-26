import { applyRules } from "../lib/categoryRules";
import { TransactionIcon } from "./TransactionIcon";
import { ChevronDown, Search } from "lucide-react";
import { expenseCatalog } from "../lib/expenseCatalog";
import { brandIcon } from "../lib/brandIcon";
import { useMemo, useState, useEffect, useRef } from "react";
import { formatMonthName, getMonthKey, todayISO } from "../lib/dateUtils";
import { X, ArrowDownLeft, ArrowDownRight, ArrowUpRight, ArrowLeftRight, Loader2, Plus, Banknote, Smartphone, CreditCard, Wallet, MoreHorizontal, Trash2, Pencil, Mic, Camera, Info, Home, Car, User, GraduationCap, Building2, Check } from "lucide-react";
import { PaymentMode, PaymentSplit, useStore } from "../store";
import { inr } from "./types";
import { CaptureVoiceScan } from "./CaptureVoiceScan";
import { usePersona } from "../lib/usePersona";
import { offerReminder } from "../lib/reminderOfferBus";
import type { Scope } from "../lib/persona";
import { acctLabel, TransferPicker, useAccounts, CASH, transferLabelFor } from "./TransferPanel";
import { hapticLight } from "../lib/native";
import { numberToIndianWords, sanitizeAmountInput, validateTransactionAmount } from "../lib/currencyUtils";

const loanTypeIcons: Record<string, { label: string; icon: any; color: string }> = {
  home_loan:             { label: "Home Loan",            icon: Home,           color: "#1E40AF" },
  car_loan:              { label: "Car Loan",              icon: Car,            color: "#0891B2" },
  personal_loan:         { label: "Personal Loan",         icon: User,           color: "#7C3AED" },
  education_loan:        { label: "Education Loan",        icon: GraduationCap,  color: "#059669" },
  property_registration: { label: "Property Registration", icon: Building2,      color: "#D97706" },
  builder_demand:        { label: "Builder Demand",        icon: Building2,      color: "#DC2626" },
  bnpl:                  { label: "BNPL / Pay-later",      icon: CreditCard,     color: "#BE185D" },
  other:                 { label: "Other Loan",            icon: CreditCard,     color: "#64748B" },
};

const paymentMeta: Record<PaymentMode, { label: string; icon: any; tint: string }> = {
  cash:   { label: "Cash",   icon: Banknote,         tint: "#10B981" },
  upi:    { label: "UPI",    icon: Smartphone,       tint: "#1E40AF" },
  credit: { label: "Credit", icon: CreditCard,       tint: "#8B5CF6" },
  debit:  { label: "Debit",  icon: Wallet,           tint: "#F59E0B" },
  other:  { label: "Other",  icon: MoreHorizontal,   tint: "#64748B" },
};
const paymentOrder: PaymentMode[] = ["cash", "upi", "credit", "debit", "other"];

export function QuickAdd({ open, startWithIncome, startWithVoice, onClose }: { open: boolean; startWithIncome?: boolean; startWithVoice?: boolean; onClose: () => void }) {
  const { addTransaction, addTransfer, categories, addCategory, creditCards, structuredLoans, properties, transactions, setSelectedMonth, categoryRules } = useStore();
  const [tab, setTab] = useState<"manual" | "voice" | "scan">("manual");
  const [type, setType] = useState<"expense" | "income" | "transfer">("expense");
  const [date, setDate] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const savingRef = useRef(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const [amount, setAmount] = useState("");
  const [cat, setCat] = useState("Food");
  const [merchant, setMerchant] = useState("");
  const [incomeSource, setIncomeSource] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const [loanPaymentType, setLoanPaymentType] = useState<"emi" | "prepayment">("emi");
  const [loanTypeFilter, setLoanTypeFilter] = useState<string>("all");
  const [singleMode, setSingleMode] = useState<PaymentMode>("upi");
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [splitOn, setSplitOn] = useState(false);
  const [splits, setSplits] = useState<PaymentSplit[]>([{ mode: "cash", amount: 0 }, { mode: "upi", amount: 0 }]);
  const [newCat, setNewCat] = useState("");
  const [showNewCat, setShowNewCat] = useState(false);
  const [saving, setSaving] = useState(false);
  const [trFrom, setTrFrom] = useState("");
  const [trTo, setTrTo] = useState("");
  const trAccounts = useAccounts();
  const [accountId, setAccountId] = useState("");
  const [upiApp, setUpiApp] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [search, setSearch] = useState("");
  const categoryHits = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of transactions) if (row.type === "expense" && !row.isTransfer) counts.set(row.category, (counts.get(row.category) || 0) + 1);
    return [...categories].sort((a, b) => (counts.get(b) || 0) - (counts.get(a) || 0));
  }, [transactions, categories]);
  const merchantChoices = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of transactions) {
      if (typeof row.merchant === "string" && row.merchant.trim() && row.type === "expense" && !row.isTransfer) {
        counts.set(row.merchant, (counts.get(row.merchant) || 0) + 1);
      }
    }
    const frequent = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!);
    const names = new Set([...frequent, ...(expenseCatalog[cat]?.merchants || []),
      ...Object.values(expenseCatalog).flatMap(group => group.merchants)]);
    const query = merchant.trim().toLowerCase();
    return [...names].filter((name): name is string => typeof name === "string" && name.toLowerCase().includes(query) && name.toLowerCase() !== query).slice(0, 3);
  }, [transactions, cat, merchant]);
  // A payee the person labelled before pre-fills its category, until they pick one themselves.
  const [catTouched, setCatTouched] = useState(false);
  useEffect(() => {
    if (catTouched || !merchant.trim()) return;
    const rule = applyRules({ id: "", type: "expense", merchant, category: cat } as any, categoryRules);
    if (rule.category !== cat) setCat(rule.category);
  }, [merchant, categoryRules]); // eslint-disable-line react-hooks/exhaustive-deps
  const chooseCategory = (name: string) => {
    setCatTouched(true);
    setCat(name); setSubcategory(""); setSelectedLoanId(null); setSearch("");
  };
  const movement = ["Self-transfer", "Cash withdrawal", "Saving", "Return / refund"];
  const chooseMovement = (name: string) => {
    setSearch(""); setSubmitted(false); setSaveError("");
    if (name === "Return / refund") { setType("income"); setIncomeSource("Refund"); return; }
    setType("transfer"); setTrFrom(accountId); setTrTo(name === "Cash withdrawal" ? CASH : "");
  };
  const label = (name: string) => name === "Food" ? "Food and drink" : name;
  const matches = (name: string) => [label(name), ...(expenseCatalog[name]?.details || []), ...(expenseCatalog[name]?.merchants || [])].join(" ").toLowerCase().includes(search.trim().toLowerCase());
  const chip = "rounded-full border bg-white px-3 py-2 text-xs";
  const { persona } = usePersona();
  const [scope, setScope] = useState<Scope>(() => { try { return localStorage.getItem("ls_last_scope") === "business" ? "business" : "personal"; } catch { return "personal"; } });

  useEffect(() => {
    if (open && startWithIncome) {
      setTab("manual");
      setType("income");
      setSubmitted(false);
      setSaveError("");
    }
  }, [open, startWithIncome]);

  // Opened from the mic on Home: go straight to speaking. The next ordinary open is manual again.
  useEffect(() => { if (open) setTab(startWithVoice ? "voice" : "manual"); }, [open, startWithVoice]);

  const total = Number(amount || 0);
  const isIncome = type === "income";
  const transactionDate = isIncome && date ? date : todayISO();
  const incomeMonth = getMonthKey(transactionDate);
  const recordedIncome = isIncome ? transactions.reduce((sum, entry) =>
    entry.type === "income" && getMonthKey(entry.date) === incomeMonth ? sum + Math.abs(entry.amount) : sum, 0) : 0;

  // Closing the sheet steps back over the history entry it pushed when it opened. That step lands
  // after this click, so going somewhere straight away gets undone; wait for it, then go.
  const closeThenGo = (hash: string) => {
    const go = () => { window.location.hash = hash; };
    if (window.history.state?.quickAdd) { window.addEventListener("popstate", go, { once: true }); onClose(); }
    else { onClose(); go(); }
  };
  const amountValidation = useMemo(() => validateTransactionAmount(total, type === "expense" && !splitOn ? singleMode : undefined), [total, type, splitOn, singleMode]);
  const splitTotal = useMemo(() => splits.reduce((s, p) => s + (Number(p.amount) || 0), 0), [splits]);
  const splitOk = type !== "expense" || !splitOn || (total > 0 && Math.abs(splitTotal - total) < 0.01);

  // Auto-select first card when switching to Credit mode (if none selected)
  const handleSetSingleMode = (m: PaymentMode) => {
    setSingleMode(m);
    if (m === "credit" && creditCards.length > 0 && !selectedCardId) {
      setSelectedCardId(creditCards[0].id);
    }
    if (m !== "credit") setSelectedCardId(null);
  };

  // Auto-select first card when creditCards list loads and credit mode is active
  useEffect(() => {
    if (singleMode === "credit" && creditCards.length > 0 && !selectedCardId) {
      setSelectedCardId(creditCards[0].id);
    }
  }, [creditCards, singleMode]);

  const amountError = (submitted || amount) && !amountValidation.valid
    ? (amount ? amountValidation.error : (isIncome ? "Enter the amount received." : "Enter an amount."))
    : undefined;

  const reset = () => {
    setDate(""); setIncomeSource(""); setSubmitted(false); setSaveError("");
    setSubcategory(""); setSearch(""); setUpiApp("");
    setAmount(""); setMerchant(""); setNotes(""); setCatTouched(false);
    setSplitOn(false); setSplits([{ mode: "cash", amount: 0 }, { mode: "upi", amount: 0 }]);
    setNewCat(""); setShowNewCat(false); setCategoryOpen(false);
    setSelectedCardId(null);
    setSelectedLoanId(null);
    setLoanPaymentType("emi");
    setLoanTypeFilter("all");
  };

  const save = async () => {
    if (savingRef.current) return;
    setSubmitted(true);
    setSaveError("");
    if (!amountValidation.valid) {
      amountRef.current?.focus();
      return;
    }
    if (type === "expense" && !merchant.trim()) {
      setSaveError("Choose a merchant or enter the name of the person you paid.");
      document.getElementById("quick-add-merchant")?.focus();
      return;
    }
    if (!splitOk) {
      setSaveError("The payment split must equal the expense amount.");
      return;
    }
    if (type === "transfer" && (!trFrom || !trTo || trFrom === trTo)) {
      setSaveError("Choose two different accounts for this transfer.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      if (type === "transfer") {
        await addTransfer({
          amount: total, date: transactionDate,
          fromAccountId: trFrom === CASH ? undefined : trFrom, toAccountId: trTo === CASH ? undefined : trTo,
          fromLabel: transferLabelFor(trAccounts, trFrom), toLabel: transferLabelFor(trAccounts, trTo),
        });
        setTrFrom(""); setTrTo("");
      } else {
        const payments: PaymentSplit[] = isIncome ? [] : splitOn
          ? splits.filter((split) => split.amount > 0)
          : [{ mode: singleMode, amount: total }];
        const linkedLoan = selectedLoanId ? structuredLoans.find((loan) => loan.id === selectedLoanId) : null;
        const sourceName = (isIncome ? incomeSource : merchant).trim() || undefined;
        const defaultTitle = isIncome ? "Income" : linkedLoan
          ? `${linkedLoan.lenderName} ${loanPaymentType === "prepayment" ? "Prepayment" : "EMI"}`
          : cat;
        const title = sourceName || defaultTitle;
        const loanId = !isIncome && selectedLoanId ? selectedLoanId : undefined;

        await addTransaction({
          title,
          category: isIncome ? "Income" : cat,
          amount: isIncome ? total : -total,
          type: isIncome ? "income" : "expense",
          date: transactionDate,
          merchant: sourceName,
          subcategory: !isIncome && subcategory ? subcategory : undefined,
          accountId: !isIncome && !splitOn && ["upi", "debit"].includes(singleMode) ? accountId || undefined : undefined,
          upiApp: !isIncome && !splitOn && singleMode === "upi" ? upiApp || undefined : undefined,
          payments: payments.length ? payments : undefined,
          creditCardId: !isIncome && !splitOn && singleMode === "credit" ? selectedCardId || undefined : undefined,
          loanId,
          loanPaymentType: loanId ? loanPaymentType : undefined,
          notes: notes.trim() || undefined,
          scope: persona === "business" ? scope : undefined,
          source: "manual",
        }, { confirmWrite: true });

        if (isIncome) setSelectedMonth(incomeMonth);
        else offerReminder({ type: "expense", amount: total, date: transactionDate, title, merchant: sourceName, category: cat, loanId });
      }
      reset();
      onClose();
    } catch {
      setSaveError(`Could not save this ${type}. Your entries are still here. Try again.`);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleAddCategory = async () => {
    const name = newCat.trim();
    if (!name) return;
    await addCategory(name);
    chooseCategory(name);
    setNewCat("");
    setShowNewCat(false);
  };

  if (!open) return null;
  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-labelledby="quick-add-title" onClick={() => { if (!savingRef.current) onClose(); }}>
      <div className="absolute inset-0 bg-black/40 animate-in fade-in" />
      <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-xl max-h-[94%] overflow-y-auto bg-[#f7f7fb] rounded-t-[30px] p-5 pb-8 shadow-2xl animate-in slide-in-from-bottom duration-200">
        <div className="mb-5 flex items-center justify-between">
          <div><h2 id="quick-add-title" className="font-display text-xl font-bold">Add transaction</h2></div>
          <button aria-label="Close add transaction" disabled={saving} onClick={() => { hapticLight(); onClose(); }} className="size-11 rounded-full bg-white flex items-center justify-center active:scale-90 transition-transform duration-150">
            <X className="size-4" />
          </button>
        </div>

        <div className="flex rounded-2xl bg-white p-1.5 mb-3 shadow-sm" role="group" aria-label="Entry method">
          {[
            { id: "manual", label: "Manual", icon: Pencil },
            { id: "voice", label: "Voice", icon: Mic },
            { id: "scan", label: "Scan", icon: Camera },
          ].map((t) => (
            <button
              key={t.id}
              disabled={saving}
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id as any)}
              className={`flex-1 py-2 rounded-lg text-sm flex items-center justify-center gap-1 transition ${
                tab === t.id ? "bg-[#eeecff] text-[#433d96]" : "text-muted-foreground"
              }`}
              style={{ fontWeight: 600 }}
            >
              <t.icon className="size-3.5" /> {t.label}
            </button>
          ))}
        </div>

        {tab !== "manual" && <CaptureVoiceScan mode={tab} onClose={onClose} />}

        {tab === "manual" && <>
        <div className="flex rounded-2xl bg-white p-1.5 mb-4 shadow-sm" role="group" aria-label="Transaction type">
          {[
            { id: "expense", label: "Expense", icon: ArrowUpRight },
            { id: "income", label: "Income", icon: ArrowDownLeft },
            { id: "transfer", label: "Transfer", icon: ArrowLeftRight },
          ].map((t) => (
            <button
              key={t.id}
              disabled={saving}
              aria-pressed={type === t.id}
              onClick={() => { setType(t.id as typeof type); setSubmitted(false); setSaveError(""); }}
              className={`flex-1 py-2 rounded-lg text-sm flex items-center justify-center gap-1 transition ${
                type === t.id ? "bg-[#eeecff] text-[#433d96]" : "text-muted-foreground"
              }`}
              style={{ fontWeight: 600 }}
            >
              <t.icon className="size-3.5" /> {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-[24px] bg-[#eae8fa] p-5 text-center mb-4 overflow-hidden">
          <label htmlFor="quick-add-amount" className="block text-xs text-[#514b8a] mb-2 font-semibold">Amount (required)</label>
          <div className="flex items-center justify-center gap-1.5 max-w-full px-2">
            <span className="font-display text-muted-foreground text-2xl font-bold">₹</span>
            <input
              autoFocus
              id="quick-add-amount"
              ref={amountRef}
              aria-required="true"
              aria-invalid={!!amountError}
              aria-describedby={amountError ? "quick-add-amount-error" : undefined}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void save(); } }}
              inputMode="decimal"
              maxLength={12}
              value={amount}
              onChange={(e) => setAmount(sanitizeAmountInput(e.target.value))}
              placeholder="0"
              className="bg-transparent outline-none text-center font-display font-bold w-full max-w-[260px] tracking-tight text-[#29255e] placeholder:text-[#8b87b6]"
              style={{ fontSize: amount.length > 7 ? 22 : amount.length > 5 ? 26 : 32, fontWeight: 700 }}
            />
          </div>

          {/* Live Indian Numbering Words Preview like CRED & PhonePe */}
          {total > 0 && (
            <div className="mt-2 text-xs font-semibold text-emerald-700 bg-emerald-50/90 border border-emerald-200/70 rounded-xl px-3 py-1 inline-block max-w-full truncate animate-in fade-in duration-150">
              {numberToIndianWords(total)}
            </div>
          )}

          {/* IT Act Sec 269ST Cash Warning / High Value Warning */}
          {amountValidation.warning && (
            <div className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl p-2 text-center font-medium leading-tight">
              {amountValidation.warning}
            </div>
          )}

          {amountError && (
            <p id="quick-add-amount-error" role="alert" className="mt-2 rounded-xl bg-destructive/10 p-2 text-sm text-destructive">
              {amountError}
            </p>
          )}
        </div>

        {type !== "transfer" && persona === "business" && (
          <div className="flex bg-muted rounded-xl p-1 mb-3 text-xs font-bold" role="group" aria-label="Business or personal">
            {(["personal", "business"] as const).map((sc) => (
              <button key={sc} type="button" onClick={() => { setScope(sc); try { localStorage.setItem("ls_last_scope", sc); } catch { /* ignore */ } }} className={`flex-1 py-2 rounded-lg capitalize ${scope === sc ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{sc}</button>
            ))}
          </div>
        )}

        {type === "transfer" && <TransferPicker from={trFrom} to={trTo} onFrom={setTrFrom} onTo={setTrTo} />}

        {type !== "transfer" && (
          <>
            {isIncome && (
              <Field label="Date received" htmlFor="quick-add-date">
                <input id="quick-add-date" type="date" value={transactionDate} onChange={(event) => setDate(event.target.value)} className="w-full rounded-xl bg-muted/60 px-3.5 py-2.5 text-sm" />
              </Field>
            )}

            <Field label={isIncome ? "Income source (optional)" : "Paid to (required)"} htmlFor="quick-add-merchant">
              <input
                id="quick-add-merchant"
                value={isIncome ? incomeSource : merchant}
                onChange={(e) => (isIncome ? setIncomeSource : setMerchant)(e.target.value)}
                placeholder={isIncome ? "e.g. Employer or client" : "Enter a person or business"}
                className="w-full bg-muted/60 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
              {!isIncome && merchantChoices.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Suggested payees">
                  {merchantChoices.map(name => <button key={name} type="button" onClick={() => setMerchant(name)}
                    className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border bg-card px-3 text-xs">
                    <User aria-hidden="true" className="size-3.5 shrink-0" /><span className="truncate">{name}</span>
                  </button>)}
                </div>
              )}
            </Field>

            {type === "expense" && <div className="mb-4 rounded-2xl border bg-card">
              <button type="button" aria-expanded={categoryOpen} aria-controls="expense-category-options"
                onClick={() => setCategoryOpen(!categoryOpen)} className="flex w-full items-center gap-3 p-3 text-left">
                <TransactionIcon category={cat} />
                <span className="min-w-0 flex-1"><span className="block text-xs text-muted-foreground">Category</span>
                  <strong className="block break-words text-sm">{label(cat)}{subcategory && ` · ${subcategory}`}</strong></span>
                <ChevronDown aria-hidden="true" className={`size-4 shrink-0 ${categoryOpen ? "rotate-180" : ""}`} />
              </button>
              {categoryOpen && <div id="expense-category-options" className="border-t p-3">
                <label className="mb-2 flex items-center gap-2 rounded-xl bg-muted px-3">
                  <Search aria-hidden="true" className="size-4 shrink-0" />
                  <input aria-label="Search categories" placeholder="Find a category or activity" value={search}
                    onChange={e => setSearch(e.target.value)} className="min-h-11 min-w-0 flex-1 bg-transparent text-sm" />
                </label>
                <div className="grid max-h-52 grid-cols-2 gap-1 overflow-y-auto">
                  {[...categoryHits, ...movement].filter(matches).map(name =>
                    <button type="button" key={name} aria-pressed={cat === name}
                      onClick={() => movement.includes(name) ? chooseMovement(name) : chooseCategory(name)}
                      className={`flex min-h-11 items-center gap-2 rounded-xl p-1 text-left text-xs ${cat === name ? "bg-primary/10 font-bold text-primary" : ""}`}>
                      <TransactionIcon category={name} isTransfer={movement.includes(name)} />{label(name)}
                    </button>)}
                  {![...categoryHits, ...movement].some(matches) && <p className="col-span-2 py-2 text-sm">No matching categories</p>}
                </div>
                {!!expenseCatalog[cat]?.details.length && <div className="mt-3 border-t pt-3">
                  <p className="mb-1 text-xs text-muted-foreground">{label(cat)} activity (optional)</p>
                  <div className="flex flex-wrap gap-1">{expenseCatalog[cat].details.map(name =>
                    <button type="button" key={name} aria-pressed={subcategory === name} className={chip + " min-h-11" + (subcategory === name ? " border-primary text-primary" : "")}
                      onClick={() => setSubcategory(subcategory === name ? "" : name)}>{name}</button>)}</div>
                </div>}
                <button type="button" onClick={() => setShowNewCat(!showNewCat)} className="inline-flex min-h-11 items-center gap-1 text-xs text-primary"><Plus className="size-4" />New category</button>
                {showNewCat && <div className="flex gap-2"><input aria-label="New category name" placeholder="Category name" value={newCat}
                  onChange={e => setNewCat(e.target.value)} onKeyDown={e => e.key === "Enter" && handleAddCategory()}
                  className="min-w-0 flex-1 rounded-xl bg-muted p-2 text-sm" />
                  <button onClick={handleAddCategory} className={chip}>Add</button></div>}
              </div>}
            </div>}

            {/* Loan / EMI selector when category is EMI or loan is selected */}
            {type === "expense" && cat === "EMI" && (
              <Field
                label="Select Loan / EMI"
                rightSlot={
                  selectedLoanId ? (
                    <button
                      type="button"
                      onClick={() => setSelectedLoanId(null)}
                      className="text-xs text-rose-500 font-semibold hover:underline"
                    >
                      Clear
                    </button>
                  ) : null
                }
              >
                {structuredLoans.length === 0 ? (
                  <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/70 text-xs text-amber-900 space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5 text-amber-800">
                      <Home className="size-4 text-amber-600" /> No loans added yet
                    </div>
                    <div className="text-[11px] text-amber-700 leading-relaxed">
                      Track your Home Loan, Car Loan, or other EMIs by adding them in the <strong>Loans &amp; EMI Tracker</strong>.
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {/* Filter tabs if user has multiple types of loans */}
                    <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setLoanTypeFilter("all")}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                          loanTypeFilter === "all" ? "bg-primary text-primary-foreground shadow-xs" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        All ({structuredLoans.length})
                      </button>
                      {structuredLoans.some((l) => l.loanType === "home_loan") && (
                        <button
                          type="button"
                          onClick={() => setLoanTypeFilter("home_loan")}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                            loanTypeFilter === "home_loan" ? "bg-primary text-primary-foreground shadow-xs" : "bg-muted text-muted-foreground"
                          }`}
                        >
                          <Home className="size-3" /> Home Loans
                        </button>
                      )}
                      {structuredLoans.some((l) => l.loanType === "car_loan") && (
                        <button
                          type="button"
                          onClick={() => setLoanTypeFilter("car_loan")}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                            loanTypeFilter === "car_loan" ? "bg-primary text-primary-foreground shadow-xs" : "bg-muted text-muted-foreground"
                          }`}
                        >
                          <Car className="size-3" /> Car Loans
                        </button>
                      )}
                      {structuredLoans.some((l) => l.loanType !== "home_loan" && l.loanType !== "car_loan") && (
                        <button
                          type="button"
                          onClick={() => setLoanTypeFilter("other")}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                            loanTypeFilter === "other" ? "bg-primary text-primary-foreground shadow-xs" : "bg-muted text-muted-foreground"
                          }`}
                        >
                          Other
                        </button>
                      )}
                    </div>

                    {/* List of loans */}
                    <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
                      {structuredLoans
                        .filter((loan) => {
                          if (loanTypeFilter === "all") return true;
                          if (loanTypeFilter === "other") return loan.loanType !== "home_loan" && loan.loanType !== "car_loan";
                          return loan.loanType === loanTypeFilter;
                        })
                        .map((loan) => {
                          const isSelected = selectedLoanId === loan.id;
                          const cfg = loanTypeIcons[loan.loanType] || loanTypeIcons.other;
                          const Icon = cfg.icon;
                          const linkedProp = properties.find((p) => p.id === loan.linkedPropertyId);

                          return (
                            <button
                              key={loan.id}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setSelectedLoanId(null);
                                } else {
                                  setSelectedLoanId(loan.id);
                                  if (!amount) setAmount(String(loan.emiAmount));
                                  if (!merchant) setMerchant(loan.lenderName);
                                }
                              }}
                              className={`p-3 rounded-2xl border text-left transition flex items-start justify-between gap-3 ${
                                isSelected
                                  ? "border-primary bg-primary/5 shadow-xs ring-1 ring-primary"
                                  : "border-border/70 bg-card hover:bg-muted/40"
                              }`}
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <div
                                  className="size-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                                  style={{ backgroundColor: `${cfg.color}18`, color: cfg.color }}
                                >
                                  <Icon className="size-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-bold text-foreground truncate">
                                      {loan.lenderName}
                                    </span>
                                    <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-md bg-muted text-muted-foreground">
                                      {cfg.label}
                                    </span>
                                  </div>

                                  {/* If Home Loan has linked property, show it! */}
                                  {linkedProp && (
                                    <div className="text-[11px] font-semibold text-indigo-600 flex items-center gap-1 mt-0.5 truncate">
                                      <Building2 className="size-3 shrink-0" />
                                      <span>{linkedProp.name}</span>
                                    </div>
                                  )}

                                  <div className="text-[11px] text-muted-foreground mt-0.5">
                                    EMI: <strong className="text-foreground">{inr(loan.emiAmount)}/mo</strong> · {loan.interestRatePA}% p.a.
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <div
                                  className={`size-5 rounded-full border-2 flex items-center justify-center transition ${
                                    isSelected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/30"
                                  }`}
                                >
                                  {isSelected && <Check className="size-3 stroke-[3]" />}
                                </div>
                                <span className="text-[10px] text-muted-foreground">
                                  Due {loan.nextEmiDueDate?.slice(8, 10) || "monthly"}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                    </div>

                    {/* Payment type selector if loan is selected */}
                    {selectedLoanId && (
                      <div className="bg-muted/50 rounded-xl p-2.5 flex items-center justify-between gap-2 border border-border/50">
                        <div className="text-xs font-semibold text-muted-foreground">Payment Type:</div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setLoanPaymentType("emi")}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                              loanPaymentType === "emi"
                                ? "bg-primary text-primary-foreground shadow-xs"
                                : "bg-card text-foreground border border-border/60"
                            }`}
                          >
                            Regular EMI
                          </button>
                          <button
                            type="button"
                            onClick={() => setLoanPaymentType("prepayment")}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                              loanPaymentType === "prepayment"
                                ? "bg-amber-600 text-white shadow-xs"
                                : "bg-card text-foreground border border-border/60"
                            }`}
                          >
                            Part Pre-payment
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </Field>
            )}

            {type === "expense" && (
              <Field
                label="Payment mode"
                rightSlot={
                  <button onClick={() => setSplitOn((v) => !v)} className={`text-xs ${splitOn ? "text-primary" : "text-muted-foreground"}`} style={{ fontWeight: 600 }}>
                    {splitOn ? "Single" : "Split payment"}
                  </button>
                }
              >
                {!splitOn ? (
                  <>
                    {/* Payment mode buttons */}
                    <div className="grid grid-cols-5 gap-2">
                      {paymentOrder.map((m) => {
                        const meta = paymentMeta[m];
                        const active = singleMode === m;
                        return (
                          <button
                            key={m}
                            aria-pressed={active}
                            onClick={() => handleSetSingleMode(m)}
                            className={`flex flex-col items-center gap-1 py-2.5 rounded-xl text-[10px] transition border ${
                              active ? "border-primary bg-primary/5 text-primary" : "border-transparent bg-muted text-muted-foreground"
                            }`}
                            style={{ fontWeight: 600 }}
                          >
                            <meta.icon className="size-4" style={{ color: active ? meta.tint : undefined }} />
                            {meta.label}
                          </button>
                        );
                      })}
                    </div>

                    {["upi", "debit"].includes(singleMode) && <div className="mt-3"><Field label="Paid from">
                      <div className="flex items-center gap-2">{brandIcon(trAccounts.find(a => a.id === accountId)?.bank || "") && <img alt="" className="size-7" src={brandIcon(trAccounts.find(a => a.id === accountId)?.bank || "")} />}
                        <select aria-label="Paying bank account" value={accountId} onChange={e => setAccountId(e.target.value)} className="flex-1 min-w-0 rounded-xl bg-white p-2 text-sm">
                          <option value="">Choose bank account</option>{trAccounts.map(a => <option key={a.id} value={a.id}>{acctLabel(a)}</option>)}
                        </select>
                      </div>
                      {!trAccounts.length && <button className={chip} onClick={() => closeThenGo("/accounts")}>Manage bank accounts</button>}
                      {singleMode === "upi" && <details className="mt-2 text-xs"><summary>{upiApp || "UPI app (optional)"}</summary>
                        <input aria-label="UPI app" list="upi-apps" value={upiApp} onChange={e => setUpiApp(e.target.value)} placeholder="Select or enter an app" className="mt-2 w-full rounded-xl bg-white p-2" />
                        <datalist id="upi-apps">{["Google Pay", "PhonePe", "Paytm", "BHIM", "Amazon Pay", "Bank app"].map(name => <option key={name}>{name}</option>)}</datalist>
                      </details>}
                    </Field></div>}
                    {/* Credit card selector — appears when Credit mode is active */}
                    {singleMode === "credit" && (
                      <div className="mt-3">
                        {creditCards.length === 0 ? (
                          /* ── No cards saved: guide user to Profile ── */
                          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-violet-50 border border-violet-100">
                            <Info className="size-4 text-violet-500 shrink-0 mt-0.5" />
                            <div>
                              <div className="text-xs text-violet-800" style={{ fontWeight: 600 }}>No credit cards added yet</div>
                              <div className="text-[11px] text-violet-600 mt-0.5 leading-relaxed">
                                Go to <span style={{ fontWeight: 700 }}>Profile → Loans & Borrowings → Cards</span> to add your cards once — then select them here whenever you pay by credit.
                              </div>
                            </div>
                          </div>
                        ) : (
                          /* ── Card selector ── */
                          <>
                            <div className="text-[10px] text-muted-foreground mb-2" style={{ fontWeight: 600 }}>WHICH CARD DID YOU USE?</div>
                            <div className="flex flex-col gap-2">
                              {creditCards.map((card) => {
                                const isSelected = selectedCardId === card.id;
                                return (
                                  <button
                                    key={card.id}
                                    onClick={() => setSelectedCardId(isSelected ? null : card.id)}
                                    className={`flex items-center gap-3 p-3 rounded-xl border transition ${
                                      isSelected
                                        ? "border-violet-400 bg-violet-50"
                                        : "border-border bg-muted/40 hover:bg-muted/60"
                                    }`}
                                  >
                                    <div
                                      className="size-9 rounded-lg flex items-center justify-center shrink-0"
                                      style={{ background: card.color + "20" }}
                                    >
                                      <CreditCard className="size-4" style={{ color: card.color }} />
                                    </div>
                                    <div className="flex-1 text-left min-w-0">
                                      <div className="text-sm truncate" style={{ fontWeight: 600 }}>{card.cardName}</div>
                                      <div className="text-[11px] text-muted-foreground">{card.bankName} &bull;&bull;&bull;&bull; {card.last4Digits}</div>
                                    </div>
                                    <div className={`size-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${isSelected ? "border-violet-500 bg-violet-500" : "border-border"}`}>
                                      {isSelected && <div className="size-2 rounded-full bg-white" />}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <SplitEditor splits={splits} setSplits={setSplits} total={total} splitTotal={splitTotal} />
                )}
              </Field>
            )}

            <Field label="Notes (optional)" htmlFor="quick-add-notes">
              <textarea
                id="quick-add-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="What was this for?"
                rows={2}
                className="w-full bg-muted/60 rounded-xl px-3.5 py-2.5 text-sm outline-none resize-none focus:ring-2 focus:ring-primary/30"
              />
            </Field>
          </>
        )}

        {isIncome && (
          <div className="my-4 rounded-xl bg-muted px-4 py-3 text-sm">
            <div className="flex justify-between gap-3">
              <span>Recorded income · {formatMonthName(incomeMonth, "short")}</span>
              <strong className="tabular-nums">{inr(recordedIncome, 2)}</strong>
            </div>
            {amountValidation.valid && (
              <div className="mt-2 flex justify-between gap-3 border-t border-border pt-2">
                <span>Total after saving</span>
                <strong className="tabular-nums">{inr(recordedIncome + total, 2)}</strong>
              </div>
            )}
          </div>
        )}
        {saveError && <p role="alert" className="my-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{saveError}</p>}
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="sticky bottom-0 z-10 w-full bg-[#5149aa] text-white rounded-2xl py-3.5 text-sm disabled:opacity-40 flex items-center justify-center gap-2 mt-3 active:scale-[0.97] transition-transform duration-150"
          style={{ fontWeight: 700 }}
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          {saving ? "Saving…" : type === "income" ? "Save income" : type === "transfer" ? "Save transfer" : "Save expense"}
        </button>
        {type === "expense" && (
          <button
            type="button"
            onClick={() => {
              const q = total > 0 ? `?amount=${encodeURIComponent(String(total))}&title=${encodeURIComponent(merchant.trim())}` : "";
              closeThenGo(`#/split${q}`);
            }}
            className="w-full text-center text-xs font-semibold text-primary pt-3"
          >
            Split this with friends instead
          </button>
        )}
        <button type="button" onClick={() => closeThenGo("#/paste")} className="w-full text-center text-xs font-semibold text-primary py-3">
          Have bank alerts? Paste them instead
        </button>
        </>}
      </div>
    </div>
  );
}

function Field({ label, htmlFor, rightSlot, children }: { label: string; htmlFor?: string; rightSlot?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-1.5">
        {htmlFor
          ? <label htmlFor={htmlFor} className="text-xs font-semibold text-muted-foreground">{label}</label>
          : <span className="text-xs font-semibold text-muted-foreground">{label}</span>}
        {rightSlot}
      </div>
      {children}
    </div>
  );
}

function SplitEditor({ splits, setSplits, total, splitTotal }: { splits: PaymentSplit[]; setSplits: (s: PaymentSplit[]) => void; total: number; splitTotal: number }) {
  const remaining = total - splitTotal;
  const update = (i: number, patch: Partial<PaymentSplit>) => {
    setSplits(splits.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  };
  const remove = (i: number) => setSplits(splits.filter((_, idx) => idx !== i));
  const add = () => setSplits([...splits, { mode: "other", amount: Math.max(remaining, 0) }]);

  return (
    <div className="space-y-2">
      {splits.map((s, i) => {
        const meta = paymentMeta[s.mode];
        return (
          <div key={i} className="flex gap-2 items-center bg-muted/60 rounded-xl p-2">
            <select
              value={s.mode}
              onChange={(e) => update(i, { mode: e.target.value as PaymentMode })}
              className="bg-card border border-border rounded-lg px-2 py-1.5 text-xs outline-none"
              style={{ fontWeight: 600 }}
            >
              {paymentOrder.map((m) => <option key={m} value={m}>{paymentMeta[m].label}</option>)}
            </select>
            <div className="flex-1 flex items-center gap-1 bg-card rounded-lg px-2.5 py-1.5">
              <span className="text-xs text-muted-foreground">₹</span>
              <input
                inputMode="decimal"
                value={s.amount || ""}
                onChange={(e) => update(i, { amount: Number(e.target.value.replace(/[^0-9.]/g, "")) || 0 })}
                placeholder="0"
                className="flex-1 bg-transparent outline-none text-sm min-w-0"
                style={{ fontWeight: 600, color: meta.tint }}
              />
            </div>
            {splits.length > 1 && (
              <button onClick={() => remove(i)} className="size-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-rose-600">
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>
        );
      })}
      <div className="flex justify-between items-center px-1">
        <button onClick={add} className="text-xs text-primary flex items-center gap-1" style={{ fontWeight: 600 }}>
          <Plus className="size-3" /> Add split
        </button>
        <div className={`text-xs ${Math.abs(remaining) < 0.01 ? "text-emerald-600" : "text-amber-600"}`} style={{ fontWeight: 600 }}>
          {Math.abs(remaining) < 0.01
            ? "Balanced ✓"
            : remaining > 0
              ? `₹${remaining.toLocaleString("en-IN")} unallocated`
              : `₹${Math.abs(remaining).toLocaleString("en-IN")} over`}
        </div>
      </div>
    </div>
  );
}
