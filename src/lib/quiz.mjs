// Q1: pure logic (quiz scoring, popup rule, phone check). Tested in test:q1. No storage here.
const ORDER = ['saver', 'spender', 'investor', 'giver'];
/** answers: array of option index (0-3) or null per question. Returns null until all answered. Ties -> the type picked LAST among the tied (latest instinct), then ORDER. */
export function scoreQuiz(questions, answers) {
	if (answers.length < questions.length || answers.some((a) => a == null)) return null;
	const n = Object.fromEntries(ORDER.map((t) => [t, 0])); const last = {};
	questions.forEach((q, i) => { const t = q.options[answers[i]].type; n[t]++; last[t] = i; });
	const max = Math.max(...Object.values(n));
	const tied = ORDER.filter((t) => n[t] === max);
	tied.sort((a, b) => last[b] - last[a] || ORDER.indexOf(a) - ORDER.indexOf(b));
	return { type: tied[0], counts: n };
}
/** Popup rule (Q1): show after 15s unless member, dismissed, or a lesson was already started. */
export function shouldShowPopup({ isMember, dismissed, lessonStarted, onQuiz, presenceMs }) {
	return !isMember && !dismissed && !lessonStarted && !onQuiz && presenceMs >= 15000;
}
const FA = '۰۱۲۳۴۵۶۷۸۹', AR = '٠١٢٣٤٥٦٧٨٩';
export function normPhone(s) {
	const d = String(s || '').replace(/[۰-۹]/g, (c) => FA.indexOf(c)).replace(/[٠-٩]/g, (c) => AR.indexOf(c)).replace(/[\s\-()]/g, '');
	const m = d.match(/^(?:\+98|0098|98|0)?(9\d{9})$/);
	return m ? '0' + m[1] : null;
}
