/**
 * familyShare.ts — read-only family views shared as an encrypted file.
 *
 * The sharer picks what to include; the app builds a snapshot, encrypts it with a key derived from a
 * one-time 10-character code (PBKDF2-SHA-256, 310,000 rounds → AES-GCM 256), and hands the file to the
 * phone's share sheet. The code is shown once and never stored. No server is involved: only someone with
 * both the file and the code can read it. Expiry is inside the encrypted part, and the app enforces it
 * (encryption cannot enforce time). See docs/superpowers/specs/2026-11-29-family-view-sharing-design.md.
 */

export const SHARE_FORMAT = "livesync-family-view";
export const SHARE_VERSION = 1;
const AAD = new TextEncoder().encode(`${SHARE_FORMAT}:v${SHARE_VERSION}`);
const ITERATIONS = 310_000;

/** No 0/O, 1/I/L, so a code read aloud or copied by hand is not misread. */
export const SHARE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export type ShareSection = "activity" | "bills" | "cards" | "goals" | "split" | "networth" | "investments" | "loans" | "insurance";

export const SECTION_LABELS: Record<ShareSection, string> = {
  activity: "Activity (transactions)",
  bills: "Bills and reminders",
  cards: "Cards",
  goals: "Goals",
  split: "Split groups",
  networth: "Net worth",
  investments: "Investments and SIPs",
  loans: "Loans",
  insurance: "Insurance",
};
export const ALL_SECTIONS = Object.keys(SECTION_LABELS) as ShareSection[];
export const DEFAULT_SECTIONS: ShareSection[] = ["activity", "bills", "cards", "goals", "split"];

/** Shaped data per section, prepared by the caller from the store. */
export type ShareSources = {
  transactions: Array<Record<string, unknown> & { date: string; isTransfer?: boolean }>;
  bills: unknown[];
  cards: unknown[];
  goals: unknown[];
  split: unknown;
  networth: unknown;
  investments: unknown;
  loans: unknown;
  insurance: unknown[];
};

export type ShareOptions = {
  sharerName: string;
  recipient: string;
  seriesId: string;
  sections: ShareSection[];
  /** 0 = everything. */
  rangeMonths: number;
  expiresInDays: number;
};

export type FamilySnapshot = {
  shareId: string;
  seriesId: string;
  createdAt: string;
  expiresAt: string;
  sharerName: string;
  recipient: string;
  rangeMonths: number;
  sections: ShareSection[];
  data: Partial<Record<ShareSection, unknown>>;
};

export type ShareFile = {
  format: typeof SHARE_FORMAT;
  v: number;
  kdf: { name: "PBKDF2"; hash: "SHA-256"; iterations: number; salt: string };
  cipher: { name: "AES-GCM"; iv: string };
  data: string;
};

export type ShareErrorCode = "not_a_share" | "newer_version" | "wrong_code" | "expired";
const ERROR_TEXT: Record<ShareErrorCode, string> = {
  not_a_share: "This isn't a LiveSync family view file, or it's damaged.",
  newer_version: "This file needs a newer version of LiveSync. Update the app and try again.",
  wrong_code: "That code doesn't open this file. Check it with the person who sent it.",
  expired: "This view has expired. Ask for a new share.",
};
export class ShareError extends Error {
  constructor(public code: ShareErrorCode, message = ERROR_TEXT[code]) { super(message); this.name = "ShareError"; }
}

const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const toB64 = (bytes: Uint8Array) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const newId = () => { try { return crypto.randomUUID(); } catch { return toB64(randomBytes(12)); } };

/** A fresh unlock code: 10 characters (~49 bits), shown as XXXX-XXXX-XX. */
export function makeShareCode(): string {
  const chars: string[] = [];
  // Rejection sampling so every character is equally likely.
  while (chars.length < 10) {
    for (const b of randomBytes(16)) {
      if (b < 248 && chars.length < 10) chars.push(SHARE_ALPHABET[b % SHARE_ALPHABET.length]);
    }
  }
  const c = chars.join("");
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
}

