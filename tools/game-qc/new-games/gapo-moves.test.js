/** Every dance of Bibo on the stage of his house: film strips, back to normal afterwards. out/moves-<n>.png. node gapo-moves.test.js [size] [names,…] */
const { launch, BASE, OUT, SIZES, sleep } = require('./_lib');
const [, w, h, touch] = SIZES.find((s) => s[0] === (process.argv[2] || 'p390'));
let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t); };
(async () => {
	const b = await launch(), p = await b.newPage(), errs = [];
	p.on('pageerror', (e) => errs.push(e.message));
	await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
	await p.evaluateOnNewDocument(() => Object.assign(localStorage, { kmpr_arcade_v1: JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000d6', nickname: 'QC بیبو', games: {} }), kmpr_secrets: '["guard","dream","origin"]', kmpr_gapo_story: '{"open":5,"done":1}', kmpr_bibo_free: '1', kmpr_hub_music: '0' }));
	await p.setRequestInterception(true); p.on('request', (r) => (r.method() === 'POST' ? r.abort() : r.continue()));
	await p.goto(BASE + '/games/bibo/', { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForFunction(() => document.querySelectorAll('[data-moves] button').length > 9, { timeout: 40000 });
	await p.evaluate(() => document.querySelector('[data-stage]').scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(1200);
	const all = await p.$$eval('[data-moves] button', (a) => a.map((x) => x.dataset.m)), names = process.argv[3] ? process.argv[3].split(',') : all, rows = [];
	for (const m of names) {
		// every frame: how far do the corners of his body and his four limbs go? a jump = far more than a fast move does in that time
		await p.evaluate((m) => {
			const x = document.querySelector('[data-star] .kc-px'), parts = [x, ...x.querySelectorAll('.is-g > path')], was = new Map(); let t = performance.now(), on = true;
			window.__jump = []; window.__dt = []; window.__stopJump = () => { on = false; return window.__jump; };
			const pts = (e) => { const c = new DOMMatrix(getComputedStyle(e).transform.replace('none', '')), k = e === x ? 1 : 4, P = e === x ? [[-20, -40], [20, -40], [-20, 0], [20, 0]] : [[0, 0]]; return P.map(([a, b]) => { const q = c.transformPoint({ x: a, y: b }); return [q.x * k, q.y * k]; }); };
			const f = (now) => { if (!on) return; const dt = Math.max(8, now - t); t = now; window.__dt.push(dt); parts.forEach((e, i) => { const v = pts(e), o = was.get(e); was.set(e, v); if (!o || (i && getComputedStyle(e).visibility === 'hidden')) return; const d = Math.max(...v.map(([a, b], j) => Math.hypot(a - o[j][0], b - o[j][1]))); if (d > 9 + dt * 0.9) window.__jump.push(`${i ? 'limb' + i : 'body'} ${d.toFixed(0)}px in ${dt.toFixed(0)}ms`); }); requestAnimationFrame(f); };
			requestAnimationFrame(f);
			document.querySelector('[data-stage]').dispatchEvent(new CustomEvent('kmpr:bibo-move', { detail: m }));
		}, m);
		const t0 = Date.now(), shots = []; let low = 0;
		const long = { pant: 5300, sit: 8400 }[m] || 3300;
		while (Date.now() - t0 < long) {
			const r = await p.evaluate(() => { const s = document.querySelector('[data-stage]').getBoundingClientRect(), z = document.querySelector('[data-star]').getBoundingClientRect(), x = document.querySelector('[data-star] .kc-px').getBoundingClientRect(); return { x: z.left + z.width / 2, b: s.bottom, over: Math.max(0, x.bottom - z.bottom) }; });
			low = Math.max(low, r.over);
			shots.push(await p.screenshot({ encoding: 'base64', captureBeyondViewport: false, clip: { x: Math.max(0, r.x - 130), y: r.b - 230 + await p.evaluate(() => scrollY), width: 260, height: 232 } })); await sleep(60);
		}
		await p.waitForFunction(() => { const x = document.querySelector('[data-star] .kc-px'); return x.dataset.face === 'front' && !x.querySelector('.kc-prop') && !x.getAnimations({ subtree: true }).length; }, { timeout: 5000 }).catch(() => {});
		const end = await p.evaluate(() => { const x = document.querySelector('[data-star] .kc-px'); return { t: x.style.transform, prop: !!x.querySelector('.kc-prop'), live: x.getAnimations({ subtree: true }).length }; });
		ok(end.t === 'none' && !end.prop && !end.live, `${m}: ends standing ${JSON.stringify(end)}, lowest ${low.toFixed(0)}px`);
		const jumps = await p.evaluate(() => window.__stopJump()); const dt = await p.evaluate(() => window.__dt.sort((a, b) => a - b)[Math.floor(window.__dt.length / 2)]); ok(!jumps.length && dt < 26, `${m}: no jump from one pose to the next (a look every ${dt.toFixed(0)} ms)`); if (jumps.length) console.log('      ', [...new Set(jumps)].slice(0, 5).join(' · '));
		const st = shots.length / 9; rows.push([m, Array.from({ length: 9 }, (_, i) => shots[Math.min(shots.length - 1, Math.floor(i * st))])]);
	}
	ok(!errs.length, 'no errors ' + errs.join('|'));
	const s = await b.newPage(); await s.setViewport({ width: 9 * 140 + 70, height: rows.length * 129 });
	await s.setContent(`<body style="margin:0;background:#888;font:12px Arial">${rows.map(([m, a]) => `<div style="display:flex;height:129px"><b style="width:70px">${m}</b>${a.map((x) => `<img width=140 height=125 src="data:image/png;base64,${x}">`).join('')}</div>`).join('')}`);
	await s.screenshot({ path: `${OUT}/moves${process.argv[4] || ""}.png` });
	console.log(bad ? `${bad} FAILED` : 'all pass'); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
