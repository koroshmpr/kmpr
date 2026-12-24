/**
 * QC: «کاروان یخ» — driver choice, real drag / keys, turbo, all four roads with a simple driver bot (fast-forwarded with the
 * engine's own update()), workshop, end screens, pause, snapshot, layout.   node ice-caravan.test.js [--sizes=p390,d1280]
 */
const T = require('./_lib');
const SLUG = 'ice-caravan';
const only = (process.argv.find((a) => a.startsWith('--sizes=')) || '').slice(8);
const SIZES = T.SIZES.filter((s) => !only || only.split(',').includes(s[0]));

/** Runs in the page: plays until the mode changes or `max` seconds of game time pass. `skill` 0–1. */
function bot(max, skill) {
	const d = document.querySelector('[data-stage]').kmprDebug;
	d.loop.stop();
	let t = 0, bad = 0;
	const dt = 1 / 60;
	const out = { stage: d.s.stage };
	while (t < max && ['play', 'clear', 'dying'].includes(d.s.mode)) {
		const s = d.s;
		if (s.mode === 'play' && Math.random() < 0.25 + skill) {
			const c = d.centre(d.at(s.y)), w = d.half(d.at(s.y)) - 24;
			let best = s.x, bs = -1e9;
			for (let i = -6; i <= 6; i++) {
				const x = c + (i / 6) * w;
				let v = -Math.abs(x - s.x) * 0.3 - Math.abs(i) * 3;
				for (const o of s.solids) if (o.kind !== 'wreck' && o.y < s.y + 60 && o.y > s.y - 330 && Math.abs(o.x - x) < 48) v -= 300 - (s.y - o.y) * 0.4;
				for (const o of s.teas) if (Math.abs(o.x - x) < 46 && Math.abs(o.y - s.y) < 90) v -= 160;
				for (const e of s.foes) if (Math.abs(e.y - s.y) < 85 && Math.abs(e.x - x) < 46) v -= 120;
				for (const o of s.items) if (o.y < s.y + 20 && o.y > s.y - 380 && Math.abs(o.x - x) < 26) v += o.kind === 'fuel' ? 210 : o.kind === 'block' ? 90 : 22;
				if (s.boss) v -= Math.abs(s.boss.x - x) * 0.2;
				if (v > bs) { bs = v; best = x; }
			}
			s.tx = best;
			s.ty = 470;
		}
		d.update(dt);
		t += dt;
		if (![s.x, s.y, s.ice, s.fuel, s.score, s.v].every(Number.isFinite)) bad++;
	}
	const s = d.s;
	return { ...out, mode: s.mode, t: Math.round(t), ice: Math.round(s.ice), fuel: Math.round(s.fuel), scrap: s.scrap, score: Math.round(s.score), downs: s.downs, rams: s.rams, lures: s.lures, by: s.by, bad };
}

