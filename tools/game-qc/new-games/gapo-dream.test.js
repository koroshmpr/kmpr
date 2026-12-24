/**
 * Secret game «خواب بیبو»: the solver over all levels and 400 days, then real input on the page, with its sound on.
 *   NODE_PATH=../../korosh-qc/node_modules node gapo-dream.test.js [p360 p390 l844 d1280] [--shots]
 * QC_DEV=1: tests the sources (bundled in memory) instead of the built chunk, so nothing has to be built.
 */
const fs = require('fs');
const path = require('path');
const { launch, SIZES, OUT, BASE, sleep } = require('./_lib');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--')), shots = process.argv.includes('--shots');
const THEME = path.join(__dirname, '../../../themes/kmpr'), SRC = path.join(THEME, 'javascript/games/secret/dream');
const chunk = fs.readdirSync(path.join(THEME, 'public/js/games/chunks')).find((f) => f.startsWith('gapo-dream-')) || 'gapo-dream-dev.js';
const URL_ = `/wp-content/themes/kmpr/public/js/games/chunks/${chunk}`;
const DEV = process.env.QC_DEV && require('child_process').execFileSync('npx', ['esbuild', 'javascript/games/secret/gapo-dream.js', '--bundle', '--format=esm', '--log-level=error'], { cwd: THEME, maxBuffer: 1e8 });
let fails = 0;
const ok = (c, t, x = '') => { if (!c) fails++; console.log(`${c ? '  ok  ' : ' FAIL '} ${t} ${x}`); };

