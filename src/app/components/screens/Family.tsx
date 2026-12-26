import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Check, ChevronRight, Copy, Eye, Lock, Send, Share2 } from "lucide-react";
import { Header, Screen } from "../Shell";
import { useStore } from "../../store";
import { api } from "../../lib/api";
import { tap } from "../../lib/feedback";
import { notify } from "../../lib/notify";
import { buildObligations } from "../../lib/obligations";
import { cardSummaries } from "../../lib/cardSummary";
import { computeSnapshot } from "../../lib/snapshot";
import { getCurrentMonthKey } from "../../lib/dateUtils";
import { nextPremiumDue } from "../../lib/insuranceSummary";
import { useSplit } from "../../lib/useSplit";
import { shareTextFile } from "../../lib/shareFile";
import { takeFamilyFile } from "../../lib/shareTarget";
import { shareDeviceKey, useFamilyShare, type ShareLogRow } from "../../lib/useFamilyShare";
import {
  ALL_SECTIONS, DEFAULT_SECTIONS, SECTION_LABELS, ShareError, buildSnapshot, decryptShare, encryptSnapshot, makeShareCode, seriesIdFor,
  type ShareSection, type ShareSources,
} from "../../lib/familyShare";

const SITE = "https://justuse890-maker.github.io/livesync/";
const field = "w-full rounded-xl border border-border bg-card px-3.5 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground";
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const RANGES = [{ m: 1, label: "This month" }, { m: 3, label: "Last 3 months" }, { m: 12, label: "Last 12 months" }, { m: 0, label: "Everything" }];
const EXPIRY = [7, 30, 90];

/**
 * Family sharing: send a read-only view of chosen parts of your data as an encrypted file, or open one
 * someone sent you. Nothing goes to a server; every share happens only when you tap Share.
 */
export function Family({ onBack }: { onBack: () => void }) {
  const navigate = useNavigate();
  const fam = useFamilyShare();
  // A file handed over from WhatsApp or Files arrives already loaded; only the code is needed.
  const [received] = useState(() => takeFamilyFile());
  const [mode, setMode] = useState<null | "share" | "open">(received ? "open" : null);

  return (
    <>
      <Header title="Family sharing" showBack onBack={onBack} right={<div className="size-8" />} />
      <Screen>
        <div className="px-5 pt-2 space-y-5">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground"><Lock className="size-4" aria-hidden /> Share a view-only copy with family</div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">You choose what to include. The app makes a locked file you can send on WhatsApp, and a code to open it. They see a read-only view in their LiveSync app. No server is involved, and nothing is shared unless you tap Share.</p>
          </div>

          {mode === "share" ? (
            <ShareForm onDone={() => setMode(null)} onLogged={fam.logShare} />
          ) : mode === "open" ? (
            <OpenForm initialText={received} onCancel={() => setMode(null)} onOpened={async (snap) => { const id = await fam.saveView(snap); setMode(null); navigate(`/family-view/${id}`); }} />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => { tap(); setMode("share"); }} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-primary px-3 text-[13px] font-semibold text-primary-foreground active:scale-[0.99] transition-transform"><Share2 className="size-4" aria-hidden /> Share a view</button>
              <button onClick={() => { tap(); setMode("open"); }} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-border bg-card px-3 text-[13px] font-semibold text-foreground active:scale-[0.99] transition-transform"><Eye className="size-4" aria-hidden /> Open a shared view</button>
            </div>
          )}

          {fam.views.length > 0 && (
            <section>
              <h2 className="mb-2 text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>Shared with you</h2>
              <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
                {fam.views.map((v) => (
                  <button key={v.id} onClick={() => { tap(); navigate(`/family-view/${v.id}`); }} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-muted transition-colors">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-foreground">From {v.sharerName || "family"}</span>
                      <span className="block truncate text-xs text-muted-foreground">Shared {shortDate(v.createdAt)} · open until {shortDate(v.expiresAt)}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                ))}
              </div>
            </section>
          )}

          {fam.shares.length > 0 && (
            <section>
              <h2 className="mb-2 text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>Shared by you</h2>
              <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
                {fam.shares.map((s) => <ShareRow key={s.id} row={s} onStop={() => fam.stopShare(s)} />)}
              </div>
            </section>
          )}
        </div>
      </Screen>
    </>
  );
}

