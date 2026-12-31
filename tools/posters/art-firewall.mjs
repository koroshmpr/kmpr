#!/usr/bin/env node
// Picture behind the poster of «فایروال», drawn with the drawings of the game itself (tools/firewall-art):
//   node art-firewall.mjs  → figures/firewall.webp (1600×1000)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as A from '../firewall-art/art.mjs';
import { PLACES, FAR } from '../firewall-art/places.mjs';
const HERE = import.meta.dirname, pp = createRequire(path.join(HERE, '../korosh-qc/package.json'))('puppeteer-core');
const who = (svg, side, x, y, s, dir = 1) => A.g(A.lit(svg, side, ''), `translate(${x},${y}) scale(${s * dir},${s})`);
const aim = (x, y, X, Y, r) => `<path d="M${x},${y} L${X},${Y}" stroke="#ff6a5e" stroke-width="5" stroke-linecap="round" stroke-dasharray="4 18" fill="none"/><circle cx="${x}" cy="${y}" r="${r}" stroke="#0a0f1e" stroke-width="13" fill="none"/><circle cx="${x}" cy="${y}" r="${r}" stroke="#ff6a5e" stroke-width="7" fill="none"/>`;
const sight = (x, y, r) => ['stroke="#0a0f1e" stroke-width="16"', 'stroke="#f5a524" stroke-width="7"'].map((s) => `<g fill="none" stroke-linecap="round" ${s}><circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x - r * 1.4},${y} h${r * 0.6} M${x + r * 0.8},${y} h${r * 0.6} M${x},${y - r * 1.4} v${r * 0.6} M${x},${y + r * 0.8} v${r * 0.6}"/></g>`).join('');
const gun = (kind, down, x, y, s, dir) => { const m = A.muzzleAt(kind, down); return [x + dir * m[0] * s, y + m[1] * s]; };
const o = A.CLOTHES[0], HX = 300, Z = 1.04, night = A.rect(0, 0, 1920, 1080, '#0c1428', 'opacity=".5"'), G = [830, 872, 1.36], P = [372, 262, 0.7], g1 = gun('gangster', 8, ...G, 1), g2 = gun('agent', 50, ...P, 1);
const inner = FAR.street() + A.g(PLACES.street(), 'translate(-260,0)') + A.g(PLACES.street(), 'translate(1660,0)') + night
	+ who(A.agent(undefined, { pose: 'stand', to: 'us', down: 50 }), 'cold', ...P, 1)
	+ who(A.gangster(undefined, { pose: 'stand', to: 'us', down: 8 }), 'warm', ...G, 1)
	+ aim(...g2, HX, 720, 34) + aim(...g1, HX, 720, 26)
	+ A.g(A.hero(o.c, o.on), `translate(${HX},1130) scale(${Z})`) + A.g(A.heroArm(0, o.c), `translate(${HX + 128 * Z},${1130 - 285 * Z}) rotate(-22) scale(${Z * 0.9},${Z})`) + sight(800, 575, 58) + A.g(A.cover(0, 0), `translate(${HX + 60},1046) scale(1.3)`);
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
try {
	const p = await b.newPage(), u = await p.evaluate(async (svg) => { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(svg); await i.decode(); const c = document.createElement('canvas'); c.width = 1600; c.height = 1000; c.getContext('2d').drawImage(i, 0, 0, 1600, 1000); return c.toDataURL('image/webp', 0.9); }, A.svg(1600, 1000, inner, '0 0 1728 1080'));
	fs.writeFileSync(path.join(HERE, 'figures/firewall.webp'), Buffer.from(u.split(',')[1], 'base64'));
} finally { await b.close(); }
