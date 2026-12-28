/** The shop of «استایل روز» in the browser: a whole day, leaving and coming back, Bibo's box, the album; pictures in out/style-<size>-s*.png
 *  QC_DEV=style node style.shopui.js [size…] */
const T = require('./_lib');
const { sleep } = T;
const { ok, load, launch } = require('./style.test.js');
const { player, tap, dbg, until, fits, figureSeen, unlocked } = require('./style.ui.js');

/** An outfit that opens all three wishes. */
const solve = (P, R, v, face) => {
	const val = (y) => P.verdict(y, v).n * 100 + P.verdict(y, v).s, dup = (y) => JSON.parse(JSON.stringify(y));
	let best = null, top = -1;
	for (let r = 0; r < 20 && top < 375; r++) {
		let a = R.randomLook(Math.random, face, v.theme), b = val(a);
		for (let i = 0; i < 900; i++) {
			const z = R.randomLook(Math.random, face, v.theme), y = dup(a), s = [...R.SLOTS, 'A', 'c', 'c'][i % 10];
			if (s === 'A') y.A = z.A;
			else if (s === 'c') { const t = R.SLOTS[i % 7]; if (!y[t]) continue; y[t].c = Math.floor(Math.random() * 24); }
			else { y[s] = z[s]; if (s === 'D') ['T', 'B', 'O'].forEach((q) => (y[q] = z[q])); }
			if (R.parse(R.encode(y)) && val(y) > b) [a, b] = [y, val(y)];
		}
		if (b > top) [best, top] = [a, b];
	}
	return best;
};

