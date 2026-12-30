// npm run test:activity : U3 tests. (1) manifest validator, (2) Game bridge rejects forged postMessage, (3) fc-sdk.js: legacy worksheets unchanged + activity adapter.
// Needs jsdom (npm i --no-save jsdom), like test:courseui. Part 1+2 are pure.
import fs from 'node:fs';
import { loadFromDisk, assembleActivities, validateActivities } from '../src/data/load.mjs';
import { acceptMessage, safe } from '../src/lib/bridge.mjs';

let fails = 0;
const expect = (name, cond) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}`); if (!cond) fails++; };
const root = process.cwd();
const { courses, packages, activities } = loadFromDisk(root);
const readText = (rel) => (fs.existsSync('public' + rel) ? fs.readFileSync('public' + rel, 'utf8') : null);

// ---------- 1. validator
const real = validateActivities(packages, activities, { readText });
expect('real manifests: no errors', real.errors.length === 0);
expect('real data: 13 live worksheets + 2 live games (G1 sample) + planned simulation', activities.filter((a) => a.status === 'live').map((a) => a.slug).sort().join() === 'behavior,behavior,budget-basics,budget-review,cashflow,emergency-fund,emergency-fund,income-shock,insurance,irregular-income,periodic-costs,reduce-expenses,resilience-system,save-wisely,tracking-30-days' && activities.some((a) => a.id === 'resilience.emergency-fund.simulation' && a.status === 'planned'));
const ws = activities.find((a) => a.id === 'resilience.emergency-fund.worksheet');
const run = (a, rt = readText, pk = packages) => validateActivities(pk, [{ ...ws, ...a }], { readText: rt }).errors;
const has = (errs, re) => errs.some((e) => re.test(e));
expect('validator: duplicate <body> / {{REF}} rejected', has(run({}, (r) => readText(r).replace('<body ', '<body data-fc-ws="{{REF}}"><body ')), /duplicate <body>/));
expect('unlisted activity rejected', has(validateActivities(packages, [{ ...ws, id: 'resilience.debt.game' }], { readText }).errors, /not listed/));
expect('measure outside package indicators', has(run({ measures: ['nope_x'] }), /not an indicator/));
expect('live without entry', has(run({ entry: undefined }), /needs "entry"/));
expect('planned with entry', has(run({ status: 'planned' }), /must not have "entry"/));
expect('missing entry file', has(run({}, () => null), /entry file missing/));
expect('body without data-fc-activity', has(run({}, (r) => readText(r).replace(/data-fc-activity="[^"]*"/, '')), /needs data-fc-activity/));
expect('version mismatch with HTML', has(run({ version: 2 }), /data-fc-version must be "2"/));
expect('declared band field must exist', has(run({ bands: ['ghost'] }), /band field "ghost"/));
const bad = (name, raw, re) => { let m = ''; try { assembleActivities(courses, { [name]: raw }); } catch (e) { m = e.message; } expect(`schema: ${re}`, re.test(m)); };
const okRaw = { version: 1, type: 'worksheet', status: 'live', title: { fa: 'ف', en: 'E' }, completion: 'all_required_fields' };
bad('activities/resilience/debt.worksheet.json', { ...okRaw, extra: 1 }, /Unrecognized key/);
bad('activities/resilience/debt.game.json', okRaw, /file name says "game"/);
bad('activities/nopath/debt.worksheet.json', okRaw, /unknown path/);
bad('activities/resilience/emergency-fund-with-very-long-name-x.worksheet.json', okRaw, /max 40/);
bad('activities/resilience/debt.json', okRaw, /wrong place/);

// ---------- 2. bridge: forged / malformed postMessage is dropped
const frame = {}, other = {};
const ev = (o) => ({ source: frame, origin: 'null', data: { fc: 1, type: 'track', name: 'x', ...o } });
const acc = (e, origin = 'null') => acceptMessage(e, { frameWindow: frame, origin });
expect('bridge: valid track accepted', acc(ev({}))?.type === 'track');
expect('bridge: foreign window (source) rejected', acc({ ...ev({}), source: other }) === null);
expect('bridge: right frame, wrong origin rejected', acc({ ...ev({}), origin: 'https://evil.test' }) === null);
expect('bridge: sandboxed frame claiming site origin rejected', acc({ ...ev({}), origin: 'https://site.test' }) === null);
expect('bridge: trusted frame needs the site origin', acc({ ...ev({}), origin: 'https://site.test' }, 'https://site.test') !== null && acc(ev({}), 'https://site.test') === null);
expect('bridge: no frame yet', acceptMessage(ev({}), { frameWindow: null, origin: 'null' }) === null);
expect('bridge: missing fc:1 rejected', acc({ ...ev({}), data: { type: 'track', name: 'x' } }) === null);
expect('bridge: unknown type rejected', acc(ev({ type: 'eval' })) === null && acc(ev({ type: 'complete' })) === null);
expect('bridge: array / string / null payload rejected', acc({ ...ev({}), data: [1] }) === null && acc({ ...ev({}), data: 'x' }) === null && acc({ ...ev({}), data: null }) === null);
expect('bridge: oversized message rejected', acc(ev({ data: { a: 'x'.repeat(7000) } })) === null);
expect('bridge: track without a name rejected', acc(ev({ name: '' })) === null && acc(ev({ name: 5 })) === null);
expect('bridge: save/load need id + key', acc(ev({ type: 'save', key: 'k' })) === null && acc(ev({ type: 'load', id: 1 })) === null && acc(ev({ type: 'load', id: 1, key: 'k' }))?.id === 1);
expect('bridge: absurd id / key rejected', acc(ev({ type: 'load', id: -3, key: 'k' })) === null && acc(ev({ type: 'save', id: 1, key: 'k'.repeat(81) })) === null);
const s = safe(JSON.parse('{"ok":5,"raw":123456,"txt":"' + 'y'.repeat(41) + '","__proto__":{"x":1},"nest":{"a":{"b":1}}}'));
expect('safe(): drops raw numbers, long text, proto keys, deep nesting', s.ok === 5 && !('raw' in s) && !('txt' in s) && !Object.prototype.hasOwnProperty.call(s, '__proto__') && Object.keys(s.nest).length === 0);
expect('Game.astro really uses the bridge check', /acceptMessage\(e,/.test(fs.readFileSync('src/components/fc/Game.astro', 'utf8')));

// ---------- 3. SDK (jsdom)
let JSDOM; try { ({ JSDOM } = await import('jsdom')); } catch { console.log('FAIL jsdom missing: npm i --no-save jsdom'); process.exit(1); }
const sdk = fs.readFileSync('public/fc-sdk.js', 'utf8');
function page(html, { parent } = {}) {
	const dom = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, ''), { runScripts: 'outside-only', url: 'https://site.test/worksheets/x.html' });
	const w = dom.window;
	if (parent) Object.defineProperty(w, 'parent', { value: parent });
	w.eval(sdk);
	return w;
}
const blur = (w, el, v) => { el.value = v; el.dispatchEvent(new w.Event('blur')); };
const queue = (w) => JSON.parse(w.localStorage.getItem('fc:queue') || '[]');
const names = (w) => queue(w).map((q) => q.e);
const stored = (w, k) => JSON.parse(w.localStorage.getItem('fc:' + k) || 'null');

// 3a. legacy worksheet (no data-fc-activity): same events and the same result shape as before U3
{
	const w = page('<body data-fc-ws="resilience/legacy-fa"><input data-fc="m" data-fc-band="1,3" data-fc-labels="a,b,c"><input data-fc="n" data-fc-optional></body>');
	expect('legacy: FC.session exists but no session auto-starts', typeof w.FC.session.start === 'function' && w.FC.session.get() === null);
	blur(w, w.document.querySelector('[data-fc="m"]'), '2');
	const r = stored(w, 'worksheet:resilience/legacy-fa');
	expect('legacy: result {done,filled,total,bands} only', r && r.done === true && r.filled === 1 && r.total === 2 && r.bands.m === 'b' && !('sid' in r) && !('v' in r));
	expect('legacy: same events, no activity_* events', names(w).join() === 'worksheet_open,worksheet_field_filled,worksheet_complete');
}
// 3b. real emergency-fund worksheet (activity v1)
for (const lang of ['fa', 'en']) {
	const html = fs.readFileSync(`public/worksheets/resilience/emergency-fund-${lang}.html`, 'utf8');
	const w = page(html);
	const ses = w.FC.session.get();
	expect(`ef-${lang}: session auto-started from <body data-fc-activity>`, ses && ses.activity === 'resilience.emergency-fund.worksheet' && ses.version === 1 && /^s_[a-z0-9]{1,14}$/.test(ses.sid));
	blur(w, w.document.querySelector('[data-fc="e1"]'), '9876543');
	blur(w, w.document.querySelector('[data-fc="months"]'), '4');
	blur(w, w.document.querySelector('[data-fc="place"]'), 'secret bank name');
	blur(w, w.document.querySelector('[data-fc="deposit"]'), '1500000');
	const ev = queue(w), n = names(w);
	expect(`ef-${lang}: events start/complete present once`, n.filter((x) => x === 'worksheet_activity_start').length === 1 && n.filter((x) => x === 'worksheet_activity_complete').length === 1 && n.includes('worksheet_complete'));
	const r = stored(w, `worksheet:resilience/emergency-fund-${lang}`);
	expect(`ef-${lang}: result keeps legacy fields + v + sid, band not raw`, r && r.done === true && r.v === 1 && r.sid === ses.sid && r.bands.months === 'target' && r.filled === 3);
	const blob = JSON.stringify(ev) + JSON.stringify(r);
	expect(`ef-${lang}: no raw value leaves the device`, !/9876543|secret bank|1500000/.test(blob));
	expect(`ef-${lang}: events carry activity id + sid`, ev.filter((q) => q.e === 'worksheet_activity_complete').every((q) => q.d.a === 'resilience.emergency-fund.worksheet' && q.d.sid === ses.sid && q.d.v === 1));
	expect(`ef-${lang}: local history has the finished session (bands only)`, w.FC.session.history('resilience.emergency-fund.worksheet').length === 1);
	blur(w, w.document.querySelector('[data-fc="months"]'), '6');
	expect(`ef-${lang}: editing after completion does not start/complete a second session`, names(w).filter((x) => x === 'worksheet_activity_complete').length === 1);
}
// 3c. session API
{
	const w = page('<body></body>');
	expect('api: bad activity id returns null (no throw)', w.FC.session.start({ activity: 'nope' }) === null && w.FC.session.start({ activity: 'a.b.quiz' }) === null);
	expect('api: id longer than 40 chars rejected', w.FC.session.start({ activity: 'resilience.' + 'x'.repeat(30) + '.game' }) === null);
	const a = w.FC.session.start({ activity: 'resilience.emergency-fund.simulation', version: 2 });
	expect('api: start is idempotent while running', w.FC.session.start({ activity: 'resilience.emergency-fund.simulation' }).sid === a.sid);
	w.FC.event('month', { m: 3, raw: 123456 });
	const e = queue(w).find((q) => q.e === 'game_month');
	expect('api: FC.event adds a/v/sid, prefixes game_, cleans raw numbers', e && e.d.m === 3 && e.d.a === 'resilience.emergency-fund.simulation' && e.d.v === 2 && !('raw' in e.d));
	await w.FC.state.set('best', 7); expect('api: FC.state round-trips (scoped)', (await w.FC.state.get('best')) === 7 && stored(w, 'sdk:act:resilience.emergency-fund.simulation:best') === 7);
	await w.FC.session.complete({ bands: { score: 'high' }, flags: { ok: true }, money: 99999 });
	await w.FC.session.complete({ bands: { score: 'low' } });
	const r = stored(w, 'game:resilience/emergency-fund');
	expect('api: simulation completes as kind game, once, raw dropped', r && r.done && r.v === 2 && r.bands.score === 'high' && !('money' in r) && names(w).filter((x) => x === 'game_activity_complete').length === 1);
	w.FC.session.start({ activity: 'resilience.emergency-fund.simulation' });
	expect('api: a new run after completion gets a NEW session id', w.FC.session.get().sid !== a.sid);
	w.FC.session.fail('boom'); expect('api: fail emits game_activity_fail', names(w).includes('game_activity_fail'));
}
// 3d. framed (iframe) mode: everything goes to the parent, nothing to storage
{
	const sent = []; const parent = { postMessage: (m) => sent.push(m) };
	const w = page('<body></body>', { parent });
	w.FC.session.start({ activity: 'resilience.emergency-fund.simulation', version: 1, ref: 'resilience/emergency-fund' });
	await Promise.race([w.FC.session.complete({ bands: { s: 'mid' } }), new Promise((r) => setTimeout(r, 50))]);
	const t = sent.filter((m) => m.type === 'track').map((m) => m.name);
	const rs = sent.find((m) => m.type === 'result');
	expect('framed: start/complete go to parent as legacy track + result messages', t.join() === 'game_activity_start,game_activity_complete' && rs.kind === 'game' && rs.ref === 'resilience/emergency-fund' && rs.data.bands.s === 'mid' && sent.every((m) => m.fc === 1));
	expect('framed: nothing written to the site storage', !w.localStorage.getItem('fc:queue'));
	w.FC.state.set('k', 1); expect('framed: state key is short and un-namespaced (parent namespaces)', sent.at(-1).type === 'save' && sent.at(-1).key === 's:k');
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
