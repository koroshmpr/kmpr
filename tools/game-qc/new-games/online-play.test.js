/**
 * Two real players (two browser contexts) play a whole online match and both screens must agree at the end.
 * Run: NODE_PATH=../../korosh-qc/node_modules node online-play.test.js [dice-poker|color-race] [sizeA] [sizeB]
 * (film-duel and naqqash have their own full online tests: film-duel.test.js --online, naqqash.test.js)
 */
const T = require('./_lib');
const { sleep } = T;
const [slug = 'dice-poker', sa = 'p390', sb = 'd1280'] = process.argv.slice(2);
const ID = { a: 'aaaaaaaa-3333-4333-8333-aaaaaaaaaaa3', b: 'bbbbbbbb-4444-4444-8444-bbbbbbbbbbb4' };

(async () => {
	const R = T.reporter(`online-play ${slug}`), b = await T.launch(), all = [];
	const person = async (k, nick, url, size) => {
		const [name, w, h, touch] = T.SIZES.find((s) => s[0] === size), page = await (await b.createBrowserContext()).newPage(), errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
		await page.evaluateOnNewDocument((id, nickname) => localStorage.getItem('kmpr_arcade_v1') || localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } })), ID[k], nick);
		await page.goto(T.BASE + url, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
		await sleep(600);
		const p = { page, errors, name, w, h, touch, nick };
		all.push(p);
		return p;
	};
	const click = (p, sel) => p.page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && !x.disabled); if (e) e.click(); return !!e; }, sel);
	const until = async (p, sel, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await click(p, sel)) return true; await sleep(200); } throw new Error('missing ' + sel); };
	const playing = (p) => p.page.waitForFunction(() => document.querySelector('[data-layer]')?.hidden === true && document.querySelectorAll('.mx-pl').length === 2, { timeout: 15000 }).then(() => true, () => false);
	const result = (p) => p.page.evaluate(() => { const l = document.querySelector('[data-layer]:not([hidden])'); return l ? l.innerText.replace(/\s+/g, ' ').slice(0, 160) : ''; });
	try {
		const url = `/games/${slug}/`, A = await person('a', 'آرش', url, sa);
		await until(A, '[data-act="play"]');
		await until(A, '[data-mx-card="online"]');
		await until(A, '[data-mx="create"]');
		await A.page.waitForSelector('[data-mx="copy"]', { timeout: 15000 });
		const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url), B = await person('b', 'بهار', link.replace(/^https?:\/\/[^/]+/, ''), sb);
		R.ok((await playing(A)) && (await playing(B)), 'invite link starts the match for both');
		const end = Date.now() + 150000;
		if (slug === 'dice-poker') {
			const n = { a: 0, b: 0 };
			let both = 0;
			while (Date.now() < end && !((await result(A)) && (await result(B)))) {
				const can = await Promise.all([A, B].map((p) => p.page.$$eval('[data-act="roll"]', (x) => x.some((e) => e.getClientRects().length && !e.disabled)).catch(() => false)));
				if (can[0] && can[1]) both++;
				for (const [p, k] of [[A, 'a'], [B, 'b']]) if (await click(p, '[data-act="roll"]')) { n[k]++; await sleep(1500); if (await click(p, '[data-act="stand"]')) await sleep(500); }
				await sleep(300);
			}
			R.ok(n.a > 1 && n.b > 1, 'both players rolled', JSON.stringify(n));
			R.ok(true, 'times both could press at once', String(both));
		} else {
			const keys = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
			const run = async (p, o) => { for (let i = 0; Date.now() < end; i++) { const d = await p.page.evaluate(() => { const g = document.querySelector('[data-stage]').kmprDebug?.dbg; return g && g.phase; }); if (d === 'end') return; const k = keys[(i + o) % 4]; await p.page.keyboard.down(k); await sleep(260 + (i % 5) * 130); await p.page.keyboard.up(k); } };
			await Promise.all([run(A, 0), run(B, 2)]);
			await sleep(2500);
			const s = await Promise.all([A, B].map((p) => p.page.evaluate(() => { const g = document.querySelector('[data-stage]').kmprDebug.dbg; return { cells: [...g.cells].join(), cnt: [...g.cnt], seat: g.mySeat }; })));
			R.ok(s[0].seat !== s[1].seat, 'two different seats', `${s[0].seat}/${s[1].seat}`);
			R.ok(s[0].cells === s[1].cells, 'both boards are identical at the end', s.map((x) => x.cnt.join(':')).join(' vs '));
			R.ok(s[0].cnt[0] > 5 && s[0].cnt[1] > 5, 'both players painted', s[0].cnt.join(':'));
		}
		await sleep(1500);
		const [ra, rb] = [await result(A), await result(B)];
		R.ok(!!ra && !!rb, 'both see a result', `${ra} | ${rb}`);
		const won = (t) => /بردی|برنده شدی|برد/.test(t) && !/باخت/.test(t), lost = (t) => /باخت|نشد|برنده شد(?!ی)|برد «|بهار برد|آرش برد/.test(t);
		R.ok(/مساوی/.test(ra + rb) || won(ra) !== won(rb) || lost(ra) !== lost(rb), 'one won and the other lost');
		await Promise.all([T.shot(A, 'oplay', `${slug}-a`), T.shot(B, 'oplay', `${slug}-b`)]);
		// rematch in the same room
		if (await click(A, '[data-mx="rematch"]')) { await sleep(2500); await click(B, '[data-mx="rematch"]'); R.ok((await playing(A)) && (await playing(B)), 'rematch starts for both'); } else R.ok(false, 'rematch button on the result');
		for (const p of all) R.ok(!p.errors.length, `no page errors (${p.nick})`, p.errors.slice(0, 2).join(' | '));
	} catch (e) {
		R.ok(false, 'stopped', e.message);
		for (const p of all) await T.shot(p, 'oplay', `${slug}-stop-${p.name}`).catch(() => {});
	}
	await Promise.all(all.map((p) => p.page.goto('about:blank').catch(() => {})));
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
})();
