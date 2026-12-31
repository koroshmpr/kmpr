/**
 * QC of «فایروال» (slug and engine firewall). The rules themselves are played by robots in node: firewall.sim.mjs. Here, in a browser:
 *   NODE_PATH=../../korosh-qc/node_modules node firewall.test.js <size> --part=pages|play|stages|end|sound|lag [--calm]
 *   pages   first start, menu, map, sight and clothes; layout and small buttons at this size
 *   play    stage 1 won by real taps or clicks, ducking, dodging, loading, pause, a hidden tab, reload, another size of the window in the middle
 *   stages  all ten stages won by the robot of the sim in quick motion, one picture of each at real size; what the end opens
 *   end     the endless night: a snapshot after a reload, its end, the score that is sent, «دوباره»
 *   sound   the recordings and the air: loaded, played, silent when switched off, in a pause and in a hidden tab
 *   lag     frame times with a slowed CPU (THR, default 4) in the fullest stages and while the street moves
 * QC_DEV=firewall tests the sources without a production build (CSS: node games-css.js). `kmprDebug` is only used to look, to aim and to hurry.
 */
const T = require('./_lib'), { sleep } = T, SLUG = 'firewall', path = require('path');
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1], size = process.argv[2] || 'p390', part = arg('part') || 'pages', CALM = process.argv.includes('--calm');
const S = T.SIZES.find((s) => s[0] === size), touch = S[3];
let R = T.reporter(`${SLUG} ${size} ${part}`);
const D = (p, fn, ...a) => p.page.evaluate(`(${fn})(document.querySelector('[data-stage]').kmprDebug, ...${JSON.stringify(a)})`);
const fw = (p, a) => T.tapSel(p, `[data-fw="${a}"]`);
const fits = async (p, what) => { const l = (await T.layout(p)).filter((x) => p.scrolls ? !/outside stage/.test(x) : true); R.ok(!l.length, `${what}: fits`, l.join(' | ')); };
const has = async (p, bad) => R.ok(!p.errors.length, 'no script errors', p.errors.slice(0, 3).join(' | '));
/** A point of the world in pixels of the page. */
const toPage = (p, x, y) => D(p, (d, x, y) => { const v = d.scene.v, r = document.querySelector('.fw__play').getBoundingClientRect(); return { x: r.left + (x / v.W) * r.width, y: r.top + ((y - v.top) / v.H) * r.height }; }, x, y);
const live = (p) => p.page.waitForFunction(() => { const d = document.querySelector('[data-stage]').kmprDebug; return d && d.run && d.run.sim && !d.run.waiting; }, { timeout: 20000 });
/** Skip the lines before a stage. */
const go = async (p) => { await sleep(500); await p.page.waitForFunction(() => { const d = document.querySelector('[data-stage]').kmprDebug; return d.scene.sim && !document.querySelector('.fw-talk').classList.contains('is-wait'); }, { timeout: 15000 }); await sleep(500); if (await D(p, (d) => d.run.waiting)) { const r = await p.page.$eval('.fw', (e) => { const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height * 0.25]; }); await T.tapAt(p, ...r); } await live(p); };
/** Who can be shot now, in page pixels. */
const target = (p) => D(p, (d) => {
	const s = d.sim, g = s.g, v = d.scene.v, r = document.querySelector('.fw__play').getBoundingClientRect(), l = g.foes.filter((f) => f.spot && f.in > 0.8 && (f.kind !== 'shield' || f.st === 'aim')).map((f) => [f, s.foeAt(f)]).filter(([, q]) => q.x > 20 && q.x < v.W - 20).sort((a, b) => (b[0].st === 'aim') - (a[0].st === 'aim') || b[0].t - a[0].t)[0];
	return { ammo: g.ammo, phase: g.phase, shots: g.shots.length, name: d.pages.name, soon: g.foes.some((f) => f.st === 'aim' && f.need - f.t < 0.35), at: l && { x: r.left + (l[1].x / v.W) * r.width, y: r.top + ((l[1].y - 215 * l[1].s - v.top) / v.H) * r.height } };
});
const load = async (p) => { if (touch) await T.tapSel(p, '[data-do="duck"]'); else { await p.page.mouse.click(p.w / 2, p.h / 3, { button: 'right' }); } };
const step = async (p, d) => { if (touch) await T.tapSel(p, `[data-do="${d < 0 ? 'left' : 'right'}"]`); else await p.page.keyboard.press(d < 0 ? 'KeyA' : 'KeyD'); };
/** Plays with real input until the card comes. */
const fight = async (p, ms) => { const end = Date.now() + ms; let n = 0; while (Date.now() < end) { const t = await target(p).catch(() => null); if (!t || t.name) return n; if (t.phase === 'play' && (t.ammo < 2 || t.soon)) { await load(p); await sleep(700); continue; } if (t.at && t.ammo) { await T.tapAt(p, t.at.x, t.at.y); n++; await sleep(120); } else await sleep(60); } return n; };
/** The robot of the sim in the page, in quick motion. until: 'card' or seconds of the game */
let BOT = '';
const hurry = async (p, kind, secs, seed = 3) => { if (!BOT) { const m = await import('./firewall.sim.mjs'), r = await import('../../../themes/kmpr/javascript/games/engines/firewall/rules.js'); BOT = `window.__rng = ${r.rng.toString()}; window.__bot = (() => { const rng = window.__rng; return ${m.robot.toString()}; })();`; } await p.page.evaluate(BOT); return D(p, (d, kind, secs, seed) => { const run = d.run, bot = window.__bot(kind, seed); let t = 0; while (t < secs && d.run === run && !d.pages.name && document.querySelector('[data-overlay]').hidden) { bot(d.sim, 1 / 60); run.step(1 / 60); t += 1 / 60; } return t; }, kind, secs, seed); };
let last = null;
const open = async (b) => { const p = (last = await T.open(b, SLUG, S)); if (CALM) { await p.page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await p.page.reload({ waitUntil: 'domcontentloaded' }); await p.page.waitForSelector('[data-act="play"]'); await sleep(900); } return p; };
const pic = (p, n) => T.shot(p, 'fw', n + (CALM ? '-calm' : ''));

