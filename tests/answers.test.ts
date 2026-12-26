import { describe, it, expect } from "vitest";
import { daysLeftInMonth, perDay, dailyAllowance, spentOn, categoryTotals, draftsFromText } from "../src/app/lib/answers";

const now = new Date(2026, 11, 25);
const e = (amount: number, date: string, category = "Food") => ({ type: "expense", amount: -amount, date, category });

describe("safe to spend a day", () => {
  it("counts today in the days left", () => {
    expect(daysLeftInMonth(now)).toBe(7);
    expect(daysLeftInMonth(new Date(2026, 11, 31))).toBe(1);
  });
  it("splits what is free over those days, never below zero", () => {
    expect(perDay(42650, now)).toBe(6092);
    expect(perDay(-500, now)).toBe(0);
  });
});

describe("today's allowance", () => {
  it("does not take today's spending off twice", () => {
    expect(dailyAllowance(42650, 890, now)).toEqual({ allowance: 6220, leftToday: 5330, over: 0, days: 7 });
    expect(dailyAllowance(-890, 890, now)).toEqual({ allowance: 0, leftToday: 0, over: 890, days: 7 });
  });
});

describe("totals", () => {
  const txs = [e(40, "2026-12-25"), e(640, "2026-12-25", "Grocery"), e(960, "2026-12-02"), e(500, "2026-11-25"), { type: "income", amount: 85000, date: "2026-12-25", category: "Income" }];
  it("adds today's spending only", () => {
    const r = spentOn(txs, "2026-12-25");
    expect(r.total).toBe(680);
    expect(r.entries).toHaveLength(2);
  });
  it("ranks the month's categories with their share", () => {
    expect(categoryTotals(txs, "2026-12")).toEqual([{ category: "Food", total: 1000, pct: 61 }, { category: "Grocery", total: 640, pct: 39 }]);
  });
});

describe("Tell Chiku", () => {
  it("reads two Hinglish expenses and the payment mode", () => {
    const r = draftsFromText("chai 40 aur auto 210 cash", now)!;
    expect(r.map((d) => [d.title, d.category, d.amount, d.mode, d.date])).toEqual([
      ["Chai", "Food", 40, "cash", "2026-12-25"], ["Auto", "Travel", 210, "cash", "2026-12-25"],
    ]);
  });
  it("keeps the shop name, date words and income", () => {
    expect(draftsFromText("Swiggy 300 and uber 150 yesterday", now)!.map((d) => [d.title, d.merchant])).toEqual([["Swiggy", "Swiggy"], ["Uber", "Uber"]]);
    expect(draftsFromText("spent 250 on lunch", now)![0]).toMatchObject({ title: "Lunch", category: "Food", amount: 250, mode: undefined });
    expect(draftsFromText("salary 85000 received", now)![0]).toMatchObject({ type: "income", category: "Income" });
  });
  it("does not mistake a question for an expense", () => {
    for (const q of ["Can I afford 8,000 for a trip?", "how much did I spend on food", "What happened last month?", "kitna kharch hua 2026 me", "my expenses in 2025", "hello"]) {
      expect(draftsFromText(q, now)).toBeNull();
    }
  });
});
