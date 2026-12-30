// P1: pure helpers for the profile "My path" tab and the games card. Device data only (bands, counts, dates). No scores.
import { improved } from './competency.mjs';
export const BAND_LEVEL = { low: 1, mid: 2, high: 3 };
const bandOf = (s) => { const d = s && s.d; const b = d && typeof d === 'object' ? d.result : null; return b in BAND_LEVEL ? b : null; };
/** history: [{sid, v, t, d}] oldest first (FC.session history). */
export function gameSummary(history) {
	const h = (history || []).filter((x) => x && Number.isFinite(x.t));
	const bands = h.map(bandOf), levels = bands.filter(Boolean).map((b) => BAND_LEVEL[b]);
	const best = levels.length ? ['low', 'mid', 'high'][Math.max(...levels) - 1] : null;
	return { plays: h.length, last: bands.length ? bands[bands.length - 1] : null, best, series: bands.slice(-8), lastAt: h.length ? h[h.length - 1].t : null };
}
const dayKey = (t) => new Date(t).toISOString().slice(0, 10);
/** src: {sessions:{activityId:[...]}, snaps:[{t,l}], checkins:[{due,answer}], assessments:[{at}]} -> events newest first. */
export function buildTimeline(src, limit = 60) {
	const ev = [];
	for (const [id, list] of Object.entries(src.sessions || {})) for (const s of list || []) if (Number.isFinite(s.t)) ev.push({ t: s.t, kind: id.endsWith('.worksheet') ? 'worksheet' : id.endsWith('.game') ? 'game' : 'activity', id, band: bandOf(s) });
	(src.snaps || []).forEach((s, i, a) => ev.push({ t: s.t, kind: 'map', first: i === 0, n: i ? improved(a[i - 1].l || {}, s.l || {}) : 0 }));
	(src.assessments || []).forEach((a) => Number.isFinite(a.at) && ev.push({ t: a.at, kind: 'baseline' }));
	const byDay = {};
	for (const c of src.checkins || []) if (c && /^\d{4}-\d{2}-\d{2}$/.test(c.due) && c.answer !== 'skipped') byDay[c.due] = (byDay[c.due] || 0) + 1;
	for (const [due, n] of Object.entries(byDay)) ev.push({ t: Date.parse(due + 'T12:00:00Z'), kind: 'checkin', n });
	return ev.sort((a, b) => b.t - a.t).slice(0, limit).map((e) => ({ ...e, day: dayKey(e.t) }));
}
