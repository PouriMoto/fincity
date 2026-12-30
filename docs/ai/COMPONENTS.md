# Components (import via `@fc/Name.astro`)

| Component | Props | Notes |
|---|---|---|
| `Callout` | `type`: myth\|story\|example\|formula\|warning\|tip (default tip), `title?` | Default title is localized. `formula` = dark centered box. |
| `Say` | `who`: teacher\|student, `name?` | Chat bubble; student on opposite side (logical, RTL-safe). Avatar = first letter; later swap to Rive. |
| `Figure` | `src?` (URL or imported image), `alt?`, `caption?`, `wide?`; default slot = inline SVG | Click opens zoom dialog. |
| `Spoiler` | `block?`, `id?` | Blurred until tap/click/Enter; fires `spoiler_open`. |
| `Ask` | `id`, `question`, `options: {text, correct?, why?}[]`, `type`: quiz\|poll | Choice persists locally; % shown only if API and n >= 30. `why` on an option is shown when that option is picked (quiz: falls back to the correct option's why). |
| `Think` | `id`; default slot = prompt; `slot="answer"` = teacher answer | Text saved on device only; fires `think_submit{len}`. |
| `Mission` | `id`, `items: string[]`, `title?` | Checklist + progress bar; fires `mission_check` / `mission_complete`. |
| `StudioCTA` | `lesson`, `title?`, `text?` | Link to the lesson's own worksheet (`/worksheets/<path>/<slug>-<lang>.html`); shows "coming soon" if the file is missing; fires `cta_click`. Name/props kept (48 MDX uses). |

Adding a label: add the key to BOTH dictionaries in `src/lib/i18n.ts`.
Adding a component: put it in `src/components/fc/`, style in `fc.css` (prefix `fc-`), track via `track()`, document here.
| `MyResults` | none | Results dashboard for `/fa/me/` and `/en/me/` (server data when signed in, local data otherwise). |

Site-level pieces (not MDX components): `src/components/SocialIcons.astro` (header login/sign-up/logout + results link), `src/components/Footer.astro` (member gate + page tracker + lesson completion), `src/lib/auth.ts`, `src/lib/authui.ts` (dialog).
Gate a lesson: frontmatter `access: member` (+ optional `sidebar.badge`). First 3 content blocks stay visible as teaser (CSS `html.fc-locked`).
| `Worksheet` | `file`, `title?` | Link to a printable file in `public/worksheets/`; fires `worksheet_download`. |
| `Calc` | `kind`: fund\|inflation\|rate\|sinking\|buckets\|fundplan\|debtratio | Practice calculators (fa/en formatting); fires `calc_use`. Definitions in `src/lib/calc.ts`. |
| `Cards` | `items: {front, back}[]`, `id?` | Flip cards for review; fires `card_flip`. |
| `LessonList` | `path` | Path page list from `src/data/courses.json`. |
| `Notes` | none | Lists local highlights (used on `/me/`). |

Highlighter (`src/components/Highlighter.astro`, mounted by Footer): local highlights; events `highlight_add`.
When adding a component with text content, extend `cleanMdx` in `src/lib/llms.ts` or its text will vanish from llms-full.txt.
| `Pic` | `name`, `alt?`, `w`, `h`, `caption?`, `class?`, `eager?`, `optional?`; default slot = fallback | Image slot resolved from `public/images/<name>.*` at build. |
| `Home` | `lang` | Whole home page (used by `index.mdx`). Copy lives inside the component. |
| `LessonCover` | none | Cover slot for the current lesson (path/slug/alt from courses.json). |
| `Term` | `id` (+ optional slot text) | Glossary tooltip from `glossary.json`. |
Defaults by convention: `<Worksheet />` (file from path+slug+lang), `<StudioCTA />` (engineLink + cta from courses.json). Both still accept explicit props to override.
| `CourseCard` | `it`, `lang`, `catalog` | U2. One lesson card (markup extracted from CourseView; `courseui.ts` selectors unchanged). |
| `CourseView` | `path`, `lang`, `mode`: panel\|catalog, `current?` | S9. Progress box (completed gray / in progress green / remaining) + lesson cards from courses.json; state from localStorage. U2: catalog = package accordion (one open), panel = current package + part links; paths without packages stay flat. `panel` is mounted by the `Pagination` override under prev/next; `catalog` by `LessonList` on path pages (adds tags, description, Start/Continue/Review buttons, continue-where-you-left-off button). |
| `NextLesson` | `path`, `slug`, `lang` | S9. End-of-lesson next-lesson card (next published lesson of the path, free/member badge) or a "back to path" card. |
Hydration hook: any element with `data-fc-course` + `data-items` (JSON of `{href, asks, title}`) + `data-labels` is hydrated by `courseui.ts`; `[data-continue]` inside it becomes the continue button (used by the home hero too).
| `Game` | `src?`, `name?`, `title?`, `ratio?`, `trusted?` | S10. Click-to-play sandboxed iframe (default `/games/<path>/<slug>/index.html`), fullscreen, postMessage bridge to track/result/save/load. See MEASUREMENT.md. |
| `Comments` | (auto, via Pagination override) | S11. Comments block under each public lesson; needs `PUBLIC_FC_API`; textContent only. |
| `ActivityFeed` | `path?` | S11. Latest approved activity (home + path pages); hidden when empty or no API. |
