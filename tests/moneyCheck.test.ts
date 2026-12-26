import { describe, it, expect } from "vitest";
import { moneyCheck } from "../src/app/lib/moneyCheck";

const month = (income: number, expense: number) => ({ key: "", label: "", income, expense, net: income - expense, txCount: 1 });
const base = {
  runwayMonths: 4, liquid: 200000, avgMonthlyExpense: 50000, avgMonthlyIncome: 80000, totalEmi: 0,
  series: [month(0, 0), month(0, 0), month(0, 0), month(80000, 50000), month(80000, 52000), month(80000, 48000)],
  totalAssets: 500000, totalLiab: 0, cards: [], coverNotes: [],
};
const find = (r: ReturnType<typeof moneyCheck>, id: string) => r.checks.find((c) => c.id === id);

describe("moneyCheck — job-loss safety", () => {
  it("is red under one month of savings", () => {
    const c = find(moneyCheck({ ...base, runwayMonths: 0.6, liquid: 30000 }), "runway")!;
    expect(c.level).toBe("red");
    expect(c.title).toBe("Savings would last 0.6 months without income");
  });
  it("is amber under three months and names the 3–6 month target", () => {
    const c = find(moneyCheck({ ...base, runwayMonths: 2 }), "runway")!;
    expect(c.level).toBe("amber");
    expect(c.detail).toContain("₹1,50,000–₹3,00,000");
  });
  it("is green at three months or more", () => {
    expect(find(moneyCheck(base), "runway")!.level).toBe("green");
  });
  it("is unknown when savings or spending is missing", () => {
    expect(find(moneyCheck({ ...base, runwayMonths: null, liquid: 0 }), "runway")!.level).toBe("unknown");
  });
});

describe("moneyCheck — EMIs", () => {
  it("is red above half of income, amber from 30%, green below", () => {
    expect(find(moneyCheck({ ...base, totalEmi: 44000 }), "emi")!).toMatchObject({ level: "red", title: "EMIs take 55% of your income" });
    expect(find(moneyCheck({ ...base, totalEmi: 28000 }), "emi")!.level).toBe("amber");
    expect(find(moneyCheck({ ...base, totalEmi: 12000 }), "emi")!.level).toBe("green");
  });
  it("says nothing with no EMIs, and asks for income when it is missing", () => {
    expect(find(moneyCheck(base), "emi")).toBeUndefined();
    expect(find(moneyCheck({ ...base, totalEmi: 10000, avgMonthlyIncome: null }), "emi")!.level).toBe("unknown");
  });
});

describe("moneyCheck — spending more than earning", () => {
  it("is red when it happened in 2 of the last 3 months with income", () => {
    const c = find(moneyCheck({ ...base, series: [month(0, 0), month(0, 0), month(80000, 90000), month(80000, 70000), month(80000, 85000), month(0, 0)] }), "overspend")!;
    expect(c).toMatchObject({ level: "red", title: "Spent more than you earned in 2 of the last 3 months" });
  });
  it("leaves out the month in progress, since salary may not have arrived yet", () => {
    const c = find(moneyCheck({ ...base, series: [month(0, 0), month(0, 0), month(80000, 50000), month(80000, 50000), month(80000, 50000), month(500, 30000)] }), "overspend")!;
    expect(c.level).toBe("green");
    expect(c.title).toBe("Spent less than you earned in each of the last 3 months");
  });
  it("is green when every recent month stayed within income", () => {
    expect(find(moneyCheck(base), "overspend")!.level).toBe("green");
  });
});

describe("moneyCheck — cards and debt", () => {
  const card = (extra: Record<string, unknown>) => ({ id: "c", label: "HDFC Millennia", status: "due", due: null, dueInDays: 8, dueOn: "2026-11-22", cycleFrom: "2026-11-05", spentThisCycle: 0, limitUsedPct: 10, ...extra });
  it("flags an overdue card bill as red", () => {
    expect(find(moneyCheck({ ...base, cards: [card({ status: "overdue", dueInDays: -2 })] as any }), "card:c")!).toMatchObject({ level: "red", title: "HDFC Millennia bill is overdue" });
  });
  it("flags heavy card use as red from 75% and amber from 30%", () => {
    const heavy = find(moneyCheck({ ...base, cards: [card({ limitUsedPct: 82 })] as any }), "card:c")!;
    expect(heavy).toMatchObject({ level: "red", title: "HDFC Millennia: 82% of the limit used this cycle" });
    expect(heavy.detail).not.toContain("sign of borrowing");
    expect(find(moneyCheck({ ...base, cards: [card({ limitUsedPct: 40 })] as any }), "card:c")!.level).toBe("amber");
    expect(find(moneyCheck({ ...base, cards: [card({ limitUsedPct: 10 })] as any }), "card:c")).toBeUndefined();
  });
  it("is red when you owe more than you own", () => {
    expect(find(moneyCheck({ ...base, totalAssets: 100000, totalLiab: 400000 }), "debt")!).toMatchObject({ level: "red", title: "You owe more than you own" });
    expect(find(moneyCheck(base), "debt")).toBeUndefined();
  });
});

describe("moneyCheck — insurance and the overall picture", () => {
  it("turns missing-cover warnings into amber checks, ignoring softer notes", () => {
    const r = moneyCheck({ ...base, coverNotes: [{ id: "health", level: "warn", text: "No health insurance recorded." }, { id: "life", level: "info", text: "Life cover is low." }] });
    expect(find(r, "cover:health")!).toMatchObject({ level: "amber", title: "No health insurance", detail: "No health insurance recorded." });
    expect(find(r, "cover:life")).toBeUndefined();
  });
  it("orders red first and counts the flags", () => {
    const r = moneyCheck({ ...base, runwayMonths: 0.5, totalEmi: 28000 });
    expect(r.checks[0].id).toBe("runway");
    expect(r.red).toBe(1);
    expect(r.amber).toBe(1);
    expect(r.headline).toBe("Savings would last 0.5 months without income");
  });
  it("says it needs more data, not all clear, when nothing can be checked", () => {
    const r = moneyCheck({ ...base, runwayMonths: null, liquid: 0, avgMonthlyExpense: null, avgMonthlyIncome: null, series: [] });
    expect(r.headline).toBe("Add income, spending and savings to get your money check");
    expect(r.known).toBe(0);
  });
  it("does not promise safety when savings are healthy", () => {
    expect(find(moneyCheck({ ...base, runwayMonths: 8 }), "runway")!.detail).not.toContain("without borrowing");
  });
  it("mentions an unrecorded home or asset when debts exceed what is owned", () => {
    expect(find(moneyCheck({ ...base, totalAssets: 100000, totalLiab: 400000 }), "debt")!.detail).toContain("If a loan paid for a home or vehicle");
  });
  it("has a calm headline when nothing is wrong", () => {
    expect(moneyCheck(base).headline).toBe("No red flags in what you've recorded");
  });
});
