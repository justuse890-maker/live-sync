import { describe, it, expect } from "vitest";
import { forTotals, isRefund, refundLinks, countsInTotals } from "../src/app/lib/countRules";

const tx = (id: string, extra: Record<string, unknown>) => ({ id, title: id, category: "Food", amount: -100, type: "expense", date: "2026-12-05", ...extra }) as any;
const ids = (rows: any[]) => rows.map((r) => r.id);

describe("card bill payments", () => {
  const purchase = tx("zara", { title: "Zara", amount: -14200, creditCardId: "c1", category: "Shopping" });
  const bill = tx("bill", { title: "HDFC card payment", amount: -14200, category: "Credit Card Bill" });
  it("are left out of totals when card purchases are recorded, so spending isn't counted twice", () => {
    expect(ids(forTotals([purchase, bill]))).toEqual(["zara"]);
  });
  it("still count when no card purchases are recorded, because the bill is the only record of that spending", () => {
    expect(ids(forTotals([bill, tx("rent", { category: "Rent" })]))).toEqual(["bill", "rent"]);
  });
  it("follow the person's own choice either way", () => {
    expect(ids(forTotals([purchase, { ...bill, countInTotals: true }]))).toEqual(["zara", "bill"]);
  });
});

describe("excluded entries", () => {
  it("leave out anything marked not to count, and transfers", () => {
    const rows = [tx("a", {}), tx("b", { countInTotals: false }), tx("c", { isTransfer: true })];
    expect(ids(forTotals(rows))).toEqual(["a"]);
    expect(countsInTotals(rows[1], false)).toBe(false);
  });
});

describe("refunds", () => {
  const buy = tx("buy", { title: "Amazon", merchant: "Amazon", amount: -3000, category: "Shopping", date: "2026-12-01" });
  const refund = tx("ref", { title: "Amazon refund", merchant: "Amazon", amount: 1000, type: "income", category: "Refund", date: "2026-12-06" });
  it("are recognised by category, an explicit link, or the word refund", () => {
    expect(isRefund(refund)).toBe(true);
    expect(isRefund(tx("x", { type: "income", category: "Salary", refundOf: "buy" }))).toBe(true);
    expect(isRefund(tx("x", { type: "income", category: "Other", title: "REFUND from Myntra" }))).toBe(true);
    expect(isRefund(tx("x", { type: "income", category: "Salary", title: "Salary" }))).toBe(false);
    expect(isRefund(tx("x", { type: "income", category: "Other", title: "Cashback" }))).toBe(false);
  });
  it("reduce the purchase they belong to and are not counted as income", () => {
    const out = forTotals([buy, refund]);
    expect(ids(out)).toEqual(["buy"]);
    expect(out[0].amount).toBe(-2000);
  });
  it("leave the stored purchase untouched", () => {
    forTotals([buy, refund]);
    expect(buy.amount).toBe(-3000);
  });
  it("link automatically by merchant, to the latest earlier purchase big enough", () => {
    const older = tx("old", { title: "Amazon", merchant: "Amazon", amount: -5000, date: "2026-10-01" });
    expect(refundLinks([older, buy, refund]).get("ref")).toBe("buy");
    expect(refundLinks([buy, { ...refund, amount: 4000 }]).get("ref")).toBeUndefined();
  });
  it("use an explicit link when the person chose one", () => {
    const other = tx("other", { title: "Flipkart", merchant: "Flipkart", amount: -2500, date: "2026-12-02" });
    expect(refundLinks([buy, other, { ...refund, refundOf: "other" }]).get("ref")).toBe("other");
  });
  it("never reduce a purchase below zero when several refunds point at it", () => {
    const out = forTotals([buy, refund, { ...refund, id: "ref2" }, { ...refund, id: "ref3" }, { ...refund, id: "ref4" }]);
    expect(out.find((r) => r.id === "buy").amount).toBe(-0);
  });
  it("are left out of income even when no purchase matches, so income isn't inflated", () => {
    expect(ids(forTotals([{ ...refund, merchant: "Unknown shop", title: "refund" }]))).toEqual([]);
  });
});