async function pages(b) {
	const p = await open(b); await T.play(p);
	R.ok(await D(p, (d) => d.run.m === 'stage' && d.run.n === 0), 'the first time it begins at once with stage 1');
	await sleep(500); const t = await p.page.$eval('.fw-talk', (e) => e.innerText); R.ok(/حلقه/.test(t) && t.length > 60, 'it says how to play', t.replace(/\s+/g, ' ').slice(0, 70)); await fits(p, 'lines'); await pic(p, 'talk');
	await go(p); await sleep(1700); await fits(p, 'stage'); await pic(p, 'start'); if (CALM) R.ok(await D(p, (d) => d.scene.calm), 'less motion: no rain, no shaking, one layer');
	await fw(p, 'menu'); await sleep(500); R.ok((await p.page.$$('.fw-menu button')).length === 4, 'menu with four ways'); await fits(p, 'menu'); await pic(p, 'menu');
	await fw(p, 'map'); await sleep(500); R.ok((await p.page.$$eval('.fw-map button', (l) => [l.length, l.filter((x) => !x.disabled).length].join())) === '10,1', '10 stages, only the first one open'); p.scrolls = true; await fits(p, 'map'); p.scrolls = false; await pic(p, 'map');
	await fw(p, 'menu'); await fw(p, 'look'); await sleep(600); p.scrolls = true; await fits(p, 'sight and clothes'); p.scrolls = false; await pic(p, 'look');
	await fw(p, 'colour:2'); await fw(p, 'size:2'); R.ok(await D(p, (d) => d.save.mine.colour === 2 && d.save.mine.size === 2), 'colour and size are open from the start');
	R.ok((await p.page.$$eval('.fw-look [data-fw^="shape"], .fw-look [data-fw^="wear"]', (l) => l.filter((x) => x.disabled).length)) === 4, 'three shapes and one coat are still closed');
	await fw(p, 'menu'); await fw(p, 'free'); await sleep(800); R.ok(await D(p, (d) => d.run.m === 'free'), 'the endless night is open'); await fits(p, 'endless');
	return p;
}

