import { describe, it, expect } from "vitest";
import { detectLeaks } from "../src/app/lib/intelligence";

const monthly = (merchant: string, category: string, amount: number) =>
  ["2026-10-05", "2026-11-05", "2026-12-05"].map((date, i) => ({ id: `${merchant}${i}`, type: "expense" as const, amount: -amount, date, merchant, title: merchant, category }));

describe("forgotten recurring charges", () => {
  it("does not call rent, everyday spending or EMIs a leak", () => {
    const txs = [
      ...monthly("Landlord", "Rent", 22000), ...monthly("BigBasket", "Grocery", 2400), ...monthly("Swiggy", "Food", 1500),
      ...monthly("Uber", "Travel", 1180), ...monthly("SBI", "EMI", 10400), ...monthly("Power co", "Bills", 900),
    ];
    expect(detectLeaks(txs as any, [], [], []).leaks.filter((l) => l.category === "Recurring")).toEqual([]);
  });
  it("still finds a charge that repeats and could be forgotten", () => {
    const found = detectLeaks(monthly("Gym app", "Entertainment", 499) as any, [], [], []).leaks.filter((l) => l.category === "Recurring");
    expect(found.map((l) => l.annual)).toEqual([5988]);
  });
});
