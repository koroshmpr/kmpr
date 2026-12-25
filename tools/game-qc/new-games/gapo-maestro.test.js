/**
 * Secret game «استاد بیبو»: rules and songs without a page, then lessons played by a pupil who knows everything and by one who errs.
 *   NODE_PATH=../../korosh-qc/node_modules node gapo-maestro.test.js [p360 p390 l844 d1280 calm] [--rules] [--shots]
 * QC_DEV=1: tests the sources (this game only) instead of the build. The clock of the game runs faster here (kmprDebug.rate).
 */
const fs = require('fs');
const path = require('path');
const { launch, SIZES, OUT, BASE, sleep } = require('./_lib');
const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')), shots = args.includes('--shots'), DEV = !!process.env.QC_DEV;
const THEME = path.join(__dirname, '../../../themes/kmpr'), CH = path.join(THEME, 'public/js/games/chunks'), SRC = path.join(THEME, 'javascript/games/secret');
let fails = 0;
const ok = (c, t, x = '') => { if (!c) fails++; console.log(`${c ? '  ok  ' : ' FAIL '} ${t} ${x}`); };

async function rules() {
	const R = await import(path.join(SRC, 'maestro/rules.js')), S = await import(path.join(SRC, 'maestro/songs.js')), Z = await import(path.join(SRC, 'maestro/sound.js'));
	const bad = [];
	const check = (L, name) => L.parts.forEach((P, i) => {
		const o = R.lay(P, L.keys), no = (c, t) => c && bad.push(`${name}.${i} ${t}`);
		no(P.n && !P.open && R.beats(P.n) !== 8, 'length'); no(P.m && R.beats(P.m) !== 8, 'melody'); no(o.ch.length !== 4 || o.ch.some((c) => !R.CHORD[c]), 'chords');
		no(!o.free && o.ask.length < 2, 'too short'); no(o.ask.some((n) => !L.keys.includes(n.k)), 'no such key'); no(o.show.some((n) => 'at' in n && (n.at === undefined || n.at === n.k)), 'pointer');
		no(P.mode === 'forget' && !L.parts.slice(0, i).some((Q) => Q.n && P.gap.every((g) => { const a = R.parse(P.n), b = R.parse(Q.n); return b[g] && a.slice(0, g + 1).every((n, j) => n.k === b[j].k); })), 'forgot a note nobody heard');
		if (P.mode === 'back') no([...o.show].reverse().some((n, j) => n.k !== o.ask[j].k), 'backwards');
	});
	S.LESSONS.forEach((L, i) => check(L, 'lesson ' + (i + 1)));
	const kinds = new Set();
	for (let day = 20000; day < 20400; day++) for (let n = 0; n < 6; n++) { const L = S.ofDay(day, n); check(L, `day ${day}/${n}`); L.parts.forEach((q) => kinds.add(q.mode || 'plain')); }
	ok(!bad.length && kinds.size === 7, 'eight lessons and 2400 songs of the day are playable', bad.slice(0, 5).join(', '));
	ok(JSON.stringify(S.ofDay(20811, 1)) === JSON.stringify(S.ofDay(20811, 1)) && JSON.stringify(S.ofDay(20811, 1)) !== JSON.stringify(S.ofDay(20812, 1)) && S.today(Date.UTC(2026, 11, 24, 20, 31)) === S.today(Date.UTC(2026, 11, 25, 9)), 'a day has its own songs, from midnight in Tehran');
	const ask = R.lay(S.LESSONS[0].parts[4], S.LESSONS[0].keys).ask, E = R.ear(ask);
	ok(E.hear(ask[0].k, 1) === 'right' && E.hear(ask[0].k, 1.08) === 'same' && E.hear(ask[2].k, 1.5) === 'wrong' && E.hear(ask[1].k, 2) === 'right' && ask.slice(2).map((n, j) => E.hear(n.k, 3 + j)).pop() === 'done', 'the ear: right, a trembling finger, wrong, done');
	const slow = R.fit(ask.map((n) => 5 + n.t * 1.1), ask, 0.6), wild = R.fit([0, 0.2, 3, 3.1, 6], ask, 0.6);
	ok(slow.good && slow.err < 0.01 && !wild.good && wild.notes.every((n, j) => Math.abs(n.t - ask[j].t) <= 0.31), 'a slow player is in time, a wild one is not, both stay in the song', `${slow.err.toFixed(2)} ${wild.err.toFixed(2)}`);
	ok(R.stars({ mistakes: 0, good: 5, asked: 5 }) === 3 && R.stars({ mistakes: 9, good: 0, asked: 5 }) === 1 && R.stars({ mistakes: 2, good: 0, asked: 5 }) === 2, 'stars');
	const L = S.LESSONS[3], song = L.parts.map((P) => ({ P, bpm: L.bpm, notes: P.open ? R.loose([{ k: 1, t: 0.1 }, { k: 4, t: 1.4 }], [4, 8]) : R.lay(P, L.keys).ask })), str = R.pack(song.map((q) => q.notes)), back = R.unpack(str);
	ok(str.length < 140 && back.every((q, i) => q.length === song[i].notes.length && q.every((n, j) => n.k === song[i].notes[j].k && Math.abs(n.t - song[i].notes[j].t) < 0.011)), 'a song is kept in a few letters', str);
	const A = R.arrange(song, L.style);
	ok(A.bars.length === 6 && A.list.filter((q) => q.mine).length === song.reduce((n, q) => n + q.notes.length, 0) && A.list.every((q) => q.t >= 0 && q.t < A.end && q.v <= 0.7), 'the band plays every note of the player', `${A.end.toFixed(0)}s`);
	let worst = '';
	for (const [n, m] of [['key', 48], ['key', 60], ['key', 72], ['bass', 36], ['string', 78], ['brush', 60], ['kick', 60], ['tap', 60]]) { const d = Z.render(n, m, 22050); let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); if (!(p > 0.3 && p < 0.85) || Math.abs(d[d.length - 1]) > 0.001) worst += n + m; }
	ok(!worst, 'instruments: no clipping, no cut tails', worst);
}

