import { useMemo, useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { useStore, type Investment, type Sip } from "../../store";
import { Header, Screen } from "../Shell";
import { inr } from "../types";
import { holdingValue, investMix, monthlySipTotal, nextSipDate, sipFutureRange, valueCheck } from "../../lib/investSummary";
import { todayISO } from "../../lib/dateUtils";
import { notify } from "../../lib/notify";

const TYPES: Array<{ id: Investment["type"]; label: string; hint: string }> = [
  { id: "mutual_fund", label: "Mutual fund", hint: "Market-linked: the value goes up and down with the market." },
  { id: "stocks", label: "Shares", hint: "Market-linked: the value goes up and down every day." },
  { id: "elss", label: "Tax-saving fund (ELSS)", hint: "A mutual fund with a 3-year lock-in. Saves tax under 80C only if you file under the old tax regime. Market-linked." },
  { id: "fixed_deposit", label: "Fixed deposit (FD)", hint: "Fixed return: a set interest rate for a set time." },
  { id: "ppf", label: "PPF", hint: "Fixed return set by the government, 15-year lock-in, tax-free." },
  { id: "nps", label: "NPS (pension)", hint: "Retirement savings, partly in shares, so it can rise or fall. Mostly locked until 60." },
  { id: "other", label: "Something else", hint: "Bonds, gold funds, anything not listed." },
];
const typeLabel = (t: string) => TYPES.find((x) => x.id === t)?.label ?? "Other";
const field = "w-full rounded-xl border border-border bg-card px-3.5 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground";
const shortDate = (ymd: string) => new Date(`${String(ymd).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const daysSince = (iso?: string) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000) : null);

function Labelled({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="block text-xs leading-relaxed text-muted-foreground">{hint}</span>}
    </label>
  );
}

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-h-12 w-full items-center justify-between px-4 text-[13px] font-semibold text-foreground active:bg-muted transition-colors">
        {title}
        <ChevronDown className={`size-4 text-muted-foreground transition-transform duration-150 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && <div className="border-t border-border p-4 text-[13px] leading-relaxed text-foreground">{children}</div>}
    </div>
  );
}

