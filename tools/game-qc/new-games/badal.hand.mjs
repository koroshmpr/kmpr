#!/usr/bin/env node
/**
 * «بدلکار»: how hard it is for a person, before and after the helping hand (help.js), and new coach takes for the films.
 *   node badal.hand.mjs           a modelled player on all scenes: share of takes that land, by level, old way and new way
 *                                 (--part=0/3 for a third of the scenes, --n=30 for more takes of each)
 *   node badal.hand.mjs --solve   the same after the player has found a good aim; --write puts these takes into plan.js (`solve`, shown by the coach)
 *   node badal.hand.mjs --rebuild films|pool    builds the scenes that are too hard for a player anew (3–4 minutes; the scenes of today and tomorrow stay)
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const E = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../themes/kmpr/javascript/games/engines/badal/');
const { take, DT, POWER, rate, replay } = await import(E + 'physics.js');
const { helper, ahead, EASY } = await import(E + 'help.js');
const { FILMS } = await import(E + 'films.js');
const { PLAN } = await import(E + 'plan.js');
const { POOL } = await import(E + 'pool.js');
const { DIRECTORS } = await import(E + 'people.js');
let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const gauss = () => { let a = 0; for (let i = 0; i < 6; i++) a += rnd(); return (a - 3) / 0.7071; };
const START = [170, 470];
const all = [...FILMS.flatMap((f) => PLAN[f.id].map((p, i) => ({ id: f.id + (i + 1), lv: DIRECTORS[f.id].level, sc: { ...p, start: START, g: f.g, sway: f.sway } }))), ...POOL.map((p, i) => ({ id: 'pool' + i, lv: p.lv, sc: { ...p, start: START } }))];
const r3 = (x) => Math.floor(x * 1000 + 0.5) / 1000;

/** The old way: he must hold near the bar and let go in time; a hand is about 60 ms off, at 0.92 of real time (0.42 before a grab at level 1–2). */
function old(q, aim) {
	const { v, keys } = q.sc.solve, a = Math.atan2(v[1], v[0]) + gauss() * aim, sp = Math.min(POWER, Math.hypot(...v) * (1 + gauss() * aim * 0.8));
	let last = 0;
	const k = keys.map(([t, h]) => [(last = Math.max(last, Math.round(t + gauss() * 0.06 * 120 * (h && q.lv < 3 ? 0.42 : 0.92)))), h]);
	return replay(q.sc, { v: [Math.cos(a) * sp, Math.sin(a) * sp], keys: k });
}
/** The new way: he picks among aims whose shown way is good, and taps about 0.27 s (±0.09) after the way turned green; on a roof he jumps near the edge. */
export function hand(q, { aim = 0.05, late = 0.27, off = 0.09, v0 = q.sc.solve.v, greedy = false } = {}) {
	const a = Math.atan2(v0[1], v0[0]) + gauss() * aim, sp = Math.min(POWER, Math.hypot(...v0) * (1 + gauss() * aim * 0.8));
	const sim = take(q.sc), keys = [], v = [r3(Math.cos(a) * sp), r3(Math.sin(a) * sp)], press = (on) => { keys.push([sim.s.n, on]); sim.hold(on); }, h = helper(sim, press);
	sim.launch(...v);
	let tap = null, want = 0, edge = null, t0 = 0;
	while (sim.s.mode !== 'done' && sim.s.mode !== 'rag' && sim.s.n < 2400) {
		const s = sim.s;
		if (s.mode === 'swing') {
			edge = null;
			const see = (want || tap === null) && s.n % 3 === 0 ? ahead(sim, q.sc.wish).good : 0;
			if (!t0) t0 = s.n;
			if (tap === null && (see === 2 || (see && s.n > t0 + 150))) tap = s.n + Math.round(Math.max(0.05, late + gauss() * off) * 120 * EASY.slow[q.lv]);
			if (tap !== null && s.n >= tap && !want) want = s.n + EASY.wait[q.lv];
			if (want && (see === 2 || (see && s.n > t0 + 150) || s.n >= want)) { h.auto = null; press(false); tap = null; want = t0 = 0; }
		} else if (s.mode === 'run') {
			edge ??= 34 + gauss() * (greedy ? 20 : 16);
			if (s.dir > 0 && s.x > s.roof.x + s.roof.w - edge && !(s.rolling > 0.12)) { h.auto = null; press(true); press(false); edge = null; }
		}
		h.act();
		sim.step();
	}
	while (sim.s.mode === 'rag') sim.step();
	return { sim, v, keys };
}
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `=${d}`).split('=')[1], N = +arg('n', 14), [PK, PN] = arg('part', '0/1').split('/').map(Number);
/** The aim that a player finds after some tries: a take with three stars that forgives most. */
export function find(q, most = 1200, enough = 7) {
	let best = null, found = 0;
	const [vx, vy] = q.sc.solve.v, end = Date.now() + 1500; // about a minute for all in six processes
	for (let i = 0; i < most && found < enough && Date.now() < end; i++) {
		const r = hand(q, { v0: i % 3 === 2 ? [R(180, 700), R(-690, -120)] : [vx, vy], aim: 0.02 + (i / most) * 0.35, late: 0.1, off: 0.1, greedy: true });
		if (!r.sim.s.ok || r.sim.s.lucky || rate(r.sim, q.sc.wish, q.lv).stars < 3) continue;
		found++;
		let ease = 0;
		for (let k = 0; k < 14; k++) if (hand(q, { v0: r.v, aim: 0.03 }).sim.s.ok) ease++;
		if (!best || ease > best.ease) best = { ease, v: r.v, keys: r.keys };
	}
	return best;
}
const R = (a, b) => a + rnd() * (b - a), mine = all.filter((_, i) => i % PN === PK);
if (process.argv.includes('--find')) {
	const out = {};
	for (const q of mine) { const b = find(q); out[q.id] = b && { v: b.v, keys: b.keys, ease: Math.round((b.ease / 14) * 100) / 100 }; }
	process.stdout.write(JSON.stringify(out));
} else if (process.argv.includes('--redo')) {
	const { design, seedAt } = await import('./badal.design.mjs'), WANT = [0, 0.95, 0.88, 0.78, 0.66, 0.55], KIND = { bar: 'b', awn: 'a', break: 'x', birds: 'f', wind: 'w', roof: 'r' }, OF = { grab: 'b', bounce: 'a', break: 'x', birds: 'f', wind: 'w', foot: 'r' };
	const { today, sceneOf } = await import(E + 'duel.js'), keep = [0, 1].map((d) => 'pool' + sceneOf(today() + d)), out = {}, pool = arg('of', 'films') === 'pool';
	for (const [i, q] of all.filter((x) => x.id.startsWith('pool') === pool).entries()) {
		if (i % PN !== PK || keep.includes(q.id)) continue;
		const b = find(q, 1200, 5), e = b ? b.ease / 14 : -1, base = { props: q.sc.props, wish: q.sc.wish, w: q.sc.w, ground: q.sc.ground };
		if (e >= WANT[q.lv] - 0.14) { out[q.id] = { ...base, ease: e, solve: { v: b.v, keys: b.keys }, was: e }; continue; }
		seed = 77 + i * 131;
		seedAt(900000 + i * 977);
		const recipe = q.sc.props.slice(1).map((p) => KIND[p.type]).filter(Boolean).map((c) => (c === OF[q.sc.wish.what] ? c.toUpperCase() : c)).join(''), film = FILMS.find((f) => (pool ? POOL[+q.id.slice(4)].f : q.id.slice(0, -1)) === f.id);
		const C = OF[q.sc.wish.what].toUpperCase(), make = (rec, ms) => design(film, ['', '', rec, q.sc.props.find((p) => p.type === 'goal').kind, ''], q.lv, 1e7, { want: WANT[q.lv], ms, judge(scene, inp, wish) {
			const c = { lv: q.lv, sc: { ...scene, wish, solve: inp } };
			let star = null, ok = 0;
			for (let k = 0; k < 24; k++) {
				const r = hand(c, { aim: 0.03 });
				if (r.sim.s.ok) ok++;
				if (r.sim.s.ok && !r.sim.s.lucky && !star && rate(r.sim, wish, q.lv).stars === 3) star = r;
				if (k === 7 && (ok < 4 || !star)) return { p: -1 };
			}
			return { p: ok / 24, inp: { v: star.v, keys: star.keys } };
		} });
		let d = make(recipe, 12000);
		// a recipe that nobody can play gives way to a shorter one with the same wish
		for (const rec of [`b${C}`, `${C}b`, `a${C}b`, `a${C}`]) if (Math.max(e, d ? d.p : -1) < 0.4) d = make(rec, 6000) || d;
		console.error(q.id, recipe, e.toFixed(2), '→', d ? d.p.toFixed(2) : 'nothing');
		if (d && d.p > e) out[q.id] = { props: d.scene.props, wish: d.wish, w: d.scene.w, ground: d.scene.ground, ease: d.p, solve: { v: d.inp.v, keys: d.inp.keys }, was: e }; else if (b) out[q.id] = { ...base, ease: e, solve: { v: b.v, keys: b.keys }, was: e };
	}
	process.stdout.write(JSON.stringify(out));
} else if (process.argv.includes('--rebuild')) {
	const { spawn } = await import('child_process'), P = 6, pool = process.argv.includes('pool');
	const parts = await Promise.all(Array.from({ length: P }, (_, k) => new Promise((ok) => { let o = ''; const c = spawn(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), '--redo', `--part=${k}/${P}`, `--of=${pool ? 'pool' : 'films'}`], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', (d) => (o += d)); c.on('close', () => ok(JSON.parse(o || '{}'))); })));
	const got = Object.assign({}, ...parts), T = path.join(E, '../../../../');
	const text = (x) => JSON.stringify(x).replace(/"([a-z]+)":/gi, '$1:').replace(/"/g, "'");
	for (const [id, g] of Object.entries(got)) {
		const old = pool ? POOL[+id.slice(4)] : PLAN[id.slice(0, -1)][+id.at(-1) - 1];
		Object.assign(old, { w: g.w, ground: g.ground, wish: g.wish, props: g.props, solve: g.solve }, pool ? {} : { ease: Math.round(g.ease * 100) / 100 });
	}
	const F = E + (pool ? 'pool.js' : 'plan.js'), head = fs.readFileSync(F, 'utf8').split('\n')[0];
	if (pool) {
		fs.writeFileSync(F, `${head}\nexport const POOL = ${text(POOL).replace(/\{f:/g, '\n\t{f:')};\n`);
		fs.writeFileSync(path.join(T, 'inc/data/badal.json'), JSON.stringify(POOL.map(({ d, w, solve, ...p }) => p)) + '\n');
	} else fs.writeFileSync(F, `${head}\nexport const PLAN = ${text(PLAN).replace(/\],([a-z]+):\[\{/g, '],\n\t$1:[{').replace(/\{w:/g, '\n\t\t{w:')};\n`);
	console.log(Object.keys(got).length, 'scenes, anew:', Object.values(got).filter((g) => g.ease !== g.was).length, 'still hard:', Object.entries(got).filter(([, g]) => g.ease < 0.4).map(([k, g]) => `${k} ${g.ease.toFixed(2)}`).join(' ') || '-');
} else if (process.argv.includes('--solve')) {
	const { spawn } = await import('child_process'), P = 6;
	const parts = await Promise.all(Array.from({ length: P }, (_, k) => new Promise((ok) => { let o = ''; const c = spawn(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), '--find', `--part=${k}/${P}`], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', (d) => (o += d)); c.on('close', () => ok(JSON.parse(o || '{}'))); })));
	const got = Object.assign({}, ...parts), by = {};
	for (const q of all) { const g = got[q.id], b = (by[q.lv] ||= { n: 0, sum: 0, none: [], hard: [] }); b.n++; if (!g) b.none.push(q.id); else { b.sum += g.ease; if (g.ease < 0.4) b.hard.push(q.id); } if (g && !q.id.startsWith('pool')) { const p = PLAN[q.id.slice(0, -1)][+q.id.at(-1) - 1]; p.solve = { v: g.v, keys: g.keys }; p.ease = g.ease; } }
	for (const [lv, b] of Object.entries(by)) console.log(`level ${lv}: ${b.n} scenes, a found aim lands ${Math.round((b.sum / (b.n - b.none.length)) * 100)}%, no three stars: ${b.none.join(' ') || '-'}, hard: ${b.hard.join(' ') || '-'}`);
	if (process.argv.includes('--write')) {
		const js = JSON.stringify(PLAN).replace(/"([a-z]+)":/gi, '$1:').replace(/"/g, "'").replace(/\],([a-z]+):\[\{/g, '],\n\t$1:[{').replace(/\{w:/g, '\n\t\t{w:');
		fs.writeFileSync(E + 'plan.js', fs.readFileSync(E + 'plan.js', 'utf8').split('\n')[0] + `\nexport const PLAN = ${js};\n`);
	}
} else {
	const by = {};
	for (const q of mine) {
		const b = (by[q.lv] ||= { n: 0, old: 0, new: 0, three: 0, bad: [] });
		let o = 0, w = 0, t = 0;
		for (let i = 0; i < N; i++) { if (old(q, 0.05).s.ok) o++; const r = hand(q); if (r.sim.s.ok) w++; if (r.sim.s.ok && rate(r.sim, q.sc.wish, q.lv).stars === 3) t++; }
		b.n++; b.old += o / N; b.new += w / N; b.three += t / N;
		if (w / N < 0.35) b.bad.push(`${q.id} ${Math.round((w / N) * 100)}%`);
	}
	for (const [lv, b] of Object.entries(by)) console.log(`level ${lv}: ${b.n} scenes, lands old ${Math.round((b.old / b.n) * 100)}% → new ${Math.round((b.new / b.n) * 100)}%, three stars ${Math.round((b.three / b.n) * 100)}% ${b.bad.length ? '· hard: ' + b.bad.join(', ') : ''}`);
}
