// npm run verify: runs build + every check/test and writes VERIFY_REPORT.txt (send that one file back). No secrets are read or written.
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
const sh = process.platform === 'win32';
const run = (args) => spawnSync('npm', args, { encoding: 'utf8', shell: sh });
const steps = ['run build', 'run check:content', 'run check:lessons', 'run test:packages', 'run test:courseui', 'run test:uipolish', 'run test:activity', 'run test:profile', 'run test:actions', 'run test:h1', 'run test:progress', 'run test:authoring', 'run test:l1', 'run test:w1', 'run test:q1', 'run test:d1', 'run test:cmap', 'run premium:extract', 'run test:b1', 'run check:games', 'run test:game', 'run test:p1', 'run test:plans', 'run test:studio-server', 'run test:studio'];
const lines = [`Finance City verify ${new Date().toISOString()}`, `node ${process.version} | ${os.platform()} ${os.release()}`, ''];
let bad = 0;
for (const s of steps) {
	const r = run(s.split(' '));
	const out = (r.stdout || '') + (r.stderr || '');
	const ok = r.status === 0; if (!ok) bad++;
	lines.push(`${ok ? 'PASS' : 'FAIL'}  npm ${s}`);
	if (!ok) lines.push(...out.split('\n').filter((l) => /FAIL|ERROR|Error|error/.test(l)).slice(0, 12).map((l) => '      ' + l.slice(0, 200)));
	if (s === 'run check:content') lines.push('      warnings: ' + (out.match(/warn:/g) || []).length);
}
const pages = fs.existsSync('dist') ? fs.readdirSync('dist/fa').filter((d) => fs.existsSync(`dist/fa/${d}/index.html`)) : [];
lines.push('', `built fa pages: ${pages.join(', ')}`, '', bad ? `${bad} step(s) FAILED` : 'ALL PASSED');
fs.writeFileSync('VERIFY_REPORT.txt', lines.join('\n') + '\n');
console.log(lines.join('\n')); process.exit(bad ? 1 : 0);
