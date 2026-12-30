/** The robot of «ایرهاکی»: reads the puck with a delay, guards its goal and strikes through the puck when it can get behind it. */
import { CX, H, HIT, MR, PR, W } from './rules.js';

// v = travel speed, hit = strike speed, lag = reaction (s), err = aim / read error (units), cool = rest after a strike
export const AI = {
	easy: { v: 185, hit: 300, lag: 0.34, err: 48, cool: 0.85, home: 58, bank: 0.05 },
	medium: { v: 226, hit: 370, lag: 0.27, err: 41, cool: 0.6, home: 62, bank: 0.2 },
	hard: { v: 262, hit: 440, lag: 0.23, err: 34, cool: 0.5, home: 65, bank: 0.35 },
};
/** x after `d` more units of sideways travel, bouncing between the side walls. */
export const fold = (x) => {
	const w = W - 2 * PR, m = (((x - PR) % (2 * w)) + 2 * w) % (2 * w);
	return PR + (m > w ? 2 * w - m : m);
};
export const newMind = () => ({ seenT: 0, seen: CX, err: 0, cool: 0, strike: 0, aim: 0, hitBy: false, clock: 0 });

/*
 * A robot with a character (league.js) is an object like the ones above, plus any of
 *   wild: 0…1 aims anywhere, bank: 1 = only off the rail, guard: comes out no further than this from its goal line,
 *   copy: 0…1 its mallet follows yours, nap: [every, for] seconds of doing nothing, rush: waits this far out in front.
 */

/**
 * One look of the robot. It thinks as if its goal were at y = 0; `low` turns the table for a robot at the other end.
 * m = its mallet (x, y → sets tx, ty), b = its box, mine = the puck is in its zone, held = waiting for a serve.
 */
export function think(m, z, puck, { level, dt, low, mine, held, goal, rnd, foe }) {
	const A = typeof level === 'object' ? level : AI[level] || AI.medium, err = (n) => (rnd() * 2 - 1) * n;
	const p = low ? { x: W - puck.x, y: H - puck.y, vx: -puck.vx, vy: -puck.vy } : puck, mx = low ? W - m.x : m.x, my = low ? H - m.y : m.y;
	const x0 = low ? W - m.box.x1 : m.box.x0, x1 = low ? W - m.box.x0 : m.box.x1, half = x1 - x0 < W / 2, inside = (x) => Math.max(x0, Math.min(x1, x));
	const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy), base = half ? (x0 > CX ? CX + goal * 0.27 : CX - goal * 0.27) : CX;
	let tx = base, ty = A.rush && !held && p.y > H / 2 ? A.rush : A.home, v = A.v;
	z.clock += dt;
	const asleep = A.nap && z.clock % A.nap[0] < A.nap[1], out = A.guard || H / 2 - MR;
	if ((z.seenT -= dt) <= 0) { z.seenT = A.lag; z.seen = p.y < H / 2 || p.vy < -40 ? (p.vy < -40 ? fold(p.x + (p.vx * Math.max(0, p.y - A.home)) / -p.vy) : p.x) : CX + (p.x - CX) * 0.35; }
	z.cool -= dt;
	if (held || asleep) z.strike = 0;
	if (asleep) { tx = mx; ty = my; } else if (held) tx = base;
	else if (p.y < H / 2 + 6 && (!half || mine)) {
		if (p.y < my - 6 && z.strike <= 0) { // the puck slipped behind: come back on the goal side
			if (Math.abs(p.x - mx) < HIT + 4 && p.y > MR) { tx = p.x + (p.x > (x0 + x1) / 2 ? -1 : 1) * (HIT + 10); ty = my - 10; } else { tx = sp < 60 ? p.x : base + (p.x - base) * 0.4; ty = MR; }
		} else if (z.strike > 0 || (z.cool <= 0 && sp < A.v * 1.5 && p.y < out + HIT)) {
			if (z.strike <= 0 && !z.aim) z.aim = Math.min(W - 30, Math.max(30, CX + err(goal * 0.3) + err(A.err) + err(W * 0.6 * (A.wild || 0)))) + (rnd() < A.bank ? (p.x < CX ? -W : W) : 0);
			const gx = z.aim > W ? 2 * W - z.aim : z.aim < 0 ? -z.aim : z.aim, bank = z.aim > W || z.aim < 0;
			const ax = bank ? (p.x < CX ? -gx : 2 * W - gx) : gx, dx = ax - p.x, dy = H - p.y, d = Math.sqrt(dx * dx + dy * dy);
			if (z.strike > 0) {
				z.strike -= dt;
				tx = p.x + (dx / d) * 8; ty = p.y + (dy / d) * 8; v = A.hit;
				if (z.strike <= 0 || z.hitBy) { z.strike = 0; z.cool = A.cool; z.aim = 0; }
			} else {
				tx = inside(p.x + p.vx * 0.08 - (dx / d) * (HIT + 14));
				ty = Math.min(out, Math.max(MR, p.y + p.vy * 0.08 - (dy / d) * (HIT + 14)));
				if (Math.abs(tx - mx) + Math.abs(ty - my) < 11) { z.strike = 0.25; z.hitBy = false; }
			}
		} else tx = z.seen + z.err * A.err;
	} else {
		tx = half ? base + (z.seen - CX) * 0.3 : z.seen;
		if (p.vy < -40) tx = (half ? inside(z.seen) : z.seen) + z.err * A.err;
		z.aim = 0;
		if (A.copy && foe !== undefined && p.vy > -40) tx = tx * (1 - A.copy) + (low ? W - foe : foe) * A.copy;
	}
	const ex = inside(tx) - mx, ey = ty - my, e = Math.sqrt(ex * ex + ey * ey) || 1, q = Math.min(e, v * dt) / e;
	m.tx = low ? W - mx - ex * q : mx + ex * q;
	m.ty = low ? H - my - ey * q : my + ey * q;
}
