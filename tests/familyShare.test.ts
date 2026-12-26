import { describe, it, expect } from "vitest";
import {
  makeShareCode, normaliseCode, buildSnapshot, encryptSnapshot, decryptShare, seriesIdFor,
  DEFAULT_SECTIONS, ShareError, SHARE_ALPHABET,
} from "../src/app/lib/familyShare";

const now = new Date(2026, 10, 29, 12);
const tx = (id: string, date: string, extra: Record<string, unknown> = {}) =>
  ({ id, title: id, category: "Food", amount: -500, type: "expense", date, notes: "private note", payments: [{ mode: "upi", amount: 500 }], ...extra });
const sources = {
  transactions: [tx("old", "2026-05-01"), tx("recent", "2026-11-20"), tx("move", "2026-11-21", { isTransfer: true })],
  bills: [{ title: "Rent", amount: 22000, dueAt: "2026-12-02", overdue: false }],
  cards: [{ id: "c1", label: "HDFC Millennia", bankName: "HDFC", last4Digits: "4821" }],
  goals: [{ name: "Goa trip", target: 60000, saved: 18000 }],
  split: { groups: [], entries: [] },
  networth: { assets: [{ label: "Savings", value: 1000 }], liabilities: [], total: 1000 },
  investments: { holdings: [], sips: [] },
  loans: { structured: [], personal: [] },
  insurance: [],
};
const opts = (extra: Record<string, unknown> = {}) => ({ sharerName: "Nitesh", recipient: "Priya", seriesId: "dev1:priya", sections: DEFAULT_SECTIONS, rangeMonths: 3, expiresInDays: 30, ...extra });

describe("share code", () => {
  it("is 10 safe characters shown as XXXX-XXXX-XX", () => {
    for (let i = 0; i < 50; i++) {
      const code = makeShareCode();
      expect(code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{2}$/);
      expect([...code.replace(/-/g, "")].every((c) => SHARE_ALPHABET.includes(c))).toBe(true);
    }
    expect(SHARE_ALPHABET).not.toMatch(/[01OIL]/);
  });
  it("accepts lower case, spaces and dashes when typed", () => {
    expect(normaliseCode(" k7qf-m2xp 9r ")).toBe("K7QFM2XP9R");
  });
});

describe("buildSnapshot", () => {
  it("includes only the ticked sections", () => {
    const s = buildSnapshot(sources as any, opts({ sections: ["activity", "goals"] }) as any, now);
    expect(Object.keys(s.data).sort()).toEqual(["activity", "goals"]);
    expect(s.sections).toEqual(["activity", "goals"]);
  });
  it("keeps transactions in the date range, drops own-account transfers and notes", () => {
    const s = buildSnapshot(sources as any, opts() as any, now);
    expect((s.data.activity as any[]).map((t) => t.id)).toEqual(["recent"]);
    expect((s.data.activity as any[])[0].notes).toBeUndefined();
    expect(buildSnapshot(sources as any, opts({ rangeMonths: 0 }) as any, now).data.activity).toHaveLength(2);
  });
  it("stamps who, when and the expiry", () => {
    const s = buildSnapshot(sources as any, opts({ expiresInDays: 7 }) as any, now);
    expect(s).toMatchObject({ sharerName: "Nitesh", recipient: "Priya", seriesId: "dev1:priya" });
    expect(new Date(s.expiresAt).getTime() - new Date(s.createdAt).getTime()).toBe(7 * 86_400_000);
  });
  it("never includes net worth, investments, loans or insurance unless ticked", () => {
    const s = buildSnapshot(sources as any, opts() as any, now);
    expect(["networth", "investments", "loans", "insurance"].some((k) => k in s.data)).toBe(false);
  });
});

describe("encrypt and decrypt", () => {
  it("opens with the right code, typed any way", async () => {
    const snap = buildSnapshot(sources as any, opts() as any, now);
    const file = await encryptSnapshot(snap, "K7QF-M2XP-9R");
    expect(file.format).toBe("livesync-family-view");
    expect(JSON.stringify(file)).not.toContain("Goa trip");
    const back = await decryptShare(JSON.stringify(file), "k7qf m2xp 9r", now);
    expect(back.data.goals).toEqual(snap.data.goals);
  });
  it("refuses a wrong code", async () => {
    const file = await encryptSnapshot(buildSnapshot(sources as any, opts() as any, now), "K7QF-M2XP-9R");
    await expect(decryptShare(JSON.stringify(file), "K7QF-M2XP-9S", now)).rejects.toMatchObject({ code: "wrong_code" });
  });
  it("refuses a tampered file", async () => {
    const file = await encryptSnapshot(buildSnapshot(sources as any, opts() as any, now), "K7QF-M2XP-9R");
    const bytes = file.data.split("");
    bytes[10] = bytes[10] === "A" ? "B" : "A";
    await expect(decryptShare(JSON.stringify({ ...file, data: bytes.join("") }), "K7QF-M2XP-9R", now)).rejects.toMatchObject({ code: "wrong_code" });
  });
  it("refuses an expired share", async () => {
    const file = await encryptSnapshot(buildSnapshot(sources as any, opts({ expiresInDays: 7 }) as any, now), "K7QF-M2XP-9R");
    const later = new Date(2026, 11, 7, 12);
    await expect(decryptShare(JSON.stringify(file), "K7QF-M2XP-9R", later)).rejects.toMatchObject({ code: "expired" });
  });
  it("says when a file is not a share, or needs a newer app", async () => {
    await expect(decryptShare("{\"hello\":1}", "X", now)).rejects.toMatchObject({ code: "not_a_share" });
    await expect(decryptShare("not json", "X", now)).rejects.toMatchObject({ code: "not_a_share" });
    const file = await encryptSnapshot(buildSnapshot(sources as any, opts() as any, now), "K7QF-M2XP-9R");
    await expect(decryptShare(JSON.stringify({ ...file, v: 2 }), "K7QF-M2XP-9R", now)).rejects.toMatchObject({ code: "newer_version" });
    expect(new ShareError("expired").message).toContain("expired");
  });
});

describe("seriesIdFor", () => {
  it("is the same for the same person however the name is typed", () => {
    expect(seriesIdFor("dev1", " Priya ")).toBe(seriesIdFor("dev1", "priya"));
    expect(seriesIdFor("dev1", "Priya")).not.toBe(seriesIdFor("dev2", "Priya"));
  });
});
