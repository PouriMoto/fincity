// npm run test:actions (U6): dual calendar, actions/check-in logic, catalog validator, server allowlists, SDK advanced helpers (jsdom).
import fs from 'node:fs';
import * as C from '../src/lib/cal.mjs';
import * as A from '../src/lib/actions.mjs';
import { activityStats } from './activity-stats.mjs';
import { loadFromDisk, validateActions, validateActivities } from '../src/data/load.mjs';
let fails = 0; const ok = (n, c) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fails++; };

// ---- 1. calendar: Jalali maths == ICU for 60 years, both directions
{
	const f = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric' }); let bad = 0;
	for (let d = '2000-01-01'; d < '2060-01-01'; d = C.addDays(d, 1)) { const o = Object.fromEntries(f.formatToParts(new Date(d + 'T12:00:00Z')).map((x) => [x.type, x.value])), j = C.toJalali(d); if (+o.year !== j.jy || +o.month !== j.jm || +o.day !== j.jd || C.fromJalali(j.jy, j.jm, j.jd) !== d) bad++; }
	ok('Jalali <-> Gregorian matches Intl for 2000-2059 (21,915 days)', bad === 0);
}
ok('fa shows Jalali, en shows Gregorian', C.formatDate('2026-12-12', 'fa') === '۲۱ آذر ۱۴۰۵' && C.formatDate('2026-12-12', 'en') === '12 December 2026');
ok('Nowruz 1405 = 2026-03-21; Saturday is day 0 of the Persian week', C.fromJalali(1405, 1, 1) === '2026-03-21' && C.weekdayJ('2026-12-12') === 0);
ok('month lengths: 31/30/29-30 (leap 1403)', C.jMonthLen(1405, 6) === 31 && C.jMonthLen(1405, 7) === 30 && C.jMonthLen(1405, 12) === 29 && C.jMonthLen(1403, 12) === 30);
{
	const g = C.monthGrid(1405, 9, 'fa'), days = g.weeks.flat().filter((c) => c.in);
	ok('fa grid: Azar 1405 has 30 days, weeks of 7, starts on a Saturday column', days.length === 30 && g.weeks.every((w) => w.length === 7) && g.title === 'آذر ۱۴۰۵' && g.weekdays[0] === 'ش' && days[0].d === 1);
	const e = C.monthGrid(2026, 12, 'en'); ok('en grid: December 2026, Sunday first', e.title === 'December 2026' && e.weekdays[0] === 'Su' && e.weeks.flat().filter((c) => c.in).length === 31 && e.weeks[0].find((c) => c.in).iso === '2026-12-01');
}
ok('addMonths clamps in each calendar (31 Shahrivar +1 = 30 Mehr; 31 Jan +1 = 28 Feb)', C.toJalali(C.addMonths(C.fromJalali(1405, 6, 31), 1, 'j')).jd === 30 && C.addMonths('2026-01-31', 1, 'g') === '2026-02-28');

