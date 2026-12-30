# ROADMAP: sessions, status board, handoffs

> **Upgrade plan (U1-U9) and decisions D1-D6: see docs/ai/UPGRADE_PLAN.md (2026-12-12). Hormat is removed.**
Status legend: 🟢 done and tested · 🟡 partly done / placeholder · 🔴 not started.
**Rule:** at the end of every session, update the board below (change the emoji + add one line under "Log") and `HANDOFF.md`.

## Status board (now, after content sprint C1)
| Area | Status | Notes |
|---|---|---|
| Starlight site, fa/en, RTL, theme light/dark | 🟢 | |
| Visual home page | 🟢 | three path cards to become a game-like illustrated map later (L1) |
| Interactive components (Ask, Think, Mission, Calc x7, Cards, Spoiler, Callout, Say, Figure, Pic, Worksheet, Highlighter) | 🟢 | |
| Accounts, results, member gate (soft) | 🟢 | gate is soft; hard gate later (L4) |
| SEO: sitemap, robots, llms.txt, llms-full, JSON-LD | 🟢 | |
| Benchmark + `check:lessons` | 🟢 | |
| Lessons: resilience | 🟡 | 8 of 11 (C1 done: behavior, insurance, income-shock, resilience-system, all >= 99 fa / 100 en); left: job-income, side-income, job-return (C2) |
| Curriculum layer: packages (U1) | 🟢 | 8 resilience packages, `new:package`, `test:packages`; navigation UI = U2 (done) |
| Lessons: investing / life-design | 🔴 | 0 of 8 / 0 of 4 |
| Data-driven layer (JSON) | 🟢 | S7: courses, home, ui, site, glossary, images (design.json comes in S8) |
| Folder conventions mirrored by lesson path | 🟢 | S7: worksheets, images, games mirror `<path>/<slug>` |
| Design kit as JSON + Tabler icons + visual sidebar | 🟢 | S8: `design.json` -> generated `tokens.css`; `Icon.astro`; custom Sidebar (icons, lock, done tick) |
| Footer (site + home), legal pages, data notice | 🟡 | S8 built; legal texts are DRAFTS (`[[DRAFT]]`), need legal review |
| Login UX (centered modal + benefits), account page | 🟢 | S8; password reset email needs SMTP in PocketBase (🟡 until configured) |
| Course outline under prev/next, catalog cards, progress bar, continue button, next-lesson card, free/member markers | 🟢 | S9; done = read to the end + all Ask answered (device-local) |
| Data ergonomics (per-lesson data files, bilingual-in-one-record labels) | 🟢 | S9b: `src/data/lessons/<path>/<slug>.json`, `load.mjs`, `{fa,en}` labels; dist output identical |
| Content Studio dashboard (CMS: AI prompts, data editing, images, GitHub push) | 🟢 | S12 built at `/studio/` (see STUDIO.md); tested with mocked GitHub/AI, NOT yet with a real token |
| Comments, replies, latest-activity feed, moderation | 🟢 | S11 + S11b: member replies always wait for the admin, admin comments/replies (badge), warnings in profile; reply notifications not built |
| Worksheet/game HTML tracking (fc-sdk), Game component | 🟢 | S10 |
| GA4 / independent analytics adapter + consent notice | 🟢 | S10; GA4 off by default |
| Admin analytics dashboard | 🟢 | `public/mod/stats.html` (own DB only, GA4 not used): KPIs, daily visitors, pages, events, per-lesson funnel, worksheets/games, anonymous+member user table with per-visitor timeline |
| Real artwork for image slots | 🟡 | specs `.txt` exist, no art |
| Production deploy + PocketBase hardening, SMTP | 🔴 | |
| Phone OTP login | 🔴 | |

