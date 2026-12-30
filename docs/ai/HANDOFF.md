# AI HANDOFF — Finance City site (Astro Starlight, fa/en)

> **C-BU DONE 2026-12-19 (budgeting package built); next session R1 = owner review/edit round + first release; then I1 investing, then the final decisions+plan package. See SESSIONS.md "C-BU" and docs/ai/NEXT_PROMPT_R1.txt.**

> Read this first in a new chat. Then read `SESSIONS.md`, `COMPONENTS.md`, `CONTRACTS.md`.
> **P1 + fc_plans DONE 2026-12-17; next session H1.** P1: profile v2 = `fc/ProfilePage.astro` (tabs Map/My path/Starting point, hash #map|#path|#me|#fc-baseline) hosting CompetencyMap + `GamePerf.astro` (bands from `fc:sessions:<id>`) + `Timeline.astro` (`lib/timeline.mjs`); test `test:p1` (jsdom). fc_plans: migration 1700000007 + `plans.pb.js` routes (/fc/plan, /fc/plan/activate, /fc/premium/{lang}/{lesson}/{id}), codes in backend/plan-codes.json, `src/lib/plan.ts`, PlanCard server activation, Premium section from server; tests `test:plans` + `scripts/e2e-plans.sh` (real PocketBase, 18 checks). Full premium LESSON bodies are still soft-gated (docs/ai/B1_PREMIUM_BACKEND.md). **S1 + G1 DONE.** S1: `server/studio-api.mjs` (zero-dep Studio API: PB-superuser login, 8h HMAC token, allow-listed atomic commits into the git working tree, build/deploy job, rate limit), Studio 'server mode' (public/studio/app.js, GitHub mode kept), site-matching Studio design, `deploy/` (systemd, env, nginx), `docs/ai/STUDIO_SERVER.md`, test `test:studio-server` (42 checks). G1: `docs/product/GAME_STANDARD.md` final, `templates/game/index.html` (engine 'classify' + JSON slots), `npm run new:game`, `check:games` (size/offline/forbidden APIs/indicators/shells), sample game `public/games/resilience/behavior/` ('which bias?', activity `resilience.behavior.game`, shells default+freelancers), `test:game` (jsdom + real SDK). P1 reads game results from `FC.session.history('resilience.behavior.game')` (device, bands only). **B1 DONE.** B1: `access` = public|member|premium (premium = login + `fc:plan` premium flag, soft gate in Footer; chips/badges/course cards/llms/JSON-LD/copy-for-AI handle it), `fc/Premium.astro` (slot never rendered) + `lib/premium.mjs` + `npm run premium:extract` -> `backend/premium/` (gitignored, not in dist), robots.txt per-AI-bot Disallow + `noai` meta for non-public lessons, viewport zoom off + touch-action, test `npm run test:b1`. REAL server protection needs approved `fc_plans` migration + route: `docs/ai/B1_PREMIUM_BACKEND.md`. Khan license approved (cite sources only). **D1 DONE.** D1: `src/data/competency.json` (9 domains, 28 indicators: 8 live, 20 planned; 3 axes knowledge/attitude/behavior; rules in `docs/product/PROFILE_FRAMEWORK.md`), `lib/competency.mjs` (pure math), `lib/askkey.mjs` (build-time correct-answer index from MDX), `fc/CompetencyMap.astro` on `/fa|en/profile/` (radar + domain cards + 'since last visit' + next step + review date; log `fc:cmap`), docs `GAP_LIST.md`, `D1_DECISIONS.md`, `profile-map.yaml`; tests `test:d1`, `test:cmap` (jsdom runs the real script). Popup now collects PHONE ONLY (idea removed, quiz v2). Phone->account needs OTP (L2) + migration: open. **Q1 DONE.** Q1: `/fa|en/quiz/` (`fc/MoneyQuiz.astro`, data `src/data/quiz.json`, pure `lib/quiz.mjs`), popup `fc/QuizPopup.astro` mounted in Footer (15 s rule), contact box `lib/leadbox.ts`. Events (categorical only): quiz_start, quiz_answer{q,o}, quiz_done{type}, quiz_go, popup_show/close/go, lead_save{hasIdea}, lead_delete. Phone + idea are stored ON DEVICE only (`fc:lead`): server storage needs an approved migration (see SESSIONS). Quiz->indicator mapping is added in D1. Test: `npm run test:q1`. **L1 DONE.** L1: `PageTitle` override -> `fc/LessonIntro.astro` (access chip, minutes, goals from package, copy-for-AI button, collapsible `fc/PlanCard.astro`); `/fa|en/plans/` page; `fc/LessonRow.astro` (home horizontal row); data `src/data/plans.json` (price placeholder 490000, code FC100 = 100%, display only, no gateway); `lib/copyai.mjs` (pure); test `npm run test:l1`. U8.1 DONE 2026-12-16. Social links in src/data/site.json are placeholders. Toast helper `toast()` in src/lib/uipolish.ts is unused yet.
> **PLAN v3 (2026-12-16): v3.2: U8.1>L1>Q1>D1>B1>S1>G1>P1>H1>C1-C6>G2-4>U9 (see UPGRADE_PLAN); deferred H2,S2,X1,W1; sources in `sources/`; see UPGRADE_PLAN.md "Session plan v3", docs/product/{SOURCES,SOURCE_MAP,PROFILE_FRAMEWORK,GAME_STANDARD}.md.**
> **UPGRADE ACTIVE (2026-12-12): read docs/ai/UPGRADE_PLAN.md right after this file (sessions U1-U9, decisions D1-D6, non-regression rule). U1-U8 DONE (U7 compare-with-past-self page, U8 authoring tools). W1 (worksheet standard v2) is DEFERRED to run with the content sprints. Next = content C, then W1, then U9; see NEXT_PROMPT.txt.**
> Last updated: after U5 (2026-12-12); content sprint C1 (2026-11-30). S1-S12 + C1 DONE (S12 Studio at /studio/, docs/ai/STUDIO.md; owner guide docs/ai/GUIDE.md); next = final test, then content sprints C2-C4; data layer documented in DATA.md; backlog in SESSIONS.md. Quality bar for lessons: LESSON_BENCHMARK.md (`npm run check:lessons`). Verified: build OK; Playwright e2e against a real PocketBase v0.40.6 (gate, sign-up, results, restore on 2nd device, % of others, events stored) with zero console errors.

## Who / how to work with the owner
- Owner: Pouria (Persian speaker; reply in Persian, code/identifiers in English). Solo founder, Bandar Abbas.
- Wants token-efficient answers; Claude acts as technical architect/mentor. For *edits to existing files* prefer small find-and-replace instructions over full rewrites. Brand-new files may be delivered whole.
- Hormat Studio is REMOVED (D1) and every code/CI/data reference is gone since U1 (`StudioCTA` now links to the lesson worksheet). Finance City is the only product; games/simulations live on this site. Forward plan: docs/ai/UPGRADE_PLAN.md (U2-U9).

## Goal
Bilingual (fa default RTL, en LTR) learning site on Starlight. Loop: Learn → Reflect → Experience → Feedback → Apply & Track. Must be visually engaging (callouts, infographics, teacher/student dialogue), interactive in-article (questions with % of others, blur spoilers, think-then-reveal, missions), measure user actions and lead users to the lesson's practice activities on this site. Curriculum: Financial Resilience → Investment Literacy → Financial Life Design.

## Stack (installed, verified)
Astro 7.4.x, @astrojs/starlight 0.43.x, sharp, @fontsource/vazirmatn (local font, no CDN). No React, no Tailwind. Client logic = tiny `<script>` blocks inside `.astro` components (TypeScript, bundled by Astro).
Commands: `npm install`, `npm run dev`, `npm run build` (also builds Pagefind search), `npm run preview`.

## File map
```
astro.config.mjs            locales fa(rtl, default)/en, customCss, Footer override, sidebar, redirect / -> /fa/
src/content.config.ts       docs collection + extra lesson frontmatter (path, videoUrl, worksheet, engineLink, concepts)
src/content/docs/{fa,en}/   index.mdx (splash home) + learn/resilience/*.mdx
src/components/fc/          Callout Say Figure Spoiler Ask Think Mission StudioCTA (.astro)
src/components/Footer.astro Starlight Footer override = page-level tracker (page_view, scroll_depth, dwell)
src/lib/fc.ts               API, getAid, load/save (localStorage 'fc:*'), track, flush, askStats, postChoice, recordResult, authHeader, MIN_VOTES
src/lib/auth.ts             register, login, logout, getAuth, fetchResults, pull (restore server results locally)
src/lib/authui.ts           openAuth(labels, mode): login/sign-up dialog
src/components/SocialIcons.astro  header account controls (override)
backend/                    PocketBase: pb_migrations, pb_hooks, run.sh, README (binary and pb_data are NOT in the repo)
src/lib/i18n.ts             t(locale,key) label dictionary (fa/en), locOf(url, currentLocale)
src/data/*.json + schema.mjs + index.ts   all content/config data (see DATA.md)
src/data/packages/<path>/<package>.json  (U1) curriculum layer: parts/anchors/activities/indicators, see DATA.md "U1"
src/data/lessons/<path>/<slug>.json  (S9b) ALL metadata of one lesson (+ `order`); src/data/load.mjs assembles courses/ui/home
public/studio/             (S12) Content Studio: index.html, app.js, rules.js (parity-tested: npm run test:studio)
public/fc-sdk.js            (S10) worksheet auto-init + game bridge client; fc/Game.astro; scripts/report.mjs; docs/ai/MEASUREMENT.md
src/lib/course.ts           (S9, build) path items from courses.json + Ask ids parsed from MDX
src/lib/courseui.ts         (S9, client) lessonStat/pickContinue/hydrate: states, progress bar, continue button
src/components/fc/CourseView.astro  progress box + lesson cards (mode panel|catalog); LessonList wraps it; NextLesson.astro; components/Pagination.astro = Starlight override
src/lib/llms.ts             llms.txt / llms-full.txt builders + cleanMdx
src/pages/                  llms.txt, llms-full.txt, robots.txt, fa|en/llms-full.txt (endpoints)
src/routeData.ts            JSON-LD route middleware
src/components/Highlighter.astro  local text highlights (mounted in Footer)
src/styles/fc.css           ALL theme tokens + component CSS (+ .fc-svg classes for inline infographics)
tsconfig.json               alias @fc/* -> src/components/fc/*  (use in MDX imports)
.env.example                PUBLIC_FC_API, SITE_URL
public/worksheets/          downloadable worksheets (empty)
```

## Data layer (S7)
Read `docs/ai/DATA.md` first: JSON files in `src/data/`, folder conventions and recipes (new lesson, new path, rename, home text, labels). Lesson metadata is no longer in MDX frontmatter.

## Curriculum layer (U1, read before U2)
Path -> Package -> Part -> Lesson. Packages: `src/data/packages/resilience/*.json` (8; `income` coming-soon). Access in code: `import { packages, packagesOf, packageOfLesson } from '../data'`. Part anchors = existing Starlight heading ids (fa/en differ). Add a package: `npm run new:package -- <path> <id> --fa --en --lessons --from-mdx`. Checks: `npm run check:content` (refs + anchors), `npm run test:packages`. Details: DATA.md "U1". UI (U2, done): `lib/course.ts::packageGroups`, `fc/CourseView.astro` + `fc/CourseCard.astro`, `fc/NextLesson.astro`, sidebar nesting in `astro.config.mjs`, progress in `lib/courseui.ts`. Test: `npm run test:courseui` (see UPGRADE_PLAN "U2 result" for the manual 360px checklist, not yet done).

## Roadmap
Sessions S7+ and the 🟢🟡🔴 status board live in `docs/ai/ROADMAP.md`. Update it at the end of every session.

## Authoring rules (MDX)
- Import with alias: `import Ask from '@fc/Ask.astro';` (relative paths break: files are 5 levels deep).
- Golden example: `src/content/docs/fa/learn/resilience/emergency-fund.mdx` (+ `en/` twin). Copy it for new lessons.
- Same relative path in `fa/` and `en/` = translation pair (Starlight language switcher relies on it). Keep `Ask`/`Think`/`Mission` ids identical across languages so stats/progress are shared.
- Frontmatter YAML: quote any value containing a colon.
- Infographics: inline `<svg class="fc-svg" viewBox=...>` using classes `.t .s .w .a .b .pa .pb .foot` (theme-aware, dark mode OK). Persian text inherits Vazirmatn only when SVG is inline, not `<img>`.
- Slots in MDX: `<Think id=".."> prompt <Fragment slot="answer">...</Fragment></Think>`.

## Local storage keys (all prefixed `fc:`)
`aid` anon id · `auth` {token,user} · `queue` pending events (max 200) · `ask:<id>` chosen index · `think:<id>` {text,revealed} · `mission:<id>` boolean[] · `lesson:<pathname>` true (read to the end) · `seen:<pathname>` true (opened) · `last` pathname of the latest opened lesson

## Event catalog (track(name, data))
page_view{ref} · scroll_depth{pct 25/50/75/100} · dwell{sec} · ask_answer{id,choice,correct|null} · think_submit{id,len} (text never leaves device) · spoiler_open{id} · figure_zoom · mission_check{id,i,done} · mission_complete{id} · cta_click{lesson}. Every event also carries `t` (ms) and `p` (pathname).

## Accounts, results, gate (S4)
- Sign-up/login: PocketBase `users` via `lib/auth.ts`. After login: link anon history, restore results, reload once.
- `access: member` lessons = soft gate (see SESSIONS.md S4 notes). No `PUBLIC_FC_API` = no lock.
- Local testing: run `backend/run.sh`, create superuser (`./pocketbase superuser upsert ...`), build with `PUBLIC_FC_API=http://127.0.0.1:8090 npm run build`.

## Images (S6)
Use `<Pic name="folder/file" w h>`; real files go in `public/images/` with the exact name; specs in `public/images/*.txt`. No code change is needed when a file appears. MDX attribute strings must not contain a raw double quote (use curly quotes) and descriptions in frontmatter must be quoted.

## SEO / LLM files (S5)
Build with `SITE_URL=https://your-domain` (else placeholder URLs). Outputs: sitemap-index.xml, robots.txt, llms.txt, llms-full.txt (+fa/en). Member lesson bodies are never emitted to llms files.

## Data layout (S9b) and measurement (S10)
New lesson = `npm run new:lesson -- <path> <slug> --fa=".." --en=".."` (creates the data file, MDX x2, worksheets, image specs), then fill TODOs in the lesson data file and MDX. Paths live in `courses.json`; labels are `{fa,en}` records in `ui.json`/`home.json`. Worksheets/games never send raw values: read `docs/ai/MEASUREMENT.md`. Reports: `npm run report`. Backend hook whitelist now includes kinds `game`, `worksheet`.

## Progress model (S9)
Lesson state, computed on the device (`courseui.ts::lessonStat`): **done** = `lesson:<path>` (scrolled to 100%) AND every `Ask` id of that lesson has `ask:<id>`; **reading** = opened (`seen:`), or read, or some Ask answered; **todo** otherwise. Ask ids come from the MDX at build (`course.ts::asksOf`, regex on `<Ask ... id="...">`, verified by `check:content`). Current lesson is green, done is gray. Any `save()` fires `window` event `fc:save`; the panel, sidebar and buttons re-render from it. Server restore (`pull`) refills the same keys, so progress follows the account.

## Gotchas already hit (don't repeat)
11. `[hidden]` loses to `display` set by classes: `.fc-btn[hidden]` has an explicit rule; do the same for new components.
12. After `npm run build`, `dist/` is recreated: restart the static server (`python3 -m http.server`) before Playwright.
1. Starlight >=0.39: sidebar group = `{label, translations, items:[{autogenerate:{directory}}]}`; `autogenerate` with `label` is invalid.
2. YAML description with `:` must be quoted.
3. Rebuilding deletes `dist/`; restart any static server after build.
4. Warnings `collection "i18n" empty` and `404 not found` are harmless. Sitemap skipped until `site:` is set in astro.config (S5).
5. Starlight adds sibling margins in `.sl-markdown-content`; reset margins inside custom blocks (`.fc-ask li`, `.fc-mission li` already done).
6. StudioCTA links to `/worksheets/<path>/<slug>-<lang>.html` if the file exists at build, else shows "coming soon" (no external studio).
9. Components in `src/components/fc/` import libs with `../../lib/...`; files directly in `src/components/` use `../lib/...`.
10. Do not add `src/content/docs/404.md` (conflicts with Starlight's 404 route).
8. `sendBeacon` breaks wildcard CORS (credentials mode include): use fetch+keepalive. PocketBase required number fields reject 0.
7. Percentages in `Ask` are hidden when no API or fewer than MIN_VOTES (30) votes: by design (no fake numbers). To demo them, implement S4 or temporarily lower MIN_VOTES and mock `askStats`.

## Deploy (static) and local full stack
`.github/workflows/deploy.yml` = GitHub Pages (static, SITE_URL repo variable, removes /studio/ and /mod/, needs domain root). Local full stack: `npm run backend:setup -- email pass`, `npm run backend`, `npm run dev` (see GUIDE.md 8-9). VPS + server-mode Studio (S13) deferred until content is done.

## Status
S11b done: admin approves ALL member replies; admin posts via POST /fc/admin/comment (superuser token from /mod/); warnings via /fc/admin/notice shown in Account; stats at /mod/stats.html reads fc_events with the superuser token. Untested against a live PocketBase: run migrations, then verify.
C1 done (behavior, insurance, income-shock, resilience-system). Worksheet pattern used there: `data-fc` inputs + `class` groups + `<output data-expr="sum:cls|x12:cls|d12:cls|gap:a/b|runx:bal/ess/rem|avg:cls">` with a tiny inline script (copy `public/worksheets/resilience/income-shock-fa.html`). Unused existing lessons per path: job-income, side-income, job-return (C2).
Open item after S10: worksheets of cashflow, budgeting and debt are still static stubs (`check:content` warns); convert them like emergency-fund (data-fc fields + band) in a content sprint.
See `SESSIONS.md`. Done: S1-S6. Next: S9b in `ROADMAP.md` (then S10); pick from the backlog in `SESSIONS.md` only for content (content writing is the biggest item; see `AUTHORING.md`).

## Activity layer (U3, read before U4)
Manifests `src/data/activities/**`, SDK `FC.session/event/state`, `src/lib/bridge.mjs`. Read MEASUREMENT.md "Activity contract v1" and UPGRADE_PLAN "U3 result". Test: `npm run test:activity`.

## History + profile layer (U4/U5, read before U6)
Backend: CONTRACTS.md "U4 ... U5" (migrations 4+5). Client: `/fa|en/profile/`, `lib/baseline.mjs`, registry `indicators.json`. Tests: `test:profile`, `e2e:backend` (needs a running PocketBase).

## Actions + calendar + advanced activities (U6, read before W1/U7)
- **My actions** (`/fa|en/actions/`, `fc/MyActions.astro`, `lib/actions.mjs`, `lib/cal.mjs`, catalog `src/data/actions.json` validated by `validateActions`): templates per live activity -> user confirms cadence + start (today / tomorrow / +7 days) -> device storage `fc:actions`, `fc:checkins`, `fc:act-sync` -> one due card with 3 answers + skip -> counts over the last 8 weeks (no score, no streak). Only the latest due date within 21 days is asked: no backlog, no guilt.
- **Calendar** is built in (no .ics, no email): fa pages show Jalali (Persian digits, Saturday first), en pages Gregorian; stored dates are always Gregorian ISO. `cal.mjs` is pure and checked against Intl for 2000-2059. Monthly cadence follows the calendar the action was created in (`cal: j|g`, saved server-side as a 1-letter category).
- **Server**: migration `1700000006` (`fc_actions`, `fc_checkins`), routes in CONTRACTS.md. Check-ins are insert-only, one answer per (action, due). Saving to the account is an explicit button for actions; check-ins/status of already-saved actions follow automatically. The user's label never leaves the device.
- **Advanced activities**: manifest `mode: "api"` (SPA or single file) + SDK helpers `FC.step / pick / stat`, automatic `activity_abandon`, `data-fc-action` bar; see MEASUREMENT.md (U6 section) and `docs/examples/spa-worksheet-example.html`. `npm run report` has activity funnel/choice sections.
- **Gotchas hit in U6**: (1) SDK `ctx()` overwrites a data key named `v` (activity version): stat numbers use `x`. (2) `lib.js` is CommonJS for PocketBase but the repo is ESM: tests load it with `new Function`. (3) background processes die when a tool call ends: start PocketBase and run e2e in the same shell call. (4) `npm i --no-save` of one package prunes the other: install `jsdom esbuild` together.
- **Not done (owner decisions)**: email reminders (deferred, no SMTP); worksheets/games upgrade to the v2 standard (`docs/product/WORKSHEET_STANDARD.md`, planned W1); cashflow/budgeting/debt are still stubs; privacy text only drafted (`docs/product/PRIVACY_DRAFT_U6.md`).
- Tests: `npm run test:actions` (51 checks incl. the real component in jsdom and the SPA example), `e2e:backend` (U4 + 12 U6 checks on a real PocketBase).

## Compare + authoring (U7/U8, read before C/W1/U9)
- **/fa|en/progress/**: `fc/Progress.astro` + `lib/progress.mjs` (pure) + `src/data/nextsteps.json` (rules, copy, reviewDays). Next-step rules: first match wins, fallback last; hrefs internal only (validator). Add a rule = edit JSON only. Details: UPGRADE_PLAN "U7 result".
- **Authoring**: Studio "new package or activity" box, `npm run new:activity`, skill in `docs/ai/skills/finance-city-activity-author/`, GUIDE.md sec. 10. Activity id = `<path>.<lesson slug>.<kind>` and must be listed in a package of that path (CLI does it).
- Tests added: `test:progress`, `test:authoring` (+ package/activity checks inside `test:studio`). Setup note: `npm ci` then `npm i --no-save jsdom esbuild` (both in one command).
- Gotcha: `check-content` needs `public/` cover specs, so any temp copy of the repo must include all of `public/`.

## Resume prompt (paste into new chat with the project zip; same text in NEXT_PROMPT.txt)
"ادامه پروژه سایت Finance City. فایل‌های docs/ai/HANDOFF.md (بخش U7/U8) و docs/ai/UPGRADE_PLAN.md را بخوان.
- U1 تا U8 انجام شده‌اند. تصمیم‌های D1-D9 نهایی‌اند؛ دوباره نپرس. W1 به تصمیم من به بعد از تکمیل محتوا موکول شده است.
- ترتیب: (۱) نشست محتوا C2 (تکمیل مسیر تاب‌آوری از جمله پکیج income، بنچمارک >= 95، fa+en)، (۲) W1 با استاندارد docs/product/WORKSHEET_STANDARD.md و کاربرگ نمونه‌ی من (saving-rule-worksheet-v5.html را دوباره آپلود می‌کنم)، (۳) U9 (امنیت، دسترس‌پذیری، انتشار، SMTP، rate limit، خروجی/حذف داده).
- ابتدا طرح بده (فایل‌ها، ریسک، تست) و منتظر تأیید من بمان. URLها و بدنه‌ی MDX درس‌های موجود را تغییر نده. ویرایش فایل‌های موجود: find-and-replace کوتاه؛ فایل‌های جدید: کامل.
- داده فقط دسته‌بندی‌شده؛ متن آزاد و مبلغ هرگز. migration فقط با تأیید قبلی من.
- متر کانتکست (سبز/زرد/قرمز) در هر چت؛ در پایان zip پروژه و پرامپت نشست بعد."

## H1 habits (2026-12-18)
lib/habit.mjs (pure) + fc/HabitOffer.astro + fc/HabitNudge.astro + MyActions v2. Device-only extras: action.cue, checkin.why (never in toActionPayload/toCheckinPayload). Unlock levels from `fc:lesson:*` keys (see habit.mjs). Storage keys added: `fc:lvl` (last level), `fc:nudge` (last nudge date). Copy lives in actions.json (copy/identities/cues). Tests: npm run test:h1.
