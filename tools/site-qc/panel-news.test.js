/**
 * Owner panel: news on the owner's devices, from the event on the site to the notice, the open panel and the tap on it.
 *   NODE_PATH=tools/korosh-qc/node_modules node tools/site-qc/panel-news.test.js <p390|d1280> [--shots=folder]
 * Local site only. The push service is this file (127.0.0.1), nothing leaves the computer: a temporary mu-plugin, only for requests
 * with the key of this run, refuses every other address. What it writes (one feedback, one comment, the switches) is taken back.
 */
const pp = require('puppeteer-core'), fs = require('fs'), path = require('path'), http = require('http'), c = require('crypto');
const { execFileSync, execFile } = require('child_process');
const { open: unlock } = require('../game-qc/new-games/push-crypto.test.js');
const BASE = 'http://localhost:10039', phone = process.argv[2] !== 'd1280', shots = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
const MU = path.join(__dirname, '../../mu-plugins/qc-panel-news.php'), KEY = 'qc' + c.randomBytes(8).toString('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (v, t) => (console.log((v ? 'ok   ' : 'FAIL ') + (phone ? 'phone' : 'desk') + ': ' + t), v || bad++);
const wpNow = (code) => execFileSync('sh', [path.resolve(__dirname, '../accounts-qc/wp.sh'), code], { encoding: 'utf8', env: { ...process.env, QC_NEWS: KEY } }).trim();
/** Not the one above while something may be sent: the push service of the test lives in this program and must be able to answer. */
const wp = (code) => new Promise((done, no) => execFile('sh', [path.resolve(__dirname, '../accounts-qc/wp.sh'), code], { encoding: 'utf8', env: { ...process.env, QC_NEWS: KEY } }, (e, out) => (e ? no(e) : done(out.trim()))));
const ADMIN = '$u=get_users(["role"=>"administrator","number"=>1,"fields"=>"ids"])[0];';

const pushed = [];
let answer = 201;
const srv = http.createServer((q, r) => {
	const b = [];
	q.on('data', (x) => b.push(x)).on('end', () => (pushed.push({ url: q.url, body: Buffer.concat(b) }), r.writeHead(answer).end()));
});
const ua = c.createECDH('prime256v1'), auth = c.randomBytes(16), pub = ua.generateKeys();
const read = (m) => JSON.parse(unlock(m.body, ua, auth).text);

let undo = () => {};
(async () => {
	await new Promise((r) => srv.listen(0, '127.0.0.1', r));
	const PORT = srv.address().port;
	const was = await wp('echo base64_encode(serialize([get_option("kmpr_panel_news", null), get_option("kmpr_push_stats", null)]));');
	fs.mkdirSync(path.dirname(MU), { recursive: true });
	fs.writeFileSync(MU, `<?php\n// QC, removed by panel-news.test.js\nif (($_COOKIE['qc_news'] ?? '') === '${KEY}' || getenv('QC_NEWS') === '${KEY}') {
	define('KMPR_PUSH_TEST', ${PORT});
	add_filter('pre_wp_mail', '__return_false');
	add_filter('pre_http_request', function ($r, $a, $url) { if (strpos($url, 'http://localhost:10039/') === 0) return $r; $GLOBALS['qc_out'][] = $url; return new WP_Error('qc', 'closed in the test'); }, 10, 3);
}\n`);
	const made = [];
	undo = () => {
		undo = () => {};
		wpNow(`global $wpdb; $w = unserialize(base64_decode('${was}')); foreach (['kmpr_panel_news', 'kmpr_push_stats'] as $i => $k) $w[$i] === null ? delete_option($k) : update_option($k, $w[$i], false);
			$wpdb->query("DELETE FROM " . kmpr_push_table() . " WHERE endpoint LIKE 'http://127.0.0.1:%'"); foreach (${JSON.stringify(made.filter((x) => x.p).map((x) => x.p))} as $id) wp_delete_post($id, true); foreach (${JSON.stringify(made.filter((x) => x.c).map((x) => x.c))} as $id) wp_delete_comment($id, true);
			foreach (['feedback', 'comment'] as $k) delete_transient('kmpr_news_' . $k); foreach ($wpdb->get_col("SELECT option_name FROM {$wpdb->options} WHERE option_name LIKE '\\\\_transient\\\\_kmpr\\\\_gfb%'") as $o) delete_transient(substr($o, 11));`);
		fs.rmSync(MU, { force: true });
	};
	const cookies = JSON.parse(await wp(ADMIN + '$e=time()+7200;$t=WP_Session_Tokens::get_instance($u)->create($e);echo json_encode([[LOGGED_IN_COOKIE,wp_generate_auth_cookie($u,$e,"logged_in",$t)],[AUTH_COOKIE,wp_generate_auth_cookie($u,$e,"auth",$t)],["qc_news",getenv("QC_NEWS")]]);'));
	const token = cookies[0][1];

	const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
	const end = (code) => { try { undo(); } finally { b.process().kill('SIGKILL'); process.exit(code); } };
	setTimeout(() => (console.log('FAIL too long'), end(1)), Number(process.env.LIMIT) || 100000);
	const ctx = b.defaultBrowserContext();
	await ctx.overridePermissions(BASE, ['notifications']);
	await b.setCookie(...cookies.map(([name, value]) => ({ name, value, domain: 'localhost', path: '/' })));
	const p = await b.newPage(), errs = [];
	p.on('pageerror', (e) => errs.push(e.message));
	await p.setViewport(phone ? { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { width: 1280, height: 860 });
	const sub = { endpoint: `http://127.0.0.1:${PORT}/owner`, keys: { p256dh: pub.toString('base64url'), auth: auth.toString('base64url') } };
	await p.evaluateOnNewDocument((sub) => {
		Object.defineProperty(Notification, 'permission', { get: () => localStorage.getItem('qc_perm') || 'default' });
		Notification.requestPermission = async () => (localStorage.setItem('qc_perm', 'granted'), 'granted');
		const s = { endpoint: sub.endpoint, options: {}, toJSON: () => sub, unsubscribe: async () => (localStorage.removeItem('qc_sub'), true) };
		PushManager.prototype.getSubscription = async () => (localStorage.getItem('qc_sub') ? s : null);
		PushManager.prototype.subscribe = async (o) => { if (!o.userVisibleOnly || o.applicationServerKey.length !== 65) throw new Error('bad'); localStorage.setItem('qc_sub', '1'); return s; };
	}, sub);
	const ready = () => p.waitForFunction(() => { const v = document.querySelector('#op-view'); return v && v.children.length && !v.querySelector('.op-skel'); }, { polling: 50, timeout: 20000 });
	const go = async (at) => { await p.goto(BASE + '/panel/' + at, { waitUntil: 'domcontentloaded' }); await ready(); await sleep(400); };
	const text = () => p.evaluate(() => document.querySelector('#op-view').innerText);
	const press = (label) => p.evaluate((label) => { const x = [...document.querySelectorAll('#op-view button, .op-toasts button')].find((e) => e.textContent.includes(label) && e.offsetWidth); x?.scrollIntoView({ block: 'center' }); x?.click(); return !!x; }, label);
	const toasts = () => p.evaluate(() => [...document.querySelectorAll('.op-toast')].map((e) => e.innerText).join(' | '));
	const until = async (fn, ms = 9000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(120)) { const v = await fn(); if (v) return v; } return null; };
	const shot = async (name) => { if (shots) { await sleep(300); await p.screenshot({ path: `${shots}/news-${phone ? 'p' : 'd'}-${name}.png` }); } };
	const fits = async (name) => { const w = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('#op-view .op-btn, #op-view .op-switch')].filter((e) => e.offsetWidth && Math.max(e.offsetHeight, e.closest('label')?.offsetHeight || 0) < 40).length]); ok(!w[0] && !w[1], `${name}: nothing wider than the screen, targets large enough ${w}`); };

	/* the offer, and switching on */
	await go('');
	ok((await text()).includes('خبرها را روی همین دستگاه بگیرید'), 'home offers it while this device has no news');
	await shot('offer');
	await fits('home');
	ok(await press('روشن کردن اعلان'), 'one tap');
	ok(await until(async () => (await toasts()).includes('روشن شد')), 'it says that it is on');
	ok(!(await text()).includes('خبرها را روی همین دستگاه بگیرید'), 'the offer is gone');
	await go('settings/');
	await until(async () => (await text()).includes('روی این دستگاه روشن است'));
	const card = await text();
	ok(card.includes('روی این دستگاه روشن است') && card.includes('گزارش صبح') && card.includes('تلگرام هم بیاید'), 'settings: on, every kind has its switch');
	await shot('settings');
	await fits('settings');
	await press('اعلان آزمایشی');
	const test = await until(() => pushed[0]);
	ok(test && read(test).t === 'اعلان پنل کار می‌کند', 'the test arrives, encrypted for this device');

	/* the real worker */
	const cdp = await p.createCDPSession();
	let reg = '';
	cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => { const r = registrations.find((x) => x.scopeURL.endsWith('/panel/')); if (r) reg = r.registrationId; });
	await cdp.send('ServiceWorker.enable');
	await until(() => reg);
	const deliver = (d) => cdp.send('ServiceWorker.deliverPushMessage', { origin: BASE, registrationId: reg, data: JSON.stringify(d) });
	const shown = () => p.evaluate(async () => (await (await navigator.serviceWorker.getRegistration('/panel/')).getNotifications()).map((n) => ({ t: n.title, b: n.body, tag: n.tag, u: n.data.u })));
	const next = async (from) => { const m = await until(() => pushed[from]); return m && read(m); };

	/* a player writes: the panel stands on the list of feedback */
	await go('feedback/');
	let n = pushed.length;
	const say = 'پیام آزمایشی کیوسی ' + KEY.slice(-5);
	const sent = await p.evaluate(async (say) => (await fetch('/wp-json/kmpr/v1/games/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'idea', hub: 1, game: 0, text: say, nickname: 'کیوسی' }) })).status, say);
	const id = Number(await wp(`global $wpdb; echo $wpdb->get_var($wpdb->prepare("SELECT ID FROM {$wpdb->posts} WHERE post_type='game_feedback' AND post_content=%s", '${say}'));`));
	made.push({ p: id });
	const fb = await next(n);
	ok(sent === 200 && fb?.k === 'feedback' && fb.b === say && fb.u === `feedback/${id}/`, `a feedback is told with its words and its place ${JSON.stringify(fb)}`);
	ok(fb?.n === Number(await wp('echo kmpr_news_waiting(kmpr_panel_badges());')), 'the number on the icon is what really waits: ' + fb?.n);
	ok(!(await text()).includes(say), 'the open list does not know it yet');
	const asks = [];
	p.on('request', (r) => r.url().includes('/v1/panel/') && asks.push(r.url().split('/panel/')[1]));
	const t0 = Date.now();
	await deliver(fb);
	ok(await until(async () => (await text()).includes(say)), `the open panel shows it without a refresh (${Date.now() - t0} ms, ${asks.length} requests)`);
	ok((await shown()).some((x) => x.t === fb.t && x.tag === 'feedback'), 'and the phone has the notice');
	await shot('arrived');
	ok(await press('ببین'), 'the line in the panel leads to it');
	await until(() => p.evaluate(() => !!document.querySelector('dialog[open]')));
	ok(await until(() => p.evaluate((say) => document.querySelector('dialog[open]')?.innerText.includes(say), say)), 'the message itself is open');
	await shot('open');

	/* a comment, told once more within ten minutes: gathered and quiet */
	n = pushed.length;
	(await wp(`$p=get_posts(["post_type"=>"post","numberposts"=>1])[0]; $GLOBALS['qc']=wp_insert_comment(["comment_post_ID"=>$p->ID,"comment_author"=>"کیوسی","comment_content"=>"${say}","comment_approved"=>0]); echo $GLOBALS['qc']; do_action('comment_post', $GLOBALS['qc'], 0, []);`)).replace(/\d+/, (x) => made.push({ c: Number(x) }));
	const cm = await next(n);
	ok(cm?.k === 'comment' && !cm.q && cm.t.includes('کیوسی'), 'a comment waiting: ' + cm?.t);
	n = pushed.length;
	await wp(`do_action('comment_post', ${made.at(-1).c}, 0, []);`);
	ok((await next(n))?.q === true, 'the next one within ten minutes makes no sound');

	/* the notice of a customer, tapped while the panel is somewhere else */
	await go('games/');
	n = pushed.length;
	await wp(`kmpr_after_response(fn() => kmpr_owner_news('request', 'پیام از کیوسی', 'سلام', 'requests/', '1'));`);
	const rq = await next(n);
	ok(rq?.g === 'request-1', 'also when it is told after the answer went out');
	await deliver(rq);
	await until(async () => (await shown()).some((x) => x.tag === 'request-1'));
	ok((await p.evaluate(() => location.pathname)) === '/panel/games/', 'the screen the owner works on stays');
	await p.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'open', path: 'requests/' } })));
	ok(await until(() => p.evaluate(() => location.pathname === '/panel/requests/')), 'a tap on the notice opens its screen');

	/* switches; Telegram rests only while a device is reached */
	n = pushed.length;
	await wp(`update_option('kmpr_panel_news', ['request' => false, 'tg' => false] + kmpr_news_set(), false); kmpr_owner_news('request', 'x', 'y');`);
	await sleep(500);
	ok(pushed.length === n, 'a kind that is off tells nothing');
	const rests = () => wp('echo kmpr_news_instead_of_telegram() ? "rests" : "speaks";');
	ok((await rests()) === 'rests', 'Telegram rests when it is off and this device is reached');
	n = pushed.length;
	const verifier = c.createHash('sha256').update(decodeURIComponent(token).split('|')[2]).digest('hex');
	const gone = await wp(`${ADMIN} $s=get_user_meta($u,'session_tokens',true); $d=$s['${verifier}']['kmpr_dev'] ?? ''; if ($d) kmpr_panel_dev_revoke($u, $d); $s=get_user_meta($u,'session_tokens',true) ?: array(); unset($s['${verifier}']); update_user_meta($u,'session_tokens',$s); echo $d ? 'device' : 'session';`);
	ok(gone === 'device', 'opening the panel made this a trusted device; it is revoked: ' + gone);
	await wp(`kmpr_owner_news('trouble', 'x', 'y');`);
	await sleep(500);
	ok(pushed.length === n && (await rests()) === 'speaks', 'a revoked device gets nothing, and Telegram speaks again');
	ok(!errs.length, 'no script errors ' + errs.slice(0, 3).join(' | '));
	console.log(bad ? bad + ' FAILED' : 'all ok');
	end(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); try { undo(); } catch (x) { console.log(x.message); } fs.rmSync(MU, { force: true }); process.exit(2); });
