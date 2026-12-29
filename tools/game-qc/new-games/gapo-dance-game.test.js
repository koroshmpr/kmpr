/**
 * Secret game «هم‌پای بیبو»: rules and music without a page, then practices danced by somebody who reads him well and by one who errs.
 *   NODE_PATH=../../korosh-qc/node_modules node gapo-dance-game.test.js <size> <part> [--shots]     size: p360 p390 l844 d1280 calm
 * Parts of about a minute, made to run side by side: rules · first (newcomer, real fingers and keys) · good (practices without a fault) ·
 * bad (every mishap, every joy, no leaps, always back on the beat) · end (the last dance). No part: all of them.
 * QC_DEV=1: the sources instead of the build.
 */
const fs = require('fs');
const path = require('path');
const { launch, SIZES, OUT, BASE, sleep } = require('./_lib');
const PARTS = ['rules', 'first', 'good', 'bad', 'end'], args = process.argv.slice(2), shots = args.includes('--shots'), DEV = !!process.env.QC_DEV;
const only = args.filter((a) => !a.startsWith('--') && !PARTS.includes(a)), parts = args.filter((a) => PARTS.includes(a)), does = (q) => !parts.length || parts.includes(q);
const THEME = path.join(__dirname, '../../../themes/kmpr'), CH = path.join(THEME, 'public/js/games/chunks'), SRC = path.join(THEME, 'javascript/games/secret');
let fails = 0;
const ok = (c, t, x = '') => { if (!c) fails++; console.log(`${c ? '  ok  ' : ' FAIL '} ${t} ${x}`); };

async function rules() {
	const R = await import(path.join(SRC, 'dance/rules.js')), M = await import(path.join(SRC, 'dance/music.js')), S = await import(path.join(SRC, 'maestro/songs.js')), Q = await import(path.join(SRC, 'maestro/rules.js'));
	const bad = new Set(), seen = R.PRACTICE.map(() => new Set());
	for (let k = 0; k < 2100; k++) {
		const n = k % 7, r = S.dice(k * 91 + 7), plan = R.program(n, r);
		plan.forEach((P, i) => {
			const no = (c, t) => c && bad.add(`${n}.${i} ${t}`);
			if (P.mode === 'copy') { const led = ['L', 'U', 'R', 'D'].map((m) => (r() < 0.5 ? m : 'U')); P.steps = R.copied(led, r); no(P.steps.filter((s) => s.odd).length < 1, 'copied without a slip'); }
			no(P.steps.reduce((a, s) => a + (s.len ? 2 : 1), 0) !== R.SLOTS, 'not four steps');
			if (P.mode === 'lead') return;
			let at = 0;
			P.steps.forEach((s, j) => { no(s.from !== at, 'jumps'); no(Math.abs(s.to) > 1, 'leaves the floor'); no(s.b > R.PHRASE - 1 || s.b + s.len > R.PHRASE, 'too late'); no(j && s.b - P.steps[j - 1].b - P.steps[j - 1].len < 2, 'too close'); at = s.to; seen[n].add(s.m); });
			if (R.PRACTICE[n].plan[i].must) no(!P.steps.some((s) => s.m === R.PRACTICE[n].plan[i].must), 'the new move is missing');
			if (P.mode === 'recall') no(P.steps.some((s, j) => s.m !== plan[i - 1].steps[j].m) || !P.steps.some((s) => s.lost), 'forgot something nobody saw');
			if (P.mode === 'flip') no(P.steps.some((s) => 'LRUD'.includes(s.m) && R.want(P, s) === s.m), 'not against him');
		});
	}
	ok(!bad.size, 'seven practices, 2100 dances: four steps, always on the floor, nothing forgotten that was not shown', [...bad].slice(0, 5).join(', '));
	ok(seen[0].size === 4 && !seen[0].has('T') && seen[2].has('T') && seen[2].has('H') && seen[6].size === 6, 'one new thing at a time', seen.map((s) => [...s].join('')).join(' '));
	ok(R.LATE + R.EARLY < 2 && R.EARLY < 1, 'the windows of two steps never touch');
	const sec = R.PRACTICE.map((L) => L.plan.reduce((a, _, i) => a + (12 * 60) / (L.bpm + (L.faster || 0) * i), 0));
	ok(sec.every((s) => s > 45 && s < 90), 'each takes about a minute (a solo adds four beats)', sec.map(Math.round).join(' '));
	ok(R.stars({ mistakes: 0, good: 20, asked: 30 }) === 3 && R.stars({ mistakes: 9, good: 1, asked: 30 }) === 1, 'stars');
	const L = S.LESSONS[0], own = L.parts.map((P) => (P.n ? Q.lay(P, L.keys).ask : [{ k: 4, t: 0.5, d: 1 }, { k: 2, t: 2, d: 2 }]));
	own[0] = own[0].map((q) => ({ ...q, t: q.t + 0.2 }));
	const mine = M.tunes(0, [Q.pack(own)]), his = M.tunes(0, []);
	ok(JSON.stringify(mine) !== JSON.stringify(his) && mine.length && his.length && Math.abs(mine[0].notes[0].t - his[0].notes[0].t - 0.2) < 0.03, 'they dance to the song this player made, or to the one he wrote', `${mine.length}/${his.length}`);
	const off = [];
	for (let n = 0; n < 7; n++) for (const t of M.tunes(n, [])) for (const st of ['disco', 'slow', 'persian']) for (const heat of [0, 3]) M.phrase(t, st, heat).forEach((q) => { if (!(q.b >= 0 && q.b < 12 && q.v > 0 && q.v < 0.7 && (!q.m || (q.m > 30 && q.m < 100)))) off.push(JSON.stringify(q)); });
	ok(!off.length, 'music: every note in its phrase', off.slice(0, 3).join());
}

