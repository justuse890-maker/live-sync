import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Header, Screen } from "../Shell";
import { useStore } from "../../store";
import { buildObligations, daysUntil } from "../../lib/obligations";
import { inr, type ScreenId } from "../types";

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function BillsCalendar({ onBack, go }: { onBack: () => void; go: (id: ScreenId) => void }) {
  const store = useStore();
  const navigate = useNavigate();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(() => key(new Date()));
  const obligations = useMemo(() => buildObligations(store as any, 3660, 3660), [store.notes, store.structuredLoans, store.subscriptions, store.creditCards, store.insurance, store.householdReminders, store.societyNotices, store.loans, store.chits]);
  const paid = useMemo(() => store.notes.flatMap(n => (n.paidCycles || []).map(date => ({ id: `${n.id}:${date}`, date, title: n.title || "Bill", noteId: n.id }))), [store.notes]);
  const entries = useMemo(() => store.allTransactions.filter(t => !t.isTransfer && t.date?.slice(0, 10) === selected), [store.allTransactions, selected]);
  const onDay = obligations.filter(o => key(o.dueAt) === selected);
  const paidDay = paid.filter(p => p.date.slice(0, 10) === selected);
  const start = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const move = (amount: number) => { const next = new Date(month.getFullYear(), month.getMonth() + amount, 1); setMonth(next); setSelected(key(next)); };
  return <><Header title="Bills & calendar" subtitle="Payments and reminders" showBack onBack={onBack} /><Screen><div className="space-y-4 px-5 pb-10 pt-4">
    <div className="rounded-3xl border bg-card p-4">
      <div className="flex items-center justify-between"><button aria-label="Previous month" onClick={() => move(-1)} className="p-2"><ChevronLeft /></button><h2 className="font-bold">{month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2><button aria-label="Next month" onClick={() => move(1)} className="p-2"><ChevronRight /></button></div>
      <div className="grid grid-cols-7 text-center text-xs text-muted-foreground">{["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="py-2">{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-y-1">{Array.from({length: start}, (_, i) => <span key={`blank${i}`} />)}{Array.from({length}, (_, i) => {
        const day = new Date(month.getFullYear(), month.getMonth(), i + 1); const dayKey = key(day);
        const due = obligations.filter(o => key(o.dueAt) === dayKey); const hasPaid = paid.some(p => p.date.slice(0,10) === dayKey); const hasTransaction = store.allTransactions.some(t => !t.isTransfer && t.date?.slice(0, 10) === dayKey);
        return <button key={dayKey} aria-label={`${day.toDateString()}, ${due.length} reminders${hasPaid ? ", paid bill" : ""}`} aria-pressed={selected === dayKey} onClick={() => setSelected(dayKey)} className={`mx-auto flex h-11 w-10 flex-col items-center justify-center rounded-xl text-sm ${selected === dayKey ? "bg-primary text-white" : "hover:bg-muted"}`}><span>{i + 1}</span><span className="flex h-2 gap-1">{due.length > 0 && <span className={`mt-1 size-1.5 rounded-full ${due.some(o => daysUntil(o.dueAt) < 0) ? "bg-rose-500" : "bg-amber-500"}`} />}{hasPaid && <span className="mt-1 size-1.5 rounded-full bg-emerald-500" />}{hasTransaction && <span className="mt-1 size-1.5 rounded-full bg-blue-500" />}</span></button>;
      })}</div>
      <p className="mt-3 text-xs text-muted-foreground">🟠 Upcoming · 🔴 Overdue · 🟢 Paid bill · 🔵 Transaction</p>
    </div>
    <button onClick={() => navigate("/notes?new=bill")} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary p-3 font-semibold text-white"><Plus className="size-4" /> Add a bill</button>
    <section className="rounded-3xl border bg-card p-4"><h2 className="font-bold">{new Date(`${selected}T12:00:00`).toLocaleDateString("en-IN", {day:"numeric", month:"long", year:"numeric"})}</h2><p className="mt-1 text-xs text-muted-foreground">{onDay.length} due or reminders · {paidDay.length} paid bills · {entries.length} recorded transactions</p>
    {onDay.map(o => <button key={o.id} onClick={() => o.noteId ? navigate(`/notes?note=${encodeURIComponent(o.noteId)}`) : go(o.screen)} className="flex w-full items-center justify-between gap-3 border-b py-3 text-left text-sm"><span><b>{o.title}</b><span className="block text-xs text-muted-foreground">{daysUntil(o.dueAt) < 0 ? "Overdue" : "Upcoming"} · {o.source}</span></span><span>{o.amount != null ? inr(o.amount) : "Open"}</span></button>)}
    {paidDay.map(p => <button key={p.id} onClick={() => navigate(`/notes?note=${encodeURIComponent(p.noteId)}`)} className="block w-full border-b py-3 text-left text-sm"><b>{p.title}</b><span className="block text-xs text-emerald-700">Paid · shown on original due date</span></button>)}
    {entries.map(t => <div key={t.id} className="flex justify-between gap-3 border-b py-3 text-sm"><span>{t.title}<span className="block text-xs text-muted-foreground">Recorded {t.type}</span></span><span>{inr(Math.abs(t.amount))}</span></div>)}
    {!onDay.length && !paidDay.length && !entries.length && <p className="py-4 text-sm text-muted-foreground">Nothing recorded for this date.</p>}</section>
    <p className="text-xs text-muted-foreground">Shows the next known due date for each account or reminder. Future cycles appear after the current one is completed.</p>
  </div></Screen></>;
}
