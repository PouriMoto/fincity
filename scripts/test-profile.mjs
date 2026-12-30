// npm run test:profile (U5): pure baseline logic + schema validator + the REAL Profile.astro script run in jsdom on the built page (needs `npm run build`, jsdom, esbuild).
import fs from 'node:fs';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { loadFromDisk, validateBaseline } from '../src/data/load.mjs';
import { buildSnapshot, appendSnapshot, compare, sanitizeList, toPayload } from '../src/lib/baseline.mjs';
let fails = 0; const ok = (n, c) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fails++; };
const { baseline: B, indicators: I, activities, packages } = loadFromDisk(process.cwd());

// ---- registry + definition
ok('real baseline/registry: no errors', validateBaseline(B, I, activities, packages).errors.length === 0);
const v = (b, i = I) => validateBaseline(b, i, [], []).errors.join('|');
ok('item with unknown indicator rejected', /not in src\/data\/indicators.json/.test(v({ ...B, items: [{ id: 'q_x', indicator: 'nope', text: B.items[0].text }] })));
ok('two items for one indicator rejected', /two items/.test(v({ ...B, items: [B.items[0], { ...B.items[0], id: 'q_y' }] })));
ok('non-self-report indicator rejected', /must have method self_report/.test(v(B, I.map((x) => ({ ...x, method: 'quiz' })))));
ok('scale mismatch rejected', /scale of/.test(v(B, I.map((x) => ({ ...x, scale: { min: 1, max: 5 } })))));
ok('every registry entry has definition + limitations + version in both languages', I.every((i) => i.definition.fa && i.definition.en && i.limitations.fa && i.limitations.en && i.version >= 1));

// ---- pure logic
const ans = { goal: 'build_buffer', income: 'fixed', focus: 'behavior', items: { q_cashflow: 2, q_target: 3, q_follow: 4 } };
const a = buildSnapshot(B, I, ans, 1000).snapshot;
ok('snapshot: 3 separate indicators with source + version, no total', a.indicators.length === 3 && a.indicators.every((x) => x.source === 'baseline' && x.version === 1) && !('score' in a) && !('total' in a));
ok('invalid goal / missing item / out-of-range rejected', buildSnapshot(B, I, { ...ans, goal: 'x' }).error === 'goal' && buildSnapshot(B, I, { ...ans, items: { q_cashflow: 2 } }).error === 'items' && buildSnapshot(B, I, { ...ans, items: { ...ans.items, q_target: 9 } }).error === 'items');
const b = buildSnapshot(B, I, { ...ans, items: { q_cashflow: 4, q_target: 3, q_follow: 1 } }, 2000).snapshot;
const before = JSON.stringify(a), list = appendSnapshot(appendSnapshot([], a), b);
ok('re-assessment appends; the old snapshot is byte-identical', list.length === 2 && JSON.stringify(list[0]) === before);
ok('appending an existing id never replaces it', appendSnapshot(list, { ...a, goal: 'plan_life' })[0].goal === 'build_buffer');
ok('compare: up / same / down', compare(a, b).map((c) => c.status).join() === 'up,same,down');
ok('compare: other assessment or indicator version => limited, not up/down', compare({ ...a, version: 0 }, b).every((c) => c.status === 'limited') && compare({ ...a, indicators: a.indicators.map((x) => ({ ...x, version: 0 })) }, b).every((c) => c.status === 'limited'));
ok('sanitizeList drops garbage', sanitizeList([a, null, { id: 'x' }, 5]).length === 1 && sanitizeList('zzz').length === 0);
const pl = toPayload(a);
ok('payload: categorical only', JSON.stringify(Object.keys(pl).sort()) === '["assessment_id","assessment_version","client_id","completed_at","consent_version","context","indicators","scope"]' && pl.indicators.every((x) => Object.keys(x).sort().join() === 'id,s,t,v,ver'));

