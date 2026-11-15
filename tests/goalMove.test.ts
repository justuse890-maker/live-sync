import { describe, it, expect } from "vitest";
import { matchingBucket } from "../src/app/lib/goalMove";

const b = (id: string, name: string, targetAmount: number, status = "active") => ({ id, name, targetAmount, status });

describe("matchingBucket", () => {
  it("finds an existing goal with the same name and target, ignoring case, spaces, date and status", () => {
    const buckets = [b("x", "Bike", 90000), b("y", " goa TRIP ", 50000, "completed")];
    expect(matchingBucket(buckets as any, { name: "Goa trip", target: 50000 })?.id).toBe("y");
  });
  it("prefers an active goal over an archived one", () => {
    const buckets = [b("old", "Goa trip", 50000, "archived"), b("new", "Goa trip", 50000)];
    expect(matchingBucket(buckets as any, { name: "Goa trip", target: 50000 })?.id).toBe("new");
  });
  it("returns nothing when no goal matches", () => {
    expect(matchingBucket([b("x", "Goa trip", 40000)] as any, { name: "Goa trip", target: 50000 })).toBeUndefined();
  });
});
