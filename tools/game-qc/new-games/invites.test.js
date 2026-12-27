/**
 * «دعوت به بازی» and its notification with members in separate browser contexts: the question (once, never on arrival), settings,
 * the four places (friends tab, lobby, waiting room, end of a match), «دعوت رسید / دارد می‌آید / الان نمی‌تواند», the robot meanwhile
 * (two players and a table), the worker (shown, tapped, tab used again), «تو دعوتش کن» for a closed room, the iPhone guide.
 * Nothing leaves this computer: the browser's push address is made up (127.0.0.1) and lies behind a constant of a temporary
 * mu-plugin; what arrives there is opened with the keys of the made-up device and handed to the real worker through the devtools.
 * Run: NODE_PATH=../../korosh-qc/node_modules node invites.test.js [p360|p390|d1280] [me,play,table,ios]   (rules: invites-rules.test.js)
 */
const fs = require('fs'), path = require('path'), http = require('http'), c = require('crypto');
const { execFileSync } = require('child_process');
const T = require('./_lib');
const { open: unlock } = require('./push-crypto.test.js');
const { sleep } = T;
const [sizeName = 'p360', parts = 'me,play,table,ios'] = process.argv.slice(2);
const part = (n) => parts.split(',').includes(n);
const [, W, H, touch] = T.SIZES.find((s) => s[0] === sizeName);
const MU = path.join(__dirname, '../../../mu-plugins/qc-friends.php');
const KEY = 'qc' + Math.random().toString(36).slice(2, 12);
const wp = (code, env = {}) => execFileSync(path.join(__dirname, '../../accounts-qc/wp.sh'), [code], { encoding: 'utf8', env: { ...process.env, ...env } }).trim();
const seed = (what) => JSON.parse(wp(fs.readFileSync(path.join(__dirname, 'friends-seed.php'), 'utf8'), { QC_DO: what }));

const pushed = [];
const srv = http.createServer((q, r) => {
	const b = [];
	q.on('data', (x) => b.push(x)).on('end', () => (pushed.push({ url: q.url, body: Buffer.concat(b) }), r.writeHead(201).end()));
});
const device = () => { const ua = c.createECDH('prime256v1'); return { pub: ua.generateKeys(), ua, auth: c.randomBytes(16) }; };

