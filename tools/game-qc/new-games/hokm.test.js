/**
 * «حکم»: every way to play it. Run: NODE_PATH=../../korosh-qc/node_modules node hokm.test.js [size] [parts]
 *   duel = two players against the bot: burning, drawing in turns, tricks, a reload, how the won tricks are laid out ·
 *   three, four = the table against bots · online = two people, two players · table, table3 = the online table of four / three with bots in
 *   the empty chairs · links = a public table through the hub lobby, ?find=1 and ?create=1
 *   partners = who sits with whom in the lobby of four (two pages, two people over the API)
 *   default: duel,online,table. In every part nothing on the table may touch what it must not touch (hokm-box.js).
 *   --long: whole matches instead of one round · --rules (no browser): hokm-rules.php + the JS bot decides like the PHP bot
 * QC_DEV=hokm tests the sources without a build. Test rooms and players are deleted at the end.
 */
const { execFileSync } = require('child_process');
const path = require('path');
const T = require('./_lib');
const box = require('./hokm-box');
const LONG = process.argv.includes('--long');
const { sleep } = T;
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const [sizeName = 'p390', parts = 'duel,online,table'] = args;
const size = T.SIZES.find((s) => s[0] === sizeName) || [sizeName, ...sizeName.split('x').map(Number), false]; // 1440x700 works too
const THEME = path.resolve(__dirname, '../../../themes/kmpr');
const wp = (code, env = {}) => execFileSync('sh', ['../../tools/accounts-qc/wp.sh', code], { cwd: THEME, env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 1 << 28 });
// own people per run: two runs at the same time do not clean up each other's rooms
const PEOPLE = `aaaaaaaa-9999-4999-8999-0000b${String(process.pid % 10000).padStart(4, '0')}`;
const ID = { a: PEOPLE + '001', b: PEOPLE + '002' };

const rules = async (R) => {
	const dump = path.join(T.OUT, 'hokm-bot.json');
	const out = wp('require WP_CONTENT_DIR . "/tools/game-qc/new-games/hokm-rules.php";', { HOKM_DUMP: dump });
	R.ok(/PASS/.test(out) && !/FAIL|Warning|Notice|Fatal/.test(out), 'PHP rules', (out.match(/^.*(FAIL|Warning|Fatal).*$/m) || [`${(out.match(/PASS/g) || []).length} checks`])[0]);
	const chairs = wp('require WP_CONTENT_DIR . "/tools/game-qc/new-games/hokm-chairs.php";');
	R.ok(/all passed/.test(chairs) && !/FAIL|Warning|Notice|Fatal/.test(chairs), 'partners at the table of four (REST)', (chairs.match(/^.*(FAIL|Warning|Fatal).*$/m) || [`${(chairs.match(/PASS/g) || []).length} checks`])[0]);
	const js = path.join(T.OUT, 'hokm-rules.mjs');
	require(path.join(THEME, 'node_modules/esbuild')).buildSync({ entryPoints: [path.join(THEME, 'javascript/games/engines/hokm/rules.js')], bundle: true, format: 'esm', outfile: js, logLevel: 'silent' });
	const { botMove, decide, gameMove, newGame, roundResult, sideOf, tableKnow } = await import(js);
	const list = JSON.parse(require('fs').readFileSync(dump, 'utf8'));
	const two = list.two.filter(([st, seat, m]) => JSON.stringify(botMove({ n: 2, ...st }, seat, 'medium')) !== JSON.stringify({ a: m.a, c: m.c }));
	R.ok(list.two.length > 1000 && !two.length, 'two players: the bot decides the same in PHP and JS', `${list.two.length} decisions, ${two.length} different ${two.length ? JSON.stringify([two[0][1], two[0][2], two[0][0].ph]) : ''}`);
	for (const [n, k] of [[3, 'three'], [4, 'four']]) {
		const bad = list[k].filter(([hand, hakem, plays, trump, seat, card, won]) => {
			const hands = Array.from({ length: n }, (_, s) => (s === seat ? hand : []));
			return decide(tableKnow({ n, hands, plays, trump, hakem, won }, seat), 'medium') !== card;
		});
		R.ok(list[k].length > 1000 && !bad.length && sideOf(n, 2) === (n === 3 ? 2 : 0), `${k}: the bot decides the same in PHP and JS`, `${list[k].length} decisions, ${bad.length} different`);
	}
	const ends = list.ends.filter(([won, hk, end]) => JSON.stringify(roundResult(3, won, hk)) !== JSON.stringify(end && { w: end.w, kot: end.kot, tie: end.tie, pts: end.pts }));
	R.ok(list.ends.length > 2000 && !ends.length, 'three: every score ends the same in PHP and JS', `${list.ends.length} scores ${ends.slice(0, 2).map((x) => JSON.stringify(x))}`);
	const how = { seven: 0, six: 0, other: 0 };
	let wrong = 0, moved = 0;
	for (let g = 0; g < 1200; g++) {
		const s = newGame(3, 3);
		while (!s.over) {
			const { round } = s;
			gameMove(s, s.turn, botMove(s, s.turn, 'medium'));
			if (s.round === round && !s.over) continue;
			if (!s.over) (wrong += s.hakem !== s.lr.w), (moved += s.lr.w === (s.lr.hakem + 2) % 3);
			const o = s.lr.won.slice().sort((a, b) => b - a);
			how[o[0] === 7 && o[1] < 7 && s.lr.won[s.lr.w] === 7 ? 'seven' : o[0] === 6 && o[1] === 6 && s.lr.won[s.lr.w] === o[2] ? 'six' : 'other']++;
		}
	}
	R.ok(how.seven + how.six > 3000 && !how.other, 'three: every round ends with 7 tricks or two players at 6', JSON.stringify(how));
	R.ok(!wrong && moved > 200, 'three: the winner of a round is the next hakem', `${moved} times it went to the left one, ${wrong} wrong`);
	require('fs').unlinkSync(dump);
	require('fs').unlinkSync(js);
};

