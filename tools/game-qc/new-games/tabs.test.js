/**
 * The game center as an app: a tapped tab answers at once (lib/going.js) and the tabs open from the device (public/js/arcade-sw.js).
 * NODE_PATH=../../korosh-qc/node_modules node tabs.test.js [p390|d1280] …
 */
const T = require('./_lib'), { sleep } = T;
const SIZES = { p360: [360, 740, true], p390: [390, 844, true], d1280: [1280, 800, false] };
const R = T.reporter('tabs'), want = process.argv.slice(2).filter((x) => SIZES[x]);
(async () => {
	const b = await T.launch();
	await Promise.all((want.length ? want : ['p390', 'd1280']).map(async (name) => {
		const [w, h, touch] = SIZES[name], page = await (await b.createBrowserContext()).newPage(), errors = [];
		const bar = touch ? '.gdock' : '.gh__nav';
		page.on('pageerror', (e) => errors.push(e.message));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
		await page.evaluateOnNewDocument(() => {
			localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: '11111111-2222-4333-8444-555555555555', nickname: 'QC', hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } }));
			document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('script[type="speculationrules"]').forEach((x) => x.remove())); // iPhones have none
		});
		const at = () => page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { path: location.pathname + location.hash, wait: Math.round(n.responseStart - n.startTime), left: document.querySelectorAll('.gk-wait, .gk-bar, .gk-tapped').length, cur: [...document.querySelectorAll('.gdock [aria-current]')].map((a) => a.dataset.ghTab).join() }; });
		const tap = async (sel) => { await page.waitForSelector(sel); await page.$eval(sel, (e) => e.scrollIntoView({ block: 'nearest' })); const nav = page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }); if (touch) await page.tap(sel); else await page.click(sel); await nav; await sleep(500); return at().catch(() => null); }; // null: the page was replaced meanwhile (step 4)

		// 1. without a kept copy: the page does not come (204) → what does the visitor see meanwhile?
		await page.setBypassServiceWorker(true);
		await page.goto(`${T.BASE}/games/`, { waitUntil: 'load' });
		await page.waitForSelector('[data-secret-box]', { timeout: 20000 }).catch(() => null);
		await page.setRequestInterception(true);
		const stop = (r) => (r.isNavigationRequest() ? r.respond({ status: 204 }) : r.continue());
		page.on('request', stop);
		const look = async (sel) => { if (touch) await page.tap(sel); else await page.click(sel); await sleep(60); const a = await page.evaluate((s) => ({ cur: document.querySelector(s).getAttribute('aria-current'), bar: !!document.querySelector('.gk-bar'), one: document.querySelectorAll(s.split(' ')[0] + ' [aria-current]').length }), sel); await sleep(900); a.wait = await page.evaluate(() => { const x = document.querySelector('.gk-wait'); return x ? getComputedStyle(x).opacity : 'none'; }); return a; };
		const s1 = await look(`${bar} [data-gh-tab="ranks"]`);
		await page.screenshot({ path: `${T.OUT}/tabs-${name}-wait.png` });
		R.ok(s1.cur === 'page' && s1.one === 1 && s1.bar && s1.wait === '1', `${name}: tapped «رتبه‌ها» is the open tab at once, line and loader follow`, JSON.stringify(s1));
		await page.evaluate(() => dispatchEvent(new Event('pageshow')));
		const s2 = await page.evaluate((s) => [document.querySelectorAll('.gk-wait, .gk-bar, .gk-tapped').length, document.querySelector(s + ' [aria-current]').dataset.ghTab], bar);
		R.ok(s2[0] === 0 && s2[1] === 'games', `${name}: coming back everything is as before`, s2.join());
		page.off('request', stop);
		await page.setRequestInterception(false);

		// 2. the lobby is part of the hub: no page load, no loader
		if (touch) await page.tap(`${bar} [data-gh-tab="lobby"]`); else await page.click(`${bar} [data-gh-tab="lobby"]`);
		await sleep(700);
		R.ok(await page.evaluate(() => location.hash === '#lobby' && !document.querySelector('.gk-bar, .gk-wait') && !document.querySelector('[data-pane="lobby"]').hidden), `${name}: lobby opens in place, without a loader`);

		// 3. with the service worker: after the first visit the tabs come from the device
		await page.setBypassServiceWorker(false);
		await page.goto(`${T.BASE}/games/`, { waitUntil: 'load' });
		await page.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise((r) => (navigator.serviceWorker.controller ? r() : navigator.serviceWorker.addEventListener('controllerchange', r)))));
		await page.reload({ waitUntil: 'load' });
		const kept = () => page.evaluate(async () => (await (await caches.open('arcade-pages-v1')).keys()).map((r) => new URL(r.url).pathname).sort().join(' '));
		let k = '';
		for (let i = 0; i < 40 && !/games\/ .*me\/ .*ranks\//.test(k + ' '); i++) { await sleep(400); k = await kept(); }
		R.ok(/\/games\/ /.test(k) && /me\//.test(k) && /ranks\//.test(k), `${name}: the other tabs come to the device by themselves`, k);
		const r1 = await tap(`${bar} [data-gh-tab="ranks"]`), r2 = touch ? await tap('.gdock [data-gh-tab="profile"]') : await tap('.gh__player'), r3 = await tap(`${bar} [data-gh-tab="lobby"]`), r4 = await tap(`${bar} [data-gh-tab="ranks"]`);
		R.ok([r1, r2, r3, r4].every((x) => x.wait < 90 && !x.left), `${name}: every tab opens from the device`, [r1, r2, r3, r4].map((x) => `${x.path} ${x.wait} ms`).join(', '));
		R.ok(r1.path === '/games/ranks/' && r2.path === '/games/me/' && r3.path === '/games/#lobby' && r3.cur === 'lobby', `${name}: and it is the right one`, r3.cur);

		// 4. an old board from the device is put right in place; a copy of somebody else is thrown away
		await tap(`${bar} [data-gh-tab="lobby"]`);
		await page.evaluate(async () => {
			const c = await caches.open('arcade-pages-v1'), u = new URL('ranks/', location.origin + '/games/').href, r = await c.match(u);
			await c.put(u, new Response((await r.text()).replace('data-ranks', 'data-old="1" data-ranks').replace(/<h1([^>]*)>[^<]*/, '<h1$1>کهنه'), { headers: r.headers }));
		});
		await tap(`${bar} [data-gh-tab="ranks"]`);
		await sleep(2500);
		const o = await page.evaluate(() => ({ h: document.querySelector('[data-ranks] h1, h1').textContent.trim(), faces: document.querySelectorAll('[data-ranks] [data-av] svg').length, all: document.querySelectorAll('[data-ranks] [data-av]').length, old: !!document.querySelector('[data-old]') }));
		R.ok(o.old && !/کهنه/.test(o.h) && o.faces === o.all, `${name}: old boards are brought up to date in place`, JSON.stringify(o));
		await page.evaluate(async () => {
			const c = await caches.open('arcade-pages-v1'), u = new URL('me/', location.origin + '/games/').href, r = await c.match(u), hd = new Headers(r.headers);
			hd.set('X-KMPR-Keep', hd.get('X-KMPR-Keep').split('.')[0] + '.abcdef1234');
			await c.put(u, new Response((await r.text()).replace('<body', '<body data-other="1"'), { headers: hd }));
		});
		await tap(touch ? '.gdock [data-gh-tab="profile"]' : '.gh__player');
		await sleep(3000);
		R.ok(!(await page.evaluate(() => document.body.dataset.other)), `${name}: a copy of another account is replaced at once`);

		// 5. a button of the lobby that asks the server
		await page.goto(`${T.BASE}/games/#lobby`, { waitUntil: 'load' });
		await sleep(1200);
		await page.$eval('[data-lb-code-open]', (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); // on a short phone it starts under the dock
		await page.click('[data-lb-code-open]');
		await page.type('[data-lb-code] input', 'QQQQQQ');
		const dots = await page.evaluate(() => { const f = document.querySelector('[data-lb-code]'); f.requestSubmit(); return !!f.querySelector('button .gk-go__b'); });
		await sleep(2000);
		const after = await page.evaluate(() => [!!document.querySelector('[data-lb-code] .gk-go__b'), document.querySelector('[data-lb-err]').textContent.length > 5]);
		R.ok(dots && !after[0] && after[1], `${name}: the join button shows that it works, then the answer`, after.join());
		R.ok(!errors.length, `${name}: no script errors`, errors.join());
	}));
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
