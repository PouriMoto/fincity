// U6: "My actions" + check-ins, pure logic (no DOM). Device-first (localStorage fc:actions / fc:checkins); saving to the account is an explicit action.
// action  = { id:'ac_x', template, activity, indicator, cadence:'weekly'|'biweekly'|'monthly', start:'YYYY-MM-DD', cal:'j'|'g', status:'active'|'paused'|'stopped', label?, at }   label = the user's own name: NEVER leaves the device
// checkin = { id:'ck_x', action:'ac_x', due:'YYYY-MM-DD', answer:'done'|'partial'|'not_yet'|'skipped', at }   immutable: one per (action, due)
import { addDays, addMonths, diffDays, parse } from './cal.mjs';
export const CADENCES = ['weekly', 'biweekly', 'monthly'], STATUSES = ['active', 'paused', 'stopped'], ANSWERS = ['done', 'partial', 'not_yet', 'skipped'], CUES = ['morning', 'payday', 'shopping', 'evening', 'weekend'];
const rid = (p) => p + (globalThis.crypto?.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 12);
const okDate = (s) => typeof s === 'string' && !!parse(s) && /^20\d\d-/.test(s);

/** tpl from actions.json; opts {cadence?, start, cal, label?}. Returns {action} | {error}. */
export function buildAction(tpl, opts, now = Date.now()) {
	if (!tpl) return { error: 'template' };
	const cadence = opts.cadence || tpl.cadence;
	if (!CADENCES.includes(cadence)) return { error: 'cadence' };
	if (!okDate(opts.start)) return { error: 'start' };
	const a = { id: rid('ac_'), template: tpl.id, activity: tpl.activity, indicator: tpl.indicator, cadence, start: opts.start, cal: opts.cal === 'j' ? 'j' : 'g', status: 'active', at: now };
	const label = String(opts.label || '').trim().slice(0, 60); if (label) a.label = label;
	if (CUES.includes(opts.cue)) a.cue = opts.cue; // H1: device-only (never in the server payload)
	return { action: a };
}
/** All due dates of an action within [from, to] (inclusive), never before its start. Capped at 400. */
export function dueDates(a, from, to) {
	const out = []; if (!okDate(a.start) || !okDate(from) || !okDate(to)) return out;
	for (let k = 0; k < 2000 && out.length < 400; k++) {
		const d = a.cadence === 'monthly' ? addMonths(a.start, k, a.cal) : addDays(a.start, k * (a.cadence === 'weekly' ? 7 : 14));
		if (d > to) break; if (d >= from) out.push(d);
	}
	return out;
}
const answered = (checkins, id) => new Map(checkins.filter((c) => c.action === id).map((c) => [c.due, c.answer]));
/** The one check-in to ask now: the latest due date (within 21 days) if it is still unanswered. Older missed ones are silently let go: no guilt, no backlog. */
export function dueNow(a, checkins, today) {
	if (a.status !== 'active') return null;
	const got = answered(checkins, a.id), last = dueDates(a, addDays(today, -21), today).pop();
	return last && !got.has(last) ? last : null;
}
export const nextDue = (a, today) => (a.status === 'stopped' ? null : dueDates(a, addDays(today, 1), addDays(today, 70))[0] || null);
/** Calendar marks for [from, to]: [{iso, action, kind:'done'|'partial'|'not_yet'|'skipped'|'open'|'upcoming'}] (paused/stopped actions show only what was answered). */
export function marks(actions, checkins, from, to, today) {
	const out = [];
	for (const a of actions) {
		const got = answered(checkins, a.id);
		for (const [due, ans] of got) if (due >= from && due <= to) out.push({ iso: due, action: a.id, kind: ans });
		if (a.status !== 'active') continue;
		for (const d of dueDates(a, from, to)) if (!got.has(d)) out.push({ iso: d, action: a.id, kind: d > today ? 'upcoming' : 'open' });
	}
	return out;
}
/** Plain counts over the last `weeks` weeks: no score, no streak. */
export function trend(checkins, today, weeks = 8, actionId) {
	const from = addDays(today, -7 * weeks), t = { done: 0, partial: 0, not_yet: 0, skipped: 0, total: 0 };
	for (const c of checkins) { if (actionId && c.action !== actionId) continue; if (c.due < from || c.due > today) continue; t[c.answer]++; t.total++; }
	return t;
}
/** Append-only: a second answer for the same (action, due) is ignored; the existing one is never touched. */
export function addCheckin(list, action, due, answer, now = Date.now()) {
	if (!ANSWERS.includes(answer) || !okDate(due) || list.some((c) => c.action === action && c.due === due)) return list;
	return [...list, { id: rid('ck_'), action, due, answer, at: now }];
}
export const setStatus = (list, id, status) => (STATUSES.includes(status) ? list.map((a) => (a.id === id ? { ...a, status } : a)) : list);
export function sanitizeActions(raw) {
	if (!Array.isArray(raw)) return [];
	return raw.filter((a) => a && /^ac_[a-z0-9]{6,16}$/.test(a.id) && /^[a-z0-9-]{1,40}$/.test(a.template) && CADENCES.includes(a.cadence) && okDate(a.start) && STATUSES.includes(a.status)).map((a) => ({ ...a, cal: a.cal === 'j' ? 'j' : 'g', cue: CUES.includes(a.cue) ? a.cue : undefined })).slice(0, 50);
}
export function sanitizeCheckins(raw) {
	if (!Array.isArray(raw)) return [];
	const seen = new Set(); return raw.filter((c) => { const k = c && c.action + '|' + c.due; if (!c || !/^ck_[a-z0-9]{6,16}$/.test(c.id) || !/^ac_[a-z0-9]{6,16}$/.test(c.action) || !okDate(c.due) || !ANSWERS.includes(c.answer) || seen.has(k)) return false; seen.add(k); return true; }).slice(-1000);
}
/** Server payloads: categorical only. `label` is deliberately not here. */
export const toActionPayload = (a, consentVersion) => ({ client_id: a.id, template: a.template, activity: a.activity || '', indicator: a.indicator || '', cadence: a.cadence, start: a.start, cal: a.cal || 'g', consent_version: consentVersion });
export const toCheckinPayload = (c) => ({ client_id: c.id, action: c.action, due: c.due, answer: c.answer, at: c.at });
/** Merge what the server has into the device lists: union by id; the server's status wins; local-only labels are kept. */
export function mergeServer(actions, checkins, server) {
	const A = [...actions], seen = new Map(A.map((a, i) => [a.id, i]));
	for (const s of server.actions || []) { const a = { id: s.client_id, template: s.template, activity: s.activity, indicator: s.indicator, cadence: s.cadence, start: s.start, cal: s.cal === 'j' ? 'j' : 'g', status: s.status, at: 0 }; if (seen.has(a.id)) A[seen.get(a.id)] = { ...A[seen.get(a.id)], status: a.status }; else A.push(a); }
	let C = [...checkins]; for (const s of server.checkins || []) if (!C.some((c) => c.action === s.action && c.due === s.due)) C.push({ id: s.client_id, action: s.action, due: s.due, answer: s.answer, at: s.at });
	return { actions: sanitizeActions(A), checkins: sanitizeCheckins(C) };
}
export const daysUntil = (today, d) => diffDays(today, d);