function ShareRow({ row, onStop }: { row: ShareLogRow; onStop: () => Promise<void> }) {
  const [confirm, setConfirm] = useState(false);
  const expired = new Date(row.expiresAt).getTime() <= Date.now();
  const status = row.stopped ? "Stopped" : expired ? "Expired" : `Open until ${shortDate(row.expiresAt)}`;
  return (
    <div className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-foreground">To {row.recipient}</div>
          <div className="text-xs text-muted-foreground">{shortDate(row.createdAt)} · {row.sections.map((s) => SECTION_LABELS[s]?.split(" (")[0]).join(", ")}</div>
          <div className="text-xs text-muted-foreground">{status}</div>
        </div>
        {!row.stopped && !expired && !confirm && <button onClick={() => setConfirm(true)} className="shrink-0 rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-foreground">Stop sharing</button>}
      </div>
      {confirm && (
        <div className="mt-2 space-y-2">
          <p className="text-xs leading-relaxed text-muted-foreground">This marks the share as stopped on your phone. A file already sent can't be pulled back from their phone; it stops opening on {shortDate(row.expiresAt)}. To end it sooner, ask them to remove the view.</p>
          <div className="flex gap-2">
            <button onClick={() => setConfirm(false)} className="flex-1 rounded-full bg-muted py-2.5 text-xs font-semibold text-foreground">Keep</button>
            <button onClick={() => void onStop()} className="flex-1 rounded-full bg-destructive py-2.5 text-xs font-semibold text-destructive-foreground">Stop sharing</button>
          </div>
        </div>
      )}
    </div>
  );
}