// ---- 2. actions + check-ins
const { activities, indicators, actions: cat } = loadFromDisk(process.cwd());
const T = cat.templates.find((t) => t.cadence === 'weekly'), mk = (o) => A.buildAction(T, { start: '2026-11-28', cal: 'j', ...o }).action;
const a = mk({ label: 'my private name' });
ok('buildAction: bad cadence/start rejected', A.buildAction(T, { cadence: 'daily', start: '2026-11-28' }).error === 'cadence' && A.buildAction(T, { start: 'tomorrow' }).error === 'start');
ok('weekly dates from start; none before start', A.dueDates(a, '2026-11-01', '2026-12-20').join() === '2026-11-28,2026-12-05,2026-12-12,2026-12-19');
ok('biweekly = every 14 days', A.dueDates(mk({ cadence: 'biweekly' }), '2026-11-01', '2026-12-31').join() === '2026-11-28,2026-12-12,2026-12-26');
ok('monthly follows the action\'s own calendar (Jalali day 7 stays day 7)', A.dueDates({ ...a, cadence: 'monthly', start: C.fromJalali(1405, 8, 7), cal: 'j' }, '2026-10-01', '2027-02-28').every((d) => C.toJalali(d).jd === 7));
ok('dueNow: latest due date only, then none once answered (no backlog)', A.dueNow(a, [], '2026-12-12') === '2026-12-12' && A.dueNow(a, A.addCheckin([], a.id, '2026-12-12', 'done'), '2026-12-12') === null && A.dueNow(a, [], '2026-12-17') === '2026-12-12' && A.dueNow(a, [], '2026-11-27') === null);
ok('paused/stopped actions are never due', A.dueNow({ ...a, status: 'paused' }, [], '2026-12-12') === null && A.nextDue({ ...a, status: 'stopped' }, '2026-12-12') === null);
let ck = A.addCheckin([], a.id, '2026-12-12', 'done'); const before = JSON.stringify(ck[0]);
ck = A.addCheckin(ck, a.id, '2026-12-12', 'not_yet');
ok('check-in is immutable: a second answer for the same due date is ignored', ck.length === 1 && JSON.stringify(ck[0]) === before && A.addCheckin(ck, a.id, '2026-12-13', 'maybe') === ck);
ck = A.addCheckin(ck, a.id, '2026-12-05', 'partial');
ok('trend = plain counts (no score, no streak)', JSON.stringify(A.trend(ck, '2026-12-12', 8, a.id)) === '{"done":1,"partial":1,"not_yet":0,"skipped":0,"total":2}');
ok('calendar marks: answered + open + upcoming', ['done', 'partial', 'upcoming'].every((k) => A.marks([a], ck, '2026-12-01', '2026-12-31', '2026-12-12').some((m) => m.kind === k)));
ok('setStatus changes only the status', A.setStatus([a], a.id, 'paused')[0].status === 'paused' && A.setStatus([a], a.id, 'zzz')[0].status === 'active');
ok('payloads carry no label and no free text', !/label|private/.test(JSON.stringify(A.toActionPayload(a, 1)) + JSON.stringify(A.toCheckinPayload(ck[0]))) && A.toActionPayload(a, 1).cal === 'j');
ok('sanitize drops garbage and duplicate (action,due)', A.sanitizeActions([a, null, { id: 'x' }]).length === 1 && A.sanitizeCheckins([...ck, { ...ck[0], id: 'ck_other12345' }, 5]).length === 2);
{ const m = A.mergeServer([a], [], { actions: [{ client_id: a.id, template: a.template, activity: a.activity, indicator: a.indicator, cadence: a.cadence, start: a.start, cal: 'j', status: 'paused' }, { client_id: 'ac_server123456', template: 'x-y', activity: '', indicator: '', cadence: 'weekly', start: '2026-12-01', status: 'active' }], checkins: [{ client_id: 'ck_server123456', action: a.id, due: '2026-12-05', answer: 'done', at: 1 }] });
	ok('mergeServer: union by id, server status wins, local label kept', m.actions.length === 2 && m.actions[0].status === 'paused' && m.actions[0].label === 'my private name' && m.checkins.length === 1); }

// ---- 3. catalog vs registry
ok('real catalog: no errors; every template on a live activity', validateActions(cat, activities, indicators).errors.length === 0 && cat.templates.length >= 8);
const bad = (t, x) => validateActions({ ...cat, templates: [{ ...cat.templates[0], ...t }] }, activities, indicators).errors.join('|');
ok('catalog: unknown / planned activity and unknown indicator rejected', /not a live activity/.test(bad({ activity: 'resilience.nope.worksheet' })) && /not a live activity/.test(bad({ activity: 'resilience.emergency-fund.simulation' })) && /not in src\/data\/indicators/.test(bad({ indicator: 'zzz' })));
ok('catalog: both languages everywhere', cat.templates.every((t) => ['title', 'hint', 'question'].every((k) => t[k].fa && t[k].en)) && Object.values(cat.copy).every((c) => c.fa && c.en));

// ---- 4. mode "api" (single-file / SPA worksheets)
{ const ws = activities.find((x) => x.id === 'resilience.emergency-fund.worksheet'), html = (extra) => `<html><body data-fc-ws="resilience/emergency-fund-fa" data-fc-activity="${ws.id}" data-fc-version="${ws.version}">${extra}</body></html>`;
	const run = (a, h) => validateActivities(loadFromDisk(process.cwd()).packages, [{ ...ws, ...a }], { readText: () => h }).errors;
	ok('mode api: SPA that calls FC.session.complete passes (no data-fc fields needed)', run({ mode: 'api', completion: 'user_submitted', bands: [] }, html('<script>FC.session.complete({bands:{}})</script>')).length === 0);
	ok('mode api: missing FC.session.complete rejected', run({ mode: 'api', completion: 'user_submitted', bands: [] }, html('')).some((e) => /never calls FC.session.complete/.test(e)));
	ok('mode api: all_required_fields completion rejected', run({ mode: 'api', completion: 'all_required_fields', bands: [] }, html('FC.session.complete(')).some((e) => /user_submitted/.test(e))); }

