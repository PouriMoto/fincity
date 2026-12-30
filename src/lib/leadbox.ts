// Q1: optional contact box (phone only). Separate from profile. Stored ON THIS DEVICE only until a backend route is approved (migration needed).
import { track, load, save } from './fc';
import { normPhone } from './quiz.mjs';
type Lead = { phone: string; consent: number; v: number };
type C = Record<string, string>;
export const getLead = () => load<Lead | null>('lead', null);
export function deleteLead() { try { localStorage.removeItem('fc:lead'); } catch { /* blocked */ } window.dispatchEvent(new CustomEvent('fc:save', { detail: 'lead' })); }
const el = (tag: string, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
/** Renders the form (or the saved state with a delete button) into box. */
export function renderLead(box: HTMLElement, C: C) {
	box.replaceChildren();
	const cur = getLead(), msg = el('output', 'msg'); msg.setAttribute('role', 'status');
	if (cur) {
		box.append(el('p', '', `${C.saved}: ${cur.phone.slice(0, 4)}•••${cur.phone.slice(-2)}`));
		const d = el('button', 'fc-link', C.del) as HTMLButtonElement; d.type = 'button';
		d.onclick = () => { deleteLead(); track('lead_delete'); renderLead(box, C); const m = el('output', 'msg', C.deleted); box.append(m); };
		box.append(d); return;
	}
	const ph = el('input') as HTMLInputElement; ph.type = 'tel'; ph.inputMode = 'tel'; ph.dir = 'ltr'; ph.placeholder = C.phone; ph.autocomplete = 'tel'; ph.maxLength = 20;
	const lab = el('label', 'consent'); const cb = el('input') as HTMLInputElement; cb.type = 'checkbox'; lab.append(cb, ' ' + C.consent);
	const b = el('button', 'fc-btn', C.save) as HTMLButtonElement; b.type = 'button';
	b.onclick = () => {
		const p = normPhone(ph.value);
		if (!p) { msg.textContent = C.badPhone; return; }
		if (!cb.checked) { msg.textContent = C.needConsent; return; }
		save('lead', { phone: p, consent: Date.now(), v: 1 } satisfies Lead);
		track('lead_save'); // categorical only: never the phone
		renderLead(box, C);
	};
	box.append(ph, lab, b, msg);
}
export function initLeadBox() {
	const box = document.querySelector<HTMLElement>('[data-fc-lead]'); if (!box) return;
	renderLead(box.querySelector<HTMLElement>('.body')!, JSON.parse(box.dataset.copy!));
}
