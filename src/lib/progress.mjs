// U7: pure logic of "compare with my past self" (no DOM, no storage). Nothing here writes or edits stored data.
// Inputs are the same shapes stored by U4-U6: baseline snapshots, session history entries, check-ins.
import { compare } from './baseline.mjs';

const DAY = 86400000;

/** Last two baseline snapshots (oldest first input) -> {prev, cur, items} | null. Never ranks or sums: one row per indicator. */
export function thenNow(list) {
	const s = [...list].sort((a, b) => a.at - b.at);
	if (s.length < 2) return null;
	const prev = s[s.length - 2], cur = s[s.length - 1];
	return { prev, cur, items: compare(prev, cur) };
}

/** Review is due when the newest snapshot is at least `days` old. No snapshot => not "due" (the next-step rule no_baseline covers it). */
export function reviewInfo(list, now, days) {
	if (!list.length) return { has: false, due: false, nextAt: null };
	const last = Math.max(...list.map((x) => x.at)), nextAt = last + days * DAY;
	return { has: true, due: now >= nextAt, nextAt };
}

/** Merge device history ({activityId: [{sid,v,t,d}]}) with server rows ([{sid,activity,version,created,data}]) by sid. Returns newest first. */
export function mergeSessions(local, server = []) {
	const m = new Map();
	for (const [activity, arr] of Object.entries(local || {})) for (const e of Array.isArray(arr) ? arr : []) {
		if (e && typeof e.sid === 'string') m.set(e.sid, { sid: e.sid, activity, version: e.v ?? 1, at: Number(e.t) || 0, bands: e.d && typeof e.d === 'object' ? e.d : null });
	}
	for (const r of server) {
		if (!r || typeof r.sid !== 'string' || m.has(r.sid)) continue;
		const at = Date.parse(String(r.created).replace(' ', 'T')) || 0, d = r.data && typeof r.data === 'object' ? (r.data.bands || r.data.flags || null) : null;
		m.set(r.sid, { sid: r.sid, activity: r.activity, version: r.version ?? 1, at, bands: d });
	}
	return [...m.values()].sort((a, b) => b.at - a.at);
}

/** Two newest sessions of one activity: per band key same/changed, or limited when the activity version differs. Bands are labels, so no up/down is claimed. */
export function compareSessions(sessions, activity) {
	const s = sessions.filter((x) => x.activity === activity).sort((a, b) => b.at - a.at);
	if (s.length < 2) return null;
	const cur = s[0], prev = s[1];
	if (cur.version !== prev.version) return { activity, status: 'limited', cur, prev, keys: [] };
	const keys = [...new Set([...Object.keys(prev.bands || {}), ...Object.keys(cur.bands || {})])];
	return { activity, status: 'ok', cur, prev, keys: keys.map((k) => ({ key: k, from: prev.bands?.[k] ?? null, to: cur.bands?.[k] ?? null, same: prev.bands?.[k] === cur.bands?.[k] })) };
}

/** Timeline of baseline snapshots + completed sessions, newest first, capped (default 30). */
export function timeline(snaps, sessions, limit = 30) {
	const ev = [...snaps.map((s) => ({ type: 'baseline', at: s.at, id: s.id })), ...sessions.map((s) => ({ type: 'session', at: s.at, id: s.sid, activity: s.activity, version: s.version }))];
	return ev.filter((e) => e.at > 0).sort((a, b) => b.at - a.at).slice(0, limit);
}

/** First matching rule wins. ctx = {hasBaseline, review:{due}, latest:{indicator:value}, doneActivities:Set|string[], actionDue:boolean}. */
export function nextStep(rules, ctx) {
	const done = ctx.doneActivities instanceof Set ? ctx.doneActivities : new Set(ctx.doneActivities || []);
	for (const r of rules) {
		const w = r.when;
		const hit = w.type === 'action_due' ? !!ctx.actionDue
			: w.type === 'no_baseline' ? !ctx.hasBaseline
			: w.type === 'indicator_low' ? ctx.hasBaseline && Number.isFinite(ctx.latest?.[w.indicator]) && ctx.latest[w.indicator] <= w.max
			: w.type === 'activity_not_done' ? !done.has(w.activity)
			: w.type === 'review_due' ? !!ctx.review?.due
			: w.type === 'fallback';
		if (hit) return r;
	}
	return null;
}

/** Latest value per indicator from the newest snapshot. */
export const latestValues = (list) => { const s = [...list].sort((a, b) => a.at - b.at).pop(); return s ? Object.fromEntries(s.indicators.map((i) => [i.id, i.value])) : {}; };
