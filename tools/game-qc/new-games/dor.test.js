/**
 * QC: «دور» — full games with 4 / 6 / 8 players through the real UI, clock sums, foul / skip / undo / cap / tab hide /
 * restart / change teams / tie-break, layout at every size.
 *   QC_DEV=dor NODE_PATH=tools/korosh-qc/node_modules node tools/game-qc/new-games/dor.test.js [--sizes=p390,d1280] [--out=dir]
 *   node tools/game-qc/new-games/dor.test.js --words     word bank only (duplicates, characters, length, counts)
 */
const fs = require('fs');
const path = require('path');
const ARG = (k) => (process.argv.find((a) => a.startsWith(`--${k}`)) || '').split('=')[1];

/* ---------- word bank ---------- */
function checkWords() {
	const src = fs.readFileSync(path.join(__dirname, '../../../themes/kmpr/javascript/games/engines/dor-words.js'), 'utf8').replace(/export const/g, 'const');
	const TOPICS = new Function(`${src}\nreturn TOPICS;`)();
	const bad = [];
	const seen = new Map();
	let total = 0;
	for (const t of TOPICS) {
		const c = t.levels.map((l) => l.length);
		total += c.reduce((a, b) => a + b);
		console.log(`${t.title}: ${c.join(' + ')} = ${c.reduce((a, b) => a + b)}`);
		if (c.some((n) => n < 28)) bad.push(`${t.id}: a level has fewer than 28 words`);
		for (const w of t.levels.flat()) {
			const k = w.replace(/[\u200c\s،]/g, '').replace(/آ/g, 'ا');
			if (seen.has(k)) bad.push(`duplicate: ${w} (${seen.get(k)}, ${t.id})`);
			seen.set(k, t.id);
			if (!/^[ءآئؤأابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی،\u200c ]+$/.test(w)) bad.push(`character: ${w}`);
			if (w !== w.trim() || / {2}|\u200c[ ،\u200c]| [\u200c،]|\u200c$/.test(w)) bad.push(`spacing: ${w}`);
			if (/[اآدذرزژوأؤء]\u200c/.test(w)) bad.push(`useless half-space: ${w}`);
			if (w.length > (t.id === 'proverb' ? 48 : 25)) bad.push(`too long (${w.length}): ${w}`);
		}
	}
	console.log(`total ${total}; problems: ${bad.length}\n${bad.join('\n')}`);
	return bad.length;
}
if (process.argv.includes('--words')) process.exit(checkWords() ? 1 : 0);

const T = require('./_lib');
const SLUG = 'dor';
const OUT = ARG('out') || T.OUT;
fs.mkdirSync(OUT, { recursive: true });

