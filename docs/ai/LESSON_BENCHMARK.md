# Lesson benchmark (quality bar for every lesson)

Run: `npm run check:lessons` (add `-- --min=90` or a slug). A lesson passes at **>= 85/100 in BOTH fa and en** and with fa/en parity.

| Criterion | Pts | Rule |
|---|---|---|
| Frontmatter | 6 | title, description >= 50 chars, path, engineLink, concepts >= 3, sidebar.order |
| Depth | 8 | >= 1000 words (fa) / 850 (en) (lean target v1.1, C-BU: less talk, more interaction; 80% = hard cap at 84): prose, callouts and the visible text of Ask/Cards/Mission props; SVG excluded |
| Structure | 4 | >= 6 `##` sections |
| Hook | 4 | Say / Ask / story callout in the first ~30 lines |
| Misconception | 6 | >= 1 `Callout type="myth"` that corrects a real belief |
| Worked examples | 8 | >= 2 `Callout type="example"` with numbers (1 = partial) |
| Formula or table | 4 | a formula callout or markdown table |
| Questions | 10 | >= 4 Ask: >= 1 poll, >= 2 quiz; EVERY quiz option has `why` |
| Think | 5 | >= 1 Think with a real answer |
| Spoiler | 3 | >= 1 |
| Tools | 6 | Calc + Cards + Worksheet all present |
| Mission | 8 | >= 5 concrete action items (start with a verb) |
| Visual | 5 | Figure with an inline SVG infographic |
| Cover | 3 | `<Pic name="lessons/<slug>-cover" optional />` |
| Sources | 6 | `## منابع` / `## Sources` with >= 4 real references |
| Common mistakes | 4 | `## خطاهای رایج` / `## Common mistakes` |
| StudioCTA | 3 | practice link (lesson worksheet) |
| Warning | 3 | >= 1 `Callout type="warning"` |
| fa/en parity | 4 | same Ask/Think/Mission/Cards ids and same number of `##` sections |

## Editorial rules the script cannot check (reviewer must)
1. One lesson = one decision the learner can make this week. State it in the first paragraph.
2. Every number is illustrative and labelled as such; no promised returns; no named financial products or tickers; say "rules and rates change, verify with the institution".
3. Iran context: use local examples (instalments, cheques, Nowruz costs, informal loans) but give no legal advice; point to the bank or a lawyer for legal consequences.
4. Teach the trade-off, not a single "right" answer. When the evidence is weak, say so.
5. Sources: only references you can open and verify; owner must verify each before publishing.
6. Persian first (natural phrasing, not translated-sounding), English twin equivalent not word-for-word.
7. Read-aloud test: no paragraph over ~5 lines; every section ends with something the learner does or answers.
