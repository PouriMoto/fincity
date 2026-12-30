---
name: finance-city-activity-author
description: Build or upgrade one Finance City activity (worksheet, game or simulation) that plugs into the site contract: manifest, SDK calls, privacy map, checks. Use when asked to add or change an activity under public/worksheets or public/games.
---

# Finance City activity author

Read first: `docs/ai/HANDOFF.md` (U6 + U7/U8 sections), `docs/product/WORKSHEET_STANDARD.md`, `docs/ai/MEASUREMENT.md` (Activity contract + U6 SDK), `src/data/actions.json`. Do not re-ask owner decisions D1-D9 (UPGRADE_PLAN.md).

## Steps
1. **Brief**: take the lesson slug, package, activity type, 1-3 indicators it measures (must exist in `src/data/indicators.json` and in the package `indicators[]`). If a new indicator is needed, STOP and ask: it needs definition, scale, limitations, version.
2. **Plan before code** (files, privacy map, risks, tests) and wait for approval. Privacy map = every value that leaves the device. Only band/choice/small number/flag. Never free text, never an amount.
3. **Scaffold, do not hand-write manifests**: `npm run new:activity -- <path> <lesson-slug> <worksheet|simulation|game> --package=<pkg> --fa="..." --en="..." [--measures=a_b] [--html]`. The slug must be a lesson of that package. Existing files are never overwritten. For `mode: "api"` set `mode`, `completion: "user_submitted"` by hand.
4. **Build the page** (single file or SPA, fa + en, same ids, same manifest version): body needs `data-fc-ws`, `data-fc-activity=<id>`, `data-fc-version=<manifest version>`; `<script src="/fc-sdk.js" defer>`; no CDN; font embedded or system stack; works with storage blocked; printable output without buttons.
5. **SDK only through documented calls**: `FC.step(id, i, n)` per screen; `FC.pick(field, value, {opts}|{edges,labels})`; `FC.stat(name, number, ...)` (use `x`, never a data key named `v`); exactly one `FC.session.complete({bands:{...}})` on the output screen; `data-fc-action="<template id>"` only if the template exists in `actions.json`. Own localStorage keys: `ws_<slug>_*`, never `fc:`.
6. **Next step**: if the activity should feed "My actions", add a template to `src/data/actions.json` (activity must be live). If it should drive the "Compare with my past self" suggestion, add a rule to `src/data/nextsteps.json` (first match wins, fallback stays last).
7. **Validate**: `npm run check:content`, `npm run test:authoring`, `npm run test:actions`, `npm run test:activity`, `npm run build`, `npm run check:lessons`, `npm run test:studio`. Fix errors; do not weaken a validator to pass.
8. **Report**: files created/changed (short find-and-replace for existing files), what leaves the device, what was NOT verified (real browser, 360px, print).

## Never
Change lesson MDX bodies or URLs; add DB migrations without owner approval; store free text or money amounts; claim the user improved financially (completion is not improvement); add a dependency or a new synced field without approval.