async function shop(browser, size, n, P, R) {
	const c = await player(browser, size, n), S = 'x.shop';
	const shot = (l) => T.shot(c, 'style', l);
	await T.play(c);
	await sleep(700);
	await fits(c, 'home');
	await shot('s1home');
	await tap(c, '[data-do="shop"]');
	await sleep(350);
	ok((await dbg(c.page, 'x.scr')) === 'shop:talk:0', `${c.name}: the first customer comes in`);
	await until(c.page, "document.querySelectorAll('.st-lines p').length === 3", 9000);
	await sleep(350);
	await fits(c, 'talk');
	await shot('s2talk');
	for (let k = 0; k < 3; k++) {
		await tap(c, '[data-do="s-dress"]');
		await sleep(350);
		if (!k) {
			await figureSeen(c);
			await fits(c, 'studio');
			await shot('s3studio');
			// ask for the first closed wish
			const i = await dbg(c.page, `${S}.W.open.indexOf(false)`);
			await tap(c, `[data-do="s-ask"][data-k="${i}"]`);
			await sleep(350);
			ok((await c.page.$eval('[data-live]', (e) => e.textContent)) === (await dbg(c.page, `${S}.W.g.visit.wishes[${i}].a`)), `${c.name}: she answers`);
			await shot('s3asked');
			// clothes by hand until Bibo comes
			for (const [s, w] of [['T', 6], ['S', 3], ['G', 1], ['O', 0], ['H', 1], ['B', 4], ['S', 4]]) {
				if (await c.page.$('.st-offer')) break;
				await tap(c, `[data-do="tab"][data-s="${s}"]`);
				await tap(c, `[data-do="wear"][data-k="${w}"]`);
				if (w === 3) await shot('s3react');
				await sleep(300);
			}
			await sleep(1500);
			ok(!!(await c.page.$('.st-offer')), `${c.name}: Bibo brings a box`);
			await shot('s4bibo');
			const was = await dbg(c.page, 'JSON.stringify(x.E.look)');
			await tap(c, '[data-do="s-take"]');
			await sleep(500);
			ok((await dbg(c.page, 'JSON.stringify(x.E.look)')) !== was && !(await c.page.$('.st-offer')), `${c.name}: what he brought is on`);
			// leave in the middle, refresh, come back
			const code = await dbg(c.page, 'JSON.stringify(x.E.look)');
			await c.page.reload({ waitUntil: 'domcontentloaded' });
			await c.page.waitForSelector('[data-act="play"], .st', { timeout: 30000 });
			await c.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
			await sleep(700);
			if (!(await dbg(c.page, '!!x').catch(() => false))) await T.play(c);
			await sleep(400);
			// the page goes on by itself where it was, or asks on the first page
			if ((await dbg(c.page, 'x.scr')) === 'home') await tap(c, '[data-do="shop"]');
			await sleep(400);
			ok((await dbg(c.page, 'JSON.stringify(x.E && x.E.look)')) === code, `${c.name}: after a refresh she still wears it`);
		} else if (await c.page.$('.st-offer')) await tap(c, '[data-do="s-leave"]');
		// an outfit that opens everything (first two), or nothing at all (third)
		let got = 0;
		if (k < 2) {
			const cur = await dbg(c.page, `JSON.parse(JSON.stringify({ q: ${S}.M.cur.q[${S}.M.cur.k], l: x.E.look }))`);
			const visit = cur.q.s ? P.strangerVisit(cur.q.s) : P.PEOPLE.find((y) => y.id === cur.q.id).visits[cur.q.v];
			const best = solve(P, R, visit, cur.l);
			got = P.verdict(best, visit).n;
			await c.page.evaluate((l) => Object.assign(document.querySelector('[data-stage]').kmprDebug._dbg.E.look, l), best);
		}
		if (k < 2) {
			ok(got === 3, `${c.name}: customer ${k + 1} can have all three`, got);
			// one more touch, so that she sees it
			await tap(c, '[data-do="tab"][data-s="S"]');
			await tap(c, '.st-items .is-on');
			await sleep(300);
			if (!k) await shot('s5happy');
			await sleep(1400);
			if (await c.page.$('.st-offer')) await tap(c, '[data-do="s-leave"]');
			await sleep(300);
		}
		await tap(c, '[data-do="done"]');
		await sleep(400);
		if (!k) await shot('s6curtain');
		await sleep(2500);
		if (!k || k === 2) await shot(`s6show${k}`);
		if (!k) {
			await fits(c, 'curtain');
			await c.page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); window._b = null; const o = URL.createObjectURL; URL.createObjectURL = (x) => { const r = new FileReader(); r.onload = () => (window._b = r.result); r.readAsDataURL(x); return o.call(URL, x); }; });
			await tap(c, '[data-do="s-photo"]');
			await c.page.waitForFunction('window._b', { timeout: 9000 }).catch(() => {});
			const pic = await c.page.evaluate('window._b');
			ok(pic && pic.length > 40000, `${c.name}: before / after picture`);
			if (pic) require('fs').writeFileSync(`${T.OUT}/style-${c.name}-beforeafter.png`, Buffer.from(pic.split(',')[1], 'base64'));
		}
		await tap(c, '[data-do="s-after"]');
		await sleep(1600);
		if (!k || k === 2) { await fits(c, 'message'); await shot(`s7msg${k}`); }
		await tap(c, '[data-do="s-next"]');
		await sleep(400);
		if (k === 1) await shot('s2talk3');
	}
	ok(await until(c.page, "x.scr === 'walk:shop'", 2000), `${c.name}: the best one walks`);
	await tap(c, '[data-do="skip"]');
	await sleep(900);
	await fits(c, 'till');
	await shot('s8end');
	const a = await unlocked(c.page);
	ok(['first_client', 'mind_reader'].every((q) => a.includes(q)), `${c.name}: achievements`, a.slice(0, 120));
	await tap(c, '[data-do="s-people"]');
	await sleep(400);
	await shot('s9people');
	await tap(c, '[data-do="home"]');
	await sleep(500);
	await shot('s9home');
	await tap(c, '[data-do="shop"]');
	await sleep(400);
	const sent = c.page.waitForResponse((r) => /\/score/.test(r.url()) && r.request().method() === 'POST', { timeout: 12000 }).then((r) => r.json(), () => null);
	await tap(c, '[data-do="s-over"]');
	const r = await sent;
	ok(r && r.ok !== false && !r.code, `${c.name}: score of the day accepted`, JSON.stringify(r).slice(0, 120));
	await sleep(700);
	await shot('s9over');
	await T.again(c.page);
	await sleep(500);
	ok(/^(shop:talk:0|home)$/.test(await dbg(c.page, 'x.scr')) && (await dbg(c.page, `${S}.M.days`)) === 1, `${c.name}: the next day starts`, await dbg(c.page, 'x.scr'));
	ok(!c.errors.length, `${c.name}: no console errors`, c.errors.join(' | ').slice(0, 300));
	await c.ctx.close();
}
(async () => {
	const R = await load(), P = await import(require('path').resolve(__dirname, '../../../themes/kmpr/javascript/games/engines/style-people.js'));
	const want = process.argv.slice(2), b = await launch();
	for (const s of T.SIZES.filter((x) => !want.length || want.includes(x[0]))) await shop(b, s, 41 + T.SIZES.indexOf(s), P, R).catch((e) => ok(false, `${s[0]}: ran to the end`, e.message));
	b.process().kill('SIGKILL');
	process.exit(0);
})();
