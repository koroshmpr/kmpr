/** The hub's music plays: what does he do in two and a half minutes? Dances with breathers between them, and gets tired. node gapo-party.test.js [size] */
const { launch, BASE, OUT, SIZES, sleep } = require('./_lib');
const [n, w, h, touch] = SIZES.find((s) => s[0] === (process.argv[2] || 'p390'));
let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t); };
(async () => {
	const b = await launch(), p = await b.newPage(), errs = [];
	p.on('pageerror', (e) => errs.push(e.message));
	await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
	await p.evaluateOnNewDocument(() => Object.assign(localStorage, { kmpr_arcade_v1: JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000d7', nickname: 'QC بیبو', games: {} }), kmpr_hub_music: '0' }));
	await p.setRequestInterception(true); p.on('request', (r) => (r.method() === 'POST' ? r.abort() : r.continue()));
	await p.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForFunction(() => document.querySelector('[data-gapo] .kc-arm'), { timeout: 40000 });
	await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelector('.kc-parade').scrollIntoView({ block: 'center', behavior: 'instant' }); window.__log = []; const g = document.querySelector('[data-gapo]'); new MutationObserver(() => __log.push([performance.now() / 1000, g.dataset.move])).observe(g, { attributes: true, attributeFilter: ['data-move'] }); });
	await sleep(1000); const e = await p.$('.kc-board [data-kc-music]'), z = await e.boundingBox(); await p.mouse.click(z.x + z.width / 2, z.y + z.height / 2);
	const t0 = Date.now(); let tired = 0;
	while (Date.now() - t0 < 150000 && !(tired && Date.now() - t0 > 90000)) {
		await p.evaluate(() => { const r = document.querySelector('.kc-parade').getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 60) document.querySelector('.kc-parade').scrollIntoView({ block: 'center', behavior: 'instant' }); });
		const m = await p.$eval('[data-gapo]', (g) => g.dataset.move);
		if (!tired && /pant|sit/.test(m)) { tired = (Date.now() - t0) / 1000; await sleep(1800); const r = await (await p.$('[data-parade]')).boundingBox(); await p.screenshot({ path: `${OUT}/party-${n}-tired.png`, captureBeyondViewport: false, clip: { x: 0, y: r.y - 40, width: w, height: r.height + 60 } }); }
		await sleep(400);
	}
	const log = await p.evaluate(() => __log), REST = ['amble', 'look', 'nod', 'pant', 'sit'], seq = log.map((l) => l[1]);
	console.log('      ', log.map(([t, m], i) => `${m}${log[i + 1] ? ` ${(log[i + 1][0] - t).toFixed(1)}s` : ''}`).join(' · '));
	ok(seq.length > 10 && !seq.some((m, i) => i && !REST.includes(m) && !REST.includes(seq[i - 1])), 'never two dances in a row');
	ok(tired > 42, `gets tired, but late: after ${tired.toFixed(0)} s (TIRED in lib/gapo-clock.js; it used to be about 20)`);
	ok(!errs.length, 'no errors ' + errs.join('|'));
	console.log(n, bad ? `${bad} FAILED` : 'all pass'); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
