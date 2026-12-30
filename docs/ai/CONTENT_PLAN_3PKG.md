# CONTENT_PLAN_3PKG — cashflow, budgeting, debt (content-first)
Principle (owner, 2026-12-18): the infrastructure is ready; without good, complete content, nothing measures anything. Content quality is the goal; every lesson must feed the three measures: knowledge (Asks), attitude (self-report/scenario, no right answer), behavior (worksheet events + habit check-ins).

## State today
- Packages budgeting, cashflow, debt: 1 lesson each, Asks wired (cashflow_budget_knowledge, debt_concepts_knowledge), NO worksheet/activity => no habit template possible (validator needs a live activity), behavior indicators only "planned" (budget_review_followthrough, debt_review_followthrough), attitude: cashflow_mapping (baseline) only; debt_stance_attitude planned.
- Sources: sources/khan-tx-teks unit 1 (Budgeting and saving, 3 lessons/9 articles/5 videos) and unit 4 (Loans and debt, 5/13/13); khan-va-epf units 13/16 are duplicates (SOURCE_MAP). Khan use approved, source attribution required in each lesson.
- Worksheet standard is a DRAFT (docs/product/WORKSHEET_STANDARD.md); SDK = public/fc-sdk.js (FC.step, FC.pick, FC.stat, complete(), "add to My actions" bar).

## Sessions (one chat each; plan first, wait for approval, zip + next prompt at the end)
1. W1 + blueprint + pilot (NEXT): finalize lesson skeleton (LESSON_STANDARD.md), worksheet standard + SDK extension for behavior recording + check:content rules; blueprint for the 3 packages (lesson list from Khan units + Iran additions, per-lesson K/A/B indicators, access split public/member/premium, difficulty, habit templates); build ONE pilot lesson end-to-end (cashflow lesson 1: fa+en, worksheet, Asks, attitude item, habit, sources) and calibrate quality.
2. C-CF: finish the cashflow package (about 4 lessons) to the standard.
3. C-BU: budgeting package (about 4 lessons).
4. C-DE: debt package (about 5 lessons; Iran: installments, informal loans, cheque, loan interest, credit cards).
5. M2: measurement checkpoint on the 3 packages (all three axes visible on the competency map and profile, test with sample data), indicators moved from planned to live.
6. Q2: quality pass (Iran facts re-verified with dated sources, fa/en parity, 360px manual check, benchmark >= 95).
Then continue v3.2 order (scams, credit+banking, ...). H2 (external reminders) after content; needs migration + consent + delivery test in Iran.

## Content rules
- Persian adapted for Iran; English = the same adapted content (not a US copy). Examples in rial/toman with the date of any number and its source; verify current Iranian facts (rates, rules, cheque law) by search; flag legal/tax claims for owner review.
- Three access levels: public (SEO text of selected lessons) / member (worksheets, tracking, games, My actions) / premium (see REQUIREMENTS_V2 line 28). Difficulty beginner/intermediate/advanced per lesson.
- Attitude items are descriptive self-report ("no better or worse"), never a score of the person.
- No streaks, no guilt copy; sensitive numbers stay on the device (sensitive = local-only).

## DECISIONS (owner + analysis, 2026-12-18) — binding for W1 and all content sessions
1. Four roles, one chain: Lesson = knowledge (Asks) -> Game = attitude discovery (repeatable per session/period) -> Worksheet = plan builder -> Habit = behavior (check-ins over time). Each measure has exactly one home; nothing is measured twice.
2. Worksheets are CONNECTED TO HABITS. A worksheet is not a one-off calculator: it ends by turning the user's own result into 1-2 tiny habits (fixed templates; amounts/text stay local-only). Behavior is measured by the habit check-ins, NOT by "worksheet completed". Every worksheet ends with a habit offer; a pure calculator with no habit needs a written justification in the blueprint. Doing every habit is never required (user picks).
3. Games STAY games: they help understanding and reveal attitude each time the user plays (descriptive bands, no better/worse). Replaying after weeks gives an attitude trend on the profile (GamePerf/timeline already exist). A game may optionally suggest a related habit at the end (FC.action.href); it never creates a habit alone and needs no worksheet.
4. Why: it closes the audit gap (a habit template needs a live activity: worksheet = that activity), keeps behavior data honest (repeated actions, not a form submit), keeps attitude separate from behavior, and matches the goal of the worksheets: help people set habits toward financial wellbeing.
5. Content spine = Khan Academy (more coherent): lesson order, learning objectives and scope follow sources/khan-tx-teks (unit 1 budgeting+saving, unit 4 loans+debt; VA units are duplicates). Persian = localized for Iran (rial/toman, informal loans, cheques, installments, inflation; US-only items such as 401k/FICO/FAFSA replaced by Iranian equivalents, each confirmed with a dated source). English = the same adapted content, aligned to the Khan course scope (not a US copy). Write in our own words, keep Khan attribution in each lesson; our own additions are marked in the blueprint.
