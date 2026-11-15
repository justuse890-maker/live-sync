# Stage 2 — Simple Home and Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 9-card Home, the 5-tab bar and the 45-row Profile list with a three-block Home, a tab bar with a centre add button, and a grouped, searchable More screen — without touching stored data.

**Architecture:** Three new pure modules (`cardSummary`, `homeAlert`, `moreMenu`) hold every decision and are unit-tested in node. Screens (`Home`, `More`, `BottomNav`) only render what those modules return, using theme tokens. The old Dashboard is kept as an "Overview" screen so no existing card is lost.

**Tech Stack:** React 18, react-router 7 (hash router), Tailwind 4 theme tokens in `src/styles/theme.css`, lucide-react icons, vitest (node environment, `tests/**/*.test.ts`).

**Spec:** `docs/superpowers/specs/2026-11-11-simple-home-cards-split-design.md`

## Global Constraints

- No stored collection changes shape; `SCHEMA_VERSION` stays 1; nothing is added to `ALL_COLLECTIONS` in this stage.
- No existing screen or tool is deleted; every routed screen stays reachable.
- No text under 11px on any screen created or rewritten here.
- New and rewritten screens use theme tokens only (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-brand`, `text-brand-ink`) — no hard-coded hex, no `bg-white`, no `text-slate-*`.
- Copy is sentence case, no jargon names ("Net worth", not "Net Worth Command Center").
- All money is formatted with the existing `inr()` from `components/types.ts`.
- Do not touch `CaptureVoiceScan.tsx`, `lib/ocr.ts`, `lib/ocrAssets.ts`, `lib/voiceErrors.ts`, `android/`, `package.json` (owner's uncommitted work).
- Commit only when the owner asks; the "commit" step in each task is a checkpoint, skipped unless they have said to commit.

### Two deliberate differences from the spec (owner to confirm at plan review)

1. **Tab bar for this stage is `Home · Activity · [+] · Cards · More`.** The spec's final bar has `Split` in the last slot and More behind the avatar. Split does not exist until Stage 4, and a tab that opens nothing must not ship; Stage 4 swaps the slot. The Home "Split" block likewise arrives in Stage 4.
2. **Dark mode is prepared, not switched on.** New screens are token-only so they are dark-ready, but ~55 older screens hard-code light colours and would be unreadable if the phone's dark setting were followed now. The switch is turned on when those screens are converted (tracked as its own later stage).

### Look (fixed values)

- Background `#FAFAF7`, card `#FFFFFF`, ink `#111111`, muted ink `#6B6B66`, border `#E7E5DF`.
- One accent, `--brand: #C6F432` (lime) with `--brand-ink: #111111` for anything drawn on it. Used only for the add button, the active-tab dot and the Safe-to-spend progress fill.
- Primary buttons stay ink (`--primary: #111111`).
- Typeface stays Inter. Money figures use `font-variant-numeric: tabular-nums` and `letter-spacing: -0.03em`.
- All of this lives in `src/styles/theme.css` `:root`, so the owner can change the look by editing five values.

## Review Focus

1. **Card with no due day or no limit** — Home must show the card with "Set due date" / no limit bar, never `NaN%` or "due in null days". Pinned in Task 1.
2. **Card bill already marked paid this cycle** — row shows "Paid", no amount, and is not counted in any alert. Pinned in Task 1.
3. **No income recorded this month** — Safe to spend must not show a negative or `₹0` headline as if it were real; it shows the "Add income" prompt. Pinned in Task 5 (preview check) and by existing `homeHero.test.ts`.
4. **A screen missing from the More menu** — any routed screen that is not a tab and not in the menu becomes unreachable. Pinned in Task 3 (coverage test).
5. **Search with odd input** — empty string, spaces only, or regex characters like `(` must not crash and must return nothing/everything sensibly. Pinned in Task 3.

---

### Task 1: Card summary

**Files:**
- Create: `src/app/lib/cardSummary.ts`
- Test: `tests/cardSummary.test.ts`

**Interfaces:**
- Consumes: `Obligation` from `src/app/lib/obligations.ts` (fields used: `id`, `dueAt: Date`, `amount?: number`); card obligations have id `card:<cardId>` and are absent when the bill is marked paid.
- Produces:

```ts
export type CardSummaryInput = {
  id: string; bankName: string; cardName: string; last4Digits: string;
  cardType?: string; creditLimit?: number; statementDate?: number; dueDate?: number;
};
export type CardSummary = {
  id: string;
  label: string;                 // cardName, or `${bankName} ••${last4Digits}` when cardName is blank
  status: "paid" | "due_soon" | "due" | "no_due_date";
  due: number | null;            // statement amount when known, else null
  dueInDays: number | null;      // whole days from `now` to the due date; null for paid / no_due_date
  spentThisCycle: number;
  limitUsedPct: number | null;   // 0–100 rounded, capped at 100; null when no creditLimit
};
export function cardSummaries(
  cards: CardSummaryInput[],
  txs: Array<{ type: string; amount: number; date: string; creditCardId?: string; isTransfer?: boolean }>,
  obligations: Array<{ id: string; dueAt: Date; amount?: number }>,
  now?: Date,
): CardSummary[];
```

Rules the tests pin:
- Only cards with `cardType` undefined, `"credit"` or `"corporate"` are returned.
- Cycle start = most recent `statementDate` day on or before `now` (day capped at 28); with no `statementDate`, the 1st of `now`'s month. `spentThisCycle` sums `type === "expense"`, non-transfer rows for that card dated on or after cycle start and not after `now`.
- `status`: no `dueDate` → `"no_due_date"`; `dueDate` set but no `card:<id>` obligation → `"paid"`; obligation within 5 days → `"due_soon"`; otherwise `"due"`.
- Sort: `due_soon`, `due` (by `dueInDays` ascending), then `no_due_date`, then `paid`.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect } from "vitest";
import { cardSummaries } from "../src/app/lib/cardSummary";

