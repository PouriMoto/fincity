// D1: pure measurement rules of the competency map. No DOM, no storage. Levels are 1..4 or null (= not enough data). No overall score.
export const levelFromPct = (pct, cuts) => (pct < cuts[0] ? 1 : pct < cuts[1] ? 2 : pct < cuts[2] ? 3 : 4);
/** items: [{chosen:number|null, correct:number}] -> {level|null, n, pct} */
export function knowledgeLevel(items, rules) {
	const a = items.filter((x) => Number.isInteger(x.chosen));
	if (a.length < rules.minAnswers) return { level: null, n: a.length, pct: null };
	const pct = (a.filter((x) => x.chosen === x.correct).length / a.length) * 100;
	return { level: levelFromPct(pct, rules.cuts), n: a.length, pct: Math.round(pct) };
}
/** counts from actions.trend: {done, partial, not_yet, skipped, total}. Skipped answers are ignored (no guilt). */
export function behaviorLevel(c, rules) {
	const n = (c.done || 0) + (c.partial || 0) + (c.not_yet || 0);
	if (n < rules.minAnswers) return { level: null, n, pct: null };
	const pct = (((c.done || 0) + 0.5 * (c.partial || 0)) / n) * 100;
	return { level: levelFromPct(pct, rules.cuts), n, pct: Math.round(pct) };
}
/** Latest baseline snapshot -> level (1..4) of an indicator, else null. */
export function attitudeLevel(snapshot, id) {
	const v = snapshot?.indicators?.find((x) => x.id === id)?.value;
	return Number.isInteger(v) && v >= 1 && v <= 4 ? v : null;
}
/** list: [{axis, level|null, kind}] -> {knowledge, attitude, behavior} mean level or null. Categorical (quiz) and planned items never count. */
export function axisMeans(list) {
	const out = {};
	for (const ax of ['knowledge', 'attitude', 'behavior']) {
		const v = list.filter((x) => x.axis === ax && x.level != null && x.kind !== 'quiz' && x.kind !== 'planned').map((x) => x.level);
		out[ax] = v.length ? Math.round((v.reduce((s, y) => s + y, 0) / v.length) * 10) / 10 : null;
	}
	return out;
}
/** prev/cur: {indicatorId: level}. Counts indicators that rose. Falls are never reported as failures. */
export const improved = (prev, cur) => Object.keys(cur).filter((k) => prev[k] != null && cur[k] != null && cur[k] > prev[k]).length;
/** Append-only visit log: one entry per ~20 h, newest last, max 30. */
export function pushSnap(list, levels, now, gapMs = 20 * 3600e3) {
	const last = list[list.length - 1];
	if (last && now - last.t < gapMs) return list;
	return [...list, { t: now, l: levels }].slice(-30);
}
/** First live indicator with no level yet (registry order): the suggested next step. Accepts `kind` or `measure.kind`. Quiz is last (categorical). */
const kindOf = (i) => i.kind ?? i.measure?.kind;
export const nextStep = (indicators, levels) => {
	const open = indicators.filter((i) => i.status === 'live' && levels[i.id] == null);
	return open.find((i) => kindOf(i) !== 'quiz') ?? open[0] ?? null;
};
