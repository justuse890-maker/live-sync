/**
 * useFamilyShare — the sharer's log of views sent ("familyShares") and the views received on this
 * phone ("familyViews"). Both stay on the device. Received views past their expiry are deleted on load.
 */
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { FamilySnapshot, ShareSection } from "./familyShare";

export type ShareLogRow = { id: string; recipient: string; seriesId: string; sections: ShareSection[]; rangeMonths: number; createdAt: string; expiresAt: string; stopped?: boolean };
export type ReceivedView = FamilySnapshot & { id: string; receivedAt: string };

const DEVICE_KEY = "ls_share_device_key";

/** A random id for this phone, so a re-share from it replaces the viewer's older copy. */
export function shareDeviceKey(): string {
  try {
    let k = localStorage.getItem(DEVICE_KEY);
    if (!k) { k = crypto.randomUUID(); localStorage.setItem(DEVICE_KEY, k); }
    return k;
  } catch {
    return "device";
  }
}

export function useFamilyShare() {
  const [shares, setShares] = useState<ShareLogRow[]>([]);
  const [views, setViews] = useState<ReceivedView[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, v] = await Promise.all([api.list<ShareLogRow>("familyShares"), api.list<ReceivedView>("familyViews")]);
      const now = Date.now();
      for (const x of (v || []).filter((x) => x && new Date(x.expiresAt).getTime() <= now)) await api.remove("familyViews", x.id);
      setShares((s || []).filter((x) => x && x.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setViews((v || []).filter((x) => x && x.id && new Date(x.expiresAt).getTime() > now).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)));
    } catch (e) {
      console.error("Could not load family sharing:", e);
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const logShare = useCallback(async (row: Omit<ShareLogRow, "id">) => { await api.create("familyShares", row); await load(); }, [load]);
  const stopShare = useCallback(async (row: ShareLogRow) => { await api.create("familyShares", { ...row, stopped: true }); await load(); }, [load]);

  /** Saves a received view, replacing any older one in the same series. */
  const saveView = useCallback(async (snap: FamilySnapshot) => {
    const all = await api.list<ReceivedView>("familyViews");
    for (const old of all.filter((x) => x && x.seriesId === snap.seriesId)) await api.remove("familyViews", old.id);
    await api.create("familyViews", { ...snap, id: snap.shareId, receivedAt: new Date().toISOString() });
    await load();
    return snap.shareId;
  }, [load]);
  const removeView = useCallback(async (id: string) => { await api.remove("familyViews", id); await load(); }, [load]);

  return { ready, shares, views, logShare, stopShare, saveView, removeView };
}
