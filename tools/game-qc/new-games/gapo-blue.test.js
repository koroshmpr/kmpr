/** After «نینو» is gone: he asks for silence, forgets why, wants the music back, and now and then it hurts again.
 *  Strips out/blue-<case>.png. node gapo-blue.test.js [size] */
const { launch, BASE, OUT, SIZES, sleep } = require('./_lib');
const [, w, h, touch] = SIZES.find((s) => s[0] === (process.argv[2] || 'p390'));
let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t); };
/** thanks: music on, the player switches it off when asked · deaf: music on, nobody does · quiet: music was off */
async function run(k) {
	const b = await launch(), p = await b.newPage(), errs = [], shots = [], log = [];
	p.on('pageerror', (e) => errs.push(e.message));
	await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
	await p.evaluateOnNewDocument(() => { localStorage.clear(); localStorage.kmpr_arcade_v1 = JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000d3', nickname: 'QC بیبو', games: {}, avatar: { style: 'bibo', hue: 200 } }); localStorage.kmpr_hub_music = '0'; });
	await p.setRequestInterception(true); p.on('request', (r) => (r.method() === 'POST' ? r.abort() : r.continue()));
	await p.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForFunction(() => document.querySelector('[data-gapo] .kc-arm'), { timeout: 40000 });
	await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelector('.kc-parade').scrollIntoView({ block: 'center' }); });
	await sleep(1200);
	const press = () => p.evaluate(() => document.querySelector('.kc-board [data-kc-music]').click());
	if (k !== 'quiet') { await press(); await sleep(2500); }
	await p.evaluate(() => document.querySelector('[data-parade]').dispatchEvent(new CustomEvent('kmpr:gapo-nino')));
	const t0 = Date.now(); let drift = 0, wide = false, hushAt = 0, back = 0, pang = 0, end = 0;
	while (Date.now() - t0 < 75000) {
		const r = await p.$eval('[data-parade]', (e) => { const px = document.querySelector('[data-gapo] .kc-px'), say = e.querySelector('[data-gapo-say]'), z = e.getBoundingClientRect(), a = document.querySelector('[data-gapo]').getBoundingClientRect(); return { y: z.bottom - 110 + scrollY, top: z.top, x: a.left, q: e.dataset.quirk, blue: px.hasAttribute('data-blue'), say: say.hidden ? '' : say.querySelector('.is-l') ? 'broken' : say.querySelector('path[fill="#e01f3d"]') ? 'hush' : say.children.length === 1 ? 'icon' : 'words', on: document.querySelector('.kc').classList.contains('is-music'), point: (document.querySelector('.kc-arm').dataset.kind === 'point') && !document.querySelector('.kc-arm').hidden, move: document.querySelector('[data-gapo]').dataset.move, wide: document.documentElement.scrollWidth > innerWidth + 1 }; });
		wide = wide || r.wide; if (r.top < 60 || r.top > h - 100) { await p.evaluate(() => document.querySelector('.kc-parade').scrollIntoView({ block: 'center', behavior: 'instant' })); drift++; await sleep(80); continue; }
		const s = `${r.blue ? 'blue ' : ''}${r.say || '-'}${r.point ? ' point' : ''}${r.on ? ' ♪' : ''}`;
		if (r.q !== 'nino' && log[log.length - 1] !== s) log.push(s);
		if (r.q !== 'nino') { const cw = 240; shots.push(await p.screenshot({ encoding: 'base64', captureBeyondViewport: false, clip: { x: Math.max(0, Math.min(w - cw, r.x - 100)), y: r.y, width: cw, height: 120 } })); }
		if (r.say === 'hush' && k === 'thanks' && !hushAt) { await sleep(900); await press(); hushAt = Date.now(); }
		if (hushAt && !back && r.point && r.say === 'icon' && !r.on) { await sleep(700); await press(); back = Date.now(); }
		const calmAgain = k === 'thanks' ? back && Date.now() - back > 4000 : k === 'deaf' ? log.some((l) => l.includes('broken')) && !r.blue && r.on && !r.say : log.some((l) => l.includes('broken')) && r.point;
		if (calmAgain && !pang) { pang = Date.now(); log.push('| pang'); await p.evaluate(() => document.querySelector('[data-parade]').dispatchEvent(new CustomEvent('kmpr:gapo-pang'))); }
		if (pang && Date.now() - pang > 5000) { end = r; break; }
		await sleep(220);
	}
	const L = log.join(' > ');
	ok(!wide && !errs.length && end, `${k}: ${((Date.now() - t0) / 1000).toFixed(0)} s, moved back ${drift}x ${wide ? 'WIDER ' : ''}${errs.join('|')}\n       ${L}`);
	ok(/blue broken/.test(L.split('| pang')[0]) && /blue broken/.test(L.split('| pang')[1] || ''), `${k}: his heart breaks, and later once more`);
	if (k !== 'quiet') ok(/blue hush point ♪/.test(L), `${k}: asks for silence with his head down`);
	if (k === 'thanks') ok(back && !/words/.test(L.split('hush')[1].split('broken')[0]) && end.on, 'thanks: no scolding for the silence, then he wants it back and it plays');
	if (k === 'deaf') ok(end.on, 'deaf: the music was never touched by him');
	ok(end && !end.blue, `${k}: and carries on`);
	const max = 40, st = Math.max(1, Math.ceil(shots.length / max)), pick = shots.filter((_, i) => i % st === 0), s = await b.newPage();
	await s.setViewport({ width: 1200, height: Math.ceil(pick.length / 5) * 124 });
	await s.setContent(`<body style="margin:0;background:#666;display:grid;grid-template-columns:repeat(5,240px);row-gap:4px">${pick.map((x) => `<img width=240 height=120 src="data:image/png;base64,${x}">`).join('')}`);
	await s.screenshot({ path: `${OUT}/blue-${k}.png` }); b.process().kill('SIGKILL');
}
Promise.all((process.argv[3] || 'thanks,deaf,quiet').split(',').map(run)).then(() => { console.log(bad ? `${bad} FAILED` : 'all pass'); process.exit(bad ? 1 : 0); }).catch((e) => { console.log(e); process.exit(1); });
