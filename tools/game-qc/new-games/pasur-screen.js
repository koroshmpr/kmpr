/**
 * The browser parts of «پاسور» for 2, 3 and 4 players. Each part is a process of its own (about a minute); start several at once:
 *   QC_DEV=pasur NODE_PATH=../../korosh-qc/node_modules node pasur-screen.js bot p360 4 [nohelp] [long] [calm]   a match against the robots, boxes all the way
 *   … extra p390 3                 staged hands: sets, help off, drag, keys, count by hand, 50 points, a cancelled sur, refresh
 *   … online p390 l844 2|3|4       two people (robots on the other chairs): lobby, reactions, refresh, silence, rematch. One at a time!
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const T = require('./_lib');
const box = require('./pasur-box');
const { sleep, BASE } = T;
const ROOT = path.resolve(__dirname, '../../..');
const ID = [11, 12].map((n) => `aaaaaaaa-9999-4999-8999-0000000a50${n}`);
const VAR = { 2: 'two', 3: 'three', 4: 'four' };
const [part, ...args] = process.argv.slice(2);
const size = (n) => T.SIZES.find((s) => s[0] === n);
const R = T.reporter(`pasur ${part} ${args.join(' ')}`);
const state = (p) => p.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; return d && d.qc(); });
const mid = (p, q) => p.page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, q);
const card = (c) => `.ps-card[data-c="${c}"]`;
const touch = async (p, q) => (await T.tapAt(p, ...(await mid(p, q))), sleep(260));
const until = async (fn, ms = 15000, step = 150) => { const end = Date.now() + ms; for (;;) { const x = await fn(); if (x || Date.now() > end) return x; await sleep(step); } };
const idle = (p, ms) => until(async () => { const s = await state(p); return s && (s.can || s.tray || s.count || s.sheet) && s; }, ms);
const pic = (p, l) => p.page.screenshot({ path: path.join(process.env.PS_OUT || T.OUT, `pasur-${l}-${p.name}.png`) });

/** The way a player goes through the sheet. */
async function menu(p, np, { help = 1, len = 1, level = 'easy' } = {}) {
	const go = async (q) => { await p.page.waitForSelector(q, { visible: true, timeout: 10000 }); await T.tapSel(p, q); await sleep(350); };
	await T.play(p);
	await go(`[data-mx-variant="${VAR[np]}"]`);
	await pic(p, `menu1-${np}`);
	await go('[data-mx-card="ai"]');
	await go(`[data-mx-level="${level}"]`);
	for (const [k, v] of [['len', len], ['help', help]]) await go(`[data-opt="${k}"][data-val="${v}"]`);
	const probs = await T.layout(p);
	await pic(p, `menu2-${np}`);
	await go('[data-mx="ai"]');
	return probs;
}
const ended = (p) => p.page.evaluate(() => !!document.querySelector('[data-overlay]:not([hidden]) [data-act="again"]') || !!document.querySelector('[data-layer]:not([hidden]) [data-mx="r-primary"]'));

