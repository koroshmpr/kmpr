/**
 * Mode sheet + online flow with two real players (two browser contexts, two player ids) and the lobby pane.
 * Run: NODE_PATH=../../korosh-qc/node_modules node online-flow.test.js [size] [slugs]   e.g. p390 xo,chess
 * QC_DEV=<engine> works too, but its request interception swallows the leave call of a closing page (two checks fail).
 * Games whose online match is a table for two to four (TABLES) take their own short road: lobby, start, leave, link.
 */
const T = require('./_lib');
const { sleep } = T;
const [sizeName = 'p390', slugs = 'xo,chess'] = process.argv.slice(2);
const size = T.SIZES.find((s) => s[0] === sizeName);
const TABLES = { mench: { chairs: '.mn-chairs', names: '.mn-chair b', seated: '.mn-chip' } };
const ID = { a: 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaa1', b: 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbb2' };

(async () => {
	const R = T.reporter(`online-flow ${sizeName}`);
	const b = await T.launch();
	const all = [];
	const person = async (key, nick, url, sz = size) => {
		const c = await b.createBrowserContext();
		const page = await c.newPage();
		const errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && errors.push(m.text()));
		page.on('dialog', (d) => d.dismiss().catch(() => {}));
		const [name, w, h, touch] = sz;
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
		await page.evaluateOnNewDocument((id, nickname) => {
			if (!localStorage.getItem('kmpr_arcade_v1')) localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: id[0] === 'a' ? 200 : 20 } }));
		}, ID[key], nick);
		if (process.env.QC_DEV) {
			const D = require('../dev-build');
			await D.attach(page, (person.dev ||= await D.build(process.env.QC_DEV)));
		}
		const ctx = { page, errors, name, w, h, touch, nick };
		all.push(ctx);
		ctx.go = async (u) => {
			await page.goto(T.BASE + u, { waitUntil: 'domcontentloaded', timeout: 120000 });
			await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
			await sleep(500);
			await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
		};
		await ctx.go(url);
		return ctx;
	};
	const has = (p, sel, ms = 9000) => p.page.waitForSelector(sel, { timeout: ms, visible: true }).then(() => true, () => false);
	const tap = async (p, sel) => {
		if (!(await has(p, sel))) throw new Error(`missing ${sel}`);
		// under the bar at the bottom: scroll the sheet like a person does
		await p.page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); const x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (x && x.closest('.game-shell__bar')) e.scrollIntoView({ block: 'center', behavior: 'instant' }); });
		await T.tapSel(p, sel);
		await sleep(250);
	};
	const text = (p, sel) => p.page.$eval(sel, (e) => e.textContent.trim()).catch(() => '');
	const playing = (p, ms = 9000) => p.page.waitForFunction(() => document.querySelector('[data-layer]')?.hidden === true && document.querySelectorAll('.mx-pl').length === 2, { timeout: ms }).then(() => true, () => false);
	// games with a first question (hokm: two or four players?): take the two-player one, the flow below is made for two
	const two = async (p) => {
		if (await p.page.waitForSelector('[data-layer]:not([hidden]) [data-mx-variant="two"], [data-layer]:not([hidden]) [data-mx-card]', { timeout: 9000 }).then(() => p.page.$('[data-mx-variant="two"]'), () => null)) await tap(p, '[data-mx-variant="two"]');
	};
	const layerFits = (p) => p.page.evaluate(() => {
		const l = document.querySelector('[data-layer]');
		const bad = [...l.querySelectorAll('button,a,input,summary')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 41.5 || r.right > innerWidth + 1 || r.left < -1); }).map((e) => `${e.textContent.trim().slice(0, 14)} ${Math.round(e.getBoundingClientRect().height)}`);
		const cut = [...l.querySelectorAll('b,p,h2,h3,button,.mxm-card__go')].filter((e) => getComputedStyle(e).whiteSpace !== 'nowrap' && e.scrollWidth > e.clientWidth + 2 && e.clientWidth).map((e) => 'cut:' + e.textContent.trim().slice(0, 14));
		return [...bad, ...cut, ...(l.scrollWidth > l.clientWidth + 1 ? ['layer x-scroll'] : []), ...(document.documentElement.scrollWidth > innerWidth + 1 ? ['page x-scroll'] : [])];
	});
	const fits = async (p, label) => { const f = await layerFits(p); R.ok(!f.length, `fits: ${label}`, f.join(' | ')); };
	// A finished match may be restored after a reload: then there is no start screen, open the sheet instead.
	const start = async (p) => {
		if (await p.page.$('[data-overlay]:not([hidden]) [data-act="play"]')) await T.tapSel(p, '[data-overlay]:not([hidden]) [data-act="play"]');
		await p.page.waitForSelector('[data-layer]', { timeout: 20000 });
		await sleep(500);
		await p.page.evaluate(() => document.querySelector('[data-layer]').hidden && document.querySelector('[data-mx="menu"]').click());
		await sleep(300);
		// a restored match ends with its own (delayed) result screen
		for (let k = 0; k < 12 && !(await p.page.$('[data-mx-card="online"], [data-mx-variant]')) || (await p.page.$('[data-mx="leave-room"]')); k++) {
			await p.page.evaluate(() => (document.querySelector('[data-mx="confirm-yes"]') && !document.querySelector('[data-mx-confirm]').hidden ? document.querySelector('[data-mx="confirm-yes"]') : document.querySelector('[data-mx="leave-room"], [data-mx="leave"], [data-mx="back"]'))?.click());
			await sleep(400);
		}
	};
	const leave = async (p) => { await p.page.evaluate(() => { const l = document.querySelector('[data-layer]'); if (l.hidden) document.querySelector('[data-mx="menu"]').click(); }); await sleep(300); await tap(p, '[data-mx="leave-room"]'); await tap(p, '[data-mx="confirm-yes"]'); };

	/** Cards, wrong codes, a stranger, a walk-out, an invite link and a dead link at a table for more than two. */
	const tableFlow = async (slug, { chairs, names, seated }) => {
		const url = `/games/${slug}/`;
		const A = await person('a', 'QC آرش', url);
		const B = await person('b', 'QC بهار', url);
		const at = (p, n, ms = 12000) => p.page.waitForFunction((c, s, k) => document.querySelector(c) && [...document.querySelectorAll(s)].filter((e) => /^QC/.test(e.textContent)).length === k, { timeout: ms }, chairs, names, n).then(() => true, () => false);
		const plays = (p, ms = 12000) => p.page.waitForFunction((s) => document.querySelector('[data-layer]')?.hidden === true && document.querySelectorAll(s).length >= 2, { timeout: ms }, seated).then(() => true, () => false);
		const room = (c) => A.page.evaluate((e, x) => fetch(`/wp-json/kmpr/v1/games/${e}/${x}`).then((r) => r.json()), slug, c);
		await start(A); await start(B);
		R.ok((await A.page.$$('.mxm-card')).length === 3, `${slug}: mode cards`);
		await sleep(500); await fits(A, `${slug} step 1`); await T.shot(A, 'online', `${slug}-1`);
		await tap(A, '[data-mx-card="online"]'); await sleep(700);
		await fits(A, `${slug} online step`); await T.shot(A, 'online', `${slug}-3online`);
		await A.page.type('[name="code"]', 'ABC'); await tap(A, '[data-mx-joinform] button');
		R.ok(/۶ حرف/.test(await text(A, '[data-mx-err]')), `${slug}: short code explained`);
		await A.page.$eval('[name="code"]', (e) => (e.value = 'ZZZZZ9')); await tap(A, '[data-mx-joinform] button'); await sleep(900);
		R.ok(/پیدا نشد/.test(await text(A, '[data-mx-err]')), `${slug}: wrong code explained`);
		// a stranger: A opens a public table and leaves it, opens another, B is seated there
		await tap(A, '[data-mx="quick"]');
		R.ok(await at(A, 1), `${slug}: public table, alone`);
		await fits(A, `${slug} lobby alone`); await T.shot(A, 'online', `${slug}-4wait`);
		const c0 = await text(A, '[data-code]');
		await tap(A, '.mxm > [data-mx="cancel"]'); await sleep(900);
		R.ok(await has(A, '[data-mx="quick"]'), `${slug}: leaving the table returns to the three ways`);
		const gone = await room(c0);
		R.ok(gone.ok === false || gone.status === 'closed' || !gone.status, `${slug}: the empty table is closed`, JSON.stringify(gone).slice(0, 90));
		await tap(A, '[data-mx="quick"]'); await at(A, 1);
		await tap(B, '[data-mx-card="online"]'); await tap(B, '[data-mx="quick"]');
		R.ok((await at(A, 2)) && (await at(B, 2)), `${slug}: a stranger sits at the same table`);
		await fits(A, `${slug} lobby two`); await fits(B, `${slug} lobby guest`);
		await tap(A, '[data-tb="start"]');
		R.ok((await plays(A)) && (await plays(B)), `${slug}: the host starts with two`);
		await sleep(500); await T.shot(A, 'online', `${slug}-5play`);
		await leave(B); await sleep(4000);
		R.ok(await plays(A, 3000), `${slug}: a walk-out does not end the match of the other`);
		await leave(A);
		// invite link, then the same link after everybody left
		await tap(A, '[data-mx-card="online"]'); await tap(A, '[data-mx="create"]');
		R.ok((await at(A, 1)) && (await has(A, '.mxm-invite')), `${slug}: invite table`);
		await fits(A, `${slug} invite`); await T.shot(A, 'online', `${slug}-7invite`);
		const link = (await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url)).replace(/^https?:\/\/[^/]+/, '');
		await B.go(link);
		R.ok((await at(A, 2)) && (await at(B, 2)), `${slug}: the link leads to a chair`);
		await tap(B, '.mxm > [data-mx="cancel"]');
		R.ok(await at(A, 1), `${slug}: a guest who leaves frees the chair`);
		await tap(A, '.mxm > [data-mx="cancel"]'); await sleep(900);
		await B.go(link); await sleep(1500);
		R.ok(/بسته شده|پیدا نشد/.test(await text(B, '[data-mx-err]')), `${slug}: dead link explained`, await text(B, '[data-mx-err]'));
		for (const p of [A, B]) { R.ok(!p.errors.length, `${slug}: no page errors (${p.nick})`, p.errors.slice(0, 3).join(' | ')); await p.page.browserContext().close(); }
	};

	try {
		const asked = slugs.split(',');
		for (const slug of asked.filter((x) => TABLES[x])) await tableFlow(slug, TABLES[slug]);
		for (const slug of asked.filter((x) => x !== 'lobby' && !TABLES[x])) {
			const url = `/games/${slug}/`;
			const [A, B] = await Promise.all([person('a', 'آرش', url), person('b', 'بهار', url)]);
			await start(A); await start(B);
			const variants = await A.page.$('[data-mx-variant]');
			if (variants) { await fits(A, `${slug} step 0`); await T.shot(A, 'online', `${slug}-0`); await two(A); await two(B); }
			const cards = (await A.page.$$('.mxm-card')).length;
			R.ok(cards === (variants ? 2 : 3), `${slug}: mode cards`, String(cards));
			await sleep(700);
			await fits(A, `${slug} step 1`); await T.shot(A, 'online', `${slug}-1`);
			await tap(A, '[data-mx-card="ai"]'); await fits(A, `${slug} robot`); await T.shot(A, 'online', `${slug}-2ai`);
			await tap(A, '[data-mx="back"]');
			R.ok(await has(A, '[data-mx-card="online"]'), `${slug}: back to step 1`);
			await tap(A, '[data-mx-card="online"]'); await sleep(900);
			await fits(A, `${slug} online step`); await T.shot(A, 'online', `${slug}-3online`);
			// wrong + short code
			await A.page.type('[name="code"]', 'ABC'); await tap(A, '[data-mx-joinform] button');
			R.ok(/۶ حرف/.test(await text(A, '[data-mx-err]')), `${slug}: short code explained`);
			await A.page.$eval('[name="code"]', (e) => (e.value = 'ZZZZZ9')); await tap(A, '[data-mx-joinform] button'); await sleep(900);
			R.ok(/پیدا نشد/.test(await text(A, '[data-mx-err]')), `${slug}: wrong code explained`); await T.shot(A, 'online', `${slug}-3err`);
			// random: A waits, cancels, waits again, B matches
			await tap(A, '[data-mx="quick"]');
			R.ok(await has(A, '[data-wait]'), `${slug}: waiting screen`);
			await sleep(2300);
			R.ok(/[۲۳۴]/.test(await text(A, '[data-mx-secs]')), `${slug}: seconds run`, await text(A, '[data-mx-secs]'));
			await fits(A, `${slug} waiting`); await T.shot(A, 'online', `${slug}-4wait`);
			const code0 = await text(A, '[data-code]');
			await tap(A, '.mxm > [data-mx="cancel"]'); await sleep(900);
			R.ok(await has(A, '[data-mx="quick"]'), `${slug}: cancel returns to the three ways`);
			const st = await A.page.evaluate((c) => fetch(`/wp-json/kmpr/v1/games/rooms/${c}`).then((r) => r.json()), code0);
			R.ok(st.status === 'closed' || st.ok === false, `${slug}: cancelled room is closed`, st.status);
			await tap(A, '[data-mx="quick"]'); await has(A, '[data-wait]');
			await tap(B, '[data-mx-card="online"]');
			R.ok(await B.page.waitForFunction(() => /۱ نفر/.test(document.querySelector('[data-mx-live-text]')?.textContent), { timeout: 9000 }).then(() => true, () => false), `${slug}: B sees one real waiting player`);
			await tap(B, '[data-mx="quick"]');
			R.ok((await playing(A)) && (await playing(B)), `${slug}: random match starts for both`);
			await sleep(500); await T.shot(A, 'online', `${slug}-5play`);
			// B leaves mid-game → A wins, sees a way on
			await leave(B);
			R.ok(await has(A, '[data-layer]:not([hidden]) [data-mx="quick"]', 14000), `${slug}: rival left → result with «حریف تازه»`);
			await sleep(300); await T.shot(A, 'online', `${slug}-6left`);
			// invite: A creates, B opens the link
			await tap(A, '[data-mx="leave"]'); await two(A); await tap(A, '[data-mx-card="online"]'); await tap(A, '[data-mx="create"]');
			R.ok(await has(A, '[data-wait] .mxm-invite'), `${slug}: invite screen`);
			await fits(A, `${slug} invite`); await T.shot(A, 'online', `${slug}-7invite`);
			const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url);
			await B.go(link.replace(/^https?:\/\/[^/]+/, ''));
			R.ok((await playing(A, 12000)) && (await playing(B, 12000)), `${slug}: invite link starts for both`);
			await leave(A); await sleep(1500);
			if (slug === slugs.split(',')[0]) {
				// code typed by hand
				await two(A); await tap(A, '[data-mx-card="online"]'); await tap(A, '[data-mx="create"]'); await has(A, '[data-wait]');
				const code = await text(A, '[data-code]');
				await B.go(url); await start(B); await two(B); await tap(B, '[data-mx-card="online"]');
				await B.page.type('[name="code"]', code.toLowerCase()); await tap(B, '[data-mx-joinform] button');
				R.ok((await playing(A)) && (await playing(B)), `${slug}: typed code starts for both`);
				await leave(A); await sleep(900);
				// robot while waiting, then a person arrives
				await two(A); await tap(A, '[data-mx-card="online"]'); await tap(A, '[data-mx="quick"]'); await tap(A, '[data-mx="robot"]'); await sleep(900);
				R.ok(await has(A, '[data-bg]:not([hidden])'), `${slug}: robot game with «هنوز منتظر حریفیم»`); await T.shot(A, 'online', `${slug}-8robot`);
				await B.go(`${url}?find=1`);
				R.ok((await playing(B, 12000)) && (await A.page.waitForFunction(() => document.querySelector('[data-bg]').hidden && /بهار/.test(document.querySelector('.mx-bar').textContent), { timeout: 12000 }).then(() => true, () => false)), `${slug}: person arrives → robot game switches to the online match (and ?find=1 works)`);
				await sleep(400); await T.shot(A, 'online', `${slug}-9switched`);
				await leave(A); await sleep(600);
				// closing the tab while waiting closes the room; link without a nickname asks for it
				await two(A); await tap(A, '[data-mx-card="online"]'); await tap(A, '[data-mx="create"]'); await has(A, '[data-wait]');
				const c3 = await text(A, '[data-code]');
				await A.go('/games/'); await sleep(900);
				const s3 = await A.page.evaluate((c) => fetch(`/wp-json/kmpr/v1/games/rooms/${c}`).then((r) => r.json()), c3);
				R.ok(s3.status === 'closed', `${slug}: leaving the page mid-wait closes the room`, s3.status);
				await B.go(`${url}?room=${c3}`); await sleep(1500);
				R.ok(/بسته شده/.test(await text(B, '[data-mx-err]')), `${slug}: dead link explained`, await text(B, '[data-mx-err]'));
				await B.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kmpr_arcade_v1')); s.nickname = ''; localStorage.setItem('kmpr_arcade_v1', JSON.stringify(s)); });
				await B.go(`${url}?room=${c3}`); await sleep(800);
				R.ok((await text(B, '.mxm-title')).includes('دعوت شده') && (await B.page.$eval('[name="code"]', (e) => e.value)) === c3, `${slug}: link without a name asks for it, code kept`); await T.shot(B, 'online', `${slug}-10name`);
			}
			for (const p of [A, B]) { R.ok(!p.errors.length, `${slug}: no page errors (${p.nick})`, p.errors.slice(0, 3).join(' | ')); await p.page.browserContext().close(); }
		}
		// lobby pane (a run of table games only: tested with the others)
		if (asked.every((x) => TABLES[x])) throw 0;
		const L = await person('a', 'آرش', '/games/#lobby');
		await L.page.waitForSelector('.lb', { visible: true }); await sleep(1500);
		const over = await L.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
		R.ok(over <= 1, 'lobby: no sideways scroll', String(over));
		await L.page.screenshot({ path: `${T.OUT}/online-${sizeName}-lobby.png`, fullPage: sizeName !== 'x' });
		const W = await person('b', 'بهار', '/games/xo/?find=1');
		await T.shot(W, 'online', 'find');
		R.ok(await has(W, '[data-wait]'), 'lobby: «حریف پیدا کن» link goes straight to waiting', await text(W, '[data-mx-err]'));
		R.ok(await has(L, '[data-lobby] a.lb-btn', 14000), 'lobby: waiting player is listed with «برو تو»');
		R.ok(await has(L, '[data-lb-wait="xo"]:not([hidden])', 4000), 'lobby: count on the game');
		await L.page.$eval('[data-lobby]', (e) => e.scrollIntoView({ block: 'center' })); await sleep(300);
		await L.page.screenshot({ path: `${T.OUT}/online-${sizeName}-lobby2.png` });
		await T.tapSel(L, '[data-lobby] a.lb-btn');
		await L.page.waitForSelector('[data-game-shell]', { timeout: 20000 });
		R.ok((await playing(W, 14000)) && (await playing(L, 14000)), 'lobby: «برو تو» starts the match');
		R.ok(!L.errors.length && !W.errors.length, 'lobby: no page errors', [...L.errors, ...W.errors].slice(0, 3).join(' | '));
	} catch (e) {
		if (e) R.ok(false, 'stopped', e.message);
		if (e) for (const p of all) if (!p.page.isClosed()) await T.shot(p, 'online', `stop-${p.nick === 'آرش' ? 'a' : 'b'}`).catch(() => {});
	}
	// leave the pages properly: a killed browser would leave open rooms for the next run
	await Promise.all(all.map((p) => p.page.isClosed() ? 0 : p.page.goto('about:blank').catch(() => {})));
	await sleep(500);
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
})();
