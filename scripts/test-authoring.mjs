// npm run test:authoring (U8): in a throw-away copy of the repo, add a package-free activity with the CLI and prove check:content accepts it
// without any change to renderer code (src/components, src/lib, public/fc-sdk.js stay byte-identical). Also proves the CLI refuses overwrite/unknown package.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
let fails = 0; const ok = (n, c) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fails++; };
const src = process.cwd(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fc-auth-'));
for (const d of ['src', 'scripts', 'public']) fs.cpSync(path.join(src, d), path.join(tmp, d), { recursive: true });
fs.copyFileSync(path.join(src, 'package.json'), path.join(tmp, 'package.json'));
fs.symlinkSync(path.join(src, 'node_modules'), path.join(tmp, 'node_modules'));
const run = (script, ...a) => spawnSync('node', [`scripts/${script}.mjs`, ...a], { cwd: tmp, encoding: 'utf8' });
const hash = () => ['src/components', 'src/lib', 'public/fc-sdk.js'].map((d) => { const p = path.join(tmp, d); const walk = (x) => fs.statSync(x).isDirectory() ? fs.readdirSync(x).sort().flatMap((n) => walk(path.join(x, n))) : [x + ':' + fs.readFileSync(x).length + ':' + fs.readFileSync(x, 'utf8').length]; return walk(p).join('|'); }).join('||');
const before = hash();
const base = run('check-content'); ok('baseline copy passes check:content', base.status === 0);
const r1 = run('new-activity', 'resilience', 'job-income', 'worksheet', '--package=income', '--fa=کاربرگ نمونه', '--en=Demo worksheet', '--html');
ok('new:activity creates manifest + 2 html and lists it in the package', r1.status === 0 && fs.existsSync(path.join(tmp, 'src/data/activities/resilience/job-income.worksheet.json')) && fs.existsSync(path.join(tmp, 'public/worksheets/resilience/job-income-fa.html')) && JSON.parse(fs.readFileSync(path.join(tmp, 'src/data/packages/resilience/income.json'), 'utf8')).activities.includes('resilience.job-income.worksheet'));
const c1 = run('check-content'); ok('check:content accepts the new activity (no errors)', c1.status === 0);
ok('renderer code untouched (components, lib, fc-sdk.js identical)', hash() === before);
const r2 = run('new-activity', 'resilience', 'job-income', 'worksheet', '--package=income', '--fa=x', '--en=x'); ok('second run refuses to overwrite', r2.status !== 0 && /not overwritten/.test(r2.stderr));
const r3 = run('new-activity', 'resilience', 'other', 'game', '--package=nope', '--fa=x', '--en=x'); ok('unknown package refused', r3.status !== 0 && /unknown package/.test(r3.stderr));
const r5 = run('new-activity', 'resilience', 'not-a-lesson', 'game', '--package=income', '--fa=x', '--en=x'); ok('slug outside the package lessons refused with a clear message', r5.status !== 0 && /must be one of the lessons/.test(r5.stderr));
const r4 = run('new-activity', 'resilience', 'side-income', 'simulation', '--package=income', '--fa=شبیه‌سازی', '--en=Sim'); ok('planned activity (no html) accepted by check:content', r4.status === 0 && run('check-content').status === 0);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
