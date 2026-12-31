/**
 * «بازی‌های من» and «ادامهٔ بازی» (lib/fav.js, lib/snap.js, the first tab of profile.js).
 *   node fav.test.js [p360 p390 d1280]
 * The rule between two devices is checked in tools/accounts-qc/sync-rules.cjs. Cleans its own rows (profile-seed.php).
 */
const { launch, BASE, sleep } = require('./_lib');
const { execFileSync } = require('child_process'), path = require('path');
const P = require('./profile-box');
const sizes = process.argv.slice(2).length ? process.argv.slice(2) : ['p360', 'p390', 'd1280'];
// as the owner saving something: only then the pages kept for guests and on devices are renewed (inc/page-cache.php)
const wp = (code) => execFileSync('sh', [path.resolve(__dirname, '../../accounts-qc/wp.sh'), `wp_set_current_user(get_users(array('role' => 'administrator', 'number' => 1, 'fields' => 'ID'))[0]); ${code}`], { encoding: 'utf8', env: { ...process.env, REQUEST_METHOD: 'POST' } });
const OFF = 'cheragh';
let bad = 0;
const ok = (v, t, x = '') => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t, v ? '' : typeof x === 'string' ? x : JSON.stringify(x)); };
const fit = async (p, what) => { const l = await P.layout(p); ok(l.wide <= 0 && !l.small.length && !l.out, `${what}: fits, targets 44 px`, l); };
const names = (p) => p.$$eval('.me-favs li', (l) => l.map((x) => new URL(x.querySelector('a').href).pathname.split('/')[2] + (x.querySelector('[data-fav]').getAttribute('aria-pressed') === 'true' ? '' : '-')).join());
const press = async (p, touch, sel) => { // a real tap or click
	await p.$eval(sel, (e) => { const r = e.getBoundingClientRect(); if (r.top < 130 || r.bottom > innerHeight - 90) e.scrollIntoView({ block: 'center', behavior: 'instant' }); });
	await sleep(200);
	const [x, y, free] = await p.$eval(sel, (e) => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return [x, y, e.contains(document.elementFromPoint(x, y))]; });
	ok(free, `${sel}: nothing lies over it`);
	await (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
	await sleep(350);
};
const game = async (p, slug) => {
	await p.goto(`${BASE}/games/${slug}/`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('[data-overlay]:not([hidden]) [data-act]', { timeout: 40000 });
	await sleep(700);
	await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
};
const tab = async (p, n, key = 'Tab') => { for (let i = 0; i < n; i++) await p.keyboard.press(key); };

async function run(b, size) {
	console.log(`\n${size}`);
	const touch = /^p/.test(size);
	const p = await P.person(b, 'guest', size);
	/* the game page */
	for (const slug of ['merge', 'rps-15', 'jota']) {
		await game(p, slug);
		const s = await p.evaluate(() => {
			const st = document.querySelector('[data-frame]'), h = document.querySelector('.gs-head'), f = document.querySelector('.gs-top__fav'), t = document.querySelector('.gs-top__title'), d = document.querySelector('.gs-top__diff');
			const at = () => [st.getBoundingClientRect().top, st.getBoundingClientRect().height, h.offsetHeight].join();
			const r = f.getBoundingClientRect(), now = at(), cut = t.scrollWidth - t.clientWidth, w = t.clientWidth;
			f.style.display = 'none'; d.style.display = 'block';
			const was = at(), cutWas = t.scrollWidth - t.clientWidth;
			f.style.display = d.style.display = '';
			return { now, was, cut, cutWas, w, btn: [r.width, r.height, r.left, r.right], over: document.documentElement.scrollWidth - innerWidth, pressed: f.getAttribute('aria-pressed'), name: f.textContent.trim() };
		});
		ok(s.now === s.was && s.over <= 0 && s.btn[0] >= 44 && s.btn[1] >= 44 && s.btn[2] >= 0, `${slug}: the stage stays where it was, no wider page`, s);
		ok(s.cut <= Math.max(0, s.cutWas), `${slug}: the name of the game is not shorter than before`, s);
	}
	await game(p, 'merge');
	await press(p, touch, '.gs-top__fav');
	const add = await p.evaluate(() => ({ on: document.querySelector('.gs-top__fav').getAttribute('aria-pressed'), t: document.querySelector('.gs-top__fav').textContent.trim(), say: document.querySelector('.fav-say')?.textContent, to: document.querySelector('.fav-say a')?.pathname, ring: getComputedStyle(document.querySelector('.gs-top__fav')).outlineStyle, v: JSON.parse(localStorage.kmpr_fav).merge % 2 }));
	ok(add.on === 'true' && add.t === 'در بازی‌های من' && /پروفایل/.test(add.say) && add.to === '/games/me/' && add.ring === 'none' && add.v === 1, 'added on the game page, a line says where it is, no focus ring', add);
	await p.screenshot({ path: `${__dirname}/out/fav-${size}-game.png` });
	await p.reload({ waitUntil: 'domcontentloaded' });
	await p.waitForFunction(() => document.querySelector('.gs-top__fav')?.getAttribute('aria-pressed') === 'true', { timeout: 20000 }).then(() => ok(true, 'still in after a refresh'), () => ok(false, 'still in after a refresh'));
	await game(p, 'neon-snake');
	await press(p, touch, '.gs-top__fav');
	ok(await p.evaluate(() => !document.querySelector('.fav-say')), 'the line comes only once');
	/* the list of games in the header */
	await p.evaluate(() => document.querySelector('[data-gh-switch]').click());
	await sleep(500);
	const list = () => p.$$eval('[data-gsw-item]:not([hidden])', (l) => l.slice(0, 3).map((x) => x.dataset.engine).join());
	const openTab = (c) => p.evaluate((c) => { document.querySelector(`[data-gsw-cat="${c}"]`).click(); }, c);
	const tabs = await p.$$eval('[data-gsw-cat]', (l) => l.slice(0, 3).map((b) => b.textContent.trim()).join());
	const newest = await list(), hearts = await p.$$eval('[data-gsw-item].is-fav', (l) => l.length);
	await p.screenshot({ path: `${__dirname}/out/fav-${size}-newest.png` });
	ok(tabs === 'جدیدترین,مورد علاقه‌ها,محبوب‌ترین' && hearts === 2 && (await p.$eval('[data-gsw-cat=""]', (b) => b.getAttribute('aria-pressed'))) === 'true', 'the list opens with the newest; tabs in order', [tabs, newest, hearts]);
	await openTab('hot');
	const hot = await p.$$eval('[data-gsw-item]:not([hidden])', (l) => l.map((x) => Number(x.dataset.hot)));
	ok(hot.length > 0 && hot.length <= 12 && hot.every((v, i) => v === i), 'most played, in order', hot);
	await p.screenshot({ path: `${__dirname}/out/fav-${size}-hot.png` });
	await openTab('fav');
	const first = await list();
	await p.screenshot({ path: `${__dirname}/out/fav-${size}-search.png` });
	const found = await p.evaluate(() => { const q = document.querySelector('[data-gsw-q]'); q.value = 'شطرنج'; q.dispatchEvent(new Event('input')); const n = document.querySelectorAll('[data-gsw-item]:not([hidden])').length, one = document.querySelector('[data-gsw-item]:not([hidden])').dataset.engine; q.value = ''; q.dispatchEvent(new Event('input')); return one + n; });
	ok(first === 'snake,merge' && found === 'chess1' && (await list()) === newest, 'my games in their tab, a search looks through all games', [first, found]);
	const way = await p.$eval('.gsw__all', (a) => { const r = a.getBoundingClientRect(), t = document.getElementById('gsw-title').getBoundingClientRect(), x = document.querySelector('[data-gsw-close]').getBoundingClientRect(); return { h: r.height, order: r.left > t.right && t.left > x.right, to: new URL(a.href).pathname }; });
	ok(way.h >= 44 && way.order && way.to === '/games/', 'the way to the Game Center stands on the right', way);
	/* the profile */
	await P.go(p);
	ok((await names(p)) === 'neon-snake,merge', 'both are in the profile, the newest first', await names(p));
	const top = await p.evaluate(() => [...document.querySelectorAll('.me-home > .me-card')].filter((x) => x.offsetParent).map((x) => [...x.attributes].map((a) => a.name).find((a) => /^data-me-/.test(a)) || 'day'));
	ok(top.slice(0, 3).join() === 'data-me-go,data-me-mine,data-me-best', 'both cards stand before «بهترین جای تو»', top);
	ok(await p.evaluate(() => document.querySelector('[data-me-go] h3').textContent === 'یک دست دیگر' && /بازی کن/.test(document.querySelector('.me-now a').textContent)), 'nothing unfinished: the last game, «بازی کن»');
	ok(await p.evaluate(() => { const u = [...document.querySelectorAll('[data-me-last] li a')].map((a) => a.pathname); return u.length && new Set(u).size === u.length && !u.includes(document.querySelector('.me-now a').pathname); }), '«آخرین بازی‌ها» repeats nothing');
	await fit(p, 'overview');
	await p.evaluate(() => scrollTo(0, 0));
	await P.shot(p, `fav-${size}-two`);
	await press(p, touch, '.me-favs [data-fav="merge"]');
	ok((await names(p)) === 'neon-snake,merge-' && (await p.evaluate(() => location.pathname)) === '/games/me/' && /برداشته شد/.test(await p.$eval('[data-fav-said]', (e) => e.textContent)), 'taken out: dimmed, still there, the game did not start', await names(p));
	await P.shot(p, `fav-${size}-out`);
	await press(p, touch, '.me-favs [data-fav="merge"]');
	ok((await names(p)) === 'neon-snake,merge' && !(await p.$eval('[data-fav-said]', (e) => e.textContent)), 'one more tap brings it back');
	// from a row below
	await p.evaluate(() => { document.documentElement.style.minHeight = '300vh'; document.querySelector('[data-me-last]').scrollIntoView({ block: 'center', behavior: 'instant' }); });
	await sleep(300);
	const rowY = () => p.$eval('[data-me-last] li [data-fav]', (e) => e.getBoundingClientRect().top);
	const y0 = await rowY();
	await press(p, touch, '[data-me-last] li [data-fav]');
	await sleep(300);
	ok((await names(p)).split(',').length === 3 && Math.abs((await rowY()) - y0) < 3, 'a heart in «آخرین بازی‌ها» adds, the row stays under the finger', [await names(p), y0, await rowY()]);
	await press(p, touch, '.me-favs li:first-child [data-fav]');
	await P.go(p);
	ok((await names(p)) === 'merge,neon-snake', 'after a refresh the one taken out is gone; the one brought back is the newest', await names(p));
	/* keyboard */
	await p.evaluate(() => { scrollTo(0, 0); document.querySelector('.me-favs li:first-child a').focus(); });
	await tab(p, 1);
	const key = await p.evaluate(() => ({ at: document.activeElement.dataset.fav, ring: getComputedStyle(document.activeElement).outlineStyle, name: document.activeElement.getAttribute('aria-label') }));
	await p.keyboard.press('Space'); await sleep(150);
	const off = await names(p);
	await p.keyboard.press('Enter'); await sleep(150);
	ok(key.at === 'merge' && key.ring === 'solid' && /مرج/.test(key.name) && off === 'merge-,neon-snake' && (await names(p)) === 'merge,neon-snake' && (await p.evaluate(() => document.activeElement.dataset.fav)) === 'merge', 'keyboard: Tab, Space, Enter, visible ring, focus stays', [key, off]);
	/* a poster goes straight into the game; leave a run open there */
	await Promise.all([p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }), p.evaluate(() => document.querySelector('.me-favs li:first-child a').click())]);
	ok((await p.evaluate(() => location.pathname)) === '/games/merge/', 'the poster opens the game');
	await p.waitForSelector('[data-overlay]:not([hidden]) [data-act="play"]', { timeout: 40000 });
	await sleep(600);
	await p.evaluate(() => document.querySelector('[data-overlay] [data-act="play"]').click());
	await sleep(900);
	for (let i = 0; i < 14; i++) { await p.keyboard.press(['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown'][i % 4]); await sleep(190); }
	await P.go(p);
	const left = await p.evaluate(() => { const s = JSON.parse(localStorage.kmpr_snap_merge || 'null'), a = document.querySelector('.me-now a'); return { h: document.querySelector('[data-me-go] h3').textContent, to: a.pathname, t: a.textContent.replace(/\s+/g, ' '), data: s && JSON.stringify(s.data), score: s && s.score }; });
	ok(left.h === 'ادامهٔ بازی' && left.to === '/games/merge/' && /نیمه‌کاره/.test(left.t) && /ادامه بده/.test(left.t) && left.score > 0, 'the open run stands first in the profile', left);
	await P.shot(p, `fav-${size}-run`);
	await press(p, touch, '.me-now a .kc-btn');
	await p.waitForSelector('[data-overlay]:not([hidden]) [data-act="resume"]', { timeout: 40000 }).catch(() => {});
	await sleep(500);
	await p.evaluate(() => document.querySelector('[data-overlay] [data-act="resume"]')?.click());
	await sleep(300);
	await p.evaluate(() => window.dispatchEvent(new Event('pagehide'))); // saves the run once more
	const again = await p.evaluate(() => { const s = JSON.parse(localStorage.kmpr_snap_merge || 'null'); return { at: location.pathname, data: s && JSON.stringify(s.data), score: s && s.score }; });
	const cells = (d) => { try { const o = JSON.parse(d); return JSON.stringify(o.cells || o.grid || o.board || o.tiles || o.g || o); } catch (e) { return d; } };
	ok(again.at === '/games/merge/' && again.score === left.score && cells(again.data) === cells(left.data), '«ادامه بده» goes on with the same board and score', [left, again]);
	/* three open runs; an old one and one without a state do not count */
	await p.goto(`${BASE}/games/me/`, { waitUntil: 'domcontentloaded' });
	await p.evaluate(() => { const now = Date.now(), s = (e, t, o = {}) => localStorage.setItem('kmpr_snap_' + e, JSON.stringify({ t, mode: null, data: { x: 1 }, score: 5, ...o })); s('sudoku', now - 6e5); s('hanoi', now - 36e5); s('basket', now - 1e4, { data: null }); s('penalty', now - 9e8); s('nope', now); });
	await P.go(p);
	const more = await p.evaluate(() => [...document.querySelectorAll('[data-me-go] a')].map((a) => a.pathname.split('/')[2]).join());
	ok(more === 'merge,sudoku,hanoi' && (await p.evaluate(() => !localStorage.kmpr_snap_penalty)), 'two more open runs as small rows; expired and empty ones left out', more);
	await fit(p, 'with three open runs');
	await P.shot(p, `fav-${size}-runs`);
	/* a game that is switched off, and names that are no games */
	try {
		wp(`$p=get_page_by_path("${OFF}",OBJECT,"game"); update_post_meta($p->ID,"game_off","1");`);
		await p.evaluate((o) => { const f = JSON.parse(localStorage.kmpr_fav); f[o] = Date.now() * 2 + 1; f.nope = Date.now() * 2 + 1; f.constructor = 3; localStorage.kmpr_fav = JSON.stringify(f); localStorage.setItem('kmpr_snap_' + o, JSON.stringify({ t: Date.now(), data: { x: 1 } })); }, OFF);
		await P.go(p);
		ok((await names(p)) === 'merge,neon-snake' && !(await p.$eval('.me-home', (e, o) => e.innerHTML.includes(`/games/${o}/`), OFF)), 'a switched-off game shows up nowhere', await names(p));
	} finally {
		wp(`$p=get_page_by_path("${OFF}",OBJECT,"game"); delete_post_meta($p->ID,"game_off"); echo get_post_meta($p->ID,"game_off",true) ? "STILL OFF" : "";`);
	}
	await P.go(p);
	ok((await names(p)) === `${OFF},merge,neon-snake`, 'switched on again: it is back', await names(p));
	/* eight, with long names */
	await p.evaluate(() => { const f = {}; ['rps15', 'tehran-metro', 'iran-quiz', 'jota', 'laleh-zar', 'desert-train', 'xo', 'chess'].forEach((e, i) => (f[e] = (1e12 + i) * 2 + 1)); localStorage.kmpr_fav = JSON.stringify(f); });
	await P.go(p);
	await fit(p, 'eight games');
	await P.shot(p, `fav-${size}-eight`);
	ok(!p.errs.length, 'no script errors', p.errs);
	await p.close();
	/* nothing marked yet: played, and never played */
	const q = await P.person(b, 'guest', size);
	await P.go(q);
	const none = await q.evaluate(() => ({ t: document.querySelector('.me-favs__no').textContent, pic: !!document.querySelector('.me-favs__no svg'), n: document.querySelectorAll('.me-offer li').length }));
	ok(/نگه دار/.test(none.t) && none.pic && none.n === 3, 'empty: a sentence, a picture of the button, three offers', none);
	await fit(q, 'empty');
	await P.shot(q, `fav-${size}-empty`);
	await press(q, touch, '.me-offer li:first-child button');
	const after = await q.evaluate(() => ({ favs: document.querySelectorAll('.me-favs li').length, offers: document.querySelectorAll('.me-offer li').length, at: !!document.activeElement.closest('.me-favs') }));
	ok(after.favs === 1 && after.offers === 2 && after.at, '«اضافه کن»: it moves up, the other two stay', after);
	ok(!q.errs.length, 'no script errors', q.errs);
	await q.close();
	const z = await P.person(b, 'guest0', size);
	await P.go(z);
	ok(await z.evaluate(() => !document.querySelector('[data-me-go]').offsetParent && !!document.querySelector('.me-favs__no') && !document.querySelector('.me-offer')), 'never played: no empty «ادامه», no offers');
	await fit(z, 'never played');
	await P.shot(z, `fav-${size}-new`);
	ok(!z.errs.length, 'no script errors', z.errs);
	await z.close();
}
(async () => {
	P.wp('profile-seed.php', { QC_DO: 'seed' });
	const b = await launch();
	try {
		for (const s of sizes) await run(b, s);
	} catch (e) {
		bad++;
		console.log('FAIL ', e);
	}
	P.wp('profile-seed.php', { QC_DO: 'clean' });
	console.log(bad ? `\n${bad} failed` : '\nall passed');
	b.process().kill('SIGKILL');
	process.exit(bad ? 1 : 0);
})();