(async () => {
	const { LEVELS } = await import(path.join(SRC, 'levels.js')), { load, solve, turn } = await import(path.join(SRC, 'rules.js')), { daily, today } = await import(path.join(SRC, 'make.js'));
	const answers = [];
	console.log('== rules');
	LEVELS.forEach((def, i) => {
		const L = load(def), r = solve(L);
		answers.push(r.path);
		let a = L.first, b = L.first, end = '';
		for (const d of r.path) { [a, end] = turn(L, a, d); [b] = turn(L, b, d); }
		ok(r.par === def.par && end === 'won' && JSON.stringify(a) === JSON.stringify(b), `level ${i + 1}: ${def.world}, shortest answer ${r.par}`, `one of ${r.ways}, ${r.states} positions, ${Math.round(r.wakes * 100)}% of moves wake him`);
	});
	const D = today();
	let bad = 0, slow = 0;
	const seen = new Set(), pars = {};
	for (let k = 0; k < 400; k++) {
		const t = performance.now(), l = daily(D + k);
		slow = Math.max(slow, performance.now() - t);
		if (!l) { bad++; continue; }
		const r = solve(load(l));
		if (r.par !== l.par || r.par < 6 || r.par > 9) bad++;
		pars[r.par] = (pars[r.par] || 0) + 1;
		seen.add(l.map);
	}
	ok(!bad && seen.size === 400 && JSON.stringify(daily(D)) === JSON.stringify(daily(D)), '400 days: solvable, 6 to 9 turns, all different, the same when made twice', `${JSON.stringify(pars)}, slowest ${slow.toFixed(0)} ms`);
	ok(today(Date.UTC(2026, 11, 24, 20, 29)) + 1 === today(Date.UTC(2026, 11, 24, 20, 31)), 'the day changes at midnight in Tehran');

	const b = await launch();
	process.on('unhandledRejection', (e) => { console.log(' FAIL  broke off:', e && e.message); b.process().kill('SIGKILL'); process.exit(1); });
	for (const [name, w, h, touch] of SIZES.filter(([n]) => n !== 't768' && (!only.length || only.includes(n)))) {
		console.log(`== ${name}`);
		const page = await b.newPage(), errors = [], heard = new Set();
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load/.test(m.text()) && errors.push(m.text()));
		page.on('response', (r) => /bibo|gapo/.test(r.url()) && r.status() >= 400 && errors.push(r.status() + ' ' + r.url()));
		page.on('request', (r) => /audio\/bibo/.test(r.url()) && heard.add(r.url().replace(/.*\/|\?.*/g, '')));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		await page.evaluateOnNewDocument(() => { localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: '11111111-2222-4333-8444-555555555555', nickname: 'QC', hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 }, recent: [] })); if (!sessionStorage.qc) { sessionStorage.qc = 1; Object.keys(localStorage).filter((k) => k.startsWith('kmpr_gapo')).forEach((k) => localStorage.removeItem(k)); localStorage.setItem('kmpr_gapo_mute', '0'); } });
		if (DEV) {
			await page.setBypassServiceWorker(true);
			await page.setRequestInterception(true);
			page.on('request', (r) => { const css = /(gapo-[a-z]+)\.css/.exec(r.url()); return /chunks\/gapo-dream-/.test(r.url()) ? r.respond({ contentType: 'text/javascript', body: DEV }) : css ? r.respond({ contentType: 'text/css', body: fs.readFileSync(path.join(THEME, `tailwind/custom/games/${css[1]}.css`)) }) : r.continue(); });
		}
		await page.goto(`${BASE}/games/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
		await sleep(1500);
		await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); scrollTo({ top: 500, behavior: 'instant' }); });
		await page.mouse.click(3, 3);
		const open = () => page.evaluate(async (u) => { const m = await import(u); const a = document.querySelector('a[href]'); a.focus({ preventScroll: true }); Object.assign(window, { __a: a, __y: scrollY, __closed: 0 }); window.__rep ||= []; dispatchEvent(new CustomEvent('kmpr:hub-hush', { detail: true })); await m.open({ onClose: () => window.__closed++, report: (r) => window.__rep.push({ ...r, phase: document.querySelector('.gg').kmprDebug.phase }) }); window.__tr ||= setInterval(() => { const d = document.querySelector('.gg'); if (d) window.__max = Math.max(window.__max || 0, d.kmprSound.tracks); }, 20); }, URL_);
		const st = () => page.evaluate(() => { const d = document.querySelector('.gg'), g = d.kmprDebug; return { phase: g.phase, turns: g.turns, at: g.s && g.s.at, g: g.s && g.s.g, wakes: g.wakes, on: d.kmprSound.on, tracks: d.kmprSound.tracks }; });
		const shot = (l) => shots && page.screenshot({ path: path.join(OUT, `gapo-dream-${name}-${l}.png`) });
		const press = async (q) => { const [x, y] = await page.$eval('.gg ' + q, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
		const swipe = async (dir) => { const y = h * 0.45, x = w / 2; if (touch) { await page.touchscreen.touchStart(x, y); for (let i = 1; i < 5; i++) await page.touchscreen.touchMove(x + (dir * 90 * i) / 4, y + i); await page.touchscreen.touchEnd(); } else { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dir * 90, y + 3, { steps: 4 }); await page.mouse.up(); } };
		const rest = () => page.waitForFunction(() => !document.querySelector('.gg').kmprDebug.busy, { timeout: 9000 });
		const phase = (p) => page.waitForFunction((p) => document.querySelector('.gg').kmprDebug.phase === p, { timeout: 12000 }, p);
		const fits = (q) => page.evaluate((q) => [...document.querySelectorAll('.gg ' + q)].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && (e.tagName !== 'BUTTON' || (r.width >= 44 && r.height >= 44)); }), q);
		const apart = (a, c) => page.evaluate((a, c) => { const R = (q) => [...document.querySelectorAll('.gg ' + q)].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map((e) => e.getBoundingClientRect()); return R(a).every((p) => R(c).every((q) => p.right <= q.left + 1 || q.right <= p.left + 1 || p.bottom <= q.top + 1 || q.bottom <= p.top + 1)); }, a, c);
		const toMenu = () => page.evaluate(() => document.querySelector('.gg [data-leave]').click());

		await open();
		await sleep(700);
		await shot('menu');
		ok((await fits('button')) && (await fits('.gg-menu')) && (await apart('.gg-top button', '.gg-menu > *')), 'start screen fits, targets ≥ 44px');
		ok(await page.evaluate(() => document.documentElement.style.overflow === 'hidden' && [...document.querySelectorAll('.gg [data-level]')].map((q) => +q.disabled).join('') === '011111111111'), 'page locked, only level 1 is open');
		// all twelve, by swipes, buttons and keys in turn
		await press('[data-go]');
		for (let i = 0; i < LEVELS.length; i++) {
			if (i === 0) ok(await page.evaluate(() => !document.querySelector('.gd-hand').hidden), 'level 1 shows the gesture');
			await sleep(i ? 60 : 500);
			if (i === 0 || i === 11) ok((await fits('button')) && (await fits('.gd-board')) && (await fits('.gg-line')) && (await apart('.gd-board', '.gd-turn')) && (await apart('.gd-board', '.gg-top button, .gg-num')) && (await apart('.gd-turn', '.gg-line')), `level ${i + 1}: everything on the screen, nothing over the board`);
			await shot('level' + (i + 1));
			for (const [k, dir] of answers[i].entries()) {
				const how = (i + k) % (touch ? 2 : 3);
				if (how === 0) await swipe(dir); else if (how === 1) await press(`[data-turn="${dir}"]`); else await page.keyboard.press(dir > 0 ? 'ArrowRight' : 'ArrowLeft');
				if (i === 4 && k === 0) { await sleep(150); await shot('turning'); }
				await sleep(40);
				await rest();
			}
			const z = await st();
			if (i === 11) {
				ok(await page.evaluate(() => window.__rep.length === 12 && window.__rep[11].phase === 'won'), 'the last report leaves before the last scene');
				await phase('end');
				await page.waitForFunction(() => !document.querySelector('.gd-old').hidden, { timeout: 4000 });
				await sleep(200);
				await shot('old');
				await sleep(name === 'p360' ? 1500 : 5600);
				ok(await page.evaluate(() => document.querySelector('.gd-old').hidden), 'the old screen is gone again');
				await shot('look');
				if (name === 'p360') await swipe(1);
			}
			await phase('card');
			await sleep(250);
			const three = await page.evaluate(() => document.querySelectorAll('.gd-stars .is-on').length);
			ok(z.turns === LEVELS[i].par && three === 3 && z.wakes === 0 && (await fits('.gg-end')) && (await fits('.gg-end button')), `level ${i + 1}: solved, three stars`, `${z.turns} turns`);
			if (i === 0 || i === 11) await shot('card' + (i + 1));
			if (i < 11) await press('[data-next]');
		}
		const rep = await page.evaluate(() => [window.__rep, localStorage.kmpr_gapo_dream]);
		ok(rep[0].length === 12 && rep[0].every((r, i) => r.stage === i + 1 && r.score === (i + 1) * 3) && rep[1] === '36', 'reports: one for each level; 36 stars kept as one number', JSON.stringify(rep[0][11]) + rep[1]);

		// undo, restart, one turn remembered, waking
		await press('[data-leave]');
		await press('[data-level="1"]');
		await sleep(200);
		const s0 = await st();
		await press('[data-turn="-1"]');
		await sleep(40);
		await rest();
		const s1 = await st();
		await press('[data-turn="1"]');
		await sleep(60);
		await press('[data-turn="-1"]'); // while he is on his way
		await page.waitForFunction(() => { const g = document.querySelector('.gg').kmprDebug; return !g.busy && g.turns === 3; }, { timeout: 9000 });
		ok(true, 'a turn made too early is remembered');
		await press('[data-undo]');
		await press('[data-undo]');
		let z = await st();
		ok(z.turns === 1 && z.at === s1.at && z.g === s1.g, 'undo');
		await press('[data-restart]');
		z = await st();
		ok(z.turns === 0 && z.at === s0.at && z.g === 0 && (await page.evaluate(() => document.querySelector('.gg [data-undo]').disabled)), 'restart');
		// the shortest way to wake him in a chess and in a snake level
		for (const lv of [8, 4]) {
			const L = load(LEVELS[lv]);
			let row = [[L.first, []]], way = null;
			while (!way) { const nx = []; for (const [s, p] of row) for (const q of [1, -1]) { const [e, end] = turn(L, s, q); if (end && end !== 'won') way ||= [...p, q]; else if (!end) nx.push([e, [...p, q]]); } row = nx; }
			await toMenu();
			await press(`[data-level="${lv}"]`);
			await sleep(100);
			for (const q of way) { await press(`[data-turn="${q}"]`); await sleep(40); await rest(); }
			await sleep(300);
			await shot('woke' + lv);
			z = await st();
			const cross = await page.evaluate(() => [document.querySelector('.gg .kc-px').dataset.face, !document.querySelector('.gg .kc-parade__say').hidden, document.querySelector('.gg-line').textContent]);
			await phase('play');
			ok(z.phase === 'woke' && z.wakes === 1 && cross[0] === 'angry' && cross[1] && (await st()).turns === 0, 'woken: he grumbles and the level starts again', cross[2]);
		}

		// the level of the day
		await toMenu();
		await page.evaluate((D) => { const o = JSON.parse(localStorage.kmpr_gapo_dream_p); localStorage.kmpr_gapo_dream_p = JSON.stringify({ ...o, day: D - 1, run: 4 }); }, today());
		await press('[data-day]');
		await sleep(400);
		await shot('day');
		for (const q of solve(load(daily(today()))).path) { await press(`[data-turn="${q}"]`); await sleep(40); await rest(); }
		await phase('card');
		const day = await page.evaluate(() => [JSON.parse(localStorage.kmpr_gapo_dream_p), localStorage.kmpr_gapo_dream, window.__rep.length]);
		ok(day[0].run === 5 && day[0].day === today() && day[1] === '36' && day[2] === 12, 'dream of the day: solved, the streak grows, stars stay', `${day[0].run} days`);

		// sound, hidden tab, closing
		z = await st();
		ok(z.tracks === 1 && [...heard].join() === '7.m4a', 'one song, and only its own file was fetched', [...heard].join());
		await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
		await sleep(150);
		const off = (await st()).tracks;
		await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
		await sleep(500);
		ok(off === 0 && (await st()).tracks === 1, 'hidden tab is silent, then on again');
		await press('.gg-mute');
		await sleep(120);
		z = await st();
		ok(z.tracks === 0 && !z.on, 'mute');
		await page.keyboard.press('Escape');
		await sleep(200);
		ok(await page.evaluate(() => !document.querySelector('.gg') && window.__closed === 1 && document.activeElement === window.__a && Math.abs(scrollY - window.__y) < 2 && !document.documentElement.style.overflow), 'Esc closes, focus and scroll given back');
		await open();
		await sleep(500);
		z = await st();
		ok(!z.on && z.tracks === 0 && (await page.evaluate(() => document.querySelectorAll('.gg [data-level].is-done').length === 12)), 'reopened: still muted, stars are there');
		await press('.gg-mute');
		await sleep(700);

		// smoothness of the turn and the walk, processor four times slower
		await page.evaluate(() => document.querySelector('.gg [data-level="9"]').click());
		const cdp = await page.createCDPSession();
		await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
		await sleep(900);
		const r = await page.evaluate((way) => new Promise((res) => { const g = document.querySelector('.gg').kmprDebug, F = [], long = [], po = new PerformanceObserver((l) => l.getEntries().forEach((e) => long.push(Math.round(e.duration)))); po.observe({ entryTypes: ['longtask'] }); let l = 0, k = 0; const t0 = performance.now(), f = (t) => { if (l) F.push(t - l); l = t; if (!g.busy && g.phase === 'play' && k < way.length - 1) g.go(way[k++]); if (performance.now() - t0 < 5000) return requestAnimationFrame(f); const s = F.slice().sort((a, c) => a - c); res({ n: k, p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1], long }); }; requestAnimationFrame(f); }), answers[9]);
		await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
		ok(r.p95 < 25 && r.n > 3, 'smooth', `${r.n} turns, p95 ${r.p95.toFixed(1)} ms, max ${r.max.toFixed(1)}, long tasks ${r.long.length ? r.long.join('+') : 'none'}`);
		ok(await page.evaluate(() => window.__max === 1 && document.documentElement.scrollWidth <= innerWidth), 'never two songs, no sideways scroll');
		await press('.gg-x');
		await sleep(150);
		ok(await page.evaluate(() => !document.querySelector('.gg')), '× closes');
		if (name === 'p390') {
			await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
			await open();
			await page.evaluate(() => document.querySelector('.gg [data-level="0"]').click());
			await sleep(200);
			for (const q of answers[0]) { await press(`[data-turn="${q}"]`); await sleep(40); await rest(); }
			await phase('card');
			ok(true, 'reduced motion: a level from start to card');
			await press('.gg-x');
		}
		ok(!errors.length, 'no errors', errors.slice(0, 3).join(' | '));
		await page.close();
	}
	console.log(fails ? `${fails} FAILED` : 'ALL OK');
	b.process().kill('SIGKILL');
	process.exit(fails ? 1 : 0);
})().catch((e) => { console.log(' FAIL ', e.message); process.exit(1); });
