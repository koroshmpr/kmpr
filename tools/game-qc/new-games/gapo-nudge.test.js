/** He asks for the music: a newcomer is led to the button, who knows it is only pointed at, and then one of his moods.
 *  Strips out/nudge-<mood>.png. node gapo-nudge.test.js [size] [moods,…] */
const { launch, BASE, OUT, SIZES, sleep } = require('./_lib');
const [, w, h, touch] = SIZES.find((s) => s[0] === (process.argv[2] || 'p390'));
const MOODS = (process.argv[3] || 'headset,sing,beg,plead,tap,alone').split(',');
let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t); };
(async () => {
	const b = await launch();
	const open = async (knows) => {
		const p = await b.newPage(), errs = [];
		p.on('pageerror', (e) => errs.push(e.message));
		await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
		await p.evaluateOnNewDocument((knows) => {
			localStorage.clear(); localStorage.kmpr_arcade_v1 = JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000d5', nickname: 'QC بیبو', games: {}, avatar: { style: 'bibo', hue: 200 } }); if (knows) localStorage.kmpr_hub_music = '1';
			// how loud is what leaves the speakers
			const C = window.AudioContext; window.__ac = []; window.AudioContext = class extends C { constructor(...a) { super(...a); const an = super.createAnalyser(); an.fftSize = 2048; an.connect(super.destination); this.__an = an; window.__ac.push(this); } get destination() { return this.__an || super.destination; } };
			window.__loud = () => { let m = 0; window.__ac.forEach((c) => { const d = new Float32Array(2048); c.__an.getFloatTimeDomainData(d); d.forEach((v) => { m = Math.max(m, Math.abs(v)); }); }); return m; };
		}, knows);
		await p.setRequestInterception(true); p.on('request', (r) => (r.method() === 'POST' ? r.abort() : r.continue()));
		await p.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForFunction(() => document.querySelector('[data-gapo] .kc-arm'), { timeout: 40000 });
		await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelector('.kc-parade').scrollIntoView({ block: 'center', behavior: 'instant' }); });
		return [p, errs];
	};
	const press = async (p) => { const e = await p.$('.kc-board [data-kc-music]'), z = await e.boundingBox(); await p.mouse.click(z.x + z.width / 2, z.y + z.height / 2); }; // a real one: it opens the sound
	const S = (p) => p.$eval('[data-parade]', (e) => { const z = e.getBoundingClientRect(), g = document.querySelector('[data-gapo]'), a = document.querySelector('.kc-arm'); return { y: z.bottom - 110 + scrollY, x: g.getBoundingClientRect().left, q: e.dataset.quirk, n: e.dataset.nudge, face: g.querySelector('.kc-px').dataset.face, arm: a.hidden ? '' : a.dataset.kind, loud: window.__loud(), on: document.querySelector('.kc').classList.contains('is-music'), wide: document.documentElement.scrollWidth > innerWidth + 1 }; });
	if (!process.argv[3] || process.argv[3] === 'newcomer') {
		const [p] = await open(false), t0 = Date.now(); let r = {}, log = [];
		while (Date.now() - t0 < 25000 && r.arm !== 'point') { r = await S(p); const l = `${r.q || '-'}/${r.arm || '-'}`; if (log[log.length - 1] !== l) log.push(l); await sleep(150); }
		const off = await p.evaluate(() => { const b = document.querySelector('.kc-board [data-kc-music]').getBoundingClientRect(), g = document.querySelector('[data-gapo]').getBoundingClientRect(); return Math.abs(b.left + b.width / 2 - g.left - g.width / 2); });
		ok(r.arm === 'point' && off < 60 && (await p.evaluate(() => localStorage.kmpr_gapo_asked)) === '1', `newcomer: goes to the button and points down at it, after ${((Date.now() - t0) / 1000).toFixed(1)} s, ${off.toFixed(0)}px beside it, ${log.join(' ')}`);
		await p.screenshot({ path: `${OUT}/nudge-newcomer.png`, captureBeyondViewport: false }); await p.close();
		if (process.argv[3] === 'newcomer') { b.process().kill('SIGKILL'); process.exit(bad); }
	}
	if (!process.argv[3] || MOODS.includes('again')) { // on, off again by hand: half a minute later he asks once more, and again after that
		const [p, errs] = await open(true); await sleep(1300); await press(p); await sleep(2500); const on = (await S(p)).on; await press(p);
		const t0 = Date.now(), at = []; let was = false;
		while (Date.now() - t0 < 140000 && at.length < 2) { const r = await S(p), now = /nudge|point/.test(r.arm); if (now && !was && (!at.length || (Date.now() - t0) / 1000 - at[at.length - 1] > 25)) at.push((Date.now() - t0) / 1000); was = now; await sleep(250); }
		ok(on && at.length === 2 && at[0] > 27 && at[0] < 48 && at[1] - at[0] > 45 && at[1] - at[0] < 95 && !errs.length, `on and off again: asks after ${at.map((x) => x.toFixed(0)).join(' and ')} s`); await p.close();
	}
	for (const m of MOODS.filter((x) => x !== 'again')) {
		const [p, errs] = await open(true); await sleep(1300);
		// a first touch opens the sound; the hub's music would start with it, so it is switched off again
		await press(p); await sleep(900); const song = (await S(p)).loud; if ((await S(p)).on) await press(p); await sleep(3200);
		const quiet = (await S(p)).loud;
		await p.evaluate((m) => document.querySelector('[data-parade]').dispatchEvent(new CustomEvent('kmpr:gapo-nudge', { detail: m })), m);
		const t0 = Date.now(), shots = []; let x0 = null, far = 0, pointed = false, loud = 0, wide = false, after = 0;
		while (Date.now() - t0 < 34000) {
			const r = await S(p); wide = wide || r.wide;
			if (/nudge|point/.test(r.arm) && !r.n) { pointed = true; if (x0 === null) x0 = r.x; far = Math.max(far, Math.abs(r.x - x0)); }
			if (r.n) loud = Math.max(loud, r.loud);
			if (r.n && r.face === 'walk' && !r.arm && Date.now() - t0 > 11000) { after = r.loud; break; }
			const cw = 240; shots.push(await p.screenshot({ encoding: 'base64', captureBeyondViewport: false, clip: { x: Math.max(0, Math.min(w - cw, r.x - 100)), y: r.y, width: cw, height: 120 } })); await sleep(200);
		}
		await sleep(700); after = (await S(p)).loud;
		ok(pointed && far < 3 && !wide && !errs.length, `${m}: points from where he stands, ${((Date.now() - t0) / 1000).toFixed(0)} s ${errs.join('|')}`);
		if (m === 'headset') ok(loud > 0.002 && loud < 0.12 && after < 0.004, `headset: a whisper of a song ${loud.toFixed(3)} (the song itself ${song.toFixed(3)}, before ${quiet.toFixed(3)}, after ${after.toFixed(3)})`);
		const st = Math.max(1, Math.ceil(shots.length / 30)), pick = shots.filter((_, i) => i % st === 0), s = await b.newPage();
		await s.setViewport({ width: 1200, height: Math.ceil(pick.length / 5) * 124 });
		await s.setContent(`<body style="margin:0;background:#666;display:grid;grid-template-columns:repeat(5,240px);row-gap:4px">${pick.map((x) => `<img width=240 height=120 src="data:image/png;base64,${x}">`).join('')}`);
		await s.screenshot({ path: `${OUT}/nudge-${m}.png` }); await s.close(); await p.close();
	}
	if (MOODS.includes('headset')) { // pressing play while he listens: headphones off, the song goes on from the same note
		const [p, errs] = await open(true); await sleep(1300);
		await press(p); await sleep(900); if ((await S(p)).on) await press(p); await sleep(3200);
		await p.evaluate(() => { document.querySelector('[data-parade]').dispatchEvent(new CustomEvent('kmpr:gapo-nudge', { detail: 'headset' })); });
		await p.waitForFunction(() => document.querySelector('.kc-arm:not([hidden]) .is-set'), { timeout: 20000 }); await sleep(2600);
		const shots = [], t0 = Date.now(); await press(p);
		while (Date.now() - t0 < 3600) { const r = await S(p); shots.push(await p.screenshot({ encoding: 'base64', captureBeyondViewport: false, clip: { x: Math.max(0, Math.min(w - 240, r.x - 100)), y: r.y, width: 240, height: 120 } })); await sleep(110); }
		const r = await S(p), off = await p.$eval('[data-parade]', (e) => e.dataset.phones);
		ok(off === 'off' && r.on && r.loud > 0.05 && !errs.length, `play while he listens: headphones off, music ${r.loud.toFixed(2)} ${errs.join('|')}`);
		const s = await b.newPage(); await s.setViewport({ width: 1200, height: Math.ceil(Math.min(30, shots.length) / 5) * 124 });
		await s.setContent(`<body style="margin:0;background:#666;display:grid;grid-template-columns:repeat(5,240px);row-gap:4px">${shots.slice(0, 30).map((x) => `<img width=240 height=120 src="data:image/png;base64,${x}">`).join('')}`);
		await s.screenshot({ path: `${OUT}/nudge-play.png` });
	}
	console.log(bad ? `${bad} FAILED` : 'all pass'); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