/** Investments: what you already own (holdings) and what you put in every month (SIPs), in one place. */
export function Investments({ onBack, focus }: { onBack: () => void; focus?: "sip" }) {
  const { investments, sips, addInvestment, updateInvestment, removeInvestment, addSip, removeSip } = useStore();
  const [adding, setAdding] = useState<null | "holding" | "sip">(focus === "sip" && sips.length === 0 ? "sip" : null);
  const mix = useMemo(() => investMix(investments), [investments]);
  const sipMonthly = useMemo(() => monthlySipTotal(sips), [sips]);
  const estimate = useMemo(() => sipFutureRange(sipMonthly, 10), [sipMonthly]);
  const empty = investments.length === 0 && sips.length === 0;

  return (
    <>
      <Header title="Investments" showBack onBack={onBack} right={<div className="size-8" />} />
      <Screen>
        <div className="px-5 pt-2 space-y-5">
          {investments.length > 0 && (
            <div>
              <div className="text-[13px] text-muted-foreground">Worth now</div>
              <div className="mt-0.5 font-bold leading-none text-foreground" style={{ fontSize: 40, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{inr(mix.total)}</div>
              <div className="mt-2 text-xs text-muted-foreground">
                You put in {inr(mix.invested)}
                {mix.gainPct !== null && <> · <span className={mix.gain < 0 ? "font-semibold text-destructive" : "font-semibold text-foreground"}>{mix.gain < 0 ? "−" : "+"}{inr(Math.abs(mix.gain))} ({mix.gain < 0 ? "" : "+"}{mix.gainPct}%)</span> so far</>}
              </div>
            </div>
          )}

          {investments.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div className="text-sm font-semibold text-foreground">How your money is spread</div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                <div className="h-full bg-foreground" style={{ width: `${mix.marketPct}%` }} />
                <div className="h-full bg-brand" style={{ width: `${mix.fixedPct}%` }} />
                <div className="h-full bg-warning" style={{ width: `${mix.otherPct}%` }} />
              </div>
              <div className="space-y-1.5 text-[13px]">
                <div className="flex justify-between gap-3"><span><span className="mr-1.5 inline-block size-2 rounded-full bg-foreground" aria-hidden />Can go up or down (market-linked)</span><span className="font-semibold">{mix.marketPct}% · {inr(mix.marketLinked)}</span></div>
                <div className="flex justify-between gap-3"><span><span className="mr-1.5 inline-block size-2 rounded-full bg-brand" aria-hidden />Fixed or steady return</span><span className="font-semibold">{mix.fixedPct}% · {inr(mix.fixed)}</span></div>
                {mix.other > 0 && <div className="flex justify-between gap-3"><span><span className="mr-1.5 inline-block size-2 rounded-full bg-warning" aria-hidden />Other</span><span className="font-semibold">{mix.otherPct}% · {inr(mix.other)}</span></div>}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {mix.marketPct >= 80 ? "Most of your money moves with the market. A fall of 20–30% in a bad year is normal, so keep money you need within 3 years in fixed-return options."
                  : mix.marketPct <= 20 && mix.total > 0 ? "Most of your money is in fixed-return options. It's steady, but may grow slower than prices rise over many years."
                  : "A mix of market-linked and fixed-return money. Keep money you need soon on the fixed side."}
              </p>
            </section>
          )}

          {empty && !adding && (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
              <h2 className="text-base font-semibold text-foreground" style={{ lineHeight: 1.3 }}>Track your investments</h2>
              <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-muted-foreground">Add what you already own and any SIPs you pay every month. You'll see what it's worth and how it's spread.</p>
            </div>
          )}

          {adding === "holding" ? (
            <HoldingForm onCancel={() => setAdding(null)} onSave={async (h) => { await addInvestment(h); notify.success("Investment added"); setAdding(null); }} />
          ) : adding === "sip" ? (
            <SipForm onCancel={() => setAdding(null)} onSave={async (s) => { await addSip(s); notify.success("SIP added"); setAdding(null); }} />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setAdding("holding")} className="flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border py-4 text-[13px] font-semibold text-foreground active:scale-[0.99] transition-transform"><Plus className="size-4" aria-hidden /> Something I own</button>
              <button onClick={() => setAdding("sip")} className="flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border py-4 text-[13px] font-semibold text-foreground active:scale-[0.99] transition-transform"><Plus className="size-4" aria-hidden /> A monthly SIP</button>
            </div>
          )}

          {investments.length > 0 && (
            <section>
              <h2 className="mb-2 text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>What you own</h2>
              <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
                {investments.map((i) => <HoldingRow key={i.id} item={i} onUpdate={updateInvestment} onRemove={() => removeInvestment(i.id)} />)}
              </div>
            </section>
          )}

          {sips.length > 0 && (
            <section>
              <h2 className="mb-2 text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>Monthly SIPs · {inr(sipMonthly)} a month</h2>
              <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
                {sips.map((s) => <SipRow key={s.id} sip={s} onRemove={() => removeSip(s.id)} />)}
              </div>
              <p className="mt-2 px-1 text-xs leading-relaxed text-muted-foreground">An SIP is money you invest automatically every month. Add the fund it buys under "What you own" too, and update its value now and then.</p>
            </section>
          )}

          {estimate && (
            <Fold title="If you keep your SIPs going for 10 years">
              <p>You would put in <b>{inr(estimate.paidIn)}</b>. At {estimate.lowRate}–{estimate.highRate}% a year it could grow to about <b>{inr(estimate.low)}–{inr(estimate.high)}</b>.</p>
              <p className="mt-2 text-xs text-muted-foreground">An estimate, not a promise. Markets have bad years, and returns can be lower than this range.</p>
            </Fold>
          )}

          <Fold title="What these words mean">
            <ul className="space-y-1.5 text-muted-foreground">
              <li><b className="text-foreground">Put in</b>: the money you paid in, in total.</li>
              <li><b className="text-foreground">Worth now</b>: the value you last entered. LiveSync doesn't fetch prices, so update it from your fund or broker app.</li>
              <li><b className="text-foreground">Market-linked</b>: mutual funds, shares and NPS. Higher growth over many years, but can fall in the short term.</li>
              <li><b className="text-foreground">Fixed return</b>: FDs and PPF. Steady and predictable, usually lower growth.</li>
            </ul>
          </Fold>
        </div>
      </Screen>
    </>
  );
}

