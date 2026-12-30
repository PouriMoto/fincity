/// <reference path="../pb_data/types.d.ts" />
// S11 community API (helpers live in lib.js: handlers cannot see top-level consts). Contract: docs/ai/CONTRACTS.md (comments section). Pre-moderation: new comments are `pending`
// until the owner approves; users with >= TRUST_AFTER approved comments (and none hidden) are auto-approved.

// GET /fc/comments?lesson=<path>/<slug>  -> approved + the caller's own pending
routerAdd('GET', '/fc/comments', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const lesson = e.request.url.query().get('lesson') || '';
	if (!L.LESSON_RE.test(lesson)) return e.json(400, { error: 'bad request' });
	const me = e.auth ? e.auth.id : '';
	const rows = $app.findRecordsByFilter('fc_comments', 'lesson = {:l} && (status = "approved" || (user = {:u} && status = "pending"))', 'created', 300, 0, { l: lesson, u: me });
	$app.expandRecords(rows, ['user'], null);
	let likedSet = {};
	if (me) $app.findRecordsByFilter('fc_comment_marks', 'user = {:u} && kind = "like"', '', 1000, 0, { u: me }).forEach((m) => { likedSet[m.getString('comment')] = true; });
	return e.json(200, { items: rows.map((r) => L.pub(r, !!me && r.getString('user') === me, !!likedSet[r.id], L.nameOf(r))) });
});

// POST /fc/comments {lesson, type, body, parent?, lang} (auth)
routerAdd('POST', '/fc/comments', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const b = e.requestInfo().body || {};
	const lesson = String(b.lesson || ''), type = String(b.type || ''), body = String(b.body || '').trim().slice(0, 1000), parent = String(b.parent || '');
	if (!L.LESSON_RE.test(lesson) || L.TYPES.indexOf(type) < 0) return e.json(400, { error: 'bad request' });
	const bad = L.checkBody(body);
	if (bad) return e.json(422, { error: bad });
	const u = e.auth.id;
	if ($app.countRecords('fc_comments', $dbx.exp('user = {:u} AND created > {:t}', { u: u, t: L.since(600000) })) >= L.RATE_10MIN) return e.json(429, { error: 'rate' });
	if ($app.countRecords('fc_comments', $dbx.exp('user = {:u} AND created > {:t}', { u: u, t: L.since(86400000) })) >= L.RATE_DAY) return e.json(429, { error: 'rate' });
	if ($app.countRecords('fc_comments', $dbx.exp('user = {:u} AND body = {:b} AND created > {:t}', { u: u, b: body, t: L.since(3600000) })) > 0) return e.json(422, { error: 'duplicate' });
	if (parent) {
		let p; try { p = $app.findRecordById('fc_comments', parent); } catch (_) { return e.json(400, { error: 'bad parent' }); }
		if (p.getString('lesson') !== lesson || p.getString('parent') !== '' || p.getString('status') !== 'approved') return e.json(400, { error: 'bad parent' });
	}
	const approved = $app.countRecords('fc_comments', $dbx.exp('user = {:u} AND status = "approved"', { u: u }));
	const hidden = $app.countRecords('fc_comments', $dbx.exp('user = {:u} AND status IN ("hidden","reported")', { u: u }));
	const status = !parent && approved >= L.TRUST_AFTER && hidden === 0 ? 'approved' : 'pending'; // S11b: member replies always wait for the admin
	const r = new Record($app.findCollectionByNameOrId('fc_comments'));
	r.set('lesson', lesson); r.set('user', u); r.set('parent', parent); r.set('type', type); r.set('body', body);
	r.set('status', status); r.set('likes', 0); r.set('reports', 0); r.set('lang', String(b.lang) === 'en' ? 'en' : 'fa');
	$app.save(r);
	return e.json(201, { id: r.id, status: status });
}, $apis.requireAuth());

// DELETE /fc/comments/:id  (own only; replies and marks go with it)
routerAdd('DELETE', '/fc/comments/{id}', (e) => {
	let r; try { r = $app.findRecordById('fc_comments', e.request.pathValue('id')); } catch (_) { return e.json(404, { error: 'not found' }); }
	if (r.getString('user') !== e.auth.id) return e.json(403, { error: 'forbidden' });
	$app.findRecordsByFilter('fc_comments', 'parent = {:p}', '', 500, 0, { p: r.id }).forEach((c) => $app.delete(c));
	$app.findRecordsByFilter('fc_comment_marks', 'comment = {:p}', '', 1000, 0, { p: r.id }).forEach((m) => $app.delete(m));
	$app.delete(r);
	return e.noContent(204);
}, $apis.requireAuth());