## Decisions already taken (do not re-ask)
- D12 Data lives in `src/data/*.json` (validated with zod at build). DB (PocketBase) only for state, events, comments, accounts.
- D13 Public assets mirror the lesson path: `public/worksheets/<path>/<slug>-<lang>.html`, `public/games/<path>/<slug>/index.html`, `public/images/lessons/<path>/<slug>-cover.webp`. Convention over configuration: worksheet, cover and Hormat id derive from the slug.
- D14 Icons = Tabler (MIT, `@tabler/icons`), inlined at build from a name in JSON (only used icons ship).
- D15 Comments are first-party (PocketBase), not Disqus/Giscus.
- D16 First-party analytics is the source of truth; GA4 (or self-hosted Umami/Matomo) is an optional adapter behind consent.
- D17 Worksheet numeric values stay on the device by default; only events and bands go to the server.

## Sessions

### S7 Data layer and conventions: DONE 🟢 (see DATA.md)
Goal: add/rename a lesson, path, nav item or home text by editing JSON, not code.
Deliver: `src/data/site.json` (name, nav, footer links, social, analytics ids, feature flags), `courses.json` (paths + topics: slug, fa/en title+description, order, access, icon, level, minutes, status, tags, hasExercise, worksheet override), `home.json` (all home copy), `ui.json` (labels moved out of `i18n.ts`), `glossary.json`, `images.json` (slot registry; script regenerates the `.txt` specs); zod schema in `src/data/schema.ts`; sidebar + path pages + Home + llms + sitemap read from JSON; `public/` migrated to mirrored folders; scripts `npm run new:lesson -- <path> <slug>` (fa+en skeleton, worksheet stub, image spec, JSON row) and `npm run check:content` (missing worksheet / twin / cover / unregistered or orphan lessons); lesson frontmatter slimmed (title, description only; the rest inherited from `courses.json`).
Accept: add one lesson using only `new:lesson` + editing the MDX; build passes; `check:content` clean.
After: 🟡 -> 🟢 data layer and folder conventions.

### S8 Design kit, Tabler icons, UI shell: DONE 🟢
Deliver: `src/data/design.json` (colors light/dark, semantic, path colors, radius, spacing, shadows, fonts, callout colors, gradients) compiled to CSS variables by a prebuild script (`tokens.css` generated, never edited by hand); `Icon.astro` (name -> inline SVG from `@tabler/icons`; verify the package folder layout in the first step); icons in header, sidebar (per path/lesson, from `courses.json`), cards, footer, callouts; visual sidebar (path headings with colored icon, lesson status dot: done/current/locked/member); site footer + home footer (from `site.json`); login popup centered with benefits panel + prominent header button + mobile menu entry; `/fa|en/account/` page (profile, results link, logout, password reset UI); legal stubs: privacy, terms, disclaimer ("not financial advice"), data notice.
Accept: change a color in `design.json`, rebuild, whole site changes; no hard-coded hex left in `fc.css` except fallbacks.

