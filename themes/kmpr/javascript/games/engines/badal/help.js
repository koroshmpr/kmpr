/**
 * «بدلکار» — the helping hand between the finger and the stunt. It only gives inputs (hold / let go) that the player could have given
 * himself, and they are recorded like his own: the physics, the server and old takes stay as they are.
 *   · near a bar he grabs it by himself, and above a roof he curls up in time to roll: the player aims, lets go and jumps
 *   · one tap lets go: at the next moment that carries him on, if there is one soon
 *   · ahead(): where he would fly if he let go now, and what that is worth
 */
import { DT, REACH, norm, wished } from './physics.js';

/** By level of the director 1–5: seconds of the way that are shown, slow motion while he swings, ticks that he waits after a tap for a good moment. */
export const EASY = { see: [0, 2.6, 2.2, 1.5, 1.05, 0.8], slow: [0, 0.3, 0.33, 0.38, 0.43, 0.48], wait: [0, 110, 110, 90, 64, 44] };

const inReach = (sim, now) => {
	const s = sim.s;
	for (const p of sim.props) {
		if (p.type !== 'bar' || (p === s.lastBar && s.t - s.barT < 0.45)) continue;
		const x = s.x + s.vx * DT - p.x, y = s.y + s.vy * DT - p.y;
		if (x * x + y * y > (REACH - 1) * (REACH - 1)) continue;
		// at arm's length, or as near as he will come: from there the swing carries best
		if (!now || x * x + y * y < 62 * 62 || x * s.vx + y * s.vy >= 0) return p;
	}
	return null;
};
/** A roof just under him that he would hit too hard or lying down. */
const roofUnder = (sim) => {
	const s = sim.s;
	if (s.vy <= 0) return false;
	const foot = s.y + 40, to = foot + s.vy * DT * 5;
	return sim.props.some((p) => p.type === 'roof' && !p.no && s.x + s.vx * DT * 3 > p.x - 4 && s.x < p.x + p.w + 4 && foot <= p.y + 12 && to >= p.y && (s.vy > 730 || Math.abs(norm(s.a)) > 0.9));
};

/** Call act() before every step; press(on) is what records the input and gives it to the stunt. */
export function helper(sim, press) {
	const h = { auto: null, act() {
		const s = sim.s;
		if (s.mode === 'fly') {
			if (!s.hold) {
				if (inReach(sim, true)) { h.auto = 'bar'; press(true); } else if (roofUnder(sim)) { h.auto = 'roof'; press(true); }
			} else if ((h.auto === 'bar' && !inReach(sim)) || (h.auto === 'roof' && !roofUnder(sim))) { h.auto = null; press(false); }
		} else if (s.mode === 'run' && h.auto === 'roof') { h.auto = null; press(false); }
	} };
	return h;
}

/**
 * What comes when he lets go now (or leaps with v): { good: 0 falls · 1 safe or on to the next thing · 2 also what the director wants, path: [[x, y]…] }
 * It ends where the player has the next word: on another bar, on a roof, in the goal.
 */
export function ahead(sim, wish, v, sec = 3, every = 6) {
	const f = sim.fork(), path = [], s = f.s, first = s.bar, from = s.x, had = sim.log.length ? wishes(sim.log, wish) : 0;
	const h = helper(f, (on) => f.hold(on));
	if (v) f.launch(...v); else f.hold(false);
	let good = 0, to = null;
	for (let n = 1; n < sec / DT; n++) {
		h.act();
		f.step();
		if (n % every === 0) path.push([s.x, s.y]);
		if (s.mode === 'swing') { to = s.bar; good = s.bar !== first && s.bar.x > from - 60 ? 1 : 0; break; }
		if (s.mode === 'run') { good = s.roof.x > from || s.roof.look === 'b' ? 1 : 0; to = s.roof; break; }
		if (s.mode === 'done') { good = s.ok ? 1 : 0; to = s.goal || null; break; }
		if (s.mode === 'rag') break;
	}
	if (good && (wishes(f.log, wish) > 0 || had >= (wish.n || 1))) good = 2;
	return { good, path, to: to ? to.i : -1, reels: f.log.filter((e) => e.what === 'reel').length };
}
const wishes = (log, w) => { let n = 0; while (n < 9 && wished(log, { ...w, n: n + 1 })) n++; return n; };
