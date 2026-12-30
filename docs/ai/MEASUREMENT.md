# Measurement for worksheets and games (S10)

## Principle
The server learns **what happened** (opened, filled, finished, band reached), never **what was typed**. Amounts and text stay in the browser (`fc:ws:<ref>`). `fc-sdk.js` and the server both drop any value that is not a boolean, a string <= 40 chars or a whole number with |n| <= 1000. Turn numbers into bands first (`data-fc-band` / `FC.band`).

## Worksheets (interactive, same-origin tab)
File: `public/worksheets/<path>/<slug>-<fa|en>.html` (created by `npm run new:lesson` from `scripts/templates/worksheet.<lang>.html`).
- `<body data-fc-ws="<path>/<slug>-<lang>">` + `<script src="/fc-sdk.js" defer>` = auto-init.
- Field: `data-fc="id"` on input/textarea/select. Optional: `data-fc-optional` (not needed for completion), `data-fc-band="1,3,6"` + `data-fc-labels="none,starter,target,strong"` (n edges -> n+1 labels; Persian digits are parsed).
- `data-fc-print` on a button = print. Values are restored from the device on reopen.
- Events: `worksheet_open {ws}`, `worksheet_field_filled {ws,f,band?}` (once per field), `worksheet_print {ws}`, `worksheet_complete {ws,filled,total}` (all non-optional fields filled). Result row: `kind=worksheet ref=<ws> data={done,filled,total,bands}`.
- The SDK finds the API url in `localStorage fc:api` (written by `src/lib/fc.ts`), so a build without `PUBLIC_FC_API` keeps events in the local queue only.

## Games (`<Game />`, iframe)
- Default file `public/games/<path>/<slug>/index.html`, or `<Game src="..." name="..." title="..." ratio="16 / 10" />`. Click-to-play poster (nothing loads before), lazy iframe, fullscreen button.
- Sandbox: `allow-scripts allow-forms` only (opaque origin: no cookies, no site storage). `trusted` adds `allow-same-origin` for own games that really need fetch/ES modules.
- Bridge: the game posts `{fc:1, id, type, ...}` to `window.parent`; the page replies `{fc:1, reply:id, value}`.
  `track {name,data}` -> event `game_<name>`; `result {data}` -> `kind=game`; `save {key,value}` / `load {key}` -> device storage (<= 4 KB per key). Flood guard 60 msgs/min.
- With the SDK: `FC.game.start()`, `FC.game.end({score,band})`, `FC.result('game', ref, data)`, `FC.save/load`. A foreign HTML game needs no SDK: it just posts those messages.
- Events written by the page: `game_open`, `game_fullscreen`; by the game: `game_start`, `game_end`, `game_result`, `game_<custom>`. Every event carries `game: <ref>`.
- Sample: `public/games/resilience/emergency-fund/` (used in the emergency-fund lessons).

## Section drop-off
`Footer` fires `section_view {id, i}` once per page view when a `##` heading enters the viewport (lessons only).

## GA4 (optional, off by default)
`src/data/site.json` -> `analytics.ga4: "G-XXXX"`, `consentRequired: true`. The footer notice then shows "I agree / Necessary only" and a footer link "Analytics settings". GA4 is injected only after `fc:consent = "granted"`; only primitive event data (+ `page_path`) is forwarded; `anonymize_ip` on; `send_page_view` off (our `page_view` event is forwarded). With `ga4: null` nothing loads and the notice has a single OK button. Update the privacy page if you enable it.

## Reports
`PB_EMAIL=... PB_PASSWORD=... npm run report [-- --html=report.html --days=30]` or the SQL in `docs/ai/ANALYTICS.md` (Metabase/PocketBase SQL).

## Activity contract v1 (U3)
Adapter over the legacy calls (no new transport, no new server endpoint). Legacy worksheets/games work unchanged.
- **Manifest**: `src/data/activities/<path>/<slug>.<worksheet|simulation|game>.json` (zod `Activity`, strict). id = `<path>.<slug>.<kind>` from the file name, max 40 chars (it travels in events). Fields: `version` (bump when output meaning changes), `type`, `status` live|planned, `title`, `entry{fa,en}` (live only), `measures[]` (must be indicators of the owning package), `completion`, `bands[]` (worksheet fields that send a band), `storage`. The id must also be in a package `activities[]`.
- **Validator** (`validateActivities` in `src/data/load.mjs`, run by `check:content` section 6): manifest listed in a package; measures subset of package indicators; live worksheet `<body>` has `data-fc-activity=<id>`, `data-fc-version=<version>`, `data-fc-ws`; declared band fields exist with `data-fc-band`. Package activities without a manifest = warning only (U4 wires the rest).
- **Worksheet**: add `data-fc-activity data-fc-version data-fc-type="worksheet"` to `<body>` next to `data-fc-ws`; the SDK starts a session on open and completes it through `FC.session.complete` (same `worksheet_complete` event and same result row + `v`, `sid`). Sample: `emergency-fund-fa|en.html`.
- **SDK**: `FC.session.start({activity,version,ref?})` -> `{sid}` (idempotent while running; bad id -> null, never throws) · `.complete({bands,flags,...})` once per session -> `FC.result(kind,ref,{done,v,sid,...})` (kind worksheet, or game for simulation/game; ref = legacy ref) · `.fail(code)` · `.get()` · `.history(id)` (device-local list, last 20, bands only) · `FC.event(name,data)` (= track + `{a,v,sid}`) · `FC.state.get/set(key[,value])` (= load/save scoped to the activity).
- **Events**: `<worksheet|game>_activity_start|complete|fail` (prefix chosen by type so the server hook sanitizes them: it only runs `safe()` on `worksheet_`/`game_` names). Framed games send the same legacy `track`/`result` messages; the bridge adds `game_`.
- **Bridge hardening** (`src/lib/bridge.mjs`, used by `Game.astro`): message accepted only if `source` = our iframe window AND `origin` = `"null"` (sandboxed) / site origin (`trusted`), `{fc:1}`, `type` in track|result|save|load, size <= 6000 chars, id/key/name shape ok; `safe()` also drops `__proto__`/`constructor`. Flood guard (60/min) unchanged.
- **Not in U3** (U4+): server-side sessions/history (`fc_results` still upserts the latest per aid+kind+ref, so `v`/`sid` are overwritten there), sign-up prompt, manifests for the other 7 worksheets, real emergency-fund simulation, activity `ref` for games.
- Tests: `npm run test:activity` (needs `npm i --no-save jsdom`): validator negatives, 14 forged/malformed postMessage cases, legacy worksheet shape, real emergency-fund fa/en, framed mode.

