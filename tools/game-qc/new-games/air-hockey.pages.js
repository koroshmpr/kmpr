/** The parts of air-hockey.test.js that need browsers (see there). */
const path = require('path');

module.exports = ({ T, R, ID, NICK, sleep }) => {
	const [LO, HI] = (process.env.QC_LAG || '150-400').split('-').map(Number);
	const at = (name, or) => T.SIZES.find((s) => s[0] === (name || or));
	const all = [];
	let dev = null;
	/**
	 * QC_WIRE=node: the packets go through this process instead of the local PHP (rooms, goals and leaving still do not). For a busy
	 * machine, where four people keep both PHP workers waiting for seconds. Answers like kmpr_ah_wire().
	 */
	const wires = {}, NODE = process.env.QC_WIRE === 'node';
	const relay = (code, seat, v, b) => {
		const W = (wires[code] ||= { v: 0, s: {} }), mine = (W.s[seat] ||= { n: 0, d: '', gn: 0, g: null });
		W.v = Math.max(W.v, v || 0);
		if (b.p && b.n > mine.n) { mine.n = b.n; mine.d = JSON.stringify(b.p); }
		if (b.g) { mine.g = b.g; mine.gn++; }
		return { ok: true, v: W.v, r: Object.entries(W.s).filter(([s]) => Number(s) !== seat || b.own).map(([s, x]) => { const [n, gn] = (b.k || {})[s] || [0, 0]; return [Number(s), x.n, x.n > n ? x.d : '', x.gn, x.gn > gn && x.g ? x.g[seat] || null : null]; }).filter((r) => r[2] || r[4]) };
	};
	/** A person in a browser of their own. `lag`: every request of the game takes that much longer, half on the way there, half on the way back. */
	async function person(b, i, size, { lag = [LO, HI], rtc = false } = {}) {
		const box = await b.createBrowserContext();
		// Chrome names all its networks only with this permission; without it two browsers on one machine do not meet when a VPN is on
		if (rtc) await box.overridePermissions(new URL(T.BASE).origin, ['camera', 'microphone']);
		const page = await box.newPage(), [name, w, h, touch] = size, p = { page, name, w, h, touch, i, nick: NICK[i], errors: [] };
		all.push(p);
		page.on('pageerror', (e) => p.errors.push(String(e.stack || e.message).slice(0, 500)));
		page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && p.errors.push(m.text()));
		page.on('dialog', (d) => d.accept().catch(() => {}));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		if (NODE) await page.exposeFunction('qcWire', relay);
		await page.evaluateOnNewDocument((id, nickname, hue, lag, rtc) => {
			if (!/^http/.test(location.href)) return;
			localStorage.setItem('kmpr_sup_ask', String(Date.now() + 9e8)); // no coffee window in the pictures
			if (!localStorage.getItem('kmpr_arcade_v1')) localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'fox', hue } }));
			if (!rtc) delete window.RTCPeerConnection;
			else {
				const say = RTCDataChannel.prototype.send; // a data channel over the internet is not instant either
				RTCDataChannel.prototype.send = function (x) { setTimeout(() => this.readyState === 'open' && say.call(this, x), rtc[0] + Math.random() * (rtc[1] - rtc[0])); };
			}
			const real = window.fetch, half = () => new Promise((ok) => setTimeout(ok, (window.qcLag[0] + Math.random() * (window.qcLag[1] - window.qcLag[0])) / 2));
			window.qcLag = lag;
			window.qcCut = false;
			window.fetch = async (u, o) => {
				if (!/kmpr\/v1\/games\/(rooms|air-hockey)/.test(String(u.url || u))) return real(u, o);
				if (window.qcCut) { await half(); throw new TypeError('cut'); }
				const from = performance.now();
				await half();
				const sent = performance.now(), wire = window.qcWire && String(u).match(/air-hockey\/(\w{6})\/wire/);
				let r;
				if (wire && window.qcSeat !== undefined) r = new Response(JSON.stringify(await window.qcWire(wire[1], window.qcSeat, window.qcV, JSON.parse(o.body))), { status: 200, headers: { 'Content-Type': 'application/json' } });
				else {
					r = await real(u, o);
					if (window.qcWire) r.clone().json().then((j) => { if (Number.isInteger(j.seat)) window.qcSeat = j.seat; if (j.v) window.qcV = Math.max(window.qcV || 0, j.v); }, () => {});
				}
				if (/\/wire/.test(String(u))) (window.qcServer ||= []).push(performance.now() - sent);
				await half();
				if (/\/wire/.test(String(u))) (window.qcTook ||= []).push(performance.now() - from);
				if (window.qcCut) throw new TypeError('cut');
				return r;
			};
		}, ID[i], NICK[i], [30, 200, 100, 280][i], lag, rtc);
		if (process.env.QC_DEV) { const D = require('../dev-build'); await D.attach(page, (dev ||= await D.build(process.env.QC_DEV))); }
		return p;
	}
	async function go(p, url) {
		await p.page.goto(T.BASE + url, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
		await sleep(500);
		await p.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
	}
	const click = (p, sel) => p.page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && !x.disabled); if (e) e.click(); return !!e; }, sel);
	const until = async (p, sel, ms = 20000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) if (await click(p, sel)) return; throw new Error(`${p.nick}: missing ${sel}`); };
	/** Asks again and again: one long waitForFunction ends after a minute (protocolTimeout of _lib.js). */
	const wait = async (p, f, ms = 20000, ...a) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(120)) if (await p.page.evaluate(f, ...a).catch(() => false)) return true; return false; };
	const D = (p, expr) => p.page.evaluate(`(() => { const d = document.querySelector('[data-stage]').kmprDebug, s = d && d.state; return (${expr}); })()`);
	const on = (p, ms = 20000) => wait(p, () => { const d = document.querySelector('[data-stage]').kmprDebug; return !!(d && d.state && d.state.kind === 'online' && !d.state.done && document.querySelector('[data-layer]').hidden); }, ms);
	const layer = (p) => p.page.evaluate(() => (document.querySelector('[data-layer]:not([hidden])')?.innerText || '').replace(/\s+/g, ' ').slice(0, 220));
	/** A hand that plays with the mouse or a finger as a person does: where the robot of the game would go, told through pointer events. */
	const brain = require(path.resolve(__dirname, '../../../themes/kmpr/node_modules/esbuild')).buildSync({ stdin: { contents: "export * from './bot.js';", resolveDir: path.resolve(__dirname, '../../../themes/kmpr/javascript/games/engines/air-hockey') }, bundle: true, format: 'iife', globalName: 'qcBot', write: false }).outputFiles[0].text;
	const LAZY = { v: 90, hit: 240, lag: 0.7, err: 110, cool: 1.6, home: 58, bank: 0 }; // so that a match has an end
	const AWAY = { v: 262, hit: 440, lag: 0.23, err: 34, cool: 0.3, home: 65, bank: 0, away: true }; // … and with its goal left open
	const hand = async (p, level = 'hard') => {
		await p.page.evaluate(`${brain}; window.qcBot = qcBot;`);
		await p.page.evaluate((level) => {
			clearInterval(window.qcHand);
			const touch = navigator.maxTouchPoints > 0, mind = qcBot.newMind();
			let down = false, was = performance.now();
			window.qcHand = setInterval(() => {
				const cv = document.querySelector('[data-stage] canvas'), d = document.querySelector('[data-stage]').kmprDebug, s = d && d.state, now = performance.now(), dt = Math.min(0.05, (now - was) / 1000);
				was = now;
				if (!s || !s.m || s.done || s.paused) return void (down = false);
				const m = s.m[s.me ?? 0], q = d.match.shown(), S = s.S, x = { ...m };
				qcBot.think(x, mind, { x: q.x, y: q.y, vx: S.p.vx, vy: S.p.vy }, { level, dt, low: true, mine: S.z === m.seat, held: S.hold > 0 || S.phase !== 'play', goal: S.g.goal, rnd: Math.random, foe: S.m[m.seat ^ 1].x });
				if (level.away && !S.hold && S.p.y > 330) { x.tx = m.box.x0 > 100 ? m.box.x1 - 26 : m.box.x0 + 26; x.ty = 490; }
				const c = d.at(x.tx, x.ty + (touch ? 26 : 0)), o = { bubbles: true, clientX: c.x, clientY: c.y, pointerId: 7, pointerType: touch ? 'touch' : 'mouse' };
				if (touch && !down) { down = true; cv.dispatchEvent(new PointerEvent('pointerdown', o)); }
				cv.dispatchEvent(new PointerEvent('pointermove', o));
			}, 16);
		}, level);
	};
	const med = (l, q = 0.5) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0; };
	const numbers = async (p) => {
		const o = await D(p, '({ corr: d.match.S.stats.corr, awaits: d.match.S.stats.awaits, roll: d.match.S.stats.rollback, jumps: d.match.S.stats.jumps, costs: d.costs, took: window.qcTook || [], server: window.qcServer || [], wire: d.net.wire && d.net.wire.stats, score: s.score, goals: s.S.goals })');
		return { ...o, text: `corrections 50/90/99 %: ${[0.5, 0.9, 0.99].map((q) => med(o.corr, q).toFixed(0)).join('/')} of 520 (${o.corr.length}), the puck waited ${med(o.awaits).toFixed(2)}/${med(o.awaits, 0.9).toFixed(2)} s, claims ${o.roll}, jumps ${o.jumps}, work per picture 50/99 % ${med(o.costs).toFixed(2)}/${med(o.costs, 0.99).toFixed(2)} ms, a request takes 50/90 % ${med(o.took).toFixed(0)}/${med(o.took, 0.9).toFixed(0)} ms (${med(o.server).toFixed(0)}/${med(o.server, 0.9).toFixed(0)} of it this machine), requests a minute ${o.wire ? o.wire.minute : '-'}, channels ${o.wire ? o.wire.channels : '-'}` };
	};
	/** Pictures a second while the match runs, and the longest gap. */
	const watch = (p) => p.page.evaluate(() => { const g = (window.qcGaps = []); let l = 0; const f = (t) => { if (l) g.push(t - l); l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
	const fps = async (p) => { const g = await p.page.evaluate(() => window.qcGaps || []); return `${(1000 / med(g)).toFixed(0)} pictures a second, 99 % within ${med(g, 0.99).toFixed(0)} ms`; };
	const calm = () => all.forEach((p) => R.ok(!p.errors.length, `no page errors (${p.nick}, ${p.name})`, p.errors.slice(0, 2).join(' | ')));
	const shot = (p, l) => p.page.screenshot({ path: path.join(T.OUT, `air-hockey-${p.name}-${l}.png`) });
	const shut = async (b) => { await Promise.all(all.splice(0).map((p) => p.page.goto('about:blank').catch(() => {}))); await b.close().catch(() => {}); };
	/** Two friends: a room by invitation, the second one comes through the link. */
	async function pair(b, sizes, opt) {
		const A = await person(b, 0, sizes[0], opt), B = await person(b, 1, sizes[1], opt);
		await go(A, '/games/air-hockey/');
		await until(A, '[data-act="play"]');
		await until(A, '[data-mx-variant="two"]');
		await until(A, '[data-mx-card="online"]');
		await until(A, `[data-opt="target"][data-val="${opt.to || 3}"]`);
		await until(A, '[data-mx="create"]');
		await A.page.waitForSelector('[data-mx="copy"]', { timeout: 20000 });
		const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url);
		R.ok(!ID.some((x) => link.includes(x)), 'the invitation holds no secret id', link.replace(T.BASE, ''));
		await go(B, link.replace(/^https?:\/\/[^/]+/, ''));
		R.ok((await on(A, 40000)) && (await on(B, 40000)), 'the link starts the match for both');
		return [A, B];
	}

	async function two(size) {
		const b = await T.launch();
		try {
			const [A, B] = await pair(b, [at(size, 'p390'), at('', 'd1280')], { to: 3 });
			await Promise.all([hand(A), hand(B, 'easy'), watch(A), watch(B)]);
			await sleep(2500);
			await Promise.all([shot(A, 'two-a'), shot(B, 'two-b')]);
			await sleep(16000);
			const [a, c] = [await numbers(A), await numbers(B)];
			R.note(`${LO}–${HI} ms more per request · ${A.name}: ${a.text}`);
			R.note(`${B.name}: ${c.text}`);
			R.note(`${await fps(A)} · ${await fps(B)}`);
			R.ok(a.corr.length + c.corr.length > 6 && a.wire.minute < 200 && c.wire.minute < 200, 'both hit the puck; requests stay in bounds', `${a.corr.length + c.corr.length} hits, ${a.wire.minute}/${c.wire.minute}`);
			// the line is cut for two seconds
			await A.page.evaluate(() => { window.qcCut = true; setTimeout(() => (window.qcCut = false), 2000); });
			await sleep(4500);
			R.ok((await on(A, 3000)) || (await layer(A)), 'two seconds without a line: the match goes on');
			// a page is opened again in the middle
			if (!(await layer(A)) && !(await layer(B))) {
				const before = await D(B, 's.score');
				await A.page.reload({ waitUntil: 'domcontentloaded' });
				await sleep(800);
				await click(A, '[data-act="play"]');
				const back = await on(A, 15000);
				await hand(A);
				const mine = back ? await D(A, 's.score') : [];
				R.ok(back && mine[0] >= before[1] && mine[1] >= before[0], 'opened again: the same match, the same score', `${mine} / ${before}`);
			} else R.note('the match was over before the reload could be tried');
			await hand(B, AWAY);
			const done = (p) => wait(p, () => !!document.querySelector('[data-layer]:not([hidden]) [data-mx="rematch"]'), 240000);
			R.ok((await Promise.all([done(A), done(B)])).every(Boolean), 'the match ends on both pages', `${await layer(A)} | ${await layer(B)}`);
			const [x, y] = [await D(A, 's.score'), await D(B, 's.score')];
			R.ok(x[0] === y[1] && x[1] === y[0] && Math.max(...x) === 3, 'the same result on both', `${x} | ${y}`);
			await Promise.all([shot(A, 'two-end-a'), shot(B, 'two-end-b')]);
			await click(A, '[data-mx="rematch"]');
			await sleep(1500);
			await click(B, '[data-mx="rematch"]');
			R.ok((await on(A)) && (await on(B)) && (await D(A, 's.score.join()')) === '0,0', 'rematch: a new match from 0–0');
			await sleep(3500);
			// a hidden page
			await A.page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); setTimeout(() => (window.qcCut = true), 900); });
			const said = await wait(B, () => /رفت بیرون|منتظر/.test(document.querySelector('[data-stage]').kmprDebug.net.note || ''), 9000);
			R.ok(said, 'the other one reads who is away', await D(B, 'd.net.note'));
			await shot(B, 'two-away');
			await A.page.evaluate(() => { delete document.hidden; window.qcCut = false; document.dispatchEvent(new Event('visibilitychange')); });
			await sleep(3000);
			R.ok((await on(A)) && (await on(B)), 'back again: it goes on');
			await A.page.goto('about:blank');
			R.ok(await wait(B, () => !!(document.querySelector('[data-layer]:not([hidden])')?.innerText || '').trim(), 45000), 'one goes away for good: the other wins', await layer(B));
			calm();
		} catch (e) { R.ok(false, 'stopped', e.stack.slice(0, 400)); for (const p of all) await shot(p, 'two-stop').catch(() => {}); calm(); }
		await shut(b);
	}

	async function direct(size) {
		const b = await T.launch();
		try {
			const [A, B] = await pair(b, [at(size, 'p390'), at('', 'd1280')], { to: 7, rtc: [40, 70] });
			await Promise.all([hand(A), hand(B, LAZY)]);
			const open = await Promise.all([A, B].map((p) => wait(p, () => { const w = document.querySelector('[data-stage]').kmprDebug.net.wire; return !!w && w.direct; }, 25000)));
			R.ok(open.every(Boolean), 'the data channel opens');
			const n0 = await D(A, 'd.net.wire.stats.requests'), t0 = Date.now();
			await D(A, '(d.match.S.stats.corr.length = d.match.S.stats.awaits.length = 0)');
			await sleep(12000);
			const n1 = await D(A, 'd.net.wire.stats.requests'), rate = ((n1 - n0) * 60000) / (Date.now() - t0), a = await numbers(A);
			R.note(`direct: ${a.text}`);
			R.ok(rate < 45, 'with a channel the server is hardly asked', `${rate.toFixed(0)} requests a minute`);
			await Promise.all([A, B].map((p) => D(p, 'd.net.wire.cut()')));
			await sleep(3000);
			const m0 = await D(A, 'd.net.wire.stats.requests');
			await sleep(4000);
			const m1 = await D(A, 'd.net.wire.stats.requests');
			R.ok(m1 - m0 > 5 && !(await D(A, 'd.net.wire.direct')), 'the channel breaks: the server takes over', `${(m1 - m0) * 15} requests a minute`);
			const [x, y] = [await D(A, 's.score'), await D(B, 's.score')];
			R.ok(Math.abs(x[0] - y[1]) + Math.abs(x[1] - y[0]) <= 1, 'the score is the same', `${x} | ${y}`);
			calm();
		} catch (e) { R.ok(false, 'stopped', e.stack.slice(0, 400)); for (const p of all) await shot(p, 'direct-stop').catch(() => {}); calm(); }
		await shut(b);
	}
	async function four(size) {
		const b = await T.launch();
		try {
			const P = [];
			for (const [i, sz] of [[0, size || 'p390'], [1, 'd1280'], [2, 'l844'], [3, 't768']]) P.push(await person(b, i, at(sz), { lag: [LO, HI] }));
			const [A, B, C, E] = P;
			await go(A, '/games/air-hockey/');
			await until(A, '[data-act="play"]');
			await until(A, '[data-mx-variant="four"]');
			await until(A, '[data-mx-card="online"]');
			await until(A, '[data-mx="create"]');
			await A.page.waitForSelector('[data-mx="copy"]', { timeout: 20000 });
			const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url);
			R.ok(!ID.some((x) => link.includes(x)), 'the invitation holds no secret id', link.replace(T.BASE, ''));
			await shot(A, 'four-alone');
			for (const p of [B, C, E]) { await go(p, link.replace(/^https?:\/\/[^/]+/, '')); await sleep(1500); }
			await Promise.all(P.map((p) => wait(p, (l) => l.every((n) => (document.querySelector('[data-layer]')?.innerText || '').includes(n)), 25000, NICK)));
			const names = await Promise.all(P.map((p) => layer(p)));
			R.ok(names.every((t) => NICK.every((n) => t.includes(n))), 'all four see all four in the lobby', names[1]);
			R.ok((await T.layout(A)).filter((x) => !/outside stage/.test(x)).length === 0, 'lobby on the phone', (await T.layout(A)).join());
			await Promise.all([shot(A, 'four-lobby'), shot(B, 'four-lobby')]);
			await until(A, '[data-tb="target"][data-t="3"]');
			await until(A, '[data-tb="start"]'); // at once, while the other tap is still on its way
			R.ok((await Promise.all(P.map((p) => on(p)))).every(Boolean), 'the match starts on all four pages');
			const seats = await Promise.all(P.map((p) => D(p, '({ me: s.me, flip: s.flip, names: s.names })')));
			R.ok(new Set(seats.map((x) => x.me)).size === 4 && seats.every((x) => x.names.join() === seats[0].names.join()) && seats.every((x, i) => x.names[x.me] === NICK[i]), 'four seats, everybody on their own', JSON.stringify(seats[0].names));
			await Promise.all(P.map((p, i) => hand(p)));
			await watch(A);
			await sleep(9000);
			await Promise.all(P.map((p) => shot(p, 'four-play')));
			await sleep(12000);
			for (const p of P) R.note(`${LO}–${HI} ms, ${p.name}: ${(await numbers(p)).text}`);
			R.note(await fps(A));
			// the last one closes the page
			const gone = seats[3].me, run = await D(A, 's.S.e');
			await E.page.goto('about:blank');
			const took = await wait(A, (g, e) => { const d = document.querySelector('[data-stage]').kmprDebug; return !d.state || (d.match.S.e > e && /ربات/.test(d.state.names[g])); }, 30000, gone, run);
			R.ok(took, 'somebody leaves: a robot takes the mallet', await D(A, 's && s.names.join()'));
			await shot(A, 'four-robot');
			await go(E, link.replace(/^https?:\/\/[^/]+/, ''));
			await click(E, '[data-act="play"]');
			const home = await on(E, 30000), known = await wait(A, (g, n) => document.querySelector('[data-stage]').kmprDebug.state?.names[g] === n, 20000, gone, NICK[3]);
			R.ok(home && known, 'back again: their own mallet, the same score', `${await D(E, 's && s.S.score.join()')} | ${await D(A, 's && s.S.score.join()')}`);
			await hand(E);
			await Promise.all(P.filter((p, i) => !(seats[i].me % 2)).map((p) => hand(p, AWAY)));
			const end = (p) => wait(p, () => !!document.querySelector('[data-layer]:not([hidden]) [data-tb="again"]'), 260000);
			R.ok((await Promise.all([A, B, C].map(end))).every(Boolean), 'the match ends on the three pages', `${await layer(A)} | ${await layer(B)}`);
			const sc = await Promise.all([A, B, C].map((p) => D(p, '[...d.match.S.score].join()')));
			R.ok(new Set(sc).size === 1 && sc[0].includes('3'), 'the same result on all', sc.join(' | '));
			await Promise.all([shot(A, 'four-end'), shot(B, 'four-end')]);
			const round = await D(A, 'd.match.S.e');
			await click(A, '[data-tb="again"]');
			await sleep(2500);
			R.note(`after «again»: ${await layer(A)} | ${await layer(B)}`);
			await click(B, '[data-tb="again"]'); await click(C, '[data-tb="again"]');
			if (await wait(A, () => !!document.querySelector('[data-layer]:not([hidden]) [data-tb="start"]:not([disabled])'), 6000)) await click(A, '[data-tb="start"]');
			R.ok((await on(A)) && (await on(B)) && (await D(A, 's.score.join()')) === '0,0', 'the next match at the same table');
			R.ok((await D(A, 's.S.e')) > round, 'with a new round number');
			calm();
		} catch (e) { R.ok(false, 'stopped', e.stack.slice(0, 400)); for (const p of all) await shot(p, 'four-stop').catch(() => {}); calm(); }
		await shut(b);
	}

	/** Alone: robots 1–1 and 2–2, pause, a reload in the middle, the result; four hands on a wide screen. */
	async function solo(size) {
		const V = process.env.QC_V || 'four', four = V === 'four'; // QC_V=two: one against one
		const b = await T.launch(), sz = at(size, 'p390');
		try {
			const A = await person(b, 0, sz, { lag: [0, 0] }), start = async (v, card) => { await until(A, `[data-mx-variant="${v}"]`); await until(A, `[data-mx-card="${card}"]`); };
			await go(A, '/games/air-hockey/');
			await until(A, '[data-act="play"]');
			await A.page.waitForSelector('[data-mx-variant="league"]', { timeout: 10000 });
			R.ok(!(await T.layout(A)).length, 'the first question fits', (await T.layout(A)).join());
			await shot(A, 'solo-start');
			await start(V, 'ai');
			await until(A, '[data-mx-level="easy"]');
			await until(A, '[data-opt="target"][data-val="3"]');
			await until(A, '[data-mx="ai"]');
			R.ok(await wait(A, () => document.querySelector('[data-stage]').kmprDebug.state?.phase === 'play'), `${V}: a match with robots`);
			R.ok((await D(A, 's.m.length')) === (four ? 4 : 2) && (await D(A, 's.S.g.goal')) === (four ? 148 : 108), 'mallets and goal');
			await hand(A);
			await watch(A);
			await sleep(6000);
			await shot(A, 'solo-four');
			R.ok((await D(A, 's.m[0].x')) > 0 && !(await T.layout(A)).length, 'layout while playing', (await T.layout(A)).join());
			await A.page.evaluate(() => window.dispatchEvent(new Event('blur')));
			await sleep(300);
			const p1 = await D(A, '[s.paused, s.puck.x, s.puck.y].join()');
			await sleep(500);
			R.ok(/^true/.test(p1) && p1 === (await D(A, '[s.paused, s.puck.x, s.puck.y].join()')), 'leaving the window pauses it');
			await D(A, 'd.resume()');
			R.ok(await wait(A, () => { const s = document.querySelector('[data-stage]').kmprDebug.state; return s.score[0] + s.score[1] > 0; }, 90000), 'a goal', String(await D(A, 's.score')));
			await sleep(400);
			await shot(A, 'solo-goal');
			const before = await D(A, 's.score.join()');
			await sleep(800);
			await A.page.reload({ waitUntil: 'domcontentloaded' });
			await sleep(1500);
			await click(A, '[data-act="play"], [data-act="resume"], [data-mx="continue"]');
			R.ok(await wait(A, (f) => { const x = document.querySelector('[data-stage]').kmprDebug?.state; return !!x && x.four === f; }, 9000, four), 'a reload brings the match back');
			R.ok((await D(A, 's.score.join()')) === before, 'with its score', `${before} / ${await D(A, 's.score.join()')}`);
			await D(A, 'd.resume()');
			await D(A, '(s.S.score[0] = 2, s.S.score[1] = 1, s.m.filter((m) => m.seat % 2).forEach((m) => (m.level = { v: 20, hit: 60, lag: 1, err: 90, cool: 3, home: 58, bank: 0 })), 1)');
			await hand(A);
			const over = await wait(A, () => { const o = document.querySelector('[data-overlay]:not([hidden]), [data-layer]:not([hidden])'); return o && /برد|باخت/.test(o.innerText) && !/چطور بازی/.test(o.innerText); }, 100000);
			R.ok(over, 'the match has an end', await A.page.evaluate(() => (document.querySelector('[data-overlay]:not([hidden]), [data-layer]:not([hidden])')?.innerText || '').replace(/\s+/g, ' ').slice(0, 160)));
			await shot(A, 'solo-end');
			const cost = await D(A, 'd.costs');
			R.note(`${await fps(A)}, work per picture 50/99 %: ${med(cost).toFixed(2)}/${med(cost, 0.99).toFixed(2)} ms`);
			if (Math.min(sz[1], sz[2]) >= 600 && sz[3]) {
				await go(A, '/games/air-hockey/?qc=1');
				await A.page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kmpr_snap')).forEach((k) => localStorage.removeItem(k)));
				await go(A, '/games/air-hockey/');
				await until(A, '[data-act="play"]');
				await start('four', 'local');
				await until(A, '[data-mx="local"]');
				await wait(A, () => document.querySelector('[data-stage]').kmprDebug.state?.kind === 'local');
				await sleep(2200);
				const moved = await A.page.evaluate(async () => {
					const d = document.querySelector('[data-stage]').kmprDebug, cv = document.querySelector('[data-stage] canvas'), to = [[60, 420], [60, 110], [240, 400], [240, 130]], fire = (t, i, x, y) => { const c = d.at(x, y); cv.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: 'touch', pointerId: 20 + i, clientX: c.x, clientY: c.y })); };
					const seat = to.map(([x, y]) => d.match.seatAt(x, y));
					to.forEach(([x, y], i) => { fire('pointerdown', i, x, y); fire('pointermove', i, x + 5, y); });
					await new Promise((r) => setTimeout(r, 700));
					return seat.map((s, i) => [s, Math.round(Math.hypot(d.state.m[s].x - to[i][0] - 5, Math.abs(d.state.m[s].y - to[i][1]) - 26))]);
				});
				R.ok(new Set(moved.map((x) => x[0])).size === 4 && moved.every((x) => x[1] < 12), 'four fingers move four mallets at the same time', JSON.stringify(moved));
				await shot(A, 'solo-hands');
			}
			calm();
		} catch (e) { R.ok(false, 'stopped', e.stack.slice(0, 400)); for (const p of all) await shot(p, 'solo-stop').catch(() => {}); calm(); }
		await shut(b);
	}

	/** The league in the page: a match, a reload in the middle of it, the table, the cup, a new look that is worn afterwards. */
	async function cups(size) {
		const b = await T.launch(), sz = at(size, 'p390');
		try {
			const A = await person(b, 0, sz, { lag: [0, 0] }), page = (t) => wait(A, (t) => { const e = document.querySelector('.ahl:not([hidden])'); return !!e && e.innerText.includes(t); }, 60000, t);
			const small = async (l) => { const x = (await T.layout(A, '.ahl')).filter((y) => !/outside stage/.test(y)); R.ok(!x.length, `layout: ${l}`, x.join()); await shot(A, `cups-${l}`); };
			await go(A, '/games/air-hockey/');
			await until(A, '[data-act="play"]');
			await until(A, '[data-mx-variant="league"]');
			R.ok(await page('لیگ کوچه'), 'one tap opens the first league');
			await small('home');
			R.ok(await A.page.evaluate(() => [...document.querySelectorAll('.ahl-cups button')].slice(1).every((x) => x.disabled)), 'the later leagues are closed');
			const win = async () => {
				await until(A, '[data-ahl="go"]');
				await wait(A, () => document.querySelector('[data-stage]').kmprDebug.state?.kind === 'league');
				await D(A, '(s.m[1].level = { v: 10, hit: 40, lag: 1, err: 90, cool: 5, home: 58, bank: 0 }, 1)');
				await hand(A);
				await D(A, '(s.S.score[0] = s.to - 1, 1)');
			};
			await win();
			await sleep(2500);
			await small('match');
			await A.page.reload({ waitUntil: 'domcontentloaded' });
			await sleep(1500);
			await click(A, '[data-act="play"], [data-act="resume"], [data-mx="continue"]');
			R.ok(await wait(A, () => document.querySelector('[data-stage]').kmprDebug?.state?.kind === 'league', 9000), 'a reload in the middle: the same match goes on', JSON.stringify(await D(A, 's && [s.league, s.rival, s.score]')));
			R.ok((await D(A, 's && s.score[0]')) === 2, 'with its score');
			await D(A, '(d.resume(), s.m[1].level = { v: 10, hit: 40, lag: 1, err: 90, cool: 5, home: 58, bank: 0 }, 1)');
			await hand(A);
			for (let i = 0; i < 5; i++) {
				if (i) await win();
				R.ok(await page(i < 4 ? 'حریف بعدی' : 'قهرمان') || (await page('غول آخر')), `match ${i + 1} won`, await A.page.evaluate(() => document.querySelector('.ahl-title')?.innerText));
				if (!i) await small('after');
			}
			await sleep(3200);
			await small('cup');
			R.ok(await A.page.evaluate(() => JSON.parse(localStorage.kmpr_ah_league).max === 1), 'the cup is saved');
			await until(A, '[data-ahl="wear"][data-k="m"]');
			await until(A, '[data-ahl="case"]');
			await sleep(300);
			await small('case');
			await A.page.evaluate(() => document.querySelector('.ahl-item.is-locked').click());
			R.ok((await A.page.evaluate(() => JSON.parse(localStorage.kmpr_ah_league).pick.m)) === 2, 'the new look is worn; a closed one cannot be chosen');
			await until(A, '[data-ahl="home"]');
			R.ok(await page('لیگ محله'), 'the next league is open');
			calm();
		} catch (e) { R.ok(false, 'stopped', e.stack.slice(0, 400)); for (const p of all) await shot(p, 'cups-stop').catch(() => {}); calm(); }
		await shut(b);
	}

	/** Only numbers: two people for `size` seconds (QC_LAG=150-400, QC_RTC=40-70: with a data channel). */
	async function line(size) {
		const b = await T.launch();
		try {
			const [A, B] = await pair(b, [at('p390'), at('d1280')], { to: 10, rtc: process.env.QC_RTC ? process.env.QC_RTC.split('-').map(Number) : false });
			const urls = {};
			A.page.on('request', (r) => { const k = r.url().replace(T.BASE, '').replace(/\?.*/, '').replace(/[A-Z0-9]{6}/, 'CODE'); urls[k] = (urls[k] || 0) + 1; });
			await Promise.all([hand(A, 'hard'), hand(B, 'hard'), watch(A), watch(B)]);
			await sleep((Number(size) || 40) * 1000);
			for (const p of [A, B]) { const n = await numbers(p); R.note(`${LO}–${HI} ms, ${p.name}: ${n.text}`); R.note(`${n.score} goals, ${await fps(p)}`); }
			R.note(JSON.stringify(urls));
			calm();
		} catch (e) { R.ok(false, 'stopped', e.stack.slice(0, 400)); }
		await shut(b);
	}
	return { two, direct, four, solo, cups, line };
};