function HoldingRow({ item, onUpdate, onRemove }: { item: Investment; onUpdate: (i: Investment) => Promise<void>; onRemove: () => Promise<void> | void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [confirm, setConfirm] = useState(false);
  const worth = holdingValue(item);
  const gain = worth - (Number(item.investedAmount) || 0);
  const gainPct = item.investedAmount > 0 ? Math.round((gain / item.investedAmount) * 1000) / 10 : null;
  const check = valueCheck(item.investedAmount, item.currentValue);
  const age = daysSince((item as any).updatedAt);
  const save = async () => {
    const v = Number(value);
    if (!(v >= 0) || value.trim() === "") return;
    await onUpdate({ ...item, currentValue: v });
    setEditing(false); setValue("");
  };
  return (
    <div className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-foreground">{item.name}</div>
          <div className="truncate text-xs text-muted-foreground">{typeLabel(item.type)} · put in {inr(item.investedAmount)}</div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-sm font-semibold text-foreground" style={{ fontVariantNumeric: "tabular-nums" }}>{inr(worth)}</div>
          {gainPct !== null && <div className={`text-xs ${gain < 0 ? "text-destructive" : "text-muted-foreground"}`}>{gain < 0 ? "−" : "+"}{inr(Math.abs(gain))} ({gain < 0 ? "" : "+"}{gainPct}%)</div>}
        </div>
      </div>
      {check && <p className="mt-1.5 text-xs font-semibold text-destructive">{check}</p>}
      {age !== null && age > 90 && <p className="mt-1.5 text-xs text-muted-foreground">Value last updated {Math.floor(age / 30)} months ago.</p>}
      {editing ? (
        <div className="mt-2 flex gap-2">
          <input type="number" inputMode="decimal" min="0" autoFocus value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void save(); }} placeholder="Value today" aria-label={`Value of ${item.name} today`} className={`${field} py-2.5`} />
          <button onClick={() => void save()} className="shrink-0 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground">Save</button>
          <button onClick={() => { setEditing(false); setValue(""); }} className="shrink-0 rounded-full bg-muted px-3 text-xs font-semibold text-foreground">Cancel</button>
        </div>
      ) : confirm ? (
        <div className="mt-2 flex items-center gap-2">
          <span className="flex-1 text-xs text-muted-foreground">Remove {item.name}?</span>
          <button onClick={() => setConfirm(false)} className="rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-foreground">Keep</button>
          <button onClick={() => void onRemove()} className="rounded-full bg-destructive px-3.5 py-2 text-xs font-semibold text-destructive-foreground">Remove</button>
        </div>
      ) : (
        <div className="mt-2 flex gap-2">
          <button onClick={() => { setValue(String(worth)); setEditing(true); }} className="rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-foreground">Update value</button>
          <button onClick={() => setConfirm(true)} aria-label={`Remove ${item.name}`} className="flex size-9 items-center justify-center rounded-full text-muted-foreground active:bg-muted"><Trash2 className="size-4" /></button>
        </div>
      )}
    </div>
  );
}

function SipRow({ sip, onRemove }: { sip: Sip; onRemove: () => Promise<void> | void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-foreground">{sip.fundName}</div>
          <div className="truncate text-xs text-muted-foreground">Next on {shortDate(nextSipDate(sip))} · since {shortDate(sip.startDate)}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="text-right text-sm font-semibold text-foreground" style={{ fontVariantNumeric: "tabular-nums" }}>{inr(sip.amount)}<span className="block text-xs font-normal text-muted-foreground">{sip.frequency === "quarterly" ? "every 3 months" : "a month"}</span></span>
          <button onClick={() => setConfirm((v) => !v)} aria-label={`Remove ${sip.fundName}`} className="flex size-9 items-center justify-center rounded-full text-muted-foreground active:bg-muted"><Trash2 className="size-4" /></button>
        </div>
      </div>
      {confirm && (
        <div className="mt-2 flex items-center gap-2">
          <span className="flex-1 text-xs text-muted-foreground">Stop tracking this SIP?</span>
          <button onClick={() => setConfirm(false)} className="rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-foreground">Keep</button>
          <button onClick={() => void onRemove()} className="rounded-full bg-destructive px-3.5 py-2 text-xs font-semibold text-destructive-foreground">Remove</button>
        </div>
      )}
    </div>
  );
}

