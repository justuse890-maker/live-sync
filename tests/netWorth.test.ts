import { describe, it, expect } from "vitest";
import { computeSnapshot } from "../src/app/lib/snapshot";

const now = new Date(2026, 10, 14, 12); // 14 Nov 2026
const base = { transactions: [], assets: [], liabilities: [], investments: [], gold: [], properties: [], structuredLoans: [], loans: [], budgets: [], buckets: [], goals: [], sips: [], insurance: [] };
const nw = (extra: Record<string, unknown>) => computeSnapshot({ ...base, ...extra } as any, "2026-11", now).netWorth;
const labels = (lines: Array<{ label: string; value: number }>) => lines.map((l) => `${l.label}=${l.value}`);

describe("net worth — savings goals", () => {
  const bucket = { id: "b1", name: "Goa trip", targetAmount: 50000, savedAmount: 5000, status: "active", kind: "goal" };
  const kept = (amount: number, keptIn?: Record<string, unknown>, bucketId = "b1") => ({ id: `c${amount}`, bucketId, amount, keptIn });
  it("counts goal savings kept in cash or an unlisted bank", () => {
    const n = nw({ buckets: [bucket], bucketContributions: [kept(3000, { kind: "cash", label: "Cash at home" }), kept(2000, { kind: "bank", label: "SBI" })] });
    expect(labels(n.assetLines)).toEqual(["Saved for Goa trip=5000"]);
  });
  it("does not add savings kept in a listed account, or whose place is not recorded", () => {
    const n = nw({
      assets: [{ id: "a1", name: "HDFC savings", kind: "savings", value: 40000 }],
      buckets: [bucket],
      bucketContributions: [kept(3000, { kind: "asset", assetId: "a1", label: "HDFC savings" }), kept(2000)],
    });
    expect(labels(n.assetLines)).toEqual(["HDFC savings=40000"]);
  });
  it("ignores spending buckets from Salary split, chit buckets and older-style goals", () => {
    const n = nw({
      buckets: [{ ...bucket, id: "n", name: "Rent", kind: "need", savedAmount: 90000 }, { ...bucket, id: "w", name: "Fun", kind: "want", savedAmount: 9000 }, { ...bucket, id: "k", name: "Chit", kind: "chit", savedAmount: 9000 }],
      bucketContributions: [kept(90000, { kind: "cash", label: "x" }, "n"), kept(9000, { kind: "cash", label: "x" }, "w"), kept(9000, { kind: "cash", label: "x" }, "k")],
      goals: [{ id: "g1", name: "Bike", target: 90000, current: 12000 }],
    });
    expect(n.assetLines).toEqual([]);
  });
  it("leaves out archived goals and never counts more than the goal has saved", () => {
    expect(nw({ buckets: [{ ...bucket, status: "archived" }], bucketContributions: [kept(5000, { kind: "cash", label: "x" })] }).assetLines).toEqual([]);
    expect(labels(nw({ buckets: [{ ...bucket, savedAmount: 1000 }], bucketContributions: [kept(5000, { kind: "cash", label: "x" })] }).assetLines)).toEqual(["Saved for Goa trip=1000"]);
  });
});

describe("liquid money — goal savings", () => {
  it("counts goal savings kept in cash or a bank towards job-loss safety, but not 'somewhere else'", () => {
    const snap = computeSnapshot({ ...base, buckets: [{ id: "b1", name: "Emergency", targetAmount: 300000, savedAmount: 300000, status: "active", kind: "goal" }], bucketContributions: [
      { id: "1", bucketId: "b1", amount: 200000, keptIn: { kind: "bank", label: "SBI" } },
      { id: "2", bucketId: "b1", amount: 60000, keptIn: { kind: "cash", label: "Cash at home" } },
      { id: "3", bucketId: "b1", amount: 40000, keptIn: { kind: "other", label: "Relative" } },
    ] } as any, "2026-11", now);
    expect(snap.liquid.total).toBe(260000);
  });
});

describe("net worth — money lent and borrowed", () => {
  it("counts money others owe you, until it is settled", () => {
    const n = nw({ loans: [{ id: "l1", person: "Ravi", amount: 8000, direction: "lent" }, { id: "l2", person: "Asha", amount: 500, direction: "lent", settled: true }, { id: "l3", person: "Mum", amount: 3000, direction: "borrowed" }] });
    expect(labels(n.assetLines)).toEqual(["Lent to Ravi=8000"]);
    expect(labels(n.liabLines)).toEqual(["Borrowed from Mum=3000"]);
    expect(n.value).toBe(5000);
  });
});

