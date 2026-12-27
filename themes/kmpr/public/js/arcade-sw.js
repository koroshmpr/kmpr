/* KMPR Arcade service worker — scope /games/ only. Config (self.__ARCADE) is injected by inc/games-pwa.php. */
/* eslint-disable no-restricted-globals */
const CFG = self.__ARCADE || { version: 'dev', scope: '/games/', offline: '/games/offline/', precache: [], theme: '', uploads: '' };
const SHELL = `arcade-shell-${CFG.version}`;
const PAGES = 'arcade-pages-v1';
const ASSETS = 'arcade-assets-v1';
const MAX_ASSETS = 160;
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
		(async () => {
			const keys = await caches.keys();
			// Workers before 2026-12-27 fetched every file of every game and did not tell a page that it is old: a tab that one of
			// them has just shown is loaded again once, so nobody stays on the old release.
			let old = false;
			for (const k of keys) if (k.startsWith('arcade-shell-') && k !== SHELL && (await (await caches.open(k)).keys()).length > 60) old = true;
			await Promise.all(keys.filter((k) => k === PAGES || (k.startsWith('arcade-shell-') && k !== SHELL)).map((k) => caches.delete(k)));
			await self.clients.claim();
			if (!old) return;
			const open = (await self.clients.matchAll({ type: 'window' })).filter((c) => isTab(new URL(c.url)) && c.navigate);
			// Not awaited: the new page waits for this worker, which is active only when this function is over.
			setTimeout(() => open.forEach((c) => c.navigate(c.url).catch(() => null)), 0);
		})()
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

/**
 * The tabs of the game center (hub, ranks, profile) open at once from the copy on the device and are fetched anew behind it.
 * The server marks them with `X-KMPR-Keep: <version>.<who>.<stamp>` (inc/games-pwa.php). A copy counts only for this version of the
 * files, for the same person, and for six hours (the nonces in it live twelve). A new stamp = something on the site has changed since
 * the copy was made: the page on the screen is told (`kc-changed`) and takes the new one.
 */
const KEEP = 'x-kmpr-keep', KEPT = 'x-kept-at', KEEP_FOR = 6 * 36e5;
const isTab = (url) => !url.search && /^$|^(me|ranks)(\/|$)/.test(url.pathname.slice(CFG.scope.length));
const keepOf = (res) => (res && res.headers.get(KEEP)) || '';
const ageOf = (res) => Date.now() - Number(res.headers.get(KEPT) || 0);
const usable = (res) => res && keepOf(res).startsWith(`${CFG.version}.`) && ageOf(res) < KEEP_FOR;
async function keep(url, res) {
	const headers = new Headers(res.headers);
	headers.set(KEPT, String(Date.now()));
	['content-encoding', 'content-length'].forEach((h) => headers.delete(h)); // the kept body is unpacked
	const cache = await caches.open(PAGES);
	await cache.put(url, new Response(await res.blob(), { status: 200, headers }));
	trim(PAGES, MAX_PAGES);
}
const tell = async (id, msg) => {
	for (let i = 0; i < 20; i++) {
		const c = id && (await self.clients.get(id));
		if (c) return c.postMessage(msg);
		await new Promise((r) => setTimeout(r, 250));
	}
};
/** Fetches a tab again. `old` = the copy somebody (`id`) is looking at just now. */
async function renew(url, old, id) {
	const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store' }).catch(() => null);
	if (!res || res.status >= 500) return;
	const tag = keepOf(res);
	const [ver, who, stamp] = tag.split('.');
	if (!res.ok || res.redirected || !tag || ver !== CFG.version || (old && who !== keepOf(old).split('.')[1])) {
		await caches.delete(PAGES); // new files on the server, or another person
		if (tag && ver === CFG.version && res.ok && !res.redirected) await keep(url, res);
		if (old && (!tag || ver === CFG.version)) tell(id, { type: 'kc-other' });
		else if (old) tell(id, { type: 'kc-changed', stamp }); // a new release: this page still runs the old files
		return;
	}
	await keep(url, res);
	if (old) tell(id, stamp !== keepOf(old).split('.')[2] ? { type: 'kc-changed', stamp } : { type: 'kc-newer' });
}
/** The files of the page just opened (a first visit loads them before this worker is there). They come from the browser's own cache. */
async function keepFiles(files) {
	const cache = await caches.open(ASSETS), base = `${self.location.origin}${CFG.theme}/public/`;
	for (const url of (Array.isArray(files) ? files : []).slice(0, 40)) {
		if (typeof url === 'string' && url.startsWith(base) && !(await caches.match(url))) await cache.add(url).catch(() => null);
	}
	await trim(ASSETS, MAX_ASSETS);
}
async function warm(at) {
	const cache = await caches.open(PAGES);
	for (const path of ['', 'ranks/', 'me/']) {
		const url = self.location.origin + CFG.scope + path;
		if (CFG.scope + path === at && (await cache.match(url))) continue;
		const hit = await cache.match(url);
		if (!usable(hit) || ageOf(hit) > 15 * 6e4) await renew(url);
	}
}
self.addEventListener('message', (event) => {
	if (event.data && event.data.type === 'WARM') event.waitUntil(Promise.all([warm(event.data.at), keepFiles(event.data.files)]));
});

async function navigation(event) {
	const req = event.request;
	const cache = await caches.open(PAGES);
	const at = new URL(req.url);
	const tab = isTab(at), url = at.origin + at.pathname;
	if (tab && req.cache !== 'reload' && req.cache !== 'no-cache' && req.cache !== 'no-store') {
		const hit = await cache.match(url);
		if (usable(hit)) {
			event.waitUntil(renew(url, hit.clone(), event.resultingClientId));
			return hit;
		}
	}
	const live = /^(me|ranks)(\/|$)/.test(at.pathname.slice(CFG.scope.length)) || at.searchParams.has('room'); // personal, or worth nothing when old: never shown instead of a missing answer
	const network = fetch(req)
		.then((res) => {
			if (res && res.ok && res.type === 'basic' && !res.redirected) {
				const copy = res.clone();
				if (tab && keepOf(res).startsWith(`${CFG.version}.`)) event.waitUntil(keep(url, copy));
				else if (!live) cache.put(req, copy).then(() => trim(PAGES, MAX_PAGES));
			}
			return res;
		})
		.catch(() => null);
	const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NAV_TIMEOUT));
	const first = await Promise.race([network, timeout]);
	if (first) return first;
	const cached = live ? null : (await cache.match(req, { ignoreSearch: true })) || (await fromCache(req, { ignoreSearch: true }));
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
