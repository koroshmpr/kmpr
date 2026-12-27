/**
 * «One person, one player» in real browsers on the lab site: a taken name, connecting by code and by QR link, hand-over from
 * Instagram's browser, a browser that forgot, the message about a name, an e-mail for a connected account.
 *   NODE_PATH=../korosh-qc/node_modules node identity.test.cjs [p360|p390|l844|d1280] [code,carry,back]
 * Server rules: identity-rules.php. QR codes: qr.test.cjs. Players and accounts of the test are removed at the end.
 */
const { execFileSync } = require('child_process');
const path = require('path');
const T = require('../game-qc/new-games/_lib');
const size = process.argv[2] || 'p390', parts = (process.argv[3] || 'code,carry,back').split(',');
const VP = { p360: [360, 640], p390: [390, 844], l844: [844, 390], d1280: [1280, 800] }[size], phone = size[0] !== 'd';
const BASE = process.env.BASE || 'http://localhost:10039', OUT = path.join(__dirname, 'out');
const php = (code) => execFileSync(path.join(__dirname, 'wp.sh'), [code], { encoding: 'utf8' }).trim();
const RUN = 'کیوسی' + Array.from({ length: 5 }, () => 'ابپتجدرسمن'[Math.floor(Math.random() * 10)]).join('');
let bad = 0;
const ok = (c, t, x) => (c || bad++, console.log(`${c ? 'PASS' : 'FAIL'} [${size}] ${t}${c ? '' : ' ' + JSON.stringify(x)}`));
const sleep = T.sleep;
const CLEAN = `global $wpdb; require_once ABSPATH."wp-admin/includes/user.php"; $t=kmpr_games_players_table(); $like="${RUN}%";
foreach ($wpdb->get_results($wpdb->prepare("SELECT player_id, user_id FROM $t WHERE nickname LIKE %s", $like)) as $r) { if ($r->user_id) { wp_delete_user((int)$r->user_id); } $wpdb->delete($t, array("player_id"=>$r->player_id)); $wpdb->delete(kmpr_games_table(), array("player_id"=>$r->player_id)); }
$wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '%kmpr\\\\_ar\\\\_%' OR option_name LIKE '%kmpr\\\\_grl\\\\_%'"); echo "clean";`;

