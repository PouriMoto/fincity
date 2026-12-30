# BLUEPRINT_3PKG (W1, 2026-12-18) — cashflow, budgeting, debt
Spine = Khan TX (unit 1 Budgeting and saving: Budgeting / (untitled) / Reducing expenses / Saving money; unit 4 Loans and debt: Borrowing money / Types of loans / Terms of borrowing / Debt / Bankruptcy). Persian = adapted for Iran; English = same adapted content aligned to Khan scope. `+IR` = our own Iranian addition. `[OWNER-REVIEW]` = legal/tax/rate claim the owner must confirm before publishing.
Access: P = public (SEO text: concept, examples, Asks), M = member (worksheet, habits, game, tracking), V = premium (deeper second half). Difficulty: B beginner, I intermediate, A advanced.
Indicators: K = knowledge (Ask quiz), A = attitude (poll item, descriptive; also replayed by the package game), B = behavior (habit check-ins -> financial_habit_followthrough + package indicator when live).

## Package cashflow (4 lessons; Khan: Budgeting + "importance of regular tracking")
| # | slug | Lesson (Khan source) | Diff/min | K | A | Worksheet | 2 habits | Access |
|---|---|---|---|---|---|---|---|---|
| CF1 | cashflow (PILOT, built) | One-month map: 3 outflows + remainder, savings rate (what is a budget) | B/20 | cashflow_budget_knowledge | cashflow_tracking_attitude (poll cf-stance) | cashflow (wizard, built) | cf-payday-split (monthly), cf-week-glance (weekly) | P concept+Asks, M worksheet, V none |
| CF2 (BUILT) | periodic-costs | Periodic costs: one twelfth a month; +IR Nowruz, insurance, fees [OWNER-REVIEW fees] | B/20 | same | same | periodic-share | cf-sinking-move (monthly), cf-list-glance (monthly) | P, M |
| CF3 (BUILT) | irregular-income | Irregular income: plan on the floor; +IR commission/freelance/informal pay | I/25 | same | same | income-floor | cf-floor-update (monthly), cf-good-month-split (monthly) | P concept, M, V extra scenarios |
| CF4 (BUILT) | tracking-30-days | 30-day log, categories, finding the leak; +IR inflation: rewrite your numbers every quarter | I/25 | same | same | log-review | cf-weekly-log (weekly), cf-month-first-week (monthly) | P, M, V |
Notes: CF1 text today still holds CF2-CF4 sections (kept so nothing is lost); C-CF trims CF1 to the map + log intro and moves the rest. Game: cashflow-pulse (attitude, replayable) proposed for C-CF if time, else M2.

## Package budgeting (4 lessons; Khan: Budgeting, Reducing expenses, Saving money)
| # | slug | Lesson | Diff/min | K | A | Worksheet | 2 habits | Access |
|---|---|---|---|---|---|---|---|---|
| BU1 | budget-basics | Budget purpose, build one; 50/30/20 localized as need/flex/future with a note that Iranian rent share often breaks the ratio | B/20 | cashflow_budget_knowledge | budgeting_stance_attitude (planned) | budget-build | bu-monthly-plan (monthly), bu-envelope-check (weekly) | P, M |
| BU2 | reduce-expenses | Reducing expenses, unit pricing, subscriptions; +IR bulk and seasonal buying [OWNER-REVIEW any price] | B/20 | same | same | trim-three | bu-trim-one (biweekly), bu-sub-review (quarterly) | P, M |
| BU3 | save-wisely | Pay yourself first, goals, saving habits; +IR value of savings under inflation (no product advice) | I/25 | same | same | save-rule | bu-pay-first (monthly), bu-goal-glance (monthly) | P, M, V |
| BU4 | budget-review | Monthly review loop, adjusting; +IR variable-income budget | I/25 | same | same | review-loop | bu-review-month (monthly), bu-adjust-one (monthly) | P, M, V |
Behavior indicator: budget_review_followthrough planned -> live in M2.

