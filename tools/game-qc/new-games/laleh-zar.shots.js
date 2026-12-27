/**
 * Pictures of «معماهای خاله ریزبین», taken from a real case in the middle: arcade/shots/laleh-zar{,-wide}.webp and the cut-out of
 * «خاله ریزبین» for the poster (tools/posters/figures/laleh-zar.png).
 *   QC_DEV=laleh-zar NODE_PATH=../../korosh-qc/node_modules node laleh-zar.shots.js [--final]     (without --final: only out/)
 * Afterwards: node tools/posters/render.js --final laleh-zar · sh tools/posters/blur.sh laleh-zar · node tools/share-images/make.mjs laleh-zar
 */
const T = require('./_lib'), path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const { THEME } = require('../dev-build');
const FINAL = process.argv.includes('--final'), figures = path.join(__dirname, '../../posters/figures');
const D = `const d = document.querySelector('[data-stage]').kmprDebug, s = d.s, k = d.k, G = d.game;`;
(async () => {
	const b = await T.launch(), c = await T.open(b, 'laleh-zar', ['shots', 1280, 886, false]), p = c.page, run = (x) => p.evaluate(`{${D} ${x}}`);
	await T.play(c);
	// a full case with many kinds of faces, whose culprit is not in a corner
	await run(`k.store.set('taught', 1); s.teach = false; let i = 0; do { G.open(11); } while (++i < 200 && !(s.c.people.length === 12 && s.c.witnesses.length >= 4 && s.c.mode !== 'duo' && [1, 2, 3, 4, 7, 8, 9, 10].includes(s.c.who[0]) && new Set(s.c.people.map((q) => q.hat)).size === 4 && s.c.people.filter((q) => q.stache).length > 1 && s.c.people.filter((q) => q.hat === 'scarf').length < 4 && s.c.people.filter((q) => q.glasses).length < 7));`);
	await T.sleep(300);
	if (await run('k.open')) await run(`document.querySelector('.cn__panel [data-do]').click()`);
	await T.sleep(500);
	const wit = await run('s.c.witnesses.length');
	const hear = (w) => run(`s.c.clues.forEach((q, i) => { if (q.w === ${w}) G.answer(i); })`);
	for (let w = 0; w < wit - 2; w++) { await hear(w); await T.sleep(250); }
	// three innocents who do not fit what was heard are struck out, the culprit is picked
	await run(`const heard = s.c.clues.filter((q) => q.open), no = s.c.people.filter((x) => !s.c.who.includes(x.i) && heard.some((q) => !q.f([x]))).filter((x, i) => i % 2 === 0).slice(0, 3); for (const x of no) { if (s.sel !== x.i) document.querySelector('[data-face="' + x.i + '"]').click(); document.querySelector('[data-act2="out"]').click(); } const w = s.c.who[0]; if (s.sel !== w) document.querySelector('[data-face="' + w + '"]').click(); s.time = s.c.time * 0.74;`);
	await hear(wit - 2);
	await p.addStyleTag({ content: '.kmpr-toast,[data-toast],.lz__cost{display:none!important}' });
	await p.mouse.move(2, 2);
	await p.setViewport({ width: 1280, height: 886, deviceScaleFactor: 1.5 }); await T.sleep(900);
	const r = await p.$eval('.lz', (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; });
	const w = Math.min(r[2], r[3] * 1.6), h = w / 1.6, png = path.join(T.OUT, 'laleh-zar-wide.png');
	console.log('board', r.map(Math.round).join(' '), 'picture', Math.round(w), Math.round(h));
	await p.screenshot({ path: png, clip: { x: r[0] + (r[2] - w) / 2, y: r[1], width: w, height: h } });
	const js = require(THEME + '/node_modules/esbuild').buildSync({ stdin: { contents: `export * from './khaleh.js';`, resolveDir: THEME + '/javascript/games/engines/laleh' }, bundle: true, format: 'iife', globalName: 'K', write: false, logLevel: 'error', external: ['./engines/*'] }).outputFiles[0].text;
	const data = await p.evaluate(`${js};(() => { const c = document.createElement('canvas'); c.width = 1100; c.height = 1210; const g = c.getContext('2d'); g.scale(11, 11); g.translate(0, 5); K.khaleh(g, { mood: 'look' }); return c.toDataURL('image/png'); })()`);
	const cut = path.join(FINAL ? figures : T.OUT, FINAL ? 'laleh-zar.png' : 'laleh-zar-figure.png');
	fs.mkdirSync(path.dirname(cut), { recursive: true });
	fs.writeFileSync(cut, Buffer.from(data.split(',')[1], 'base64'));
	if (FINAL) for (const [f, x, y] of [['laleh-zar-wide', 1600, 1000], ['laleh-zar', 800, 500]]) execFileSync('cwebp', ['-quiet', '-q', '84', '-resize', String(x), String(y), png, '-o', path.join(THEME, 'public/images/arcade/shots', f + '.webp')]);
	console.log(c.errors.length ? c.errors.join(' | ') : 'ok');
	b.process().kill('SIGKILL');
	process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
