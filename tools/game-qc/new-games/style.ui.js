/** Browser part of style.test.js: daily look, runway, robot duel, online duel with two pages; screenshots in out/style-<size>-*.png */
const T = require('./_lib');
const { sleep } = T;
const { ok, wp, load, PID, CLEAN, BASE } = require('./style.test.js');

const DBG = "document.querySelector('[data-stage]').kmprDebug";
const dbg = (p, expr) => p.evaluate(`(() => { const d = ${DBG}; const x = d && d._dbg; return ${expr}; })()`);
const until = (p, expr, ms = 9000) => p.waitForFunction(`(() => { const d = ${DBG}; const x = d && d._dbg; return ${expr}; })()`, { timeout: ms, polling: 100 }).then(() => true, () => false);
/** A real tap in the middle of a button, after bringing it into its own row. */
async function tap(c, sel) {
	const r = await c.page.evaluate((s) => {
		const b = document.querySelector(s);
		if (!b) return null;
		const row = b.closest('[data-row]');
		if (row) { const a = b.getBoundingClientRect(), q = row.getBoundingClientRect(); row.scrollBy({ left: a.left + a.width / 2 - q.left - q.width / 2, behavior: 'instant' }); }
		const a = b.getBoundingClientRect();
		const x = a.left + a.width / 2, y = a.top + a.height / 2;
		const hit = document.elementFromPoint(x, y);
		return { x, y, hit: !!hit && (b.contains(hit) || hit.contains(b)), by: hit ? hit.outerHTML.slice(0, 90) : 'nothing' };
	}, sel);
	if (!r || !r.hit) return ok(false, `${c.name}: can tap ${sel}`, r ? `${Math.round(r.x)},${Math.round(r.y)} is ${r.by}` : 'missing');
	if (c.touch) await c.page.touchscreen.tap(r.x, r.y);
	else await c.page.mouse.click(r.x, r.y);
	await sleep(130);
	return true;
}
/** Page of a QC player, with the private build when QC_DEV is set. */
async function player(browser, size, n, { q = '', nick = `QC ${n}`, mem = {} } = {}) {
	const ctx = await browser.createBrowserContext();
	const page = await ctx.newPage();
	const [name, w, h, touch] = size;
	const errors = [];
	const net = [];
	page.on('pageerror', (e) => errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' ')));
	page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && errors.push(m.text()));
	page.on('response', async (r) => /\/rooms\//.test(r.url()) && net.push(await r.text().catch(() => '')));
	await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
	await page.evaluateOnNewDocument((id, nk, m) => {
		try {
			if (localStorage.getItem('qc')) return;
			localStorage.setItem('qc', '1');
			localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname: nk, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } }));
			localStorage.setItem('kmpr_style_v1', JSON.stringify(m));
		} catch (e) {}
	}, PID(n), nick, mem);
	if (process.env.QC_DEV) {
		const D = require('../dev-build');
		await D.attach(page, (player.b ||= await D.build('style')));
	}
	await page.goto(`${BASE}/games/style/${q}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
	await page.waitForSelector('[data-act="play"], .st', { timeout: 60000 });
	// before the first production build the page has no <link> for this engine's CSS yet
	if (player.b && !(await page.$('link[href*="/games/style.css"]'))) await page.addStyleTag({ path: `${player.b.dir}/css/games/style.css` });
	await page.waitForNetworkIdle({ idleTime: 400, timeout: 20000 }).catch(() => {});
	await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
	return { ctx, page, errors, net, name, w, h, touch };
}
const unlocked = (p) => p.evaluate(() => { const g = JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games.style || {}; return Object.values(g.ach || g.a || g.achievements || {}).length ? Object.keys(g.ach || g.a || g.achievements).concat(Object.values(g.ach || g.a || g.achievements)).join() : JSON.stringify(g); });
const fits = async (c, label) => {
	const l = await T.layout(c, '.st');
	// rows scroll sideways on purpose: only buttons outside of them must be inside the stage
	const real = l.filter((x) => !/^btn outside/.test(x));
	const out = await c.page.evaluate(() => { const s = document.querySelector('[data-stage]').getBoundingClientRect(); return [...document.querySelectorAll('.st button')].filter((b) => !b.closest('[data-row], .st-list, .st-side')).filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.right > s.right + 1 || r.left < s.left - 1 || r.bottom > s.bottom + 1 || r.top < s.top - 1); }).map((b) => b.textContent.trim().slice(0, 20)); });
	const side = await c.page.evaluate(() => { const e = document.querySelector('.st-side'); return e ? e.scrollHeight - e.clientHeight : 0; });
	ok(!real.length && !out.length && side < 2, `${c.name}: ${label} fits`, [...real, ...out, side > 1 ? `panel scrolls ${side}px` : ''].filter(Boolean).join(' | '));
};
/** «تمام شد» → the catwalk, left with its own button. */
const finishWalk = async (c) => {
	await tap(c, '[data-do="done"]');
	if (await until(c.page, "x.scr.startsWith('walk:')", 1500)) {
		await sleep(250);
		await tap(c, '[data-do="skip"]');
	}
};
/** The figure must stay visible while clothes are chosen. */
const figureSeen = async (c) => {
	const r = await c.page.evaluate(() => { const f = document.querySelector('.st-figbox svg').getBoundingClientRect(), t = document.querySelector('.st-tray').getBoundingClientRect(); return { h: f.height, clear: f.bottom <= t.top + 1 || f.right <= t.left + 1 || t.right <= f.left + 1, on: f.top >= -1 && f.bottom <= innerHeight + 1 }; });
	ok(r.h > 220 && r.clear && r.on, `${c.name}: the whole figure is visible beside the tray`, `${Math.round(r.h)}px`);
};
const dress = async (c) => {
	// a coat, then a long garment, then a skirt: rules of what goes over what
	await tap(c, '[data-do="tab"][data-s="O"]');
	await tap(c, '[data-do="wear"][data-k="1"]');
	await tap(c, '[data-do="tab"][data-s="D"]');
	await tap(c, '[data-do="wear"][data-k="3"]');
	await tap(c, '[data-do="col"][data-k="8"]');
	await tap(c, '[data-do="tab"][data-s="B"]');
	await tap(c, '[data-do="wear"][data-k="4"]');
	await tap(c, '[data-do="pat"][data-k="2"]');
	await tap(c, '[data-do="tab"][data-s="A"]');
	for (const k of [0, 2, 5, 7]) await tap(c, `[data-do="wear"][data-k="${k}"]`);
	return dbg(c.page, 'JSON.parse(JSON.stringify(x.E.look))');
};

async function daily(browser, size, R) {
	const c = await player(browser, size, 11, { mem: { days: [R.dayOf(Date.now()) - 2, R.dayOf(Date.now()) - 1], votes: 19 } });
	await T.play(c);
	await sleep(500);
	await fits(c, 'home');
	await T.shot(c, 'style', '1home');
	await tap(c, '[data-do="solo"]');
	await figureSeen(c);
	await fits(c, 'studio');
	await T.shot(c, 'style', '2studio');
	const l = await dress(c);
	ok(R.parse(R.encode(l)) && l.B && l.B.i === 4 && l.B.p === 2 && !l.D && l.A.length <= 3, `${c.name}: clothes follow the wardrobe rules`, R.encode(l));
	const before = await dbg(c.page, 'x.E.hist.length');
	await tap(c, '[data-do="undo"]');
	ok((await dbg(c.page, 'x.E.hist.length')) === before - 1, `${c.name}: undo`);
	for (const s of ['T', 'H', 'S', 'G', 'F']) {
		await tap(c, `[data-do="tab"][data-s="${s}"]`);
		await fits(c, `tray ${s}`);
		await T.shot(c, 'style', `2tray-${s}`);
	}
	await tap(c, '[data-do="skin"][data-k="4"]');
	await tap(c, '[data-do="hair"][data-k="3"]');
	await tap(c, '[data-do="magic"]');
	const m = await dbg(c.page, '({ s: x.E.look.skin, h: x.E.look.hair })');
	ok(m.s === 4 && m.h === 3, `${c.name}: a suggestion keeps face and hair`);
	const best = R.suggest(R.themeOf(R.dayOf(Date.now())), 3000, { skin: 4, hair: 3, hc: 1 });
	await c.page.evaluate((b) => Object.assign(document.querySelector('[data-stage]').kmprDebug._dbg.E.look, b), best);
	await tap(c, '[data-do="done"]');
	ok(await until(c.page, "x.scr === 'walk:solo'", 2000), `${c.name}: catwalk`);
	await sleep(1200);
	const walked = await c.page.evaluate(() => ({ people: document.querySelectorAll('.st-guest').length, frames: [...document.querySelectorAll('.st-doll img')].filter((i) => i.naturalWidth).length }));
	ok(walked.people >= 10 && walked.frames === 4, `${c.name}: audience and walking doll are there`, JSON.stringify(walked));
	if (c.touch) await c.page.touchscreen.tap(c.w / 2, c.h / 3);
	else await c.page.mouse.click(c.w / 2, c.h / 3);
	await sleep(120);
	ok(await c.page.$('.st-fx em'), `${c.name}: a tap cheers`);
	await T.shot(c, 'style', '2walk');
	await fits(c, 'catwalk');
	ok(await until(c.page, "x.scr === 'note'", 7000), `${c.name}: the walk ends in the stylist's note`);
	const shown = await c.page.$eval('.st-score b', (e) => e.textContent);
	ok(shown === String(R.score(best, R.themeOf(R.dayOf(Date.now()))).total).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]), `${c.name}: note with score`, shown);
	await fits(c, 'note');
	await T.shot(c, 'style', '3note');
	// the share picture
	await c.page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); window._b = null; const o = URL.createObjectURL; URL.createObjectURL = (x) => { const r = new FileReader(); r.onload = () => (window._b = r.result); r.readAsDataURL(x); return o(x); }; HTMLAnchorElement.prototype.click = function () {}; });
	await tap(c, '[data-do="photo"]');
	await c.page.waitForFunction('window._b', { timeout: 9000 }).catch(() => {});
	const pic = await c.page.evaluate('window._b');
	ok(pic && pic.length > 40000, `${c.name}: share picture`, pic ? `${Math.round(pic.length / 1365)} KB` : 'none');
	if (pic) require('fs').writeFileSync(`${T.OUT}/style-${c.name}-share.png`, Buffer.from(pic.split(',')[1], 'base64'));
	// runway
	await tap(c, '[data-do="send"]');
	ok(await until(c.page, "x.scr === 'runway' && x.pair"), `${c.name}: look sent, runway open`);
	await sleep(700);
	await fits(c, 'runway');
	const tags = await c.page.evaluate(() => { const p = document.querySelector('[data-stage]').kmprDebug._dbg.pair; return [p.a, p.b].every((x, i) => (document.querySelectorAll('.st-by')[i].textContent === 'ویترین کارکید') === !!x.shop); });
	ok(tags, `${c.name}: shop looks are labelled, players are not`);
	await T.shot(c, 'style', '4runway');
	await tap(c, '[data-do="vote"][data-k="1"]');
	await sleep(500);
	await T.shot(c, 'style', '4voted');
	ok(await until(c.page, 'x.pair'), `${c.name}: next pair after the vote`);
	await tap(c, '[data-do="rw-top"]');
	await sleep(900);
	await fits(c, 'yesterday');
	await T.shot(c, 'style', '5top');
	// real-life helper: a place, the weather, an own piece and a colour → three different outfits with reasons
	await tap(c, '[data-do="home"]');
	ok(await c.page.waitForSelector('[data-rank]:not([hidden])', { timeout: 5000 }).then(() => true, () => false), `${c.name}: own place on the first page`, await c.page.$eval('[data-rank]', (e) => e.textContent));
	await fits(c, 'home with place');
	await T.shot(c, 'style', '6home');
	await tap(c, '[data-do="help"]');
	await fits(c, 'helper');
	await c.page.evaluate(() => document.querySelector('[data-do="h-place"][data-k="5"]').click());
	await c.page.evaluate(() => document.querySelector('[data-do="h-fav"][data-k="15"]').click());
	await c.page.select('[data-own]', 'S3');
	await T.shot(c, 'style', '6help');
	await tap(c, '[data-do="h-go"]');
	await sleep(500);
	await fits(c, 'helper outfits');
	await T.shot(c, 'style', '6sets');
	ok((await c.page.$$('.st-sets .st-cand')).length === 3, `${c.name}: three outfits`);
	await c.page.evaluate(() => document.querySelector('[data-do="h-pick"]').click());
	const why = await c.page.evaluate(() => [document.querySelector('.st-parts').textContent, document.querySelectorAll('.st-why dt').length]);
	ok(/پاشنه‌بلند/.test(why[0]) && /یشمی/.test(why[0]) && why[1] === 4, `${c.name}: the own piece and colour are in it, with reasons`, why[0]);
	await fits(c, 'helper outfit');
	await T.shot(c, 'style', '6look');
	await tap(c, '[data-do="h-edit"]');
	await tap(c, '[data-do="done"]');
	ok(await c.page.$('.st-why'), `${c.name}: changing it comes back to the reasons`);
	await tap(c, '[data-do="h-sets"]');
	await tap(c, '[data-do="help"]');
	await tap(c, '[data-do="home"]');
	await tap(c, '.st-card[data-do="runway"]');
	const a = await unlocked(c.page);
	ok(['first_look', 'sharp', 'three_days', 'runway', 'jury'].every((x) => a.includes(x)), `${c.name}: achievements of the daily look`, a.slice(0, 160));
	// finish: score accepted by the server
	await tap(c, '[data-do="home"]');
	await tap(c, '[data-do="solo"]');
	await finishWalk(c);
	await sleep(300);
	const sent = c.page.waitForResponse((r) => /\/score/.test(r.url()) && r.request().method() === 'POST', { timeout: 9000 }).then((r) => r.json(), () => null);
	await sleep(1500);
	await tap(c, '[data-do="finish"]');
	const r = await sent;
	ok(r && r.ok !== false && !r.code, `${c.name}: score accepted`, JSON.stringify(r).slice(0, 120));
	await sleep(500);
	await T.shot(c, 'style', '6over');
	ok(!c.errors.length, `${c.name}: no console errors`, c.errors.join(' | ').slice(0, 300));
	await c.ctx.close();
}