/** Somebody who sees what he does and answers through the same door as a finger. miss(i, j): '' = right, 'x' = wrong way, '-' = nothing. */
const PARTNER = () => {
	const d = document.querySelector('.gg'), g = d.kmprDebug, room = d.querySelector('.gd-room');
	const P = window.__p = { miss: () => '', on: true, acts: new Set(), out: new Set(), modes: new Set(), blink: 0, dark: 0, heat: 0, left: 0 };
	let done = new Set(), key = '';
	const tick = () => {
		if (!P.on || !d.isConnected) return;
		const now = g.C.now;
		if (now) P.acts.add(now === 'solo' ? 'solo:' + d.querySelector('.gd-scene').dataset.solo : now);
		P.heat = Math.max(P.heat, g.heat);
		if (d.querySelector('.gd-mirror.is-other')) P.blink++;
		// faces and bodies stay on the screen (hands and props may reach out)
		const B = room.getBoundingClientRect();
		if (g.phase === 'dance') d.querySelectorAll('.gm-face, .gd-card-a, .gm-say:not([hidden])').forEach((n) => { const r = n.getBoundingClientRect(); if (r.width && getComputedStyle(n).visibility !== 'hidden' && (r.left < B.left - 3 || r.right > B.right + 3 || r.top < B.top - 3 || r.bottom > B.bottom + 3)) P.out.add(`${n.className.baseVal ?? n.className}@${now || 'step'}`); });
		if (g.phase === 'dance' && g.P) {
			P.modes.add(g.P.mode); if (g.P.dark) P.dark++;
			if (key !== g.no + '/' + g.i) { key = g.no + '/' + g.i; done = new Set(); }
			g.st.forEach((s, j) => {
				if (s.skip || done.has(j) || s.done || g.beat < s.b - 0.03 || g.beat > s.b + 0.45) return;
				done.add(j);
				const how = P.miss(g.i, j), w = g.P.mode === 'lead' ? 'LURD'[(g.i + j) % 4] : s.want;
				if (how === '-') return;
				if (how === 'x') return g.act({ L: 'U', R: 'U', U: 'D', D: 'U', T: 'U', H: 'U' }[w]);
				g.act(w);
				if (w === 'H') P.left = s.b + s.len + (how === 'soon' ? -1.2 : 0);
			});
			if (g.holding && g.beat >= P.left) g.release();
		}
		requestAnimationFrame(tick);
	};
	tick();
};