async function bot(b, name, np, ...flags) {
	const [help, len] = [flags.includes('nohelp') ? 0 : 1, flags.includes('long') ? 62 : 1];
	const p = await T.open(b, 'pasur', size(name));
	if (flags.includes('calm')) {
		await p.page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
		await p.page.reload({ waitUntil: 'load' });
		await sleep(900);
		await p.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
	}
	const bad = new Set((await menu(p, np, { help, len })).filter((x) => !/btn outside/.test(x))); // the sheet may scroll
	await box(p.page);
	const did = {};
	const tag = `${np}${help ? '' : '-nohelp'}`;
	const end = Date.now() + (len > 1 ? 1500000 : 230000);
	let hint = 0;
	let over = false;
	while (Date.now() < end && !over) {
		const s = await idle(p, 2500);
		if (s) {
			if (s.can || s.count || s.sheet) {
				await sleep(s.sheet ? 1500 : s.count ? 300 : 330);
				const now = await state(p);
				if (now && (now.can || now.count || now.sheet)) (await p.page.evaluate(() => psBox())).forEach((x) => bad.add(x));
			}
			if (!help) hint += await p.page.evaluate(() => (document.querySelector('.ps-tray:not([hidden])') ? 1 : 0) + document.querySelectorAll('.is-can').length + document.querySelectorAll('.ps-got__c').length);
			if (s.can && [3, 7].includes(did.play)) await pic(p, `bot${did.play}-${tag}`);
			if (s.sheet && !did.sheet) await pic(p, `sheet-${tag}`);
			const r = await p.page.evaluate(() => psAuto());
			did[r] = (did[r] || 0) + 1;
			await sleep(110);
			if (r === 'count') await until(async () => !(await state(p)).count, 4000, 60);
			if (r === 'gather' || (r === 'play' && (await state(p)).tray && !(await sleep(300)))) (await p.page.evaluate(() => psBox())).forEach((x) => bad.add(x));
		}
		over = await ended(p);
	}
	const want = { 2: 24, 3: 16, 4: 12 }[np];
	if (flags.includes('calm')) R.ok(!(await p.page.evaluate(() => document.querySelectorAll('.ps-jk, .ps-fly').length)), 'reduced motion: no flying figures');
	R.ok(over && did.play >= want && did.sheet >= 1, `${name}, ${np} players: a whole match against the robots`, JSON.stringify(did));
	R.ok(!bad.size, 'nothing touches, nothing is outside', [...bad].slice(0, 12).join(' | '));
	if (!help) R.ok(!hint, 'help off: nothing gives a hint', hint);
	await sleep(700);
	await pic(p, `end-${tag}`);
	R.ok(!p.errors.length, 'no page errors', p.errors.slice(0, 3).join(' | '));
}

