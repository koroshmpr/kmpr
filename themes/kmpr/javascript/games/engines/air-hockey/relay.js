/**
 * «ایرهاکی» — one match, on this device alone or shared by several (pure: no page, no canvas, no network).
 *
 * How it can be fair and smooth without a quick server: everybody plays in their OWN time. Each seat has a zone (rules.js) and is
 * run by one device (`runner(seat)`; a robot is run by its partner's device). Whoever runs the zone the puck is in simulates it
 * alone and at once: nobody ever hits a puck that is «really» somewhere else. Between two hits the way of the puck is known to
 * everybody, so only «legs» travel: from here, with this speed, since then. The others play such a leg from its beginning when it
 * arrives, never from the middle, so a shot always comes at you at its true speed. What a slow line costs is waiting: a puck that
 * has left my zone slows down softly over there (`await`) until the news of the other one's hit is here. It never jumps back into
 * play, and a goal counts when the one who got it says so.
 *
 * leg = { r: device, t: its clock, n, k: kind, s: seat whose zone, x, y, vx, vy, h: still held for so long, a, b: score,
 *         w: who hit last, st: time in this half, pr, pt: the leg before }. Clocks are whole steps of 1/240 s.
 * If two devices claim the same moment (a second touch while the first news was on its way) the one who had the puck is right.
 */
import { CX, H, HOLD, MALLET_V, PR, STEP, VMAX, W, block, boxOf, collide, confine, forecast, geometry, glide, holderOf, inGoal, placeOf, seatAt, spotOf } from './rules.js';
import { newMind, think } from './bot.js';

export const HIT_ = 0, TAKE = 1, GOAL = 2, SERVE = 3, SWAP = 4;
const HZ = 1 / STEP, sec = (s) => Math.round(s * HZ), lim = (v, a, b) => (v < a ? a : v > b ? b : v);
export const PAUSE = 1.1, SERVE_WAIT = 0.8, SWAP_WAIT = 1.1;

