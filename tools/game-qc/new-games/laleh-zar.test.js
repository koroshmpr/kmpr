/**
 * QC of «معماهای خاله ریزبین».
 *   node laleh-zar.test.js                       rules only: thousands of cases, checked by a second reader of the sentences
 *   node laleh-zar.test.js p360,p390,l844,d1280 [--shots]    + the real page at these sizes (QC_DEV=laleh-zar = private build)
 */
const T = require('./_lib');
const { THEME } = require('../dev-build');
const sizes = (process.argv[2] || '').startsWith('p') || /^[ltd]\d/.test(process.argv[2] || '') ? process.argv[2].split(',') : [], shots = process.argv.includes('--shots');

function logic(R) {
	const built = require(THEME + '/node_modules/esbuild').buildSync({ stdin: { contents: `export * from './laleh/cases.js'; export { COATS } from './cine-people.js'; export { CAST, ROLE_KEYS } from './laleh/cast.js';`, resolveDir: THEME + '/javascript/games/engines' }, bundle: true, external: ['./engines/*'], format: 'cjs', write: false, logLevel: 'error' });
	const m = { exports: {} };
	new Function('module', 'exports', built.outputFiles[0].text)(m, m.exports);
	const { makeCase, solve, plan, COATS, PLACES, CAST, ROLES, ROLE_KEYS } = m.exports;
	/* Reads the Persian sentence as the player does, without the engine's own test functions. */
	const num = (x) => +[...x].map((c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).join('');
	const thing = (n, p) => { const c = Object.values(COATS).findIndex((x) => `پالتوی ${x[1]}` === n); if (c >= 0) return p.coatK === Object.keys(COATS)[c]; const o = { 'کلاه لبه‌دار': p.hat === 'brim', 'کلاه کپ': p.hat === 'cap', روسری: p.hat === 'scarf', عینک: !!p.glasses, سبیل: !!p.stache, گل: p.item === 'flower', چتر: p.item === 'umbrella', کیف: p.item === 'bag' }; if (!(n in o)) throw new Error('unknown thing ' + n); return o[n]; };
	const at = (n, p) => { const k = Object.keys(PLACES).find((x) => PLACES[x] === n); if (!k) throw new Error('unknown place ' + n); return p.place === k; };
	const read = (t, g, people) => {
		let x; const p = g[0];
		if ((x = t.match(/^یکی درست، یکی غلط: (.+)، (.+)$/))) return read(x[1], g, people) !== read(x[2], g, people);
		if ((x = t.match(/^همان‌جا یک نفر دیگر هم بود که (.+)$/))) return people.some((o) => o.i !== p.i && o.place === p.place && read(x[1], [o], people));
		if ((x = t.match(/^دست‌کم یکی‌شان (.+)$/))) return g.filter((o) => read(x[1], [o], people)).length > 0;
		if ((x = t.match(/^فقط یکی‌شان (.+)$/))) return g.filter((o) => read(x[1], [o], people)).length === 1;
		if ((x = t.match(/^هیچ‌کدام توی (.+) نبودند$/))) return g.every((o) => !at(x[1], o));
		if ((x = t.match(/^هیچ‌کدام (.+) نداشتند$/))) return g.every((o) => !thing(x[1], o));
		if ((x = t.match(/^هر دو توی (.+) بودند$/))) return g.every((o) => at(x[1], o));
		if ((x = t.match(/^هر دو (.+) داشتند$/))) return g.every((o) => thing(x[1], o));
		if ((x = t.match(/^(بعد|قبل) از ساعت (\S+) دیده شد$/))) return x[1] === 'بعد' ? p.hour > num(x[2]) : p.hour < num(x[2]);
		if ((x = t.match(/^(زودتر|دیرتر) از (.+) دیده شد$/))) { const o = people.find((q) => q.name === x[2]); return x[1] === 'زودتر' ? p.hour < o.hour : p.hour > o.hour; }
		if ((x = t.match(/^یا توی (.+) بود یا (.+)$/))) return at(x[1], p) || at(x[2], p);
		if ((x = t.match(/^یا (.+) یا (.+) داشت$/))) return thing(x[1], p) || thing(x[2], p);
		if ((x = t.match(/^نه توی (.+) بود نه (.+)$/))) return !at(x[1], p) && !at(x[2], p);
		if ((x = t.match(/^نه (.+) داشت نه (.+)$/))) return !thing(x[1], p) && !thing(x[2], p);
		if ((x = t.match(/^توی (.+) (بود|نبود)$/))) return at(x[1], p) === (x[2] === 'بود');
		if ((x = t.match(/^(.+) (داشت|نداشت)$/))) return thing(x[1], p) === (x[2] === 'داشت');
		throw new Error('cannot read: ' + t);
	};
	let bad = 0, none = 0, n = 0, slow = 0, unread = 0, truth = 0, twice = 0, unfair = 0;
	const kinds = {}, why = [];
	for (let lv = 0; lv < 40; lv++) for (let j = 0; j < 200; j++) {
		const t0 = performance.now(), c = makeCase(lv);
		slow = Math.max(slow, performance.now() - t0);
		n++;
		if (!c) { none++; continue; }
		const P = c.people, groups = c.mode === 'duo' ? P.flatMap((a, i) => P.slice(i + 1).map((b) => [a, b])) : P.map((p) => [p]);
		try {
			const lies = c.mode === 'liar' ? c.witnesses.map((_, i) => i) : [-1];
			const looks = (g) => (c.mode !== 'mask' ? [g] : Object.entries({ hat: ['none', 'brim', 'cap', 'scarf'], glasses: [true, false], stache: [true, false], coatK: Object.keys(COATS), item: ['none', 'flower', 'umbrella', 'bag'] }).flatMap(([k, v]) => v.filter((q) => q !== g[0][k]).map((q) => [{ ...g[0], [k]: q }])));
			const fit = groups.flatMap((g) => lies.filter((l) => looks(g).some((z) => c.clues.every((q) => read(q.t, z, P) === (q.w !== l)))).map((l) => g.map((p) => p.i).join() + '/' + l));
			if (fit.length !== 1 || fit[0] !== c.who.join() + '/' + c.liar) { bad++; why.push(`case ${lv + 1} ${c.mode}: ${fit}`); }
			if (solve(c).length !== 1) bad++;
			c.clues.forEach((q) => { kinds[q.kind] = (kinds[q.kind] || 0) + 1; if (groups.some((g) => read(q.t, g, P) !== q.f(g))) unread++; });
			// nobody innocent may look like the culprit: the player has learned «who fits everything is it»
			if (c.mode === 'liar' || c.mode === 'mask') {
				const miss = (p) => c.clues.filter((q) => !read(q.t, [p], P)), own = miss(P[c.who[0]]).length, min = c.mode === 'liar' && lv < 10 ? 2 : 1;
				if (P.some((p) => p.i !== c.who[0] && (new Set(miss(p).map((q) => q.w)).size < min || (lv === 4 && miss(p).length <= own)))) unfair++;
			}
			if (c.mode === 'mask' && c.clues.every((q) => q.f([P[c.who[0]]]))) truth++;
			if (new Set(c.clues.map((q) => q.w + q.q)).size !== c.clues.length || c.witnesses.some((_, w) => !c.clues.some((q) => q.w === w))) twice++;
		} catch (e) { unread++; why.push(e.message); }
	}
	R.ok(!none, `a case is always found (${n} cases, slowest ${Math.round(slow)} ms)`, none ? `${none} missing` : '');
	R.ok(!bad, 'exactly one answer, read from the sentences alone', why.slice(0, 3).join(' | '));
	R.ok(!unread, 'sentences and engine agree', `${unread} differ ${why[0] || ''}`);
	R.ok(!unfair, 'no innocent fits every clue; the first liars and the first changed face are clear', `${unfair} unfair`);
	R.ok(!truth, 'a changed face is always noticed');
	R.ok(!twice, 'every witness knows something, no topic twice');
	R.ok(['is', 'not', 'or', 'nor', 'mix', 'with', 'than', 'any', 'none', 'both', 'one'].every((x) => kinds[x]), 'all kinds of clues appear', JSON.stringify(kinds));
	R.ok(ROLES.every((r) => CAST[r] && ROLE_KEYS.includes(r) && [...CAST[r].say, CAST[r].may, CAST[r].mix].every((l) => l.includes('%'))), 'ten witnesses with figure and voice');
	R.note(`modes: ${Array.from({ length: 20 }, (_, i) => plan(i).mode).join(' ')}`);
}

const D = `const d = document.querySelector('[data-stage]').kmprDebug, s = d.s, k = d.k, G = d.game;`;
async function page(browser, size, R) {
	const c = await T.open(browser, 'laleh-zar', size), p = c.page, tag = `[${c.name}]`, run = (x) => p.evaluate(`{${D} ${x}}`);
	const ach = () => p.evaluate(() => { const a = JSON.parse(localStorage.getItem('kmpr_arcade_v1')); return JSON.stringify(a.games['laleh-zar'] || a); });
	const go = async () => { if (await run('k.open')) { await T.sleep(1900); await T.tapSel(c, '.cn__panel [data-do]'); await T.sleep(250); } };
	try {
		await T.play(c);
		// case 1 by hand: the lesson leads, a tap only picks, the buttons at the photo decide
		const coach = () => p.$eval('.lz__coach', (e) => (e.hidden ? '' : e.textContent)), pickBtn = (x) => `.lz__pick:not([hidden]) [data-act2="${x}"]`;
		R.ok(/بپرس/.test(await coach()), `${tag} lesson 1: ask`);
		await T.sleep(700);
		R.ok(await run('s.time === s.c.time'), `${tag} the first clock waits for the first question`);
		await T.tapSel(c, '[data-ask="0"]'); await T.sleep(200);
		R.ok(await p.$eval('.lz__say', (e) => !e.hidden && e.textContent.length > 12), `${tag} the witness speaks`);
		R.ok(/مقایسه/.test(await coach()) && (await run('document.querySelectorAll(".is-fit").length > 0 && document.querySelectorAll(".is-glow").length === 1')), `${tag} lesson 2: compare, the clue glows on the photos it fits`);
		const n0 = await run('s.c.people.length'), pickIs = (i) => run(`s.sel === ${i} && document.querySelector('[data-face="${i}"]').classList.contains('is-sel') && !document.querySelector('.lz__pick').hidden`);
		let picked = 0;
		for (let i = 0; i < n0; i++) { await T.tapSel(c, `[data-face="${i}"]`); await T.sleep(60); picked += await pickIs(i); }
		R.ok(picked === n0 && (await run('s.out.size === 0 && s.lives === 3')), `${tag} every photo tapped once: only picked, nothing struck out`);
		// strike out everybody, in order: the last one cannot be struck out, and it is offered for arrest
		for (let i = 0; i < n0; i++) { if (!(await pickIs(i))) await T.tapSel(c, `[data-face="${i}"]`); await T.sleep(80); if (await p.$(pickBtn('out'))) await T.tapSel(c, pickBtn('out')); await T.sleep(80); }
		const lastOne = await p.$eval('.lz__pick', (e) => (e.hidden ? '' : e.textContent));
		R.ok((await run(`s.out.size === ${n0 - 1}`)) && /فقط همین مانده/.test(lastOne) && !(await p.$(pickBtn('out'))), `${tag} all but one struck out, the last one can only be arrested`, lastOne);
		// …and back: a struck out photo can be restored
		await T.tapSel(c, '[data-face="0"]'); await T.sleep(100); await T.tapSel(c, pickBtn('back')); await T.sleep(100);
		R.ok(await run(`s.out.size === ${n0 - 2} && s.sel === 0`), `${tag} «برگردان»`);
		for (const i of await run('[...s.out]')) { await T.tapSel(c, `[data-face="${i}"]`); await T.sleep(60); await T.tapSel(c, pickBtn('back')); await T.sleep(60); }
		const wit = await run('s.c.witnesses.length');
		for (let i = 1; i < wit; i++) { await T.tapSel(c, `[data-ask="${i}"]`); await T.sleep(150); }
		R.ok(await run('s.c.clues.every((q) => q.open) && document.querySelectorAll("[data-note]").length === s.c.clues.length'), `${tag} every clue is in the notebook`);
		await run('document.querySelector(".lz__foot").click()'); await T.sleep(120);
		R.ok(/همه سرنخ‌ها/.test(await coach()), `${tag} lesson 3: arrest who fits everything`);
		// stuck: 12 s without a step → a hint in the notebook; the culprit struck out → another one
		await run('s.still = 11.8'); await T.sleep(700);
		R.ok(await run('!document.querySelector(".lz__hint").hidden && /مقایسه/.test(s.hint) && !!s.glow'), `${tag} hint after 12 s`, await run('s.hint'));
		if (shots) await T.shot(c, 'laleh-zar', 'hint');
		const good = await run('s.c.who[0]');
		await T.tapSel(c, `[data-face="${good}"]`); await T.sleep(100); await T.tapSel(c, pickBtn('out'));
		await run('s.still = 11.8'); await T.sleep(700);
		R.ok(await run('/زود خط زده/.test(s.hint)'), `${tag} hint when the right one is struck out`);
		await T.tapSel(c, `[data-face="${good}"]`); await T.sleep(100); await T.tapSel(c, pickBtn('back')); await T.sleep(100);
		await T.tapSel(c, pickBtn('catch')); await T.sleep(300);
		R.ok(await run('G.save().n === 1'), `${tag} left at the newspaper: the next case waits, not the same points again`);
		R.ok(await run('k.open && s.solved === 1 && k.score > 300'), `${tag} arrest from the picked photo (${c.touch ? 'touch' : 'mouse'})`);
		await go();
		R.ok(await run('document.querySelector(".lz__coach").hidden && k.store.get("taught", 0) === 1'), `${tag} lesson never comes again`);
		// a wrong arrest; and the last one left is the wrong one: all photos come back
		const no = await run('s.c.people.find((x) => !s.c.who.includes(x.i)).i'), t0 = await run('s.time');
		await run('s.c.clues.forEach((q, i) => G.answer(i)); s.time = 90');
		await T.tapSel(c, `[data-face="${no}"]`); await T.sleep(100); await T.tapSel(c, pickBtn('catch')); await T.sleep(150);
		const w = await run(`({ lives: s.lives, free: s.wrong.has(${no}), time: s.time })`);
		R.ok(await p.$eval('.cn__tip', (e) => !e.hidden && !!e.querySelector('canvas') && e.textContent.length > 12), `${tag} «خاله ریزبین» says something about it`);
		R.ok(w.lives === 2 && w.free && w.time < 76 && t0 > 0, `${tag} a wrong arrest costs a life and time`, JSON.stringify(w));
		await run(`for (const x of s.c.people) if (s.c.who.includes(x.i)) { document.querySelector('[data-face="' + x.i + '"]').click(); document.querySelector('[data-act2="out"]').click(); }`);
		await run(`for (let g = 0; g < 9 && document.querySelector('[data-act2="catch"]') ; g++) { const r = s.c.people.filter((x) => !s.out.has(x.i)); if (r.length < 2) break; if (s.sel !== r[0].i) document.querySelector('[data-face="' + r[0].i + '"]').click(); document.querySelector('[data-act2="out"]').click(); }`);
		R.ok(await run('s.c.people.length - s.out.size === 1 && /زود خط زده/.test(s.hint)'), `${tag} the last one does not fit: hint at once`);
		await run(`document.querySelector('[data-act2="catch"]').click()`); await T.sleep(150);
		R.ok(await run('s.lives === 1 && s.out.size === s.wrong.size && /برگشتند/.test(s.hint)'), `${tag} no dead end: the photos come back`);
		// all the first ten cases + the later special ones, with the solver's answer, by armed button
		const lay = [];
		if (!size[3]) await p.mouse.move(2, 2); // a photo under the mouse is lifted by 2px
		for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 14, 19]) {
			await run(`s.lives = 3; G.open(${n})`); await T.sleep(150);
			if (await run('k.open')) { if (shots) await T.shot(c, 'laleh-zar', `n${n + 1}-rule`); await run(`document.querySelector('.cn__panel [data-do]').click()`); }
			lay.push(...(await T.layout(c)));
			// nobody's balloon hides the face of another witness or leaves the street sideways
			for (let w = 0; w < (await run('s.c.witnesses.length')); w++) { await run(`G.ask(${w})`); await T.sleep(200); lay.push(...(await p.evaluate((w) => { const b = document.querySelector('.lz__say'), a = b.getBoundingClientRect(), out = [], L = document.querySelector('.lz').getBoundingClientRect(); if (b.hidden) return ['no balloon']; if (a.left < L.left || a.right > L.right || a.top < L.top) out.push('balloon outside'); document.querySelectorAll('.lz__wit').forEach((e, i) => { const r = e.querySelector('canvas').getBoundingClientRect(), f = Math.min(r.height - 4, r.width * 1.6), x = r.left + r.width / 2, y = r.bottom - f * 0.78; if (i !== w && a.left < x + f * 0.12 && a.right > x - f * 0.12 && a.top < y + f * 0.1 && a.bottom > y - f * 0.1) out.push(`balloon hides a face (${Math.round(a.width)}x${Math.round(a.height)})`); }); return out; }, w))); }
			await run('s.c.clues.forEach((q, i) => G.answer(i))');
			await T.sleep(480);
			lay.push(...(await T.layout(c)));
			lay.push(...(await p.evaluate((n) => { const u = document.querySelector('.lz__book ul').getBoundingClientRect(), l = [...document.querySelectorAll('.lz__book li')], cut = l.filter((e) => { const r = e.getBoundingClientRect(), b = e.firstElementChild; return r.top < u.top - 1 || r.bottom > u.bottom + 1 || b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1; }).length, small = l.filter((e) => e.firstElementChild.offsetHeight < 44 || parseFloat(getComputedStyle(e.querySelector('small')).fontSize) < 11.9).length; return [cut && `case ${n + 1}: ${cut} of ${l.length} clues hidden or cut`, small && `${small} small notes`].filter(Boolean); }, n)));
			lay.push(...(await p.evaluate(() => { const out = [], st = document.querySelector('.lz').getBoundingClientRect(); document.querySelectorAll('.lz__say, .lz__who button, .lz__wit').forEach((e) => { const r = e.getBoundingClientRect(); if (r.left < st.left - 1 || r.right > st.right + 1 || r.bottom > st.bottom + 1) out.push('outside ' + e.className); if (e.matches('button') && (r.width < 44 || r.height < 44)) out.push(`small ${Math.round(r.width)}x${Math.round(r.height)}`); }); const cards = [...document.querySelectorAll('.lz__who button')], rows = {}; cards.forEach((e) => { const y = Math.round(e.getBoundingClientRect().top); rows[y] = (rows[y] || 0) + 1; }); if (new Set(Object.values(rows)).size !== 1) out.push('uneven rows'); const l = document.querySelector('.lz'); if (l.scrollHeight > l.clientHeight + 1) out.push('board scrolls'); return out; })));
			// the buttons of every photo stay on the board and never lie on the photo itself
			for (const i of [0, 3, await run('s.c.people.length - 1')]) { await run(`if (s.sel !== ${i}) document.querySelector('[data-face="${i}"]').click()`); await T.sleep(180); lay.push(...(await p.evaluate((i) => { const a = document.querySelector('.lz__pick').getBoundingClientRect(), b = document.querySelector('.lz').getBoundingClientRect(), f = document.querySelector(`[data-face="${i}"]`).getBoundingClientRect(), out = []; if (a.left < b.left || a.right > b.right || a.bottom > b.bottom) out.push('buttons outside'); if (a.top < f.bottom - 8) out.push(`buttons cover photo ${Math.round(f.bottom - a.top)}`); document.querySelectorAll('.lz__pick button').forEach((e) => { const r = e.getBoundingClientRect(); if (r.height < 43.9 || r.width < 43.9) out.push(`small button ${r.width.toFixed(1)}x${r.height.toFixed(1)}, laid out ${e.offsetWidth}x${e.offsetHeight}, animations ${document.querySelector('.lz__pick').getAnimations().length}`); }); return out; }, i))); }
			if (shots) await T.shot(c, 'laleh-zar', `n${n + 1}`);
			const who = await run('G.solve(s.c)[0].who');
			for (const i of who) await run(`if (!s.got.has(${i})) { if (s.sel !== ${i}) document.querySelector('[data-face="${i}"]').click(); document.querySelector('[data-act2="catch"]').click(); }`);
			if (!(await run('k.open && s.done'))) lay.push(`case ${n + 1} not solved`);
			if (shots) { await T.sleep(2100); await T.shot(c, 'laleh-zar', `n${n + 1}-news`); }
		}
		R.ok(!lay.length, `${tag} layout and answers in 12 cases`, [...new Set(lay)].slice(0, 6).join('; '));
		R.ok(await run('s.solved > 10'), `${tag} counted`);
		const a = await ach();
		R.ok(['first', 'liar', 'five', 'ten', 'fast', 'clean'].every((x) => a.includes(`"${x}"`)), `${tag} achievements unlock`, a.slice(0, 200));
		await run('G.open(2)'); await run('s.c.clues.slice(1).forEach((q) => G.answer(s.c.clues.indexOf(q))); s.c.who.forEach((i) => G.accuse(i))');
		R.ok((await ach()).includes('"few"'), `${tag} «کم‌حرف» unlocks`);
		// keyboard
		if (!c.touch) {
			await run('G.open(1)'); await T.sleep(200);
			await p.keyboard.press('1'); await T.sleep(150);
			const spoke = await run('!!s.talk');
			const K = async (...x) => { for (const y of x) { await p.keyboard.press(y); await T.sleep(60); } };
			await K('ArrowLeft', 'ArrowLeft', 'Enter');
			const sel = await run('s.sel');
			await K('ArrowLeft', 'Enter');
			R.ok(spoke && sel === 1 && (await run('s.out.has(1)')), `${tag} keyboard: ask, pick, «این نیست»`);
			const who = await run('s.c.who[0]');
			await run(`s.out.clear(); s.sel = -1; document.querySelector('[data-face="${who}"]').focus()`);
			await K('Enter', 'Enter'); await T.sleep(200);
			R.ok(await run('k.open && s.done'), `${tag} keyboard: arrest`);
		}
		await run('G.open(3)'); await T.sleep(200);
		R.ok((await T.pauseResume(c)) === 'ok', `${tag} pause / resume`);
		await run('s.lives = 1; s.time = 0.2'); await T.sleep(2200);
		R.ok(await T.overShown(p), `${tag} time up on the last life ends the game`);
		if (shots) await T.shot(c, 'laleh-zar', 'over');
		await T.again(p); await T.sleep(600);
		R.ok(await run('!k.ended && s.n === 0 && k.score === 0'), `${tag} «دوباره»`);
	} catch (e) { R.ok(false, `${tag} aborted`, e.message.split('\n')[0]); await T.shot(c, 'laleh-zar', 'ABORT').catch(() => {}); }
	R.ok(!c.errors.length, `${tag} no page errors`, c.errors.slice(0, 3).join(' | '));
	await p.close().catch(() => {});
}
(async () => {
	const R = T.reporter('laleh-zar');
	logic(R);
	if (sizes.length) {
		const b = await T.launch();
		for (const z of [...T.SIZES, ['d1700', 1700, 950, false], ['d1920', 1920, 1080, false]].filter((x) => sizes.includes(x[0]))) { const bc = await b.createBrowserContext(); await page(bc, z, R); await bc.close().catch(() => {}); }
		R.done();
		b.process().kill('SIGKILL');
	} else R.done();
	process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