async function extra(b, name, np) {
	const p = await T.open(b, 'pasur', size(name));
	await T.play(p);
	await box(p.page);
	const k = np === 3 ? 3 : 2;
	/** A hand laid ready: `st` over a quiet middle of a long match, my turn. */
	const lay = async (st, help = 1) => {
		await p.page.evaluate((st, np, k, help, v) => {
			const d = document.querySelector('[data-stage]').kmprDebug;
			d.start({ mode: { type: 'ai', level: 'easy', options: { v, len: 62, help } } });
			const s = JSON.parse(JSON.stringify(d._s));
			Object.assign(s, { hand: 2, dealer: np - 1, turn: 0, deal: 2, pts: Array(k).fill(0), sur: Array(k).fill(0), full: Array(k).fill(false), won: Array.from({ length: k }, () => []), n: 20, ev: null, log: [], res: null, last: 0, pile: Array(np * 4).fill(5), hands: [[12, 9, 22, 35], [5, 18, 44, 7], [20, 45, 46, 48], [29, 34, 37, 38]].slice(0, np) }, st);
			d.restore({ s, r: s.res ? s.res.h - 1 : 0 });
		}, st, np, k, help, VAR[np]);
		await sleep(700);
	};
	const inner = () => p.page.evaluate(() => { const s = document.querySelector('[data-stage]').kmprDebug._s; return { won: s.won, sur: s.sur, n: s.n, hand0: s.hands[0], log: s.log, over: s.over }; });
	const said = () => p.page.$eval('[data-msg]', (e) => e.textContent);
	const drag = async (from, to) => {
		const pts = Array.from({ length: 9 }, (_, i) => from.map((v, j) => v + ((to[j] - v) * i) / 8));
		const t = p.page.touchscreen;
		if (p.touch) { await t.touchStart(...pts[0]); for (const x of pts.slice(1)) { await t.touchMove(...x); await sleep(16); } await t.touchEnd(); }
		else { await p.page.mouse.move(...pts[0]); await p.page.mouse.down(); for (const x of pts.slice(1)) { await p.page.mouse.move(...x); await sleep(16); } await p.page.mouse.up(); }
		await sleep(250);
	};
	const many = [0, 13, 1, 14, 4, 17, 6, 21];

	// help on: one tap opens the sets and chooses nothing; closing; a set
	await lay({ table: many });
	await touch(p, card(12));
	let s = await state(p);
	R.ok(s.tray && s.me.length === 4, 'help on: the first tap only shows the sets');
	const tr = await p.page.evaluate(() => psBox());
	R.ok(!tr.length, 'the sets cover nothing that is needed', tr.join(' | '));
	await pic(p, `tray-${np}`);
	await touch(p, '.ps-tray [data-cancel]');
	s = await state(p);
	R.ok(!s.tray && s.me.length === 4, 'they can be closed');
	await touch(p, card(12));
	await touch(p, '.ps-tray [data-set="1"]');
	s = await state(p);
	R.ok(!s.tray && !s.me.includes(12), 'a set is taken');

	// drag
	await lay({ table: [0, 1, 11], hands: [[7, 10, 22, 35], [5, 18, 31, 44], [20, 45, 46, 48], [29, 34, 37, 38]].slice(0, np) });
	const from = await mid(p, card(7));
	await drag(from, [from[0] + 22, from[1] + 8]);
	R.ok((await state(p)).me.length === 4, 'a card let go beside the table goes back');
	await drag(await mid(p, card(7)), await mid(p, '[data-rug]'));
	let i = await inner();
	R.ok(i.won[0].includes(7) && i.won[0].includes(0), 'a card drawn onto the table takes', JSON.stringify(i.won[0]));

	// help off: a wrong set costs nothing, the right one is taken, a jack takes all at one touch, laying down is allowed
	const some = [0, 14, 24, 8, 36];
	await lay({ table: some }, 0);
	const quiet = await p.page.evaluate(() => document.querySelectorAll('.is-can, .is-pick, .is-dim, .ps-tray:not([hidden])').length);
	await touch(p, card(12)); // an ace: 8 (index 6)… here only 10 (8)
	const label = await p.page.$eval('[data-do]', (e) => e.textContent.trim());
	const lit = await p.page.evaluate(() => document.querySelectorAll('.is-pick, .is-dim').length);
	R.ok(!quiet && !lit && label === 'می‌گذارم زمین', 'help off: nothing is lit', JSON.stringify([quiet, lit, label]));
	await touch(p, card(0));
	await pic(p, `hunt-${np}`);
	const hb = await p.page.evaluate(() => psBox());
	R.ok(!hb.length, 'the button covers nothing', hb.join(' | '));
	await touch(p, '[data-do]');
	s = await state(p);
	i = await inner();
	R.ok(s.me.length === 4 && i.n === 20 && s.can && /یازده/.test(await said()), 'a wrong sum comes back, still my turn', await said());
	await touch(p, card(12));
	await touch(p, card(8));
	await touch(p, '[data-do]');
	i = await inner();
	R.ok(i.won[0].includes(12) && i.won[0].includes(8), 'the right sum is taken');
	await lay({ table: some }, 0);
	await touch(p, card(9));
	await touch(p, card(0));
	s = await state(p);
	R.ok(s.hunt && s.hunt.length === 4, 'a jack gathers everything but queens and kings with one touch', JSON.stringify(s.hunt));
	await touch(p, card(0));
	await touch(p, '[data-do]');
	i = await inner();
	R.ok(!i.hand0.includes(9) && i.log[0].t.length === 0, 'help off: a card may lie down although it could take');

	// a sur of mine that strikes one of theirs out
	const sur = Array(k).fill(0);
	sur[1] = 2;
	await lay({ table: [8], sur });
	await touch(p, card(12));
	const strike = await until(() => p.page.$('.ps-strike.is-cut'), 6000, 60);
	await sleep(350);
	await pic(p, `strike-${np}`);
	i = await inner();
	R.ok(!!strike && i.log[0].sur && i.log[0].x === 1 && i.log[0].d === 2, 'my sur strikes one of theirs out, everybody sees it', JSON.stringify(i.log[0]));
	await lay({ table: [8] });
	await touch(p, card(12));
	await until(() => p.page.$('.ps-sur.is-mine:not([hidden])'), 5000, 60);
	await sleep(500);
	await pic(p, `sur-${np}`);
	i = await inner();
	R.ok(i.sur[0] >= 1 || i.log[0].sur, 'a sur of mine is counted');

	// the count, by hand; reaching 50 is said
	const won = [[26, 27, 28, 29, 30, 31, 32, 47, 12, 25, 9, 3], [33, 34, 35, 36, 0, 1, 2, 22, 51, 6], [7, 8, 38, 37, 13]].slice(0, k);
	const ev = { n: 20, h: 2, d: { 2: 6, 3: 4, 4: 3 }[np], s: 1, c: 7, t: [1], sur: false, x: null };
	const r = [[7, 1, 1, 2, 1, 2, 25], [4, 0, 0, 0, 0, 1, 5], [2, 0, 0, 0, 0, 0, 0]].slice(0, k);
	await lay({ hand: 3, deal: 1, table: [1, 2, 3, 4], ev, log: [ev], n: 20, sur: Array(k).fill(0), pts: [54, 30, 12].slice(0, k), full: [true, false, false].slice(0, k), res: { h: 2, ev, left: [], to: 0, r, cl: 0, won, pts: [54, 30, 12].slice(0, k) } });
	await until(async () => (await state(p)).count, 6000);
	const cb = await p.page.evaluate(() => psBox());
	for (let n = 0; n < won[0].length; n++) {
		await touch(p, '[data-flip]').catch(() => {});
		if (n === 7) await pic(p, `count-${np}`);
	}
	let sum = '';
	await until(async () => { const x = await p.page.evaluate(() => { const e = document.querySelector('[data-sum]'); return e ? e.textContent : ''; }); if (x) sum = x; return (await state(p)).sheet; }, 6000, 60);
	R.ok(sum === '۲۵' && !cb.length, 'leafing through the cards comes to the same points', sum + ' ' + cb.join(' | '));
	await sleep(1700);
	const sb = await p.page.evaluate(() => psBox());
	await pic(p, `sheet50-${np}`);
	R.ok(!sb.length && /پنجاه/.test(await p.page.$eval('.ps-sheet', (e) => e.innerText)), 'the sheet fits and says who reached fifty', sb.join(' | '));
	await touch(p, '[data-next]');

	if (!p.touch) {
		await lay({ table: many });
		const press = async (x) => (await p.page.keyboard.press(x), sleep(170));
		await p.page.evaluate(() => document.activeElement.blur());
		for (let n = 0; n < 5 && !(await p.page.$(card(12) + '.is-sel')); n++) await press('ArrowRight');
		await press('Enter');
		const open = (await state(p)).tray;
		await press('Escape');
		const shut = !(await state(p)).tray;
		await lay({ table: some }, 0);
		await p.page.evaluate(() => document.activeElement.blur());
		for (let n = 0; n < 5 && !(await p.page.$(card(12) + '.is-sel')); n++) await press('ArrowRight');
		await press('Enter');
		for (let n = 0; n < 6 && !(await p.page.$(card(8) + '.is-aim')); n++) await press('ArrowRight');
		await press(' ');
		await press('Enter');
		i = await inner();
		R.ok(open && shut && i.won[0].includes(12) && i.won[0].includes(8), 'keyboard, help on and off', JSON.stringify([open, shut, i.won[0]]));
	}

	// a match from the menu, a few cards, then a refresh
	const load = async () => { await p.page.reload({ waitUntil: 'domcontentloaded' }); await p.page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {}); await sleep(900); await p.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); };
	await p.page.evaluate(() => Object.keys(localStorage).filter((x) => x.startsWith('kmpr_snap_')).forEach((x) => localStorage.removeItem(x)));
	await load();
	await menu(p, np);
	await box(p.page);
	for (let n = 0; n < 2; ) { await idle(p, 9000); const x = await p.page.evaluate(() => psAuto()); if (x === 'play') n++; await sleep(250); }
	await idle(p, 12000);
	await sleep(500);
	const was = await state(p);
	await sleep(3200); // the shell saves every 3 s
	const snap = await p.page.evaluate(() => localStorage.getItem('kmpr_snap_pasur')); // open() of _lib.js empties the saved games on every load
	await p.page.evaluateOnNewDocument((t) => t && localStorage.setItem('kmpr_snap_pasur', t), snap);
	await load();
	if (await p.page.$('[data-overlay]:not([hidden]) [data-act="play"]')) await T.tapSel(p, '[data-overlay]:not([hidden]) [data-act="play"]');
	await until(() => state(p), 9000);
	await sleep(900);
	s = await state(p);
	R.ok(s && was.n > 0 && s.np === np && s.n === was.n && s.me.join() === was.me.join() && s.table.sort().join() === was.table.sort().join(), 'a refresh keeps the match', JSON.stringify([[was.np, was.n, was.me], s && [s.np, s.n, s.me]]));
	R.ok(!p.errors.length, 'no page errors', p.errors.slice(0, 3).join(' | '));
}

