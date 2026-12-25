/* KMPR Arcade service worker — scope /games/ only. Config (self.__ARCADE) is injected by inc/games-pwa.php. */
/* eslint-disable no-restricted-globals */
const CFG = self.__ARCADE || { version: 'dev', scope: '/games/', offline: '/games/offline/', precache: [], theme: '', uploads: '' };
const SHELL = `arcade-shell-${CFG.version}`;
const PAGES = 'arcade-pages-v1';
const ASSETS = 'arcade-assets-v1';
const MAX_ASSETS = 60;
const MAX_PAGES = 30;
const NAV_TIMEOUT = 10000; // a slow answer is better than an old page; without a connection the kept page comes at once

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches.open(SHELL).then((cache) =>
			// Individually, so one missing file never breaks the install.
			Promise.all(CFG.precache.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => null)))
		)
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k.startsWith('arcade-shell-') && k !== SHELL).map((k) => caches.delete(k))))
			.then(() => self.clients.claim())
	);
});

self.addEventListener('message', (event) => {
	if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

const trim = async (name, max) => {
	const cache = await caches.open(name);
	const keys = await cache.keys();
	// Oldest first (insertion order) → simple LRU-ish cap.
	for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
};

const fromCache = (req, opts) => caches.match(req, opts);

async function navigation(event) {
	const req = event.request;
	const cache = await caches.open(PAGES);
	const at = new URL(req.url);
	const live = /^(me|ranks)(\/|$)/.test(at.pathname.slice(CFG.scope.length)) || at.searchParams.has('room'); // personal, or worth nothing when old: never kept
	const network = fetch(req)
		.then((res) => {
			if (res && res.ok && res.type === 'basic' && !live) {
				cache.put(req, res.clone()).then(() => trim(PAGES, MAX_PAGES));
			}
			return res;
		})
		.catch(() => null);
	const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NAV_TIMEOUT));
	const first = await Promise.race([network, timeout]);
	if (first) return first;
	const cached = (await cache.match(req, { ignoreSearch: true })) || (await fromCache(req, { ignoreSearch: true }));
	if (cached) return cached;
	const late = await network;
	if (late) return late;
	return (await fromCache(CFG.offline)) || new Response('<h1>Offline</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

async function cacheFirst(req) {
	// Versioned URLs (?ver=) must match exactly so a deploy never serves stale CSS/JS.
	const hit = await fromCache(req);
	if (hit) return hit;
	const res = await fetch(req);
	if (res && res.ok && (res.type === 'basic' || res.type === 'cors')) {
		const cache = await caches.open(ASSETS);
		cache.put(req, res.clone()).then(() => trim(ASSETS, MAX_ASSETS));
	}
	return res;
}

async function staleWhileRevalidate(req) {
	const cache = await caches.open(ASSETS);
	const hit = await cache.match(req);
	const net = fetch(req)
		.then((res) => {
			if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()).then(() => trim(ASSETS, MAX_ASSETS));
			return res;
		})
		.catch(() => hit);
	return hit || net;
}

self.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== self.location.origin) return;
	// Never cache the REST API (scores, rooms, profiles) — network only.
	if (url.pathname.includes('/wp-json/') || url.search.includes('rest_route=')) return;
	if (url.pathname.startsWith('/wp-admin') || url.pathname.endsWith('/sw.js')) return;

	if (req.mode === 'navigate') {
		if (url.pathname.startsWith(CFG.scope)) event.respondWith(navigation(event));
		return;
	}
	const isTheme = CFG.theme && url.pathname.startsWith(CFG.theme + '/public/');
	const isUpload = CFG.uploads && url.pathname.startsWith(CFG.uploads) && /\.(webp|png|jpe?g|avif|svg)$/i.test(url.pathname);
	if (isTheme || isUpload) {
		event.respondWith(cacheFirst(req));
		return;
	}
	if (/\.(css|js|woff2?)$/i.test(url.pathname)) event.respondWith(staleWhileRevalidate(req));
});

/* ---------- «دعوت به بازی» of a friend (inc/accounts-invites.php): { n: nickname, g: game, u: way into the room } ---------- */
/** Asks a page and waits a moment for its word; a page that sleeps says nothing. */
const askPage = (client, msg) =>
	new Promise((resolve) => {
		const ch = new MessageChannel();
		ch.port1.onmessage = (e) => resolve(e.data === true);
		setTimeout(() => resolve(false), 700);
		client.postMessage(msg, [ch.port2]);
	});
const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });
/** What the friend who invites sees: got | coming | no. */
const tellFriend = (url, s) =>
	fetch(`${CFG.friends}/invite/ack`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-KMPR-Acct': '1' }, body: JSON.stringify({ inv: new URL(url, self.location.origin).searchParams.get('inv') || '', s }), keepalive: true }).catch(() => {});

self.addEventListener('push', (event) => {
	let d = null;
	try {
		d = event.data.json();
	} catch (e) {
		/* not ours */
	}
	const url = d && typeof d.u === 'string' ? new URL(d.u, self.location.origin) : null;
	if (!url || url.origin !== self.location.origin || !url.pathname.startsWith(CFG.scope)) return;
	event.waitUntil(
		(async () => {
			// The site is open in front of the player: the page says it itself. (Safari wants a notification for every message.)
			const mustShow = /^((?!chrome|android|crios|fxios).)*safari/i.test(self.navigator.userAgent);
			const open = (await windows()).filter((c) => c.visibilityState === 'visible');
			const said = open.length ? (await Promise.all(open.map((c) => askPage(c, { type: 'kmpr-invite', name: d.n, title: d.g, url: url.href })))).some(Boolean) : false;
			if (said && !mustShow) return;
			await self.registration.showNotification(`${d.n} دعوتت کرد`, {
				body: `یک دست «${d.g}» با هم؟`,
				lang: 'fa',
				dir: 'rtl',
				icon: `${CFG.theme}/public/images/arcade/icon-192.png`,
				badge: `${CFG.theme}/public/images/arcade/badge-96.png`,
				tag: `kmpr-inv-${url.searchParams.get('inv') || url.searchParams.get('room')}`,
				data: { url: url.href },
				actions: [
					{ action: 'go', title: 'بریم' },
					{ action: 'no', title: 'الان نمی‌توانم' },
				],
			});
			await tellFriend(url.href, 'got');
		})()
	);
});

self.addEventListener('notificationclick', (event) => {
	const { url } = event.notification.data || {};
	event.notification.close();
	if (!url) return;
	if (event.action === 'no') return void event.waitUntil(tellFriend(url, 'no'));
	const room = new URL(url).searchParams.get('room');
	const go = async () => {
		const list = (await windows()).filter((c) => new URL(c.url).pathname.startsWith(CFG.scope));
		const there = list.find((c) => new URL(c.url).searchParams.get('room') === room);
		if (there) return there.focus();
		// an open tab, unless somebody is in the middle of a game there
		const free = await Promise.all(list.map((c) => askPage(c, { type: 'kmpr-free' })));
		for (const c of list.filter((x, i) => free[i])) {
			try {
				const w = await c.navigate(url);
				if (w) return w.focus();
			} catch (e) {
				/* this tab does not belong to this worker yet */
			}
		}
		return self.clients.openWindow(url);
	};
	event.waitUntil(Promise.all([tellFriend(url, 'coming'), go()]));
});