## Package debt (5 lessons; Khan unit 4)
| # | slug | Lesson | Diff/min | K | A | Worksheet | 2 habits | Access |
|---|---|---|---|---|---|---|---|---|
| DE1 | borrowing-basics | Why and where people borrow; +IR bank loan, shop instalments, family/informal, cheque as promise [OWNER-REVIEW cheque law] | B/20 | debt_concepts_knowledge | debt_stance_attitude (planned) | debt-map | de-list-update (monthly), de-due-glance (weekly) | P, M |
| DE2 | loan-types | Secured/unsecured, fixed/variable, revolving vs instalment; +IR guarantor, collateral, credit cards [OWNER-REVIEW] | I/25 | same | same | loan-compare | de-compare-before (per new loan, monthly check) | P, M |
| DE3 | loan-terms | Interest, fees, late penalty, total cost vs monthly payment; Iranian equivalents of APR [OWNER-REVIEW rates] | I/25 | same | same | total-cost | de-total-cost-check (monthly), de-read-terms (per loan) | P, M, V |
| DE4 | repay-debt | Snowball vs highest-rate, amortization, consolidation caution | I/25 | same | same | repay-plan | de-extra-payment (monthly), de-plan-review (monthly) | P, M, V |
| DE5 | debt-trouble | Falling behind: talk early, cheque/default consequences, legal options; no legal advice [OWNER-REVIEW all legal] | A/25 | same | same | trouble-plan | de-early-call (as needed monthly check), de-record-keep (quarterly) | P concept only, M, V |
Behavior indicator: debt_review_followthrough planned -> live in M2.

## Hard constraints learned in C-CF
- Habit cadence is only weekly | biweekly | monthly (no quarterly/yearly); express "every quarter" in the habit text, not the cadence.
- A worksheet activity id must be `resilience.<lesson slug>.worksheet` (one per lesson slug, file `src/data/activities/resilience/<slug>.worksheet.json`, pages `/worksheets/resilience/<slug>-fa|en.html`).
- Package `parts[].anchor` must equal the slug of a `##` heading in the lesson (digits kept, ZWNJ and punctuation removed incl. the Persian question mark).
- Knowledge Asks count per package via competency.json `cashflow_budget_knowledge.measure.lessons`; add each new lesson there.
- fa words target ~1000 (80% = hard cap at 84), en ~850 (lean v1.1, C-BU).
- Worksheet engine: copy `/home/claude/gen/ws2.py` idea = one JS engine + per-worksheet config + calc; the generator is not in the repo, the pages are the source (edit pages by find/replace).

## Measurement rules for all lessons
- One home per measure: Ask = K, poll = A (replay in game), habit check-in = B. Worksheet completion is never B.
- Every worksheet ends with exactly 1-2 habits in actions.json (check:content W1 rules); a pure calculator needs a NO_HABIT reason in check-content.
- Ids stay under 40 chars (activity id travels in events).

## Session list (each: plan first, wait, zip + next prompt)
| Id | Scope | Done when |
|---|---|---|
| C-CF | CF2-CF4 + trim CF1; 3 worksheets (W1 wizard), 6 habits, attitude polls, dated Iranian examples | lesson-check >=95 fa+en, check:content 0 errors/0 W1 warns, verify green |
| C-BU | BU1-BU4 same | same |
| C-DE | DE1-DE5 same (+ owner legal review list first) | same |
| M2 | Measurement: attitude polls -> indicators live, budget/debt review indicators live, 3 axes on map + profile with sample data | test:profile/d1/cmap green with sample data |
| Q2 | Quality: re-verify Iranian facts with dated sources, fa/en parity, 360px manual check, benchmark >=95 | owner sign-off |
| W2 (optional) | Migrate the 5 legacy worksheets to W1 standard (habit links in <body>, steps) | W1 warns = 0 |
Then v3.2 order (scams, credit+banking, ...). H2 (reminders) after content.

## OWNER-REVIEW queue (collect, do not publish unverified)
1. CF1 inflation figure (SCI Mehr 1405 = 88.7%, Trend 28 Oct 2026; SCI and Central Bank differ).
2. All DE legal/cheque/default/insolvency statements. 3. Any bank rate, fee, penalty. 4. Any price or tax claim in BU2/CF2.