// ---- 5. server allowlists (backend/pb_hooks/lib.js)
{ const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync('backend/pb_hooks/lib.js', 'utf8'))(m, m.exports); const L = m.exports; // lib.js is CommonJS for PocketBase; the repo is ESM
	const okA = { client_id: 'ac_abc123def', template: 'money-meeting', activity: 'resilience.behavior.worksheet', indicator: 'financial_habit_followthrough', cadence: 'weekly', start: '2026-12-12', cal: 'j', consent_version: 1 };
	const c = L.cleanAction({ ...okA, label: 'secret', title: 'my salary 50m' });
	ok('server: valid action accepted; label/title/unknown fields are dropped', c && c.status === 'active' && c.cal === 'j' && !('label' in c) && !('title' in c));
	ok('server: bad id / cadence / date / consent / activity rejected', [{ client_id: 'x' }, { cadence: 'daily' }, { start: '2026-13-01' }, { start: '12/12/2026' }, { consent_version: 0 }, { activity: 'nope' }, { template: 'Has Space' }].every((o) => L.cleanAction({ ...okA, ...o }) === null));
	const okC = { client_id: 'ck_abc123def', action: 'ac_abc123def', due: '2026-12-12', answer: 'done', at: 5 };
	ok('server: check-in accepted; unknown answer / bad due / bad ids rejected', L.cleanCheckin(okC).answer === 'done' && [{ answer: 'maybe' }, { due: 'soon' }, { action: 'z' }, { client_id: 'ck_' }].every((o) => L.cleanCheckin({ ...okC, ...o }) === null));
	ok('server: status allowlist', L.A_STATUS.join() === 'active,paused,stopped'); }

// ---- 6. SDK advanced helpers in jsdom
let JSDOM; try { ({ JSDOM } = await import('jsdom')); } catch { console.log('FAIL jsdom missing: npm i --no-save jsdom'); process.exit(1); }
const sdk = fs.readFileSync('public/fc-sdk.js', 'utf8');
const page = (body = '', lang = 'fa') => { const w = new JSDOM(`<!doctype html><html lang="${lang}"><body data-fc-ws="resilience/emergency-fund-${lang}" data-fc-activity="resilience.emergency-fund.worksheet" data-fc-version="1" data-fc-action="fund-deposit">${body}</body></html>`, { runScripts: 'outside-only', url: 'https://site.test/worksheets/x.html' }).window; w.eval(sdk); return w; };
const q = (w) => JSON.parse(w.localStorage.getItem('fc:queue') || '[]'), ev = (w, n) => q(w).filter((x) => x.e === 'worksheet_' + n);
{ const w = page(); w.FC.step('goal', 2, 10); w.FC.step('goal', 2, 10); w.FC.step('amount', 3, 10);
	ok('FC.step: one event per step per session', ev(w, 'step').length === 2 && ev(w, 'step')[0].d.s === 'goal' && ev(w, 'step')[0].d.n === 10);
	const r1 = w.FC.pick('goalTerm', 'mid', { opts: ['short', 'mid', 'long'] }), r2 = w.FC.pick('goalText', 'buy a car for 900 million', { opts: ['x'] }), r3 = w.FC.pick('amount', '۱۲۰۰۰', { edges: [1000, 5000], labels: ['low', 'mid', 'high'] }), r4 = w.FC.pick('note', 'my free text');
	const f = ev(w, 'field_filled');
	ok('FC.pick: allow-listed choice sent; off-list text, free text => only "filled"; numbers => band', r1 === 'mid' && f[0].d.choice === 'mid' && f[1].d.filled === true && !JSON.stringify(f).includes('car') && f[2].d.band === 'high' && f[3].d.filled === true && !JSON.stringify(f).includes('free text') && !JSON.stringify(f).includes('12000') && r4 === null);
	w.FC.stat('level', 3); w.FC.stat('score', 840, { edges: [300, 600], labels: ['low', 'mid', 'high'] }); w.FC.stat('big', 5e9); w.FC.stat('name', 'x'.repeat(50));
	ok('FC.stat: small ints and bands only (huge number / long text dropped)', ev(w, 'stat').length === 2 && ev(w, 'stat')[0].d.x === 3 && ev(w, 'stat')[0].d.v === 1 && ev(w, 'stat')[1].d.b === 'high');
	w.FC.session.complete({ bands: { months: 'target' } });
	const res = JSON.parse(w.localStorage.getItem('fc:worksheet:resilience/emergency-fund-fa'));
	ok('complete(): stats collected during the session are added to the result', res.done === true && res.stats.level === 3 && res.stats.score === 'high' && res.bands.months === 'target');
	const bar = w.document.getElementById('fc-action-prompt');
	ok('after complete(): "add to My actions" bar links to the preselected template (fa page => /fa/)', bar && bar.querySelector('a').getAttribute('href') === '/fa/actions/?new=fund-deposit');
	ok('FC.action.href follows the page language', page('', 'en').FC.action.href('fund-deposit') === '/en/actions/?new=fund-deposit'); }
{ const w = page(); const t0 = w.Date.now; w.Date.now = () => t0() + 20000; w.FC.step('rule', 7, 10); w.dispatchEvent(new w.Event('pagehide')); w.Date.now = t0;
	const ab = ev(w, 'activity_abandon');
	ok('leaving early records one activity_abandon with the last step (no answers)', ab.length === 1 && ab[0].d.at === 'rule:7' && ab[0].d.sec >= 19 && Object.keys(ab[0].d).every((k) => ['sec', 'at', 'a', 'v', 'sid'].includes(k))); }
{ const w = page(); w.FC.session.complete({}); const t0 = w.Date.now; w.Date.now = () => t0() + 20000; w.dispatchEvent(new w.Event('pagehide')); w.Date.now = t0;
	ok('no abandon after a completed session', ev(w, 'activity_abandon').length === 0); }

