// Auth dialog: centered modal with a benefits panel, login / sign-up / forgot password.
// Labels come from data-labels on the trigger (see i18n.labelsFor, which always includes the auth keys).
import { API } from './fc';
import { register, login, requestReset } from './auth';

type L = Record<string, string>;
let dlg: HTMLDialogElement | null = null;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function openAuth(L: L, mode: 'login' | 'register' = 'register') {
	if (!dlg) {
		dlg = document.createElement('dialog');
		dlg.className = 'fc-auth';
		dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg!.close(); });
		document.body.appendChild(dlg);
	}
	render(L, mode);
	dlg.showModal();
	dlg.querySelector<HTMLInputElement>('input[name=email]')?.focus();
}

function render(L: L, mode: 'login' | 'register') {
	const reg = mode === 'register';
	dlg!.innerHTML = `<div class="fc-auth-wrap">
	<aside class="benefits"><h4>${esc(L.authBenefitsTitle)}</h4><ul><li>${esc(L.benefit1)}</li><li>${esc(L.benefit2)}</li><li>${esc(L.benefit3)}</li></ul></aside>
	<form class="fc-auth-form" novalidate>
		<button class="x" type="button" aria-label="${esc(L.closeDialog)}">×</button>
		<h3>${esc(reg ? L.register : L.login)}</h3>
		${reg ? `<input name="name" autocomplete="name" placeholder="${esc(L.name)}">` : ''}
		<input name="email" type="email" autocomplete="email" dir="ltr" required placeholder="${esc(L.email)}">
		<input name="password" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" dir="ltr" minlength="8" required placeholder="${esc(L.password)}">
		<p class="err" role="alert" hidden></p>
		<button class="fc-btn" type="submit">${esc(reg ? L.register : L.login)}</button>
		<button class="fc-link" type="button" data-switch>${esc(reg ? L.haveAccount : L.noAccount)}</button>
		${reg ? '' : `<button class="fc-link" type="button" data-forgot>${esc(L.forgot)}</button>`}
	</form></div>`;
	const form = dlg!.querySelector('form')!;
	const err = form.querySelector<HTMLElement>('.err')!;
	const show = (m: string, ok = false) => { err.textContent = m; err.hidden = false; err.classList.toggle('ok', ok); };
	form.querySelector('.x')!.addEventListener('click', () => dlg!.close());
	form.querySelector('[data-switch]')!.addEventListener('click', () => render(L, reg ? 'login' : 'register'));
	form.querySelector('[data-forgot]')?.addEventListener('click', async () => {
		const email = String(new FormData(form).get('email') || '').trim();
		if (!API) return show(L.offline);
		if (!email) return show(L.email);
		await requestReset(email); show(L.resetSent, true);
	});
	form.addEventListener('submit', async (e) => {
		e.preventDefault();
		const fd = new FormData(form);
		const email = String(fd.get('email') || '').trim();
		const pw = String(fd.get('password') || '');
		if (!API) return show(L.offline);
		if (!email || pw.length < 8) return show(reg ? L.errExists : L.errCred);
		const btn = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
		btn.disabled = true;
		const r = reg ? await register(email, pw, String(fd.get('name') || '').trim()) : await login(email, pw);
		btn.disabled = false;
		if (r === 'ok') dlg!.close();
		else show(r === 'net' ? L.errNet : reg ? L.errExists : L.errCred);
	});
}
