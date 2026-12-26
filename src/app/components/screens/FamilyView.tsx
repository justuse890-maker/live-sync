import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Eye } from "lucide-react";
import { Header, Screen } from "../Shell";
import { inr } from "../types";
import { useFamilyShare } from "../../lib/useFamilyShare";
import { SECTION_LABELS, type ShareSection } from "../../lib/familyShare";
import { ME, balances, settleUp, splitInr, type SplitEntry, type SplitGroup } from "../../lib/splitMath";

const shortDate = (iso?: string | null) => (iso ? new Date(String(iso).length <= 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** A family view someone shared with this phone. Read-only: nothing here can be edited. */
export function FamilyView({ onBack }: { onBack: () => void }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const fam = useFamilyShare();
  const view = fam.views.find((v) => v.id === id);
  const [confirm, setConfirm] = useState(false);

  if (!fam.ready) return (<><Header title="Family view" showBack onBack={onBack} right={<div className="size-8" />} /><Screen><div className="mx-5 mt-4 h-28 rounded-2xl ls-skeleton" /></Screen></>);
  if (!view) {
    return (
      <>
        <Header title="Family view" showBack onBack={onBack} right={<div className="size-8" />} />
        <Screen><p className="px-5 pt-6 text-sm text-muted-foreground">This view is no longer on this phone. It may have expired or been removed. Ask for a new share.</p></Screen>
      </>
    );
  }
  const d = view.data as Record<ShareSection, any>;
  const who = view.sharerName || "Family";

  return (
    <>
      <Header title={`${who}'s view`} subtitle={`Shared ${shortDate(view.createdAt)} · open until ${shortDate(view.expiresAt)}`} showBack onBack={onBack} right={<div className="size-8" />} />
      <Screen>
        <div className="px-5 pt-2 space-y-5">
          <p className="flex items-start gap-2 rounded-2xl bg-muted px-4 py-3 text-[13px] leading-relaxed text-foreground">
            <Eye className="mt-0.5 size-4 shrink-0" aria-hidden />
            View only. This is a copy {who} shared on {shortDate(view.createdAt)}; it doesn't update by itself and isn't mixed into your own money.
          </p>

          {view.sections.includes("activity") && <Activity rows={d.activity ?? []} rangeMonths={view.rangeMonths} />}
          {view.sections.includes("bills") && (
            <Block title={SECTION_LABELS.bills} empty={!d.bills?.length}>
              {(d.bills ?? []).map((b: any, i: number) => (
                <Row key={i} title={b.title} sub={`${b.overdue ? "Overdue · " : ""}due ${shortDate(b.dueAt)}`} amount={b.amount ? inr(b.amount) : "—"} warn={b.overdue} />
              ))}
            </Block>
          )}
          {view.sections.includes("cards") && (
            <Block title={SECTION_LABELS.cards} empty={!d.cards?.length}>
              {(d.cards ?? []).map((c: any, i: number) => (
                <Row key={i} title={c.label} sub={[c.status === "paid" ? "Bill paid" : c.dueOn ? `${c.status === "overdue" ? "Overdue · " : ""}due ${shortDate(c.dueOn)}` : "No due date", c.limitUsedPct != null ? `${c.limitUsedPct}% of limit used` : null].filter(Boolean).join(" · ")} amount={c.due != null ? inr(c.due) : `${inr(c.spentThisCycle)} spent`} warn={c.status === "overdue"} />
              ))}
            </Block>
          )}
          {view.sections.includes("goals") && (
            <Block title={SECTION_LABELS.goals} empty={!d.goals?.length}>
              {(d.goals ?? []).map((g: any, i: number) => {
                const pct = n(g.target) > 0 ? Math.min(100, Math.round((n(g.saved) / n(g.target)) * 100)) : 0;
                return (
                  <div key={i} className="px-4 py-3">
                    <div className="flex justify-between gap-3 text-sm"><span className="truncate font-semibold text-foreground">{g.name}</span><span className="shrink-0 text-muted-foreground">{inr(g.saved)} of {inr(g.target)}</span></div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-foreground" style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
            </Block>
          )}
          {view.sections.includes("split") && <SplitPart split={d.split} sharer={who} />}
          {view.sections.includes("networth") && d.networth && (
            <Block title={`${SECTION_LABELS.networth} · ${d.networth.total < 0 ? "−" : ""}${inr(d.networth.total)}`} empty={!d.networth.assets?.length && !d.networth.liabilities?.length}>
              {(d.networth.assets ?? []).map((l: any, i: number) => <Row key={`a${i}`} title={l.label} sub={l.detail ?? "Owned"} amount={inr(l.value)} />)}
              {(d.networth.liabilities ?? []).map((l: any, i: number) => <Row key={`l${i}`} title={l.label} sub={l.detail ?? "Owed"} amount={`−${inr(l.value)}`} warn />)}
            </Block>
          )}
          {view.sections.includes("investments") && d.investments && (
            <Block title={SECTION_LABELS.investments} empty={!d.investments.holdings?.length && !d.investments.sips?.length}>
              {(d.investments.holdings ?? []).map((h: any, i: number) => <Row key={`h${i}`} title={h.name} sub={`Put in ${inr(h.investedAmount)}`} amount={inr(h.currentValue ?? h.investedAmount)} />)}
              {(d.investments.sips ?? []).map((s: any, i: number) => <Row key={`s${i}`} title={`SIP · ${s.fundName}`} sub={s.frequency === "quarterly" ? "Every 3 months" : "Every month"} amount={inr(s.amount)} />)}
            </Block>
          )}
          {view.sections.includes("loans") && d.loans && (
            <Block title={SECTION_LABELS.loans} empty={!d.loans.structured?.length && !d.loans.personal?.length}>
              {(d.loans.structured ?? []).map((l: any, i: number) => <Row key={`l${i}`} title={l.lenderName} sub={`EMI ${inr(l.emiAmount)} · ${String(l.loanType ?? "").replace(/_/g, " ")}`} amount={`${inr(l.outstandingPrincipal)} left`} />)}
              {(d.loans.personal ?? []).map((l: any, i: number) => <Row key={`p${i}`} title={l.direction === "lent" ? `Lent to ${l.person}` : `Borrowed from ${l.person}`} sub="Personal" amount={inr(l.amount)} />)}
            </Block>
          )}
          {view.sections.includes("insurance") && (
            <Block title={SECTION_LABELS.insurance} empty={!d.insurance?.length}>
              {(d.insurance ?? []).map((p: any, i: number) => <Row key={i} title={p.name} sub={`${p.insurer ?? ""} · cover ${inr(p.coverageAmount)}${p.nextDue ? ` · next ${shortDate(p.nextDue)}` : ""}`} amount={inr(p.premiumAmount)} />)}
            </Block>
          )}

          {confirm ? (
            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <p className="text-[13px] text-foreground">Remove this view from your phone? You can open it again later only with a new file and code.</p>
              <div className="flex gap-2">
                <button onClick={() => setConfirm(false)} className="flex-1 rounded-full bg-muted py-2.5 text-xs font-semibold text-foreground">Keep</button>
                <button onClick={async () => { await fam.removeView(view.id); navigate("/family"); }} className="flex-1 rounded-full bg-destructive py-2.5 text-xs font-semibold text-destructive-foreground">Remove view</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setConfirm(true)} className="pb-2 text-xs font-semibold text-destructive underline underline-offset-2">Remove this view</button>
          )}
        </div>
      </Screen>
    </>
  );
}

function Activity({ rows, rangeMonths }: { rows: any[]; rangeMonths: number }) {
  const [all, setAll] = useState(false);
  const sorted = useMemo(() => [...rows].sort((a, b) => String(b.date).localeCompare(String(a.date))), [rows]);
  const income = rows.filter((r) => r.type === "income").reduce((s, r) => s + Math.abs(n(r.amount)), 0);
  const spent = rows.filter((r) => r.type === "expense").reduce((s, r) => s + Math.abs(n(r.amount)), 0);
  const range = rangeMonths === 0 ? "all time" : rangeMonths === 1 ? "the last month" : `the last ${rangeMonths} months`;
  return (
    <section>
      <h2 className="mb-2 text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>{SECTION_LABELS.activity} · {range}</h2>
      <div className="mb-2 grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-border bg-card p-3"><div className="text-xs text-muted-foreground">Money in</div><div className="text-base font-bold text-foreground">{inr(income)}</div></div>
        <div className="rounded-2xl border border-border bg-card p-3"><div className="text-xs text-muted-foreground">Spent</div><div className="text-base font-bold text-foreground">{inr(spent)}</div></div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
        {sorted.length === 0 ? <p className="px-4 py-5 text-center text-[13px] text-muted-foreground">No transactions in this period.</p> : (all ? sorted : sorted.slice(0, 30)).map((t, i) => (
          <Row key={t.id ?? i} title={t.merchant || t.title || t.category} sub={`${t.category ?? ""} · ${shortDate(t.date)}`} amount={`${t.type === "income" ? "+" : "−"}${inr(Math.abs(n(t.amount)))}`} />
        ))}
      </div>
      {sorted.length > 30 && <button onClick={() => setAll((v) => !v)} className="mt-1 py-2 text-xs font-semibold text-foreground underline underline-offset-2">{all ? "Show fewer" : `Show all ${sorted.length}`}</button>}
    </section>
  );
}

function SplitPart({ split, sharer }: { split: { groups?: SplitGroup[]; entries?: SplitEntry[] } | undefined; sharer: string }) {
  const groups = split?.groups ?? [];
  const entries = split?.entries ?? [];
  return (
    <Block title={SECTION_LABELS.split} empty={!groups.length}>
      {groups.map((g) => {
        const name = (mid: string) => (mid === ME ? sharer : g.members.find((m) => m.id === mid)?.name ?? "Someone");
        const t = settleUp(balances(g, entries));
        return (
          <div key={g.id} className="px-4 py-3">
            <div className="text-sm font-semibold text-foreground">{g.name}</div>
            <div className="text-xs text-muted-foreground">{t.length ? t.map((x) => `${name(x.from)} pays ${name(x.to)} ${splitInr(x.amount)}`).join(" · ") : "Everyone is settled up"}</div>
          </div>
        );
      })}
    </Block>
  );
}

function Block({ title, empty, children }: { title: string; empty?: boolean; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-[13px] font-medium text-muted-foreground" style={{ lineHeight: 1.4 }}>{title}</h2>
      <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
        {empty ? <p className="px-4 py-5 text-center text-[13px] text-muted-foreground">Nothing in this section.</p> : children}
      </div>
    </section>
  );
}

function Row({ title, sub, amount, warn }: { title: string; sub?: string; amount: string; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="min-w-0"><span className="block truncate text-sm font-semibold text-foreground">{title}</span>{sub && <span className={`block truncate text-xs ${warn ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{sub}</span>}</span>
      <span className={`shrink-0 text-sm font-semibold ${warn ? "text-destructive" : "text-foreground"}`} style={{ fontVariantNumeric: "tabular-nums" }}>{amount}</span>
    </div>
  );
}
