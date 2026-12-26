/**
 * glass.tsx — the warm glass look shared by Home and the four answer screens: a soft tinted page, frosted
 * cards, one big number at the top, and Chiku small in the header.
 */
import type { CSSProperties, ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Sparrow } from "./Sparrow";
import type { Mood } from "../lib/sparrow";

export const TINT = { peach: "#FBD7B5", mint: "#CDE8DA", lilac: "#D6CFF0", rose: "#F9D3CB" } as const;

/** A full screen whose colour fades into cream a little way down. */
export function WarmPage({ tint = TINT.peach, children }: { tint?: string; children: ReactNode }) {
  return <div className="warm-page flex min-h-0 flex-1 flex-col" style={{ "--tint": tint } as CSSProperties}>{children}</div>;
}

export function AnswerHeader({ title, say, mood = "idle", onBack, right }: { title: string; say: string; mood?: Mood; onBack?: () => void; right?: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-xl shrink-0 items-center gap-3 px-4 py-3">
      {onBack && (
        <button onClick={onBack} aria-label="Go back" className="glass grid size-11 shrink-0 place-items-center !rounded-full">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      )}
      {!onBack && <Sparrow mood={mood} size={58} />}
      <div className="min-w-0 flex-1">
        <h1 className="font-serif-display truncate text-xl font-bold leading-tight">{title}</h1>
        <p className="font-hand text-[1.2rem] leading-none text-[#8A3B57]">{say}</p>
      </div>
      {onBack && <Sparrow mood={mood} size={52} />}
      {right}
    </div>
  );
}

export function Glass({ children, className = "", label }: { children: ReactNode; className?: string; label?: string }) {
  return <section aria-label={label} className={`glass p-4 ${className}`}>{children}</section>;
}

export function Caption({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-muted-foreground"><span>{left}</span>{right !== undefined && <span>{right}</span>}</div>;
}

export function Big({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`font-serif-display break-words text-[2.6rem] font-bold leading-tight tabular-nums ${className}`}>{children}</div>;
}

/** Parts of a whole. `whole` defaults to the sum of the parts. */
export function Bar({ parts, whole, label, className = "h-2.5" }: { parts: Array<{ value: number; color: string }>; whole?: number; label: string; className?: string }) {
  const total = Math.max(whole ?? parts.reduce((s, p) => s + p.value, 0), 1);
  return (
    <div role="img" aria-label={label} className={`flex w-full overflow-hidden rounded-full bg-[#3b1f33]/10 ${className}`}>
      {parts.map((p, i) => <span key={i} style={{ width: `${Math.max(0, Math.min(100, (p.value / total) * 100))}%`, background: p.color }} />)}
    </div>
  );
}

/** One row of a list: what it is, a line under it, and its amount. Tappable when `onClick` is given. */
export function Line({ title, sub, amount, dot, onClick, extra }: { title: ReactNode; sub?: ReactNode; amount?: ReactNode; dot?: string; onClick?: () => void; extra?: ReactNode }) {
  const inner = (
    <>
      {dot && <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: dot }} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-extrabold">{title}</span>
        {sub && <span className="block text-xs text-muted-foreground">{sub}</span>}
      </span>
      {amount !== undefined && <span className="font-serif-display shrink-0 text-base font-bold tabular-nums">{amount}</span>}
      {extra}
    </>
  );
  const cls = "flex min-h-12 w-full items-center gap-2.5 py-2 text-left";
  return onClick ? <button type="button" onClick={onClick} className={cls}>{inner}</button> : <div className={cls}>{inner}</div>;
}

export const cta = "flex min-h-13 w-full items-center justify-center rounded-full bg-primary px-4 text-[15px] font-extrabold text-primary-foreground active:scale-[0.99]";
