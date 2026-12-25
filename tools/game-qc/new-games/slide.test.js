/** Sideways movement: hub tabs (header on a computer, bottom bar on a phone), page to page, the footer card. node slide.test.js [size] → out/slide-<size>-*.png */
const { launch, BASE, OUT, SIZES, sleep } = require('./_lib');
const [n, w, h, touch] = SIZES.find((s) => s[0] === (process.argv[2] || 'd1280'));
(async () => {
	const b = await launch(), p = await b.newPage(), errs = []; let bad = 0; const ok = (v, t, x = '') => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t, v ? '' : JSON.stringify(x)); };
	p.on('pageerror', (e) => errs.push(e.message));
	await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
	await p.evaluateOnNewDocument(() => { localStorage.kmpr_arcade_v1 = JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000d2', nickname: 'QC بیبو', games: {}, avatar: { style: 'bibo', hue: 200 } }); addEventListener('pagereveal', (e) => { const v = e.viewTransition; if (v) setTimeout(() => { window.__vt = [...v.types]; }); }); });
	await p.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(3500);
	const bar = touch ? '.gdock' : '.gh__nav';
	const go = (k) => p.evaluate(async (bar, k) => {
		const old = [...document.querySelectorAll('[data-pane]')].find((x) => !x.hidden), rows = [], other = new Set();
		document.querySelector(`${bar} [data-gh-tab="${k}"]`).click();
		const now = document.querySelector(`[data-pane="${k}"]`), t0 = performance.now();
		while (performance.now() - t0 < 700) {
			await new Promise(requestAnimationFrame);
			rows.push([Math.round(performance.now() - t0), Math.round(old.getBoundingClientRect().left), Math.round(now.getBoundingClientRect().left)]);
			now.getAnimations({ subtree: true }).forEach((a) => { if (a.effect.target !== now && !a.effect.target.closest('.kc-parade') /* Bibo talks when he likes */ && a.playState === 'running' && a.effect.getComputedTiming().iterations !== Infinity) { const f = a.effect.getKeyframes().map((q) => `${q.transform || ''} ${q.opacity || ''}`).join('→'); if (/translate/.test(f)) other.add(`${a.animationName || a.transitionProperty || 'js'} ${a.effect.target.className}`.slice(0, 60)); } });
			if (document.documentElement.scrollWidth > innerWidth + 1) other.add('page wider');
		}
		const ink = document.querySelector(bar === '.gdock' ? '[data-gdock-ink]' : '[data-gh-ink]').getBoundingClientRect(), a = document.querySelector(`${bar} [data-gh-tab="${k}"]`).getBoundingClientRect();
		return { first: rows.find((r) => r[0] > 30), mid: rows.find((r) => r[0] > 120), end: rows.at(-1), frames: rows.length, other: [...other], ink: Math.abs(ink.left - a.left) + Math.abs(ink.width - a.width) };
	}, bar, k);
	const l = await go('lobby'); ok(l.first[2] < 0 && l.mid[2] < 30 && l.end[2] >= 0 && l.end[2] < w * 0.2, 'to «لابی»: comes from the left', l);
	const g = await go('games'); ok(g.first[2] > 0, 'back to «بازی‌ها»: comes from the right', g);
	const r = await go('lobby'); ok(r.first[2] < 0, 'to «لابی» again', r);
	ok([l, g, r].every((x) => !x.other.length), 'nothing else rises or jumps in it', [l.other, g.other, r.other]); ok([l, g, r].every((x) => x.ink < 3), 'the line under the menu goes along', [l.ink, g.ink, r.ink]);
	console.log('      frames in 0.7 s:', l.frames, g.frames, r.frames);
	await p.keyboard.press('Tab'); await p.evaluate((bar) => document.querySelector(`${bar} [data-gh-tab="lobby"]`).focus(), bar);
	ok(await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle) === 'none', 'no frame round a focused menu item');
	const nav = async (from, to) => { await p.goto(BASE + from, { waitUntil: 'domcontentloaded' }); await sleep(600); await Promise.all([p.waitForNavigation({ waitUntil: 'domcontentloaded' }), p.evaluate((to) => { const a = document.createElement('a'); a.href = to; document.body.append(a); a.click(); }, to)]); await sleep(500); return p.evaluate(() => window.__vt); };
	const t = [await nav('/', '/services/'), await nav('/services/', '/')]; await p.goBack({ waitUntil: 'domcontentloaded' }); await sleep(500); const back = await p.evaluate(() => window.__vt);
	const gb = await nav('/games/tehran-metro/', '/games/');
	console.log('      types:', JSON.stringify([t, back, gb])); ok(t[0] && !t[0].includes('vt-back') && t[1] && t[1].includes('vt-back') && back && back.includes('vt-back') && gb && gb.includes('kc-back'), 'pages know their direction');
	const seen = [];
	for (let i = 0; i < 4; i++) {
		const got = []; const f = (q) => /arcade\/shots|uploads/.test(q.url()) && got.push(q.url()); await p.goto(BASE + (i % 2 ? '/services/' : '/'), { waitUntil: 'load' }); await sleep(700);
		const early = await p.evaluate(() => !!document.querySelector('.kf-game__img')); p.on('request', f);
		await p.evaluate(() => document.querySelector('[data-kf-game]').scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForSelector('.kf-game__img', { timeout: 9000 }).catch(() => {}); await sleep(800); p.off('request', f);
		seen.push(await p.evaluate((early) => ({ early, t: document.querySelector('[data-kf-title]').textContent, href: new URL(document.querySelector('[data-kf-game]').href).pathname }), early));
		if (!i) await p.screenshot({ path: `${OUT}/slide-${n}-footer.png` });
	}
	ok(seen.every((s) => !s.early && /games\/./.test(s.href)) && new Set(seen.map((s) => s.href)).size === 4, 'footer card: another game each time, picture only near the footer', seen); console.log('      ', seen.map((s) => s.t).join('، '));
	ok(!errs.length, 'no script errors', errs); console.log(`${n} ${bad ? bad + ' FAILED' : 'all pass'}`); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
