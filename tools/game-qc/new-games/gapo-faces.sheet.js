/** All faces of Bibo and Nino, big and in their real size. out/gapo-faces.png */
const { launch, OUT } = require('./_lib'), fs = require('fs'), T = __dirname + '/../../../themes/kmpr/';
(async () => {
	const sym = fs.readFileSync(T + 'template-parts/games/gapo-symbols.php', 'utf8').replace(/<\?php[\s\S]*?\?>/g, ''), ids = [...sym.matchAll(/id="kc-gapo-(\w+)"/g)].map((m) => m[1]);
	const src = fs.readFileSync(T + 'javascript/games/lib/gapo-story.js', 'utf8'), acts = fs.readFileSync(T + 'javascript/games/lib/gapo-acts.js', 'utf8');
	const nino = new Function(acts.match(/const INK = .*/)[0] + acts.match(/export const pix = .*/)[0].replace('export ', '') + src.slice(src.indexOf('const BOW'), src.indexOf('/**\n * h = the hands')) + "return Object.values(NINO).map(([r, m]) => pix(r).replace('</svg>', m + '</svg>'));")();
	const b = await launch(), p = await b.newPage(); await p.setViewport({ width: 1180, height: 640, deviceScaleFactor: 2 });
	const cell = (big, small, t) => `<div>${big}<br>${small}<br>${t}</div>`, u = (i, s) => `<svg width="${s}" height="${s}" viewBox="0 0 10 10" style="overflow:visible;margin:6px"><use href="#kc-gapo-${i}"/></svg>`;
	await p.setContent(`<body style="margin:12px;background:#0b1020;color:#fff;font:14px Arial;display:grid;grid-template-columns:repeat(8,1fr);gap:18px 6px;text-align:center"><svg width=0 height=0 style="position:absolute">${sym}</svg>${ids.map((i) => cell(u(i, 110), u(i, 40), i)).join('')}${nino.map((x, i) => { const z = (s) => x.replace(/width="40" height="40"/, `width="${s}" height="${s}" style="overflow:visible;margin:6px"`); return cell(z(110), z(40), 'nino ' + i); }).join('')}`);
	await p.screenshot({ path: OUT + '/gapo-faces.png' }); b.process().kill('SIGKILL'); process.exit();
})().catch((e) => { console.log(e); process.exit(1); });
