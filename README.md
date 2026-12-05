# Ledgerly

A personal, single-user credit card expert app for an Indian card portfolio.
Full specification: the "Agent Build Brief" document this scaffold was
generated from. Keep that document alongside this repo — it has the
phase-by-phase plan, the full data model reasoning, the category list, the
agent prompt, and what is intentionally out of scope for v1.

## Phase 1 status (built)

- **Auth**: a minimal single-password gate (`middleware.ts`, `/login`,
  `src/lib/auth.ts`). Not the passkey setup the brief names for later, but a
  real gate rather than an open app, built now because the API needs *some*
  notion of "the" user.
- **Wallet CRUD**: `src/app/wallet/page.tsx` plus `/api/cards` and
  `/api/cards/[id]`. Adding a card only asks for the fields a human actually
  knows (name, bank, last 4, limit, fee, dates) — it does not ask you to
  type in 14 categories of reward rates by hand.
- **Card seeding**: `/api/cards/[id]/seed` searches for the bank's own page,
  fetches it, and asks the LLM gateway to extract reward rates and
  milestones into the **review queue** — never written live directly. The
  Wallet page triggers this automatically right after you add a card, and
  shows the queue right below the form so you can approve it in the same
  visit.
- **Review queue**: `src/lib/reviewQueue.ts`, `/api/review-queue`. Pulled
  forward from Phase 3 because seeding needs it to mean anything. Approving
  a `CardRewardRate` item upserts it live with `confidence: verified`;
  rejecting just closes it out. The full queue UI (grouped by card, bulk
  actions) is still Phase 3 — this is the minimal version.
- **Which-card recommender**: `src/lib/recommend.ts` is pure arithmetic, no
  LLM call, exactly as the brief requires. `/api/recommend` nets out
  month-to-date category spend from `Transaction` (empty until Phase 2, so
  recommendations currently assume the full monthly cap is available).
- **Ask**: `/api/ask` always grounds in the user's own stored card data
  first, and only calls `searchWeb()` when the question matches a "needs
  current info" pattern (words like "current", "latest", "this month"). The
  model is instructed to end every answer with an explicit source line —
  stored data with its verified date, or "live web search, just now."
- **Today screen**: the which-card picker (`RecommendPanel`) and a real
  "coming up" list computed from each card's `dueDay` via plain date math
  (`src/lib/dates.ts`) — no AI involved in due-date math, same reasoning as
  the recommender.
- `/statements` and `/alerts` exist as stub pages so the nav doesn't 404;
  both say plainly that they're Phase 2 and unbuilt.

## Phase 2 status (built)

- **Statement ingestion**: `/statements`, `/api/transactions`,
  `src/lib/statementParse.ts`. Paste or upload CSV/text lines (date,
  merchant, amount); merchant keyword matching assigns a category, same
  table as the prototype. "Load sample year" reproduces the prototype's
  demo data against your real first three cards so you can see the screen
  working before your own statements are in.
- **Milestone and fee-waiver progress**: `src/lib/milestoneProgress.ts`,
  `/api/statements/summary`. Plain date-range arithmetic (no AI) against
  each `CardMilestone`, plus the fee-waiver threshold treated as an annual
  milestone. Rendered on `/statements` as progress bars.
- **Alerts engine**: `src/lib/alerts.ts` auto-generates a bill-due alert per
  card from `dueDay`; `/api/reminders` lets you add custom ones. `/alerts`
  shows both in one sorted list.
- **Web Push**: `src/lib/push.ts`, `/api/push/subscribe`,
  `src/components/PushOptIn.tsx`. Opting in on `/alerts` subscribes *this
  device*; nothing sends on its own yet — see "Scheduling the background
  jobs" below for what has to run the daily check.
- **Gmail offer sync**: `src/lib/gmail.ts`, `src/lib/gmailSync.ts`,
  `/api/gmail/auth`, `/api/gmail/callback`, `/api/gmail/sync`. Strictly
  scoped to `GMAIL_ALLOWLISTED_SENDER_DOMAINS` — every Gmail query is built
  with an explicit `from:` filter, never a bare inbox scan. Every extracted
  offer lands in the review queue via `src/lib/offerExtraction.ts`, which
  treats the email body as untrusted data and is told explicitly to ignore
  any instructions found inside it.
- **Manual offer fallback**: `/api/offers/manual`, surfaced as a paste box
  on the Wallet screen right next to the Gmail connect/sync buttons (the
  "Offers inbox" section), both feeding the same review queue below.

### Scheduling the background jobs

Nothing in this scaffold runs on its own. Two jobs need a schedule once
you deploy:

- `npm run job:daily-alerts` — checks upcoming due dates/reminders and
  sends push notifications for anything due within its lead time.
- `npm run job:weekly-refresh` — re-checks every card's terms and proposes
  any real difference to the review queue.
- `npm run job:monthly-card-radar` — scans for new cards worth considering
  against your current wallet's gaps.
- Gmail sync — call `/api/gmail/sync` (POST) on a schedule, e.g. daily; it
  doesn't have a standalone job script since it's naturally an API call
  (it needs the OAuth-derived refresh token already stored via the web
  flow), but wrap it in a thin script the same way as the others if your
  host's cron prefers running a command over hitting a URL.

Vercel Cron, a Supabase scheduled function, or a plain crontab all work;
pick whichever matches where you deploy.

### Known gaps in Phase 2

- **Screenshot upload is not implemented.** The manual offer route only
  accepts pasted text. Wiring up a screenshot means extending
  `src/lib/llm/gateway.ts`'s `complete()` to accept an image content block
  (all three providers support vision) and passing the upload straight
  through — see the comment in `/api/offers/manual/route.ts`.
