import { describe, it, expect } from "vitest";
import { shareEqually, balances, settleUp, myPosition, validateEntry, splitSummaryText, type SplitGroup, type SplitEntry } from "../src/app/lib/splitMath";

const group: SplitGroup = { id: "g", name: "Goa trip", members: [{ id: "me", name: "You" }, { id: "a", name: "Aarav" }, { id: "m", name: "Meera" }] };
const expense = (id: string, amount: number, paidBy: string, shares: Array<[string, number]>): SplitEntry =>
  ({ id, groupId: "g", kind: "expense", title: id, amount, paidBy, shares: shares.map(([memberId, amount]) => ({ memberId, amount })), date: "2026-11-10" });
const settlement = (id: string, amount: number, from: string, to: string): SplitEntry =>
  ({ id, groupId: "g", kind: "settlement", title: "Payment", amount, paidBy: from, shares: [{ memberId: to, amount }], date: "2026-11-11" });
const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;

describe("shareEqually", () => {
  it("splits evenly when it divides", () => {
    expect(shareEqually(3600, ["me", "a", "m"], "me")).toEqual([{ memberId: "me", amount: 1200 }, { memberId: "a", amount: 1200 }, { memberId: "m", amount: 1200 }]);
  });
  it("adds up exactly and gives the odd paise to the payer", () => {
    const s = shareEqually(100, ["me", "a", "m"], "a");
    expect(sum(s.map((x) => x.amount))).toBe(100);
    expect(s).toEqual([{ memberId: "me", amount: 33.33 }, { memberId: "a", amount: 33.34 }, { memberId: "m", amount: 33.33 }]);
  });
  it("gives the odd paise to the first person when the payer is not sharing", () => {
    const s = shareEqually(100, ["a", "m", "x"], "me");
    expect(s[0].amount).toBe(33.34);
    expect(sum(s.map((x) => x.amount))).toBe(100);
  });
  it("returns nothing for no people or a bad amount", () => {
    expect(shareEqually(100, [], "me")).toEqual([]);
    expect(shareEqually(0, ["me"], "me")).toEqual([]);
    expect(shareEqually(NaN, ["me"], "me")).toEqual([]);
  });
});

describe("balances", () => {
  it("credits the payer and debits each share, always summing to zero", () => {
    const b = balances(group, [expense("dinner", 3600, "me", [["me", 1200], ["a", 1200], ["m", 1200]])]);
    expect(b).toEqual({ me: 2400, a: -1200, m: -1200 });
    expect(sum(Object.values(b))).toBe(0);
  });
  it("applies a settlement as money moving from one person to another", () => {
    const b = balances(group, [expense("dinner", 3600, "me", [["me", 1200], ["a", 1200], ["m", 1200]]), settlement("s1", 1200, "a", "me")]);
    expect(b).toEqual({ me: 1200, a: 0, m: -1200 });
  });
  it("stays exact with paise and ignores other groups' entries", () => {
    const b = balances(group, [expense("x", 100, "a", [["me", 33.33], ["a", 33.34], ["m", 33.33]]), { ...expense("other", 500, "me", [["a", 500]]), groupId: "zz" }]);
    expect(b).toEqual({ me: -33.33, a: 66.66, m: -33.33 });
  });
  it("lists every member, even with no entries", () => {
    expect(balances(group, [])).toEqual({ me: 0, a: 0, m: 0 });
  });
});

describe("settleUp", () => {
  it("pays the people who are owed with the fewest payments", () => {
    expect(settleUp({ me: 2400, a: -1200, m: -1200 })).toEqual([{ from: "a", to: "me", amount: 1200 }, { from: "m", to: "me", amount: 1200 }]);
  });
  it("matches the biggest debt to the biggest credit first", () => {
    expect(settleUp({ me: 500, a: 300, m: -800 })).toEqual([{ from: "m", to: "me", amount: 500 }, { from: "m", to: "a", amount: 300 }]);
  });
  it("returns nothing when everyone is even, ignoring sub-paisa dust", () => {
    expect(settleUp({ me: 0, a: 0 })).toEqual([]);
    expect(settleUp({ me: 0.004, a: -0.004 })).toEqual([]);
  });
});

describe("myPosition", () => {
  it("totals what I am owed and what I owe across groups, largest first", () => {
    const g2: SplitGroup = { id: "g2", name: "Flat", members: [{ id: "me", name: "You" }, { id: "r", name: "Rohan" }] };
    const entries = [
      expense("dinner", 3600, "me", [["me", 1200], ["a", 1200], ["m", 1200]]),
      { ...expense("wifi", 1300, "r", [["me", 650], ["r", 650]]), groupId: "g2" },
    ];
    const p = myPosition([group, g2], entries);
    expect(p.owed).toBe(2400);
    expect(p.owe).toBe(650);
    expect(p.people).toEqual([
      { groupId: "g", groupName: "Goa trip", memberId: "a", name: "Aarav", amount: 1200 },
      { groupId: "g", groupName: "Goa trip", memberId: "m", name: "Meera", amount: 1200 },
      { groupId: "g2", groupName: "Flat", memberId: "r", name: "Rohan", amount: -650 },
    ]);
  });
  it("is all zero with no groups", () => {
    expect(myPosition([], [])).toEqual({ owed: 0, owe: 0, people: [] });
  });
});

describe("validateEntry", () => {
  const ok = expense("dinner", 3600, "me", [["me", 1200], ["a", 1200], ["m", 1200]]);
  it("accepts a balanced entry", () => expect(validateEntry(ok, group)).toBeNull());
  it("names the gap when shares do not add up", () => {
    expect(validateEntry({ ...ok, shares: [{ memberId: "me", amount: 1200 }, { memberId: "a", amount: 1200 }] }, group)).toBe("Shares are ₹1,200 short of the total");
    expect(validateEntry({ ...ok, amount: 3000 }, group)).toBe("Shares are ₹600 over the total");
  });
  it("rejects a missing title, a zero amount and people outside the group", () => {
    expect(validateEntry({ ...ok, title: "  " }, group)).toBe("Add a name for this expense");
    expect(validateEntry({ ...ok, amount: 0 }, group)).toBe("Enter an amount above zero");
    expect(validateEntry({ ...ok, paidBy: "zz" }, group)).toBe("Choose who paid");
    expect(validateEntry({ ...ok, shares: [{ memberId: "zz", amount: 3600 }] }, group)).toBe("Choose who shares this");
    expect(validateEntry({ ...ok, shares: [] }, group)).toBe("Choose who shares this");
  });
  it("rejects paying yourself in a settlement", () => {
    expect(validateEntry(settlement("s", 100, "a", "a"), group)).toBe("Choose two different people");
  });
});

describe("splitSummaryText", () => {
  it("writes who pays whom in plain lines", () => {
    const text = splitSummaryText(group, [expense("dinner", 3600, "me", [["me", 1200], ["a", 1200], ["m", 1200]])], "Asha");
    expect(text).toBe("Goa trip\nTotal spent: ₹3,600\n\nAarav pays Asha ₹1,200\nMeera pays Asha ₹1,200");
  });
  it("says so when everyone is settled", () => {
    expect(splitSummaryText(group, [], "Asha")).toBe("Goa trip\nTotal spent: ₹0\n\nEveryone is settled up.");
  });
});
