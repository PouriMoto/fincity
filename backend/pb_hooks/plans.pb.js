/// <reference path="../pb_data/types.d.ts" />
// B1: plan routes. fc_plans is server-written; the client only asks "what is my plan" and "activate this code".
// GET  /fc/plan (auth)                      -> {plan:'free'|'premium', expires_at}
// POST /fc/plan/activate (auth) {code}      -> 200 {plan:'premium'} | 400 bad_code | 404 invalid_code | 402 payment_required | 410 code_exhausted
// GET  /fc/premium/{lang}/{lesson}/{id}     -> {text} for premium members only (body comes from backend/premium/<lang>/<lesson>--<id>.md, written by `npm run premium:extract`)
routerAdd('GET', '/fc/plan', (e) => {
	const r = (function (uid) { const now = Date.now(); try { const x = $app.findRecordsByFilter('fc_plans', 'user = {:u} && active = true && plan = "premium" && (expires_at = 0 || expires_at > {:n})', '-created', 1, 0, { u: uid, n: now }); return x.length ? x[0] : null; } catch (_) { return null; } })(e.auth.id);
	e.response.header().set('Cache-Control', 'no-store');
	return e.json(200, r ? { plan: 'premium', expires_at: r.getInt('expires_at') } : { plan: 'free', expires_at: 0 });
}, $apis.requireAuth());

routerAdd('POST', '/fc/plan/activate', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const body = e.requestInfo().body || {};
	let codes = []; try { codes = JSON.parse(toString($os.readFile(`${__hooks}/../plan-codes.json`))); } catch (_) { codes = []; }
	const c = L.normCode(body.code);
	const used = c ? $app.countRecords('fc_plans', $dbx.hashExp({ code: c })) : 0;
	const v = L.checkCode(codes, body.code, used);
	if (!v.ok) return e.json(v.status, { error: v.error });
	const now = Date.now();
	const mine = (function (uid) { try { const x = $app.findRecordsByFilter('fc_plans', 'user = {:u} && active = true && plan = "premium" && (expires_at = 0 || expires_at > {:n})', '-created', 1, 0, { u: uid, n: now }); return x.length ? x[0] : null; } catch (_) { return null; } })(e.auth.id);
	if (mine) return e.json(200, { plan: 'premium', expires_at: mine.getInt('expires_at'), already: true });
	const r = new Record($app.findCollectionByNameOrId('fc_plans'));
	const exp = L.expiresAt(now, v.entry.days);
	r.set('user', e.auth.id); r.set('plan', 'premium'); r.set('source', 'code'); r.set('code', v.entry.code); r.set('active', true); r.set('expires_at', exp);
	$app.save(r);
	return e.json(200, { plan: 'premium', expires_at: exp });
}, $apis.requireAuth());

routerAdd('GET', '/fc/premium/{lang}/{lesson}/{id}', (e) => {
	const L = require(`${__hooks}/lib.js`);
	const lang = e.request.pathValue('lang'), lesson = e.request.pathValue('lesson'), id = e.request.pathValue('id');
	if (!L.premiumPathOk(lang, lesson, id)) return e.json(400, { error: 'bad_request' });
	const now = Date.now();
	let ok = false; try { ok = $app.findRecordsByFilter('fc_plans', 'user = {:u} && active = true && plan = "premium" && (expires_at = 0 || expires_at > {:n})', '-created', 1, 0, { u: e.auth.id, n: now }).length > 0; } catch (_) { ok = false; }
	if (!ok) return e.json(403, { error: 'premium_required' });
	let text = ''; try { text = toString($os.readFile(`${__hooks}/../premium/${lang}/${lesson}--${id}.md`)); } catch (_) { return e.json(404, { error: 'not_found' }); }
	e.response.header().set('Cache-Control', 'no-store');
	return e.json(200, { text: text });
}, $apis.requireAuth());
