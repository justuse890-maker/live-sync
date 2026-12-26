import { describe, it, expect } from "vitest";
import { whereKept, keptInLabel, NOT_RECORDED } from "../src/app/lib/keptIn";

describe("whereKept", () => {
  it("adds up a goal's savings by where the money is kept, largest first", () => {
    const rows = [
      { amount: 3000, keptIn: { kind: "asset", assetId: "a1", label: "HDFC savings" } },
      { amount: 2000, keptIn: { kind: "cash", label: "Cash at home" } },
      { amount: 1500, keptIn: { kind: "asset", assetId: "a1", label: "HDFC savings" } },
      { amount: 89 },
    ];
    expect(whereKept(rows as any)).toEqual([
      { label: "HDFC savings", amount: 4500, counted: "Counted in net worth as that account's balance" },
      { label: "Cash at home", amount: 2000, counted: "Counted in net worth as goal savings" },
      { label: NOT_RECORDED, amount: 89, counted: "Not counted in net worth until you say where it is" },
    ]);
  });
  it("is empty with no savings and ignores zero or bad amounts", () => {
    expect(whereKept([])).toEqual([]);
    expect(whereKept([{ amount: 0 }, { amount: NaN }] as any)).toEqual([]);
  });
});

describe("keptInLabel", () => {
  it("names the place, or says it was not recorded", () => {
    expect(keptInLabel({ kind: "bank", label: "SBI savings" })).toBe("SBI savings");
    expect(keptInLabel(undefined)).toBe(NOT_RECORDED);
    expect(keptInLabel({ kind: "other", label: "  " })).toBe(NOT_RECORDED);
  });
});