function HoldingForm({ onCancel, onSave }: { onCancel: () => void; onSave: (h: Omit<Investment, "id">) => Promise<void> }) {
  const [name, setName] = useState(""); const [type, setType] = useState<Investment["type"]>("mutual_fund");
  const [invested, setInvested] = useState(""); const [current, setCurrent] = useState(""); const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const warn = valueCheck(Number(invested), Number(current));
  const submit = async () => {
    if (busy) return;
    if (!name.trim()) return setError("Give it a name");
    if (!(Number(invested) > 0)) return setError("Enter how much you put in");
    if (current.trim() !== "" && !(Number(current) >= 0)) return setError("Enter what it's worth today, or leave it blank");
    setBusy(true);
    try { await onSave({ name: name.trim(), type, investedAmount: Number(invested), currentValue: current.trim() === "" ? Number(invested) : Number(current), purchaseDate: date, notes: notes.trim() || undefined }); }
    catch { setError("Could not save this. Try again."); setBusy(false); }
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <div className="text-[15px] font-semibold text-foreground">Something you already own</div>
      <Labelled label="Name"><input className={field} placeholder="Parag Parikh Flexi Cap" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} /></Labelled>
      <Labelled label="Type" hint={TYPES.find((t) => t.id === type)?.hint}>
        <select className={field} value={type} onChange={(e) => setType(e.target.value as Investment["type"])}>
          {TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </Labelled>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="Total put in (₹)"><input className={field} type="number" inputMode="decimal" min="0" placeholder="50000" value={invested} onChange={(e) => { setInvested(e.target.value); setError(""); }} /></Labelled>
        <Labelled label="Worth today (₹)"><input className={field} type="number" inputMode="decimal" min="0" placeholder="Same if unsure" value={current} onChange={(e) => { setCurrent(e.target.value); setError(""); }} /></Labelled>
      </div>
      {warn && <p className="text-xs font-semibold text-destructive">{warn}</p>}
      <Labelled label="Started on"><input className={field} type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value || todayISO())} /></Labelled>
      <Labelled label="Note (optional)"><input className={field} placeholder="Folio or account number" value={notes} onChange={(e) => setNotes(e.target.value)} /></Labelled>
      {error && <p role="alert" className="text-[13px] font-semibold text-destructive">{error}</p>}
      <div className="flex gap-2">
        <button onClick={onCancel} className="flex-1 rounded-full bg-muted py-3 text-sm font-semibold text-foreground">Cancel</button>
        <button onClick={() => void submit()} disabled={busy} className="flex-[2] rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">Save</button>
      </div>
    </div>
  );
}

function SipForm({ onCancel, onSave }: { onCancel: () => void; onSave: (s: Omit<Sip, "id">) => Promise<void> }) {
  const [fund, setFund] = useState(""); const [amount, setAmount] = useState(""); const [frequency, setFrequency] = useState<Sip["frequency"]>("monthly");
  const [day, setDay] = useState("5"); const [start, setStart] = useState(todayISO()); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    const d = Number(day);
    if (!fund.trim()) return setError("Enter the fund name");
    if (!(Number(amount) > 0)) return setError("Enter the SIP amount");
    if (!Number.isInteger(d) || d < 1 || d > 28) return setError("Debit day must be between 1 and 28");
    setBusy(true);
    try { await onSave({ fundName: fund.trim(), amount: Number(amount), frequency, deductionDate: d, startDate: start }); }
    catch { setError("Could not save this. Try again."); setBusy(false); }
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <div className="text-[15px] font-semibold text-foreground">A monthly SIP</div>
      <Labelled label="Fund name"><input className={field} placeholder="Nifty 50 Index Fund" value={fund} onChange={(e) => { setFund(e.target.value); setError(""); }} /></Labelled>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="Amount (₹)"><input className={field} type="number" inputMode="decimal" min="0" placeholder="5000" value={amount} onChange={(e) => { setAmount(e.target.value); setError(""); }} /></Labelled>
        <Labelled label="How often">
          <select className={field} value={frequency} onChange={(e) => setFrequency(e.target.value as Sip["frequency"])}>
            <option value="monthly">Every month</option>
            <option value="quarterly">Every 3 months</option>
          </select>
        </Labelled>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="Debit day (1–28)"><input className={field} type="number" inputMode="numeric" min="1" max="28" value={day} onChange={(e) => { setDay(e.target.value); setError(""); }} /></Labelled>
        <Labelled label="Started on"><input className={field} type="date" value={start} onChange={(e) => setStart(e.target.value || todayISO())} /></Labelled>
      </div>
      {error && <p role="alert" className="text-[13px] font-semibold text-destructive">{error}</p>}
      <div className="flex gap-2">
        <button onClick={onCancel} className="flex-1 rounded-full bg-muted py-3 text-sm font-semibold text-foreground">Cancel</button>
        <button onClick={() => void submit()} disabled={busy} className="flex-[2] rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">Save SIP</button>
      </div>
    </div>
  );
}
