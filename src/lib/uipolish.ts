// U8.1 client polish (no content/MDX changes): Persian digits on fa pages, sources box, toast helper.
const FA = '۰۱۲۳۴۵۶۷۸۹';
const SKIP = 'script,style,code,pre,textarea,input,noscript,kbd,.expressive-code,[data-latin]';

function convert(root: Node) {
	const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const todo: Text[] = [];
	for (let n = w.nextNode(); n; n = w.nextNode()) {
		const t = n as Text;
		if (/[0-9]/.test(t.nodeValue ?? '') && !t.parentElement?.closest(SKIP)) todo.push(t);
	}
	todo.forEach((t) => { t.nodeValue = t.nodeValue!.replace(/[0-9]/g, (d) => FA[+d]); });
}
export function faDigits() {
	if (document.documentElement.lang !== 'fa') return;
	convert(document.body);
	let raf = 0; const q = new Set<Node>();
	new MutationObserver((ms) => {
		ms.forEach((m) => { if (m.type === 'characterData') q.add(m.target); else m.addedNodes.forEach((n) => q.add(n)); });
		cancelAnimationFrame(raf);
		raf = requestAnimationFrame(() => { q.forEach((n) => { if (n.isConnected) { if (n.nodeType === 3) { const p = n.parentElement; if (p && !p.closest(SKIP) && /[0-9]/.test(n.nodeValue ?? '')) n.nodeValue = n.nodeValue!.replace(/[0-9]/g, (d) => FA[+d]); } else convert(n); } }); q.clear(); });
	}).observe(document.body, { childList: true, subtree: true, characterData: true });
}

/** "## منابع / Sources / References" at the end of a lesson -> one simple collapsible list; bare URLs become links. */
export function sourcesBox() {
	const h = [...document.querySelectorAll<HTMLElement>('.sl-markdown-content h2')].find((x) => /^(منابع|Sources|References)$/i.test((x.textContent ?? '').trim()));
	if (!h || h.closest('details')) return;
	const wrap = h.closest<HTMLElement>('.sl-heading-wrapper') ?? h;
	const d = document.createElement('details'); d.className = 'fc-src';
	const s = document.createElement('summary'); s.id = h.id; s.textContent = (h.textContent ?? '').replace(/\s*#?\s*$/, '').trim();
	d.append(s);
	let n = wrap.nextElementSibling;
	const moved: Element[] = [];
	while (n) { moved.push(n); n = n.nextElementSibling; }
	wrap.before(d); moved.forEach((m) => d.append(m)); wrap.remove();
	d.querySelectorAll('li').forEach((li) => {
		li.childNodes.forEach((c) => {
			if (c.nodeType !== 3 || !/https?:\/\//.test(c.nodeValue ?? '')) return;
			const f = document.createDocumentFragment();
			(c.nodeValue ?? '').split(/(https?:\/\/[^\s)،]+)/).forEach((p) => {
				if (/^https?:\/\//.test(p)) { const a = document.createElement('a'); a.href = p; a.rel = 'noopener'; a.target = '_blank'; a.textContent = p; f.append(a); } else f.append(p);
			});
			c.replaceWith(f);
		});
	});
	if (location.hash === '#' + s.id) d.open = true;
}

/** Toasts: kind "auto" (disappears), "sticky" (stays until closed, for must-see messages), "info" (persistent note, no close). Usage: toast('text', 'auto'). */
export type ToastKind = 'auto' | 'sticky' | 'info';
export function toast(text: string, kind: ToastKind = 'auto', closeLabel = '×', href?: string) {
	let box = document.querySelector<HTMLElement>('.fc-toasts');
	if (!box) { box = document.createElement('div'); box.className = 'fc-toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.append(box); }
	const t = document.createElement('div'); t.className = 'fc-toast ' + kind; t.textContent = text;
	if (href) { const a = document.createElement('a'); a.href = href; a.textContent = text; t.textContent = ''; t.append(a); }
	if (kind === 'sticky') { const b = document.createElement('button'); b.type = 'button'; b.className = 'x'; b.textContent = closeLabel; b.setAttribute('aria-label', closeLabel); b.onclick = () => t.remove(); t.append(b); }
	box.append(t);
	if (kind === 'auto') setTimeout(() => t.remove(), 4000);
}
