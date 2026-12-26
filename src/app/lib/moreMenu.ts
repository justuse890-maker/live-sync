/**
 * moreMenu.ts — every tool and setting that is not a bottom tab, in six plain-named groups.
 *
 * tests/moreMenu.test.ts fails if a routed screen is missing from here, so a screen can never
 * become unreachable, and if an id here is not routed, so a row can never open nothing.
 * `keywords` hold the older names so people who search for them still land in the right place.
 */
import type { ScreenId } from "../components/types";

export type MoreItem = { id: ScreenId; label: string; keywords?: string };
export type MoreGroup = { key: "plan" | "borrowing" | "wealth" | "insights" | "home" | "settings"; title: string; items: MoreItem[] };

export const MORE_GROUPS: MoreGroup[] = [
  {
    key: "plan", title: "Plan", items: [
      { id: "spend", label: "What can I spend?", keywords: "daily limit safe to spend today" },
      { id: "owe", label: "What do I owe?", keywords: "due bills payments loans" },
      { id: "where", label: "Where did it go?", keywords: "spending categories month" },
      { id: "commitments", label: "Monthly commitments and Can I afford it", keywords: "emi fixed payments buy afford purchase" },
      { id: "overview", label: "Full overview", keywords: "dashboard snapshot summary" },
      { id: "budgets", label: "Budgets", keywords: "limits" },
      { id: "buckets", label: "Goals", keywords: "savings goals buckets targets" },
      { id: "subscriptions", label: "Subscriptions", keywords: "subscription shield renewals" },
      { id: "bills-calendar", label: "Bills calendar", keywords: "upcoming due payments" },
      { id: "notes", label: "Bills and notes", keywords: "reminders to-do" },
      { id: "calendar", label: "Money calendar", keywords: "life os calendar" },
      { id: "emergency", label: "Emergency fund", keywords: "emergency survival runway" },
      { id: "categories", label: "Categories", keywords: "expense categories tags" },
    ],
  },
  {
    key: "borrowing", title: "Borrowing", items: [
      { id: "loans", label: "Loans and EMIs", keywords: "borrowings emi tracker" },
      { id: "creditscore", label: "Credit score", keywords: "cibil" },
    ],
  },
  {
    key: "wealth", title: "Wealth", items: [
      { id: "networth", label: "Net worth", keywords: "command center assets liabilities" },
      { id: "investments", label: "Investments and SIPs", keywords: "portfolio stocks mutual funds sip systematic monthly" },
      { id: "gold", label: "Gold", keywords: "gold tracker jewellery" },
      { id: "property", label: "Property", keywords: "real estate rent" },
      { id: "insurance", label: "Insurance", keywords: "policies premium" },
      { id: "chits", label: "Chit funds", keywords: "committee kitty" },
      { id: "fire", label: "Retire early (FIRE)", keywords: "fire engine financial independence" },
    ],
  },
  {
    key: "insights", title: "Insights", items: [
      { id: "money-check", label: "Money check", keywords: "warnings red flags mentor job loss emergency risk" },
      { id: "reports", label: "Reports", keywords: "analytics cash flow" },
      { id: "spending-patterns", label: "Spending patterns", keywords: "compare months" },
      { id: "money-flow", label: "Money flow", keywords: "sankey where income goes" },
      { id: "leakage", label: "Money leaks", keywords: "wealth leakage detector" },
      { id: "inflation", label: "Lifestyle creep", keywords: "lifestyle inflation monitor" },
      { id: "timeline", label: "Next 30 days", keywords: "financial timeline radar" },
      { id: "health", label: "Money health score", keywords: "financial health" },
      { id: "coach", label: "Ask Chiku", keywords: "coach ai sparrow chat" },
      { id: "calens", label: "Year at a glance", keywords: "ca lens statements" },
      { id: "simulator", label: "What-if lab", keywords: "money lab simulator scenarios" },
      { id: "fraud", label: "Unusual activity", keywords: "ai fraud alerts" },
    ],
  },
  {
    key: "home", title: "Home and family", items: [
      { id: "household", label: "Household", keywords: "home" },
      { id: "family", label: "Family sharing", keywords: "family finance shared share view only wife husband parents" },
      { id: "staff", label: "Staff salaries", keywords: "household staff maid driver" },
      { id: "society", label: "Society notices", keywords: "maintenance community" },
      { id: "reminders", label: "Service reminders", keywords: "auto reminders" },
      { id: "cash", label: "Cash wallet", keywords: "cash pockets" },
    ],
  },
  {
    key: "settings", title: "Settings", items: [
      { id: "notifications", label: "Notifications", keywords: "alerts" },
      { id: "accounts", label: "Accounts", keywords: "connected accounts bank hub" },
      { id: "import", label: "Import transactions", keywords: "csv statement upload" },
      { id: "paste", label: "Add from bank messages", keywords: "sms paste" },
      { id: "documents", label: "Documents", keywords: "document vault files" },
      { id: "tax", label: "Tax assistant", keywords: "regime 80c" },
      { id: "itr-filing", label: "File income tax return", keywords: "itr autopilot" },
      { id: "backup-file", label: "Backup file and new phone", keywords: "restore move transfer reinstall export import" },
      { id: "cloud-backup", label: "Cloud backup", keywords: "google drive restore" },
      { id: "data-safety", label: "Data safety and account", keywords: "delete account export" },
      { id: "security", label: "Security", keywords: "app lock biometric pin" },
      { id: "privacy", label: "Privacy and data", keywords: "" },
      { id: "ai-settings", label: "AI assistant", keywords: "own key byok" },
      { id: "language-settings", label: "Language", keywords: "hindi marathi" },
      { id: "pricing", label: "Plan", keywords: "subscription plan pro upgrade pricing" },
      { id: "feedback", label: "Send feedback", keywords: "bug suggestion" },
      { id: "contact", label: "Help and support", keywords: "contact us" },
      { id: "privacy-policy", label: "Privacy policy", keywords: "legal" },
      { id: "terms", label: "Terms", keywords: "terms and conditions legal" },
    ],
  },
];

const ALL_ITEMS = MORE_GROUPS.flatMap((g) => g.items);

/** Case-insensitive match on the label and the older names. A blank query matches nothing. */
export function searchMore(query: string): MoreItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return ALL_ITEMS.filter((i) => `${i.label} ${i.keywords ?? ""}`.toLowerCase().includes(q));
}