### S9 Course navigation and catalog: DONE 🟢
Deliver: lesson-outline panel under the previous/next boxes on every lesson (all lessons of the path, status icons, current highlighted, member lock icon, estimated minutes); catalog cards on path pages (title, short description, tags, badges "has exercise" / "members" / minutes / level, progress); "continue where you left off" button on home and path pages; end-of-lesson "next lesson" card; sample-lesson markers (free vs member) for conversion.
Accept: works for fa and en, mobile 360px, uses JSON only.
Built (owner's refinements): progress box ABOVE the cards with a 3-segment bar and percentages: completed (gray) / in progress (green) / remaining. Cards: current lesson = green, completed (read to the end + every `Ask` answered) = gray with check, in progress = green outline, not started = neutral, unpublished = dashed "coming soon". Catalog cards have tags, minutes, level, "has exercise", free-sample / members badges, per-card Start/Continue/Review button and a top "continue where you left off" button; the same continue button is in the home hero (it hides "Start" once the learner has started). Sidebar tick now means "completed" too.
Tested: Playwright fa+en at 360px (state transitions, percentages, next card, catalog buttons, home button, no horizontal overflow, 0 console errors).

### S9b Data ergonomics: DONE 🟢 (before S10; the dashboard S12 depends on it)
Built: lesson data files + slim courses.json (paths only) + `src/data/load.mjs` (pure assemble functions, shared by `data/index.ts` via `import.meta.glob`, `astro.config.mjs` and scripts), ui.json grouped `{group:{key:{fa,en}}}` (flattened at load, group names are only for humans), home.json `copy:{key:{fa,en}}`, strict schemas (typo keys, duplicate `order`, missing language = build error), `new:lesson` creates ONE data file + MDX x2 + worksheets from templates, `check:content` reports orphans. Verified: `diff -r dist_before dist` empty. Dev note: `npm run dev` hot-reloads lesson files; ui/home/courses JSON as before.
Problem found after S9: `courses.json` is one growing file (13 KB now, ~100 KB at 23 lessons) holding title/desc/tags/minutes/cta/concepts/cover for every lesson; a new lesson means editing MDX x2 + that big row + image spec; lesson title lives twice (MDX frontmatter + JSON); `ui.json` and `home.json` keep fa and en in separate blocks (S9 needed 25 keys added twice; `home.fa/en` are unvalidated `any`); cover specs bloat the file.
Deliver: (1) `src/data/lessons/<path>/<slug>.json` = ALL metadata of one lesson (title fa/en, desc, tags, minutes, level, access, icon, hasExercise, concepts, cta, cover, `order` in steps of 10); a planned lesson without MDX is just its JSON (shows "coming soon"). (2) `courses.json` shrinks to paths only (id, icon, color, title, desc, cover). (3) one loader `src/data/load.mjs` assembles `courses` from the folders, used by `data/index.ts`, `astro.config.mjs` and all scripts, so no consumer changes shape. (4) `ui.json` and `home.json` become `{ "key": { "fa": "...", "en": "..." } }` grouped by namespace (`course.*`, `auth.*`, `home.*`), zod makes a missing language a build error. (5) `new:lesson` creates MDX x2 + one lesson JSON + worksheet stubs, nothing else to edit; `check:content` reports orphan JSON / MDX / duplicate order. (6) frontmatter `title` is the only title source of the long form; JSON `title` is the short sidebar/card label (documented). (7) migration script converts the current files, then docs.
Accept: add a lesson with only `new:lesson` + editing its own JSON/MDX; build + `check:content` clean; every page renders as before (diff of `dist/`).

### S10 Measurement for worksheets and games: DONE 🟢 (see docs/ai/MEASUREMENT.md, ANALYTICS.md)
Deliver: `public/fc-sdk.js` (same-origin: reads the anonymous id, `FC.track`, `FC.result`, `FC.save/load`); interactive worksheet template (fields with `data-fc`, auto-save on device, events `worksheet_open/field_filled/print/complete`, bands not raw values); `Game.astro` (lazy iframe, fullscreen, sandbox, postMessage bridge for foreign files); `fc_results` kind `game`/`worksheet`; GA4 adapter inside `track()` (off by default, loads only after consent, ids from `site.json`); consent/data notice; saved queries doc + a simple dashboard (PocketBase views or Metabase) answering: top lessons, drop-off per section, quiz choices, worksheet completion, CTA to Hormat.
Accept: a sample game + worksheet send events visible in the DB; GA4 switch works; no raw financial values stored by default.

### S12 Content Studio dashboard (CMS): DONE 🟢 (see docs/ai/STUDIO.md) (after the content and S9b-S11 are stable)
Goal: an easy, prompt-driven, CMS-like dashboard for the owner (local-first admin app; static site stays static).
Deliver: (a) settings page: AI provider + API key (stored on the device only), GitHub repo + fine-grained token; (b) lesson wizard: pick path/slug, fill a short brief, the app builds a prompt from AUTHORING.md + LESSON_BENCHMARK.md + the lesson JSON, with buttons "Copy for AI" and "Generate with my API key", pastes/validates the MDX result (runs the benchmark rules in the browser); (c) "enrich" actions on an existing lesson (add Ask/Think/Mission, examples, sources, fa<->en twin) as prompt templates; (d) editors for the data files (lessons, paths, ui labels, home, glossary) as forms with validation from the same zod schemas; (e) image manager: slot list with spec/prompt, upload webp, preview; (f) review screen with a diff, then commit and push to GitHub through the GitHub API with the token (branch + PR option); (g) history of what was pushed. Security: tokens never leave the browser except to the provider/GitHub; recommend a fine-grained token limited to this repo.
Accept: a new lesson goes from brief to a pushed commit without touching a code editor; schema errors are shown in plain language.

### S11 Community: DONE 🟢
Built: `fc_comments` + `fc_comment_marks`, hooks (login required, 3/10min + 15/day rate limit, link/email/handle blocking, card/IBAN/phone/10-digit detection, small Persian+English profanity list with false-positive tests, duplicate guard, 1-level replies, likes, reports (3 hide), delete own, pre-moderation + trust after 3 approved), `Comments.astro` under public lessons, `ActivityFeed.astro` on home and path pages (approved only, no text), `public/mod/` moderation page, `docs/ai/PUBLISHING.md`. Tested on real PocketBase (API abuse cases) and Playwright fa+en at 360px (XSS text stays text). Not built: reply notifications (later), email notifications.
Deliver: PocketBase `fc_comments` (lesson, user, parent, type question|experience|idea, body, status pending|approved|hidden|reported, likes, created) + hooks: login required, rate limit, length cap, link blocking, simple Persian profanity list, report button, "do not share personal financial details" notice; display name (not email), delete own comment; comments block under each lesson; "latest activity" feed on home and path pages (approved only: "X asked about <lesson>"); pre-moderation at first, trusted-user auto-approve after N approved comments; moderation page (or PocketBase view) for the owner; reply notifications as a later extension.
Accept: spam/abuse cases tested; feed shows only approved items; fa/en.

### Content sprints (can start right after S7; each sprint = 3-4 lessons at >= 95 benchmark, fa+en, worksheets, cover specs)
- C1 resilience rest: behavior (lesson 1), insurance, income-shock, resilience-system: DONE 🟢
- C2 resilience income: job-income, side-income, job-return
- C3 investing (8 lessons, 2 sprints)
- C4 life-design (4 lessons)
Rule: owner verifies every cited reference before publishing.

### Later (L-list)
L1 game-like illustrated map for the three paths (image + hotspots) · L2 phone OTP login (Iranian SMS provider) · L3 reminders (weekly mission via Bale/Eitaa/Telegram/email) · L4 hard gate + plans/pricing · L5 production deploy checklist (HTTPS, origins, rate limit, SMTP) · L6 path-completion certificates/badges and gentle streaks · L7 real artwork.

## Log
- U5 done (2026-12-12): indicator registry + baseline v1, `/profile/` page, `fc_assessments` (immutable), explicit save to account. Next: U6.
- U4 done (2026-12-12): append-only session history (`fc_activity_*`), idempotent by sid, 5 worksheets + game wired, sign-up bar (D5), e2e on real PocketBase.
- U3 done (2026-12-12): activity contract v1 (manifests + validator in check:content), SDK `FC.session/event/state` adapter, hardened Game bridge (`bridge.mjs`: source+origin+shape), emergency-fund worksheet as sample, `test:activity`. Build/pages/MDX unchanged. Next: U4.
- U2 done (2026-12-12): path page/sidebar/panel/next-lesson use packages (3 levels, one package open), part links, "coming soon" counters, `test:courseui` (jsdom). Manual 360px check pending. Next: U3.
- U1 done (2026-12-12): packages data layer (zod + loader + validators), 8 resilience packages incl. `income` (coming-soon), `new:package`, `test:packages`, `check:content` section 5, Hormat removed (StudioCTA -> worksheet, CI/env/llms/privacy/report cleaned, lesson `cta` texts rewritten). Build/URLs/MDX unchanged. Next: U2.
- S12 done: `public/studio/` (settings, lesson wizard with 3 prompts + in-browser benchmark, enrich actions, new path, data forms with plain-language validation, image manager with webp conversion, diff review, one-commit push direct/PR, history), `npm run test:studio` (score parity with lesson-check + validators), `scripts/e2e-studio.py` (mocked), robots disallow /studio/ /mod/, docs GUIDE.md + STUDIO.md. Next: real-token test, then content sprints C2-C4.
- S11b done (not browser/PocketBase tested here): migration 1700000003 (fc_comments.admin, user optional; fc_notices), hooks `/fc/admin/comment`, `/fc/admin/notice`, `/fc/notices`, `/fc/notices/:id/read`; replies always pending; mod page buttons (Reply as admin, Warn user, New admin comment, Stats link); Account shows notices; home: curiosity teasers (home.json `teasers`, tracked as data-home teaser-<slug>) and a new volatility quiz (id home-vol) replacing the emergency-bill poll. Must run migrations on the server and re-test /mod/ + /mod/stats.html with the real superuser token. GA4 left OFF (analytics.ga4 null).
- C1 done: lessons behavior, insurance, income-shock, resilience-system (fa+en, check:lessons 99-100, check:content OK, build OK). New interactive worksheets (public/worksheets/resilience/<slug>-{fa,en}.html) with live `<output data-expr>` totals, bands and print; lesson data files filled with cover specs (`npm run sync` made the .txt specs). Owner must verify every cited source before publishing. Fa word counts are 1266-1535 (target 1500): fa lessons could be extended slightly. Next: C2 (job-income, side-income, job-return).
- S11 done (see S11 section). Open: add `Comments` for member lessons after the gate design (L4); extend profanity list as needed.
- S10 done: `public/fc-sdk.js`, interactive worksheet templates (`scripts/templates/worksheet.*.html`) + sample, `fc/Game.astro` (sandbox + postMessage bridge) + sample game, results kinds `game`/`worksheet` (hook whitelist + server-side `safe()`), `section_view` events, GA4 adapter behind consent (off by default), privacy text, `npm run report`, `docs/ai/MEASUREMENT.md` + `ANALYTICS.md`. Tested against a real PocketBase v0.40.6 (events and results arrive, raw values dropped) and GA4 consent gating with Playwright.
- S9b done (see above).
- S9 done: `lib/course.ts` (build-time items + Ask ids from MDX), `lib/courseui.ts` (state, bar, continue), `fc/CourseView.astro` (panel + catalog), `fc/NextLesson.astro`, Starlight `Pagination` override, `Footer` stores `seen:`/`last`, `save()` fires `fc:save`, sidebar tick = completed, home hero continue button, `check:content` verifies Ask ids, tokens `muted*`. Planned next: S9b (data ergonomics) then S10; S12 dashboard last.
- S1-S6 done (see SESSIONS.md).
- S8 done: `design.json` + token generator, Tabler `Icon`, icons in Callout/Home/sidebar/header nav, custom `Sidebar`+`SidebarSublist` (override key is `Sidebar`, not SidebarSublist), site footer from `site.json`, data notice, centered auth modal (needs `margin:auto` because Starlight resets margins), `/account/` page (name, password, delete), legal drafts, `check:content` icon+legal checks. Next: S9.
- S7 done: JSON data layer (courses/home/ui/site/glossary/images + zod schema), sidebar and route middleware from JSON, `LessonCover`/`Worksheet`/`StudioCTA` convention defaults, `Term`, mirrored public folders, `new:lesson`, `check:content`, benchmark caps for TODO/short skeletons. Next: S8 (or content sprint C1 now: `npm run new:lesson`).

## Starter prompt for a new chat (next: S9b)
"Continue the Finance City Astro Starlight project (zip attached). Read docs/ai/HANDOFF.md, docs/ai/ROADMAP.md, docs/ai/DATA.md and docs/ai/LESSON_BENCHMARK.md, then run session S9b (data ergonomics) exactly as specified in ROADMAP.md: per-lesson data files, slim courses.json, one loader, bilingual-in-one-record ui/home labels, new:lesson and check:content updated, migration of the current data with an identical-output check. Build, test with Playwright (fa+en, 360px), update the ROADMAP.md board and HANDOFF.md, deliver a zip. At the top of every reply show my context indicator: 🟢 plenty left, 🟡 getting full, 🔴 full (then give me the continuation prompt). Reply in Persian, concise."

- C-BU done 2026-12-19: budgeting package (4 lessons + 4 worksheets + 8 habits), lean word target, soft 3-habit warning. Next: R1 (owner full review + edits + first release), then I1 investing lessons (owner supplies content next to Khan), then DEC package (financial decisions + complete personal plan built from cashflow + budgeting packages). C-DE (debt) stays after R1.
