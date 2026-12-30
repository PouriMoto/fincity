# Publishing a lesson (article): the complete path, by hand and (later) from the S12 dashboard

Worked example: the planned lesson **`behavior`** in path **`resilience`** ("Money behaviour and attitudes"). Replace names for your own lesson. Paths: `resilience`, `investing`, `life-design`. Project root = the folder with `package.json`.

## 0. What you do NOT touch
Sidebar, path page, home progress, next-lesson card, "continue" button, progress bar, sitemap, `llms.txt`, comments block, search index: all are generated from the lesson data file + the MDX files. Never edit `src/content/docs/*/paths/*.mdx` (generated), `src/styles/tokens.css` (generated), `public/images/_INDEX.txt` (generated).

## 1. Create the skeleton (one command)
```
npm run new:lesson -- resilience behavior --fa="شناخت رفتار و نگرش مالی" --en="Money behaviour and attitudes"
```
Creates (never overwrites): `src/data/lessons/resilience/behavior.json` (skipped if it already exists, like here), `src/content/docs/fa/learn/resilience/behavior.mdx`, `src/content/docs/en/learn/resilience/behavior.mdx`, `public/worksheets/resilience/behavior-fa.html` and `-en.html`, and the image spec `public/images/lessons/resilience/behavior-cover.txt` (via `scripts/sync-content.mjs`). Optional flags: `--icon=brain --minutes=30 --access=public|member`.

## 2. Lesson data file (the only data file): `src/data/lessons/resilience/behavior.json`
```json
{
 "order": 10,
 "title": { "fa": "شناخت رفتار و نگرش مالی", "en": "Money behaviour and attitudes" },
 "icon": "brain",
 "desc": { "fa": "چرا رفتارمان با پول از دانسته‌هایمان مهم‌تر است و چطور یک عادت را عوض کنیم.", "en": "Why behaviour with money matters more than knowledge, and how to change one habit." },
 "access": "public",
 "minutes": 30,
 "level": "beginner",
 "hasExercise": true,
 "tags": { "fa": ["رفتار", "عادت", "پول"], "en": ["behaviour", "habits", "money"] },
 "engineLink": "behavior",
 "concepts": ["loss-aversion", "present-bias", "habit-loop"],
 "cta": { "fa": "عادت پولی‌ات را در استودیو بساز", "en": "Build your money habit in the Studio" },
 "cover": { "alt": { "fa": "فردی پشت میز با دو مسیر پیش رو", "en": "A person at a desk facing two paths" }, "desc": "صحنه‌ی کاور پهن...", "prompt": "wide flat vector illustration, ..., navy teal amber palette, no text" }
}
```
Rules: file name = slug (lowercase, digits, dashes) and the folder = path id; `order` in steps of 10 (use 15 to insert between 10 and 20; two equal values break the build); unknown keys break the build (typo protection); `concepts` >= 3 (ids for Hormat Studio); `title` is the SHORT label for cards/sidebar (the long page title is the MDX `title`); a data file WITHOUT MDX shows as "coming soon" (that is how planned lessons work).

## 3. Write the two MDX files (Persian first, English twin)
`src/content/docs/fa/learn/resilience/behavior.mdx` and `src/content/docs/en/learn/resilience/behavior.mdx`.
- Frontmatter: `title` and a quoted `description` >= 50 characters. Nothing else (path/access/concepts live in the data file).
- Replace every `TODO`. Follow `docs/ai/LESSON_BENCHMARK.md`: one decision for this week in the first paragraph; hook (`Say`/`Ask`) in the first lines; >= 6 `##` sections; myth callout; >= 2 numeric `example` callouts; formula/table; >= 4 `Ask` (1 poll, 2 quizzes, every quiz option has `why`); a `Think`; a `Spoiler`; `Calc` + `Cards` + `Worksheet`; `Mission` with >= 5 verb-first items; `Figure` with inline SVG; `## خطاهای رایج`/`## Common mistakes`; `## منابع`/`## Sources` with >= 4 verifiable references; `StudioCTA`; a warning callout.
- Component ids (`behavior-poll`, `behavior-quiz1`, `behavior-think`, `behavior-spoiler`, `behavior-week1`, `behavior-cards`): identical in fa and en, unique across the whole site (an `Ask` WITHOUT `id` breaks progress tracking).
- Optional components: `<Game />` (see 6), `<Term id="cash-flow" />` (glossary, see 7), `<Calc kind="fund" />` (kinds in `src/lib/calc.ts`).
- Syntax traps: no straight double quotes inside attribute strings (use “ ”), no braces in prose, quote descriptions. Numbers are illustrative and labelled so; no product names; no promised returns.

