/**
 * QC of «گشنه‌سواران» (slug and engine sky-shooter). The parts do not need each other; run them side by side:
 *   NODE_PATH=../../korosh-qc/node_modules node sky.test.js <size> --part=pages|solo|online|sync|sound|lag
 *   pages   menu, map, «آسمان من» (choice, at least two), sheet of the duel; layout and small buttons at this size
 *   solo    a level by real taps: talk, hits, a wrong shot at a friend, stars, card, next level; pause, reload in the free game, its end; keys
 *   online  two browsers: competitive (hits, wrong colour, same points on both sides, result, rematch) and, with --duo, together (hearts, end)
 *   sync    two browsers on a slow line (LATENCY, default 300 ms, one of them with CPU ÷ 4): how late the shots of the other one are seen, clocks, frames
 *   sound   the recordings: loaded, every one begins at once, played by the game
 *   lag     frame times with a slowed CPU (THR, default 4) in a full sky, with this arm (ARM, default sling)
 * QC_DEV=sky-shooter tests the sources without a production build (CSS: node games-css.js). `kmprDebug` is only used to look and to aim.
 */
const T = require('./_lib'), { sleep } = T, SLUG = 'sky-shooter';
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1], size = process.argv[2] || 'p390', part = arg('part') || 'pages', DUO = process.argv.includes('--duo');
const S = T.SIZES.find((s) => s[0] === size), R = T.reporter(`${SLUG} ${size} ${part}${DUO ? ' together' : ''}`);
const D = (p, fn, ...a) => p.page.evaluate(`(${fn})(document.querySelector('[data-stage]').kmprDebug, ...${JSON.stringify(a)})`);
/** Where the first thing for this side is now, in page pixels (a little ahead of its flight). */
const spot = (p, side) => D(p, (d, side) => {
	const v = d.scene.v, r = document.querySelector('.sk__play').getBoundingClientRect(), l = d.scene.things.filter((e) => (side === 'friend' ? e.T.friend : !e.T.friend && (side < 0 || e.side === side || (side < 2 && e.side === 2))) && e.x > 0.06 && e.x < 0.94 && e.y > 70 && e.y < v.base - 30);
	const e = l.sort((a, b) => b.a / b.life - a.a / a.life)[0];
	return e ? { x: r.left + e.x * r.width, y: r.top + (e.y / 540) * r.height, id: e.id } : null;
}, side);
const hunt = async (p, side, ms, until) => { const end = Date.now() + ms; let n = 0; while (Date.now() < end) { if (until && (await until())) break; const s = await spot(p, side).catch(() => null); if (s) { await T.tapAt(p, s.x, s.y); n++; } await sleep(s ? 170 : 60); } return n; };
const sk = (p, a) => T.tapSel(p, `[data-sk="${a}"]`);

async function pages(b) {
	const p = await T.open(b, SLUG, S), fits = async (what) => { const l = (await T.layout(p)).filter((x) => !/outside stage/.test(x)); R.ok(!l.length, `${what}: fits`, l.join(' | ')); };
	await T.play(p);
	R.ok((await D(p, (d) => d.run.m)) === 'level', 'the first time it begins at once with level 1');
	await sleep(300); await fits('level'); await T.shot(p, 'sky', 'talk');
	await sk(p, 'menu'); await sleep(300);
	R.ok((await p.page.$$('.sk-menu button')).length === 6, 'menu with six ways'); await fits('menu'); await T.shot(p, 'sky', 'menu');
	await sk(p, 'map'); await sleep(300);
	R.ok((await p.page.$$eval('.sk-ch button', (l) => [l.length, l.filter((x) => !x.disabled).length].join())) === '36,1', '36 levels, only the first one open'); await fits('map'); await T.shot(p, 'sky', 'map');
	await sk(p, 'menu'); await sk(p, 'sky'); await sleep(300);
	R.ok((await p.page.$$eval('.sk-grid button', (l) => [l.length, l.filter((x) => !x.disabled).length].join())) === '18,3', '18 things, three from the start'); await fits('sky'); await T.shot(p, 'sky', 'mine');
	await sk(p, 'pick:kite'); await sk(p, 'pick:duck');
	R.ok((await D(p, (d) => d.save.sky.length)) === 2, 'one can go, the last two stay');
	await p.page.evaluate(() => (document.querySelector('.sk-page').scrollTop = 0)); await sk(p, 'menu'); await sk(p, 'duel'); await sleep(500); await T.shot(p, 'sky', 'duel');
	R.ok(await p.page.evaluate(() => !!document.querySelector('.mxm-back') && /ربات/.test(document.querySelector('[data-layer]').innerText)), 'the sheet for two has a way back');
	await sk(p, 'home').catch(() => p.page.click('[data-sk-home]')); await sleep(300);
	R.ok((await D(p, (d) => d.pages.name)) === 'menu', 'back in the menu');
	return p;
}

