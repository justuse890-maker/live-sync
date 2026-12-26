import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, LogOut, Search, X } from "lucide-react";
import { Header, Screen } from "../Shell";
import { ScreenId } from "../types";
import { api } from "../../lib/api";
import { APP_VERSION } from "../../data";
import { useEntitlements } from "../../lib/useEntitlements";
import { useTranslation } from "../../lib/i18n";
import { MORE_GROUPS, MoreGroup, MoreItem, searchMore } from "../../lib/moreMenu";
import { tap } from "../../lib/feedback";

/**
 * More — every tool and setting that is not a bottom tab, in six groups with a search box.
 * The list itself lives in lib/moreMenu.ts, where a test keeps it in step with the router.
 */
export function More({ go, onBack }: { go: (id: ScreenId) => void; onBack?: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [query, setQuery] = useState("");
  const [openGroup, setOpenGroup] = useState<MoreGroup["key"] | null>(null);
  const [signOutConfirm, setSignOutConfirm] = useState(false);
  const { isLifetime, isPaid, inTrial, isPromoUser, promoDaysLeft } = useEntitlements();
  const { t, langMeta } = useTranslation();

  useEffect(() => {
    api.session().then((s) => {
      setName((s?.user?.user_metadata?.name as string | undefined)?.trim() || s?.user?.email?.split("@")[0] || "");
      setEmail(s?.user?.email || "");
    }).catch(() => { /* signed-in details are optional here */ });
  }, []);

  const plan = isLifetime ? "Lifetime" : isPromoUser ? `Pro · ${promoDaysLeft} days free` : isPaid ? "Pro" : inTrial ? "Pro trial" : "Free";
  const parts = name.split(" ").filter(Boolean);
  const initials = (parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : name.slice(0, 2)).toUpperCase();
  const results = searchMore(query);
  const searching = query.trim().length > 0;

  const badgeFor = (id: ScreenId) => (id === "pricing" ? plan : id === "language-settings" ? langMeta.native : undefined);
  const row = (item: MoreItem) => (
    <button key={item.id} onClick={() => { tap(); go(item.id); }} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left active:bg-muted transition-colors">
      <span className="min-w-0 truncate text-sm text-foreground">{item.label}</span>
      <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
        {badgeFor(item.id)}
        <ChevronRight className="size-4" aria-hidden />
      </span>
    </button>
  );

  return (
    <>
      <Header title={t("profile.title")} showBack={!!onBack} onBack={onBack} />
      <Screen>
        <div className="px-5 pt-2 space-y-4">
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{initials || "–"}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-semibold text-foreground">{name || "Your account"}</div>
              <div className="truncate text-xs text-muted-foreground">{[plan, email].filter(Boolean).join(" · ")}</div>
            </div>
            <button onClick={() => { tap(); go("data-safety"); }} className="shrink-0 rounded-full bg-muted px-3.5 py-2 text-xs font-semibold text-foreground active:scale-95 transition-transform">{t("profile.manage")}</button>
          </div>

          <label className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools and settings"
              aria-label="Search tools and settings"
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            {searching && <button onClick={() => setQuery("")} aria-label="Clear search" className="text-muted-foreground"><X className="size-4" /></button>}
          </label>

          {searching ? (
            results.length > 0 ? (
              <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">{results.map(row)}</div>
            ) : (
              <p className="px-1 text-sm text-muted-foreground">Nothing matches “{query.trim()}”.</p>
            )
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
              {MORE_GROUPS.map((g) => {
                const open = openGroup === g.key;
                return (
                  <div key={g.key}>
                    <button
                      onClick={() => { tap(); setOpenGroup(open ? null : g.key); }}
                      aria-expanded={open}
                      className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-muted transition-colors"
                    >
                      <span className="text-[15px] font-semibold text-foreground">{g.title}</span>
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        {g.items.length}
                        <ChevronDown className={`size-4 transition-transform duration-150 ${open ? "rotate-180" : ""}`} aria-hidden />
                      </span>
                    </button>
                    {open && <div className="border-t border-border bg-background/60 divide-y divide-border">{g.items.map(row)}</div>}
                  </div>
                );
              })}
            </div>
          )}

          {signOutConfirm ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <p className="text-center text-sm font-semibold text-foreground">{t("profile.signOutConfirm")}</p>
              <p className="text-center text-xs text-muted-foreground">{t("profile.dataSafe")}</p>
              <div className="flex gap-2">
                <button onClick={() => setSignOutConfirm(false)} className="flex-1 rounded-full bg-muted py-2.5 text-sm font-semibold text-foreground">{t("profile.cancel")}</button>
                <button onClick={() => api.signout()} className="flex flex-[2] items-center justify-center gap-1.5 rounded-full bg-destructive py-2.5 text-sm font-semibold text-destructive-foreground">
                  <LogOut className="size-3.5" aria-hidden /> {t("profile.signOut")}
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setSignOutConfirm(true)} className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-4 text-sm font-semibold text-destructive active:scale-[0.99] transition-transform">
              <LogOut className="size-4" aria-hidden /> {t("profile.signOut")}
            </button>
          )}

          <div className="py-2 text-center text-xs text-muted-foreground">LiveSync AI · v{APP_VERSION}</div>
        </div>
      </Screen>
    </>
  );
}
