import { useRef, useState } from "react";
import { FileDown, FileUp, Eye, EyeOff, Loader2, AlertTriangle, CheckCircle2, Smartphone } from "lucide-react";
import { Header, Screen } from "../Shell";
import { useStore } from "../../store";
import { exportAllCacheData, importToCacheData } from "../../lib/localCache";
import { backupFileName, makeBackupFile, mergeCollections, openBackupFile, readBackupHeader, type BackupHeader } from "../../lib/backupFile";
import { shareTextFile } from "../../lib/shareFile";
import { tap } from "../../lib/feedback";

const LABELS: Record<string, string> = {
  transactions: "Transactions", notes: "Notes and reminders", budgets: "Budgets", goals: "Goals", buckets: "Goals",
  creditCards: "Cards", structuredLoans: "Loans", loans: "Loans", assets: "Assets", investments: "Investments",
  sips: "SIPs", insurance: "Insurance", splitGroups: "Split groups", splitEntries: "Split entries",
};

function summarise(counts: Record<string, number>) {
  const out = new Map<string, number>();
  for (const [k, n] of Object.entries(counts)) {
    const label = LABELS[k];
    if (label && n > 0) out.set(label, (out.get(label) ?? 0) + n);
  }
  return [...out.entries()];
}

/** Save an encrypted backup file, or restore from one — for moving phones or app versions. */
export function BackupFile({ onBack }: { onBack: () => void }) {
  const { refresh } = useStore();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState<null | "save" | "restore">(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ name: string; text: string; header: BackupHeader } | null>(null);
  const [restorePass, setRestorePass] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => { setError(null); setDone(null); };

  const save = async () => {
    reset();
    if (password.length < 6) return setError("Use a password of at least 6 characters.");
    if (password !== again) return setError("The two passwords don't match.");
    tap();
    setBusy("save");
    try {
      const file = await makeBackupFile(await exportAllCacheData({ strict: true }), password);
      const result = await shareTextFile(backupFileName(), file, "LiveSync backup file. It needs its password to open.", "Save LiveSync backup");
      if (result === "failed") setError("Couldn't save the file. Please try again.");
      else if (result !== "cancelled") {
        setDone("Backup file ready. Keep it somewhere safe, like Google Drive or your email, and remember the password.");
        setPassword(""); setAgain("");
      }
    } catch (e: any) {
      setError(e?.message || "Couldn't make the backup.");
    } finally {
      setBusy(null);
    }
  };

  const pick = async (file: File) => {
    reset();
    try {
      const text = await file.text();
      setPicked({ name: file.name, text, header: readBackupHeader(text) });
      setRestorePass("");
    } catch (e: any) {
      setPicked(null);
      setError(e?.message || "Couldn't read that file.");
    }
  };

  const restore = async () => {
    if (!picked) return;
    reset();
    tap();
    setBusy("restore");
    try {
      const incoming = await openBackupFile(picked.text, restorePass);
      const current = await exportAllCacheData({ strict: true });
      const { merged, added, updated } = mergeCollections(current, incoming);
      await importToCacheData(merged, { strict: true });
      await refresh();
      setPicked(null);
      setRestorePass("");
      setDone(added + updated === 0
        ? "Everything in this backup is already on this phone."
        : `Restored. ${added} ${added === 1 ? "record" : "records"} added${updated ? `, ${updated} updated` : ""}. Nothing on this phone was removed.`);
    } catch (e: any) {
      setError(e?.message || "Couldn't restore this backup.");
    } finally {
      setBusy(null);
    }
  };

  const field = "w-full rounded-xl border border-border bg-background px-3 py-3 text-sm outline-none focus:border-primary";
  const created = picked?.header.createdAt ? new Date(picked.header.createdAt) : null;

  return (
    <>
      <Header title="Backup file" subtitle="Move your data to a new phone" showBack onBack={onBack} />
      <Screen>
        <div className="space-y-4 px-5 pb-10 pt-4">
          <div className="rounded-2xl border border-border/60 bg-card p-4 text-sm leading-relaxed">
            <div className="flex items-center gap-2 font-semibold"><Smartphone className="size-4 text-primary" aria-hidden /> Changing phones or reinstalling?</div>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
              <li>Save a backup file here and keep it somewhere safe.</li>
              <li>Install LiveSync on the new phone (or reinstall it).</li>
              <li>Open this screen there and restore from the file.</li>
            </ol>
            <p className="mt-2 text-xs text-muted-foreground">The file is locked with your password. Without the password nobody can open it, including us, so write it down. Document attachments are not included.</p>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
            </div>
          )}
          {done && (
            <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> {done}
            </div>
          )}

          <section className="space-y-3 rounded-2xl border border-border/60 bg-card p-4">
            <h2 className="flex items-center gap-2 text-base font-bold"><FileDown className="size-4" aria-hidden /> Save a backup file</h2>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Password for this file</span>
              <span className="relative block">
                <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className={field} placeholder="At least 6 characters" />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center text-muted-foreground">
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </span>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Type it again</span>
              <input type={show ? "text" : "password"} value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" className={field} />
            </label>
            <button onClick={save} disabled={busy !== null} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {busy === "save" ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />} Save backup file
            </button>
          </section>

          <section className="space-y-3 rounded-2xl border border-border/60 bg-card p-4">
            <h2 className="flex items-center gap-2 text-base font-bold"><FileUp className="size-4" aria-hidden /> Restore from a backup file</h2>
            <p className="text-xs text-muted-foreground">Adds the backup to this phone. Entries already here are kept; if the same entry is in both, the more recently changed copy is kept.</p>
            <input ref={fileRef} type="file" accept=".json,application/json,text/plain" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pick(f); }} />
            {!picked ? (
              <button onClick={() => { tap(); fileRef.current?.click(); }} disabled={busy !== null} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold disabled:opacity-60">
                <FileUp className="size-4" /> Choose backup file
              </button>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl bg-muted/50 p-3 text-sm">
                  <div className="font-semibold break-all">{picked.name}</div>
                  {created && !isNaN(created.getTime()) && <div className="text-xs text-muted-foreground">Saved {created.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</div>}
                  <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    {summarise(picked.header.counts).map(([label, n]) => <li key={label} className="flex justify-between gap-2"><span className="text-muted-foreground">{label}</span><b className="tabular-nums">{n}</b></li>)}
                  </ul>
                </div>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">Password for this file</span>
                  <input type="password" value={restorePass} onChange={(e) => setRestorePass(e.target.value)} autoComplete="current-password" className={field} />
                </label>
                <div className="flex gap-2">
                  <button onClick={() => { setPicked(null); reset(); }} disabled={busy !== null} className="min-h-12 flex-1 rounded-xl border border-border text-sm font-semibold">Cancel</button>
                  <button onClick={restore} disabled={busy !== null || !restorePass} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">
                    {busy === "restore" && <Loader2 className="size-4 animate-spin" />} Restore
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </Screen>
    </>
  );
}