const now = new Date(2026, 10, 11, 12); // 11 Nov 2026
const card = { id: "c1", bankName: "HDFC", cardName: "HDFC Millennia", last4Digits: "4821", cardType: "credit", creditLimit: 150000, statementDate: 5, dueDate: 22 };
const tx = (amount: number, date: string, extra = {}) => ({ type: "expense", amount, date, creditCardId: "c1", ...extra });
const ob = (days: number, amount?: number) => ({ id: "card:c1", dueAt: new Date(2026, 10, 11 + days, 9), amount });

describe("cardSummaries", () => {
  it("sums this cycle's spend and limit used", () => {
    const [s] = cardSummaries([card], [tx(640, "2026-11-04"), tx(4200, "2026-11-06"), tx(649, "2026-11-10")], [ob(11)], now);
    expect(s.spentThisCycle).toBe(4849);          // 4 Nov is before the 5 Nov statement
    expect(s.limitUsedPct).toBe(3);
    expect(s).toMatchObject({ status: "due", dueInDays: 11, due: null, label: "HDFC Millennia" });
  });
  it("quotes the statement amount and flags due soon within 5 days", () => {
    const [s] = cardSummaries([card], [], [ob(3, 12500)], now);
    expect(s).toMatchObject({ status: "due_soon", dueInDays: 3, due: 12500 });
  });
  it("shows paid when the bill obligation is gone", () => {
    const [s] = cardSummaries([card], [], [], now);
    expect(s).toMatchObject({ status: "paid", due: null, dueInDays: null });
  });
  it("handles a card with no due day and no limit", () => {
    const [s] = cardSummaries([{ ...card, dueDate: undefined, creditLimit: undefined, cardName: "" }], [tx(100, "2026-11-10")], [], now);
    expect(s).toMatchObject({ status: "no_due_date", dueInDays: null, limitUsedPct: null, label: "HDFC ••4821", spentThisCycle: 100 });
  });
  it("caps limit used at 100 and ignores transfers, income and other cards", () => {
    const [s] = cardSummaries([{ ...card, creditLimit: 1000 }], [tx(5000, "2026-11-10"), tx(900, "2026-11-10", { isTransfer: true }), tx(900, "2026-11-10", { type: "income" }), tx(900, "2026-11-10", { creditCardId: "zz" })], [ob(11)], now);
    expect(s.spentThisCycle).toBe(5000);
    expect(s.limitUsedPct).toBe(100);
  });
  it("skips debit cards and orders due-soon first, paid last", () => {
    const out = cardSummaries(
      [{ ...card, id: "paid" }, { ...card, id: "debit", cardType: "debit" }, { ...card, id: "soon" }, { ...card, id: "later" }],
      [], [{ id: "card:later", dueAt: new Date(2026, 10, 30, 9) }, { id: "card:soon", dueAt: new Date(2026, 10, 13, 9) }], now);
    expect(out.map((s) => s.id)).toEqual(["soon", "later", "paid"]);
  });
  it("starts the cycle on the 1st when there is no statement day", () => {
    const [s] = cardSummaries([{ ...card, statementDate: undefined }], [tx(10, "2026-10-31"), tx(20, "2026-11-01")], [ob(11)], now);
    expect(s.spentThisCycle).toBe(20);
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/cardSummary.test.ts` → FAIL, cannot resolve `cardSummary`.
- [ ] **Step 3: Implement `cardSummaries` in `src/app/lib/cardSummary.ts`** with the signature and rules above. Compare transaction dates by their first 10 characters (`YYYY-MM-DD`) against the cycle-start and today strings, so time zones cannot move a row across a cycle boundary.
- [ ] **Step 4: Run to verify pass** — `npx vitest run tests/cardSummary.test.ts` → 7 passed.
- [ ] **Step 5: Checkpoint (commit only if the owner has asked).**

---

### Task 2: Home alert picker

**Files:**
- Create: `src/app/lib/homeAlert.ts`
- Test: `tests/homeAlert.test.ts`

**Interfaces:**
- Produces:

```ts
export type HomeAlert = { kind: "overdue" | "review" | "budget"; text: string; target: "notes" | "review-sheet" | "budgets" };
export function pickHomeAlert(input: {
  overdue: Array<{ title: string; amount?: number }>;
  reviewCount: number;
  overBudget: Array<{ category: string; over: number }>;
}): HomeAlert | null;
```

Exact copy (amounts via `inr`):
- overdue, one: `"<title> is overdue"`; with amount: `"<title> is overdue · ₹1,200"`; several: `"3 bills are overdue"`.
- review: `"1 entry needs a second look"` / `"4 entries need a second look"`.
- budget, one: `"Food is over budget by ₹800"`; several: `"2 budgets are over"`.
- Priority: overdue, then review, then budget. Nothing to show → `null`.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect } from "vitest";
import { pickHomeAlert } from "../src/app/lib/homeAlert";
const none = { overdue: [], reviewCount: 0, overBudget: [] };

describe("pickHomeAlert", () => {
  it("returns null when nothing needs attention", () => expect(pickHomeAlert(none)).toBeNull());
  it("puts an overdue bill first", () => {
    expect(pickHomeAlert({ overdue: [{ title: "Rent", amount: 1200 }], reviewCount: 4, overBudget: [{ category: "Food", over: 800 }] }))
      .toEqual({ kind: "overdue", text: "Rent is overdue · ₹1,200", target: "notes" });
  });
  it("omits the amount when there is none and counts several", () => {
    expect(pickHomeAlert({ ...none, overdue: [{ title: "Rent" }] })?.text).toBe("Rent is overdue");
    expect(pickHomeAlert({ ...none, overdue: [{ title: "a" }, { title: "b" }, { title: "c" }] })?.text).toBe("3 bills are overdue");
  });
  it("falls back to review, then budget", () => {
    expect(pickHomeAlert({ ...none, reviewCount: 1, overBudget: [{ category: "Food", over: 800 }] })).toEqual({ kind: "review", text: "1 entry needs a second look", target: "review-sheet" });
    expect(pickHomeAlert({ ...none, reviewCount: 4 })?.text).toBe("4 entries need a second look");
    expect(pickHomeAlert({ ...none, overBudget: [{ category: "Food", over: 800 }] })).toEqual({ kind: "budget", text: "Food is over budget by ₹800", target: "budgets" });
    expect(pickHomeAlert({ ...none, overBudget: [{ category: "Food", over: 1 }, { category: "Fun", over: 2 }] })?.text).toBe("2 budgets are over");
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/homeAlert.test.ts` → FAIL.
- [ ] **Step 3: Implement `pickHomeAlert`.**
- [ ] **Step 4: Run to verify pass** — 4 passed.
- [ ] **Step 5: Checkpoint.**

---

### Task 3: Screen list and More menu

**Files:**
- Modify: `src/app/components/types.ts` (replace the `ScreenId` union with a const list)
- Modify: `src/app/UserApp.tsx:525-597` (delete the local `screenIds` array; import `SCREEN_IDS`)
- Create: `src/app/lib/moreMenu.ts`
- Test: `tests/moreMenu.test.ts`

**Interfaces:**
- Produces in `components/types.ts`:

```ts
export const SCREEN_IDS = [ /* every id in today's union, plus "overview" */ ] as const;
export type ScreenId = (typeof SCREEN_IDS)[number];
export const TAB_SCREENS: ScreenId[] = ["dashboard", "transactions", "cards", "profile"];
```

- Produces in `lib/moreMenu.ts`:

```ts
export type MoreItem = { id: ScreenId; label: string; keywords?: string };
export type MoreGroup = { key: "plan" | "borrowing" | "wealth" | "insights" | "home" | "settings"; title: string; items: MoreItem[] };
export const MORE_GROUPS: MoreGroup[];
export function searchMore(query: string): MoreItem[]; // case-insensitive substring over label + keywords; blank query → []
```

Menu contents (id → label), in this order:

| Group (title) | Items |
|---|---|
| plan — "Plan" | overview → Full overview · budgets → Budgets · buckets → Savings goals · goals → Goals · subscriptions → Subscriptions · notes → Bills and notes · calendar → Money calendar · emergency → Emergency fund · categories → Categories |
| borrowing — "Borrowing" | loans → Loans and EMIs · creditscore → Credit score |
| wealth — "Wealth" | networth → Net worth · investments → Investments · sip → SIPs · gold → Gold · property → Property · insurance → Insurance · chits → Chit funds · fire → Retire early (FIRE) |
| insights — "Insights" | reports → Reports · spending-patterns → Spending patterns · money-flow → Money flow · leakage → Money leaks · inflation → Lifestyle creep · timeline → Next 30 days · health → Money health score · coach → Ask Chiku · calens → Year at a glance · simulator → What-if lab · fraud → Unusual activity |
| home — "Home and family" | household → Household · family → Family · staff → Staff salaries · society → Society notices · reminders → Service reminders · cash → Cash wallet |
| settings — "Settings" | notifications → Notifications · accounts → Accounts · import → Import transactions · paste → Add from bank messages · documents → Documents · tax → Tax assistant · itr-filing → File income tax return · cloud-backup → Cloud backup · data-safety → Data safety and account · security → Security · privacy → Privacy and data · ai-settings → AI assistant · language-settings → Language · pricing → Plan · feedback → Send feedback · contact → Help and support · privacy-policy → Privacy policy · terms → Terms |

Keywords carry the old names so search still finds them, e.g. `networth` → `"command center assets"`, `leakage` → `"wealth leakage detector"`, `inflation` → `"lifestyle inflation monitor"`, `simulator` → `"money lab"`, `calens` → `"ca lens statements"`, `subscriptions` → `"subscription shield"`, `fraud` → `"ai fraud alerts"`, `timeline` → `"financial timeline"`, `cards` is a tab and is not listed.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect } from "vitest";
import { SCREEN_IDS, TAB_SCREENS } from "../src/app/components/types";
import { MORE_GROUPS, searchMore } from "../src/app/lib/moreMenu";

const items = MORE_GROUPS.flatMap((g) => g.items);

describe("moreMenu", () => {
  it("lists only routed screens, each once", () => {
    const ids = items.map((i) => i.id);
    expect(ids.filter((id) => !SCREEN_IDS.includes(id))).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("reaches every screen that is not a tab", () => {
    const hidden = SCREEN_IDS.filter((id) => !TAB_SCREENS.includes(id) && id !== "figma" && !items.some((i) => i.id === id));
    expect(hidden).toEqual([]);
  });
  it("has six groups with plain labels", () => {
    expect(MORE_GROUPS.map((g) => g.key)).toEqual(["plan", "borrowing", "wealth", "insights", "home", "settings"]);
    expect(items.find((i) => i.id === "networth")?.label).toBe("Net worth");
    expect(items.every((i) => !/Command Center|Detector|Monitor|Engine|Shield/.test(i.label))).toBe(true);
  });
  it("searches labels and old names, safely", () => {
    expect(searchMore("gold").map((i) => i.id)).toEqual(["gold"]);
    expect(searchMore("COMMAND").map((i) => i.id)).toEqual(["networth"]);
    expect(searchMore("")).toEqual([]);
    expect(searchMore("   ")).toEqual([]);
    expect(searchMore("(")).toEqual([]);
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run tests/moreMenu.test.ts` → FAIL.
- [ ] **Step 3: Convert `ScreenId` to `SCREEN_IDS`/`TAB_SCREENS` in `components/types.ts`** (same ids as today, plus `"overview"`), and make `UserApp.tsx` use `SCREEN_IDS` for `isScreenId` and `TAB_SCREENS` for `tabRoots`. Route rendering for `overview` is added in Task 5; until then it falls through like any unknown render.
- [ ] **Step 4: Implement `moreMenu.ts`** from the table. `searchMore` uses `String.includes`, never a `RegExp` built from input.
- [ ] **Step 5: Run to verify pass** — `npx vitest run tests/moreMenu.test.ts` → 4 passed; `npx vitest run` → all files pass.
- [ ] **Step 6: Checkpoint.**

---

### Task 4: Theme tokens and tab bar

**Files:**
- Modify: `src/styles/theme.css` (`:root` values; add `--brand-ink`, `--color-brand`, `--color-brand-ink` to `@theme inline`)
- Modify: `src/app/components/BottomNav.tsx`
- Modify: `src/app/UserApp.tsx` (the `<BottomNav … />` line and `activeTab`)
- Modify: `src/app/lib/locales/en.ts`, `hi.ts`, `mr.ts` (add `nav.cards`, `nav.more`)

**Interfaces:**
- Consumes: `TAB_SCREENS` (Task 3).
- Produces: `BottomNav({ active, onChange, onAdd, hideAdd })` — `hideAdd` replaces `hideFab`; same call site.

- [ ] **Step 1: Set the look values** in `theme.css` `:root` exactly as listed under "Look (fixed values)" (`--background`, `--card`, `--popover`, `--foreground`, `--card-foreground`, `--primary`, `--ring`, `--muted-foreground`, `--border`, `--brand`, new `--brand-ink`), and expose `--color-brand` / `--color-brand-ink` in `@theme inline`. Leave the `.dark` block as is.
- [ ] **Step 2: Rewrite `BottomNav`**: five equal slots — Home (`dashboard`, `Home` icon), Activity (`transactions`, `ArrowLeftRight`), add button, Cards (`cards`, `CreditCard`), More (`profile`, `Menu`). The add button is the third slot, a 48px circle `bg-brand text-brand-ink`, `aria-label="Add"`, inside the bar (no absolute positioning). Labels 11px. Active tab: ink label, weight 600, and a 4px `bg-brand` dot under the label; inactive: `text-muted-foreground`. When `hideAdd` is true the centre slot is an empty spacer so tabs do not shift.
- [ ] **Step 3: Add locale keys** — en: `"nav.cards": "Cards"`, `"nav.more": "More"`; hi: `"कार्ड"`, `"और"`; mr: `"कार्ड"`, `"आणखी"`.
- [ ] **Step 4: Update `UserApp`** — `activeTab` is `screen` (no `goals → buckets` special case, since Buckets is no longer a tab); pass `hideAdd={screen === "notes"}`.
- [ ] **Step 5: Verify in the preview at 375×812** on `#/`, `#/transactions`, `#/cards`, `#/profile`, `#/budgets`:
  - the add button sits inside the bar and covers no page content;
  - exactly the matching tab is marked `aria-current="page"` on the four tab screens, none on `#/budgets`;
  - tapping the add button opens "Add transaction";
  - smallest computed font size in `.bottom-nav` is 11px.
- [ ] **Step 6: Run** `npx vitest run` → all pass. **Checkpoint.**

---

### Task 5: New Home

**Files:**
- Create: `src/app/components/screens/Home.tsx`
- Create: `src/app/components/home/HomeSafeToSpend.tsx`, `HomeCards.tsx`, `HomeAlert.tsx`
- Modify: `src/app/UserApp.tsx` (render `Home` for `dashboard`, `Dashboard` for `overview`)
- Modify: `src/app/components/screens/Dashboard.tsx` (accept `onBack`; show a back header titled "Full overview" instead of the greeting header when `onBack` is given)

**Interfaces:**
- Consumes: `buildHero` (`lib/homeHero.ts`), `computeSnapshot` (`lib/snapshot.ts`), `buildObligations(store, 45, 20)` and `dueLabel` (`lib/obligations.ts`), `cardSummaries` (Task 1), `pickHomeAlert` (Task 2), `useReviewItems` + `ReviewSheet` + `EditTransaction`, `SafeToSpendSheet`, `NotificationBell`, `inr`, `tap`.
- Produces: `Home({ go, onAdd }: { go: (id: ScreenId) => void; onAdd: () => void })`; `Dashboard` gains optional `onBack?: () => void`.

Layout, top to bottom (one column, `px-5`, 24px between blocks):
1. **Header row**: avatar button (first letter of the user's first name, else a `User` icon; `aria-label="More"`, goes to `profile`), month switcher (same behaviour as today), `NotificationBell`.
2. **`HomeSafeToSpend`** `{ hero, isCurrentMonth, monthLabel, onOpenMath, onAddIncome }`:
   - label "Safe to spend" 13px muted; figure 44px, weight 700, tabular numbers, on one line (`whitespace-nowrap`); `hero.free < 0` → label "Short by" and figure in `text-destructive`.
   - sub-line 12px muted: `₹85,000 in · ₹31,469 spent · ₹0 bills left` (past months: `… in · … spent`).
   - 6px bar: spent share in ink, bills share in `--warning`, remainder `bg-brand`.
   - whole block is a button opening `SafeToSpendSheet`.
   - `hero.moneyIn === 0` → instead: "No income added for <Month> yet." and an ink button "Add income" calling `onAddIncome`.
3. **`HomeCards`** `{ cards: CardSummary[], onOpen, onAdd }`: section label "Cards"; one row per card — label (14px, 600), right-aligned amount (`inr(due)` when known, otherwise `inr(spentThisCycle)` with "spent" beside it); second line 12px muted: `Due in 11 days` / `Due today` / `Paid` / `Set due date`, plus `4% of limit` when `limitUsedPct !== null`; 4px bar when a limit exists (`bg-brand` under 30, `--warning` 30–74, `--destructive` 75+). `due_soon` rows show the due text in `text-destructive`. Max three rows, then "See all cards". Empty: one dashed row "Add a card". Every row opens `cards`.
4. **`HomeAlert`** `{ alert: HomeAlert | null, onOpen }`: renders nothing for `null`; otherwise one full-width row, 13px, `ChevronRight`, tinted by kind (overdue → destructive tint, others → warning tint). `target` `"notes"` → `/notes?tab=reminders`, `"budgets"` → `budgets`, `"review-sheet"` → opens `ReviewSheet` in place.
5. Empty app (no transactions, no cards): only the header and one card — "Start with your first entry" and an ink button "Add income or expense" calling `onAdd`.

Inputs: `overdue` = obligations with `overdue === true`; `overBudget` = `snap.budget.rows` where `spent > limit`, as `{ category, over: spent - limit }`; `reviewCount` = `useReviewItems().items.length`.

- [ ] **Step 1: Build the three `home/` components** as presentational components with the props above.
- [ ] **Step 2: Build `Home.tsx`** composing them from the store, with the same `useMemo` dependencies `Dashboard.tsx` uses for `snap`, `upcoming` and `hero`.
- [ ] **Step 3: Route it** — `dashboard` → `<Home go={go} onAdd={openQuickAdd} />`; `overview` → `<Dashboard go={go} onAdd={openQuickAdd} onBack={onBack} />`.
- [ ] **Step 4: Verify in the preview at 375×812 with the sample data** (salary ₹85,000; six expenses totalling ₹31,469; one HDFC card, statement day 5, due day 22):
  - Home text contains "Safe to spend", "₹53,531", "₹85,000 in · ₹31,469 spent", "HDFC Millennia", "Due in 11 days";
  - the page has no "Financial snapshot", "Your goals" or "budget" card;
  - smallest font size inside the page is ≥ 11px; no element extends past 375px outside a horizontal scroller;
  - `#/overview` shows the old cards under the title "Full overview" with a working back button;
  - delete the salary row in the sample data → Home shows "No income added for November yet." and "Add income";
  - empty sample data → only "Start with your first entry".
- [ ] **Step 5: Run** `npx vitest run` and `npm run build` → both succeed. **Checkpoint.**

---

### Task 6: More screen

**Files:**
- Create: `src/app/components/screens/More.tsx`
- Modify: `src/app/UserApp.tsx` (render `More` for `profile`)
- Modify: `src/app/lib/locales/en.ts`, `hi.ts`, `mr.ts` (`profile.title`, `profile.dataSafe`)
- Leave: `src/app/components/screens/Profile.tsx` in place, unrouted, until Stage 4 is done.

**Interfaces:**
- Consumes: `MORE_GROUPS`, `searchMore` (Task 3); `useEntitlements`, `useTranslation`, `api.session`, `api.signout`, `APP_VERSION`.
- Produces: `More({ go }: { go: (id: ScreenId) => void })`.

Layout:
1. Header title "More".
2. Account row: avatar initials, name, plan badge (same logic as `Profile.tsx:117-140`), "Manage" → `data-safety`.
3. Search input, placeholder "Search tools and settings". With a non-blank query, show `searchMore` results as a flat list; no results → "Nothing matches “<query>”."
4. Six group rows from `MORE_GROUPS`, collapsed by default, showing the title and item count (`Plan · 9`). Tapping expands in place (`aria-expanded`), one group open at a time. Item rows: label 14px, `ChevronRight`, min-height 48px. `pricing` shows the plan badge text; `language-settings` shows the current language name.
5. Sign-out with the existing two-step confirm. Confirm copy changes to **"Your data stays on this phone."** (en; hi: "आपका डेटा इसी फ़ोन पर रहता है।", mr: "तुमचा डेटा याच फोनवर राहतो.") — the current "safely in the cloud" line is untrue for an on-device app.
6. Footer `LiveSync AI · v<APP_VERSION>`.

- [ ] **Step 1: Build `More.tsx`** to the layout above, token colours only.
- [ ] **Step 2: Update locales** — `profile.title` → "More" (hi "और", mr "आणखी") and `profile.dataSafe` as above.
- [ ] **Step 3: Route it** — `profile` → `<More go={go} />`.
- [ ] **Step 4: Verify in the preview at 375×812:**
  - collapsed, the whole screen shows six group rows without scrolling past the sign-out row more than one screen;
  - expanding "Wealth" lists eight items and tapping "Net worth" opens `#/networth`;
  - typing "gold" shows one result; typing "command" shows "Net worth"; typing "(" shows the nothing-matches line;
  - for every item id in `MORE_GROUPS`, loading `#/<id>` renders a non-empty page (run the same hidden-iframe sweep used in the audit);
  - sign-out confirm reads "Your data stays on this phone."
- [ ] **Step 5: Run** `npx vitest run` and `npm run build` → both succeed. **Checkpoint.**

---

### Task 7: Whole-stage check

- [ ] **Step 1:** `npx vitest run` → all files pass (47 existing + 3 new).
- [ ] **Step 2:** `npm run build` → succeeds.
- [ ] **Step 3: Data unchanged** — in the preview, read every key in IndexedDB `livesync-cache/collections` before and after opening Home, Cards, More and three tools; the record counts per collection are identical.
- [ ] **Step 4: Screen sweep** — load all `SCREEN_IDS` at 375×812; each renders non-empty with no uncaught error; the four tab screens mark the right tab.
- [ ] **Step 5:** Screenshot Home, Cards and More for the owner.
