/**
 * Secret game «بادیگارد بیبو» on the hub: opens the built chunk, then real taps and keys play it, with its sound on.
 *   NODE_PATH=../../korosh-qc/node_modules node gapo-guard.test.js [p360 p390 l844 d1280] [--shots]
 * QC_DEV=1: tests the sources (bundled in memory) instead of the built chunk, so nothing has to be built.
 * Checks: every hazard with one tap or key; doing nothing loses; touching him in every level, during a hazard and in endless
 * never costs a heart; a good bodyguard finishes all five levels; the last scene, the card, what is kept (progress, best score,
 * mute); endless ends with one hit; never more than one song; pause, close, reopen; layout; smoothness at 4× CPU slowdown.
 */
const fs = require('fs');
const path = require('path');
const { launch, SIZES, OUT, BASE, sleep } = require('./_lib');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--')), shots = process.argv.includes('--shots');
const dir = path.join(__dirname, '../../../themes/kmpr/public/js/games/chunks');
const URL_ = `/wp-content/themes/kmpr/public/js/games/chunks/${path.basename(JSON.parse(fs.readFileSync(path.join(dir, '../files.json'), 'utf8')).lazy['secret/gapo-guard'][0])}`; // not the first in the folder: the chunks of the release before stay there
const THEME = path.join(__dirname, '../../../themes/kmpr');
const DEV = process.env.QC_DEV && [require('child_process').execFileSync('npx', ['esbuild', 'javascript/games/secret/gapo-guard.js', '--bundle', '--format=esm', '--log-level=error'], { cwd: THEME, maxBuffer: 1e8 }), fs.readFileSync(path.join(THEME, 'tailwind/custom/games/gapo-guard.css'))];
let fails = 0;
const ok = (c, t, x = '') => { if (!c) fails++; console.log(`${c ? '  ok  ' : ' FAIL '} ${t} ${x}`); };
const KINDS = { hole: 1, crate: 1, puddle: 1, dog: 1, branch: 1, crab: 1, melon: 3, bat: 3 };

