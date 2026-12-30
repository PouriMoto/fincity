# LESSON_STANDARD v1 (W1, 2026-12-18)
Applies to every lesson in cashflow / budgeting / debt and all later packages. Binding with CONTENT_PLAN_3PKG DECISIONS.
Mechanical checks: `npm run check:lessons` (>=85 floor; pilot target >=95 in fa AND en) + `npm run check:content` (worksheet/habit chain).

## 1. Chain (one home per measure)
Lesson = knowledge (Ask quiz) -> Game = attitude discovery (repeatable) -> Worksheet = plan builder -> Habit = behavior (check-ins).
Nothing is measured twice. Behavior = habit check-ins, never "worksheet completed".

## 2. Fixed skeleton (same order, fa + en twins)
| # | Block | Rule |
|---|---|---|
| 1 | Decision line | First paragraph: ONE decision the learner can make this week. |
| 2 | Hook | `Say` pair or poll `Ask` in the first ~30 lines. |
| 3 | Concept | 3-5 `##` sections, each ends with something the learner does or answers. No paragraph > ~5 lines. |
| 4 | Iranian example | `Callout type="example"` with numbers: each has date + source in the text or Sources; unverified legal/tax claim = marker `[OWNER-REVIEW]` in the blueprint, never silently shipped. |
| 5 | Myth + warning | >=1 `myth`, >=1 `warning`. |
| 6 | Knowledge Asks | >=2 quiz (every option has `why`), these are the ONLY knowledge items. |
| 7 | Attitude item | 1 poll `Ask`, descriptive options, "no better/worse" in every `why`; maps to the package attitude indicator; never scored as right/wrong. |
| 8 | Worksheet | `<Worksheet />` + `StudioCTA`; wizard per WORKSHEET_STANDARD. |
| 9 | Habit | Worksheet ends with 1-2 habit templates (own activity). `Mission` items start with a verb. |
| 10 | Sources | `## Sources` >=4 openable references incl. the Khan lesson (attribution) + dated Iranian sources. |

## 3. Access levels (REQUIREMENTS_V2 line 28)
Frontmatter-free tag per section in the blueprint, applied via lesson `access`:
- public: concept + examples + Asks (SEO text). 
- member: worksheet, habits, game, tracking, My actions.
- premium: deeper second half (extra scenarios, templates). Max ~30% of a lesson; never the only copy of a safety fact.

## 4. Difficulty
beginner (no prior terms, 1 formula), intermediate (2 formulas or a trade-off), advanced (combines two earlier lessons or irregular income). Declared in blueprint; `minutes` honest (+-20%).

## 5. Editorial (reviewer, not script)
1. Numbers are illustrative unless sourced; date + source for every Iranian figure; "rules and rates change, verify with the institution/lawyer".
2. Descriptive attitude copy only. No streaks, no guilt/blame sentences ("you failed", "lazy").
3. Persian first, natural; English = same adapted content (Khan scope), own words, Khan attribution kept.
4. Sensitive amounts stay on the device (SDK reduces them to bands/filled).
5. No named products/tickers; no promised returns.

## 6. Pilot quality bar
fa and en >= 95 on `check:lessons` + the 6 W1 rules in check:content green + fa/en parity (same Ask/Think/Mission ids) + owner reads the Iranian numbers marked OWNER-REVIEW.