/** What the person typed, reduced to the 10 code characters. */
export const normaliseCode = (typed: string) => String(typed ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Stable for one sharer and one recipient, so sharing again replaces the viewer's older copy. */
export const seriesIdFor = (deviceKey: string, recipient: string) => `${deviceKey}:${String(recipient ?? "").trim().toLowerCase().replace(/\s+/g, " ")}`;

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const TX_FIELDS = ["id", "title", "merchant", "category", "amount", "type", "date", "payments", "creditCardId"] as const;

export function buildSnapshot(sources: ShareSources, opts: ShareOptions, now: Date = new Date()): FamilySnapshot {
  const sections = ALL_SECTIONS.filter((s) => opts.sections.includes(s));
  const from = opts.rangeMonths > 0 ? ymd(new Date(now.getFullYear(), now.getMonth() - opts.rangeMonths, now.getDate())) : "";
  const data: FamilySnapshot["data"] = {};
  for (const s of sections) {
    if (s === "activity") {
      data.activity = sources.transactions
        .filter((t) => !t.isTransfer && String(t.date).slice(0, 10) >= from)
        .map((t) => Object.fromEntries(TX_FIELDS.filter((f) => t[f] !== undefined).map((f) => [f, t[f]])));
    } else {
      data[s] = sources[s];
    }
  }
  const createdAt = now.toISOString();
  return {
    shareId: newId(), seriesId: opts.seriesId, createdAt,
    expiresAt: new Date(now.getTime() + opts.expiresInDays * 86_400_000).toISOString(),
    sharerName: opts.sharerName.trim(), recipient: opts.recipient.trim(), rangeMonths: opts.rangeMonths, sections, data,
  };
}

async function keyFrom(code: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(normaliseCode(code)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function encryptSnapshot(snapshot: FamilySnapshot, code: string): Promise<ShareFile> {
  const salt = randomBytes(16), iv = randomBytes(12);
  const key = await keyFrom(code, salt, ITERATIONS);
  const plain = new TextEncoder().encode(JSON.stringify(snapshot));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: AAD }, key, plain));
  return {
    format: SHARE_FORMAT, v: SHARE_VERSION,
    kdf: { name: "PBKDF2", hash: "SHA-256", iterations: ITERATIONS, salt: toB64(salt) },
    cipher: { name: "AES-GCM", iv: toB64(iv) },
    data: toB64(cipher),
  };
}

/** Opens a share file's text with the code. Throws ShareError with a plain-language message. */
export async function decryptShare(fileText: string, code: string, now: Date = new Date()): Promise<FamilySnapshot> {
  let file: Partial<ShareFile>;
  try { file = JSON.parse(fileText); } catch { throw new ShareError("not_a_share"); }
  if (!file || file.format !== SHARE_FORMAT || typeof file.data !== "string" || !file.kdf?.salt || !file.cipher?.iv) throw new ShareError("not_a_share");
  if (typeof file.v !== "number" || file.v > SHARE_VERSION) throw new ShareError("newer_version");
  const iterations = Number(file.kdf.iterations);
  if (!Number.isInteger(iterations) || iterations < 100_000 || iterations > 5_000_000) throw new ShareError("not_a_share");

  let plain: ArrayBuffer;
  try {
    const key = await keyFrom(code, fromB64(file.kdf.salt), iterations);
    plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(file.cipher.iv), additionalData: AAD }, key, fromB64(file.data));
  } catch {
    throw new ShareError("wrong_code");
  }
  let snap: FamilySnapshot;
  try { snap = JSON.parse(new TextDecoder().decode(plain)); } catch { throw new ShareError("not_a_share"); }
  if (!snap || !snap.seriesId || !snap.expiresAt || typeof snap.data !== "object") throw new ShareError("not_a_share");
  if (new Date(snap.expiresAt).getTime() <= now.getTime()) {
    throw new ShareError("expired", `This view expired on ${new Date(snap.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}. Ask for a new share.`);
  }
  return snap;
}
