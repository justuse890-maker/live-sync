import { describe, expect, it } from "vitest";
import { getAccountSummary } from "../src/app/lib/intelligence";
import type { Tx } from "../src/app/store";

describe("account transaction summary", () => {
  it("keeps transfers in the entry count without treating them as income or spending", () => {
    const base = { date: "2026-11-28", accountId: "savings", category: "Food", title: "entry" };
    const entries = [
      { ...base, id: "income", type: "income", amount: 500 },
      { ...base, id: "expense", type: "expense", amount: -100 },
      { ...base, id: "transfer-in", type: "income", amount: 2000, isTransfer: true },
      { ...base, id: "transfer-out", type: "expense", amount: -1000, category: "Transfer", isTransfer: true },
    ] as Tx[];
    expect(getAccountSummary(entries, "savings")).toMatchObject({ income: 500, expense: 100, txCount: 4, topCategory: "Food" });
  });
});

