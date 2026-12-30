/* Finance City SDK (S10). Same-origin script for worksheets and games. Docs: docs/ai/MEASUREMENT.md
 *   <script src="/fc-sdk.js" defer></script>
 *   FC.track(name, data)      event (names are prefixed game_/worksheet_ by the caller or the bridge)
 *   FC.result(kind, ref, data) kind 'game'|'worksheet'; data = bands/flags/small ints only (see sanitize)
 *   FC.save(key, value) / FC.load(key) -> Promise   device-local state (framed games: kept by the parent page)
 *   FC.band(value, edges, labels) -> label           turn a number into a band so the raw value never leaves the device
 *   FC.game.start() / FC.game.end(data)              game lifecycle events
 * Activity contract v1 (U3, adapter over the calls above; docs/ai/MEASUREMENT.md):
 *   FC.session.start({activity, version, type?, ref?}) -> {sid}   one session per run; emits <worksheet|game>_activity_start
 *   FC.session.complete({bands, flags, ...small values}) -> Promise   emits ..._activity_complete + FC.result(kind, ref, {done, v, sid, ...}) (never raw values)
 *   FC.session.fail(code) / .get() / .history(activityId)          history = local list of finished sessions on this device (bands only)
 *   FC.event(name, data)                                            FC.track with {a: activity id, v, sid} added; name prefixed worksheet_/game_
 *   FC.state.get(key) / FC.state.set(key, value) -> Promise         FC.load/FC.save scoped to the activity (device-local)
 * Advanced worksheets / games (single file or SPA, U6): start the session, then report what happens with three one-liners; everything is sanitized the same way.
 *   FC.step('goal', 2, 10)                          wizard step reached (deduped per session; the last step is recorded if the visitor leaves: activity_abandon)
 *   FC.pick('goalTerm', value, {opts:['short','mid','long']})   a choice from a fixed list is sent as-is; {edges:[..],labels:[..]} sends a band; neither => only "filled". Free text never leaves.
 *   FC.stat('level', 3) / FC.stat('score', 840, {edges:[300,600],labels:['low','mid','high']})   small numbers or bands; kept per session and added to the final result as {stats:{...}} on complete()
 *   FC.action.href('money-meeting')                 link to "My actions" with that template preselected; body data-fc-action="<template>" or "<a>,<b>" (max 2 habits) shows it automatically after complete(); a click emits habit_offer_click
 * Worksheets: put data-fc-ws="<path>/<slug>-<lang>" on <body> and data-fc="<field>" on inputs (auto-init).
 * Framed (game iframe): everything goes to the parent through postMessage ({fc:1,...}); the parent (Game.astro) is the only one that talks to the server.
 * Top-level (worksheet tab): reads the anonymous id and API url the site stored in localStorage and sends events itself. */
