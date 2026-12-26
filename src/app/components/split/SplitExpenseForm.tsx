import { useMemo, useState } from "react";
import { ME, shareEqually, splitInr, validateEntry, type SplitEntry, type SplitGroup } from "../../lib/splitMath";
import { todayISO } from "../../lib/dateUtils";

const field = "w-full rounded-xl border border-border bg-card px-3.5 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground";
const chip = (on: boolean) => `rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors ${on ? "bg-primary text-primary-foreground" : "bg-card border border-border text-foreground"}`;

/** Add one shared expense: what, how much, who paid, and how it is shared. */
export function SplitExpenseForm({ group, categories, initialTitle = "", initialAmount = "", onSave, onCancel }: {
  group: SplitGroup;
  categories: string[];
  initialTitle?: string;
  initialAmount?: string;
  onSave: (entry: Omit<SplitEntry, "id">, activity: { add: boolean; category: string; myShare: number }) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [amount, setAmount] = useState(initialAmount);
  const [date, setDate] = useState(todayISO());
  const [paidBy, setPaidBy] = useState(ME);
  const [mode, setMode] = useState<"equal" | "amounts">("equal");
  const [included, setIncluded] = useState<string[]>(group.members.map((m) => m.id));
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [addToActivity, setAddToActivity] = useState(true);
  const [category, setCategory] = useState(categories.includes("Food") ? "Food" : categories[0] ?? "Other");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const total = Number(amount) || 0;
  const shares = useMemo(
    () => mode === "equal"
      ? shareEqually(total, group.members.map((m) => m.id).filter((id) => included.includes(id)), paidBy)
      : group.members.map((m) => ({ memberId: m.id, amount: Number(custom[m.id]) || 0 })).filter((s) => s.amount > 0),
    [mode, total, group.members, included, paidBy, custom],
  );
  const assigned = shares.reduce((s, x) => s + x.amount, 0);
  const left = Math.round((total - assigned) * 100) / 100;
  const myShare = shares.find((s) => s.memberId === ME)?.amount ?? 0;
  const nameOf = (id: string) => (id === ME ? "You" : group.members.find((m) => m.id === id)?.name ?? "Someone");

  const submit = async () => {
    if (saving) return;
    const entry: Omit<SplitEntry, "id"> = { groupId: group.id, kind: "expense", title: title.trim(), amount: total, paidBy, shares, date };
    const problem = validateEntry(entry, group);
    if (problem) { setError(problem); return; }
    setSaving(true);
    try {
      await onSave(entry, { add: addToActivity && myShare > 0, category, myShare });
    } catch {
      setError("Could not save this. Try again.");
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-muted-foreground">What was it for</span>
        <input value={title} onChange={(e) => { setTitle(e.target.value); setError(""); }} placeholder="Dinner at Fisherman's Wharf" className={field} />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">Amount (₹)</span>
          <input type="number" inputMode="decimal" min="0" value={amount} onChange={(e) => { setAmount(e.target.value); setError(""); }} placeholder="3600" className={field} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">Date</span>
          <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value || todayISO())} className={field} />
        </label>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-medium text-muted-foreground">Paid by</div>
        <div className="flex flex-wrap gap-2">
          {group.members.map((m) => (
            <button key={m.id} type="button" aria-pressed={paidBy === m.id} onClick={() => { setPaidBy(m.id); setError(""); }} className={chip(paidBy === m.id)}>{nameOf(m.id)}</button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">Shared</span>
          <div className="flex rounded-full bg-muted p-0.5">
            {(["equal", "amounts"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setError(""); }} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${mode === m ? "bg-card text-foreground" : "text-muted-foreground"}`}>
                {m === "equal" ? "Equally" : "By amounts"}
              </button>
            ))}
          </div>
        </div>

        {mode === "equal" ? (
          <>
            <div className="flex flex-wrap gap-2">
              {group.members.map((m) => {
                const on = included.includes(m.id);
                return (
                  <button key={m.id} type="button" aria-pressed={on} onClick={() => { setIncluded(on ? included.filter((id) => id !== m.id) : [...included, m.id]); setError(""); }} className={chip(on)}>{nameOf(m.id)}</button>
                );
              })}
            </div>
            {shares.length > 0 && <p className="text-xs text-muted-foreground">{splitInr(Math.min(...shares.map((s) => s.amount)))} each, between {shares.length} {shares.length === 1 ? "person" : "people"}</p>}
          </>
        ) : (
          <>
            <div className="space-y-2">
              {group.members.map((m) => (
                <label key={m.id} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">{nameOf(m.id)}</span>
                  <input type="number" inputMode="decimal" min="0" value={custom[m.id] ?? ""} onChange={(e) => { setCustom({ ...custom, [m.id]: e.target.value }); setError(""); }} placeholder="0" aria-label={`${nameOf(m.id)}'s share`} className={`${field} w-32 py-2.5 text-right`} />
                </label>
              ))}
            </div>
            {total > 0 && <p className={`text-xs ${left === 0 ? "text-muted-foreground" : "font-semibold text-destructive"}`}>{left === 0 ? "Adds up to the total" : left > 0 ? `${splitInr(left)} left to assign` : `${splitInr(-left)} over the total`}</p>}
          </>
        )}
      </div>

      {myShare > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={addToActivity} onChange={(e) => setAddToActivity(e.target.checked)} className="mt-0.5 size-4 accent-[var(--primary)]" />
            <span className="text-sm text-foreground">
              Add my share ({splitInr(myShare)}) to Activity
              <span className="block text-xs text-muted-foreground">Only your share counts as your spending, whoever paid.</span>
            </span>
          </label>
          {addToActivity && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">Category</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={field}>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          )}
        </div>
      )}

      {error && <p role="alert" className="text-[13px] font-semibold text-destructive">{error}</p>}

      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="flex-1 rounded-full bg-muted py-3 text-sm font-semibold text-foreground">Cancel</button>
        <button type="button" onClick={() => void submit()} disabled={saving} className="flex-[2] rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">Save expense</button>
      </div>
    </div>
  );
}
