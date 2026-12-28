/** What Bibo does at every stage of the secret games, and the visit of نینو. Film strips out/story-<name>.png. node gapo-story.test.js [size] [names,…] */
const { launch, BASE, OUT, SIZES, sleep } = require('./_lib');
const [n, w, h, touch] = SIZES.find((s) => s[0] === (process.argv[2] || 'p390'));
const S = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)]));
const G = (open) => S({ kmpr_secrets: ['guard'], kmpr_gapo_story: { open } }), done = { open: 5, done: 1 };
const CASES = {
	poke: {}, hole: G(1), melon: G(2), rain: G(3), bat: G(4), crab: G(5),
	dream: S({ kmpr_secrets: ['guard', 'dream'], kmpr_gapo_story: done }), snake: S({ kmpr_secrets: ['guard', 'dream'], kmpr_gapo_story: done, kmpr_gapo_dream_p: { stars: [3, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0] } }),
	origin: S({ kmpr_secrets: ['guard', 'dream', 'origin'], kmpr_gapo_story: done }), knock: S({ kmpr_secrets: ['guard', 'dream', 'origin'], kmpr_gapo_story: done, kmpr_bibo_free: 1 }),
	versus: S({ kmpr_secrets: ['guard', 'dream', 'origin', 'versus'], kmpr_gapo_story: done, kmpr_bibo_free: 1 }), nino: {},
};
(async () => {
	const b = await launch(); let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t); };
	for (const k of (process.argv[3] || Object.keys(CASES).join()).split(',')) {
		const p = await b.newPage(), errs = [];
		p.on('pageerror', (e) => errs.push(e.message));
		await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
		await p.evaluateOnNewDocument((o, k) => { localStorage.clear(); localStorage.kmpr_arcade_v1 = JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000d2', nickname: 'QC بیبو', games: {}, avatar: { style: 'bibo', hue: 200 } }); Object.assign(localStorage, o); localStorage.kmpr_hub_music = '0'; if (k !== 'nino') { const r = Math.random; let i = 0; } }, CASES[k], k);
		await p.setRequestInterception(true); p.on('request', (r) => (r.method() === 'POST' ? r.abort() : r.continue()));
		await p.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForFunction(() => document.querySelector('[data-gapo] .kc-arm'), { timeout: 40000 });
		await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelector('.kc-parade').scrollIntoView({ block: 'center' }); });
		await sleep(1500);
		await p.evaluate((k) => document.querySelector('[data-parade]').dispatchEvent(new CustomEvent(k === 'nino' ? 'kmpr:gapo-nino' : 'kmpr:gapo-stage')), k);
		const q = k === 'nino' ? 'nino' : 'stage', shots = [], t0 = Date.now(); let began = false, wide = false, st = '', out = false;
		for (;;) {
			const r = await p.$eval('[data-parade]', (e) => { const z = e.getBoundingClientRect(), a = document.querySelector('[data-gapo]').getBoundingClientRect(); return { y: z.bottom - 110 + scrollY, x: a.left, q: e.dataset.quirk, st: e.dataset.stage, wide: document.documentElement.scrollWidth > innerWidth + 1, walking: document.querySelector('[data-gapo] .kc-px').dataset.face === 'walk', armed: !document.querySelector('[data-gapo] .kc-arm').hidden, her: !!document.querySelector('.kc-nino') }; });
			wide = wide || r.wide; if (r.q === q) { began = true; st = r.st; }
			if (r.x < -30 || r.x > w - 10) out = true;
			if ((q === 'nino' ? out && !r.her && began && !r.armed && r.walking && r.x > 0 && r.x < w - 40 && Date.now() - t0 > 14000 : began && r.walking && !r.armed && Date.now() - t0 > 3500) || Date.now() - t0 > (q === 'nino' ? 32000 : 15000)) break;
			const cw = q === 'nino' ? Math.min(w, 390) : 240, cx = q === 'nino' ? Math.max(0, Math.min(w - cw, w <= 400 ? 0 : (r.x < w / 2 ? 0 : w - cw))) : Math.max(0, Math.min(w - cw, r.x - 100));
			shots.push(await p.screenshot({ encoding: 'base64', captureBeyondViewport: false, clip: { x: cx, y: r.y, width: cw, height: 120 } })); await sleep(q === 'nino' ? 330 : 150);
		}
		ok(began && !wide && !errs.length && (q !== 'nino' || out), `${k}: ${q === 'stage' ? st + ' ' : ''}${((Date.now() - t0) / 1000).toFixed(1)} s ${wide ? 'PAGE WIDER ' : ''}${errs.join('|')}`);
		const cw = q === 'nino' ? Math.min(w, 390) : 240, cols = q === 'nino' ? 4 : 5, max = q === 'nino' ? 36 : 25, step = Math.max(1, Math.ceil(shots.length / max));
		const s = await b.newPage(); await s.setViewport({ width: cw * cols, height: Math.ceil(Math.ceil(shots.length / step) / cols) * 124 });
		await s.setContent(`<body style="margin:0;background:#666;display:grid;grid-template-columns:repeat(${cols},${cw}px);row-gap:4px">${shots.filter((_, i) => i % step === 0).map((x) => `<img width=${cw} height=120 src="data:image/png;base64,${x}">`).join('')}`);
		await s.screenshot({ path: `${OUT}/story-${k}.png` }); await s.close(); await p.close();
	}
	console.log(bad ? `${bad} FAILED` : 'all pass'); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