async function solo(b) {
	const p = await T.open(b, SLUG, S);
	await T.play(p);
	const lines = await p.page.$eval('.sk-talk', (e) => e.innerText);
	R.ok(lines.length > 20, 'the two talk first', lines.replace(/\s+/g, ' ').slice(0, 60));
	await T.tapAt(p, p.w / 2, p.h / 2); await sleep(250);
	R.ok(await p.page.$eval('.sk-talk', (e) => e.hidden), 'a tap skips the talk');
	const n = await hunt(p, -1, 50000, () => D(p, (d) => d.pages.name === 'card'));
	const s = await D(p, (d) => ({ card: d.pages.name, stars: d.save.stars, h: d.run.hits, need: d.run.L.need, next: d.save.next }));
	R.ok(s.card === 'card' && s.stars > 0 && s.h >= s.need && s.next === 1, 'level 1 won by taps', JSON.stringify({ ...s, taps: n }));
	await sleep(900); await T.shot(p, 'sky', 'card');
	const l = (await T.layout(p)); R.ok(!l.length, 'card fits', l.join(' | '));
	await sk(p, 'level:1'); await sleep(500);
	R.ok((await D(p, (d) => d.run.n)) === 1, '«مرحلهٔ بعد» goes on');
	R.ok((await T.pauseResume(p)) === 'ok', 'pause and on');
	// a friend: the third level of the fair has little birds
	await D(p, (d) => { d.act('level', 8); }); await sleep(200); await T.tapAt(p, p.w / 2, p.h / 2);
	await D(p, (d) => { d.run.hit({ T: { pts: 100, move: 'x' }, x: 0.5, y: 200, kind: 'kite', full: 1 }); });
	let f = null; for (let i = 0; i < 250 && !f; i++) { f = await spot(p, 'friend'); if (!f) await sleep(80); }
	if (f) { const h = await D(p, (d) => d.run.hits); await T.tapAt(p, f.x, f.y); await sleep(80); const h2 = await D(p, (d) => d.run.hits); R.ok(h2 <= h, 'a little bird costs a bite', `${h} → ${h2}`); } else R.ok(false, 'no friend came');
	// the free game: a reload, then the end
	await D(p, (d) => d.act('free')); await hunt(p, -1, 9000);
	const was = await D(p, (d) => ({ t: d.run.t, s: d.run.save() }));
	R.ok(was.s && was.s.score > 0, 'the free game counts', JSON.stringify(was.s));
	await p.page.evaluate(() => (sessionStorage.qcKeep = 1));
	await p.page.reload({ waitUntil: 'domcontentloaded' }); await p.page.waitForSelector('[data-overlay]:not([hidden]) button', { timeout: 15000 }); await sleep(900);
	const go = await p.page.evaluate(() => { const b = [...document.querySelectorAll('[data-overlay] button')].find((x) => /ادامه/.test(x.textContent) && x.getClientRects().length); if (b) b.click(); return b ? b.textContent.trim() : document.querySelector('[data-overlay]').innerText.slice(0, 80); });
	await p.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug?.run, { timeout: 8000 }).catch(() => {}); await sleep(400);
	const now = await D(p, (d) => ({ m: d.run && d.run.m, s: d.run && d.run.save() }));
	R.ok(now.m === 'free' && now.s && now.s.score >= was.s.score - 100 && Math.abs(now.s.t - was.s.t) < 4, 'after a reload it goes on', `${go}: ${JSON.stringify(now)}`);
	if (!S[3] && now.m === 'free') { await p.page.mouse.move(p.w / 2, p.h / 3); await p.page.keyboard.press('ArrowLeft'); await p.page.keyboard.press('Space'); R.ok((await D(p, (d) => d.run.forks.n)) < 6, 'space shoots'); }
	const over = await (async () => { for (let i = 0; i < 130; i++) { if (await T.overShown(p.page)) return true; await sleep(300); } return false; })();
	R.ok(over, 'without a shot the hearts run out and it ends'); await T.shot(p, 'sky', 'over');
	if (over) { await T.again(p.page); await sleep(700); R.ok((await D(p, (d) => d.run.m)) === 'free', '«دوباره» is the free game again'); }
	const z = await T.rapidTaps(p, p.w / 2, p.h / 2.4); R.ok(z.scale === 1 && !z.hs, 'fast taps do not zoom');
	return p;
}

