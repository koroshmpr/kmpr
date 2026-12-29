#!/usr/bin/env node
// Pictures of «گشنه‌سواران» (sky-shooter), drawn by the game's own files:
//   node art-sky.mjs  → figures/sky-shooter.webp (1600×1000, behind the poster) and the two pictures of the game page
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), T = path.join(HERE, '../../themes/kmpr/'), E = path.join(T, 'javascript/games/engines/sky/');
const esbuild = createRequire(path.join(T, 'x.js'))('esbuild'), pp = createRequire(path.join(HERE, '../korosh-qc/node_modules/x.js'))('puppeteer-core');
const out = await esbuild.build({ stdin: { contents: ['art', 'places', 'hunters', 'rules'].map((f) => `export * as ${f} from '${E}${f}.js'`).join('\n'), resolveDir: T }, bundle: true, format: 'iife', globalName: 'B', write: false });
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const p = await b.newPage();
p.on('pageerror', (e) => console.log(e.message));
await p.setContent('<body>');
await p.addScriptTag({ content: out.outputFiles[0].text });
const shots = await p.evaluate(() => {
	const { art: A, places: P, hunters: H, rules: R } = B, W = 864, VH = 540, S = 1600 / W;
	const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
	/** things: [kind, x, y, size, turn, flip, phase]; men: [who, x, feet, z, angle, mood, belly, arm] */
	const picture = (place, base, things, men, loot = [], shots = []) => {
		const c = canvas(1600, 1000), g = c.getContext('2d');
		g.scale(S, S); (place === 'lake' ? P.show : P.back)(g, W, place, base);
		const put = ([kind, x, y, k, rot = 0, flip = 1, ph = 0.1]) => { const s = A.sprite(kind, ph, k * S); g.save(); g.translate(x, y); g.rotate(rot); g.scale(k * flip, k); g.drawImage(s.c, -s.half, -s.half, s.half * 2, s.half * 2); g.restore(); };
		things.forEach(put);
		g.save(); P.front(g, W, place, base); g.restore();
		for (const [x0, y0, x1, y1] of shots) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.save(); g.translate(x1, y1); g.rotate(Math.atan2(y1 - y0, x1 - x0)); g.scale(1.25, 1.25); const d = 'M-14 0H10M22 -5H14Q9 -5 9 0Q9 5 14 5H22M9 0H22'; A.line(g, A.INK, 4.6, d); A.line(g, '#eef3fc', 2, d); g.restore(); }
		for (const [who, x, y, z, angle, mood, belly, arm = 'sling'] of men) H.hunter(g, who, { x, y, z, dir: who ? -1 : 1, angle, pull: 1, mood, belly, arm, px: S });
		loot.forEach(put);
		return c;
	};
	const poster = picture('lake', 470, [['hotair', 474, 92, 1.5, 0.05, 1, 0.1], ['goose', 330, 178, 1.65, -0.12, 1, 0.12], ['dragon', 152, 74, 1.5, 0.15, 1, 0.2], ['balloon', 250, 82, 1.2, -0.1, 1, 0.1], ['duck', 70, 172, 1.35, -0.1, 1, 0.6]], [[0, 118, 592, 1.62, -0.95, 0, 0, 'west'], [1, 400, 606, 1.72, -1.1, 1, 0, 'west']]);
	const shot = picture('ruin', 440, [['crow', 238, 190, 1.35, -0.1, 1, 0.1], ['magpie', 640, 118, 1.35, 0.12, -1, 0.5], ['kite', 420, 96, 1.4, 0.2, 1, 0.2], ['parrot', 540, 246, 1.35, -0.08, 1, 0.3], ['balloon', 330, 288, 1.25, 0.05, 1, 0.1], ['gold', 762, 226, 1.3, 0.06, -1, 0.2]], [[0, 96, 526, 1.02, -0.72, 0, 1], [1, 770, 526, 1.02, -0.95, 1, 2]], [['cheese', 668, 330, 0.9, 0.3]], [[160, 368, 205, 252]]);
	const small = canvas(800, 500);
	small.getContext('2d').drawImage(shot, 0, 0, 800, 500);
	return [poster, shot, small].map((c, i) => c.toDataURL('image/webp', i ? 0.86 : 0.92));
});
const img = path.join(T, 'public/images/arcade/shots/');
[path.join(HERE, 'figures/sky-shooter.webp'), img + 'sky-shooter-wide.webp', img + 'sky-shooter.webp'].forEach((f, i) => fs.writeFileSync(f, Buffer.from(shots[i].split(',')[1], 'base64')));
await b.close();
