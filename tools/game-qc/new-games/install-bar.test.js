/**
 * The offer to install (javascript/games/pwa.js offer()): one line with one button for visitors in a phone's browser.
 *   node tools/game-qc/new-games/install-bar.test.js [screenshotDir] [jobs, e.g. 0,2]      (local site only)
 */
const path = require('path');
const pp = require(path.join(__dirname, '../../korosh-qc/node_modules/puppeteer-core'));
const BASE = process.env.BASE || 'http://localhost:10039';
const OUT = process.argv[2];
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = {
	safari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
	chrome: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
	firefox: 'Mozilla/5.0 (Android 14; Mobile; rv:150.0) Gecko/150.0 Firefox/150.0',
	mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
	insta: 'Mozilla/5.0 (Linux; Android 14; SM-A546E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 Instagram 400.0.0.0 Android',
};
let bad = 0;
const ok = (c, m, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m, c ? '' : JSON.stringify(x)); };
const DAY = 864e5;

(async () => {
	const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
	const only = (process.argv[3] || '').split(',').filter(Boolean).map(Number);
	const open = async (name, ua, url, { bip = true, w = 390, pwa, nick = 'تست نصب' } = {}) => {
		const ctx = await b.createBrowserContext(), p = await ctx.newPage();
		p.errs = [];
		p.stats = [];
		p.on('pageerror', (e) => p.errs.push(e.message));
		await p.setRequestInterception(true);
		p.on('request', (r) => {
			if (r.url().includes('pwa-stat')) { p.stats.push(JSON.parse(r.postData()).event); return r.respond({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); }
			r.continue();
		});
		await p.setUserAgent(ua);
		await p.setViewport({ width: w, height: 700, isMobile: ua !== UA.mac, hasTouch: ua !== UA.mac, deviceScaleFactor: 2 });
		await p.evaluateOnNewDocument((bip, pwa) => {
			if (pwa && !localStorage.getItem('kmpr_pwa')) localStorage.setItem('kmpr_pwa', JSON.stringify(pwa));
			if (bip) window.addEventListener('load', () => setTimeout(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => (window.__prompted = (window.__prompted || 0) + 1); e.userChoice = new Promise((r) => (window.__choose = (o) => r({ outcome: o }))); window.dispatchEvent(e); }, 600));
			// Chrome's own event must not mix in
			window.addEventListener('beforeinstallprompt', (e) => e.isTrusted && e.stopImmediatePropagation(), true);
		}, bip, pwa);
		await p.goto(BASE + url, { waitUntil: 'load', timeout: 90000 });
		if (nick && await p.waitForSelector('.gc-hello[open]', { timeout: 20000 }).catch(() => 0)) await p.evaluate(() => { const i = document.querySelector('.gc-hello input'); i.value = 'تست نصب ' + Math.random().toString(36).slice(2, 7); i.form.requestSubmit(); }); // a name has one holder
		p.bar = (ms = 22000) => p.waitForSelector('[data-pwa-offer]', { timeout: ms }).then(() => W(700)).then(() => p.evaluate(() => { const e = document.querySelector('[data-pwa-offer]'), r = e.getBoundingClientRect(), d = document.querySelector('.gdock')?.getBoundingClientRect(); return { text: e.innerText, small: [...e.querySelectorAll('button')].filter((x) => x.offsetHeight < 44 || x.offsetWidth < 44).length, wide: document.documentElement.scrollWidth - innerWidth, in: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, clash: d ? d.top - r.bottom : 9, cut: [...e.querySelectorAll('b,span')].filter((x) => x.scrollWidth > x.clientWidth + 1).length }; })).catch(() => null);
		p.tap1 = (s) => p.evaluate((q) => document.querySelector(q).click(), s);
		p.pwa = () => p.evaluate(() => JSON.parse(localStorage.getItem('kmpr_pwa') || '{}'));
		p.shot = (n) => OUT && p.screenshot({ path: `${OUT}/bar-${name}${n || ''}.png` });
		return p;
	};
	const fits = (s) => s && !s.small && s.wide <= 0 && s.in && s.clash >= 0 && !s.cut;
	const jobs = [
		async () => {
			const p = await open('android', UA.chrome, '/games/');
			const s = await p.bar();
			ok(fits(s) && /نصب/.test(s.text), 'Android: the line comes and fits', s);
			await p.shot();
			await p.tap1('[data-pwa-offer] [data-yes]');
			ok(await p.evaluate(() => window.__prompted === 1 && !document.querySelector('[data-pwa-sheet]')), 'one tap opens the phone’s own question, no sheet between');
			await p.evaluate(() => { window.__choose('accepted'); window.dispatchEvent(new Event('appinstalled')); });
			const thanks = await p.waitForSelector('.pwa-update--ok', { timeout: 5000 }).then(() => 1, () => 0), away = await p.waitForFunction(() => !document.querySelector('[data-pwa-offer]'), { timeout: 5000 }).then(() => 1, () => 0), known = (await p.pwa()).installed;
			ok(thanks && away && known, 'installed: thanks, line gone', { thanks, away, known });
			ok([...p.stats].sort().join() === 'accepted,installed,offer,prompt', 'counters', p.stats);
			ok(!p.errs.length, 'no JS errors', p.errs);
		},
		async () => {
			const p = await open('no', UA.chrome, '/games/panj-dast/', { w: 360 });
			let s = await p.bar();
			ok(fits(s), 'game page before the start, 360 px', s);
			await p.shot();
			await p.tap1('[data-pwa-offer] [data-no]');
			await W(400);
			let d = await p.pwa();
			ok(d.no === 1 && Math.abs(d.snooze - Date.now() - 3 * DAY) < 6e4, '«بعداً»: three days', d);
			await p.reload({ waitUntil: 'load' });
			ok(!(await p.bar(9500)), 'not again meanwhile');
		},
		async () => {
			const p = await open('iphone', UA.safari, '/games/', { bip: false });
			const s = await p.bar();
			ok(fits(s) && /سه قدم/.test(s.text), 'iPhone: the line comes', s);
			await p.shot();
			await p.tap1('[data-pwa-offer] [data-yes]');
			await W(700);
			ok(await p.evaluate(() => document.querySelector('[data-pwa-sheet]')?.dataset.pwaSheet === 'ios' && !!document.querySelector('[data-pwa="have"]')), 'steps with «نصبش کرده‌ام»');
			await p.shot('-steps');
			await p.tap1('[data-pwa="have"]');
			await W(400);
			ok((await p.pwa()).installed === true, 'who has it is not asked again');
			ok(!p.errs.length, 'no JS errors', p.errs);
		},
		async () => {
			const p = await open('late', UA.chrome, '/games/', { pwa: { no: 2, snooze: 1, installed: true } });
			ok(!!(await p.bar()), 'removed app or time over: offered again');
			await p.tap1('[data-pwa-offer] [data-yes]');
			await p.evaluate(() => window.__choose('dismissed'));
			await W(300);
			const d = await p.pwa();
			ok(d.no === 3 && Math.abs(d.snooze - Date.now() - 14 * DAY) < 6e4, 'third refusal: fourteen days', d);
		},
		async () => {
			const p = await open('firefox', UA.firefox, '/games/', { bip: false });
			const s = await p.bar();
			ok(fits(s), 'Firefox on Android: the line', s);
			await p.tap1('[data-pwa-offer] [data-yes]');
			await W(700);
			ok(await p.evaluate(() => document.querySelector('[data-pwa-sheet]')?.dataset.pwaSheet === 'manual'), 'its two steps');
			await p.shot('-steps');
		},
		async () => {
			const p = await open('play', UA.chrome, '/games/xo/');
			await p.evaluate(() => document.querySelector('[data-act="play"]').click());
			ok(!(await p.bar(10000)), 'never while a game is open');
		},
		async () => {
			const p = await open('quiet', UA.chrome, '/games/', { bip: false });
			ok(!(await p.bar(9500)), 'Android browser that offers nothing (installed already): silence');
		},
		async () => {
			const p = await open('mac', UA.mac, '/games/', { w: 1280 });
			ok(!(await p.bar(9500)), 'computer: silence');
		},
		async () => {
			const p = await open('room', UA.safari, '/games/hokm/?room=ABCDE', { bip: false });
			ok(!(await p.bar(9500)), 'invitation: silence');
		},
	];
	if (only.length) jobs.splice(0, jobs.length, ...only.map((i) => jobs[i]));
	for (let i = 0; i < jobs.length; i += 2) await Promise.all(jobs.slice(i, i + 2).map((j, k) => j().catch((e) => ok(false, `job ${i + k}`, e.message))));
	console.log(bad ? `${bad} FAILED` : 'ALL OK');
	b.process().kill('SIGKILL');
	process.exit(bad ? 1 : 0);
})();
