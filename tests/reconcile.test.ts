import { describe, it, expect, beforeEach } from "vitest";
import { reconcile, EMPTIED_KEY } from "../src/app/lib/durableStore";

// Node has no localStorage; a tiny stand-in lets the reconcile scan see an old copy of a collection.
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as any).localStorage = {
    get length() { return store.size; },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});

const idb = (data: Record<string, unknown>) => {
  const writes: string[] = [];
  return {
    writes,
    read: async (k: string) => data[k],
    write: async (k: string, v: unknown) => { writes.push(k); data[k] = v; },
  };
};

describe("reconcile", () => {
  it("restores a collection that is missing on the device from an older copy", async () => {
    store.set("livesync_goals", JSON.stringify([{ id: "g1" }]));
    const db = idb({ goals: [] });
    expect(await reconcile(db.read, db.write)).toEqual(["goals"]);
  });
  it("does not bring back a collection the person emptied on purpose", async () => {
    store.set("livesync_goals", JSON.stringify([{ id: "g1" }]));
    const db = idb({ goals: [], [EMPTIED_KEY]: ["goals"] });
    expect(await reconcile(db.read, db.write)).toEqual([]);
    expect(db.writes).toEqual([]);
  });
});