/* ---------- online ---------- */
const wp = (code) => {
	const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ps-')), 'run.php');
	fs.writeFileSync(f, '<?php\n' + code);
	for (let i = 0; ; i++) {
		try {
			return execFileSync('sh', [path.join(ROOT, 'tools/accounts-qc/wp.sh'), `include "${f}";`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
		} catch (e) {
			if (i > 30 || !/File exists/.test(String(e.stderr))) throw e;
			Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400);
		}
	}
};
/** Rows of this test only (rooms, scores, players). */
const clean = () => wp(`global $wpdb; $ids = "'${ID.join("','")}'"; $r = $wpdb->query("DELETE FROM " . kmpr_games_rooms_table() . " WHERE engine LIKE 'pasur%' AND (players LIKE '%${ID[0]}%' OR players LIKE '%${ID[1]}%')"); $s = $wpdb->query("DELETE FROM " . kmpr_games_table() . " WHERE player_id IN ($ids)"); $p = $wpdb->query("DELETE FROM " . kmpr_games_players_table() . " WHERE player_id IN ($ids)"); echo "cleaned: $r rooms, $s scores, $p players";`).trim();

async function online(b, sizeA, sizeB, np) {
	const D = process.env.QC_DEV ? require('../dev-build') : null;
	const built = D && (await D.build(process.env.QC_DEV));
	const all = [];
	const person = async (k, nick, url, [name, w, h, touch]) => {
		const page = await (await b.createBrowserContext()).newPage();
		const p = { page, errors: [], replies: [], name: `${name}-${'ab'[k]}`, w, h, touch, nick };
		page.on('pageerror', (e) => p.errors.push(e.message));
		page.on('response', async (r) => /games\/(rooms|pasur\d)/.test(r.url()) && p.replies.push(await r.text().catch(() => '')));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
		await page.evaluateOnNewDocument((id, nickname) => localStorage.getItem('kmpr_arcade_v1') || localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } })), ID[k], nick);
		if (D) await D.attach(page, built);
		await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
		await sleep(700);
		await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
		all.push(p);
		return p;
	};
	const click = async (p, q, ms = 15000) => { const hit = await until(() => p.page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && !x.disabled); if (e) e.click(); return !!e; }, q), ms); if (!hit) throw new Error(`missing ${q} (${p.nick})`); };
	const playing = (p) => p.page.waitForFunction(() => document.querySelector('[data-layer]')?.hidden && document.querySelector('[data-stage]').kmprDebug.qc(), { timeout: 25000 });
	const AGAIN = np === 2 ? '[data-mx="rematch"]' : '[data-tb="again"]';
	const result = (p) => p.page.evaluate((q) => { const l = document.querySelector('[data-layer]:not([hidden])'); return l && l.querySelector(q) ? l.innerText.replace(/\s+/g, ' ').slice(0, 200) : ''; }, AGAIN);
	const same = (x, y) => x && y && x.n === y.n && x.table.slice().sort().join() === y.table.slice().sort().join();
	const bad = new Set();
	const look = async (p) => { const s = await state(p); if (s && s.can) (await p.page.evaluate(() => psBox())).forEach((x) => bad.add(`${p.name}: ${x}`)); };
	try {
		const A = await person(0, 'QC سارا', `${BASE}/games/pasur/`, size(sizeA));
		await click(A, '[data-act="play"]');
		await click(A, `[data-mx-variant="${VAR[np]}"]`);
		await click(A, '[data-mx-card="online"]');
		await sleep(400);
		await pic(A, `net-${np}`);
		await click(A, '[data-mx="create"]');
		await A.page.waitForSelector('[data-mx="copy"]', { timeout: 15000 });
		const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url);
		if (np > 2) {
			await click(A, '[data-tb="help"][data-t="0"]');
			await sleep(700);
			R.ok(await A.page.$eval('[data-tb="help"][data-t="0"]', (e) => e.getAttribute('aria-pressed') === 'true'), 'the host switches the help off in the lobby');
			await click(A, '[data-tb="help"][data-t="1"]');
			await sleep(500);
			await pic(A, `lobby1-${np}`);
			// until somebody comes: a robot game, the table stays open behind it
			await click(A, '[data-tb="bots"]');
			await box(A.page);
			await until(async () => (await state(A))?.can, 12000);
			await sleep(400);
			const w = await A.page.evaluate(() => psBox());
			await pic(A, `meanwhile-${np}`);
			R.ok((await state(A))?.np === np && !w.length, 'robots until somebody comes', w.join(' | '));
		}
		const B = await person(1, 'QC مینا', link, size(sizeB));
		if (np > 2) {
			R.ok(await until(() => A.page.evaluate(() => { const l = document.querySelector('[data-layer]'); return !l.hidden && l.innerText.includes('QC مینا'); }), 15000), 'the lobby comes back when somebody sits down');
			await sleep(400);
			const l = [...(await T.layout(A)), ...(await T.layout(B))].filter((x) => !/btn outside/.test(x)); // the sheet may scroll
			await Promise.all([pic(A, `lobby2-${np}`), pic(B, `lobby2-${np}`)]);
			R.ok(!l.length, 'lobby', l.join(' | '));
			if (np === 4) {
				const seats = await A.page.evaluate(() => [...document.querySelectorAll('.hk-chair')].map((e) => e.innerText.replace(/\s+/g, ' ')));
				R.ok(seats.some((x) => /مینا.*یار/.test(x)), 'the guest of the link sits opposite, as partner', seats.join(' / '));
			}
			await click(A, '[data-tb="start"]');
		}
		await Promise.all([playing(A), playing(B)]);
		await Promise.all([box(A.page), box(B.page)]);
		await until(async () => { const [x, y] = [await state(A), await state(B)]; return x && y && (x.can || y.can); }, 40000, 300);

		// a face for the others
		await click(A, '[data-rx]');
		await sleep(350);
		await pic(A, `rx-${np}`);
		await click(A, '[data-rx-k="wow"]');
		const slot = np === 2 ? 1 : ((await state(A)).seat - (await state(B)).seat + np) % np;
		R.ok(await until(() => B.page.$(`.ps-seat[data-seat="${slot}"] .rx-say .rx-wow`), 7000, 80), 'a reaction shows beside the right picture', `place ${slot}`);
		await pic(B, `rxseen-${np}`);

		let both = 0;
		let leak = 0;
		let plays = 0;
		let back = null;
		let shown = 0;
		const end = Date.now() + 420000;
		while (Date.now() < end && !((await result(A)) && (await result(B)))) {
			const st = [await state(A), await state(B)];
			if (st[0] && st[1]) {
				if (st[0].can && st[1].can) both++;
				if (st[0].hand === st[1].hand && st[0].deal === st[1].deal && st[0].me.some((c) => st[1].me.includes(c))) leak++;
			}
			for (const p of [A, B]) {
				if (await result(p)) continue;
				const x = await state(p);
				if (x && x.can) { await sleep(260); await look(p); }
				const did = await p.page.evaluate(() => psAuto());
				if (did === 'count') shown++;
				if (did === 'play' && ++plays === 6) await Promise.all([pic(A, `online-${np}`), pic(B, `online-${np}`)]);
			}
			if (plays >= 5 && back === null) {
				await until(async () => { const [x, y] = [await state(A), await state(B)]; return same(x, y) && !x.busy && !y.busy && (x.can || y.can || x.tray || y.tray); }, 30000, 300);
				const was = await state(B);
				await B.page.reload({ waitUntil: 'domcontentloaded' });
				await B.page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
				await sleep(1200);
				await click(B, '[data-overlay]:not([hidden]) [data-act="play"]', 2500).catch(() => {});
				const now = await until(async () => { const s = await state(B).catch(() => null); return s && s.me.length && s; }, 12000);
				back = !!now && now.hand === was.hand && now.me.join() === was.me.join();
				R.ok(back, 'a refresh brings back to the same hand', JSON.stringify([was.me, now && now.me]));
				await box(B.page);
			}
			await sleep(200);
		}
		await sleep(600);
		const [ra, rb] = [await result(A), await result(B)];
		const won = [ra, rb].map((x) => /برد(ی|ید)!/.test(x));
		R.ok(ra && rb && (np === 2 ? won[0] !== won[1] : np === 4 ? won[0] === won[1] : !(won[0] && won[1])), 'a match to the end', `${ra.slice(0, 90)} | ${rb.slice(0, 90)}`);
		R.ok(!both && !leak && shown >= 2, 'one turn at a time, different hands, both counted', `${both} / ${leak} / ${shown}`);
		R.ok(!bad.size, 'nothing touches', [...bad].slice(0, 10).join(' | '));
		const raw = all.flatMap((p) => p.replies).filter((t) => { if (/"hands"/.test(t)) return true; const m = /"state":\{.*?"res":(null|\{)/.exec(t); return !!m && /"won"|"pile":\[/.test(m[0]); }).length;
		R.ok(!raw && A.replies.length > 10, `no hidden cards in ${all.flatMap((p) => p.replies).length} replies`, raw);
		await Promise.all([pic(A, `netend-${np}`), pic(B, `netend-${np}`)]);
		await click(A, AGAIN);
		if (np === 2) { await sleep(1500); await click(B, AGAIN); }
		else { await A.page.waitForSelector('[data-tb="start"]:not([disabled])', { timeout: 12000 }); await click(A, '[data-tb="start"]'); }
		const re = await until(async () => { const l = [await state(A), await state(B)]; return l.every((s) => s && s.m === 2 && s.me.length === 4) && l; }, 25000, 400);
		R.ok(!!re, 'rematch: a fresh hand for both');
		if (np > 2) {
			// nobody touches anything: the time plays for the one who is on, and says so
			await until(async () => (await state(A)).can || (await state(B)).can, 40000, 300);
			const who = (await state(A)).can ? A : B;
			const n = (await state(who)).n;
			const late = await until(() => who.page.$('.ps-mine.is-late'), 45000, 300);
			await pic(who, `late-${np}`);
			const gone = await until(async () => (await state(who)).n > n, 16000, 300);
			const told = await until(() => who.page.evaluate(() => document.body.innerText.includes('وقتت تمام شد')), 5000);
			R.ok(!!late && gone && told, 'the time runs out: a warning, then a card is played for me', JSON.stringify([!!late, gone, told]));
		}
		for (const p of all) R.ok(!p.errors.length, `no page errors (${p.nick})`, p.errors.slice(0, 2).join(' | '));
	} catch (e) {
		R.ok(false, 'stopped', e.message);
		for (const p of all) await pic(p, `stop-${np}`).catch(() => {});
	}
	for (const p of all) await p.page.goto('about:blank').catch(() => {});
	R.note(clean());
}

(async () => {
	const b = await T.launch();
	const num = Number(args.find((x) => /^[234]$/.test(x)) || 2);
	const names = args.filter((x) => size(x));
	const run = { bot: () => bot(b, names[0], num, ...args), extra: () => extra(b, names[0], num), online: () => online(b, names[0], names[1], num) }[part];
	await run().catch((e) => R.ok(false, 'stopped', e.stack.split('\n').slice(0, 3).join(' ')));
	if (part === 'bot') R.note(wp(`global $wpdb; $g = get_page_by_path("pasur", OBJECT, "game"); echo "cleaned: " . $wpdb->query("DELETE FROM " . kmpr_games_table() . " WHERE game_id = {$g->ID} AND player_id = '11111111-2222-4333-8444-555555555555'") . " scores";`).trim()); // the player of _lib.js
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
})();