/** Looks at every frame: no part of the two may be somewhere else from one picture to the next. window.__leap = [who, how far, in which act]. */
const EYES = () => {
	const g = document.querySelector('.gg').kmprDebug, C = g.C, room = document.querySelector('.gd-room'), out = (window.__leap = {}), K = parseFloat(room.style.getPropertyValue('--k'));
	const parts = { him: C.him.body, his_left: C.him.L, his_right: C.him.R, foot: C.him.fl, box: C.her.body, box_left: C.her.L, box_right: C.her.R, bow: document.querySelector('.gd-bow'), mirror: document.querySelector('.gd-tw.is-him b') };
	let last = null, was = 0;
	const tick = () => {
		if (!document.contains(room) || window.__blind) return;
		const t = document.timeline.currentTime, s = {};
		for (const q in parts) if (q === 'him' || getComputedStyle(parts[q]).visibility !== 'hidden') { const r = parts[q].getBoundingClientRect(); s[q] = [(r.left + r.width / 2) / K, (r.top + r.height / 2) / K]; }
		if (last && t > was) for (const q in s) if (last[q]) { const far = Math.hypot(s[q][0] - last[q][0], s[q][1] - last[q][1]), dt = Math.min(60, t - was); if (far > 5 + dt * 0.9 * g.rate) out[`${q} ${Math.round(far)}px/${Math.round(dt)}ms ${C.now || 'step'}`] = 1; }
		last = s; was = t;
		requestAnimationFrame(tick);
	};
	tick();
};

