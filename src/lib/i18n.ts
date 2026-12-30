// UI labels live in src/data/ui.json (add a key in BOTH languages there).
import { ui } from '../data';

export function t(locale: string | undefined, key: string): string {
	return (locale === 'en' ? ui.en : ui.fa)[key] ?? key;
}
export function locOf(url: URL, current?: string): string {
	return current ?? (url.pathname.startsWith('/en') ? 'en' : 'fa');
}
const AUTH_KEYS = ['login', 'register', 'logout', 'email', 'password', 'name', 'haveAccount', 'noAccount', 'errCred', 'errExists', 'errNet', 'offline', 'authBenefitsTitle', 'benefit1', 'benefit2', 'benefit3', 'forgot', 'resetSent', 'closeDialog'];
// Labels JSON for client scripts; always includes the auth dialog labels.
export function labelsFor(locale: string, keys: string[]): string {
	return JSON.stringify(Object.fromEntries([...new Set([...AUTH_KEYS, ...keys])].map((k) => [k, t(locale, k)])));
}
