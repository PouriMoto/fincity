# Saved queries (SQLite, PocketBase `data.db`; read-only use, e.g. Metabase or `sqlite3 pb_data/data.db`)
Tables: `fc_events(aid, event, data JSON, path, ts, user, created)`, `fc_asks(ask_id, aid, choice)`, `fc_results(aid, kind, ref, data JSON)`.
Lesson from path: `substr(path, instr(path,'/learn/')+7)` gives `<path>/<slug>/`.

```sql
-- 1. Top lessons: views and unique visitors
SELECT substr(path, instr(path,'/learn/')+7) AS lesson, COUNT(*) AS views, COUNT(DISTINCT aid) AS visitors
FROM fc_events WHERE event='page_view' AND path LIKE '%/learn/%' GROUP BY lesson ORDER BY views DESC LIMIT 20;

-- 2. Drop-off per section (visitors reaching each ## section)
SELECT substr(path, instr(path,'/learn/')+7) AS lesson, json_extract(data,'$.i') AS n, json_extract(data,'$.id') AS section, COUNT(DISTINCT aid) AS visitors
FROM fc_events WHERE event='section_view' GROUP BY lesson, n ORDER BY lesson, n;

-- 3. Scroll depth funnel
SELECT substr(path, instr(path,'/learn/')+7) AS lesson, json_extract(data,'$.pct') AS pct, COUNT(DISTINCT aid) AS visitors
FROM fc_events WHERE event='scroll_depth' GROUP BY lesson, pct ORDER BY lesson, pct;

-- 4. Quiz choices and correctness
SELECT ask_id, choice, COUNT(*) AS votes FROM fc_asks GROUP BY ask_id, choice ORDER BY ask_id, choice;
SELECT json_extract(data,'$.id') AS ask, COUNT(*) AS answers, ROUND(100.0*SUM(json_extract(data,'$.correct'))/COUNT(*)) AS pct_correct
FROM fc_events WHERE event='ask_answer' AND json_extract(data,'$.correct') IS NOT NULL GROUP BY ask;

-- 5. Worksheets: opened vs completed
SELECT json_extract(data,'$.ws') AS ws,
  COUNT(DISTINCT CASE WHEN event='worksheet_open' THEN aid END) AS opened,
  COUNT(DISTINCT CASE WHEN event='worksheet_complete' THEN aid END) AS completed,
  COUNT(DISTINCT CASE WHEN event='worksheet_print' THEN aid END) AS printed
FROM fc_events WHERE event LIKE 'worksheet_%' GROUP BY ws;

-- 6. Games: funnel and result bands
SELECT json_extract(data,'$.game') AS game,
  COUNT(DISTINCT CASE WHEN event='game_open' THEN aid END) AS opened,
  COUNT(DISTINCT CASE WHEN event='game_start' THEN aid END) AS started,
  COUNT(DISTINCT CASE WHEN event='game_end' THEN aid END) AS finished
FROM fc_events WHERE event LIKE 'game_%' GROUP BY game;
SELECT ref, json_extract(data,'$.band') AS band, COUNT(*) AS n FROM fc_results WHERE kind='game' GROUP BY ref, band;

-- 7. CTA clicks (practice links) per lesson
SELECT COALESCE(json_extract(data,'$.lesson'), substr(path, instr(path,'/learn/')+7)) AS lesson, COUNT(*) AS clicks, COUNT(DISTINCT aid) AS visitors
FROM fc_events WHERE event='cta_click' GROUP BY lesson ORDER BY clicks DESC;
```
Retention hint: delete old raw events with `DELETE FROM fc_events WHERE created < date('now','-400 day')` after exporting `npm run report -- --html`.
