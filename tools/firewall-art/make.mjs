/**
 * «فایروال»: draws the pictures of the game once, ahead: themes/kmpr/public/images/firewall/*.webp and javascript/games/engines/firewall/atlas.js.
 *   ~/.claude/janitor/heavy node tools/firewall-art/make.mjs [--look=<folder>]     (--look also writes png files to look at)
 * Why files and no SVG in the game: every phone shows the same letters and lines, and nothing has to be drawn while the page starts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import * as A from './art.mjs';
import { PLACES, FAR, OVER } from './places.mjs';
const HERE = import.meta.dirname, THEME = path.join(HERE, '../../themes/kmpr'), OUT = path.join(THEME, 'public/images/firewall'), look = (process.argv.find((a) => a.startsWith('--look=')) || '').split('=')[1];
const pp = createRequire(path.join(HERE, '../korosh-qc/package.json'))('puppeteer-core');
const STEPS = [-6, 8, 22, 36, 50, 64, 78, 90], box = (inner, x, y, w, h, k = 1) => A.svg(Math.round(w * k), Math.round(h * k), inner, `${x} ${y} ${w} ${h}`);
const PB = [-250, -410, 380, 430]; // the box every person is drawn in
const person = (who, side, k) => ({ k, box: PB, svg: box(A.lit(who, side, ''), ...PB, k) });
const aims = (n, f, side, k) => Object.fromEntries([...STEPS.map((down, i) => [`${n}_aim${i}`, person(f({ pose: 'stand', to: 'us', down }), side, k)]), [`${n}_low`, person(f({ pose: 'stand', to: [-10, 52] }), side, k)]]);
const runs = (n, f, side, k) => ({ [`${n}_run0`]: person(f({ pose: 'run', to: [-10, 52] }), side, k), [`${n}_run1`]: person(f({ pose: 'run2', to: [-10, 52] }), side, k) });
const agent = (o) => A.agent(undefined, o), gangster = (o) => A.gangster(undefined, o), boss = (o) => A.gangster(A.RED, o);
const free = (svg, x, y, w, h, k) => ({ k, box: [x, y, w, h], svg: box(svg, x, y, w, h, k) });
const SHEETS = {
	people: { ...aims('agent', agent, 'cold', 1.3), ...aims('gangster', gangster, 'warm', 1.3), ...runs('agent', agent, 'cold', 1.1), ...runs('gangster', gangster, 'warm', 1.1), bomber_up: person(A.bomber(true), 'warm', 1.3), bomber_low: person(A.bomber(false), 'warm', 1.3), courier_run0: person(A.courier('run'), 'warm', 1.1), courier_run1: person(A.courier('run2'), 'warm', 1.1), plate: free(A.lit(A.plate(), 'cold', ''), -84, -138, 168, 280, 1.3), bomb: free(A.charge(0, 0), -34, -60, 72, 90, 1.6) },
	boss: aims('boss', boss, 'warm', 1.5),
	hero: { ...Object.fromEntries(A.CLOTHES.flatMap((o) => [[`body_${o.id}`, free(A.hero(o.c, o.on), -220, -600, 440, 660, 1)], [`arm_${o.id}`, free(A.heroArm(0, o.c), -100, -100, 580, 200, 1)]])), cover_car: free(A.cover(0, 0), -480, -50, 950, 180, 1), cover_wall: free(A.wall(), -480, -50, 950, 180, 1), sedan: free(A.sedan(), -40, -260, 620, 290, 1), ...Object.fromEntries(Object.entries(OVER).map(([n, o]) => [n, { k: 1, box: o.box.split(' ').map(Number), svg: A.svg(...o.box.split(' ').slice(2).map(Number), o.svg(), o.box) }])), ...Object.fromEntries(A.glyphs.map((c, i) => [`glyph${i}`, { k: 1, box: [0, 0, 40, 40], svg: A.svg(40, 40, `<text x="20" y="32" text-anchor="middle" font-family="Hiragino Sans,monospace" font-weight="700" font-size="32" fill="${i % 3 ? '#34d399' : '#8ff5cd'}">${c.replace('<', '&lt;')}</text>`) }])) },
};

const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox'] });
try {
	const page = await b.newPage(); await page.goto('about:blank');
	/** pictures side by side on one sheet, each cut to what is really drawn */
	const sheet = (list) => page.evaluate(async (list) => {
		const got = [];
		for (const [name, svg, k] of list) {
			const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(svg); await i.decode();
			const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0);
			const d = x.getImageData(0, 0, c.width, c.height).data; let l = c.width, r = 0, t = c.height, bt = 0;
			for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) if (d[(yy * c.width + xx) * 4 + 3] > 3) { if (xx < l) l = xx; if (xx > r) r = xx; if (yy < t) t = yy; if (yy > bt) bt = yy; }
			got.push({ name, k, c, l, t, w: r - l + 1, h: bt - t + 1 });
		}
		got.sort((a, q) => q.h - a.h); let X = 2, Y = 2, row = 0; const W = 2040;
		for (const g of got) { if (X + g.w + 2 > W) { X = 2; Y += row + 2; row = 0; } g.X = X; g.Y = Y; X += g.w + 2; row = Math.max(row, g.h); }
		const all = document.createElement('canvas'); all.width = W; all.height = Y + row + 2; const a = all.getContext('2d'); for (const g of got) a.drawImage(g.c, g.l, g.t, g.w, g.h, g.X, g.Y, g.w, g.h);
		const url = (type, q) => all.toDataURL(type, q);
		return { at: got.map((g) => [g.name, g.X, g.Y, g.w, g.h, g.l, g.t, g.k]), size: [all.width, all.height], webp: url('image/webp', 0.86), png: url('image/png') };
	}, list);
	/** the town steps back: a layer of night over what is drawn (see-through stays see-through); `on` = things in front, baked in exactly as they are laid over somebody */
	const flat = (svg, q, alpha, on = [], w = 0, night = A.VEIL) => page.evaluate(async (svg, q, night, alpha, on, w) => {
		const load = async (s) => { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(s); await i.decode(); return i; }, dim = (x, n) => { x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgb(12 20 40/${n})`; x.fillRect(0, 0, 4000, 4000); x.restore(); };
		const i = await load(svg), c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d', { alpha }); x.drawImage(i, 0, 0); dim(x, night);
		for (const o of on) { const p = await load(o.svg); x.drawImage(p, o.x, o.y, o.w, o.h); }
		let out = c; if (w) { out = document.createElement('canvas'); out.width = w; out.height = (w * c.height) / c.width; out.getContext('2d').drawImage(c, 0, 0, out.width, out.height); }
		return { webp: out.toDataURL('image/webp', q), png: out.toDataURL('image/png') };
	}, svg, q, night, alpha, on, w);
	const inFront = (n) => Object.values(OVER).filter((o) => o.place === n && o.bake).map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.h, svg: A.svg(...o.box.split(' ').slice(2).map(Number), o.svg(), o.box) }));
	fs.mkdirSync(OUT, { recursive: true }); if (look) fs.mkdirSync(look, { recursive: true });
	const bytes = (u) => Buffer.from(u.split(',')[1], 'base64'), hash = createHash('sha1'), save = (n, r) => { const w = bytes(r.webp); hash.update(w); fs.writeFileSync(path.join(OUT, `${n}.webp`), w); if (look) fs.writeFileSync(path.join(look, `${n}.png`), bytes(r.png)); console.log(n, Math.round(w.length / 1024), 'KB', r.size || ''); };
	const map = {};
	for (const [n, list] of Object.entries(SHEETS)) {
		const r = await sheet(Object.entries(list).map(([k, o]) => [k, o.svg, o.k])); save(n, r);
		for (const [name, X, Y, w, h, l, t, k] of r.at) { const [bx, by] = list[name].box; map[name] = [n, X, Y, w, h, +(bx + l / k).toFixed(1), +(by + t / k).toFixed(1), +(w / k).toFixed(1), +(h / k).toFixed(1)]; }
	}
	for (const n of Object.keys(PLACES)) { if (n !== 'metro') save(`${n}-far`, await flat(A.svg(1920, 1080, FAR[n]()), 0.8, false)); save(n, await flat(A.svg(1920, 1080, PLACES[n]()), 0.84, n !== 'metro', inFront(n))); save(`map-${n}`, await flat(A.svg(1920, 1080, FAR[n]() + PLACES[n]()), 0.8, false, [], 480, 0.25)); }
	const muzzles = Object.fromEntries(['agent', 'gangster'].map((k) => [k, STEPS.map((d) => A.muzzleAt(k, d).map((x) => +x.toFixed(1)))]));
	fs.writeFileSync(path.join(THEME, 'javascript/games/engines/firewall/atlas.js'), `/** Written by tools/firewall-art/make.mjs: where each picture is on its sheet: [sheet, x, y, w, h, and in the units of the drawing: left, top, width, height]. */\nexport const REV = '${hash.digest('hex').slice(0, 8)}', STEPS = ${JSON.stringify(STEPS)}, HS = ${A.HS}, GLYPHS = ${A.glyphs.length};\n/** Where the bullet leaves the gun, for every step the arm can take. */\nexport const MUZZLES = ${JSON.stringify(muzzles)};\nexport const OVER = ${JSON.stringify(Object.fromEntries(Object.entries(OVER).map(([n, o]) => [n, [o.x, o.y, o.w, o.h]])))};\nexport const AT = {\n${Object.entries(map).map(([k, v]) => `\t${k}: ${JSON.stringify(v)},`).join('\n')}\n};\n`);
} finally { await b.close(); }
