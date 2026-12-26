import { useState } from "react";
import { Baby, BriefcaseBusiness, CreditCard, Gift, HandHeart, PawPrint, Repeat2, UserRound, Zap, ArrowDownLeft, ArrowLeftRight, Banknote, Car, Film, GraduationCap, HeartPulse, House, ReceiptText, ShoppingBag, ShoppingBasket, Sparkles, Utensils, Wallet, type LucideIcon } from "lucide-react";

import { brandIcon } from "../lib/brandIcon";

function categoryStyle(category: string, type?: string, isTransfer?: boolean): { Icon: LucideIcon; color: string; background: string } {
  if (isTransfer) return { Icon: ArrowLeftRight, color: "#1d4ed8", background: "#dbeafe" };
  if (type === "income") return { Icon: ArrowDownLeft, color: "#047857", background: "#d1fae5" };
  const name = category.toLowerCase();
  if (/credit card/.test(name)) return { Icon: CreditCard, color: "#4338ca", background: "#e0e7ff" };
  if (/subscription/.test(name)) return { Icon: Repeat2, color: "#7e22ce", background: "#f3e8ff" };
  if (/bills|utilit/.test(name)) return { Icon: Zap, color: "#a16207", background: "#fef9c3" };
  if (/gift/.test(name)) return { Icon: Gift, color: "#be185d", background: "#fce7f3" };
  if (/personal/.test(name)) return { Icon: UserRound, color: "#4338ca", background: "#e0e7ff" };
  if (/children/.test(name)) return { Icon: Baby, color: "#be185d", background: "#fce7f3" };
  if (/pet care/.test(name)) return { Icon: PawPrint, color: "#a16207", background: "#fef9c3" };
  if (/support|donation/.test(name)) return { Icon: HandHeart, color: "#047857", background: "#d1fae5" };
  if (/business/.test(name)) return { Icon: BriefcaseBusiness, color: "#1d4ed8", background: "#dbeafe" };
  if (/groc|supermarket/.test(name)) return { Icon: ShoppingBasket, color: "#047857", background: "#d1fae5" };
  if (/food|dining|snack|cafe|restaurant/.test(name)) return { Icon: Utensils, color: "#c2410c", background: "#ffedd5" };
  if (/travel|transport|fuel|cab/.test(name)) return { Icon: Car, color: "#0369a1", background: "#e0f2fe" };
  if (/shopping|shop|clothing/.test(name)) return { Icon: ShoppingBag, color: "#7e22ce", background: "#f3e8ff" };
  if (/medical|health/.test(name)) return { Icon: HeartPulse, color: "#be123c", background: "#ffe4e6" };
  if (/rent|home|housing/.test(name)) return { Icon: House, color: "#1d4ed8", background: "#dbeafe" };
  if (/entertainment|movie/.test(name)) return { Icon: Film, color: "#be185d", background: "#fce7f3" };
  if (/tuition|education/.test(name)) return { Icon: GraduationCap, color: "#4338ca", background: "#e0e7ff" };
  if (/emi|loan/.test(name)) return { Icon: Banknote, color: "#a16207", background: "#fef9c3" };
  if (/salary|income/.test(name)) return { Icon: Wallet, color: "#047857", background: "#d1fae5" };
  if (/festival/.test(name)) return { Icon: Sparkles, color: "#b45309", background: "#fef3c7" };
  return { Icon: ReceiptText, color: "#475569", background: "#e2e8f0" };
}

export function TransactionIcon({ merchant, category, type, isTransfer }: { merchant?: string; category?: string; type?: string; isTransfer?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const logo = !isTransfer && type !== "income" && merchant ? brandIcon(merchant) : undefined;
  const { Icon, color, background } = categoryStyle(category || "", type, isTransfer);
  return (
    <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl" style={{ background, color }}>
      {logo && failedUrl !== logo
        ? <img src={logo} alt="" className="size-8 rounded-lg object-contain" onError={() => setFailedUrl(logo)} referrerPolicy="no-referrer" />
        : <Icon className="size-5" strokeWidth={2.2} />}
    </span>
  );
}

