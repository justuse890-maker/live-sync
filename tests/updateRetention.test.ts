import { describe, expect, it, vi } from "vitest";
import { dedupeList, txKey, type Tx } from "../src/app/store";
import { executeRestore } from "../src/app/lib/recovery";
import { loadFromCache, saveToCache } from "../src/app/lib/localCache";

vi.mock("../src/app/lib/localCache", () => ({
  loadFromCache: vi.fn(), saveToCache: vi.fn(), openDB: vi.fn(),
}));

const fare = { title: "Bus fare", date: "2026-11-20", category: "Travel", type: "expense", amount: -50 } as const;
const morning: Tx = { ...fare, id: "morning" };
const evening: Tx = { ...fare, id: "evening" };

describe("persisted ledger identity across updates", () => {
  it("keeps two identical purchases through repeated startup merges", () => {
    const saved = [morning, evening];
    const first = dedupeList([...saved, ...saved], txKey);
    expect(dedupeList([...first, ...saved], txKey)).toEqual(saved);
  });

  it("still collapses copies of legacy rows without IDs", () => {
    expect(dedupeList([fare as Tx, fare as Tx], txKey)).toEqual([fare]);
  });

  it("restores the second purchase while preserving an edited live record", async () => {
    const edited = { ...morning, amount: -55 };
    vi.mocked(loadFromCache).mockImplementation(async key => key === "transactions" ? [edited] : []);
    await executeRestore({
      recoveredTx: [morning, evening], recoveredCollections: {},
    } as Parameters<typeof executeRestore>[0]);
    const saved = vi.mocked(saveToCache).mock.calls.find(([key]) => key === "transactions")?.[1];
    expect(saved).toHaveLength(2);
    expect(saved).toEqual(expect.arrayContaining([edited, evening]));
  });
});
