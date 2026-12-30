/// <reference path="../pb_data/types.d.ts" />
// Finance City API. Contract: docs/ai/CONTRACTS.md

// POST /fc/events  {aid, events:[{e,d,t,p}]}
routerAdd('POST', '/fc/events', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const body = e.requestInfo().body || {};
	if (!L.okAid(body.aid) || !Array.isArray(body.events)) return e.json(400, { error: 'bad request' });
	const col = $app.findCollectionByNameOrId('fc_events');
	body.events.slice(0, 200).forEach((ev) => {
		if (!ev || typeof ev.e !== 'string') return;
		const r = new Record(col);
		r.set('aid', body.aid);
		r.set('event', L.clip(ev.e, 40));
		r.set('data', L.json(/^(game|worksheet)_/.test(ev.e) ? L.safe(ev.d) : ev.d, 4000));
		r.set('path', L.clip(ev.p, 300));
		r.set('ts', Number(ev.t) || 0);
		if (e.auth) r.set('user', e.auth.id);
		$app.save(r);
		if (e.auth) L.saveActivityEvent(e.auth.id, ev); // U4: signed-in only, idempotent by (sid, event)
	});
	return e.noContent(204);
});

// GET /fc/ask/:id -> {n, counts[]}
routerAdd('GET', '/fc/ask/{id}', (e) => {
	const rows = arrayOf(new DynamicModel({ choice: 0, c: 0 }));
	$app.db().newQuery('SELECT choice, COUNT(*) AS c FROM fc_asks WHERE ask_id = {:id} GROUP BY choice')
		.bind({ id: e.request.pathValue('id') }).all(rows);
	const counts = [];
	let n = 0;
	rows.forEach((r) => { counts[r.choice] = r.c; n += r.c; });
	for (let i = 0; i < counts.length; i++) if (counts[i] == null) counts[i] = 0;
	return e.json(200, { n, counts });
});

// POST /fc/ask/:id {aid, choice}  (first vote per aid wins)
routerAdd('POST', '/fc/ask/{id}', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const body = e.requestInfo().body || {};
	const choice = Number(body.choice);
	if (!L.okAid(body.aid) || !Number.isInteger(choice) || choice < 0 || choice > 50) return e.json(400, { error: 'bad request' });
	try {
		const r = new Record($app.findCollectionByNameOrId('fc_asks'));
		r.set('ask_id', L.clip(e.request.pathValue('id'), 80));
		r.set('aid', body.aid);
		r.set('choice', choice);
		if (e.auth) r.set('user', e.auth.id);
		$app.save(r);
	} catch (_) { /* duplicate vote: ignore */ }
	return e.noContent(204);
});

// POST /fc/result {aid, kind, ref, data}  upsert by (aid, kind, ref)
routerAdd('POST', '/fc/result', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const b = e.requestInfo().body || {};
	if (!L.okAid(b.aid) || !['ask', 'mission', 'lesson', 'think', 'game', 'worksheet'].includes(b.kind) || !b.ref) return e.json(400, { error: 'bad request' });
	let rec;
	try {
		rec = $app.findFirstRecordByFilter('fc_results', 'aid = {:a} && kind = {:k} && ref = {:r}', { a: b.aid, k: b.kind, r: L.clip(b.ref, 300) });
	} catch (_) { rec = new Record($app.findCollectionByNameOrId('fc_results')); rec.set('aid', b.aid); rec.set('kind', b.kind); rec.set('ref', L.clip(b.ref, 300)); }
	rec.set('data', L.json(L.strictKinds.includes(b.kind) ? L.safe(b.data) : b.data, 4000));
	if (e.auth) rec.set('user', e.auth.id);
	$app.save(rec);
	// U4: append a history row (signed-in only; unique sid => a retry never duplicates, a new attempt never overwrites an old one)
	if (e.auth && (b.kind === 'worksheet' || b.kind === 'game') && b.data) L.saveActivityResult(e.auth.id, b.aid, b.ref, b.data);
	return e.noContent(204);
});

// POST /fc/link {aid}  (auth) attach anonymous history to the signed-in user
routerAdd('POST', '/fc/link', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const b = e.requestInfo().body || {};
	if (!L.okAid(b.aid)) return e.json(400, { error: 'bad request' });
	let n = 0;
	['fc_results', 'fc_asks', 'fc_events'].forEach((t) => {
		const res = $app.db().newQuery(`UPDATE ${t} SET user = {:u} WHERE aid = {:a} AND (user = '' OR user IS NULL)`)
			.bind({ u: e.auth.id, a: b.aid }).execute();
		n += res.rowsAffected ? res.rowsAffected() : 0;
	});
	return e.json(200, { linked: n });
}, $apis.requireAuth());

// GET /fc/me/results (auth) -> latest result per (kind, ref)
routerAdd('GET', '/fc/me/results', (e) => {
	const recs = $app.findRecordsByFilter('fc_results', 'user = {:u}', '-updated', 500, 0, { u: e.auth.id });
	const seen = {};
	const out = [];
	recs.forEach((r) => {
		const k = r.getString('kind') + '|' + r.getString('ref');
		if (seen[k]) return;
		seen[k] = 1;
		out.push({ kind: r.getString('kind'), ref: r.getString('ref'), data: r.get('data'), updated: r.getString('updated') });
	});
	return e.json(200, { results: out });
}, $apis.requireAuth());