(async () => {
	const R = T.reporter(`hokm ${process.argv.includes('--rules') ? 'rules' : `${sizeName} ${parts}`}`);
	if (process.argv.includes('--rules')) {
		await rules(R);
		R.done();
		process.exit();
	}
	// local site only: earlier test runs count for the limit of 20 new rooms in 10 minutes
	if (/localhost/.test(T.BASE)) wp(`global $wpdb; $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient%kmpr_grl_%'");`);
	const b = await T.launch();
	const all = [];
	let dev = null;
	const person = async (k, url, sz = size) => {
		const page = await (await b.createBrowserContext()).newPage();
		const [name, w, h, touch] = sz;
		const p = { page, name, w, h, touch, k, errors: [], net: [] };
		all.push(p);
		page.on('pageerror', (e) => p.errors.push(String(e.stack || e.message).slice(0, 700)));
		page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && p.errors.push(m.text()));
		page.on('dialog', (d) => d.accept().catch(() => {}));
		// everything the server tells this person about a game
		page.on('response', async (r) => {
			if (/kmpr\/v1\/games\/(rooms|hokm[34])/.test(r.url())) p.net.push(await r.json().catch(() => null));
		});
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		await page.evaluateOnNewDocument((id, nickname) => localStorage.getItem('kmpr_arcade_v1') || localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: nickname === 'QC یک' ? 200 : 20 } })), ID[k], k === 'a' ? 'QC یک' : 'QC دو');
		if (process.env.QC_DEV) {
			const D = require('../dev-build');
			await D.attach(page, (dev ||= await D.build('hokm')));
		}
		p.go = async (u) => {
			await page.goto(T.BASE + u, { waitUntil: 'domcontentloaded', timeout: 120000 });
			await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
			await sleep(500);
			await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
			await box(page);
		};
		await p.go(url);
		return p;
	};
	const has = (p, sel, ms = 12000) => p.page.waitForSelector(sel, { timeout: ms, visible: true }).then(() => true, () => false);
	const tap = async (p, sel) => {
		if (!(await has(p, sel))) throw new Error(`missing ${sel}`);
		await T.tapSel(p, sel);
		await sleep(250);
	};
	const S = (p) => p.page.evaluate(() => { const s = document.querySelector('[data-stage]').kmprDebug?._s; return s && JSON.parse(JSON.stringify({ ph: s.ph, hand: s.hand, cnt: s.cnt, pts: s.pts, won: s.won, trump: s.trump, hakem: s.hakem, round: s.round, turn: s.turn, trick: s.trick, acts: s.acts, held: s.held, burnt: s.burnt, pile: s.pile, ash: s.ash })); });
	const result = (p) => p.page.evaluate(() => (document.querySelector('[data-layer]:not([hidden]), [data-overlay]:not([hidden])')?.innerText || '').replace(/\s+/g, ' ').slice(0, 260));
	/**
	 * Plays by itself: the next sensible click, pauses are skipped (as a tap on the table does). Meanwhile it notes every overlap on the
	 * resting table (qcHits), who drew when (qcDraws) and whether a card in the air was ever without a picture (qcBare).
	 */
	const auto = (p, on = true, skip = true) => p.page.evaluate((on, skip) => {
		clearInterval(window.qcAuto);
		window.qcHits ||= {};
		window.qcDraws ||= [];
		window.qcBare ||= 0;
		if (!on) return;
		window.qcAuto = setInterval(() => {
			const s = document.querySelector('[data-stage]').kmprDebug?._s;
			if (!s || !document.querySelector('[data-layer]')?.hidden) return;
			const fx = [...document.querySelectorAll('.hk-fx')];
			fx.forEach((e) => { const f = e.querySelector('.hk-bk'); const c = f && getComputedStyle(f); if (c && (!/url/.test(c.backgroundImage) || !parseFloat(c.borderTopWidth) || !f.offsetWidth)) window.qcBare++; });
			if (!fx.length) for (const x of hkBox()) window.qcHits[`${s.ph}: ${x.replace(/ [\d.]+px$/, '')}`] = x.split(' ').pop();
			if (s.ph === 'draw' && (s.held || s.up)) window.qcDraws[s.acts] = s.held ? 0 : 1; // a card is up for me, or he looks at one
			if (s.ph === 'trump' || s.ph === 'burn') window.qcDraws = [];
			// a full trick is looked at before it is put away
			if (skip && !(s.ph === 'play' && document.querySelector('.is-win') && !window.qcFull)) document.querySelector('[data-table]').click();
			window.qcFull = !!document.querySelector('.is-win');
			const stop = window.qcStop && window.qcStop(s); // a test wants to look at this moment
			if (stop) return stop === 'wait' || clearInterval(window.qcAuto);
			hkAuto();
		}, 90);
	}, on, skip);
	const clean = async (p, label) => {
		const [hits, bare] = await p.page.evaluate(() => [Object.entries(window.qcHits || {}).map((x) => x.join(' ')), window.qcBare]);
		R.ok(!hits.length, `${label}: no card touches a hand, a face, a button or the pile`, hits.slice(0, 6).join(' | '));
		R.ok(!bare, `${label}: every card in the air has a picture`, String(bare));
	};
	const until = async (p, fn, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { const s = await S(p); if (s && (await fn(s))) return s; await sleep(60); } return null; };
	/** Waits in the page longer than one protocol call may take. */
	const wait = async (p, fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await p.page.evaluate(fn).catch(() => false)) return true; await sleep(150); } return false; };
	const fits = async (p, label) => {
		const f = await T.layout(p, '.hk');
		f.push(...(await p.page.evaluate(() => {
			const out = [];
			const box = (e) => e.getBoundingClientRect();
			const vis = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length);
			const t = box(document.querySelector('[data-table]'));
			vis('.hk-panel, .hk-seat__av, .hk-slot').forEach((e) => { const r = box(e); if (r.top < t.top - 3 || r.bottom > t.bottom + 3 || r.left < t.left - 3 || r.right > t.right + 3) out.push(`outside the table: ${e.className} ${Math.round(r.top - t.top)}/${Math.round(t.bottom - r.bottom)}`); });
			const panel = vis('.hk-panel')[0];
			if (panel) vis('.hk-seat__av').forEach((e) => { const a = box(e), r = box(panel); if (a.right > r.left + 4 && a.left < r.right - 4 && a.bottom > r.top + 4 && a.top < r.bottom - 4) out.push(`panel over the face ${e.parentNode.dataset.seat}`); });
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
	const shot = (p, label) => T.shot(p, 'hokm', label);
	const api = (p, method, url, body, token) => p.page.evaluate((method, url, body, token) => fetch(`/wp-json/kmpr/v1/games/${url}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Room-Token': token } : {}) }, body: body ? JSON.stringify(body) : undefined }).then((r) => r.json()), method, url, body, token);
	const token = (p, code) => p.page.evaluate((c) => JSON.parse(sessionStorage.getItem('kmpr_room_tokens') || '{}')[c], code);
	const start = async (p, variant, card) => {
		await tap(p, '[data-overlay]:not([hidden]) [data-act="play"]');
		if (variant) await tap(p, `[data-mx-variant="${variant}"]`);
		if (card) await tap(p, `[data-mx-card="${card}"]`);
	};
	const unlocked = (p) => p.page.evaluate(() => { const g = JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games || {}; return JSON.stringify(g.hokm || {}); });

	/** Order of my hand: suits together, high to low, trump first, equal colours apart when there is another way. */
	const order = (p) => p.page.evaluate(() => {
		const s = document.querySelector('[data-stage]').kmprDebug._s;
		const l = [...document.querySelectorAll('.hk-hand .hk-card')].map((e) => Number(e.dataset.c));
		const suits = l.map((c) => Math.floor(c / 13)).filter((x, i, a) => x !== a[i - 1]);
		const out = [];
		if (new Set(suits).size !== suits.length) out.push('a suit in two places');
		if (l.some((c, i) => i && Math.floor(c / 13) === Math.floor(l[i - 1] / 13) && c > l[i - 1])) out.push('not high to low');
		if (suits.includes(s.trump) && suits[0] !== s.trump) out.push('trump not at the end');
		if (suits.length === 4 && suits.some((x, i) => i && x % 2 === suits[i - 1] % 2)) out.push('equal colours side by side');
		if ([...document.querySelectorAll('.hk-hand .is-trump')].some((e) => Math.floor(e.dataset.c / 13) !== s.trump) || l.filter((c) => Math.floor(c / 13) === s.trump).length !== document.querySelectorAll('.hk-hand .is-trump').length) out.push('trump mark');
		return out.concat(out.length ? l.join() : []);
	});
	/** Plays by itself until it is my turn on a trick somebody else opened, then stops there. */
	const myMoment = async (p, ms = 60000, lead = false) => {
		await p.page.evaluate((lead) => { window.qcReady = false; window.qcStop = (s) => s.ph === 'play' && s.turn === 0 && s.trick.length >= (lead ? 0 : 1) && s.trick.length < s.cnt.length && (document.querySelector('.hk-fx') ? 'wait' : (window.qcReady = true)); }, lead);
		await auto(p);
		const ok = await wait(p, () => window.qcReady, ms);
		await auto(p, false);
		await p.page.evaluate(() => { window.qcStop = null; });
		return ok ? S(p) : null;
	};
	/** Against bots: until the table is in play with my turn, looking at everything on the way. */
	const toPlay = async (p, label) => {
		const s = await myMoment(p);
		await sleep(900);
		await fits(p, `${label} play`);
		return s;
	};
	const wholeRound = async (p, label) => {
		await auto(p);
		if (LONG) {
			const done = await wait(p, () => { const s = document.querySelector('[data-stage]').kmprDebug?._s; return s && s.ph === 'over' && (!document.querySelector('[data-layer]').hidden || !document.querySelector('[data-overlay]').hidden); }, 400000);
			const s = await S(p);
			R.ok(done, `${label}: a whole match`, `${s.pts.join(':')} in ${s.round} rounds`);
			await sleep(900); await shot(p, `${label}-end`);
			R.note(await result(p)); R.note(await unlocked(p));
		} else {
			const r = await until(p, (x) => x.ph === 'between' || x.ph === 'over', 120000);
			R.ok(r, `${label}: a whole round`, r && `${r.won.join('-')}, points ${r.pts.join(':')}`);
			await auto(p, false); await sleep(1500);
			await wait(p, () => { const e = document.querySelector('.hk-panel:not([hidden])'); return e && !e.getAnimations().some((x) => x.playState === 'running'); }, 6000);
			await sleep(300);
			if (r && r.ph === 'between') await fits(p, `${label} end of a round`);
			await shot(p, `${label}-round`);
		}
		await clean(p, label);
	};
	const board = (p, variant, level = 'easy') => start(p, variant, 'ai').then(async () => {
		await layerFits(p, `robot sheet (${variant})`);
		await tap(p, `[data-mx-level="${level}"]`);
		await tap(p, '[data-mx="ai"]');
	});

	/** My won tricks: a tap lays them out differently, remembered; no arrangement of any size touches something. */
	const arrange = async (p) => {
		const r = await p.page.evaluate(async () => {
			const d = document.querySelector('[data-stage]').kmprDebug;
			const st = d._s;
			const real = st.won;
			const W = [...document.querySelectorAll('.hk-won')];
			const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
			const all = st.cnt.length === 3 ? 17 : 13;
			const four = st.cnt.length === 4;
			const hits = {};
			const looks = new Set();
			const small = [];
			const sets = st.cnt.length === 3 ? [[1, 1, 1], [4, 4, 4], [7, 5, 4], [2, 7, 5], [2, 5, 7]] : [[1, 1], [4, 4], [7, 6], [6, 7]];
			// four: the tricks may lie in front of any of the four
			const places = four ? [[0, 1], [0, 3], [2, 1], [2, 3]] : [null];
			const was = st.keep;
			// from here on I keep the tricks of our side
			if (four) for (const x of [d._net.V, d._net.game]) if (x && x.kp) x.kp.by[0] = 0;
			await nap(300);
			for (const place of places) for (const w of sets) for (let a = 0; a < 6; a++) {
				st.won = w;
				st.keep = place;
				document.querySelector('.hk-keep')?.classList.toggle('is-mine', !place || !place[0]);
				d._piles.forEach((_, x) => x && (d._piles[x] = a));
				W.forEach((x) => (x.hidden = false));
				W[0].disabled = false;
				W[0].click(); // lays out everything; the owner is checked elsewhere
				if (four && place[0]) d._piles[0] = 0;
				d._lay();
				const left = all - w.reduce((x, y) => x + y, 0);
				document.querySelectorAll('.hk-fan').forEach((f) => { const k = [...f.children]; const cut = Math.max(0, k.length - left) / 2; k.forEach((e, i) => (e.style.display = i < cut || i >= k.length - cut ? 'none' : '')); });
				await nap(four ? 480 : 620);
				for (const x of hkBox()) if (/won/.test(x)) hits[`${place || ''} ${w.join('-')} ${x}`] = 1;
				if (w[0] === 7 && (!four || !place[0])) looks.add([...W[0].children].map((e) => e.style.cssText).join());
				if (!four || !place[0]) (W[0].offsetWidth < 44 || W[0].offsetHeight < 44) && small.push(`${W[0].offsetWidth}x${W[0].offsetHeight}`);
			}
			st.keep = four ? [0, was ? was[1] : 1] : null;
			document.querySelectorAll('.hk-fan .hk-bk').forEach((e) => (e.style.display = ''));
			window.qcWon = real;
			st.won = real.map((x) => x || 1);
			d._lay();
			document.querySelector('.hk-keep')?.classList.add('is-mine');
			W[0].click();
			const one = localStorage.getItem('kmpr_hokm_pile');
			const label = W[0].getAttribute('aria-label');
			return { hits: Object.keys(hits), looks: looks.size, small, one, label, mine: real[0] };
		});
		R.ok(!r.hits.length, 'tricks: no arrangement touches a hand, a face or another pile (1, 4, 7), wherever it lies', r.hits.slice(0, 5).join(' | '));
		R.ok(r.looks === 6 && !r.small.length && /چیدن دوبارهٔ دست‌ها/.test(r.label), 'tricks: six arrangements, large enough to touch, with a label', JSON.stringify([r.looks, r.small, r.label]));
		// one real tap and one key: each the next arrangement, remembered; the cards in my hand stay
		await p.page.evaluate(() => { const st = document.querySelector('[data-stage]').kmprDebug._s; st.won = st.won.map((x) => x || 1); const w = document.querySelector('.hk-won--me'); w.hidden = false; w.click(); });
		const at = () => p.page.evaluate(() => Number(localStorage.getItem('kmpr_hokm_pile')));
		const [n, h] = [await at(), (await S(p)).hand.length];
		await sleep(400);
		await T.tapSel(p, '.hk-won--me'); await sleep(300);
		const n1 = await at();
		await p.page.focus('.hk-won--me'); await p.page.keyboard.press('Enter'); await sleep(300);
		const n2 = await at();
		R.ok(n1 === (n + 1) % 6 && n2 === (n + 2) % 6 && (await S(p)).hand.length === h, 'tricks: a tap and Enter lay them out anew, no card is played', [n, n1, n2].join());
		await p.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; d._s.won = window.qcWon; d._look(); document.querySelector('[data-stage]').focus(); });
		await sleep(700);
	};
	/** I reach for a rival's tricks: his hand comes and goes, the pile is as before, my cards still work. `side` = whose pile. */
	const reach = async (p) => {
		const r = await p.page.evaluate(async () => {
			const d = document.querySelector('[data-stage]').kmprDebug;
			const st = d._s;
			const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
			const real = st.won;
			st.won = real.map(() => 3);
			d._look();
			await nap(900);
			const out = { kinds: [], moved: 0, stuck: 0, wide: 0, none: 0, focus: 0, over: 0 };
			const hand = document.querySelector('.hk-hand').getBoundingClientRect();
			for (const w of [...document.querySelectorAll('.hk-won')].slice(1)) {
				const at = () => [...w.children].map((k) => { const b = k.getBoundingClientRect(); return [b.x, b.y, b.width].map((x) => x.toFixed(1)).join(); }).join(' ');
				out.focus += w.matches('button, [tabindex]') ? 1 : 0;
				for (let i = 0; i < (st.cnt.length === 3 ? 2 : 4); i++) {
					const before = at();
					w.click();
					const g = document.querySelector('.hk-guard');
					if (!g) { out.none++; await nap(600); continue; }
					out.kinds.push(g.dataset.kind);
					await nap(300);
					w.click(); // a second tap meanwhile brings no second hand
					out.none += document.querySelectorAll('.hk-guard').length === 1 ? 0 : 1;
					out.wide += document.documentElement.scrollWidth > innerWidth + 1 ? 1 : 0;
					out.over += document.elementsFromPoint(hand.x + hand.width / 2, hand.y + hand.height / 2).some((e) => e.closest('.hk-guard')) ? 1 : 0;
					for (let t = 0; t < 30 && document.querySelector('.hk-guard'); t++) await nap(120);
					out.stuck += document.querySelector('.hk-guard') ? 1 : 0;
					out.moved += at() === before ? 0 : 1;
					await nap(st.cnt.length === 3 ? 500 : 2400);
				}
			}
			if (st.cnt.length === 4) {
				// the pile of the partner is not a rival's
				st.keep = [2, st.keep ? st.keep[1] : 1];
				d._lay();
				const w = document.querySelector('.hk-won');
				w.click();
				w.dispatchEvent(new MouseEvent('click', { bubbles: true }));
				out.partner = document.querySelectorAll('.hk-guard').length;
				st.keep = null;
				d._look();
			}
			// a card can be played while the hand is there
			await nap(500);
			document.querySelectorAll('.hk-won')[1].click();
			await nap(120);
			const n = st.hand.length;
			const g = !!document.querySelector('.hk-guard');
			st.won = real;
			document.querySelector('.hk-hand .is-ok').click();
			out.played = g && st.hand.length === n - 1;
			d._look();
			return out;
		});
		R.ok(r.kinds.length >= 3 && !r.none && !r.stuck && !r.moved && r.kinds.every((k, i) => k !== r.kinds[i - 1]), "reach: the rival's hand comes and goes, never twice the same, the pile lies as before", JSON.stringify(r));
		R.ok(!r.wide && !r.over && !r.focus && !r.partner, 'reach: inside the table, not over my cards, not for the partner, nothing to focus');
		R.ok(r.played, 'reach: a card can be played meanwhile');
		await sleep(1500);
	};
	/** Four players against robots: the partner takes or gives the tricks once in a hand. */
	const keep = async (p) => {
		const who = () => p.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; return { keep: d._s.keep, by: d._net.V.kp.by, mv: d._net.V.kp.mv, won: d._s.won.join(), on: document.querySelector('.hk-keep').classList.contains('is-on'), text: document.querySelector('.hk-keep').textContent }; });
		await p.page.evaluate(() => { window.qcReady = false; window.qcStop = (s) => s.ph === 'play' && s.turn === 0 && s.won[0] >= 1 && document.querySelector('.hk-keep.is-on') && (document.querySelector('.hk-fx') ? 'wait' : (window.qcReady = true)); });
		await auto(p);
		const ready = await wait(p, () => window.qcReady, 60000);
		await auto(p, false); await sleep(900);
		const a = await who();
		R.ok(ready && a.on && a.text === (a.keep[0] ? 'بده من نگه دارم' : 'تو نگه دار') && a.keep[0] === a.by[0], 'keep: my place offers to take or give the tricks', JSON.stringify(a));
		const hits = await p.page.evaluate(() => hkBox());
		R.ok(!hits.length, 'keep: nothing touches with the button there', hits.join(' | '));
		await shot(p, 'keep-1');
		await tap(p, '.hk-keep'); await sleep(300); await shot(p, 'keep-2'); await sleep(1200);
		const b = await who();
		R.ok(b.keep[0] === (a.keep[0] ? 0 : 2) && b.mv === 1 && !b.on && b.won === a.won, 'keep: the pile goes over to the other one, the score stays, no second time in this hand', JSON.stringify(b));
		await shot(p, 'keep-3');
		await p.page.evaluate(() => { window.qcStop = null; });
	};
	/** Online: the ring of whoever is in turn; when the time is over a card is played for them and they are told, the next time is short. */
	const silence = async (label, A, B, code, seats) => {
		const at = async (p) => p.page.evaluate(() => { const v = document.querySelector('[data-stage]').kmprDebug._net.V; return { ph: v.ph, turn: v.turn, plays: v.plays.length, dt: v.dt, round: v.round, over: v.over }; });
		const mover = async () => { for (let i = 0; i < 60; i++) { const v = await at(A); const k = v.ph === 'play' ? seats.indexOf(v.turn) : -1; if (k >= 0 && (await S([A, B][k])).turn === 0) return [k ? B : A, k ? A : B, v, seats[k], seats[1 - k]]; await sleep(250); } return []; };
		const [P, Q, v, sp] = await mover();
		if (!P) return R.ok(false, `${label}: somebody is in turn`);
		await sleep(700);
		const mine = await P.page.evaluate(() => !!document.querySelector('.hk-me .hk-ring.is-on') && document.querySelectorAll('.hk-ring.is-on').length === 1);
		const his = await Q.page.evaluate(() => !document.querySelector('.hk-me .hk-ring.is-on') && document.querySelectorAll('.hk-seat .hk-ring.is-on').length === 1);
		R.ok(mine && his, `${label}: the ring is round the picture of whoever is in turn, for both`, JSON.stringify([mine, his, v]));
		await shot(P, `${label}-ring`);
		// their time is over
		wp(`global $wpdb; $t = kmpr_games_rooms_table(); $r = kmpr_room_get('${code}'); $r['state']['dl'] = time() - 2; $wpdb->update($t, array('state' => wp_json_encode($r['state'])), array('code' => '${code}'));`);
		const n = (await S(P)).hand.length;
		const told = await wait(P, () => /وقتت تمام شد/.test(document.querySelector('.hk-line').innerText), 12000);
		await shot(P, `${label}-late`);
		const other = await Q.page.$eval('.hk-line', (e) => e.innerText);
		R.ok(told && !/وقتت/.test(other) && (await S(P)).hand.length === n - 1, `${label}: time over → a card is played for them, only they are told`, JSON.stringify([told, other, n, (await S(P)).hand.length]));
		// the next decision of the same person has the short time, after an own card the full one again
		const next = async (p) => { for (let i = 0; i < 140; i++) { const x = await at(p); if (x.over || x.ph !== 'play') return null; if (x.turn === sp && x.plays > v.plays + 1 && (await S(p)).turn === 0 && (await p.page.$('.hk-hand .is-ok'))) return x; await sleep(120); } return null; };
		await auto(Q);
		const a = await next(P);
		if (a) {
			R.ok(a.dt === 6, `${label}: the next time is short`, JSON.stringify(a));
			await P.page.evaluate(() => document.querySelector('.hk-hand .is-ok').click());
			v.plays = a.plays;
			const b = await next(P);
			if (b) R.ok(b.dt > 20, `${label}: after an own card the full time is back`, JSON.stringify(b));
		} else R.note(`${label}: the round ended before the next turn`);
		await auto(Q, false);
	};
	/** Online: Q reaches for the tricks of P: Q sees a hand, P reads a line. */
	const glance = async (label, A, B, slot = 1) => {
		await wait(A, () => document.querySelector('[data-stage]').kmprDebug._idle && !document.querySelector('.hk-fx, .hk-guard'), 8000);
		const w = await A.page.evaluate((slot) => { const e = document.querySelector(`.hk-won[data-won="${slot}"]:not([hidden])`); if (!e) return null; e.click(); return !!document.querySelector('.hk-guard'); }, slot);
		if (w === null) return R.note(`${label}: no tricks to reach for`);
		const seen = await wait(B, () => /چشمش به دست/.test(document.querySelector('.hk-line').innerText), 9000);
		R.ok(w && seen && !(await B.page.$('.hk-guard')), `${label}: who reaches sees a hand, the owner reads a line`, JSON.stringify([w, seen]));
	};
	/** Two people are partners at the table: A asks for the tricks or gives them, B answers, both see them move. */
	const between = async (A, B) => {
		await A.page.evaluate(() => { window.qcReady = false; window.qcStop = (s) => s.ph === 'play' && s.won[0] >= 1 && document.querySelector('.hk-keep.is-on') && (document.querySelector('.hk-fx') ? 'wait' : (window.qcReady = true)); });
		await Promise.all([auto(A), auto(B)]);
		const ready = await wait(A, () => window.qcReady, 90000);
		if (!ready) return R.ok(false, 'table: the partner can be asked');
		await auto(A, false); await auto(B, false);
		const was = (await A.page.evaluate(() => document.querySelector('[data-stage]').kmprDebug._s.keep[0]));
		await tap(A, '.hk-keep');
		const asked = await has(B, '.hk-req:not([hidden]) [data-say="yes"]', 7000);
		R.ok(asked, 'table: the partner is asked in a small line');
		if (asked) {
			await shot(B, 'table-ask');
			const hits = await B.page.evaluate(() => hkBox());
			R.ok(!hits.length, 'table: the question covers nothing', hits.join(' | '));
			await tap(B, '.hk-req [data-say="yes"]');
			const over = (p, x) => p.page.waitForFunction((x) => document.querySelector('[data-stage]').kmprDebug._s.keep?.[0] === x, { timeout: 9000 }, x).then(() => true, () => false);
			const both = await Promise.all([over(A, was ? 0 : 2), over(B, was ? 2 : 0)]);
			R.ok(both[0] && both[1] && !(await A.page.$('.hk-keep.is-on')), 'table: «باشه» → the tricks lie in front of the other one, for both, no second time', both.join());
			await sleep(900); await shot(A, 'table-swap');
		}
		await A.page.evaluate(() => { window.qcStop = null; });
	};
	/** The online table: two people, bots in the other chairs, one round. */
	const tableOf = async (n) => {
		const other = T.SIZES.find((s) => s[0] === (sizeName === 'd1280' ? 'p360' : 'd1280'));
		const [t, path_] = n === 3 ? ['table3', 'hokm3'] : ['table', 'hokm4'];
		const A = await person('a', '/games/hokm/');
		await start(A, n === 3 ? 'three' : 'four', 'online');
		await layerFits(A, `${t} sheet`); await shot(A, `${t}-0`);
		await tap(A, '[data-mx="create"]');
		await has(A, '.hk-chairs');
		await layerFits(A, 'lobby, alone');
		R.ok(await A.page.$eval('[data-tb="start"]', (e) => e.disabled), `${t}: nobody starts alone`);
		const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url);
		const code = link.match(/room=([A-Z0-9]+)/)[1];
		const B = await person('b', link.replace(/^https?:\/\/[^/]+/, ''), other);
		R.ok(await has(B, '.hk-chairs'), `${t}: the link opens the lobby`);
		const sits = (sel) => A.page.waitForFunction((sel) => [...document.querySelectorAll(sel)].some((x) => /QC دو/.test(x.textContent)), { timeout: 8000 }, sel).then(() => true, () => false);
		R.ok(await sits(n === 3 ? '.hk-chair' : '.hk-chair--2'), `${t}: the friend sits down`);
		await tap(B, '.hk-chair.is-free');
		R.ok(await sits('.hk-chair--1, .hk-chair--3'), `${t}: the friend takes another chair`);
		await shot(A, `${t}-1lobby`); await layerFits(B, 'lobby, guest');
		// mixed until the two are partners
		if (n === 4) for (let i = 0; i < 14; i++) { await tap(A, '[data-tb="mix"]'); await sleep(1300); if (await A.page.evaluate(() => /QC دو/.test(document.querySelector('.hk-chair--2')?.textContent))) break; }
		await tap(A, '[data-tb="start"]');
		R.ok((await until(A, (x) => x.ph !== 'cut', 40000)) && (await until(B, (x) => x.ph !== 'cut', 20000)), `${t}: starts for both, bots in the empty chairs`);
		await Promise.all([auto(A), auto(B)]);
		const sum = (x) => x.won.reduce((a, b) => a + b, 0);
		await until(A, (x) => x.ph === 'play' && sum(x) >= 2, 90000);
		await Promise.all([auto(A, false), auto(B, false)]);
		await sleep(2200);
		await fits(A, `${t} play`); await shot(A, `${t}-2play`); await shot(B, `${t}-2other`);
		const tk = await token(A, code), tb = await token(B, code);
		const [v, vb, v0] = [await api(A, 'GET', `${path_}/${code}?v=0`, null, tk), await api(B, 'GET', `${path_}/${code}?v=0`, null, tb), await api(A, 'GET', `${path_}/${code}?v=0`)];
		R.ok(!v.state.hand.some((c) => vb.state.hand.includes(c)) && !('hands' in v.state) && !(v0.state && (v0.state.hand || []).length), `${t}: my answer holds only my hand, without a seat none`);
		R.ok(!(await api(A, 'POST', `${path_}/${code}/move`, { move: { a: 'play', c: vb.state.hand[0] }, v: 0 }, tk)).ok, `${t}: another's card is refused`);
		await silence(t, A, B, code, [v.seat, vb.seat]);
		if (n === 3) await glance(t, A, B, (vb.seat - v.seat + 3) % 3);
		if (n === 4 && (v.seat ^ vb.seat) === 2) await between(A, B);
		await Promise.all([auto(A), auto(B)]);
		const r1 = await Promise.all([A, B].map((p) => until(p, (x) => x.ph === 'between' || x.ph === 'over' || x.round > 1, 240000)));
		// the same points, each seen from the own chair
		const seatwise = (x, seat) => (n === 3 ? [0, 1, 2].map((i) => x.pts[(i - seat + 3) % 3]) : seat & 1 ? [x.pts[1], x.pts[0]] : x.pts).join(':');
		R.ok(r1[0] && r1[1] && seatwise(r1[0], v.seat) === seatwise(r1[1], vb.seat), `${t}: a whole round, both see the same points`, r1.map((x) => x && x.pts.join(':')).join(' / '));
		await until(A, (x) => x.round === 2, 20000);
		// B goes: a bot takes the cards at once, A plays on
		await auto(B, false); await auto(A, false);
		await B.page.evaluate(() => document.querySelector('[data-mx="menu"]').click()); await sleep(400);
		await tap(B, '[data-mx="leave-room"]'); await tap(B, '[data-mx="confirm-yes"]');
		await sleep(1800);
		R.ok(/ربات به جایش/.test(await A.page.$eval('[data-table]', (e) => e.innerText)), `${t}: a bot sits in for the one who left`); await shot(A, `${t}-3left`);
		await auto(A);
		const won0 = (await S(A)).won.join();
		R.ok(await until(A, (x) => x.ph === 'play' && x.won.join() !== won0 && sum(x) > 1, 60000), `${t}: the game goes on with bots`);
		await auto(A, false);
		for (const p of [A, B]) await clean(p, `${t} (${p.name})`);
		return [A, B];
	};

	const parts_ = {
		async duel() {
			const p = await person('a', '/games/hokm/');
			await start(p);
			await layerFits(p, 'how many players'); await shot(p, 'd0');
			await tap(p, '[data-mx-variant="two"]'); await tap(p, '[data-mx-card="ai"]');
			await layerFits(p, 'robot sheet'); await tap(p, '[data-mx-level="easy"]'); await tap(p, '[data-mx="ai"]');
			let s = await until(p, (x) => x.ph === 'trump', 40000);
			R.ok(s && s.hand.length === 5 && s.cnt[1] === 5, 'duel: five cards each', JSON.stringify(s && s.cnt));
			R.ok(/معلوم نیست/.test(await p.page.$eval('[data-plate]', (e) => e.textContent)), 'duel: before the choice the plate says so');
			if (s.hakem === 0) { await sleep(500); await fits(p, 'trump'); await shot(p, 'd1trump'); await tap(p, '[data-trump]'); }
			s = await until(p, (x) => x.ph === 'burn', 20000);
			const need = s.hakem === 0 ? 3 : 2;
			await sleep(900);
			R.ok((await p.page.$eval('[data-plate]', (e) => e.className)).includes(`hk-x${s.trump}`) && (await p.page.$('.hk-cloth.is-on')), 'duel: the trump is on its plate and on the cloth');
			const cards = await p.page.$$eval('.hk-hand .hk-card', (x) => x.map((e) => e.dataset.c));
			R.ok(await p.page.$eval('[data-burn]', (e) => e.disabled), 'duel: cannot burn nothing');
			for (let i = 0; i <= need; i++) await p.page.$eval(`.hk-hand [data-c="${cards[i]}"]`, (e) => e.click());
			await sleep(200);
			R.ok((await p.page.$$('.hk-hand .is-pick')).length === need, `duel: ${need} to burn as ${s.hakem ? 'the other' : 'hakem'}, never more`);
			await fits(p, 'burn'); await shot(p, 'd2burn');
			await tap(p, '[data-burn]');
			s = await until(p, (x) => x.ph === 'draw', 9000);
			R.ok(s && s.hand.length === 5 - need && s.cnt[1] === need, 'duel: burnt 3 and 2', JSON.stringify(s && [s.hand.length, s.cnt[1]]));
			const first = await until(p, (x) => x.ph === 'draw' && x.turn >= 0, 5000);
			R.ok(first.acts === 0 && first.turn === s.hakem, 'duel: the hakem draws first', JSON.stringify([first.acts, first.turn, s.hakem]));
			for (const a of ['keep', 'pass']) {
				s = await until(p, (x) => x.held && x.held.stage === 1, 12000);
				await sleep(450);
				const up = s.held.c;
				const hits = await p.page.evaluate(() => hkBox());
				R.ok(!hits.length, `duel: «${a}» scene, nothing touches`, hits.join(' | '));
				R.ok(await p.page.$eval('.hk-held .hk-card', (e, c) => !!e.getAttribute('aria-label') && c >= 0, up), 'duel: the first card lies open');
				await fits(p, `draw ${a}`); await shot(p, `d3${a}`);
				const n = s.hand.length;
				await p.page.evaluate((a) => { const k = document.querySelector(`[data-draw="${a}"]`); k.click(); k.click(); }, a); // a double click is one answer
				const two = await until(p, (x) => x.held && x.held.stage === 2, 5000);
				R.ok(two && two.held.keep === (a === 'pass') && (await p.page.$$('.hk-ask button')).length === 1, `duel: after «${a}» only one move is left`);
				await sleep(420); await shot(p, `d4${a}2`);
				const hits2 = await p.page.evaluate(() => hkBox());
				R.ok(!hits2.length, `duel: second card after «${a}», nothing touches`, hits2.join(' | '));
				if (a === 'pass') await tap(p, '[data-draw="ok"]'); // the other time it goes on by itself
				const after = await until(p, (x) => !x.held && x.acts > s.acts, 5000);
				const got = after ? after.hand.filter((c) => !s.hand.includes(c)) : [];
				R.ok(after && after.hand.length === n + 1 && (a === 'keep') === (got[0] === up), `duel: «${a}» gives ${a === 'keep' ? 'the open card' : 'the next card'}`, JSON.stringify([up, got]));
				if (a === 'keep') {
					const his = await until(p, (x) => x.turn === 1 && x.ph === 'draw', 4000);
					R.ok(his, 'duel: then it is the other one\'s turn');
					await sleep(700); await shot(p, 'd5rival');
					R.ok(await p.page.evaluate(() => { const r = document.querySelector('[data-rival]'); return !r || r.hidden || !r.querySelector('[class*="hk-x"]'); }), 'duel: his card stays closed');
				}
			}
			await auto(p);
			s = await until(p, (x) => x.ph === 'play', 60000);
			const drew = await p.page.evaluate(() => window.qcDraws);
			const hk = s.hakem;
			R.ok(drew.every((t, i) => t == null || t === (i % 2 ? 1 - hk : hk)) && s.pile === 0 && s.cnt[1] + s.trick.filter((x) => x.s).length === 13, 'duel: 21 turns one after the other, pile empty, thirteen each', JSON.stringify([s.hand.length, s.cnt[1], hk, drew.join('')]));
			s = await myMoment(p);
			await sleep(900);
			await fits(p, 'play'); await shot(p, 'd6play');
			R.ok(!(await order(p)).length, 'duel: order of the hand', (await order(p)).join(' | '));
			s = await S(p);
			const led = Math.floor(s.trick[0]?.c / 13);
			const wrong = s.hand.find((c) => Math.floor(c / 13) !== led);
			if (wrong !== undefined && s.hand.some((c) => Math.floor(c / 13) === led)) {
				await p.page.$eval(`.hk-hand [data-c="${wrong}"]`, (e) => e.click());
				await sleep(200);
				R.ok((await S(p)).hand.includes(wrong), 'duel: a wrong suit is refused');
			}
			const old = await S(p);
			await sleep(600);
			await p.go('/games/hokm/');
			await p.page.evaluate(() => (document.querySelector('[data-overlay]:not([hidden]) [data-act="resume"]') || document.querySelector('[data-overlay]:not([hidden]) [data-act="play"]'))?.click());
			const back = await until(p, (x) => x.ph === old.ph && x.round === old.round, 9000);
			R.ok(back && back.hand.slice().sort().join() === old.hand.slice().sort().join() && back.trump === old.trump && back.won.join() === old.won.join(), 'duel: a reload brings the same table back', JSON.stringify([old, back]));
			await arrange(p);
			await reach(p);
			await wholeRound(p, 'duel');
			return [p];
		},
		async three() {
			const p = await person('a', '/games/hokm/');
			await board(p, 'three');
			let s = await toPlay(p, 'three');
			R.ok(s && s.hand.length === 17 - s.won.reduce((a, b) => a + b, 0) && !s.hand.includes(26), 'three: seventeen cards each, without the 2 of clubs', JSON.stringify(s && s.cnt));
			R.ok(!(await order(p)).length, 'three: order of the hand', (await order(p)).join(' | '));
			await shot(p, 'three-play');
			await arrange(p);
			await reach(p);
			await wholeRound(p, 'three');
			s = await S(p);
			const w = s.won.slice().sort((a, b) => b - a);
			R.ok(LONG || (w[0] === 7 && w[1] < 7) || (w[0] === 6 && w[1] === 6), 'three: the round ends with 7 tricks or two players at 6', s.won.join('-'));
			return [p];
		},
		/** My hand on a phone: one row, and a finger always gets the card it sees. */
		async hand() {
			let p = await person('a', '/games/hokm/');
			await board(p, 'three');
			// what the eye sees at half the height of the row: [card, middle, width] of every strip
			const strips = () => p.page.evaluate(() => {
				const all = [...document.querySelectorAll('.hk-hand .hk-card')], b = all.map((e) => e.getBoundingClientRect());
				const y = Math.max(...b.map((r) => r.top)) + b[0].height * 0.45, out = [];
				for (let x = 0; x < innerWidth; x++) {
					const e = document.elementFromPoint(x, y)?.closest('.hk-hand .hk-card');
					if (!e) continue;
					const l = out[out.length - 1];
					if (l && l.c === Number(e.dataset.c)) l.w++;
					else out.push({ c: Number(e.dataset.c), x, w: 1, ok: e.classList.contains('is-ok') });
				}
				const tops = b.map((r) => r.top);
				return { y, n: all.length, spread: Math.max(...tops) - Math.min(...tops), h: b[0].height, left: Math.min(...b.map((r) => r.left)), right: innerWidth - Math.max(...b.map((r) => r.right)), l: out.map((o) => ({ ...o, x: o.x + o.w / 2 })) };
			});
			const lifted = () => p.page.evaluate(() => Number(document.querySelector('.hk-hand .is-sel')?.dataset.c ?? -1));
			let [free, bound] = [0, 0];
			for (let round = 0; round < 24 && (free < 1 || bound < 2); round++) {
				const s = await myMoment(p, 60000, true);
				if (!s) break;
				if (!free && s.hand.length < 15) { // the full hand, all of it open, has not come: deal again
					const next = await person('a', '/games/hokm/');
					await p.page.browserContext().close();
					p = next;
					await board(p, 'three');
					continue;
				}
				await sleep(700);
				const v = await strips(), open = v.l.every((x) => x.ok);
				if (open ? free : bound > 1 || v.n < 9) { await p.page.evaluate(() => hkAuto()); await sleep(500); continue; }
				open ? free++ : bound++;
				const t = `${v.n} cards, ${open ? 'all may be played' : `${v.l.filter((x) => x.ok).length} may be played`}`;
				R.ok(v.l.length === v.n && v.spread < v.h * 0.4 && v.left >= 0 && v.right >= 0, `hand: one row, every card shows (${t})`, `${v.l.length} strips, tops ${v.spread.toFixed(0)} px apart, edges ${v.left.toFixed(0)}/${v.right.toFixed(0)}`);
				R.ok(open || Math.min(...v.l.filter((x) => x.ok).map((x) => x.w)) >= 20, `hand: room for the finger (${t})`, v.l.map((x) => (x.ok ? x.w : `(${x.w})`)).join(' '));
				await shot(p, `hand-${v.n}-${open ? 'all' : 'some'}`);
				const bad = [];
				for (const k of v.l.filter((x) => x.ok)) for (const dx of [-0.3, 0, 0.3]) {
					const x = k.x + dx * k.w;
					await p.page.touchscreen.touchStart(x, v.y);
					const got = await lifted();
					await p.page.touchscreen.touchMove(x, 60);
					await p.page.touchscreen.touchEnd();
					if (got !== k.c) bad.push(`${k.c}→${got} (${dx})`);
				}
				R.ok(!bad.length && (await S(p)).hand.length === v.n, `hand: the finger lifts what it touches, pulled away nothing is played (${t})`, bad.join(' '));
				const k = v.l.filter((x) => x.ok)[Math.floor(v.l.filter((x) => x.ok).length / 2)];
				await p.page.touchscreen.tap(k.x, v.y);
				await sleep(300);
				const after = await S(p);
				if (k.w < 21) {
					R.ok(after.hand.length === v.n && (await lifted()) === k.c, 'hand: a narrow strip: the first tap only lifts', await p.page.$eval('[data-msg]', (e) => e.textContent));
					await shot(p, 'hand-lifted');
					const other = v.l.filter((x) => x.ok).at(1);
					await p.page.touchscreen.tap(other.x, v.y);
					await sleep(300);
					R.ok((await S(p)).hand.length === v.n && (await lifted()) === other.c, 'hand: another strip: that one instead');
					const top = await p.page.$eval('.hk-hand .is-sel', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + 14]; });
					await p.page.touchscreen.tap(...top);
					await sleep(350);
					R.ok(!(await S(p)).hand.includes(other.c), 'hand: a tap on the part that stands out plays it');
				} else R.ok(!after.hand.includes(k.c), 'hand: a wide strip: one tap plays', String(k.w));
			}
			R.ok(free && bound, 'hand: seen both ways', `${free} free, ${bound} bound`);
			return [p];
		},
		async four() {
			const p = await person('a', '/games/hokm/');
			await board(p, 'four');
			const s = await toPlay(p, 'four');
			R.ok(s && s.cnt.length === 4, 'four: play has begun', JSON.stringify(s && s.cnt));
			R.ok(!(await order(p)).length, 'four: order of the hand', (await order(p)).join(' | '));
			await shot(p, 'four-play');
			await arrange(p);
			await reach(p);
			await keep(p);
			await wholeRound(p, 'four');
			return [p];
		},
		async online() {
			const other = T.SIZES.find((s) => s[0] === (sizeName === 'd1280' ? 'p360' : 'd1280'));
			const A = await person('a', '/games/hokm/');
			await start(A, 'two', 'online');
			await layerFits(A, 'online sheet');
			await tap(A, '[data-opt="best_of"][data-val="3"]');
			await tap(A, '[data-mx="create"]');
			await has(A, '[data-mx="copy"]');
			const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url);
			const code = link.match(/room=([A-Z0-9]+)/)[1];
			const B = await person('b', link.replace(/^https?:\/\/[^/]+/, ''), other);
			const go = await Promise.all([A, B].map((p) => until(p, (x) => x.ph === 'trump', 40000)));
			R.ok(go[0] && go[1] && (go[0].hakem === 0) !== (go[1].hakem === 0), 'online: both sit down, one hakem');
			const tk = { a: await token(A, code), b: await token(B, code) };
			const views = () => Promise.all([api(A, 'GET', `rooms/${code}?v=0`, null, tk.a), api(B, 'GET', `rooms/${code}?v=0`, null, tk.b), api(A, 'GET', `rooms/${code}?v=0`)]);
			const mv = (p, t, m) => api(p, 'POST', `rooms/${code}/move`, { move: m, v: 0 }, t);
			await Promise.all([auto(A), auto(B)]);
			await until(A, (x) => x.ph === 'draw' && x.acts >= 3, 60000);
			await Promise.all([auto(A, false), auto(B, false)]);
			// somebody is asked: the other one learns that a card is up, not which
			const asked = await Promise.race([A, B].map((p) => until(p, (x) => x.held && x.held.stage === 1, 12000).then((s) => s ? [p, s] : new Promise(() => {}))).concat(sleep(13000)));
			const [va0, vb0, vn] = await views();
			const mover = asked && asked[0] === A ? [va0, vb0] : [vb0, va0];
			R.ok(asked && mover[0].state.up === asked[1].held.c && !JSON.stringify(mover[1].state).match(new RegExp(`"up":${asked[1].held.c}\\b`)) && !(mover[1].state.saw || []).slice(1).includes(asked[1].held.c) && vn.state.up !== asked[1].held.c, 'online: the open card is told to its owner only', JSON.stringify([mover[0].state.up, mover[1].state.up, vn.state.up]));
			R.ok(!(await mv(asked[0] === A ? B : A, asked[0] === A ? tk.b : tk.a, { a: 'keep', k: asked[1].acts })).ok, 'online: nobody draws out of turn');
			await shot(A, 'o1draw'); await shot(B, 'o1other');
			// a reload while drawing lands in the same place
			const was = await S(A);
			await A.go('/games/hokm/?room=' + code);
			const now = await until(A, (x) => x.ph === 'draw' && x.acts >= was.acts, 15000);
			tk.a = await token(A, code); // coming back gives a new one
			R.ok(now && was.hand.every((c) => now.hand.includes(c)), 'online: a reload while drawing brings the table back', JSON.stringify([was.acts, now && now.acts]));
			await Promise.all([auto(A), auto(B)]);
			await until(A, (x) => x.ph === 'play' && x.won[0] + x.won[1] >= 2, 120000);
			await Promise.all([auto(A, false), auto(B, false)]);
			await sleep(1800);
			await fits(A, 'online play'); await shot(A, 'o2play'); await shot(B, 'o2other');
			const [va, vb, v0] = await views();
			const inside = (o, list) => { const nums = JSON.stringify({ hand: o.hand, up: o.up, saw: (o.saw || []).slice(1), plays: o.plays }).match(/\d+/g) || []; return list.filter((c) => nums.map(Number).includes(c)); };
			R.ok(!inside(va.state, vb.state.hand).length && !['pile', 'hands', 'dead', 'burn'].some((k) => k in va.state), 'online: A is not told the cards of B, the pile or the burnt cards', Object.keys(va.state).join());
			R.ok(!(v0.state && (v0.state.hand || []).length), 'online: without a seat no hand at all');
			const sees = va.state.turn === va.seat ? [A, tk.a, va, B, tk.b, vb] : [B, tk.b, vb, A, tk.a, va];
			const not = [];
			if (!(await mv(sees[3], sees[4], { a: 'play', c: sees[5].state.hand[0] })).ok) not.push('turn');
			if (!(await mv(sees[0], sees[1], { a: 'play', c: sees[5].state.hand[0] })).ok) not.push('card');
			if (!(await mv(sees[0], sees[1], { a: 'trump', c: 1 })).ok) not.push('phase');
			if (!(await mv(sees[0], 'nope', { a: 'play', c: sees[2].state.hand[0] })).ok) not.push('token');
			const again = await api(A, 'GET', `rooms/${code}?v=0`, null, tk.a);
			R.ok(not.length === 4 && again.v === va.v, 'online: wrong turn, wrong card, wrong phase and wrong token are refused', not.join());
			await silence('online', A, B, code, [va.seat, vb.seat]);
			await glance('online', A, B);
			// my way of laying out the tricks travels with my next move
			const w0 = await A.page.evaluate(() => { const b = document.querySelector('.hk-won--me:not([hidden])'); if (b) b.click(); return Number(localStorage.getItem('kmpr_hokm_pile')) || 0; });
			await Promise.all([auto(A), auto(B)]);
			await sleep(4500);
			const vl = await api(B, 'GET', `rooms/${code}?v=0`, null, tk.b);
			R.ok((vl.state.lay || [])[va.seat] === w0, 'online: the other one sees how I lay out my tricks', JSON.stringify([w0, vl.state.lay]));
			if (LONG) {
				const ends = await Promise.all([A, B].map((p) => wait(p, () => /پایان بازی آنلاین/.test(document.querySelector('[data-layer]:not([hidden])')?.innerText || ''), 600000)));
				const [sa, sb] = [await S(A), await S(B)];
				R.ok(ends[0] && ends[1] && sa.pts[0] === sb.pts[1] && sa.pts[1] === sb.pts[0] && Math.max(...sa.pts) >= 3, 'online: a whole match, both see the same result', `${sa.pts} / ${sb.pts}`);
				await sleep(400); await shot(A, 'o3end');
				R.ok(/online_win/.test(await unlocked(sa.pts[0] > sa.pts[1] ? A : B)), 'online: the winner gets «برد آنلاین»');
				R.note(await result(A));
				await tap(A, '[data-mx="rematch"]'); await tap(B, '[data-mx="rematch"]');
				R.ok(await until(A, (x) => Math.max(...x.pts) === 0, 15000), 'online: rematch starts at zero');
			} else {
				const r = await Promise.all([A, B].map((p) => until(p, (x) => x.ph === 'between' || x.round > 1, 120000)));
				R.ok(r[0] && r[1] && r[0].pts[0] === r[1].pts[1] && r[0].pts[1] === r[1].pts[0], 'online: a whole round, both see the same points', JSON.stringify(r.map((x) => x && x.pts)));
			}
			const leak = (p, q) => p.net.filter((x) => x && x.state && x.state.hand).some((x) => { const y = q.net.find((z) => z && z.state && z.state.hand && z.v === x.v); return y && x.state.hand.some((c) => y.state.hand.includes(c)); });
			R.ok(!leak(A, B) && !leak(B, A), 'online: no shared card in any answer of the server', `${A.net.length} + ${B.net.length} answers`);
			for (const p of [A, B]) await clean(p, `online (${p.name})`);
			return [A, B];
		},
		async partners() {
			const A = await person('a', '/games/hokm/');
			await start(A, 'four', 'online');
			await tap(A, '[data-mx="create"]');
			await has(A, '.hk-chairs');
			const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url);
			const code = link.match(/room=([A-Z0-9]+)/)[1];
			const me = (n) => ({ player_id: `${PEOPLE}00${n}`, nickname: n === 3 ? 'QC سه' : 'QC چهار', avatar: { style: 'bot', hue: n * 60 } });
			const C = await api(A, 'POST', `hokm4/${code}/join`, me(3));
			const at = (p, slot, name) => p.page.waitForFunction((slot, name) => document.querySelector(`.hk-chair--${slot}`)?.textContent.includes(name), { timeout: 8000 }, slot, name).then(() => true, () => false);
			R.ok(C.seat === 2 && (await at(A, 2, 'QC سه')), 'partners: somebody without an invitation sits opposite by chance');
			const B = await person('b', link.replace(/^https?:\/\/[^/]+/, ''), T.SIZES.find((s) => s[0] === (sizeName === 'p360' ? 'p390' : 'p360')));
			R.ok((await at(A, 2, 'QC دو')) && (await at(B, 2, 'QC یک')) && /یار تو/.test(await B.page.$eval('.hk-chair--2', (e) => e.textContent)), 'partners: who comes with my link sits opposite me, «یار تو» on the chair');
			const D = await api(A, 'POST', `hokm4/${code}/join`, me(4));
			const v = await api(A, 'GET', `hokm4/${code}?v=0`, null, D.token);
			const slotOf = (viewer, seat) => (seat - viewer + 4) & 3;
			const [sa, sc, sd] = [v.players[0].seat, v.players[1].seat, v.seat];
			await at(A, slotOf(sa, sd), 'QC چهار');
			await layerFits(A, 'lobby of four people'); await layerFits(B, 'lobby of four people, guest');
			R.ok(!(await A.page.$('[data-tb="mix"]')) || sc === (sd ^ 2), 'partners: two others who are a pair are not mixed');
			await shot(A, 'pair-1'); await shot(B, 'pair-1');
			// A asks QC سه, who says no
			await tap(A, `.hk-chair--${slotOf(sa, sc)}`);
			R.ok(await A.page.waitForFunction(() => /منتظر جوابش/.test(document.querySelector('.hk-chairs').textContent), { timeout: 5000 }).then(() => true, () => false), 'partners: a tap on a taken chair asks');
			await shot(A, 'pair-2');
			await api(A, 'POST', `hokm4/${code}/move`, { move: { a: 'swap', c: 0, y: 0 }, v: 0 }, C.token);
			R.ok(await A.page.waitForFunction(() => /این بار جایش را عوض نکرد/.test(document.querySelector('.hk-swap')?.textContent), { timeout: 6000 }).then(() => true, () => false), 'partners: «نه» → one line');
			await shot(A, 'pair-3');
			// QC چهار asks B, who says yes on the page
			await api(A, 'POST', `hokm4/${code}/move`, { move: { a: 'seat', c: sa ^ 2 }, v: 0 }, D.token);
			R.ok(await has(B, '.hk-swap.is-ask', 6000), 'partners: B is asked');
			await layerFits(B, 'the question'); await shot(B, 'pair-ask');
			await tap(B, '.hk-swap [data-y="1"]');
			R.ok((await at(A, 2, 'QC چهار')) && (await at(B, 2, 'QC سه')), 'partners: «باشه» → everybody sees the new pairs');
			await shot(A, 'pair-4');
			await tap(A, '[data-tb="start"]');
			R.ok(await until(A, (x) => x.ph !== 'lobby', 15000) && (await A.page.evaluate(() => document.querySelector('.hk-seat--top').textContent.includes('QC چهار'))), 'partners: at the table the partner sits opposite');
			return [A, B];
		},
		table: () => tableOf(4),
		table3: () => tableOf(3),
		async links() {
			// a public table: seen in the hub lobby, opened from there and by ?find=1; ?create=1 asks «two or four?» first
			const A = await person('a', '/games/hokm/');
			await start(A, 'four', 'online');
			await tap(A, '[data-mx="quick"]');
			R.ok(await has(A, '.hk-chairs'), 'links: no table waits → a new one opens');
			const B = await person('b', '/games/#lobby');
			R.ok(await has(B, '[data-lobby] a.lb-btn[href*="hokm"]', 20000), 'links: the hub lobby lists the table');
			await sleep(400); await shot(B, 'k1hub');
			await B.page.$eval('[data-lobby] a.lb-btn[href*="hokm"]', (e) => e.click());
			R.ok(await has(B, '.hk-chairs', 25000) && (await A.page.waitForFunction(() => /QC دو/.test(document.querySelector('.hk-chairs')?.textContent), { timeout: 9000 }).then(() => true, () => false)), 'links: «برو تو» sits down at it');
			await tap(B, '[data-mx="cancel"]'); await sleep(1500);
			await B.go('/games/hokm/?find=1');
			R.ok(await has(B, '.hk-chairs', 15000) && /QC یک/.test(await B.page.$eval('.hk-chairs', (e) => e.textContent)), 'links: ?find=1 finds the same table');
			await tap(B, '[data-mx="cancel"]'); await sleep(1000);
			await B.go('/games/hokm/?create=1');
			R.ok(await has(B, '[data-mx-variant="four"]'), 'links: ?create=1 asks how many players');
			await tap(B, '[data-mx-variant="four"]');
			R.ok(await has(B, '.hk-chairs [data-c], .hk-chairs') && (await B.page.$('[data-mx="copy"]')), 'links: then makes the table with an invitation');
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
		R.ok(false, 'stopped', (e.stack || e.message).split('\n').filter((l, i) => !i || /hokm\.test/.test(l)).slice(0, 3).join(' '));
		for (const p of all) if (!p.page.isClosed()) { R.note(`${p.k}: ${JSON.stringify(await S(p).catch(() => null))} ${p.errors.slice(0, 2).join(' | ')}`); await shot(p, `stop-${p.k}`).catch(() => {}); }
	}
	try {
		const n = wp(`global $wpdb; $r = kmpr_games_rooms_table(); $n = $wpdb->query("DELETE FROM $r WHERE players LIKE '%${PEOPLE}%' AND engine IN ('hokm', 'hokm3', 'hokm4')"); foreach (array(kmpr_games_table(), kmpr_games_players_table()) as $t) { $wpdb->query("DELETE FROM $t WHERE player_id LIKE '${PEOPLE}%'"); } echo $n;`);
		R.note(`cleaned up: ${n} rooms`);
	} catch (e) {
		R.note('cleanup: ' + String(e.message).slice(0, 200));
	}
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
})();