export function createMatch({ four = false, flip = 0, to = 7, me = 0, runner = () => 0, human = () => false, level = 'medium', rnd = Math.random, base = 0, on = {} }) {
	const g = geometry(four), runs = (s) => runner(s) === me, say = (k, ...a) => on[k] && on[k](...a);
	const mallet = (seat) => {
		const { low } = placeOf(seat, flip), box = boxOf(seat, flip, four), x = four ? (box.x0 > CX ? CX + 48 : box.x1 < CX ? CX - 48 : CX) : CX, y = low ? H - 70 : 70;
		return { seat, low, box, x, y, tx: x, ty: y, vx: 0, vy: 0, hx: 0, hy: 0, mind: newMind(), home: { x, y } };
	};
	const at = { x: 0, y: 0 }, m = g.seats.map(mallet), p = { x: CX, y: H / 2, vx: 0, vy: 0, nx: 0, ny: 0 }, off = { x: 0, y: 0 };
	const S = {
		g, m, p, off, four, flip, to, score: [0, 0], phase: 'wait', hold: 0, holdOf: 0, by: -1, z: 0, st: 0, live: false, e: 0, goals: [0, 0, 0, 0], last: null, wait: 0,
		stats: { corr: [], rollback: 0, jumps: 0, awaits: [], lags: [], stall: 0, legs: 0 },
	};
	let tick = Math.floor(base), lead = 0, head = null, chain = [], pool = new Map(), sent = [], dirty = false, first = 0, lastC = 0, pause = 0, hitT = 0, wallT = 0;
	let u = 0, carry = 0, since = 0, awaitT = -1, reach = 0, gone = -1, rate = 1, free = false, slide = 0.09, joining = 0, server = 0;
	const streams = new Map(), lags = new Map(), solo = () => g.seats.every(runs);
	const keyOf = (r, t) => r * 1e12 + t;

	/* ---------- legs ---------- */
	const enter = (leg) => { chain.push(leg); if (chain.length > 8) chain.shift(); head = leg; };
	function emit(k, more = {}) {
		p.x = Math.round(p.x * 100) / 100; p.y = Math.round(p.y * 100) / 100;
		p.vx = Math.round(p.vx * 10) / 10; p.vy = Math.round(p.vy * 10) / 10;
		const t = head && head.r === me && head.t >= tick ? head.t + 1 : tick;
		const leg = { r: me, t, e: S.e, n: head ? head.n + 1 : 1, k, s: S.z, x: p.x, y: p.y, vx: p.vx, vy: p.vy, h: S.hold, a: S.score[0], b: S.score[1], w: S.by, st: S.st, pr: head ? head.r : -1, pt: head ? head.t : 0, ...more };
		dirty = false;
		enter(leg);
		if (solo()) return leg;
		S.stats.legs++;
		sent.push(leg);
		if (sent.length > 60) sent.shift();
		say('leg', leg, k !== HIT_ || !runs(forecast(p, S.z, flip, g, 1.2).seat));
		return leg;
	}
	/** A touch lasts some steps. It is told when it is over, but as one clean hit at its beginning: the puck then lies where it would have come from. */
	function tell(more = {}) {
		const n = tick - first, x = p.x - p.vx * n * STEP, y = p.y - p.vy * n * STEP, inside = x > PR && x < W - PR && y > PR && y < H - PR && Math.abs(x - at.x) + Math.abs(y - at.y) < 60;
		dirty = false;
		if (!inside || (head && head.r === me && head.t >= first)) return emit(HIT_, more);
		const t = tick;
		tick = first;
		const leg = emit(HIT_, { ...more, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
		tick = t;
		return leg;
	}
	/** The puck is mine from this moment on. */
	function take() {
		if (awaitT >= 0) awaitT = -1;
		S.live = true;
		S.st = head && (head.s & 1) === (S.z & 1) ? head.st + Math.round(u) : 0;
		S.by = head ? head.w : -1;
		emit(TAKE);
	}
	/** The puck has left what I run: from here on I only watch. */
	function leave() {
		S.live = false;
		u = Math.max(0, tick - head.t);
		watch();
	}
	/**
	 * … into a zone whose player has not said anything yet. The news of their hit comes `lag` later than the puck would get there at
	 * full speed, so it is shown slower from the line on: just so slow that both arrive together at the place where they defend.
	 */
	function watch() {
		awaitT = since = 0;
		if (S.hold) return (reach = HZ);
		const q = { x: p.x, y: p.y, vx: p.vx, vy: p.vy }, { low } = placeOf(S.z, flip), dir = low ? 1 : -1;
		for (reach = 0; reach < 1.5 * HZ; reach++) {
			glide(q, g);
			if ((low ? H - q.y : q.y) < 92 || q.vy * dir < 0) break;
		}
		reach = Math.max(12, reach);
	}
	const lagOf = (r) => lags.get(r) ?? 0.35 * HZ;
	function goal(low) {
		const lost = low ? flip : 1 - flip, won = 1 - lost;
		S.score[won]++;
		const own = S.by >= 0 && (S.by & 1) === lost;
		if (S.by >= 0 && !own) S.goals[S.by]++;
		S.phase = S.score[won] >= to ? 'end' : 'goal';
		S.last = { team: won, by: S.by, own };
		S.live = true;
		pause = sec(S.phase === 'end' ? 1.5 : PAUSE);
		S.wait = pause;
		p.vx = p.vy = 0;
		S.hold = 0;
		emit(GOAL);
		say('goal', S.last, S.phase === 'end', true);
	}
	const serveSeat = (team) => (four && (S.score[0] + S.score[1]) % 2 ? team + 2 : team);
	function place(seat, hold, k) {
		Object.assign(p, spotOf(seat, flip, four), { vx: 0, vy: 0 });
		off.x = off.y = 0;
		S.z = seat;
		S.hold = S.holdOf = sec(hold);
		S.phase = 'play';
		S.by = -1;
		S.st = 0;
		emit(k);
		say(k === SWAP ? 'swap' : 'serve', seat);
		if (!runs(seat)) { S.live = false; u = 0; watch(); }
	}

	/* ---------- a step while the puck is mine ---------- */
	function liveStep() {
		tick++;
		if (S.phase !== 'play') {
			if (S.wait > 0 && !--S.wait) S.phase === 'end' ? say('done') : place(serveSeat(1 - S.last.team), SERVE_WAIT, SERVE);
			return;
		}
		if (S.hold) {
			if (!--S.hold) say('go');
			for (const x of m) block(x, p, x.low);
			return;
		}
		const w = glide(p, g);
		if (w > 140) say('wall', w, p, true);
		for (const x of m) {
			if (!runs(x.seat)) continue;
			const c = collide(x, p, x.low, g);
			if (!c || !c.v) continue;
			S.by = x.seat;
			x.mind.hitBy = true;
			if (!dirty) { first = tick; at.x = p.x; at.y = p.y; }
			dirty = true;
			lastC = tick;
			if (c.v > 60 && hitT <= 0) {
				hitT = 0.08;
				if (x.low) for (const y of m) y.mind.err = rnd() * 2 - 1;
				say('hit', { seat: x.seat, m: x, speed: c.speed, nx: c.nx, ny: c.ny, real: Math.sqrt(x.hx * x.hx + x.hy * x.hy) });
			}
		}
		const end = inGoal(p);
		if (end) return goal(end === 'low');
		if (dirty && (tick - lastC >= 4 || tick - first >= 10)) tell();
		const z = holderOf(p, S.z, flip, four);
		if (z !== S.z) {
			const was = S.z;
			if (runs(z)) { S.z = z; if ((z & 1) !== (was & 1)) S.st = 0; } else { if (dirty) tell(); S.z = z; return leave(); }
		}
		if (++S.st > HOLD * HZ) place(serveSeat(1 - (S.z & 1)), SWAP_WAIT, SWAP);
	}

	/* ---------- the puck of somebody else ---------- */
	const child = () => {
		let best = null;
		for (const c of pool.values()) if (head ? c.pr === head.r && c.pt === head.t && (!best || c.r === head.r) : !best || c.n > best.n) best = c;
		if (best && (head || best.n === 1)) return best;
		if (best) return Object.assign(best, { now: true }); // I come in the middle of a match
		// a piece of the story is missing: go on with the newest that has been here for a while
		for (const c of pool.values()) if (c.n > head.n + (c.r === head.r ? 0 : 1) && tick - c.got > sec(0.5) && (!best || c.n > best.n)) best = c;
		if (best) { best.now = true; S.stats.jumps++; }
		return best;
	};
	const due = (c) => { if (c.now || c.r === me || (c.k === TAKE && awaitT >= 0 && !S.hold)) return true; const s = streams.get(c.r); return !s || s.tau >= c.t - (c.out ? 10 : 0); };
	function apply(c) {
		const sx = p.x + off.x, sy = p.y + off.y, waiting = awaitT >= 0, waited = awaitT, ovx = p.vx, ovy = p.vy;
		pool.delete(keyOf(c.r, c.t));
		if (gone >= 0 && head.k === TAKE && c.r === head.r && c.pt === head.t) { // how much later than the puck itself the news of this hit has come
			const lag = Math.max(0, gone * HZ - (c.t - head.t));
			lags.set(c.r, lags.has(c.r) ? lags.get(c.r) * 0.7 + lag * 0.3 : lag);
			S.stats.lags.push(lag / HZ);
		}
		gone = -1;
		if (waiting) { S.stats.awaits.push(awaitT); awaitT = -1; }
		const same = c.k === TAKE && waiting && !c.h && !S.hold && head && c.pr === head.r && c.pt === head.t && c.s === S.z;
		enter(c);
		S.score[0] = c.a; S.score[1] = c.b;
		S.st = c.st;
		if (same) { // the same way, only now I know since when they see it
			u = since;
			gone = waited;
			free = false;
			return;
		}
		Object.assign(p, { x: c.x, y: c.y, vx: c.vx, vy: c.vy });
		S.z = c.s;
		S.by = c.w;
		S.hold = c.h;
		if (c.k !== TAKE) S.holdOf = c.h;
		u = 0;
		carry = 0;
		rate = 1;
		free = false;
		reach = 0;
		if (c.k === GOAL) {
			const team = 1 - (c.s & 1), own = c.w >= 0 && (c.w & 1) !== team;
			if (c.w >= 0 && !own) S.goals[c.w]++;
			S.phase = S.score[team] >= to ? 'end' : 'goal';
			S.last = { team, by: c.w, own };
			S.wait = sec(S.phase === 'end' ? 1.5 : PAUSE);
			off.x = off.y = 0;
			say('goal', S.last, S.phase === 'end', false);
			return;
		}
		S.phase = 'play';
		if (c.k === SERVE || c.k === SWAP) { off.x = off.y = 0; say(c.k === SWAP ? 'swap' : 'serve', c.s); } else {
			off.x = sx - p.x; off.y = sy - p.y;
			const d = Math.sqrt(off.x * off.x + off.y * off.y);
			if (c.k === HIT_) {
				S.stats.corr.push(d);
				if (c.r !== me) { const f = forecast(c, c.s, flip, g, 0.7); free = f.t < 0.7 && !f.goal; }
				const dv = Math.sqrt((ovx - c.vx) ** 2 + (ovy - c.vy) ** 2), sp = Math.sqrt(c.vx * c.vx + c.vy * c.vy);
				if (dv > 60 && hitT <= 0 && c.w >= 0) { hitT = 0.08; say('hit', { seat: c.w, m: m[c.w], speed: sp, nx: c.vx / (sp || 1), ny: c.vy / (sp || 1), real: sp, far: true }); }
			}
			slide = 0.07 + Math.min(0.13, d / 500); // … and the picture slides there
			if (d > 200) off.x = off.y = 0;
		}
		if (runs(S.z)) take();
	}
	const old = { x: 0, y: 0, vx: 0, vy: 0, nx: 0, ny: 0 };
	/** One step of the way on show; false = no further for now. */
	function farStep() {
		if (S.phase !== 'play') return false;
		if (S.hold) { if (awaitT >= 0 && S.hold < 12) return false; if (!--S.hold) say('go'); return true; }
		Object.assign(old, p);
		const w = glide(p, g), z = holderOf(p, S.z, flip, four), sure = runner(S.z) === head.r && head.r !== me;
		if (inGoal(p) || (awaitT >= 0 && (z !== S.z || p.y < 0 || p.y > H)) || (z !== S.z && !sure)) { Object.assign(p, old); return false; }
		if (w > 140) say('wall', w, p, false);
		S.st = (z & 1) === (S.z & 1) ? S.st + 1 : 0;
		if (z === S.z) return true;
		S.z = z;
		if (runs(z)) { u++; take(); return false; }
		if (runner(z) !== head.r) watch();
		return true;
	}
	function farFrame(dt, n) {
		for (let i = 0; i < 12; i++) {
			const c = child();
			if (!c || !due(c)) break;
			apply(c);
			if (S.live) return;
		}
		if (S.phase !== 'play') { if (S.wait > 0) S.wait = Math.max(0, S.wait - n) || (S.phase === 'end' ? (say('done'), 0) : 0); return; }
		if (!head) {
			if (joining > 0 && (joining -= dt) <= 0 && runs(server)) { S.live = true; place(server, SERVE_WAIT, SERVE); } // nobody knows of a puck: I serve
			return;
		}
		let want = 1;
		if (gone >= 0) gone += dt;
		if (awaitT >= 0) {
			awaitT += dt;
			want = S.hold ? 1 : Math.max(0.03, (reach - since) / (reach + Math.max(0, lagOf(runner(S.z)) - awaitT * HZ)));
		} else if (!free) {
			const s = streams.get(head.r), seen = s ? s.tau - head.t : u, ahead = u - seen;
			if (ahead <= 1) want = 1 + Math.min(1.5, -ahead / 20);
			else want = u < reach ? (reach - u) / Math.max(4, reach - seen) : Math.max(0.03, 1 - ahead / 70);
		}
		rate += (want - rate) * Math.min(1, dt / 0.05);
		carry += rate * dt * HZ;
		while (carry >= 1) {
			carry--;
			if (!farStep()) { if (S.live) carry = 0; else carry = Math.min(carry, 1); break; }
			u++;
			since++;
		}
	}

	/* ---------- what the other devices send ---------- */
	const stream = (r) => { let s = streams.get(r); if (!s) streams.set(r, (s = { r, tau: 0, newest: 0, lows: [], stall: 0, pose: new Map(), quiet: 0 })); return s; };
	function streamFrame(s, dt) {
		s.quiet += dt;
		if (!s.newest) return;
		const b = s.newest - s.tau, low = s.lows.length ? Math.min(...s.lows) : 0;
		let r = 1 + lim((low - 5) / 60, 0, 0.6);
		for (const c of pool.values()) if (c.r === s.r && c.t > s.tau && c.out) r = Math.max(r, Math.min(4, 1 + (c.t - s.tau) / 30)); // a shot is waiting: hurry through what came before it
		r *= lim(b / 8, 0, 1);
		if (b < 1) { s.stall += dt; S.stats.stall += dt; }
		s.tau = Math.min(s.newest, s.tau + r * dt * HZ);
		for (const [seat, list] of s.pose) {
			while (list.length > 2 && list[1][0] <= s.tau) list.shift();
			const [a, c] = list, x = m[seat];
			if (!a || !x || runs(seat)) continue;
			const q = c ? lim((s.tau - a[0]) / Math.max(1, c[0] - a[0]), 0, 1) : 0, nx = c ? a[1] + (c[1] - a[1]) * q : a[1], ny = c ? a[2] + (c[2] - a[2]) * q : a[2], f = 1 - Math.exp(-dt / 0.03);
			x.x += (nx - x.x) * f; x.y += (ny - x.y) * f;
		}
	}
	const num = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? lim(v, a, b) : a; };
	/** A packet from device r (see pack). */
	function hear(r, k) {
		if (!k || typeof k !== 'object' || !Array.isArray(k.l) || !Array.isArray(k.m)) return;
		const c = num(k.c, 0, 1e12), s = stream(r), mir = flip ? -1 : 1, X = (v) => (flip ? W - v : v), Y = (v) => (flip ? H - v : v);
		if (r !== me && c > s.newest) {
			if (s.newest) s.lows.push(s.stall > 0.02 ? -s.stall * HZ : s.newest - s.tau);
			if (s.lows.length > 6) s.lows.shift();
			if (!s.newest || c - s.tau > 3 * HZ) { s.tau = c - sec(0.12); s.lows.length = 0; for (const l of s.pose.values()) l.length = 0; }
			s.newest = c;
			s.stall = 0;
			s.quiet = 0;
			for (const row of k.m) {
				const seat = Array.isArray(row) ? row[0] : -1;
				if (!m[seat] || runner(seat) !== r) continue;
				const list = s.pose.get(seat) || [], b = m[seat].box, end = list.length ? list[list.length - 1][0] : -1;
				for (let i = 1; i + 2 < row.length; i += 3) { const t = c - num(row[i], 0, 1e6); if (t > end) list.push([t, num(X(row[i + 1]), b.x0, b.x1), num(Y(row[i + 2]), b.y0, b.y1)]); }
				while (list.length > 90) list.shift();
				s.pose.set(seat, list);
			}
		}
		if (k.e !== S.e) return;
		for (const l of k.l) {
			if (!Array.isArray(l) || l.length < 15) continue;
			const leg = { r, e: S.e, n: num(l[0], 1, 1e6), t: num(l[1], 0, 1e12), k: num(l[2], 0, 4), s: num(l[3], 0, 3), x: num(X(l[4] / 100), -40, W + 40), y: num(Y(l[5] / 100), -40, H + 40), vx: num((mir * l[6]) / 10, -VMAX, VMAX), vy: num((mir * l[7]) / 10, -VMAX, VMAX), h: num(l[8], 0, 600), a: num(l[9], 0, to), b: num(l[10], 0, to), w: num(l[11], -1, 3), st: num(l[12], 0, HOLD * HZ), pr: num(l[13], -1, 3), pt: num(l[14], 0, 1e12), got: tick };
			const key = keyOf(r, leg.t);
			if (!m[leg.s] || (leg.k < GOAL + 1 && runner(leg.s) !== r) || pool.has(key) || chain.some((x) => x.r === r && x.t === leg.t)) continue;
			if (head && leg.n <= head.n) { // late, or the other side of a moment that two of us claim
				const i = chain.findIndex((x) => x.r === leg.pr && x.t === leg.pt), then = chain[i + 1];
				if (i < 0 || !then || then.r === r || chain[i].r !== r) continue;
				chain.length = i + 1;
				head = chain[i];
				sent = sent.filter((x) => x.n <= head.n);
				S.live = dirty = false;
				awaitT = -1;
				S.stats.rollback++;
				leg.now = true;
			}
			leg.out = leg.k === HIT_ && runner(forecast(leg, leg.s, flip, g, 1.2).seat) !== r;
			pool.set(key, leg);
		}
		for (const [key, x] of pool) if (x.e !== S.e || (head && x.n < head.n)) pool.delete(key);
	}
	const poses = new Map();
	function sample() {
		for (const x of m) {
			if (!runs(x.seat)) continue;
			const list = poses.get(x.seat) || [], z = list[list.length - 1], X = Math.round(x.x), Y = Math.round(x.y);
			poses.set(x.seat, list);
			if (z && (z[1] === X && z[2] === Y ? tick - z[0] < HZ : tick - z[0] < 12)) continue;
			if (z && tick - z[0] > 30) list.push([tick - 12, z[1], z[2]]); // it stood still until now
			list.push([tick, X, Y]);
			while (list.length > 70) list.shift();
		}
	}
	/** What the others need of the last `ms`: { e, c: my clock, m: [[seat, age, x, y, age, x, y …]], l: [leg …] }, seen from the first team's end. */
	function pack(ms) {
		const from = tick - sec(ms / 1000), X = (v) => (flip ? W - v : v), Y = (v) => (flip ? H - v : v), q = flip ? -1 : 1;
		return {
			e: S.e, c: tick,
			m: [...poses].filter(([s]) => runs(s)).map(([s, l]) => { const i = l.findIndex((x) => x[0] >= from); return [s, ...l.slice(i < 0 ? -1 : Math.max(0, i - 1)).flatMap(([t, x, y]) => [tick - t, X(x), Y(y)])]; }),
			l: sent.filter((x, i) => x.e === S.e && (x.t >= from || i === sent.length - 1)).map((x) => [x.n, x.t, x.k, x.s, Math.round(X(x.x) * 100), Math.round(Y(x.y) * 100), Math.round(q * x.vx * 10), Math.round(q * x.vy * 10), x.h, x.a, x.b, x.w, x.st, x.pr, x.pt]),
		};
	}

	/* ---------- one picture ---------- */
	function frame(dt) {
		lead += dt * HZ;
		const n = Math.floor(lead + 1e-6), t = n * STEP;
		lead -= n;
		hitT -= dt;
		if (n) for (const x of m) {
			if (!runs(x.seat)) continue;
			if (!human(x.seat)) think(x, x.mind, { x: p.x + off.x, y: p.y + off.y, vx: p.vx, vy: p.vy }, { level: x.level || level, dt: t, low: x.low, mine: S.z === x.seat, held: S.hold > 0 || S.phase !== 'play', goal: g.goal, rnd, foe: m[x.seat ^ 1].x });
			x.tx = lim(x.tx, x.box.x0, x.box.x1);
			x.ty = lim(x.ty, x.box.y0, x.box.y1);
			const dx = x.tx - x.x, dy = x.ty - x.y, d = Math.sqrt(dx * dx + dy * dy), v = d ? Math.min(d / t, MALLET_V) / d : 0, f = 1 - Math.exp(-t / 0.02);
			x.vx = dx * v; x.vy = dy * v;
			x.hx += (x.vx - x.hx) * f; x.hy += (x.vy - x.hy) * f; // impact speed is smoothed: pointer events and frames do not arrive in step
		}
		for (const s of streams.values()) streamFrame(s, dt);
		const move = () => { for (const x of m) if (runs(x.seat)) { x.x += x.vx * STEP; x.y += x.vy * STEP; confine(x, x.box); } };
		let i = 0;
		for (; i < n && S.live; i++) { move(); liveStep(); }
		if (i < n) { const rest = n - i; for (; i < n; i++) { tick++; move(); } farFrame((rest * dt) / n, rest); } else if (!n && !S.live) farFrame(0, 0);
		const f = Math.exp(-dt / slide);
		off.x *= f; off.y *= f;
		if (n) sample();
	}
	return {
		S, frame, hear, pack,
		get tick() { return tick; },
		get head() { return head; },
		get waiting() { return awaitT; },
		get delay() { let d = 0; for (const s of streams.values()) d = Math.max(d, (s.newest - s.tau) / HZ); return d; },
		/** Seconds since anything came from device r. */
		quiet: (r) => (streams.has(r) ? streams.get(r).quiet : 0),
		hush: (r) => { streams.delete(r); },
		/** Where the puck is drawn (between two steps). */
		shown: () => { const k = S.live && !S.hold && S.phase === 'play' ? lead * STEP : 0; return { x: p.x + off.x + p.vx * k, y: p.y + off.y + p.vy * k }; },
		/**
		 * The server's word: round `e` of the match, who serves, the score. Everything on its way before is void.
		 * `late` = I come into a round that is running (a reload): look first what the others and my own last packet say.
		 */
		reset(e, seat, score, hold = SERVE_WAIT, late = false) {
			S.e = e;
			S.score[0] = score[0]; S.score[1] = score[1];
			head = null; chain = []; sent = []; pool.clear();
			dirty = free = false; awaitT = gone = -1; u = carry = 0;
			server = seat;
			joining = late ? 1.6 : 0;
			S.live = !late && runs(seat);
			if (S.live) return place(seat, hold, SERVE);
			Object.assign(p, spotOf(seat, flip, four), { vx: 0, vy: 0 });
			off.x = off.y = 0;
			S.z = seat; S.hold = S.holdOf = sec(hold); S.phase = 'play'; S.by = -1; S.st = 0;
		},
		seatAt: (x, y) => seatAt(x, y, flip, four),
	};
}