## U4 + U5 (history, profile)
- **Wired activities** (manifest + `<body data-fc-*>`): emergency-fund, behavior, income-shock, insurance, resilience-system worksheets (fa+en) and the emergency-fund game (`resilience.emergency-fund.game`; the page calls `FC.session.start` on each round and `FC.session.complete` at the end). NOT wired: cashflow, budgeting, debt worksheets (still static stubs without `data-fc` fields; convert them in a content sprint, then add manifest + attributes). Validator now also rejects a duplicate `<body>` / `{{REF}}` (four worksheets had a leftover template tag, so they tracked under ref `{{REF}}`: fixed in U4).
- **D5 in practice**: anonymous users keep local history (`fc:sessions:<id>`, `fc:assessments`) and see a "sign up to save" bar after completing an activity (only when the build has `PUBLIC_FC_API`). Server history needs a signed-in user.
- **Profile** (`/fa|en/profile/`, `fc/Profile.astro`): optional baseline v1 = goal (+ optional income pattern, starting topic) + 3 self-report items (4-point scale) mapped to registry indicators `cashflow_mapping`, `emergency_target_defined`, `financial_habit_followthrough`. Shown one by one with source, assessment+indicator version, definition, limitation; no overall score. Re-assessing appends a snapshot; comparison with the previous one says "limited" when versions differ. Saving to the account is an explicit button (consent_version 1); the page also merges account snapshots on a new device.
- **Registry** `src/data/indicators.json` (zod `Indicator`: definition, method, scale, sensitivity, retention, limitations, version) + `src/data/baseline.json`; `check:content` section 7. An activity measure without a registry entry is a warning: add the entry before showing it in the profile.
- Tests: `npm run test:profile` (34 checks incl. the real component in jsdom), `npm run e2e:backend`.

## U6: advanced worksheets and games (single file or SPA) + how data flows
**Data flow (one page):** HTML page -> `fc-sdk.js` (sanitize: boolean | whole number |n|<=1000 | string <=40; nothing else) -> device queue `fc:queue` (max 200) -> `POST {API}/fc/events` batches -> PocketBase `fc_events` (worksheet_/game_ events are sanitized again on the server). The finished run goes to `POST /fc/result` -> `fc_results` (latest per aid/kind/ref) and, if signed in, an append-only row in `fc_activity_sessions/results` (unique `sid`). Signed-in users also get `activity_start/complete/fail` rows in `fc_activity_events`. No `PUBLIC_FC_API` => nothing leaves the device. Framed games never talk to the server: `postMessage({fc:1,...})` -> `Game.astro` validates source/size/rate -> same path.
**Two ways to write an activity page** (both allowed, same data path):
- `mode: "fields"` (default): plain inputs with `data-fc`, `data-fc-band`; the SDK measures them and completes the session itself.
- `mode: "api"` + `completion: "user_submitted"` (wizards, SPAs, single files with embedded fonts, games): the page calls the helpers below. The validator only requires `<body data-fc-ws data-fc-activity data-fc-version>` and a call to `FC.session.complete(`.
**Helpers (public/fc-sdk.js):** `FC.step(id, i, n)` (deduped per session) - `FC.pick(field, value, {opts|edges+labels})` (allow-listed choice, band, or only "filled"; free text never sent) - `FC.stat(name, value, {edges,labels})` (small int or band; collected into `result.stats`) - `FC.event(name, data)` - `FC.session.complete({bands, flags})`. Leaving before `complete()` sends one `activity_abandon {sec, at:'<step>:<i>'}`. `data-fc-action="<template id>"` on `<body>` shows an "add to My actions" bar after completion. Event fields reserved by the SDK context: `a` (activity), `v` (version), `sid`; stat values use `x`.
**Stats:** `npm run report` now has three activity sections (started/completed/abandoned + where people left, steps reached, choices/bands per field). Aggregation is pure (`scripts/activity-stats.mjs`), counted per `sid`.
**Reference:** `docs/examples/spa-worksheet-example.html` (tested in `npm run test:actions`).