## 4. Worksheets (interactive): `public/worksheets/resilience/behavior-fa.html` and `behavior-en.html`
Created from `scripts/templates/worksheet.<lang>.html`. Keep `<body data-fc-ws="resilience/behavior-fa">` and `<script src="/fc-sdk.js" defer>`. Each input gets `data-fc="id"`; numeric levels get `data-fc-band="4,7"` + `data-fc-labels="low,mid,high"`; optional fields `data-fc-optional`; print button `data-fc-print`. Raw amounts and text never leave the device (docs/ai/MEASUREMENT.md).

## 5. Cover image (optional but scored)
Open `public/images/lessons/resilience/behavior-cover.txt`: it has the exact size (1280 x 560), the file name and the prompt. Generate the image, convert to **webp**, save as `public/images/lessons/resilience/behavior-cover.webp`. Until then the lesson works (cover is optional). Other images: add a row to `src/data/images.json` (name, w, h, fmt, alt fa/en, desc, prompt), run `node scripts/sync-content.mjs`, put `public/images/<name>.webp`, use `<Pic name="<name>" />`.

## 6. Optional game
Folder `public/games/resilience/behavior/index.html` (copy `public/games/resilience/emergency-fund/index.html`); in both MDX files add `import Game from '@fc/Game.astro';` and `<Game />` where it belongs. Games talk to the site only through `FC.*` / postMessage.

## 7. Glossary term (optional)
`src/data/glossary.json`: add `{ "id": "loss-aversion", "fa": { "term": "...", "def": "..." }, "en": { "term": "...", "def": "..." } }`, then `<Term id="loss-aversion" />` in the MDX (an unknown id breaks `check:content`).

## 8. New UI text? New path?
- A new interface label: `src/data/ui.json`, inside a group, as `"key": { "fa": "...", "en": "..." }` (key unique across groups).
- Home page copy: `src/data/home.json` -> `copy`.
- A new PATH: add a row in `src/data/courses.json` (id, icon, color from the path color tokens in `src/data/design.json`, title, desc, cover), create folder `src/data/lessons/<id>/`, run `node scripts/sync-content.mjs` (generates the two path pages and image specs). Nothing else.
- A new Calc kind or a new component = code change (`src/lib/calc.ts` + `fc/Calc.astro`, or a new file in `src/components/fc/` + `docs/ai/COMPONENTS.md`).

## 9. Check, build, look
```
npm run check:lessons -- behavior      # >= 85 in fa AND en (aim 95+)
npm run check:content                  # must say OK (warnings about TODO/legal DRAFT are visible)
npm run build                          # then open dist on a 360px screen
```
Fix every `TODO` first (a skeleton can never pass). Verify every source you cite yourself before publishing.

## 10. Publish
Manual: `git add -A && git commit -m "lesson: behavior" && git push` (or upload the changed files with GitHub "Add file"). Your host rebuilds with `PUBLIC_FC_API=<api url> npm run build` and deploys `dist/`. Comments need the backend (`backend/README.md`).

## Quick map: "I want to ... -> change these files"
| I want to | Files |
|---|---|
| add a lesson | `src/data/lessons/<path>/<slug>.json` + `src/content/docs/{fa,en}/learn/<path>/<slug>.mdx` + `public/worksheets/<path>/<slug>-{fa,en}.html` (+ cover webp) |
| reorder lessons | `order` in the lesson data files |
| change a card title/description/tags/minutes/free-vs-member | the lesson data file |
| mark a lesson members-only | `"access": "member"` in the lesson data file |
| edit the article text | the two MDX files (keep ids and `##` count equal) |
| change a button/label text | `src/data/ui.json` |
| change colors | `src/data/design.json`, then `node scripts/build-tokens.mjs` |
| add a glossary word | `src/data/glossary.json` |
| turn on GA4 | `src/data/site.json` -> `analytics.ga4` (+ update privacy page) |
| moderate comments | `/mod/` page or the PocketBase dashboard (`backend/README.md`) |
| see statistics | `npm run report`, `docs/ai/ANALYTICS.md` |

## From the dashboard (S12, planned: not built yet)
Same files, same rules, no editor: Settings (AI key + GitHub token) -> New lesson wizard (path, slug, brief) -> it fills a prompt from `AUTHORING.md` + `LESSON_BENCHMARK.md` + the data file, with "Copy for AI" or "Generate with my key" -> paste/validate the MDX (the benchmark runs in the browser) -> data forms for the lesson JSON, glossary, ui labels -> image slots (upload webp) -> review diff -> commit and push to GitHub with your token. Every dashboard screen maps to one step above, so you can mix manual and dashboard work.