// GET /fc/me/sessions?activity=<id> (auth) -> {sessions:[{sid,activity,version,ref,created,data}]} newest first, max 200. Append-only history (U4).
routerAdd('GET', '/fc/me/sessions', (e) => {
	const act = e.request.url.query().get('activity') || '';
	const f = act ? 'user = {:u} && activity = {:a}' : 'user = {:u}';
	const p = act ? { u: e.auth.id, a: act } : { u: e.auth.id };
	const sess = $app.findRecordsByFilter('fc_activity_sessions', f, '-created', 200, 0, p);
	const res = {};
	$app.findRecordsByFilter('fc_activity_results', f, '-created', 200, 0, p).forEach((r) => { res[r.getString('sid')] = r.get('data'); });
	return e.json(200, { sessions: sess.map((s) => ({ sid: s.getString('sid'), activity: s.getString('activity'), version: s.getInt('version'), ref: s.getString('ref'), created: s.getString('created'), data: res[s.getString('sid')] || null })) });
}, $apis.requireAuth());

// POST /fc/assessment (auth) a baseline snapshot, saved only on the user's explicit action. Insert-only: same client_id again => 200 {duplicate:true}; never updates.
routerAdd('POST', '/fc/assessment', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const c = L.cleanAssessment(e.requestInfo().body);
	if (!c) return e.json(400, { error: 'bad request' });
	try { $app.findFirstRecordByFilter('fc_assessments', 'client_id = {:c}', { c: c.client_id }); return e.json(200, { duplicate: true }); } catch (_) { /* new */ }
	try {
		const r = new Record($app.findCollectionByNameOrId('fc_assessments'));
		Object.keys(c).forEach((k) => r.set(k, c[k]));
		r.set('user', e.auth.id);
		$app.save(r);
	} catch (_) { return e.json(200, { duplicate: true }); }
	return e.json(201, { saved: true });
}, $apis.requireAuth());

// GET /fc/me/assessments (auth) -> {assessments:[...]} newest first, max 100
routerAdd('GET', '/fc/me/assessments', (e) => {
	const rows = $app.findRecordsByFilter('fc_assessments', 'user = {:u}', '-completed_at', 100, 0, { u: e.auth.id });
	return e.json(200, { assessments: rows.map((r) => ({ client_id: r.getString('client_id'), assessment_id: r.getString('assessment_id'), assessment_version: r.getInt('assessment_version'), scope: r.getString('scope'), completed_at: r.getInt('completed_at'), indicators: r.get('indicators'), context: r.get('context') })) });
}, $apis.requireAuth());

// ---- U6 actions + check-ins (auth). Contract: docs/ai/CONTRACTS.md
// POST /fc/action  one action, saved only on the user's explicit action. Same client_id again => 200 {duplicate:true}.
routerAdd('POST', '/fc/action', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const c = L.cleanAction(e.requestInfo().body);
	if (!c) return e.json(400, { error: 'bad request' });
	try { $app.findFirstRecordByFilter('fc_actions', 'client_id = {:c}', { c: c.client_id }); return e.json(200, { duplicate: true }); } catch (_) { /* new */ }
	if ($app.countRecords('fc_actions', $dbx.hashExp({ user: e.auth.id })) >= 50) return e.json(400, { error: 'limit' });
	try {
		const r = new Record($app.findCollectionByNameOrId('fc_actions'));
		Object.keys(c).forEach((k) => r.set(k, c[k]));
		r.set('user', e.auth.id); $app.save(r);
	} catch (_) { return e.json(200, { duplicate: true }); }
	return e.json(201, { saved: true });
}, $apis.requireAuth());

// POST /fc/action/{cid}/status {status}  the only mutable field; only the owner's row
routerAdd('POST', '/fc/action/{cid}/status', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const st = (e.requestInfo().body || {}).status;
	if (L.A_STATUS.indexOf(st) < 0) return e.json(400, { error: 'bad request' });
	let r; try { r = $app.findFirstRecordByFilter('fc_actions', 'client_id = {:c} && user = {:u}', { c: e.request.pathValue('cid'), u: e.auth.id }); } catch (_) { return e.json(404, { error: 'not found' }); }
	r.set('status', st); $app.save(r); return e.json(200, { status: st });
}, $apis.requireAuth());

// POST /fc/checkin  insert-only; same client_id or same (action, due) again => 200 {duplicate:true}; the action must belong to the user
routerAdd('POST', '/fc/checkin', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const c = L.cleanCheckin(e.requestInfo().body);
	if (!c) return e.json(400, { error: 'bad request' });
	try { $app.findFirstRecordByFilter('fc_actions', 'client_id = {:c} && user = {:u}', { c: c.action, u: e.auth.id }); } catch (_) { return e.json(404, { error: 'unknown action' }); }
	try {
		const r = new Record($app.findCollectionByNameOrId('fc_checkins'));
		Object.keys(c).forEach((k) => r.set(k, c[k]));
		r.set('user', e.auth.id); $app.save(r);
	} catch (_) { return e.json(200, { duplicate: true }); }
	return e.json(201, { saved: true });
}, $apis.requireAuth());

// GET /fc/me/actions -> {actions:[...], checkins:[...]} (max 50 / 1000)
routerAdd('GET', '/fc/me/actions', (e) => {
	const a = $app.findRecordsByFilter('fc_actions', 'user = {:u}', '-created', 50, 0, { u: e.auth.id });
	const k = $app.findRecordsByFilter('fc_checkins', 'user = {:u}', '-due', 1000, 0, { u: e.auth.id });
	return e.json(200, {
		actions: a.map((r) => ({ client_id: r.getString('client_id'), template: r.getString('template'), activity: r.getString('activity'), indicator: r.getString('indicator'), cadence: r.getString('cadence'), start: r.getString('start'), cal: r.getString('cal') || 'g', status: r.getString('status') })),
		checkins: k.map((r) => ({ client_id: r.getString('client_id'), action: r.getString('action'), due: r.getString('due'), answer: r.getString('answer'), at: r.getInt('at') })),
	});
}, $apis.requireAuth());
