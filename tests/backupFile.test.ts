import { describe, it, expect } from "vitest";
import { makeBackupFile, openBackupFile, readBackupHeader, mergeCollections, backupFileName } from "../src/app/lib/backupFile";

const data = {
  transactions: [{ id: "a", title: "Swiggy", amount: -400 }, { id: "b", title: "Salary", amount: 85000 }],
  notes: [{ id: "n1", text: "Pay rent" }],
  goals: [],
  __auth_session__: [{ token: "secret" }],
};

describe("backup file", () => {
  it("round-trips with the right password, leaving out sign-in data and empty lists", async () => {
    const file = await makeBackupFile(data, "hunter22", new Date("2026-12-12T10:00:00Z"));
    expect(file).not.toContain("Swiggy");
    expect(file).not.toContain("secret");
    expect(readBackupHeader(file)).toEqual({ createdAt: "2026-12-12T10:00:00.000Z", counts: { transactions: 2, notes: 1 } });
    expect(await openBackupFile(file, "hunter22")).toEqual({ transactions: data.transactions, notes: data.notes });
  });

  it("refuses a wrong password", async () => {
    const file = await makeBackupFile(data, "hunter22");
    await expect(openBackupFile(file, "hunter23")).rejects.toThrow("Wrong password");
  });

  it("refuses other files, including family view files", () => {
    expect(() => readBackupHeader("not json")).toThrow("isn't a LiveSync backup");
    expect(() => readBackupHeader(JSON.stringify({ kind: "livesync-family-view", data: "x" }))).toThrow("isn't a LiveSync backup");
  });

  it("won't make an empty backup", async () => {
    await expect(makeBackupFile({ goals: [] }, "hunter22")).rejects.toThrow("nothing to back up");
  });

  it("names the file by date", () => {
    expect(backupFileName(new Date(2026, 11, 5))).toBe("LiveSync-backup-2026-12-05.json");
  });
});

describe("merging a backup into the phone", () => {
  it("adds missing entries and never removes what's on the phone", () => {
    const phone = { transactions: [{ id: "c", title: "New on phone" }] };
    const { merged, added } = mergeCollections(phone, { transactions: [{ id: "a" }, { id: "b" }], notes: [{ id: "n1" }] });
    expect(merged.transactions.map((t: any) => t.id)).toEqual(["c", "a", "b"]);
    expect(merged.notes).toHaveLength(1);
    expect(added).toBe(3);
  });

  it("keeps whichever copy of the same entry was changed last", () => {
    const phone = { transactions: [{ id: "a", title: "old", updatedAt: "2026-12-01T00:00:00Z" }, { id: "b", title: "phone newer", updatedAt: "2026-12-10T00:00:00Z" }] };
    const backup = { transactions: [{ id: "a", title: "backup newer", updatedAt: "2026-12-05T00:00:00Z" }, { id: "b", title: "backup older", updatedAt: "2026-12-02T00:00:00Z" }] };
    const { merged, updated } = mergeCollections(phone, backup);
    expect(merged.transactions.map((t: any) => t.title)).toEqual(["backup newer", "phone newer"]);
    expect(updated).toBe(1);
  });

  it("restoring the same file twice changes nothing the second time", () => {
    const backup = { transactions: [{ id: "a" }], settings: [{ theme: "dark" }] };
    const once = mergeCollections({}, backup).merged;
    const twice = mergeCollections(once, backup);
    expect(twice.merged).toEqual(once);
    expect(twice.added + twice.updated).toBe(0);
  });
});