async function run(browser, size, R) {
	const ctx = await T.open(browser, SLUG, size), { page } = ctx, tag = `[${ctx.name}]`;
	const sBox = () => page.$eval('[data-stage]', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
	try {
		await T.play(ctx);
		R.ok(await page.$('.ic__who button'), `${tag} driver panel`);
		await T.shot(ctx, SLUG, 'pick');
		R.ok(!(await T.layout(ctx)).length, `${tag} panel layout`, (await T.layout(ctx)).join('; '));
		if (ctx.touch) await T.tapSel(ctx, '[data-who="yunus"]');
		else await page.keyboard.press('Enter');
		await T.sleep(900);
		R.ok((await T.engine(page, 'd.s.mode')) === 'play', `${tag} run starts`, await T.engine(page, 'd.s.who'));
		const x0 = await T.engine(page, 'd.s.x'), b = await sBox();
		if (ctx.touch) {
			const cdp = await page.createCDPSession(), y = b.y + b.h * 0.6, x = b.x + b.w * 0.5;
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
			for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 7, y }] }); await T.sleep(25); }
			await T.sleep(250);
			R.ok((await T.engine(page, 'd.s.x')) > x0 + 25, `${tag} drag steers`);
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
			await T.tapSel(ctx, '.ic__turbo');
		} else {
			await page.keyboard.down('ArrowRight'); await T.sleep(350); await page.keyboard.up('ArrowRight');
			R.ok((await T.engine(page, 'd.s.x')) > x0 + 25, `${tag} keys steer`);
			await page.keyboard.press('Space');
		}
		await T.sleep(120);
		R.ok(await T.engine(page, 'd.s.turbo > 0 && d.s.turbos === 0'), `${tag} turbo`);
		await T.sleep(1200);
		R.ok(!(await T.layout(ctx)).length, `${tag} play layout`, (await T.layout(ctx)).join('; '));
		R.ok((await T.pauseResume(ctx)) === 'ok', `${tag} pause/resume`);
		for (let road = 0; road < 4; road++) {
			await page.evaluate((r) => { const d = document.querySelector('[data-stage]').kmprDebug; d.loop.stop(); d.s.ice = 100; d.s.dist = Math.max(d.s.dist, 0); if (d.s.stage !== r) { document.querySelector('.ic__panel').hidden = true; d.enterStage(r); } }, road);
			await page.evaluate(bot, 14, 0.7);
			await page.evaluate(() => document.querySelector('[data-stage]').kmprDebug.view());
			await T.shot(ctx, SLUG, `road${road + 1}`);
			await page.evaluate((r) => { const d = document.querySelector('[data-stage]').kmprDebug; d.s.dist = d.STAGES[r].len - 200; d.s.nextRow = d.s.nextFoe = d.s.dist + 900; d.s.nextFuel = d.s.dist + 300; d.s.khanSaid = 1; d.s.foes = []; d.s.ice = 100; d.s.fuel = 90; d.s.mode = 'play'; }, road);
			await page.evaluate(bot, 5, 0.7);
			await page.evaluate(() => document.querySelector('[data-stage]').kmprDebug.view());
			await T.shot(ctx, SLUG, `boss${road + 1}`);
			let r;
			for (let i = 0; i < 14; i++) { await page.evaluate(() => { const s = document.querySelector('[data-stage]').kmprDebug.s; s.ice = Math.max(s.ice, 90); s.fuel = 90; }); r = await page.evaluate(bot, 8, 0.7); if (r.mode !== 'play' && r.mode !== 'clear') break; }
			R.ok(road < 3 ? r.mode === 'shop' : r.mode === 'over', `${tag} road ${road + 1} ends`, JSON.stringify(r));
			if (road === 0) {
				await page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; d.s.scrap = 80; });
				await T.shot(ctx, SLUG, 'shop');
				R.ok(!(await T.layout(ctx)).length, `${tag} workshop layout`, (await T.layout(ctx)).join('; '));
				if (ctx.touch) await T.tapSel(ctx, '[data-go]'); else await page.click('[data-go]');
				await T.sleep(300);
				R.ok((await T.engine(page, 'd.s.stage')) === 1, `${tag} «ادامه راه»`);
				const snap = await T.engine(page, 'd.serialize()');
				R.ok(snap && snap.road === 1, `${tag} checkpoint`, JSON.stringify(snap));
			}
		}
		await T.sleep(1500);
		R.ok(await T.overShown(page), `${tag} win screen`);
		await T.shot(ctx, SLUG, 'win');
		await T.again(page);
		await T.sleep(600);
		R.ok((await T.engine(page, 'd.s.mode')) === 'pick', `${tag} «دوباره» asks for a driver`);
		await page.evaluate(() => document.querySelector('[data-who="tara"]').click());
		await T.sleep(200);
		await page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; d.s.inv = 0; d.s.fuel = 0; });
		await T.sleep(6500);
		R.ok(await T.overShown(page), `${tag} out of fuel → end screen`);
	} catch (e) {
		R.ok(false, `${tag} aborted`, e.message.split('\n')[0]);
		await T.shot(ctx, SLUG, 'ABORT').catch(() => {});
	}
	R.ok(!ctx.errors.length, `${tag} no page errors`, ctx.errors.slice(0, 3).join(' | '));
	await page.close();
}

(async () => {
	const R = T.reporter(SLUG), browser = await T.launch();
	for (const s of SIZES) await run(browser, s, R);
	// balance: whole runs from the first road, no help
	if (process.argv.includes('--balance')) {
		const plan = [['tara', 0.7], ['yunus', 0.7], ['tara', 0.05], ['yunus', 0.05], ['tara', -0.2], ['yunus', -0.2]];
		for (let n = 0; n < plan.length; n += 3) await Promise.all(plan.slice(n, n + 3).map(async ([who, skill]) => {
		const bc = await browser.createBrowserContext(), ctx = await T.open(bc, SLUG, T.SIZES[1]);
		await T.play(ctx);
		{
			await T.sleep(400);
			await ctx.page.waitForFunction(() => document.querySelector('.ic__panel:not([hidden]) [data-who]') && document.querySelector('[data-overlay]').hidden, { timeout: 8000 }).catch(async (e) => { await T.shot(ctx, SLUG, 'BAL'); throw new Error(who + skill + ' ' + (await ctx.page.evaluate(() => document.querySelector('[data-stage]').kmprDebug.s.mode + ' | ' + document.querySelector('[data-overlay]').innerText.slice(0, 200)))); });
			const res = await ctx.page.evaluate((who, skill, src) => {
				const bot = eval(`(${src})`), d = document.querySelector('[data-stage]').kmprDebug;
				document.querySelector(`[data-who="${who}"]`).click();
				const log = [];
				for (let i = 0; i < 4; i++) {
					const r = bot(200, skill);
					log.push(`${r.mode} ${r.t}s ice${r.ice} fuel${r.fuel} scrap${r.scrap} score${r.score} down${r.downs} by:${r.by}`);
					if (r.mode !== 'shop') break;
					['snow', 'body', 'motor', 'snow', 'body'].forEach((u) => { const b = document.querySelector(`[data-up="${u}"]`); b && !b.disabled && b.click(); });
					document.querySelector('[data-go]').click();
					d.loop.stop();
				}
				return log;
			}, who, skill, bot.toString());
			R.note(`${who} ${skill}: ${res.join(' | ')}`);
		}
		await bc.close();
		}));
	}
	await browser.close();
	R.done();
})().catch((e) => { console.error(e); process.exit(1); });
