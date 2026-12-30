// npm run report : simple analytics dashboard from PocketBase (S10). Read-only, needs superuser credentials in env.
//   PB_URL=http://127.0.0.1:8090 PB_EMAIL=you@example.com PB_PASSWORD=... npm run report [-- --html=report.html] [--days=30]
// Answers: top lessons, drop-off per section, quiz choices, worksheet completion, games, CTA clicks (practice links). SQL versions: docs/ai/ANALYTICS.md
import fs from 'node:fs';
import { activityStats } from './activity-stats.mjs';
const url = process.env.PB_URL || 'http://127.0.0.1:8090';
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const days = Number(arg('days', 0)), htmlOut = arg('html', '');
if (!process.env.PB_EMAIL || !process.env.PB_PASSWORD) { console.error('set PB_EMAIL and PB_PASSWORD (superuser)'); process.exit(1); }

const auth = await fetch(`${url}/api/collections/_superusers/auth-with-password`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identity: process.env.PB_EMAIL, password: process.env.PB_PASSWORD }) }).then((r) => r.json());
if (!auth.token) { console.error('login failed'); process.exit(1); }
async function all(col, filter = '') {
	const out = []; for (let page = 1; ; page++) {
		const q = new URLSearchParams({ perPage: '500', page: String(page), ...(filter ? { filter } : {}) });
		const r = await fetch(`${url}/api/collections/${col}/records?${q}`, { headers: { Authorization: auth.token } }).then((x) => x.json());
		out.push(...r.items); if (page >= r.totalPages) break;
	} return out;
}
const since = days ? `created >= "${new Date(Date.now() - days * 864e5).toISOString().replace('T', ' ')}"` : '';
const ev = await all('fc_events', since), res = await all('fc_results', since), asks = await all('fc_asks', since);
const by = (arr, f) => arr.reduce((m, x) => { const k = f(x); if (k != null) m.set(k, (m.get(k) || 0) + 1); return m; }, new Map());
const top = (m, n = 10) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
const uniq = (arr, f) => new Set(arr.map(f)).size;
const lesson = (p) => (p || '').match(/\/(fa|en)\/learn\/([^/]+\/[^/]+)/)?.[2];
const E = (n) => ev.filter((e) => e.event === n);

