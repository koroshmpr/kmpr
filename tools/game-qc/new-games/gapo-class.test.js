/** His class (/games/bibo/#talk): alphabet, notebook, and the meaning under his bubbles afterwards. node gapo-class.test.js [size] */
const { launch, BASE, OUT, SIZES, sleep } = require('./_lib');
const [n, w, h, touch] = SIZES.find((s) => s[0] === (process.argv[2] || 'p390'));
let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t); };
(async () => {
	const b = await launch(), p = await b.newPage(), errs = [];
	p.on('pageerror', (e) => errs.push(e.message));
	await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
	await p.evaluateOnNewDocument(() => { if (localStorage.qc) return; Object.assign(localStorage, { qc: 1, kmpr_arcade_v1: JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000d4', nickname: 'QC بیبو', games: {}, avatar: { style: 'bibo', hue: 200 } }), kmpr_secrets: '["guard","dream","origin"]', kmpr_gapo_story: '{"open":5,"done":1}', kmpr_bibo_free: '1', kmpr_hub_music: '0', kmpr_gapo_heard: '["mute","huh","oops","gun","bow","yum","ghost"]' }); });
	await p.setRequestInterception(true); p.on('request', (r) => (r.method() === 'POST' ? r.abort() : r.continue()));
	const talk = async () => { // touches him until he says something, and reads the bubble
		for (let i = 0; i < 12; i++) {
			await p.evaluate(() => document.querySelector('[data-gapo]').click()); await sleep(350);
			const r = await p.evaluate(() => { const s = document.querySelector('[data-gapo-say]'), z = s.getBoundingClientRect(), t = s.querySelector('small'); return { open: !s.hidden, t: t ? t.textContent : '', l: z.left, r: z.right, over: t ? t.scrollWidth > t.clientWidth + 1 : false }; });
			if (r.open) return r; await sleep(700);
		}
		return { open: false };
	};
	const hub = async () => { await p.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForFunction(() => document.querySelector('[data-gapo] .kc-arm'), { timeout: 40000 }); await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelector('.kc-parade').scrollIntoView({ block: 'center', behavior: 'instant' }); }); await sleep(1500); };
	await hub();
	let r = await talk(); ok(r.open && !r.t, 'before the class: only his letters');
	await p.goto(BASE + '/games/bibo/', { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForFunction(() => document.querySelectorAll('[data-abc] button').length === 15, { timeout: 40000 });
	await p.evaluate(() => document.querySelector('.bw-abc').scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(1200); await p.waitForFunction(() => localStorage.kmpr_bibo_abc === '1', { timeout: 8000 }).catch(() => {});
	r = await p.evaluate(() => ({ n: document.querySelectorAll('[data-abc] button:disabled').length, min: Math.min(...[...document.querySelectorAll('[data-abc] button, .bw-words button')].flatMap((x) => { const z = x.getBoundingClientRect(); return [z.width, z.height]; })), wide: document.documentElement.scrollWidth - innerWidth, words: document.querySelectorAll('[data-words] li').length, more: !document.querySelector('[data-more]').hidden, abc: localStorage.kmpr_bibo_abc }));
	ok(r.n === 1, 'one letter is still a secret'); ok(r.wide <= 1 && r.min >= 40, `fits, smallest side ${r.min.toFixed(0)}`); ok(r.words === 6 && r.more, 'notebook: the last six and a way to the rest'); ok(r.abc === '1', 'the language counts as learnt');
	// a sentence of his words: six at most, every word with a meaning, and it can be wiped
	r = await p.evaluate(async () => {
		const q = (x) => [...document.querySelectorAll(x)], say = document.querySelector('[data-line-say]'), off = document.querySelector('[data-line-off]'), was = say.disabled;
		const n = q('[data-dict] button').length, wait = () => new Promise((f) => setTimeout(f, 60));
		for (let i = 0; i < 8; i++) { q('[data-dict] button')[i].click(); await wait(); }
		const made = q('[data-line] .bw-w').length, full = q('[data-dict] button').every((b) => b.disabled), ready = !say.disabled;
		say.click(); await new Promise((f) => setTimeout(f, 500)); const lit = q('[data-line] .is-said').length;
		const wide = document.documentElement.scrollWidth - innerWidth, blank = q('.bw-w small').filter((x) => x.textContent === '…').length, small = Math.min(...q('.bw-make button').map((b) => b.getBoundingClientRect().height));
		off.click(); await wait();
		return { was, n, made, full, ready, lit, wide, blank, small, end: q('[data-line] .bw-w').length, again: say.disabled, rules: q('[data-rule] .bw-w').length };
	});
	ok(r.was && r.n >= 10 && r.made === 6 && r.full && r.ready && r.end === 0 && r.again, `a sentence: ${r.made} of ${r.n} words, then wiped`);
	ok(r.lit === 1, 'the word he is saying lights up'); ok(!r.blank && r.rules === 6, 'no word without a meaning'); ok(r.wide <= 1 && r.small >= 40, `sentence builder fits, smallest ${r.small.toFixed(0)}`);
	await p.evaluate(() => { document.querySelectorAll('[data-abc="0"] button')[0].click(); document.querySelectorAll('[data-abc="1"] button')[0].click(); });
	ok((await p.$eval('[data-read]', (e) => e.textContent)) === 'کا', 'ک + آ reads کا');
	await p.screenshot({ path: `${OUT}/class-${n}-abc.png` });
	await p.evaluate(() => document.querySelector('[data-more]').click()); ok((await p.$$('.bw-words li')).length >= 7, 'all of it opens');
	await p.evaluate(() => document.querySelector('.bw-book').scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(1500); await p.screenshot({ path: `${OUT}/class-${n}-book.png` });
	await p.evaluate(() => { localStorage.kmpr_gapo_heard = JSON.stringify([...JSON.parse(localStorage.kmpr_gapo_heard), 'nino']); });
	await hub();
	r = await talk(); ok(r.open && r.t.length > 1 && !r.over && r.l >= 0 && r.r <= w, `after the class: «${r.t}» ${Math.round(r.l)}…${Math.round(r.r)}`);
	await p.screenshot({ path: `${OUT}/class-${n}-hub.png` });
	await p.goto(BASE + '/games/bibo/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForFunction(() => document.querySelectorAll('[data-abc] button').length === 15, { timeout: 40000 });
	ok((await p.$$('[data-abc] button:disabled')).length === 0, 'who heard «نی نو» has the last letter');
	ok(!errs.length, 'no errors ' + errs.join('|'));
	console.log(bad ? `${bad} FAILED` : 'all pass'); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