describe("notCountedReasons", () => {
  it("says why each left-out entry isn't counted", async () => {
    const { notCountedReasons } = await import("../src/app/lib/countRules");
    const rows = [
      tx("zara", { amount: -500, creditCardId: "c1" }),
      tx("bill", { title: "HDFC card payment", category: "Credit Card Bill" }),
      tx("skip", { countInTotals: false }),
      tx("buy", { title: "Amazon", merchant: "Amazon", amount: -3000, date: "2026-12-01" }),
      tx("ref", { title: "Amazon refund", merchant: "Amazon", amount: 1000, type: "income", category: "Refund", date: "2026-12-06" }),
      tx("lost", { title: "refund", merchant: "Shop X", amount: 50, type: "income", category: "Refund" }),
      tx("move", { isTransfer: true }),
    ];
    expect(Object.fromEntries(notCountedReasons(rows as any))).toEqual({ bill: "card_bill", skip: "excluded", ref: "refund", lost: "refund_unlinked" });
  });
});

describe("unlinkedRefunds", () => {
  it("lists refunds with no purchase to reduce, unless the person chose to count them", async () => {
    const { unlinkedRefunds } = await import("../src/app/lib/countRules");
    const lost = tx("lost", { title: "refund", merchant: "Shop X", amount: 50, type: "income", category: "Refund" });
    expect(unlinkedRefunds([lost] as any).map((r: any) => r.id)).toEqual(["lost"]);
    expect(unlinkedRefunds([{ ...lost, countInTotals: true }] as any)).toEqual([]);
  });
});

describe("splitting one payment across categories", () => {
  const bb = tx("bb", { title: "BigBasket", merchant: "BigBasket", amount: -3000, category: "Grocery", categorySplits: [{ category: "Grocery", amount: 2000 }, { category: "Home", amount: 1000 }] });
  it("counts each part in its own category", async () => {
    const { forTotals } = await import("../src/app/lib/countRules");
    const out = forTotals([bb]);
    expect(out.map((r: any) => `${r.category}:${r.amount}`)).toEqual(["Grocery:-2000", "Home:-1000"]);
    expect(out.every((r: any) => r.splitOf === "bb")).toBe(true);
  });
  it("ignores a split that doesn't add up, counting the whole entry once", async () => {
    const { forTotals } = await import("../src/app/lib/countRules");
    const out = forTotals([{ ...bb, categorySplits: [{ category: "Grocery", amount: 2000 }, { category: "Home", amount: 500 }] }]);
    expect(out.map((r: any) => `${r.category}:${r.amount}`)).toEqual(["Grocery:-3000"]);
  });
  it("shares a refund across the parts in proportion", async () => {
    const { forTotals } = await import("../src/app/lib/countRules");
    const refund = tx("ref", { title: "BigBasket refund", merchant: "BigBasket", amount: 600, type: "income", category: "Refund", date: "2026-12-06" });
    const out = forTotals([bb, refund]);
    expect(out.map((r: any) => `${r.category}:${r.amount}`)).toEqual(["Grocery:-1600", "Home:-800"]);
  });
  it("validates parts", async () => {
    const { splitProblem } = await import("../src/app/lib/countRules");
    expect(splitProblem(3000, [{ category: "Grocery", amount: 2000 }, { category: "Home", amount: 1000 }])).toBeNull();
    expect(splitProblem(3000, [{ category: "Grocery", amount: 3000 }])).toBe("Add at least two parts");
    expect(splitProblem(3000, [{ category: "Grocery", amount: 2000 }, { category: "Home", amount: 500 }])).toBe("Parts are ₹500 short of the total");
    expect(splitProblem(3000, [{ category: "Grocery", amount: 2000 }, { category: "", amount: 1000 }])).toBe("Choose a category for every part");
  });
});
