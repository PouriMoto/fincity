// Shared helpers (loaded with require(`${__hooks}/lib.js`) inside each handler)
// S10: game/worksheet payloads may carry only bands, flags, short strings and small whole numbers (no raw financial values, no free text).
function safe(v, depth) {
	if (typeof v === 'boolean') return v;
	if (typeof v === 'number') return (isFinite(v) && Math.abs(v) <= 1000 && Math.floor(v) === v) ? v : undefined;
	if (typeof v === 'string') return v.length <= 40 ? v : undefined;
	if (depth >= 2 || v === null || typeof v !== 'object') return undefined;
	const arr = Array.isArray(v); const out = arr ? [] : {}; let n = 0;
	Object.keys(v).forEach((k) => { if (n >= 30) return; const c = safe(v[k], depth + 1); if (c === undefined) return; if (arr) out.push(c); else out[k] = c; n++; });
	return out;
}

// ---- S11 comment rules (kept ES5-friendly for the PocketBase JS engine)
const BAD_EXACT = ['کیر', 'کون', 'کونی', 'جنده', 'عوضی', 'fuck', 'shit', 'bitch', 'asshole', 'cunt'];
const BAD_STEM = ['مادرجنده', 'حرومزاده', 'کسکش', 'کصکش', 'کصافت', 'بیناموس', 'گاییدم', 'گایید', 'کیرم', 'کیری', 'motherfucker'];
function digits(t) { return String(t).replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x6f0)).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660)); }
function norm(t) { return String(t).toLowerCase().replace(/[\u200c\u200d\u064b-\u065f\u0640]/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/(.)\1+/g, '$1'); }
// returns null when fine, else a short code the site translates: short | links | personal | profanity
function checkBody(raw) {
	const body = String(raw == null ? '' : raw).trim();
	if (body.length < 3) return 'short';
	const d = digits(body);
	if (/(https?:\/\/|www\.|t\.me|wa\.me|[a-z0-9-]+\.(com|ir|net|org|io|me|co|info|xyz|ly|cc)\b|@[a-z0-9_]{4,})/i.test(d)) return 'links';
	if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(d) || /\bir\s?\d{2}[\s-]?\d{4}/i.test(d) || /(\+?98|0)?9\d{9}\b/.test(d.replace(/[\s-]/g, '')) || /\b\d{10}\b/.test(d) || /[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}/i.test(d)) return 'personal';
	const n = norm(body); const toks = n.split(/[^a-z0-9\u0600-\u06ff]+/).filter(Boolean); const squeezed = n.replace(/[^a-z\u0600-\u06ff]/g, '');
	for (let i = 0; i < toks.length; i++) if (BAD_EXACT.indexOf(norm(toks[i])) >= 0) return 'profanity';
	for (let i = 0; i < BAD_STEM.length; i++) if (squeezed.indexOf(norm(BAD_STEM[i])) >= 0) return 'profanity';
	return null;
}
const TYPES = ['question', 'experience', 'idea'];
const LESSON_RE = /^[a-z0-9-]{1,50}\/[a-z0-9-]{1,60}$/;
const TRUST_AFTER = 3, RATE_10MIN = 3, RATE_DAY = 15;
function pub(r, mine, liked, name) {
	return { admin: r.getBool('admin'), id: r.id, parent: r.getString('parent'), type: r.getString('type'), body: r.getString('body'), name: name, likes: r.getInt('likes'), created: r.getString('created'), mine: mine, liked: liked, status: mine ? r.getString('status') : 'approved' };
}
function nameOf(r) { if (r.getBool('admin')) return 'Admin'; const u = r.expandedOne('user'); return u ? String(u.getString('name') || '').slice(0, 30) : ''; }
function since(ms) { return new Date(Date.now() - ms).toISOString().replace('T', ' '); }
// ---- U4 activity history: insert-only, idempotent by sid. Returns 'saved' | 'duplicate' | 'invalid'.
const SID_RE = /^s_[a-z0-9]{1,14}$/, ACT_RE = /^[a-z0-9-]+\.[a-z0-9-]+\.(worksheet|simulation|game)$/;
function activityOk(a, sid, v) { return typeof a === 'string' && a.length <= 40 && ACT_RE.test(a) && typeof sid === 'string' && SID_RE.test(sid) && Number.isInteger(v) && v >= 1 && v <= 99; }
function exists(col, sid, extra) {
	try { $app.findFirstRecordByFilter(col, 'sid = {:s}' + (extra ? ' && event = {:e}' : ''), extra ? { s: sid, e: extra } : { s: sid }); return true; } catch (_) { return false; }
}
function saveActivityResult(userId, aid, ref, d) {
	d = d || {};
	if (!activityOk(d.a, d.sid, d.v)) return 'invalid';
	if (exists('fc_activity_results', d.sid)) return 'duplicate';
	const data = safe(d, 0) || {};
	try {
		$app.runInTransaction((tx) => {
			const s = new Record(tx.findCollectionByNameOrId('fc_activity_sessions'));
			s.set('sid', d.sid); s.set('aid', aid); s.set('activity', d.a); s.set('version', d.v); s.set('ref', String(ref || '').slice(0, 300)); s.set('status', 'completed'); s.set('user', userId);
			tx.save(s);
			const r = new Record(tx.findCollectionByNameOrId('fc_activity_results'));
			r.set('sid', d.sid); r.set('activity', d.a); r.set('version', d.v); r.set('data', data); r.set('user', userId);
			tx.save(r);
		});
	} catch (_) { return 'duplicate'; } // unique index on sid: a concurrent retry lost the race
	return 'saved';
}
function saveActivityEvent(userId, ev) {
	const d = ev && ev.d;
	if (!d || !/^(worksheet|game)_activity_(start|complete|fail)$/.test(ev.e) || !activityOk(d.a, d.sid, d.v)) return 'invalid';
	if (exists('fc_activity_events', d.sid, ev.e)) return 'duplicate';
	try {
		const r = new Record($app.findCollectionByNameOrId('fc_activity_events'));
		r.set('sid', d.sid); r.set('activity', d.a); r.set('event', ev.e); r.set('data', safe(d, 0) || {}); r.set('ts', Number(ev.t) || 0); r.set('user', userId);
		$app.save(r);
	} catch (_) { return 'duplicate'; }
	return 'saved';
}
// ---- U5 assessments: strict format allowlist (categorical only). Returns the clean record fields or null.
function cleanAssessment(b) {
	if (!b || !/^as_[a-z0-9]{6,20}$/.test(b.client_id) || b.assessment_id !== 'baseline' || b.scope !== 'baseline') return null;
	const ver = Number(b.assessment_version), cv = Number(b.consent_version), at = Number(b.completed_at);
	if (!Number.isInteger(ver) || ver < 1 || ver > 99 || !Number.isInteger(cv) || cv < 1 || !isFinite(at)) return null;
	if (!Array.isArray(b.indicators) || b.indicators.length < 1 || b.indicators.length > 12) return null;
	const ind = [];
	for (let i = 0; i < b.indicators.length; i++) {
		const x = b.indicators[i];
		if (!x || !/^[a-z0-9_]{1,50}$/.test(x.id) || !Number.isInteger(x.v) || x.v < 1 || x.v > 9 || !/^[a-z_]{1,20}$/.test(x.t) || !/^[a-z_]{1,20}$/.test(x.s) || !Number.isInteger(x.ver) || x.ver < 1 || x.ver > 99) return null;
		ind.push({ id: x.id, v: x.v, t: x.t, s: x.s, ver: x.ver });
	}
	const c = b.context || {}, ctx = {};
	['goal', 'income', 'focus'].forEach((k) => { const v = c[k] == null ? '' : String(c[k]); if (v && !/^[a-z0-9_-]{1,40}$/.test(v)) ctx.bad = 1; ctx[k] = v; });
	if (ctx.bad) return null;
	return { client_id: b.client_id, assessment_id: b.assessment_id, assessment_version: ver, scope: b.scope, completed_at: at, consent_version: cv, indicators: ind, context: ctx };
}
// ---- U6 actions + check-ins: strict allowlists, categorical only (no title, no amount, no free text). Return the clean fields or null.
const CADENCE = ['weekly', 'biweekly', 'monthly'], A_STATUS = ['active', 'paused', 'stopped'], ANSWERS = ['done', 'partial', 'not_yet', 'skipped'];
const DATE_RE = /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
function cleanAction(b) {
	if (!b || !/^ac_[a-z0-9]{6,16}$/.test(b.client_id) || !/^[a-z0-9-]{1,40}$/.test(b.template) || CADENCE.indexOf(b.cadence) < 0 || !DATE_RE.test(b.start)) return null;
	const cv = Number(b.consent_version); if (!Number.isInteger(cv) || cv < 1) return null;
	const act = b.activity == null || b.activity === '' ? '' : b.activity, ind = b.indicator == null ? '' : b.indicator;
	if (act && !ACT_RE.test(act)) return null; if (ind && !/^[a-z0-9_]{1,50}$/.test(ind)) return null;
	return { client_id: b.client_id, template: b.template, activity: act, indicator: ind, cadence: b.cadence, start: b.start, cal: b.cal === 'j' ? 'j' : 'g', status: 'active', consent_version: cv };
}
function cleanCheckin(b) {
	if (!b || !/^ck_[a-z0-9]{6,16}$/.test(b.client_id) || !/^ac_[a-z0-9]{6,16}$/.test(b.action) || !DATE_RE.test(b.due) || ANSWERS.indexOf(b.answer) < 0) return null;
	const at = Number(b.at); return { client_id: b.client_id, action: b.action, due: b.due, answer: b.answer, at: isFinite(at) ? at : 0 };
}
// ---- B1 plans: activation codes live in backend/plan-codes.json (never in the site bundle), grants in fc_plans.
const CODE_RE = /^[A-Z0-9_-]{3,20}$/, PREM_LANG_RE = /^(fa|en)$/, PREM_LESSON_RE = /^[a-z0-9_-]{1,100}$/, PREM_ID_RE = /^[a-z0-9-]{1,40}$/;
function normCode(c) { const t = String(c == null ? '' : c).trim().toUpperCase(); return CODE_RE.test(t) ? t : null; }
// codes: [{code, percent, days?, max_uses?}] -> {ok:true, entry} | {ok:false, status, error}
function checkCode(codes, raw, used) {
	const c = normCode(raw); if (!c) return { ok: false, status: 400, error: 'bad_code' };
	const hit = (codes || []).filter((x) => x && x.code === c)[0]; if (!hit) return { ok: false, status: 404, error: 'invalid_code' };
	if (Number(hit.percent) < 100) return { ok: false, status: 402, error: 'payment_required' };
	if (hit.max_uses && used >= hit.max_uses) return { ok: false, status: 410, error: 'code_exhausted' };
	return { ok: true, entry: { code: c, days: hit.days > 0 ? Math.floor(hit.days) : 365 } };
}
function expiresAt(now, days) { return days > 0 ? now + days * 86400000 : 0; }
function premiumPathOk(lang, lesson, id) { return PREM_LANG_RE.test(lang) && PREM_LESSON_RE.test(lesson) && PREM_ID_RE.test(id); }
module.exports = {
	normCode, checkCode, expiresAt, premiumPathOk,
	cleanAssessment, cleanAction, cleanCheckin, A_STATUS,
	saveActivityResult, saveActivityEvent,
	pub, nameOf, since,	checkBody, TYPES, LESSON_RE, TRUST_AFTER, RATE_10MIN, RATE_DAY,
	safe: (v) => safe(v, 0),
	strictKinds: ['game', 'worksheet'],
	okAid: (a) => typeof a === 'string' && /^a_[a-z0-9]{1,40}$/.test(a),
	clip: (s, n) => String(s == null ? '' : s).slice(0, n),
	json: (v, max) => { try { const s = JSON.stringify(v == null ? null : v); return s.length <= max ? JSON.parse(s) : null; } catch (_) { return null; } },
};
