/**
 * Mode sheet + online flow with two real players (two browser contexts, two player ids) and the lobby pane.
 * Run: NODE_PATH=../../korosh-qc/node_modules node online-flow.test.js [size] [slugs]   e.g. p390 xo,chess
 */
const T = require('./_lib');
const { sleep } = T;
const [sizeName = 'p390', slugs = 'xo,chess'] = process.argv.slice(2);
const size = T.SIZES.find((s) => s[0] === sizeName);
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
		await T.tapSel(p, sel);
		await sleep(250);
	};
	const text = (p, sel) => p.page.$eval(sel, (e) => e.textContent.trim()).catch(() => '');
	const playing = (p, ms = 9000) => p.page.waitForFunction(() => document.querySelector('[data-layer]')?.hidden === true && document.querySelectorAll('.mx-pl').length === 2, { timeout: ms }).then(() => true, () => false);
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
		for (let k = 0; k < 12 && !(await p.page.$('[data-mx-card="online"]')) || (await p.page.$('[data-mx="leave-room"]')); k++) {
			await p.page.evaluate(() => (document.querySelector('[data-mx="confirm-yes"]') && !document.querySelector('[data-mx-confirm]').hidden ? document.querySelector('[data-mx="confirm-yes"]') : document.querySelector('[data-mx="leave-room"], [data-mx="leave"], [data-mx="back"]'))?.click());
			await sleep(400);
		}
	};
	const leave = async (p) => { await p.page.evaluate(() => { const l = document.querySelector('[data-layer]'); if (l.hidden) document.querySelector('[data-mx="menu"]').click(); }); await sleep(300); await tap(p, '[data-mx="leave-room"]'); await tap(p, '[data-mx="confirm-yes"]'); };

	try {
		for (const slug of slugs.split(',').filter((x) => x !== 'lobby')) {
			const url = `/games/${slug}/`;
			const [A, B] = await Promise.all([person('a', 'آرش', url), person('b', 'بهار', url)]);
			await start(A); await start(B);
			R.ok((await A.page.$$('.mxm-card')).length === 3, `${slug}: three mode cards`);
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
			await tap(A, '[data-mx="leave"]'); await tap(A, '[data-mx-card="online"]'); await tap(A, '[data-mx="create"]');
			R.ok(await has(A, '[data-wait] .mxm-invite'), `${slug}: invite screen`);
			await fits(A, `${slug} invite`); await T.shot(A, 'online', `${slug}-7invite`);
			const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url);
			await B.go(link.replace(/^https?:\/\/[^/]+/, ''));
			R.ok((await playing(A, 12000)) && (await playing(B, 12000)), `${slug}: invite link starts for both`);
			await leave(A); await sleep(1500);
			if (slug === slugs.split(',')[0]) {
				// code typed by hand
				await tap(A, '[data-mx-card="online"]'); await tap(A, '[data-mx="create"]'); await has(A, '[data-wait]');
				const code = await text(A, '[data-code]');
				await B.go(url); await start(B); await tap(B, '[data-mx-card="online"]');
				await B.page.type('[name="code"]', code.toLowerCase()); await tap(B, '[data-mx-joinform] button');
				R.ok((await playing(A)) && (await playing(B)), `${slug}: typed code starts for both`);
				await leave(A); await sleep(900);
				// robot while waiting, then a person arrives
				await tap(A, '[data-mx-card="online"]'); await tap(A, '[data-mx="quick"]'); await tap(A, '[data-mx="robot"]'); await sleep(900);
				R.ok(await has(A, '[data-bg]:not([hidden])'), `${slug}: robot game with «هنوز منتظر حریفیم»`); await T.shot(A, 'online', `${slug}-8robot`);
				await B.go(`${url}?find=1`);
				R.ok((await playing(B, 12000)) && (await A.page.waitForFunction(() => document.querySelector('[data-bg]').hidden && /بهار/.test(document.querySelector('.mx-bar').textContent), { timeout: 12000 }).then(() => true, () => false)), `${slug}: person arrives → robot game switches to the online match (and ?find=1 works)`);
				await sleep(400); await T.shot(A, 'online', `${slug}-9switched`);
				await leave(A); await sleep(600);
				// closing the tab while waiting closes the room; link without a nickname asks for it
				await tap(A, '[data-mx-card="online"]'); await tap(A, '[data-mx="create"]'); await has(A, '[data-wait]');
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
		// lobby pane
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
		R.ok(false, 'stopped', e.message);
		for (const p of all) if (!p.page.isClosed()) await T.shot(p, 'online', `stop-${p.nick === 'آرش' ? 'a' : 'b'}`).catch(() => {});
	}
	// leave the pages properly: a killed browser would leave open rooms for the next run
	await Promise.all(all.map((p) => p.page.isClosed() ? 0 : p.page.goto('about:blank').catch(() => {})));
	await sleep(500);
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
})();
