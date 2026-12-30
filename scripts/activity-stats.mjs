// U6: pure aggregation of activity events (fc_events rows: {event, data}) into per-activity stats. Used by `npm run report`.
// Counts are per session (data.sid), so a retry or a double-fired event is never counted twice.
const kind = (e) => String(e.event || '').replace(/^(worksheet|game)_/, '');
export function activityStats(events) {
	const out = {}, A = (id) => (out[id] ??= { starts: new Set(), completes: new Set(), abandons: new Set(), secs: [], steps: {}, abandonAt: {}, picks: {}, stats: {} });
	const bump = (o, k, sid) => { (o[k] ??= new Set()).add(sid); };
	for (const e of events) {
		const d = e.data || {}, id = d.a, sid = d.sid; if (!id || !sid) continue; const k = kind(e), a = A(id);
		if (k === 'activity_start') a.starts.add(sid);
		else if (k === 'activity_complete') { a.completes.add(sid); if (Number.isFinite(d.sec)) a.secs.push(d.sec); }
		else if (k === 'activity_abandon') { if (!a.abandons.has(sid)) { a.abandons.add(sid); a.abandonAt[d.at || 'start'] = (a.abandonAt[d.at || 'start'] || 0) + 1; } }
		else if (k === 'step' && d.s) bump(a.steps, d.s, sid);
		else if (k === 'field_filled' && d.f) { const v = d.choice ?? d.band ?? 'filled'; bump((a.picks[d.f] ??= {}), v, sid); }
		else if (k === 'stat' && d.n) { const v = d.b ?? d.x; if (v !== undefined) bump((a.stats[d.n] ??= {}), v, sid); }
	}
	const n = (m) => Object.fromEntries(Object.entries(m).map(([k, s]) => [k, s.size]));
	return Object.fromEntries(Object.entries(out).map(([id, a]) => [id, {
		starts: a.starts.size, completes: a.completes.size, abandons: a.abandons.size,
		avgSec: a.secs.length ? Math.round(a.secs.reduce((x, y) => x + y, 0) / a.secs.length) : null,
		steps: n(a.steps), abandonAt: a.abandonAt,
		picks: Object.fromEntries(Object.entries(a.picks).map(([f, m]) => [f, n(m)])), stats: Object.fromEntries(Object.entries(a.stats).map(([f, m]) => [f, n(m)])),
	}]));
}
