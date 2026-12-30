# UPGRADE PLAN (U-sessions): blueprint -> site, decided 2026-12-12

> Read after HANDOFF.md. Forward plan for the upgrade. Old S/C sessions stay in SESSIONS.md/ROADMAP.md.
> Source docs (put in `docs/product/`): LEARNING_MAP, MEASUREMENT_MAP, ACTIVITY_CONTRACT, BUILD_PLAYBOOK_AND_PROMPTS, FINANCE_CITY_ACTIVITY_DATA_CONTRACT, FINANCE_CITY_AI_ACTIVITY_PROMPTS. The 191 YAML files are REFERENCE ONLY (not runtime, not hand-maintained).

## Owner decisions (final, do not re-ask)
- **D1 Hormat is removed.** Finance City is the only product. Delete/replace every Hormat dependency: `StudioCTA.astro`, `PUBLIC_HORMAT_URL` (.env.example, deploy.yml), `llms.ts`, privacy page, `report.mjs`, docs. CTAs point to internal activities (worksheets/games/simulations on this site). The old rule "do not rebuild games here, link to Hormat" is CANCELLED.
- **D2 One comprehensive lesson per package.** Parts of the blueprint = sections (anchors) inside the lesson, not separate pages. Splitting a Part into its own lesson is possible later without breaking URLs.
- **D3 No 191 YAML files.** Source of truth stays `src/data/lessons/<path>/<slug>.json` (+ zod). Add ONE small file per package: `src/data/packages/<path>/<package>.json` (title fa/en, objectives, parts[] with section anchor, lesson slugs, activity ids, indicator ids). Syllabus titles/order may change; URLs may not (redirect if they do).
- **D4 The three job lessons stay** (`job-income`, `side-income`, `job-return`): they become a package "income" under resilience. Chapter order may be reorganized.
- **D5 Local use is free, saving needs sign-up.** Anyone can open and use worksheets/games/simulations locally. Saving history, tracking over time and comparing with past sessions require an account (anonymous user sees a clear "sign up to save" prompt). Baseline assessment is optional and short. Exact money values stay on the device unless the user explicitly opts in (open question for U5).
- **D6 Return loop (Hooked model, ethical).** Trigger -> Action -> Variable reward -> Investment, with the core reward = "compare with my past self".
  - Trigger: user-chosen check-in cadence and reminders (opt-in), in-site "your check-in is due" card; no fake countdowns, no shame, no streak-loss.
  - Action: one-tap check-in (< 30 s).
  - Variable reward: honest, varied feedback (new insight on each comparison, scenario variants, what changed / what did not).
  - Investment: saved sessions, actions and history that make the next visit more valuable.
  - Completion is never claimed as financial improvement (see Appendix B of the data contract).
- **NON-REGRESSION RULE (all U-sessions):** lessons stay visual and interactive (images/video slots, Ask/Think/Mission/Spoiler/Calc/Cards, teacher/student dialogue, covers). Existing MDX bodies are not rewritten by U-sessions. Mobile 360px, fa RTL + en LTR, benchmark >= 95 must still pass. Authoring a new lesson must not get harder than `npm run new:lesson`.

## Sessions
| # | Name | Deliver | Accept |
|---|------|---------|--------|
| U0 | Decisions | this file | DONE 2026-12-12 |
| U1 | Curriculum layer **(DONE 2026-12-12)** | `src/data/packages/**` + zod schema + loader merge; `npm run new:package`; `check:content` validates package<->lesson<->activity refs; Hormat removal (D1); income package (D4) | add a package via one file + MDX; build + checks clean; URLs unchanged |
| U2 | Navigation UX **(DONE 2026-12-12)** | path page = packages (3 levels), sidebar opens only current package, per-package progress, "next step" button, Part anchors inside lessons, "coming soon" shown as a counter not 60 dashed cards | fa/en 360px, zero console errors, no MDX body changes |
| U3 | Activity contract v1 + SDK adapter **(DONE 2026-12-12)** | `FC.session/event/result/state` over legacy `FC.track/result/save/load`; origin+source check in Game bridge; tiny `activity.json` per activity (not YAML) + validator; one sample (emergency-fund) | legacy worksheets still work; forged postMessage rejected |
| U4 | Session history backend **(DONE 2026-12-12)** | PocketBase `fc_activity_sessions/events/results` (append-only, idempotent) without dropping `fc_results`; wire 8 worksheets + game; verify manifests against real HTML; sign-up prompt for saving (D5) | retry does not duplicate; second attempt does not overwrite first |
| U5 | Profile + optional baseline **(DONE 2026-12-12)** | short baseline, indicators shown separately with source/version, no global score, snapshots never overwritten | re-assessment keeps old record |
| U6 | My Actions + check-in loop **(DONE 2026-12-12)** | templates per activity, user confirms; one-tap check-in; built-in Jalali/Gregorian calendar instead of email; advanced-activity SDK (step/pick/stat/abandon) | create action -> check in -> trend (tested on a real PocketBase) |
| W1 | Worksheet + game standard v2 **(DEFERRED by owner 2026-12-13: runs together with the content sprints C, after the lesson/worksheet content is complete)** | upgrade the 5 live worksheets and the game to `docs/product/WORKSHEET_STANDARD.md` (wizard, autosave, print, SDK steps, next-action bar); convert cashflow/budgeting/debt stubs; `check:content` rules for the standard | each page passes the checklist; stats appear in `npm run report` |
| U7 | Compare with past self + next step **(DONE 2026-12-13)** | timeline of sessions/indicators ("then vs now"), rule-based next-step card, periodic review | works from real session data |
| U8 | Authoring tools **(DONE 2026-12-13)** | Studio forms for package/activity, Claude skill/prompt for building activities (Prompt 4/8 of the AI prompts doc), GUIDE.md update | a new package + activity added without touching renderer code |
| U9 | Pilot + hardening | security, accessibility, deploy, SMTP, rate limits, data export/delete | checklist in MEASUREMENT_MAP sec. 12 |

