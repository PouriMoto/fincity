// Sign-up / login against PocketBase `users` collection + linking of anonymous history.
import { API, getAid, load, save } from './fc';

export type AuthState = { token: string; user: { id: string; email: string; name: string } } | null;
export const getAuth = (): AuthState => load<AuthState>('auth', null);

const j = { 'content-type': 'application/json' };
const emit = () => window.dispatchEvent(new CustomEvent('fc:auth'));

export async function register(email: string, password: string, name: string): Promise<'ok' | 'exists' | 'net'> {
	try {
		const r = await fetch(`${API}/api/collections/users/records`, {
			method: 'POST', headers: j, body: JSON.stringify({ email, password, passwordConfirm: password, name }),
		});
		if (!r.ok) return 'exists';
		return (await login(email, password)) === 'ok' ? 'ok' : 'net';
	} catch { return 'net'; }
}

export async function login(email: string, password: string): Promise<'ok' | 'cred' | 'net'> {
	try {
		const r = await fetch(`${API}/api/collections/users/auth-with-password`, {
			method: 'POST', headers: j, body: JSON.stringify({ identity: email, password }),
		});
		if (!r.ok) return 'cred';
		const d = await r.json();
		save('auth', { token: d.token, user: { id: d.record.id, email: d.record.email, name: d.record.name || '' } });
		await link();
		const changed = await pull();
		emit();
		if (changed) location.reload(); // re-render pages with restored answers
		return 'ok';
	} catch { return 'net'; }
}

export function logout() {
	try { localStorage.removeItem('fc:auth'); } catch { /* ignore */ }
	emit();
}

async function link() {
	const a = getAuth(); if (!a) return;
	await fetch(`${API}/fc/link`, { method: 'POST', headers: { ...j, Authorization: a.token }, body: JSON.stringify({ aid: getAid() }) }).catch(() => {});
}

export type ServerResult = { kind: string; ref: string; data: any; updated: string };

export async function fetchResults(): Promise<ServerResult[] | null> {
	const a = getAuth(); if (!a || !API) return null;
	try {
		const r = await fetch(`${API}/fc/me/results`, { headers: { Authorization: a.token } });
		if (r.status === 401) { logout(); return null; }
		return r.ok ? (await r.json()).results : null;
	} catch { return null; }
}

/** Restore server results into local state on a new device. Returns true if anything was added. */
export async function pull(): Promise<boolean> {
	const list = await fetchResults();
	if (!list) return false;
	let changed = false;
	for (const r of list) {
		const key = r.kind === 'ask' ? `ask:${r.ref}` : r.kind === 'mission' ? `mission:${r.ref}` : r.kind === 'lesson' ? `lesson:${r.ref}` : r.kind === 'worksheet' || r.kind === 'game' ? `${r.kind}:${r.ref}` : '';
		if (!key || localStorage.getItem('fc:' + key) !== null) continue;
		const v = r.kind === 'ask' ? r.data?.choice : r.kind === 'mission' ? r.data?.state : r.kind === 'worksheet' || r.kind === 'game' ? r.data : true;
		if (v === undefined || v === null) continue;
		save(key, v); changed = true;
	}
	return changed;
}

export async function requestReset(email: string): Promise<boolean> {
	try {
		const r = await fetch(`${API}/api/collections/users/request-password-reset`, { method: 'POST', headers: j, body: JSON.stringify({ email }) });
		return r.ok;
	} catch { return false; }
}

export async function updateName(name: string): Promise<boolean> {
	const a = getAuth(); if (!a) return false;
	try {
		const r = await fetch(`${API}/api/collections/users/records/${a.user.id}`, { method: 'PATCH', headers: { ...j, Authorization: a.token }, body: JSON.stringify({ name }) });
		if (!r.ok) return false;
		save('auth', { ...a, user: { ...a.user, name } }); emit(); return true;
	} catch { return false; }
}

export async function changePassword(oldPassword: string, password: string): Promise<boolean> {
	const a = getAuth(); if (!a) return false;
	try {
		const r = await fetch(`${API}/api/collections/users/records/${a.user.id}`, { method: 'PATCH', headers: { ...j, Authorization: a.token }, body: JSON.stringify({ oldPassword, password, passwordConfirm: password }) });
		if (!r.ok) return false;
		return (await login(a.user.email, password)) === 'ok'; // the old token is invalidated by a password change
	} catch { return false; }
}

export async function deleteAccount(): Promise<boolean> {
	const a = getAuth(); if (!a) return false;
	try {
		const r = await fetch(`${API}/api/collections/users/records/${a.user.id}`, { method: 'DELETE', headers: { Authorization: a.token } });
		if (!r.ok) return false;
		logout(); return true;
	} catch { return false; }
}
