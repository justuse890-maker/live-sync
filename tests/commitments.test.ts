import { describe, it, expect } from "vitest";
import { monthlyCommitments, canAfford, monthlyEmi } from "../src/app/lib/commitments";

const now = new Date(2026, 11, 25);
const empty = { structuredLoans: [], subscriptions: [], insurance: [], sips: [], chits: [], transactions: [] };
const rent = ["2026-10-02", "2026-11-02", "2026-12-02"].map((date) => ({ type: "expense", amount: -22000, date, merchant: "Landlord", category: "Rent" }));

describe("monthly commitments", () => {
  it("adds EMIs, pay-later, a monthly share of yearly costs, SIPs and repeating bills", () => {
    const r = monthlyCommitments({
      ...empty,
      structuredLoans: [
        { id: "1", lenderName: "SBI", loanType: "car_loan", emiAmount: 9000 },
        { id: "2", lenderName: "LazyPay", loanType: "bnpl", emiAmount: 1000 },
        { id: "3", lenderName: "Old", loanType: "car_loan", emiAmount: 5000, closed: true },
      ],
      insurance: [{ id: "i", name: "Health", premiumAmount: 12000, dueDate: "2027-03-01", premiumFrequency: "yearly" }],
      subscriptions: [{ id: "s", name: "Netflix", cost: 649, status: "active" }, { id: "x", name: "Gone", cost: 500, status: "cancelled" }],
      sips: [{ id: "p", fundName: "Index", amount: 3000, frequency: "quarterly" }],
      transactions: rent,
    }, now);
    expect(r.items.map((i) => [i.name, i.monthly])).toEqual([["Landlord", 22000], ["SBI", 9000], ["LazyPay", 1000], ["Health", 1000], ["Index", 1000], ["Netflix", 649]]);
    expect(r.total).toBe(34649);
    expect(r.emiTotal).toBe(10000);
    // Rent is in the entries; the loan, pay-later, insurance, SIP and Netflix are not.
    expect(r.notInEntries).toBe(12649);
  });
  it("leaves out everyday spending, even at the same amount each month", () => {
    const food = ["2026-10-09", "2026-11-09", "2026-12-09"].map((date) => ({ type: "expense", amount: -9000, date, merchant: "Swiggy", category: "Food" }));
    expect(monthlyCommitments({ ...empty, transactions: food }, now).items).toEqual([]);
  });
  it("does not list a payment twice when it is already recorded", () => {
    const txs = ["2026-10-05", "2026-11-05", "2026-12-05"].flatMap((date) => [
      { type: "expense", amount: -649, date, merchant: "Netflix", category: "Entertainment" },
      { type: "expense", amount: -9000, date, merchant: "SBI Car EMI", category: "EMI" },
    ]);
    const r = monthlyCommitments({ ...empty, subscriptions: [{ id: "s", name: "Netflix", cost: 649 }], structuredLoans: [{ id: "1", lenderName: "SBI", emiAmount: 9000 }], transactions: txs }, now);
    expect(r.total).toBe(9649);
    expect(r.notInEntries).toBe(0);
  });
});

describe("can I afford it", () => {
  const money = { income: 80000, spend: 50000, savings: 200000, emiTotal: 10000 };
  it("works out the EMI, including no-cost EMI", () => {
    expect(monthlyEmi(12000, 0, 12)).toBe(1000);
    expect(Math.round(monthlyEmi(100000, 12, 12))).toBe(8885);
  });
  it("says yes when it fits in what is left this month", () => {
    expect(canAfford({ price: 20000, mode: "full" }, money).verdict).toBe("yes");
  });
  it("warns when savings would run thin, and says no when they would not cover it", () => {
    expect(canAfford({ price: 100000, mode: "full" }, money).verdict).toBe("careful");
    expect(canAfford({ price: 180000, mode: "full" }, money).verdict).toBe("no");
    expect(canAfford({ price: 300000, mode: "full" }, money).verdict).toBe("no");
  });
  it("is honest when savings are not recorded", () => {
    expect(canAfford({ price: 100000, mode: "full" }, { ...money, savings: null }).verdict).toBe("unknown");
  });
  it("judges an EMI by its share of income and what is left", () => {
    const small = canAfford({ price: 24000, mode: "emi", months: 12, ratePA: 0, fee: 199 }, money);
    expect(small.verdict).toBe("yes");
    expect(small.emi).toEqual({ monthly: 2000, totalPaid: 24199, extra: 199, emiShare: 15 });
    expect(canAfford({ price: 200000, mode: "emi", months: 12, ratePA: 0, fee: 0 }, money).verdict).toBe("careful");
    expect(canAfford({ price: 420000, mode: "emi", months: 12, ratePA: 0, fee: 0 }, money).verdict).toBe("no");
  });
  it("needs income to judge an EMI", () => {
    expect(canAfford({ price: 24000, mode: "emi", months: 12, ratePA: 0, fee: 0 }, { ...money, income: 0 }).verdict).toBe("unknown");
  });
});
