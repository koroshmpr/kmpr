/**
 * «بدلکار»: the scene of the day, the duel against a robot, and an online duel of two real pages.
 *   QC_DEV=cut-scene node badal.day.test.js [p390 d1280 …] [--only=day|bot|online|links]      LOCAL SITE ONLY: it writes scores and rooms
 * The takes are leapt with the working input of the scene (or a bad one), through the same functions a finger uses.
 */
const Q = require('./_lib');
const crypto = require('crypto');
const args = process.argv.slice(2), want = args.filter((a) => !a.startsWith('-')), only = (args.find((a) => a.startsWith('--only=')) || '').slice(7);
if (/kmpr\.ir/.test(Q.BASE)) throw new Error('not on the live site');
const E = Q.engine;
const mode = (page, m, ms = 9000) => page.waitForFunction((m) => m.split('|').includes(document.querySelector('[data-stage]').kmprDebug.s.mode), { timeout: ms, polling: 50 }, m);
/** One take: 'solve' lands with three stars, anything else falls. */
const leap = async (page, good) => {
	await mode(page, 'aim');
	await page.evaluate((good) => {
		const d = document.querySelector('[data-stage]').kmprDebug, g = d.game, t = good ? d.s.sc.solve : { v: [120, -60], keys: [] };
		g.leap(...t.v);
		for (let q = 0, n = 0; n < 4000 && d.s.sim.s.mode !== 'done'; n++) { while (q < t.keys.length && t.keys[q][0] <= d.s.sim.s.n) g.press(t.keys[q++][1]); d.s.sim.step(); }
	}, good);
	await mode(page, 'after');
};
/** _lib puts the same player on every page: this one comes after it. */
const who = (page, nick) => page.evaluateOnNewDocument((id, nickname) => { localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } })); }, crypto.randomUUID(), nick);
(async () => {
	const b = await Q.launch(), R = Q.reporter('badal-day'), ok = (label, cond, extra) => R.ok(cond, label, extra);
	const clean = async (c, n, what) => { const l = (await Q.layout(c)).filter((x) => !/outside/.test(x)); ok(`${n}: layout, ${what}`, !l.length, l.join(' · ')); };
	const day = async (size) => {
		const c = await Q.open(b, 'cut-scene', size), { page } = c, n = size[0], shot = (l) => Q.shot(c, 'badal', l);
		await who(page, 'آزمون');
		await page.evaluate(() => localStorage.removeItem('kmpr_cut-scene_day'));
		await page.reload({ waitUntil: 'load' });
		await Q.play(c);
		await E(page, 'd.game.menu(), 1'); // the first visit starts with a film
		await clean(c, n, 'menu');
		await shot('d1-menu');
		await Q.tapSel(c, '[data-do="day"]');
		await page.waitForFunction(() => document.querySelector('.bd__top') || /هنوز کسی/.test(document.querySelector('.bd__none')?.textContent || ''), { timeout: 9000 });
		await clean(c, n, 'day');
		await shot('d2-day');
		await Q.tapSel(c, '[data-do="go"]');
		await Q.sleep(1200);
		await shot('d3-board');
		await leap(page, false);
		await Q.sleep(500);
		await shot('d4-fell');
		ok(`${n}: a fall counts a little`, (await E(page, 'd.s.pts')) >= 0 && (await E(page, 'd.s.stock')) === 4);
		await Q.tapSel(c, '[data-go="again"]');
		await leap(page, true);
		await Q.sleep(900);
		await shot('d5-landed');
		const pts = await E(page, 'd.s.pts');
		await page.waitForFunction(() => { const D = document.querySelector('[data-stage]').kmprDebug.game.day.data; return D && D.tries === 2; }, { timeout: 9000 });
		const D = await E(page, 'd.game.day.data');
		ok(`${n}: the server counts the same points`, D.best === pts && D.stars === 3, `${D.best} ${pts}`);
		ok(`${n}: nobody's take travels while one has takes left`, D.top.every((r) => !r.take));
		for (let i = 0; i < 3; i++) { await Q.tapSel(c, '[data-go="again"]'); await leap(page, i === 1); }
		ok(`${n}: five takes, then no more`, !(await page.$('[data-go="again"]')));
		await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.game.day.data.tries === 5, { timeout: 9000 });
		const table = page.waitForResponse((r) => /badal\/day$/.test(r.url()), { timeout: 9000 }); // under load the server takes over a second: the next step needs this fetch to be over
		await Q.tapSel(c, '[data-go="day"]');
		await table;
		await Q.sleep(500);
		await clean(c, n, 'table');
		await shot('d6-table');
		ok(`${n}: my name in the table`, await page.$eval('.bd__top .is-me', (e) => e.textContent.includes('آزمون')).catch(() => false));
		// The newest table arrives while the finger is on the button: the press must still count.
		await page.evaluate(() => { const f = window.fetch; window.fetch = async (...x) => { const r = await f(...x); if (/badal\/day/.test(x[0])) { await new Promise((q) => { window.letGo = q; }); window.fetch = f; } return r; }; document.querySelector('[data-stage]').kmprDebug.game.day.page(); });
		await page.waitForFunction(() => window.letGo, { timeout: 9000 });
		const at = await page.$eval('[data-do="watch"]', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
		await page.mouse.move(...at);
		await page.mouse.down();
		await page.evaluate(() => window.letGo());
		await Q.sleep(250);
		await page.mouse.up();
		ok(`${n}: a press counts while the table is renewed`, await mode(page, 'show', 1500).then(() => true, () => false));
		if ((await E(page, 'd.s.mode')) !== 'show') await Q.tapSel(c, '[data-do="watch"]');
		await mode(page, 'show');
		await Q.sleep(1500);
		await shot('d7-watch');
		ok(`${n}: the best takes play together`, (await E(page, 'd.s.cast.length')) >= 1);
		await page.waitForFunction(() => document.querySelector('.bd__top'), { timeout: 25000 });
		ok(`${n}: and back to the table`, true);
		const bad = await page.evaluate(async (id) => { const p = (x) => fetch('/wp-json/kmpr/v1/games/badal/take', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ player_id: id, ...x }) }).then((r) => r.json()); return [await p({ day: 1, k: 0, v: [1, 1], keys: [] }), await p({ day: document.querySelector('[data-stage]').kmprDebug.game.day.data.day, k: 5, v: [1, 1], keys: [] }), await p({ day: document.querySelector('[data-stage]').kmprDebug.game.day.data.day, k: 0, v: ['x'], keys: [] })].map((r) => r.code || r.counted); }, await page.evaluate(() => JSON.parse(localStorage.kmpr_arcade_v1).id));
		ok(`${n}: another day, a sixth take and nonsense are refused`, bad[0] === 'day' && bad[1] === false && bad[2] === 'take', JSON.stringify(bad));
		ok(`${n}: no errors`, !c.errors.length, c.errors.join(' | '));
		await page.close();
	};
	const bot = async (size) => {
		const c = await Q.open(b, 'cut-scene', size), { page } = c, n = size[0], shot = (l) => Q.shot(c, 'badal', l);
		await Q.play(c);
		await E(page, 'd.game.menu(), 1');
		await Q.tapSel(c, '[data-do="duel"]');
		await Q.sleep(400);
		await clean(c, n, 'duel sheet');
		await shot('v1-sheet');
		ok(`${n}: a way back to the films`, !!(await page.$('[data-bd-home]')));
		await Q.tapSel(c, '[data-bd-home]');
		await Q.sleep(200);
		ok(`${n}: back at the films, the shell knows no match`, (await page.$$('.bd__film')).length === 22);
		await Q.tapSel(c, '[data-do="duel"]');
		await Q.sleep(300);
		await Q.tapSel(c, '[data-mx-card="ai"]');
		await Q.sleep(300);
		await shot('v1-level');
		await Q.tapSel(c, '[data-mx="ai"]');
		for (let r = 0; r < 3; r++) {
			await page.waitForFunction((r) => { const v = document.querySelector('[data-stage]').kmprDebug.game.versus.V; return v && (v.over || (v.phase === 'shoot' && v.round === r)); }, { timeout: 30000 }, r);
			if (await E(page, 'd.game.versus.V.over')) break;
			if (!r) { await Q.sleep(700); await shot('v2-board'); }
			await mode(page, 'aim');
			if (!r) { await Q.sleep(700); await clean(c, n, 'duel'); await shot('v3-aim'); }
			await leap(page, true);
			if (!r) { await Q.sleep(500); await shot('v4-after'); }
			await Q.tapSel(c, '[data-go="enough"]');
			if (!r) { await Q.sleep(400); await shot('v5-wait'); }
			await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.game.versus.V.phase === 'show', { timeout: 40000 });
			await Q.sleep(1500);
			if (!r) await shot('v6-both');
			await page.waitForSelector('.bd__res', { timeout: 30000 });
			await Q.sleep(300);
			if (!r) { await clean(c, n, 'result'); await shot('v7-result'); await Q.tapSel(c, '[data-vs="next"]'); }
			else if (!(await E(page, 'd.game.versus.V.over'))) await Q.tapSel(c, '[data-vs="next"]');
		}
		const V = await E(page, 'd.game.versus.V');
		ok(`${n}: the robot duel ends`, V.over && V.hist.length >= 2, `wins ${V.wins} points ${V.hist.map((h) => h.b.map((x) => (x ? x.p : 0)).join(':')).join(' ')}`);
		await shot('v8-end');
		await Q.tapSel(c, '[data-vs="submit"]');
		await page.waitForSelector('[data-act="again"]', { timeout: 6000 });
		await Q.sleep(500);
		await shot('v9-over');
		await Q.tapSel(c, '[data-act="again"]');
		await page.waitForFunction(() => { const v = document.querySelector('[data-stage]').kmprDebug.game.versus.V; return v && v.phase === 'shoot' && v.round === 0; }, { timeout: 6000 });
		ok(`${n}: «again» starts another duel`, true);
		ok(`${n}: no errors`, !c.errors.length, c.errors.join(' | '));
		await page.close();
	};
	const online = async (size) => {
		const n = size[0], one = async (nick) => { const ctx = await b.createBrowserContext(), c = await Q.open(ctx, 'cut-scene', size); await who(c.page, nick); await c.page.reload({ waitUntil: 'load' }); await Q.play(c); await E(c.page, 'd.game.menu(), 1'); return c; };
		const [A, B] = await Promise.all([one('سارا آزمون'), one('علی آزمون')]);
		await Q.tapSel(A, '[data-do="duel"]');
		await Q.sleep(300);
		await A.page.evaluate(() => document.querySelector('[data-stage]').kmprDebug.k.api._matchUI.create());
		const code = await (await A.page.waitForSelector('[data-code]', { timeout: 9000 })).evaluate((e) => e.textContent.trim());
		await B.page.goto(`${B.page.url().split('?')[0]}?room=${code}`, { waitUntil: 'load' });
		const V = (c) => E(c.page, 'd.game.versus.V'), shoot = (c, r) => c.page.waitForFunction((r) => { const v = document.querySelector('[data-stage]')?.kmprDebug?.game.versus.V; return v && v.phase === 'shoot' && v.round === r; }, { timeout: 30000 }, r);
		await Promise.all([shoot(A, 0), shoot(B, 0)]);
		const [a, z] = await Promise.all([V(A), V(B)]);
		ok(`${n}: both get the same scene`, a.scene === z.scene);
		for (let r = 0; r < 2; r++) {
			await Promise.all([shoot(A, r), shoot(B, r)]);
			await Promise.all([leap(A.page, true), leap(B.page, false)]);
			await Q.sleep(300);
			if (!r) {
				await B.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.game.versus.V.n[1] === 1, { timeout: 8000 }).catch(() => {});
				await Q.sleep(300);
				const v = await V(B);
				ok(`${n}: the other sees a landing, not the take`, v.landed[1] === 1 && v.n[1] === 1 && !v.best, JSON.stringify([v.n, v.landed]));
				await Q.shot(B, 'badal', 'o1-shoot');
			}
			await Q.tapSel(A, '[data-go="enough"]');
			for (let i = 0; i < 2; i++) { await Q.tapSel(B, '[data-go="again"]'); await leap(B.page, false); }
			await Promise.all([A, B].map((c) => c.page.waitForFunction(() => { const v = document.querySelector('[data-stage]').kmprDebug.game.versus.V; return v.phase === 'show'; }, { timeout: 15000 })));
			await Q.sleep(1300);
			if (!r) await Q.shot(A, 'badal', 'o2-both');
			await Promise.all([A, B].map((c) => c.page.waitForSelector('.bd__res', { timeout: 30000 })));
			if (!r) { await Q.shot(B, 'badal', 'o3-result'); 
				// The button counts down: a slow press goes over a second and must still count.
				const at = await A.page.$eval('[data-vs="next"]', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
				await A.page.mouse.move(...at);
				await A.page.mouse.down();
				await Q.sleep(1300);
				await A.page.mouse.up();
				ok(`${n}: a slow press on «next» counts`, await A.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.game.versus.V.ready[0], { timeout: 3000 }).then(() => true, () => false));
				await Q.tapSel(B, '[data-vs="next"]');
			}
		}
		const end = await V(A), end2 = await V(B);
		ok(`${n}: two scenes won end the duel, for both`, end.over && end.winner === 0 && end2.winner === 1, JSON.stringify([end.wins, end2.wins]));
		await A.page.waitForSelector('[data-mx="rematch"]', { timeout: 9000 });
		await Q.sleep(300);
		await Q.shot(A, 'badal', 'o4-end');
		await B.page.waitForSelector('[data-mx="rematch"]', { timeout: 9000 });
		await Q.tapSel(A, '[data-mx="rematch"]');
		await Q.sleep(1200);
		await Q.tapSel(B, '[data-mx="rematch"]');
		await Promise.all([shoot(A, 0), shoot(B, 0)]);
		ok(`${n}: a rematch has other scenes`, ![end.hist[0].c, end.hist[1].c].includes((await V(A)).scene));
		await B.page.evaluate(() => document.querySelector('[data-stage]').kmprDebug.k.api._matchUI.quit());
		await A.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.game.versus.V.over, { timeout: 15000 });
		await A.page.waitForSelector('[data-mx="quick"], [data-mx="rematch"]', { timeout: 9000 });
		await Q.sleep(300);
		await Q.shot(A, 'badal', 'o5-left');
		ok(`${n}: leaving gives the other one the win`, (await V(A)).winner === 0);
		ok(`${n}: no errors`, !A.errors.length && !B.errors.length, [...A.errors, ...B.errors].join(' | '));
		await A.page.close(); await B.page.close();
	};
	/** «ساخت اتاق» of the hub, a reload in the middle of a duel, and time that runs out. */
	const links = async (size) => {
		const n = size[0], one = async (nick, q) => { const ctx = await b.createBrowserContext(), c = await Q.open(ctx, 'cut-scene', size); await who(c.page, nick); await c.page.goto(`${c.page.url().split('?')[0]}?${q}`, { waitUntil: 'load' }); return c; };
		const A = await one('مینا آزمون', 'create=1'), code = await (await A.page.waitForSelector('[data-code]', { timeout: 12000 })).evaluate((e) => e.textContent.trim());
		ok(`${n}: ?create=1 opens a room`, /^[A-Z0-9]{6}$/.test(code), code);
		const B = await one('رضا آزمون', `room=${code}`), V = (c) => E(c.page, 'd.game.versus.V'), there = (c) => c.page.waitForFunction(() => document.querySelector('[data-stage]')?.kmprDebug?.game.versus.V?.phase === 'shoot', { timeout: 15000 });
		await Promise.all([there(A), there(B)]);
		await leap(B.page, true);
		await Q.sleep(1500);
		await B.page.reload({ waitUntil: 'load' });
		await there(B);
		await mode(B.page, 'aim');
		const v = await V(B);
		ok(`${n}: a reload comes back to the same scene with two takes left`, v.n[0] === 1 && v.mine > 0 && (await E(B.page, 'd.s.stock')) === 2, JSON.stringify([v.n, v.mine]));
		await leap(B.page, false);
		const t0 = Date.now();
		await B.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.game.versus.V.n[0] === 2, { timeout: 8000 }).catch(() => {});
		ok(`${n}: the server took the second take too`, (await V(B)).n[0] === 2, `${Date.now() - t0} ms`);
		ok(`${n}: no errors`, !A.errors.length && !B.errors.length, [...A.errors, ...B.errors].join(' | '));
		await A.page.close(); await B.page.close();
		const C = await Q.open(b, 'cut-scene', size);
		await Q.play(C);
		await E(C.page, 'd.game.menu(), 1');
		await Q.tapSel(C, '[data-do="duel"]');
		await Q.sleep(300);
		await Q.tapSel(C, '[data-mx-card="ai"]');
		await Q.sleep(300);
		await Q.tapSel(C, '[data-mx="ai"]');
		await mode(C.page, 'aim');
		await C.page.evaluate(() => { const v = document.querySelector('[data-stage]').kmprDebug.game.versus, s = v.bot.s; s.until = s.at + 1500; v.V.until = s.until; });
		await C.page.waitForSelector('.bd__res', { timeout: 45000 });
		ok(`${n}: time runs out: the scene goes on without me`, (await V(C)).hist[0].b[0] === null, await C.page.$eval('.bd__res', (e) => e.textContent));
		ok(`${n}: no errors (time)`, !C.errors.length, C.errors.join(' | '));
		await C.page.close();
	};
	for (const size of Q.SIZES.filter((s) => (want.length ? want : ['p390']).includes(s[0]))) for (const [k, f] of Object.entries({ day, bot, online, links })) if (!only || only === k) await f(size).catch((e) => ok(`${size[0]}: ${k} ran to its end`, false, e.message.split('\n')[0]));
	await b.close();
	R.done();
	process.exit();
})();
