import { describe, it, expect } from "vitest";
import { cardSummaries, cycleRows } from "../src/app/lib/cardSummary";

const now = new Date(2026, 10, 11, 12); // 11 Nov 2026
const card = { id: "c1", bankName: "HDFC", cardName: "HDFC Millennia", last4Digits: "4821", cardType: "credit", creditLimit: 150000, statementDate: 5, dueDate: 22 };
const tx = (amount: number, date: string, extra = {}) => ({ type: "expense", amount, date, creditCardId: "c1", ...extra });
const ob = (days: number, amount?: number) => ({ id: "card:c1", dueAt: new Date(2026, 10, 11 + days, 9), amount });

describe("cardSummaries", () => {
  it("sums this cycle's spend and limit used", () => {
    const [s] = cardSummaries([card], [tx(640, "2026-11-04"), tx(4200, "2026-11-06"), tx(649, "2026-11-10")], [ob(11)], now);
    expect(s.spentThisCycle).toBe(4849);          // 4 Nov is before the 5 Nov statement
    expect(s.limitUsedPct).toBe(3);
    expect(s).toMatchObject({ status: "due", dueInDays: 11, due: null, label: "HDFC Millennia" });
  });
  it("quotes the statement amount and flags due soon within 5 days", () => {
    const [s] = cardSummaries([card], [], [ob(3, 12500)], now);
    expect(s).toMatchObject({ status: "due_soon", dueInDays: 3, due: 12500 });
  });
  it("shows paid when the bill obligation is gone", () => {
    const [s] = cardSummaries([card], [], [], now);
    expect(s).toMatchObject({ status: "paid", due: null, dueInDays: null });
  });
  it("handles a card with no due day and no limit", () => {
    const [s] = cardSummaries([{ ...card, dueDate: undefined, creditLimit: undefined, cardName: "" }], [tx(100, "2026-11-10")], [], now);
    expect(s).toMatchObject({ status: "no_due_date", dueInDays: null, limitUsedPct: null, label: "HDFC ••4821", spentThisCycle: 100 });
  });
  it("caps limit used at 100 and ignores transfers, income and other cards", () => {
    const [s] = cardSummaries([{ ...card, creditLimit: 1000 }], [tx(5000, "2026-11-10"), tx(900, "2026-11-10", { isTransfer: true }), tx(900, "2026-11-10", { type: "income" }), tx(900, "2026-11-10", { creditCardId: "zz" })], [ob(11)], now);
    expect(s.spentThisCycle).toBe(5000);
    expect(s.limitUsedPct).toBe(100);
  });
  it("skips debit cards and orders due-soon first, paid last", () => {
    const out = cardSummaries(
      [{ ...card, id: "paid" }, { ...card, id: "debit", cardType: "debit" }, { ...card, id: "soon" }, { ...card, id: "later" }],
      [], [{ id: "card:later", dueAt: new Date(2026, 10, 30, 9) }, { id: "card:soon", dueAt: new Date(2026, 10, 13, 9) }], now);
    expect(out.map((s) => s.id)).toEqual(["soon", "later", "paid"]);
  });
  it("counts expenses saved as negative amounts the same as positive ones", () => {
    const [s] = cardSummaries([card], [tx(-9898, "2026-11-10"), tx(102, "2026-11-10")], [ob(11)], now);
    expect(s.spentThisCycle).toBe(10000);
    expect(s.limitUsedPct).toBe(7);
  });
  it("includes RuPay UPI credit cards, as the Cards tab does", () => {
    const out = cardSummaries([{ ...card, cardType: "rupay_upi" }], [], [ob(11)], now);
    expect(out.map((s) => s.status)).toEqual(["due"]);
  });
  it("says overdue, not due today, when the due date has passed", () => {
    const out = cardSummaries([{ ...card, id: "late" }, { ...card, id: "soon" }], [], [{ id: "card:soon", dueAt: new Date(2026, 10, 12, 9) }, { id: "card:late", dueAt: new Date(2026, 10, 10, 9), amount: 900 }], now);
    expect(out[0]).toMatchObject({ id: "late", status: "overdue", dueInDays: -1, due: 900 });
    expect(out[1]).toMatchObject({ id: "soon", status: "due_soon", dueInDays: 1 });
  });
  it("starts the cycle on the 1st when there is no statement day", () => {
    const [s] = cardSummaries([{ ...card, statementDate: undefined }], [tx(10, "2026-10-31"), tx(20, "2026-11-01")], [ob(11)], now);
    expect(s.spentThisCycle).toBe(20);
  });
  it("reports when the cycle began and the date the bill falls due", () => {
    const [s] = cardSummaries([card], [], [ob(11)], now);
    expect(s.cycleFrom).toBe("2026-11-05");
    expect(s.dueOn).toBe("2026-11-22");
    expect(cardSummaries([card], [], [], now)[0].dueOn).toBeNull();
  });
  it("can include debit and forex cards for the Cards tab, with no bill status", () => {
    const out = cardSummaries([{ ...card, id: "d", cardType: "debit", creditLimit: 50000 }, card], [tx(300, "2026-11-08", { creditCardId: "d" })], [ob(11)], now, { includeNonCredit: true });
    expect(out.map((s) => s.id)).toEqual(["c1", "d"]);
    expect(out[1]).toMatchObject({ status: "no_due_date", due: null, dueInDays: null, limitUsedPct: null, spentThisCycle: 300 });
  });
});

describe("cycleRows", () => {
  it("returns the same rows the spend total is built from", () => {
    const rows = [tx(640, "2026-11-04"), tx(-4200, "2026-11-06"), tx(649, "2026-11-10"), tx(5, "2026-11-12"), tx(9, "2026-11-09", { isTransfer: true }), tx(9, "2026-11-09", { type: "income" }), tx(9, "2026-11-09", { creditCardId: "zz" })];
    const got = cycleRows("c1", rows, "2026-11-05", now);
    expect(got.map((r) => r.amount)).toEqual([-4200, 649]);
    expect(cardSummaries([card], rows, [ob(11)], now)[0].spentThisCycle).toBe(4849);
  });
});
