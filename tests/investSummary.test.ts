import { describe, it, expect } from "vitest";
import { investMix, sipFutureRange, nextSipDate, valueCheck, monthlySipTotal } from "../src/app/lib/investSummary";

const inv = (type: string, investedAmount: number, currentValue: number) => ({ id: type, name: type, type, investedAmount, currentValue, purchaseDate: "2025-01-01" });

describe("investMix", () => {
  it("splits holdings into market-linked and fixed-return money by current value", () => {
    const m = investMix([inv("mutual_fund", 40000, 50000), inv("stocks", 20000, 25000), inv("fixed_deposit", 25000, 25000), inv("ppf", 0, 0)] as any);
    expect(m).toEqual({ total: 100000, invested: 85000, gain: 15000, gainPct: 17.6, marketLinked: 75000, fixed: 25000, other: 0, marketPct: 75, fixedPct: 25, otherPct: 0 });
  });
  it("puts ELSS and NPS with market-linked (NPS can hold up to 75% equity), PPF with fixed, unknown in other", () => {
    const m = investMix([inv("elss", 1, 10), inv("nps", 1, 10), inv("ppf", 1, 10), inv("other", 1, 10)] as any);
    expect([m.marketLinked, m.fixed, m.other]).toEqual([20, 10, 10]);
  });
  it("counts a holding at ₹0 when its value was set to ₹0", () => {
    expect(investMix([inv("stocks", 5000, 0)] as any).total).toBe(0);
  });
  it("uses the invested amount when no current value was entered", () => {
    expect(investMix([{ ...inv("mutual_fund", 5000, 0), currentValue: undefined }] as any).total).toBe(5000);
  });
  it("is all zero with nothing entered", () => {
    expect(investMix([])).toEqual({ total: 0, invested: 0, gain: 0, gainPct: null, marketLinked: 0, fixed: 0, other: 0, marketPct: 0, fixedPct: 0, otherPct: 0 });
  });
});

describe("monthlySipTotal", () => {
  it("counts quarterly SIPs as a third per month", () => {
    expect(monthlySipTotal([{ amount: 3000, frequency: "monthly" }, { amount: 6000, frequency: "quarterly" }] as any)).toBe(5000);
  });
});

describe("sipFutureRange", () => {
  it("gives a low and high estimate for a monthly amount over a number of years", () => {
    // ₹5,000 a month for 10 years at 8% and 12% a year, paid at the start of each month.
    expect(sipFutureRange(5000, 10)).toEqual({ paidIn: 600000, low: 920828, high: 1161695, lowRate: 8, highRate: 12 });
  });
  it("is null for nothing to invest", () => {
    expect(sipFutureRange(0, 10)).toBeNull();
    expect(sipFutureRange(5000, 0)).toBeNull();
  });
});

describe("nextSipDate", () => {
  const now = new Date(2026, 10, 15, 12);
  it("is this month when the day has not passed, otherwise next month", () => {
    expect(nextSipDate({ deductionDate: 20, frequency: "monthly", startDate: "2026-01-20" } as any, now)).toBe("2026-11-20");
    expect(nextSipDate({ deductionDate: 5, frequency: "monthly", startDate: "2026-01-05" } as any, now)).toBe("2026-12-05");
  });
  it("steps in three-month jumps from the start month for quarterly SIPs", () => {
    expect(nextSipDate({ deductionDate: 10, frequency: "quarterly", startDate: "2026-02-10" } as any, now)).toBe("2027-02-10");
    expect(nextSipDate({ deductionDate: 25, frequency: "quarterly", startDate: "2026-02-10" } as any, now)).toBe("2026-11-25");
  });
  it("waits for the start date when it is in the future", () => {
    expect(nextSipDate({ deductionDate: 3, frequency: "monthly", startDate: "2027-03-01" } as any, now)).toBe("2027-03-03");
  });
});

describe("valueCheck", () => {
  it("flags values that look like a typing slip", () => {
    expect(valueCheck(7678, 76768)).toBe("That's about 10× what you put in. Check the current value is right.");
    expect(valueCheck(10000, 1000)).toBe("That's a 90% fall. Check the current value is right.");
  });
  it("stays quiet for ordinary gains and losses", () => {
    expect(valueCheck(10000, 13000)).toBeNull();
    expect(valueCheck(10000, 8000)).toBeNull();
    expect(valueCheck(0, 5000)).toBeNull();
  });
});
