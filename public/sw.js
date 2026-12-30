// H1.2: minimal service worker. NO caching and NO fetch handler (the site always updates normally).
// It only makes the app installable and is ready to show a push when a sender exists (H2: server + consent).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
	let d = {}; try { d = e.data ? e.data.json() : {}; } catch { /* plain text */ }
	e.waitUntil(self.registration.showNotification(d.title || 'Finance City', { body: d.body || '', icon: '/icon-192.png', data: { url: d.url || '/fa/actions/' } }));
});
self.addEventListener('notificationclick', (e) => {
	e.notification.close(); const url = (e.notification.data && e.notification.data.url) || '/fa/actions/';
	e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => { const c = l.find((x) => x.url.includes(url)); return c ? c.focus() : self.clients.openWindow(url); }));
});
