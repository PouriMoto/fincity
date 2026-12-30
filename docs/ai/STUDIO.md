# Content Studio (S12)
Address: `/studio/` (static, local-first; `public/studio/{index.html,app.js,rules.js}`). No server, no build step.
- **Settings:** repo `owner/name`, branch, fine-grained token; AI provider (Anthropic or OpenAI-compatible), key, model. Stored only in this browser (`localStorage fcs:cfg`).
- **Files come from GitHub** (Git trees/blobs API); edits are *staged* (`fcs:staged`, text only) and pushed in ONE commit via the Git Data API, directly or as branch + PR. History in `fcs:hist`.
- **Tabs:** New lesson (prompts 1-3, benchmark, stage 5 files incl. worksheet stubs) · Enrich (fix/extend/ask/think+mission/example/sources/twin/worksheet/custom) · New path · Data (generic forms + plain-language validation for lesson/courses/ui/home/glossary/site/images, sibling `order` check) · Images (slots from lessons, paths, images.json; any image -> centre-cropped webp at spec size) · Review & Push (line diff) · History · Settings.
- **Rules:** `rules.js` = port of `scripts/lesson-check.mjs` + validators mirroring `src/data/schema.mjs`. `npm run test:studio` proves score parity on every lesson and that all data files validate. Change a schema or the benchmark => change both places.
- **Tests:** `scripts/e2e-studio.py` (Playwright, mocked GitHub + AI; needs `python3 -m http.server 8099 -d public` handled inside). Not tested against the real GitHub/AI endpoints.
- **Limits:** no streaming (long AI answers may time out: use Copy), no file deletion/rename, binary files not persisted across reload, studio ships in `dist/` (see GUIDE.md security note).
