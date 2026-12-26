import { describe, it, expect } from "vitest";
import { cleanTextFields } from "../src/app/lib/safeText";

describe("cleanTextFields", () => {
  it("turns numbers into text and drops objects, so search and suggestions can't crash", () => {
    const row = { id: "1", title: 453453, merchant: { name: "x" }, category: "Food", notes: ["a"], amount: -10 } as any;
    const out = cleanTextFields(row);
    expect(out).toEqual({ id: "1", title: "453453", category: "Food", amount: -10 });
    expect(row.title).toBe(453453); // the original is not changed
  });
  it("gives a missing or empty category a name", () => {
    expect(cleanTextFields({ id: "1", category: 5 } as any).category).toBe("5");
    expect(cleanTextFields({ id: "1" } as any).category).toBe("Other");
    expect(cleanTextFields({ id: "1", category: "  " } as any).category).toBe("Other");
  });
  it("returns clean rows untouched", () => {
    const row = { id: "1", title: "Swiggy", merchant: "Swiggy", category: "Food" };
    expect(cleanTextFields(row)).toBe(row);
  });
});
