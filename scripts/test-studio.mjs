// npm run test:studio — checks that the Studio's in-browser rules agree with the real build tooling.
// 1) benchmark parity: public/studio/rules.js must score every lesson exactly like scripts/lesson-check.mjs
// 2) validators: every existing data file must pass the Studio validators (and a broken copy must fail)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { loadFromDisk } from '../src/data/load.mjs';

const root = process.cwd();
const ctx = {}; vm.runInNewContext(fs.readFileSync(path.join(root, 'public/studio/rules.js'), 'utf8'), { self: ctx, URL });
const R = ctx.FCRules;
const { courses } = loadFromDisk(root);
let bad = 0; const fail = (m) => { bad++; console.log('FAIL', m); };

// reference output of the real script
let ref = '';
try { ref = execFileSync('node', ['scripts/lesson-check.mjs', '--min=0'], { encoding: 'utf8' }); } catch (e) { ref = e.stdout || ''; }
const refRows = Object.fromEntries(ref.split('\n').map((l) => l.match(/^(\S+\/\S+)\s+(\d+)\s+(\d+)\s+(\d+)\/(\d+|-)/)).filter(Boolean).map((m) => [m[1], { tf: +m[2], te: +m[3], wf: +m[4], we: m[5] === '-' ? null : +m[5] }]));
let n = 0;
for (const f of Object.keys(refRows)) {
	const [, pid, slug] = f.split('/');
	const topic = courses.paths.find((p) => p.id === pid)?.topics.find((t) => t.slug === slug);
	const rd = (l) => { const p = path.join(root, 'src/content/docs', l, `${f}.mdx`); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''; };
	const r = R.scoreLesson(rd('fa'), rd('en'), topic);
	const x = refRows[f]; n++;
	if (r.tf !== x.tf || r.te !== x.te || r.fa.wc !== x.wf || (x.we !== null && r.en.wc !== x.we)) fail(`${f}: studio ${r.tf}/${r.te} (${r.fa.wc}/${r.en?.wc}) vs script ${x.tf}/${x.te} (${x.wf}/${x.we})`);
}
console.log(`benchmark parity: ${n} lessons compared`);

// validators on real data
const rd = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const files = ['courses', 'site', 'ui', 'glossary', 'images', 'home'].map((k) => `src/data/${k}.json`);
for (const f of files) { const errs = R.validate(R.kindOf(f), rd(f)); if (errs.length) fail(`${f}: ${errs.slice(0, 3).map((e) => `${e.path} ${e.msg}`).join('; ')}`); }
// U8: package + activity manifests validate in the studio exactly like the build (and bad ones are caught)
let np = 0;
for (const [dir, kind] of [['packages', 'package'], ['activities', 'activity']]) { const dd = path.join(root, 'src/data', dir); for (const pid of fs.readdirSync(dd)) for (const fn of fs.readdirSync(path.join(dd, pid))) { const f = `src/data/${dir}/${pid}/${fn}`; np++; if (R.kindOf(f) !== kind) fail(`${f}: kindOf`); const errs = R.validate(kind, rd(f)); if (errs.length) fail(`${f}: ${errs.slice(0, 3).map((e) => `${e.path} ${e.msg}`).join('; ')}`); } }
const okAct = { version: 1, type: 'worksheet', status: 'planned', title: { fa: 'ا', en: 'a' }, completion: 'user_submitted' };
for (const [kind, d, name] of [['activity', { ...okAct, status: 'live' }, 'live without entry'], ['activity', { ...okAct, type: 'quiz' }, 'bad type'], ['activity', { ...okAct, extra: 1 }, 'unknown key'], ['package', { order: 1, title: { fa: 'ا', en: 'a' }, lessons: [] }, 'package without lessons'], ['package', { order: 1, title: { fa: 'ا', en: 'a' }, lessons: ['a'], parts: [{ id: 'p', lesson: 'b', title: { fa: 'ا', en: 'a' }, anchor: { fa: 'x', en: 'x' } }] }, 'part lesson not in package'], ['package', { order: 1, title: { fa: 'ا', en: 'a' }, lessons: ['a'], activities: ['bad id'] }, 'bad activity id']]) if (!R.validate(kind, d).length) fail(`negative test not caught: ${name}`);
if (R.validate('activity', okAct).length) fail('valid minimal activity rejected');
console.log(`manifests: ${np} package/activity files validated in the studio`);
const ld = path.join(root, 'src/data/lessons'); let nl = 0;
for (const pid of fs.readdirSync(ld)) for (const fn of fs.readdirSync(path.join(ld, pid))) { const f = `src/data/lessons/${pid}/${fn}`; const errs = R.validate(R.kindOf(f), rd(f)); nl++; if (errs.length) fail(`${f}: ${errs.slice(0, 3).map((e) => `${e.path} ${e.msg}`).join('; ')}`); }
console.log(`validators: ${files.length} data files + ${nl} lesson files checked`);
// negative tests
const les = rd('src/data/lessons/resilience/behavior.json');
const neg = [[{ ...les, minuts: 3 }, 'unknown key'], [{ ...les, level: 'expert' }, 'bad enum'], [{ ...les, title: { fa: 'x' } }, 'missing en'], [{ ...les, concepts: 'a' }, 'not array']];
for (const [d, name] of neg) if (!R.validate('lesson', d).length) fail(`negative test not caught: ${name}`);
if (R.extractFence('```mdx\n---\na: 1\n---\n```') !== '---\na: 1\n---') fail('extractFence');
console.log(bad ? `${bad} problem(s)` : 'studio rules OK'); process.exit(bad ? 1 : 0);
