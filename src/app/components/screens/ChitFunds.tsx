import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { Header, Screen } from "../Shell";
import { inr } from "../types";
import { api } from "../../lib/api";
import { useStore } from "../../store";
import { localISO } from "../../lib/intelligence";
import { notify } from "../../lib/notify";
import { Chit, chitDueDate, nextChitDue, summarizeChit, validateEntry } from "../../lib/chit";

const CATEGORY = "Chit Fund";
const field = "w-full rounded-xl border border-border bg-card px-3.5 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground";
const newId = () => (globalThis.crypto?.randomUUID?.() ?? `chit-${Date.now()}-${Math.random().toString(36).slice(2)}`);
const shortDate = (ymd: string) => new Date(`${String(ymd).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const STATUS: Record<string, string> = { saving: "Paying in", won: "Pot received", done: "Finished" };

function Labelled({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="block text-xs leading-relaxed text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** Chit funds (committees / kitties): what you pay in each month, when you take the pot, and what is left to pay. */
export function ChitFunds({ onBack }: { onBack: () => void }) {
  const { addTransaction, reloadChits } = useStore();
  const [chits, setChits] = useState<Chit[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [howOpen, setHowOpen] = useState(false);

  const load = async () => {
    try { setChits(((await api.list<Chit>("chits")) || []).map((c) => ({ ...c, entries: c.entries || [] }))); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  // Net worth reads chits from the shared store, so refresh it after every change.
  const save = async (c: Chit) => { await api.create<Chit>("chits", c); await load(); await reloadChits(); };
  const remove = async (c: Chit) => { await api.remove("chits", c.id); setActiveId(null); await load(); await reloadChits(); };

  const active = chits.find((c) => c.id === activeId) ?? null;
  const running = chits.filter((c) => !c.closed);
  const totalPaid = running.reduce((s, c) => s + summarizeChit(c).paidTotal, 0);

  if (active) {
    return (
      <ChitDetail
        chit={active}
        onBack={() => setActiveId(null)}
        onDelete={() => remove(active)}
        onPay={async (entry) => {
          const err = validateEntry(active, entry);
          if (err) return err;
          await save({ ...active, entries: [...active.entries, entry].sort((a, b) => a.month - b.month) });
          await addTransaction({ title: `Chit instalment — ${active.name} (${entry.month}/${active.tenure})`, category: CATEGORY, amount: -entry.paid, type: "expense", date: entry.date, notes: entry.dividend ? `Discount ${inr(entry.dividend)} this month` : undefined, source: "manual" } as any, { silent: true });
          notify.success("Payment recorded", `Month ${entry.month} of ${active.tenure}`);
          return null;
        }}
        onWin={async (amount, date, month) => {
          await save({ ...active, won: { month, amount, date } });
          // The pot is your own pooled money coming back plus an advance against future instalments — not income.
          await addTransaction({ title: `Chit pot received — ${active.name}`, category: CATEGORY, amount, type: "income", date, isTransfer: true, transferRole: "in" } as any, { silent: true });
          notify.success("Pot recorded", inr(amount));
        }}
      />
    );
  }

  return (
    <>
      <Header title="Chit funds" showBack onBack={onBack} right={<div className="size-8" />} />
      <Screen>
        <div className="px-5 pt-2 space-y-4">
          {running.length > 0 && (
            <div>
              <div className="text-[13px] text-muted-foreground">Paid in so far</div>
              <div className="mt-0.5 font-bold leading-none text-foreground" style={{ fontSize: 36, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{inr(totalPaid)}</div>
              <div className="mt-2 text-xs text-muted-foreground">across {running.length} running {running.length === 1 ? "chit" : "chits"} · your own record, not the organiser's statement</div>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <button onClick={() => setHowOpen((v) => !v)} aria-expanded={howOpen} className="flex min-h-12 w-full items-center justify-between px-4 text-[13px] font-semibold text-foreground active:bg-muted transition-colors">
              How a chit fund works
              <ChevronDown className={`size-4 text-muted-foreground transition-transform duration-150 ${howOpen ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {howOpen && (
              <ol className="list-decimal space-y-1.5 border-t border-border py-4 pl-9 pr-4 text-[13px] leading-relaxed text-muted-foreground">
                <li>A group agrees to pay a fixed amount every month for a fixed number of months (usually one month per member).</li>
                <li>Each month one member takes that month's pot. Whoever takes it early usually accepts a little less, and that saving is shared with the others as a discount on their instalment.</li>
                <li>Until you take the pot, what you pay in is your savings. After you take it, the remaining instalments are money you still owe.</li>
                <li>Record each month's payment here. Net worth and your reminders pick it up from this record.</li>
              </ol>
            )}
          </div>

          {!loading && chits.length === 0 && !adding && (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
              <h2 className="text-base font-semibold text-foreground" style={{ lineHeight: 1.3 }}>Track your chit fund</h2>
              <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-muted-foreground">See what you've paid in, what's due next, and what's left after you take the pot.</p>
              <button onClick={() => setAdding(true)} className="mt-4 rounded-full bg-primary px-5 py-2.5 text-[13px] font-semibold text-primary-foreground active:scale-95 transition-transform">Add a chit fund</button>
            </div>
          )}

          {chits.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
              {chits.map((c) => {
                const s = summarizeChit(c);
                const due = nextChitDue(c);
                return (
                  <button key={c.id} onClick={() => setActiveId(c.id)} className="block w-full px-4 py-3 text-left active:bg-muted transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-[15px] font-semibold text-foreground">{c.name}</div>
                        <div className="truncate text-xs text-muted-foreground">{inr(c.instalment)} a month · {c.tenure} months{c.organiser ? ` · ${c.organiser}` : ""}</div>
                      </div>
                      <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-muted-foreground">{c.closed ? "Closed" : STATUS[s.status]} <ChevronRight className="size-4" aria-hidden /></span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-foreground" style={{ width: `${(s.monthsPaid / c.tenure) * 100}%` }} /></div>
                    <div className="mt-1.5 flex justify-between gap-3 text-xs text-muted-foreground">
                      <span>{s.monthsPaid} of {c.tenure} paid · {inr(s.paidTotal)}</span>
                      {due && <span>Month {due.month} due {shortDate(due.dueDate)}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {adding ? (
            <AddChitForm onCancel={() => setAdding(false)} onSave={async (c) => { await save(c); setAdding(false); setActiveId(c.id); }} />
          ) : chits.length > 0 ? (
            <button onClick={() => setAdding(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border py-4 text-sm font-semibold text-foreground active:scale-[0.99] transition-transform">
              <Plus className="size-4" aria-hidden /> Add a chit fund
            </button>
          ) : null}
        </div>
      </Screen>
    </>
  );
}

function AddChitForm({ onCancel, onSave }: { onCancel: () => void; onSave: (c: Chit) => Promise<void> }) {
  const [name, setName] = useState(""); const [organiser, setOrganiser] = useState("");
  const [instalment, setInstalment] = useState(""); const [tenure, setTenure] = useState("");
  const [dueDay, setDueDay] = useState("5"); const [start, setStart] = useState(localISO().slice(0, 8) + "01");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    const months = Number(tenure), day = Number(dueDay), amount = Number(instalment);
    if (!name.trim()) return setError("Give the chit fund a name");
    if (!(amount > 0)) return setError("Enter the monthly instalment");
    if (!Number.isInteger(months) || months < 2 || months > 120) return setError("Number of months must be between 2 and 120");
    if (!Number.isInteger(day) || day < 1 || day > 28) return setError("Due day must be between 1 and 28");
    if (!start) return setError("Choose the first month");
    setBusy(true);
    try { await onSave({ id: newId(), name: name.trim(), organiser: organiser.trim() || undefined, instalment: amount, tenure: months, dueDay: day, startDate: start, entries: [] }); }
    catch { setError("Could not save this. Try again."); setBusy(false); }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <Labelled label="Name"><input className={field} placeholder="Sharma chit 2026" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} /></Labelled>
      <Labelled label="Organiser (optional)"><input className={field} placeholder="Who runs it" value={organiser} onChange={(e) => setOrganiser(e.target.value)} /></Labelled>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="Monthly instalment (₹)"><input className={field} type="number" inputMode="decimal" min="0" placeholder="5000" value={instalment} onChange={(e) => { setInstalment(e.target.value); setError(""); }} /></Labelled>
        <Labelled label="Number of months"><input className={field} type="number" inputMode="numeric" min="2" placeholder="20" value={tenure} onChange={(e) => { setTenure(e.target.value); setError(""); }} /></Labelled>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="Due day each month"><input className={field} type="number" inputMode="numeric" min="1" max="28" value={dueDay} onChange={(e) => { setDueDay(e.target.value); setError(""); }} /></Labelled>
        <Labelled label="First month"><input className={field} type="date" value={start} onChange={(e) => { setStart(e.target.value); setError(""); }} /></Labelled>
      </div>
      <p className="text-xs text-muted-foreground">The number of months is usually the number of members.</p>
      {error && <p role="alert" className="text-[13px] font-semibold text-destructive">{error}</p>}
      <div className="flex gap-2">
        <button onClick={onCancel} className="flex-1 rounded-full bg-muted py-3 text-sm font-semibold text-foreground">Cancel</button>
        <button onClick={() => void submit()} disabled={busy} className="flex-[2] rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">Save chit fund</button>
      </div>
    </div>
  );
}

function ChitDetail({ chit, onBack, onDelete, onPay, onWin }: {
  chit: Chit; onBack: () => void; onDelete: () => Promise<void>;
  onPay: (e: { month: number; paid: number; dividend?: number; date: string }) => Promise<string | null>;
  onWin: (amount: number, date: string, month: number) => Promise<void>;
}) {
  const s = summarizeChit(chit);
  const month = s.nextMonth;
  const [paid, setPaid] = useState(String(chit.instalment)); const [discount, setDiscount] = useState("");
  const [date, setDate] = useState(localISO()); const [payError, setPayError] = useState("");
  const [prize, setPrize] = useState(""); const [prizeDate, setPrizeDate] = useState(localISO()); const [prizeError, setPrizeError] = useState("");
  const [potOpen, setPotOpen] = useState(false); const [confirmDelete, setConfirmDelete] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => { setPaid(String(chit.instalment)); setDiscount(""); setPayError(""); setDate(localISO()); }, [chit.id, chit.entries.length, chit.instalment]);

  const pay = async () => {
    if (busy || month === null) return;
    setBusy(true);
    try { setPayError((await onPay({ month, paid: Number(paid), dividend: Number(discount) || undefined, date })) ?? ""); }
    finally { setBusy(false); }
  };
  const win = async () => {
    if (busy) return;
    if (!(Number(prize) > 0)) return setPrizeError("Enter the amount you received");
    setBusy(true);
    try { await onWin(Number(prize), prizeDate, month ?? chit.tenure); setPotOpen(false); }
    finally { setBusy(false); }
  };

  const facts: Array<[string, string]> = [
    ["Paid in so far", inr(s.paidTotal)],
    ["Months paid", `${s.monthsPaid} of ${chit.tenure}`],
    ["Still to pay", `${inr(s.nominalLeft)}${s.monthsLeft ? ` over ${s.monthsLeft} ${s.monthsLeft === 1 ? "month" : "months"}` : ""}`],
    ...(s.dividendTotal > 0 ? [["Discounts received", inr(s.dividendTotal)] as [string, string]] : []),
    ...(chit.won ? [["Pot received", `${inr(chit.won.amount)} on ${shortDate(chit.won.date)}`] as [string, string]] : []),
  ];

  return (
    <>
      <Header title={chit.name} subtitle={`${inr(chit.instalment)} a month · ${chit.tenure} months${chit.organiser ? ` · ${chit.organiser}` : ""}`} showBack onBack={onBack} right={<div className="size-8" />} />
      <Screen>
        <div className="px-5 pt-2 space-y-5">
          <dl className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
            {facts.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3 px-4 py-3 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-semibold text-foreground" style={{ fontVariantNumeric: "tabular-nums" }}>{v}</dd></div>
            ))}
          </dl>

          {chit.won && s.nominalLeft > 0 && (
            <p className="rounded-2xl bg-warning/15 px-4 py-3 text-[13px] leading-relaxed text-foreground">You've taken the pot, so the {inr(s.nominalLeft)} left is money you owe. Net worth counts it that way until you finish paying. Add the pot to the account you kept it in (Net worth → Add) so it is counted as yours.</p>
          )}

          {month !== null && !chit.closed ? (
            <section className="rounded-2xl border border-border bg-card p-4 space-y-4">
              <div>
                <h2 className="text-[15px] font-semibold text-foreground" style={{ lineHeight: 1.3 }}>Record month {month} of {chit.tenure}</h2>
                <p className="text-xs text-muted-foreground">Due {shortDate(chitDueDate(chit, month))}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Labelled label="Amount you paid (₹)"><input className={field} type="number" inputMode="decimal" min="0" value={paid} onChange={(e) => { setPaid(e.target.value); setPayError(""); }} /></Labelled>
                <Labelled label="Date paid"><input className={field} type="date" value={date} max={localISO()} onChange={(e) => setDate(e.target.value || localISO())} /></Labelled>
              </div>
              <Labelled label="Discount this month (₹, optional)" hint="If your instalment was reduced because someone took the pot early, note the saving here. It is only a note; the amount you paid is what counts.">
                <input className={field} type="number" inputMode="decimal" min="0" placeholder="0" value={discount} onChange={(e) => { setDiscount(e.target.value); setPayError(""); }} />
              </Labelled>
              {payError && <p role="alert" className="text-[13px] font-semibold text-destructive">{payError}</p>}
              <button onClick={() => void pay()} disabled={busy} className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">Record payment</button>
              <p className="text-xs text-muted-foreground">Also added to Activity under Chit Fund.</p>
            </section>
          ) : (
            <p className="rounded-2xl border border-border bg-card px-4 py-3 text-[13px] text-muted-foreground">{chit.closed ? "This chit fund is closed." : "All instalments are paid. This chit fund is finished."}</p>
          )}

          {/* The pot can be recorded any time before it is, including after the last instalment. */}
          {!chit.won && !chit.closed && (
            <section className="overflow-hidden rounded-2xl border border-border bg-card">
              <button onClick={() => setPotOpen((v) => !v)} aria-expanded={potOpen} className="flex min-h-12 w-full items-center justify-between px-4 text-[13px] font-semibold text-foreground active:bg-muted transition-colors">
                I've received the pot
                <ChevronDown className={`size-4 text-muted-foreground transition-transform duration-150 ${potOpen ? "rotate-180" : ""}`} aria-hidden />
              </button>
              {potOpen && (
                <div className="border-t border-border p-4 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <Labelled label="Amount received (₹)"><input className={field} type="number" inputMode="decimal" min="0" placeholder="90000" value={prize} onChange={(e) => { setPrize(e.target.value); setPrizeError(""); }} /></Labelled>
                    <Labelled label="Date received"><input className={field} type="date" value={prizeDate} max={localISO()} onChange={(e) => setPrizeDate(e.target.value || localISO())} /></Labelled>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">This is not counted as income. It is the group's pooled money, and you keep paying the remaining instalments.</p>
                  {prizeError && <p role="alert" className="text-[13px] font-semibold text-destructive">{prizeError}</p>}
                  <button onClick={() => void win()} disabled={busy} className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">Record pot</button>
                </div>
              )}
            </section>
          )}

          {chit.entries.length > 0 && (
            <section>
              <h2 className="mb-2 text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>Payments made</h2>
              <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
                {[...chit.entries].sort((a, b) => b.month - a.month).map((e) => (
                  <div key={e.month} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="min-w-0 text-foreground">Month {e.month} <span className="text-xs text-muted-foreground">· {shortDate(e.date)}{e.dividend ? ` · discount ${inr(e.dividend)}` : ""}</span></span>
                    <span className="shrink-0 font-semibold text-foreground" style={{ fontVariantNumeric: "tabular-nums" }}>{inr(e.paid)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {confirmDelete ? (
            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <p className="text-[13px] text-foreground">Delete {chit.name}? Payments already added to Activity stay there.</p>
              <div className="flex gap-2">
                <button onClick={() => setConfirmDelete(false)} className="flex-1 rounded-full bg-muted py-2.5 text-xs font-semibold text-foreground">Keep</button>
                <button onClick={() => void onDelete()} className="flex-1 rounded-full bg-destructive py-2.5 text-xs font-semibold text-destructive-foreground">Delete chit fund</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="text-xs font-semibold text-destructive underline underline-offset-2">Delete this chit fund</button>
          )}
        </div>
      </Screen>
    </>
  );
}
