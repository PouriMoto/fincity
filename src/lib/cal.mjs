// U6: dual calendar, pure (no DOM, no Intl dependency for the maths). Dates are ISO strings 'YYYY-MM-DD' in the user's local day.
// fa pages show the Jalali (Persian) calendar, en pages the Gregorian one; the stored value is always the Gregorian ISO date.
const div = (a, b) => ~~(a / b), mod = (a, b) => a - ~~(a / b) * b;
const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
function jalCal(jy) {
	const bl = BREAKS.length; let gy = jy + 621, leapJ = -14, jp = BREAKS[0], jm, jump = 0, n, i;
	if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error('Invalid Jalali year ' + jy);
	for (i = 1; i < bl; i++) { jm = BREAKS[i]; jump = jm - jp; if (jy < jm) break; leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4); jp = jm; }
	n = jy - jp; leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
	if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
	const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150, march = 20 + leapJ - leapG;
	if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
	let leap = mod(mod(n + 1, 33) - 1, 4); if (leap === -1) leap = 4;
	return { leap, gy, march };
}
const g2d = (gy, gm, gd) => { let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408; return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752; };
function d2g(jdn) { let j = 4 * jdn + 139361631; j += div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908; const i = div(mod(j, 1461), 4) * 5 + 308, gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1; return { gy: div(j, 1461) - 100100 + div(8 - gm, 6), gm, gd }; }
const j2d = (jy, jm, jd) => { const r = jalCal(jy); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1; };
function d2j(jdn) {
	const gy = d2g(jdn).gy; let jy = gy - 621; const r = jalCal(jy), jdn1f = g2d(gy, 3, r.march); let k = jdn - jdn1f;
	if (k >= 0) { if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 }; k -= 186; } else { jy -= 1; k += 179; if (r.leap === 1) k += 1; }
	return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}
const p2 = (n) => String(n).padStart(2, '0');
export const iso = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`;
export const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; };
export const toJalali = (s) => { const g = parse(s); return d2j(g2d(g.y, g.m, g.d)); };
export function fromJalali(jy, jm, jd) { const g = d2g(j2d(jy, jm, jd)); return iso(g.gy, g.gm, g.gd); }
export const isLeapJ = (jy) => jalCal(jy).leap === 0;
export const jMonthLen = (jy, jm) => (jm <= 6 ? 31 : jm <= 11 ? 30 : isLeapJ(jy) ? 30 : 29);
export const gMonthLen = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const dayNum = (s) => { const g = parse(s); return Math.round(Date.UTC(g.y, g.m - 1, g.d) / 86400000); };
export const addDays = (s, n) => { const t = new Date((dayNum(s) + n) * 86400000); return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };
export const diffDays = (a, b) => dayNum(b) - dayNum(a);
/** weekday 0=Saturday … 6=Friday (Persian week) */
export const weekdayJ = (s) => mod(new Date(dayNum(s) * 86400000).getUTCDay() + 1, 7);
/** weekday 0=Sunday … 6=Saturday (Gregorian week) */
export const weekdayG = (s) => new Date(dayNum(s) * 86400000).getUTCDay();
/** Add n calendar months in the given system ('j' Jalali | 'g' Gregorian), clamping the day to the month length. */
export function addMonths(s, n, cal) {
	if (cal === 'j') { const j = toJalali(s); const t = j.jy * 12 + (j.jm - 1) + n, y = div(t, 12), m = mod(t, 12) + 1; return fromJalali(y, m, Math.min(j.jd, jMonthLen(y, m))); }
	const g = parse(s), t = g.y * 12 + (g.m - 1) + n, y = div(t, 12), m = mod(t, 12) + 1; return iso(y, m, Math.min(g.d, gMonthLen(y, m)));
}
export const todayISO = (now = Date.now()) => { const d = new Date(now); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };

export const MONTHS = {
	fa: ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'],
	en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
export const WEEKDAYS = { fa: ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'], en: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] };
const FA = '۰۱۲۳۴۵۶۷۸۹';
export const num = (n, lang) => (lang === 'fa' ? String(n).replace(/\d/g, (d) => FA[+d]) : String(n));
/** system of a UI language: fa -> Jalali, en -> Gregorian */
export const calOf = (lang) => (lang === 'fa' ? 'j' : 'g');
/** Parts of a date for display in the language's own calendar. */
export function parts(s, lang) { if (lang === 'fa') { const j = toJalali(s); return { y: j.jy, m: j.jm, d: j.jd }; } const g = parse(s); return { y: g.y, m: g.m, d: g.d }; }
export function formatDate(s, lang) { const p = parts(s, lang); return `${num(p.d, lang)} ${MONTHS[lang][p.m - 1]} ${num(p.y, lang)}`; }
export const monthTitle = (y, m, lang) => `${MONTHS[lang][m - 1]} ${num(y, lang)}`;
/** Month grid in the language's calendar. Returns { y, m, title, weekdays, weeks:[[{iso,d,in}]*7]* }. Persian weeks start on Saturday, Gregorian on Sunday. */
export function monthGrid(y, m, lang) {
	const j = lang === 'fa', first = j ? fromJalali(y, m, 1) : iso(y, m, 1), len = j ? jMonthLen(y, m) : gMonthLen(y, m), lead = j ? weekdayJ(first) : weekdayG(first);
	const cells = []; for (let i = -lead; i < Math.ceil((lead + len) / 7) * 7 - lead; i++) { const s = addDays(first, i); cells.push({ iso: s, d: parts(s, lang).d, in: i >= 0 && i < len }); }
	const weeks = []; for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
	return { y, m, title: monthTitle(y, m, lang), weekdays: WEEKDAYS[lang], weeks };
}
export function shiftMonth(y, m, delta, lang) { const t = y * 12 + (m - 1) + delta; return { y: div(t, 12), m: mod(t, 12) + 1 }; }
