/**
 * Install offer for visitors from Instagram & co. (javascript/games/pwa.js): in-app sheet → phone browser → install guide.
 *   node tools/game-qc/new-games/install-offer.test.js [screenshotDir]      (local site only)
 */
const path = require('path');
const pp = require(path.join(__dirname, '../../korosh-qc/node_modules/puppeteer-core'));
const BASE = process.env.BASE || 'http://localhost:10039';
const OUT = process.argv[2];
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = {
	igAndroid: 'Mozilla/5.0 (Linux; Android 14; SM-A546E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 Instagram 400.0.0.0 Android',
	igIphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0.0.0 (iPhone15,2; iOS 18_6)',
	safari26: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
	safari17: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
	chrome: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
};
let bad = 0;
const ok = (c, m, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m, c ? '' : JSON.stringify(x)); };

(async () => {
	const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
	const open = async (name, ua, url, size = [390, 664], off = false) => {
		const ctx = await b.createBrowserContext();
		const p = await ctx.newPage();
		p.errs = [];
		p.stats = [];
		p.src = [];
		p.on('pageerror', (e) => p.errs.push(e.message));
		await p.setRequestInterception(true);
		p.on('request', (r) => {
			if (r.url().includes('pwa-stat')) { const d = JSON.parse(r.postData()); if (/^src/.test(d.event)) p.src.push(d.event + ' ' + d.src); else p.stats.push(d.event); return r.respond({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); }
			r.continue();
		});
		await p.setUserAgent(ua);
		await p.setViewport({ width: size[0], height: size[1], isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
		await p.evaluateOnNewDocument(() => {
			window.__out = [];
			window.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[data-outside]'); if (a) { e.preventDefault(); window.__out.push(a.getAttribute('href')); } }, true);
		});
		if (off) await p.evaluateOnNewDocument(() => { let v; Object.defineProperty(window, 'kmprGames', { get: () => v, set: (x) => { v = { ...x, installOffer: '0' }; } }); });
		await p.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 45000 });
		p.s = () => p.evaluate(() => {
			const s = document.querySelector('[data-pwa-sheet]');
			const pn = s && s.querySelector('.pwa-sheet__panel');
			const r = pn && pn.getBoundingClientRect();
			return { kind: s && s.dataset.pwaSheet, text: s && s.innerText, hello: !!document.querySelector('.gc-hello[open]'), q: location.search, out: window.__out, top: r && Math.round(r.top), over: pn && pn.scrollHeight - pn.clientHeight, small: s ? [...s.querySelectorAll('button')].filter((x) => x.offsetHeight < 44).length : 0, point: s && getComputedStyle(s.querySelector('.pwa-point')).opacity, sw: document.documentElement.scrollWidth - innerWidth };
		});
		p.tap1 = (sel) => p.evaluate((q) => document.querySelector(q).click(), sel);
		p.shot = (n) => OUT && p.screenshot({ path: `${OUT}/inst-${name}${n || ''}.png` });
		p.sheet = () => p.waitForSelector('[data-pwa-sheet].is-open', { timeout: 15000 }).then(() => W(900));
		return p;
	};
	const settle = (p) => p.waitForSelector('.gc-hello[open]', { timeout: 15000 });

	const jobs = [
		async () => {
			const p = await open('ig-android', UA.igAndroid, '/games/?utm_source=instagram&utm_medium=story&fbclid=abc');
			await p.sheet();
			let s = await p.s();
			ok(s.kind === 'inapp' && !s.hello, 'Android Instagram: browser offer, nickname waits', s);
			ok(s.q === '?utm_source=instagram&utm_medium=story&install=1', 'share id removed, utm kept, carries the flag', s.q);
			ok(s.top > 0 && s.over <= 0 && !s.small && s.sw <= 0, 'fits, targets ≥ 44', s);
			await p.shot();
			await p.tap1('[data-pwa="outside"]');
			await W(2800);
			s = await p.s();
			ok(/^intent:\/\/[^/]+\/games\/\?utm_source=instagram&utm_medium=story&install=1#Intent;scheme=http;.*;end$/.test(s.out[0] || ''), 'intent link', s.out);
			ok(/سه نقطه/.test(s.text) && s.point === '1' && s.over <= 0, 'blocked → manual steps and arrow', s);
			await p.shot('-stuck');
			await p.tap1('[data-pwa="copy"]');
			await W(300);
			ok(/کپی شد|در مرورگر گوشی باز کنید/.test((await p.s()).text), 'copy answers');
			await p.tap1('.pwa-actions [data-pwa="later"]');
			await settle(p);
			ok(true, 'stay here → nickname');
			ok(p.stats.join() === 'inapp,inapp_open', 'counters', p.stats);
			await p.reload({ waitUntil: 'domcontentloaded' });
			await settle(p);
			ok(!(await p.s()).kind, 'not repeated the same day');
			ok(p.src.join() === 'src instagram/story', 'source counted once a day', p.src);
			ok(!p.errs.length, 'no JS errors', p.errs);
		},
		async () => {
			const p = await open('ig-iphone', UA.igIphone, '/games/');
			await p.sheet();
			let s = await p.s();
			ok(s.kind === 'inapp' && s.point === '1' && /external browser/.test(s.text), 'iPhone Instagram: steps and arrow at once', s);
			ok(s.top > 60 && s.over <= 0 && !s.small && s.sw <= 0, 'fits, room for the arrow', s);
			await p.shot();
			await p.tap1('[data-pwa="outside"]');
			await W(2000);
			s = await p.s();
			ok(/^x-safari-http:\/\/[^/]+\/games\/\?install=1$/.test(s.out[0] || ''), 'Safari link', s.out);
			ok(s.over <= 0, 'fits after the note', s);
			await p.shot('-stuck');
			ok(!p.errs.length, 'no JS errors', p.errs);
		},
		async () => {
			const p = await open('chrome', UA.chrome, '/games/?utm_source=instagram&utm_medium=story&install=1');
			await p.sheet();
			let s = await p.s();
			ok(s.kind === 'manual' && s.q === '?utm_source=instagram&utm_medium=story', 'Android browser: guide, flag removed', s);
			await p.shot('-manual');
			await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => (window.__prompted = 1); e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
			await W(400);
			s = await p.s();
			ok(s.kind === 'prompt', 'guide becomes the one-tap button', s);
			await p.shot('-prompt');
			await p.tap1('[data-pwa="install"]');
			await W(200);
			ok(await p.evaluate(() => window.__prompted === 1), 'system prompt opened');
			await p.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
			await W(500);
			ok(await p.evaluate(() => !!document.querySelector('.pwa-update--ok') && !document.querySelector('[data-pwa-sheet]')), 'installed message');
			await settle(p);
			ok(p.stats.join() === 'arrive,prompt,accepted,installed', 'counters', p.stats);
			ok(p.src.join() === 'src_browser instagram/story', 'source survives the hand-over', p.src);
			ok(!p.errs.length, 'no JS errors', p.errs);
		},
		async () => {
			for (const [n, re] of [['safari26', /•••/], ['safari17', /نوار سافاری/]]) {
				const p = await open(n, UA[n], '/games/?install=1');
				await p.sheet();
				const s = await p.s();
				ok(s.kind === 'ios' && re.test(s.text) && s.over <= 0, `${n}: install steps`, s);
				await p.shot();
			}
		},
		async () => {
			let p = await open('plain', UA.safari17, '/games/');
			await settle(p);
			ok(!(await p.s()).kind && !p.src.length, 'normal visit: no sheet, no source');
			p = await open('off', UA.igIphone, '/games/', undefined, true);
			await settle(p);
			ok(!(await p.s()).kind, 'dashboard switch off: no sheet');
			p = await open('room', UA.igIphone, '/games/hokm/?room=ABCDE');
			await W(4000);
			ok(!(await p.s()).kind, 'invitation: no sheet');
			p = await open('game', UA.igAndroid, '/games/hokm/', [360, 560]);
			await p.sheet();
			const s = await p.s();
			ok(s.kind === 'inapp' && s.top >= 0 && s.sw <= 0, 'game page, small phone', s);
			await p.shot();
		},
	];
	for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map((j, k) => j().catch((e) => ok(false, `job ${i + k}`, e.message))));
	console.log(bad ? `${bad} FAILED` : 'ALL OK');
	b.process().kill('SIGKILL');
	process.exit(bad ? 1 : 0);
})();
