/**
 * Secret game «بیبو علیه تو»: his mind against made-up players, then all hands on the page with real taps and keys.
 *   NODE_PATH=../../korosh-qc/node_modules node gapo-versus.test.js [p360 p390 l844 d1280] [--shots]
 */
const fs = require('fs');
const path = require('path');
const { launch, SIZES, OUT, BASE, sleep } = require('./_lib');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--')), shots = process.argv.includes('--shots');
const THEME = path.join(__dirname, '../../../themes/kmpr'), chunk = fs.readdirSync(path.join(THEME, 'public/js/games/chunks')).find((f) => f.startsWith('gapo-versus-'));
let fails = 0;
const ok = (c, t, x = '') => { if (!c) fails++; console.log(`${c ? '  ok  ' : ' FAIL '} ${t} ${x}`); };
(async () => {
	const { mind, HANDS, HEARTS, TURNS, deal, plan } = await import(path.join(THEME, 'javascript/games/secret/versus/mind.js'));
	const read = (name, f) => { // how often he reads this player when his face is hidden
		let n = 0, y = 0;
		for (let k = 0; k < 500; k++) { const M = mind({}); let at = 1, hurt = false; for (let g = 0; g < 3; g++) for (const kd of deal(HANDS[1])) { const p = plan(kd, M, at), c = kd === 'mask' ? f(at, hurt) : kd === 'lie' ? p.seen : [0, 1, 2].filter((l) => l !== p.seen)[Math.floor(Math.random() * 2)], hit = c === p.lane; if (kd === 'mask' && g) { n++; y += hit; } if (kd === 'lie' && hit) ok(false, 'a lie struck the lane he looked at'); M.learn(c, { mask: 2, look: 0.6, lie: 0 }[kd], hit); at = c; hurt = hit; } }
		return y / n;
	};
	const rnd = read('random', () => Math.floor(Math.random() * 3)), stay = read('stay', (a) => a), cyc = read('cycle', (a) => (a + 1) % 3);
	ok(rnd > 0.28 && rnd < 0.39 && stay > 0.65 && cyc > 0.6, 'he learns habits and has no advantage over chance', `random ${rnd.toFixed(2)}, always stays ${stay.toFixed(2)}, always one on ${cyc.toFixed(2)}`);
	ok(HANDS.slice(0, 5).every((q) => deal(q).length === TURNS && deal(q).slice(0, q.plain).every((k) => k === 'look')), 'five hands of twenty turns');
	const b = await launch();
	process.on('unhandledRejection', (e) => { console.log(' FAIL  broke off:', e && e.message); b.process().kill('SIGKILL'); process.exit(1); });
	const run = async ([name, w, h, touch]) => {
		const T = name + ':', page = await (await b.createBrowserContext()).newPage(), errors = [], heard = new Set();
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('response', (r) => /bibo|gapo/.test(r.url()) && r.status() >= 400 && errors.push(r.status() + ' ' + r.url()));
		page.on('request', (r) => /audio\/bibo/.test(r.url()) && heard.add(r.url().replace(/.*\/|\?.*/g, '')));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		await page.evaluateOnNewDocument(() => localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: '11111111-2222-4333-8444-555555555555', nickname: 'QC', hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 }, recent: [] })));
		await page.goto(`${BASE}/games/bibo/`, { waitUntil: 'load', timeout: 120000 });
		await page.mouse.click(3, h - 3);
		await page.evaluate(async (u) => { const m = await import(u); window.__rep = []; await m.open({ onClose: () => (window.__closed = 1), report: (r) => window.__rep.push(r) }); }, `/wp-content/themes/kmpr/public/js/games/chunks/${chunk}`);
		await sleep(700);
		const shot = (l) => shots && page.screenshot({ path: path.join(OUT, `gapo-versus-${name}-${l}.png`) });
		const fits = (q) => page.evaluate((q) => [...document.querySelectorAll('.gg ' + q)].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').filter((e) => { const r = e.getBoundingClientRect(); return !(r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && (e.tagName !== 'BUTTON' || (r.width >= 44 && r.height >= 44))); }).map((e) => e.className + e.textContent.slice(0, 12)).join(), q);
		const phase = (p, ms = 30000) => page.waitForFunction((p) => document.querySelector('.gg').kmprDebug.phase === p, { timeout: ms, polling: 100 }, p);
		const press = async (q) => { const [x, y] = await page.$eval('.gg ' + q, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
		await shot('menu');
		ok(!(await fits('button')) && !(await fits('.gg-menu')), T + ' start screen fits, targets ≥ 44px', await fits('button'));
		/** Plays a hand by what can be seen: his eyes, his smirk; hidden face: anywhere but where he strikes (or right there, to lose). */
		const hand = async (i, lose) => {
			const seen = new Set();
			let taps = 0, wrong = 0, last = -1;
			for (;;) {
				const s = await page.evaluate(() => { const g = document.querySelector('.gg').kmprDebug, t = g.turn, f = document.querySelector('.gv-head').dataset; return { phase: g.phase, id: t && t.at, kind: t && t.kind, told: t && t.told, lane: t && t.lane, eye: t && t.seen, face: f.face, look: f.look, at: g.at, swap: g.swap, slots: g.slots, run: document.querySelector('.gg').classList.contains('is-running') }; });
				if (s.phase !== 'play') break;
				if (s.told && s.id !== last && !s.run) {
					last = s.id;
					if ((s.kind === 'look' && s.face !== 'calm') || (s.kind === 'lie' && s.face !== 'lie') || (s.kind === 'mask' && s.face !== 'mask') || (s.kind === 'look' && s.eye !== s.lane) || (s.kind === 'lie' && s.eye === s.lane)) wrong++;
					if (!seen.has(s.kind)) { seen.add(s.kind); await shot(`h${i}-${s.kind}`); }
					if (s.swap && !seen.has('swap')) { seen.add('swap'); await shot(`h${i}-swap`); }
					const want = lose ? s.lane : s.kind === 'lie' ? s.eye : [s.at, 0, 1, 2].find((l) => l !== s.lane);
					if (want !== s.at) { const k = s.swap ? 2 - want : want; taps++; if (touch || taps % 2) await press(`[data-pad="${k}"]`); else await page.keyboard.press(['ArrowLeft', 'ArrowDown', 'ArrowRight'][s.slots[k]]); }
				}
				await sleep(45);
			}
			return { seen: [...seen].join(), taps, wrong };
		};
		const st = () => page.evaluate(() => { const g = document.querySelector('.gg').kmprDebug; return { lives: g.lives, count: g.count, ph: g.phase }; });
		await press('[data-go]');
		await sleep(500);
		ok(!(await fits('button')) && !(await fits('.gg-line')) && !(await fits('.gg-num')) && !(await fits('.gv-tile')), T + ' the game fits', (await fits('button')) + (await fits('.gg-line')));
		ok(await page.evaluate(() => { const l = document.querySelector('.gg-line').getBoundingClientRect(); return [...document.querySelectorAll('.gv-pad, .gg-top button')].every((e) => { const r = e.getBoundingClientRect(); return r.bottom <= l.top || r.top >= l.bottom || r.right <= l.left || r.left >= l.right; }); }), T + ' the rule covers no button');
		// each size plays other hands to the end, so the whole set stays about a minute and a half
		const mine = { p360: [0, 2], p390: [4], l844: [1, 3], d1280: [0, 3] }[name] || [0];
		for (const i of mine) {
			if (i !== 0) { await page.evaluate((i) => { const d = document.querySelector('.gg'); d.querySelector('[data-next]').dataset.go = i; d.querySelector('[data-next]').click(); }, i); await sleep(200); }
			ok(!(await fits('.gg-top > *')) && !(await fits('.gg-top button')), `${T} hand ${i + 1}: the top line fits`, await fits('.gg-top > *'));
			const r = await hand(i), s = await st();
			ok(s.lives >= HEARTS - 1 && s.count === TURNS && !r.wrong, `${T} hand ${i + 1}: what you see decides it, played by the rules it is won`, JSON.stringify({ ...r, ...s }));
			if (i === 4) {
				ok(s.ph === 'end', T + ' the ending');
				for (const [ms, l] of [[2600, 'end1'], [1900, 'end2'], [2600, 'end3'], [2350, 'off'], [4600, 'sat'], [2900, 'boop']]) { await sleep(ms); await shot(l); }
			}
			await phase('card');
			await sleep(300);
			await shot(`card${i}`);
			ok(!(await fits('.gg-end')) && !(await fits('.gg-end button')), `${T} card ${i + 1} fits`);
		}
		const rep = await page.evaluate(() => [window.__rep, JSON.parse(localStorage.kmpr_gapo_versus_p)]);
		ok(rep[0].length === mine.length && Object.keys(rep[1].mem).length > 2 && rep[0].at(-1).stage === mine.at(-1) + 1, T + ' reports, and he remembers the player', JSON.stringify(rep[0]));
		// losing: standing where he strikes; the endless hand
		await page.evaluate(() => { const d = document.querySelector('.gg'); d.querySelector('[data-next]').dataset.go = 5; d.querySelector('[data-next]').click(); });
		await hand(5, true);
		const e = await page.evaluate(() => [window.__rep.at(-1), localStorage.kmpr_gapo_versus || '0', document.querySelector('.gg').kmprDebug.lives]);
		await phase('card');
		await sleep(200);
		await shot('endless');
		ok(e[2] === 0 && e[0].stage === 6 && String(e[0].score) === e[1], T + ' endless: three hits end it', JSON.stringify(e));
		// hidden tab, sound, keyboard focus, closing
		const snd = await page.evaluate(() => { const s = document.querySelector('.gg').kmprSound; return [s.on, s.track, s.tracks]; });
		ok(snd[0] && snd[1] === 7 && snd[2] === 1 && [...heard].every((f) => /^8(-plus)?\.m4a$/.test(f)), T + ' one song, its own', JSON.stringify([snd, [...heard]]));
		await press('[data-leave]');
		await sleep(200);
		ok((await page.evaluate(() => document.activeElement.hasAttribute('data-go') && document.documentElement.scrollWidth <= innerWidth)), T + ' back to the start screen');
		await page.keyboard.press('Escape');
		await sleep(200);
		ok(await page.evaluate(() => window.__closed === 1 && !document.querySelector('.gg') && document.documentElement.style.overflow === ''), T + ' closed, page free again');
		ok(!errors.length, T + ' no errors', errors.join(' | '));
	};
	await Promise.all(SIZES.filter(([n]) => n !== 't768' && (!only.length || only.includes(n))).map(run));
	console.log(fails ? `${fails} FAILED` : 'ALL OK');
	b.process().kill('SIGKILL');
	process.exit(fails ? 1 : 0);
})();