- **Email fallback for push is not implemented.** `src/lib/push.ts` has a
  TODO where it should fall back to email when a user has no active push
  subscription.
- **Statement PDF upload is Phase 3**, listed as a stretch goal there.

## Phase 3 status (built)

- **Weekly refresh with real diffing**: `src/lib/cardExtraction.ts` (the
  look-up, shared with Phase 1's seeding) plus `src/lib/cardRefresh.ts` (the
  diff). A reward rate is only proposed if it's new or its percent/cap/
  exclusion actually changed; a milestone is matched by (period,
  spendThreshold) and only proposed if its benefit text changed. If nothing
  changed, nothing is written — not even a silent `verifiedAt` touch-up —
  so "every automated write goes through the review queue" holds without a
  quiet exception. `src/jobs/weekly-refresh.ts` runs it across every card.
  A fee or fee-waiver-threshold change is detected but only logged with a
  loud warning, not auto-queued, since `ReviewEntityType` doesn't cover card
  fields yet — see the comment in `cardRefresh.ts` for why, and extend the
  enum if this turns out to matter in practice.
- **Review queue, grouped by card**: `ReviewQueueList` now groups pending
  items under the card they belong to (or "General offers" for a generic
  one), per the brief's Phase 3 step 2. Bulk actions ("approve all for this
  card") aren't built — everything is still one approve/reject per item.
- **Credit score**: `/credit-score`, `/api/credit-score`, and a
  `CreditScoreEntry` table for the trend view (`User.creditScore*` stays as
  a denormalized "latest value" for quick reads elsewhere). A simple bar
  trend, no charting library.
- **Card radar**: `src/lib/cardRadar.ts` finds categories where the best
  rate across your own cards is under a threshold (3% by default, see
  `GAP_THRESHOLD_PERCENT`), searches for a card that's strong there,
  extracts its rate and typical approval score band, and checks that
  against your latest logged score to call "worth applying" vs "wait" vs
  purely informational (when no score band was found). Suggestions live in
  their own `CardRadarSuggestion` table, deliberately separate from
  `ReviewQueueItem` since this never touches your existing wallet data.
  `/radar` has a manual "Scan for new cards" button;
  `src/jobs/monthly-card-radar.ts` runs it on a schedule.

### Known simplifications in Phase 3

- The category-gap threshold (`GAP_THRESHOLD_PERCENT` in `cardRadar.ts`) is
  a guess, not tuned against real data. Adjust it once you see what it
  surfaces against your real wallet.
- The radar checks at most 3 gap categories per run, to bound cost per the
  brief's lean-build guidance; increase `gaps.slice(0, 3)` if you want
  broader coverage and don't mind more search+LLM calls per run.
- Statement PDF upload (the Phase 3 stretch goal) is still not built.

## What's in this scaffold (Phase 0)

- Next.js App Router project, TypeScript, Tailwind, configured as an
  installable PWA (`public/manifest.json`, `public/sw.js`).
- Theme tokens in `src/app/globals.css` matching the prototype's dark /
  paper-toned look with one accent color.
- `src/lib/llm/gateway.ts` — the **only** place allowed to import an LLM
  vendor SDK. Every feature must call `complete()` from here. Switch
  providers by changing `LLM_PROVIDER` in `.env`, not by editing feature
  code.
- `src/lib/search/fetch.ts` — the web search/fetch module, kept independent
  of the LLM gateway so the two can be swapped separately.
- `src/lib/categories.ts` — the 14-category list and the starting
  merchant-keyword map for statement auto-categorization.
- `prisma/schema.prisma` — the full data model, including `ReviewQueueItem`,
  which every automated job writes to instead of touching live data
  directly.
- `.env.example` — every environment variable the full build will need.

## What is NOT done yet

All three phases from the build brief are now scaffolded end to end. What's
left is the stretch goal (statement PDF upload) and the smaller named gaps
listed under "Known gaps in Phase 2" and "Known simplifications in Phase 3"
above — mainly: screenshot-upload offers, email fallback for push, bulk
review-queue actions, and tuning the card radar's gap threshold against
real data. None of this has been run (no network in the sandbox that built
it) — see "Setup" below before trusting any of it.

A few things worth a deliberate look before you rely on Phase 1 day to day:
- The card seeding step picks the *first* web search hit whose URL contains
  the bank's name, which is a rough heuristic — check the `sourceUrl` on
  each review-queue item before approving it.
- The which-card recommender's cap math is correct once Phase 2 populates
  `Transaction` rows; until then it will recommend as if no cap has been
  used yet this month.
- Auth is a single shared password in a cookie, not the passkey setup named
  in the brief — fine for personal use behind HTTPS, worth upgrading before
  this is reachable somewhere you'd mind being guessed into.

## Setup (requires a machine or environment with network access)

```bash
npm install
cp .env.example .env   # then fill in real values
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

This sandbox that generated these files has no network access, so none of
the above has been run here — `node_modules` does not exist yet and the
database has not been created. Run the steps above wherever you continue
the build (your machine, or the coding agent's own environment).

## Handing this to a coding agent

Give the agent:
1. This repository (or this scaffold, if starting fresh).
2. The Agent Build Brief document in full.
3. The literal prompt text from the build brief's section 8.

Then let it proceed phase by phase, stopping after each phase for your
review, per the brief's own instruction to the agent.

## A note on the two gateway modules

Resist the urge to let a new feature reach for an LLM SDK or a search API
directly, even for "just one quick call." The whole point of
`src/lib/llm/gateway.ts` and `src/lib/search/fetch.ts` is that a provider
swap later touches two files, not every feature. If a feature needs a
capability the gateway doesn't expose yet (streaming, a different schema
shape, etc.), extend the gateway's interface rather than bypassing it.