(function () {
	'use strict';
	var framed = window.parent !== window;
	var API = '', seq = 0, pending = {};

	// ---- sanitize: nothing that looks like a raw financial value or free text leaves the device
	function clean(v, depth) {
		depth = depth || 0;
		if (typeof v === 'boolean') return v;
		if (typeof v === 'number') return isFinite(v) && Math.abs(v) <= 1000 && Math.floor(v) === v ? v : undefined; // small whole numbers only (score, pct, counts)
		if (typeof v === 'string') return v.length <= 40 ? v : undefined;
		if (depth >= 2 || v === null || typeof v !== 'object') return undefined;
		var out = Array.isArray(v) ? [] : {}, n = 0;
		for (var k in v) {
			if (!Object.prototype.hasOwnProperty.call(v, k) || n >= 30) continue;
			var c = clean(v[k], depth + 1);
			if (c === undefined) { if (window.console) console.warn('[FC] dropped value for "' + k + '" (not a band/flag/small int)'); continue; }
			if (Array.isArray(out)) out.push(c); else out[k] = c; n++;
		}
		return out;
	}

	// ---- bridge (framed)
	function call(type, payload) {
		return new Promise(function (resolve) {
			var id = ++seq; pending[id] = resolve;
			window.parent.postMessage(Object.assign({ fc: 1, id: id, type: type }, payload), '*');
			setTimeout(function () { if (pending[id]) { delete pending[id]; resolve(null); } }, 3000);
		});
	}
	window.addEventListener('message', function (e) {
		var m = e.data; if (!m || m.fc !== 1 || !m.reply || e.source !== window.parent) return;
		var r = pending[m.reply]; if (r) { delete pending[m.reply]; r(m.value === undefined ? null : m.value); }
	});

	// ---- direct (top-level page of the same site)
	function ls(k, v) { try { if (v === undefined) { var x = localStorage.getItem('fc:' + k); return x ? JSON.parse(x) : null; } localStorage.setItem('fc:' + k, JSON.stringify(v)); } catch (_) { /* blocked */ } return null; }
	function aid() { try { var id = localStorage.getItem('fc:aid'); if (!id) { id = 'a_' + (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 20); localStorage.setItem('fc:aid', id); } return id; } catch (_) { return 'a_noop'; } }
	function flush() {
		API = API || ls('api') || ''; if (!API) return;
		var q = ls('queue') || []; if (!q.length) return; ls('queue', []);
		var au = ls('auth'), eh = { 'content-type': 'application/json' }; if (au && au.token) eh.Authorization = au.token;
		fetch(API + '/fc/events', { method: 'POST', headers: eh, credentials: 'omit', keepalive: true, body: JSON.stringify({ aid: aid(), events: q }) })
			.catch(function () { ls('queue', q.concat(ls('queue') || []).slice(-200)); });
	}
	var timer; function schedule() { clearTimeout(timer); timer = setTimeout(flush, 1500); }

	// ---- activity contract v1 (U3): thin layer over track/result/save/load. Legacy callers keep working unchanged.
	var ID_RE = /^[a-z0-9-]+\.[a-z0-9-]+\.(worksheet|simulation|game)$/, act = null;
	function newSid() { return 's_' + (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 14); }
	function pre() { return act && act.type === 'worksheet' ? 'worksheet_' : 'game_'; } // the server sanitizes only worksheet_/game_ events
	function ctx() { return act ? { a: act.id, v: act.version, sid: act.sid } : {}; }
	function refOf(o) { if (o.ref) return String(o.ref); return o.activity.split('.').slice(0, 2).join('/'); }
	function stateKey(k) { return framed ? 's:' + String(k).slice(0, 36) : 'act:' + (act ? act.id : 'x') + ':' + String(k).slice(0, 36); } // framed: the parent already namespaces per game

	// D5: local use is free, saving history needs an account. Shown once per completed session to anonymous users, only when the site has a backend.
	function signupPrompt() {
		try {
			if (framed || ls('auth') || !(ls('api')) || !document.body || document.getElementById('fc-save-prompt')) return;
			var fa = (act && /-fa$/.test(act.ref)) || /^fa/i.test(document.documentElement.lang || ''), lang = fa ? 'fa' : 'en';
			var bar = document.createElement('div'); bar.id = 'fc-save-prompt'; bar.setAttribute('role', 'status'); bar.dir = fa ? 'rtl' : 'ltr';
			bar.style.cssText = 'position:fixed;inset:auto 0 0 0;background:#0f766e;color:#fff;padding:10px 14px;font:14px/1.5 system-ui,Vazirmatn,sans-serif;display:flex;gap:10px;align-items:center;justify-content:space-between;z-index:9';
			var t = document.createElement('span'); t.textContent = fa ? 'نتیجه فقط روی همین دستگاه ماند. برای ذخیره‌ی تاریخچه و مقایسه با دفعه‌ی قبل، ثبت‌نام کن.' : 'This result stays on this device. Sign up to save your history and compare with last time.';
			var a = document.createElement('a'); a.href = '/' + lang + '/account/'; a.textContent = fa ? 'ثبت‌نام / ورود' : 'Sign up / log in'; a.style.cssText = 'color:#fff;font-weight:700;white-space:nowrap';
			var x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', fa ? 'بستن' : 'Close'); x.style.cssText = 'background:none;border:0;color:#fff;font-size:20px;cursor:pointer'; x.onclick = function () { bar.remove(); };
			var st = document.createElement('style'); st.textContent = '@media print{#fc-save-prompt{display:none}}';
			bar.appendChild(t); bar.appendChild(a); bar.appendChild(x); bar.appendChild(st); document.body.appendChild(bar);
		} catch (_) { /* cosmetic */ }
	}

	function slug(x, n) { return String(x == null ? '' : x).toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, n || 30); }
	// D5-safe: a value is sent only if it is on the allow-list, or turned into a band, or reduced to "filled"
	function valueOf(value, o) {
		o = o || {};
		if (o.opts && o.opts.length) { var sv = String(value); return o.opts.indexOf(sv) >= 0 && sv.length <= 40 ? { choice: sv } : { filled: true }; }
		if (o.edges) { var n = typeof value === 'number' ? value : parseFloat(String(value).replace(/[\u06f0-\u06f9]/g, function (d) { return d.charCodeAt(0) - 0x6f0; }).replace(/[^\d.\-]/g, '')); return isFinite(n) ? { band: FC.band(n, o.edges, o.labels) } : { filled: true }; }
		return { filled: true };
	}
	function langOf() { return (act && /-fa$/.test(act.ref)) || /^fa/i.test(document.documentElement.lang || '') ? 'fa' : 'en'; }
	// after complete(): body data-fc-action="<template id>" offers "add this as an action" (links to the My actions page with the template preselected)
	function actionPrompt() {
		try {
			var raw = document.body && document.body.getAttribute('data-fc-action');
			var tpls = String(raw || '').split(',').map(function (x) { return x.trim(); }).filter(function (x) { return /^[a-z0-9-]{1,40}$/.test(x); }).slice(0, 2); // W1: 1-2 habit templates
			if (framed || !tpls.length || document.getElementById('fc-action-prompt')) return;
			var fa = langOf() === 'fa', bar = document.createElement('div'); bar.id = 'fc-action-prompt'; bar.setAttribute('role', 'status'); bar.dir = fa ? 'rtl' : 'ltr';
			bar.style.cssText = 'position:fixed;inset:auto 0 3.1rem 0;background:#134e4a;color:#fff;padding:10px 14px;font:14px/1.5 system-ui,Vazirmatn,sans-serif;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;z-index:9';
			var t = document.createElement('span'); t.textContent = fa ? 'می‌خواهی این را به یک عادت کوچک تبدیل کنی؟ (اختیاری)' : 'Turn this into a small habit? (optional)';
			bar.appendChild(t);
			tpls.forEach(function (tpl, i) {
				var a = document.createElement('a'); a.href = FC.action.href(tpl); a.textContent = tpls.length === 1 ? (fa ? 'افزودن به کارهای من' : 'Add to My actions') : (fa ? 'عادت ' + ['۱', '۲'][i] : 'Habit ' + (i + 1)); a.setAttribute('data-tpl', tpl); a.style.cssText = 'color:#fff;font-weight:700;white-space:nowrap';
				a.addEventListener('click', function () { try { FC.event('habit_offer_click', { tpl: tpl }); } catch (_) { /* cosmetic */ } });
				bar.appendChild(a);
			});
			var x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', fa ? 'بستن' : 'Close'); x.style.cssText = 'background:none;border:0;color:#fff;font-size:20px;cursor:pointer'; x.onclick = function () { bar.remove(); };
			var st = document.createElement('style'); st.textContent = '@media print{#fc-action-prompt{display:none}}';
			bar.appendChild(x); bar.appendChild(st); document.body.appendChild(bar);
		} catch (_) { /* cosmetic */ }
	}

	var FC = {
		track: function (name, data) {
			name = String(name).toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 40); data = clean(data || {}) || {};
			if (framed) { call('track', { name: name, data: data }); return; }
			var q = ls('queue') || []; q.push({ e: name, d: data, t: Date.now(), p: location.pathname }); ls('queue', q.slice(-200)); schedule();
		},
		result: function (kind, ref, data) {
			if (kind !== 'game' && kind !== 'worksheet') throw new Error('FC.result: kind must be game or worksheet');
			data = clean(data || {}) || {};
			if (framed) return call('result', { kind: kind, ref: String(ref), data: data });
			ls(kind + ':' + ref, data);
			API = API || ls('api') || ''; if (!API) return Promise.resolve(null);
			var auth = ls('auth'), h = { 'content-type': 'application/json' }; if (auth && auth.token) h.Authorization = auth.token;
			return fetch(API + '/fc/result', { method: 'POST', headers: h, keepalive: true, body: JSON.stringify({ aid: aid(), kind: kind, ref: String(ref), data: data }) }).catch(function () {});
		},
		save: function (key, value) { return framed ? call('save', { key: String(key), value: value }) : Promise.resolve(ls('sdk:' + key, value)); },
		load: function (key) { return framed ? call('load', { key: String(key) }) : Promise.resolve(ls('sdk:' + key)); },
		band: function (value, edges, labels) {
			var n = Number(value); if (!isFinite(n)) return 'na'; var i = 0; while (i < edges.length && n >= edges[i]) i++;
			return labels && labels[i] ? labels[i] : 'b' + i;
		},
		session: {
			start: function (o) {
				o = o || {}; var id = String(o.activity || '');
				if (!ID_RE.test(id) || id.length > 40) { if (window.console) console.warn('[FC] session.start: bad activity id "' + id + '"'); return null; }
				if (act && act.id === id && !act.done) return { sid: act.sid }; // idempotent while a session is running
				act = { id: id, version: Math.max(1, parseInt(o.version, 10) || 1), type: id.split('.')[2], sid: newSid(), t0: Date.now(), done: false, steps: {}, last: '', stats: {}, picks: {}, ab: false };
				act.kind = act.type === 'worksheet' ? 'worksheet' : 'game'; act.ref = refOf({ ref: o.ref, activity: id });
				FC.track(pre() + 'activity_start', ctx()); return { sid: act.sid };
			},
			complete: function (data) {
				if (!act || act.done) return Promise.resolve(null); act.done = true;
				var d = clean(data || {}) || {}, sec = Math.min(1000, Math.round((Date.now() - act.t0) / 1000));
				if (Object.keys(act.stats).length && !d.stats) d.stats = act.stats;
				FC.track(pre() + 'activity_complete', Object.assign({ sec: sec }, ctx()));
				try { var h = ls('sessions:' + act.id) || []; h.push({ sid: act.sid, v: act.version, t: Date.now(), d: d.bands || d.flags || null }); ls('sessions:' + act.id, h.slice(-20)); } catch (_) { /* quota */ }
				signupPrompt(); actionPrompt();
				return FC.result(act.kind, act.ref, Object.assign({ done: true, a: act.id, v: act.version, sid: act.sid }, d));
			},
			fail: function (code) { if (!act || act.done) return; act.done = true; FC.track(pre() + 'activity_fail', Object.assign({ code: String(code || 'error').slice(0, 20) }, ctx())); },
			get: function () { return act ? { activity: act.id, version: act.version, sid: act.sid, type: act.type, done: act.done } : null; },
			history: function (id) { return ls('sessions:' + id) || []; },
		},
		event: function (name, data) { var n = String(name).toLowerCase().replace(/[^a-z0-9_]/g, '_'); FC.track(pre() + n, Object.assign({}, clean(data || {}) || {}, ctx())); },
		step: function (id, i, n) {
			if (!act || act.done) return; var k = slug(id, 30); if (!k) return;
			act.last = k + ':' + (parseInt(i, 10) || 0); if (act.steps[k]) return; act.steps[k] = 1;
			var d = { s: k }; if (isFinite(i)) d.i = Math.max(0, Math.min(99, Math.floor(i))); if (isFinite(n)) d.n = Math.max(0, Math.min(99, Math.floor(n))); FC.event('step', d);
		},
		pick: function (field, value, o) {
			var f = slug(field, 30); if (!f) return null; var v = valueOf(value, o);
			if (act && !act.done) { var key = f + '=' + (v.choice || v.band || 'x'); if (act.picks[key]) return v.choice || v.band || null; act.picks[key] = 1; }
			var d = { f: f }; Object.keys(v).forEach(function (k) { d[k] = v[k]; });
			if (act && act.type === 'worksheet') d.ws = act.ref; FC.event('field_filled', d); return v.choice || v.band || null;
		},
		stat: function (name, value, o) {
			var k = slug(name, 24); if (!k) return null; var v = o && o.edges ? FC.band(value, o.edges, o.labels) : (typeof value === 'number' && isFinite(value) && Math.abs(value) <= 1000 ? Math.round(value) : (typeof value === 'string' && value.length <= 40 ? value : undefined));
			if (v === undefined) return null; if (act && !act.done && (Object.keys(act.stats).length < 20 || k in act.stats)) act.stats[k] = v;
			/* x, not v: ctx() already uses v for the activity version */ FC.event('stat', (function () { var d = { n: k }; d[typeof v === 'number' ? 'x' : 'b'] = v; return d; })()); return v;
		},
		action: { href: function (tpl) { return '/' + langOf() + '/actions/?new=' + encodeURIComponent(String(tpl).slice(0, 40)); } },
		state: {
			get: function (key) { return FC.load(stateKey(key)); },
			set: function (key, value) { return FC.save(stateKey(key), value); },
		},
		game: { start: function () { FC.track('game_start'); }, end: function (data) { FC.track('game_end', data); } },
		clean: clean,
	};
	window.FC = FC;
	// leaving without finishing: one small event with the last step reached and the seconds spent (never any answers)
	function abandon() { if (!act || act.done || act.ab || Date.now() - act.t0 < 5000) return; act.ab = true; FC.event('activity_abandon', { sec: Math.min(1000, Math.round((Date.now() - act.t0) / 1000)), at: act.last || 'start' }); if (!framed) flush(); }
	window.addEventListener('pagehide', abandon);

	// ---- worksheet auto-init: values stay in this browser; the server only sees bands / counts / flags
	function worksheet(ws) {
		var fields = [].slice.call(document.querySelectorAll('[data-fc]'));
		var store = ls('ws:' + ws) || {}, filled = {}, done = !!(ls('worksheet:' + ws) || {}).done;
		function isFilled(el) { return el.type === 'checkbox' ? el.checked : String(el.value || '').trim() !== ''; }
		function bandOf(el) { var e = el.getAttribute('data-fc-band'); if (!e || el.type !== 'number' && el.type !== 'text') return undefined; var labels = (el.getAttribute('data-fc-labels') || '').split(',').filter(Boolean); return FC.band(parseFloat(String(el.value).replace(/[\u06f0-\u06f9]/g, function (d) { return d.charCodeAt(0) - 0x6f0; }).replace(/[\u0660-\u0669]/g, function (d) { return d.charCodeAt(0) - 0x660; }).replace(/[^\d.\-]/g, '')), e.split(',').map(Number), labels); }
		fields.forEach(function (el) {
			var k = el.getAttribute('data-fc'), v = store[k];
			if (v !== undefined) { if (el.type === 'checkbox') el.checked = !!v; else el.value = v; if (isFilled(el)) filled[k] = 1; }
			function on() {
				store[k] = el.type === 'checkbox' ? el.checked : el.value; ls('ws:' + ws, store);   // device only
				if (isFilled(el) && !filled[k]) { filled[k] = 1; var d = { ws: ws, f: k }, b = bandOf(el); if (b) d.band = b; FC.track('worksheet_field_filled', d); }
				if (!isFilled(el)) delete filled[k];
				check();
			}
			el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'blur', on);
		});
		var actId = document.body.getAttribute('data-fc-activity');
		if (actId) FC.session.start({ activity: actId, version: document.body.getAttribute('data-fc-version'), ref: ws });
		function check() {
			var req = fields.filter(function (el) { return !el.hasAttribute('data-fc-optional'); });
			if (done || !req.length || !req.every(isFilled)) return; done = true;
			var bands = {}; fields.forEach(function (el) { var b = bandOf(el); if (b && isFilled(el)) bands[el.getAttribute('data-fc')] = b; });
			var d = { ws: ws, filled: req.length, total: fields.length };
			FC.track('worksheet_complete', d);
			if (FC.session.get()) FC.session.complete({ filled: req.length, total: fields.length, bands: bands }); // activity page: same result + v/sid
			else FC.result('worksheet', ws, { done: true, filled: req.length, total: fields.length, bands: bands });
		}
		FC.track('worksheet_open', { ws: ws });
		window.addEventListener('beforeprint', function () { FC.track('worksheet_print', { ws: ws }); });
		[].forEach.call(document.querySelectorAll('[data-fc-print]'), function (b) { b.addEventListener('click', function () { window.print(); }); });
		window.addEventListener('pagehide', flush);
		check();
	}
	function init() { var ws = document.body && document.body.getAttribute('data-fc-ws'); if (ws) worksheet(ws); }
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
