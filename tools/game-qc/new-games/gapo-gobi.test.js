/**
 * «گوبی» comes for Bibo, and what must never go wrong around it. node gapo-gobi.test.js [320|360|390|480|1280] [cases,…]
 *  scene   from both sides, music on and off: far edge, hand, prop falls, the line about the music, both gone, back happy. Strip out/gobi-<case>-<width>.png
 *  off     music switched off while he is away: he asks why, goes to the button and points DOWN at it
 *  cut     strip scrolled away, tab hidden, a dialog, a touch, a new width: nothing breaks, nobody stays behind
 *  nino    no broken heart unless she was really seen (old memory, strip off the screen), and still one when she was
 *  point   the finger towards the music button from every place on the board, also after the phone is turned
 */
const { launch, sleep, OUT } = require('./_lib');
const { hub, center, fire, press, strip, sheet, eye, eyeEnd } = require('./_gapo');
const w = +(process.argv[2] || 390), cases = (process.argv[3] || 'scene,off,cut,nino,point').split(',');
let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t); };
const state = (p) => p.$eval('[data-parade]', (e) => { const g = document.querySelector('[data-gapo]'), z = g.getBoundingClientRect(), f = e.querySelector('.kc-gobi'), a = g.querySelector('.kc-arm'), say = e.querySelector('[data-gapo-say]'), W = document.documentElement.clientWidth; return { x: Math.round(z.left), step: e.dataset.gobi || '', q: e.dataset.quirk, face: g.querySelector('.kc-px').dataset.face, blue: g.querySelector('.kc-px').hasAttribute('data-blue'), arm: a.hidden ? '' : a.dataset.kind, way: a.hidden ? '' : a.dataset.way, him: f && !f.hidden ? Math.round(f.getBoundingClientRect().left) : null, drop: !!e.querySelector('.kc-drop'), say: say.hidden ? '' : (say.querySelector('small') || {}).textContent || say.dataset.mood, on: document.querySelector('.kc').classList.contains('is-music'), wide: document.documentElement.scrollWidth > innerWidth + 1, W, left: e.querySelectorAll('.kc-gobi, .kc-nino, .kc-drop').length }; });
const until = async (p, f, ms, each) => { const t = Date.now(); let s; do { s = await state(p); if (each) await each(s); if (f(s)) return s; await sleep(60); } while (Date.now() - t < ms); return null; };
const ABC = { kmpr_bibo_abc: '1' };
(async () => {
	const b = await launch();
	if (cases.includes('scene')) for (const [side, on] of [['left', true], ['right', false]]) {
		const { p, errs, W } = await hub(b, w, { store: ABC, dsf: 1.5 }), shots = [], steps = [], said = new Set();
		if (on) { await press(p); await sleep(1500); }
		await fire(p, 'kmpr:gapo-at', side === 'left' ? 60 : W - 100);
		await sleep(300); await eye(p); const at = (await state(p)).x, right = at + 20 > W / 2;
		await fire(p, 'kmpr:gapo-gobi');
		const t0 = Date.now(); let him = null, fell = false, wide = false, gone = false, out = null, mid = null;
		const end = await until(p, (s) => s.step === '' && steps.length > 3, 45000, async (s) => {
			if (s.step && steps[steps.length - 1] !== s.step) steps.push(s.step);
			if (s.step === 'wave' && him === null) him = s.him;
			if (s.drop && s.step === 'glad') fell = true; if (s.say) said.add(s.say); wide = wide || s.wide;
			if (s.step === 'tell' && s.arm && mid === null) { mid = s; out = await eyeEnd(p); }
			if (s.step === 'away' && (s.x > W || s.x < -39)) gone = true;
			if (s.step !== 'away' || shots.length % 5 === 0) shots.push([`${((Date.now() - t0) / 1000).toFixed(1)} s ${s.step}`, await strip(p, 110, 34)]); else shots.length && await sleep(150);
		});
		const n = `${w} ${side}, music ${on ? 'on' : 'off'}`;
		ok(end && steps.join() === 'peek,wave,glad,tell,away,back', `${n}: ${steps.join(' > ')} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
		ok(him !== null && (right ? him < 12 : him > W - 52), `${n}: he at ${at}, Gobi at the other edge (${him})`);
		ok(fell, `${n}: what he held falls down`); ok(gone, `${n}: both leave the page`);
		ok([...said].some((x) => (on ? /آهنگ دست خودت/ : /خواستی آهنگ را روشن کن/).test(x)) && [...said].some((x) => /چه بازی/.test(x)), `${n}: says «${[...said].filter((x) => x.length > 6).join('» «')}»`);
		ok(out && out.l <= 1 && out.r <= 1, `${n}: he and his things stay on the page until he leaves ${JSON.stringify(out)}`);
		const s = await state(p); ok(!s.left && !wide && !errs.length && s.on === on, `${n}: nobody left behind, music untouched ${errs.join('|')}`);
		const st = Math.max(1, Math.ceil(shots.length / 40)); await sheet(b, `${OUT}/gobi-${side}-${w}.png`, shots.filter((_, i) => i % st === 0), W > 500 ? 640 : W, W > 500 ? 72 : 144, W > 500 ? 2 : 4);
		await p.close();
	}
	if (cases.includes('off')) {
		const { p, errs, W } = await hub(b, w, { store: ABC, dsf: 1.5 }), said = new Set(), shots = [];
		await press(p); await sleep(1500); await fire(p, 'kmpr:gapo-at', W - 90); await sleep(200); await fire(p, 'kmpr:gapo-gobi');
		await until(p, (s) => s.step === 'away', 30000); await sleep(900); await press(p); const off = !(await state(p)).on;
		const s = await until(p, (x) => x.arm === 'point', 30000, async (x) => { if (x.say) said.add(x.say); if (x.q === 'miss' || x.step === 'back') shots.push([x.q + ' ' + x.step, await strip(p, 110, 60)]); });
		await sleep(500); shots.push(['points', await strip(p, 110, 60)]);
		ok(off && [...said].some((x) => /چرا آهنگ را خاموش کردی/.test(x)), `${w} music switched off meanwhile: «${[...said].filter((x) => x.length > 6).join('» «')}»`);
		ok(s && s.way === '0', `${w} then he stands at the button and points down (${s && s.way})`); ok(!(await state(p)).on && !errs.length, 'he never touches the music himself ' + errs.join('|'));
		await sheet(b, `${OUT}/gobi-off-${w}.png`, shots.filter((_, i) => i % Math.ceil(shots.length / 20) === 0 || i === shots.length - 1), W > 500 ? 640 : W, W > 500 ? 85 : 170, W > 500 ? 2 : 4); await p.close();
	}
	if (cases.includes('cut')) {
		const { p, errs, W, H, touch } = await hub(b, w, { store: ABC, dsf: 1 });
		const calm = async (n, back) => { const s = await until(p, (x) => !x.step && !x.left, 3000); await back(); await sleep(1400); const e = await until(p, (x) => (x.face === 'walk' || x.q !== 'gobi') && x.x > -5 && x.x < W - 35, 6000); ok(s && e && !errs.length, `${w} ${n}: ends at once, nobody left, he carries on ${errs.join('|')}`); };
		for (const at of ['wave', 'tell', 'away']) {
			await center(p); await sleep(500); await fire(p, 'kmpr:gapo-gobi'); await until(p, (s) => s.step === at, 30000);
			await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await calm(`strip scrolled away during «${at}»`, () => center(p));
		}
		await fire(p, 'kmpr:gapo-gobi'); await until(p, (s) => s.step === 'glad', 30000);
		await p.evaluate(() => { const d = document.createElement('dialog'); d.id = 'qc'; d.textContent = 'x'; document.body.append(d); d.showModal(); }); await calm('a dialog opens', () => p.evaluate(() => document.getElementById('qc').remove()));
		await p.evaluate(() => { const d = document.createElement('dialog'); d.id = 'qc'; document.body.append(d); d.showModal(); }); await fire(p, 'kmpr:gapo-gobi'); await sleep(500); ok(!(await state(p)).step, `${w} he does not come while a dialog is open`); await p.evaluate(() => document.getElementById('qc').remove());
		await sleep(500); await fire(p, 'kmpr:gapo-gobi'); await until(p, (s) => s.step === 'wave', 30000);
		await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await calm('tab goes to the back', () => p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }));
		await fire(p, 'kmpr:gapo-gobi'); const seq = [];
		await until(p, (s) => s.step === 'back', 45000, async (s) => { if (s.step && seq[seq.length - 1] !== s.step) { seq.push(s.step); await p.evaluate(() => document.querySelector('[data-gapo]').click()); await p.evaluate(() => document.querySelector('[data-gapo]').click()); } }); await until(p, (s) => !s.step, 9000);
		ok(seq.join() === 'peek,wave,glad,tell,away,back' && !(await state(p)).left && !(await p.$('dialog[open]')), `${w} touched all the way through: ${seq.join(' > ')}`);
		if (touch) { await fire(p, 'kmpr:gapo-gobi'); await until(p, (s) => s.step === 'tell', 30000); await p.setViewport({ width: H, height: W, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); await sleep(500); const s = await state(p); ok(!s.left && !s.step && s.x < H, `${w} phone turned half-way: over (${s.x})`); await p.setViewport({ width: W, height: H, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); await center(p); await sleep(600); const e = await state(p); ok(e.x >= -1 && e.x <= W - 39, `${w} turned back: he is on the page (${e.x})`); }
		await p.close();
	}
	if (cases.includes('nino')) {
		const old = JSON.stringify({ t: 900, next: 99999, met: 2, ache: 100, gap: 80 });
		{ // a memory of last week, nobody seen today
			const { p } = await hub(b, w, { store: { kmpr_gapo_nino: old }, speed: 5, dsf: 1 }); let hurt = 0; const t = Date.now(), moods = new Set();
			while (Date.now() - t < 14000) { const s = await state(p); if (s.blue || s.q === 'pang' || s.q === 'blue') hurt++; moods.add(s.q); await sleep(60); }
			ok(!hurt && moods.size > 2, `${w} she came some other day: no broken heart in ${moods.size} moods`); await p.close();
		}
		{ // the strip is just above the screen when she is due
			const { p } = await hub(b, w, { dsf: 1 }); await p.evaluate(() => { const z = document.querySelector('.kc-parade').getBoundingClientRect(); scrollBy({ top: z.bottom + 30, behavior: 'instant' }); }); await sleep(400);
			await fire(p, 'kmpr:gapo-nino'); await sleep(2500); await center(p); let hurt = 0; for (let i = 0; i < 60; i++) { const s = await state(p); if (s.blue || s.q === 'blue' || s.arm === 'story') hurt++; await sleep(80); }
			ok(!hurt, `${w} strip above the screen: she does not come, he is not sad`);
			await fire(p, 'kmpr:gapo-nino'); await sleep(700); const came = !!(await p.$('.kc-nino')); await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await sleep(900); await center(p); hurt = 0; for (let i = 0; i < 60; i++) { const s = await state(p); if (s.blue || s.q === 'blue' || s.arm === 'story') hurt++; await sleep(80); }
			ok(came && !hurt && !(await p.$('.kc-nino')), `${w} scrolled away before she was properly seen: no sad scene`); await p.close();
		}
		{ const { p } = await hub(b, w, { dsf: 1 }); await fire(p, 'kmpr:gapo-nino'); const s = await until(p, (x) => x.blue, 45000); ok(s && s.q === 'blue' && (await p.evaluate(() => !!sessionStorage.kmpr_gapo_saw)), `${w} seen from beginning to end: his heart breaks`); await p.close(); }
	}
	if (cases.includes('point')) {
		const { p, W, H, touch } = await hub(b, w, { dsf: 2, store: { kmpr_hub_music: '1' }, music: null }), shots = [], log = []; let wrong = 0;
		const geo = () => p.evaluate(() => { const m = document.querySelector('.kc-board [data-kc-music]').getBoundingClientRect(), g = document.querySelector('[data-gapo]').getBoundingClientRect(), a = document.querySelector('.kc-arm'), f = a.firstElementChild.getBoundingClientRect(); return { way: +a.dataset.way, m: [m.left, m.right], g: g.left + g.width / 2, f: [f.left, f.right], W: document.documentElement.clientWidth }; });
		const check = (r, n) => { const mid = (r.f[0] + r.f[1]) / 2, fine = r.f[0] >= -1 && r.f[1] <= r.W + 1 && (r.way === 0 ? mid > r.m[0] && mid < r.m[1] : r.way < 0 ? r.m[1] < r.f[0] + 14 : r.m[0] > r.f[1] - 14); if (!fine) wrong++; log.push(`${n}:${r.way === 0 ? 'down' : r.way < 0 ? 'left' : 'right'}${fine ? '' : ' WRONG ' + JSON.stringify(r)}`); };
		const places = [0, 40, 80, 120, 160, 200, W - 50].filter((x, i, a) => x < W - 40 && a.indexOf(x) === i);
		for (const x of places) {
			await fire(p, 'kmpr:gapo-at', x); await sleep(60); await fire(p, 'kmpr:gapo-nudge', 'tap');
			await until(p, (s) => s.arm === 'nudge' || s.arm === 'point', 12000); await sleep(420); check(await geo(), x);
			shots.push([`stood at ${x}`, await strip(p, 110, 60)]);
		}
		if (touch) { // turned while he points
			await fire(p, 'kmpr:gapo-at', W - 60); await fire(p, 'kmpr:gapo-nudge', 'tap'); await until(p, (s) => s.arm === 'nudge' || s.arm === 'point', 12000);
			for (const [a, c] of [[H, W], [W, H]]) { await p.setViewport({ width: a, height: c, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await center(p); await sleep(300); const gone = await state(p); if (gone.x < -1 || gone.x > a - 39) { wrong++; log.push('OUT ' + gone.x); } const s = await until(p, (x) => x.arm === 'nudge' || x.arm === 'point', 15000); await sleep(420); if (s) check(await geo(), `turned to ${a}`); else { wrong++; log.push('did not ask again'); } }
		}
		ok(!wrong, `${w} finger: ${log.join(', ')}`); await sheet(b, `${OUT}/gobi-point-${w}.png`, shots, W > 500 ? 640 : W, W > 500 ? 85 : 170, W > 500 ? 2 : 4); await p.close();
	}
	console.log(w, bad ? `${bad} FAILED` : 'all pass'); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