/** A pupil inside the page: plays what is asked on the real buttons, in time. err(i): how many mistakes in phrase i. */
const PUPIL = () => {
	const d = document.querySelector('.gg'), g = d.kmprDebug, hit = (k) => { const b = d.querySelector(`.gm-key[data-k="${k}"]`); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 })); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); };
	const P = window.__pupil = { err: () => 0, left: {}, on: true, at: 0, was: '', base: 0, phases: new Set(), acts: new Set(), out: new Set(), frees: 0 };
	const tick = () => {
		if (!P.on || !d.isConnected) return;
		const ph = g.phase, id = ph + g.i + '/' + g.tries;
		P.phases.add(ph);
		if (g.him.now) P.acts.add(g.him.now);
		// everything of his stays in his box
		const B = d.querySelector('.gm-box').getBoundingClientRect();
		d.querySelectorAll('.gm-face, .gm-hand svg, .gm-hold svg, .gm-say:not([hidden]), .gm-lostbox:not([hidden]) svg').forEach((n) => { const r = n.getBoundingClientRect(); if (r.width && getComputedStyle(n).visibility !== 'hidden' && (r.left < B.left - 1 || r.right > B.right + 1 || r.top < B.top - 1 || r.bottom > B.bottom + 1)) P.out.add(`${n.className.baseVal ?? n.className}@${g.him.now || ph}`); });
		if (id !== P.was) { P.was = id; P.base = g.T + 0.25; if (ph === 'wait') P.at = P.base; }
		if (ph === 'answer' && g.next) {
			const n = g.next, ask = g.O.ask, i = ask.indexOf(n), spb = 0.62, due = P.base + (n.t - ask[0].t) * spb;
			if (g.T >= due) {
				P.left[g.i] ??= P.err(g.i);
				if (P.left[g.i] > 0) { P.left[g.i]--; hit(g.keys.find((k) => k !== n.k && (!i || k !== ask[i - 1].k))); P.was = ''; } else hit(n.k);
			}
		} else if ((ph === 'wait' || ph === 'free') && g.T >= P.at) { if (ph === 'wait') P.frees++; hit(g.keys[(P.frees + Math.floor(g.T * 3)) % g.keys.length]); P.at = g.T + 0.4; }
		requestAnimationFrame(tick);
	};
	tick();
};

