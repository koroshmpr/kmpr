/** Lobby: order, no forced keyboard, chat for two people, tabs, profile save, secret medals. Run: node lobby.test.js [p360|p390|l844|d1280] [--ck=/abs/cookies.json (signed-in owner)] */
const { launch, BASE, OUT, SIZES, sleep } = require('./_lib');
const fs = require('fs');
const size = SIZES.find((s) => s[0] === (process.argv[2] || 'p390'));
const ck = (process.argv.find((a) => a.startsWith('--ck=')) || '').slice(5);
let bad = 0;
const ok = (v, t, x = '') => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t, v ? '' : x); };
const person = async (b, id, nick, [, w, h, touch]) => {
	const c = await b.createBrowserContext(), p = await c.newPage();
	p.errs = [];
	p.on('pageerror', (e) => p.errs.push(e.message));
	await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
	await p.evaluateOnNewDocument((id, nick) => { if (!localStorage.kmpr_arcade_v1) localStorage.kmpr_arcade_v1 = JSON.stringify({ id, nickname: nick, games: {}, avatar: { style: 'bot', hue: 200 } }); localStorage.kmpr_pwa = JSON.stringify({ snooze: Date.now() }); window.__f = []; addEventListener('focusin', (e) => /INPUT/.test(e.target.tagName) && __f.push(e.target.id || e.target.name)); }, id, nick);
	return p;
};
const click = (p, s) => p.evaluate((s) => document.querySelector(s).click(), s);
(async () => {
	const b = await launch(), run = Date.now().toString(36);
	const A = await person(b, 'aaaaaaaa-9999-4999-8999-0000000000a1', 'QC مینا', size), B = await person(b, 'aaaaaaaa-9999-4999-8999-0000000000b1', 'QC بهرام', size);
	await Promise.all([A.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 }), B.goto(BASE + '/games/#lobby', { waitUntil: 'domcontentloaded', timeout: 90000 })]);
	await sleep(3500);
	for (const p of [A, B]) await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
	await A.evaluate(() => scrollTo(0, 700)); await sleep(300);
	await click(A, `[data-gh-tab="lobby"]`);
	await sleep(110);
	await A.screenshot({ path: `${OUT}/lobby-${size[0]}-mid.png` });
	const mid = await A.evaluate(() => ({ n: [...document.querySelectorAll('[data-pane]')].filter((p) => !p.hidden).length, w: document.documentElement.scrollWidth, iw: innerWidth }));
	ok(mid.n === 2 && mid.w <= mid.iw, 'both tabs move, page not wider', JSON.stringify(mid));
	await sleep(900);
	const s = await A.evaluate(() => { const y = (q) => document.querySelector(q).getBoundingClientRect().top; return { y: scrollY, who: y('.lb-who'), start: y('.lb-start'), chat: y('.lb-chat'), f: __f, code: !!document.querySelector('#lb-code').offsetParent, w: document.documentElement.scrollWidth, iw: innerWidth, n: [...document.querySelectorAll('[data-pane]')].filter((p) => !p.hidden).length, slide: document.documentElement.classList.contains('gc-slide'), style: document.querySelector('#games').style.cssText }; });
	ok(s.y === 0 && s.who < s.start && s.who < size[2] * 0.6, 'players first, at the top', JSON.stringify(s));
	ok(!s.f.length && !s.code, 'no field takes the focus', JSON.stringify(s.f));
	ok(s.n === 1 && !s.slide && !s.style && s.w <= s.iw, 'tidy after the slide');
	await click(A, '[data-lb-code-open]'); await sleep(400);
	ok(await A.evaluate(() => document.activeElement.id === 'lb-code'), 'code field opens on request');
	const say = async (p, t) => { await p.evaluate((t) => { const f = document.querySelector('[data-chat-form]'); f.scrollIntoView({ block: 'center' }); f.text.value = t; f.requestSubmit(); }, t); await sleep(1200); };
	const texts = (p) => p.$$eval('.lb-msg__t', (e) => e.map((x) => x.textContent));
	await say(A, `سلام، کسی حکم بازی می‌کند؟ ${run}`);
	await say(A, `<img src=x onerror=alert(1)> ${run}`);
	ok((await texts(A)).some((t) => t.includes(run)), 'own message on screen', await A.$eval('[data-chat-err]', (e) => e.textContent));
	await sleep(2200);
	await say(A, 'بیا t.me/abc'); ok(/لینک/.test(await A.$eval('[data-chat-err]', (e) => e.textContent)), 'link refused');
	await B.evaluate(() => document.querySelector('[data-chat]').scrollIntoView()); await sleep(5500);
	ok((await texts(B)).some((t) => t.includes(`حکم بازی می‌کند؟ ${run}`)), 'the other one reads it');
	await say(B, `من هستم! بیا دوئل فیلم هم بزنیم ${run}`); await sleep(5000);
	ok((await texts(A)).some((t) => t.includes('من هستم')), 'the answer arrives');
	ok(await A.evaluate(() => !document.querySelector('.lb-chat img') && document.documentElement.scrollWidth <= innerWidth), 'message text is only text');
	await A.screenshot({ path: `${OUT}/lobby-${size[0]}-chat.png` });
	await A.evaluate(() => scrollTo(0, 0)); await sleep(400);
	await A.screenshot({ path: `${OUT}/lobby-${size[0]}-top.png` });
	ok((await A.$$eval('[data-online] .lb-row b', (e) => e.map((x) => x.textContent))).some((t) => /بهرام/.test(t)), 'the other player is in the list');
	// tabs back and forth, fast
	for (const t of ['games', 'lobby', 'games', 'lobby']) { await click(A, `[data-gh-tab="${t}"]`); await sleep(120); }
	await sleep(1200);
	ok(await A.evaluate(() => [...document.querySelectorAll('[data-pane]')].filter((p) => !p.hidden).map((p) => p.id + p.style.cssText).join() === 'lobby'), 'quick taps end on the right tab', await A.evaluate(() => [...document.querySelectorAll('[data-pane]')].filter((p) => !p.hidden).map((p) => p.id + p.style.cssText).join()));
	await A.goto(BASE + '/games/me/medals/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await A.waitForSelector('.ab-secret', { timeout: 20000 });
	ok(await A.evaluate(() => /کاسه‌ای زیر نیم‌کاسه/.test(document.querySelector('[data-badges]').textContent) && document.querySelectorAll('.ab-secret').length >= 4 && !/بادیگارد|علیه تو/.test(document.querySelector('[data-badges]').textContent)), 'secret medals hidden but hinted');
	await A.evaluate(() => document.querySelector('.ab-game--secret').scrollIntoView({ block: 'center' })); await sleep(300);
	await A.screenshot({ path: `${OUT}/lobby-${size[0]}-medals.png` });
	const save = async (p, nick, tag) => {
		await click(p, '[data-profile-edit]'); await sleep(500);
		await p.screenshot({ path: `${OUT}/lobby-${size[0]}-${tag}.png` });
		await p.evaluate((n) => { document.querySelector('#arcade-nick').value = n; document.querySelector('[data-hue]:nth-child(4)').click(); document.querySelector('[data-profile-save]').click(); }, nick);
		await sleep(250); const st = [await p.$eval('[data-profile-save]', (e) => e.dataset.state)];
		for (let i = 0; i < 20 && st[1] !== 'done'; i++) { await sleep(150); st[1] = await p.$eval('[data-profile-save]', (e) => e.dataset.state); if (st[1] === 'done') await p.screenshot({ path: `${OUT}/lobby-${size[0]}-${tag}-done.png` }); }
		await sleep(1300);
		ok(st[0] === 'busy' && st[1] === 'done' && await p.evaluate((n) => !document.querySelector('[data-profile-dialog]').open && document.querySelector('[data-profile="name"]').textContent === n, nick), `${tag}: saved with steps`, JSON.stringify(st) + await p.$eval('[data-profile-err]', (e) => e.textContent));
	};
	await save(A, 'QC مینای تازه', 'profile');
	for (const p of [A, B]) ok(!p.errs.length, 'no script errors', p.errs.join('|'));
	if (ck) {
		const O = await person(b, 'aaaaaaaa-9999-4999-8999-0000000000c1', 'QC مدیر', size);
		await O.browserContext().setCookie(...JSON.parse(fs.readFileSync(ck, 'utf8')));
		await O.goto(BASE + '/games/me/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(4000);
		await O.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
		const was = await O.$eval('[data-profile="name"]', (e) => e.textContent);
		await save(O, 'QC اسم مدیر', 'owner');
		await O.reload({ waitUntil: 'domcontentloaded' }); await sleep(4000);
		ok(await O.evaluate(() => document.querySelector('[data-profile="name"]').textContent === 'QC اسم مدیر'), 'owner: the new nickname stays after a reload', await O.$eval('[data-profile="name"]', (e) => e.textContent));
		await O.goto(BASE + '/games/#lobby', { waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(2500);
		await O.evaluate(() => document.querySelector('[data-chat]').scrollIntoView()); // the chat asks only while it is on screen
		await O.waitForFunction((r) => [...document.querySelectorAll('.lb-msg')].some((x) => x.textContent.includes('من هستم') && x.textContent.includes(r)), { timeout: 20000 }, run)
			.catch(async () => ok(false, 'owner sees the messages', (await texts(O)).join(' | ')));
		await O.evaluate((r) => { const m = [...document.querySelectorAll('.lb-msg')].find((x) => x.textContent.includes('من هستم') && x.textContent.includes(r)); m.querySelector('[data-msg]').click(); m.querySelector('[data-do="delete"]').click(); }, run); await sleep(1500);
		ok(!(await texts(O)).some((t) => t.includes('من هستم') && t.includes(run)), 'owner deletes a message');
		await A.evaluate(() => document.querySelector('[data-gh-tab="lobby"]').click()); await sleep(6500);
		await A.evaluate(() => document.querySelector('[data-chat]').scrollIntoView()); await sleep(5000);
		ok(!(await texts(A)).some((t) => t.includes('من هستم') && t.includes(run)), 'and it leaves the other screens');
		console.log('owner name before:', was);
	}
	console.log(size[0], bad ? `${bad} FAILED` : 'all pass');
	b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
