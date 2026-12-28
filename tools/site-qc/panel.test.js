/**
 * Owner panel: every screen opens, moving between screens is quick and smooth, answers in memory stay true.
 *   NODE_PATH=tools/korosh-qc/node_modules node tools/site-qc/panel.test.js <p390|d1280> [--shots=folder]
 * Local site only (signs in through tools/accounts-qc/wp.sh). Reads; the one write it makes is answered by the test itself.
 */
const pp = require('puppeteer-core'), path = require('path'), { execFileSync } = require('child_process');
const BASE = 'http://localhost:10039', phone = process.argv[2] !== 'd1280', shots = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (v, t) => (console.log((v ? 'ok   ' : 'FAIL ') + (phone ? 'phone' : 'desk') + ': ' + t), v || bad++);
const cookies = JSON.parse(execFileSync('sh', [path.resolve(__dirname, '../accounts-qc/wp.sh'), '$u=get_users(["role"=>"administrator","number"=>1,"fields"=>"ids"])[0];$e=time()+7200;$t=WP_Session_Tokens::get_instance($u)->create($e);echo json_encode([[LOGGED_IN_COOKIE,wp_generate_auth_cookie($u,$e,"logged_in",$t)],[AUTH_COOKIE,wp_generate_auth_cookie($u,$e,"auth",$t)]]);'], { encoding: 'utf8' }));

