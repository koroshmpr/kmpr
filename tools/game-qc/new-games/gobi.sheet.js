/**
 * «گوبی», the pear, Bibo's best friend: design sheet. On the site since 2026-12-28 (lib/gapo-gobi.js has the faces of his scene: change both).
 * Same pixel as Bibo (10 wide = 40px on the board), 3 rows taller. out/gobi.png
 */
const { launch, OUT } = require('./_lib'), fs = require('fs'), T = __dirname + '/../../../themes/kmpr/';
const C = { b: '#c9dc4e', l: '#e6f08f', s: '#8fa02c', k: '#05070f', w: '#fff', t: '#38e0c8', st: '#8b5a3c', ch: '#f7a94a', m: '#4d5a10', to: '#ff8f98' };
const r = (c, ...a) => `<path fill="${C[c] || c}" d="${a.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join('')}"/>`;
const BODY = r('b', [3, 2, 4, 1], [2, 3, 6, 3], [1, 6, 8, 1], [0, 7, 10, 4]) + r('l', [2.5, 2.9, 2, 0.5], [0.5, 8.9, 0.5, 1.4]) + r('s', [0.5, 11, 9, 1], [9.5, 8, 0.5, 3]) + r('s', [1.6, 10.1, 0.5, 0.5], [4, 10.4, 0.5, 0.5], [7.6, 10, 0.5, 0.5]);
const STEM = r('st', [4.6, 0.6, 0.9, 1.4]) + r('t', [5.5, 0, 2.2, 0.9], [6.2, 0.9, 1, 0.5]);
const FEET = r('t', [1, 12, 2, 1], [7, 12, 2, 1]);
const CHEEK = r('ch', [0.8, 7.7, 1.5, 0.8], [7.7, 7.7, 1.5, 0.8]);
const eyes = (dx = 0, dy = 0) => r('w', [2.3, 4, 2.4, 2.4], [5.3, 4, 2.4, 2.4]) + r('k', [3.2 + dx, 5 + dy, 1, 1.1], [5.9 + dx, 5 + dy, 1, 1.1]);
const LIDS = r('s', [2.3, 4, 2.4, 0.7], [5.3, 4, 2.4, 0.7]); // never in a hurry
const smile = r('m', [3.2, 7.9, 0.5, 0.6], [3.7, 8.5, 2.6, 0.5], [6.3, 7.9, 0.5, 0.6]) + r('w', [4.6, 9, 0.9, 0.7]); // one tooth, Bibo has two
const F = {
	calm: BODY + STEM + FEET + eyes() + LIDS + CHEEK + smile,
	laugh: BODY + STEM + FEET + r('k', [2.6, 4.3, 1.6, 0.5], [2.2, 4.8, 0.6, 0.8], [4, 4.8, 0.6, 0.8], [5.9, 4.3, 1.6, 0.5], [5.5, 4.8, 0.6, 0.8], [7.3, 4.8, 0.6, 0.8]) + CHEEK + r('m', [3.2, 7.7, 3.6, 0.8], [3.6, 8.5, 2.8, 1], [4.1, 9.5, 1.8, 0.4]) + r('w', [4.6, 7.7, 0.9, 0.7]) + r('to', [4.2, 9, 1.6, 0.6]),
	side: BODY + STEM + r('t', [0.5, 12, 2, 1], [5.5, 12, 2, 1]) + r('w', [5, 4, 2.7, 2.4]) + r('k', [6.5, 5, 1.1, 1.1]) + r('s', [5, 4, 2.7, 0.7]) + r('ch', [4.2, 7.6, 1.6, 0.8]) + r('m', [6.4, 7.9, 0.5, 0.6], [6.9, 8.5, 2.2, 0.5], [9.1, 7.9, 0.5, 0.6]) + r('w', [7.6, 9, 0.8, 0.7]),
	sleep: BODY + STEM + FEET + r('m', [2.3, 5.4, 2.3, 0.6], [5.4, 5.4, 2.3, 0.6]) + CHEEK + r('m', [4.5, 8.2, 1, 1]),
	wow: BODY + STEM + FEET + r('w', [2, 3.6, 2.8, 2.9], [5.2, 3.6, 2.8, 2.9]) + r('k', [3, 4.8, 0.9, 0.9], [6.1, 4.8, 0.9, 0.9]) + CHEEK + r('m', [4.4, 8, 1.2, 1.5]),
};
const go = (k, h, st = '') => `<svg width="${(h * 10) / 13}" height="${h}" viewBox="0 0 10 13" shape-rendering="crispEdges" style="overflow:visible;${st}">${F[k]}</svg>`;
(async () => {
	const sym = fs.readFileSync(T + 'template-parts/games/gapo-symbols.php', 'utf8').replace(/<\?php[\s\S]*?\?>/g, '');
	const bibo = (k, h, st = '') => `<svg width="${h}" height="${h}" viewBox="0 0 10 10" style="overflow:visible;${st}"><use href="#kc-gapo-${k}"/></svg>`;
	const stars = Array.from({ length: 46 }, (_, i) => `<i style="position:absolute;left:${(i * 137) % 860}px;top:${(i * 71) % 330}px;width:${i % 5 ? 3 : 5}px;height:${i % 5 ? 3 : 5}px;background:${['#8fa0c4', '#ffe9a8', '#5e6fa3'][i % 3]}"></i>`).join('');
	const lights = Array.from({ length: 41 }, (_, i) => `<i style="position:absolute;top:22px;left:${i * 30}px;width:12px;height:12px;background:${i % 3 ? '#5b430f' : '#f5a524'}"></i>`).join('');
	const names = { calm: 'همیشگی', laugh: 'خنده', side: 'راه رفتن', wow: 'تعجب', sleep: 'چرت' };
	const b = await launch(), p = await b.newPage(); await p.setViewport({ width: 1200, height: 870, deviceScaleFactor: 2 });
	await p.setContent(`<body dir="rtl" style="margin:0;background:#0a1120;color:#fff;font:700 22px Peyda,Vazirmatn,Tahoma"><svg width=0 height=0 style="position:absolute">${sym}</svg>
		<div style="position:relative;height:590px;overflow:hidden;background:linear-gradient(#141033,#2a1b52 70%,#3b2a68)">${stars}
			<div style="position:absolute;right:70px;top:46px"><div style="font-size:64px;font-weight:900;line-height:1.3">گوبی</div><div style="font-size:24px;color:#b9c4e4">دوست صمیمی بیبو</div></div>
			<div style="position:absolute;left:0;right:0;bottom:0;height:62px;background:#05070f">${lights}</div>
			<div style="position:absolute;bottom:62px;left:255px">${bibo('c', 250, 'display:block;transform:rotate(-3deg);transform-origin:60% 100%')}</div>
			<div style="position:absolute;bottom:62px;left:545px">${go('laugh', 345, 'display:block;transform:rotate(3deg);transform-origin:40% 100%')}</div></div>
		<div style="display:flex;justify-content:space-around;align-items:flex-end;padding:34px 40px 0">${Object.keys(names).map((k) => `<div style="text-align:center">${go(k, 156, 'display:block;margin:0 auto 14px')}${names[k]}</div>`).join('')}
			<div style="text-align:center"><div style="height:156px;display:flex;align-items:flex-end;justify-content:center;gap:6px;margin-bottom:14px">${bibo('i', 40)}${go('calm', 52)}</div>اندازهٔ واقعی</div></div>`);
	await new Promise((f) => setTimeout(f, 400)); await p.screenshot({ path: OUT + '/gobi.png' }); b.process().kill('SIGKILL'); process.exit();
})().catch((e) => { console.log(e); process.exit(1); });