// POST /fc/comments/:id/like (toggle) -> {likes, liked}
routerAdd('POST', '/fc/comments/{id}/like', (e) => {
	let r; try { r = $app.findRecordById('fc_comments', e.request.pathValue('id')); } catch (_) { return e.json(404, { error: 'not found' }); }
	if (r.getString('status') !== 'approved') return e.json(404, { error: 'not found' });
	let liked = true;
	try { const m = $app.findFirstRecordByFilter('fc_comment_marks', 'comment = {:c} && user = {:u} && kind = "like"', { c: r.id, u: e.auth.id }); $app.delete(m); liked = false; }
	catch (_) { const m = new Record($app.findCollectionByNameOrId('fc_comment_marks')); m.set('comment', r.id); m.set('user', e.auth.id); m.set('kind', 'like'); $app.save(m); }
	r.set('likes', Math.max(0, r.getInt('likes') + (liked ? 1 : -1))); $app.save(r);
	return e.json(200, { likes: r.getInt('likes'), liked: liked });
}, $apis.requireAuth());

// POST /fc/comments/:id/report -> 204. One report per user; 3 distinct reports hide the comment until the owner reviews it.
routerAdd('POST', '/fc/comments/{id}/report', (e) => {
	let r; try { r = $app.findRecordById('fc_comments', e.request.pathValue('id')); } catch (_) { return e.json(404, { error: 'not found' }); }
	if (r.getString('user') === e.auth.id) return e.json(400, { error: 'own' });
	try { const m = new Record($app.findCollectionByNameOrId('fc_comment_marks')); m.set('comment', r.id); m.set('user', e.auth.id); m.set('kind', 'report'); $app.save(m); }
	catch (_) { return e.noContent(204); } // already reported by this user
	r.set('reports', r.getInt('reports') + 1);
	if (r.getInt('reports') >= 3 && r.getString('status') === 'approved') r.set('status', 'reported');
	$app.save(r);
	return e.noContent(204);
}, $apis.requireAuth());

// GET /fc/feed?path=<pathId>&limit=8 -> latest approved top-level comments (no body text)
routerAdd('GET', '/fc/feed', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const q = e.request.url.query(); const path = q.get('path') || '';
	const limit = Math.min(20, Math.max(1, parseInt(q.get('limit') || '8', 10) || 8));
	const filter = 'status = "approved" && parent = ""' + (/^[a-z0-9-]{1,50}$/.test(path) ? ' && lesson ~ {:p}' : '');
	const rows = $app.findRecordsByFilter('fc_comments', filter, '-created', limit, 0, { p: path + '/' });
	$app.expandRecords(rows, ['user'], null);
	return e.json(200, { items: rows.map((r) => ({ id: r.id, lesson: r.getString('lesson'), type: r.getString('type'), name: L.nameOf(r), created: r.getString('created') })) });
});

// ---- S11b: admin comments/replies, warnings (superuser token from /mod/)
// POST /fc/admin/comment {lesson, type, body, parent?, lang} -> published immediately, marked admin
routerAdd('POST', '/fc/admin/comment', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const b = e.requestInfo().body || {};
	const lesson = String(b.lesson || ''), type = L.TYPES.indexOf(String(b.type)) >= 0 ? String(b.type) : 'idea', body = String(b.body || '').trim().slice(0, 1000), parent = String(b.parent || '');
	if (!L.LESSON_RE.test(lesson) || body.length < 2) return e.json(400, { error: 'bad request' });
	const r = new Record($app.findCollectionByNameOrId('fc_comments'));
	r.set('lesson', lesson); r.set('admin', true); r.set('parent', parent); r.set('type', type); r.set('body', body);
	r.set('status', 'approved'); r.set('likes', 0); r.set('reports', 0); r.set('lang', String(b.lang) === 'en' ? 'en' : 'fa');
	$app.save(r);
	return e.json(201, { id: r.id });
}, $apis.requireSuperuserAuth());

// POST /fc/admin/notice {user, text, ref?} -> warning shown in that member's profile
routerAdd('POST', '/fc/admin/notice', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const b = e.requestInfo().body || {};
	const user = String(b.user || ''), text = L.clip(String(b.text || '').trim(), 500);
	if (!user || text.length < 3) return e.json(400, { error: 'bad request' });
	try { $app.findRecordById('users', user); } catch (_) { return e.json(404, { error: 'no user' }); }
	const r = new Record($app.findCollectionByNameOrId('fc_notices'));
	r.set('user', user); r.set('text', text); r.set('ref', L.clip(b.ref || '', 60)); r.set('read', false);
	$app.save(r);
	return e.json(201, { id: r.id });
}, $apis.requireSuperuserAuth());

// GET /fc/notices -> the caller's own notices (newest first)
routerAdd('GET', '/fc/notices', (e) => {
	const rows = $app.findRecordsByFilter('fc_notices', 'user = {:u}', '-created', 50, 0, { u: e.auth.id });
	return e.json(200, { items: rows.map((r) => ({ id: r.id, text: r.getString('text'), read: r.getBool('read'), created: r.getString('created') })) });
}, $apis.requireAuth());

// POST /fc/notices/:id/read
routerAdd('POST', '/fc/notices/{id}/read', (e) => {
	let r; try { r = $app.findRecordById('fc_notices', e.request.pathValue('id')); } catch (_) { return e.json(404, { error: 'not found' }); }
	if (r.getString('user') !== e.auth.id) return e.json(403, { error: 'forbidden' });
	r.set('read', true); $app.save(r);
	return e.noContent(204);
}, $apis.requireAuth());
