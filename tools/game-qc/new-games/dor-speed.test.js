/**
 * QC: «دور», speed mode — clocks keep running through hand-overs, bell penalty, burning mid-round, undo, hide, restore,
 * ranking by burn order, no word twice in a game, none again across games while fresh ones are left.
 *   QC_DEV=dor NODE_PATH=tools/korosh-qc/node_modules node tools/game-qc/new-games/dor-speed.test.js [--sizes=p390] [--out=dir]
 */
const fs = require('fs');
const path = require('path');
const T = require('./_lib');
const ARG = (k) => (process.argv.find((a) => a.startsWith(`--${k}`)) || '').split('=')[1];
const OUT = ARG('out') || T.OUT;
fs.mkdirSync(OUT, { recursive: true });

(async () => {
	const R = T.reporter('dor-speed');
	const browser = await T.launch();
	const want = ARG('sizes');
	const PLAYERS = { p360: 8, p390: 4, l844: 6, t768: 6, d1280: 8 };
	const one = async (size) => {
		const ctx = await T.open(browser, 'dor', size);
		const { page } = ctx;
		const n = PLAYERS[ctx.name];
		const ok = (c, l, x) => R.ok(c, `[${ctx.name}] ${l}`, x);
		const dbg = (x) => T.engine(page, `d.dbg.${x}`);
		const phase = () => dbg('phase');
		const set = (js) => T.engine(page, `(() => { const s = d.dbg.st; ${js}; return 1; })()`);
		const wait = (p) => page.waitForFunction((p) => document.querySelector('[data-stage]').kmprDebug.dbg.phase === p, { timeout: 9000, polling: 20 }, p);
		const shot = async (l) => {
			await T.sleep(300);
			const bad = await page.evaluate(() => {
				const out = [];
				const st = document.querySelector('[data-stage]').getBoundingClientRect();
				const m = document.querySelector('.dr-main');
				for (const e of m.querySelectorAll('button, p, b, .dr-seat, .dr-totals')) {
					const r = e.getBoundingClientRect();
					if (!r.width || e.closest('.dr-scroll')) continue;
					if (r.left < st.left - 1 || r.right > st.right + 1 || r.top < st.top - 1 || r.bottom > st.bottom + 1) out.push('out ' + e.textContent.trim().slice(0, 20));
					if (e.matches('button') && r.height < 43.5) out.push('small ' + e.textContent.trim().slice(0, 20));
				}
				const s = m.firstElementChild;
				if (s.matches('.dr-split, .dr-mid') && s.scrollHeight > s.clientHeight + 1) out.push(`needs scroll ${s.scrollHeight}>${s.clientHeight}`);
				if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page h-scroll');
				return out;
			});
			await page.screenshot({ path: path.join(OUT, `dorspeed-${ctx.name}-${l}.png`) });
			ok(!bad.length, `layout ${l}`, bad.join(' ; '));
		};
		const tap = async (s, settle = 400) => {
			await T.sleep(settle);
			const b = await page.$eval(s, (e) => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
			await T.tapAt(ctx, ...b);
		};
		const doit = (a, s) => tap(`.dr [data-do="${a}"]`, s);
		const hide = (v) => page.evaluate((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);
		const half = n / 2;
		try {
			await T.play(ctx);
			await wait('setup');
			await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.dbg.topics);
			await tap(`[data-set="n"][data-v="${n}"]`);
			await tap('[data-set="mode"][data-v="speed"]');
			await shot('setup');
			await doit('opts');
			ok(await page.$eval('[data-set="sr"][data-v="3"]', (e) => e.getAttribute('aria-pressed') === 'true'), 'default 3 rounds');
			ok(await page.$eval(`[data-set="sm"][data-v="${n === 8 ? 4 : 3}"]`, (e) => e.getAttribute('aria-pressed') === 'true'), 'default minutes');
			await shot('opts');
			await tap('.dr-opts > [data-do="start"]');
			await wait('pass');
			const min = n === 8 ? 4 : 3;
			ok((await dbg('st.bank')).every((b) => b === (3 * min * 60000) / half) && (await dbg('st.rl')) === min * 60000, 'bank = playing time / teams');
			await shot('pass');
			await doit('ready');
			await wait('word');
			const w1 = await dbg('st.word');
			await shot('word');
			await T.sleep(700);
			const a = await dbg('st');
			await T.sleep(1000);
			const b = await dbg('st');
			ok(Math.abs(a.rl - b.rl - 1000) < 300 && Math.abs(a.bank[0] - b.bank[0] - (a.rl - b.rl)) < 5 && a.bank[1] === b.bank[1], 'round and own bank run together');
			// right answer: nothing stops
			await doit('ok');
			await wait('spass');
			ok((await dbg('st.p')) === 1 && (await dbg('clock')) && !(await page.$('[data-fit]')), 'right answer: clock runs on, word hidden, phone to the next player');
			const c = await dbg('st');
			await shot('spass');
			await T.sleep(500);
			const e = await dbg('st');
			ok(e.rl < c.rl && e.bank[0] === c.bank[0] && e.bank[1] === c.bank[1], 'hand-over: free for the teams, not for the round');
			await T.sleep(2700);
			ok((await dbg('st.bank[1]')) < c.bank[1], 'after the grace the receiver pays');
			// undo of a mis-tap
			await doit('undo');
			await wait('hold');
			ok((await dbg('st.word')) === w1 && (await dbg('st.p')) === 0 && (await dbg('st.log.length')) === 0, 'undo gives word and player back');
			await shot('hold');
			await doit('go');
			await wait('word');
			await doit('ok');
			await wait('spass');
			await hide(true);
			ok((await phase()) === 'hold' && !(await dbg('clock')), 'hidden tab stops the round');
			await hide(false);
			await doit('go');
			await wait('spass');
			await doit('take');
			await wait('word');
			// penalties hit the bank at once
			const b1 = await dbg('st.bank[1]');
			await doit('foul');
			await T.sleep(150);
			ok(b1 - (await dbg('st.bank[1]')) >= 10000 && (await phase()) === 'word' && (await dbg('st.log')).slice(-1)[0].k === 'foul', 'foul: −10 s and the next word at once');
			await shot('penalty');
			await doit('undo');
			await wait('hold');
			ok((await dbg('st.bank[1]')) > b1 - 3000, 'undo of a foul returns the time');
			await doit('go');
			await wait('word');
			// bell
			await set('s.rl = 1500');
			const b2 = await dbg('st.bank[1]');
			await wait('bell');
			const d2 = b2 - (await dbg('st.bank[1]'));
			ok(d2 > 11000 && d2 < 11800 && !(await dbg('clock')), 'bell: −10 s for the team in turn', d2);
			await shot('bell');
			await doit('onward', 1000);
			await wait('pass');
			ok((await dbg('st.r')) === 1 && (await dbg('st.p')) === 2 && (await dbg('st.rl')) === min * 60000, 'next round, next player, full clock');
			await shot('pass2');
			await doit('ready');
			await wait('word');
			// burn in the middle of the round
			const t0 = 2 % half;
			await set(`s.bank[${t0}] = 900`);
			await wait('burn');
			const rl = await dbg('st.rl');
			await shot('burn');
			ok((await page.$eval('.dr-who', (x) => x.textContent)) === 'تیم شما باخت' && !(await dbg('clock')), 'burn screen, round stopped');
			if (half > 2) {
				const next = 3;
				ok((await page.$eval('.dr-nx', (x) => x.textContent)) === (await dbg(`st.names[${next}]`)), 'names the neighbour');
				// reload on the burn screen
				await T.engine(page, `(d.restore(JSON.parse(JSON.stringify(d.serialize()))), 1)`);
				await T.sleep(100);
				ok((await phase()) === 'burn', 'restore keeps the burn screen');
				await doit('onward', 1000);
				await wait('word');
				ok((await dbg('st.p')) === next && rl - (await dbg('st.rl')) < 900, 'neighbour resumes the same round');
				const seats = [];
				for (let i = 0; i < n; i++) {
					seats.push(await dbg('st.p'));
					await doit('ok');
					await wait('spass');
					await doit('take');
					await wait('word');
				}
				ok(!seats.some((p) => p % half === t0), 'burned team is skipped', seats.join());
				await shot('late');
				// burn the others by a penalty until one is left
				while ((await dbg('st.out.length')) < half - 1) {
					if ((await phase()) === 'spass') await doit('take');
					await wait('word');
					await set(`s.bank[s.p % ${half}] = 6000`);
					await doit('foul');
					await wait('burn');
					if ((await dbg('st.out.length')) < half - 1) await doit('onward', 1000);
				}
			}
			await doit('onward', 1000);
			await wait('end');
			await T.sleep(700);
			await shot('end');
			const st = await dbg('st');
			const rank = await dbg('rank');
			ok(rank[0].out === -1 && rank.slice(1).map((r) => r.t).join() === st.out.slice().reverse().join(), 'ranking: last standing first, first burned last', rank.map((r) => r.t).join());
			const words = st.log.map((x) => x.w).filter(Boolean);
			ok(new Set(words).size === words.length && new Set(st.drawn).size === st.drawn.length, 'no word twice');
			ok(!(await dbg('timers')) && !(await dbg('clock')), 'no timers on the end screen');
			// many games: no word comes back while there are fresh ones
			const rep = await T.engine(page, `(() => { const all = []; for (let g = 0; g < 25; g++) { d.dbg.game(); for (let i = 0; i < 40; i++) all.push(d.dbg.deal()); } return [all.length, new Set(all).size]; })()`);
			ok(rep[0] === rep[1], '25 games of 40 words without a repeat', rep.join(' / '));
			// rounds run out with two teams alive: most time left wins, bell on the last round ends the game
			await set('s.r = s.rounds - 1; s.over = false');
			await T.sleep(200);
			await doit('ready');
			await wait('word');
			await set('s.rl = 300');
			await wait('bell');
			await doit('onward', 1000);
			await wait('end');
			const r3 = await dbg('rank');
			ok(r3.every((x, i) => !i || x.left <= r3[i - 1].left) && r3[r3.length - 1].t === (await dbg('st.p')) % half, 'last bell ends the game, most time left first');
			await shot('end-time');
		} catch (err) {
			ok(false, 'flow aborted', `${err.message.split('\n')[0]} | phase ${await phase().catch(() => '?')}`);
			await page.screenshot({ path: path.join(OUT, `dorspeed-${ctx.name}-ABORT.png`) }).catch(() => {});
		}
		ok(!ctx.errors.length, 'no page errors', ctx.errors.slice(0, 3).join(' | '));
		await page.close();
	};
	for (const size of T.SIZES.filter((s) => !want || want.split(',').includes(s[0]))) await one(size);
	await browser.close();
	R.done();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