(async () => {
	const b = await T.launch(), errors = [];
	const open = async (url = '/games/', { seed, ua } = {}) => {
		const ctx = await b.createBrowserContext(), page = await ctx.newPage();
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('dialog', (d) => d.accept());
		await page.setViewport({ width: VP[0], height: VP[1], isMobile: phone, hasTouch: phone, deviceScaleFactor: 1 });
		if (ua) await page.setUserAgent(ua);
		if (seed) await page.evaluateOnNewDocument((s) => localStorage.kmpr_arcade_v1 || localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 }, ...s })), seed);
		await page.goto(BASE + url, { waitUntil: 'domcontentloaded' });
		return page;
	};
	const me = (p) => p.evaluate(() => { const x = JSON.parse(localStorage.kmpr_arcade_v1 || '{}'); return { id: x.id, name: x.nickname, snake: x.games?.snake?.best, user: window.kmprAccount?.user?.id, light: window.kmprAccount?.user?.light }; });
	const tap = (p, sel) => p.$eval(sel, (el) => el.click());
	const shot = (p, n) => p.screenshot({ path: path.join(OUT, `id-${size}-${n}.png`) });
	const fits = async (p, sel, what) => {
		const r = await p.$eval(sel, (d) => {
			const w = d.querySelector('.ka-sheet, .gc-hello__card') || d, q = w.getBoundingClientRect();
			return { small: [...w.querySelectorAll('button, input')].filter((x) => x.offsetParent && !x.closest('.ka-hp')).map((x) => [x.textContent.trim().slice(0, 20), Math.round(x.getBoundingClientRect().height)]).filter((x) => x[1] < 43.5), wide: w.scrollWidth - w.clientWidth, page: document.documentElement.scrollWidth - innerWidth, out: q.left < -1 || q.right > innerWidth + 1, tall: d.scrollHeight - d.clientHeight };
		});
		ok(!r.small.length && r.wide <= 0 && r.page <= 0 && !r.out, `${what}: fits, buttons large enough`, r);
	};
	const hello = async (p, name) => {
		await p.waitForSelector('.gc-hello[open] input', { timeout: 20000 });
		await p.$eval('.gc-hello input', (i, v) => (i.value = v), name);
		await tap(p, '.gc-hello__go');
	};
	const play = (p, best) => p.evaluate((best) => { const x = JSON.parse(localStorage.kmpr_arcade_v1); x.games.snake = { best, plays: 2, time: 9, ach: ['m' + best], last: best, at: Date.now() }; localStorage.kmpr_arcade_v1 = JSON.stringify(x); window.dispatchEvent(new Event('kmpr:profile-reload')); }, best);
	const named = (p, n) => p.waitForFunction((n) => JSON.parse(localStorage.kmpr_arcade_v1 || '{}').nickname === n && !document.querySelector('.gc-hello[open]'), { timeout: 15000 }, n);
	const signed = (p) => p.waitForFunction(() => window.kmprAccount?.user && document.readyState !== 'loading', { timeout: 25000, polling: 300 });

	const run = {
		async code() {
			const a = await open();
			await hello(a, RUN);
			await named(a, RUN);
			await play(a, 120);
			const c = await open();
			await hello(c, RUN);
			await c.waitForFunction(() => document.querySelectorAll('.gc-hello [data-nick]').length === 3 && document.querySelector('.gc-hello .is-me'), { timeout: 10000 });
			ok(!(await me(c)).name, 'a taken name is not taken over', await me(c));
			await sleep(400);
			await shot(c, '1-taken');
			await fits(c, '.gc-hello', 'the name question');
			await c.goto(BASE + '/games/', { waitUntil: 'domcontentloaded' });
			await c.waitForSelector('.gc-hello[open] [data-nick]', { timeout: 15000 });
			await hello(c, RUN);
			await c.waitForSelector('.gc-hello .is-me', { timeout: 10000 });
			await play(c, 200);
			await tap(c, '.gc-hello .is-me');
			await c.waitForSelector('.ka-link-dlg[open] input[name=code]');
			await a.goto(BASE + '/games/me/settings/', { waitUntil: 'domcontentloaded' });
			await a.waitForSelector('[data-me-panel="settings"] [data-acct-link="show"]');
			await sleep(700);
			if (phone) await a.$eval('[data-acct-link="show"]', (e) => e.scrollIntoView({ block: 'center' }));
			await shot(a, '2-settings');
			await tap(a, '[data-me-panel="settings"] [data-acct-link="show"]');
			await a.waitForSelector('.ka-code__n', { timeout: 10000 });
			await sleep(400);
			await shot(a, '3-code');
			await fits(a, '.ka-link-dlg', 'the code');
			const code = await a.$eval('.ka-code__n', (e) => e.textContent.trim());
			await c.type('.ka-link-dlg input[name=code]', '12');
			await tap(c, '.ka-link-dlg [type=submit]');
			ok(/هشت رقم/.test(await c.$eval('.ka-link-dlg [data-err]', (e) => e.textContent)), 'too short a code is said');
			await c.$eval('.ka-link-dlg input[name=code]', (i, v) => (i.value = v), code);
			await shot(c, '4-enter');
			await fits(c, '.ka-link-dlg', 'typing the code');
			await tap(c, '.ka-link-dlg [type=submit]');
			await c.waitForSelector('.ka-who', { timeout: 10000 });
			await sleep(200);
			await shot(c, '5-who');
			await fits(c, '.ka-link-dlg', 'the question who it is');
			ok((await c.$eval('.ka-who b', (e) => e.textContent)) === RUN, 'the name of the other device is shown');
			await tap(c, '[data-yes]');
			await signed(c);
			await signed(a);
			await sleep(2500);
			const [x, y] = [await me(a), await me(c)];
			ok(x.user && x.user === y.user && x.id === y.id && x.name === RUN && y.name === RUN && x.light, 'both devices are one player now', [x, y]);
			await a.reload({ waitUntil: 'domcontentloaded' });
			await sleep(1500);
			ok((await me(a)).snake === 200 && y.snake === 200, 'and both have the better record', [await me(a), y]);
			await play(a, 555);
			await a.evaluate(() => window.dispatchEvent(new Event('kmpr:game-over')));
			await sleep(3500);
			await c.reload({ waitUntil: 'domcontentloaded' });
			await sleep(1500);
			ok((await me(c)).snake === 555, 'a new record on one is on the other', await me(c));
			// the session is lost, the browser's memory stays
			await c.deleteCookie(...(await c.cookies()));
			await c.reload({ waitUntil: 'domcontentloaded' });
			await sleep(4500);
			ok((await me(c)).user === x.user && (await me(c)).id === x.id, 'a lost session opens again by itself', await me(c));
			await a.goto(BASE + '/account/#ka-secure-t', { waitUntil: 'load' });
			await a.waitForSelector('[data-secure]');
			await sleep(500);
			await shot(a, '6-account');
			ok(!(await a.$('[data-password]')) && !!(await a.$('[data-secure]')), 'the account page asks for e-mail and password, not for an old password');
			await a.type('[data-secure] [name=email]', `qcid${Date.now()}@example.com`);
			await a.type('[data-secure] [name=password]', 'Qc-pass-4242');
			await tap(a, '[data-secure] [type=submit]');
			await a.waitForFunction(() => window.kmprAccount?.user?.hasEmail && !window.kmprAccount.user.light, { timeout: 15000, polling: 300 });
			ok((await me(a)).user === x.user, 'the same account has an e-mail address now');
			await c.reload({ waitUntil: 'domcontentloaded' });
			await c.waitForSelector('.ka-toast', { timeout: 12000 });
			ok(/بیرون آمده‌ای/.test(await c.$eval('.ka-toast', (e) => e.textContent)), 'the other device is told to sign in');
		},
		async carry() {
			const IG = 'Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36 Instagram 340.0.0.22.109 Android';
			const n = RUN + 'گ', id = 'aaaaaaaa-9999-4999-8999-' + String(Date.now()).slice(-12);
			const a = await open('/games/', { ua: IG, seed: { id, nickname: n, games: { snake: { best: 77, plays: 1, time: 5, ach: [], last: 77, at: 1 } } } });
			await a.waitForSelector('[data-pwa-sheet="inapp"]', { timeout: 15000 });
			await a.waitForFunction(() => location.search.includes('carry='), { timeout: 10000 }).catch(() => {});
			let url = await a.evaluate(() => location.href);
			if (!url.includes('carry=')) { // the very first visit: the server did not know the name yet
				await tap(a, '[data-pwa="later"].pwa-btn');
				await sleep(2500);
				await a.evaluate(() => localStorage.removeItem('kmpr_pwa'));
				await a.goto(BASE + '/games/', { waitUntil: 'domcontentloaded' });
				await a.waitForFunction(() => location.search.includes('carry='), { timeout: 15000 }).catch(() => {});
				url = await a.evaluate(() => location.href);
			}
			ok(/install=1/.test(url) && /carry=[0-9a-f]{40}/.test(url), 'the address that leaves Instagram carries the player', url);
			const c = await open(url.replace(BASE, ''));
			await c.waitForSelector('.ka-who', { timeout: 15000 });
			await sleep(300);
			await shot(c, '7-carry');
			await fits(c, '.ka-link-dlg', 'arriving in the browser');
			ok(!(await c.evaluate(() => location.search)).includes('carry'), 'the ticket is out of the address at once');
			await tap(c, '[data-yes]');
			await signed(c);
			await sleep(800);
			ok((await me(c)).name === n && (await me(c)).id === id && (await me(c)).snake === 77, 'the browser has the player and the records', await me(c));
			await a.reload({ waitUntil: 'domcontentloaded' });
			await signed(a).catch(() => {});
			ok((await me(a)).user === (await me(c)).user, 'Instagram\'s browser joins on its next visit', await me(a));
			const d = await open(url.replace(BASE, ''));
			await d.waitForSelector('.gc-hello[open], [data-pwa-sheet]', { timeout: 15000 });
			ok(!(await d.$('.ka-who')), 'a used ticket does nothing');
			const m = await c.evaluate(async () => [(await (await fetch('/games/manifest.webmanifest?carry=' + 'ab'.repeat(20))).json()).start_url, (await (await fetch('/games/manifest.webmanifest?carry=<x>')).json()).start_url]);
			ok(m[0].endsWith('&carry=' + 'ab'.repeat(20)) && !m[1].includes('carry'), 'the app of an iPhone starts with the ticket', m);
		},
		async back() {
			const n = RUN + 'ف', p = await open();
			await hello(p, n);
			await named(p, n);
			await sleep(1500);
			const was = await me(p);
			await p.evaluate(() => (localStorage.clear(), sessionStorage.clear()));
			await p.reload({ waitUntil: 'domcontentloaded' });
			await sleep(4000);
			ok((await me(p)).id === was.id && (await me(p)).name === n && !(await p.$('.gc-hello[open]')), 'a browser that forgot everything is known again without a question', await me(p));
			const c = await open('/games/', { seed: { id: 'aaaaaaaa-9999-4999-8999-' + String(Date.now() + 5).slice(-12), nickname: n } });
			await c.waitForSelector('.ka-toast', { timeout: 25000 });
			await sleep(300);
			await shot(c, '8-news');
			ok((await me(c)).name === n + ' ۲', 'an old player with the same name gets a number and is told', await me(c));
			await tap(c, '.ka-toast [data-i="0"]');
			await c.waitForSelector('.gc-hello[open] #gc-name-t');
			await sleep(400);
			await shot(c, '9-other');
			await fits(c, '.gc-hello', 'choosing another name');
			await c.$eval('.gc-hello input', (i, v) => (i.value = v), n + 'و');
			await tap(c, '.gc-hello__go');
			await named(c, n + 'و');
			ok(true, 'another name is taken');
			await c.reload({ waitUntil: 'domcontentloaded' });
			await sleep(5000);
			ok(!(await c.$('.ka-toast')), 'and nothing more is said');
		},
	};
	try {
		for (const k of parts) await run[k]();
	} catch (e) {
		ok(false, 'ran to its end', String(e.stack || e).slice(0, 500));
		for (const [i, p] of (await b.pages()).entries()) await p.screenshot({ path: path.join(OUT, `id-${size}-fail${i}.png`) }).catch(() => {});
	}
	ok(!errors.length, 'no page errors', errors.slice(0, 4));
	await b.close();
	console.log(php(CLEAN), bad ? `${bad} FAILED` : 'all passed');
	process.exit(bad ? 1 : 0);
})();
