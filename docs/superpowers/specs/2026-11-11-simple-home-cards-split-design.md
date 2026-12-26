# Simple Home, Cards up front, Split with friends — design

Date: 2026-11-11 · Branch: `redesign-simple-home` · App: LiveSync AI 2.4.1

## Goal

Make LiveSync the simplest money app a Gen Z user in India can open: one
screen that answers "how much can I spend, what do I owe on my cards, and who
owes me". Every existing tool stays available for people who want to go
deeper. No existing user data is changed or lost.

## What the owner asked for

- Simplest, most minimal app; deeper tools reachable but out of the way.
- A fresh look that appeals to Gen Z (current one reads as dated).
- Credit card tracking that is obvious, not buried.
- A Split section.
- Existing application data must survive.

Assumption (owner has not contradicted it): "Split" means splitting expenses
with friends, Splitwise-style — not the existing cash/UPI payment split.

## Out of scope

- Bank / SMS auto-reading, UPI payments, real money movement.
- Syncing a split group between phones (see Stage 4 — share is a text summary).
- Removing any existing tool or screen.
- Server changes.

## Stage 1 — fix what is broken (done on this branch)

- `/review` rendered a blank screen → route removed, now returns Home.
- `news` was a dead screen id → removed (the unused `FinancialNews.tsx` file is left in place).
- "Help & Support" did nothing → opens Contact Us.
- Version label said 2.4.0 → 2.4.1.
- Sub-screens highlighted the Home tab → no tab is highlighted on sub-screens.
- Pale text on surfaces that a global rule turns white (Card Desk intro, File ITR subtitle) → muted ink, contrast 4.8:1.

## Stage 2 — new Home and navigation

### Tabs

`Home · Activity · [+] · Cards · Split`, with the add button as the centre
slot of the bar (it no longer floats over content). The avatar at the top
left of Home opens **More** (today's Profile screen).

Buckets/Goals and Coach lose their tab slots and move into More.

### Home — three blocks only

1. **Safe to spend** — one large number for the selected month, with a single
   line under it: `₹X in · ₹Y spent · ₹Z bills left`. Tap opens the existing
   "how this is worked out" sheet. Uses the existing `buildHero` figures; no
   new maths.
2. **Cards** — one row per credit card: name, amount due (or "Add bill
   amount"), due-in-days, a thin limit-used bar. Tap opens the card. Empty
   state: "Add a card".
3. **Split** — `You're owed ₹A · You owe ₹B`, plus up to two people with the
   largest balances. Empty state: "Split a bill".

Below the three blocks, at most one **alert strip** (the single most urgent
of: overdue bill, entries needing review, over-budget). Everything else that
is on Home today (health score, net worth, goals, budget, insights, notes,
tax lens, coming-up list) moves to More or stays on its own screen; nothing
is deleted.

### More

Today's 45-row Profile list becomes six groups, each a collapsed row that
expands in place: **Plan** (budgets, goals/buckets, subscriptions, bills and
notes), **Borrowing** (loans, credit score), **Wealth** (net worth,
investments, SIP, gold, property, insurance, chits, FIRE), **Insights**
(reports, patterns, money flow, leakage, inflation, timeline, health, coach,
CA lens, simulator), **Home and family** (household, family, staff, society,
cash wallet), **Settings** (everything in today's settings and legal lists).
Plain names replace the jargon ("Net Worth Command Center" → "Net worth").
A search box at the top filters all rows.

### Look

One typeface, larger numbers, no text under 11px, one accent colour, real
dark mode following the phone setting. The exact palette is chosen by the
owner from mockups before Stage 2 is built; the layout above does not depend
on that choice. The global `!important` colour overrides in `globals.css`
are replaced by theme tokens as screens are touched, not all at once.

### Components

- `BottomNav.tsx` — new tab set and centre add button.
- `screens/Dashboard.tsx` — replaced by a small `Home.tsx` composing
  `HomeSafeToSpend`, `HomeCards`, `HomeSplit`, `HomeAlert`. The old cards move
  to an "Overview" screen reachable from More so nothing is lost.
- `screens/Profile.tsx` → `More.tsx` driven by one `moreMenu.ts` data file.

## Stage 3 — Cards up front

- Cards tab opens the existing Card Desk, re-ordered: due amount and date
  first, then limit used, then the transaction list; reward/fee details
  behind "Details".
- New pure helper `lib/cardSummary.ts`: for each card returns
  `{ due, dueInDays, spentThisCycle, limitUsedPct, status }` from existing
  `creditCards` + `transactions` (cycle = statement day to statement day).
  Home and the Cards tab both read it, so the numbers always agree.
- "Mark bill paid" and "Enter bill amount" one tap from the row (both
  already exist in the store).

## Stage 4 — Split with friends

### Data (new, additive)

Two new on-device collections, added to `ALL_COLLECTIONS` so they are
covered by backup, export, erase and the native mirror:

- `splitGroups`: `{ id, name, members: [{ id, name }], createdAt }` — the
  user is always member `"me"`. A one-to-one split is a two-member group.
- `splitEntries`: `{ id, groupId, kind: "expense" | "settlement", title,
  amount, paidBy, shares: [{ memberId, amount }], date, txId? }`.

No existing collection changes shape. `SCHEMA_VERSION` stays 1.

### Logic

`lib/splitMath.ts` (pure, unit-tested):
- `balances(group, entries)` → net per member; always sums to zero.
- `settleUp(balances)` → smallest list of "A pays B ₹x".
- `shareEqually(amount, memberIds)` → shares in whole paise that add up
  exactly to the amount (remainder goes to the payer).

### Screens

- **Split tab**: totals, then groups/people with their balance.
- **Group**: entries list, balances, "Settle up", "Share summary" (plain
  text via the existing share sheet — no account needed for friends).
- **Add split**: amount, title, paid by, split equally or by amounts.
  If "I paid", optionally records only **my share** as an expense in
  Activity so monthly spending is not overstated; the link is kept in `txId`.
- Quick Add gets a "Split this" switch that opens the same form pre-filled.

### Errors

- Shares that do not add up to the amount block saving with the difference shown.
- Deleting a member with a non-zero balance is refused with the reason.
- Deleting a split entry that created an Activity expense asks whether to remove that too.

## Data safety

- Backup taken before work: `backup-before-redesign-2026-11-11.tgz`.
- All work on branch `redesign-simple-home`; the uncommitted voice/OCR work is left as is.
- Stages 2–3 change screens only. Stage 4 only adds collections.
- Before each stage ships: the full test suite, a production build, and a
  check in the preview that existing sample records still load and total
  the same as before.

## Testing

- Unit tests first for `cardSummary.ts` and `splitMath.ts` (rounding,
  zero-sum, settle-up, cycle boundaries, paid/unpaid bills).
- A test that every screen id in `moreMenu.ts` is a routed screen, so a dead
  menu row cannot ship again.
- Preview walk-through of every screen at phone width after each stage.

## Order

Stage 2 → 3 → 4, each its own implementation plan and its own review.
