import { Home, ArrowLeftRight, CreditCard, Users, Plus } from "lucide-react";
import { ScreenId } from "./types";
import { hapticLight } from "../lib/native";
import { useTranslation } from "../lib/i18n";

type TabDef = { id: ScreenId; labelKey: string; icon: typeof Home };

// Two tabs either side of the add button, which sits in the bar so it never covers page content.
const left: TabDef[] = [
  { id: "dashboard", labelKey: "nav.home", icon: Home },
  { id: "transactions", labelKey: "nav.activity", icon: ArrowLeftRight },
];
const right: TabDef[] = [
  { id: "cards", labelKey: "nav.cards", icon: CreditCard },
  { id: "split", labelKey: "nav.split", icon: Users },
];

export function BottomNav({ active, onChange, onAdd, hideAdd }: { active: ScreenId; onChange: (id: ScreenId) => void; onAdd: () => void; hideAdd?: boolean }) {
  const { t } = useTranslation();

  const tab = (def: TabDef) => {
    const Icon = def.icon;
    const isActive = active === def.id;
    return (
      <button
        key={def.id}
        onClick={() => { hapticLight(); onChange(def.id); }}
        aria-current={isActive ? "page" : undefined}
        className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 transition-colors duration-150 ${isActive ? "text-primary" : "text-muted-foreground"}`}
      >
        <span className={`grid h-8 w-12 place-items-center rounded-xl ${isActive ? "bg-[#f4dfd6]" : ""}`}><Icon className="size-5" strokeWidth={isActive ? 2.4 : 1.8} /></span>
        <span className="truncate max-w-full" style={{ fontSize: 11, fontWeight: isActive ? 600 : 500 }}>{t(def.labelKey)}</span>
        
      </button>
    );
  };

  return (
    <div className="bottom-nav relative z-30">
      <div className="mx-3 mb-3 rounded-[28px] bg-card border border-border px-2 py-1.5 flex items-center shadow-[0_10px_30px_rgba(33,35,70,0.12)]">
        {left.map(tab)}
        <div className="flex-1 flex items-center justify-center">
          {!hideAdd && (
            <button
              onClick={() => { hapticLight(); onAdd(); }}
              className="size-12 rounded-full bg-primary text-[#ffd873] flex items-center justify-center active:scale-95 transition-transform duration-150"
              aria-label="Add"
            >
              <Plus className="size-6" strokeWidth={2.4} />
            </button>
          )}
        </div>
        {right.map(tab)}
      </div>
    </div>
  );
}
