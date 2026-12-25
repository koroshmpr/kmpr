/**
 * QC of «پنجه آتشین»: every mode with a typing bot (good and idle), every look, pause / resume, layout, page errors.
 *   node type-code.test.js [--sizes=p390,d1280] [--looks] [--balance]   (--balance: only the table level × typing speed)
 */
const T = require('./_lib');
const only = (process.argv.find((a) => a.startsWith('--sizes=')) || '--sizes=p390,d1280').slice(8).split(',');
const balance = process.argv.includes('--balance'), looks = process.argv.includes('--looks');
/** Plays with `wpm` until the end or `max` game seconds; the engine is stepped by hand. */
const BOT = function (wpm, max, miss) {
	const r = document.querySelector('[data-stage]').kmprDebug.run; r.loop.stop();
	let t = 0, due = 0, most = 0, n = 0, busy = 0, live = 0; const waves = {};
	while (t < max && !r.over) {
		const s = r.s;
		due += (wpm * 5) / 60 / 30;
		while (due >= 1 && !r.over) {
			due--;
			if (s.lines) { if (s.wait <= 0) { const l = s.lines[s.i]; r.type(l.slice(0, s.n) + (++n % 100 < miss ? '#' : l[s.n])); } continue; }
			const f = s.target || [...s.foes].filter((x) => !x.trap && x.p > 0.02).sort((a, b) => b.p - a.p)[0];
			if (!f) continue;
			r.type(f.w.slice(0, f.n) + (++n % 100 < miss ? '#' : f.w[f.n]));
		}
		if (s.foes) { if (s.rest <= 0 && s.queue > 0) { live++; if (s.foes.length >= 3) busy++; } most = Math.max(most, s.foes.length); waves[s.wave] = Math.round(t); const a = s.foes.map((f) => f.w[0]); if (new Set(a).size < a.length) window.__same = (window.__same || 0) + 1; }
		r.step(1 / 30); t += 1 / 30;
	}
	r.draw();
	const s = r.s;
	return { t: Math.round(t), over: !!r.over, score: Math.round(s.score || 0), wave: s.wave, lives: s.lives, kills: s.kills, combo: s.bestCombo, most, busy: live ? Math.round((busy / live) * 100) : 0, same: window.__same || 0, cars: s.cars && s.cars.map((c) => +c.x.toFixed(2)) };
};
const go = (page, c) => page.evaluate((c) => document.querySelector('[data-stage]').kmprDebug.go(c), c);
(async () => {
	const R = T.reporter('type-code'), browser = await T.launch();
	await Promise.all(T.SIZES.filter((x) => only.includes(x[0])).map(async (z) => {
		const bc = await browser.createBrowserContext(), ctx = await T.open(bc, 'type-code', z), { page } = ctx, tag = `[${z[0]}]`;
		try {
			await T.play(ctx);
			if (balance) {
				for (const level of ['easy', 'normal', 'hard', 'wild']) for (const w of [20, 35, 50, 70]) {
					const all = [];
					for (let i = 0; i < 3; i++) { await go(page, { mode: 'horde', level, style: 'alley', pack: 'fa' }); all.push(await page.evaluate(`(${BOT})(${w}, 420, 4)`)); }
					R.note(`${tag} ${level} at ${w}wpm: ${all.map((r) => `wave ${r.wave} ${r.t}s${r.over ? '' : '+'} ${r.score}p busy ${r.busy}%`).join(' | ')}`);
				}
				return;
			}
			await T.sleep(900);
			await T.shot(ctx, 'type-code', 'menu');
			const lay = await T.layout(ctx);
			R.ok(!lay.length, `${tag} layout`, lay.join('; '));
			R.ok(await page.evaluate(() => { const b = document.querySelector('.tw-go').getBoundingClientRect(), s = document.querySelector('[data-stage]').getBoundingClientRect(); return b.bottom <= s.bottom + 1 && b.top > s.top; }), `${tag} start button on screen`);
			await T.tapSel(ctx, '.tw-go');
			await T.sleep(700);
			R.ok(await page.evaluate(() => document.activeElement.className === 'tw-input'), `${tag} keyboard ready after start`);
			for (const mode of ['horde', 'balloon', 'race']) {
				await go(page, { mode, level: 'normal', pack: 'fa', style: 'alley' });
				await T.sleep(mode === 'race' ? 3400 : 400);
				await page.evaluate(`(${BOT})(26, ${mode === 'race' ? 12 : 26}, 4)`);
				await page.evaluate(() => document.querySelector('[data-stage]').kmprDebug.run.loop.start());
				await T.sleep(350);
				await T.shot(ctx, 'type-code', mode);
				if (mode === 'horde') R.ok((await T.pauseResume(ctx)) === 'ok', `${tag} pause / resume`);
				const good = await page.evaluate(`(${BOT})(30, 400, 4)`);
				R.note(`${tag} ${mode} 30wpm: ${JSON.stringify(good)}`);
				R.ok(good.over || mode === 'horde', `${tag} ${mode} ends`);
				if (mode !== 'horde') { await T.sleep(2000); R.ok(await T.overShown(page), `${tag} ${mode} end screen`); if (mode === 'race') await T.shot(ctx, 'type-code', 'over'); await T.again(page); await T.sleep(500); R.ok(await page.evaluate(() => !!document.querySelector('.tw-menu')), `${tag} ${mode} «دوباره» → first screen`); }
			}
			await go(page, { mode: 'horde', level: 'easy' });
			const idle = await page.evaluate(`(${BOT})(0, 200, 0)`);
			R.ok(idle.over, `${tag} horde can be lost`, JSON.stringify(idle));
			await T.sleep(1700);
			await T.again(page);
			await T.sleep(400);
			await go(page, { mode: 'test' });
			await T.sleep(500);
			await page.keyboard.type('salam', { delay: 40 });
			await T.shot(ctx, 'type-code', 'test');
			R.ok(await page.evaluate(() => !!document.querySelector('.tc.is-started')), `${tag} speed test starts`);
			if (looks) for (const [style, mode, pack] of [['neon', 'horde', 'code'], ['paper', 'horde', 'food'], ['sea', 'horde', 'city'], ['neon', 'race', 'code'], ['paper', 'race', 'fa'], ['sea', 'balloon', 'en']]) {
				await go(page, { mode, style, pack, level: 'normal' });
				await T.sleep(mode === 'race' ? 3400 : 300);
				await page.evaluate(`(${BOT})(24, ${mode === 'race' ? 9 : 30}, 0)`);
				await page.evaluate(() => document.querySelector('[data-stage]').kmprDebug.run.loop.start());
				await T.sleep(250);
				await T.shot(ctx, 'type-code', `look-${style}-${mode}`);
			}
		} catch (e) { R.ok(false, `${tag} aborted`, e.message.split('\n')[0]); await T.shot(ctx, 'type-code', 'ABORT').catch(() => {}); }
		R.ok(!ctx.errors.length, `${tag} no page errors`, ctx.errors.slice(0, 3).join(' | '));
	}));
	R.done();
	browser.process().kill('SIGKILL');
	process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