Content tracks (run in parallel after U2, 4 lessons per sprint, benchmark >= 95): C2 finish resilience incl. income package -> investing (8 metadata lessons first) -> life-design (4 first).

## Known risks
- Existing lessons already cover whole packages; mapping them to Parts is by section headings (check each MDX in U1, do not assume).
- Soft gate is not real protection (see HANDOFF). Saving requires an account; premium content would need the hard gate (L4).
- `fc_results` upserts the latest `(aid, kind, ref)`; history needs U4 migration + rollback plan. Ask owner before any DB change.
- Blueprint English labels are working drafts; review during content sprints.

## U1 result (what exists now)
- 8 package files in `src/data/packages/resilience/`: behavior(10), cashflow(20), budgeting(30), debt(40), emergency-shocks(50: income-shock + emergency-fund, the only 2-lesson active package, as in LEARNING_MAP), insurance-risk(60), resilience-system(70), income(80, coming-soon: job-income, side-income, job-return, no MDX yet, parts empty).
- Parts/anchors were generated from the real h2 headings (fa+en) with `npm run new:package -- ... --from-mdx`; verified against MDX by `check:content` and against built HTML ids.
- Tools: `new:package`, `test:packages` (11 tests), `check:content` section 5. Hormat removed from code/data/CI; `StudioCTA` keeps name/props (48 MDX uses) and links to the lesson worksheet or shows "coming soon". Lesson `cta` texts were rewritten to worksheet wording. investing/life-design lessons have no package yet (warnings only).
- Verified: build 35 pages, URL list identical, lesson MDX hashes identical (only the 2 legal privacy pages changed), check:lessons all PASS, test:studio OK.
- Not done / for later: package `objectives` (empty; content sprints), indicator registry (U5), activity registry/validator (U3), `emergency-fund` 12-month simulation (does not exist on the site yet; U3+), investing/life-design packages (when their lessons are written).

## U2 result (what exists now)
- `lib/course.ts::packageGroups(path, lang, current)` (path -> packages -> lessons; `rest` = lessons in no package). New `fc/CourseCard.astro` (the old card markup, unchanged). `CourseView`: catalog = accordion of packages (only the continue/current package open, per-package counter+bar, coming-soon packages collapsed into one line); panel = only the current package + "In this lesson" part links (existing heading anchors). Paths without packages keep the flat list; non-live lessons shown as a counter ("N lessons coming soon").
- `courseui.ts::hydrate` also fills `[data-pkg]` counters/`--pk` bar and, once per page load, opens only the package containing the continue lesson.
- Sidebar (astro.config.mjs): path > package > lesson, `collapsed:true` on both levels (only the current branch is open); routeData sets icon/color only on the path level.
- `NextLesson`: next lesson in package order, else first lesson of the next package with a "Next package" label.
- ui.json keys added to `course`: pkgSoon, lessonsSoon, partsTitle, nextPackage. CSS appended to fc.css ("U2" block).
- Verified: build OK, URL list identical, lesson MDX hashes identical, check:content/test:packages/check:lessons/test:studio OK, new `npm run test:courseui` (jsdom, runs the real hydrate on the built path page; needs `npm i --no-save jsdom esbuild` and a prior build). Built-HTML checks: 7 package blocks / 1 open, part links resolve to real heading ids (fa+en), next-package labels correct.
- NOT verified (no browser in the build environment): real 360px layout, RTL look of `<details>` and sidebar, console errors. Do this manual check once (5 items): (1) /fa/paths/resilience/ at 360px: one package open, no horizontal scroll; (2) tap another package: it opens; (3) open a lesson: sidebar shows only its package open; (4) "In this lesson" links jump to the right heading; (5) end-of-lesson card shows "Next package" on package boundaries; repeat in /en/. Report anything off to the next session.

