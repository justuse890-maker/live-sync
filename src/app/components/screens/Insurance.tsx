import { useMemo, useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { useStore, type InsurancePolicy } from "../../store";
import { Header, Screen } from "../Shell";
import { inr } from "../types";
import { computeSnapshot } from "../../lib/snapshot";
import { getCurrentMonthKey, todayISO } from "../../lib/dateUtils";
import { coverCheck, FREQUENCY_LABEL, inrShort, nextPremiumDue, yearlyPremium, type PremiumFrequency } from "../../lib/insuranceSummary";
import { notify } from "../../lib/notify";

const TYPES: Array<{ id: InsurancePolicy["type"]; label: string }> = [
  { id: "health", label: "Health" },
  { id: "life", label: "Life (term or other)" },
  { id: "vehicle", label: "Vehicle" },
  { id: "home", label: "Home" },
  { id: "other", label: "Other" },
];
const typeLabel = (t: string) => TYPES.find((x) => x.id === t)?.label.split(" (")[0] ?? "Other";
const field = "w-full rounded-xl border border-border bg-card px-3.5 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground";
const shortDate = (ymd: string) => new Date(`${String(ymd).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const daysUntil = (ymd: string) => { const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(`${ymd}T00:00:00`).getTime() - t.getTime()) / 86_400_000); };

function Labelled({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="block text-xs leading-relaxed text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** Insurance: every policy, what each premium costs a year, when the next one is due, and whether the cover is enough. */
export function Insurance({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const { insurance, addInsurance, removeInsurance, updateInsurance, addTransaction, deleteTransaction, allTransactions } = store;
  const [adding, setAdding] = useState(false);

  const snap = useMemo(() => computeSnapshot(store as any, getCurrentMonthKey()), [store.transactions, store.liabilities, store.structuredLoans, store.loans]);
  const yearlyIncome = Math.round((snap.avgMonthlyIncome ?? 0) * 12);
  const notes = useMemo(() => coverCheck({ policies: insurance, yearlyIncome, hasLoans: snap.netWorth.liabLines.length > 0 }), [insurance, yearlyIncome, snap.netWorth.liabLines.length]);

  const rows = useMemo(() => insurance
    .map((p) => ({ p, next: nextPremiumDue(p) }))
    .sort((a, b) => (a.next ?? "9999").localeCompare(b.next ?? "9999")), [insurance]);
  const totalYearly = insurance.filter((p) => nextPremiumDue(p) !== null).reduce((s, p) => s + yearlyPremium(p), 0);
  const nextUp = rows.find((r) => r.next);

  // The premium expense carries a link to the policy and due date, so Undo can remove exactly that entry.
  const premiumLink = (p: InsurancePolicy, due: string) => `${p.id}:${due}`;
  const markPaid = async (p: InsurancePolicy, due: string) => {
    if (!(await updateInsurance({ ...p, lastPaidFor: due }))) { notify.error("Could not record the premium", "Nothing was changed. Try again."); return; }
    await addTransaction({ title: `${p.name} premium`, category: "Insurance", amount: -(Number(p.premiumAmount) || 0), type: "expense", date: todayISO(), notes: `${p.insurer} · due ${due}`, source: "manual", premiumFor: premiumLink(p, due) } as any, { silent: true });
    notify.success("Premium recorded", `${inr(p.premiumAmount)} added to Activity`);
  };
  const undoPaid = async (p: InsurancePolicy) => {
    const due = p.lastPaidFor;
    if (!due || !(await updateInsurance({ ...p, lastPaidFor: undefined }))) return;
    const tx = allTransactions.find((t) => (t as any).premiumFor === premiumLink(p, due));
    if (tx) await deleteTransaction(tx.id);
  };

  return (
    <>
      <Header title="Insurance" showBack onBack={onBack} right={<div className="size-8" />} />
      <Screen>
        <div className="px-5 pt-2 space-y-5">
          {insurance.length > 0 && (
            <div>
              <div className="text-[13px] text-muted-foreground">You pay in premiums</div>
              <div className="mt-0.5 font-bold leading-none text-foreground" style={{ fontSize: 40, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{inr(totalYearly)}<span className="text-base font-semibold text-muted-foreground"> a year</span></div>
              <div className="mt-2 text-xs text-muted-foreground">
                about {inr(Math.round(totalYearly / 12))} a month{nextUp?.next ? ` · next: ${nextUp.p.name}, ${inr(nextUp.p.premiumAmount)} on ${shortDate(nextUp.next)}` : ""}
              </div>
            </div>
          )}

          {notes.length > 0 && (
            <section className="space-y-2" aria-label="Cover check">
              {notes.map((n) => (
                <p key={n.id} className={`rounded-2xl px-4 py-3 text-[13px] leading-relaxed text-foreground ${n.level === "warn" ? "bg-destructive/10" : "bg-warning/15"}`}>{n.text}</p>
              ))}
            </section>
          )}

          {insurance.length === 0 && !adding && (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
              <h2 className="text-base font-semibold text-foreground" style={{ lineHeight: 1.3 }}>Add your policies</h2>
              <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-muted-foreground">Health, life, vehicle or home. You'll get a reminder before each premium and see whether your cover is enough.</p>
            </div>
          )}

          {adding ? (
            <PolicyForm onCancel={() => setAdding(false)} onSave={async (p) => { await addInsurance(p); notify.success("Policy added"); setAdding(false); }} />
          ) : (
            <button onClick={() => setAdding(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border py-4 text-sm font-semibold text-foreground active:scale-[0.99] transition-transform">
              <Plus className="size-4" aria-hidden /> Add a policy
            </button>
          )}

          {rows.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
              {rows.map(({ p, next }) => <PolicyRow key={p.id} policy={p} next={next} onPaid={() => next && markPaid(p, next)} onRemove={() => removeInsurance(p.id)} onUndo={() => undoPaid(p)} />)}
            </div>
          )}
        </div>
      </Screen>
    </>
  );
}

function PolicyRow({ policy: p, next, onPaid, onRemove, onUndo }: { policy: InsurancePolicy; next: string | null; onPaid: () => Promise<void> | void; onRemove: () => Promise<void> | void; onUndo: () => Promise<void> | void }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const days = next ? daysUntil(next) : null;
  const freq: PremiumFrequency = p.premiumFrequency ?? "yearly";
  const soon = days !== null && days <= 7;
  return (
    <div>
      <div className="px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-foreground">{p.name}</div>
            <div className="truncate text-xs text-muted-foreground">{typeLabel(p.type)} · {p.insurer} · cover {inrShort(Number(p.coverageAmount) || 0)}</div>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-sm font-semibold text-foreground" style={{ fontVariantNumeric: "tabular-nums" }}>{inr(p.premiumAmount)}</div>
            <div className="text-xs text-muted-foreground">{FREQUENCY_LABEL[freq]}</div>
          </div>
        </div>
        {next ? (
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className={`text-xs ${soon ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
              Next premium {days! < 0 ? `was due ${shortDate(next)}` : days === 0 ? "due today" : `due ${shortDate(next)}${days! <= 30 ? ` · in ${days} ${days === 1 ? "day" : "days"}` : ""}`}
            </span>
            <button onClick={() => void onPaid()} className="shrink-0 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground active:scale-95 transition-transform">Mark paid</button>
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">{p.expiryDate ? `Ended ${shortDate(p.expiryDate)}` : "No premium date set"}</p>
        )}
        {p.lastPaidFor && <p className="mt-1 text-xs text-muted-foreground">Last paid: premium due {shortDate(p.lastPaidFor)} · <button onClick={() => void onUndo()} className="font-semibold underline underline-offset-2">Undo</button></p>}
      </div>
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-h-11 w-full items-center justify-between border-t border-border px-4 text-xs font-semibold text-muted-foreground active:bg-muted transition-colors">
        Details
        <ChevronDown className={`size-4 transition-transform duration-150 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="border-t border-border bg-background/60 px-4 py-3 space-y-1.5 text-[13px]">
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">Cost per year</span><span className="font-semibold text-foreground">{inr(yearlyPremium(p))}</span></div>
          {p.policyNumber && <div className="flex justify-between gap-3"><span className="text-muted-foreground">Policy number</span><span className="font-semibold text-foreground">{p.policyNumber}</span></div>}
          {p.membersCovered?.length > 0 && <div className="flex justify-between gap-3"><span className="text-muted-foreground">Covers</span><span className="text-right font-semibold text-foreground">{p.membersCovered.join(", ")}</span></div>}
          {p.expiryDate && <div className="flex justify-between gap-3"><span className="text-muted-foreground">Ends on</span><span className="font-semibold text-foreground">{shortDate(p.expiryDate)}</span></div>}
          {p.notes && <p className="pt-1 text-xs text-muted-foreground">{p.notes}</p>}
          {confirm ? (
            <div className="flex items-center gap-2 pt-2">
              <span className="flex-1 text-xs text-muted-foreground">Remove this policy? Premiums already in Activity stay there.</span>
              <button onClick={() => setConfirm(false)} className="rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-foreground">Keep</button>
              <button onClick={() => void onRemove()} className="rounded-full bg-destructive px-3.5 py-2 text-xs font-semibold text-destructive-foreground">Remove</button>
            </div>
          ) : (
            <button onClick={() => setConfirm(true)} className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-destructive"><Trash2 className="size-3.5" aria-hidden /> Remove policy</button>
          )}
        </div>
      )}
    </div>
  );
}

function PolicyForm({ onCancel, onSave }: { onCancel: () => void; onSave: (p: Omit<InsurancePolicy, "id">) => Promise<void> }) {
  const [name, setName] = useState(""); const [type, setType] = useState<InsurancePolicy["type"]>("health"); const [insurer, setInsurer] = useState("");
  const [cover, setCover] = useState(""); const [premium, setPremium] = useState(""); const [frequency, setFrequency] = useState<PremiumFrequency>("yearly");
  const [due, setDue] = useState(""); const [expiry, setExpiry] = useState(""); const [number, setNumber] = useState(""); const [members, setMembers] = useState("");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    if (!name.trim()) return setError("Give the policy a name");
    if (!insurer.trim()) return setError("Enter the insurance company");
    if (!(Number(cover) > 0)) return setError("Enter the cover amount (sum insured)");
    if (!(Number(premium) > 0)) return setError("Enter the premium amount");
    if (!due) return setError("Choose the next premium date");
    if (expiry && expiry < due) return setError("The end date is before the premium date");
    setBusy(true);
    try {
      await onSave({
        name: name.trim(), type, insurer: insurer.trim(), coverageAmount: Number(cover), premiumAmount: Number(premium), premiumFrequency: frequency,
        dueDate: due, expiryDate: expiry || undefined, policyNumber: number.trim() || undefined,
        membersCovered: members.trim() ? members.split(",").map((m) => m.trim()).filter(Boolean) : ["Self"],
      });
    } catch { setError("Could not save this. Try again."); setBusy(false); }
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <div className="text-[15px] font-semibold text-foreground">New policy</div>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="Type">
          <select className={field} value={type} onChange={(e) => setType(e.target.value as InsurancePolicy["type"])}>{TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
        </Labelled>
        <Labelled label="Company"><input className={field} placeholder="Star Health" value={insurer} onChange={(e) => { setInsurer(e.target.value); setError(""); }} /></Labelled>
      </div>
      <Labelled label="Policy name"><input className={field} placeholder="Family Floater" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} /></Labelled>
      <Labelled label="Cover amount (₹)" hint="The sum insured: the most the policy pays out.">
        <input className={field} type="number" inputMode="decimal" min="0" placeholder="500000" value={cover} onChange={(e) => { setCover(e.target.value); setError(""); }} />
      </Labelled>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="Premium (₹)"><input className={field} type="number" inputMode="decimal" min="0" placeholder="12000" value={premium} onChange={(e) => { setPremium(e.target.value); setError(""); }} /></Labelled>
        <Labelled label="Paid">
          <select className={field} value={frequency} onChange={(e) => setFrequency(e.target.value as PremiumFrequency)}>
            <option value="monthly">Every month</option>
            <option value="quarterly">Every 3 months</option>
            <option value="half_yearly">Every 6 months</option>
            <option value="yearly">Every year</option>
          </select>
        </Labelled>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="Next premium date"><input className={field} type="date" value={due} onChange={(e) => { setDue(e.target.value); setError(""); }} /></Labelled>
        <Labelled label="Policy ends (optional)"><input className={field} type="date" value={expiry} onChange={(e) => { setExpiry(e.target.value); setError(""); }} /></Labelled>
      </div>
      <Labelled label="Who it covers (optional)"><input className={field} placeholder="Self, spouse, mother" value={members} onChange={(e) => setMembers(e.target.value)} /></Labelled>
      <Labelled label="Policy number (optional)"><input className={field} value={number} onChange={(e) => setNumber(e.target.value)} /></Labelled>
      {error && <p role="alert" className="text-[13px] font-semibold text-destructive">{error}</p>}
      <div className="flex gap-2">
        <button onClick={onCancel} className="flex-1 rounded-full bg-muted py-3 text-sm font-semibold text-foreground">Cancel</button>
        <button onClick={() => void submit()} disabled={busy} className="flex-[2] rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">Save policy</button>
      </div>
    </div>
  );
}
