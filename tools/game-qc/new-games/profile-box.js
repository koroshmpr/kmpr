/** Shared by profile.test.js and profile-look.js. */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { BASE, OUT, SIZES, sleep } = require('./_lib');
/** PHP inside WordPress: a file beside this one. */
const wp = (file, env = {}) => execFileSync('sh', [path.resolve(__dirname, '../../accounts-qc/wp.sh'), fs.readFileSync(path.join(__dirname, file), 'utf8')], { encoding: 'utf8', maxBuffer: 2e7, env: { ...process.env, ...env } });
const pages = {}; // what a member gets
const sizes = [...SIZES, ['p320', 320, 568, true], ['d1440', 1440, 900, false]];
const ID = (k) => 'aaaaaaaa-7777-4777-8777-' + String(k).padStart(12, '0');
const now = Date.now();
const LOCAL = {
	guest0: null,
	rich: { nickname: 'QC نگار', hash: '', sound: false, avatar: { style: 'gorbeh', hue: 40 }, games: { snake: { best: 0, plays: 4, time: 300, ach: [], last: 0, at: now - 36e5 }, jota: { best: 0, plays: 4, time: 90, ach: ['first_kill', 'combo'], last: 0, at: now - 864e5 }, xo: { best: 0, plays: 6, time: 90, ach: [], last: 0, at: now - 1728e5, ow: 3 }, 'math-sprint': { best: 420, plays: 2, time: 60, ach: [], last: 420, at: now - 1728e5 } },
		recent: [{ type: 'run', e: 'snake', s: 640, t: now - 36e5 }, { type: 'match', e: 'xo', r: 'win', o: 'QC سهراب', t: now - 5e6 }, { type: 'run', e: 'jota', s: 4210, t: now - 9e7 }, { type: 'match', e: 'xo', r: 'loss', o: 'QC مهسا', t: now - 18e7 }] },
};
async function person(b, view, size) {
	const [, w, h, touch] = sizes.find((s) => s[0] === size);
	const c = await b.createBrowserContext(), p = await c.newPage();
	p.errs = [];
	await (await p.createCDPSession()).send('Page.setPrerenderingAllowed', { isAllowed: false }); // a page made ready by a touch would come without the scripts below
	p.on('pageerror', (e) => p.errs.push(e.message));
	p.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && p.errs.push(m.text()));
	p.view = view;
	await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
	const me = view === 'guest0' ? { id: ID(9), nickname: '', games: {} } : { id: ID(1), ...LOCAL.rich };
	await p.evaluateOnNewDocument((me) => {
		if (location.protocol === 'about:') return;
		if (!localStorage.kmpr_arcade_v1) localStorage.kmpr_arcade_v1 = JSON.stringify(me);
		localStorage.kmpr_pwa = JSON.stringify({ snooze: Date.now() + 9e8, installed: 1 });
	}, me);
	if (view === 'member' || view === 'admin') {
		await p.setBypassServiceWorker(true); // it would answer the second page itself
		await p.setRequestInterception(true);
		p.on('request', (r) => {
			const u = new URL(r.url());
			const at = u.pathname + u.search;
			if (r.isNavigationRequest() && /^\/games\/(me|ranks)\//.test(at)) return r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: (pages[view + at] ||= wp('profile-member.php', { QC_PATH: at, QC_ADMIN: view === 'admin' ? '1' : '' })) });
			if (u.pathname.includes('/kmpr/v1/account')) return r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(p.account ? p.account(u.pathname, r.postData()) : { ok: true, items: {}, friends: [], incoming: [], outgoing: [], blocked: [], games: [], invites: [], me: { code: 'QCQC', link: 'http://localhost/x', handle: 'qc' } }) });
			const headers = { ...r.headers() };
			delete headers['x-wp-nonce']; // a made-up member has no session
			r.continue({ headers });
		});
	}
	return p;
}
/** Open an address and wait until its own content is there. */
async function go(p, path = '/games/me/') {
	await p.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await ready(p);
}
async function ready(p) {
	await p.waitForFunction(() => (document.querySelector('[data-me]') ? !document.querySelector('.me-wait') && document.querySelector('[data-profile="avatar"] svg') : document.querySelector('[data-ranks]') && !document.querySelector('[data-rk-me] .me-wait')), { timeout: 30000 });
	await sleep(600);
	await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
}
const tab = async (p, t) => {
	await p.evaluate((t) => { scrollTo(0, 0); document.querySelector(`[data-me-tab="${t}"]`).click(); }, t);
	await sleep(450);
};
/** Whole page, up to 2600 px. */
async function shot(p, name) {
	await p.evaluate(async () => { document.querySelectorAll('.me img').forEach((i) => (i.loading = 'eager')); await Promise.all([...document.querySelectorAll('.me img')].filter((i) => !i.complete && i.offsetParent).map((i) => new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 2500); }))); });
	const H = await p.evaluate(() => document.querySelector('.me').getBoundingClientRect().bottom + scrollY), w = p.viewport().width;
	await p.screenshot({ path: `${OUT}/profile-${name}.png`, clip: { x: 0, y: 0, width: w, height: Math.min(2600, Math.max(H + 30, p.viewport().height)) }, captureBeyondViewport: true });
}
/** Page wider than the screen? Targets under 44 px in the open section, the menu and the bar? */
const layout = (p) => p.evaluate((W) => { // W = the device: innerWidth itself grows with a page that is too wide
	const small = [...document.querySelectorAll('.me a, .me button, .me summary')].filter((e) => e.offsetParent && !e.closest('dialog')).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.height < 43.5 || r.width < 43.5)).map(([e, r]) => `${e.className || e.textContent.trim().slice(0, 20)} ${Math.round(r.width)}×${Math.round(r.height)}`);
	return { wide: document.documentElement.scrollWidth - W, small, out: [...document.querySelectorAll('[data-me-tab], [data-rk-open]')].filter((a) => a.offsetParent).map((a) => a.getBoundingClientRect()).filter((r) => r.left < -0.5 || r.right > W + 0.5).length };
}, p.viewport().width);
const friend = (i, o = {}) => ({ id: String(700 + i).padStart(10, '0'), name: 'QC دوست ' + i, handle: 'qc_friend_' + i, initials: 'QC', online: i % 3 === 2, status: 'در حال بازی «سنگ کاغذ قیچی ۱۵ حالته»', best: i % 2 ? [{ url: '#', title: 'مار نئونی', score: 640 }, { url: '#', title: 'سفر فضانورد (JotA)', score: 18605 }] : [], ...o });
/** What the account answers for a member with n friends (one with the longest name), two requests, one sent, one blocked. */
const friends = (n, incoming = 2) => ({ ok: true, items: {}, friends: Array.from({ length: n }, (_, i) => friend(i, i === 1 ? { name: 'QC یک اسم خیلی خیلی دراز' } : {})), incoming: [friend(50, { name: 'QC سهراب' }), friend(51, { name: 'QC یک اسم خیلی خیلی دراز' })].slice(0, incoming), outgoing: [friend(60)], blocked: [friend(70)], games: [{ id: 1, title: 'ایکس‌او آنلاین' }], invites: [], me: { code: 'QCQC', link: 'http://localhost:10039/games/me/friends/?add=QCQCQCQC', handle: 'qc_negar', findable: true } });
module.exports = { friends, person, go, ready, tab, wp, shot, layout, ID, sizes };