async function bot(browser, size, R) {
	const c = await player(browser, size, 12);
	await T.play(c);
	await tap(c, '[data-do="duel"]');
	await sleep(500);
	await T.shot(c, 'style', '7menu');
	ok(!!(await c.page.$('[data-st-home]')), `${c.name}: the duel sheet has a way back`);
	await tap(c, '[data-st-home]');
	ok((await dbg(c.page, 'x.scr')) === 'home', `${c.name}: back to the start of the game`);
	await tap(c, '[data-do="duel"]');
	await sleep(300);
	await tap(c, '[data-mx-card="ai"]');
	await sleep(300);
	await tap(c, '[data-mx="ai"]');
	await sleep(700);
	await fits(c, 'theme card');
	await T.shot(c, 'style', '8intro');
	for (let k = 0; k < 3; k++) {
		if (!(await until(c.page, "x.scr.startsWith('studio:') && x.V.phase === 'dress'", 9000))) { ok(false, `${c.name}: studio opens`); break; }
		if (!k) {
			await fits(c, 'duel studio');
			await figureSeen(c);
			await T.shot(c, 'style', '8studio');
			const t0 = await c.page.$eval('[data-clock]', (e) => e.textContent);
			await sleep(1300);
			ok((await c.page.$eval('[data-clock]', (e) => e.textContent)) !== t0, `${c.name}: the clock runs`);
		}
		const best = R.suggest(await dbg(c.page, 'x.V.theme'), 1500);
		await c.page.evaluate((b) => Object.assign(document.querySelector('[data-stage]').kmprDebug._dbg.E.look, b), best);
		await tap(c, '[data-do="done"]');
		await sleep(300);
		if (!k) await T.shot(c, 'style', '8wait');
		if (!(await until(c.page, "x.scr.startsWith('show:')", 9000))) { ok(false, `${c.name}: both looks shown`); break; }
		await sleep(800);
		await fits(c, `duel show ${k + 1}`);
		if (!k) await T.shot(c, 'style', '9show');
		if (await dbg(c.page, 'x.V.over')) break;
		await tap(c, '[data-do="next"]');
	}
	ok(await dbg(c.page, 'x.V.over && x.V.winner === 0'), `${c.name}: robot duel finished and won`);
	await sleep(1500);
	ok((await unlocked(c.page)).includes('first_win'), `${c.name}: first_win unlocked`);
	await T.shot(c, 'style', '9end');
	const sent = c.page.waitForResponse((r) => /\/score/.test(r.url()) && r.request().method() === 'POST', { timeout: 9000 }).then((r) => r.json(), () => null);
	await tap(c, '[data-do="submit"]');
	const r = await sent;
	ok(r && r.ok !== false && !r.code, `${c.name}: duel score accepted`, JSON.stringify(r).slice(0, 120));
	ok(!c.errors.length, `${c.name}: no console errors`, c.errors.join(' | ').slice(0, 300));
	await c.ctx.close();
}

