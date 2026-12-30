// npm run test:h1 (H1): staged unlock, votes, week strip, why-notes, behaviour report (pure) + HabitOffer / MyActions hero+report in jsdom (needs `npm run build`, jsdom, esbuild).
import fs from 'node:fs';
import * as H from '../src/lib/habit.mjs';
import * as A from '../src/lib/actions.mjs';
import { todayISO, addDays } from '../src/lib/cal.mjs';
const fail = []; const ok = (n, c) => { if (!c) fail.push(n); console.log((c ? 'ok   ' : 'FAIL ') + n); };
const mem = (o) => ({ length: Object.keys(o).length, key: (i) => Object.keys(o)[i], getItem: (k) => o[k] ?? null });
const cat = JSON.parse(fs.readFileSync('src/data/actions.json', 'utf8'));

// ---- pure
ok('readCount: fa+en copies of one lesson count once, unread ignored', H.readCount(mem({ 'fc:lesson:/fa/learn/a/': 'true', 'fc:lesson:/en/learn/a/': 'true', 'fc:lesson:/fa/learn/b/': 'false', 'fc:x': 'true' })) === 1);
ok('level 1/2/3 at 0-2 / 3-4 / 5+ lessons; slots 1/3/6', [0, 2, 3, 4, 5, 9].map(H.level).join() === '1,1,2,2,3,3' && [1, 2, 3].map(H.slots).join() === '1,3,6');
const T = { id: 'fund-deposit', activity: 'a.b.worksheet', indicator: 'x', cadence: 'weekly' };
const mk = (cue, start = '2026-10-01') => A.buildAction(T, { start, cal: 'g', cue }).action;
const a1 = mk('morning'), a2 = mk('bogus');
ok('buildAction keeps a valid cue only; payload never carries cue/identity', a1.cue === 'morning' && !('cue' in a2) && !('cue' in A.toActionPayload(a1, 1)) && !JSON.stringify(A.toActionPayload(a1, 1)).includes('morning'));
ok('sanitizeActions drops unknown cue', A.sanitizeActions([{ ...a1, cue: 'zzz' }])[0].cue === undefined && A.sanitizeActions([a1])[0].cue === 'morning');
let ck = []; const add = (a, due, ans) => { ck = A.addCheckin(ck, a.id, due, ans); };
const today = '2026-12-18';
ok('votes: done+partial only, no streak concept', (add(a1, '2026-12-04', 'done'), add(a1, '2026-12-11', 'partial'), add(a1, '2026-12-14', 'not_yet'), H.votes(ck) === 2) && JSON.stringify(H.reached(2)) === '[1]' && JSON.stringify(H.reached(5)) === '[1,3,5]');
const id = ck.find((c) => c.answer === 'not_yet').id;
ck = H.setWhy(ck, id, 'forgot'); ck = H.setWhy(ck, id, 'hard');
ok('setWhy: only on not_yet, once, valid reasons; answer untouched', ck.find((c) => c.id === id).why === 'forgot' && ck.find((c) => c.id === id).answer === 'not_yet' && H.setWhy(ck, ck[0].id, 'time')[0].why === undefined && H.setWhy(ck, id, 'nope') === ck);
ok('week: 7 days ending today', H.week([a1], ck, today).length === 7 && H.week([a1], ck, today)[6].iso === today);
ok('report: fewer than 3 answers => stage few', H.report([a1], ck.slice(0, 2), today).stage === 'few');
// rich history: cue morning does better than evening
const b = mk('evening'); let c2 = [];
const put = (a, due, ans, why) => { c2 = A.addCheckin(c2, a.id, due, ans); if (why) c2 = H.setWhy(c2, c2[c2.length - 1].id, why); };
['2026-11-20', '2026-11-27', '2026-12-04', '2026-12-11'].forEach((d) => put(a1, d, 'done'));
['2026-11-21', '2026-11-28', '2026-12-05'].forEach((d) => put(b, d, 'not_yet', 'time'));
const r = H.report([a1, b], c2, today, { 'fund-deposit': 'saver' });
ok('report: band, best cue = morning, obstacle = time, best day found', r.stage === 'ok' && r.bestCue === 'morning' && r.obstacle === 'time' && r.bestDay !== null && ['start', 'onway', 'steady', 'strong'].includes(r.band));
ok('report: comeback only after 5+ quiet days with an active habit', H.report([a1], c2, '2026-12-30').comeback === true && H.report([a1], c2, '2026-12-14').comeback === false);
ok('catalog: every template has identity + tiny; all copy keys used exist in fa+en', cat.templates.every((t) => t.identity && cat.identities[t.identity] && t.tiny?.fa && t.tiny?.en) && ['votes', 'whyQ', 'reportTitle', 'rb_start', 'r_comeback', 'offerAdd', 'slotFull', 'unlock2', 'unlock3', 'nudge'].every((k) => cat.copy[k]?.fa && cat.copy[k]?.en));
ok('copy is non-judgemental: no "fail/streak" words', !/شکست|streak|failed/i.test(JSON.stringify(Object.fromEntries(Object.entries(cat.copy).filter(([k]) => /^(r_|rb_|rt_|why|offer|unlock|nudge|slotFull)/.test(k))))));

