// L1: pure builder for the "Copy for AI" text (prompt + title + body). Tested in test:l1.
export function buildCopy({ prompt, title, url, body }) {
	const clean = String(body || '').replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
	return `${prompt}\n\n# ${title}\n${url}\n\n${clean}\n`;
}
/** Access rule: public -> everyone; member -> signed-in; premium -> signed-in with the premium plan (local flag until B1 backend). */
export const canCopy = (access, signedIn, premium = false) => access === 'public' || (!!signedIn && (access !== 'premium' || !!premium));
export function applyCode(codes, input, price) {
	const c = String(input || '').trim().toUpperCase();
	const hit = codes.find((x) => x.code === c);
	return hit ? { ok: true, percent: hit.percent, final: Math.round(price * (100 - hit.percent) / 100) } : { ok: false, percent: 0, final: price };
}
