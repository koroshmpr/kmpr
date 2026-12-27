/**
 * «درخواست بازی» in the lobby, search, and friendship with somebody who has no account yet: four people in their own browsers.
 * Run: NODE_PATH=../../korosh-qc/node_modules node asks.test.js [p360|p390|d1280] [play,open,search,guest,rules]
 * Members come from friends-seed.php (not together with friends.test.js / invites.test.js). Local site only.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const T = require('./_lib');
const { sleep } = T;
const [sizeName = 'p360', parts = 'play,open,search,guest,rules'] = process.argv.slice(2);
const [, W, H, touch] = T.SIZES.find((s) => s[0] === sizeName);
const does = (x) => parts.split(',').includes(x);
const wp = (code, env = {}) => execFileSync(path.join(__dirname, '../../accounts-qc/wp.sh'), [code], { encoding: 'utf8', env: { ...process.env, ...env } }).trim();
const seed = (what) => JSON.parse(wp(fs.readFileSync(path.join(__dirname, 'friends-seed.php'), 'utf8'), { QC_DO: what }));
const crypto = require('crypto');
const pubOf = (id) => crypto.createHash('sha256').update(id).digest('hex').slice(0, 10);
const uuid = () => 'aaaaaaaa-5555-4555-8555-' + crypto.randomBytes(6).toString('hex');

(async () => {
	const R = T.reporter(`asks ${sizeName}`);
	const S = seed('seed');
	wp(`global $wpdb; delete_transient('kmpr_presence'); $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '%kmpr_ask%' OR option_name LIKE '%kmpr_gfr_%' OR option_name LIKE '%kmpr_grl_%'");`);
	const people = [];
	let b = null;
	const person = async (key, nickname, id) => {
		const c = await b.createBrowserContext(), page = await c.newPage(), errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('dialog', (d) => d.accept().catch(() => {}));
		await page.setViewport({ width: W, height: H, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		if (S[key]) await page.setCookie({ name: S[key].cookie, value: S[key].value, domain: 'localhost', path: '/' });
		await page.evaluateOnNewDocument((i, n) => {
			localStorage.kmpr_pwa = JSON.stringify({ snooze: Date.now() + 9e8 });
			if (!localStorage.kmpr_arcade_v1) localStorage.kmpr_arcade_v1 = JSON.stringify({ id: i, nickname: n, hash: '', sound: false, games: {}, avatar: { style: n.length % 2 ? 'cat' : 'fox', hue: (n.length * 47) % 360 } });
		}, id, nickname);
		const p = { page, errors, key, id, pub: pubOf(id), touch };
		p.go = async (u) => {
			await page.goto(T.BASE + u, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
			await sleep(500);
		};
		p.has = (sel, ms = 15000) => page.waitForSelector(sel, { visible: true, timeout: ms }).then(() => true, () => false);
		p.text = (sel) => page.$eval(sel, (e) => e.textContent.trim()).catch(() => '');
		p.until = (fn, arg, ms = 15000) => page.waitForFunction(fn, { timeout: ms }, arg).then(() => true, () => false);
		p.tap = async (sel) => {
			if (!(await p.has(sel))) throw new Error(`${key}: missing ${sel}`);
			await page.$eval(sel, (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
			await sleep(250);
			await T.tapSel(p, sel);
			await sleep(200);
		};
		p.shot = (name) => page.screenshot({ path: path.join(T.OUT, `asks-${sizeName}-${name}.png`) });
		p.fits = async (label, root = '.lb') => {
			const bad = await page.evaluate((w, root) => {
				const out = [...document.querySelectorAll(`${root} :is(button, a, input:not([type=radio], [type=checkbox]))`)].filter((e) => e.getClientRects().length).map((e) => [e, e.getBoundingClientRect()])
					.filter(([, r]) => r.height < 43.5 || r.width < 43.5 || r.left < -1 || r.right > w + 1).map(([e, r]) => `${e.className} ${e.textContent.trim().slice(0, 20)} ${Math.round(r.width)}×${Math.round(r.height)} @${Math.round(r.left)}`);
				if (document.documentElement.scrollWidth > w + 1) out.push(`x-scroll ${document.documentElement.scrollWidth}`);
				return out;
			}, W, root);
			R.ok(!bad.length, `fits: ${label}`, bad.slice(0, 4).join(' | '));
		};
		p.beat = () => page.evaluate(() => window.dispatchEvent(new Event('kmpr:lobby-open')));
		people.push(p);
		return p;
	};
	const ask = async (p, q, engine) => {
		await p.beat();
		await p.tap(`[data-online] [data-ask-play][data-id="${q.pub}"]`);
		if (!(await p.has('.lb-ask[open]', 5000))) throw new Error('the question «which game» did not open');
		await p.page.$eval(`.lb-ask input[value="${engine}"]`, (e) => e.click());
	};
	const playing = (p) => p.until(() => document.querySelector('[data-layer]')?.hidden && document.querySelectorAll('.mx-pl').length === 2, null, 30000);
	try {
		b = await T.launch();
		const [G, K, C] = await Promise.all([person('g', 'مینا', uuid()), person('k', 'بهرام', uuid()), person('x', 'سارا', uuid())]);

		if (does('play')) {
			await Promise.all([G.go('/games/#lobby'), K.go('/games/#lobby')]);
			R.ok(await G.has('[data-req-none] button') && (await G.text('#lb-req-t')) === 'درخواست‌های بازی', 'empty list of requests, with its door');
			await K.beat(); await G.beat();
			R.ok(await G.has(`[data-online] [data-ask-play][data-id="${K.pub}"]`), 'a guest beside a guest: «بازی»');
			await G.has(`[data-online] [data-friend="${K.pub}"] .ka-fb.is-add`);
			R.ok(!!(await G.page.$(`[data-online] [data-friend="${K.pub}"] .ka-fb.is-add`)), '… and «دوست شویم»');
			// nobody changes places under a finger: the row stays although the others move all the time
			const row = () => G.page.evaluate(() => [...document.querySelectorAll('[data-online] .lb-row')].map((e) => e.dataset.k));
			await C.go('/games/#lobby');
			await C.beat(); await G.beat(); await sleep(1500);
			const was = await row();
			for (const x of [C, K, C]) { await x.beat(); await sleep(400); await G.beat(); await sleep(900); }
			const is = (await row()).filter((k) => was.includes(k));
			R.ok(was.length > 2 && is.join() === was.filter((k) => is.includes(k)).join(), 'the list keeps its order', `${was} → ${is}`);
			await C.go(`/games/${S.snake}/`);
			await G.fits('lobby');
			await G.page.evaluate(() => scrollTo(0, 0));
			await G.shot('1-lobby');
			await ask(G, K, 'xo');
			await G.fits('which game', '.lb-ask[open]');
			await G.shot('2-choose');
			await G.tap('.lb-ask [value="go"]');
			R.ok(await G.has('.mxm-ask', 30000) && /بهرام/.test(await G.text('.mxm-title')), 'the room waits for him by name', await G.text('.mxm-title'));
			const t0 = Date.now();
			R.ok(await K.has('[data-req-mine] [data-req-yes]', 15000), `the request stands in his lobby (${Date.now() - t0} ms)`);
			R.ok(/مینا.*می‌خواهد با تو «.+» بازی کند/.test(await K.text('[data-req-mine]')) && !(await K.page.$('.ka-toast, .kw')), 'in words, no message over it', await K.text('[data-req-mine]'));
			await K.fits('lobby with a request');
			await K.shot('3-request');
			R.ok(await G.until(() => /رسید/.test(document.querySelector('.mxm-ask')?.textContent)), 'she sees that it arrived');
			await G.fits('waiting room', '[data-layer]');
			await G.shot('4-waiting');
			await K.tap('[data-req-mine] [data-req-yes]');
			R.ok((await Promise.all([playing(G), playing(K)])).every(Boolean), 'accepted: both play');
			await K.shot('5-match');
			await G.go('/games/#lobby');
			await K.go(`/games/${S.snake}/`);
			await G.page.evaluate(() => sessionStorage.clear());
		}

		if (does('open')) {
			await Promise.all([G.go('/games/#lobby'), K.go(`/games/${S.snake}/`), C.go('/games/#lobby')]);
			wp(`global $wpdb; $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '%kmpr_askgap%'");`);
			await K.beat();
			await ask(G, K, 'xo');
			await G.tap('.lb-ask [value="go"]');
			R.ok(await K.has('.ka-toast[data-play]', 25000), 'on another page: a message', await K.text('.ka-toast'));
			await K.fits('message', '.ka-toasts');
			await K.shot('6-toast');
			await K.tap('.ka-toast[data-play] .ka-btn--ghost');
			R.ok(await G.has('[data-ask-all]', 15000) && /الان نمی‌تواند/.test(await G.text('.mxm-ask')), '«الان نه»: she sees it, and what she can do');
			await G.fits('refused', '[data-layer]');
			await G.shot('7-no');
			await K.beat();
			await sleep(1500);
			R.ok(!(await K.page.$('.ka-toast[data-play]')), 'he is not asked twice');
			await G.tap('[data-ask-all]');
			R.ok(await G.until(() => /هر کسی می‌تواند قبول کند/.test(document.querySelector('.mxm-ask')?.textContent)), '«هر کسی بیاید»');
			R.ok(await C.has('[data-lobby] a.lb-btn', 15000), 'a third one sees it in the lobby', await C.text('[data-lb-req]'));
			await C.shot('8-for-all');
			await C.tap('[data-lobby] a.lb-btn');
			R.ok((await Promise.all([playing(G), playing(C)])).every(Boolean), 'and plays with her');
			// again right after «no»
			await G.go('/games/#lobby'); await K.beat();
			await ask(G, K, 'xo');
			await G.tap('.lb-ask [value="go"]');
			R.ok(await G.until(() => /الان نمی‌تواند/.test(document.querySelector('.lb-ask .lb-err')?.textContent)), 'after «no»: ten minutes of peace', await G.text('.lb-ask .lb-err'));
			await G.page.evaluate(() => document.querySelector('.lb-ask').close());
			// a table for more than two
			wp(`global $wpdb; $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '%kmpr_askgap%'");`);
			await K.go('/games/#lobby'); await K.beat();
			await ask(G, K, 'mench');
			await G.tap('.lb-ask [value="go"]');
			R.ok(await G.has('.mxm-ask', 30000), 'table (mench): the request on it');
			await K.tap('[data-req-mine] [data-req-yes]');
			R.ok(await G.until(() => document.querySelectorAll('.mn-chair:not(.is-free)').length === 2, null, 30000), 'table: he sits down');
			await G.shot('9-table');
		}

		if (does('search')) {
			const A = await person('a', S.a.name, S.a.pid), B = await person('b', S.b.name, S.b.pid);
			await Promise.all([A.go('/games/#lobby'), K.go('/games/#lobby')]);
			await A.has('.lb-find input');
			const find = async (p, q) => {
				await p.page.$eval('[data-friend-find] input', (e) => { e.scrollIntoView({ block: 'center', behavior: 'instant' }); e.value = ''; });
				await p.page.type('[data-friend-find] input', q);
				await sleep(1100);
				return p.page.$$eval('[data-friend-find] [data-found]', (l) => l.map((x) => x.dataset.found));
			};
			const part = S.b.name.split(' ').pop().slice(0, 3);
			R.ok((await find(A, part)).includes(S.b.pub), `search «${part}» finds a member who is not here`);
			await A.has(`[data-found="${S.b.pub}"] .ka-fb.is-add`);
			R.ok(!(await A.has('[data-online] .lb-row', 300)), 'nobody stands there twice: the list waits while there are results');
			await A.fits('search in the lobby');
			await A.shot('10-search');
			R.ok(!(await find(A, S.a.name.split(' ').pop())).includes(S.a.pub), 'not myself');
			R.ok((await find(A, 'بهرام')).includes(K.pub), 'and a guest who is here now');
			R.ok(/پیدا نشد/.test((await find(A, 'ققققق'), await A.text('.ka-find__s'))), 'nobody: said in words');
			await find(A, S.b.name);
			await A.tap(`[data-found="${S.b.pub}"] .ka-fb.is-add`);
			R.ok(await A.has(`[data-found="${S.b.pub}"] .ka-fb.is-sent`), 'request from the search');
			await B.go('/games/#lobby');
			R.ok(await B.has('[data-req-friends] [data-req-yes]', 15000), 'she has it in the lobby', await B.text('[data-lb-req]'));
			await B.fits('lobby with a friend request');
			await B.shot('11-friend-request');
			await B.tap('[data-req-friends] [data-req-yes]');
			R.ok(await B.until(() => document.querySelector('[data-req-friends]').hidden), 'accepted there, the line goes');
			R.ok(wp(`echo in_array(${S.a.uid}, kmpr_fr_friends(${S.b.uid}), true) ? 'y' : 'n';`) === 'y', 'they are friends');
			// a friend asked from the lobby = an invitation with states
			await A.page.$eval('[data-friend-find] input', (e) => { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); });
			R.ok(await A.has('[data-online] .lb-row'), 'search emptied: the list is back');
			await B.beat(); await A.beat();
			R.ok(await A.until((id) => window.kmprFriends.state(id) === 'friends', S.b.pub, 20000), 'the other one hears that they are friends now');
			await ask(A, { pub: S.b.pub }, 'xo');
			await A.tap('.lb-ask [value="go"]');
			R.ok(await B.has('[data-req-mine] [data-req-yes]', 20000) && /دوستت دعوتت کرده/.test(await B.text('[data-req-mine]')), 'a friend: the invitation stands in the same list', await B.text('[data-req-mine]'));
			await B.shot('12-invitation');
			await B.tap('[data-req-mine] [data-req-yes]');
			R.ok((await Promise.all([playing(A), playing(B)])).every(Boolean), 'friends play');
			await A.go('/games/me/friends/');
			R.ok(await A.has('[data-friends-root] [data-friend-find] input') && await A.has('.is-friend'), 'friends tab: search on top, the friend below');
			await find(A, S.c.name);
			await A.fits('friends tab', '[data-friends-root]');
			await A.page.evaluate(() => scrollTo(0, 0));
			await A.shot('13-friends');
			await B.page.close();

			if (does('guest')) {
				await A.go('/games/#lobby'); await K.go('/games/#lobby'); await K.beat(); await A.beat();
				await A.tap(`[data-online] [data-friend="${K.pub}"] .ka-fb.is-add`);
				R.ok(await A.has(`[data-online] [data-friend="${K.pub}"] .ka-fb.is-sent`) && /هنوز حساب ندارد/.test(await A.text('.ka-toasts')), 'a guest can be asked, and what happens then is said', await A.text('.ka-toasts'));
				await K.beat();
				R.ok(await K.has('[data-req-friends] [data-req-yes]'), 'the guest sees who asks');
				await K.go(`/games/${S.snake}/`);
				R.ok(await K.has('.ka-toast[data-ask]', 20000), 'on another page a message, once');
				await K.shot('14-guest-toast');
				await K.go('/games/#lobby');
				await K.tap('[data-req-friends] [data-req-yes]');
				R.ok(await K.has('.ka-dlg[open] [data-form="register"]') && /می‌خواهد با تو دوست شود/.test(await K.text('.ka-dlg .ka-note')), 'accepting = making an account, with the reason');
				await K.shot('15-guest-account');
				await K.page.type('.ka-dlg [data-form="register"] [name="name"]', `QC ${crypto.randomBytes(3).toString('hex')}`);
				await K.page.type('.ka-dlg [data-form="register"] [name="username"]', `qcfr${crypto.randomBytes(5).toString('hex')}@example.com`);
				await K.page.type('.ka-dlg [data-form="register"] [name="password"]', 'Qc-strong-pass-42');
				await K.page.$eval('.ka-dlg [data-form="register"]', (f) => f.requestSubmit());
				R.ok(await K.until(() => window.kmprAccount?.user && /با هم دوستید/.test(document.querySelector('.ka-toasts')?.textContent || ''), null, 40000), 'friends as soon as the account is there', await K.text('.ka-dlg [data-err]') + await K.text('.ka-toasts'));
				R.ok(wp(`echo count(kmpr_fr_friends(${S.a.uid}));`) === '2', 'on both sides');
				await K.shot('16-guest-friends');
			}
		}

		if (does('rules')) {
			const post = async (p, body, token) => { const r = await fetch(`${T.BASE}/wp-json/kmpr/v1/games/${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Room-Token': token } : {}) }, body: JSON.stringify(body) }); return { http: r.status, ...(await r.json()) }; };
			const get = async (p, token) => (await fetch(`${T.BASE}/wp-json/kmpr/v1/games/${p}`, { headers: token ? { 'X-Room-Token': token } : {} })).json();
			// a member who left the tab a moment ago hears of it by notification, one who is here does not
			const push = (ago, set = '') => wp(`global $kmpr_push_jobs; $kmpr_push_jobs = null; ${set} set_transient('kmpr_presence', array('${S.b.pub}' => array('n' => 'x', 'a' => array(), 'w' => 'hub', 't' => time() - ${ago})), 140); kmpr_ask_push(array('id' => 'qc', 'to' => '${S.b.pub}', 'name' => 'QC مینا', 'game' => kmpr_fr_game_id('xo'), 'url' => home_url('/games/xo/?room=QCQCQC'))); echo wp_json_encode($kmpr_push_jobs); $kmpr_push_jobs = null; delete_transient('kmpr_presence'); delete_user_meta(${S.b.uid}, 'kmpr_inv_set');`);
			const job = JSON.parse(push(45) || 'null');
			R.ok(job?.length === 1 && job[0].to === S.b.uid && job[0].data.n === 'QC مینا' && /^\/games\/xo\/\?room=QCQCQC$/.test(job[0].data.u), 'left 45 s ago: a notification', JSON.stringify(job));
			R.ok(push(5) === 'null', 'still here: none, the page says it');
			R.ok(push(45, `update_user_meta(${S.b.uid}, 'kmpr_inv_set', array('quiet' => array((int) gmdate('G'), ((int) gmdate('G') + 1) % 24), 'tz' => 'UTC'));`) === 'null', 'quiet hours: none');
			const u = uuid(), v = uuid(), w = uuid();
			const beat = (id, n) => post('presence', { player_id: id, nickname: n, where: 'hub', avatar: { style: 'cat', hue: 1 } });
			const many = Array.from({ length: 12 }, uuid);
			await Promise.all(many.map((id, i) => beat(id, `QC${i}`)));
			const list = (await beat(u, 'QCu')).online.map((x) => x.id);
			R.ok(many.every((id) => list.includes(pubOf(id))), 'twelve at the same moment: all are on the list', String(many.filter((id) => !list.includes(pubOf(id))).length));
			R.ok((await post('ask', { player_id: u, to: pubOf(v), game: 'xo' })).code === 'gone', 'somebody who is not here');
			await beat(v, 'QCv');
			R.ok((await post('ask', { player_id: u, to: pubOf(u), game: 'xo' })).code === 'self', 'not myself');
			R.ok((await post('ask', { player_id: u, to: pubOf(v), game: 'snake' })).code === 'game', 'only online games');
			R.ok((await post('ask', { player_id: u, to: pubOf(v), game: 'rafigh' })).http === 400, 'a game for friends is not for strangers');
			const xo = Number(wp('echo kmpr_fr_game_id("xo");'));
			const mk = async (id) => post('rooms', { player_id: id, nickname: 'QCu', game: xo, public: false });
			R.ok((await post('ask', { player_id: u, to: pubOf(v), game: 'xo' })).ok, 'asked');
			const other = await mk(w);
			R.ok(!other.ask, 'the room of somebody else is not the request');
			const room = await mk(u);
			R.ok(room.ask && room.ask.name === 'QCv', 'the next own room is');
			R.ok((await post('ask', { player_id: u, to: pubOf(v), game: 'xo' })).code === 'wait', 'the same person again: wait');
			const got = (await beat(v, 'QCv')).asks;
			R.ok(got.length === 1 && got[0].name === 'QCu' && !JSON.stringify(got).includes(u), 'delivered, without the private id');
			R.ok(!(await beat(w, 'QCw')).asks.length, 'only to whom it was sent');
			R.ok((await get(`rooms/${room.code}?ask=1`, room.token)).ask.s === 'got', 'state: arrived');
			R.ok((await post('ask/answer', { player_id: w, id: got[0].id, s: 'coming' })).http === 404, 'nobody else can answer it');
			R.ok((await post('ask/open', { code: room.code }, 'nonsense')).http === 404, 'nobody else can open the room');
			await post(`rooms/${room.code}/leave`, {}, room.token);
			R.ok(!(await beat(v, 'QCv')).asks.length && (await post('ask/answer', { player_id: v, id: got[0].id, s: 'coming' })).http === 410, 'she left: the request goes, a late «yes» is told');
			// a block is never told
			wp(`update_user_meta(${S.b.uid}, 'kmpr_blocked', array(${S.a.uid})); delete_transient('kmpr_presence');`);
			await beat(S.b.pid, 'QC'); await beat(S.a.pid, 'QC');
			await post('ask', { player_id: S.a.pid, to: S.b.pub, game: 'xo' });
			const r2 = await mk(S.a.pid);
			R.ok(r2.ask && r2.ask.s === 'sent' && !(await beat(S.b.pid, 'QC')).asks.length, 'blocked: looks sent, never arrives');
			const f = async (q) => (await (await fetch(`${T.BASE}/wp-json/kmpr/v1/account/friends/find`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-KMPR-Acct': '1', Origin: T.BASE }, body: JSON.stringify({ q }) })).json()).list || [];
			const name = S.c.name;
			R.ok((await f(name.replace(/ی/g, 'ي').replace(/ک/g, 'ك'))).some((x) => x.id === S.c.pub), 'search: Arabic letters');
			const h = wp(`echo kmpr_fr_handle(${S.c.uid});`);
			R.ok((await f('@' + h))[0]?.id === S.c.pub && (await f('@' + h.slice(0, 8))).some((x) => x.id === S.c.pub), 'search: @handle, whole and its beginning');
			R.ok(!(await f('example.com')).length && !(await f('qcfr')).length, 'search: never by e-mail or login');
			wp(`update_user_meta(${S.c.uid}, 'kmpr_findable', '0');`);
			R.ok(!(await f(name)).some((x) => x.id === S.c.pub), 'search: whoever does not want to be found is not');
			R.ok(!(await f('م')).length, 'search: two letters at least');
		}
		const errs = people.flatMap((p) => p.errors.map((e) => `${p.key}: ${e}`));
		R.ok(!errs.length, 'no script errors', errs.join(' | '));
	} catch (e) {
		R.ok(false, 'ran to the end', e.stack.split('\n').slice(0, 3).join(' '));
		await Promise.all(people.map((p) => p.shot(`fail-${p.key}`).catch(() => {})));
	} finally {
		seed('clean');
		R.done && R.done();
		b && b.process().kill('SIGKILL');
		process.exit();
	}
})();
