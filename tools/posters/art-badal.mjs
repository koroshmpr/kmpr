#!/usr/bin/env node
// Pictures of «بدلکار», drawn by the game's own files:
//   node art-badal.mjs            → figures/cut-scene.webp (1600×1000, behind the poster) and the two screenshots of the game page
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), T = path.join(HERE, '../../themes/kmpr/'), E = path.join(T, 'javascript/games/engines/badal/');
const esbuild = createRequire(path.join(T, 'x.js'))('esbuild'), pp = createRequire(path.join(HERE, '../korosh-qc/node_modules/x.js'))('puppeteer-core');
const src = ['art', 'sets', 'physics', 'people', 'films', 'plan'].map((f) => `export * as ${f} from '${E}${f}.js'`).join('\n');
const out = await esbuild.build({ stdin: { contents: src, resolveDir: T }, bundle: true, format: 'iife', globalName: 'B', write: false });
const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const p = await b.newPage();
p.on('pageerror', (e) => console.log(e.message));
await p.setContent('<body>');
await p.addScriptTag({ content: out.outputFiles[0].text });
const shots = await p.evaluate(() => {
	const { art: A, sets: S, physics: P, people: Q, films, plan } = B;
	/** One scene on a canvas; v = { x, y (centre), z }, ticks = how far the take of the plan has gone. */
	const scene = (g, W, H, id, i, v, ticks, who, plain) => {
		const film = films.FILMS.find((f) => f.id === id), pl = plan.PLAN[id][i], sc = { ...pl, start: [170, 470], g: film.g, sway: film.sway }, m = S.MOODS[film.mood], L = S.paintScene(film, sc, film.scenes[i][4]), t = 1.3;
		const sim = P.take(sc), st = {}, keys = pl.solve.keys;
		sim.launch(...pl.solve.v);
		for (let n = 0, k = 0; n < ticks; n++) { while (keys[k] && keys[k][0] <= n) sim.hold(keys[k++][1]); sim.step(); A.posture(sim.s, st, 1 / 120, sim.s.t, 0); }
		const sk = Math.max(W / S.SKY[0], H / S.SKY[1]) * (v.over || 1.1);
		g.save();
		g.beginPath(); g.rect(0, 0, W, H); g.clip();
		g.drawImage(L.sky.c, -W * (v.sx ?? 0.05), -H * (v.sy ?? 0), S.SKY[0] * sk, S.SKY[1] * sk);
		g.translate(W / 2, H / 2); g.scale(v.z, v.z); g.translate(-v.x, -v.y);
		g.drawImage(L.set.c, -L.pad, -L.up, L.set.w, L.set.h);
		for (const q of sim.props) { if (q.type === 'bar') { S.bar(g, q, film, m, t, q.x, sim.s.bar === q ? 1 : 0); A.grip(g, q.x, q.y + (sim.s.bar === q ? 7 : 0), t, false); } if (q.type === 'reel' && !q.off) A.reel(g, q.x, q.y, t); if (q.type === 'break') S.breakable(g, q, film, t); if (q.type === 'awn') S.awning(g, { ...q, hit: -9 }, m, t); if (q.type === 'goal' && q.kind === 'hoz') A.water(g, q, t); }
		const cw = S.crew(sc);
		if (!plain) { A.camera(g, cw.cam, sc.ground, t, 0.2); A.director(g, cw.dir, sc.ground, t, 'shout', Q.DIRECTORS[id]); A.hero(g, A.posture(sim.s, st, 0.001, sim.s.t, 0), Q.ACTORS[who], { dir: sim.s.dir, mood: 'fly', t, hang: sim.s.mode === 'swing' }); }
		g.restore();
	};
	const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
	const shot = canvas(1600, 1000), g = shot.getContext('2d');
	scene(g, 1600, 1000, 'spiel', 0, { x: 455, y: 432, z: 1.72, sx: 0.07, sy: 0.02 }, 106, 'stunt');
	const pic = canvas(1600, 1000), q = pic.getContext('2d');
	scene(q, 1600, 1000, 'spiel', 0, { x: 250, y: 380, z: 1.6, over: 1.35, sx: 0.33, sy: 0.02 }, 0, 'stunt', true);
	q.fillStyle = A.lin(q, 0, 560, 0, 1000, 'rgba(70,24,66,0)', 'rgba(70,24,66,.62)');
	q.fillRect(0, 0, 1600, 1000);
	q.save(); q.translate(520, 420); q.scale(4.5, 4.5); q.rotate(-0.12);
	A.hero(q, A.posture({ mode: 'fly', x: 0, y: 0, a: 0.3, vy: -200, dir: 1 }, {}, 1, 1.3, 0), Q.ACTORS.stunt, { dir: 1, mood: 'fly', t: 1.3 });
	q.restore();
	[['chaplin', 110, 868, 3.5, 'shout'], ['taran', 322, 896, 3.6, 'cross'], ['spiel', 545, 880, 3.8, 'shout'], ['scorse', 772, 900, 3.6, 'cool'], ['burton', 985, 890, 3.6, 'dizzy']].forEach(([id, x, y, z, mood]) => { q.save(); q.translate(x, y); q.scale(z, z); q.shadowColor = 'rgba(50,14,50,.4)'; Q.head(q, Q.DIRECTORS[id], { mood, t: 1.2 }); q.restore(); });
	const small = canvas(800, 500);
	small.getContext('2d').drawImage(shot, 0, 0, 800, 500);
	return [pic.toDataURL('image/webp', 0.92), shot.toDataURL('image/webp', 0.86), small.toDataURL('image/webp', 0.86)];
});
const img = path.join(T, 'public/images/arcade/shots/');
[path.join(HERE, 'figures/cut-scene.webp'), img + 'cut-scene-wide.webp', img + 'cut-scene.webp'].forEach((f, i) => fs.writeFileSync(f, Buffer.from(shots[i].split(',')[1], 'base64')));
await b.close();
