import { describe, it, expect } from "vitest";
import { yearlyPremium, nextPremiumDue, coverCheck } from "../src/app/lib/insuranceSummary";
import { buildObligations } from "../src/app/lib/obligations";

const now = new Date(2026, 10, 15, 12);
const pol = (extra: Record<string, unknown> = {}) => ({ id: "p", name: "Star Health", type: "health", insurer: "Star", coverageAmount: 500000, premiumAmount: 12000, dueDate: "2026-03-10", membersCovered: [], ...extra });

describe("yearlyPremium", () => {
  it("turns any frequency into a yearly amount; older policies count as yearly", () => {
    expect(yearlyPremium(pol() as any)).toBe(12000);
    expect(yearlyPremium(pol({ premiumAmount: 1000, premiumFrequency: "monthly" }) as any)).toBe(12000);
    expect(yearlyPremium(pol({ premiumAmount: 3000, premiumFrequency: "quarterly" }) as any)).toBe(12000);
    expect(yearlyPremium(pol({ premiumAmount: 6000, premiumFrequency: "half_yearly" }) as any)).toBe(12000);
  });
});

describe("nextPremiumDue", () => {
  it("steps forward by the premium frequency from the first due date", () => {
    expect(nextPremiumDue(pol() as any, now)).toBe("2027-03-10");
    expect(nextPremiumDue(pol({ premiumFrequency: "monthly", dueDate: "2026-03-20" }) as any, now)).toBe("2026-10-20");
    expect(nextPremiumDue(pol({ premiumFrequency: "monthly", dueDate: "2026-03-20", lastPaidFor: "2026-10-20" }) as any, now)).toBe("2026-11-20");
    expect(nextPremiumDue(pol({ premiumFrequency: "quarterly" }) as any, now)).toBe("2026-12-10");
    expect(nextPremiumDue(pol({ premiumFrequency: "half_yearly" }) as any, now)).toBe("2027-03-10");
  });
  it("keeps an unpaid premium as the current one through the insurer's 30-day grace period", () => {
    expect(nextPremiumDue(pol({ premiumFrequency: "yearly", dueDate: "2025-11-01" }) as any, now)).toBe("2026-11-01");
    expect(nextPremiumDue(pol({ premiumFrequency: "yearly", dueDate: "2025-10-01" }) as any, now)).toBe("2027-10-01");
  });
  it("keeps a recently missed premium as the current one until it is marked paid", () => {
    expect(nextPremiumDue(pol({ premiumFrequency: "monthly", dueDate: "2026-01-13" }) as any, now)).toBe("2026-11-13");
    expect(nextPremiumDue(pol({ premiumFrequency: "monthly", dueDate: "2026-01-13", lastPaidFor: "2026-11-13" }) as any, now)).toBe("2026-12-13");
  });
  it("is null when the policy has ended or has no due date", () => {
    expect(nextPremiumDue(pol({ expiryDate: "2026-10-01" }) as any, now)).toBeNull();
    expect(nextPremiumDue(pol({ dueDate: "" }) as any, now)).toBeNull();
  });
});

describe("coverCheck", () => {
  it("suggests term life of about 10 times yearly income when there is none", () => {
    const c = coverCheck({ policies: [pol()] as any, yearlyIncome: 1200000, hasLoans: false }, now);
    expect(c.find((x) => x.id === "life")?.text).toBe("No life cover recorded. If anyone depends on your income, a term plan of about ₹1.2 Cr (10 × your yearly income) is the usual starting point.");
  });
  it("names the gap when life cover is below 10 times income", () => {
    const c = coverCheck({ policies: [pol(), pol({ id: "t", type: "life", coverageAmount: 5000000 })] as any, yearlyIncome: 1200000, hasLoans: false }, now);
    expect(c.find((x) => x.id === "life")?.text).toBe("Life cover is ₹50 lakh, about 4 × your yearly income. 10 × (₹1.2 Cr) is the usual guide.");
  });
  it("warns when there is no health cover, or less than ₹5 lakh", () => {
    expect(coverCheck({ policies: [] as any, yearlyIncome: 0, hasLoans: false }, now).find((x) => x.id === "health")?.text).toBe("No health insurance recorded. One hospital stay can cost lakhs. ₹5 lakh family cover is a sensible minimum.");
    expect(coverCheck({ policies: [pol({ coverageAmount: 200000 })] as any, yearlyIncome: 0, hasLoans: false }, now).find((x) => x.id === "health")?.text).toBe("Health cover is ₹2 lakh. ₹5 lakh family cover is a sensible minimum.");
    expect(coverCheck({ policies: [pol()] as any, yearlyIncome: 0, hasLoans: false }, now).find((x) => x.id === "health")).toBeUndefined();
  });
  it("mentions loans when there is no life cover", () => {
    expect(coverCheck({ policies: [pol()] as any, yearlyIncome: 0, hasLoans: true }, now).find((x) => x.id === "life")?.text).toBe("No life cover recorded, and you have loans. If someone depends on your income or co-signed a loan, a term plan at least as big as the loans protects them.");
  });
  it("flags policies ending within 30 days", () => {
    expect(coverCheck({ policies: [pol({ expiryDate: "2026-12-01" })] as any, yearlyIncome: 0, hasLoans: false }, now).find((x) => x.id === "expiry:p")?.text).toBe("Star Health ends on 1 Dec 2026. Renew it before then so you're not left without cover.");
  });
});

describe("buildObligations — insurance", () => {
  const empty = { notes: [], structuredLoans: [], subscriptions: [], creditCards: [], insurance: [], householdReminders: [], societyNotices: [], loans: [] };
  it("uses the premium frequency and skips a premium already marked paid", () => {
    const due = (p: any) => buildObligations({ ...empty, insurance: [p] } as any, 45, 10, now).filter((o) => o.source === "insurance").map((o) => `${o.dueAt.getFullYear()}-${String(o.dueAt.getMonth() + 1).padStart(2, "0")}-${String(o.dueAt.getDate()).padStart(2, "0")}`);
    expect(due(pol({ premiumFrequency: "monthly", dueDate: "2026-03-20" }))).toEqual(["2026-10-20"]);
    expect(due(pol({ dueDate: "2025-11-01" }))).toEqual(["2026-11-01"]);
    expect(due(pol({ premiumFrequency: "monthly", dueDate: "2026-01-13", lastPaidFor: "2026-11-13" }))).toEqual(["2026-12-13"]);
    expect(due(pol())).toEqual([]);
  });
});