// ---- 7. the REAL MyActions.astro script in jsdom on the built page (needs `npm run build`, jsdom, esbuild)
const { build } = await import('esbuild');
for (const lang of ['fa', 'en']) {
	const copy = (k) => cat.copy[k][lang], T0 = cat.templates[0];
	const src = fs.readFileSync('src/components/fc/MyActions.astro', 'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
	fs.writeFileSync('src/components/fc/_actions.test.ts', src);
	const out = await build({ entryPoints: ['src/components/fc/_actions.test.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', define: { 'import.meta.env': '{"PUBLIC_FC_API":"http://api.test"}' } });
	fs.unlinkSync('src/components/fc/_actions.test.ts');
	const html = fs.readFileSync(`dist/${lang}/actions/index.html`, 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
	const dom = new JSDOM(html, { runScripts: 'outside-only', url: `https://x.test/${lang}/actions/?new=${T0.id}` });
	const w = dom.window, d = w.document, calls = [];
	w.fetch = async (u, o) => { calls.push({ u, o }); return { ok: true, status: 200, json: async () => ({ actions: [], checkins: [] }) }; };
	w.eval(out.outputFiles[0].text);
	const stored = (k) => JSON.parse(w.localStorage.getItem('fc:' + k) || '[]'), btn = (re) => [...d.querySelectorAll('button')].find((x) => re.test(x.textContent));
	const p = C.parts(C.todayISO(), lang);
	ok(`${lang}: calendar opens on this month in the page's own calendar (${lang === 'fa' ? 'Jalali' : 'Gregorian'})`, d.querySelector('.fc-act-nav b').textContent === C.monthTitle(p.y, p.m, lang) && d.querySelectorAll('.fc-act-grid .day').length % 7 === 0 && d.querySelector('.fc-act-grid .wd').textContent === C.WEEKDAYS[lang][0]);
	ok(`${lang}: ?new=<template> opens the add form with that template preselected`, d.querySelector('details.fc-act-add').open === true && d.querySelector(`input[name="tpl"][value="${T0.id}"]`).checked === true);
	d.querySelector('input[name="label"]').value = 'my private name';
	d.querySelector('.fc-act-add form').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
	ok(`${lang}: submit stores one device-local action (label kept locally)`, stored('actions').length === 1 && stored('actions')[0].label === 'my private name' && stored('actions')[0].cal === (lang === 'fa' ? 'j' : 'g'));
	ok(`${lang}: due now => one card with 4 answers; calendar shows today's mark`, d.querySelectorAll('.fc-act-due .fc-act-card').length === 1 && d.querySelectorAll('.fc-act-due .fc-act-btns button').length === 4 && d.querySelectorAll('.fc-act-grid .day.today s').length >= 1);
	ok(`${lang}: anonymous with backend: login link, no save button`, !!d.querySelector('.fc-act-acct a[href$="/account/"]') && !btn(new RegExp(copy('saveAcct'))));
	btn(new RegExp('^' + copy('done') + '$')).click();
	ok(`${lang}: answering stores one immutable check-in and the card disappears`, stored('checkins').length === 1 && stored('checkins')[0].answer === 'done' && d.querySelectorAll('.fc-act-due .fc-act-card').length === 0);
	ok(`${lang}: nothing was sent to the server while anonymous`, calls.filter((c) => /\/fc\/(action|checkin)/.test(c.u)).length === 0);
	w.localStorage.setItem('fc:auth', JSON.stringify({ token: 'tok', user: { id: 'u1', email: 'a@b.c', name: 'N' } }));
	w.eval(out.outputFiles[0].text); // reload as a signed-in user
	btn(new RegExp(copy('saveAcct'))).click(); await new Promise((r) => setTimeout(r, 50));
	const sent = calls.filter((c) => /\/fc\/(action|checkin)$/.test(c.u)), body = (c) => JSON.parse(c.o.body);
	ok(`${lang}: "save to my account" posts the action (no label, no title) and then its check-in, with the token`, sent.length === 2 && /\/fc\/action$/.test(sent[0].u) && !/private|title|label/.test(sent[0].o.body) && body(sent[0]).consent_version === 1 && /\/fc\/checkin$/.test(sent[1].u) && sent[0].o.headers.Authorization === 'tok');
	btn(new RegExp('^' + copy('pause') + '$')).click(); await new Promise((r) => setTimeout(r, 20));
	ok(`${lang}: pausing a saved action updates the device and the server status`, stored('actions')[0].status === 'paused' && calls.some((c) => /\/fc\/action\/ac_[a-z0-9]+\/status$/.test(c.u) && JSON.parse(c.o.body).status === 'paused'));
}

// ---- 8. report aggregation (what `npm run report` shows for advanced activities)
{ const id = 'resilience.emergency-fund.worksheet', e = (event, sid, data) => ({ event, data: { a: id, v: 1, sid, ...data } });
	const st = activityStats([e('worksheet_activity_start', 's_1', {}), e('worksheet_activity_start', 's_2', {}), e('worksheet_activity_start', 's_2', {}), e('worksheet_step', 's_1', { s: 'goal' }), e('worksheet_step', 's_1', { s: 'goal' }), e('worksheet_step', 's_2', { s: 'goal' }), e('worksheet_step', 's_2', { s: 'rule' }),
		e('worksheet_field_filled', 's_1', { f: 'term', choice: 'mid' }), e('worksheet_field_filled', 's_2', { f: 'term', choice: 'long' }), e('worksheet_stat', 's_1', { n: 'level', x: 3 }), e('worksheet_activity_complete', 's_1', { sec: 100 }), e('worksheet_activity_abandon', 's_2', { at: 'rule:7' }), e('worksheet_activity_abandon', 's_2', { at: 'rule:7' }), { event: 'page_view', data: {} }])[id];
	ok('report: per-session counts (double events are not double counted)', st.starts === 2 && st.completes === 1 && st.abandons === 1 && st.avgSec === 100 && st.steps.goal === 2 && st.steps.rule === 1 && st.abandonAt['rule:7'] === 1 && st.picks.term.mid === 1 && st.picks.term.long === 1 && st.stats.level['3'] === 1); }

// ---- 9. the documented SPA example really works with the SDK
{ const html = fs.readFileSync('docs/examples/spa-worksheet-example.html', 'utf8'), body = html.replace(/<script src[^>]*><\/script>/, '').replace(/<script>[\s\S]*<\/script>/, '');
	const w = new JSDOM(body, { runScripts: 'outside-only', url: 'https://site.test/worksheets/x.html' }).window; w.eval(sdk); w.eval(html.match(/<script>([\s\S]*)<\/script>/)[1]);
	w.document.getElementById('goal').value = 'buy a flat in Shiraz'; w.go(1); w.document.querySelector('input[value=mid]').checked = true; w.document.getElementById('amt').value = '۳۰۰۰۰۰۰'; w.go(2); w.finish();
	const evs = JSON.parse(w.localStorage.getItem('fc:queue')), res = JSON.parse(w.localStorage.getItem('fc:worksheet:resilience/example-en')), all = JSON.stringify(evs) + JSON.stringify(res);
	ok('example SPA: steps, choice, band and stat recorded; the goal text and the amount never appear anywhere', evs.filter((e) => e.e === 'worksheet_step').length === 3 && /"choice":"mid"/.test(all) && /"band":"large"/.test(all) && res.done === true && res.stats.steps === 3 && res.bands.term === 'mid' && !/Shiraz|3000000|۳۰۰۰۰۰۰/.test(all)); }

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
