/**
 * «منچ» online. Run: NODE_PATH=../../korosh-qc/node_modules node mench-online.test.js [size] [parts]   (each part about a minute)
 *   online = two people by link: colours, short match, wrong moves, end, rematch · table = two people + two bots: leaving, coming
 *   back, a silent player · places = playing on after the winner · links = public table through the hub lobby, ?find=1, ?create=1, start by itself, reload ·
 *   replay = the engine plays matches of the PHP rules and must arrive at the same boards
 *   shots = the two pictures in public/images/arcade/shots, from a table of two people + two bots (nothing is tested)
 *   --rules: only the PHP rules (mench-rules.php), no browser. The old modes: mench.test.js
 * QC_DEV=mench tests the sources without a build. Test rooms and players are deleted at the end.
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const T = require('./_lib');
const { sleep } = T;
const [sizeName = 'p390', parts = 'online,table'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const RULES = process.argv.includes('--rules');
const size = T.SIZES.find((s) => s[0] === sizeName);
const other = T.SIZES.find((s) => s[0] === (sizeName === 'd1280' ? 'p360' : 'd1280'));
const THEME = path.resolve(__dirname, '../../../themes/kmpr');
const wp = (code, env = {}) => execFileSync('sh', ['../../tools/accounts-qc/wp.sh', code], { cwd: THEME, env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 1 << 28 });
const ID = { a: 'aaaaaaaa-9999-4999-8999-00000000d001', b: 'aaaaaaaa-9999-4999-8999-00000000d002' };
const DUMP = path.join(T.OUT, 'mench-dump.json');
const rules = (R, env) => {
	const out = wp('require WP_CONTENT_DIR . "/tools/game-qc/new-games/mench-rules.php";', env);
	R.ok(/all passed/.test(out) && !/FAIL|Warning|Notice|Fatal/.test(out), 'PHP rules', (out.match(/^.*(FAIL|Warning|Notice|Fatal).*$/m) || [`${(out.match(/PASS/g) || []).length} checks`])[0]);
};

(async () => {
	const R = T.reporter(`mench ${RULES ? 'rules' : `${sizeName} ${parts}`}`);
	if (RULES) {
		rules(R);
		R.done();
		process.exit();
	}
	// local site only: earlier test runs count for the limit of 20 new rooms in 10 minutes
	if (/localhost/.test(T.BASE)) wp(`global $wpdb; $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient%kmpr_grl_%'");`);
	const b = await T.launch();
	const all = [];
	let dev = null;
	const person = async (k, url, sz = size, fast = 1) => {
		const page = await (await b.createBrowserContext()).newPage();
		const [name, w, h, touch] = sz;
		const p = { page, name, w, h, touch, k, errors: [] };
		all.push(p);
		page.on('pageerror', (e) => p.errors.push(String(e.stack || e.message).slice(0, 700)));
		page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && p.errors.push(m.text()));
		page.on('dialog', (d) => d.accept().catch(() => {}));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		await page.evaluateOnNewDocument((id, nickname, fast) => {
			if (!localStorage.getItem('kmpr_arcade_v1')) localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: nickname === 'QC یک' ? 200 : 20 } }));
			if (fast > 1) {
				const real = window.setTimeout, stop = window.clearTimeout, ch = new MessageChannel(), jobs = new Map();
				let id = 1e9;
				ch.port1.onmessage = (e) => { const f = jobs.get(e.data); jobs.delete(e.data); f && f(); };
				window.setTimeout = (f, ms, ...x) => ((ms || 0) > 5 * fast ? real(f, ms / fast, ...x) : (jobs.set(++id, () => f(...x)), ch.port2.postMessage(id), id)); // short ones at once, in order
				window.clearTimeout = (i) => (jobs.delete(i) ? 0 : stop(i));
			}
		}, ID[k], k === 'a' ? 'QC یک' : 'QC دو', fast);
		if (process.env.QC_DEV) {
			const D = require('../dev-build');
			await D.attach(page, (dev ||= await D.build('mench')));
		}
		p.go = async (u) => {
			await page.goto(T.BASE + u, { waitUntil: 'domcontentloaded', timeout: 120000 });
			await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
			await sleep(500);
			await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
		};
		await p.go(url);
		return p;
	};
	const has = (p, sel, ms = 12000) => p.page.waitForSelector(sel, { timeout: ms, visible: true }).then(() => true, () => false);
	const tap = async (p, sel) => {
		if (!(await has(p, sel))) throw new Error(`missing ${sel} (${p.k})`);
		await T.tapSel(p, sel);
		await sleep(250);
	};
	const text = (p, sel) => p.page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
	const S = (p) => p.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug, s = d?._s, n = d?._net; return s && JSON.parse(JSON.stringify({ ph: s.phase, turn: s.turn, dice: s.dice, tok: s.tok, seats: s.seats, place: s.place, caps: s.caps, n: s.n, m: s.m, ...(n ? { me: n.me, bad: n.bad, busy: n.busy, vn: n.V?.n, dl: n.V?.dl } : {}) })); });
	const until = async (p, fn, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { const s = await S(p); if (s && (await fn(s))) return s; await sleep(60); } return null; };
	const calm = (p, ms) => until(p, (s) => s.n === s.vn && ['roll', 'move', 'over'].includes(s.ph), ms); // everything shown
	/** Plays by itself: taps the die or the first piece that may move. */
	const auto = (p, on = true) => p.page.evaluate((on) => {
		clearInterval(window.qcAuto);
		window.qcSeen ||= new Set();
		if (!on) return;
		window.qcAuto = setInterval(() => {
			if (!document.querySelector('[data-layer]').hidden) return;
			const dice = document.querySelector('.mn-dice');
			if (!dice.disabled) return dice.click();
			const t = [...document.querySelectorAll('.mn-tok.is-can')].at(-1);
			if (t) { const r = t.getBoundingClientRect(); document.querySelector('.mn-board').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); }
		}, 90);
	}, on);
	const api = (p, method, url, body, token) => p.page.evaluate((method, url, body, token) => fetch(`/wp-json/kmpr/v1/games/${url}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Room-Token': token } : {}) }, body: body ? JSON.stringify(body) : undefined }).then((r) => r.json()), method, url, body, token);
	const token = (p, code) => p.page.evaluate((c) => JSON.parse(sessionStorage.getItem('kmpr_room_tokens') || '{}')[c], code);
	const unlocked = (p) => p.page.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games || {}).mench || {}));
	const shot = (p, label) => T.shot(p, 'menchon', label);
	/** Moves a running match close to its end. */
	const near = (code, state) => wp(`global $wpdb; $r = kmpr_room_get('${code}'); $s = json_decode('${JSON.stringify(state)}', true) + $r['state']; $wpdb->update(kmpr_games_rooms_table(), array('state' => wp_json_encode($s), 'version' => $r['version'] + 1), array('id' => $r['id']));`);
	const fits = async (p, label) => {
		const f = await T.layout(p, '.mn');
		f.push(...(await p.page.evaluate(() => {
			const out = [], box = (e) => e.getBoundingClientRect(), vis = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length);
			const bd = box(document.querySelector('.mn-board')), st = box(document.querySelector('[data-stage]'));
			if (Math.abs(bd.width - bd.height) > 2) out.push('board not square');
			vis('.mn-chip, .mx-foot [data-status], .mx-foot button').forEach((e) => {
				const r = box(e);
				if (r.left < st.left - 1 || r.right > st.right + 1 || r.top < st.top - 1 || r.bottom > st.bottom + 1) out.push(`outside: ${e.className.slice(0, 20)}`);
				if (r.width && r.right > bd.left + 2 && r.left < bd.right - 2 && r.bottom > bd.top + 2 && r.top < bd.bottom - 2) out.push(`over the board: ${e.textContent.trim().slice(0, 18)}`);
			});
			const c = vis('.mn-chip'), foot = vis('.mx-foot [data-status], .mx-foot button').filter((e) => e.textContent.trim());
			c.forEach((e) => foot.forEach((f) => { const a = box(e), r = box(f); if (a.right > r.left + 2 && a.left < r.right - 2 && a.bottom > r.top + 2 && a.top < r.bottom - 2) out.push(`status over a card: ${f.textContent.trim().slice(0, 18)}`); }));
			return out;
		})));
		R.ok(!f.length, `fits: ${label}`, f.join(' | '));
	};
	const layerFits = async (p, label) => {
		const f = await p.page.evaluate(() => {
			const l = document.querySelector('[data-layer]');
			const bad = [...l.querySelectorAll('button,a,input')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 41.5 || r.right > innerWidth + 1 || r.left < -1); }).map((e) => `${e.textContent.trim().slice(0, 14)} ${Math.round(e.getBoundingClientRect().height)}`);
			return [...bad, ...(l.scrollWidth > l.clientWidth + 1 ? ['layer x-scroll'] : []), ...(document.documentElement.scrollWidth > innerWidth + 1 ? ['page x-scroll'] : [])];
		});
		R.ok(!f.length, `fits: ${label}`, f.join(' | '));
	};
	const start = async (p) => { await tap(p, '[data-overlay]:not([hidden]) [data-act="play"]'); await tap(p, '[data-mx-card="online"]'); };
	const table = async (A, label) => {
		await start(A);
		await layerFits(A, 'online sheet'); if (label) await shot(A, `${label}0sheet`);
		await tap(A, '[data-mx="create"]');
		await has(A, '.mn-chairs');
		const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url);
		return { link: link.replace(/^https?:\/\/[^/]+/, ''), code: link.match(/room=([A-Z0-9]+)/)[1] };
	};
	const leave = async (p) => { await p.page.evaluate(() => document.querySelector('[data-mx="menu"]').click()); await sleep(400); await tap(p, '[data-mx="leave-room"]'); await tap(p, '[data-mx="confirm-yes"]'); };
	const same = async (label, code, list) => {
		const all = [];
		for (let i = 0; i < 12; i++) { // the two pages poll at different moments
			all.length = 0;
			for (const p of list) all.push(await calm(p, 20000));
			if (all.every((s) => s && s.n === all[0].n)) break;
			await sleep(400);
		}
		R.ok(all.every((s) => s && s.n === all[0].n && s.tok.join() === all[0].tok.join() && s.turn === all[0].turn), label, all.map((s) => s && `${s.n}:${s.tok.join('/')}`).join('  '));
		return all;
	};

	const parts_ = {
		async online() {
			const A = await person('a', '/games/mench/');
			const { link, code } = await table(A, 'o');
			await layerFits(A, 'lobby, alone'); await shot(A, 'o1alone');
			R.ok(await A.page.$eval('[data-tb="start"]', (e) => e.disabled), 'nobody starts alone');
			const B = await person('b', link, other);
			R.ok(await has(B, '.mn-chairs') && /QC یک/.test(await text(B, '.mn-chairs')), 'the link opens the lobby');
			await tap(B, '.mn-chair.is-free[data-c="1"]');
			R.ok(await A.page.waitForFunction(() => !document.querySelector('.mn-chair[data-c="1"]') && /QC دو/.test(document.querySelector('.mn-chairs').textContent), { timeout: 8000 }).then(() => true, () => false), 'the friend takes green');
			R.ok(!(await B.page.$('[data-tb="goal"]')), 'only the host sets the match');
			await tap(A, '[data-tb="goal"][data-t="2"]');
			await A.page.waitForSelector('[data-tb="goal"][data-t="2"][aria-pressed="true"]', { timeout: 5000 });
			await sleep(300);
			await layerFits(A, 'lobby, two'); await shot(A, 'o2lobby'); await layerFits(B, 'lobby, guest'); await shot(B, 'o2guest');
			await tap(A, '[data-tb="start"]');
			const s = [await until(A, (x) => x.ph !== 'over', 9000), await until(B, (x) => x.ph !== 'over', 9000)];
			R.ok(s[0] && s[1] && s[0].me === 0 && s[1].me === 1 && s[0].seats.join() === '0,1', 'both sit at the same board', JSON.stringify(s.map((x) => x && x.me)));
			// everybody has their own yard at the bottom left
			const at = await Promise.all([A, B].map((p) => p.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug, b = document.querySelector('.mn-board').getBoundingClientRect(), t = document.querySelector(`.mn-tok[data-seat="${d._net.me}"]`).getBoundingClientRect(); return t.left + t.width / 2 < b.left + b.width / 2 && t.top + t.height / 2 > b.top + b.height / 2; })));
			R.ok(at[0] && at[1], 'my own yard is at the bottom left on both phones');
			// one throw by a real tap: both see the same number
			const t0 = await calm(A, 9000);
			const [P, Q] = t0.turn === t0.me ? [A, B] : [B, A];
			await fits(P, 'my turn'); await shot(P, 'o3turn');
			await tap(P, '.mn-dice:not(:disabled)');
			R.ok(await until(P, (x) => x.n > t0.n, 6000) && (await until(Q, (x) => x.n > t0.n, 6000)), 'one tap throws the die for both');
			await Promise.all([auto(A), auto(B)]);
			await until(A, (x) => x.n > 22, 45000);
			await Promise.all([auto(A, false), auto(B, false)]);
			await same('after many turns both pages show the same board', code, [A, B]);
			// wrong moves straight to the server
			const tk = { a: await token(A, code), b: await token(B, code) };
			const v = await api(A, 'GET', `mench/${code}?v=0`, null, tk.a);
			const mv = (t, m) => api(A, 'POST', `mench/${code}/move`, { move: m, v: 0 }, t);
			const [now, wait] = v.state.turn === 0 ? [tk.a, tk.b] : [tk.b, tk.a];
			const bad = await Promise.all([mv(wait, { a: 'roll', n: v.state.n }), mv(now, { a: 'roll', n: v.state.n - 1 }), mv(now, { a: 'go', k: 7, n: v.state.n }), mv('nope', { a: 'roll', n: v.state.n }), mv(now, { a: 'start' })]);
			const v2 = await api(A, 'GET', `mench/${code}?v=0`, null, tk.a);
			R.ok(bad.every((x) => x.ok === false) && v2.v === v.v, 'wrong turn, old number, wrong piece, wrong token and wrong phase are refused', bad.map((x) => x.code).join());
			// a board full of pieces, a choice for A
			near(code, { tok: [[56, 23, 14, -1], [3, 40, 33, 52], [-1, -1, -1, -1], [-1, -1, -1, -1]], turn: 0, dice: 3, six: 0, try: 0, caps: [2, 1, 0, 0], lost: [1, 2, 0, 0], n: v2.state.n + 1, dl: 0 });
			R.ok(await until(A, (x) => x.tok[0][1] === 23 && x.ph === 'move' && !x.busy, 9000) && (await A.page.$$('.mn-tok.is-can')).length === 2, 'a choice: two pieces are lit');
			await until(B, (x) => x.tok[0][1] === 23 && x.ph === 'move', 9000);
			R.ok(!(await B.page.$('.mn-tok.is-can')) && /مهره‌اش را انتخاب/.test(await text(B, '[data-status]')), 'the other one sees who is choosing', await text(B, '[data-status]'));
			await sleep(300); await fits(A, 'choice'); await fits(B, 'the other page'); await shot(A, 'o4choice'); await shot(B, 'o4other');
			await A.page.evaluate(() => { const r = document.querySelector('.mn-tok.is-can[data-k="1"]').getBoundingClientRect(); document.querySelector('.mn-board').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); });
			R.ok(await until(A, (x) => x.tok[0][1] === 26, 5000) && (await until(B, (x) => x.tok[0][1] === 26, 6000)), 'the chosen piece moves for both');
			// the end
			near(code, { tok: [[56, 55, 20, -1], [56, 30, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]], turn: 0, dice: 1, dl: 0, n: v2.state.n + 5 });
			await until(A, (x) => x.ph === 'move' && x.tok[0][1] === 55, 9000);
			await A.page.keyboard.press('2');
			R.ok(await has(A, '.mn-places', 12000) && (await has(B, '.mn-places', 12000)), 'a finished match shows the result to both');
			await sleep(600); await layerFits(A, 'result'); await shot(A, 'o5won'); await shot(B, 'o5lost');
			R.ok(/بردی/.test(await text(A, '[data-layer]')) && /QC یک( [۰-۹]+)? برد/.test(await text(B, '[data-layer]')) && !(await B.page.$('[data-tb="more"]')), 'winner and loser read the right thing', (await text(B, '[data-layer]')).slice(0, 80));
			R.ok(/online_win/.test(await unlocked(A)) && !/online_win/.test(await unlocked(B)), 'only the winner gets «برد آنلاین»');
			await tap(B, '[data-tb="again"]');
			R.ok(await has(A, '.mn-chairs', 9000), 'rematch: both are back in the lobby');
			const bads = [A, B].map((p) => p.page.evaluate(() => document.querySelector('[data-stage]').kmprDebug._net?.bad ?? 0));
			R.note(`boards corrected: ${(await Promise.all(bads)).join('/')}`);
			return [A, B];
		},
		async table() {
			const A = await person('a', '/games/mench/');
			const { link, code } = await table(A);
			await tap(A, '[data-tb="bots"][data-t="1"]');
			const B = await person('b', link, other);
			await A.page.waitForFunction(() => /۲ ربات/.test(document.querySelector('[data-tb="start"]')?.textContent), { timeout: 9000 });
			await shot(A, 't1lobby');
			await tap(A, '[data-tb="start"]');
			const s = await until(A, (x) => x.seats.length === 4, 9000);
			R.ok(s && (await until(B, (x) => x.seats.length === 4, 9000)) && (await A.page.$$('.mn-chip')).length === 4, 'two people and two bots');
			await Promise.all([auto(A), auto(B)]);
			await until(A, (x) => x.n > 34, 60000);
			await Promise.all([auto(A, false), auto(B, false)]);
			const [x] = await same('two people + two bots: both pages tell the same story', code, [A, B]);
			R.ok(!x.bad, 'no board had to be corrected');
			await sleep(300); await fits(A, 'four'); await fits(B, 'four, other page'); await shot(A, 't2play'); await shot(B, 't2other');
			// B goes, a bot plays on, B comes back to the same chair
			await leave(B);
			R.ok(await A.page.waitForFunction(() => /فعلاً ربات/.test(document.querySelector('.mn-chip.is-away')?.textContent), { timeout: 9000 }).then(() => true, () => false), 'the card says that a bot sits in');
			await sleep(300); await shot(A, 't3left');
			const n0 = (await S(A)).n;
			await auto(A);
			R.ok(await until(A, (y) => y.n > n0 + 8, 40000), 'the game goes on');
			await B.go(link);
			R.ok(await until(B, (y) => y.me === 2 && y.seats.length === 4, 15000) && (await A.page.waitForFunction(() => !document.querySelector('.mn-chip.is-away'), { timeout: 9000 }).then(() => true, () => false)), 'the one who left gets the chair back');
			await auto(A, false);
			// my time runs out twice: the bot has my chair until I take it back
			near(code, { turn: 0, dice: 0, dl: 1 });
			await until(A, (y) => y.n === y.vn, 9000);
			for (let i = 0; i < 40 && !(await A.page.$('.mn-self:not([hidden])')); i++) { near(code, { turn: 0, dice: 0, dl: 1 }); await sleep(900); }
			R.ok(await has(A, '.mn-self', 3000), 'silent twice: the bot plays for me and says so'); await sleep(500); await shot(A, 't4self');
			await tap(A, '.mn-self');
			R.ok(await A.page.waitForFunction(() => document.querySelector('.mn-self').hidden, { timeout: 6000 }).then(() => true, () => false), 'one tap and I play again');
			return [A, B];
		},
		async places() {
			const A = await person('a', '/games/mench/');
			const { link, code } = await table(A);
			await tap(A, '[data-tb="bots"][data-t="1"]');
			const B = await person('b', link, other);
			await A.page.waitForFunction(() => /۲ ربات/.test(document.querySelector('[data-tb="start"]')?.textContent), { timeout: 9000 });
			await tap(A, '[data-tb="start"]');
			await until(B, (x) => x.seats.length === 4, 9000);
			// a bot wins: the two of us and the other bot play on for the places
			near(code, { goal: 2, tok: [[56, 50, 20, -1], [56, 55, -1, 9], [56, 51, -1, -1], [-1, 5, -1, -1]], turn: 1, dice: 1, dl: 0, wt: 0, caps: [1, 2, 0, 0], n: 300, log: '' });
			R.ok(await has(A, '[data-tb="more"]', 25000), 'after the winner: «ادامه برای جاهای بعدی»', (await text(A, '[data-layer]')).slice(0, 60));
			await has(B, '[data-tb="more"]', 9000);
			await sleep(400); await layerFits(A, 'result with places'); await shot(A, 'p1places');
			await tap(A, '[data-tb="more"]');
			R.ok(await until(A, (y) => y.ph !== 'over', 9000) && (await B.page.waitForFunction(() => document.querySelector('[data-layer]').hidden, { timeout: 9000 }).then(() => true, () => false)), 'one wants to go on: the board is back for both');
			await Promise.all([auto(A), auto(B)]);
			near(code, { tok: [[56, 55, -1, -1], [56, 56, -1, -1], [56, 53, 54, 55], [-1, 5, -1, -1]], turn: 0, dice: 1, place: [1], dl: 0, wt: 0, n: 400, log: '' });
			await has(A, '.mn-places', 60000);
			const e = await S(A);
			R.ok(e && e.ph === 'over' && e.place.length === 4 && e.place[0] === 1, 'all places are played out', JSON.stringify(e && e.place));
			await sleep(400); await shot(A, 'p2end');
			return [A, B];
		},
		async links() {
			const A = await person('a', '/games/mench/');
			await start(A);
			await tap(A, '[data-mx="quick"]');
			R.ok(await has(A, '.mn-chairs'), 'no table waits: a new one opens'); await shot(A, 'k1wait');
			const B = await person('b', '/games/#lobby');
			R.ok(await has(B, '[data-lobby] a.lb-btn[href*="mench"]', 20000), 'the hub lobby lists the table');
			R.ok(await B.page.evaluate(() => fetch('/wp-json/kmpr/v1/games/presence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ player_id: 'aaaaaaaa-9999-4999-8999-00000000d002', where: 'hub' }) }).then((r) => r.json()).then((d) => (d.waiting || []).some((x) => x.engine === 'mench'))).catch(() => false), 'the waiting badge counts it');
			await sleep(400); await shot(B, 'k2hub');
			await B.page.$eval('[data-lobby] a.lb-btn[href*="mench"]', (e) => e.click());
			R.ok(await has(B, '.mn-chairs', 25000) && (await A.page.waitForFunction(() => /QC دو/.test(document.querySelector('.mn-chairs')?.textContent), { timeout: 9000 }).then(() => true, () => false)), '«برو تو» sits down at it');
			R.ok(await has(A, '[data-mn-go]', 5000), 'two people: it will start by itself', await text(A, '.mn-go')); await shot(A, 'k3go');
			await tap(B, '[data-mx="cancel"]'); await sleep(1200);
			R.ok(!(await A.page.$('[data-mn-go]')) || (await A.page.waitForFunction(() => !document.querySelector('[data-mn-go]'), { timeout: 5000 }).then(() => true, () => false)), 'alone again: the count-down is gone');
			await B.go('/games/mench/?find=1');
			R.ok(await has(B, '.mn-chairs', 15000) && /QC یک/.test(await text(B, '.mn-chairs')), '?find=1 finds the same table');
			const code = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url.match(/room=([A-Z0-9]+)/)[1]);
			near(code, { go: 1 });
			R.ok(await until(A, (x) => x.seats.length === 2, 9000) && (await until(B, (x) => x.seats.length === 2, 9000)), 'it starts without anybody pressing');
			await auto(A); await auto(B);
			await until(B, (x) => x.n > 5, 20000);
			await auto(A, false);
			// a reload comes back to the chair
			await B.go('/games/mench/');
			await B.page.evaluate(() => (document.querySelector('[data-overlay]:not([hidden]) [data-act="resume"]') || document.querySelector('[data-overlay]:not([hidden]) [data-act="play"]'))?.click());
			R.ok(await until(B, (x) => x.me === 2 && x.n > 4, 12000), 'a reload brings the same match back');
			await leave(B);
			await B.go('/games/mench/?create=1');
			R.ok(await has(B, '.mn-chairs', 12000) && (await B.page.$('[data-mx="copy"]')), '?create=1 opens a table with an invitation');
			return [A, B];
		},
		async replay() {
			rules(R, { MENCH_DUMP: DUMP });
			const list = JSON.parse(fs.readFileSync(DUMP, 'utf8'));
			fs.unlinkSync(DUMP);
			const A = await person('a', '/games/mench/', size, 60);
			const { code } = await table(A);
			const made = await api(A, 'POST', `mench/${code}/join`, { player_id: ID.b, nickname: 'QC دو', avatar: 'bot:20' });
			await A.page.waitForSelector('[data-tb="start"]:not([disabled])', { timeout: 9000 });
			await tap(A, '[data-tb="start"]');
			await until(A, (x) => x.vn !== undefined, 9000);
			const res = await A.page.evaluate(async (list) => {
				const d = document.querySelector('[data-stage]').kmprDebug, { onView, ui } = d._r;
				ui.room.alive = false;
				ui.room.onState = ui.room.onPresence = () => {}; // an answer still on its way
				clearTimeout(ui.room.timer);
				const people = ui.room.view.players;
				const out = { matches: 0, events: 0, bad: 0, stuck: '' };
				const t0 = Date.now();
				for (const [i, steps] of list.entries()) {
					const seat = steps[0].seats[i % steps[0].seats.length];
					const view = (state) => ({ seat, players: people.map((p, k) => ({ ...p, seat: k ? steps[0].seats.find((x) => x !== seat) : seat })), state: { ...state, m: 100 + i } });
					// from the first throw: an empty board, then the checkpoints
					onView(view({ ...steps[0], tok: [0, 1, 2, 3].map(() => [-1, -1, -1, -1]), turn: steps[0].first, dice: 0, six: 0, try: 0, caps: [0, 0, 0, 0], lost: [0, 0, 0, 0], place: [], over: false, n: 0, log: '' }));
					const bad0 = d._net.bad;
					for (const s of steps) {
						onView(view(s));
						const end = performance.now() + 9000;
						while (!(d._s.n === s.n && ['roll', 'move', 'over'].includes(d._s.phase))) {
							if (performance.now() > end) return { ...out, stuck: JSON.stringify({ i, n: d._s.n, want: s.n, ph: d._s.phase }) };
							await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
						}
						const st = d._s;
						if (st.tok.join() !== s.tok.join() || st.place.join() !== s.place.join() || st.caps.join() !== s.caps.join() || st.lost.join() !== s.lost.join() || (!s.over && (st.turn !== s.turn || st.sixes !== s.six || st.tries !== s.try))) out.bad++;
					}
					out.bad += d._net.bad - bad0;
					out.matches++;
					out.events += steps.at(-1).n;
					if (Date.now() - t0 > 50000) break;
				}
				return out;
			}, list);
			R.ok(!res.bad && !res.stuck && res.matches >= 6, 'the engine arrives at the same boards as the server', JSON.stringify(res));
			await api(A, 'POST', `mench/${code}/leave`, {}, made.token);
			return [A];
		},
		async shots() {
			const A = await person('a', '/games/mench/', ['shots', 1600, 1000, false]);
			const { link, code } = await table(A);
			await tap(A, '[data-tb="goal"][data-t="4"]'); await tap(A, '[data-tb="bots"][data-t="1"]');
			const B = await person('b', link, other);
			await A.page.waitForFunction(() => /۲ ربات/.test(document.querySelector('[data-tb="start"]')?.textContent), { timeout: 9000 });
			await tap(A, '[data-tb="start"]');
			await until(A, (x) => x.n === x.vn, 20000);
			const n = (await until(A, () => true)).vn;
			near(code, { tok: [[56, 41, 17, -1], [30, 9, -1, -1], [56, 52, 25, -1], [36, 12, 0, -1]], turn: 0, dice: 5, six: 0, try: 0, caps: [2, 1, 1, 0], lost: [1, 1, 1, 1], n: n + 1, dl: 0 });
			R.ok(await until(A, (x) => x.ph === 'move' && x.tok[0][1] === 41 && !x.busy, 9000), 'the prepared board');
			await sleep(700);
			await A.page.addStyleTag({ content: '.kmpr-toast,[data-toast]{display:none!important}' });
			await A.page.evaluate(() => { document.querySelectorAll('.mn-chip b').forEach((e) => { if (/^QC/.test(e.textContent)) e.textContent = 'سارا'; }); });
			const png = path.join(T.OUT, 'mench-wide.png');
			await A.page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1.5 }); await sleep(900);
			await A.page.screenshot({ path: png, clip: { x: 168, y: 62, width: 1264, height: 790 } }); // the board and the four cards
			const S_ = path.join(THEME, 'public/images/arcade/shots');
			for (const [f, w, h] of [['mench-wide', 1600, 1000], ['mench', 800, 500]]) execFileSync('cwebp', ['-quiet', '-q', '84', '-resize', String(w), String(h), png, '-o', path.join(S_, `${f}.webp`)]);
			return [A, B];
		},
	};
	try {
		for (const k of parts.split(',')) {
			const t0 = Date.now();
			for (const p of await parts_[k]()) {
				R.ok(!p.errors.length, `${k}: no page errors (${p.name})`, p.errors.slice(0, 3).join(' | '));
				await p.page.goto('about:blank').catch(() => {});
				await p.page.browserContext().close();
			}
			R.note(`${k}: ${Math.round((Date.now() - t0) / 1000)} s`);
		}
	} catch (e) {
		R.ok(false, 'stopped', e.message);
		for (const p of all) if (!p.page.isClosed()) { R.note(`${p.k}: ${JSON.stringify(await S(p).catch(() => null))} ${p.errors.slice(0, 2).join(' | ')}`); await shot(p, `stop-${p.k}`).catch(() => {}); }
	}
	try {
		const n = wp(`global $wpdb; $n = $wpdb->query("DELETE FROM " . kmpr_games_rooms_table() . " WHERE engine = 'mench' AND players LIKE '%aaaaaaaa-9999-4999-8999-00000000d00%'"); foreach (array(kmpr_games_table(), kmpr_games_players_table()) as $t) { $wpdb->query("DELETE FROM $t WHERE player_id IN ('${ID.a}', '${ID.b}')"); } echo $n;`);
		R.note(`cleaned up: ${n} rooms`);
	} catch (e) {
		R.note('cleanup: ' + String(e.message).slice(0, 200));
	}
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
})();
