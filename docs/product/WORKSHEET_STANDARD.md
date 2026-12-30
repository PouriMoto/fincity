# Worksheet + game standard v2 (FINAL, W1 2026-12-18)
Derived from the reference worksheet the owner supplied (`saving-rule-worksheet-v5.html`, a 1-file wizard; similar, not a real page). Applies to worksheets and games; single file or SPA are both fine.

## What the reference does well (keep)
1. **Read first, then act**: a short 3-4 card summary before any question; one button starts the worksheet.
2. **One question per screen**, 10 or fewer, progress bar + 4 named stages (read / worksheet / rules + sign / output); suggestion chips so nobody starts from a blank box; only the 1-2 truly necessary answers are required, the rest can be skipped.
3. **Autosave** after every answer, resume where you left; "start over" asks once.
4. **Output people keep**: 3 printable pages (summary, my answers, my rules) + share; print stylesheet; works offline (font embedded as base64, no CDN).
5. **Persian first-class**: Persian digits and thousands separators while typing, Jalali dates, RTL; dark/light theme; mobile-first touch targets.

## What every page must add to join the platform
| Need | How (single file or SPA) |
|---|---|
| Identity | `<body data-fc-ws="<pkg>/<slug>-<lang>" data-fc-activity="<pkg>.<slug>.worksheet" data-fc-version="N">`, manifest `mode:"api"`, `completion:"user_submitted"` |
| SDK | `<script src="/fc-sdk.js" defer></script>`; if the page must also open standalone, guard with `window.FC && ...` |
| Steps | `FC.step(stepId, i, n)` on every screen change |
| Answers | `FC.pick(field, value, {opts}|{edges,labels})`; never pass free text or raw amounts expecting them to be stored (they are reduced to "filled") |
| Local storage | keep the page's own `localStorage` keys prefixed `ws_<slug>_` (not `fc:`) so resetting one page never touches platform data |
| Finish | `FC.session.complete({bands:{...}})` once, on the output screen |
| Next step | `data-fc-action="<template id>"` so the output screen offers "add to My actions" (template must exist in `src/data/actions.json`) |
| Dates | show Jalali on fa pages and Gregorian on en pages (same rule as the calendar) |
| Games | same calls; level/score through `FC.stat`, each round through `FC.step`; inside an iframe nothing else is needed |

## Checklist per page (W1 will turn this into `check:content`)
- [ ] fa and en files, same ids and same manifest version
- [ ] no CDN; font embedded or system stack
- [ ] works with JavaScript storage blocked (no crash, a visible note)
- [ ] printable output has no buttons; `@media print` tested
- [ ] one `FC.session.complete(` call; `FC.step` on each screen; no `alert/confirm` dependence for core flow
- [ ] the 3 baseline questions are not repeated inside the worksheet

## W1 final rules (enforced by `npm run check:content`)
1. **Habit chain**: every live worksheet of an active package ends with 1-2 habit templates (`src/data/actions.json`, `activity` = this worksheet). Body attr `data-fc-action="a"` or `"a,b"` (max 2); the SDK offers both after `complete()`. No habit = error, unless the activity id is in `scripts/check-content.mjs` NO_HABIT with a written reason.
2. **Behavior = habit check-ins**, not completion. `complete()` only sends bands/flags; the worksheet may send `FC.event('habit_offer_click',{tpl})` (done by the SDK).
3. Wizard pages: set `data-fc-ws` + `data-fc-activity` + `data-fc-version` on `<body>`, NO `data-fc` inputs (they would trigger auto-complete); call `FC.step` per screen, `FC.pick` for fixed-choice answers, `FC.session.complete({bands})` once. Manifest `mode:"api"`, `completion:"user_submitted"`.
4. fa and en twins: same activity id, same version, same number of `FC.step(` calls.
5. No external `http(s)` script/link/font (CDN). `/fc-sdk.js` only.
6. No streak / guilt wording (list in check-content `BANNED`).
7. Amounts never in events: use `FC.pick` with `{edges,labels}` or `FC.stat` with a band.
8. Attitude is discovered by games/Ask items, not by worksheet questions; the 3 baseline questions are not repeated.
