#!/usr/bin/env node
/**
 * «بدلکار»: finds the positions of everything in the scenes → themes/kmpr/javascript/games/engines/badal/plan.js
 *   node badal.design.mjs [film ids…]      (others keep their place; three processes share the work, about 5 s a scene at most)
 * A stuntman leaps at random; whatever the recipe of the scene asks for is put where he happens to be. So a take that works, with the
 * wish and the three reels, always exists. Among many tries the one is kept whose tolerance suits the director: the same take is
 * repeated with a shaking hand, and the share that still lands is how easy the scene is.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), E = path.join(HERE, '../../../themes/kmpr/javascript/games/engines/badal/');
const { take, DT, POWER, wished } = await import(E + 'physics.js');
const { FILMS } = await import(E + 'films.js');
const { DIRECTORS } = await import(E + 'people.js');
const EASE = [0, 0.62, 0.48, 0.36, 0.27, 0.19];
const GOAL = [0, 290, 250, 215, 185, 165];
const why = {}, tally = (w) => { why[w] = (why[w] || 0) + 1; return null; };
let seed = 1;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const R = (a, b) => a + rnd() * (b - a);
const WHAT = { b: 'grab', a: 'bounce', x: 'break', f: 'birds', w: 'wind', r: 'foot' };
const START = [170, 470];

/** Plays inputs on a scene: { v:[vx,vy], keys:[[tick, hold]…] } */
export const play = (scene, inp, keep) => {
	const sim = take(scene), track = [];
	sim.launch(...inp.v);
	let k = 0;
	for (let n = 0; n < 2400 && sim.s.mode !== 'done' && sim.s.mode !== 'rag'; n++) {
		while (k < inp.keys.length && inp.keys[k][0] <= n) sim.hold(inp.keys[k++][1]);
		sim.step();
		if (keep) track.push([sim.s.x, sim.s.y, sim.s.mode]);
	}
	return { ...sim, track };
};
function grow(film, sc, level) {
	const recipe = sc[2], kind = sc[3], w = GOAL[level] * (kind === 'truck' ? 1.12 : 1);
	const scene = { start: START, ground: 99999, props: [{ type: 'roof', x: -400, y: 470, w: 620, h: 9999, look: 'a' }], g: film.g, sway: film.sway };
	const an = R(-1.15, -0.35), sp = R(520, POWER);
	const v = [Math.cos(an) * sp, Math.sin(an) * sp];
	let sim, s, n, keys, lx;
	/** Back to a moment: the same take again with the things and inputs so far. */
	const again = (m) => {
		sim = take({ ...scene, props: m.props });
		s = sim.s;
		keys = m.keys.map((k) => [...k]);
		sim.launch(...v);
		let k = 0;
		for (n = 0; n < m.n; n++) { while (k < keys.length && keys[k][0] <= n) sim.hold(keys[k++][1]); sim.step(); }
		while (k < keys.length && keys[k][0] <= n) sim.hold(keys[k++][1]);
		lx = m.lx;
	};
	const clean = () => sim.props.map(({ i, off, hit, at, dir, ...p }) => p);
	const hold = (h) => { keys.push([n, h]); sim.hold(h); };
	const go = (sec, stop) => { const to = n + Math.round(sec / DT); while (n < to) { sim.step(); n++; if (s.mode === 'rag' || s.mode === 'done') return false; if (stop && stop()) return true; } return !stop; };
	const add = (p) => { sim.props.push({ ...p, i: sim.props.length, off: false, hit: -9 }); };
	const step = (ch) => {
		const c = ch.toLowerCase();
		if (!go(R(0.32, 0.75))) return false;
		if (s.mode !== 'fly') return false;
		if (s.x < lx + 90) return false;
		if (c === 'b') {
			if (s.vy > 620) return false;
			const a = R(-1.25, -0.2), d = R(46, 66);
			add({ type: 'bar', x: Math.round(s.x + Math.cos(a) * d), y: Math.round(s.y + Math.sin(a) * d) });
			hold(true);
			if (!go(0.04, () => s.mode === 'swing')) return false;
			if (!go(1.5, () => s.a < -0.35 && s.a > -1.25 && s.vx > 150 && s.vy < -60 && rnd() < 0.09)) return false;
			hold(false);
			if (!go(0.02)) return false;
		} else if (c === 'a') {
			if (!go(0.9, () => s.vy > 330)) return false;
			const width = 150, k = R(0.35, 0.65);
			add({ type: 'awn', x: Math.round(s.x - width * k + 6), y: Math.round(s.y + 40), w: width, fall: 14, up: 1.12, push: 40 });
			if (!go(0.12, () => s.vy < 0)) return false;
		} else if (c === 'x') {
			add({ type: 'break', x: Math.round(s.x + s.vx * 0.06 - 18), y: Math.round(s.y + s.vy * 0.06 - 26), w: 64, h: 58 });
			if (!go(0.25, () => sim.log.at(-1)?.what === 'break')) return false;
		} else if (c === 'f') {
			add({ type: 'birds', x: Math.round(s.x + s.vx * 0.06 - 45), y: Math.round(s.y + s.vy * 0.06 - 40), w: 90, h: 80 });
			if (!go(0.25, () => sim.log.at(-1)?.what === 'birds')) return false;
		} else if (c === 'w') {
			if (!go(0.9, () => s.vy > 180)) return false;
			const width = 170;
			add({ type: 'wind', x: Math.round(s.x + 8), y: Math.round(s.y - 260), w: width, h: 620, up: 2500, push: 90 });
			if (!go(1.2, () => s.x > sim.props.at(-1).x + width)) return false;
		} else if (c === 'r') {
			if (!go(0.9, () => s.vy > 210)) return false;
			const roll = s.vy > 640;
			if (roll) return false;
			const x = Math.round(s.x - 50), y = Math.round(s.y + 46);
			add({ type: 'roof', x, y, w: 9999, h: 9999, look: 'b' });
			if (!go(0.12, () => s.mode === 'run')) return false;
			if (!go(R(0.45, 0.85))) return false;
			sim.props.at(-1).w = Math.round(s.x - x + R(26, 60));
			keys.push([n, true], [n + 6, false]);
			sim.hold(true);
			if (!go(0.06)) return false;
			sim.hold(false);
			if (s.mode !== 'fly') return false;
		}
		lx = s.x;
		return true;
	};
	let mark = { props: scene.props, keys: [], n: 0, lx: START[0] };
	for (const ch of recipe) {
		let ok = false;
		for (let t = 0; t < 14 && !ok; t++) { again(mark); ok = step(ch); }
		if (!ok) return tally('step ' + mark.at + ch);
		mark = { props: clean(), keys: keys.map((k) => [...k]), n, lx, at: (mark.at || '') + ch };
	}
	// down into the goal; it stands on the ground, below everything else
	const low = Math.max(470, ...sim.props.filter((p) => p.type !== 'roof' || p.y !== 470).map((p) => (p.type === 'wind' ? 0 : p.y + (p.h && p.h < 900 ? p.h : 40))));
	if (!go(2.2, () => s.vy > 240 && s.y > Math.max(low + 150, 672))) return tally('fall');
	if (s.y > low + 420 || s.x < lx + 110) return tally('goal place');
	if (s.y - 470 < 200) return tally('goal high');
	const y = Math.round(s.y + (kind === 'mat' || kind === 'truck' ? 0 : -22)), k = R(0.42, 0.58);
	const props = sim.props.map(({ i, off, hit, at, dir, ...p }) => ({ ...p, ...(p.h > 9000 ? { h: 1600 } : {}) }));
	const goal = { type: 'goal', x: Math.round(s.x - w * k), y, w: Math.round(w), kind };
	const ground = y + (kind === 'mat' ? 74 : kind === 'truck' ? 96 : 28);
	props.push(goal);
	const out = { ground, start: START, g: film.g, sway: film.sway, props, w: Math.round(goal.x + goal.w + 160) };
	return { scene: out, inp: { v, keys } };
}
const clash = (sc) => {
	const box = (p) => (p.type === 'bar' ? [p.x - 40, p.y - 40, 80, 80] : p.type === 'goal' ? [p.x - 20, p.y - 60, p.w + 40, 200] : p.type === 'awn' ? [p.x - 6, p.y - 10, p.w + 12, 50] : p.type === 'wind' ? null : p.type === 'roof' ? [p.x, p.y - 60, p.w, 3000] : [p.x, p.y, p.w, p.h]);
	const b = sc.props.map(box).filter(Boolean);
	for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const [p, q] = [b[i], b[j]]; if (p[0] < q[0] + q[2] && q[0] < p[0] + p[2] && p[1] < q[1] + q[3] && q[1] < p[1] + p[3]) return true; }
	return sc.props.some((p) => p.y < -560) || sc.w > 2500 || sc.ground > 2000;
};
const gauss = () => { let a = 0; for (let i = 0; i < 6; i++) a += rnd(); return (a - 3) / 0.7071; };
export const shaky = (scene, inp, N = 240, wish) => {
	let ok = 0, wi = 0;
	for (let i = 0; i < N; i++) {
		const a = Math.atan2(inp.v[1], inp.v[0]) + gauss() * 0.045, sp = Math.hypot(...inp.v) * (1 + gauss() * 0.03);
		const keys = inp.keys.map(([t, h]) => [Math.max(0, Math.round(t + gauss() * 5)), h]).sort((x, y) => x[0] - y[0]);
		const r = play(scene, { v: [Math.cos(a) * sp, Math.sin(a) * sp], keys });
		if (r.s.ok) { ok++; if (wish && wished(r.log, wish)) wi++; }
	}
	return [ok / N, wi / N];
};
export const seedAt = (n) => (seed = n);
/** judge(scene, inp, wish) → { p, inp } replaces the shaking hand (badal.hand.mjs: a player with the helping hand); ms = time for one scene. */
export function design(film, sc, level, tries, { judge, want = EASE[level], ms = 5000 } = {}) {
	const caps = [...sc[2]].filter((c) => c < 'a'), wish = { what: WHAT[caps[0].toLowerCase()], n: caps.length };
	if (new Set(caps).size > 1) throw new Error(`${film.id}: one kind of wish in a scene`);
	let best = null, bestQ = 9, found = 0;
	const end = Date.now() + ms;
	for (let i = 0; i < tries && (judge || found < 40) && Date.now() < end; i++) {
		const g = grow(film, sc, level);
		if (!g) continue;
		if (clash(g.scene)) { tally('clash'); continue; }
		// three reels on the way, well apart
		const r0 = play(g.scene, g.inp, true);
		if (!r0.s.ok || r0.s.lucky || !wished(r0.log, wish)) { tally('replay'); continue; }
		const T = r0.track.map((q, k) => [k, ...q]).filter((q) => q[3] === 'fly' && q[1] > START[0] + 110), reels = [];
		if (T.length < 60) continue;
		for (const f of [0.12, 0.5, 0.86]) {
			for (let t = 0; t < 30; t++) {
				const q = T[Math.min(T.length - 1, Math.max(0, Math.floor(T.length * (f + R(-0.1, 0.1)))))], x = Math.round(q[1] + R(-16, 16)), y = Math.round(q[2] + R(-16, 16));
				if (reels.some((p) => Math.hypot(p.x - x, p.y - y) < 170) || g.scene.props.some((p) => (p.type === 'bar' && Math.hypot(p.x - x, p.y - y) < 75) || (p.type === 'goal' && y > p.y - 60 && x > p.x - 20 && x < p.x + p.w + 20))) continue;
				reels.push({ type: 'reel', x, y });
				break;
			}
		}
		if (reels.length < 3) { tally('reels'); continue; }
		g.scene.props.push(...reels);
		const full = play(g.scene, g.inp);
		if (!full.s.ok || full.log.filter((e) => e.what === 'reel').length < 3) { tally('reels miss'); continue; }
		found++;
		const mark = judge && judge(g.scene, g.inp, wish), p = judge ? mark.p : shaky(g.scene, g.inp, 140)[0];
		if (judge && p < 0) continue;
		if (judge) g.inp = mark.inp;
		const q = Math.abs(p - want);
		if (q < bestQ) { bestQ = q; best = { ...g, wish, p }; if (q < 0.025) break; }
	}
	return best;
}
const main = process.argv[1] === fileURLToPath(import.meta.url);
if (main && process.argv[2] === '--part') {
	const [, , , k, n, ...only] = process.argv, out = {};
	let no = 0;
	for (const f of FILMS) f.scenes.forEach((sc, i) => {
		if ((only.length && !only.includes(f.id)) || no++ % n !== +k) return;
		const level = DIRECTORS[f.id].level;
		seed = 1000 + FILMS.indexOf(f) * 77 + i * 7;
		const d = design(f, sc, level, 1e7);
		console.error(f.id, i + 1, sc[2], d ? `ease ${d.p.toFixed(2)} (wanted ${EASE[level]}) w ${d.scene.w} ground ${d.scene.ground}` : 'NOTHING FOUND');
		if (process.env.WHY) console.error(JSON.stringify(why));
		if (d) (out[f.id] ||= {})[i] = { w: d.scene.w, ground: d.scene.ground, wish: d.wish, ease: Math.round(d.p * 100) / 100, props: d.scene.props, solve: { v: d.inp.v.map((x) => Math.round(x * 1000) / 1000), keys: d.inp.keys } };
	});
	process.stdout.write(JSON.stringify(out));
} else if (main) {
	const { spawn } = await import('child_process'), N = 3, F = E + 'plan.js';
	const old = fs.existsSync(F) ? (await import(F)).PLAN : {};
	const parts = await Promise.all(Array.from({ length: N }, (_, k) => new Promise((ok) => { let o = ''; const c = spawn(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), '--part', k, N, ...process.argv.slice(2)], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', (d) => (o += d)); c.on('close', () => ok(JSON.parse(o || '{}'))); })));
	const out = {};
	for (const f of FILMS) out[f.id] = f.scenes.map((_, i) => parts.map((p) => p[f.id]?.[i]).find(Boolean) || old[f.id]?.[i] || null);
	const js = JSON.stringify(out).replace(/"([a-z]+)":/gi, '$1:').replace(/"/g, "'").replace(/\],([a-z]+):\[\{/g, '],\n\t$1:[{').replace(/\{w:/g, '\n\t\t{w:');
	fs.writeFileSync(F, `/** «بدلکار» — where everything stands. GENERATED by tools/game-qc/new-games/badal.design.mjs from films.js; do not edit. */\nexport const PLAN = ${js};\n`);
	console.log(Math.round(fs.statSync(F).size / 1024), 'KB, missing:', FILMS.flatMap((f) => out[f.id].map((x, i) => (x ? '' : f.id + (i + 1)))).filter(Boolean).join(' ') || 'none');
}
