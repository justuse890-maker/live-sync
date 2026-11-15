import { useMemo, useState } from "react";
import { Plus, Trash2, X, Loader2, ChevronDown } from "lucide-react";
import { Header, Screen } from "../Shell";
import { useStore } from "../../store";
import { inr } from "../types";
import { Asset, Liability, ASSET_LABELS, LIABILITY_LABELS, DEFAULT_RETURN } from "../../lib/intelligence";
import { computeSnapshot } from "../../lib/snapshot";
import { getCurrentMonthKey } from "../../lib/dateUtils";

const STALE_DAYS = 90;
function ageText(updatedAt?: string): { text: string; stale: boolean } | null {
  if (!updatedAt) return null;
  const days = Math.floor((Date.now() - new Date(updatedAt).getTime()) / 86_400_000);
  if (!Number.isFinite(days) || days < 0) return null;
  const text = days === 0 ? "updated today" : days < 30 ? `updated ${days} ${days === 1 ? "day" : "days"} ago` : `updated ${Math.floor(days / 30)} ${Math.floor(days / 30) === 1 ? "month" : "months"} ago`;
  return { text, stale: days > STALE_DAYS };
}

export function NetWorth({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const { assets, liabilities, upsertAsset, removeAsset, upsertLiability, removeLiability, ready } = store;
  const [editing, setEditing] = useState<{ kind: "asset" } | { kind: "liability" } | null>(null);
  const [howOpen, setHowOpen] = useState(false);
  const [estimateOpen, setEstimateOpen] = useState(false);

  // Same engine as every other screen, so this figure always matches them.
  const snap = useMemo(() => computeSnapshot(store as any, getCurrentMonthKey()), [
    store.assets, store.liabilities, store.investments, store.gold, store.properties, store.structuredLoans, store.loans, store.transactions,
    store.buckets, store.bucketContributions, store.goals, store.creditCards, store.chits,
  ]);
  const { totalAssets, totalLiab, value: nw } = snap.netWorth;
  const ownAssetNames = new Set(assets.map((a) => (a.name || "").trim().toLowerCase()));
  const ownLiabNames = new Set(liabilities.map((l) => (l.name || "").trim().toLowerCase()));
  const linkedAssets = snap.netWorth.assetLines.filter((l) => !ownAssetNames.has(l.label.trim().toLowerCase()));
  const linkedLiabs = snap.netWorth.liabLines.filter((l) => !ownLiabNames.has(l.label.trim().toLowerCase()));
  const staleCount = assets.filter((a) => ageText((a as any).updatedAt)?.stale).length;

  // A rough look ahead, at the return and interest rates entered for each item. Not part of net worth.
  const projected = useMemo(() => {
    const annualGain = assets.reduce((s, a) => s + a.value * ((a.expectedReturn ?? DEFAULT_RETURN[a.kind]) / 100), 0);
    const annualInterest = liabilities.reduce((s, l) => s + l.outstanding * (l.interestRate / 100), 0);
    return { annualGain, annualInterest };
  }, [assets, liabilities]);

  return (
    <>
      <Header title="Net worth" showBack onBack={onBack} />
      <Screen>
        <div className="px-5 pt-2 space-y-5">
          <div>
            <div className="text-[13px] text-muted-foreground">What you own, minus what you owe</div>
            <div className={`mt-0.5 font-bold leading-none ${nw < 0 ? "text-destructive" : "text-foreground"}`} style={{ fontSize: 40, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{nw < 0 ? "−" : ""}{inr(nw)}</div>
            <div className="mt-2 text-xs text-muted-foreground">{inr(totalAssets)} owned · {inr(totalLiab)} owed</div>
          </div>

          {staleCount > 0 && (
            <p className="rounded-2xl bg-warning/15 px-4 py-3 text-[13px] text-foreground">
              {staleCount === 1 ? "1 value hasn't" : `${staleCount} values haven't`} been updated in over 3 months. This figure is only as current as the values below.
            </p>
          )}

          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <button onClick={() => setHowOpen((v) => !v)} aria-expanded={howOpen} className="flex min-h-12 w-full items-center justify-between px-4 text-[13px] font-semibold text-foreground active:bg-muted transition-colors">
              How this is worked out
              <ChevronDown className={`size-4 text-muted-foreground transition-transform duration-150 ${howOpen ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {howOpen && (
              <div className="border-t border-border p-4 space-y-3 text-[13px] leading-relaxed text-foreground">
                <p>Net worth is everything you own minus everything you owe. It uses only what you have entered in LiveSync, at the values you entered. Nothing is fetched from a bank or the market.</p>
                <div>
                  <div className="font-semibold">Counted as owned</div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
                    <li>Accounts and assets you add on this screen</li>
                    <li>Investments, at the current value you entered</li>
                    <li>Gold, at the price you paid (it may be worth more or less today)</li>
                    <li>Property, at your own valuation</li>
                    <li>Money saved for goals, unless it sits in an account already listed here</li>
                    <li>Chit fund instalments paid in, until you take the pot</li>
                    <li>Money other people owe you</li>
                  </ul>
                </div>
                <div>
                  <div className="font-semibold">Counted as owed</div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
                    <li>Loans: the amount still outstanding, not the original loan</li>
                    <li>Card bills you entered and haven't marked paid</li>
                    <li>Money you borrowed from people</li>
                    <li>Chit instalments left after you have taken the pot</li>
                  </ul>
                </div>
                <div>
                  <div className="font-semibold">Not counted</div>
                  <p className="mt-1 text-muted-foreground">Anything you haven't entered: bank balances not listed, EPF, vehicles, jewellery. Card spending that isn't on an entered statement is also left out. Add them above if you want them included.</p>
                </div>
              </div>
            )}
          </div>

          <Section title="What you own" total={inr(totalAssets)} right={
            <button onClick={() => setEditing({ kind: "asset" })} className="flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-foreground"><Plus className="size-3.5" aria-hidden /> Add</button>
          }>
            {!ready ? <Empty>Loading…</Empty>
              : assets.length === 0 && linkedAssets.length === 0 ? <Empty>Nothing added yet. Add your bank balance, deposits, EPF or anything else you own.</Empty>
              : (
                <>
                  {assets.map((a) => {
                    const age = ageText((a as any).updatedAt);
                    return <Row key={a.id} primary={a.name} secondary={[ASSET_LABELS[a.kind], age?.text].filter(Boolean).join(" · ")} warn={age?.stale ? "Check this value" : undefined} amount={inr(a.value)} onDelete={() => removeAsset(a.id)} deleteLabel={`Remove ${a.name}`} />;
                  })}
                  {linkedAssets.map((l, i) => <Row key={`a${i}`} primary={l.label} secondary={`${l.detail} · change it on its own screen`} amount={inr(l.value)} />)}
                </>
              )}
          </Section>

          <Section title="What you owe" total={inr(totalLiab)} right={
            <button onClick={() => setEditing({ kind: "liability" })} className="flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-foreground"><Plus className="size-3.5" aria-hidden /> Add</button>
          }>
            {liabilities.length === 0 && linkedLiabs.length === 0 ? <Empty>Nothing owed is recorded. Add a home loan, personal loan or other debt.</Empty>
              : (
                <>
                  {liabilities.map((l) => <Row key={l.id} primary={l.name} secondary={`${LIABILITY_LABELS[l.kind]} · ${l.interestRate}% a year${l.emi ? ` · EMI ${inr(l.emi)}` : ""}`} amount={inr(l.outstanding)} negative onDelete={() => removeLiability(l.id)} deleteLabel={`Remove ${l.name}`} />)}
                  {linkedLiabs.map((l, i) => <Row key={`l${i}`} primary={l.label} secondary={`${l.detail} · change it on its own screen`} amount={inr(l.value)} negative />)}
                </>
              )}
          </Section>

          {(projected.annualGain > 0 || projected.annualInterest > 0) && (
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
              <button onClick={() => setEstimateOpen((v) => !v)} aria-expanded={estimateOpen} className="flex min-h-12 w-full items-center justify-between px-4 text-[13px] font-semibold text-foreground active:bg-muted transition-colors">
                A rough look at the next 12 months
                <ChevronDown className={`size-4 text-muted-foreground transition-transform duration-150 ${estimateOpen ? "rotate-180" : ""}`} aria-hidden />
              </button>
              {estimateOpen && (
                <div className="border-t border-border p-4 space-y-2 text-[13px] text-foreground">
                  <div className="flex justify-between gap-3"><span className="text-muted-foreground">If your assets earn the rates you entered</span><span className="font-semibold">+{inr(Math.round(projected.annualGain))}</span></div>
                  <div className="flex justify-between gap-3"><span className="text-muted-foreground">Interest on what you owe</span><span className="font-semibold">−{inr(Math.round(projected.annualInterest))}</span></div>
                  <p className="pt-1 text-xs leading-relaxed text-muted-foreground">An estimate, not a promise. Markets move both ways and returns are not guaranteed. This is not part of your net worth above.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </Screen>

      {editing?.kind === "asset" && <AssetSheet onClose={() => setEditing(null)} onSave={async (a) => { await upsertAsset(a); setEditing(null); }} />}
      {editing?.kind === "liability" && <LiabilitySheet onClose={() => setEditing(null)} onSave={async (l) => { await upsertLiability(l); setEditing(null); }} />}
    </>
  );
}

function Section({ title, total, right, children }: { title: string; total?: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>{title}{total ? <span className="text-foreground"> · {total}</span> : null}</h2>
        {right}
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">{children}</div>
    </section>
  );
}

function Row({ primary, secondary, warn, amount, negative, onDelete, deleteLabel }: { primary: string; secondary: string; warn?: string; amount: string; negative?: boolean; onDelete?: () => void; deleteLabel?: string }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-foreground">{primary}</div>
          <div className="truncate text-xs text-muted-foreground">{secondary}</div>
          {warn && <div className="text-xs font-semibold text-destructive">{warn}</div>}
        </div>
        <div className={`shrink-0 text-sm font-semibold ${negative ? "text-destructive" : "text-foreground"}`} style={{ fontVariantNumeric: "tabular-nums" }}>{negative ? "−" : ""}{amount}</div>
        {onDelete && (
          <button onClick={() => setConfirm((v) => !v)} aria-label={deleteLabel} className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-muted">
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      {confirm && onDelete && (
        <div className="mt-2 flex gap-2">
          <button onClick={() => setConfirm(false)} className="rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-foreground">Keep</button>
          <button onClick={onDelete} className="rounded-full bg-destructive px-3.5 py-2 text-xs font-semibold text-destructive-foreground">Remove</button>
        </div>
      )}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-6 text-center text-[13px] text-muted-foreground">{children}</div>;
}

function AssetSheet({ onClose, onSave }: { onClose: () => void; onSave: (a: Omit<Asset, "id">) => Promise<void> }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Asset["kind"]>("mf");
  const [value, setValue] = useState(0);
  const [ret, setRet] = useState<number | "">("");
  const [busy, setBusy] = useState(false);

  return (
    <Sheet onClose={onClose} title="Add asset">
      <Field label="Name (e.g. Zerodha — Nifty 50)"><Input value={name} onChange={setName} /></Field>
      <Field label="Type">
        <select value={kind} onChange={(e) => setKind(e.target.value as Asset["kind"])} className="w-full bg-muted/60 rounded-xl px-3.5 py-2.5 text-sm">
          {Object.entries(ASSET_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="Current value (₹)"><Num value={value} onChange={setValue} /></Field>
      <Field label={`Expected return % p.a. (default ${DEFAULT_RETURN[kind]}%)`}>
        <Input value={ret === "" ? "" : String(ret)} onChange={(s) => setRet(s === "" ? "" : Number(s))} inputMode="decimal" />
      </Field>
      <button disabled={!name || !value || busy} onClick={async () => { setBusy(true); await onSave({ name, kind, value, expectedReturn: ret === "" ? undefined : Number(ret) }); setBusy(false); }}
        className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-sm disabled:opacity-40 flex items-center justify-center gap-2" style={{ fontWeight: 700 }}>
        {busy && <Loader2 className="size-4 animate-spin" />} Save asset
      </button>
    </Sheet>
  );
}

function LiabilitySheet({ onClose, onSave }: { onClose: () => void; onSave: (l: Omit<Liability, "id">) => Promise<void> }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Liability["kind"]>("home");
  const [outstanding, setOutstanding] = useState(0);
  const [rate, setRate] = useState(8.5);
  const [emi, setEmi] = useState(0);
  const [busy, setBusy] = useState(false);

  return (
    <Sheet onClose={onClose} title="Add liability">
      <Field label="Name (e.g. HDFC Home Loan)"><Input value={name} onChange={setName} /></Field>
      <Field label="Type">
        <select value={kind} onChange={(e) => setKind(e.target.value as Liability["kind"])} className="w-full bg-muted/60 rounded-xl px-3.5 py-2.5 text-sm">
          {Object.entries(LIABILITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Field>
      <Field label="Outstanding (₹)"><Num value={outstanding} onChange={setOutstanding} /></Field>
      <Field label="Interest rate % p.a."><Num value={rate} onChange={setRate} decimal /></Field>
      <Field label="Monthly EMI (₹, optional)"><Num value={emi} onChange={setEmi} /></Field>
      <button disabled={!name || !outstanding || busy} onClick={async () => { setBusy(true); await onSave({ name, kind, outstanding, interestRate: rate, emi: emi || undefined }); setBusy(false); }}
        className="w-full bg-primary text-primary-foreground rounded-xl py-3 text-sm disabled:opacity-40 flex items-center justify-center gap-2" style={{ fontWeight: 700 }}>
        {busy && <Loader2 className="size-4 animate-spin" />} Save liability
      </button>
    </Sheet>
  );
}

export function Sheet({ onClose, title, children }: { onClose: () => void; title: string; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-50 flex items-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div onClick={(e) => e.stopPropagation()} className="relative w-full max-h-[92%] overflow-y-auto bg-card rounded-t-3xl p-5 pb-8">
        <div className="flex justify-between items-center mb-4">
          <div className="font-display" style={{ fontSize: 18, fontWeight: 700 }}>{title}</div>
          <button onClick={onClose} className="size-8 rounded-full bg-muted flex items-center justify-center"><X className="size-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="text-xs text-muted-foreground mb-1.5" style={{ fontWeight: 600 }}>{label}</div>
      {children}
    </div>
  );
}

export function Input({ value, onChange, inputMode }: { value: string; onChange: (s: string) => void; inputMode?: "decimal" | "numeric" | "text" }) {
  return <input value={value} onChange={(e) => onChange(e.target.value)} inputMode={inputMode} className="w-full bg-muted/60 rounded-xl px-3.5 py-2.5 text-sm" />;
}

export function Num({ value, onChange, decimal }: { value: number; onChange: (n: number) => void; decimal?: boolean }) {
  return (
    <input
      inputMode={decimal ? "decimal" : "numeric"}
      value={value === 0 ? "" : value}
      onChange={(e) => {
        const v = e.target.value.replace(decimal ? /[^0-9.]/g : /[^0-9]/g, "");
        onChange(v === "" ? 0 : Number(v));
      }}
      placeholder="0"
      className="w-full bg-muted/60 rounded-xl px-3.5 py-2.5 text-sm"
    />
  );
}
