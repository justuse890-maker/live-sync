import { describe, it, expect } from "vitest";
import { ruleKey, similarEntries, applyRules, upsertRule } from "../src/app/lib/categoryRules";

const tx = (id: string, extra: Record<string, unknown>) => ({ id, title: id, category: "Other", amount: -100, type: "expense", date: "2026-12-05", ...extra }) as any;

describe("ruleKey", () => {
  it("matches the same payee however it was written", () => {
    expect(ruleKey(tx("a", { merchant: "  Rahul  Sharma " }))).toBe(ruleKey(tx("b", { title: "rahul sharma" })));
  });
  it("is empty for entries with no usable name", () => {
    expect(ruleKey(tx("a", { title: "12345", merchant: "" }))).toBe("");
  });
});

describe("similarEntries", () => {
  it("finds other spending from the same payee that has a different category", () => {
    const rows = [tx("r1", { merchant: "Rahul", category: "Transfers" }), tx("r2", { merchant: "Rahul", category: "Rent" }), tx("r3", { merchant: "rahul", category: "Other" }), tx("x", { merchant: "Swiggy" }), tx("in", { merchant: "Rahul", type: "income" }), tx("t", { merchant: "Rahul", isTransfer: true })];
    expect(similarEntries(rows, rows[1], "Rent").map((r: any) => r.id)).toEqual(["r1", "r3"]);
  });
});

describe("rules", () => {
  it("remember one category per payee, replacing an older choice", () => {
    let rules = upsertRule([], tx("a", { merchant: "Rahul" }), "Rent", "2026-12-01");
    rules = upsertRule(rules, tx("b", { merchant: "RAHUL" }), "Family", "2026-12-02");
    expect(rules).toEqual([{ id: ruleKey(tx("a", { merchant: "Rahul" })), key: ruleKey(tx("a", { merchant: "Rahul" })), category: "Family", createdAt: "2026-12-02" }]);
  });
  it("apply to new spending from that payee, and nothing else", () => {
    const rules = upsertRule([], tx("a", { merchant: "Rahul" }), "Rent", "2026-12-01");
    expect(applyRules(tx("n", { merchant: "rahul", category: "Other" }), rules).category).toBe("Rent");
    expect(applyRules(tx("n", { merchant: "Swiggy", category: "Food" }), rules).category).toBe("Food");
    expect(applyRules(tx("n", { merchant: "Rahul", type: "income", category: "Income" }), rules).category).toBe("Income");
  });
});