async function play(b) {
	const p = await open(b); await T.play(p); await go(p);
	// by real hands
	const y0 = await p.page.evaluate(() => scrollY); await sleep(900);
	await step(p, 1); await sleep(60); const lane = await D(p, (d) => d.sim.g.lane); R.ok(lane === 1, 'dodge to the right', String(lane)); await pic(p, 'dodge'); await step(p, -1); await step(p, -1); R.ok((await D(p, (d) => d.sim.g.lane)) === -1, 'and to the left'); await step(p, 1);
	const t = await toPage(p, 40, 120); await T.tapAt(p, t.x, t.y); await T.tapAt(p, t.x, t.y); R.ok((await D(p, (d) => d.sim.g.ammo)) === 6, 'a shot costs a round');
	await load(p); await sleep(260); R.ok(await D(p, (d) => d.sim.g.duck > 0.5), 'down behind the cover'); await pic(p, 'duck'); await sleep(900); R.ok(await D(p, (d) => d.sim.g.ammo === 8 && d.sim.g.duck < 0.2), 'loaded and up again');
	if (!touch) { await p.page.keyboard.down('KeyS'); await sleep(2900); R.ok(await D(p, (d) => !d.sim.g.down), 'nobody stays down for ever'); await p.page.keyboard.up('KeyS'); await sleep(700); }
	else { const v = await D(p, (d) => [d.scene.v.hx, d.scene.v.bottom - 60]), q = await toPage(p, ...v), c = p.page.touchscreen; await c.touchStart(q.x, q.y); await c.touchMove(q.x + 45, q.y); await c.touchEnd(); await sleep(80); R.ok((await D(p, (d) => d.sim.g.lane)) === 1, 'a swipe over the hero is a dodge too'); await step(p, -1); }
	R.ok((await T.pauseResume(p)) === 'ok', 'pause and on');
	const c0 = await D(p, (d) => d.sim.g.t); await p.page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(700); const c1 = await D(p, (d) => [d.sim.g.t, d.scene.loop.running]); await p.page.evaluate(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); document.querySelector('[data-overlay]:not([hidden]) [data-act="resume"]')?.click(); }); await sleep(300);
	R.ok(!c1[1] && c1[0] - c0 < 0.4, 'a hidden tab stops the game', JSON.stringify([c0, c1]));
	// another size in the middle
	const s0 = await D(p, (d) => [d.sim.g.score, d.sim.g.lives]); await p.page.setViewport({ width: S[2], height: S[1], isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 }); await sleep(900); await p.page.evaluate(() => document.querySelector('[data-overlay]:not([hidden]) [data-act="resume"]')?.click()); await sleep(500);
	const s1 = await D(p, (d) => { const r = document.querySelector('.fw').getBoundingClientRect(); return [d.sim.view.w === Math.round(d.scene.v.w), Math.round(r.width), Math.round(r.height), d.scene.v.w, d.scene.v.h, d.sim.g.phase]; }); R.ok(s1[0] && Math.abs(s1[1] - s1[3]) < 3, 'turned: the picture fits again and the game goes on', JSON.stringify([s0, s1])); await pic(p, 'turned');
	await p.page.setViewport({ width: S[1], height: S[2], isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 }); await sleep(900); await p.page.evaluate(() => document.querySelector('[data-overlay]:not([hidden]) [data-act="resume"]')?.click()); await sleep(400);
	const n = await fight(p, 80000), e = await D(p, (d) => ({ name: d.pages.name, st: d.save.st[0], sc: d.save.sc[0], next: d.save.next, lives: d.sim ? d.sim.g.lives : null }));
	R.ok(e.name === 'card' && e.st & 1 && e.next === 1, 'stage 1 won with real input', JSON.stringify({ ...e, shots: n })); await sleep(700); await fits(p, 'card'); await pic(p, 'card');
	R.ok((await p.page.evaluate(() => scrollY)) === y0, 'the page did not move');
	await fw(p, 'stage:1'); await go(p); R.ok(await D(p, (d) => d.run.n === 1), '«مرحلهٔ بعد» goes on');
	await sleep(1500); await p.page.evaluate(() => (sessionStorage.qcKeep = 1)); await p.page.reload({ waitUntil: 'domcontentloaded' }); await p.page.waitForSelector('[data-overlay]:not([hidden]) button', { timeout: 15000 }); await sleep(900);
	const go2 = await p.page.evaluate(() => { const b = [...document.querySelectorAll('[data-overlay] button')].find((x) => /ادامه/.test(x.textContent) && x.getClientRects().length); if (b) b.click(); return b && b.textContent.trim(); }); await p.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug?.run, { timeout: 8000 }).catch(() => {}); await sleep(500);
	R.ok(await D(p, (d) => d.run && d.run.m === 'stage' && d.run.n === 1 && d.save.st[0] & 1), 'after a reload the same stage, the stars are kept', go2 || 'no button');
	const z = await T.rapidTaps(p, p.w / 2, p.h / 2.4); R.ok(z.scale === 1 && !z.hs, 'fast taps do not zoom');
	return p;
}