(async () => {
	const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
	setTimeout(() => (console.log('FAIL too long'), b.process().kill('SIGKILL'), process.exit(1)), Number(process.env.LIMIT) || 100000);
	await b.setCookie(...cookies.map(([name, value]) => ({ name, value, domain: 'localhost', path: '/' })));
	const p = await b.newPage(), errs = [], asked = [];
	let fake = null, wait = 0;
	p.on('pageerror', (e) => errs.push(e.message));
	p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
	await p.setViewport(phone ? { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { width: 1280, height: 860 });
	await p.setRequestInterception(true);
	p.on('request', async (r) => {
		const u = new URL(r.url()), at = u.pathname.split('/panel/')[1] + u.search;
		if (!u.pathname.includes('/v1/panel/')) return r.continue();
		asked.push(r.method() + ' ' + at);
		if (r.method() !== 'GET') return r.respond({ status: 200, contentType: 'application/json', body: '{}' });
		if (wait) await sleep(wait);
		const f = fake && fake(at);
		if (f) return r.respond({ status: 200, contentType: 'application/json', body: f });
		r.continue();
	});
	const c = await p.createCDPSession();
	await c.send('Network.enable');
	await c.send('Network.emulateNetworkConditions', { offline: false, latency: 250, downloadThroughput: 5e5, uploadThroughput: 2e5 });
	const ready = () => p.waitForFunction(() => { const v = document.querySelector('#op-view'); return v && v.children.length && !v.querySelector('.op-skel'); }, { polling: 20, timeout: 20000 });
	/** Click a link of the panel; ms until its content stands there. */
	const go = (k) => p.evaluate(async (k) => {
		let a = document.querySelector(`a[data-key="${k}"]`);
		if (!a || !a.offsetWidth) { a = Object.assign(document.createElement('a'), { href: '/panel/' + (k === 'home' ? '' : k + '/') }); a.dataset.nav = k; document.body.append(a); }
		const t = performance.now();
		a.click();
		await new Promise((r) => { const f = () => { const v = document.querySelector('#op-view'); v.children.length && !v.querySelector('.op-skel') ? r() : setTimeout(f, 5); }; setTimeout(f, 0); });
		return Math.round(performance.now() - t);
	}, k);

	let t = Date.now();
	await p.goto(BASE + '/panel/', { waitUntil: 'domcontentloaded' });
	await ready();
	console.log('     opened in', Date.now() - t, 'ms');
	ok(!asked.some((x) => x.includes('dashboard')), 'home comes with the page, no second request');
	await sleep(4500);
	const keys = ['games', 'players', 'online', 'records', 'feedback', 'subs', 'revenue', 'coffee', 'arcade', 'requests', 'channels', 'roadmap', 'settings', 'home'];
	for (const round of [1, 2]) {
		const ms = {};
		for (const k of keys) {
			ms[k] = await go(k);
			await sleep(round === 1 ? 650 : 420);
			const q = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, err: !!document.querySelector('#op-view .op-error'), views: document.querySelectorAll('.op-view').length, text: document.querySelector('#op-view').innerText.length }));
			if (q.wide > 0 || q.err || q.views !== 1 || q.text < 20) ok(false, `${k}: ${JSON.stringify(q)}`);
			if (round === 1 && shots) await p.screenshot({ path: `${shots}/panel-${phone ? 'p' : 'd'}-${k}.png` });
		}
		console.log('     round', round, Object.entries(ms).map(([k, v]) => k + ' ' + v).join(', '));
		if (round === 1) ok(['games', 'players', 'online'].every((k) => ms[k] < 90), 'the main tabs are ready before the first tap');
		else ok(Object.values(ms).every((v) => v < 90), 'a screen opened again is there at once');
	}

	// a slow answer of a screen that was left does not land in the next one
	await p.reload({ waitUntil: 'domcontentloaded' });
	await ready();
	wait = 900;
	await p.evaluate(() => { for (const k of ['records', 'subs', 'games']) { const a = Object.assign(document.createElement('a'), { href: `/panel/${k}/` }); a.dataset.nav = k; document.body.append(a); a.click(); } });
	await sleep(3500);
	wait = 0;
	await ready();
	ok(await p.evaluate(() => location.pathname === '/panel/games/' && !!document.querySelector('#op-view input[placeholder*="بازی"]') && document.querySelectorAll('.op-view').length === 1), 'three quick taps: only the last screen stands there');

	// what changed on the server meanwhile is drawn by itself
	await go('home');
	await sleep(500);
	const list = await p.evaluate(async () => (await fetch('/wp-json/kmpr/v1/panel/games', { headers: { 'X-WP-Nonce': JSON.parse(document.getElementById('op-boot').textContent).nonce } })).json());
	list.items[0].title = 'اسم تازه از سرور';
	await sleep(3200); // younger answers are taken as they are
	fake = (at) => (at === 'games' ? JSON.stringify(list) : null);
	const inst = await go('games');
	const was = await p.evaluate(() => document.querySelector('#op-view').innerText.includes('اسم تازه از سرور'));
	await sleep(1300);
	const now = await p.evaluate(() => document.querySelector('#op-view').innerText.includes('اسم تازه از سرور'));
	ok(inst < 90 && !was && now, `old answer at once (${inst} ms), the new one follows`);
	fake = null;

	// a write empties the memory
	await go('home');
	await sleep(400);
	await p.evaluate(() => { const a = document.createElement('a'); a.href = '/panel/games/'; a.dataset.nav = 'games'; document.body.append(a); a.click(); });
	await sleep(900);
	asked.length = 0;
	await p.evaluate(() => document.querySelector('#op-view [role=switch]').click());
	await sleep(400);
	await p.evaluate(() => [...document.querySelectorAll('dialog[open] button')].pop()?.click());
	await sleep(500);
	const wrote = asked.some((x) => x.startsWith('POST'));
	await go('home');
	ok(!wrote || asked.some((x) => x.startsWith('GET dashboard')), 'after a change the numbers are asked again' + (wrote ? '' : ' (no write happened)'));

	// back = where you were
	await go('players');
	await sleep(700);
	await p.evaluate(() => scrollTo(0, 500));
	await sleep(100);
	await go('online');
	await sleep(500);
	const y0 = await p.evaluate(() => scrollY);
	await p.goBack();
	await sleep(600);
	const y1 = await p.evaluate(() => [location.pathname, Math.round(scrollY)]);
	ok(y0 === 0 && y1[0] === '/panel/players/' && Math.abs(y1[1] - 500) < 60, `a new screen starts at its top, «back» returns to the place (${y1})`);

	// the move itself: frames
	const f = await p.evaluate(async () => {
		const gaps = [];
		for (const k of ['home', 'games', 'players', 'home']) {
			const a = Object.assign(document.createElement('a'), { href: '/panel/' + (k === 'home' ? '' : k + '/') }); a.dataset.nav = k; document.body.append(a);
			let last = performance.now(), end = last + 380;
			a.click();
			await new Promise((r) => requestAnimationFrame(function g(n) { gaps.push(n - last); last = n; n < end ? requestAnimationFrame(g) : r(); }));
		}
		return { n: gaps.length, over: gaps.filter((x) => x > 34).length, max: Math.round(Math.max(...gaps)) };
	});
	ok(f.over <= 6, 'frames while moving ' + JSON.stringify(f));
	if (phone) {
		// both screens stand side by side all the way, in both directions
		const off = await p.evaluate(async () => {
			let worst = 0, seen = 0;
			for (const k of ['games', 'players', 'games', 'home']) {
				document.querySelector(`.op-tabs [data-key="${k}"]`).click();
				const end = performance.now() + 330;
				await new Promise((r) => requestAnimationFrame(function g(n) {
					const v = [...document.querySelectorAll('main.op-view')].map((m) => m.getBoundingClientRect().left);
					if (v.length === 2) { seen++; worst = Math.max(worst, Math.abs(Math.abs(v[0] - v[1]) - innerWidth)); }
					n < end ? requestAnimationFrame(g) : r();
				}));
				await new Promise((r) => setTimeout(r, 250));
			}
			return { seen, worst: Math.round(worst) };
		});
		ok(off.seen > 10 && off.worst <= 2, 'the two screens never overlap while moving ' + JSON.stringify(off));
	}
	ok(!errs.length, 'no script or server errors ' + errs.slice(0, 4).join(' | '));
	console.log(bad ? bad + ' FAILED' : 'all ok');
	b.process().kill('SIGKILL');
	process.exit(bad ? 1 : 0);
})().catch((e) => (console.log('FAIL', e.message), process.exit(2)));
