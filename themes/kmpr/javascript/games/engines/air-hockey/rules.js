/**
 * «ایرهاکی» — the table, pure (no page, no canvas): sizes, zones and the puck.
 *
 * World = table space 300×520. Seats: 0 and 2 are one team, 1 and 3 the other (opposite chairs of the lobby are partners). Everybody
 * looks at the table from their own end: `flip` = my team, my end is y = H. The puck moves in steps of 1/240 s with nothing but
 * + − × ÷ and √, so the same puck flies the same way on every phone: online only the hits travel (relay.js).
 */
export const W = 300, H = 520, PR = 12, MR = 23, CX = W / 2, HIT = PR + MR;
export const STEP = 1 / 240, VMAX = 1150, MALLET_V = 2200, HOLD = 7;
const DRAG = Math.exp(-0.3 * STEP);

/** 1–1 or 2–2. Two people cover the goal together, so theirs is wider. */
export const geometry = (four) => { const goal = four ? 148 : 108; return { four, goal, g0: CX - goal / 2, g1: CX + goal / 2, seats: four ? [0, 1, 2, 3] : [0, 1] }; };

/** Where a seat plays, seen by team `flip`: at the lower end? on the left? (two players have the whole half) */
export const placeOf = (seat, flip) => { const low = (seat & 1) === flip; return { low, left: low ? seat < 2 : seat > 1 }; };

/** The box a mallet's middle may be in. */
export const boxOf = (seat, flip, four) => {
	const { low, left } = placeOf(seat, flip);
	return { x0: four && !left ? CX + MR : MR, x1: four && left ? CX - MR : W - MR, y0: low ? H / 2 + MR : MR, y1: low ? H - MR : H / 2 - MR };
};

/** Seat whose zone the point is in. */
export const seatAt = (x, y, flip, four) => {
	const low = y > H / 2, team = low ? flip : 1 - flip;
	return four && (low ? x > CX : x < CX) ? team + 2 : team;
};
/** The puck stays with `seat` until its mallet cannot reach it any more; then: whose is it? */
export const holderOf = (p, seat, flip, four) => {
	const { low, left } = placeOf(seat, flip);
	if (low ? p.y < H / 2 - PR : p.y > H / 2 + PR) return seatAt(p.x, p.y, flip, four);
	if (four && (left ? p.x > CX + PR : p.x < CX - PR)) return seatAt(p.x, p.y, flip, four);
	return seat;
};
/** Where the puck lies for a serve of this seat. */
export const spotOf = (seat, flip, four) => {
	const { low, left } = placeOf(seat, flip);
	return { x: four ? (left ? CX - 62 : CX + 62) : CX, y: low ? H * 0.64 : H * 0.36 };
};

const ENDS = [[0, 1], [H, -1]];
const bounce = (p, nx, ny, e) => {
	const v = p.vx * nx + p.vy * ny;
	if (v >= 0) return 0;
	p.vx -= (1 + e) * v * nx;
	p.vy -= (1 + e) * v * ny;
	p.nx = nx;
	p.ny = ny;
	return -v;
};
/** Rails and goal posts; answers how hard it hit (0 = not at all), p.nx / p.ny = away from the rail. */
export const walls = (p, g) => {
	let hit = 0;
	if (p.y < 0 || p.y > H) { // inside the goal slot
		if (p.x < g.g0 + PR) { p.x = g.g0 + PR; hit = bounce(p, 1, 0, 0.5); } else if (p.x > g.g1 - PR) { p.x = g.g1 - PR; hit = bounce(p, -1, 0, 0.5); }
		return hit;
	}
	if (p.x < PR) { p.x = PR; hit = bounce(p, 1, 0, 0.9); } else if (p.x > W - PR) { p.x = W - PR; hit = bounce(p, -1, 0, 0.9); }
	for (const [y, ny] of ENDS) {
		const gap = (p.y - y) * ny;
		if (gap >= PR) continue;
		if (p.x <= g.g0 || p.x >= g.g1) { p.y = y + ny * PR; hit = Math.max(hit, bounce(p, 0, ny, 0.9)); continue; }
		const dx = p.x - (p.x < CX ? g.g0 : g.g1), dy = p.y - y, d = Math.sqrt(dx * dx + dy * dy); // goal post
		if (d < PR && d > 0) { p.x += (dx / d) * (PR - d); p.y += (dy / d) * (PR - d); hit = Math.max(hit, bounce(p, dx / d, dy / d, 0.8)); }
	}
	return hit;
};
/** One step of a free puck. */
export const glide = (p, g) => {
	p.x += p.vx * STEP;
	p.y += p.vy * STEP;
	if (p.x > g.g0 && p.x < g.g1) { // a puck resting on the line tips in
		if (p.y < PR) p.vy -= 60 * STEP;
		else if (p.y > H - PR) p.vy += 60 * STEP;
	}
	const hit = walls(p, g);
	p.vx *= DRAG;
	p.vy *= DRAG;
	return hit;
};
export const inGoal = (p) => (p.y < -PR ? 'top' : p.y > H + PR ? 'low' : '');

export const confine = (m, b) => {
	m.x = Math.min(b.x1, Math.max(b.x0, m.x));
	m.y = Math.min(b.y1, Math.max(b.y0, m.y));
};
/** A mallet never overlaps the puck: while it is held for a serve, or squeezed against a rail. */
export const block = (m, p, low) => {
	const dx = m.x - p.x, dy = m.y - p.y, d = Math.sqrt(dx * dx + dy * dy);
	if (d >= HIT) return;
	m.x = p.x + (d ? dx / d : 0) * HIT;
	m.y = p.y + (d ? dy / d : low ? 1 : -1) * HIT;
	confine(m, m.box);
};
/** Mallet against puck → null, or { v: closing speed, speed: of the puck afterwards, nx, ny }. */
export const collide = (m, p, low, g) => {
	const dx = p.x - m.x, dy = p.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
	if (d >= HIT) return null;
	const nx = d ? dx / d : 0, ny = d ? dy / d : low ? -1 : 1, rv = (p.vx - m.hx) * nx + (p.vy - m.hy) * ny;
	let out = null;
	p.x = m.x + nx * HIT;
	p.y = m.y + ny * HIT;
	if (rv < 0) {
		p.vx -= 1.88 * rv * nx;
		p.vy -= 1.88 * rv * ny;
		const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
		if (sp > VMAX) { p.vx *= VMAX / sp; p.vy *= VMAX / sp; }
		out = { v: -rv, speed: Math.min(sp, VMAX), nx, ny };
	}
	walls(p, g);
	block(m, p, low);
	return out || { v: 0, speed: 0, nx, ny };
};
/** A free puck from here: { t: seconds until it leaves the zone of `seat` or crosses a goal line (at most `max`), seat: whose it is then, goal }. */
export const forecast = (from, seat, flip, g, max = 3) => {
	const p = { x: from.x, y: from.y, vx: from.vx, vy: from.vy }, n = max / STEP;
	for (let i = 1; i <= n; i++) {
		glide(p, g);
		if (p.y < -PR * 0.5 || p.y > H + PR * 0.5) return { t: i * STEP, seat, goal: true };
		const s = holderOf(p, seat, flip, g.four);
		if (s !== seat) return { t: i * STEP, seat: s, goal: false };
	}
	return { t: max, seat, goal: false };
};
