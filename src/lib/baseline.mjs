// U5: pure logic of the baseline assessment (no DOM). Snapshots are immutable and append-only; nothing here ever edits a stored snapshot.
// Snapshot = { id:'as_xxxx', assessment:'baseline', version, scope:'baseline', at:ms, goal, income?, focus?, indicators:[{id, value, type:'self_report', source:'baseline', version}] }
export const GOAL_RE = /^[a-z_]{1,30}$/;

function rid() { const r = (globalThis.crypto?.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/[^a-z0-9]/gi, '').toLowerCase(); return 'as_' + r.slice(0, 14); }

/** answers = { goal, income?, focus?, items: { q_xxx: 1..4 } } -> {snapshot} | {error:'goal'|'items'} */
export function buildSnapshot(def, indicators, answers, now = Date.now()) {
	const reg = new Map(indicators.map((i) => [i.id, i]));
	if (!def.goals.some((g) => g.id === answers.goal)) return { error: 'goal' };
	const lo = def.scale[0].v, hi = def.scale[def.scale.length - 1].v, out = [];
	for (const it of def.items) {
		const v = answers.items?.[it.id];
		if (!Number.isInteger(v) || v < lo || v > hi) return { error: 'items' };
		out.push({ id: it.indicator, value: v, type: reg.get(it.indicator)?.construct_type ?? 'self_report', source: def.id, version: reg.get(it.indicator)?.version ?? 1 });
	}
	const income = def.incomePatterns.some((g) => g.id === answers.income) ? answers.income : undefined;
	const s = { id: rid(), assessment: def.id, version: def.version, scope: 'baseline', at: now, goal: answers.goal, indicators: out };
	if (income) s.income = income;
	if (answers.focus && GOAL_RE.test(String(answers.focus).replace(/-/g, '_'))) s.focus = String(answers.focus).slice(0, 40);
	return { snapshot: s };
}

/** Append without ever replacing: a snapshot whose id already exists is ignored. Returns the new list (newest last). */
export function appendSnapshot(list, snap) { return list.some((x) => x.id === snap.id) ? list : [...list, snap]; }

/** Per-indicator "then vs now" between two snapshots. An indicator is directly comparable only if id, indicator version, source and assessment version all match. */
export function compare(prev, cur) {
	const out = [];
	for (const c of cur.indicators) {
		const p = prev.indicators.find((x) => x.id === c.id);
		if (!p) { out.push({ id: c.id, status: 'new' }); continue; }
		const comparable = p.version === c.version && p.source === c.source && prev.version === cur.version;
		out.push({ id: c.id, status: comparable ? (c.value > p.value ? 'up' : c.value < p.value ? 'down' : 'same') : 'limited', from: p.value, to: c.value });
	}
	return out;
}

/** Normalizes whatever is in localStorage into a safe list (drops malformed entries). */
export function sanitizeList(raw) {
	if (!Array.isArray(raw)) return [];
	return raw.filter((s) => s && typeof s.id === 'string' && /^as_[a-z0-9]{6,20}$/.test(s.id) && Array.isArray(s.indicators) && Number.isFinite(s.at)).slice(-50);
}

/** Server payload: categorical values only. Exactly what POST /fc/assessment accepts. */
export function toPayload(s) {
	return { client_id: s.id, assessment_id: s.assessment, assessment_version: s.version, scope: s.scope, completed_at: s.at, consent_version: 1,
		indicators: s.indicators.map((i) => ({ id: i.id, v: i.value, t: i.type, s: i.source, ver: i.version })), context: { goal: s.goal, income: s.income || '', focus: s.focus || '' } };
}
