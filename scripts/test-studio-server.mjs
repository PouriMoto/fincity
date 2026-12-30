// S1: Studio API tests against a temp git repo (auth, rate limit, token expiry, allow-list, commit/rollback, build job).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createStudioServer, validWritePath, validReadPath, makeToken, readToken } from '../server/studio-api.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'fcs-')); const g = (...a) => execFileSync('git', a, { cwd: repo }).toString();
g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't');
const put = (p, c) => { fs.mkdirSync(path.dirname(path.join(repo, p)), { recursive: true }); fs.writeFileSync(path.join(repo, p), c); };
put('src/content/docs/fa/learn/a/x.mdx', 'old'); put('src/data/courses.json', '{}'); put('backend/secret.txt', 'S'); put('package.json', '{}'); put('scripts/t.mjs', 'x');
g('add', '-A'); g('commit', '-qm', 'init');
let clock = 1e12; const SECRET = 'x'.repeat(40);
const mk = (extra = {}) => createStudioServer({ repo, secret: SECRET, verify: async (e, p) => e === 'admin@x.ir' && p === 'pw', buildCmd: 'echo built > built.txt', now: () => clock, ...extra });
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
const call = async (port, m, p, body, tok) => { const r = await fetch(`http://127.0.0.1:${port}/studio-api${p}`, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const wait = async (f, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f()) return true; await new Promise((r) => setTimeout(r, 40)); } return false; };

// pure rules
ok(validWritePath('src/content/docs/fa/learn/a/x.mdx') && validWritePath('src/data/courses.json') && validWritePath('public/games/resilience/behavior/index.html'), 'allow: lessons, data, games');
for (const p of ['../x.mdx', '/etc/passwd', 'src/content/docs/fa/../../../package.json', 'package.json', 'scripts/t.mjs', 'backend/secret.txt', '.git/config', 'src/lib/x.mjs', 'public/fc-sdk.js', 'public/studio/app.js', 'src/components/Footer.astro', 'src/content/docs/fa/x.mdx\0.png', 'src\\data\\x.json', '.github/workflows/deploy.yml'])
	ok(!validWritePath(p), `deny write: ${p.replace('\0', '\\0')}`);
ok(validReadPath('src/data/courses.json') && !validReadPath('backend/secret.txt') && !validReadPath('.git/config') && !validReadPath('src/../.env'), 'read rules');
ok(readToken(SECRET, makeToken(SECRET, 'a', 5), 4)?.sub === 'a' && !readToken(SECRET, makeToken(SECRET, 'a', 5), 6) && !readToken(SECRET, makeToken(SECRET, 'a', 5).slice(0, -2) + 'xx', 4) && !readToken('y'.repeat(40), makeToken(SECRET, 'a', 5), 4), 'token: valid / expired / tampered / wrong key');
ok((() => { try { createStudioServer({ repo, secret: 'short', verify: async () => true }); return false; } catch { return true; } })(), 'refuses a short secret');

