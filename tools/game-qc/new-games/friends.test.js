/**
 * «دوست شویم» wherever players meet, with three members in separate browser contexts and one guest: ranks, the request toast
 * and badge, «پذیرفت» told once, lobby list, chat menu, a real online match, sign-up on the way, the friends tab, switch off.
 * Run: NODE_PATH=../../korosh-qc/node_modules node friends.test.js [p360|d1280]   (rules of the server: friends-rules.php)
 * Accounts stay as they are for everybody else: a temporary mu-plugin turns them on only for requests with this run's cookie.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const T = require('./_lib');
const { sleep } = T;
const [sizeName = 'p360'] = process.argv.slice(2);
const [, W, H, touch] = T.SIZES.find((s) => s[0] === sizeName);
const MU = path.join(__dirname, '../../../mu-plugins/qc-friends.php');
const KEY = 'qc' + Math.random().toString(36).slice(2, 12);
const ON = `if (($_COOKIE['qc_friends'] ?? '') === '${KEY}') {
	add_filter('pre_option_options_acct_on', fn() => '1');
	add_filter('pre_option_options_friends_on', fn() => '1');
	add_filter('pre_option_options_acct_notify_signup', fn() => '0');
	add_filter('pre_wp_mail', '__return_false');
}`;
const wp = (code, env = {}) => execFileSync(path.join(__dirname, '../../accounts-qc/wp.sh'), [code], { encoding: 'utf8', env: { ...process.env, ...env } }).trim();
const seed = (what) => JSON.parse(wp(fs.readFileSync(path.join(__dirname, 'friends-seed.php'), 'utf8'), { QC_DO: what }));

(async () => {
	const R = T.reporter(`friends ${sizeName}`);
	const S = seed('seed');
	fs.writeFileSync(MU, `<?php\n// QC, removed by friends.test.js\n${ON}\n`);
	let b = null;
	const people = [];
	const person = async (key, id, nickname) => {
		const c = await b.createBrowserContext(), page = await c.newPage(), errors = [];
		const cdp = await page.createCDPSession();
		await cdp.send('Page.setPrerenderingAllowed', { isAllowed: false }).catch(() => {});
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('dialog', (d) => d.accept().catch(() => {}));
		await page.setViewport({ width: W, height: H, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		const cookies = [{ name: 'qc_friends', value: KEY, domain: 'localhost', path: '/' }];
		if (S[key]) cookies.push({ name: S[key].cookie, value: S[key].value, domain: 'localhost', path: '/' });
		await page.setCookie(...cookies);
		await page.evaluateOnNewDocument((i, n) => {
			if (!localStorage.getItem('kmpr_arcade_v1')) localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: i, nickname: n, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } }));
		}, id, nickname);
		const p = { page, errors, key, touch };
		p.go = async (u) => {
			await page.goto(T.BASE + u, { waitUntil: 'domcontentloaded', timeout: 120000 });
			await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
			await sleep(700);
		};
		p.has = (sel, ms = 15000) => page.waitForSelector(sel, { visible: true, timeout: ms }).then(() => true, () => false);
		p.text = (sel) => page.$eval(sel, (e) => e.textContent.trim()).catch(() => '');
		p.until = (fn, arg, ms = 15000) => page.waitForFunction(fn, { timeout: ms }, arg).then(() => true, () => false);
		p.tap = async (sel) => {
			if (!(await p.has(sel))) throw new Error(`${key}: missing ${sel}`);
			await page.$eval(sel, (e) => e.scrollIntoView({ block: 'center' }));
			await sleep(150);
			await T.tapSel(p, sel);
			await sleep(200);
		};
		p.shot = (name) => page.screenshot({ path: path.join(T.OUT, `friends-${sizeName}-${name}.png`) });
		// every button big enough, inside the page, no sideways scroll
		p.fits = async (label) => {
			const bad = await page.evaluate((w) => {
				const out = [...document.querySelectorAll('.ka-fb, .ka-toast button, .ka-ways :is(a, button)')].filter((e) => e.getClientRects().length).map((e) => [e, e.getBoundingClientRect()])
					.filter(([, r]) => r.height < 43.5 || r.width < 43.5 || r.left < -1 || r.right > w + 1).map(([e, r]) => `${e.className} ${e.textContent.trim()} ${Math.round(r.width)}×${Math.round(r.height)} @${Math.round(r.left)}`);
				if (document.documentElement.scrollWidth > w + 1) out.push(`x-scroll ${document.documentElement.scrollWidth}`);
				return out;
			}, W);
			R.ok(!bad.length, `fits: ${label}`, bad.slice(0, 4).join(' | '));
		};
		// the heartbeat now, not in 8–25 seconds
		p.beat = () => page.evaluate(() => window.dispatchEvent(new Event('kmpr:lobby-open')));
		people.push(p);
		return p;
	};
	const btn = (key, state = '') => `[data-friend="${S[key].pub}"] .ka-fb${state ? '.is-' + state : ''}`;
	const row = (key) => `[data-rk-board] li[data-p="${S[key].pub}"] .ka-fb`;
	const clear = () => wp(`foreach (array(${S.a.uid},${S.b.uid},${S.c.uid}) as $u) foreach (array('kmpr_friends','kmpr_freq_in','kmpr_freq_out','kmpr_blocked','kmpr_findable','kmpr_fr_news') as $k) delete_user_meta($u, $k);`);
	const board = `/games/ranks/${S.snake}/`;
	try {
		b = await T.launch();
		const A = await person('a', S.a.pid, S.a.name), B = await person('b', S.b.pid, S.b.name);

		/* ranks → request → toast, badge, accept → told once */
		await A.go(board);
		R.ok(await A.has(btn('b', 'add')) && await A.has(btn('c', 'add')), 'ranks: members have the button');
		R.ok(!(await A.page.$(row('a'))), 'ranks: my own row has none');
		const others = await A.page.$$eval('[data-rk-board] li', (l, pubs) => l.filter((x) => x.querySelector('.ka-fb') && !pubs.includes(x.dataset.p)).length, [S.b.pub, S.c.pub]);
		R.ok(others === 0, 'ranks: visitors without an account have none', String(others));
		await A.fits('ranks');
		await A.shot('1-ranks');
		await A.tap(btn('b', 'add'));
		R.ok(await A.has(btn('b', 'sent')) && /فرستاده شد/.test(await A.page.$eval(btn('b'), (e) => e.getAttribute('aria-label'))), 'tap: «فرستاده شد»');
		await A.fits('ranks after the tap');
		await A.shot('2-ranks-sent');
		await A.go('/games/ranks/');
		R.ok(await A.has(btn('c', 'add')) && await A.has(btn('b', 'sent')), 'podium: buttons, and the sent one remembers');
		await A.fits('podium');
		await A.shot('3-podium');

		await B.go('/games/');
		R.ok(await B.has('.ka-toast[data-ask]', 20000) && /می‌خواهد با تو دوست شود/.test(await B.text('.ka-toast')), 'the other one: a toast', await B.text('.ka-toast'));
		const badge = await B.page.evaluate(() => [...document.querySelectorAll('.ka-freq')].filter((e) => e.getClientRects().length).map((e) => e.textContent));
		R.ok(badge.length >= 1 && badge.every((t) => t === '۱'), 'badge on the profile button', badge.join());
		await B.fits('toast');
		await B.shot('4-toast');
		await B.go('/games/me/');
		R.ok(!(await B.has('.ka-toast[data-ask]', 5000)), 'one toast per request, also after a new page');
		R.ok((await B.text('[data-me-tab="friends"] .ka-freq')) === '۱', 'badge on the friends tab');
		await B.shot('5-me');
		await B.go('/games/me/friends/');
		R.ok(await B.has('[data-acc]'), 'the request stands on the friends tab');
		await B.shot('6-friends-incoming');
		await B.tap('[data-acc]');
		R.ok(await B.has('.is-friend') && await B.until(() => [...document.querySelectorAll('.ka-freq')].every((e) => e.hidden)), 'accepted: a friend, the badge goes');
		await A.go('/games/');
		R.ok(await A.has('.ka-toast', 20000) && /حالا دوست توست/.test(await A.text('.ka-toast')), 'the one who asked is told', await A.text('.ka-toast'));
		await A.shot('7-accepted');
		await A.go('/games/me/');
		R.ok(!(await A.has('.ka-toast', 5000)), 'told once');
		await A.go(board);
		await A.has(btn('c', 'add'));
		R.ok(!(await A.page.$(row('b'))), 'ranks: a friend has no button');
		await A.go('/games/me/friends/');
		await A.has('.is-friend');
		await A.shot('8-friends');

		/* toast: «قبول» and «بعداً», refuse */
		await clear();
		const C = await person('c', S.c.pid, S.c.name);
		await C.go('/games/#lobby');
		await A.go('/games/#lobby');
		await A.beat();
		R.ok(await A.has(`[data-online] ${btn('c', 'add')}`, 25000), 'lobby: the button in the online list');
		await A.fits('lobby list');
		await A.page.$eval('[data-online]', (e) => e.scrollIntoView({ block: 'center' }));
		await A.shot('9-lobby');
		await A.tap(`[data-online] ${btn('c', 'add')}`);
		R.ok(await A.has(`[data-online] ${btn('c', 'sent')}`), 'lobby: sent');
		await C.beat();
		R.ok(await C.has('[data-req-friends] [data-req-yes]', 25000) && !(await C.page.$('.ka-toast[data-ask]')), 'lobby: the request comes into the list, no message over it');
		await C.go('/games/');
		R.ok(await C.has('.ka-toast[data-ask]', 25000), 'outside the lobby: the toast');
		await C.tap('.ka-toast[data-ask] .ka-btn--ghost');
		await C.go('/games/#lobby');
		await C.beat();
		R.ok(!(await C.has('.ka-toast[data-ask]', 4000)) && (await C.page.$$eval('.ka-freq', (l) => l.some((e) => !e.hidden))), '«بعداً»: quiet, the badge stays');
		R.ok(await C.has(`[data-online] ${btn('a', 'asked')}`, 15000), 'whoever asked me: «قبول دوستی» on the button');
		await C.go('/games/me/friends/');
		await C.tap('[data-dec]');
		R.ok(await C.has('.ka-ways'), 'refused: the list is empty, with the three ways');
		await C.fits('empty friends tab');
		await C.shot('10-empty');
		await A.go(board);
		R.ok(await A.has(btn('c', 'add')), 'after a refusal the button is there again');

		/* chat */
		await C.page.evaluate((p) => fetch('/wp-json/kmpr/v1/games/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': window.kmprAccount.nonce }, body: JSON.stringify({ player_id: p, nickname: 'QC چنور', avatar: {}, text: 'QC سلام، کی هست؟' }) }), S.c.pid);
		await A.go('/games/#lobby');
		const msg = `.lb-msg[data-p="${S.c.pub}"]`;
		await A.has('[data-chat]');
		await A.page.$eval('[data-chat]', (e) => e.scrollIntoView({ block: 'center' }));
		await A.has(msg);
		R.ok(!(await A.page.$(`${msg} .ka-fb`)), 'chat: nothing on the message itself');
		await A.tap(`${msg} [data-msg]`);
		R.ok(await A.has(`${msg} ${btn('c', 'add')}`), 'chat: the button in the menu of the message');
		await sleep(500);
		const cut = await A.page.evaluate(() => document.querySelector('.lb-msg__menu').getBoundingClientRect().bottom - document.querySelector('[data-chat-log]').getBoundingClientRect().bottom);
		R.ok(cut <= 1, 'chat: the menu is seen whole', String(cut));
		await A.fits('chat menu');
		await A.shot('11-chat');
		await A.tap(`${msg} ${btn('c', 'add')}`);
		R.ok(await A.has(`${msg} ${btn('c', 'sent')}`), 'chat: sent, the menu stays');
		await C.go('/games/');
		await C.has('.ka-toast[data-ask]', 20000);
		await C.tap('.ka-toast[data-ask] .ka-btn:not(.ka-btn--ghost)');
		R.ok(await C.until(() => /حالا با .* دوستی/.test(document.querySelector('.ka-toasts')?.textContent || '')), 'toast «قبول»: friends');

		/* a table of three (mench): lib/match.js draws the row for every table */
		await clear();
		const start = async (p, q, slug = 'xo') => {
			await p.go(`/games/${slug}/${q}`);
			if (await p.page.$('[data-overlay]:not([hidden]) [data-act="play"]')) await p.tap('[data-overlay]:not([hidden]) [data-act="play"]');
		};
		const roomOf = () => wp(`global $wpdb; echo $wpdb->get_var("SELECT code FROM " . kmpr_games_rooms_table() . " WHERE players LIKE '%${S.a.pid}%' ORDER BY id DESC LIMIT 1");`);
		await start(A, '?create=1', 'mench');
		await A.has('.mn-chairs', 25000);
		const tbl = roomOf();
		await start(B, `?room=${tbl}`, 'mench');
		await start(C, `?room=${tbl}`, 'mench');
		await A.until(() => document.querySelectorAll('.mn-chair:not(.is-free)').length === 3, null, 25000);
		await A.tap('[data-tb="start"]');
		R.ok(await A.until(() => document.querySelector('[data-layer]')?.hidden, null, 25000), 'table: three play', tbl);
		await sleep(2500);
		wp(`kmpr_room_mutate('${tbl}', function ($r) { $w = $r['state']['seats'][0]; $r['state'] = array_merge($r['state'], array('over' => true, 'more' => false, 'place' => array($w), 'dl' => 0, 'dice' => 0, 'log' => '', 'n' => $r['state']['n'] + 1)); $r['status'] = 'finished'; return $r; });`);
		R.ok(await A.has(`.ka-rivals ${btn('b', 'add')}`, 25000) && await A.has(`.ka-rivals ${btn('c', 'add')}`), 'table: both others at the end, by name', await A.text('.ka-rivals'));
		await A.fits('table result');
		await A.shot('17-table');
		await C.page.close();

		/* a real match */
		await clear();
		await start(A, '?create=1');
		await A.until(() => /[A-Z0-9]{6}/.test(document.querySelector('[data-layer]')?.textContent || ''), null, 25000);
		const code = roomOf();
		await start(B, `?room=${code}`);
		R.ok(await A.until(() => document.querySelector('[data-layer]')?.hidden && document.querySelectorAll('.mx-pl').length === 2, null, 30000), 'match: both sit', code);
		R.ok(await A.has(`.mx-bar ${btn('b', 'add')}`), 'match: the rival in the bar');
		await sleep(4500); // the greeting lies over the bar
		await A.fits('match bar');
		await A.shot('12-match');
		// B asks during the match: A is playing, so no toast now
		await B.tap(`.mx-bar ${btn('a', 'add')}`);
		await A.beat();
		R.ok(await A.has(`.mx-bar ${btn('b', 'asked')}`, 30000) && !(await A.page.$('.ka-toast[data-ask]')), 'match: the request waits quietly in the bar');
		wp(`kmpr_room_mutate('${code}', function ($r) { $h = kmpr_game_room_handlers()['xo']; for ($i = 0; $i < 200 && empty($r['state']['over']); $i++) { foreach (array(0, 1) as $s) for ($c = 0; $c < 9; $c++) { $x = call_user_func($h['move'], $r['state'], $s, array('i' => $c, 'cell' => $c), $r); if (!is_wp_error($x)) { $r['state'] = $x; break; } } } if (empty($r['state']['over'])) { $r['state']['over'] = true; $r['state']['winner'] = 0; } return $r; });`);
		R.ok(await A.has(`[data-layer] .ka-rivals ${btn('b', 'asked')}`, 25000), 'result: «قبول دوستی» of the rival');
		await A.beat();
		R.ok(!(await A.has('.ka-toast[data-ask]', 4000)), 'result: no toast for what stands there already');
		await A.fits('result');
		await A.shot('13-result');
		R.ok(await B.has(`[data-layer] .ka-rivals ${btn('a', 'sent')}`, 25000), 'result: the other side sees «فرستاده شد»');
		await A.tap(`[data-layer] .ka-rivals ${btn('b', 'asked')}`);
		R.ok(await A.has(`[data-layer] .ka-rivals ${btn('b', 'friends')}`), 'result: «دوست هستید»');
		await A.shot('14-result-friends');
		await A.page.close();
		await B.page.close();

		/* a guest */
		await clear();
		const G = await person('g', 'aaaaaaaa-5555-4555-8555-00000000000a', 'QC گلی');
		await G.go(board);
		R.ok(await G.has(btn('b', 'add')), 'guest: sees the button');
		await G.tap(btn('b', 'add'));
		R.ok(await G.has('.ka-dlg[open] [data-form="register"]') && /برای دوست شدن با QC بهار/.test(await G.text('.ka-dlg .ka-note')), 'guest: the sign-up window says why', await G.text('.ka-dlg .ka-note'));
		await G.shot('15-guest');
		await G.tap('.ka-dlg [data-close]');
		R.ok(await G.until(() => !sessionStorage.getItem('ka_want_friend')), 'guest: closed = forgotten');
		await G.tap(btn('b', 'add'));
		await G.has('.ka-dlg[open] [data-form="register"]');
		await G.page.type('.ka-dlg [data-form="register"] [name="name"]', 'QC گلی');
		await G.page.type('.ka-dlg [data-form="register"] [name="username"]', `qcfr${KEY}@example.com`);
		await G.page.type('.ka-dlg [data-form="register"] [name="password"]', 'Qc-strong-pass-42');
		await G.page.$eval('.ka-dlg [data-form="register"]', (f) => f.requestSubmit());
		R.ok(await G.until(() => window.kmprAccount?.user && /فرستاده شد/.test(document.querySelector('.ka-toast')?.textContent || ''), null, 40000), 'guest: after signing up the request goes by itself', await G.text('.ka-dlg [data-err]'));
		await G.shot('16-guest-in');
		R.ok(wp(`$i = get_user_meta(${S.b.uid}, 'kmpr_freq_in', true); echo count((array) $i) === 1 ? get_userdata(array_key_first($i))->user_email : '-';`) === `qcfr${KEY}@example.com`, 'guest: it arrived');
		await G.go(board);
		R.ok(await G.has(btn('b', 'sent')) && !(await G.has('.ka-toast', 2500)), 'guest: once');
		await G.page.close();

		/* switch off */
		const O = await person('off', 'aaaaaaaa-5555-4555-8555-00000000000b', 'QC خاموش');
		await O.page.deleteCookie({ name: 'qc_friends', domain: 'localhost', path: '/' });
		await O.go(board);
		await sleep(1500);
		const on = wp(`$_COOKIE = array(); echo kmpr_friends_on() ? 'y' : 'n';`) === 'y'; // switched on for everybody on this site: nothing to see here
		if (!on) R.ok(await O.page.evaluate(() => !document.querySelector('.ka-fs, .ka-fb, .ka-freq, .ka-toasts') && !window.kmprFriends), 'switch off: no trace');
		const off = await fetch(`${T.BASE}/wp-json/kmpr/v1/account/friends/who`, { method: 'POST', headers: { 'X-KMPR-Acct': '1' } });
		if (!on) R.ok(off.status === 404, 'switch off: no route', String(off.status));
		const errs = people.flatMap((p) => p.errors.map((e) => `${p.key}: ${e}`));
		R.ok(!errs.length, 'no script errors', errs.join(' | '));
	} catch (e) {
		R.ok(false, 'ran to the end', e.stack.split('\n').slice(0, 3).join(' '));
		await Promise.all(people.map((p) => p.shot(`fail-${p.key}`).catch(() => {})));
	} finally {
		fs.rmSync(MU, { force: true });
		const left = seed('clean').left;
		R.ok(left === 0, 'cleaned up', String(left));
		R.done && R.done();
		b && b.process().kill('SIGKILL');
		process.exit();
	}
})();
