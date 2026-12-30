// B1/fc_plans: pure checks of the code rules in backend/pb_hooks/lib.js (the routes themselves are covered by scripts/e2e-plans.mjs against a real PocketBase).
import fs from 'node:fs';
const L = (() => { const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync('backend/pb_hooks/lib.js', 'utf8'))(m, m.exports); return m.exports; })(); // lib.js is CommonJS for PocketBase; the package is ESM
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const codes = [{ code: 'FC100', percent: 100, days: 30, max_uses: 2 }, { code: 'HALF', percent: 50 }, { code: 'ONLY', percent: 100 }];
ok(L.normCode(' fc100 ') === 'FC100' && L.normCode('a b') === null && L.normCode('x') === null && L.normCode('A'.repeat(21)) === null && L.normCode(null) === null, 'code normalisation');
ok(L.checkCode(codes, 'fc100', 0).ok && L.checkCode(codes, 'fc100', 0).entry.days === 30 && L.checkCode(codes, 'ONLY', 0).entry.days === 365, 'valid 100% code (days default 365)');
ok(L.checkCode(codes, 'nope1', 0).status === 404 && L.checkCode(codes, '!!', 0).status === 400, 'unknown 404, malformed 400');
ok(L.checkCode(codes, 'HALF', 0).status === 402, 'partial discount needs payment (402): never grants premium');
ok(L.checkCode(codes, 'FC100', 2).status === 410 && L.checkCode(codes, 'FC100', 1).ok, 'max_uses enforced (410)');
ok(L.checkCode([], 'FC100', 0).status === 404 && L.checkCode(null, 'FC100', 0).status === 404, 'no codes file -> nothing activates');
ok(L.expiresAt(1000, 1) === 1000 + 86400000 && L.expiresAt(1000, 0) === 0, 'expiry math');
ok(L.premiumPathOk('fa', 'learn_resilience_behavior', 'deep-1') && !L.premiumPathOk('fa', '../x', 'a') && !L.premiumPathOk('de', 'a', 'a') && !L.premiumPathOk('fa', 'a', 'A/b') && !L.premiumPathOk('fa', 'a/b', 'c'), 'premium path params are safe');
ok(fs.existsSync('backend/pb_migrations/1700000007_fc_plans.js') && JSON.parse(fs.readFileSync('backend/plan-codes.example.json', 'utf8'))[0].percent === 100, 'migration and example codes file exist');
// client lib (plan.ts) with a stubbed fetch, bundled for the browser
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
fs.mkdirSync('.tmp', { recursive: true });
const out = (await build({ stdin: { contents: "import * as P from './src/lib/plan'; window.P = P;", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', platform: 'browser', define: { 'import.meta.env.PUBLIC_FC_API': '"http://api.test"' } })).outputFiles[0].text;
const w = new JSDOM('<body></body>', { url: 'http://localhost/', runScripts: 'outside-only' }).window;
const calls = []; let reply = { status: 200, body: { plan: 'premium', expires_at: 5 } };
w.fetch = async (u, o) => { calls.push({ u, o }); return { ok: reply.status < 300, status: reply.status, json: async () => reply.body }; };
w.eval(out); const P = w.P;
ok(await P.syncPlan() === null && calls.length === 0, 'sync without login does not call the server');
w.localStorage.setItem('fc:auth', JSON.stringify({ token: 'tok', user: { id: 'u', email: 'e', name: '' } }));
ok(await P.syncPlan() === 'premium' && P.cachedPlan() === 'premium' && calls[0].u === 'http://api.test/fc/plan' && calls[0].o.headers.Authorization === 'tok', 'sync stores the server answer as cache and sends the token');
reply = { status: 200, body: { plan: 'free', expires_at: 0 } }; await P.syncPlan(); ok(P.cachedPlan() === 'free', 'a later free answer overwrites the cache (expiry/revocation)');
reply = { status: 402, body: { error: 'payment_required' } }; ok((await P.activateCode('half')).error === 'payment_required', 'activate: 402 maps to payment_required');
reply = { status: 404, body: { error: 'invalid_code' } }; ok((await P.activateCode('x')).error === 'invalid_code', 'activate: 404 maps to invalid_code');
reply = { status: 410, body: { error: 'code_exhausted' } }; ok((await P.activateCode('x')).error === 'code_exhausted', 'activate: 410 maps to code_exhausted');
reply = { status: 401, body: {} }; ok((await P.activateCode('x')).error === 'auth', 'activate: 401 maps to auth');
reply = { status: 200, body: { plan: 'premium', expires_at: 9 } }; ok((await P.activateCode('fc100')).ok === true && P.cachedPlan() === 'premium', 'activate ok -> plan synced');
reply = { status: 200, body: { text: 'hello' } }; ok(await P.premiumText('fa', 'learn_a', 'x1') === 'hello' && calls[calls.length - 1].u === 'http://api.test/fc/premium/fa/learn_a/x1', 'premium text fetched from the server route');
fs.rmSync('.tmp', { recursive: true, force: true });
process.exit(bad ? 1 : 0);
