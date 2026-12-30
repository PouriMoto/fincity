// U4 e2e against a REAL PocketBase. Usage: PB=http://127.0.0.1:8090 PB_EMAIL=su@x.test PB_PASSWORD=... node scripts/e2e-activity-history.mjs
const API = process.env.PB || 'http://127.0.0.1:8090';
let fails = 0; const ok = (n, c) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); if (!c) fails++; };
const j = async (path, { method = 'GET', body, token } = {}) => { const r = await fetch(API + path, { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body ? JSON.stringify(body) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; };
const email = `u${Date.now()}@x.test`, pw = 'pass12345678';
await j('/api/collections/users/records', { method: 'POST', body: { email, password: pw, passwordConfirm: pw, name: 'T' } });
const { d: au } = await j('/api/collections/users/auth-with-password', { method: 'POST', body: { identity: email, password: pw } });
const token = au.token;
const su = await (await fetch(API + '/api/collections/_superusers/auth-with-password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identity: process.env.PB_EMAIL, password: process.env.PB_PASSWORD }) })).json();
const count = async (c, filter) => (await (await fetch(`${API}/api/collections/${c}/records?perPage=1&filter=${encodeURIComponent(filter || '')}`, { headers: { Authorization: su.token } })).json()).totalItems;
const aid = 'a_e2eaid1', A = 'resilience.emergency-fund.worksheet', ref = 'resilience/emergency-fund-fa';
const res = (sid, bands) => ({ aid, kind: 'worksheet', ref, data: { done: true, a: A, v: 1, sid, filled: 3, total: 4, bands: { months: bands } } });

let r = await j('/fc/result', { method: 'POST', body: res('s_one111', 'starter') });            // anonymous
ok('anonymous result: accepted (legacy) but NOT written to history (D5)', r.s === 204 && (await count('fc_activity_sessions', `sid = "s_one111"`)) === 0);
r = await j('/fc/result', { method: 'POST', token, body: res('s_one111', 'starter') });
ok('signed-in result: session + result rows created', r.s === 204 && (await count('fc_activity_sessions', 'sid = "s_one111"')) === 1 && (await count('fc_activity_results', 'sid = "s_one111"')) === 1);
await j('/fc/result', { method: 'POST', token, body: res('s_one111', 'starter') });
await j('/fc/result', { method: 'POST', token, body: res('s_one111', 'starter') });
ok('retry (same sid) does not duplicate', (await count('fc_activity_sessions', 'sid = "s_one111"')) === 1 && (await count('fc_activity_results', 'sid = "s_one111"')) === 1);
await j('/fc/result', { method: 'POST', token, body: res('s_two222', 'strong') });
ok('second attempt (new sid) adds a row; first is untouched', (await count('fc_activity_results', `activity = "${A}"`)) === 2);
r = await j('/fc/me/sessions?activity=' + A, { token });
ok('GET /fc/me/sessions: both attempts, newest first, first keeps its band', r.d.sessions.length === 2 && r.d.sessions[0].sid === 's_two222' && r.d.sessions.find((x) => x.sid === 's_one111').data.bands.months === 'starter');
ok('legacy fc_results still holds only the latest (compat)', (await j('/fc/me/results', { token })).d.results.filter((x) => x.ref === ref).length === 1);
r = await j('/fc/result', { method: 'POST', token, body: { aid, kind: 'worksheet', ref, data: { done: true, a: 'bad id', v: 1, sid: 's_bad333' } } });
ok('invalid activity id: no history row', r.s === 204 && (await count('fc_activity_sessions', 'sid = "s_bad333"')) === 0);
r = await j('/fc/result', { method: 'POST', token, body: { aid, kind: 'worksheet', ref, data: { done: true, a: A, v: 1, sid: 's_raw444', income: 987654321, note: 'x'.repeat(50) } } });
const row = (await (await fetch(`${API}/api/collections/fc_activity_results/records?filter=${encodeURIComponent('sid = "s_raw444"')}`, { headers: { Authorization: su.token } })).json()).items[0];
ok('raw values / long text are stripped server-side', row && !('income' in row.data) && !('note' in row.data));
const ev = (e, sid) => ({ e, d: { a: A, v: 1, sid }, t: Date.now(), p: '/x' });
await j('/fc/events', { method: 'POST', token, body: { aid, events: [ev('worksheet_activity_start', 's_one111'), ev('worksheet_activity_start', 's_one111'), ev('worksheet_activity_complete', 's_one111'), ev('page_view', 's_one111')] } });
await j('/fc/events', { method: 'POST', token, body: { aid, events: [ev('worksheet_activity_start', 's_one111')] } });
ok('events: idempotent per (sid,event); non-activity events ignored', (await count('fc_activity_events', 'sid = "s_one111"')) === 2);
await j('/fc/events', { method: 'POST', body: { aid, events: [ev('worksheet_activity_start', 's_anon555')] } });
ok('anonymous activity events are not stored in history', (await count('fc_activity_events', 'sid = "s_anon555"')) === 0);
// ---- U5 assessments
const asm = (id, v) => ({ client_id: id, assessment_id: 'baseline', assessment_version: 1, scope: 'baseline', completed_at: Date.now(), consent_version: 1, indicators: [{ id: 'cashflow_mapping', v, t: 'self_report', s: 'baseline', ver: 1 }], context: { goal: 'build_buffer', income: 'fixed', focus: '' } });
ok('assessment needs auth', (await j('/fc/assessment', { method: 'POST', body: asm('as_aaa111', 2) })).s === 401);
ok('assessment saved (201)', (await j('/fc/assessment', { method: 'POST', token, body: asm('as_aaa111', 2) })).s === 201);
r = await j('/fc/assessment', { method: 'POST', token, body: asm('as_aaa111', 4) });
ok('same client_id again: duplicate, original value NOT overwritten', r.s === 200 && r.d.duplicate === true && (await j('/fc/me/assessments', { token })).d.assessments.find((x) => x.client_id === 'as_aaa111').indicators[0].v === 2);
await j('/fc/assessment', { method: 'POST', token, body: asm('as_bbb222', 4) });
r = await j('/fc/me/assessments', { token });
ok('re-assessment = new row; both kept, newest first', r.d.assessments.length === 2 && (await count('fc_assessments', 'client_id = "as_aaa111"')) === 1);
ok('free text / amounts / bad shapes rejected (400)', (await j('/fc/assessment', { method: 'POST', token, body: { ...asm('as_ccc333', 2), context: { goal: 'my salary is 5000000', income: '', focus: '' } } })).s === 400 && (await j('/fc/assessment', { method: 'POST', token, body: { ...asm('as_ddd444', 2), indicators: [{ id: 'x', v: 123456, t: 'self_report', s: 'baseline', ver: 1 }] } })).s === 400 && (await j('/fc/assessment', { method: 'POST', token, body: { ...asm('bad id', 2) } })).s === 400);
ok('/fc/me/sessions needs auth', (await j('/fc/me/sessions')).s === 401);
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
