import { describe, it, expect } from "vitest";
import { unusualSpending } from "../src/app/lib/unusualSpending";

let n = 0;
const spend = (date: string, category: string, amount: number, extra: Record<string, unknown> = {}) =>
  ({ id: `t${n++}`, title: category, category, amount: -amount, type: "expense", date, ...extra }) as any;

// Three earlier months with ₹2,000 of food by the 10th, ₹6,000 by month end.
const history = ["2026-09", "2026-10", "2026-11"].flatMap((m) => [
  spend(`${m}-05`, "Food", 2000),
  spend(`${m}-25`, "Food", 4000),
  spend(`${m}-03`, "Rent", 20000),
]);

describe("unusual spending", () => {
  it("compares this month so far with what was usually spent by the same day", () => {
    const now = [spend("2026-12-02", "Food", 1500), spend("2026-12-08", "Food", 1700), spend("2026-12-03", "Rent", 20000)];
    const found = unusualSpending([...history, ...now], "2026-12", new Date(2026, 11, 10));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ category: "Food", current: 3200, usual: 2000, extra: 1200, percent: 60, count: 2 });
  });

  it("does not flag money that is just ahead of a normal month-end pattern", () => {
    const now = [spend("2026-12-05", "Food", 2100)];
    expect(unusualSpending([...history, ...now], "2026-12", new Date(2026, 11, 10))).toEqual([]);
  });

  it("uses the whole month for a past month", () => {
    const past = [spend("2026-08-05", "Food", 2000), spend("2026-08-25", "Food", 4000), spend("2026-08-03", "Rent", 20000)];
    const nov = [...history.filter((t) => !t.date.startsWith("2026-11")), spend("2026-11-05", "Food", 9000), spend("2026-11-03", "Rent", 20000)];
    const found = unusualSpending([...past, ...nov], "2026-11", new Date(2026, 11, 10));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ category: "Food", current: 9000, usual: 6000 });
  });

  it("stays quiet without at least two earlier months to compare", () => {
    const one = [spend("2026-11-05", "Food", 2000), spend("2026-12-05", "Food", 9000)];
    expect(unusualSpending(one, "2026-12", new Date(2026, 11, 10))).toEqual([]);
  });

  it("ignores small rises and transfers", () => {
    const now = [
      spend("2026-12-05", "Food", 2900), // ₹900 more: too small to mention
      spend("2026-12-06", "Rent", 50000, { isTransfer: true }),
    ];
    expect(unusualSpending([...history, ...now], "2026-12", new Date(2026, 11, 10))).toEqual([]);
  });

  it("lists the biggest extra first", () => {
    const shop = ["2026-09", "2026-10", "2026-11"].map((m) => spend(`${m}-04`, "Shopping", 1000));
    const now = [spend("2026-12-05", "Food", 4000), spend("2026-12-06", "Shopping", 9000)];
    const found = unusualSpending([...history, ...shop, ...now], "2026-12", new Date(2026, 11, 10));
    expect(found.map((f) => f.category)).toEqual(["Shopping", "Food"]);
  });
});