(async () => {
	const R = T.reporter(SLUG);
	const browser = await T.launch();
	const want = ARG('sizes');
	const PLAYERS = { p360: 8, p390: 4, l844: 6, t768: 6, d1280: 8 };
	for (const size of T.SIZES.filter((s) => !want || want.split(',').includes(s[0]))) {
		const ctx = await T.open(browser, SLUG, size);
		const { page } = ctx;
		const tag = `[${ctx.name}]`;
		const n = PLAYERS[ctx.name];
		const ok = (c, l, x) => R.ok(c, `${tag} ${l}`, x);
		const shot = async (l) => { await T.sleep(450); await page.screenshot({ path: path.join(OUT, `dor-${ctx.name}-${l}.png`) }); await inside(l); };
		const dbg = (x) => T.engine(page, `d.dbg.${x}`);
		const phase = () => dbg('phase');
		/** Foul / skip: wait on the log, not on the 1.3 s in-between screen (a busy machine can miss it). */
		const swap = async (k, key) => {
			const len = await dbg('st.log.length');
			if (key) { await T.sleep(400); await page.keyboard.press(key); } else await tap(`.dr [data-do="${k}"]`);
			await page.waitForFunction((l) => document.querySelector('[data-stage]').kmprDebug.dbg.st.log.length > l, { timeout: 9000, polling: 20 }, len);
		};
		const wait = (p, ms = 9000) => page.waitForFunction((p) => document.querySelector('[data-stage]').kmprDebug.dbg.phase === p, { timeout: ms, polling: 20 }, p);
		const tap = async (s, settle = 380) => { await T.sleep(settle); const b = await page.$eval(s, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await T.tapAt(ctx, ...b); };
		const doit = (a, settle) => tap(`.dr [data-do="${a}"]`, settle);
		/** Everything visible is inside the stage, nothing clipped or overlapping, text readable, targets big enough. */
		const inside = async (label) => {
			const bad = await page.evaluate(() => {
				const out = [];
				const st = document.querySelector('[data-stage]').getBoundingClientRect();
				const main = document.querySelector('.dr-sheet:not([hidden])') || document.querySelector('.dr-main');
				const scrolls = (e) => { for (let p = e; p && p !== main.parentElement; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 1) return true; return false; };
				const name = (e) => (e.className.baseVal ?? e.className) + ':' + e.textContent.trim().slice(0, 18);
				for (const e of main.querySelectorAll('button, p, b, h3, h4, input, .dr-seat, .dr-card, bdi')) {
					const r = e.getBoundingClientRect();
					if (!r.width) continue;
					if (r.left < st.left - 1 || r.right > st.right + 1) out.push('x-out ' + name(e));
					if (!scrolls(e) && (r.top < st.top - 1 || r.bottom > st.bottom + 1)) out.push('y-out ' + name(e));
					if (e.matches('button, input') && (r.height < 43.5 || r.width < 43.5)) out.push(`small ${name(e)} ${r.width | 0}x${r.height | 0}`);
					if (e.scrollWidth > e.clientWidth + 1 && !/inline/.test(getComputedStyle(e).display)) out.push('clip ' + name(e));
					if (parseFloat(getComputedStyle(e).fontSize) < 12.9) out.push('tiny ' + name(e));
				}
				const box = [...main.querySelectorAll('.dr-seat, .dr-btn, .dr-center > *, .dr-topic, .dr-totals, .dr-seg, .dr-row, .dr-card, .dr-bar, .dr-side > .dr-lead, .dr-link')].filter((e) => !e.closest('.dr-scroll')).map((e) => [e, e.getBoundingClientRect()]);
				for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
					const [a, p] = box[i], [b, q] = box[j];
					if (a.contains(b) || b.contains(a)) continue;
					if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) out.push(`overlap ${name(a)} × ${name(b)}`);
				}
				const sp = main.firstElementChild;
				if (sp && sp.matches('.dr-split, .dr-mid') && sp.scrollHeight > sp.clientHeight + 1) out.push(`needs scroll ${sp.scrollHeight}>${sp.clientHeight}`);
				if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page h-scroll');
				return [...new Set(out)].slice(0, 6);
			});
			ok(!bad.length, `layout ${label}`, bad.join(' ; '));
		};
		/** Total of one team, summed by hand from the raw log. */
		const totals = () => T.engine(page, `(() => { const s = d.dbg.st, o = []; for (let t = 0; t < s.n / 2; t++) o.push(s.log.filter((e) => e.p % (s.n / 2) === t && !e.tb).reduce((a, e) => a + e.ms + e.pen, 0)); return o; })()`);
		const toWord = async () => { await wait('pass'); await doit('ready'); await wait('word'); };
		const answer = async (ms = 0) => { await toWord(); await doit('ok', Math.max(400, ms)); await wait('result'); };
		const fastTurns = async (k) => { for (let i = 0; i < k; i++) { await answer(); await doit('next'); } };
		const hide = (v) => page.evaluate((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);

		try {
			await T.play(ctx);
			await wait('setup');
			await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.dbg.topics);
			await tap(`[data-set="n"][data-v="${n}"]`);
			await shot('setup');
			// names (one hostile name)
			await tap('.dr-seat[data-i="0"]');
			const names = ['سارا', 'محمدمهدی', '<b>x</b>', 'علی', 'نرگس', 'کیان', 'مینا', 'فاطمه‌سادات'];
			for (let i = 0; i < n; i++) await page.$eval(`[data-name="${i}"]`, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, names[i]);
			await shot('names');
			await doit('names-ok');
			ok((await page.$$eval('.dr-seat', (e) => e.map((x) => x.textContent))).join() === names.slice(0, n).join(), 'names shown and escaped');
			await doit('opts');
			await tap('[data-set="rounds"][data-v="2"]');
			await shot('opts');
			await doit('all');
			ok((await dbg('cfg.topics.length')) === 1, 'topics: only one');
			await doit('all');
			ok((await dbg('cfg.topics.length')) === (await dbg('topics.length')), 'topics: all');
			await tap('.dr-opts > [data-do="start"]');
			await wait('pass');
			await shot('pass-first');
			ok((await dbg('st.turns.length')) === n * 2 && !(await dbg('clock')), `${n} players, ${n * 2} turns, clock stopped while passing`);

			// turn 1: correct after ~2 s, wall clock compared
			await doit('ready');
			await wait('count');
			ok(!(await dbg('clock')) && !(await page.$('[data-fit]')), 'no word and no clock during 3-2-1');
			await shot('count');
			const t0 = await (await page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug.dbg.phase === 'word' && performance.now(), { polling: 10 })).jsonValue();
			const w1 = await dbg('st.word');
			await shot('word');
			ok((await page.$eval('[data-fit]', (e) => e.textContent)) === w1, 'word on the card');
			await T.sleep(1000);
			const wall = (await page.evaluate(() => (document.querySelector('.dr [data-do="ok"]').click(), performance.now()))) - t0;
			await wait('result');
			const e1 = await dbg('st.log[0]');
			ok(Math.abs(e1.ms - wall) < 250 && e1.k === 'ok', 'clock equals wall time', `${e1.ms} vs ${Math.round(wall)}`);
			await shot('result');
			await wait('pass');
			ok((await dbg('st.t')) === 1, 'next player after the result');
			// undo a mis-tap: same word, same clock, hidden behind «ادامه»
			await doit('undo');
			await wait('hold');
			ok((await dbg('st.word')) === w1 && (await dbg('st.seg')) === e1.ms && (await dbg('st.log.length')) === 0 && !(await page.$('[data-fit]')), 'undo restores word + clock, word hidden');
			await shot('hold');
			await doit('go');
			await wait('word');
			// tab hidden mid-word
			await T.sleep(500);
			await hide(true);
			ok((await phase()) === 'hold' && !(await page.$('[data-fit]')) && !(await dbg('clock')), 'tab hidden: clock stops, word hidden');
			const held = await dbg('st.seg');
			await T.sleep(900);
			await hide(false);
			ok((await dbg('st.seg')) === held && (await phase()) === 'hold', 'no time spent while hidden');
			await doit('go');
			await wait('word');
			// foul, undo the foul, foul again, skip
			await T.sleep(300);
			await swap('foul');
			await shot('gap');
			await wait('word');
			const w2 = await dbg('st.word');
			ok(w2 !== w1 && (await dbg('st.log[0].pen')) === 10000, 'foul: +10 s and a new word');
			await doit('undo');
			await wait('hold');
			ok((await dbg('st.word')) === w1 && (await dbg('st.log.length')) === 0, 'undo of a foul gives the old word back');
			await doit('go');
			await wait('word');
			await swap('foul');
			for (let i = 0; i < 3; i++) {
				await wait('word');
				await swap('skip');
			}
			await wait('word');
			ok(await page.$eval('.dr [data-do="skip"]', (b) => b.disabled), 'skip is off after 3');
			const before = await dbg('st.log.length');
			await doit('skip');
			ok((await dbg('st.log.length')) === before && (await phase()) === 'word', 'a 4th skip does nothing');
			await shot('word-noskip');
			await doit('ok');
			await wait('result');
			const tl = await dbg('st.log');
			ok(tl.map((e) => e.k).join() === 'foul,skip,skip,skip,ok' && new Set(tl.map((e) => e.w)).size === 5, 'turn log: foul + 3 skips + ok, 5 different words');
			const shown = await page.$eval('.dr-big', (e) => e.textContent);
			const sum = tl.reduce((a, e) => a + e.ms + e.pen, 0);
			ok(shown.startsWith((sum / 1000).toLocaleString('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })), 'result shows clock + penalties', `${shown} = ${sum}`);
			await wait('pass');
			await shot('pass');
			// longest text fits + word cap
			await toWord();
			await T.engine(page, `(d.dbg.st.word = 'تا تنور داغ است نان را بچسبان که فردا دیر است', d.pause(), true)`);
			await doit('go');
			await wait('word');
			await shot('word-long');
			await T.engine(page, '(d.dbg.st.seg = 56500, true)');
			await T.sleep(900);
			await shot('word-hot');
			await wait('result');
			ok((await dbg('st.log.slice(-1)[0]')).k === 'cap' && (await dbg('st.log.slice(-1)[0].ms')) === 60000, 'cap at exactly 60 s');
			await shot('cap');
			await wait('pass');
			ok(!(await page.$('.dr [data-do="undo"]')), 'a capped word cannot be undone');
			// pause button, shell mode button, shell exit
			await toWord();
			await doit('pause');
			ok((await phase()) === 'hold', 'pause button');
			await doit('go');
			await wait('word');
			await page.evaluate(() => document.querySelector('[data-act="restart"]').click());
			await T.sleep(200);
			ok((await phase()) === 'hold' && !!(await page.$('.dr-sheet:not([hidden]) [data-do="stay"]')), 'shell restart asks first, clock stopped');
			await shot('leave');
			await doit('stay');
			ok(!(await page.$('.dr-sheet:not([hidden])')) && (await phase()) === 'hold', 'stay keeps the game');
			// reload: resume from the snapshot
			const len = await dbg('st.log.length');
			const snap = await page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); return localStorage.getItem('kmpr_snap_dor'); });
			ok(!!snap && JSON.parse(snap).data.phase === 'hold', 'snapshot saved');
			await T.engine(page, `(d.restore(JSON.parse(localStorage.getItem('kmpr_snap_dor')).data), true)`);
			await T.sleep(200);
			ok((await phase()) === 'hold' && (await dbg('st.log.length')) === len, 'restore puts the same turn back, word hidden');
			await doit('go');
			await wait('word');
			if (!ctx.touch) {
				await swap('foul', 'KeyF');
				await wait('word');
				await swap('skip', 'KeyS');
				await wait('word');
				await T.sleep(400);
				await page.keyboard.press('KeyP');
				ok((await phase()) === 'hold', 'keys F, S, P');
				await T.sleep(400);
				await page.keyboard.press('Space');
				await wait('word');
				await T.sleep(400);
				await page.keyboard.press('Space');
			} else await doit('ok');
			await wait('result');
			await doit('next');
			// the rest of the game
			await fastTurns(n * 2 - 3);
			await wait('final');
			await shot('final');
			// undo works even after the very last word
			await doit('undo');
			await wait('hold');
			await doit('go');
			await wait('word');
			await doit('ok');
			await wait('result');
			await doit('next');
			await wait('final');
			const plays0 = await page.evaluate(() => (JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games.dor || {}).plays || 0);
			await doit('finish');
			await wait('end');
			await T.sleep(700);
			await shot('end');
			const tot = await totals();
			const rank = await dbg('rank');
			ok(rank.every((r) => r.total === tot[r.t]) && rank.every((r, i) => !i || r.total >= rank[i - 1].total), 'totals equal the hand sum, least time first', tot.join(' / '));
			const ui = await page.$$eval('.dr-rk > b', (e) => e.map((x) => x.firstChild.textContent));
			ok(ui.join() === rank.map((r) => (r.total / 1000).toLocaleString('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false })).join(), 'same totals on screen', ui.join(' | '));
			const lg = await dbg('st');
			const lapsOk = Array.from({ length: 4 }, (_, l) => lg.turns.filter((x) => x.l === l)).every((x) => new Set(x.map((y) => y.p % (n / 2))).size === n / 2);
			const cnt = Array.from({ length: n }, (_, p) => lg.log.filter((e) => e.p === p && /ok|cap/.test(e.k)).length);
			ok(lapsOk && cnt.every((c) => c === 2), 'every lap has every team once, every player explained 2 words');
			ok(new Set(lg.log.map((e) => e.w)).size === lg.log.length, 'no word repeated');
			const ach = await page.evaluate(() => JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games.dor);
			ok(['first_round', 'flash'].every((a) => ach.ach.includes(a)) && ach.ach.includes('full_table') === (n === 8), 'achievements after a game', ach.ach.join());
			ok(ach.plays === plays0 + 1 && ach.best === 0, 'one play, no score');
			ok(!(await dbg('timers')) && !(await dbg('clock')), 'no timers on the end screen');

			// again with the same people, forced tie → shared win → tie-break
			await doit('again');
			await wait('pass');
			ok((await dbg('st.first')) === 1 && (await dbg('st.log.length')) === 0 && (await dbg('st.names[0]')) === names[0], '«یک دست دیگر»: same names, next starter, clean log');
			await fastTurns(1);
			await wait('pass');
			await T.engine(page, `(() => { const s = d.dbg.st; s.log.length = 0; for (let t = 0; t < s.turns.length; t++) s.log.push({ k: 'ok', t, p: s.turns[t].p, w: 'آزمون' + t, ms: 7300 + (s.turns[t].p % (s.n / 2) > 1 ? 1000 : 0), pen: 0 }); s.t = s.turns.length - 1; s.log.pop(); s.word = 'x'; return 1; })()`);
			await toWord();
			await T.engine(page, `(d.dbg.st.seg = 0, true)`);
			await doit('ok');
			await wait('result');
			await T.engine(page, `(() => { const s = d.dbg.st, e = s.log[s.log.length - 1]; e.ms = 7300 + (e.p % (s.n / 2) > 1 ? 1000 : 0); return 1; })()`);
			await wait('final');
			await doit('finish');
			await wait('end');
			await T.sleep(700);
			await shot('tie');
			ok((await dbg('rank')).filter((r) => r.rank === 1).length === 2 && !!(await page.$('[data-do="tie"]')), 'equal totals: two winners + tie-break offered');
			await doit('tie');
			await wait('pass');
			await answer(400);
			await doit('next');
			await answer(1500);
			await doit('next');
			await wait('final');
			await doit('finish');
			await wait('end');
			await T.sleep(700);
			await shot('tiebreak');
			const r2 = await dbg('rank');
			ok(r2.filter((r) => r.rank === 1).length === 1 && r2[0].total === r2[1].total && r2[0].tb < r2[1].tb, 'tie-break decides, totals unchanged', r2.map((r) => `${r.total}+${r.tb}`).join(' / '));
			const a2 = await page.evaluate(() => JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games.dor);
			ok(['clean', 'photo_finish'].every((a) => a2.ach.includes(a)) && a2.plays === plays0 + 2, 'clean + photo_finish unlocked, counted as a second play');
			// change teams, then leave in the middle of a word through the shell and come back
			await doit('teams');
			await wait('setup');
			ok((await dbg('st')) === null && (await dbg('cfg.names[0]')) === names[0], '«تغییر تیم‌ها» → setup, names kept');
			await doit('start');
			await toWord();
			await page.evaluate(() => document.querySelector('[data-act="exit"]').click());
			await page.waitForSelector('[data-overlay]:not([hidden]) [data-act="resume"]', { timeout: 5000 });
			ok((await phase()) === 'hold' && !(await dbg('clock')), 'shell exit: clock stopped, word hidden');
			await page.evaluate(() => document.querySelector('[data-overlay] [data-act="resume"]').click());
			await T.sleep(300);
			await tap('.dr [data-do="go"]');
			await wait('word');
			// destroy with a running clock: nothing may fire afterwards
			const left = await page.evaluate(async () => {
				const d = document.querySelector('[data-stage]').kmprDebug;
				const real = window.setTimeout;
				d.destroy();
				let made = 0;
				window.setTimeout = (...a) => (made++, real(...a));
				document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
				document.dispatchEvent(new Event('visibilitychange'));
				await new Promise((r) => real(r, 600));
				window.setTimeout = real;
				return { t: d.dbg.timers, c: d.dbg.clock, dom: !!document.querySelector('.dr') };
			});
			ok(!left.t && !left.c && !left.dom, 'destroy: no timers, no DOM', JSON.stringify(left));
		} catch (e) {
			ok(false, 'flow aborted', `${e.message.split('\n')[0]} | phase ${await phase().catch(() => '?')}`);
			await page.screenshot({ path: path.join(OUT, `dor-${ctx.name}-ABORT.png`) }).catch(() => {});
		}
		ok(!ctx.errors.length, 'no page errors', ctx.errors.slice(0, 3).join(' | '));
		await page.close();
	}
	await browser.close();
	R.done();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