async function online(b) {
	const all = [], ID = DUO ? ['aaaaaaaa-5151-4151-8151-aaaaaaaaaa03', 'aaaaaaaa-5151-4151-8151-aaaaaaaaaa04'] : ['aaaaaaaa-5151-4151-8151-aaaaaaaaaa01', 'aaaaaaaa-5151-4151-8151-aaaaaaaaaa02'];
	const person = async (i, url, sz) => {
		const [name, w, h, touch] = sz, page = await (await b.createBrowserContext()).newPage(), errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
		await page.evaluateOnNewDocument((id, nickname) => localStorage.getItem('kmpr_arcade_v1') || localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } })), ID[i], ['آرش', 'بهار'][i]);
		if (process.env.QC_DEV) { const V = require('../dev-build'); await V.attach(page, (online.b ||= await V.build(process.env.QC_DEV))); }
		await page.goto(T.BASE + url, { waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(1200);
		const p = { page, errors, name, w, h, touch }; all.push(p); return p;
	};
	const click = (p, sel) => p.page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && !x.disabled); if (e) e.click(); return !!e; }, sel);
	const until = async (p, sel, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await click(p, sel)) return; await sleep(150); } throw new Error('missing ' + sel); };
	const live = (p) => p.page.waitForFunction(() => { const d = document.querySelector('[data-stage]').kmprDebug; return d && d.versus && d.versus.mode === 'online' && d.run && d.run.m === 'duel'; }, { timeout: 20000 }).then(() => true, () => false);
	const st = (p) => D(p, (d) => { const V = d.versus.V; return V ? { seat: V.seat, pts: V.pts, n: V.n, bad: V.bad, hearts: V.hearts, over: V.over, winner: V.winner, m: V.m, sky: V.evs.slice(0, 20).map((e) => e.kind + e.side + e.t).join() } : null; });
	const A = await person(0, `/games/${SLUG}/`, S);
	await until(A, '[data-act="play"]'); await sleep(500); await until(A, '[data-sk="menu"]'); await until(A, '[data-sk="duel"]');
	await until(A, '[data-mx-card="online"]'); await sleep(300);
	if (DUO) await A.page.evaluate(() => { const b = [...document.querySelectorAll('[data-layer] button, [data-layer] label')].find((x) => x.textContent.trim() === 'همکاری' && x.getClientRects().length); b.click(); });
	await T.shot(A, 'sky', `sheet${DUO ? '-duo' : ''}`);
	await until(A, '[data-mx="create"]'); await A.page.waitForSelector('[data-mx="copy"]', { timeout: 15000 });
	const slow = part === 'sync' ? +process.env.LATENCY || 300 : 0;
	const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url), B = await person(1, link.replace(/^https?:\/\/[^/]+/, ''), T.SIZES[size === 'd1280' ? 1 : 4]);
	R.ok((await live(A)) && (await live(B)), 'the link starts it for both'); await sleep(500);
	const s0 = await Promise.all([st(A), st(B)]);
	R.ok(s0[0].seat !== s0[1].seat && s0[0].sky === s0[1].sky, 'two seats, one sky'); await T.shot(A, 'sky', `intro${DUO ? '-duo' : ''}`);
	if (slow) {
		const watch = (p) => D(p, (d) => {
			window.LOG = []; window.F = []; window.JUMP = 0;
			const was = d.scene.burst; d.scene.burst = (e, who, b) => { LOG.push([e.id, who, Date.now()]); return was(e, who, b); };
			let l = performance.now(), c = d.run.t; const f = (t) => { F.push(t - l); const n = d.run ? d.run.t : c, gap = Math.abs(n - c - (t - l) / 1000); if (t - l < 60) JUMP = Math.max(JUMP, gap); l = t; c = n; requestAnimationFrame(f); }; requestAnimationFrame(f);
		});
		for (const [p, cpu] of [[A, 4], [B, 1]]) { const c = await p.page.createCDPSession(); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: slow, downloadThroughput: 200000, uploadThroughput: 90000 }); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu }); await watch(p); }
		await sleep(3600);
		const off = await Promise.all([A, B].map((p) => D(p, (d) => [d.run.t, Date.now()])));
		const wait = (ms) => sleep(ms);
		await Promise.all([hunt(A, s0[0].seat, 22000), hunt(B, s0[1].seat, 22000)]); await wait(2500);
		const L = await Promise.all([A, B].map((p) => p.page.evaluate(() => { const f = F.slice(5).sort((a, b) => a - b); return { log: LOG, p95: +f[Math.floor(f.length * 0.95)].toFixed(1), slow: f.filter((x) => x > 34).length, jump: Math.round(JUMP * 1000) }; })));
		const late = []; let miss = 0; [0, 1].forEach((i) => { const me = s0[i].seat; for (const [id, who, t] of L[i].log) if (who === me) { const o = L[1 - i].log.find((x) => x[0] === id); if (o && o[1] === me) late.push(o[2] - t); else miss++; } });
		late.sort((a, b) => a - b); const q = (k) => late[Math.floor(late.length * k)];
		R.ok(Math.abs(off[0][0] - off[1][0] - (off[0][1] - off[1][1]) / 1000) < 0.25, 'both clocks show the same time', `${off[0][0].toFixed(2)} ${off[1][0].toFixed(2)}`);
		R.ok(q(0.5) < 1100 + slow && q(0.95) < 1700 + slow * 2, `shots of the other one with ${slow} ms on the line`, `half within ${q(0.5)} ms, 95 % within ${q(0.95)} ms, ${late.length} seen, ${miss} not seen`);
		R.ok(L.every((x) => x.p95 < 34 && x.jump < 60), 'the picture stays smooth, the clock does not jump', JSON.stringify(L.map(({ log, ...x }) => x)));
		const s = await Promise.all([st(A), st(B)]); R.ok(s[0].pts.join() === s[1].pts.join(), 'the same points', s[0].pts.join());
		return { page: A.page, errors: all.flatMap((p) => p.errors) };
	}
	const end = (p) => async () => (await st(p))?.over;
	if (DUO) {
		await sleep(4300); await Promise.all([hunt(A, s0[0].seat, 14000), hunt(B, s0[1].seat, 14000)]); await sleep(2500);
		const s = await Promise.all([st(A), st(B)]); R.ok(s[0].n[0] > 2 && s[0].n[1] > 2 && s[0].pts.join() === s[1].pts.join(), 'both help, one score', JSON.stringify([s[0].n, s[0].pts, s[0].hearts])); await Promise.all([T.shot(A, 'sky', 'duo-a'), T.shot(B, 'sky', 'duo-b')]);
		await A.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.versus.V?.over, { timeout: 45000 }).catch(() => {}); await sleep(4500);
	} else {
		await sleep(4200);
		// one shot at the wrong colour first
		let f = null; for (let i = 0; i < 80 && !f; i++) { f = await spot(A, 1 - s0[0].seat); if (!f) await sleep(60); }
		if (f) await T.tapAt(A, f.x, f.y);
		await Promise.all([hunt(A, s0[0].seat, 26000), hunt(B, s0[1].seat, 9000)]); await sleep(2200);
		const s = await Promise.all([st(A), st(B)]);
		R.ok(s[0].pts.join() === s[1].pts.join() && s[0].n[0] > 3 && s[0].n[1] > 2, 'the same points on both screens', JSON.stringify([s[0].n, s[0].pts, s[0].bad]));
		R.ok(s[0].bad[s0[0].seat] > 0, 'the wrong colour was counted'); await Promise.all([T.shot(A, 'sky', 'vs-a'), T.shot(B, 'sky', 'vs-b')]);
		// B's page is loaded again in the middle
		await B.page.reload({ waitUntil: 'domcontentloaded' }); await sleep(1500); if (!(await D(B, (d) => !!d.versus?.V).catch(() => false))) { for (const q of ['[data-act="play"]', '[data-act="resume"]', '[data-mx="rejoin"]', '[data-act="rejoin"]']) await click(B, q); }
		R.ok(await live(B), 'a reload in the middle: back in the match'); const back = await st(B); R.ok(back && back.m === s[0].m && back.n[s0[1].seat] >= s[1].n[s0[1].seat], 'with its points', JSON.stringify(back && back.n));
		await A.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.versus.V?.over, { timeout: 60000 }).catch(() => {}); await sleep(4500);
	}
	const res = (p) => p.page.evaluate(() => { const l = document.querySelector('[data-layer]:not([hidden])'); return l ? l.innerText.replace(/\s+/g, ' ').slice(0, 170) : ''; }), t = [await res(A), await res(B)];
	R.ok(t.every(Boolean), 'both see a result', t.join(' || ')); await T.shot(A, 'sky', `result${DUO ? '-duo' : ''}`);
	if (await click(A, '[data-mx="rematch"]')) { await sleep(2000); await click(B, '[data-mx="rematch"]'); const m = s0[0].m; const again = await A.page.waitForFunction((m) => document.querySelector('[data-stage]').kmprDebug.versus.V?.m > m, { timeout: 15000 }, m).then(() => true, () => false); R.ok(again, 'rematch'); } else R.ok(false, 'no rematch button');
	return { page: A.page, errors: all.flatMap((p) => p.errors) };
}

