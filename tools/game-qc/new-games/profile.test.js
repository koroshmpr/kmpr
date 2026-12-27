/**
 * «پروفایل من» (/games/me/…) and «رتبه‌ها» (/games/ranks/…). Three parts, so that they can run side by side:
 *   node profile.test.js me [size]      tabs, refresh, back, old addresses, name and picture, switches, member, WordPress bar
 *   node profile.test.js phone [size]   real tasks with a finger: my rank → the one above → play, picker, tabs, name with the keyboard open, friends, back and refresh
 *   node profile.test.js ranks [size]   boards against plain SQL, my row, periods, list of games, nothing private in HTML / JSON
 * Seeds its own rows (profile-seed.php) and deletes them: QC_KEEP=1 leaves seeding and cleaning to the caller.
 */
const { launch, BASE, sleep } = require('./_lib');
const P = require('./profile-box');
const [part = 'me', size = part === 'ranks' ? 'd1280' : 'p390'] = process.argv.slice(2);
const touch = /^(p|l|t)/.test(size);
let bad = 0;
const ok = (v, t, x = '') => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t, v ? '' : typeof x === 'string' ? x : JSON.stringify(x)); };
const post = async (path, body) => (await fetch(`${BASE}/wp-json/kmpr/v1/games${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
const at = (p) => p.evaluate(() => location.pathname + location.search + location.hash);
const nav = (p, fn, ...a) => Promise.all([p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }), p.evaluate(fn, ...a)]);
const open = (p) => p.evaluate(() => [...document.querySelectorAll('[data-me-panel]')].filter((x) => !x.hidden).map((x) => x.dataset.mePanel).join('|') + '/' + [...document.querySelectorAll('[data-me-tab][aria-selected="true"]')].map((x) => x.dataset.meTab).join('|'));
const fit = async (p, what) => { const l = await P.layout(p); ok(l.wide <= 0 && !l.small.length && !l.out, `${what}: fits, targets 44 px`, l); };

async function me(b) {
	const p = await P.person(b, 'guest', size);
	// the way in
	for (const from of ['/games/', '/games/jota/']) {
		await p.goto(BASE + from, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await sleep(1500);
		await nav(p, (s) => document.querySelector(s).click(), touch ? '.gdock [data-gh-tab="profile"]' : '.gh__player');
		ok((await at(p)) === '/games/me/', `the player in the ${touch ? 'dock' : 'header'} of ${from} leads to the profile`, await at(p));
	}
	await P.ready(p);
	const bar = await p.evaluate(() => { const h = document.querySelector('.gh').getBoundingClientRect(), m = document.querySelector('.me-bar').getBoundingClientRect(); return { gap: m.top - h.bottom, h1: document.querySelectorAll('h1').length, name: document.querySelector('h1').textContent, cur: [...document.querySelectorAll('.gh [aria-current], .gdock [aria-current]')].filter((x) => x.offsetParent).map((x) => x.textContent.trim()) }; });
	ok(bar.gap >= 0 && bar.gap <= 24 && bar.h1 === 1 && bar.name === 'QC نگار' && bar.cur.length === 1, 'player bar first under the header', bar);
	// tabs
	await p.evaluate(() => (window.__same = 1));
	for (const [t, title] of [['ranks', 'رتبه‌های من'], ['medals', 'نشان‌های من'], ['settings', 'تنظیمات من'], ['', 'پروفایل من']]) {
		await P.tab(p, t);
		ok((await at(p)) === `/games/me/${t ? t + '/' : ''}` && (await open(p)) === `${t}/${t}` && (await p.title()).startsWith(title) && (await p.evaluate(() => window.__same === 1)), `tab «${t || 'overview'}»: own address, no reload`, [await at(p), await open(p), await p.title()]);
	}
	const seq = [];
	for (const k of ['goBack', 'goBack', 'goForward']) { await p.evaluate((k) => history[k === 'goBack' ? 'back' : 'forward'](), k); await sleep(350); seq.push(await open(p)); }
	ok(seq.join() === 'settings/settings,medals/medals,settings/settings', 'back and forward', seq);
	await p.evaluate(() => document.querySelector('[data-me-tab="settings"]').focus());
	await p.keyboard.press('Home'); await sleep(200);
	await p.keyboard.press('ArrowLeft'); await sleep(200);
	ok((await open(p)) === 'ranks/ranks' && (await p.evaluate(() => document.activeElement.dataset.meTab)) === 'ranks', 'arrow keys', await open(p));
	for (const t of ['ranks', 'medals', 'settings', '']) {
		await P.go(p, `/games/me/${t ? t + '/' : ''}`);
		await p.reload({ waitUntil: 'domcontentloaded' });
		const early = await open(p);
		await P.ready(p);
		ok(early === `${t}/${t}` && (await open(p)) === early, `refresh on «${t || 'overview'}»`, [early, await open(p)]);
		await fit(p, t || 'overview');
	}
	// my ranks
	await P.go(p, '/games/me/ranks/');
	const rows = await p.$$eval('.me-g a', (l) => l.map((a) => ({ to: new URL(a.href).pathname, t: a.textContent.replace(/\s+/g, ' ') })));
	const by = (s) => (rows.find((r) => r.to === `/games/ranks/${s}/`) || { t: '' }).t;
	ok(/اول/.test(by('neon-snake')) && /بالاتر از تو کسی نیست/.test(by('neon-snake')), 'first place', by('neon-snake'));
	ok(/رتبهٔ ۳/.test(by('jota')) && /با ۲۱ امتیاز بیشتر از QC سهراب/.test(by('jota')), 'who is above, and how far', by('jota'));
	ok(/با ۱ امتیاز بیشتر/.test(by('type-code')) && /رتبهٔ ۲/.test(by('type-code')), 'the same score, later', by('type-code'));
	await nav(p, () => document.querySelector('.me-g a[href*="/ranks/jota/"]').click());
	ok((await at(p)) === '/games/ranks/jota/', 'a row leads to the board of its game', await at(p));
	// addresses of old messages, and wrong ones
	for (const [from, to] of [['/games/#ranks', '/games/ranks/'], ['/games/#leaders', '/games/ranks/'], ['/games/#profile', '/games/me/'], ['/games/#medals', '/games/me/medals/'], ['/games/#badges', '/games/me/medals/'], ['/games/#friends', '/account/'], ['/games/me/nope/', '/games/me/'], ['/games/me/ranks', '/games/me/ranks/']]) {
		await p.goto('about:blank');
		await p.goto(BASE + from, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
		for (let i = 0; i < 30 && (await at(p).catch(() => '')) !== to; i++) await sleep(150);
		ok((await at(p)) === to, `${from} → ${to}`, await at(p));
	}
	// switches
	await P.go(p, '/games/me/settings/');
	const sw = (k) => p.evaluate((k) => { const b = document.querySelector(`[data-me-switch="${k}"]`); b.click(); return [b.getAttribute('aria-checked'), JSON.parse(localStorage.kmpr_arcade_v1).sound, localStorage.kmpr_reactions, document.querySelector('.gh__menu [data-gh-sound] [data-t]').textContent, document.querySelector('[data-me-saved]').textContent].join(); }, k);
	ok((await sw('sound')) === 'true,true,,صدا: روشن,ذخیره شد', 'sound: saved, the menu knows', await sw('sound'));
	ok(/^false,.*,0,/.test(await sw('reactions')), 'reactions off');
	await p.reload({ waitUntil: 'domcontentloaded' }); await P.ready(p);
	ok((await p.$eval('[data-me-switch="reactions"]', (e) => e.ariaChecked)) === 'false', 'still off after a refresh');
	// name and picture
	await p.evaluate(() => document.querySelector('.me-opt[data-profile-edit]').click()); await sleep(500);
	await P.shot(p, `${size}-editor`);
	await p.evaluate(() => { document.querySelector('#arcade-nick').value = 'QC نگار تازه'; document.querySelector('[data-group="animals"]').click(); });
	await sleep(300);
	await p.evaluate(() => { document.querySelector('[data-style="roobah"]').click(); document.querySelector('[data-profile-save]').click(); });
	await p.waitForFunction(() => !document.querySelector('[data-profile-dialog]').open, { timeout: 12000 }).catch(() => {});
	await sleep(500);
	const saved = await post('/me', { player_id: P.ID(1) });
	ok((await p.$eval('h1', (e) => e.textContent)) === 'QC نگار تازه' && saved.profile.nickname === 'QC نگار تازه' && saved.profile.avatar.style === 'roobah', 'name and picture: on the page and on the server', saved.profile);
	ok(!p.errs.length, 'no script errors', p.errs);
	await p.close();
	// nobody yet
	const z = await P.person(b, 'guest0', size);
	await P.go(z, '/games/me/');
	ok(await z.evaluate(() => /هنوز بازی نکرده‌ای/.test(document.querySelector('[data-me-best]').textContent) && document.querySelectorAll('.me-pick').length >= 3 && document.querySelector('[data-me-last]').hidden && Math.abs(document.querySelector('.gh').getBoundingClientRect().left) < 1), 'a guest without a game: a friendly start');
	ok(!z.errs.length, 'no script errors', z.errs);
	await z.close();
	// the card of the secret games: last until one is found, first after that, never moving after the first paint, always with its label
	for (const found of [[], ['guard', 'dream']]) {
		const q = await P.person(b, 'guest', size);
		await q.evaluateOnNewDocument((found) => {
			if (location.protocol === 'about:') return;
			localStorage.kmpr_secrets = localStorage.kmpr_secrets_sent = JSON.stringify(found); // «sent»: nothing is reported to the server
			window.__place = new Set();
			new MutationObserver(() => {
				const l = [...document.querySelectorAll('[data-badges] .ab-game, [data-badges] .me-fold')];
				if (l.length) window.__place.add(l.findIndex((x) => x.matches('.ab-game--secret')) + '/' + l.length);
			}).observe(document, { childList: true, subtree: true });
		}, found);
		await P.go(q, '/games/me/medals/');
		const c = await q.evaluate(() => { const l = [...document.querySelectorAll('[data-badges] .ab-game, [data-badges] .me-fold')], s = document.querySelector('.ab-game--secret'), t = s.querySelector('.ab-tag'); return { i: l.indexOf(s), n: l.length, seen: [...window.__place], cards: document.querySelectorAll('.ab-game--secret').length, tag: t.textContent, icon: !!document.querySelector(t.querySelector('use').getAttribute('href')), names: [...s.querySelectorAll('.ab-name')].map((x) => x.textContent), text: s.textContent }; });
		ok(c.cards === 1 && c.n > 2 && c.i === (found.length ? 0 : c.n - 1) && c.seen.length === 1, `secret games, ${found.length} found: ${found.length ? 'first' : 'last'}, no jump`, c);
		ok(c.tag === 'بازی مخفی' && c.icon && c.names.filter((x) => x === '؟؟؟').length === c.names.length - found.length && !/شبی که سیب|بیبو علیه تو|استاد بیبو|هم‌پای بیبو/.test(c.text), 'its label with an icon, closed ones without a name', c);
		await fit(q, `medals, ${found.length} secrets`);
		await P.shot(q, `${size}-medals-${found.length}`);
		ok(!q.errs.length, 'no script errors', q.errs);
		await q.close();
	}
	// a member, and the owner with the WordPress bar
	for (const view of ['member', 'admin']) {
		const m = await P.person(b, view, size);
		await P.go(m, '/games/me/settings/');
		const s = await m.evaluate(() => ({ tabs: [...document.querySelectorAll('[data-me-tab]')].map((x) => x.dataset.meTab).join(), mail: document.querySelector('[data-me-mail]').textContent, pass: document.querySelector('a.me-opt[href*="/account/"]').getAttribute('href').endsWith('/account/#ka-sec-t'), out: !!document.querySelector('[data-me-logout]') }));
		ok(s.tabs === ',ranks,medals,friends,settings' && s.mail === 'qc@example.com' && s.pass && s.out, `${view}: account in the settings, friends tab`, s);
		await fit(m, `${view} settings`);
		await P.go(m, '/games/me/friends/');
		await m.waitForFunction(() => document.querySelector('[data-friends-root]').children.length, { timeout: 9000 }).catch(() => {});
		await sleep(500);
		ok((await open(m)) === 'friends/friends' && (await m.$eval('[data-friends-root]', (e) => e.textContent.length)) > 40, `${view}: friends open from their own address`);
		await fit(m, `${view} friends`);
		await P.tab(m, 'medals');
		await m.evaluate(() => { document.querySelector('.me-fold').open = true; });
		await sleep(400);
		await m.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' })); await sleep(500);
		const st = await m.evaluate(() => { const top = Math.max(...['.gh', '#wpadminbar'].map((q) => document.querySelector(q)).filter((x) => x && getComputedStyle(x).position === 'fixed' || x && getComputedStyle(x).position === 'sticky').map((x) => x.getBoundingClientRect().bottom)); return { top, menu: document.querySelector('[data-me-tabs]').getBoundingClientRect().top, y: scrollY }; });
		ok(st.y > 1000 && st.menu - st.top > -2 && st.menu - st.top < 20, `${view}: the menu stays right under the header`, st);
		if (view === 'member') await P.shot(m, `${size}-member-medals`);
		ok(!m.errs.length, `${view}: no script errors`, m.errs);
		await m.close();
	}
}

/** The keyboard of a phone: a visualViewport that can be told how much is covered (the page itself stays as tall as it was). */
const keys = (p) => p.evaluateOnNewDocument(() => {
	const v = new EventTarget();
	let kb = 0;
	Object.defineProperties(v, { height: { get: () => innerHeight - kb }, width: { get: () => innerWidth }, offsetTop: { value: 0 }, offsetLeft: { value: 0 }, scale: { value: 1 } });
	Object.defineProperty(window, 'visualViewport', { get: () => v, configurable: true });
	window.__keys = (h) => { kb = h; v.dispatchEvent(new Event('resize')); };
	window.__jump = 0;
	new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__jump += e.value; })).observe({ type: 'layout-shift', buffered: true });
});
/** Taps the middle of an element like a finger; fails when something else lies there (dock, sticky bar). */
async function tap(p, sel, what, n = 0) {
	const r = await p.evaluate((sel, n) => {
		const e = [...document.querySelectorAll(sel)].filter((x) => x.getClientRects().length)[n];
		if (!e) return { no: sel };
		let b = e.getBoundingClientRect();
		if (b.top < 130 || b.bottom > innerHeight - 90) { if (!e.closest('.gdock, .gh, .rk-side, .me-nav, dialog')) e.scrollIntoView({ block: 'center', behavior: 'instant' }); else if (e.closest('dialog, .rk-side ul')) e.scrollIntoView({ block: 'nearest', behavior: 'instant' }); b = e.getBoundingClientRect(); }
		const x = b.left + b.width / 2, y = b.top + b.height / 2, at = document.elementFromPoint(x, y);
		return { x, y, w: b.width, h: b.height, hit: !!at && (e.contains(at) || at.contains(e)), at: at && String(at.className.baseVal || at.className || at.tagName) };
	}, sel, n);
	ok(r.hit && r.h >= 43.5 && r.w >= 43.5, `finger: ${what}`, r);
	if (r.hit) await p.touchscreen.tap(r.x, r.y);
}
/** Until the address has changed (the event of puppeteer gets lost now and then on a busy machine). */
const gone = async (p, fn) => {
	const from = await at(p);
	await fn();
	for (let i = 0; i < 200; i++) {
		await sleep(150);
		if (await p.evaluate((from) => location.pathname + location.search + location.hash !== from && document.readyState !== 'loading', from).catch(() => false)) return;
	}
	throw new Error(`still on ${from}`);
};

async function phone(b) {
	const [, W, H] = P.sizes.find((s) => s[0] === size), KB = H > W ? Math.round(H * 0.4) : 180, tall = H > W;
	const p = await P.person(b, 'guest', size);
	await keys(p);
	// 1. where am I in one game, who is above me, play
	await p.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(1500);
	await gone(p, () => tap(p, '.gdock [data-gh-tab="ranks"]', '«رتبه‌ها» in the dock'));
	await P.ready(p);
	const jump = [await p.evaluate(() => window.__jump)];
	ok(await p.evaluate(() => { const r = document.querySelector('[data-rk-me] strong').getBoundingClientRect(); return r.bottom < innerHeight * 0.75; }), 'my place on the first screen');
	const names = await p.$$eval('.me-ladder b', (l) => l.filter((x) => /بازیکن ناشناس/.test(x.textContent) && x.scrollWidth > x.clientWidth + 1).length);
	ok(!names, 'names of a normal length are not cut', names);
	await gone(p, () => tap(p, '.rk-mine .me-go', 'from my place to my rank in every game'));
	await P.ready(p);
	ok((await at(p)) === '/games/me/ranks/', 'my rank game by game', await at(p));
	await gone(p, () => tap(p, '.me-g a[href*="/ranks/jota/"]', 'a game'));
	await P.ready(p);
	jump.push(await p.evaluate(() => window.__jump));
	ok(await p.evaluate(() => { const m = document.querySelector('[data-rk-me]'); return /QC سهراب/.test(m.textContent) && (innerHeight < 600 || m.getBoundingClientRect().bottom < innerHeight - 80); }), 'who is above me: seen without scrolling');
	await gone(p, () => tap(p, '.rk-game .kc-btn', '«بازی کن»'));
	ok((await at(p)) === '/games/jota/', 'the game opens', await at(p));
	// 2. another board, with the keyboard open
	await P.go(p, '/games/ranks/jota/');
	await tap(p, '[data-rk-open]', 'the list of games'); await sleep(450);
	const room = () => p.evaluate((KB) => { const u = document.querySelector('.rk-side ul').getBoundingClientRect(), d = document.querySelector('.gdock').getBoundingClientRect(); return { rows: [...document.querySelectorAll('.rk-side li a')].filter((a) => { const r = a.getBoundingClientRect(); return r.height && r.top >= u.top - 2 && r.bottom <= Math.min(u.bottom, innerHeight - KB) + 2; }).length, end: u.bottom, dock: d.top, h: innerHeight, field: !!(document.elementFromPoint(innerWidth / 2, document.querySelector('[data-rk-q]').getBoundingClientRect().top + 3) || document.body).matches('[data-rk-q]') }; }, 0);
	let r = await room();
	ok(r.rows >= (H > 700 ? 9 : tall ? 6 : 4) && r.end <= r.h && r.dock >= r.h && r.field, 'long list: many rows, nothing over them', r);
	await P.shot(p, `${size}-phone-pick`);
	await tap(p, '[data-rk-q]', 'the search field');
	await p.evaluate((KB) => window.__keys(KB), KB); await sleep(150);
	r = await room();
	ok(r.end <= H - KB && (!tall || r.rows >= 2), 'the keyboard is open: the list ends above it', r);
	await p.keyboard.type('مار نئ');
	await sleep(150);
	await gone(p, () => tap(p, '.rk-side li:not([hidden]) a', 'the only match'));
	ok((await at(p)) === '/games/ranks/neon-snake/', 'its board opens', await at(p));
	// 3. the profile: every tab, also when the row of tabs is wider than the screen
	await P.go(p, '/games/me/');
	jump.push(await p.evaluate(() => window.__jump));
	ok(jump.every((x) => x < 0.05), 'nothing jumps while the answers come', jump.map((x) => +x.toFixed(3)));
	await p.addStyleTag({ content: '.me-nav a { font-size: 1.5rem !important; }' }); await sleep(200); // large letters in the settings of the phone
	for (const t of ['ranks', 'medals', 'settings']) { await tap(p, `[data-me-tab="${t}"]`, `tab «${t}»`); await sleep(550); }
	const nav = await p.evaluate(() => { const l = document.querySelector('[data-me-tabs]'), a = l.querySelector('[aria-selected="true"]').getBoundingClientRect(); return { wide: l.scrollWidth > l.clientWidth, cls: l.className, seen: a.left >= -1 && a.right <= innerWidth + 1, page: document.documentElement.scrollWidth - innerWidth }; });
	ok(nav.seen && nav.page <= 0 && (!nav.wide || (/has-before/.test(nav.cls) && !/has-after/.test(nav.cls))), 'the open tab is in sight, a soft edge shows that there is more', nav);
	await P.shot(p, `${size}-phone-tabs`);
	// 4. a new name with the keyboard open: «ذخیره» above it, Enter saves
	await P.go(p, '/games/me/settings/');
	await tap(p, '.me-opt[data-profile-edit]', '«عوض کن»'); await sleep(450);
	await P.shot(p, `${size}-phone-edit`);
	await tap(p, '#arcade-nick', 'the name field');
	await p.evaluate((KB) => window.__keys(KB), KB); await sleep(150);
	const e = await p.evaluate(() => { const s = document.querySelector('[data-profile-save]').getBoundingClientRect(), i = document.querySelector('#arcade-nick'), n = i.getBoundingClientRect(), x = (r) => { const q = document.elementFromPoint(r.left + 9, r.top + r.height / 2); return !!q && !!q.closest('#arcade-nick, [data-profile-save]'); }; return { save: s.bottom, name: n.bottom, over: n.bottom > s.top && n.right > s.left && n.left < s.right, seen: x(n), font: parseFloat(getComputedStyle(i).fontSize) }; });
	ok(e.name <= H - KB && e.seen && !e.over && e.font >= 16 && (!tall || e.save <= H - KB), 'name and «ذخیره» stand above the keyboard, no zoom on iOS', e);
	await P.shot(p, `${size}-phone-keys`);
	await p.evaluate(() => { document.querySelector('#arcade-nick').value = ''; });
	await p.keyboard.type('QC یک اسم خیلی خیلی دراز');
	await p.keyboard.press('Enter');
	await p.waitForFunction(() => !document.querySelector('[data-profile-dialog]').open, { timeout: 12000 }).catch(() => {});
	await sleep(500);
	ok((await p.$eval('h1', (x) => x.textContent)) === 'QC یک اسم خیلی خیلی دراز', 'Enter saves the name', await p.$eval('h1', (x) => x.textContent));
	await p.evaluate(() => window.__keys(0));
	await fit(p, 'the longest name');
	const was = await p.$$eval('[data-me-switch]', (l) => l.map((x) => x.ariaChecked).join());
	await tap(p, '[data-me-switch="sound"]', 'sound'); await tap(p, '[data-me-switch="reactions"]', 'reactions');
	ok((await p.$$eval('[data-me-switch]', (l) => l.map((x) => x.ariaChecked).join())) !== was, 'the switches turn');
	// 5. medals: one line per game, opens on request
	await tap(p, '[data-me-tab="medals"]', 'tab «medals»'); await sleep(500);
	await tap(p, '.me-fold > summary', 'the medals of the other games'); await sleep(300);
	const long = await p.evaluate(() => [document.querySelectorAll('.me-fold [data-of]').length, document.documentElement.scrollHeight]);
	ok(long[0] > 20 && long[1] < long[0] * 66 + 3200, 'sixty games are a list, not an endless page', long);
	await tap(p, '.me-fold [data-of] summary', 'one of them', 2); await sleep(200);
	ok((await p.$$eval('.me-fold [data-of][open] .arcade-badge', (l) => l.length)) > 1, 'its medals appear');
	await P.shot(p, `${size}-phone-medals`);
	// 6. refresh and back: the same tab, the same place
	await P.go(p, '/games/me/ranks/');
	await p.evaluate(() => scrollTo({ top: 420, behavior: 'instant' })); await sleep(300);
	await p.reload({ waitUntil: 'domcontentloaded' }); await P.ready(p);
	const y1 = await p.evaluate(() => scrollY);
	await gone(p, () => p.evaluate(() => document.querySelector('.me-g a[href*="/ranks/jota/"]').click()));
	await P.ready(p);
	await gone(p, () => p.evaluate(() => history.back()));
	await P.ready(p);
	const y2 = await p.evaluate(() => scrollY);
	ok((await at(p)) === '/games/me/ranks/' && Math.abs(y1 - 420) < 60 && Math.abs(y2 - 420) < 60, 'refresh and back keep the tab and the place', [await at(p), y1, y2]);
	// 7. very large numbers, and no connection
	const x = await P.person(b, 'guest', size);
	await x.evaluateOnNewDocument(() => {
		const f = window.fetch;
		window.fetch = async (u, o) => {
			if (!/kmpr\/v1\/games\/(me|ranks\/me)\b/.test(String(u.url || u))) return f(u, o);
			if (sessionStorage.qcOff) throw new TypeError('offline');
			const j = await (await f(u, o)).json(), big = (r) => { if (r) { r.rank = 12345; r.of = 98765; r.best = 9876543; if (r.above) { r.above.gap = 1234567; r.above.nick = 'QC یک اسم خیلی خیلی دراز'; r.above.score = 9999999; } } };
			(j.rows || []).forEach(big); big(j.row); big(j.xp);
			return new Response(JSON.stringify(j), { headers: { 'Content-Type': 'application/json' } });
		};
	});
	for (const u of ['me/', 'me/ranks/', 'ranks/', 'ranks/jota/']) {
		await P.go(x, '/games/' + u);
		const cut = await x.evaluate(() => [...document.querySelectorAll('.me-card strong, .me-g strong, .me-g small, .rk-mine p, .rk-mine small')].filter((e) => e.offsetParent && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || e.getBoundingClientRect().left < 0)).map((e) => e.textContent.slice(0, 30)));
		ok(!cut.length, `${u}: rank ۱۲٬۳۴۵ and a score of millions fit`, cut);
		await fit(x, `${u} large numbers`);
		await P.shot(x, `${size}-phone-big-${u.replace(/\W+/g, '-')}`);
	}
	await x.evaluate(() => { sessionStorage.clear(); sessionStorage.qcOff = 1; });
	await x.goto(BASE + '/games/me/ranks/', { waitUntil: 'domcontentloaded' });
	await x.waitForSelector('[data-me-ranks] [data-me-retry]', { timeout: 9000 }).catch(() => {});
	await x.evaluate(() => sessionStorage.removeItem('qcOff'));
	await tap(x, '[data-me-ranks] [data-me-retry]', '«دوباره» after a lost connection');
	ok(await x.waitForSelector('.me-g a', { timeout: 9000 }).catch(() => null), 'and the ranks come');
	ok(!x.errs.length && !p.errs.length, 'no script errors', [...x.errs, ...p.errs]);
	await x.close(); await p.close();
	// 8. friends (answers of the account are made up: nothing is sent to anybody)
	const m = await P.person(b, 'member', size), sent = [];
	let left = 2, off = true;
	m.account = (path, body) => {
		if (off) return { ok: false, message: 'اتصال اینترنت برقرار نیست.' };
		if (body) sent.push(path.split('/friends')[1] + body);
		if (/respond/.test(path)) left--;
		return P.friends(30, left);
	};
	await m.evaluateOnNewDocument(() => { navigator.share = async (d) => { window.__shared = d.url; }; window.confirm = () => true; });
	await P.go(m, '/games/me/friends/');
	await m.waitForSelector('[data-again]', { timeout: 9000 }).catch(() => {});
	off = false;
	await tap(m, '[data-again]', '«دوباره» when the friends did not come');
	await m.waitForSelector('[data-acc]', { timeout: 9000 }); await sleep(300);
	ok(await m.evaluate(() => document.querySelector('[data-acc]').getBoundingClientRect().top < innerHeight || innerHeight < 600), 'a request stands on the first screen');
	await fit(m, 'friends');
	await P.shot(m, `${size}-phone-friends`);
	await tap(m, '[data-acc]', '«قبول»'); await sleep(500);
	ok(/respond\{"id":"0000000750","accept":true\}/.test(sent.join()) && (await m.$$('[data-acc]')).length === 1, 'accepted once', sent);
	const few = await m.evaluate(() => [document.querySelectorAll('.is-friend').length, document.documentElement.scrollHeight, document.querySelector('.is-friend .ka-fr__s').className]);
	ok(few[0] === 8 && /is-on/.test(few[2]), 'eight friends first, who is online on top', few);
	await tap(m, '[data-all]', '«همهٔ دوستان»');
	ok((await m.$$('.is-friend')).length === 30, 'all of them on request');
	await tap(m, '[data-share]', '«اشتراک»'); await sleep(200);
	ok(/\?add=QCQC/.test(await m.evaluate(() => window.__shared || '')), 'the invitation link is handed to the phone');
	await tap(m, '.is-friend [data-inv]', '«دعوت»'); await sleep(400);
	ok(await m.evaluate(() => { const d = document.querySelector('.ka-dlg[open]'); return d && [...d.querySelectorAll('button, select')].every((x) => x.getBoundingClientRect().height >= 43.5 && x.getBoundingClientRect().bottom <= innerHeight) && parseFloat(getComputedStyle(d.querySelector('select')).fontSize) >= 16; }), 'choose a game for a friend: all in reach');
	await P.shot(m, `${size}-phone-invite`);
	ok(!m.errs.length, 'friends: no script errors', m.errs);
	await m.close();
}

async function ranks(b) {
	const sql = P.wp('profile-check.php').trim().split('\n').pop();
	ok(/^checked [1-9]\d* boards, 0 wrong$/.test(sql), `places against plain SQL: ${sql}`);
	const p = await P.person(b, 'guest', size);
	await p.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(1500);
	await nav(p, (s) => document.querySelector(s).click(), touch ? '.gdock [data-gh-tab="ranks"]' : '.gh__nav [data-gh-tab="ranks"]');
	await P.ready(p);
	const o = await p.evaluate(() => ({ at: location.pathname, cur: [...document.querySelectorAll('.gh__nav [aria-current], .gdock [aria-current]')].filter((x) => x.offsetParent).map((x) => x.textContent.trim()).join(), pod: document.querySelectorAll('.me-pod li').length, mine: document.querySelector('[data-rk-me]').textContent, row: document.querySelectorAll('[data-rk-board] .is-me').length, hold: [...document.querySelectorAll('[data-rk-hold] > li')].filter((x) => x.offsetParent).length, faces: [...document.querySelectorAll('[data-av]')].filter((x) => !x.firstChild).length }));
	ok(o.at === '/games/ranks/' && o.cur === 'رتبه‌ها' && o.pod === 3 && /رتبهٔ [۴-۹]/.test(o.mine) && /QC سهراب/.test(o.mine) && o.row === 1 && o.hold === 12 && !o.faces, 'overview: best players, champions, my place', o);
	await fit(p, 'overview');
	await p.evaluate(() => document.querySelector('[data-rk-more]').click());
	ok((await p.$$eval('[data-rk-hold] > li', (l) => l.filter((x) => x.offsetParent).length)) > 12, 'the other champions on request');
	const board = async (slug, week) => { await P.go(p, `/games/ranks/${slug}/${week ? '?period=week' : ''}`); return p.evaluate(() => ({ mine: (document.querySelector('[data-rk-me]') || {}).textContent || '', rows: [...document.querySelectorAll('[data-rk-board] > li')].map((l) => l.textContent.trim() + (l.classList.contains('is-me') ? '*' : '')), empty: !!document.querySelector('.me-empty'), play: document.querySelector('.rk-game .kc-btn') && new URL(document.querySelector('.rk-game .kc-btn').href).pathname })); };
	let r = await board('jota');
	ok(/^۳.*\*$/.test(r.rows[2]) && /رتبهٔ ۳/.test(r.mine) && /۲۱ امتیاز بیشتر از QC سهراب/.test(r.mine) && r.play === '/games/jota/', 'a board: my row, who is above, play', r);
	await fit(p, 'board');
	const slug = await p.evaluate(() => [...document.querySelectorAll('.rk-side a')].find((a) => /درست یا غلط/.test(a.textContent)).pathname.split('/')[3]);
	r = await board(slug);
	const i = r.rows.findIndex((x) => x.endsWith('*'));
	ok(r.rows.length > 21 && i > 20 && r.rows[20] === '', 'far below the first twenty: my row stands under a gap, with its neighbours', r.rows.slice(18));
	await P.shot(p, `${size}-far`);
	await p.reload({ waitUntil: 'domcontentloaded' }); await P.ready(p);
	ok((await at(p)) === `/games/ranks/${slug}/`, 'refresh stays on the board');
	r = await board(slug, true);
	ok(r.rows.length >= 13 && !r.rows.some((x) => /ردیف ([1-9]|1[0-2])\D/.test(x.replace(/[۰-۹]+(٬[۰-۹]+)*$/, ' '))) && r.rows.filter((x) => x.endsWith('*')).length === 1, 'this week: only the records of these seven days', r.rows);
	r = await board('jota', true);
	ok(/مال این هفته نیست/.test(r.mine) || r.empty, 'my record is older than a week', r);
	const none = await p.evaluate(async () => { const d = new DOMParser().parseFromString(await (await fetch('/games/ranks/')).text(), 'text/html'), t = [...d.querySelectorAll('.rk-free a')][0].textContent; return new URL([...d.querySelectorAll('.rk-side a')].find((a) => a.textContent.trim() === t).href).pathname.split('/')[3]; });
	r = await board(none);
	ok(r.empty && !r.rows.length && r.play, `a game without scores (${none}): empty chair and a way to play`, r);
	await P.shot(p, `${size}-empty`);
	// another game
	if (touch) await p.evaluate(() => document.querySelector('[data-rk-open]').click());
	await sleep(300);
	const other = {};
	for (const [w, slug] of [['یازده', 'pasur'], ['۱۱', 'pasur'], ['11', 'pasur'], ['دوز', 'xo'], ['مار بازی', 'neon-snake']]) {
		other[w] = await p.evaluate((w, slug) => { const q = document.querySelector('[data-rk-q]'); q.value = w; q.dispatchEvent(new Event('input')); return [...document.querySelectorAll('.rk-side li a')].some((a) => a.offsetParent && a.pathname.endsWith(`/ranks/${slug}/`)); }, w, slug);
	}
	ok(Object.values(other).every(Boolean) && !(await p.$eval('.rk-side', (e) => /یازده|ماربازی/.test(e.innerText))), 'found by its other names too, which are never shown', other);
	await p.evaluate(() => { const q = document.querySelector('[data-rk-q]'); q.value = ''; q.dispatchEvent(new Event('input')); });
	await p.type('[data-rk-q]', 'شطرنج');
	const seen = await p.$$eval('.rk-side li', (l) => l.filter((x) => x.offsetParent).map((x) => x.textContent.trim()));
	ok(seen.length === 1, 'search in the list of games', seen);
	await P.shot(p, `${size}-pick`);
	await Promise.all([p.waitForNavigation({ waitUntil: 'domcontentloaded' }), p.keyboard.press('Enter')]);
	ok(/شطرنج/.test(await p.$eval('h1', (e) => e.textContent)), 'Enter opens it');
	await p.goto(BASE + '/games/ranks/nope/', { waitUntil: 'domcontentloaded' });
	ok((await at(p)) === '/games/ranks/', 'an unknown game goes to the overview', await at(p));
	ok(!p.errs.length, 'no script errors', p.errs);
	await p.close();
	const m = await P.person(b, 'admin', size);
	await P.go(m, '/games/ranks/' + slug + '/');
	await fit(m, 'with the WordPress bar');
	ok(!m.errs.length, 'member: no script errors', m.errs);
	await m.close();
	// nothing private
	const secret = JSON.parse(P.wp('profile-private.php').trim().split('\n').pop());
	const text = [];
	for (const u of ['/games/ranks/', '/games/ranks/jota/', `/games/ranks/${slug}/`, `/games/ranks/${slug}/?period=week`, '/games/me/']) text.push([u, await (await fetch(BASE + u)).text()]);
	text.push(['json me', JSON.stringify(await post('/me', { player_id: P.ID(1) }))], ['json board', JSON.stringify(await post('/ranks/me', { player_id: P.ID(1), game: secret.game }))]);
	const found = text.flatMap(([u, t]) => [...secret.words.filter((w) => t.replace(/https?:[^"'\s<]+/g, '').includes(w)).map((w) => `${u}: ${w.slice(0, 3)}…`), ...(t.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g) || []).map((x) => `${u}: ${x}`), ...(t.match(/\b09\d{9}\b/g) || []).map(() => `${u}: phone`)]);
	ok(secret.words.length > 0 && !found.length, `no e-mail, phone, login or player id of anybody in ${text.length} answers (${secret.words.length} looked for)`, found);
	const h = await fetch(BASE + '/games/me/');
	ok(/no-store/.test(h.headers.get('cache-control')) && /noindex/.test(text[4][1].match(/<meta name=["']robots[^>]*>/)[0]) && !/noindex/.test(text[0][1].match(/<meta name=["']robots[^>]*>/)[0]), 'profile: never stored, not indexed; ranks: indexed');
}

(async () => {
	const keep = process.env.QC_KEEP;
	if (!keep) P.wp('profile-seed.php', { QC_DO: 'seed' });
	const b = await launch();
	try {
		await ({ me, phone, ranks }[part])(b);
	} catch (e) {
		bad++;
		console.log('FAIL ', e.stack);
	}
	if (!keep) console.log(P.wp('profile-seed.php', { QC_DO: 'clean' }).trim());
	console.log(`${part} ${size}: ${bad ? bad + ' FAILED' : 'all pass'}`);
	b.process().kill('SIGKILL');
	process.exit(bad ? 1 : 0);
})();
