// npm run test:packages : negative + positive tests of the package layer (pure functions, no build).
import { loadFromDisk, assemblePackages, validatePackages } from '../src/data/load.mjs';
const { courses, packages } = loadFromDisk(process.cwd());
const ok = { anchorsOf: () => ['a1'], worksheetExists: () => true };
const base = { order: 10, title: { fa: 'ف', en: 'E' }, lessons: ['budgeting'], parts: [{ id: 'p1', lesson: 'budgeting', title: { fa: 'ف', en: 'E' }, anchor: { fa: 'a1', en: 'a1' } }], activities: ['resilience.budgeting.worksheet'], indicators: [] };
const run = (pk, ctx = ok, extra = []) => validatePackages(courses, [{ id: 'x', path: 'resilience', status: 'active', ...pk }, ...extra], ctx);
let fails = 0;
const expect = (name, cond) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}`); if (!cond) fails++; };
const has = (r, re) => r.errors.some((e) => re.test(e));

expect('valid package: only "no package" errors for other resilience lessons', !run(base).errors.some((e) => /does not exist|anchor|worksheet|duplicate|already/.test(e)));
expect('unknown lesson', has(run({ ...base, lessons: ['nope'], parts: [], activities: [] }), /does not exist/));
expect('lesson in two packages', has(run(base, ok, [{ id: 'y', path: 'resilience', status: 'active', ...base, order: 20 }]), /already in package/));
expect('bad anchor', has(run(base, { ...ok, anchorsOf: () => ['zzz'] }), /is not a heading/));
expect('part lesson outside package', has(run({ ...base, parts: [{ ...base.parts[0], lesson: 'debt' }] }), /not in the package/));
expect('activity for foreign lesson', has(run({ ...base, activities: ['resilience.debt.worksheet'] }), /not in this package/));
expect('missing worksheet file', has(run(base, { ...ok, worksheetExists: () => false }), /worksheet file missing/));
expect('simulation is only a warning', run({ ...base, activities: ['resilience.budgeting.simulation'] }).warns.some((w) => /not built yet/.test(w)));
let threw = false; try { assemblePackages(courses, { 'packages/resilience/z.json': { ...base, extra: 1 } }); } catch { threw = true; }
expect('unknown key rejected by zod (strict)', threw);
threw = false; try { assemblePackages(courses, { 'packages/resilience/a.json': base, 'packages/resilience/b.json': base }); } catch { threw = true; }
expect('same order rejected', threw);
expect('real data: 8 packages, every resilience lesson owned', packages.length === 8 && !validatePackages(courses, packages, { anchorsOf: () => null, worksheetExists: () => true }).errors.some((e) => /is in no package/.test(e)));
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
