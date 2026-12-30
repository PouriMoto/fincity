// Client-side helpers: anonymous id, local store, event tracking.
// Backend contract (implemented in session S4) is in docs/ai/CONTRACTS.md
export const API = (import.meta.env.PUBLIC_FC_API as string | undefined) || '';
const K = { aid: 'fc:aid', q: 'fc:queue' };

// Same-origin worksheets (public/fc-sdk.js) read the API url from here.
try { if (API) localStorage.setItem('fc:api', JSON.stringify(API)); } catch { /* ignore */ }

// ---- optional GA4 adapter (S10): OFF unless site.json analytics.ga4 is set AND the visitor consented. Only primitive event data is forwarded.
type GaCfg = { ga4: string | null; consentRequired: boolean };
function gaCfg(): GaCfg | null {
	try { const el = document.getElementById('fc-analytics'); return el?.textContent ? (JSON.parse(el.textContent) as GaCfg) : null; } catch { return null; }
}
export function consentState(): 'granted' | 'denied' | null { return load<'granted' | 'denied' | null>('consent', null); }
export function setConsent(v: 'granted' | 'denied') { save('consent', v); if (v === 'granted') loadGa(); }
let gaReady = false;
function loadGa() {
	const c = gaCfg();
	if (gaReady || !c?.ga4 || (c.consentRequired && consentState() !== 'granted')) return;
	gaReady = true;
	const w = window as unknown as { dataLayer: unknown[]; gtag: (...a: unknown[]) => void };
	w.dataLayer = w.dataLayer || [];
	w.gtag = function () { w.dataLayer.push(arguments); };
	w.gtag('js', new Date()); w.gtag('config', c.ga4, { send_page_view: false, anonymize_ip: true });
	const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(c.ga4); document.head.append(s);
}
function gaSend(name: string, d?: Record<string, unknown>) {
	const c = gaCfg();
	if (!c?.ga4 || (c.consentRequired && consentState() !== 'granted')) return;
	loadGa();
	const p: Record<string, string | number | boolean> = {};
	for (const [k, v] of Object.entries(d ?? {})) if (['string', 'number', 'boolean'].includes(typeof v)) p[k] = v as string | number | boolean;
	p.page_path = location.pathname;
	(window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.('event', name, p);
}

export function getAid(): string {
	try {
		let id = localStorage.getItem(K.aid);
		if (!id) {
			id = 'a_' + crypto.randomUUID().replace(/-/g, '').slice(0, 20);
			localStorage.setItem(K.aid, id);
		}
		return id;
	} catch { return 'a_noop'; }
}

export function load<T>(key: string, fallback: T): T {
	try { const v = localStorage.getItem('fc:' + key); return v ? (JSON.parse(v) as T) : fallback; }
	catch { return fallback; }
}
export function save(key: string, value: unknown) {
	try { localStorage.setItem('fc:' + key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
	try { window.dispatchEvent(new CustomEvent('fc:save', { detail: key })); } catch { /* no window */ }
}

type Ev = { e: string; d?: Record<string, unknown>; t: number; p: string };

export function track(e: string, d?: Record<string, unknown>) {
	const ev: Ev = { e, d, t: Date.now(), p: location.pathname };
	const q = load<Ev[]>('queue', []);
	q.push(ev);
	save('queue', q.slice(-200));
	scheduleFlush();
	gaSend(e, d);
}

let timer: number | undefined;
function scheduleFlush() {
	if (!API) return; // local-only mode: events stay in the queue
	window.clearTimeout(timer);
	timer = window.setTimeout(flush, 2500);
}
export function flush() {
	if (!API) return;
	const q = load<Ev[]>('queue', []);
	if (!q.length) return;
	save('queue', []); // optimistic: restored below if the request fails
	// fetch+keepalive (not sendBeacon): beacons use credentials mode 'include', which wildcard CORS rejects
	fetch(API + '/fc/events', {
		method: 'POST', headers: { 'content-type': 'application/json', ...authHeader() }, credentials: 'omit', keepalive: true,
		body: JSON.stringify({ aid: getAid(), events: q }),
	}).then((r) => { if (!r.ok && r.status >= 500) throw new Error('retry'); })
		.catch(() => save('queue', [...q, ...load<Ev[]>('queue', [])].slice(-200)));
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

export function authHeader(): Record<string, string> {
	const a = load<{ token: string } | null>('auth', null);
	return a?.token ? { Authorization: a.token } : {};
}

/** Save a result (ask / mission / lesson) to the server. Local state is kept by the caller. */
export function recordResult(kind: 'ask' | 'mission' | 'lesson' | 'think', ref: string, data: unknown) {
	if (!API) return;
	fetch(`${API}/fc/result`, {
		method: 'POST', headers: { 'content-type': 'application/json', ...authHeader() },
		body: JSON.stringify({ aid: getAid(), kind, ref, data }), keepalive: true,
	}).catch(() => {});
}

export async function askStats(id: string): Promise<{ n: number; counts: number[] } | null> {
	if (!API) return null;
	try {
		const r = await fetch(`${API}/fc/ask/${encodeURIComponent(id)}`);
		return r.ok ? await r.json() : null;
	} catch { return null; }
}
export async function postChoice(id: string, choice: number): Promise<void> {
	if (!API) return;
	await fetch(`${API}/fc/ask/${encodeURIComponent(id)}`, {
		method: 'POST', headers: { 'content-type': 'application/json', ...authHeader() },
		body: JSON.stringify({ aid: getAid(), choice }), keepalive: true,
	}).catch(() => {});
}

export const MIN_VOTES = 30; // below this, percentages are not shown