## U3 result (what exists now)
- Manifests: `src/data/activities/resilience/emergency-fund.{worksheet,simulation}.json` (worksheet live, simulation planned). Schema/loader/validator in `schema.mjs`/`load.mjs`; `check:content` section 6; `index.ts` exports `activities`, `activityById`. Details: MEASUREMENT.md "Activity contract v1", DATA.md "U3".
- SDK (`public/fc-sdk.js`): `FC.session` (start/complete/fail/get/history), `FC.event`, `FC.state` over legacy track/result/save/load; `emergency-fund-fa|en.html` carry `data-fc-activity/-version/-type` on `<body>`. Legacy worksheets produce the same events and result shape.
- Bridge: `src/lib/bridge.mjs` (source + origin + shape + size + type allowlist) used by `Game.astro`.
- Tests: new `npm run test:activity` (58 checks). Verified: build 35 pages, HTML page list identical, MDX hashes identical, check:content/test:packages/test:courseui/check:lessons/test:studio/test:activity all OK.
- Decisions made in U3 (owner may veto): (1) activity events are named `<worksheet|game>_activity_*` so the unchanged backend hook sanitizes them; (2) the existing sample game was NOT turned into an activity (U4 wires the game); (3) planned simulation manifest exists only to satisfy the package list; (4) local session history `fc:sessions:<id>` (bands only, last 20) added for U7.
- NOT verified: real browser (no Chrome here): the iframe origin check relies on sandboxed frames reporting origin `"null"` (spec behavior; verify once in Chrome/Firefox that the sample game still saves/reports: open emergency-fund lesson, play one round, check `localStorage fc:queue` has `game_end`).
- Open for U4: server history (sid idempotency), `fc_results` overwrite, the other 7 manifests, game manifest, sign-up prompt.

## U4 result
- Migration `1700000004` (3 append-only collections, unique `sid`), hooks in `fc.pb.js`/`lib.js`, `GET /fc/me/sessions`, auth header now sent with events. Details: CONTRACTS.md. Sign-up bar for anonymous users in `fc-sdk.js` (D5). Wired: 5 worksheets (fa+en) + emergency-fund game + manifests; cashflow/budgeting/debt are stubs (not wired). Found+fixed: 4 worksheets had a leftover `<body data-fc-ws="{{REF}}">`.
- Verified on a real PocketBase v0.40.6: retry no duplicate, second attempt keeps the first, anonymous not stored, raw values stripped, events idempotent.
## U5 result
- Migration `1700000005` (`fc_assessments`), `POST /fc/assessment`, `GET /fc/me/assessments`; `indicators.json` + `baseline.json` + zod + `validateBaseline`; `lib/baseline.mjs`; `fc/Profile.astro` + `/fa|en/profile/` (linked from /me/). Details: MEASUREMENT.md "U4 + U5".
- Verified: build 37 pages (only the 2 new profile pages added), lesson MDX hashes identical, all suites green incl. `test:profile` (34) and `e2e:backend` (22, real PocketBase).
- NOT verified: real browser/360px look of the profile form (RTL radios, dark mode); sign-up bar look; origin check in Chrome/Firefox (from U3). Privacy page text not updated (legal review).
- Decisions made (owner may veto): baseline = 3 self-report items + goal; saving to account is an explicit button, not automatic; no `fc_profiles` collection (context lives inside each snapshot); the other 3 worksheets left unwired.

## Decisions added in U6 (owner)
- D7: reminders = an in-site calendar on the same backend (Jalali on fa, Gregorian on en); no email/push for now.
- D8: worksheets and games may be single-file HTML or SPA; the platform contract (`mode: "api"`) supports both and records steps and stats easily.
- D9: worksheets get upgraded using the owner's reference worksheet as the quality bar (W1, before U7).

