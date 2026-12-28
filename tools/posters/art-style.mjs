#!/usr/bin/env node
// The picture behind the poster of «استایل روز»: three looks of the game with «بیبو» and «نینو» → figures/style.webp (1600×1000).
//   node art-style.mjs [place]      then: node render.js --final style
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), E = path.join(HERE, '../../themes/kmpr/javascript/games/engines/');
const pp = createRequire(path.join(HERE, '../korosh-qc/node_modules/x.js'))('puppeteer-core');
const [A, P, R, B, { DATA: D }] = await Promise.all(['style-art', 'style-places', 'style-rules', 'style-bibo', 'style-data'].map((f) => import(path.join(E, f + '.js'))));
const pick = (slot, no, c, p = 0) => ({ i: no, c, p });
// [left, height, bottom, mood, seed of the look, theme]
const WHO = [[14, 392, 44, 1, 21, 5], [322, 392, 44, 1, 87, 30], [162, 452, 14, 0, 9, 12]];
const args = process.argv.slice(2);
const place = args[0] || 'party';
const seeds = (args[1] || '').split(',').filter(Boolean).map(Number);
const fig = ([x, h, y, mood, seed, theme], i) => {
	let s = seeds[i] || seed;
	const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
	const look = R.suggest(theme, 90, { hair: [2, 5, 0][i], skin: [2, 0, 1][i], hc: [0, 2, 1][i] }, rnd);
	return `<div style="position:absolute;left:${x}px;bottom:${y}px;height:${h}px;width:${h * 0.464}px">${A.figure(look, { mood }).replace('<svg', '<svg style="width:100%;height:100%"')}</div>`;
};
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const p = await b.newPage();
p.on('pageerror', (e) => console.log(e.message));
await p.setViewport({ width: 800, height: 500, deviceScaleFactor: 2 });
await p.setContent(`<style>body{margin:0;width:800px;height:500px;overflow:hidden;position:relative;background:#f3cfe6}.bg{position:absolute;left:-84px;bottom:-40px;width:700px;filter:saturate(1.28) contrast(1.1)}.bg svg{width:100%;display:block}
.side{position:absolute;inset:0;background:linear-gradient(to left,#f9d4e4 0 33%,rgb(249 212 228/0) 52%)}
.bb{position:absolute;filter:drop-shadow(0 5px 6px rgb(90 40 90/.28))}.bb svg{width:100%;display:block}</style>
<div class="bg">${P.drawPlace(place, A.clay)}</div><div class="side"></div>${WHO.map(fig).join('')}
<div class="bb" style="left:6px;bottom:8px;width:92px">${B.NINO}</div><div class="bb" style="left:436px;bottom:6px;width:100px">${B.BIBO}</div>`);
await p.screenshot({ path: path.join(HERE, 'figures/style.webp'), type: 'webp', quality: 92 });
await b.close();
