// B1: plan state. The server (fc_plans) is the only truth when a backend exists; fc:plan on the device is just a cache of its answer.
import { API, load, save } from './fc';
import { getAuth } from './auth';
export type PlanId = 'free' | 'premium';
export const cachedPlan = (): PlanId => (load<{ id?: string; exp?: number } | null>('plan', null)?.id === 'premium' ? 'premium' : 'free');
export async function syncPlan(): Promise<PlanId | null> {
	const a = getAuth(); if (!API || !a) return null;
	try {
		const r = await fetch(`${API}/fc/plan`, { headers: { Authorization: a.token } }); if (!r.ok) return null;
		const d = await r.json(); save('plan', { id: d.plan, exp: d.expires_at, t: Date.now(), srv: 1 });
		window.dispatchEvent(new CustomEvent('fc:plan')); return d.plan as PlanId;
	} catch { return null; }
}
export type ActivateResult = { ok: true } | { ok: false; error: 'bad_code' | 'invalid_code' | 'payment_required' | 'code_exhausted' | 'auth' | 'net' };
export async function activateCode(code: string): Promise<ActivateResult> {
	const a = getAuth(); if (!API) return { ok: false, error: 'net' }; if (!a) return { ok: false, error: 'auth' };
	try {
		const r = await fetch(`${API}/fc/plan/activate`, { method: 'POST', headers: { 'content-type': 'application/json', Authorization: a.token }, body: JSON.stringify({ code }) });
		if (r.ok) { await syncPlan(); return { ok: true }; }
		if (r.status === 401) return { ok: false, error: 'auth' };
		const d = await r.json().catch(() => ({})); const e = d.error;
		return { ok: false, error: e === 'bad_code' || e === 'invalid_code' || e === 'payment_required' || e === 'code_exhausted' ? e : 'net' };
	} catch { return { ok: false, error: 'net' }; }
}
export async function premiumText(lang: string, lessonKey: string, id: string): Promise<string | null> {
	const a = getAuth(); if (!API || !a) return null;
	try { const r = await fetch(`${API}/fc/premium/${lang}/${lessonKey}/${id}`, { headers: { Authorization: a.token } }); return r.ok ? String((await r.json()).text || '') : null; } catch { return null; }
}
