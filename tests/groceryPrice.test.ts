import { describe, expect, it } from "vitest";
import { comparePrice, unitPrice, type PriceEntry } from "../src/app/lib/groceryPrice";

const item = (date: string, price: number, qty: number, unit: string): PriceEntry =>
  ({ id: date, name: "Rice", store: "Shop", date, price, qty, unit });

describe("grocery price comparison", () => {
  it("normalizes grams to kilograms and reports a rise since the earlier purchase", () => {
    const result = comparePrice([item("2026-11-28", 60, 500, "g"), item("2026-10-20", 100, 1, "kg")], "rice", "kg", 1);
    expect(unitPrice(result!.latest)).toEqual({ unit: "kg", value: 120 });
    expect(result!.change).toBe(20);
  });

  it("does not compare unrelated units or prices less than a month apart", () => {
    const result = comparePrice([item("2026-11-28", 60, 1, "pack"), item("2026-11-10", 50, 1, "pack"), item("2025-01-01", 50, 1, "kg")], "rice", "pack", 1);
    expect(result!.previous).toBeNull();
  });

  it("uses the last day of the month when subtracting a month", () => {
    const result = comparePrice([item("2024-03-31", 90, 1, "kg"), item("2024-02-29", 100, 1, "kg")], "rice", "kg", 1);
    expect(result!.change).toBe(-10);
  });
});

