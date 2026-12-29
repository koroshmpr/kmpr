/**
 * The way to the coffee (inc/arcade-coffee.php): link → «بیبو» for less than a second → donation page → back.
 *   node tools/game-qc/new-games/coffee.test.js [p360|p390|l844|d1280] [--shots=folder]
 * Local site only. The donation page is answered by the test itself; rows it makes are removed at the end.
 */
const pp = require('puppeteer-core'), path = require('path'), { execFileSync } = require('child_process');
const BASE = 'http://localhost:10039', size = process.argv[2] || 'p390', shots = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
const VP = { p360: [360, 740], p390: [390, 844], l844: [844, 390], d1280: [1280, 800] }[size], phone = size !== 'd1280';
const PID = 'c0ffee00-2222-4333-8444-555555555555';
const UA = phone ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36';
const wp = (php) => execFileSync('sh', [path.resolve(__dirname, '../../accounts-qc/wp.sh'), php], { encoding: 'utf8' });
const rows = () => JSON.parse(wp(`global $wpdb; echo json_encode($wpdb->get_results("SELECT src, game_id, own, device, away, player_id FROM ".kmpr_coffee_table()." WHERE id > ${from} ORDER BY id"));`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0, from = 0;
const ok = (v, t, more = '') => (console.log((v ? 'ok   ' : 'FAIL ') + size + ': ' + t + (v ? '' : ' ' + JSON.stringify(more))), v || bad++);

(async () => {
	from = +wp('global $wpdb; echo (int) $wpdb->get_var("SELECT MAX(id) FROM ".kmpr_coffee_table());$wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE \'%transient%kmpr_cof_%\'");');
	const b = await pp.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
	setTimeout(() => (console.log('FAIL too long'), b.process().kill('SIGKILL'), process.exit(1)), 100000);
	const errs = [];
	const ready = async (p) => {
		p.on('pageerror', (e) => errs.push(e.message));
		await p.setUserAgent(UA);
		await p.setViewport({ width: VP[0], height: VP[1], isMobile: phone, hasTouch: phone, deviceScaleFactor: 2 });
		await p.setRequestInterception(true);
		p.on('request', (r) => (r.url().includes('coffeebede.com') ? r.respond({ status: 200, contentType: 'text/html', body: '<h1>donation</h1>' }) : r.continue()));
		await p.evaluateOnNewDocument((id) => {
			if (location.host !== 'localhost:10039') return;
			if (!localStorage.kmpr_arcade_v1) localStorage.kmpr_arcade_v1 = JSON.stringify({ id, nickname: 'QC قهوه', hash: '', sound: false, games: {} });
		}, PID);
		return p;
	};

	// 1. every link of the game pages goes through the page
	const p = await ready(await b.newPage());
	await p.goto(BASE + '/games/dor/', { waitUntil: 'domcontentloaded' });
	const links = await p.evaluate(() => [...document.querySelectorAll('[data-am-go="sup"]'), ...[...document.querySelectorAll('template[data-am-tpl="support"]')].flatMap((t) => [...t.content.querySelectorAll('a')])].map((a) => a.getAttribute('href')));
	ok(links.length > 2 && links.every((l) => /\/games\/coffee\/#[a-z]+\.\d+$/.test(l)), links.length + ' links through the page', links);

	// 2. same tab (Instagram's browser, the installed app): there, away, back
	const link = links.find((l) => l.includes('#foot'));
	const t0 = Date.now();
	await p.evaluate((l) => (location.href = l), link);
	await p.waitForFunction(() => document.querySelector('#on .run:not([hidden])'), { polling: 10 });
	const seen = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, high: document.documentElement.scrollHeight - innerHeight, say: document.querySelector('#say').textContent, txt: document.querySelector('.txt').getBoundingClientRect().bottom <= innerHeight }));
	await sleep(250);
	if (shots) await p.screenshot({ path: `${shots}/coffee-${size}-go.png` });
	await p.waitForFunction(() => location.host.includes('coffeebede'), { timeout: 5000 });
	ok(seen.wide <= 0 && seen.high <= 0 && seen.txt && seen.say.length > 3, 'the picture fits', seen);
	console.log('     from the tap to the donation page', Date.now() - t0, 'ms');
	let r = rows();
	ok(r.length === 1 && r[0].src === 'foot' && +r[0].game_id > 0 && r[0].player_id === PID && r[0].own === '0' && r[0].away === null && r[0].device === (phone ? 'ios' : 'desktop'), 'who, where and with what is noted', r);
	await sleep(1200);
	await p.goBack({ waitUntil: 'domcontentloaded' });
	await sleep(500);
	const hi = await p.evaluate(() => ({ url: location.pathname, back: !document.querySelector('#back').hidden, on: document.querySelector('#on').hidden, low: [...document.querySelectorAll('#back a')].every((a) => a.offsetHeight >= 44 && a.getBoundingClientRect().bottom <= innerHeight), wide: document.documentElement.scrollWidth - innerWidth }));
	ok(hi.url === '/games/coffee/' && hi.back && hi.on && hi.low && hi.wide <= 0, 'coming back: he waits, nobody is sent away again', hi);
	if (shots) await p.screenshot({ path: `${shots}/coffee-${size}-back.png` });
	r = rows();
	ok(r.length === 1 && +r[0].away >= 1 && +r[0].away < 20, 'the way back is noted once', r);
	await p.reload({ waitUntil: 'domcontentloaded' });
	await sleep(1500);
	ok((await p.evaluate(() => location.pathname)) === '/games/coffee/' && rows().length === 1, 'loading it again starts nothing');
	await p.click('#home');
	await p.waitForFunction(() => location.pathname === '/games/dor/', { timeout: 8000 });
	ok(true, '«برگشت» leads to the page of the game');

	// 3. new tab, closed again: the page with the link notices it
	const q = await ready(await b.newPage());
	await q.evaluateOnNewDocument(() => {}); // own page, same browser
	await q.goto(BASE + '/games/coffee/#over.0', { waitUntil: 'domcontentloaded' });
	await q.waitForFunction(() => location.host.includes('coffeebede'), { timeout: 5000 });
	await sleep(1100);
	await q.close();
	await p.bringToFront();
	await p.evaluate(() => (document.dispatchEvent(new Event('visibilitychange')), window.dispatchEvent(new Event('focus'))));
	await sleep(700);
	r = rows();
	ok(r.length === 2 && r[1].src === 'over' && +r[1].away >= 1, 'closing the tab counts as the way back', r);

	// every plan fits, and none comes twice before all were there
	const v = await ready(await b.newPage());
	await v.evaluateOnNewDocument(() => { navigator.sendBeacon = () => true; const st = setTimeout; window.setTimeout = (f, t) => (t === 2600 || t === 3400 ? 0 : st(f, t)); });
	const plans = [], wrong = [];
	await v.goto(BASE + '/games/coffee/?i=x#foot.0', { waitUntil: 'domcontentloaded' });
	for (let i = 0; i < 13; i++) {
		if (!i) await v.evaluate(() => localStorage.removeItem('kmpr_cof_deck')); // the clicks above have drawn from it
		await v.goto(BASE + '/games/coffee/?i=' + i + '#foot.0', { waitUntil: 'domcontentloaded' });
		await sleep(1250);
		const x = await v.evaluate(() => ({ p: document.documentElement.dataset.now, n: document.querySelectorAll('#on .run:not([hidden])').length, wide: document.documentElement.scrollWidth - innerWidth, high: document.documentElement.scrollHeight - innerHeight, txt: document.querySelector('.txt').getBoundingClientRect().bottom <= innerHeight, bub: document.querySelector('#say').getBoundingClientRect().top - document.querySelector('.run:not([hidden])').getBoundingClientRect().bottom > 0 }));
		plans.push(x.p);
		if (x.n !== 1 || x.wide > 0 || x.high > 0 || !x.txt || !x.bub) wrong.push(x);
		if (shots && plans.indexOf(x.p) === i) await v.screenshot({ path: `${shots}/plan-${size}-${x.p}.png` });
	}
	ok(!wrong.length, 'every plan fits the screen', wrong);
	ok(new Set(plans.slice(0, 6)).size === 6 && !plans.slice(0, 6).includes('nino') && new Set(plans.slice(6)).size >= 6 && plans.every((x, i) => x !== plans[i - 1]), 'another plan every time', plans);
	await v.close();

	// 4. what must not be written
	const say = (d, h = {}) => p.evaluate((d, h) => fetch('/wp-json/kmpr/v1/games/coffee', { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(d) }).then((x) => x.status), d, h);
	ok((await say({ ev: 'go', t: 'x' })) === 400 && (await say({ ev: 'back', t: 'f'.repeat(32) })) === 204, 'nonsense is refused, an unknown number changes nothing');
	ok((await say({ ev: 'go', t: 'a'.repeat(32), src: '<b>', game: 99999999, player_id: 'nobody' })) === 204, 'strange values are taken as «other»');
	await say({ ev: 'go', t: 'a'.repeat(32), src: 'foot' });
	r = rows();
	ok(r.length === 3 && r[2].src === 'other' && r[2].game_id === '0' && r[2].player_id === '', 'and stand there cleaned, once', r);
	ok((await p.evaluate(() => fetch('/wp-json/kmpr/v1/panel/coffee').then((x) => x.status))) === 401, 'the list is for the owner only');

	// 5. the owner's own click is marked; 6. switch off → straight to the donation page
	const c = JSON.parse(wp('$u=get_users(["role"=>"administrator","number"=>1,"fields"=>"ids"])[0];$e=time()+900;$t=WP_Session_Tokens::get_instance($u)->create($e);echo json_encode([LOGGED_IN_COOKIE,wp_generate_auth_cookie($u,$e,"logged_in",$t)]);'));
	const own = await b.createBrowserContext(), o = await ready(await own.newPage());
	await own.setCookie({ name: c[0], value: c[1], domain: 'localhost', path: '/' });
	await o.goto(BASE + '/games/coffee/#page.0', { waitUntil: 'domcontentloaded' });
	await o.waitForFunction(() => location.host.includes('coffeebede'), { timeout: 5000 });
	r = rows();
	ok(r.length === 4 && r[3].own === '1', "the owner's own click is marked", r[3]);
	try {
		wp('kmpr_sup_save(["hop" => 0]);');
		await p.goto(BASE + '/games/dor/', { waitUntil: 'domcontentloaded' });
		ok(await p.evaluate(() => [...document.querySelectorAll('[data-am-go="sup"]')].every((a) => a.href.startsWith('https://www.coffeebede.com/'))), 'switched off: straight to the donation page');
	} finally {
		wp('kmpr_sup_save(["hop" => 1]);');
	}
	ok(!errs.length, 'no script error', errs);
	wp(`global $wpdb; $wpdb->query("DELETE FROM ".kmpr_coffee_table()." WHERE id > ${from}");`);
	await b.close();
	console.log(bad ? bad + ' failed' : 'all fine');
	process.exit(bad ? 1 : 0);
})().catch((e) => (console.log('FAIL', e.message), process.exit(1)));
