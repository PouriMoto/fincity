// H1 (pure, no DOM): staged unlock, votes, 7-day strip, milestones, "why" notes, behaviour report. Everything device-only.
import { addDays, diffDays, weekdayG } from './cal.mjs';
import { marks } from './actions.mjs';

export const WHYS = ['time', 'forgot', 'hard', 'other'];
export const MILESTONES = [1, 3, 5, 10];

/** Lessons read on this device (fa/en copies of one lesson count once). store = localStorage-like. */
export function readCount(store) {
	const s = new Set();
	for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && k.startsWith('fc:lesson:') && store.getItem(k) === 'true') s.add(k.slice(10).replace(/^\/(fa|en)\//, '')); }
	return s.size;
}
/** 1: one habit. 2 (>=3 lessons): 3 habits + cue. 3 (>=5 lessons): calendar open + full report. */
export const level = (n) => (n >= 5 ? 3 : n >= 3 ? 2 : 1);
export const slots = (lv) => (lv === 1 ? 1 : lv === 2 ? 3 : 6);
export const activeCount = (actions) => actions.filter((a) => a.status === 'active').length;

/** A vote = a done or partial check-in (never lost, never reset: no streaks). */
export const votes = (checkins) => checkins.filter((c) => c.answer === 'done' || c.answer === 'partial').length;
export const reached = (n) => MILESTONES.filter((m) => n >= m);

/** Last 7 days ending today: kind = done | partial | miss | due | '' */
export function week(actions, checkins, today) {
	const from = addDays(today, -6), mk = marks(actions, checkins, from, today, today), out = [];
	for (let i = 0; i < 7; i++) {
		const d = addDays(from, i), k = mk.filter((m) => m.iso === d).map((m) => m.kind);
		out.push({ iso: d, kind: k.includes('done') ? 'done' : k.includes('partial') ? 'partial' : k.includes('open') ? 'due' : k.some((x) => x === 'not_yet' || x === 'skipped') ? 'miss' : '' });
	}
	return out;
}

/** Attach a one-tap reason to a not_yet check-in (device-only extra field; the answer itself stays immutable). */
export function setWhy(list, id, why) {
	if (!WHYS.includes(why)) return list;
	return list.map((c) => (c.id === id && c.answer === 'not_yet' && !c.why ? { ...c, why } : c));
}

const best = (groups, minN = 2) => {
	let top = null;
	for (const [k, v] of Object.entries(groups)) { if (v.n < minN) continue; const r = v.score / v.n; if (!top || r > top.r) top = { k, r, n: v.n }; }
	return top && top.r > 0 ? top.k : null;
};
const sc = (a) => (a === 'done' ? 1 : a === 'partial' ? 0.5 : 0);

/** Behaviour report: categorical keys only (copy is chosen by the UI). tplIdentity: {templateId: identityId}. */
export function report(actions, checkins, today, tplIdentity = {}) {
	const from = addDays(today, -55), cs = checkins.filter((c) => c.answer !== 'skipped' && c.due >= from && c.due <= today);
	const n = cs.length;
	const last = checkins.length ? checkins.map((c) => c.due).sort().pop() : null;
	const comeback = !!last && diffDays(last, today) >= 5 && actions.some((a) => a.status === 'active');
	if (n < 3) return { stage: 'few', n, comeback };
	const rate = (list) => (list.length ? list.reduce((s, c) => s + sc(c.answer), 0) / list.length : 0);
	const r = rate(cs), band = r < 0.25 ? 'start' : r < 0.5 ? 'onway' : r < 0.75 ? 'steady' : 'strong';
	const mid = addDays(today, -27), recent = cs.filter((c) => c.due > mid), older = cs.filter((c) => c.due <= mid);
	const trend = recent.length >= 2 && older.length >= 2 ? (rate(recent) - rate(older) >= 0.15 ? 'up' : rate(older) - rate(recent) >= 0.15 ? 'dip' : 'same') : 'same';
	const byDay = {}, byCue = {}, byId = {}, why = {};
	const act = Object.fromEntries(actions.map((a) => [a.id, a]));
	cs.forEach((c) => {
		const a = act[c.action], s = sc(c.answer);
		if (s > 0) { const w = weekdayG(c.due); byDay[w] = (byDay[w] || 0) + 1; }
		if (a?.cue) { (byCue[a.cue] ||= { n: 0, score: 0 }); byCue[a.cue].n++; byCue[a.cue].score += s; }
		const id = a && tplIdentity[a.template]; if (id) { (byId[id] ||= { n: 0, score: 0 }); byId[id].n++; byId[id].score += s; }
		if (c.answer === 'not_yet' && c.why) why[c.why] = (why[c.why] || 0) + 1;
	});
	const dayTop = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
	const whyTop = Object.entries(why).sort((a, b) => b[1] - a[1])[0];
	// a cue is only worth naming when at least two different cues (or cue vs no cue) can be compared
	const cueKeys = Object.keys(byCue);
	return { stage: 'ok', n, band, trend, comeback,
		bestDay: dayTop && dayTop[1] >= 2 ? Number(dayTop[0]) : null,
		bestCue: cueKeys.length >= 2 ? best(byCue) : null,
		bestIdentity: Object.keys(byId).length >= 2 ? best(byId) : null,
		obstacle: whyTop && whyTop[1] >= 2 ? whyTop[0] : null };
}

/** Last n weeks (oldest first) for one action: kind = done | partial | miss | ''. Week = 7 days ending today-7*i. */
export function weekBars(checkins, actionId, today, n = 8) {
	const out = [];
	for (let i = n - 1; i >= 0; i--) {
		const to = addDays(today, -7 * i), from = addDays(to, -6), k = checkins.filter((c) => c.action === actionId && c.due >= from && c.due <= to).map((c) => c.answer);
		out.push({ to, kind: k.includes('done') ? 'done' : k.includes('partial') ? 'partial' : k.some((x) => x === 'not_yet' || x === 'skipped') ? 'miss' : '' });
	}
	return out;
}
/** Votes per competency domain (a habit's domain comes from its lesson). Only domains that have a habit appear, even with 0 votes. */
export function byDomain(actions, checkins, tplDomain) {
	const m = {};
	actions.forEach((a) => { const d = tplDomain[a.template]; if (d) m[d] ||= 0; });
	checkins.forEach((c) => { const a = actions.find((x) => x.id === c.action), d = a && tplDomain[a.template]; if (d && (c.answer === 'done' || c.answer === 'partial')) m[d] = (m[d] || 0) + 1; });
	return Object.entries(m).map(([domain, votes]) => ({ domain, votes })).sort((x, y) => y.votes - x.votes);
}