(async () => {
	if (does('rules')) await rules();
	if (parts.length && !parts.some((q) => q !== 'rules')) { console.log(fails ? `${fails} FAILED` : 'ALL OK'); process.exit(fails ? 1 : 0); }
	let dev = '';
	if (DEV) dev = require(path.join(THEME, 'node_modules/esbuild')).buildSync({ entryPoints: [path.join(SRC, 'gapo-dance-game.js')], bundle: true, format: 'esm', write: false, charset: 'utf8', target: 'es2020', logLevel: 'silent' }).outputFiles[0].text;
	const chunk = DEV ? 'gapo-dance-game-dev.js' : fs.readdirSync(CH).find((f) => f.startsWith('gapo-dance-game-'));
	if (!chunk) { console.log(' FAIL  not built yet: build first or use QC_DEV=1'); process.exit(1); }
	const b = await launch();
	process.on('unhandledRejection', (e) => { console.log(' FAIL  broke off:', e && e.message); b.process().kill('SIGKILL'); process.exit(1); });
	/** A visitor with ls in storage, the game open. */
	const visit = async ([name, w, h, touch], ls = {}) => {
		const page = await (await b.createBrowserContext()).newPage(), errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
		if (name === 'calm') await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
		if (DEV) {
			await page.setBypassServiceWorker(true);
			await page.setRequestInterception(true);
			page.on('request', (r) => { const c = r.url().match(/(gapo-(?:dance|maestro|guard))\.css/); if (/gapo-dance-game-dev\.js/.test(r.url())) r.respond({ status: 200, contentType: 'text/javascript', body: dev }); else if (c) r.respond({ status: 200, contentType: 'text/css', body: fs.readFileSync(path.join(THEME, `tailwind/custom/games/${c[1]}.css`), 'utf8') }); else r.continue(); });
		}
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		await page.evaluateOnNewDocument((ls) => { localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: '11111111-2222-4333-8444-555555555555', nickname: 'QC', hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 }, recent: [] })); localStorage.setItem('kmpr_bibo_abc', '1'); for (const k in ls) localStorage.setItem(k, ls[k]); }, ls);
		await page.goto(`${BASE}/games/bibo/`, { waitUntil: 'load', timeout: 120000 });
		await page.mouse.click(3, h - 3);
		await page.evaluate(async (u) => { const m = await import(u); window.__rep = []; await m.open({ onClose: () => (window.__closed = 1), report: (r) => window.__rep.push(r) }); }, `/wp-content/themes/kmpr/public/js/games/chunks/${chunk}`);
		await sleep(400);
		const T = name + ':', g = (x) => page.evaluate(new Function(`const g = document.querySelector('.gg').kmprDebug; return (${x});`));
		return {
			page, errors, T, g, w, h, touch,
			shot: (l) => shots && page.screenshot({ path: path.join(OUT, `gapo-dance-game-${name}-${l}.png`) }),
			rate: (v) => page.evaluate((v) => { document.querySelector('.gg').kmprDebug.rate = v; }, v),
			phase: (p, ms = 70000) => page.waitForFunction((p) => document.querySelector('.gg').kmprDebug.phase === p, { timeout: ms, polling: 50 }, p),
			/** Out of the screen, or a target under 44px. */
			fits: (q) => page.evaluate((q) => [...document.querySelectorAll('.gg ' + q)].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').filter((e) => { const r = e.getBoundingClientRect(); return !(r.left >= -0.5 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && (e.tagName !== 'BUTTON' || (r.width >= 43.9 && r.height >= 43.9))); }).map((e) => e.className + '|' + e.textContent.slice(0, 12)).join(), q),
			swipe: async (m) => {
				const x = w / 2, y = h * 0.6, to = { L: [-60, 0], R: [60, 0], U: [0, -60], D: [0, 60] }[m];
				if (!touch) return page.keyboard.press({ L: 'ArrowLeft', R: 'KeyD', U: 'ArrowUp', D: 'ArrowDown' }[m]);
				await page.touchscreen.touchStart(x, y); await page.touchscreen.touchMove(x + to[0], y + to[1]); await page.touchscreen.touchEnd();
			},
			end: async () => {
				ok(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), T + ' no sideways scroll');
				await page.evaluate(() => document.querySelector('.gg .gg-x').click());
				await sleep(350); // it fades away
				ok(await page.evaluate(() => window.__closed === 1 && !document.querySelector('.gg') && document.documentElement.style.overflow === ''), T + ' closed, page free again');
				ok(!errors.length, T + ' no errors', errors.slice(0, 3).join(' | '));
				await page.close();
			},
		};
	};
	const SAVE = (n, seen = n) => ({ kmpr_gapo_dance_p: JSON.stringify({ stars: Array.from({ length: 7 }, (_, i) => (i < n ? 2 : 0)), seen }) });
	const run = async (S) => {
		const [name] = S, small = name === 'calm';
		if (does('first')) {
			const v = await visit(S), { T, g, page } = v;
			ok((await g('g.phase')) === 'free' && (await g('g.no')) === 0, T + ' the first time he comes in with his box, no list');
			await page.waitForFunction(() => document.querySelector('.gg').kmprDebug.expect, { timeout: 20000 });
			const t0 = await g('g.T');
			ok(t0 < 7.5, T + ' the player moves the box within seven seconds', t0.toFixed(1));
			await page.waitForFunction(() => !document.querySelector('.gd-point').hidden, { timeout: 4000 }).then(() => ok(true, T + ' a hand shows what a finger can do'), () => ok(false, T + ' a hand shows what a finger can do'));
			await sleep(500); await v.shot('lean');
			await v.swipe('R');
			await page.waitForFunction(() => !document.querySelector('.gg').kmprDebug.expect, { timeout: 3000, polling: 20 }).catch(() => {});
			await page.waitForFunction(() => document.querySelector('.gg').kmprDebug.expect === 'L', { timeout: 6000 });
			ok((await g('g.mistakes')) === 0, T + ' the wrong way costs nothing, he shows it again');
			for (const m of ['L', 'R', 'U']) { await page.waitForFunction((m) => document.querySelector('.gg').kmprDebug.expect === m, { timeout: 9000, polling: 40 }, m); await sleep(250); await v.swipe(m); }
			await page.waitForFunction(() => { const g = document.querySelector('.gg').kmprDebug; return g.P && g.st.length; }, { timeout: 12000 });
			ok(true, T + ' three steps without a clock, then the music starts', (await g('g.T')).toFixed(1) + 's');
			for (let k = 0; k < 4; k++) { const m = await page.waitForFunction((k) => { const g = document.querySelector('.gg').kmprDebug, s = g.st[k]; return s && g.beat > s.b - 0.12 && s.want; }, { timeout: 9000, polling: 'raf' }, k).then((q) => q.jsonValue()); await v.swipe(m); await sleep(60); }
			ok((await g('g.st.every((s) => s.done === "ok")')) && (await g('g.mistakes')) === 0, T + ' swipes and keys dance', await g('g.st.map((s) => s.want + (s.dt || 0).toFixed(2)).join(" ")'));
			await sleep(900); await v.shot('joy');
			// a hidden tab: nothing moves on
			await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
			const a = await g('g.T'); await sleep(700); const c = await g('g.T');
			const st = await page.evaluate(() => { const s = document.querySelector('.gg').kmprSound.context; return s ? s.state : 'none'; });
			await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
			await sleep(300);
			ok(c - a < 0.02 && st !== 'running' && (await g('g.T')) > c, T + ' hidden tab: everything waits', st);
			// taps and holding, in the third practice
			await page.evaluate(() => { document.querySelector('.gg').kmprDebug.practice(2); });
			await page.waitForFunction(() => document.querySelector('.gg').kmprDebug.expect === 'T', { timeout: 9000 });
			await sleep(700); await v.shot('tap');
			if (v.touch) await page.touchscreen.tap(v.w * 0.8, v.h * 0.7); else await page.keyboard.press('Space');
			await page.waitForFunction(() => document.querySelector('.gg').kmprDebug.expect === 'H', { timeout: 9000 });
			await sleep(500);
			if (v.touch) await page.touchscreen.touchStart(v.w / 2, v.h * 0.7); else { await page.mouse.move(v.w / 2, v.h * 0.6); await page.mouse.down(); }
			await sleep(700); await v.shot('hold');
			ok(await g('g.holding'), T + ' a finger that stays holds the pose');
			await sleep(1300);
			if (v.touch) await page.touchscreen.touchEnd(); else await page.mouse.up();
			await sleep(100);
			ok(!(await g('g.holding')) && (await g('g.mistakes')) === 0, T + ' and lets go');
			await v.end();
		}
		if (does('good')) {
			const v = await visit(S, SAVE(6)), { T, g, page } = v;
			ok(!(await v.fits('button')) && !(await v.fits('.gd-menu')) && (await page.$$('.gm-go:not(:disabled)')).length === 7, T + ' the list fits', await v.fits('button'));
			await v.shot('menu');
			await page.evaluate(PARTNER);
			for (const n of { p360: [0, 3], p390: [1, 4], l844: [2, 5], d1280: [3, 5], calm: [2] }[name]) {
				await page.evaluate((n) => document.querySelector('.gg').kmprDebug.practice(n), n);
				await sleep(200); ok(!(await v.fits('.gd-line')), `${T} the rule of ${n + 1} fits`);
				await v.rate(3);
				if (shots) { await page.waitForFunction((k) => { const g = document.querySelector('.gg').kmprDebug; return g.i === k && g.beat > 2.3 && !g.C.now; }, { timeout: 50000, polling: 'raf' }, n === 5 ? 4 : 3); await v.rate(0.5); await sleep(150); await v.shot(`p${n + 1}`); await v.rate(3); }
				await v.phase('card');
				await sleep(400);
				const r = await page.evaluate(() => [__rep.at(-1), JSON.parse(localStorage.kmpr_gapo_dance_p), Number(localStorage.kmpr_gapo_dance)]), m = await g('[g.mistakes, g.good, g.asked, g.streak]');
				ok(m[0] === 0 && m[3] >= 24 && (await g('g.card.n')) === 3 && r[0].stage === n + 1 && r[1].stars[n] === 3 && r[2] === r[0].score, `${T} practice ${n + 1} danced well: three stars`, JSON.stringify([m, r[0]]));
				await v.shot(`card${n + 1}`);
				ok(!(await v.fits('.gd-card')) && !(await v.fits('.gd-card button')), `${T} card ${n + 1} fits`, (await v.fits('.gd-card')) + (await v.fits('.gd-card button')));
			}
			const q = await page.evaluate(() => ({ acts: [...__p.acts], out: [...__p.out], heat: __p.heat }));
			ok(q.heat === 3 && q.acts.length >= 4, T + ' the better it goes, the more happens', q.acts.join(' '));
			ok(!q.out.length, T + ' they stay in the picture', q.out.join(' | '));
			await v.end();
		}
		if (does('bad')) {
			const v = await visit(S, SAVE(6)), { T, g, page } = v;
			await page.evaluate(PARTNER);
			// once in a while the wrong way, too late, or a pose let go too soon
			await page.evaluate(() => { __p.miss = (i, j) => (j === 0 ? ['x', '-'][i % 2] : j === 2 && i % 3 === 0 ? 'x' : 'soon'); document.querySelector('.gg').kmprDebug.practice(2); });
			await v.rate(3);
			const seen = await page.evaluate(() => new Promise((res) => { const g = document.querySelector('.gg').kmprDebug, lag = []; let was = '', k = 0; const f = () => { if (g.phase === 'card') return res({ lag, i: k }); k = g.i; const s = g.phase === 'dance' && g.st.find((q) => !q.skip && g.beat > q.b - 0.8 && g.beat < q.b - 0.3); if (s && g.C.now) { const id = `${g.i}.${s.b} ${g.C.now}`; if (id !== was) lag.push((was = id)); } requestAnimationFrame(f); }; f(); }));
			ok(!seen.lag.length && seen.i === 7, T + ' after every mishap he is back on the beat', seen.lag.slice(0, 4).join(' | '));
			const m = await g('[g.mistakes, g.card.n]');
			ok(m[0] >= 8 && m[1] >= 1 && m[1] <= 2, T + ' many mistakes: the dance still ends', m.join());
			await sleep(400); await v.shot('card-bad');
			// every act once: on time, in the picture, and no part leaps
			await page.evaluate(() => { __p.on = false; });
			await v.rate(small ? 4 : 1.5);
			if (!small) await page.evaluate(EYES);
			await page.evaluate(() => { (async () => {
				const g = document.querySelector('.gg').kmprDebug, room = document.querySelector('.gd-room'), slow = [], out = new Set(), res = [];
				document.querySelector('.gg').classList.remove('is-over'); document.querySelector('.gd-card').hidden = true;
				let on = true;
				const look = () => { if (!on) return; const B = room.getBoundingClientRect(); document.querySelectorAll('.gm-face, .gd-card-a, .gm-say:not([hidden])').forEach((n) => { const r = n.getBoundingClientRect(); if (r.width && getComputedStyle(n).visibility !== 'hidden' && (r.left < B.left - 3 || r.right > B.right + 3 || r.top < B.top - 3 || r.bottom > B.bottom + 3)) out.add(`${n.className.baseVal ?? n.className}@${g.C.now}`); }); requestAnimationFrame(look); };
				look();
				g.C.solos = ['bandari', 'karam', 'gher', 'headspin'];
				let off = 0;
				const joy = Object.values(g.joy).flat(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
				for (const n of [...g.slip, ...g.miss, ...joy, 'fall', 'dip', 'hug', 'fall', 'dip', 'solo', 'solo']) { const t = g.T; res.push(await g.C.act(n)); const bt = (g.T - t) / g.C.spb; if (bt > (n === 'solo' ? 7.5 : joy.includes(n) ? 3.95 : 2.75)) slow.push(`${n} ${bt.toFixed(2)}`); off = [1, -1, 0][res.length % 3]; g.C.settle(off, off, 0.4); await wait(260); }
				// cut off at any moment: nothing breaks, nobody is left hanging
				const all = [...g.miss, ...g.slip, ...joy];
				for (let k = 0; k < 24; k++) { g.C.act(all[(k * 5) % all.length]); await wait(40 + Math.random() * 700); g.C.settle(0, 0, 0.3); await wait(k % 3 ? 60 : 320); }
				await wait(700);
				on = false; window.__blind = 1;
				window.__a = { ok: res.every(Boolean), slow, out: [...out], bad: g.miss.length + g.slip.length, joy: joy.length, left: [g.C.now, document.querySelector('.gd-props').childElementCount, g.C.him.x - g.C.him.home, g.C.her.x - g.C.her.home, getComputedStyle(g.C.her.hop).transform], leap: Object.keys(window.__leap || {}) };
			})(); });
			await page.waitForFunction(() => window.__a, { timeout: 120000, polling: 300 });
			const a = await page.evaluate(() => window.__a);
			ok(a.ok && !a.slow.length && a.bad >= 6 && a.joy >= 6, `${T} ${a.bad} mishaps and ${a.joy} joys, each over in time`, a.slow.join());
			ok(!a.out.length, T + ' none of them leaves the picture', a.out.join(' | '));
			ok(!a.left[0] && !a.left[1] && !a.left[2] && !a.left[3] && /none|matrix\(1, 0, 0, 1, 0, 0\)/.test(a.left[4]), T + ' cut off anywhere, they stand where they should', a.left.join());
			if (!small) ok(!a.leap.length, T + ' no part leaps, not even when it is cut off', a.leap.slice(0, 6).join(' | '));
			await v.end();
		}
		if (does('end')) {
			const v = await visit(S, SAVE(6)), { T, g, page } = v;
			await page.evaluate(PARTNER);
			await page.evaluate(() => document.querySelector('.gg').kmprDebug.practice(6));
			await v.rate(3);
			await v.phase('end');
			const q = await page.evaluate(() => ({ modes: [...__p.modes].sort().join(), dark: __p.dark, blink: __p.blink }));
			ok(q.modes === 'copy,flip,lead,recall,same' && q.dark && q.blink, T + ' the last practice has all of it', JSON.stringify(q));
			await v.rate(1.5);
			await page.waitForSelector('.gd-room.is-out', { timeout: 15000 });
			const x = await g('g.C.her.x');
			await page.waitForSelector('.gd-room.is-after:not(.is-out)', { timeout: 15000 });
			await sleep(1100); await v.shot('end1');
			ok((await g('g.C.her.x')) > x + 10 && (await page.$eval('.gd-tracks', (e) => getComputedStyle(e).visibility === 'visible')), T + ' the light comes back, the box stands somewhere else');
			await sleep(1200); await v.shot('end2');
			await v.phase('card', 20000);
			await sleep(400); await v.shot('end3');
			const r = await page.evaluate(() => [__rep.length, __rep.at(-1), localStorage.kmpr_gapo_dance]);
			ok(r[0] === 1 && r[1].stage === 7 && Number(r[2]) === 15 && (await g('g.mistakes')) === 0, T + ' reported once, all stars counted', JSON.stringify(r));
			ok(!(await v.fits('.gd-card')) && !(await v.fits('.gd-card button')), T + ' its card fits');
			ok(!(await page.evaluate(() => /نینو|نی نو|نی‌نو/.test(document.querySelector('.gg').textContent))), T + ' nobody explains anything');
			await v.end();
		}
	};
	const list = [...SIZES.filter((s) => ['p360', 'p390', 'l844', 'd1280'].includes(s[0])), ['calm', 390, 844, true]].filter((s) => !only.length || only.includes(s[0]));
	for (const s of list) await run(s);
	console.log(fails ? `${fails} FAILED` : 'ALL OK');
	b.process().kill('SIGKILL');
	process.exit(fails ? 1 : 0);
})();