describe("net worth — credit card bills", () => {
  const card = { id: "c1", bankName: "HDFC", cardName: "Millennia", last4Digits: "4821", cardType: "credit", dueDate: 22, statementDue: 12500, statementDueFor: "2026-11" };
  it("counts an unpaid statement as money owed", () => {
    expect(labels(nw({ creditCards: [card] }).liabLines)).toEqual(["Millennia card bill=12500"]);
  });
  it("skips the statement when card dues are already entered as a credit-card liability", () => {
    const n = nw({ creditCards: [card], liabilities: [{ id: "x", name: "Card dues", kind: "credit_card", outstanding: 12000, interestRate: 40 }] });
    expect(labels(n.liabLines)).toEqual(["Card dues=12000"]);
  });
  it("still counts an unpaid statement a few weeks after the due date", () => {
    const late = computeSnapshot({ ...base, creditCards: [{ ...card, dueDate: 1, statementDueFor: "2026-11" }] } as any, "2026-11", now).netWorth;
    expect(labels(late.liabLines)).toEqual(["Millennia card bill=12500"]);
  });
  it("ignores a paid bill, an old statement and debit cards", () => {
    expect(nw({ creditCards: [{ ...card, statementPaidFor: "2026-11" }] }).liabLines).toEqual([]);
    expect(nw({ creditCards: [{ ...card, statementDueFor: "2026-09" }] }).liabLines).toEqual([]);
    expect(nw({ creditCards: [{ ...card, cardType: "debit" }] }).liabLines).toEqual([]);
  });
});

describe("net worth — chit funds", () => {
  const chit = { id: "k1", name: "Sharma chit", instalment: 5000, tenure: 20, dueDay: 5, startDate: "2026-06-01", entries: [{ month: 1, paid: 5000, date: "2026-06-05" }, { month: 2, paid: 4600, date: "2026-07-05" }] };
  it("counts what you have paid in while you are still saving", () => {
    expect(labels(nw({ chits: [chit] }).assetLines)).toEqual(["Sharma chit (paid in)=9600"]);
  });
  it("after you take the pot, counts the instalments still to pay as money owed", () => {
    const n = nw({ chits: [{ ...chit, won: { month: 2, amount: 90000, date: "2026-07-10" } }] });
    expect(n.assetLines).toEqual([]);
    expect(labels(n.liabLines)).toEqual(["Sharma chit (instalments left)=90000"]);
  });
  it("keeps counting what you paid in when the chit finished without a pot recorded", () => {
    const done = { ...chit, tenure: 2 };
    expect(labels(nw({ chits: [done] }).assetLines)).toEqual(["Sharma chit (paid in)=9600"]);
  });
  it("ignores closed chits", () => {
    expect(nw({ chits: [{ ...chit, closed: true }] }).assetLines).toEqual([]);
  });
});

describe("net worth — unchanged behaviour", () => {
  it("still adds listed assets, investments, gold and property, minus loans", () => {
    const n = nw({
      assets: [{ id: "a", name: "Savings", kind: "savings", value: 1000 }],
      investments: [{ id: "i", name: "Nifty fund", type: "mutual_fund", currentValue: 2000, investedAmount: 1500 }],
      gold: [{ id: "g", name: "Coin", purchasePrice: 300 }],
      properties: [{ id: "p", name: "Flat", currentValuation: 5000, purchasePrice: 4000 }],
      liabilities: [{ id: "x", name: "Home loan", kind: "home", outstanding: 2500, interestRate: 8 }],
    });
    expect(n.totalAssets).toBe(8300);
    expect(n.totalLiab).toBe(2500);
    expect(n.value).toBe(5800);
    expect(n.hasData).toBe(true);
  });
  it("counts a holding at ₹0 when its value was set to ₹0", () => {
    const n = nw({ investments: [{ id: "i", name: "Crashed stock", type: "stocks", currentValue: 0, investedAmount: 5000 }], assets: [{ id: "a", name: "Crashed stock", kind: "stocks", value: 0 }] });
    expect(n.totalAssets).toBe(0);
  });
  it("does not double the EMI when a loan is entered in both Loans and Net worth", () => {
    const snap = computeSnapshot({ ...base, structuredLoans: [{ id: "l", lenderName: "Bajaj Finance", loanType: "personal_loan", outstandingPrincipal: 100000, emiAmount: 5000 }], liabilities: [{ id: "x", name: "Bajaj Finance", kind: "personal", outstanding: 100000, interestRate: 16, emi: 5000 }] } as any, "2026-11", now);
    expect(snap.totalEmi).toBe(5000);
  });
  it("has no data when nothing is entered", () => {
    expect(nw({}).hasData).toBe(false);
  });
});
