/**
 * backupFile.ts — a password-locked backup file the person keeps themselves.
 * Used to move to a new phone, or to the Play Store version of the app, without losing data.
 *
 * The file is JSON so phones recognise it, but the records inside are encrypted
 * (AES-256-GCM, key from the password). Only the date and record counts are readable.
 */
import { encryptData, decryptData } from "./crypto";

export const BACKUP_KIND = "livesync-backup";
export type Collections = Record<string, any[]>;
export type BackupHeader = { createdAt: string; counts: Record<string, number> };

const toBase64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export const backupFileName = (d = new Date()) =>
  `LiveSync-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;

/** Records worth backing up: real collections with at least one row. */
export function backupCollections(all: Collections): Collections {
  return Object.fromEntries(Object.entries(all).filter(([k, rows]) => !k.startsWith("__") && Array.isArray(rows) && rows.length > 0));
}

export async function makeBackupFile(all: Collections, password: string, now = new Date()): Promise<string> {
  const data = backupCollections(all);
  if (!Object.keys(data).length) throw new Error("There is nothing to back up yet.");
  const counts = Object.fromEntries(Object.entries(data).map(([k, rows]) => [k, rows.length]));
  const sealed = await encryptData(JSON.stringify(data), password);
  return JSON.stringify({ app: "LiveSync AI", kind: BACKUP_KIND, version: 1, createdAt: now.toISOString(), counts, data: toBase64(sealed) });
}

/** Reads the readable part, so the person can see what's inside before typing the password. */
export function readBackupHeader(text: string): BackupHeader {
  let parsed: any;
  try { parsed = JSON.parse(text); } catch { throw new Error("This isn't a LiveSync backup file."); }
  if (parsed?.kind !== BACKUP_KIND || typeof parsed.data !== "string") throw new Error("This isn't a LiveSync backup file.");
  if (parsed.version !== 1) throw new Error("This backup was made by a newer version of LiveSync. Update the app, then try again.");
  return { createdAt: String(parsed.createdAt ?? ""), counts: parsed.counts && typeof parsed.counts === "object" ? parsed.counts : {} };
}

export async function openBackupFile(text: string, password: string): Promise<Collections> {
  readBackupHeader(text);
  const { data } = JSON.parse(text);
  let json: string;
  try { json = await decryptData(fromBase64(data), password); } catch { throw new Error("Wrong password, or the file is damaged."); }
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !Object.entries(parsed).every(([k, rows]) => !k.startsWith("__") && Array.isArray(rows))) {
    throw new Error("This backup file is damaged.");
  }
  return parsed;
}

const stamp = (row: any) => Date.parse(row?.updatedAt ?? row?.createdAt ?? "") || 0;

/**
 * Adds the backup to what's already on the phone. Nothing on the phone is removed.
 * The same entry in both places keeps whichever copy was changed last.
 */
export function mergeCollections(current: Collections, incoming: Collections): { merged: Collections; added: number; updated: number } {
  const merged: Collections = {};
  let added = 0;
  let updated = 0;
  for (const [key, rows] of Object.entries(incoming)) {
    const mine = Array.isArray(current[key]) ? [...current[key]] : [];
    const index = new Map<string, number>();
    const seen = new Set<string>();
    mine.forEach((row, i) => {
      if (row && row.id != null) index.set(String(row.id), i);
      else seen.add(JSON.stringify(row));
    });
    for (const row of rows) {
      if (row && row.id != null) {
        const at = index.get(String(row.id));
        if (at === undefined) { index.set(String(row.id), mine.push(row) - 1); added++; }
        else if (stamp(row) > stamp(mine[at])) { mine[at] = row; updated++; }
      } else if (!seen.has(JSON.stringify(row))) {
        seen.add(JSON.stringify(row));
        mine.push(row);
        added++;
      }
    }
    merged[key] = mine;
  }
  return { merged, added, updated };
}