async function sound(b) {
	const p = await T.open(b, SLUG, S), hits = []; p.page.on('response', (r) => /hunt\.mp3/.test(r.url()) && hits.push(r.status()));
	await p.page.evaluateOnNewDocument(() => { window.PLAYED = []; const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { PLAYED.push([performance.now(), this.buffer.duration]); return st.apply(this, a); }; const o = JSON.parse(localStorage.kmpr_arcade_v1); o.sound = true; localStorage.kmpr_arcade_v1 = JSON.stringify(o); });
	await p.page.reload({ waitUntil: 'domcontentloaded' }); await p.page.waitForSelector('[data-act="play"]'); await sleep(900); await T.play(p); await sleep(1500);
	R.ok(hits.length === 1 && hits[0] < 300, 'one file, fetched once', hits.join());
	await T.tapAt(p, p.w / 2, p.h / 2); await sleep(1800);
	const s = await spot(p, -1); const n = await p.page.evaluate(() => PLAYED.length); await p.page.evaluate(() => (window.T0 = 0)); await p.page.evaluate(() => addEventListener('pointerdown', () => (T0 = performance.now()), { capture: true, once: true })); await T.tapAt(p, s.x, s.y); await sleep(1400);
	const r = await p.page.evaluate((n) => PLAYED.slice(n).map(([t, d]) => [Math.round(t - T0), +d.toFixed(2)]), n);
	R.ok(r.length >= 3 && r[0][0] < 40, 'shot, cry and bite are heard, the shot at once', JSON.stringify(r));
	return p;
}

