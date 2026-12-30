// Client side of S9: per-lesson state, progress bar, continue button. Pure localStorage ('fc:*' keys), no network.
import { load } from './fc';

export type Item = { href: string; asks: string[]; title?: string };
export type St = 'done' | 'reading' | 'todo';

/** done = read to the end AND every Ask answered; reading = started but not done; todo = untouched. */
export function lessonStat(it: Item, current = false) {
	const read = !!load<boolean>('lesson:' + it.href, false);
	const answered = it.asks.filter((id) => load<number | null>('ask:' + id, null) !== null).length;
	const started = current || read || answered > 0 || !!load<boolean>('seen:' + it.href, false);
	const done = read && answered === it.asks.length;
	const state: St = done ? 'done' : started ? 'reading' : 'todo';
	return { read, answered, total: it.asks.length, state };
}

/** Where to continue: last visited unfinished lesson, else first in-progress, else first untouched. */
export function pickContinue(items: Item[]): { item: Item | null; started: boolean } {
	const st = items.map((i) => lessonStat(i));
	const started = st.some((s) => s.state !== 'todo');
	const last = load<string | null>('last', null);
	const li = items.findIndex((i) => i.href === last);
	if (li >= 0 && st[li].state !== 'done') return { item: items[li], started };
	const order = [...items.keys()].filter((k) => st[k].state !== 'done');
	const after = li >= 0 ? order.find((k) => k > li) : undefined;
	const reading = order.find((k) => st[k].state === 'reading');
	const pick = after ?? reading ?? order[0];
	return { item: pick === undefined ? null : items[pick], started };
}

export function hydrate(root: HTMLElement) {
	const items: Item[] = JSON.parse(root.dataset.items || '[]');
	const L = JSON.parse(root.dataset.labels || '{}') as Record<string, string>;
	const cur = root.dataset.current || '';
	const loc = root.dataset.lang === 'en' ? 'en-US' : 'fa-IR';
	const num = new Intl.NumberFormat(loc);
	const pct = new Intl.NumberFormat(loc, { style: 'percent' });

	const counts = { done: 0, reading: 0, todo: 0 };
	root.querySelectorAll<HTMLElement>('li[data-href]').forEach((li) => {
		const it = items.find((x) => x.href === li.dataset.href);
		if (!it) return;
		const isCur = !!cur && li.dataset.href!.endsWith(`/${cur}/`);
		const s = lessonStat(it, isCur);
		li.dataset.state = s.state; li.classList.toggle('cur', isCur);
		if (isCur) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
		counts[s.state]++;
		const q = li.querySelector<HTMLElement>('[data-q]');
		if (q) { q.hidden = !s.total || s.state === 'todo'; q.textContent = `${num.format(s.answered)} / ${num.format(s.total)} ${L.qAnswered}`; }
		const cta = li.querySelector<HTMLElement>('[data-cta]');
		if (cta) cta.textContent = s.state === 'done' ? L.review : s.state === 'reading' ? L.continue : L.start;
	});

	root.querySelectorAll<HTMLElement>('[data-pkg]').forEach((g) => {
		const lis = [...g.querySelectorAll<HTMLElement>('li[data-href]')];
		const d = lis.filter((l) => l.dataset.state === 'done').length;
		const out = g.querySelector<HTMLElement>('[data-pk-cnt]');
		if (out) out.textContent = `${num.format(d)} ${L.of} ${num.format(lis.length)} ${L.lesson}`;
		g.style.setProperty('--pk', String(lis.length ? d / lis.length : 0));
	});

	const n = counts.done + counts.reading + counts.todo;
	if (n) {
		const d = Math.round((counts.done / n) * 100), left = 100 - d; // U8.1: no "reading" bucket; started-but-unfinished counts as remaining
		const val: Record<string, number> = { done: d, todo: left };
		const cnt = { done: counts.done, todo: counts.reading + counts.todo };
		root.querySelectorAll<HTMLElement>('[data-seg]').forEach((e) => { e.style.inlineSize = val[e.dataset.seg!] + '%'; });
		root.querySelectorAll<HTMLElement>('[data-pct]').forEach((e) => { e.textContent = pct.format(val[e.dataset.pct!] / 100); });
		root.querySelectorAll<HTMLElement>('[data-cnt]').forEach((e) => { e.textContent = `${num.format(cnt[e.dataset.cnt as 'done' | 'todo'])} ${L.of} ${num.format(n)} ${L.lesson}`; });
		root.querySelector('[role=progressbar]')?.setAttribute('aria-valuenow', String(d));
	}

	root.querySelectorAll<HTMLAnchorElement>('[data-continue]').forEach((a) => {
		const { item, started } = pickContinue(items);
		a.hidden = !item;
		root.querySelectorAll<HTMLElement>('[data-hide-on-continue]').forEach((e) => { e.hidden = !!item && started; });
		if (!item) return;
		a.href = item.href;
		if (!root.dataset.opened) { // once per page load: open only the package the learner should continue in
			root.dataset.opened = '1';
			const pk = root.querySelector<HTMLDetailsElement>(`[data-pkg] li[data-href="${item.href}"]`)?.closest('details');
			if (pk) root.querySelectorAll<HTMLDetailsElement>('[data-pkg]').forEach((g) => { g.open = g === pk; });
		}
		const t = a.querySelector<HTMLElement>('[data-continue-label]');
		if (t) t.textContent = started ? L.continueLabel : L.startPath;
		const ti = a.querySelector<HTMLElement>('[data-continue-title]');
		if (ti) ti.textContent = item.title ?? '';
	});
}

let raf = 0;
export function initAll() {
	const run = () => document.querySelectorAll<HTMLElement>('[data-fc-course]').forEach(hydrate);
	run();
	const again = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(run); };
	window.addEventListener('fc:save', (e) => { const k = String((e as CustomEvent).detail); if (/^(ask|lesson|seen):|^last$/.test(k)) again(); });
	window.addEventListener('pageshow', again);
	window.addEventListener('storage', again);
}
