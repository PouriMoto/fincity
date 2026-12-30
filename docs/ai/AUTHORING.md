# Authoring a lesson (about 30 minutes of setup, then writing)
Full step-by-step with a worked example and a file map: `docs/ai/PUBLISHING.md`.


1. `npm run new:lesson -- resilience behavior --fa="شناخت رفتار و نگرش مالی" --en="Money behaviour and attitudes"`
   (creates fa+en skeletons with every benchmark-required part, worksheet stubs, the ONE lesson data file `src/data/lessons/<path>/<slug>.json`, image spec).
2. Replace every `TODO` in both MDX files. Keep component ids identical in fa and en and unique site-wide (`check:content` verifies).
3. Fill `src/data/lessons/<path>/<slug>.json`: `concepts` (>= 3), `tags`, `desc`, `cta`, `cover` (scene description + alt), `minutes`, `access`.
4. Design the worksheets in `public/worksheets/<path>/<slug>-fa.html` and `-en.html`.
5. Run `npm run check:lessons -- <slug>` (needs >= 85 in fa and en; aim 95+) and `npm run check:content` (must be clean).
6. `npm run build`, look at the page on a 360px screen. The lesson appears automatically in the sidebar, the path page, Home progress, llms.txt and the sitemap.

Editorial rules and the scoring rubric: `LESSON_BENCHMARK.md`. A skeleton with TODOs or under 80% of the word target can never pass.
MDX tips: avoid straight double quotes inside attribute strings (use “ ”); avoid braces in prose; quote frontmatter descriptions.
Add a glossary hint with `<Term id="cash-flow" />` (ids in `src/data/glossary.json`).