async function stages(b) {
	const p = await open(b); await T.play(p); await go(p); const row = [], from = +arg('from') || 0, to = +arg('to') || 9;
	if (from) await D(p, (d, n) => { for (let i = 0; i < n; i++) d.save.st[i] = 1; d.save.write(); }, from);
	for (let n = from; n <= to; n++) {
		let won = false, tries = 0;
		while (!won && tries < 6) {
			tries++; await D(p, (d, n) => d.act('stage', n), n); await go(p);
			if (tries === 1) { await hurry(p, 'plain', 7 + n, 5 + n); await sleep(1100); if (await D(p, (d) => !d.pages.name)) await pic(p, `s${n + 1}`); }
			await hurry(p, 'plain', 400, tries * 7 + n); won = await D(p, (d) => d.pages.name === 'card' && !!document.querySelector('.fw-card.is-won'));
		}
		row.push(tries); if (!won) R.ok(false, `stage ${n + 1} can be won`);
	}
	R.ok(row.length === to - from + 1, 'every stage was won by the plain robot', `tries ${row.join(' ')}`);
	if (to === 9) { await sleep(900); R.ok(await D(p, (d) => d.save.done && d.save.has('coat')), 'the coat is open after the boss'); await fits(p, 'the end'); await pic(p, 'end'); await D(p, (d) => { d.act('look'); d.act('wear', 'coat'); }); await sleep(500); await pic(p, 'coat'); }
	return p;
}

async function end(b) {
	const p = await open(b), sent = []; p.page.on('request', (r) => { if (r.method() === 'POST' && /score/.test(r.url())) sent.push(r.postData()); });
	await T.play(p); await sleep(600); if (await D(p, (d) => d.pages.name !== 'menu')) { await go(p); await fw(p, 'menu'); } await fw(p, 'free'); await live(p); await sleep(700); await pic(p, 'free');
	for (let i = 0; i < 5; i++) { await hurry(p, 'quick', 9, 3 + i); await live(p); } const was = await D(p, (d) => d.run.save()); R.ok(was && was.wave > 1 && was.score > 500, 'the endless night counts', JSON.stringify(was)); await sleep(900); await pic(p, 'free2');
	await p.page.evaluate(() => (sessionStorage.qcKeep = 1)); await p.page.reload({ waitUntil: 'domcontentloaded' }); await p.page.waitForSelector('[data-overlay]:not([hidden]) button', { timeout: 15000 }); await sleep(900);
	await p.page.evaluate(() => [...document.querySelectorAll('[data-overlay] button')].find((x) => /ادامه/.test(x.textContent) && x.getClientRects().length)?.click()); await p.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug?.run, { timeout: 8000 }).catch(() => {}); await sleep(600);
	const now = await D(p, (d) => d.run.save()); R.ok(now && now.m === 'free' && now.wave === was.wave && now.score === was.score, 'after a reload the same wave with the same points', JSON.stringify(now));
	await live(p); await sleep(4500); await D(p, (d) => (d.sim.g.lives = 1)); let over = false; for (let i = 0; i < 150 && !over; i++) { over = await T.overShown(p.page); await sleep(300); }
	R.ok(over, 'standing still, it ends'); await sleep(1500); await pic(p, 'over'); const s = await D(p, (d) => [d.save.best, d.sim.g.score]); R.ok(s[0] === s[1] && s[0] > 0, 'the record is kept', s.join()); R.note(`sent: ${sent.length ? sent[0].slice(0, 160) : 'nothing'}`);
	if (over) { await T.again(p.page); await sleep(900); R.ok(await D(p, (d) => d.run.m === 'free' && d.sim.g.score === 0), '«دوباره» is a new night'); }
	return p;
}

