/**
 * splitMath.ts — the arithmetic behind Split with friends. Pure functions, no storage.
 *
 * A balance is what the group owes a person: positive means they are owed, negative means they owe.
 * An expense credits whoever paid and debits each person's share. A settlement is one person
 * paying another, stored the same way (paidBy = who paid, one share = who received), so both
 * kinds go through the same sum. All sums are done in whole paise so they never drift.
 */
export type SplitMember = { id: string; name: string };
export type SplitGroup = { id: string; name: string; members: SplitMember[]; createdAt?: string };
export type SplitShare = { memberId: string; amount: number };
export type SplitEntry = {
  id: string;
  groupId: string;
  kind: "expense" | "settlement";
  title: string;
  amount: number;
  paidBy: string;
  shares: SplitShare[];
  date: string;
};
export type SplitTransfer = { from: string; to: string; amount: number };

/** The person using the app is always this member. */
export const ME = "me";

const paise = (n: number) => Math.round((Number(n) || 0) * 100);
const rupees = (p: number) => p / 100;

/** ₹ with Indian grouping; paise shown only when there are any. */
export function splitInr(n: number): string {
  const p = Math.abs(paise(n));
  return "₹" + rupees(p).toLocaleString("en-IN", { minimumFractionDigits: p % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 });
}

/** Equal shares that add up exactly to the amount. Any odd paise go to the payer, or to the first person if the payer is not sharing. */
export function shareEqually(amount: number, memberIds: string[], payerId: string): SplitShare[] {
  const total = paise(amount);
  if (!(total > 0) || memberIds.length === 0) return [];
  const base = Math.floor(total / memberIds.length);
  const extra = total - base * memberIds.length;
  const takesExtra = memberIds.includes(payerId) ? payerId : memberIds[0];
  return memberIds.map((memberId) => ({ memberId, amount: rupees(base + (memberId === takesExtra ? extra : 0)) }));
}

/** Net position of every member of the group. Always sums to zero. */
export function balances(group: SplitGroup, entries: SplitEntry[]): Record<string, number> {
  const net: Record<string, number> = {};
  for (const m of group.members) net[m.id] = 0;
  for (const e of entries) {
    if (e.groupId !== group.id) continue;
    net[e.paidBy] = (net[e.paidBy] ?? 0) + paise(e.amount);
    for (const s of e.shares) net[s.memberId] = (net[s.memberId] ?? 0) - paise(s.amount);
  }
  for (const id of Object.keys(net)) net[id] = rupees(net[id]);
  return net;
}

/** Who should pay whom to clear the balances, matching the largest debt to the largest credit. */
export function settleUp(net: Record<string, number>): SplitTransfer[] {
  const owed = Object.entries(net).map(([id, n]) => ({ id, p: paise(n) })).filter((x) => x.p > 0).sort((a, b) => b.p - a.p);
  const owing = Object.entries(net).map(([id, n]) => ({ id, p: -paise(n) })).filter((x) => x.p > 0).sort((a, b) => b.p - a.p);
  const out: SplitTransfer[] = [];
  let i = 0, j = 0;
  while (i < owing.length && j < owed.length) {
    const pay = Math.min(owing[i].p, owed[j].p);
    out.push({ from: owing[i].id, to: owed[j].id, amount: rupees(pay) });
    owing[i].p -= pay; owed[j].p -= pay;
    if (owing[i].p === 0) i++;
    if (owed[j].p === 0) j++;
  }
  return out;
}

export type MyPerson = { groupId: string; groupName: string; memberId: string; name: string; /** Positive: they owe me. Negative: I owe them. */ amount: number };

/** What I am owed and what I owe across every group, person by person, largest first. */
export function myPosition(groups: SplitGroup[], entries: SplitEntry[]): { owed: number; owe: number; people: MyPerson[] } {
  const people: MyPerson[] = [];
  for (const g of groups) {
    const nameOf = (id: string) => g.members.find((m) => m.id === id)?.name ?? "Someone";
    for (const t of settleUp(balances(g, entries))) {
      if (t.to === ME) people.push({ groupId: g.id, groupName: g.name, memberId: t.from, name: nameOf(t.from), amount: t.amount });
      else if (t.from === ME) people.push({ groupId: g.id, groupName: g.name, memberId: t.to, name: nameOf(t.to), amount: -t.amount });
    }
  }
  people.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  const owed = rupees(people.filter((p) => p.amount > 0).reduce((s, p) => s + paise(p.amount), 0));
  const owe = rupees(people.filter((p) => p.amount < 0).reduce((s, p) => s - paise(p.amount), 0));
  return { owed, owe, people };
}

/** The reason an entry cannot be saved, in words for the person typing it, or null when it is fine. */
export function validateEntry(e: Omit<SplitEntry, "id">, group: SplitGroup): string | null {
  const inGroup = (id: string) => group.members.some((m) => m.id === id);
  if (e.kind === "expense" && !e.title.trim()) return "Add a name for this expense";
  if (!(paise(e.amount) > 0)) return "Enter an amount above zero";
  if (!inGroup(e.paidBy)) return "Choose who paid";
  if (e.shares.length === 0 || !e.shares.every((s) => inGroup(s.memberId))) return "Choose who shares this";
  if (e.kind === "settlement" && e.shares[0].memberId === e.paidBy) return "Choose two different people";
  const gap = paise(e.amount) - e.shares.reduce((s, x) => s + paise(x.amount), 0);
  if (gap > 0) return `Shares are ${splitInr(rupees(gap))} short of the total`;
  if (gap < 0) return `Shares are ${splitInr(rupees(-gap))} over the total`;
  return null;
}

/** A plain-text summary to send to the group. `myName` replaces "You" so it reads right for the people receiving it. */
export function splitSummaryText(group: SplitGroup, entries: SplitEntry[], myName: string): string {
  const nameOf = (id: string) => (id === ME ? myName : group.members.find((m) => m.id === id)?.name ?? "Someone");
  const total = entries.filter((e) => e.groupId === group.id && e.kind === "expense").reduce((s, e) => s + paise(e.amount), 0);
  const pays = settleUp(balances(group, entries)).map((t) => `${nameOf(t.from)} pays ${nameOf(t.to)} ${splitInr(t.amount)}`);
  return `${group.name}\nTotal spent: ${splitInr(rupees(total))}\n\n${pays.length ? pays.join("\n") : "Everyone is settled up."}`;
}
