/**
 * «بدلکار» (engine cut-scene): the real page, real drags and presses.
 *   QC_DEV=cut-scene node badal.test.js [p390 d1280 …]    BASE=https://kmpr.ir tests live
 * Pictures of every step → out/badal-*.png
 */
const Q = require('./_lib');
const want = process.argv.slice(2).filter((a) => !a.startsWith('-')), flag = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
// --part=main (menu, first films, leaps) or --part=acts (the famous sequences); --films=line,lift: only these. --part=lazy: the files of the films are missing or slow. The parts do not depend on each other: run them side by side.
const only = flag('part'), films = flag('films').split(',').filter(Boolean), FILMS = [[1, 'line'], [2, 'lift'], [3, 'dance'], [4, 'trench'], [5, 'lemon'], [6, 'kitchen'], [7, 'poles'], [8, 'glide'], [9, 'feast'], [10, 'ship'], [11, 'hedge'], [12, 'diner'], [13, 'boom'], [14, 'epic'], [15, 'rain'], [16, 'again'], [17, 'trike'], [18, 'crows'], [19, 'sand'], [20, 'hallway'], [21, 'mirror']];
const E = Q.engine, BOTS = require('./badal.bots.js');
(async () => {
	const b = await Q.launch(), R = Q.reporter('badal'), ok = (label, cond, extra) => R.ok(cond, label, extra);
	const one = async (size) => {
		const c = await Q.open(b, 'cut-scene', size), { page } = c, n = size[0], shot = (l) => Q.shot(c, 'badal', l);
		const mode = (m, ms = 8000) => page.waitForFunction((m) => document.querySelector('[data-stage]').kmprDebug.s.mode === m, { timeout: ms }, m);
		const fits = async () => page.evaluate(() => { const f = document.querySelector('.cn__panel'), w = f.getBoundingClientRect(); return [...f.querySelectorAll('button, h3, p')].filter((e) => !e.closest('.bd__strip')).filter((e) => { const r = e.getBoundingClientRect(); return r.left < w.left - 1 || r.right > w.right + 1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'); }).map((e) => e.textContent.trim().slice(0, 20)).join(' · '); });
		await Q.play(c);
		ok(`${n}: the very first time goes straight to the first scene`, (await E(page, 'd.s.mode')) === 'slate' && !(await page.$('.bd__now')));
		await Q.sleep(700);
		await shot('4-board');
		// the famous sequence: the rule first, then a bot plays it through the real game (keys, clock, verdict)
		await mode('cue', 6000);
		await Q.sleep(500);
		await shot('c-cue');
		const over = async () => page.evaluate(() => { const box = document.querySelector('.cn').getBoundingClientRect(), r = (q) => { const e = document.querySelector(q); return e && !e.hidden && e.getBoundingClientRect(); }, l = ['.bd__say', '.bd__todo', '.cn__tip', '.bd__btns .is-main'].map((q) => [q, r(q)]).filter((q) => q[1]); const bad = []; l.forEach(([n, a], i) => { if (a.left < box.left - 1 || a.right > box.right + 1 || a.bottom > box.bottom + 1) bad.push(n + ' leaves'); l.slice(i + 1).forEach(([m, b]) => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(`${n} × ${m}`); }); }); return bad.join(' · '); });
		ok(`${n}: the words of the sequence do not cover each other`, !(await over()), await over());
		const bot = (until = 1e9) => page.evaluate((src, until) => {
			const d = document.querySelector('[data-stage]').kmprDebug, g = d.game, A = d.s.act, hand = eval(src)[d.s.part[0]]({ get s() { return A.s; }, get m() { return A.m; }, way: A.way, things: A.things, shots: A.shots, evs: A.evs, ripe: A.ripe, F: A.F, live: A.live, wish: A.wish, down: (x) => (x >= 2 && A.ring ? g.down(...A.ring(d.k.W, x - 2)) : g.down(x < 0 ? 1 : d.k.W - 1, 300)), up: () => g.up(0, 0, {}) }, d.s.part[1]);
			for (let i = 0; i < 9000 && i < until && d.s.mode === 'act'; i++) { hand(i); g.update(1 / 120 + 1e-9); }
			return { mode: d.s.mode, stars: d.s.stars, over: A.over, keys: d.s.inp.keys.length };
		}, BOTS, until);
		await Q.tapSel(c, '[data-go="action"]');
		ok(`${n}: «حرکت!» starts the sequence`, (await E(page, 'd.s.mode')) === 'act');
		await Q.sleep(1500);
		await shot('d-run');
		await E(page, 'd.game.scene(0), d.s.t = 0, 1');
		await mode('cue', 4000);
		await E(page, 'd.game.key("go"), 1');
		await mode('act', 4000);
		let a = await bot();
		ok(`${n}: the boulder: three stars`, a.mode === 'after' && a.stars === 3, JSON.stringify(a));
		await Q.sleep(900);
		await shot('e-won');
		ok(`${n}: the second sequence comes by itself`, await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.s.i === 1, { timeout: 8000 }).then(() => true, () => false));
		await mode('cue', 6000);
		await E(page, 'd.game.key("go"), 1');
		// this one he loses: nobody does anything, so everything is seen
		await page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; for (let i = 0; i < 9000 && d.s.mode === 'act'; i++) d.game.update(1 / 120); });
		await Q.sleep(500);
		await shot('f-flat');
		ok(`${n}: a film full of slips may be shot again`, (await E(page, 'd.s.mode + (d.s.act.over.ok ? 1 : 0)')) === 'after0' && !!(await page.$('[data-go="again"]')));
		await Q.tapSel(c, '[data-go="again"]');
		a = await bot();
		ok(`${n}: the blue temple: won`, a.mode === 'after' && a.over.ok, JSON.stringify(a));
		await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.s.i === 2, { timeout: 8000 });
		await mode('aim', 6000);
		await Q.sleep(900);
		// a real drag: back and down, exactly the working leap
		const box = await page.$eval('.cn-canvas', (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
		const v = await E(page, 'd.s.sc.solve.v'), u = box.h / 600, k = (150 / 800) * u, x0 = box.x + box.w * 0.55, y0 = box.y + box.h * 0.45;
		const finger = c.touch ? await (async () => { const cdp = await page.createCDPSession(), send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); return { down: (x, y) => send('touchStart', [{ x, y }]), move: (x, y) => send('touchMove', [{ x, y }]), up: () => send('touchEnd', []) }; })() : { down: async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); }, move: (x, y) => page.mouse.move(x, y), up: () => page.mouse.up() };
		await finger.down(x0, y0);
		for (let i = 1; i <= 6; i++) { await finger.move(x0 - (v[0] * k * i) / 6, y0 - (v[1] * k * i) / 6); await Q.sleep(25); }
		await Q.sleep(150);
		await shot('5-pull');
		const t = E(page, '1');
		await t;
		await finger.up();
		ok(`${n}: the leap starts on release`, (await E(page, 'd.s.mode')) === 'take');
		// he grabs the bar by himself; a tap at any time lets go at the next good moment
		await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.s.sim.s.mode === 'swing', { timeout: 6000 });
		await Q.sleep(300);
		await shot('6-swing');
		ok(`${n}: he grabs without a finger`, true);
		await finger.down(x0, y0);
		await Q.sleep(60);
		await finger.up();
		await mode('after', 9000);
		await Q.sleep(900);
		await shot('7-after');
		const r = await E(page, '({ ok: d.s.sim.s.ok, why: d.s.sim.s.why, log: d.s.sim.log.map((e) => e.what).join(" ") })');
		ok(`${n}: one leap and one tap land`, r.ok, `${r.ok ? 'landed' : 'fell: ' + r.why} · ${r.log}`);
		// the same scene exactly as planned, then the end titles and the premiere
		await page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug, g = d.game; d.k.close(); g.scene(2); g.aim(); g.leap(...d.s.sc.solve.v); const keys = d.s.sc.solve.keys; let q = 0; for (let n = 0; n < 2400 && d.s.sim.s.mode !== 'done'; n++) { while (q < keys.length && keys[q][0] <= n) g.press(keys[q++][1]); d.s.sim.step(); } });
		await mode('after', 15000);
		ok(`${n}: scene 3 by the plan gives three stars`, (await E(page, 'd.s.stars')) === 3);
		await Q.tapSel(c, '[data-go="next"]');
		await page.waitForSelector('.bd__end', { timeout: 4000 });
		await Q.sleep(500);
		await shot('8-credits');
		ok(`${n}: end titles fit`, !(await fits()), await fits());
		ok(`${n}: the film is booked and a new one starts at zero`, (await E(page, 'd.k.score')) === 0 && (await page.evaluate(() => JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games['cut-scene'].best > 1000)));
		await Q.tapSel(c, '[data-do="show"]');
		await mode('show', 6000);
		await Q.sleep(1300);
		await shot('9-premiere');
		ok(`${n}: the premiere plays the sequence again as it was`, await page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug, end = []; for (let i = 0; i < 60000 && d.s.mode !== 'credits'; i++) { const A = d.s.act; d.game.update(1 / 120); if (A && A.over && d.s.act === A && !end.includes(A)) end.push(A); } return end.length === 2 && end.every((A) => A.over.ok); }));
		await Q.sleep(700); // the end titles slide in
		await shot('8b-again');
		await Q.tapSel(c, '[data-do="show"]');
		await mode('show', 6000);
		await Q.tapSel(c, '[data-go="skip"]');
		await page.waitForSelector('.bd__end', { timeout: 4000 });
		await Q.tapSel(c, '[data-do="next"]');
		ok(`${n}: the next film starts from the end titles`, (await E(page, 'd.s.f + d.s.mode')) === '1slate');
		await mode('cue', 6000);
		await Q.tapSel(c, '[data-go="menu"]');
		await page.waitForSelector('.bd__now', { timeout: 4000 });
		await Q.sleep(700);
		await shot('1-films');
		ok(`${n}: films in the cinema`, (await page.$$('.bd__film')).length === 22);
		ok(`${n}: the cinema fits`, !(await fits()), await fits());
		ok(`${n}: stars open the third film`, !(await page.$eval('[data-do="film:2"]', (e) => e.classList.contains('is-shut'))) );
		await E(page, 'd.game.menu(21), 1');
		ok(`${n}: a film that is still shut says how to open it`, /ستاره/.test(await page.$eval('.bd__shut', (e) => e.textContent)) && !(await page.$('.bd__acts')));
		await shot('3-shut');
		await Q.tapSel(c, '.bd__lead');
		await Q.sleep(250);
		ok(`${n}: the cast`, (await page.$$('.bd__star')).length >= 33 && !(await fits()), await fits());
		await shot('2-cast');
		await E(page, 'd.k.close(), d.game.shoot(1, 2), d.game.aim(), 1'); // the last scene of a film is a leap
		ok(`${n}: pause and resume`, (await Q.pauseResume(c)) === 'ok');
		await page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; d.s.stock = 1; d.game.leap(20, 0); for (let i = 0; i < 2400 && d.s.sim.s.mode !== 'done'; i++) d.s.sim.step(); });
		await Q.sleep(400);
		await shot('a-fall');
		await page.waitForFunction(() => document.querySelector('[data-overlay]:not([hidden]) [data-act="play"]'), { timeout: 9000 });
		ok(`${n}: without film stock the game ends`, true);
		await shot('b-lost');
		await Q.again(page);
		ok(`${n}: «دوباره» goes on with the same film`, (await E(page, 'd.s.f + d.s.mode')) === '1slate');
		ok(`${n}: no errors`, !c.errors.length, c.errors.join(' | '));
		await page.close();
	};
	/** The other famous sequences, each on the real page: the rule stands there, a bot plays it through keys and clock, it can be won. */
	const acts = async (size) => {
		const c = await Q.open(b, 'cut-scene', size), { page } = c, n = size[0], shot = (l) => Q.shot(c, 'badal', l);
		const mode = (m, ms = 8000) => page.waitForFunction((m) => document.querySelector('[data-stage]').kmprDebug.s.mode === m, { timeout: ms }, m);
		let a;
		await Q.play(c);
		const over = async () => page.evaluate(() => { const box = document.querySelector('.cn').getBoundingClientRect(), r = (q) => { const e = document.querySelector(q); return e && !e.hidden && e.getBoundingClientRect(); }, l = ['.bd__say', '.bd__todo', '.cn__tip', '.bd__btns .is-main'].map((q) => [q, r(q)]).filter((q) => q[1]); const bad = []; l.forEach(([n, a], i) => { if (a.left < box.left - 1 || a.right > box.right + 1 || a.bottom > box.bottom + 1) bad.push(n + ' leaves'); l.slice(i + 1).forEach(([m, b]) => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(`${n} × ${m}`); }); }); return bad.join(' · '); });
		const bot = (until = 1e9) => page.evaluate((src, until) => {
			const d = document.querySelector('[data-stage]').kmprDebug, g = d.game, A = d.s.act, hand = eval(src)[d.s.part[0]]({ get s() { return A.s; }, get m() { return A.m; }, way: A.way, things: A.things, shots: A.shots, evs: A.evs, ripe: A.ripe, F: A.F, live: A.live, wish: A.wish, down: (x) => (x >= 2 && A.ring ? g.down(...A.ring(d.k.W, x - 2)) : g.down(x < 0 ? 1 : d.k.W - 1, 300)), up: () => g.up(0, 0, {}) }, d.s.part[1]);
			for (let i = 0; i < 9000 && i < until && d.s.mode === 'act'; i++) { hand(i); g.update(1 / 120 + 1e-9); }
			return { mode: d.s.mode, stars: d.s.stars, over: A.over, keys: d.s.inp.keys.length };
		}, BOTS, until);
		// the other sequences, each on the real page
		for (const [f, name] of FILMS.filter((q) => !films.length || films.includes(q[1]))) for (const i of [0, 1]) {
			await page.evaluate((f, i) => { const d = document.querySelector('[data-stage]').kmprDebug; d.k.close(); d.game.shoot(f, i); d.s.t = 0; }, f, i); // (the board stands until the file of the film is there)
			await mode('cue', 4000);
			await Q.sleep(450);
			await shot(`g-${name}${i}-1cue`);
			ok(`${n}: ${name} ${i + 1}: words fit`, !(await over()), await over());
			await page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; d.game.key('go'); d.game.keyup('go'); });
			a = await bot(700);
			await Q.sleep(60);
			await shot(`g-${name}${i}-2run`);
			await page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; d.s.mode = 'after'; d.game.act('again'); });
			a = await bot(); // like a player it may try again
			for (let q = 0; q < 4 && !a.over.ok; q++) { await page.evaluate(() => document.querySelector('[data-stage]').kmprDebug.game.act('again')); a = await bot(); }
			await Q.sleep(700);
			await shot(`g-${name}${i}-3end`);
			ok(`${n}: ${name} ${i + 1}: won`, a.mode === 'after' && a.over.ok, JSON.stringify(a));
		}
		ok(`${n}: no errors in the sequences`, !c.errors.length, c.errors.join(' | '));
		await page.close();
	};
	/** The files of the films come one by one: one is missing, one never comes, one is slow. The game goes on with the leap or waits. (only with QC_DEV) */
	const lazy = async (size) => {
		const fs = require('fs'), path = require('path');
		await (await Q.open(b, 'cut-scene', size)).page.close(); // the private build is there now
		const dir = path.join(Q.open.b.js, 'chunks'), of = (f) => path.join(dir, fs.readdirSync(dir).find((q) => q.startsWith(`swap-${f}-`))), F = { poles: of('poles'), glide: of('glide'), feast: of('feast') }, was = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, fs.readFileSync(f)]));
		try {
			fs.unlinkSync(F.poles);
			fs.writeFileSync(F.glide, 'await new Promise(() => {});' + was.glide);
			fs.writeFileSync(F.feast, 'await new Promise((r) => setTimeout(r, 1800));' + was.feast);
			const c = await Q.open(b, 'cut-scene', size), { page } = c, n = size[0], S = 'document.querySelector("[data-stage]").kmprDebug';
			const go = (f) => page.evaluate((f) => { const d = document.querySelector('[data-stage]').kmprDebug; d.k.close(); d.game.shoot(f, 0); d.s.t = 0.2; }, f), till = (x, ms) => page.waitForFunction(x, { timeout: ms }).then(() => true, () => false);
			await Q.play(c);
			await E(page, 'd.game.menu(7), 1');
			await Q.sleep(900);
			await Q.shot(c, 'badal', 'l-menu');
			await go(7);
			ok(`${n}: a film that is missing is played as its leap`, await till(`${S}.s.mode === 'aim' && !${S}.s.part`, 4000));
			await Q.shot(c, 'badal', 'l-missing');
			await go(9);
			await Q.sleep(700);
			ok(`${n}: a slow one: the board stands`, await E(page, 'd.s.mode === "slate" && !d.s.act'));
			await Q.shot(c, 'badal', 'l-wait');
			ok(`${n}: … then the film begins`, await till(`${S}.s.mode === 'cue' && !!${S}.s.act`, 5000));
			await go(8);
			ok(`${n}: one that never comes: the leap after a few seconds`, await till(`${S}.s.mode === 'aim' && !${S}.s.part`, 9000));
			ok(`${n}: no errors without the files`, !c.errors.length, c.errors.join(' | '));
			await page.close();
		} finally { for (const [k, f] of Object.entries(F)) fs.writeFileSync(f, was[k]); }
	};
	for (const size of Q.SIZES.filter((s) => (want.length ? want.includes(s[0]) : true))) for (const f of [(!only || only === 'main') && one, (!only || only === 'acts') && acts, only === 'lazy' && lazy]) if (f) await f(size).catch((e) => ok(`${size[0]}: ran to the end`, false, e.message));
	b.process().kill('SIGKILL');
	R.done();
	process.exit();
})();