async function lag(b) {
	const thr = +process.env.THR || 4, p = await T.open(b, SLUG, S);
	await T.play(p);
	await p.page.evaluate((arm) => { const o = document.querySelector('[data-stage]').kmprDebug; Object.defineProperty(o.save, 'arm', { get: () => arm, set() {} }); o.act('free'); }, process.env.ARM || 'sling');
	const c = await p.page.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: thr });
	await D(p, (d) => { d.save.opened; const s = d.run.save(); s.t = 170; s.hearts = 99; s.kinds = ['duck', 'balloon', 'kite', 'drone', 'crow', 'ufo', 'hotair', 'dragon']; const n = d.solo.playFree(s); d.act('free'); d.restore ? d.restore(s) : n; });
	await sleep(1500);
	await p.page.evaluate(() => { window.F = []; let l = performance.now(); const f = (t) => { F.push(t - l); l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); window.LT = []; new PerformanceObserver((e) => e.getEntries().forEach((x) => LT.push(Math.round(x.duration)))).observe({ entryTypes: ['longtask'] }); });
	const taps = await hunt(p, -1, 14000);
	const r = await p.page.evaluate(() => { const f = F.slice(5).sort((a, b) => a - b), q = (k) => +f[Math.floor(f.length * k)].toFixed(1); return { frames: f.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), over33: f.filter((x) => x > 34).length, long: LT.length, longest: Math.max(0, ...LT) }; });
	const q = await D(p, (d) => ({ ratio: d.scene.q, things: d.scene.things.length, w: d.run.m }));
	R.ok(r.p95 < 34 && r.longest < 200, `CPU ÷ ${thr}: smooth in a full sky`, JSON.stringify({ taps, ...r, ...q }));
	return p;
}

(async () => {
	const b = await T.launch(); let p = null;
	try { p = await { pages, solo, online, sync: online, sound, lag }[part](b); R.ok(!p.errors.length, 'no page errors', p.errors.slice(0, 3).join(' | ')); } catch (e) { R.ok(false, 'stopped', e.stack.split('\n').slice(0, 3).join(' ')); }
	R.done(); b.process().kill('SIGKILL'); process.exit();
})();
