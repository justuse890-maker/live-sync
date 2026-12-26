import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ChevronRight, Plus, X } from "lucide-react";
import { Header, Screen } from "../Shell";
import { useSplit } from "../../lib/useSplit";
import { ME, balances, myPosition, splitInr } from "../../lib/splitMath";
import { tap } from "../../lib/feedback";

const field = "w-full rounded-xl border border-border bg-card px-3.5 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground";
const newId = () => { try { return crypto.randomUUID(); } catch { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; } };

/** Split with friends: every group, and what you are owed or owe in each. */
export function Split() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { ready, groups, entries, saveGroup } = useSplit();
  const position = useMemo(() => myPosition(groups, entries), [groups, entries]);

  // Arriving from Quick add with an amount to split: keep it while a group is picked or made.
  const carry = params.get("amount") ? `?amount=${encodeURIComponent(params.get("amount")!)}&title=${encodeURIComponent(params.get("title") ?? "")}` : "";

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [person, setPerson] = useState("");
  const [people, setPeople] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const addPerson = () => {
    const p = person.trim();
    if (!p) return;
    if (p.toLowerCase() === "you" || people.some((x) => x.toLowerCase() === p.toLowerCase())) { setError(`${p} is already in the group`); return; }
    setPeople([...people, p]); setPerson(""); setError("");
  };

  const create = async () => {
    if (saving) return;
    const pending = person.trim();
    const all = pending && !people.some((x) => x.toLowerCase() === pending.toLowerCase()) && pending.toLowerCase() !== "you" ? [...people, pending] : people;
    if (!name.trim()) { setError("Give the group a name"); return; }
    if (all.length === 0) { setError("Add at least one other person"); return; }
    setSaving(true);
    try {
      const saved = await saveGroup({ name: name.trim(), members: [{ id: ME, name: "You" }, ...all.map((n) => ({ id: newId(), name: n }))], createdAt: new Date().toISOString() });
      navigate(`/split/${saved.id}${carry}`);
    } catch {
      setError("Could not create the group. Try again."); setSaving(false);
    }
  };

  const form = (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-muted-foreground">Group name</span>
        <input value={name} onChange={(e) => { setName(e.target.value); setError(""); }} placeholder="Goa trip" className={field} />
      </label>
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">People</span>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-muted px-3 py-1.5 text-[13px] font-semibold text-foreground">You</span>
          {people.map((p) => (
            <span key={p} className="flex items-center gap-1 rounded-full bg-muted py-1.5 pl-3 pr-1.5 text-[13px] font-semibold text-foreground">
              {p}
              <button type="button" onClick={() => setPeople(people.filter((x) => x !== p))} aria-label={`Remove ${p}`} className="flex size-6 items-center justify-center rounded-full text-muted-foreground"><X className="size-3.5" /></button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={person} onChange={(e) => { setPerson(e.target.value); setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addPerson(); } }} placeholder="Aarav" aria-label="Person's name" className={field} />
          <button type="button" onClick={addPerson} className="shrink-0 rounded-full bg-muted px-4 text-[13px] font-semibold text-foreground">Add</button>
        </div>
        <p className="text-xs text-muted-foreground">They don't need the app. You keep the record and share a summary.</p>
      </div>
      {error && <p role="alert" className="text-[13px] font-semibold text-destructive">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => { setCreating(false); setError(""); }} className="flex-1 rounded-full bg-muted py-3 text-sm font-semibold text-foreground">Cancel</button>
        <button type="button" onClick={() => void create()} disabled={saving} className="flex-[2] rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">Create group</button>
      </div>
    </div>
  );

  return (
    <>
      <Header title="Split" />
      <Screen>
        <div className="px-5 pt-2 space-y-4">
          {carry && (
            <p className="rounded-2xl bg-muted px-4 py-3 text-[13px] text-foreground">Splitting <span className="font-semibold">{splitInr(Number(params.get("amount")) || 0)}</span>. Pick a group or make a new one.</p>
          )}

          {!ready ? (
            <div className="h-28 rounded-2xl ls-skeleton" />
          ) : groups.length === 0 && !creating ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
              <h2 className="text-base font-semibold text-foreground" style={{ lineHeight: 1.3 }}>Split a bill with friends</h2>
              <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-muted-foreground">Track who paid and who owes what for a trip, a flat or a dinner. Your friends don't need the app.</p>
              <button onClick={() => { tap(); setCreating(true); }} className="mt-4 rounded-full bg-primary px-5 py-2.5 text-[13px] font-semibold text-primary-foreground active:scale-95 transition-transform">New group</button>
            </div>
          ) : (
            <>
              {groups.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-border bg-card p-4">
                    <div className="text-xs text-muted-foreground">You're owed</div>
                    <div className="mt-0.5 text-xl font-bold text-foreground" style={{ fontVariantNumeric: "tabular-nums" }}>{splitInr(position.owed)}</div>
                  </div>
                  <div className="rounded-2xl border border-border bg-card p-4">
                    <div className="text-xs text-muted-foreground">You owe</div>
                    <div className={`mt-0.5 text-xl font-bold ${position.owe > 0 ? "text-destructive" : "text-foreground"}`} style={{ fontVariantNumeric: "tabular-nums" }}>{splitInr(position.owe)}</div>
                  </div>
                </div>
              )}

              {groups.length > 0 && (
                <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
                  {groups.map((g) => {
                    const mine = balances(g, entries)[ME] ?? 0;
                    return (
                      <button key={g.id} onClick={() => { tap(); navigate(`/split/${g.id}${carry}`); }} className="flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-muted transition-colors">
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] font-semibold text-foreground">{g.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{g.members.map((m) => m.name).join(", ")}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-right">
                          <span className="text-xs">
                            {mine === 0 ? <span className="text-muted-foreground">Settled</span> : (
                              <>
                                <span className="block text-muted-foreground">{mine > 0 ? "you're owed" : "you owe"}</span>
                                <span className={`block text-sm font-semibold ${mine > 0 ? "text-foreground" : "text-destructive"}`} style={{ fontVariantNumeric: "tabular-nums" }}>{splitInr(mine)}</span>
                              </>
                            )}
                          </span>
                          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {creating ? form : (
                <button onClick={() => { tap(); setCreating(true); }} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border py-4 text-sm font-semibold text-foreground active:scale-[0.99] transition-transform">
                  <Plus className="size-4" aria-hidden /> New group
                </button>
              )}
            </>
          )}
        </div>
      </Screen>
    </>
  );
}