// ---- jsdom
let JSDOM; try { ({ JSDOM } = await import('jsdom')); } catch { console.log('FAIL jsdom missing'); process.exit(1); }
const { build } = await import('esbuild');
const bundle = async (file) => { const src = fs.readFileSync(file, 'utf8').match(/<script>([\s\S]*)<\/script>/)[1]; const tmp = file.replace('.astro', '._t.ts'); fs.writeFileSync(tmp, src);
	try { return (await build({ entryPoints: [tmp], bundle: true, write: false, format: 'iife', platform: 'browser', define: { 'import.meta.env': '{"PUBLIC_FC_API":""}' } })).outputFiles[0].text; } finally { fs.unlinkSync(tmp); } };
const offerJs = await bundle('src/components/fc/HabitOffer.astro'), actJs = await bundle('src/components/fc/MyActions.astro'), nudgeJs = await bundle('src/components/fc/HabitNudge.astro');
const page = (p, js, ls = {}) => { const html = fs.readFileSync(p, 'utf8').replace(/<script[\s\S]*?<\/script>/g, ''); const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://x.test' + p.replace('dist', '').replace('index.html', '') }); Object.entries(ls).forEach(([k, v]) => dom.window.localStorage.setItem(k, v)); dom.window.eval(js); return dom.window; };
for (const lang of ['fa', 'en']) {
	const w = page(`dist/${lang}/learn/resilience/behavior/index.html`, offerJs), d = w.document, btn = d.querySelector('.fc-offer [data-add]');
	ok(`${lang}: lesson page shows the small-habit card with identity`, !!btn && !!d.querySelector('.fc-offer .fc-act-id'));
	btn.click(); const saved = JSON.parse(w.localStorage.getItem('fc:actions') || '[]');
	ok(`${lang}: one tap adds one habit starting tomorrow, button hides`, saved.length === 1 && saved[0].start === addDays(todayISO(), 1) && btn.hidden === true && /\S/.test(d.querySelector('.fc-offer [data-msg]').textContent));
	btn.hidden = false; btn.click();
	ok(`${lang}: second tap does not duplicate`, JSON.parse(w.localStorage.getItem('fc:actions')).length === 1);
	const w2 = page(`dist/${lang}/actions/index.html`, actJs, { 'fc:actions': JSON.stringify(saved) }), d2 = w2.document;
	ok(`${lang}: My actions shows hero (votes, 7-day strip, 3 badges) and report placeholder`, !!d2.querySelector('.fc-act-votes') && d2.querySelectorAll('.fc-act-week s').length === 7 && d2.querySelectorAll('.fc-act-badges .hex').length === 3 && !!d2.querySelector('.fc-act-report'));
	ok(`${lang}: level 1 hides cue picker and blocks a 2nd habit`, !d2.querySelector('input[name="cue"]') && !d2.querySelector('details.fc-act-add') && !!d2.querySelector('.fc-act-muted'));
	const lessons = Object.fromEntries([1, 2, 3].map((i) => ['fc:lesson:/fa/learn/p/l' + i + '/', 'true']));
	const w3 = page(`dist/${lang}/actions/index.html`, actJs, lessons), d3 = w3.document;
	ok(`${lang}: after 3 lessons the add form opens a cue picker; calendar still folded`, !!d3.querySelector('details.fc-act-add') && d3.querySelector('details.fc-act-cal').open === false);
	const w4 = page(`dist/${lang}/actions/index.html`, actJs, { ...lessons, 'fc:lesson:/fa/learn/p/l4/': 'true', 'fc:lesson:/fa/learn/p/l5/': 'true' });
	ok(`${lang}: after 5 lessons the calendar opens`, w4.document.querySelector('details.fc-act-cal').open === true);
	// not_yet -> why chips
	const act = A.sanitizeActions(saved).map((a) => ({ ...a, start: '2020-01-01' }));
	const w5 = page(`dist/${lang}/actions/index.html`, actJs, { 'fc:actions': JSON.stringify(act) }), d5 = w5.document;
	const b3 = d5.querySelectorAll('.fc-act-due .fc-act-btns button')[2]; b3 && b3.click();
	ok(`${lang}: "not yet" asks one-tap why; tapping stores it`, d5.querySelectorAll('.fc-act-why button').length === 5 && (d5.querySelectorAll('.fc-act-why button')[0].click(), JSON.parse(w5.localStorage.getItem('fc:checkins'))[0].why === 'time' && !d5.querySelector('.fc-act-why button')));
	// nudge: unlock toast once, and due nudge
	const w6 = page(`dist/${lang}/learn/resilience/behavior/index.html`, nudgeJs, { 'fc:lvl': '1', ...lessons });
	ok(`${lang}: unlock toast when level rises (with link), none when unchanged`, w6.document.querySelectorAll('.fc-toast').length === 1 && !!w6.document.querySelector('.fc-toast a'));
	const w7 = page(`dist/${lang}/learn/resilience/behavior/index.html`, nudgeJs, { 'fc:actions': JSON.stringify(act), 'fc:lvl': '1' });
	ok(`${lang}: due habit => one nudge toast per day`, w7.document.querySelectorAll('.fc-toast').length === 1 && w7.localStorage.getItem('fc:nudge') !== null);
}
// ---- H1.1 charts
{ const bars = H.weekBars(c2, a1.id, today, 8);
ok('weekBars: 8 weeks oldest first, done weeks marked, empty weeks blank', bars.length === 8 && bars[7].to === today && bars.filter((x) => x.kind === 'done').length === 4 && bars.some((x) => x.kind === ''));
const rows = H.byDomain([a1, b], c2, { 'fund-deposit': 'financial_resilience' });
ok('byDomain: votes per domain, a habit with 0 votes still appears', rows.length === 1 && rows[0].domain === 'financial_resilience' && rows[0].votes === 4);
ok('byDomain: untracked domains never appear', H.byDomain([a1], [], { 'fund-deposit': 'x' })[0].votes === 0 && H.byDomain([a1], c2, {}).length === 0); }
for (const lang of ['fa', 'en']) {
	const act = A.sanitizeActions([{ ...a1, template: 'fund-deposit', start: '2020-01-01' }]);
	const w = page(`dist/${lang}/actions/index.html`, actJs, { 'fc:actions': JSON.stringify(act) }), d = w.document, ch = d.querySelector('.fc-act-card .fc-act-chart');
	ok(`${lang}: each habit card has a chart: domain icon + name, lesson link, 8 bars`, !!ch && !!ch.querySelector('.ic svg') && ch.querySelectorAll('.fc-act-bars i').length === 8 && /\/learn\/resilience\/emergency-fund\/$/.test(ch.querySelector('a.fc-act-lesson').getAttribute('href')) && ch.querySelector('.fc-act-chead small').textContent.length > 2);
	ok(`${lang}: domain chart shows icon + name per tracked domain`, d.querySelectorAll('.fc-act-dbars .row').length === 1 && !!d.querySelector('.fc-act-dbars .row .ic svg'));
}
console.log(fail.length ? '\nFAILED:\n' + fail.join('\n') : '\nall passed'); process.exit(fail.length ? 1 : 0);