async function online(browser, size, R) {
	const A = await player(browser, size, 13, { nick: 'QC الف', q: '?create=1' });
	const code = await A.page.waitForFunction(() => { const b = document.querySelector('[data-mx="copy"]'); const m = b && b.dataset.url.match(/room=([A-Z0-9]{6})/); return m && m[1]; }, { timeout: 15000 }).then((h) => h.jsonValue(), () => null);
	if (!ok2(code, `${A.name}: room created`)) return A.ctx.close();
	const B = await player(browser, size, 14, { nick: 'QC <i>ب</i>', q: `?room=${code}` });
	if (!(await dbg(B.page, '!!x').catch(() => false))) await T.play(B);
	ok((await until(A.page, "x.V && x.scr.startsWith('studio:')", 15000)) && (await until(B.page, "x.scr.startsWith('studio:')", 15000)), `${A.name}: both in the studio`);
	ok((await dbg(A.page, 'x.V.theme')) === (await dbg(B.page, 'x.V.theme')), `${A.name}: same theme`);
	let leak = 0;
	for (let k = 0; k < 3; k++) {
		await until(A.page, "x.scr.startsWith('studio:')", 9000);
		await until(B.page, "x.scr.startsWith('studio:')", 9000);
		const t = await dbg(A.page, 'x.V.theme');
		const la = R.suggest(t, 1500), lb = R.suggest(t, 1);
		for (const [p, l] of [[A, la], [B, lb]]) await p.page.evaluate((b) => Object.assign(document.querySelector('[data-stage]').kmprDebug._dbg.E.look, b), l);
		B.net.length = 0;
		await tap(A, '[data-do="done"]');
		await until(A.page, "x.scr.startsWith('wait:')", 6000);
		await until(B.page, 'x.V.ready[1]', 9000);
		if (B.net.some((x) => x.includes(R.encode(la)))) leak++;
		if (!k) await T.shot(A, 'style', 'a-wait');
		await tap(B, '[data-do="done"]');
		const both = (await until(A.page, "x.scr.startsWith('show:')", 9000)) && (await until(B.page, "x.scr.startsWith('show:')", 9000));
		if (!both) { ok(false, `${A.name}: both see the looks`); break; }
		const same = [await dbg(A.page, 'x.V.hist.at(-1).s.join()'), await dbg(B.page, 'x.V.hist.at(-1).s.slice().reverse().join()')];
		ok(same[0] === same[1] && same[0] === `${R.score(la, t).total},${R.score(lb, t).total}`, `${A.name}: round ${k + 1} scores agree`, same[0]);
		await sleep(700);
		if (!k) { await fits(A, 'online show'); await T.shot(A, 'style', 'a-show'); }
		if (await dbg(A.page, 'x.V.over')) break;
		await tap(A, '[data-do="next"]');
		await sleep(300);
		await tap(B, '[data-do="next"]');
	}
	ok(!leak, `${A.name}: the rival's look was not in any answer before both were ready`);
	ok((await dbg(A.page, 'x.V.over && x.V.winner === 0')) && (await dbg(B.page, 'x.V.winner === 1')), `${A.name}: winner agreed`);
	await sleep(2500);
	const a = await unlocked(A.page);
	ok(a.includes('online_win') && a.includes('first_win'), `${A.name}: online_win and first_win unlocked`, a.slice(0, 120));
	ok(await A.page.evaluate(() => document.querySelector('[data-layer]').hidden), `${A.name}: own end screen, not covered`);
	ok(!(await A.page.$('.st i:not([class]):not([style])')) || !(await A.page.evaluate(() => document.querySelector('.st').textContent.includes('undefined'))), `${A.name}: rival's nickname is escaped`, await dbg(A.page, 'x.P[1].name'));
	await T.shot(A, 'style', 'a-end');
	await tap(A, '[data-do="rematch"]');
	await sleep(2500);
	await tap(B, '[data-do="rematch"]');
	ok((await until(A.page, 'x.V.m > 1 && !x.V.over', 9000)) && (await until(B.page, 'x.V.m > 1 && !x.V.over', 9000)), `${A.name}: rematch starts`);
	// the rival closes the page: no hanging
	await B.ctx.close();
	const left = await until(A.page, 'x.V.over', 5000);
	console.log(`     rival closed the page: ${left ? 'ended at once' : 'round goes on until the deadline'}`);
	ok(!A.errors.length && !B.errors.length, `${A.name}: no console errors`, [...A.errors, ...B.errors].join(' | ').slice(0, 300));
	await A.ctx.close();
}
const ok2 = (c, l) => (ok(c, l, c || ''), c);