(async () => {
	const b = await launch();
	process.on('unhandledRejection', (e) => { console.log(' FAIL  broke off:', e && e.message); b.process().kill('SIGKILL'); process.exit(1); });
	for (const [name, w, h, touch] of SIZES.filter(([n]) => n !== 't768' && (!only.length || only.includes(n)))) {
		console.log(`== ${name}`);
		const page = await b.newPage(), errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load/.test(m.text()) && errors.push(m.text()));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		await page.evaluateOnNewDocument(() => { localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: '11111111-2222-4333-8444-555555555555', nickname: 'QC', hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 }, recent: [] })); if (!sessionStorage.qc) { sessionStorage.qc = 1; Object.keys(localStorage).filter((k) => k.startsWith('kmpr_gapo')).forEach((k) => localStorage.removeItem(k)); localStorage.setItem('kmpr_gapo_mute', '0'); } });
		if (DEV) {
			await page.setBypassServiceWorker(true);
			await page.setRequestInterception(true);
			page.on('request', (r) => (/chunks\/gapo-guard-/.test(r.url()) ? r.respond({ contentType: 'text/javascript', body: DEV[0] }) : /gapo-guard\.css/.test(r.url()) ? r.respond({ contentType: 'text/css', body: DEV[1] }) : r.continue()));
		}
		await page.goto(`${BASE}/games/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
		await sleep(1500);
		await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); scrollTo({ top: 500, behavior: 'instant' }); });
		await page.mouse.click(3, 3);
		const open = (keep = false) => page.evaluate(async (u, keep) => { const m = await import(u); const a = document.querySelector('a[href]'); a.focus({ preventScroll: true }); Object.assign(window, { __a: a, __y: scrollY, __closed: 0 }); if (!keep) window.__rep = []; dispatchEvent(new CustomEvent('kmpr:hub-hush', { detail: true })); await m.open({ onClose: () => window.__closed++, report: (r) => window.__rep.push(r) }); window.__tr ||= setInterval(() => { const d = document.querySelector('.gg'); if (d) window.__max = Math.max(window.__max || 0, d.kmprSound.tracks); }, 20); }, URL_, keep);
		const st = () => page.evaluate(() => { const d = document.querySelector('.gg'), g = d.kmprDebug, k = d.kmprSound; return { on: k.on, tracks: k.tracks, track: k.track, ...(g && { phase: g.s.phase, W: g.s.W, x: g.s.x, hearts: g.s.hearts, saved: g.s.saved, hold: g.s.hold, cards: g.s.cards, line: g.line }) }; });
		const shot = (l) => shots && page.screenshot({ path: path.join(OUT, `gapo-guard-${name}-${l}.png`) });
		const tap = async (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
		const click = (q) => page.evaluate((q) => document.querySelector('.gg ' + q).click(), q);
		const fits = (q) => page.evaluate((q) => [...document.querySelectorAll('.gg ' + q)].filter((e) => e.offsetParent).every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && (e.tagName !== 'BUTTON' || (r.width >= 44 && r.height >= 44)); }), q);
		/** runs the game faster than real time; each: body of a function called at every step (g) */
		const skip = (sec, each = '') => page.evaluate((sec, each) => { const g = document.querySelector('.gg').kmprDebug, f = new Function('g', each); for (let i = 0; i < sec * 30 && !g.s.cards; i++) { f(g); g.step(1 / 30); g.draw(); } }, sec, each);
		const BOT = "for (const h of g.hazards) if (h.st === 'wait' && h.k !== 'rain' && h.n - g.s.W < 2.2) g.act(h); g.key(2, g.hazards.some((h) => h.k === 'rain' && h.n - g.s.W < 0.8 && h.n - g.s.W > -8.2));";
		/** a level (5: endless) from its first step, on an empty road */
		const fresh = async (i) => { await page.evaluate((i) => { const d = document.querySelector('.gg'); if (!d.classList.contains('is-menu')) d.querySelector('[data-leave]').click(); const o = JSON.parse(localStorage.kmpr_gapo_story || '{}'); localStorage.kmpr_gapo_story = JSON.stringify({ ...o, open: 5 }); d.querySelector('[data-leave]').click(); d.querySelector(i === 5 ? '[data-endless]' : `[data-level="${i}"]`).click(); const g = d.kmprDebug; for (let n = 0; n < 90 && g.s.phase === 'open'; n++) g.step(1 / 30); g.skip(6); g.empty(); }, i); };
		const middle = (k) => page.evaluate((k) => { const d = document.querySelector('.gg'), g = d.kmprDebug; if (k === 'me') { const r = d.querySelector('.gg-him').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; } const h = g.hazards.find((q) => q.k === k && q.st === 'wait'); if (!h) return null; const z = d.querySelector('.gg-w').clientWidth / d.querySelector('.gg-w').width, [a, c, e, f] = g.rect(h); return [(a + e / 2) * z, (c + f / 2) * z]; }, k);

		await open();
		await sleep(900);
		await shot('menu');
		ok(await page.evaluate(() => document.querySelector('.gg').open && document.documentElement.style.overflow === 'hidden' && getComputedStyle(document.querySelector('.gg')).position === 'fixed'), 'opens full screen, page locked, styled');
		ok((await fits('button')) && (await fits('.gg-menu')), 'start screen fits, targets ≥ 44px');
		ok(await page.evaluate(() => [...document.querySelectorAll('.gg [data-level]')].map((q) => +q.disabled).join('') === '01111'), 'only level 1 is open at first');

		// a new player: the first level in real time for a while
		await click('[data-story]');
		await sleep(700);
		ok((await st()).tracks === 0, 'quiet before he puts his headphones on');
		await sleep(2600);
		await shot('walk');
		let z = await st();
		ok(z.phase === 'walk' && z.tracks === 1 && z.track === 0 && z.x > 20, 'headphones on, music, he walks', JSON.stringify([z.phase, z.tracks, z.x.toFixed(0)]));
		ok((await fits('button')) && (await fits('.gg-num')) && (await fits('.gg-line')), 'game screen fits');
		const drift = await page.evaluate(() => { const d = document.querySelector('.gg'), k = d.kmprSound.beat(), B = d.kmprDebug.s.B, e = k - B; return Math.abs(e - Math.round(e)); });
		ok(drift < 0.12, 'he walks on the beat', `off by ${drift.toFixed(3)} beats`);

		// the first hole of a new player: he waits there until somebody helps, however long that takes
		await skip(12);
		const les = await page.evaluate(() => { const g = document.querySelector('.gg').kmprDebug; return { wait: g.s.wait, hearts: g.s.hearts, W: g.s.W, line: g.line, marked: g.marked().map((h) => h.k).join(), haze: Number(getComputedStyle(document.querySelector('.gg-haze')).opacity) }; });
		await shot('lesson');
		ok(les.wait && les.hearts === 3 && les.marked === 'hole' && /تخته/.test(les.line) && les.haze > 0.5, 'first hole: he waits, only it is marked, the street is dimmed', JSON.stringify(les));
		await tap(...(await middle('hole')));
		await sleep(700);
		z = await st();
		ok(z.saved === 1 && z.hearts === 3 && z.W > les.W, 'one tap and he walks on', JSON.stringify([z.saved, z.W.toFixed(1)]));

		// every hazard, one real tap (keys on the desktop, every other one)
		let i = 0;
		for (const k of Object.keys(KINDS)) {
			await fresh(3);
			await page.evaluate((k) => { const g = document.querySelector('.gg').kmprDebug; g.add(k, g.s.W + 4); }, k);
			await skip(k === 'melon' || k === 'bat' ? 1 : 0.6);
			await sleep(120);
			const p = await middle(k);
			if (!touch && i++ % 2) await page.keyboard.press(String(KINDS[k])); else if (p) await tap(...p);
			await sleep(60);
			const a = await st();
			await shot(k);
			await page.evaluate(() => document.querySelector('.gg').kmprDebug.empty(true));
			await skip(4);
			z = await st();
			ok(a.saved === 1 && z.hearts === 3, `${k}: one tap saves him`, JSON.stringify([a.saved, z.hearts]));
		}
		for (const k of [...Object.keys(KINDS), 'rain']) {
			await fresh(3);
			await page.evaluate((k) => { const g = document.querySelector('.gg').kmprDebug; g.add(k, g.s.W + 3); g.empty(true); }, k);
			await skip(9);
			z = await st();
			ok(z.hearts === 2 && z.saved === 0, `${k}: hurts when nobody helps`, JSON.stringify([z.hearts, z.saved]));
		}
		// rain: a finger (or the mouse) held beside him
		await fresh(3);
		await page.evaluate(() => { const g = document.querySelector('.gg').kmprDebug; g.add('rain', g.s.W + 1); });
		{ const [x, y] = await middle('me'); if (touch) await page.touchscreen.touchStart(x + 20, y - 30); else await page.mouse.move(x + 20, y - 30); await sleep(1500); await shot('rain'); await skip(7); if (touch) await page.touchscreen.touchEnd(); else await page.mouse.move(w - 5, h / 2); }
		z = await st();
		ok(z.hearts === 3 && z.saved >= 1, 'rain: the umbrella keeps him dry', JSON.stringify([z.hearts, z.saved]));

		// touching him: in every level, with something right in front of him, and in the endless walk
		const did = [];
		for (const lv of [0, 1, 2, 3, 4, 5]) {
			await fresh(lv);
			await page.evaluate(() => { const g = document.querySelector('.gg').kmprDebug; g.add('hole', g.s.W + 3.2); });
			await skip(0.2);
			const before = await st(), t0 = Date.now();
			await tap(...(await middle('me')));
			await sleep(450);
			const mid = await st(), act = await page.evaluate(() => [document.querySelector('.gg-him .kc-px').dataset.face, document.querySelector('.gg').kmprBibo.last, !document.querySelector('.gg-him .kc-parade__say').hidden]);
			await shot('touch-' + lv);
			await page.waitForFunction(() => document.querySelector('.gg').kmprDebug.s.hold === 0, { timeout: 4000 });
			const took = Date.now() - t0;
			await page.evaluate(() => { const g = document.querySelector('.gg').kmprDebug; g.act(g.hazards.find((q) => q.k === 'hole')); });
			const after = await page.evaluate(() => [document.querySelector('.gg').kmprBibo.mode, document.querySelector('.gg-him').getAnimations().length]);
			await skip(2);
			z = await st();
			did.push(act[1]);
			ok(mid.hold > 0 && act[2] && z.hearts === before.hearts && z.saved === 1 && z.x > mid.x && took < 2700 && after[0] === 'walk', `touched in ${lv === 5 ? 'endless' : 'level ' + (lv + 1)}: ${act[1]}, everything waits, he walks on`, JSON.stringify([took + 'ms', z.hearts]));
		}
		ok(new Set(did).size === did.length, 'his reactions differ');

		// a good bodyguard, all levels; then the scene, the card and what is kept
		await page.evaluate(() => { document.querySelector('.gg [data-leave]').click(); ['kmpr_gapo_story', 'kmpr_gapo_guard'].forEach((k) => localStorage.removeItem(k)); document.querySelector('.gg [data-leave]').click(); window.__rep = []; });
		for (let lv = 0; lv < 5; lv++) {
			await click(lv ? '[data-again]' : '[data-story]');
			await skip(100, BOT + "if (g.s.phase === 'end') g.s.cards = true;");
			await page.evaluate(() => { document.querySelector('.gg').kmprDebug.s.cards = false; });
			z = await st();
			const kept = await page.evaluate(() => JSON.parse(localStorage.kmpr_gapo_story));
			ok(z.phase === 'end' && z.hearts >= 2 && z.saved > 12 && kept.open === Math.min(5, lv + 2), `level ${lv + 1}: can be won`, JSON.stringify([z.hearts, z.saved, kept.open]));
			if (lv === 0 || lv === 4) { for (let j = 0; j < 9; j++) { await sleep(900); await shot(`end${lv + 1}-${j}`); if ((await st()).tracks > 1) ok(false, 'one song in the last scene'); } await skip(3); } else { await sleep(300); await skip(1.2); const [x, y] = [24, h * 0.62]; await tap(x, y); await skip(0.9); await tap(x, y); await skip(1); }
			z = await st();
			ok(z.cards && (await page.evaluate(() => !document.querySelector('.gg-end').hidden)) && (await fits('.gg-end')) && (await fits('.gg-end button')), `level ${lv + 1}: he understands, card${lv && lv < 4 ? ' (scene skipped by a tap)' : ''}`);
			await shot('card' + (lv + 1));
		}
		const rep = await page.evaluate(() => [window.__rep, Number(localStorage.kmpr_gapo_guard)]);
		ok(rep[0].length === 5 && rep[0].map((r) => r.stage).join('') === '12345' && rep[0][4].score === rep[1] && rep[1] > 100, 'reports: one for each level', JSON.stringify(rep));

		// endless: one hit is enough
		await click('[data-again]');
		await skip(150, BOT);
		z = await st();
		ok(z.phase === 'walk' && z.hearts === 1 && z.W > 200, 'endless: places change, goes on', JSON.stringify([z.W.toFixed(0), z.saved]));
		await sleep(700);
		ok((await st()).tracks === 1, 'endless: one song', String((await st()).track));
		await shot('endless');
		await skip(40);
		z = await st();
		const far = await page.evaluate(() => [JSON.parse(localStorage.kmpr_gapo_story).far, window.__rep.length, window.__rep[5], Number(localStorage.kmpr_gapo_guard)]);
		ok(z.cards && z.hearts === 0 && far[0] === Math.floor(z.x / 10) && far[1] === 6 && far[2].stage === 6 && far[2].score === far[3], 'endless: one hit ends it, distance kept, reported', JSON.stringify(far));
		await shot('endless-card');

		// losing a level starts that level again
		await click('[data-leave]');
		await click('[data-level="1"]');
		await skip(60);
		z = await st();
		ok(z.cards && z.phase === 'lost' && z.W < 60 && (await page.evaluate(() => document.querySelector('.gg [data-again]').dataset.go === '1')), 'doing nothing loses, and the same level starts again', `beat ${z.W.toFixed(0)}`);

		// one song whatever happens; mute is remembered; a hidden tab is silent
		for (const q of ['[data-again]', '[data-leave]', '[data-endless]', '.gg-mute', '.gg-mute', '[data-leave]', '[data-story]']) { await click(q); await sleep(350); if (/again|endless|story/.test(q)) await skip(2); }
		await sleep(900);
		ok((await st()).tracks === 1, 'one song after restart, mode change and mute');
		const hide = (v) => page.evaluate((v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
		await hide(true);
		await sleep(150);
		z = await st();
		ok(z.tracks === 0 && (await page.evaluate(() => !document.querySelector('.gg-wait').hidden)), 'hidden tab: silent and waiting');
		await hide(false);
		await click('.gg-wait');
		await sleep(700);
		ok((await st()).tracks === 1, 'and on again');
		await click('.gg-mute');
		await sleep(100);
		z = await st();
		ok(z.tracks === 0 && !z.on, 'mute');
		await page.keyboard.press('Escape');
		await sleep(350);
		ok(await page.evaluate(() => !document.querySelector('.gg') && window.__closed === 1 && document.activeElement === window.__a && Math.abs(scrollY - window.__y) < 2 && !document.documentElement.style.overflow), 'Esc closes, focus and scroll given back');
		await open(true);
		await sleep(500);
		z = await st();
		ok(!z.on && z.tracks === 0 && (await page.evaluate(() => [...document.querySelectorAll('.gg [data-level]')].every((q) => !q.disabled) && /رکورد/.test(document.querySelector('.gg [data-endless] small').textContent))), 'reopened: still muted, progress and record are there');
		await click('.gg-mute');
		await click('[data-story]');
		await sleep(2600);
		ok((await page.evaluate(() => window.__max)) === 1, 'never two songs at once in the whole test');

		// smoothness: frames as they come, sound on, the processor four times slower
		const cdp = await page.createCDPSession();
		await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
		await sleep(700);
		const r = await page.evaluate(() => new Promise((res) => { const g = document.querySelector('.gg').kmprDebug, F = [], X = []; g.s.inv = 1e9; let l = 0; const t0 = performance.now(), f = (t) => { if (l) { F.push(t - l); X.push(g.screenX()); } l = t; if (performance.now() - t0 < 5000) return requestAnimationFrame(f); const s = F.slice().sort((a, c) => a - c), D = X.slice(1).map((v, i) => X[i] - v), m = D.reduce((a, c) => a + c, 0) / D.length; res({ p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1], still: D.filter((v) => v < 0.01).length / D.length, jump: Math.max(...D) / m }); }; requestAnimationFrame(f); }));
		await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
		ok(r.p95 < 25 && r.still < 0.08 && r.jump < 4, 'smooth', `p95 ${r.p95.toFixed(1)} ms, max ${r.max.toFixed(1)}, standing still ${(r.still * 100).toFixed(1)}%, biggest step ${r.jump.toFixed(1)}× the mean`);
		await click('.gg-x');
		await sleep(350);
		ok(await page.evaluate(() => !document.querySelector('.gg')), '× closes');

		// reduced motion
		if (name === 'p390') {
			await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
			await open(true);
			await click('[data-story]');
			await skip(100, BOT + "if (g.s.phase === 'end') g.s.cards = true;");
			await page.evaluate(() => { document.querySelector('.gg').kmprDebug.s.cards = false; });
			await skip(12);
			ok((await st()).cards, 'reduced motion: a level from start to card');
			await click('.gg-x');
		}
		ok(!errors.length, 'no errors', errors.slice(0, 3).join(' | '));
		await page.close();
	}
	console.log(fails ? `${fails} FAILED` : 'ALL OK');
	b.process().kill('SIGKILL');
	process.exit(fails ? 1 : 0);
})();
