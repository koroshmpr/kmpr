/** Bibo's fights: each one plays to its end, stays inside the board and takes its gear off. Film strips: out/fight-<name>.png. node gapo-fights.test.js [p390|d1280] */
const { launch, BASE, OUT, SIZES, sleep } = require('./_lib');
const [n, w, h, touch] = SIZES.find((s) => s[0] === (process.argv[2] || 'p390'));
(async () => {
	const b = await launch(), p = await b.newPage(), errs = [];
	let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t); };
	p.on('pageerror', (e) => errs.push(e.message));
	await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
	await p.evaluateOnNewDocument(() => { localStorage.kmpr_arcade_v1 = JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000d1', nickname: 'QC بیبو', games: {}, avatar: { style: 'bot', hue: 200 } }); });
	await p.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForFunction(() => document.querySelector('[data-gapo] .kc-arm'), { timeout: 40000 });
	await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelector('.kc-parade').scrollIntoView({ block: 'center' }); });
	await sleep(2600);
	const strip = await b.newPage();
	for (const k of ['boxer', 'karate', 'crane', 'ninja', 'sumo']) {
		await p.evaluate((k) => { const r = document.querySelector('[data-parade]'); window.__in = true; window.__t = setInterval(() => { const a = document.querySelector('[data-gapo]').getBoundingClientRect(), q = r.getBoundingClientRect(); if (a.left < q.left - 2 || a.right > q.right + 2) window.__in = [a.left, a.right]; }, 60); r.dispatchEvent(new CustomEvent('kmpr:gapo-do', { detail: k })); }, k);
		const shots = [], t0 = Date.now(); let worn = false;
		for (;;) {
			const r = await p.$eval('[data-parade]', (e) => { const q = e.getBoundingClientRect(), a = document.querySelector('[data-gapo]').getBoundingClientRect(); return { x: Math.max(0, Math.min(innerWidth - 200, a.left - 80)), y: q.bottom - 110, sy: scrollY, on: !e.querySelector('.kc-arm').hidden, kind: e.querySelector('.kc-arm').dataset.kind }; });
			if (r.on && r.kind === k) worn = true;
			if ((worn && !r.on) || Date.now() - t0 > 14000) break;
			shots.push(await p.screenshot({ encoding: 'base64', clip: { x: r.x, y: r.y + r.sy, width: 200, height: 120 } }));
			await sleep(110);
		}
		const inside = await p.evaluate(() => { clearInterval(window.__t); return window.__in; });
		ok(worn && Date.now() - t0 < 13500 && inside === true, `${k}: ${((Date.now() - t0) / 1000).toFixed(1)} s ${inside === true ? '' : JSON.stringify(inside)}`);
		const step = Math.max(1, Math.ceil(shots.length / 20));
		await strip.setViewport({ width: 1000, height: 480 });
		await strip.setContent(`<body style="margin:0;background:#333;display:grid;grid-template-columns:repeat(5,200px)">${shots.filter((_, i) => i % step === 0).map((s) => `<img width=200 height=120 src="data:image/png;base64,${s}">`).join('')}`);
		await strip.screenshot({ path: `${OUT}/fight-${k}.png` });
		await p.bringToFront(); await sleep(500);
	}
	const seen = new Set();
	for (let i = 0; i < 4; i++) { await p.evaluate(() => document.querySelector('[data-gapo]').click()); await sleep(400); seen.add(await p.$eval('[data-parade]', (e) => e.dataset.act)); await p.waitForFunction(() => document.querySelector('[data-gapo] .kc-arm').hidden, { timeout: 15000 }); await sleep(1800); }
	console.log('touches gave:', [...seen].join('، '));
	ok(!errs.length, 'no script errors ' + errs.join('|'));
	console.log(bad ? `${bad} FAILED` : 'all pass'); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
