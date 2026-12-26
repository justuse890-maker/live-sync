import { describe, it, expect } from "vitest";
import { pickHomeAlert } from "../src/app/lib/homeAlert";
const none = { overdue: [], reviewCount: 0, overBudget: [] };

describe("pickHomeAlert", () => {
  it("returns null when nothing needs attention", () => expect(pickHomeAlert(none)).toBeNull());
  it("puts an overdue bill first", () => {
    expect(pickHomeAlert({ overdue: [{ title: "Rent", amount: 1200 }], reviewCount: 4, overBudget: [{ category: "Food", over: 800 }] }))
      .toEqual({ kind: "overdue", text: "Rent is overdue · ₹1,200", target: "notes" });
  });
  it("omits the amount when there is none and counts several", () => {
    expect(pickHomeAlert({ ...none, overdue: [{ title: "Rent" }] })?.text).toBe("Rent is overdue");
    expect(pickHomeAlert({ ...none, overdue: [{ title: "a" }, { title: "b" }, { title: "c" }] })?.text).toBe("3 bills are overdue");
  });
  it("falls back to review, then budget", () => {
    expect(pickHomeAlert({ ...none, reviewCount: 1, overBudget: [{ category: "Food", over: 800 }] })).toEqual({ kind: "review", text: "1 entry needs a second look", target: "review-sheet" });
    expect(pickHomeAlert({ ...none, reviewCount: 4 })?.text).toBe("4 entries need a second look");
    expect(pickHomeAlert({ ...none, overBudget: [{ category: "Food", over: 800 }] })).toEqual({ kind: "budget", text: "Food is over budget by ₹800", target: "budgets" });
    expect(pickHomeAlert({ ...none, overBudget: [{ category: "Food", over: 1 }, { category: "Fun", over: 2 }] })?.text).toBe("2 budgets are over");
  });
});

describe("unusual spending alert", () => {
  const unusual = [{ category: "Food", percent: 60, extra: 1200 }];
  it("shows last, and opens that category in Activity", () => {
    expect(pickHomeAlert({ overdue: [], reviewCount: 0, overBudget: [], unusual })).toMatchObject({
      kind: "unusual", target: "activity", category: "Food", text: "Food is 60% above usual · ₹1,200 more",
    });
  });
  it("gives way to a blown budget", () => {
    expect(pickHomeAlert({ overdue: [], reviewCount: 0, overBudget: [{ category: "Food", over: 500 }], unusual })?.kind).toBe("budget");
  });
});