// ---- the real component script in jsdom
for (const lang of ['fa', 'en']) {
	const src = fs.readFileSync('src/components/fc/Profile.astro', 'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
	fs.writeFileSync('src/components/fc/_profile.test.ts', src);
	const out = await build({ entryPoints: ['src/components/fc/_profile.test.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', define: { 'import.meta.env': '{"PUBLIC_FC_API":"http://api.test"}' } });
	fs.unlinkSync('src/components/fc/_profile.test.ts');
	const html = fs.readFileSync(`dist/${lang}/profile/index.html`, 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
	const dom = new JSDOM(html, { runScripts: 'outside-only', url: `https://x.test/${lang}/profile/` });
	const w = dom.window, d = w.document; const calls = [];
	w.fetch = async (u, o) => { calls.push({ u, o }); return { ok: true, status: 201, json: async () => ({ assessments: [] }) }; };
	w.eval(out.outputFiles[0].text);
	const root = d.querySelector('.fc-profile');
	const pick = (name, val) => { const r = d.querySelector(`input[name="${name}"][value="${val}"]`); r.checked = true; };
	const submit = () => d.querySelector('form').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
	const stored = () => JSON.parse(w.localStorage.getItem('fc:assessments') || '[]');
	ok(`${lang}: optional baseline form shown first (3 questions + goal)`, d.querySelectorAll('input[name^="q_"]').length === 12 && d.querySelectorAll('input[name="goal"]').length === 5);
	submit(); ok(`${lang}: incomplete form -> message, nothing stored`, stored().length === 0 && d.querySelector('.fc-pf-msg').textContent.length > 0);
	pick('goal', 'build_buffer'); pick('q_cashflow', 2); pick('q_target', 3); pick('q_follow', 4); pick('income', 'fixed'); submit();
	ok(`${lang}: submit stores one snapshot`, stored().length === 1);
	const rows = [...d.querySelectorAll('.fc-pf-ind li')];
	ok(`${lang}: 3 indicators shown separately, each with source/version/limit, no overall score`, rows.length === 3 && rows.every((r) => /1/.test(r.textContent) && r.querySelectorAll('small').length >= 3) && d.querySelector('.fc-pf-note').textContent.length > 20 && !/\b(total|overall score)\b.*\d/i.test(root.textContent));
	const first = JSON.stringify(stored()[0]);
	[...d.querySelectorAll('button')].find((x) => x.classList.contains('ghost')).click(); // re-assess
	pick('goal', 'plan_life'); pick('q_cashflow', 4); pick('q_target', 3); pick('q_follow', 1); submit();
	ok(`${lang}: re-assessment keeps the old record untouched`, stored().length === 2 && JSON.stringify(stored()[0]) === first);
	ok(`${lang}: change vs last time + history list shown`, d.querySelectorAll('.fc-pf-chg').length === 3 && d.querySelectorAll('.fc-pf-hist li').length === 1);
	ok(`${lang}: anonymous with backend sees a sign-up prompt, no account-save button`, !!d.querySelector('a[href$="/account/"]') && ![...d.querySelectorAll('button')].some((x) => /ذخیره در حساب|Save to my account/.test(x.textContent)));
	w.localStorage.setItem('fc:auth', JSON.stringify({ token: 'tok123', user: { id: 'u' } }));
	const s = stored(); s[0].version = 0; w.localStorage.setItem('fc:assessments', JSON.stringify(s));
	root.replaceChildren(); w.eval(out.outputFiles[0].text);
	ok(`${lang}: older assessment version => "comparison limited" warning`, [...d.querySelectorAll('.fc-pf-chg')].every((x) => x.textContent.length > 10) && d.querySelectorAll('.fc-pf-chg').length === 3);
	const save = [...d.querySelectorAll('button')].find((x) => /ذخیره در حساب|Save to my account/.test(x.textContent));
	ok(`${lang}: signed-in user gets an explicit save button`, !!save);
	save.click(); await new Promise((r) => setTimeout(r, 20));
	const post = calls.find((c) => /\/fc\/assessment$/.test(c.u));
	const body = post && JSON.parse(post.o.body);
	ok(`${lang}: explicit save posts only categorical payload with auth`, post && post.o.headers.Authorization === 'tok123' && body.consent_version === 1 && body.indicators.length === 3 && body.context.goal === 'plan_life');
	w.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
