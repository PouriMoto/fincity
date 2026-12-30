// D1 checks: competency registry rules + measurement math + coverage of existing packages/asks/quiz/actions.
import fs from 'node:fs';
import path from 'node:path';
import { CompetencySchema, QuizSchema } from '../src/data/schema.mjs';
import { knowledgeLevel, behaviorLevel, attitudeLevel, axisMeans, improved, pushSnap, nextStep } from '../src/lib/competency.mjs';
import { parseAsks, knowledgeAsks } from '../src/lib/askkey.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const C = CompetencySchema.parse(rd('src/data/competency.json')), Q = QuizSchema.parse(rd('src/data/quiz.json'));
ok(C.domains.length <= 9, `domains <= 9 (${C.domains.length})`);
const ids = C.indicators.map((i) => i.id); ok(new Set(ids).size === ids.length, 'indicator ids unique');
for (const d of C.domains) {
	const li = C.indicators.filter((i) => i.domain === d.id);
	ok(li.length >= 3 && li.length <= 5, `${d.id}: 3-5 indicators (${li.length})`);
	ok(new Set(li.map((i) => i.axis + i.id)).size === li.length && ['knowledge', 'attitude', 'behavior'].every((a) => li.some((i) => i.axis === a)), `${d.id}: covers all three axes`);
}
ok(C.indicators.every((i) => C.domains.some((d) => d.id === i.domain)), 'every indicator has a domain');
// measurable: each live indicator has a real source
const lessonOk = (l) => fs.existsSync(path.join('src/content/docs/fa/learn', l + '.mdx'));
for (const i of C.indicators.filter((x) => x.status === 'live')) {
	const k = i.measure.kind; let good = false;
	if (k === 'ask') good = i.measure.lessons?.length && i.measure.lessons.every(lessonOk) && knowledgeAsks(i.measure.lessons).length >= 3;
	if (k === 'baseline') good = rd('src/data/baseline.json').items.some((x) => x.indicator === i.id);
	if (k === 'checkin') good = rd('src/data/actions.json').templates.some((t) => t.indicator === i.id);
	if (k === 'quiz') good = Q.indicator === i.id;
	ok(!!good, `live ${i.id} (${k}) is measurable today`);
}
ok(C.indicators.filter((i) => i.status === 'planned').every((i) => i.measure.kind === 'planned' && i.measure.package), 'planned ones name their package');
// every indicator id used by existing packages is covered
const used = new Set(); for (const f of fs.readdirSync('src/data/packages/resilience')) rd(`src/data/packages/resilience/${f}`).indicators.forEach((x) => used.add(x));
const covered = new Set(C.indicators.flatMap((i) => [i.id, ...i.covers]));
ok([...used].every((x) => covered.has(x)), `all package indicators covered (${[...used].filter((x) => !covered.has(x)).join(',') || 'none missing'})`);
// every existing lesson with asks feeds a knowledge indicator
const feeding = new Set(C.indicators.flatMap((i) => i.measure.lessons ?? []));
for (const f of fs.readdirSync('src/content/docs/fa/learn/resilience')) { const l = 'resilience/' + f.replace('.mdx', ''); if (knowledgeAsks([l]).length) ok(feeding.has(l), `lesson ${l} feeds a knowledge indicator`); }
// parser sanity
ok(parseAsks('<Ask id="a" question="q" options={[\n{ text: \'x\', why: \'1\' },\n{ text: \'y\', correct: true, why: \'2\' },\n]} />')[0]?.correct === 1 && parseAsks('<Ask id="p" type="poll" options={[{ text: \'x\' }]} />').length === 0, 'Ask parser: correct index, polls skipped');
// math
const R = C.rules;
ok(knowledgeLevel([{ chosen: 0, correct: 0 }, { chosen: 1, correct: 1 }], R.knowledge).level === null, 'knowledge: <3 answers -> no level');
ok(knowledgeLevel([0, 1, 2].map((x) => ({ chosen: x, correct: x })), R.knowledge).level === 4, 'knowledge: 100% -> level 4');
ok(knowledgeLevel([{ chosen: 0, correct: 0 }, { chosen: 1, correct: 0 }, { chosen: 1, correct: 0 }], R.knowledge).level === 1, 'knowledge: 33% -> level 1');
ok(behaviorLevel({ done: 4, partial: 0, not_yet: 0, skipped: 5 }, R.behavior).level === 4 && behaviorLevel({ done: 1, partial: 1, not_yet: 0 }, R.behavior).level === null, 'behavior: skipped ignored, needs 3 answers');
ok(attitudeLevel({ indicators: [{ id: 'x', value: 3 }] }, 'x') === 3 && attitudeLevel(null, 'x') === null, 'attitude from baseline snapshot');
const m = axisMeans([{ axis: 'knowledge', level: 4 }, { axis: 'knowledge', level: 2 }, { axis: 'attitude', level: null }, { axis: 'behavior', level: 3, kind: 'quiz' }]);
ok(m.knowledge === 3 && m.attitude === null && m.behavior === null, 'axis mean ignores empty and categorical');
ok(improved({ a: 1, b: 3 }, { a: 2, b: 2, c: 4 }) === 1, 'improved counts rises only (falls not reported)');
const s1 = pushSnap([], { a: 1 }, 1e9); ok(pushSnap(s1, { a: 2 }, 1e9 + 3600e3).length === 1 && pushSnap(s1, { a: 2 }, 1e9 + 86400e3).length === 2, 'visit log: one per ~20h');
ok(nextStep(C.indicators, {})?.status === 'live', 'next step exists when nothing is measured');
// Q1 mapping
ok(C.indicators.some((i) => i.id === Q.indicator && i.measure.kind === 'quiz') && Q.types.map((t) => t.value).join() === '1,2,3,4', 'Q1 types map to money_orientation');
ok(fs.readFileSync('dist/fa/profile/index.html', 'utf8').includes('fc-cmap'), 'profile page has the map');
process.exit(bad ? 1 : 0);
