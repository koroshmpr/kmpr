/**
 * «فایروال»: the rules played by robots, in plain node, without a browser.
 *   node firewall.sim.mjs [--seeds=40] [--v]
 * plain   somebody with ordinary hands: half a second to see, misses, sometimes ducks too late — must be able to win every stage
 * idle    does nothing, noload   never ducks: they may never win. still   only stands, shoots and loads: enough for the first stages, by luck in the middle, never later
 * quick   nearly perfect: its points per second and per run must stay under the caps of kmpr_game_engines()
 */
import { readFileSync } from 'fs';
import { STAGES, createSim, makeView, rng } from '../../../themes/kmpr/javascript/games/engines/firewall/rules.js';
const arg = (k, d) => +((process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d), SEEDS = arg('seeds', 40), VERB = process.argv.includes('--v');
const VIEWS = { p360: [360, 651, 1], p390: [390, 755, 1], l844: [790, 361, 1], t768: [768, 940, 1], d1280: [1280, 714, 0] };

export function robot(kind, seed) {
	const r = rng(seed * 31 + 7), H = { plain: { see: 0.5, move: 0.34, miss: 0.2, slip: 0.16 }, weak: { see: 0.72, move: 0.5, miss: 0.34, slip: 0.3 }, quick: { see: 0.16, move: 0.13, miss: 0, slip: 0 }, still: { see: 0.5, move: 0.34, miss: 0.2, slip: 0 }, noload: { see: 0.3, move: 0.25, miss: 0.05, slip: 0 } }[kind];
	let wait = 0, seen = new Map(), safe = new Map(), last = null;
	return (S, dt) => {
		if (kind === 'idle') return;
		const g = S.g, v = S.view, defend = kind !== 'still' && kind !== 'noload'; wait -= dt;
		for (const f of g.foes) if (!seen.has(f.id)) seen.set(f.id, g.t);
		if (defend) {
			// what comes: a bomb → another place; a sweep or two at once → duck; one shooter → dodge or duck
			const slip = (id) => { if (!safe.has(id)) safe.set(id, r() < H.slip); return safe.get(id); };
			const bomb = g.bombs.find((b) => b.t > b.T * 0.55 && Math.abs(g.hx - b.tx) < v.lane * 0.7 && !slip(b.id));
			if (bomb) { S.duck(false); S.dodge(g.lane > 0 ? -1 : g.lane < 0 ? 1 : r() < 0.5 ? -1 : 1); }
			const soon = g.foes.filter((f) => (f.st === 'aim' && f.need - f.t < 0.2 && f.kind !== 'bomber' && f.way !== 'bomb') || (f.st === 'fire' && f.kind !== 'bomber' && f.way !== 'bomb')).filter((f) => !slip(`${f.id}.${f.n}`)), fly = g.shots.filter((b) => !slip(b.vol) && Math.abs(g.hx - b.tx) < v.near && b.t > 0.2);
			if (soon.length || fly.length) { S.duck(true); wait = Math.max(wait, 0.12); return; }
			if (!g.shots.length) S.duck(false);
		}
		if (g.phase !== 'play' || g.duck > 0.3) return;
		if (kind !== 'noload' && (g.ammo === 0 || (g.ammo < 4 && !g.foes.length))) { S.duck(true); S.duck(false); return; }
		if (wait > 0) return;
		const list = g.foes.filter((f) => g.t - seen.get(f.id) > H.see && (f.kind !== 'shield' || ['aim', 'fire', 'hold'].includes(f.st)) && f.spot && f.in > 0.6).map((f) => [f, S.foeAt(f)]).filter(([, p]) => p.x > 20 && p.x < v.W - 20);
		const b = g.bombs[0];
		if (b && kind !== 'still' && b.t > 0.3) { const p = S.bombAt(b); wait = H.move; S.shoot(p.x + (r() < H.miss ? 200 : 0), p.y); return; }
		if (!list.length) return;
		const [f, p] = list.sort((a, c) => (c[0].st === 'aim') - (a[0].st === 'aim') || c[0].t - a[0].t)[0], head = r() < 0.3, off = r() < H.miss ? 95 * p.s * (r() < 0.5 ? -1 : 1) + 40 : 0;
		if (last !== f.id) { last = f.id; wait = H.move; return; }
		wait = H.move * 0.6 + 0.12; S.shoot(p.x + off, p.y - (head ? 300 : 210) * p.s);
	};
}
export function play(plan, view, kind, seed, limit = 420, o = {}) {
	const log = {}, S = createSim(plan, view, seed, (n, d) => { log[n] = (log[n] || 0) + 1; if (n === 'hurt') { const why = d === 'bomb' ? d : `${S.g.S.hp ? 'boss ' : ''}shot`; log[why] = (log[why] || 0) + 1; } }, o), bot = robot(kind, seed), dt = 1 / 60; let t = 0;
	while (t < limit && !log.wonover && !log.lostover) { bot(S, dt); S.step(dt); t += dt; }
	return { won: S.g.phase === 'won', lost: S.g.phase === 'lost', t, S, log, g: S.g };
}
let bad = 0; const ok = (c, what, more = '') => { if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${what}${more ? ` — ${more}` : ''}`); };
const avg = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
if (process.argv[1].endsWith('firewall.sim.mjs')) {
	const caps = readFileSync(new URL('../../../themes/kmpr/inc/games.php', import.meta.url), 'utf8').match(/'firewall'\s*=> array\([^)]*'max' => (\d+), 'pps' => (\d+), 'min_ms' => (\d+)/);
	for (const [name, [w, h, touch]] of Object.entries(VIEWS)) {
		const v = makeView(w, h), row = [], cheats = [];
		STAGES.forEach((P, n) => {
			const run = (kind, k = SEEDS) => Array.from({ length: k }, (_, i) => play(P, v, kind, i + 1 + n * 1000));
			const a = run('plain'), won = a.filter((x) => x.won), weak = run('weak', Math.ceil(SEEDS / 2));
			row.push({ n: n + 1, won: won.length / a.length, weak: weak.filter((x) => x.won).length / weak.length, t: avg(won.map((x) => x.t)), hurts: avg(a.map((x) => x.g.hurts)), acc: avg(a.map((x) => x.S.acc)), stars: avg(won.map((x) => x.S.stars().filter(Boolean).length)), dodged: avg(a.map((x) => x.g.dodged)), score: avg(won.map((x) => x.g.score)) });
			for (const kind of ['idle', 'noload', 'still']) { const l = run(kind, Math.ceil(SEEDS / 4)); const w = l.filter((x) => x.won).length; if (w && (kind !== 'still' || w / l.length > ([1, 1, 1, 0.5, 0.34, 0.34, 0.34][n] ?? 0.15))) cheats.push(`${kind} ${n + 1}: ${w}/${l.length}`); if (kind === 'idle' && !l.every((x) => x.lost)) cheats.push(`idle ${n + 1} never ends`); }
		});
		if (VERB) for (const r of row) console.log('   ', name, Object.entries(r).map(([k, x]) => `${k} ${+x.toFixed(2)}`).join('  '));
		ok(row.every((r) => r.won >= 0.7), `${name}: ordinary hands can win every stage`, row.map((r) => Math.round(r.won * 100)).join(' '));
		const help = STAGES.map((P, n) => { const l = Array.from({ length: Math.ceil(SEEDS / 2) }, (_, i) => play(P, v, 'weak', i + 7 + n * 1000, 420, { ease: 1.65 })); return l.filter((x) => x.won).length / l.length; }); ok(help.every((x) => x >= 0.4), `${name}: slow hands win too, with the time they get after losses`, help.map((x) => Math.round(x * 100)).join(' '));
		ok(row.every((r) => r.t > 22 && r.t < 130), `${name}: a stage takes about a minute`, row.map((r) => Math.round(r.t)).join(' '));
		ok(avg(row.slice(0, 3).map((r) => r.hurts)) < avg(row.slice(7).map((r) => r.hurts)), `${name}: it gets harder`, row.map((r) => r.hurts.toFixed(1)).join(' '));
		ok(!cheats.length, `${name}: nobody wins without ducking, dodging and loading`, cheats.join(', '));
		const free = Array.from({ length: 12 }, (_, i) => play({ free: true }, v, 'plain', i + 50, 1500)), fast = Array.from({ length: 4 }, (_, i) => play({ free: true }, v, 'quick', i + 90, 900));
		ok(free.every((x) => x.lost), `${name}: the endless game ends`, `waves ${free.map((x) => x.g.i + 1).join(' ')}, points ${Math.round(avg(free.map((x) => x.g.score)))}, ${Math.round(avg(free.map((x) => x.t)))} s`);
		const pps = Math.max(...fast.map((x) => x.g.score / x.t)), top = Math.max(...fast.map((x) => x.g.score));
		ok(caps && pps * 1.5 < +caps[2] && top < +caps[1], `${name}: a nearly perfect robot stays under the caps`, `${pps.toFixed(0)} points a second, ${top} in ${Math.round(Math.max(...fast.map((x) => x.t)))} s, wave ${Math.max(...fast.map((x) => x.g.i + 1))}, caps ${caps && caps.slice(1)}`);
	}
	console.log(bad ? `${bad} FAILED` : 'all passed'); process.exitCode = bad ? 1 : 0;
}