function ShareForm({ onDone, onLogged }: { onDone: () => void; onLogged: (row: Omit<ShareLogRow, "id">) => Promise<void> }) {
  const store = useStore();
  const split = useSplit();
  const [recipient, setRecipient] = useState("");
  const [sections, setSections] = useState<ShareSection[]>(DEFAULT_SECTIONS);
  const [rangeMonths, setRangeMonths] = useState(3);
  const [days, setDays] = useState(30);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<null | { code: string; fileName: string; contents: string }>(null);
  const [copied, setCopied] = useState(false);
  const [sharerName, setSharerName] = useState("");

  useEffect(() => {
    api.session().then((s) => { const n = ((s?.user?.user_metadata?.name as string) || "").trim().split(" ")[0]; if (n) setSharerName((cur) => cur || n); }).catch(() => {});
  }, []);

  // Everything a section can contain, shaped from on-device data. buildSnapshot keeps only what is ticked.
  const sources = useMemo((): ShareSources => {
    const obligations = buildObligations(store as any, 45, 10);
    const snap = computeSnapshot(store as any, getCurrentMonthKey());
    return {
      transactions: store.allTransactions as any,
      bills: obligations.map((o) => ({ title: o.title, amount: o.amount ?? null, dueAt: ymd(o.dueAt), overdue: o.overdue })),
      cards: cardSummaries(store.creditCards, store.allTransactions as any, obligations.filter((o) => o.source === "card")).map((c) => {
        const card = store.creditCards.find((x) => x.id === c.id);
        return { ...c, bankName: card?.bankName, last4Digits: card?.last4Digits, creditLimit: card?.creditLimit ?? null };
      }),
      goals: store.buckets.filter((b) => b.status !== "archived" && (!b.kind || b.kind === "goal")).map((b) => ({ name: b.name, target: b.targetAmount, saved: b.savedAmount, targetDate: b.targetDate ?? null })),
      split: { groups: split.groups, entries: split.entries },
      networth: { assets: snap.netWorth.assetLines, liabilities: snap.netWorth.liabLines, totalAssets: snap.netWorth.totalAssets, totalLiab: snap.netWorth.totalLiab, total: snap.netWorth.value },
      investments: {
        holdings: store.investments.map((i) => ({ name: i.name, type: i.type, investedAmount: i.investedAmount, currentValue: i.currentValue })),
        sips: store.sips.map((s) => ({ fundName: s.fundName, amount: s.amount, frequency: s.frequency })),
      },
      loans: {
        structured: store.structuredLoans.filter((l) => !l.closed).map((l) => ({ lenderName: l.lenderName, loanType: l.loanType, emiAmount: l.emiAmount, outstandingPrincipal: l.outstandingPrincipal })),
        personal: store.loans.filter((l) => !l.settled).map((l) => ({ person: l.person, amount: l.amount, direction: l.direction })),
      },
      insurance: store.insurance.map((p) => ({ name: p.name, type: p.type, insurer: p.insurer, coverageAmount: p.coverageAmount, premiumAmount: p.premiumAmount, premiumFrequency: p.premiumFrequency ?? "yearly", nextDue: nextPremiumDue(p) })),
    };
  }, [store, split.groups, split.entries]);

  const toggle = (s: ShareSection) => setSections((xs) => (xs.includes(s) ? xs.filter((x) => x !== s) : [...xs, s]));

  const create = async () => {
    if (busy) return;
    if (!sharerName.trim()) return setError("Enter your name so they know who shared it");
    if (!recipient.trim()) return setError("Enter who this view is for");
    if (sections.length === 0) return setError("Tick at least one thing to share");
    setBusy(true); setError("");
    try {
      const code = makeShareCode();
      const snap = buildSnapshot(sources, { sharerName: sharerName.trim(), recipient, seriesId: seriesIdFor(shareDeviceKey(), recipient), sections, rangeMonths, expiresInDays: days });
      const file = await encryptSnapshot(snap, code);
      const safe = recipient.trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "family";
      // .json so WhatsApp and Android treat it as a normal document (an unknown extension arrives as ".bin").
      const fileName = `LiveSync-family-view-${safe}-${snap.createdAt.slice(0, 10)}.json`;
      await onLogged({ recipient: recipient.trim(), seriesId: snap.seriesId, sections: snap.sections, rangeMonths, createdAt: snap.createdAt, expiresAt: snap.expiresAt });
      setMade({ code, fileName, contents: JSON.stringify(file) });
    } catch (e) {
      console.error("Could not create share:", e);
      setError("Could not create the file. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!made) return;
    const message = `${sharerName || "I"} shared a view-only copy of our household money with you in LiveSync AI.\n\n1. Install LiveSync AI: ${SITE}\n2. Download this file, tap it and choose LiveSync (or open LiveSync → Family sharing → Open a shared view).\n3. Enter the code I give you separately.`;
    const r = await shareTextFile(made.fileName, made.contents, message, "Share family view");
    if (r === "downloaded") notify.success("File saved", "Send it to them, and tell them the code separately");
    else if (r === "failed") notify.error("Could not open the share sheet", "Try again");
  };

  const copy = async () => {
    if (!made) return;
    try { await navigator.clipboard.writeText(made.code); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the code is on screen to read out */ }
  };

  if (made) {
    return (
      <section className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <div className="text-[15px] font-semibold text-foreground">Locked file ready for {recipient.trim()}</div>
        <div>
          <div className="text-xs text-muted-foreground">Unlock code</div>
          <div className="mt-1 flex items-center justify-between gap-3 rounded-xl bg-muted px-4 py-3">
            <span className="font-mono text-xl font-bold tracking-wider text-foreground" aria-label={`Code ${made.code.split("").join(" ")}`}>{made.code}</span>
            <button onClick={() => void copy()} className="flex min-h-10 items-center gap-1.5 rounded-full bg-card px-3 text-xs font-semibold text-foreground">{copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}{copied ? "Copied" : "Copy"}</button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Tell them this code by call or in person, not in the same message as the file. It's shown only now and isn't saved. If it's lost, just share again.</p>
        </div>
        <button onClick={() => void send()} className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground"><Send className="size-4" aria-hidden /> Send file</button>
        <button onClick={onDone} className="w-full rounded-full bg-muted py-3 text-sm font-semibold text-foreground">Done</button>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <div className="text-[15px] font-semibold text-foreground">Share a view</div>
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-muted-foreground">Your name (shown to them)</span>
        <input value={sharerName} onChange={(e) => { setSharerName(e.target.value); setError(""); }} placeholder="Nitesh" className={field} />
      </label>
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-muted-foreground">Who is it for</span>
        <input value={recipient} onChange={(e) => { setRecipient(e.target.value); setError(""); }} placeholder="Priya" className={field} />
      </label>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-xs font-medium text-muted-foreground">What they can see</legend>
        {ALL_SECTIONS.map((s) => (
          <label key={s} className="flex min-h-11 items-center gap-3 text-sm text-foreground">
            <input type="checkbox" checked={sections.includes(s)} onChange={() => { toggle(s); setError(""); }} className="size-4 accent-[var(--primary)]" />
            {SECTION_LABELS[s]}
          </label>
        ))}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">Transactions from</span>
          <select value={rangeMonths} onChange={(e) => setRangeMonths(Number(e.target.value))} className={field}>{RANGES.map((r) => <option key={r.m} value={r.m}>{r.label}</option>)}</select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">Can open for</span>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={field}>{EXPIRY.map((d) => <option key={d} value={d}>{d} days</option>)}</select>
        </label>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">They can only look, not change anything. Your email, documents, notes and settings are never included.</p>
      {error && <p role="alert" className="text-[13px] font-semibold text-destructive">{error}</p>}
      <div className="flex gap-2">
        <button onClick={onDone} className="flex-1 rounded-full bg-muted py-3 text-sm font-semibold text-foreground">Cancel</button>
        <button onClick={() => void create()} disabled={busy} className="flex-[2] rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Locking…" : "Create locked file"}</button>
      </div>
    </section>
  );
}

function OpenForm({ initialText, onCancel, onOpened }: { initialText?: string | null; onCancel: () => void; onOpened: (snap: Awaited<ReturnType<typeof decryptShare>>) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState(initialText ? "Family view file received" : "");
  const [text, setText] = useState(initialText ?? "");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const pick = async (f: File | undefined) => {
    setError("");
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) return setError("This file is too large to be a LiveSync family view.");
    setFileName(f.name);
    setText(await f.text());
  };

  const open = async () => {
    if (busy) return;
    if (!text) return setError("Choose the file you were sent");
    if (!code.trim()) return setError("Enter the code you were given");
    setBusy(true); setError("");
    try {
      await onOpened(await decryptShare(text, code));
    } catch (e) {
      setError(e instanceof ShareError ? e.message : "Could not open this file. Try again.");
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <div className="text-[15px] font-semibold text-foreground">Open a shared view</div>
      <input ref={input} type="file" accept=".json,.livesync,application/json,application/octet-stream,*/*" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
      <button onClick={() => input.current?.click()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border px-3 text-sm font-semibold text-foreground">
        {fileName ? <span className="truncate">{fileName}</span> : "Choose the file you were sent"}
      </button>
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-muted-foreground">Unlock code</span>
        <input value={code} onChange={(e) => { setCode(e.target.value); setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") void open(); }} placeholder="K7QF-M2XP-9R" autoCapitalize="characters" autoComplete="off" spellCheck={false} className={`${field} font-mono tracking-wider`} />
      </label>
      {error && <p role="alert" className="text-[13px] font-semibold text-destructive">{error}</p>}
      <div className="flex gap-2">
        <button onClick={onCancel} className="flex-1 rounded-full bg-muted py-3 text-sm font-semibold text-foreground">Cancel</button>
        <button onClick={() => void open()} disabled={busy} className="flex-[2] rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Opening…" : "Open view"}</button>
      </div>
    </section>
  );
}
