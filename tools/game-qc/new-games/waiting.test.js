/** Somebody opens a public room: others on the hub and on a game page see it, not in the lobby; it goes when the host leaves. node waiting.test.js [size] */
const { launch, BASE, OUT, SIZES, sleep } = require('./_lib');
const [n, w, h, touch] = SIZES.find((s) => s[0] === (process.argv[2] || 'p390'));
(async () => {
	const b = await launch(), errs = []; let bad = 0;
	const ok = (v, t, x = '') => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t, v ? '' : x); };
	const open = async (i, nick, path) => {
		const c = await (b.createBrowserContext ? b.createBrowserContext() : b.createIncognitoBrowserContext()), p = await c.newPage();
		p.on('pageerror', (e) => errs.push(e.message));
		await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
		await p.evaluateOnNewDocument((i, nick) => { if (!localStorage.kmpr_arcade_v1) localStorage.kmpr_arcade_v1 = JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000' + i, nickname: nick, games: {}, avatar: { style: 'gorbeh', hue: 172 } }); }, i, nick);
		await p.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 90000 }); return p;
	};
	const A = await open('e1', 'QC تماشاچی', '/games/');
	const url = await A.evaluate(async () => { const l = [...document.querySelectorAll('input[name="lb-game"]')]; const r = l.find((x) => x.value === 'xo') || l[0]; return new URL(r.dataset.url).pathname; });
	await sleep(3000); const before = await A.evaluate(() => document.querySelector('.gdock [data-wait-count]').hidden);
	const H = await open('e2', 'QC میزبان', url + '?find=1'); const t0 = Date.now();
	const C = await open('e3', 'QC درحال‌بازی', '/games/tehran-metro/').catch(() => null);
	const vis = (p) => p.evaluate(() => { const k = document.querySelector('.kw'), r = k && k.getBoundingClientRect(); return { n: document.querySelector('.gdock [data-wait-count]')?.textContent, dot: document.querySelector('[data-wait-dot]') ? !document.querySelector('[data-wait-dot]').hidden : null, card: k ? k.innerText.replace(/\s+/g, ' ') : '', in: !r || (r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight) }; });
	await A.bringToFront(); await A.waitForSelector('.kw', { timeout: 40000 }).catch(() => {});
	const a = await vis(A); ok(before && a.n && /QC میزبان/.test(a.card) && a.in, `hub: number and card after ${((Date.now() - t0) / 1000).toFixed(0)} s`, JSON.stringify([before, a]));
	await sleep(500); await A.screenshot({ path: `${OUT}/wait-${n}-hub.png` });
	const href = await A.$eval('.kw a', (e) => e.href).catch(() => '');
	if (C) { await C.bringToFront(); await C.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await C.waitForSelector('.kw', { timeout: 20000 }).catch(() => {}); await sleep(500); const c = await vis(C); ok(c.dot !== false && c.card && c.in, 'game page before the start: dot and card', JSON.stringify(c)); await C.screenshot({ path: `${OUT}/wait-${n}-game.png` }); }
	const hv = await vis(H); ok(!hv.card, 'the one who waits gets no card', JSON.stringify(hv));
	await A.bringToFront(); await A.evaluate(() => { document.querySelector('.kw button')?.click(); document.querySelector('.gdock [data-gh-tab="lobby"], [data-tab="lobby"]').click(); }); await sleep(4500);
	const l = await A.evaluate(() => ({ card: !!document.querySelector('.kw'), row: document.querySelector('[data-lobby]').innerText })); ok(!l.card && /QC میزبان/.test(l.row), 'lobby: in the list, no card', JSON.stringify(l));
	const G = await open('e4', 'QC حریف', new URL(href || BASE + url).pathname + new URL(href || BASE + url).search); await sleep(6000);
	await G.screenshot({ path: `${OUT}/wait-${n}-joined.png` });
	const st = await A.evaluate(async (c) => (await (await fetch('/wp-json/kmpr/v1/games/rooms/' + c)).json()).status, (href.match(/room=(\w+)/) || [])[1]); ok(st === 'playing', '«بازی کن» puts both in the same game', st);
	await A.bringToFront(); await sleep(9000); ok(!(await vis(A)).n, 'number gone once they play');
	const on = () => A.evaluate(() => (window.kmprPresence.online || []).map((u) => u.nick + ':' + u.where).join(' '));
	const w1 = await on(); await H.close(); await A.bringToFront(); await sleep(10000); const w2 = await on();
	ok(/QC میزبان/.test(w1) && !/QC میزبان/.test(w2), 'who closes the page leaves the list within 10 s', JSON.stringify([w1, w2]));
	ok(!errs.length, 'no script errors', errs.join('|')); console.log(`${n} ${bad ? bad + ' FAILED' : 'all pass'}`);
	b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