(async () => {
	await new Promise((r) => srv.listen(0, '127.0.0.1', r));
	const PORT = srv.address().port;
	const R = T.reporter(`invites ${sizeName}`);
	const S = seed('seed');
	fs.writeFileSync(MU, `<?php\n// QC, removed by invites.test.js\nif (($_COOKIE['qc_friends'] ?? '') === '${KEY}') {
	define('KMPR_PUSH_TEST', ${PORT});
	add_filter('pre_option_options_acct_on', fn() => '1');
	add_filter('pre_option_options_friends_on', fn() => '1');
	add_filter('pre_wp_mail', '__return_false');
}\n`);
	let b = null;
	const people = [];
	const person = async (key, { ua = '' } = {}) => {
		const ctx = await b.createBrowserContext();
		await ctx.overridePermissions(T.BASE, ['notifications']);
		const page = await ctx.newPage(), errors = [], cdp = await page.createCDPSession();
		await cdp.send('Page.setPrerenderingAllowed', { isAllowed: false }).catch(() => {});
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('dialog', (d) => d.accept().catch(() => {}));
		if (ua) await page.setUserAgent(ua);
		await page.setViewport({ width: W, height: H, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		await page.setCookie({ name: 'qc_friends', value: KEY, domain: 'localhost', path: '/' }, { name: S[key].cookie, value: S[key].value, domain: 'localhost', path: '/' });
		const dev = device();
		const sub = { endpoint: `http://127.0.0.1:${PORT}/${key}`, keys: { p256dh: dev.pub.toString('base64url'), auth: dev.auth.toString('base64url') } };
		// the browser's own window and its push service are played here; everything else is real
		await page.evaluateOnNewDocument((i, n, sub, ios) => {
			if (location.protocol !== 'http:') return;
			if (!localStorage.getItem('kmpr_arcade_v1')) localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: i, nickname: n, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } }));
			if (ios) return void delete window.PushManager;
			Object.defineProperty(Notification, 'permission', { get: () => localStorage.getItem('qc_perm') || 'default' });
			Notification.requestPermission = async () => (localStorage.setItem('qc_asked', String(1 + Number(localStorage.getItem('qc_asked') || 0))), localStorage.setItem('qc_perm', 'granted'), 'granted');
			const s = { endpoint: sub.endpoint, options: {}, toJSON: () => sub, unsubscribe: async () => (localStorage.removeItem('qc_sub'), true) };
			PushManager.prototype.getSubscription = async () => (localStorage.getItem('qc_sub') ? s : null);
			PushManager.prototype.subscribe = async (o) => { if (!o.userVisibleOnly || o.applicationServerKey.length !== 65) throw new Error('bad'); localStorage.setItem('qc_sub', '1'); return s; };
		}, S[key].pid, S[key].name, sub, !!ua);
		const p = { page, ctx, errors, key, touch, dev, cdp };
		p.go = async (u) => {
			await page.goto(T.BASE + u, { waitUntil: 'domcontentloaded', timeout: 120000 });
			await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
			await sleep(600);
		};
		p.has = (sel, ms = 15000) => page.waitForSelector(sel, { visible: true, timeout: ms }).then(() => true, () => false);
		p.text = (sel) => page.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
		p.until = (fn, arg, ms = 15000) => page.waitForFunction(fn, { timeout: ms }, arg).then(() => true, () => false);
		p.says = (sel, re, ms = 20000) => p.until(({ sel, re }) => [...document.querySelectorAll(sel)].some((e) => e.getClientRects().length && new RegExp(re).test(e.textContent)), { sel, re }, ms);
		p.tap = async (sel) => {
			if (!(await p.has(sel))) throw new Error(`${key}: missing ${sel}`);
			await page.$eval(sel, (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
			await sleep(150);
			await T.tapSel(p, sel);
			await sleep(250);
		};
		p.shot = async (name) => { await sleep(350); await page.screenshot({ path: path.join(T.OUT, `invites-${sizeName}-${name}.png`) }); };
		p.fits = async (label) => {
			const bad = await page.evaluate((w) => {
				const out = [...document.querySelectorAll('.ka-fb, .ka-toast button, .ka-iv button, .ka-dlg[open] :is(button, select), .me-inv :is(button, select, a), .is-friend .ka-btn, [data-gone] button')].filter((e) => e.getClientRects().length).map((e) => [e, e.getBoundingClientRect()])
					.filter(([, r]) => r.height < 43.5 || r.width < 43.5 || r.left < -1 || r.right > w + 1).map(([e, r]) => `${e.className} ${e.textContent.trim().slice(0, 20)} ${Math.round(r.width)}×${Math.round(r.height)} @${Math.round(r.left)}`);
				const cut = [...document.querySelectorAll('.ka-iv__b, .ka-iv__s, .ka-fb span, .is-friend .ka-btn')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline').map((e) => `cut ${e.textContent}`);
				const round = [...document.querySelectorAll('.ka-iv *, .ka-sheet--sq, .ka-sheet--sq *, .me-inv')].filter((e) => !(e instanceof SVGElement) && parseFloat(getComputedStyle(e).borderTopLeftRadius) > 5.5).map((e) => `round ${e.className}`);
				if (document.documentElement.scrollWidth > w + 1) out.push(`x-scroll ${document.documentElement.scrollWidth}`);
				return [...out, ...cut, ...new Set(round)];
			}, W);
			R.ok(!bad.length, `fits: ${label}`, bad.slice(0, 4).join(' | '));
		};
		p.beat = () => page.evaluate(() => window.dispatchEvent(new Event('kmpr:lobby-open')));
		people.push(p);
		return p;
	};
	const uid = (k) => S[k].uid;
	const friends = (x, y) => wp(`foreach (array(array(${uid(x)}, ${uid(y)}), array(${uid(y)}, ${uid(x)})) as $p) { $l = (array) (get_user_meta($p[0], 'kmpr_friends', true) ?: array()); update_user_meta($p[0], 'kmpr_friends', array_values(array_unique(array_merge($l, array($p[1]))))); }`);
	const gapless = () => wp(`foreach (array(${uid('a')},${uid('b')},${uid('c')}) as $x) foreach (array(${uid('a')},${uid('b')},${uid('c')}) as $y) delete_transient("kmpr_figap_{$x}_{$y}");`);
	const start = async (p, q, slug = 'xo') => {
		await p.go(q.startsWith('/') ? q : `/games/${slug}/${q}`);
		if (await p.page.$('[data-overlay]:not([hidden]) [data-act="play"]')) await p.tap('[data-overlay]:not([hidden]) [data-act="play"]');
	};
	const roomOf = (k) => wp(`global $wpdb; echo $wpdb->get_var("SELECT code FROM " . kmpr_games_rooms_table() . " WHERE players LIKE '%${S[k].pid}%' ORDER BY id DESC LIMIT 1");`);

	const wait = async (fn, ms = 12000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(150)) { const v = await fn(); if (v) return v; } return null; };
	/** The next message at the made-up push service for this person, opened. */
	const arrives = async (p, from) => { const m = await wait(() => pushed.slice(from).find((x) => x.url === `/${p.key}`)); return m ? unlock(m.body, p.dev.ua, p.dev.auth).text : ''; };
	/** The real worker of this person: its registration (for a delivery) and a handle to look inside. */
	const worker = async (p) => {
		if (!p.regs) {
			p.regs = [];
			p.cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => p.regs.push(...e.registrations));
			await p.cdp.send('ServiceWorker.enable');
		}
		await wait(() => p.regs.some((r) => /\/games\/$/.test(r.scopeURL) && !r.isDeleted));
		const reg = p.regs.filter((r) => /\/games\/$/.test(r.scopeURL)).pop();
		return { deliver: (data) => p.cdp.send('ServiceWorker.deliverPushMessage', { origin: T.BASE, registrationId: reg.registrationId, data }) };
	};
	const inside = async (p) => { const t = await wait(() => p.ctx.targets().find((x) => x.type() === 'service_worker')); return t && t.worker(); };
	const shown = async (p) => (await inside(p)).evaluate(async () => (await self.registration.getNotifications()).map((n) => ({ title: n.title, body: n.body, tag: n.tag, url: n.data.url, actions: n.actions.map((a) => a.title) })));
	const tapNote = async (p, action = '') => (await inside(p)).evaluate(async (action) => {
		self.__did = [];
		self.clients.openWindow = async (u) => void self.__did.push(['open', u]); // the browser allows it only after a real finger
		WindowClient.prototype.focus = async function () { self.__did.push(['focus', this.url]); return this; };
		const [n] = await self.registration.getNotifications();
		self.dispatchEvent(new NotificationEvent('notificationclick', { notification: n, action }));
		await new Promise((r) => setTimeout(r, 2500));
		return { did: self.__did, left: (await self.registration.getNotifications()).length };
	}, action);

	try {
		b = await T.launch();
		const A = await person('a'), B = await person('b');
		const asked = (p) => p.page.evaluate(() => Number(localStorage.getItem('qc_asked') || 0));

		/* ---------- the question and the settings ---------- */
		await A.go('/games/');
		await A.page.evaluate((h) => window.kmprFriends && fetch('/wp-json/kmpr/v1/account/friends/request', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-KMPR-Acct': '1', 'X-WP-Nonce': window.kmprAccount.nonce }, body: JSON.stringify({ player: h }) }), S.b.pub);
		await B.go('/games/me/friends/');
		R.ok((await B.has('[data-acc]')) && !(await B.says('.ka-toast', 'خبرها روی این دستگاه خاموش', 1500)) && (await asked(B)) === 0, 'on arrival: no question, the browser is not asked');
		await B.tap('[data-acc]');
		R.ok((await B.says('.ka-toast', 'خبرها روی این دستگاه خاموش')) && (await asked(B)) === 0, 'after the first friend: an own line first', await B.text('.ka-toasts'));
		await B.fits('question');
		await B.shot('01-question');
		await B.page.evaluate(() => [...document.querySelectorAll('.ka-toast button')].find((x) => x.textContent.trim() === 'روشن کن').setAttribute('data-qc', ''));
		await B.tap('[data-qc]');
		R.ok((await B.says('.ka-toast', 'خبرت می‌کنیم')) && (await asked(B)) === 1 && wp(`echo count(kmpr_push_devices(${uid('b')}));`) === '1', 'yes: the browser is asked, the device is saved', await B.text('.ka-toasts'));
		await B.go('/games/me/friends/');
		R.ok(!(await B.says('.ka-toast', 'خبرها روی این دستگاه خاموش', 2500)) && (await asked(B)) === 1, 'once');
		// whoever leaves it off is asked again: after 7, 14, then every 30 days, once a day at most, never during a game
		{
			const Q = 'خبرها روی این دستگاه خاموش', D = 864e5;
			const at = async (u, v, ms, prep) => { // state of this device → is there a question?
				await A.page.evaluate((o) => (localStorage.setItem('ka_push', JSON.stringify(o)), localStorage.removeItem('qc_perm')), v(Date.now()));
				await A.go(u);
				if (prep) await A.page.evaluate(prep);
				return A.says('.ka-toast', Q, ms);
			};
			R.ok(!(await at('/games/', () => ({}), 13000)), 'reminder: not on the first day');
			R.ok(!(await at('/games/', (n) => ({ asked: n - 6 * D, no: 1 }), 13000)), 'reminder: not after 6 days');
			R.ok(await at('/games/', (n) => ({ asked: n - 8 * D, no: 1 }), 20000), 'reminder: again after a week');
			await A.shot('04-reminder');
			await A.go('/games/');
			R.ok(!(await A.says('.ka-toast', Q, 13000)), 'reminder: once a day until it is answered');
			R.ok(!(await at('/games/', (n) => ({ asked: n - 8 * D, no: 2 }), 13000)) && (await at('/games/', (n) => ({ asked: n - 15 * D, no: 2 }), 20000)), 'reminder: the second pause is two weeks');
			await A.page.evaluate(() => [...document.querySelectorAll('.ka-toast button')].find((x) => x.textContent.trim() === 'بعداً').click());
			R.ok((await A.page.evaluate(() => JSON.parse(localStorage.ka_push).no)) === 3 && (await asked(A)) === 0, 'reminder: «بعداً» counts, the browser was not asked');
			R.ok(!(await at('/games/', (n) => ({ asked: n - 40 * D, no: 3 }), 13000, () => document.body.insertAdjacentHTML('beforeend', '<div data-game-shell data-state="playing"></div>'))), 'reminder: never during a game');
			await A.page.evaluate(() => localStorage.removeItem('ka_push'));
		}
		R.ok(await B.says('.is-friend [data-inv]', '^دعوت به بازی$'), 'friends tab: «دعوت به بازی»');
		await B.fits('friends tab');
		await B.shot('02-friends');
		if (part('me')) {
			await B.go('/games/me/settings/');
			const sw = (k) => B.page.$eval(`[data-inv-sw="${k}"]`, (e) => (e.getClientRects().length ? e.getAttribute('aria-checked') : 'hidden'));
			R.ok((await B.has('.me-inv')) && (await sw('on')) === 'true' && (await sw('here')) === 'true' && (await sw('quiet')) === 'false', 'settings: on, here on, no quiet hours');
			await B.tap('[data-inv-sw="quiet"]');
			R.ok((await B.has('[data-inv-hours]')) && (await B.says('[data-me-saved]', 'ذخیره')), 'quiet hours: from eleven to eight', await B.text('[data-inv-hours]').then((t) => t.slice(0, 40)));
			await B.page.select('[data-inv-hours] [name="from"]', '0');
			await sleep(1200);
			R.ok(wp(`echo wp_json_encode(kmpr_inv_set(${uid('b')})['quiet']);`) === '[0,8]', 'the hour is saved');
			await B.page.$eval('.me-inv', (e) => e.scrollIntoView({ block: 'center' }));
			await B.fits('settings');
			await B.shot('03-settings');
			await B.tap('[data-inv-sw="on"]');
			await sleep(1000);
			R.ok((await sw('here')) === 'hidden' && (await sw('quiet')) === 'hidden' && (await sw('on')) === 'false', 'all off: only that switch stays');
			await B.tap('[data-inv-sw="on"]');
			await sleep(1000);
			await B.tap('[data-inv-sw="quiet"]');
			await sleep(1000);
			await B.tap('[data-inv-sw="here"]');
			await sleep(1200);
			R.ok((await sw('here')) === 'false' && wp(`echo count(kmpr_push_devices(${uid('b')}));`) === '0', 'off on this device: the server forgets it');
			await B.tap('[data-inv-sw="here"]');
			await sleep(1500);
			R.ok((await sw('here')) === 'true' && wp(`echo count(kmpr_push_devices(${uid('b')}));`) === '1', 'and on again');
			await B.go('/games/me/friends/');
			await B.tap('.is-friend .ka-menu summary');
			await B.shot('04-friend-menu');
			await B.tap('.is-friend [data-mute]');
			R.ok((await B.says('.is-friend .ka-fr__s', 'بی‌صدا')) && wp(`echo wp_json_encode(kmpr_inv_set(${uid('b')})['mute']);`) === `[${uid('a')}]`, 'mute one friend');
			await B.tap('.is-friend .ka-menu summary');
			await B.tap('.is-friend [data-mute]');
			R.ok(await wait(() => wp(`echo wp_json_encode(kmpr_inv_set(${uid('b')})['mute']);`) === '[]'), 'and hear them again');
		}

		if (part('play')) {
			/* ---------- friends tab → room → notification ---------- */
			await worker(B); // stands since the first page
			await B.page.goto('about:blank');
			await A.go('/games/me/friends/');
			await A.tap('.is-friend [data-inv]');
			await A.has('.ka-dlg[open] select');
			await A.page.select('.ka-dlg[open] select', await A.page.$eval('.ka-dlg[open] select', (s) => [...s.options].find((o) => /ایکس/.test(o.textContent)).value));
			await A.fits('which game');
			await A.shot('05-which-game');
			let n = pushed.length;
			await Promise.all([A.page.waitForNavigation({ timeout: 60000 }), A.tap('.ka-dlg[open] [value="go"]')]);
			await sleep(800);
			if (await A.page.$('[data-overlay]:not([hidden]) [data-act="play"]')) await A.tap('[data-overlay]:not([hidden]) [data-act="play"]');
			R.ok((await A.has('.ka-iv li', 25000)) && (await A.says('.ka-iv__s', 'فرستاده شد')), 'the room opens with the invitation on its way', await A.text('.ka-iv'));
			R.ok(await A.page.evaluate(() => !!document.querySelector('[data-mx="copy"]')?.getClientRects().length && !!document.querySelector('[data-code]')), 'the link stays beside it');
			await A.fits('waiting room');
			await A.shot('06-waiting-sent');
			const code = roomOf('a');
			const raw = await arrives(B, n);
			const d = raw && JSON.parse(raw);
			R.ok(d && d.n === S.a.name && d.u.includes(`room=${code}`) && Object.keys(d).join() === 'n,g,u', 'encrypted message: nickname, game, room', raw);
			await (await worker(B)).deliver(raw);
			const s = await wait(async () => { const l = await shown(B); return l.length ? l : null; }) || [];
			R.ok(s.length === 1 && s[0].title === `${S.a.name} دعوتت کرد` && /ایکس/.test(s[0].body) && s[0].actions.join() === 'بریم,الان نمی‌توانم', 'the notification', JSON.stringify(s));
			R.ok(await A.says('.ka-iv__s', 'دعوت رسید'), 'the inviter sees «دعوت رسید»', await A.text('.ka-iv'));
			await A.shot('07-waiting-got');
			const t1 = await tapNote(B);
			R.ok(t1.left === 0 && t1.did.length === 1 && t1.did[0][0] === 'open' && t1.did[0][1] === new URL(d.u, T.BASE).href, 'no tab open: the tap opens that room', JSON.stringify(t1));
			R.ok(await A.says('.ka-iv__s', 'دارد می‌آید'), 'the inviter sees «دارد می‌آید»');
			await A.shot('08-waiting-coming');
			await A.tap('[data-mx="robot"]');
			R.ok(await A.has('[data-bg]:not([hidden])'), 'the robot meanwhile, the room stays open');
			R.ok(await A.says('[data-bg]', 'دارد می‌آید', 12000), 'the strip tells how it stands', await A.text('[data-bg]'));
			await A.shot('09-robot');
			await start(B, d.u);
			R.ok(await A.until(() => document.querySelector('[data-bg]').hidden && document.querySelectorAll('.mx-pl').length === 2, null, 30000), 'the friend comes: the real match', code);

			/* ---------- the end: «یک دست دیگر» ---------- */
			await B.page.goto('about:blank');
			wp(`kmpr_room_mutate('${code}', function ($r) { $r['state']['over'] = true; $r['state']['winner'] = 0; $r['status'] = 'finished'; foreach ($r['players'] as &$p) if ($p['pid'] === '${S.b.pid}') $p['left'] = true; return $r; });`);
			R.ok(await A.says('[data-layer] .ka-rivals .ka-fb', 'یک دست دیگر', 30000), 'end of a match, the friend is gone: «یک دست دیگر»', await A.text('[data-layer]'));
			await A.fits('result');
			await A.shot('10-again');
			n = pushed.length;
			await A.tap('[data-layer] .ka-rivals [data-friend-play]');
			R.ok((await A.says('.ka-iv__s', 'فرستاده شد', 25000)) && roomOf('a') !== code && (await A.page.evaluate(() => !/create|room/.test(window.location.search))), 'a new room right here, invited again');
			const code2 = roomOf('a'), raw2 = await arrives(B, n);
			R.ok(raw2.includes(code2), 'and a new notification, because the friend had come', raw2);

			/* ---------- tapped with a tab open ---------- */
			await B.go('/games/');
			await B.page.evaluate(() => Object.defineProperty(document, 'visibilityState', { get: () => 'hidden' }));
			const w = await inside(B);
			await w.evaluate(() => { const m = self.clients.matchAll.bind(self.clients); self.__m = m; self.clients.matchAll = async (o) => (self.__hide ? [] : m(o)); self.__hide = true; });
			await (await worker(B)).deliver(raw2);
			await wait(async () => (await shown(B)).length);
			await w.evaluate(() => { self.__hide = false; });
			const t2 = await tapNote(B);
			R.ok(!t2.did.some((x) => x[0] === 'open') && (await wait(() => B.page.url().includes(`room=${code2}`))), 'an open tab is used again', JSON.stringify([t2, B.page.url()]));

			/* ---------- lobby, page in front: said by the page ---------- */
			await B.go('/games/');
			gapless();
			await A.go('/games/#lobby');
			await A.beat();
			const btn = `[data-online] [data-ask-play][data-id="${S.b.pub}"]`;
			R.ok(await A.has(btn, 30000), 'lobby: «دعوت» beside a friend who is here');
			await A.page.$eval('[data-online]', (e) => e.scrollIntoView({ block: 'center' }));
			await A.fits('lobby');
			await A.shot('11-lobby');
			await A.tap(btn);
			R.ok(await A.has('.lb-ask[open] input[value="xo"]'), 'lobby: which game?');
			await A.page.$eval('.lb-ask input[value="xo"]', (e) => e.click());
			n = pushed.length;
			await Promise.all([A.page.waitForNavigation({ timeout: 60000 }), A.tap('.lb-ask [value="go"]')]);
			await sleep(800);
			if (await A.page.$('[data-overlay]:not([hidden]) [data-act="play"]')) await A.tap('[data-overlay]:not([hidden]) [data-act="play"]');
			await A.has('.ka-iv li', 25000);
			await B.page.bringToFront();
			const raw3 = await arrives(B, n);
			await (await worker(B)).deliver(raw3);
			R.ok((await B.says('.ka-toast', 'دعوتت کرد')) && !(await shown(B)).length, 'the site is open in front of the friend: a line in the page, no notification', await B.text('.ka-toasts'));
			await B.fits('toast');
			await B.shot('12-toast');
			await B.page.evaluate(() => [...document.querySelectorAll('.ka-toast button')].find((x) => /نمی‌توانم/.test(x.textContent)).setAttribute('data-qc', ''));
			await B.tap('[data-qc]');
			await A.page.bringToFront();
			R.ok(await A.says('.ka-iv__s', 'الان نمی‌تواند'), 'the inviter sees «الان نمی‌تواند»', await A.text('.ka-iv'));
			await A.shot('13-waiting-no');

			/* ---------- too late ---------- */
			const code3 = roomOf('a');
			await A.page.goto('about:blank');
			wp(`foreach (array('${code2}', '${code3}') as $x) kmpr_room_mutate($x, function ($r) { $r['status'] = 'closed'; return $r; });`);
			await B.page.bringToFront();
			await start(B, JSON.parse(raw3).u);
			R.ok(await B.has('[data-gone] [data-mx="ask-back"]', 25000), 'the room is closed: «تو دعوتش کن» instead of an error', await B.text('[data-layer]'));
			await B.fits('too late');
			await B.shot('14-too-late');
			await B.tap('[data-mx="ask-back"]');
			R.ok((await B.says('.ka-iv__s', 'فرستاده شد', 25000)) && roomOf('b') !== code3, 'one tap: my own room, the friend is invited', await B.text('.ka-iv'));
		}

		if (part('table')) {
			/* ---------- a table: the robots meanwhile, everybody opposite the friend ---------- */
			gapless();
			await start(B, '?create=1', 'mench');
			R.ok(await B.has('.mn-chairs', 25000) && await B.has('.ka-iv [data-iv-to]'), 'table: my friends in the waiting room');
			await B.fits('table');
			await B.shot('15-table');
			await B.page.$eval('.ka-iv', (e) => e.scrollIntoView({ block: 'center' }));
			await B.shot('15b-table-box');
			await B.tap(`.ka-iv [data-iv-to="${S.a.pub}"]`);
			R.ok(await B.says('.ka-iv__s', 'فرستاده شد'), 'table: invited');
			const code = roomOf('b');
			await B.tap('.mxm-small[data-tb="robots"]');
			R.ok(await B.has('[data-bg]:not([hidden])'), 'table: robots meanwhile, the table stays open', await B.text('[data-bg]'));
			await B.shot('16-table-robot');
			const url = wp(`$i = kmpr_fr_invites(${uid('a')}); echo end($i)['url'];`);
			R.ok(url.includes(code), 'table: the invitation stands', url);
			await A.page.bringToFront();
			await start(A, new URL(url).pathname + new URL(url).search);
			R.ok(await A.has('.mn-chairs', 25000), 'table: the friend sits');
			await B.page.bringToFront();
			R.ok(await B.until(() => document.querySelector('[data-bg]').hidden && document.querySelectorAll('.mn-chair:not(.is-free)').length === 2, null, 25000), 'table: back in the waiting room when the friend is there', await B.text('[data-layer]'));
			await B.shot('17-table-friend');
			await A.page.goto('about:blank');
			await start(B, '?create=1', 'hokm');
			await sleep(800);
			const four = await B.page.evaluate(() => { const x = [...document.querySelectorAll('[data-layer] button')].find((e) => /چهارنفره|چهار نفره/.test(e.textContent)); if (x) x.setAttribute('data-qc4', ''); return !!x; });
			if (four) await B.tap('[data-qc4]');
			R.ok(await B.has('.ka-iv li', 25000), 'حکم: my friends in the waiting room', await B.text('[data-layer]').then((t) => t.slice(0, 80)));
			await B.fits('hokm table');
			await B.shot('18-hokm');
			await B.tap('.mxm-small[data-tb="bots"]');
			R.ok((await B.has('[data-bg]:not([hidden])')) && (await B.page.evaluate(() => document.querySelector('[data-layer]').hidden)), 'حکم: robots meanwhile');
			await B.shot('18b-hokm-robot');
		}

		if (part('ios')) {
			friends('b', 'c');
			wp(`$p = get_user_meta(${uid('c')}, 'kmpr_friends', true); update_user_meta(${uid('c')}, 'kmpr_friends', array()); update_user_meta(${uid('b')}, 'kmpr_friends', array(${uid('a')})); update_user_meta(${uid('c')}, 'kmpr_freq_in', array(${uid('b')} => time())); update_user_meta(${uid('b')}, 'kmpr_freq_out', array(${uid('c')} => time()));`);
			const C = await person('c', { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1' });
			await C.page.bringToFront();
			await C.go('/games/me/friends/');
			await C.tap('[data-acc]');
			R.ok(await C.says('.ka-toast', 'صفحهٔ اصلی'), 'iPhone: the line says it needs the app on the home screen', await C.text('.ka-toasts'));
			await C.shot('19-iphone');
			await C.page.evaluate(() => [...document.querySelectorAll('.ka-toast button')].find((x) => /نشانم/.test(x.textContent)).setAttribute('data-qc', ''));
			await C.tap('[data-qc]');
			R.ok(await C.until(() => [...document.querySelectorAll('dialog[open], [role="dialog"]')].some((e) => e.getClientRects().length && /اشتراک|Share|صفحهٔ اصلی|Home/.test(e.textContent))), 'iPhone: the guide opens');
			await C.shot('20-iphone-guide');
		}
		const errs = people.flatMap((p) => p.errors.map((e) => `${p.key}: ${e}`));
		R.ok(!errs.length, 'no script errors', errs.join(' | '));
	} catch (e) {
		R.ok(false, 'ran to the end', e.stack.split('\n').slice(0, 4).join(' '));
		await Promise.all(people.map((p) => p.shot(`fail-${p.key}`).catch(() => {})));
	} finally {
		wp(`global $wpdb; foreach (array('${S.a.pid}', '${S.b.pid}', '${S.c.pid}') as $p) $wpdb->query("DELETE FROM " . kmpr_games_rooms_table() . " WHERE players LIKE '%{$p}%'");`);
		fs.rmSync(MU, { force: true });
		R.ok(seed('clean').left === 0, 'cleaned up');
		R.done();
		b && b.process().kill('SIGKILL');
		process.exit();
	}
})();
