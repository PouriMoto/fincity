// B1/fc_plans e2e against a REAL PocketBase. Usage: PB=http://127.0.0.1:8090 PB_EMAIL=su@x.test PB_PASSWORD=... node scripts/e2e-plans.mjs
// Needs backend/plan-codes.json containing {FC100 (100%), HALF (50%), ONE (100%, max_uses 1)} and backend/premium/fa/learn_resilience_behavior--deep-1.md (see scripts/e2e-plans.sh).
const API = process.env.PB || 'http://127.0.0.1:8090';
let fails = 0; const ok = (n, c) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fails++; };
const j = async (path, { method = 'GET', body, token } = {}) => { const r = await fetch(API + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined }); let d = null; try { d = await r.json(); } catch { /* empty */ } return { s: r.status, d }; };
const mkUser = async () => { const email = `u${Date.now()}${Math.floor(Math.random() * 1e4)}@x.test`, pw = 'pass12345678'; await j('/api/collections/users/records', { method: 'POST', body: { email, password: pw, passwordConfirm: pw } }); return (await j('/api/collections/users/auth-with-password', { method: 'POST', body: { identity: email, password: pw } })).d.token; };
const su = (await j('/api/collections/_superusers/auth-with-password', { method: 'POST', body: { identity: process.env.PB_EMAIL, password: process.env.PB_PASSWORD } })).d.token;
const a = await mkUser(), b = await mkUser();
ok('anonymous cannot read plan (401)', (await j('/fc/plan')).s === 401);
ok('new user is on the free plan', (await j('/fc/plan', { token: a })).d.plan === 'free');
ok('premium section refused for free user (403)', (await j('/fc/premium/fa/learn_resilience_behavior/deep-1', { token: a })).s === 403);
ok('anonymous premium section refused (401)', (await j('/fc/premium/fa/learn_resilience_behavior/deep-1')).s === 401);
ok('malformed code 400', (await j('/fc/plan/activate', { method: 'POST', token: a, body: { code: 'x y' } })).s === 400);
ok('unknown code 404', (await j('/fc/plan/activate', { method: 'POST', token: a, body: { code: 'NOPE99' } })).s === 404);
ok('partial discount needs payment: 402 and still free', (await j('/fc/plan/activate', { method: 'POST', token: a, body: { code: 'half' } })).s === 402 && (await j('/fc/plan', { token: a })).d.plan === 'free');
let r = await j('/fc/plan/activate', { method: 'POST', token: a, body: { code: 'fc100' } });
ok('100% code activates premium (case-insensitive)', r.s === 200 && r.d.plan === 'premium' && r.d.expires_at > Date.now());
ok('plan is now premium', (await j('/fc/plan', { token: a })).d.plan === 'premium');
r = await j('/fc/plan/activate', { method: 'POST', token: a, body: { code: 'FC100' } });
ok('activating again is a no-op (already:true)', r.s === 200 && r.d.already === true);
r = await j('/fc/premium/fa/learn_resilience_behavior/deep-1', { token: a });
ok('premium user receives the section body', r.s === 200 && /SECRET-BODY/.test(r.d.text));
ok('other user (free) still refused', (await j('/fc/premium/fa/learn_resilience_behavior/deep-1', { token: b })).s === 403);
ok('bad params 400, missing file 404', (await j('/fc/premium/fa/..%2Fx/deep-1', { token: a })).s !== 200 && (await j('/fc/premium/de/x/y', { token: a })).s === 400 && (await j('/fc/premium/fa/learn_resilience_behavior/none', { token: a })).s === 404);
ok('max_uses: ONE works once', (await j('/fc/plan/activate', { method: 'POST', token: b, body: { code: 'ONE' } })).s === 200);
const c = await mkUser(); ok('max_uses: second user gets 410', (await j('/fc/plan/activate', { method: 'POST', token: c, body: { code: 'ONE' } })).s === 410);
ok('clients cannot read fc_plans directly', (await j('/api/collections/fc_plans/records', { token: a })).s !== 200);
ok('clients cannot create their own plan row', (await j('/api/collections/fc_plans/records', { method: 'POST', token: c, body: { plan: 'premium', source: 'admin', active: true } })).s !== 200);
// expiry: superuser edits the grant to the past
const rows = (await j('/api/collections/fc_plans/records?perPage=50', { token: su })).d.items; const mine = rows.find((x) => x.code === 'FC100');
await j(`/api/collections/fc_plans/records/${mine.id}`, { method: 'PATCH', token: su, body: { expires_at: 1 } });
ok('expired grant -> free again, section refused', (await j('/fc/plan', { token: a })).d.plan === 'free' && (await j('/fc/premium/fa/learn_resilience_behavior/deep-1', { token: a })).s === 403);
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