/** Less common paths: no name yet, yesterday's list with rows, pause and refresh in a robot duel, time runs out, clean exit. */
async function extra(browser, size, R) {
	const day = R.dayOf(Date.now());
	const t = R.themeOf(day - 1);
	wp(`global $wpdb; foreach (${`json_decode('${JSON.stringify([21, 22, 23, 16, 24, 25].map((n, i) => [PID(n), R.encode(R.suggest(t, 20)), 30 - i * 3, `QC ${['نگار', 'سارا', 'یک اسم خیلی خیلی بلند', 'من', 'باران', 'ترانه'][i]}`]), null)}', true)`} as $r) $wpdb->insert(kmpr_st_table(), array('day' => ${day - 1}, 'player_id' => $r[0], 'nick' => $r[3], 'look' => $r[1], 'seen' => 40, 'wins' => $r[2]));`);
	const c = await player(browser, size, 16, { nick: '' });
	await T.play(c);
	await tap(c, '[data-do="solo"]');
	await finishWalk(c);
	await sleep(400);
	await tap(c, '[data-do="send"]');
	const form = await c.page.$('[data-nick] input');
	ok(!!form, `${c.name}: asks for a name before sending`);
	if (form) {
		await fits(c, 'name form');
		await T.shot(c, 'style', '3nick');
		await form.type('QC تست');
		await c.page.keyboard.press('Enter');
		ok(await until(c.page, "x.scr === 'runway' && x.pair"), `${c.name}: sent with the new name`);
	}
	await tap(c, '[data-do="rw-top"]');
	await sleep(3500);
	const rows = await c.page.evaluate(() => [document.querySelectorAll('.st-top10 li').length, document.querySelectorAll('.st-top10 .is-me').length, (document.querySelector('.st-mine') || {}).textContent]);
	ok(rows[0] >= 6 && rows[1] === 1 && /رتبه/.test(rows[2]), `${c.name}: yesterday's list with the own rank`, rows[2]);
	await fits(c, 'yesterday with rows');
	await T.shot(c, 'style', '5rows');
	// robot duel: menu stops the clock, refresh brings the outfit back
	await tap(c, '[data-do="home"]');
	await tap(c, '[data-do="duel"]');
	await tap(c, '[data-mx-card="ai"]');
	await tap(c, '[data-mx="ai"]');
	await until(c.page, "x.scr.startsWith('studio:')");
	await tap(c, '[data-do="tab"][data-s="S"]');
	await tap(c, '[data-do="wear"][data-k="4"]');
	await c.page.evaluate(() => document.querySelector('[data-act="mode"]').click());
	await sleep(400);
	const t0 = await c.page.$eval('[data-clock]', (e) => e.textContent);
	await sleep(2200);
	ok((await c.page.$eval('[data-clock]', (e) => e.textContent)) === t0, `${c.name}: the clock stands still under the menu`);
	await tap(c, '[data-mx="continue"]');
	const look = await dbg(c.page, 'x.E.look.S.i');
	await c.page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
	await c.page.reload({ waitUntil: 'domcontentloaded' });
	if (player.b && !(await c.page.$('link[href*="/games/style.css"]'))) await c.page.addStyleTag({ path: `${player.b.dir}/css/games/style.css` });
	await sleep(1500);
	if (!(await dbg(c.page, '!!x && !!x.V').catch(() => false))) await c.page.evaluate(() => (document.querySelector('[data-act="continue"], [data-act="resume-snap"], [data-act="resume"]') || document.querySelector('[data-act="play"]')).click());
	const back = await until(c.page, "x && x.V && x.scr.startsWith('studio:')", 6000);
	ok(back && (await dbg(c.page, 'x.E.look.S.i')) === look, `${c.name}: refresh keeps the duel and the clothes`);
	if (back) {
		await c.page.evaluate(() => document.querySelector('[data-overlay]:not([hidden]) [data-act="resume"]')?.click());
		const clock = () => c.page.$eval('[data-clock]', (e) => Number(e.textContent.replace(/[۰-۹]/g, (x) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(x))));
		const c0 = await clock(), p0 = Date.now();
		await sleep(8000);
		const run = c0 - (await clock()), real = (Date.now() - p0) / 1000;
		ok(Math.abs(run - real) < 1.6, `${c.name}: the clock keeps real time`, `${run} s in ${real.toFixed(1)} s`);
		// time runs out while the page is open
		let end = false;
		for (let k = 0; k < 4 && !end; k++) end = await until(c.page, "x.scr.startsWith('show:')", 25000); // (one CDP call may last 60 s)
		ok(end && (await dbg(c.page, 'x.V.hist[0].s[0] > 0')), `${c.name}: time up → the unfinished look still counts`, end ? '' : await c.page.evaluate(() => `${document.querySelector('[data-clock]')?.textContent} overlay:${!document.querySelector('[data-overlay]').hidden} layer:${!document.querySelector('[data-layer]').hidden}`));
	}
	await c.page.evaluate(() => document.querySelector('[data-stage]').kmprDebug.destroy());
	ok(await c.page.evaluate(() => !document.querySelector('.st') && !document.querySelector('.st-stage')), `${c.name}: destroy leaves nothing`);
	ok(!c.errors.length, `${c.name}: no console errors`, c.errors.join(' | ').slice(0, 300));
	await c.ctx.close();
}

