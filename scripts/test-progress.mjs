// npm run test:progress (U7): pure compare/next-step/review logic + nextsteps validator + the REAL Progress.astro script in jsdom on the built page (needs `npm run build`, jsdom, esbuild).
import fs from 'node:fs';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { loadFromDisk, validateNextSteps } from '../src/data/load.mjs';
import { buildSnapshot } from '../src/lib/baseline.mjs';
import { thenNow, reviewInfo, mergeSessions, compareSessions, timeline, nextStep, latestValues } from '../src/lib/progress.mjs';
let fails = 0; const ok = (n, c) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fails++; };
const { baseline: B, indicators: I, activities, nextSteps: N } = loadFromDisk(process.cwd());
const DAY = 86400000;

// ---- data validation
ok('real nextsteps: no errors', validateNextSteps(N, I, activities).errors.length === 0);
const v = (n) => validateNextSteps(n, I, activities).errors.join('|');
ok('unknown indicator rejected', /not in src\/data\/indicators.json/.test(v({ ...N, rules: [{ ...N.rules[2], when: { type: 'indicator_low', indicator: 'nope', max: 2 } }, ...N.rules.slice(-1)] })));
ok('non-live activity rejected', /not a live activity/.test(v({ ...N, rules: [{ ...N.rules[5], when: { type: 'activity_not_done', activity: 'resilience.emergency-fund.simulation' } }, ...N.rules.slice(-1)] })));
ok('external href rejected', /internal path/.test(v({ ...N, rules: [{ ...N.rules[0], href: { fa: 'https://x.test', en: '/en/x/' } }, ...N.rules.slice(-1)] })));
ok('missing fallback rejected', /last rule must be the fallback/.test(v({ ...N, rules: N.rules.slice(0, -1) })));
ok('fallback not last rejected', /fallback must be the last/.test(v({ ...N, rules: [N.rules[N.rules.length - 1], N.rules[0]] })));

// ---- pure logic
const ans = (a, b, c, t) => buildSnapshot(B, I, { goal: 'build_buffer', items: { q_cashflow: a, q_target: b, q_follow: c } }, t).snapshot;
const s1 = ans(2, 3, 4, 1000), s2 = ans(4, 3, 1, 1000 + 40 * DAY);
ok('thenNow needs two snapshots', thenNow([s1]) === null && thenNow([]) === null);
const tn = thenNow([s2, s1]);
ok('thenNow: newest vs previous, one row per indicator, up/same/down, no total', tn.prev.id === s1.id && tn.items.map((x) => x.status).join() === 'up,same,down' && !('score' in tn));
ok('review: none => not due; recent => not due; 30 days => due', !reviewInfo([], 5, 30).due && !reviewInfo([s1], 1000 + 29 * DAY, 30).due && reviewInfo([s1], 1000 + 30 * DAY, 30).due);
const local = { 'resilience.emergency-fund.worksheet': [{ sid: 'a1', v: 1, t: 5000, d: { f: 'low' } }, { sid: 'a2', v: 1, t: 9000, d: { f: 'mid' } }] };
const server = [{ sid: 'a2', activity: 'resilience.emergency-fund.worksheet', version: 1, created: '2026-01-01 10:00:00.000Z', data: { bands: { f: 'high' } } }, { sid: 'z9', activity: 'resilience.behavior.worksheet', version: 1, created: '2026-01-02 10:00:00.000Z', data: { bands: { x: 'mid' } } }];
const ms = mergeSessions(local, server);
ok('mergeSessions: dedupe by sid, device copy wins, newest first', ms.length === 3 && ms.filter((x) => x.sid === 'a2')[0].bands.f === 'mid' && ms[0].at >= ms[1].at);
const cs = compareSessions(ms, 'resilience.emergency-fund.worksheet');
ok('compareSessions: labels changed, no up/down claimed', cs.status === 'ok' && cs.keys[0].same === false && !('up' in cs));
ok('compareSessions: version differs => limited', compareSessions([{ ...ms[1], version: 2 }, ms[2], ms[0]].filter((x) => x.activity === 'resilience.emergency-fund.worksheet'), 'resilience.emergency-fund.worksheet').status === 'limited');
ok('timeline: merged newest first, capped', timeline([s1, s2], ms, 3).length === 3 && timeline([s1, s2], ms, 3)[0].at >= timeline([s1, s2], ms, 3)[1].at);
const base = { hasBaseline: true, review: { due: false }, latest: latestValues([s2]), doneActivities: ['resilience.emergency-fund.worksheet'], actionDue: false };
const id = (c) => nextStep(N.rules, c).id;
ok('rule order: action due first', id({ ...base, actionDue: true, hasBaseline: false }) === 'action-due');
ok('rule: no baseline -> start', id({ ...base, hasBaseline: false }) === 'start-baseline');
ok('rule: low indicator -> its lesson', id({ ...base, latest: { cashflow_mapping: 2, emergency_target_defined: 4, financial_habit_followthrough: 4 } }) === 'low-cashflow' && id({ ...base, latest: { cashflow_mapping: 4, emergency_target_defined: 1 } }) === 'low-emergency');
ok('rule: worksheet not done / review due / fallback', id({ ...base, latest: {}, doneActivities: [] }) === 'try-emergency-worksheet' && id({ ...base, latest: {}, review: { due: true } }) === 'review-due' && id({ ...base, latest: {} }) === 'fallback');

// ---- the real component in jsdom
for (const lang of ['fa', 'en']) {
	const src = fs.readFileSync('src/components/fc/Progress.astro', 'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
	fs.writeFileSync('src/components/fc/_progress.test.ts', src);
	const out = await build({ entryPoints: ['src/components/fc/_progress.test.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', define: { 'import.meta.env': '{"PUBLIC_FC_API":""}' } });
	fs.unlinkSync('src/components/fc/_progress.test.ts');
	const html = fs.readFileSync(`dist/${lang}/progress/index.html`, 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
	const dom = new JSDOM(html, { runScripts: 'outside-only', url: `https://x.test/${lang}/progress/` });
	const w = dom.window, d = w.document, root = d.querySelector('.fc-progress');
	w.eval(out.outputFiles[0].text);
	ok(`${lang}: empty device -> start-baseline step, comparison hint, empty timeline`, /\/profile\//.test(root.querySelector('a.fc-btn').href) && d.querySelectorAll('.fc-pg-box').length >= 4);
	w.localStorage.setItem('fc:assessments', JSON.stringify([s1, s2]));
	w.localStorage.setItem('fc:sessions:resilience.emergency-fund.worksheet', JSON.stringify(local['resilience.emergency-fund.worksheet']));
	root.replaceChildren(); w.eval(out.outputFiles[0].text);
	ok(`${lang}: two snapshots -> 3 indicator rows with limitation text, no overall score`, root.querySelectorAll('.fc-pg-box ul')[0].querySelectorAll('li').length === 3 && root.querySelectorAll('small').length >= 3 && !/(score|total)\s*[:=]\s*\d/i.test(root.textContent));
	ok(`${lang}: device data untouched by viewing`, JSON.parse(w.localStorage.getItem('fc:assessments')).length === 2 && JSON.stringify(JSON.parse(w.localStorage.getItem('fc:assessments'))[0]) === JSON.stringify(s1));
	ok(`${lang}: review due (snapshot > 30 days old) shows start-review link`, [...root.querySelectorAll('a.fc-btn')].some((a) => /\/profile\//.test(a.href)));
	w.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