(async () => {
	await rules();
	if (args.includes('--rules')) { console.log(fails ? `${fails} FAILED` : 'ALL OK'); process.exit(fails ? 1 : 0); }
	let dev = '';
	if (DEV) dev = require(path.join(THEME, 'node_modules/esbuild')).buildSync({ entryPoints: [path.join(SRC, 'gapo-maestro.js')], bundle: true, format: 'esm', write: false, charset: 'utf8', target: 'es2020', logLevel: 'silent' }).outputFiles[0].text;
	const chunk = DEV ? 'gapo-maestro-dev.js' : fs.readdirSync(CH).find((f) => f.startsWith('gapo-maestro-'));
	if (!chunk) { console.log(' FAIL  not built yet: build first or use QC_DEV=1'); process.exit(1); }
	const b = await launch();
	process.on('unhandledRejection', (e) => { console.log(' FAIL  broke off:', e && e.message); b.process().kill('SIGKILL'); process.exit(1); });
	const run = async ([name, w, h, touch]) => {
		const T = name + ':', calm = name === 'calm', page = await (await b.createBrowserContext()).newPage(), errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('console', async (m) => { if (m.type() !== 'error' || /Failed to load resource/.test(m.text())) return; const l = m.location(), more = await Promise.all(m.args().map((q) => q.evaluate((o) => (o && (o.stack || JSON.stringify(o))) || String(o)).catch(() => ''))); errors.push(`${m.text()} ${more.join(' ').slice(0, 300)} ${(l.url || '').split('/').pop()}:${l.lineNumber}:${l.columnNumber}`); });
		if (calm) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
		if (DEV) {
			await page.setBypassServiceWorker(true);
			await page.setRequestInterception(true);
			page.on('request', (r) => (/gapo-maestro-dev\.js/.test(r.url()) ? r.respond({ status: 200, contentType: 'text/javascript', body: dev }) : /gapo-maestro\.css/.test(r.url()) ? r.respond({ status: 200, contentType: 'text/css', body: fs.readFileSync(path.join(THEME, 'tailwind/custom/games/gapo-maestro.css'), 'utf8') }) : r.continue()));
		}
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		await page.evaluateOnNewDocument(() => { localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: '11111111-2222-4333-8444-555555555555', nickname: 'QC', hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 }, recent: [] })); localStorage.setItem('kmpr_bibo_abc', '1'); });
		await page.goto(`${BASE}/games/bibo/`, { waitUntil: 'load', timeout: 120000 });
		await page.mouse.click(3, h - 3);
		await page.evaluate(async (u) => { const m = await import(u); window.__rep = []; await m.open({ onClose: () => (window.__closed = 1), report: (r) => window.__rep.push(r) }); }, `/wp-content/themes/kmpr/public/js/games/chunks/${chunk}`);
		await sleep(600);
		const shot = (l) => shots && page.screenshot({ path: path.join(OUT, `gapo-maestro-${name}-${l}.png`) });
		const g = (x) => page.evaluate(new Function(`const g = document.querySelector('.gg').kmprDebug; return (${x});`));
		/** Out of the screen, or a target under 44px. */
		const fits = (q) => page.evaluate((q) => [...document.querySelectorAll('.gg ' + q)].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').filter((e) => { const r = e.getBoundingClientRect(); return !(r.left >= -0.5 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && (e.tagName !== 'BUTTON' || (r.width >= 43.9 && r.height >= 43.9))); }).map((e) => e.className + '|' + e.textContent.slice(0, 12)).join(), q);
		const phase = (p, ms = 60000) => page.waitForFunction((p) => document.querySelector('.gg').kmprDebug.phase === p, { timeout: ms, polling: 60 }, p);
		const press = async (q) => { const [x, y] = await page.$eval('.gg ' + q, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
		const rate = (v) => page.evaluate((v) => { document.querySelector('.gg').kmprDebug.rate = v; }, v);
		await shot('menu0');
		ok(!(await fits('button')) && !(await fits('.gm-menu')) && (await page.$$eval('.gm-go:not(:disabled)', (a) => a.length)) === 1, T + ' the list fits, only the first lesson is open', await fits('button'));
		await press('[data-lesson="0"]');
		await phase('answer');
		await shot('answer');
		ok(!(await fits('button')) && !(await fits('.gm-paper')) && !(await fits('.gm-line')) && !(await fits('.gm-box')), T + ' the game fits, keys ≥ 44px', await fits('button'));
		// the first phrase with a real finger or the keyboard
		for (let q = 0; q < 3; q++) { const k = await g('g.next.k'), n = (await g('g.keys')).indexOf(k); if (touch || q === 1) await press(`.gm-key[data-k="${k}"]`); else await page.keyboard.press('asdfg'[n]); await sleep(420); }
		ok((await g('g.phase')) !== 'answer' && (await g('g.mistakes')) === 0, T + ' touch, mouse and keys play the piano');
		// each size plays other lessons, together all of them
		const mine = { p360: [0, 2], p390: [1, 6], l844: [4, 7], d1280: [3, 5], calm: [0] }[name];
		await page.evaluate(PUPIL);
		await rate(6);
		for (const n of mine) {
			if (n) { await page.evaluate((n) => { const g = document.querySelector('.gg').kmprDebug; __pupil.left = {}; g.lesson(n); }, n); if (shots) { await phase('show'); await sleep(900); await shot(`l${n + 1}`); } }
			await phase('song');
			if (shots) { await sleep(700); await shot(`song${n + 1}`); }
			if (n === 7) { await sleep(1500); await g('g.skip()'); ok((await g('g.phase')) === 'end', T + ' after the whole song somebody answers'); await rate(2); for (const [ms, l] of [[2300, 'end1'], [1500, 'end2'], [900, 'end3'], [1500, 'end4']]) { await sleep(ms); await shot(l); } await phase('card', 20000); ok(await page.$eval('.gm-scene', (e) => e.classList.contains('has-bow')), T + ' the bow is on the stand'); await rate(6); } else await phase('card');
			await sleep(500);
			const r = await page.evaluate(() => [__rep.at(-1), JSON.parse(localStorage.kmpr_gapo_maestro_p), Number(localStorage.kmpr_gapo_maestro)]);
			ok((await g('g.card.n')) === 3 && r[0].stage === n + 1 && r[1].stars[n] === 3 && r[1].songs[n].split('.').length === 6 && r[2] === r[0].score && r[1].songs[n].split('.').every(Boolean), `${T} lesson ${n + 1} played right: three stars, song kept`, JSON.stringify([r[0], await g('[g.mistakes, g.good]'), r[1].songs[n]]));
			await shot(`card${n + 1}`);
			ok(!(await fits('.gm-card')) && !(await fits('.gm-card button')), `${T} card ${n + 1} fits`, (await fits('.gm-card')) + (await fits('.gm-card button')));
		}
		// a pupil who errs: three times in the first phrase, once or twice in the others
		await page.evaluate(() => { __pupil.left = {}; __pupil.err = (i) => [3, 2, 1, 0, 2, 5][i]; });
		await g('g.lesson(1)');
		await page.waitForFunction(() => document.querySelector('.gg').kmprDebug.helped, { timeout: 30000, polling: 30 });
		await rate(1);
		await sleep(500); await shot('throw1'); await sleep(1300); await shot('throw2');
		ok((await g('g.phase')) !== 'show' && (await page.$$('.gm-key.is-help')).length === 1, T + ' third mistake: he throws them, the key lights up, nobody waits for him');
		await rate(6);
		await phase('song');
		const m = await g('g.mistakes');
		await g('g.skip()');
		await phase('card');
		ok(m === 13 && (await g('g.card.n')) <= 2, T + ' many mistakes: the lesson still ends well', `${m} mistakes, ${await g('g.card.n')} star`);
		await sleep(700);
		await shot('card-err');
		await press('[data-hear]');
		await phase('song');
		ok((await page.$$('.gm-cell.is-done')).length === 6, T + ' the player hears the own song again');
		await press('.gm-skip');
		await phase('card');
		// every act once: on time, in his box
		await page.evaluate(() => { __pupil.on = false; });
		await press('[data-leave]');
		await sleep(400); // the panel pops in for 0.2 s
		await shot('menu');
		ok(!(await fits('.gm-menu')) && !(await fits('button')) && !(await fits('.gm-row')) && (await page.$$('.gm-hear')).length >= 1, T + ' the list again, with songs to hear', await fits('button'));
		if (name === 'p360' || name === 'l844' || calm) {
			await rate(name === 'l844' ? 1.4 : calm ? 4 : 1.4);
			const a = await page.evaluate(async () => {
				const g = document.querySelector('.gg').kmprDebug, box = document.querySelector('.gm-box'), res = [], slow = [];
				let on = true;
				const out = new Set(), look = () => { if (!on) return; const B = box.getBoundingClientRect(); document.querySelectorAll('.gm-face, .gm-hand svg, .gm-hold svg, .gm-bat, .gm-say:not([hidden]), .gm-lostbox:not([hidden]) svg').forEach((n) => { const r = n.getBoundingClientRect(); if (r.width && getComputedStyle(n).visibility !== 'hidden' && (r.left < B.left - 1 || r.right > B.right + 1 || r.top < B.top - 1 || r.bottom > B.bottom + 1)) out.add(`${n.className.baseVal ?? n.className}@${g.him.now} ${[r.left - B.left, B.right - r.right, r.top - B.top, B.bottom - r.bottom].map(Math.round)}`); }); requestAnimationFrame(look); };
				look();
				for (const n of [...Object.values(g.glad), ...Object.values(g.upset)].flat()) { const t = g.T; res.push(await g.him.act(n)); if (g.T - t > (n === 'throw' ? 4.6 : 2.15)) slow.push(`${n} ${(g.T - t).toFixed(1)}`); }
				on = false;
				return { n: res.length, ok: res.every(Boolean), slow, out: [...out], glad: Object.values(g.glad).flat().length, upset: Object.values(g.upset).flat().length };
			});
			ok(a.ok && !a.slow.length && a.glad >= 7 && a.upset >= 8, `${T} ${a.glad} happy and ${a.upset} unhappy reactions, none longer than two seconds`, a.slow.join());
			ok(!a.out.length, T + ' none of them leaves his box', a.out.slice(0, 6).join(' | '));
			const deck = await g('(() => { const r = []; for (let i = 0; i < 60; i++) r.push(g.him.draw(g.upset, "small")); return r; })()');
			ok(new Set(deck).size === 5 && deck.every((q, i) => q !== deck[i - 1]), T + ' never the same reaction twice in a row');
		}
		const seen = await page.evaluate(() => [[...__pupil.acts], [...__pupil.out]]);
		ok(seen[0].includes('throw') && !seen[1].length, T + ' nothing was cut off while playing', JSON.stringify(seen[1].slice(0, 5)));
		// hidden tab: the clock stands still, the notes too
		await g('g.lesson(0)');
		await rate(1);
		await sleep(900);
		const still = await page.evaluate(async () => { const g = document.querySelector('.gg').kmprDebug, hide = (v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }; hide(true); const a = g.T; await new Promise((r) => setTimeout(r, 500)); const b = g.T, s = document.querySelector('.gg').kmprSound.context; const st = s && s.state; hide(false); await new Promise((r) => setTimeout(r, 400)); return [b - a, st, g.T > b]; });
		ok(still[0] === 0 && still[1] !== 'running' && still[2], T + ' hidden tab: everything waits', JSON.stringify(still));
		ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), T + ' no sideways scroll');
		await page.keyboard.press('Escape');
		await sleep(250);
		ok(await page.evaluate(() => window.__closed === 1 && !document.querySelector('.gg') && document.documentElement.style.overflow === ''), T + ' closed, page free again');
		ok(!errors.length, T + ' no errors', errors.slice(0, 3).join(' | '));
	};
	const all = [...SIZES.filter(([n]) => n !== 't768'), ['calm', 390, 844, true]].filter(([n]) => !only.length || only.includes(n));
	for (const s of all) await run(s);
	console.log(fails ? `${fails} FAILED` : 'ALL OK');
	b.process().kill('SIGKILL');
	process.exit(fails ? 1 : 0);
})();
