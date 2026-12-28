/**
 * «بدلکار» (engine cut-scene): the real page, real drags and presses.
 *   QC_DEV=cut-scene node badal.test.js [p390 d1280 …]    BASE=https://kmpr.ir tests live
 * Pictures of every step → out/badal-*.png
 */
const Q = require('./_lib');
const want = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const E = Q.engine;
(async () => {
	const b = await Q.launch(), R = Q.reporter('badal'), ok = (label, cond, extra) => R.ok(cond, label, extra);
	const one = async (size) => {
		const c = await Q.open(b, 'cut-scene', size), { page } = c, n = size[0], shot = (l) => Q.shot(c, 'badal', l);
		await Q.play(c);
		ok(`${n}: films in the menu`, (await page.$$('.bd__film')).length === 22);
		ok(`${n}: layout of the menu`, !(await Q.layout(c)).filter((x) => !/outside/.test(x)).length, (await Q.layout(c)).join(' · '));
		await shot('1-films');
		await Q.tapSel(c, '[data-do="cast"]');
		await Q.sleep(150);
		ok(`${n}: no Bibo in the cast`, !(await page.$('[data-a="bibo"]')) && (await page.$$('.bd__star')).length === 33);
		await shot('2-cast');
		await Q.tapSel(c, '[data-do="films"]');
		await Q.tapSel(c, '[data-do="film:0"]');
		await Q.sleep(150);
		await shot('3-card');
		await Q.tapSel(c, '.cn__go');
		await Q.sleep(1050);
		await shot('4-board');
		await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.s.mode === 'aim', { timeout: 6000 });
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
		// hold when the bar is near, let go when he swings forward
		await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.s.near, { timeout: 5000 });
		await finger.down(x0, y0);
		await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.s.sim.s.mode === 'swing', { timeout: 3000 });
		await Q.sleep(120);
		await shot('6-swing');
		await page.waitForFunction(() => { const q = document.querySelector('[data-stage]').kmprDebug.s.sim.s; return q.a < -0.6 && q.vx > 150; }, { timeout: 4000, polling: 'raf' });
		await finger.up();
		await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.s.mode === 'after', { timeout: 9000 });
		await Q.sleep(900);
		await shot('7-after');
		const r = await E(page, '({ ok: d.s.sim.s.ok, why: d.s.sim.s.why, log: d.s.sim.log.map((e) => e.what).join(" ") })');
		ok(`${n}: a take by hand ends with a verdict`, !!r.log, `${r.ok ? 'landed' : 'fell: ' + r.why} · ${r.log}`);
		// the same scene exactly as planned, then the other scenes and the premiere
		for (let i = 0; i < 3; i++) {
			await page.evaluate((i) => { const d = document.querySelector('[data-stage]').kmprDebug, g = d.game; g.scene(i); g.aim(); g.leap(...d.s.sc.solve.v); const keys = d.s.sc.solve.keys; let q = 0; for (let n = 0; n < 2400 && d.s.sim.s.mode !== 'done'; n++) { while (q < keys.length && keys[q][0] <= n) g.press(keys[q++][1]); d.s.sim.step(); } }, i);
			await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.s.mode === 'after', { timeout: 6000 });
			const s = await E(page, 'd.s.stars');
			ok(`${n}: scene ${i + 1} by the plan gives three stars`, s === 3, String(s));
		}
		await Q.tapSel(c, '[data-go="next"]');
		await Q.sleep(1200);
		await shot('8-title');
		await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.s.mode === 'show', { timeout: 6000 });
		await Q.sleep(1300);
		await shot('9-premiere');
		await page.waitForFunction(() => document.querySelector('[data-overlay]:not([hidden]) [data-act="share"]'), { timeout: 45000 });
		ok(`${n}: the film is shown and the game ends`, true);
		// again: without film stock the game ends too, and what was won stays open
		await Q.again(page);
		await page.waitForSelector('.bd__film', { timeout: 5000 });
		ok(`${n}: the film shows its nine stars`, /۹ از ۹/.test(await page.$eval('[data-do="film:0"]', (e) => e.textContent)));
		ok(`${n}: nine stars open the third film`, !(await page.$eval('[data-do="film:2"]', (e) => e.disabled)));
		await E(page, 'd.k.close(), d.game.shoot(1, 0), d.game.aim(), 1');
		ok(`${n}: pause and resume`, (await Q.pauseResume(c)) === 'ok');
		await page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; d.s.stock = 1; d.game.leap(20, 0); for (let i = 0; i < 2400 && d.s.sim.s.mode !== 'done'; i++) d.s.sim.step(); });
		await Q.sleep(400);
		await shot('a-fall');
		await page.waitForFunction(() => document.querySelector('[data-overlay]:not([hidden]) [data-act="play"]'), { timeout: 9000 });
		ok(`${n}: without film stock the game ends`, true);
		await shot('b-lost');
		ok(`${n}: no errors`, !c.errors.length, c.errors.join(' | '));
		await page.close();
	};
	for (const size of Q.SIZES.filter((s) => (want.length ? want.includes(s[0]) : true))) await one(size).catch((e) => ok(`${size[0]}: ran to the end`, false, e.message));
	b.process().kill('SIGKILL');
	R.done();
	process.exit();
})();