## U7 result
- Page `/fa|en/progress/` (`fc/Progress.astro`, `lib/progress.mjs`, rules + copy in `src/data/nextsteps.json`, zod `NextSteps`, `validateNextSteps`, linked from /me/). Device-first: reads `fc:assessments`, `fc:sessions:<activity>`, `fc:actions`, `fc:checkins`; merges account copy (assessments + `/fc/me/sessions`) by id/sid, never overwrites device data.
- Sections: next-step card (first matching rule: action due > no baseline > low indicator (<=2) > activity not done > review due > fallback), then vs now (last two baseline snapshots, per indicator up/same/down/limited with limitation text, no score), repeated activities (two newest sessions of one activity: labels changed/same, "limited" when the activity version differs, no up/down claimed for bands), check-ins of the last 8 weeks (counts only), periodic review (`reviewDays: 30`, a card, no push), timeline.
- Decisions made (owner may veto): review cadence fixed at 30 days in nextsteps.json (not per user); "low" = value <= 2 on the 1-4 self-report scale; no new DB collection or migration; review reuses the baseline form on /profile/.
- Tests: `npm run test:progress` (pure logic, validator negatives, real component in jsdom fa+en). NOT verified: real browser/360px/RTL look.

## U8 result
- Studio (`/studio/` > Data): lists `packages/**` and `activities/**`, validates them in plain language (`rules.js` kinds `package`, `activity`, parity-tested in `test:studio`), and a "new package or activity" box stages a template file. CLI: `npm run new:activity -- <path> <lesson-slug> <type> --package=<pkg> --fa --en [--measures] [--html]` (slug must be a lesson of the package; never overwrites; only edit to an existing file = appending the id to the package `activities[]`).
- Claude skill: `docs/ai/skills/finance-city-activity-author/SKILL.md` (copy to `.claude/skills/` for Claude Code). GUIDE.md section 10.
- Acceptance proven by `npm run test:authoring`: in a temp copy, a new activity + html passes `check:content` while renderer code (components, lib, fc-sdk.js) stays identical.
- NOT done: Studio e2e (Playwright) for the new box; a Studio form for `nextsteps.json`/`actions.json`/`indicators.json` (they open in the generic editor without a schema); `new:activity` for `mode:"api"` pages (needs the W1 template).

## Next prompt: see NEXT_PROMPT.txt (content C first, then W1, then U9).

## Session plan v2 (owner, 2026-12-14) — details: REQUIREMENTS_V2.md
**v3.2 ORDER (owner 2026-12-16, final):** 1 U8.1 · 2 L1 · 3 Q1 · 4 D1 · 5 B1 · 6 S1 · 7 G1 · 8 P1 · 9 H1 · [checkpoint: test measurement on the 8 existing lessons] · 10 C1 scams · 11 C2 credit+banking · 12 C3 income+tax · 13 C4 big decisions+education · 14 C5 investing/retirement fill · 15 C6 enrich existing · 16-18 G2-G4 (3 games) · 19 U9 (before public launch). After launch: H2, S2, X1, W1. Mechanisms first (indicators + activity contract + profile), then content in small batches; every lesson/game must map to an indicator.
**v3.1 (lean, owner 2026-12-16)**: CORE = U8.1 > L1 > Q1 > D1 > **B1** > S1 > G1 > P1 > H1 > then C (2 packages per session) and G2-G4 (max 3 games, fixed list from G1) > **U9 before public launch**. DEFERRED until after launch: H2, S2, X1, W1. Rule: one deliverable per session; any new idea goes to docs/ai/BACKLOG.md, never into a running session.
(old v3 line, superseded: U8.1 > L1 > Q1 > S1 > D1 > **G1** > P1 > H1 > H2 > S2 > X1 > C2... (content, from SOURCE_MAP + GAP_LIST) ∥ **G2..Gn** (games, 1-2 per session) > W1 (worksheets only) > U9.) One session per row; plan first, then wait for approval.

### Session plan v3 (2026-12-16) — what changed
- New: **G1** (financial-game standard + event contract, before P1 because the profile shows game results) and **G2..Gn** (one session per 1-2 games).
- Sources placed: `sources/khan-tx-teks/`, `sources/khan-va-epf/` (reference only, see `docs/product/SOURCES.md`); mapping: `docs/product/SOURCE_MAP.md`; profile proposal: `docs/product/PROFILE_FRAMEWORK.md`.
- Source -> session: scams -> D1/C-new-1 first; credit/banking/income/taxes/car/housing/education -> C-new (after D1 approves packages); budgeting/debt/insurance/goals -> C2-review (gap fill only); macro/micro (VA U1-8) -> X1; money personality + giving -> Q1.
- W1 narrowed to worksheets; games moved to G.

### Owner decisions 2026-12-16 (final)
- Content: Persian adapted for Iran; **English = the same adapted content** (Khan-based, localized), not a US copy. Using/translating the sources is approved by owner; revenue comes from profile + progress tracking, not content.
- Content moves to the backend (served after login); scraping reduced (see B1). Page zoom disabled site-wide.
- Keep sessions few and manageable: lean plan v3.1 above.
