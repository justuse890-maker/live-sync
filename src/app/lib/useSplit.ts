/**
 * useSplit — split groups and their entries, kept only on this phone like everything else.
 * Two collections: "splitGroups" and "splitEntries". Nothing here touches any other collection.
 */
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { SplitEntry, SplitGroup } from "./splitMath";

const cleanGroup = (g: any): SplitGroup => ({
  ...g,
  name: String(g?.name ?? ""),
  members: Array.isArray(g?.members) ? g.members.filter((m: any) => m && m.id).map((m: any) => ({ id: String(m.id), name: String(m.name ?? "") })) : [],
});
const cleanEntry = (e: any): SplitEntry => ({
  ...e,
  kind: e?.kind === "settlement" ? "settlement" : "expense",
  title: String(e?.title ?? ""),
  amount: Number(e?.amount) || 0,
  shares: Array.isArray(e?.shares) ? e.shares.map((s: any) => ({ memberId: String(s?.memberId), amount: Number(s?.amount) || 0 })) : [],
});

export function useSplit() {
  const [groups, setGroups] = useState<SplitGroup[]>([]);
  const [entries, setEntries] = useState<SplitEntry[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    try {
      const [g, e] = await Promise.all([api.list<any>("splitGroups"), api.list<any>("splitEntries")]);
      setGroups((g || []).filter((x) => x && x.id).map(cleanGroup));
      setEntries((e || []).filter((x) => x && x.id && x.groupId).map(cleanEntry));
    } catch (err) {
      console.error("Could not load split data:", err);
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const saveGroup = useCallback(async (g: Omit<SplitGroup, "id"> & { id?: string }) => {
    const saved = await api.create<SplitGroup>("splitGroups", g);
    await load();
    return saved;
  }, [load]);

  const saveEntry = useCallback(async (e: Omit<SplitEntry, "id"> & { id?: string }) => {
    const saved = await api.create<SplitEntry>("splitEntries", e);
    await load();
    return saved;
  }, [load]);

  const removeEntry = useCallback(async (id: string) => {
    await api.remove("splitEntries", id);
    await load();
  }, [load]);

  /** Deletes the group and every entry in it. */
  const removeGroup = useCallback(async (id: string) => {
    const mine = (await api.list<any>("splitEntries")).filter((e) => e && e.groupId === id);
    for (const e of mine) await api.remove("splitEntries", e.id);
    await api.remove("splitGroups", id);
    await load();
  }, [load]);

  return { ready, groups, entries, saveGroup, saveEntry, removeEntry, removeGroup };
}
