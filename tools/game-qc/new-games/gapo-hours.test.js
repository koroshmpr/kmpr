/**
 * He knows what time it is (lib/gapo-hours.js) and lasts much longer than he used to (TIRED in lib/gapo-clock.js). node gapo-hours.test.js [390|1280] [cases,…]
 *  day    the five parts of the day: every scene, its line, never the same one twice in a row, nothing off the page. Strip out/hours-<width>.png
 *  real   the browser's own clock, read again: a page left open goes from noon to evening by itself; and it comes by itself between his moods
 *  tired  how many dances and how long until he is out of breath, by day and late at night (runs 12 times as fast)
 *  calm   reduced motion: none of it moves
 */
const { launch, sleep, OUT } = require('./_lib');
const { hub, fire, strip, sheet, eye, eyeEnd } = require('./_gapo');
const w = +(process.argv[2] || 390), cases = (process.argv[3] || 'day,real,tired,calm').split(',');
let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t); };
const S = (p) => p.$eval('[data-parade]', (e) => { const g = document.querySelector('[data-gapo]'), say = e.querySelector('[data-gapo-say]'); return { h: e.dataset.hour || '', line: e.dataset.line || '', q: e.dataset.quirk, face: g.querySelector('.kc-px').dataset.face, move: g.dataset.move, arm: !g.querySelector('.kc-arm').hidden, t: say.hidden ? '' : (say.querySelector('small') || {}).textContent || '' }; });
/** The browser's clock says h o'clock (the date goes on as it is). */
const at = (p, h) => p.evaluate((h) => { Date.prototype.__h ||= Date.prototype.getHours; Date.prototype.getHours = function () { return h; }; }, h);
(async () => {
	const b = await launch();
	if (cases.includes('day')) {
		const { p, errs, W } = await hub(b, w, { store: { kmpr_bibo_abc: '1' }, speed: 1.6, dsf: 1.5 }), shots = [], said = [], by = {};
		await eye(p);
		for (const [h, part, n] of [[5, 'morning', 1], [10, 'morning', 4], [11, 'noon', 2], [14, 'noon', 2], [15, 'afternoon', 1], [18, 'afternoon', 3], [19, 'evening', 1], [22, 'evening', 3], [23, 'night', 2], [4, 'night', 2]]) for (let i = 0; i < n; i++) {
			await p.evaluate(() => { const r = document.querySelector('[data-parade]'); r.dataset.line = r.dataset.hour = ''; }); await fire(p, 'kmpr:gapo-hour', h);
			const t0 = Date.now(); let s, t = '', k = 0;
			do { s = await S(p); if (s.t) t = s.t; if ((h === 10 || h === 11 || h === 14 || h === 18 || h === 22 || h === 23) && i < 2 && k++ % 5 === 0) shots.push([`${h}:00 ${s.h}`, await strip(p, 130, 24)]); await sleep(90); } while (Date.now() - t0 < 14000 && !(s.line && s.face === 'walk'));
			said.push(s.line); (by[part] ||= new Set()).add(t); if (!s.h.startsWith(part + '/') || !t) ok(false, `${h}:00 shows ${s.h} «${t}»`);
		}
		const o = await eyeEnd(p);
		ok(Object.keys(by).length === 5, `${w} five parts of the day`); Object.entries(by).forEach(([k, v]) => console.log(`       ${k}: ${[...v].join(' | ')}`));
		ok(!said.some((l, i) => i && l === said[i - 1]), `${w} never the same line twice in a row (${said.join(' ')})`);
		ok(o.l <= 1 && o.r <= 1 && !errs.length, `${w} nothing leaves the page ${JSON.stringify(o)} ${errs.join('|')}`);
		await sheet(b, `${OUT}/hours-${w}.png`, shots, W > 500 ? 640 : W, W > 500 ? 77 : 154, W > 500 ? 3 : 6); await p.close();
	}
	if (cases.includes('real')) {
		const { p } = await hub(b, w, { speed: 6, dsf: 1 }); await at(p, 12); const seen = [], moods = new Set(), t0 = Date.now();
		// by itself: his timers run six times as fast, the clock of the page as well
		await p.evaluate(() => { const n = Date.now, z = n(); Date.now = () => z + (n() - z) * 6; });
		while (Date.now() - t0 < 60000 && !seen.some((x) => x.startsWith('evening'))) { const s = await S(p); moods.add(s.q); if (s.h && seen[seen.length - 1] !== s.h) { seen.push(s.h); await at(p, 20); } await sleep(80); }
		ok(seen[0] && seen[0].startsWith('noon') && seen.some((x) => x.startsWith('evening')), `${w} by the clock of the browser, page left open: ${seen.join(' > ')} after ${((Date.now() - t0) / 1000 * 6).toFixed(0)} s of his time`);
		ok(moods.size > 3, `${w} among his other moods: ${[...moods].join(' ')}`); await p.close();
	}
	if (cases.includes('tired')) for (const h of [14, 2]) {
		const { p, errs } = await hub(b, w, { speed: 12, dsf: 1 }); await fire(p, 'kmpr:gapo-hour', h); await sleep(300);
		// dances only: the music is on without its sound; performance.now runs along, or he would wait for the beat too long
		await p.evaluate(() => { window.__m = []; const g = document.querySelector('[data-gapo]'); new MutationObserver(() => __m.push([performance.now(), g.dataset.move])).observe(g, { attributes: true, attributeFilter: ['data-move'] }); dispatchEvent(new CustomEvent('kmpr:hub-music', { detail: { on: true, user: true, at: performance.now() } })); });
		await p.waitForFunction(() => __m.some((x) => /pant|sit/.test(x[1])), { timeout: 100000, polling: 100 }).catch(() => {});
		const m = await p.evaluate(() => __m), i = m.findIndex((x) => /pant|sit/.test(x[1])), n = m.slice(0, i).filter((x) => !/amble|look|nod/.test(x[1])).length, sec = m.slice(0, i).reduce((a, x) => a + ({ amble: 2.6, look: 2.4, nod: 2.7 }[x[1]] || 2.9), 0);
		ok(i > 0 && (h === 2 ? n >= 7 : n >= 11) && !errs.length, `${w} at ${h}:00 he is out of breath after ${n} dances, about ${sec.toFixed(0)} s (it used to be 3 to 5, about 20 s) ${errs.join('|')}`); await p.close();
	}
	if (cases.includes('calm')) {
		const { p, errs } = await hub(b, w, { reduced: true, dsf: 1 }); await fire(p, 'kmpr:gapo-hour', 8); await fire(p, 'kmpr:gapo-gobi'); await fire(p, 'kmpr:gapo-quirk', 'trip'); await sleep(1500);
		const s = await S(p), live = await p.evaluate(() => document.querySelector('[data-gapo]').getAnimations({ subtree: true }).filter((a) => !a.animationName).length);
		ok(!s.h && !s.arm && !live && !errs.length && !(await p.$('.kc-gobi')), `${w} reduced motion: he stands still ${JSON.stringify(s)}`); await p.close();
	}
	console.log(w, bad ? `${bad} FAILED` : 'all pass'); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