const sections = [];
const add = (title, head, rows) => sections.push({ title, head, rows });
add('Top lessons (page views, unique visitors, average dwell sec)', ['lesson', 'views', 'visitors', 'avg dwell'], top(by(E('page_view'), (e) => lesson(e.path))).map(([l, n]) => {
	const v = E('page_view').filter((e) => lesson(e.path) === l), d = E('dwell').filter((e) => lesson(e.path) === l).map((e) => e.data?.sec || 0);
	return [l, n, uniq(v, (e) => e.aid), d.length ? Math.round(d.reduce((a, b) => a + b, 0) / d.length) : '-'];
}));
const secRows = []; for (const l of new Set(E('section_view').map((e) => lesson(e.path)).filter(Boolean))) {
	const views = uniq(E('page_view').filter((e) => lesson(e.path) === l), (e) => e.aid) || 1;
	const secs = E('section_view').filter((e) => lesson(e.path) === l); const m = new Map();
	for (const e of secs) { const k = e.data?.i; if (k) (m.get(k) ?? m.set(k, { id: e.data.id, a: new Set() }).get(k)).a.add(e.aid); }
	[...m.entries()].sort((a, b) => a[0] - b[0]).forEach(([i, s]) => secRows.push([l, i, String(s.id).slice(0, 28), s.a.size, Math.round((s.a.size / views) * 100) + '%']));
}
add('Drop-off per section (visitors who reached each ## section)', ['lesson', '#', 'section', 'visitors', '% of viewers'], secRows);
add('Scroll depth (visitors reaching 25/50/75/100%)', ['lesson', '25', '50', '75', '100'], [...new Set(E('scroll_depth').map((e) => lesson(e.path)).filter(Boolean))].map((l) => [l, ...[25, 50, 75, 100].map((p) => uniq(E('scroll_depth').filter((e) => lesson(e.path) === l && e.data?.pct === p), (e) => e.aid))]));
const qs = new Map(); for (const a of asks) { const q = qs.get(a.ask_id) ?? qs.set(a.ask_id, new Map()).get(a.ask_id); q.set(a.choice, (q.get(a.choice) || 0) + 1); }
add('Quiz / poll choices (votes per option index)', ['ask id', 'votes', 'choices (option:votes)'], [...qs.entries()].map(([id, m]) => [id, [...m.values()].reduce((a, b) => a + b, 0), [...m.entries()].sort((a, b) => a[0] - b[0]).map(([c, n]) => `${c}:${n}`).join(' ')]));
const correct = E('ask_answer').filter((e) => e.data?.correct != null); const cm = new Map(); for (const e of correct) { const c = cm.get(e.data.id) ?? cm.set(e.data.id, [0, 0]).get(e.data.id); c[1]++; if (e.data.correct) c[0]++; }
add('Quiz correctness', ['ask id', 'answers', '% correct'], [...cm.entries()].map(([id, [ok, n]]) => [id, n, Math.round((ok / n) * 100) + '%']));
const wsRef = (e) => e.data?.ws; const wsl = [...new Set([...E('worksheet_open'), ...E('worksheet_complete')].map(wsRef).filter(Boolean))];
add('Worksheets (opens -> completions)', ['worksheet', 'opened', 'completed', 'printed', 'completion'], wsl.map((w) => { const o = uniq(E('worksheet_open').filter((e) => wsRef(e) === w), (e) => e.aid), c = uniq(E('worksheet_complete').filter((e) => wsRef(e) === w), (e) => e.aid); return [w, o, c, uniq(E('worksheet_print').filter((e) => wsRef(e) === w), (e) => e.aid), o ? Math.round((c / o) * 100) + '%' : '-']; }));
const gl = [...new Set(ev.filter((e) => e.event.startsWith('game_')).map((e) => e.data?.game).filter(Boolean))];
add('Games', ['game', 'opened', 'started', 'finished', 'result bands'], gl.map((g) => { const f = (n) => uniq(E(n).filter((e) => e.data?.game === g), (e) => e.aid); const b = by(E('game_end').filter((e) => e.data?.game === g), (e) => e.data?.band); return [g, f('game_open'), f('game_start'), f('game_end'), top(b).map(([k, n]) => `${k}:${n}`).join(' ')]; }));
const AS = activityStats(ev); // U6: advanced worksheets/games (SPA or single file) that call FC.step / FC.pick / FC.stat
add('Activities (sessions: started -> completed / abandoned, average seconds)', ['activity', 'started', 'completed', 'abandoned', 'avg sec', 'left at (step:count)'], Object.entries(AS).map(([id, a]) => [id, a.starts, a.completes, a.abandons, a.avgSec ?? '-', Object.entries(a.abandonAt).map(([k, v]) => `${k}:${v}`).join(' ') || '-']));
add('Activity steps reached (sessions per step)', ['activity', 'step', 'sessions'], Object.entries(AS).flatMap(([id, a]) => Object.entries(a.steps).map(([st, n]) => [id, st, n])));
add('Activity choices and bands (sessions per value)', ['activity', 'field / stat', 'values (value:sessions)'], Object.entries(AS).flatMap(([id, a]) => [...Object.entries(a.picks), ...Object.entries(a.stats)].map(([f, m]) => [id, f, Object.entries(m).map(([k, v]) => `${k}:${v}`).join(' ')])));
add('CTA clicks (practice links)', ['lesson', 'clicks', 'visitors'], top(by(E('cta_click'), (e) => e.data?.lesson || lesson(e.path))).map(([l, n]) => [l, n, uniq(E('cta_click').filter((e) => (e.data?.lesson || lesson(e.path)) === l), (e) => e.aid)]));
add('Totals', ['metric', 'value'], [['events', ev.length], ['visitors (aid)', uniq(ev, (e) => e.aid)], ['results rows', res.length], ['worksheet results', res.filter((r) => r.kind === 'worksheet').length], ['game results', res.filter((r) => r.kind === 'game').length]]);

for (const s of sections) { console.log(`\n## ${s.title}`); if (!s.rows.length) { console.log('  (no data yet)'); continue; } console.log('  ' + s.head.join(' | ')); s.rows.forEach((r) => console.log('  ' + r.join(' | '))); }
if (htmlOut) {
	const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
	fs.writeFileSync(htmlOut, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Finance City report</title><style>body{font:15px/1.6 system-ui,Vazirmatn,sans-serif;max-width:60rem;margin:1.5rem auto;padding:0 1rem;color:#10233b}h2{color:#0e7c86;margin-top:2rem}table{border-collapse:collapse;width:100%;overflow-x:auto;display:block}td,th{border:1px solid #d5dde4;padding:.35rem .6rem;text-align:start}th{background:#d9eff0}</style><h1>Finance City report</h1><p>${new Date().toISOString()}${days ? ` · last ${days} days` : ''}</p>${sections.map((s) => `<h2>${esc(s.title)}</h2>${s.rows.length ? `<table><tr>${s.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${s.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>` : '<p>(no data yet)</p>'}`).join('')}`);
	console.log(`\nwrote ${htmlOut}`);
}
