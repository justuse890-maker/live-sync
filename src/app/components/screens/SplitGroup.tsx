import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { ChevronDown, Plus, Share2, Trash2 } from "lucide-react";
import { Header, Screen } from "../Shell";
import { useStore } from "../../store";
import { useSplit } from "../../lib/useSplit";
import { ME, balances, settleUp, splitInr, splitSummaryText, type SplitEntry, type SplitGroup as Group } from "../../lib/splitMath";
import { SplitExpenseForm } from "../split/SplitExpenseForm";
import { shareText } from "../../lib/shareOut";
import { todayISO } from "../../lib/dateUtils";
import { api } from "../../lib/api";
import { notify } from "../../lib/notify";
import { tap } from "../../lib/feedback";

const field = "w-full rounded-xl border border-border bg-card px-3.5 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground";
const newId = () => { try { return crypto.randomUUID(); } catch { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; } };
const shortDate = (ymd: string) => new Date(`${String(ymd).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** One split group: what is owed, how to settle it, and every expense behind the numbers. */
export function SplitGroup() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [params, setParams] = useSearchParams();
  const { ready, groups, entries, saveGroup, saveEntry, removeEntry, removeGroup } = useSplit();
  const { categories, addTransaction, deleteTransaction, allTransactions } = useStore();

  const group = groups.find((g) => g.id === id);
  const mine = useMemo(() => entries.filter((e) => e.groupId === id).sort((a, b) => String(b.date).localeCompare(String(a.date))), [entries, id]);
  const net = useMemo(() => (group ? balances(group, entries) : {}), [group, entries]);
  const transfers = useMemo(() => settleUp(net), [net]);

  const prefill = params.get("amount");
  const [adding, setAdding] = useState(!!prefill);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [person, setPerson] = useState("");
  const [peopleError, setPeopleError] = useState("");
  const [confirmEntry, setConfirmEntry] = useState<string | null>(null);
  const [confirmGroup, setConfirmGroup] = useState(false);
  const [myName, setMyName] = useState("Me");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    api.session().then((s) => {
      const n = (s?.user?.user_metadata?.name as string | undefined)?.trim();
      if (n) setMyName(n.split(" ")[0]);
    }).catch(() => { /* the summary falls back to "Me" */ });
  }, []);

  const back = () => navigate("/split");

  if (ready && !group) {
    return (
      <>
        <Header title="Split" showBack onBack={back} right={<div className="size-8" />} />
        <Screen><p className="px-5 pt-6 text-sm text-muted-foreground">This group no longer exists.</p></Screen>
      </>
    );
  }
  if (!group) {
    return (<><Header title="Split" showBack onBack={back} right={<div className="size-8" />} /><Screen><div className="mx-5 mt-4 h-28 rounded-2xl ls-skeleton" /></Screen></>);
  }

  const nameOf = (mid: string) => (mid === ME ? "You" : group.members.find((m) => m.id === mid)?.name ?? "Someone");
  const myNet = net[ME] ?? 0;
  const linkedTx = (entryId: string) => allTransactions.find((t) => (t as any).splitEntryId === entryId);

  const saveExpense = async (entry: Omit<SplitEntry, "id">, activity: { add: boolean; category: string; myShare: number }) => {
    const saved = await saveEntry(entry);
    if (activity.add) {
      // Only my share is my spending. The link lets deleting the split entry offer to remove this too.
      await addTransaction({
        title: entry.title, category: activity.category, amount: -activity.myShare, type: "expense", date: entry.date,
        notes: `Split · ${group.name}`, source: "manual", splitEntryId: saved.id,
      } as any, { silent: true });
    }
    notify.success("Expense added", activity.add ? `${splitInr(activity.myShare)} added to Activity as your share` : undefined);
    setAdding(false);
    if (prefill) setParams({}, { replace: true });
  };

  const recordPayment = async (from: string, to: string, amount: number) => {
    if (paying) return; // a double tap must not record the payment twice
    tap();
    setPaying(true);
    try {
      await saveEntry({ groupId: group.id, kind: "settlement", title: "Payment", amount, paidBy: from, shares: [{ memberId: to, amount }], date: todayISO() });
      notify.success("Payment recorded", `${nameOf(from)} paid ${nameOf(to)} ${splitInr(amount)}`);
    } finally {
      setPaying(false);
    }
  };

  const deleteEntry = async (entryId: string, alsoActivity: boolean) => {
    const tx = linkedTx(entryId);
    await removeEntry(entryId);
    if (alsoActivity && tx) await deleteTransaction(tx.id);
    setConfirmEntry(null);
  };

  const addPerson = async () => {
    const p = person.trim();
    if (!p) return;
    if (p.toLowerCase() === "you" || group.members.some((m) => m.name.toLowerCase() === p.toLowerCase())) { setPeopleError(`${p} is already in the group`); return; }
    await saveGroup({ ...group, members: [...group.members, { id: newId(), name: p }] });
    setPerson(""); setPeopleError("");
  };

  const removePerson = async (mid: string) => {
    const used = mine.some((e) => e.paidBy === mid || e.shares.some((s) => s.memberId === mid));
    if ((net[mid] ?? 0) !== 0) { setPeopleError(`${nameOf(mid)} still has a balance of ${splitInr(net[mid])}. Settle it first.`); return; }
    if (used) { setPeopleError(`${nameOf(mid)} is part of expenses in this group, so they can't be removed.`); return; }
    await saveGroup({ ...group, members: group.members.filter((m) => m.id !== mid) });
    setPeopleError("");
  };

  const share = async () => {
    tap();
    const result = await shareText(group.name, splitSummaryText(group, entries, myName));
    if (result === "copied") notify.success("Summary copied", "Paste it into your group chat");
    else if (result === "failed") notify.error("Could not share the summary");
  };

  if (adding) {
    return (
      <>
        <Header title="Add expense" subtitle={group.name} showBack onBack={() => { setAdding(false); if (prefill) setParams({}, { replace: true }); }} right={<div className="size-8" />} />
        <Screen>
          <div className="px-5 pt-2">
            <SplitExpenseForm
              group={group as Group}
              categories={categories.filter((c) => c !== "Income")}
              initialTitle={params.get("title") ?? ""}
              initialAmount={prefill ?? ""}
              onSave={saveExpense}
              onCancel={() => { setAdding(false); if (prefill) setParams({}, { replace: true }); }}
            />
          </div>
        </Screen>
      </>
    );
  }

  return (
    <>
      <Header title={group.name} subtitle={group.members.map((m) => m.name).join(", ")} showBack onBack={back} right={
        <button onClick={() => void share()} aria-label="Share summary" className="flex size-10 items-center justify-center rounded-full bg-muted text-foreground active:scale-95 transition-transform"><Share2 className="size-4" /></button>
      } />
      <Screen>
        <div className="px-5 pt-2 space-y-5">
          <div>
            <div className="text-[13px] text-muted-foreground">{myNet > 0 ? "You're owed" : myNet < 0 ? "You owe" : "You're settled up"}</div>
            {myNet !== 0 && <div className={`mt-0.5 font-bold leading-none ${myNet < 0 ? "text-destructive" : "text-foreground"}`} style={{ fontSize: 36, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{splitInr(myNet)}</div>}
          </div>

          <button onClick={() => { tap(); setAdding(true); }} className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground active:scale-[0.99] transition-transform">
            <Plus className="size-4" aria-hidden /> Add expense
          </button>

          {transfers.length > 0 && (
            <section aria-label="Settle up">
              <h2 className="mb-2 text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>To settle up</h2>
              <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
                {transfers.map((t) => (
                  <div key={`${t.from}-${t.to}`} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="min-w-0 text-sm text-foreground">{nameOf(t.from)} {t.from === ME ? "pay" : "pays"} {nameOf(t.to)} <span className="font-semibold" style={{ fontVariantNumeric: "tabular-nums" }}>{splitInr(t.amount)}</span></span>
                    <button onClick={() => void recordPayment(t.from, t.to, t.amount)} disabled={paying} className="shrink-0 disabled:opacity-60 rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-foreground active:scale-95 transition-transform">Mark as paid</button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section aria-label="Expenses">
            <h2 className="mb-2 text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>Expenses and payments</h2>
            {mine.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted-foreground">Nothing added yet. Add the first expense to see who owes what.</p>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
                {mine.map((e) => {
                  const myShare = e.shares.find((s) => s.memberId === ME)?.amount ?? 0;
                  const tx = linkedTx(e.id);
                  return (
                    <div key={e.id} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-foreground">{e.kind === "settlement" ? `${nameOf(e.paidBy)} paid ${nameOf(e.shares[0]?.memberId)}` : e.title}</div>
                          <div className="text-xs text-muted-foreground">
                            {e.kind === "settlement" ? `Payment · ${shortDate(e.date)}` : `${nameOf(e.paidBy)} paid · ${shortDate(e.date)}${myShare > 0 ? ` · your share ${splitInr(myShare)}` : ""}`}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="text-sm font-semibold text-foreground" style={{ fontVariantNumeric: "tabular-nums" }}>{splitInr(e.amount)}</span>
                          <button onClick={() => setConfirmEntry(confirmEntry === e.id ? null : e.id)} aria-label={`Delete ${e.kind === "settlement" ? "payment" : e.title}`} className="flex size-9 items-center justify-center rounded-full text-muted-foreground active:bg-muted"><Trash2 className="size-4" /></button>
                        </div>
                      </div>
                      {confirmEntry === e.id && (
                        <div className="mt-3 space-y-2">
                          <p className="text-xs text-muted-foreground">{tx ? `Delete this, and also remove your ${splitInr(Math.abs(tx.amount))} share from Activity?` : "Delete this? Balances will be worked out again."}</p>
                          <div className="flex flex-wrap gap-2">
                            <button onClick={() => setConfirmEntry(null)} className="rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-foreground">Cancel</button>
                            {tx && <button onClick={() => void deleteEntry(e.id, false)} className="rounded-full border border-border px-3.5 py-2 text-xs font-semibold text-foreground">Keep in Activity</button>}
                            <button onClick={() => void deleteEntry(e.id, true)} className="rounded-full bg-destructive px-3.5 py-2 text-xs font-semibold text-destructive-foreground">{tx ? "Delete both" : "Delete"}</button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <button onClick={() => { setPeopleOpen((v) => !v); setPeopleError(""); }} aria-expanded={peopleOpen} className="flex min-h-12 w-full items-center justify-between px-4 text-[13px] font-semibold text-foreground active:bg-muted transition-colors">
              People · {group.members.length}
              <ChevronDown className={`size-4 text-muted-foreground transition-transform duration-150 ${peopleOpen ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {peopleOpen && (
              <div className="border-t border-border p-4 space-y-3">
                {group.members.map((m) => {
                  const n = net[m.id] ?? 0;
                  return (
                    <div key={m.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-foreground">{nameOf(m.id)}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className={`text-xs ${n < 0 ? "text-destructive" : "text-muted-foreground"}`}>{n === 0 ? "settled" : n > 0 ? `is owed ${splitInr(n)}` : `owes ${splitInr(n)}`}</span>
                        {m.id !== ME && <button onClick={() => void removePerson(m.id)} aria-label={`Remove ${m.name}`} className="flex size-9 items-center justify-center rounded-full text-muted-foreground active:bg-muted"><Trash2 className="size-4" /></button>}
                      </span>
                    </div>
                  );
                })}
                <div className="flex gap-2">
                  <input value={person} onChange={(e) => { setPerson(e.target.value); setPeopleError(""); }} onKeyDown={(e) => { if (e.key === "Enter") void addPerson(); }} placeholder="Add a person" aria-label="Person's name" className={field} />
                  <button onClick={() => void addPerson()} className="shrink-0 rounded-full bg-muted px-4 text-[13px] font-semibold text-foreground">Add</button>
                </div>
                {peopleError && <p role="alert" className="text-[13px] font-semibold text-destructive">{peopleError}</p>}

                {confirmGroup ? (
                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-xs text-muted-foreground">Delete {group.name} and its {mine.length} {mine.length === 1 ? "entry" : "entries"}? Shares already added to Activity stay there.</p>
                    <div className="flex gap-2">
                      <button onClick={() => setConfirmGroup(false)} className="flex-1 rounded-full bg-muted py-2.5 text-xs font-semibold text-foreground">Keep group</button>
                      <button onClick={async () => { await removeGroup(group.id); back(); }} className="flex-1 rounded-full bg-destructive py-2.5 text-xs font-semibold text-destructive-foreground">Delete group</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setConfirmGroup(true)} className="text-xs font-semibold text-destructive underline underline-offset-2">Delete this group</button>
                )}
              </div>
            )}
          </section>
        </div>
      </Screen>
    </>
  );
}