const s = mk(); const port = await listen(s);
ok((await call(port, 'GET', '/tree')).s === 401, 'no token -> 401');
ok((await call(port, 'POST', '/login', { email: 'admin@x.ir', password: 'bad' })).s === 401, 'wrong password -> 401');
const L = await call(port, 'POST', '/login', { email: 'admin@x.ir', password: 'pw' }); ok(L.s === 200 && L.j.token, 'login ok'); const T = L.j.token;
const tree = await call(port, 'GET', '/tree', null, T); const paths = tree.j.tree.map((x) => x.path);
ok(paths.includes('src/data/courses.json') && !paths.includes('backend/secret.txt') && !paths.includes('scripts/t.mjs'), 'tree lists readable files only');
ok((await call(port, 'GET', '/blob?path=src/data/courses.json', null, T)).j.content === Buffer.from('{}').toString('base64'), 'blob reads file (base64)');
ok((await call(port, 'GET', '/blob?path=backend/secret.txt', null, T)).s === 403, 'blob refuses non-readable path');
// commits
const before = g('rev-list', '--count', 'HEAD').trim();
const c1 = await call(port, 'POST', '/commit', { message: 'studio: lesson', files: [{ path: 'src/content/docs/fa/learn/a/x.mdx', content: 'new body' }, { path: 'public/images/lessons/a.png', b64: Buffer.from([137, 80, 78, 71]).toString('base64') }] }, T);
ok(c1.s === 200 && c1.j.sha && g('rev-list', '--count', 'HEAD').trim() === String(+before + 1), 'commit creates one git commit');
ok(fs.readFileSync(path.join(repo, 'src/content/docs/fa/learn/a/x.mdx'), 'utf8') === 'new body' && fs.readFileSync(path.join(repo, 'public/images/lessons/a.png')).equals(Buffer.from([137, 80, 78, 71])), 'text and binary files written exactly');
ok(g('log', '-1', '--format=%an').trim() === 'Finance City Studio', 'author is the Studio');
ok(await wait(() => fs.existsSync(path.join(repo, 'built.txt'))), 'build job ran after commit');
ok(await wait(async () => (await call(port, 'GET', '/build', null, T)).j.state === 'ok'), 'build status reaches ok');
const same = await call(port, 'POST', '/commit', { files: [{ path: 'src/content/docs/fa/learn/a/x.mdx', content: 'new body' }] }, T); ok(same.j.unchanged === true, 'identical content -> no empty commit');
const head = g('rev-parse', 'HEAD');
for (const f of [{ path: 'package.json', content: 'x' }, { path: '../evil.mdx', content: 'x' }, { path: 'src/data/x.json' }, { path: 'public/images/x.svg', content: '<svg><script>1</script></svg>' }]) ok((await call(port, 'POST', '/commit', { files: [{ path: 'src/data/ok.json', content: '{}' }, f] }, T)).s >= 400, `refused (nothing written): ${f.path}`);
ok(g('rev-parse', 'HEAD') === head && !fs.existsSync(path.join(repo, 'src/data/ok.json')) && g('status', '--porcelain').replace(/\?\? built.txt\n?/, '').trim() === '', 'refused commit leaves repo untouched (atomic)');
ok((await call(port, 'POST', '/commit', { files: Array.from({ length: 51 }, (_, i) => ({ path: `src/data/f${i}.json`, content: '{}' })) }, T)).s === 400, 'more than 50 files refused');
const del = await call(port, 'POST', '/commit', { message: 'rm', files: [{ path: 'src/data/courses.json', delete: true }] }, T); ok(del.s === 200 && !fs.existsSync(path.join(repo, 'src/data/courses.json')), 'delete works (allowed path)');
// build in progress blocks commits
const slow = mk({ buildCmd: 'sleep 1' }); const p2 = await listen(slow); const T2 = (await call(p2, 'POST', '/login', { email: 'admin@x.ir', password: 'pw' })).j.token;
await call(p2, 'POST', '/commit', { files: [{ path: 'src/data/slow.json', content: '{"a":1}' }] }, T2);
ok((await call(p2, 'POST', '/commit', { files: [{ path: 'src/data/slow2.json', content: '{}' }] }, T2)).s === 409, 'commit during a running build -> 409');
ok(await wait(async () => (await call(p2, 'GET', '/build', null, T2)).j.state === 'ok', 5000), 'slow build finishes');
const fail = mk({ buildCmd: 'exit 3' }); const p3 = await listen(fail); const T3 = (await call(p3, 'POST', '/login', { email: 'admin@x.ir', password: 'pw' })).j.token;
await call(p3, 'POST', '/build', null, T3); ok(await wait(async () => (await call(p3, 'GET', '/build', null, T3)).j.exit === 3), 'failed build reports exit code');
// rate limit + expiry
let last; for (let i = 0; i < 6; i++) last = await call(port, 'POST', '/login', { email: 'brute@x.ir', password: 'no' }); ok(last.s === 429, '6th failed login -> 429');
clock += 9 * 3600e3; ok((await call(port, 'GET', '/me', null, T)).s === 401, 'token expires after 8 h');
for (const x of [s, slow, fail]) x.close(); fs.rmSync(repo, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