/** Card and hero pictures: the studio in the middle of a duel, 16:10. */
async function shots(browser, R) {
	const dir = require('path').resolve(__dirname, '../../../themes/kmpr/public/images/arcade/shots');
	const t = R.D.themes.findIndex((x) => x[5] === (process.env.ST_PLACE || 'city'));
	const look = R.parse(process.env.ST_LOOK) || R.suggest(t, 400);
	console.log(R.D.themes[t][0], R.encode(look));
	for (const [file, w, dpr] of [['style-wide', 1060, 1600 / 1060], ['style', 800, 1]]) {
		const c = await player(browser, ['shot', w, Math.round(w / 1.6) + 50, false], 15);
		await c.page.evaluate(() => document.querySelector('[data-act="play"]').click());
		await until(c.page, "x.scr === 'home'");
		await c.page.evaluate(() => document.querySelector('[data-do="duel"]').click());
		await c.page.evaluate(() => document.querySelector('[data-mx-card="ai"]').click());
		await sleep(200);
		await c.page.evaluate(() => document.querySelector('[data-mx="ai"]').click());
		await until(c.page, 'x.V');
		await dbg(c.page, `(x.V.th[0] = x.V.theme = ${t})`);
		await until(c.page, "x.scr.startsWith('studio:')");
		await c.page.evaluate((b) => { Object.assign(document.querySelector('[data-stage]').kmprDebug._dbg.E.look, b); const q = (s) => document.querySelector(s).click(); q('[data-do="tab"][data-s="H"]'); q('.st-items .is-on'); }, look);
		await c.page.setViewport({ width: w, height: c.h, deviceScaleFactor: dpr });
		await sleep(900);
		const b = await c.page.$eval('[data-stage]', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
		const clip = { x: b.x + 1, y: b.y + 1, width: Math.floor(b.width - 2), height: Math.floor(Math.min(b.height - 2, (b.width - 2) / 1.6)) };
		const png = await c.page.screenshot({ clip, encoding: 'base64' });
		const W = file === 'style' ? 800 : 1600;
		const webp = await c.page.evaluate(async (d, W) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const k = document.createElement('canvas'); k.width = W; k.height = W / 1.6; k.getContext('2d').drawImage(i, 0, 0, W, W / 1.6); return k.toDataURL('image/webp', 0.86); }, png, W);
		require('fs').writeFileSync(`${dir}/${file}.webp`, Buffer.from(webp.split(',')[1], 'base64'));
		console.log(file, JSON.stringify(b));
		await c.ctx.close();
	}
}

Object.assign(exports, { player, tap, dbg, until, fits, figureSeen, unlocked });
exports.run = async (args) => {
	const R = await load();
	const names = args.filter((a) => !a.startsWith('--'));
	const parts = [['--daily', daily], ['--bot', bot], ['--online', online], ['--extra', extra]].filter(([f], _, l) => args.includes(f) || (f !== '--extra' && !args.some((a) => l.some((x) => x[0] === a))));
	wp(CLEAN);
	const browser = await T.launch();
	try {
		if (args.includes('--shots')) return await shots(browser, R);
		for (const s of T.SIZES.filter((x) => (names.length ? names.includes(x[0]) : x[0] !== 't768'))) for (const [f, fn] of parts) await fn(browser, s, R).catch((e) => ok(false, `${s[0]} ${f}`, e.stack.slice(0, 300)));
	} finally {
		wp(CLEAN);
		await browser.close().catch(() => browser.process()?.kill('SIGKILL'));
	}
};
