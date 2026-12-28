/**
 * «سفر فضانورد»: the station between two stages and the gear.
 *   QC_DEV=jota NODE_PATH=../../korosh-qc/node_modules node jota.test.js [p360|p390|l844|t768|d1280]
 */
const { launch, open, play, tapSel, sleep, SIZES, OUT } = require('./_lib');
const path = require('path');
const only = process.argv[2];
let bad = 0;
const ok = (c, t) => {
	if (!c) bad++;
	console.log((c ? '  ok   ' : '  FAIL ') + t);
};
const D = (page, fn, ...a) => page.evaluate(new Function('...a', `const d = document.querySelector('[data-stage]').kmprDebug; return (${fn})(d, ...a)`), ...a);

(async () => {
	const b = await launch();
	setTimeout(() => {
		console.log('TIMEOUT');
		b.process().kill('SIGKILL');
		process.exit(1);
	}, 170000);
	for (const size of SIZES.filter((z) => !only || z[0] === only)) {
		console.log(size[0]);
		const ctx = await open(b, 'jota', size);
		const { page } = ctx;
		await play(ctx);
		const next = async (hit) => {
			await D(page, '(d, hit) => { const s = d.s; s.rocks.length = s.drones.length = s.comets.length = s.enemyShots.length = 0; s.p.inv = 9; s.hitThisStage = hit; d.nextStage(); }', hit);
			await page.waitForSelector('.jt', { timeout: 5000 }).catch(() => {});
			await sleep(650);
		};
		const shot = (n) => page.screenshot({ path: path.join(OUT, `jota-${size[0]}-${n}.png`) });
		const st = () => D(page, '(d) => ({ lives: d.s.lives, gear: [...d.s.gear], armor: d.s.armor, t: d.s.t, score: d.s.score, open: !!d.station, stage: d.s.stage, banner: d.s.banner })');

		// 1. first visit: free, three offers, everything fits and is easy to hit
		await next(true);
		await shot('station-1');
		const box = await page.evaluate(() => {
			const R = (e) => e.getBoundingClientRect();
			const host = R(document.querySelector('[data-stage]'));
			const out = (r) => r.left < host.left - 1 || r.right > host.right + 1 || r.top < host.top - 1 || r.bottom > host.bottom + 1;
			const el = [...document.querySelectorAll('.jt p, .jt button, .jt button > *')];
			return {
				cards: document.querySelectorAll('.jt-card').length,
				free: document.querySelectorAll('.jt .is-free').length,
				out: el.filter((e) => out(R(e))).map((e) => e.className || e.textContent),
				spill: [...document.querySelectorAll('.jt-card')].filter((c) => [...c.children].some((k) => R(k).bottom > R(c).bottom + 1 || k.scrollWidth > c.clientWidth + 1)).length,
				small: [...document.querySelectorAll('.jt button')].filter((e) => Math.min(R(e).width, R(e).height) < 43).length,
				font: Math.min(...[...document.querySelectorAll('.jt p, .jt b, .jt span, .jt em, .jt-skip')].map((e) => parseFloat(getComputedStyle(e).fontSize))),
				host: [Math.round(host.width), Math.round(host.height)],
			};
		});
		ok(box.cards === 3 && box.free === 3, 'first visit: three free offers');
		ok(!box.out.length && !box.spill, `everything inside the stage ${box.host} ${box.out.join(' | ')} spill ${box.spill}`);
		ok(!box.small && box.font >= 12, `targets ≥ 44px, text ≥ 12px (${box.font})`);
		const a = await st();
		await sleep(500);
		const a2 = await st();
		ok(a.open && a.t === a2.t && a.score === a2.score, 'the run waits');
		await tapSel(ctx, '.jt [data-gear="armor"]');
		await sleep(300);
		let c = await st();
		ok(!c.open && c.lives === a.lives && c.gear.join() === 'armor' && c.armor && c.banner > 1.5, 'free armour, no life taken');
		await shot('armor');

		// 2. the armour takes one hit, the next one costs a life
		await D(page, "(d) => { d.s.p.inv = 0; d.s.p.shield = 0; d.hurt('rock'); d.s.p.inv = 0; }");
		c = await st();
		ok(c.lives === a.lives && !c.armor, 'armour takes the first hit');
		await D(page, "(d) => { d.s.p.inv = 0; d.hurt('rock'); }");
		c = await st();
		ok(c.lives === a.lives - 1, 'the second hit costs a life');

		// 3. paid visit
		await D(page, '(d) => { d.s.lives = 3; }');
		await next(true);
		const paid = await page.$$eval('.jt-card', (l) => l.map((x) => x.dataset.gear + ':' + x.querySelector('em').textContent.trim()));
		ok(paid.length === 3 && paid.every((x) => /یک جان/.test(x)) && !paid.some((x) => x.startsWith('armor')), 'paid visit: ' + paid.join(' '));
		await shot('station-2');
		if (size[3]) await tapSel(ctx, '.jt-card');
		else await page.keyboard.press('Digit1');
		await sleep(250);
		c = await st();
		ok(!c.open && c.lives === 2 && c.gear.length === 2 && c.armor, 'one life for one piece; armour is whole again in a new stage');

		// 4. refuse
		await next(true);
		if (size[3]) await tapSel(ctx, '.jt-skip');
		else {
			for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
			await page.keyboard.press('Enter');
		}
		await sleep(250);
		c = await st();
		ok(!c.open && c.lives === 2 && c.gear.length === 2, 'flying on without gear costs nothing');

		// 5. flawless stage: free also with one life; last life: no paid offer
		await D(page, '(d) => { d.s.lives = 1; }');
		await next(false);
		ok((await page.$$('.jt .is-free')).length === 3, 'a stage without a hit makes it free');
		await tapSel(ctx, '.jt-card');
		await sleep(250);
		c = await st();
		ok(c.lives === 1 && c.gear.length === 3, 'free piece with the last life');
		await D(page, '(d) => { d.s.p.inv = 9; d.s.hitThisStage = true; d.nextStage(); }');
		await sleep(1500);
		ok(!(await st()).open, 'the last life is never for sale');

		// 6. all gear on, nothing left to offer, a minute of play at speed
		await D(page, "(d) => { d.s.lives = 3; ['armor', 'twin', 'buddy', 'wings', 'radar', 'magnet'].forEach((g) => d.wear(g)); d.s.p.x = 260; d.s.p.vx = 0; }");
		await sleep(900);
		await shot('all');
		await D(page, '(d) => { d.s.p.inv = 9; d.nextStage(); }');
		await sleep(1500);
		ok(!(await st()).open, 'no visit when he has everything');
		const run = await D(page, "(d) => { const s = d.s; for (let i = 0; i < 60 * 60; i++) { s.lives = 4; s.p.inv = 1; d.keys.clear(); const r = s.rocks.concat(s.drones).sort((a, b) => a.x - b.x)[0]; if (r) d.keys.add(r.y > s.p.y ? 'down' : 'up'); d.update(1 / 60); if (d.station) break; } d.keys.clear(); return { pps: s.score / s.t, kills: s.kills, stage: s.stage }; }");
		ok(run.pps < 860 && run.kills > 20, 'fast minute with all gear: ' + JSON.stringify(run));
		await shot('play');
		const stored = await page.evaluate(() => localStorage.kmpr_arcade_v1 || '');
		ok(/"gear"/.test(stored), 'achievement «سرتاپا مجهز»');
		ok(!ctx.errors.length, 'no errors ' + ctx.errors.slice(0, 3).join(' | '));
		await page.close();
	}
	console.log(bad ? `FAILED ${bad}` : 'all passed');
	b.process().kill('SIGKILL');
	process.exit(bad ? 1 : 0);
})();