async function sound(b) {
	const p = await open(b); await p.page.evaluate(() => { const s = JSON.parse(localStorage.kmpr_arcade_v1); s.sound = true; localStorage.kmpr_arcade_v1 = JSON.stringify(s); });
	await p.page.evaluateOnNewDocument(() => { try { const s = JSON.parse(localStorage.kmpr_arcade_v1); s.sound = true; localStorage.setItem('kmpr_arcade_v1', JSON.stringify(s)); } catch (e) {} window.__n = 0; const f = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.__n++; return f.apply(this, a); }; });
	const got = []; p.page.on('response', (r) => /firewall\/city/.test(r.url()) && got.push(r.status())); await p.page.reload({ waitUntil: 'domcontentloaded' }); await p.page.waitForSelector('[data-act="play"]'); await sleep(900); await T.play(p); await go(p); await sleep(1200);
	R.ok(got.includes(200) || got.includes(206), 'the recordings are fetched', got.join()); const n0 = await p.page.evaluate(() => window.__n); await fight(p, 6000); const n1 = await p.page.evaluate(() => window.__n); R.ok(n1 - n0 > 4, 'shots, hits and loading are heard', String(n1 - n0));
	R.ok((await D(p, (d) => d.air.state)) === 'running', 'rain in the street'); await p.page.evaluate(() => document.querySelector('[data-act="pause"]').click()); await sleep(500); R.ok((await D(p, (d) => d.air.state)) === 'suspended', 'silent in a pause'); await p.page.evaluate(() => document.querySelector('[data-overlay]:not([hidden]) [data-act="resume"]')?.click()); await sleep(400); R.ok((await D(p, (d) => d.air.state)) === 'running', 'and on again');
	await p.page.evaluate(() => document.querySelector('[data-act="sound"]').click()); await sleep(500); const n2 = await p.page.evaluate(() => window.__n); await fight(p, 2500); R.ok((await D(p, (d) => d.air.state)) === 'suspended' && (await p.page.evaluate(() => window.__n)) === n2, 'switched off: nothing sounds');
	return p;
}

async function lag(b) {
	const p = await open(b); await T.play(p); await sleep(600); const c = await p.page.createCDPSession(), thr = +process.env.THR || 4;
	await D(p, (d) => { for (let i = 0; i < 9; i++) d.save.st[i] = 1; }); await c.send('Emulation.setCPUThrottlingRate', { rate: thr });
	for (const [n, what] of [[1, 'street'], [7, 'harbour'], [8, 'tower']]) {
		await D(p, (d, n) => d.act('stage', n), n); await go(p); await D(p, (d) => { d.sim.g.lives = 99; window.F = []; let l = performance.now(); const f = (t) => { F.push(t - l); l = t; if (window.F.length < 4000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
		await fight(p, 14000); const r = await p.page.evaluate(() => { const f = F.slice(5).sort((a, b) => a - b); return { frames: f.length, mean: +(f.reduce((a, b) => a + b, 0) / f.length).toFixed(1), p50: +f[Math.floor(f.length * 0.5)].toFixed(1), p95: +f[Math.floor(f.length * 0.95)].toFixed(1), long: f.filter((x) => x > 50).length }; }), q = await D(p, (d) => +d.scene.q.toFixed(2));
		R.ok(r.p50 < 21 && r.p95 < 40, `${what}, CPU ÷ ${thr}: smooth`, `${JSON.stringify(r)}, pixels ×${q}`);
	}
	return p;
}

(async () => {
	const b = await T.launch(), list = part.split(','); let p, bad = 0; const close = () => { R.done(); bad ||= process.exitCode; };
	try { for (const x of list) { if (list.length > 1) R = T.reporter(`${SLUG} ${size} ${x}`); p = await { pages, play, stages, end, sound, lag }[x](b); await has(p); await p.page.close(); if (x !== list[list.length - 1]) close(); } } catch (e) { R.ok(false, 'the test ran through', e.stack.split('\n').slice(0, 4).join(' ')); if (last) { await pic(last, 'fail').catch(() => {}); R.note(last.errors.join(' | ')); R.note(JSON.stringify(await D(last, (d) => ({ m: d.run.m, n: d.run.n, waiting: d.run.waiting, page: d.pages.name, loop: d.scene.loop.running, place: d.scene.place, phase: d.sim && d.sim.g.phase, talk: document.querySelector('.fw-talk').className, st: d.save.st, over: !document.querySelector('[data-overlay]').hidden, dialogs: document.querySelectorAll('dialog[open]').length })).catch((x) => x.message))); } }
	await b.close(); close(); process.exitCode = bad;
})();
