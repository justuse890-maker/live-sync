/** Every routed screen. The router, the tab bar and the More menu all read this one list. */
export const SCREEN_IDS = [
  "dashboard",
  "overview",
  "money-check",
  "commitments",
  "spend",
  "owe",
  "where",
  "household",
  "transactions",
  "goals",
  "buckets",
  "coach",
  "profile",
  "budgets",
  "subscriptions",
  "health",
  "emergency",
  "reports",
  "loans",
  "categories",
  "accounts",
  "documents",
  "tax",
  "security",
  "privacy",
  "networth",
  "timeline",
  "calendar",
  "bills-calendar",
  "notifications",
  "family",
  "family-view",
  "staff",
  "society",
  "reminders",
  "leakage",
  "inflation",
  "fire",
  "simulator",
  "import",
  "feedback",
  "cash",
  "sip",
  "chits",
  "calens",
  "ai-settings",
  "paste",
  "insurance",
  "investments",
  "gold",
  "property",
  "creditscore",
  "cards",
  "split",
  "fraud",
  "pricing",
  "itr-filing",
  "privacy-policy",
  "terms",
  "contact",
  "data-safety",
  "cloud-backup",
  "backup-file",
  "spending-patterns",
  "money-flow",
  "language-settings",
  "notes",
  "figma",
] as const;

export type ScreenId = (typeof SCREEN_IDS)[number];

/** Screens that own a slot in the bottom bar. */
export const TAB_SCREENS: ScreenId[] = ["dashboard", "transactions", "cards", "split"];


export const inr = (n: number | any, fractionDigits = 0) => {
  const num = typeof n === "number" ? n : Number(n);
  if (isNaN(num) || !isFinite(num)) return "₹0";
  const abs = Math.abs(num);
  // Safe compact representation for extreme numbers (> ₹10 Crore) to protect UI layout
  if (abs >= 100_000_000) {
    const cr = abs / 10_000_000;
    if (cr >= 1_000_000) {
      return "₹" + (cr / 1_000_000).toLocaleString("en-IN", { maximumFractionDigits: 2 }) + "M Cr";
    }
    return "₹" + cr.toLocaleString("en-IN", { maximumFractionDigits: 2 }) + " Cr";
  }
  return "₹" + abs.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(abs) ? 0 : fractionDigits, maximumFractionDigits: fractionDigits });
};
