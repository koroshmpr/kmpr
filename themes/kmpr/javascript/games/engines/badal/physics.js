/**
 * «بدلکار» — the stunt itself, without a page: one fixed step, the same take from the same input on every device (duel, replay, tests).
 * World: x to the right, y down. The stuntman is one body (centre, speed, angle) while he is in control; after a crash he is a
 * rag doll of points and sticks. One button: hold in the air = grab what is near, otherwise curl up and turn; on a roof = jump.
 *
 * inc/games-badal.php is the same thing in PHP (the server counts the daily scene and the duel): change both or none, then run
 * tools/game-qc/new-games/badal.php.mjs, which compares them take by take.
 *
 * const sim = take(scene); sim.launch(vx, vy); sim.hold(true); sim.step(); sim.s, sim.log (what happened, for score and sound)
 */
export const DT = 1 / 120;
export const G = 1150;
export const POWER = 800; // fastest leap
export const FEET = 46; // from the centre to the soles
export const REACH = 86; // so near he can grab a bar
const R = 20, ARM = 62, RUN = 330;
const TAU = Math.PI * 2;
const wet = (p) => p.kind === 'hoz' || p.kind === 'shark';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** Everything here is exact arithmetic except these three, whose last digit differs from browser to browser (and in PHP): cut it off. */
const cut = (v) => Math.floor(v * 1e9 + 0.5) / 1e9;
const sin = (a) => cut(Math.sin(a)), cos = (a) => cut(Math.cos(a)), atan2 = (y, x) => cut(Math.atan2(y, x));
/** Angle in −π…π, 0 = on his feet. */
export const norm = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);

/** Where a moving thing is at time t (cranes, the lorry): there and back, soft at the ends. */
export const shift = (o, t) => (o.move ? o.move[0] * sin((t / o.move[1] + (o.move[2] || 0)) * TAU) : 0);

/* joints: 0 head 1 neck 2 hip 3 elbow 4 hand 5 elbow 6 hand 7 knee 8 foot 9 knee 10 foot */
const STICKS = [[0, 1, 17], [1, 2, 32], [1, 3, 18], [3, 4, 18], [1, 5, 18], [5, 6, 18], [2, 7, 21], [7, 8, 22], [2, 9, 21], [9, 10, 22], [0, 2, 47]];
const SIZE = [14, 9, 9, 5, 5, 5, 5, 6, 6, 6, 6];

export function take(scene, from) {
	const GY = G * (scene.g || 1); // some directors turn gravity down
	const props = from ? from.props.map((p) => ({ ...p })) : scene.props.map((p, i) => ({ ...p, i, off: false, hit: -9 }));
	const s = from ? { ...from.s, bar: from.s.bar && props[from.s.bar.i], lastBar: from.s.lastBar && props[from.s.lastBar.i], roof: from.s.roof && props[from.s.roof.i], rag: from.s.rag && from.s.rag.map((q) => ({ ...q })) } : { t: 0, n: 0, mode: 'aim', x: scene.start[0], y: scene.start[1] - FEET, vx: 0, vy: 0, a: 0, w: 0, hold: false, bar: null, lastBar: null, barT: -9, turned: 0, flips: 0, rag: null, still: 0, ok: false, air: 0, dir: 1, why: '' };
	const log = [];
	const note = (what, extra = {}) => log.push({ what, t: s.t, x: s.x, y: s.y, ...extra });
	const at = (p) => p.x + shift(p, s.t);

	const crash = (why, nx = 0, ny = -1) => {
		if (s.mode === 'rag' || s.mode === 'done') return;
		const sa = sin(s.a), ca = cos(s.a);
		const pose = [[0, -37], [0, -20], [0, 12], [12, -10], [22, 2], [-12, -10], [-20, 4], [8, 28], [4, 46], [-6, 30], [-12, 48]];
		// what he hits takes the speed towards it and gives a little back
		const into = s.vx * nx + s.vy * ny;
		if (into < 0) { s.vx -= 1.45 * into * nx; s.vy -= 1.45 * into * ny; }
		s.rag = pose.map(([px, py]) => {
			const x = s.x + px * ca - py * sa, y = s.y + px * sa + py * ca;
			const vx = s.vx - s.w * (y - s.y) * 0.6, vy = s.vy + s.w * (x - s.x) * 0.6;
			return { x, y, ox: x - vx * DT, oy: y - vy * DT };
		});
		s.mode = 'rag';
		s.why = why;
		s.bar = null;
		s.ragT = s.t;
		note('crash', { why, speed: Math.sqrt(s.vx * s.vx + s.vy * s.vy) });
	};
	const finish = (goal, lucky) => {
		const mid = at(goal) + goal.w / 2, tilt = norm(s.a);
		s.ok = true;
		s.lucky = !!lucky;
		s.mode = 'done';
		s.doneT = s.t;
		s.goal = goal;
		s.near = Math.floor(100 * Math.max(0, 1 - Math.abs(s.x - mid) / (goal.w / 2)) + 0.5); // 100 = the very middle
		s.centre = Math.abs(s.x - mid) < goal.w * 0.2;
		s.dive = wet(goal) && !lucky && Math.abs(Math.abs(tilt) - Math.PI) < 0.75;
		note('land', { lucky: s.lucky });
		if (s.dive) note('dive');
		if (s.centre) note('centre');
	};
	const leave = () => { s.turned = 0; s.air = 0; };

	const fly = () => {
		s.air += DT;
		// curl up: he turns fast; stretched: slowly
		const want = s.hold ? 10.5 * s.dir : 1.15 * s.dir;
		s.w += (want - s.w) * (s.hold ? 0.085 : 0.06);
		s.a += s.w * DT;
		s.turned += Math.abs(s.w) * DT;
		if (s.turned > TAU * 0.93) { s.turned -= TAU; s.flips++; note('flip'); }
		for (const p of props) if (p.type === 'wind' && s.x > p.x && s.x < p.x + p.w && s.y > p.y && s.y < p.y + p.h) { s.vy -= p.up * DT; s.vx += (p.push || 0) * DT; if (p.hit < s.t - 1) { p.hit = s.t; note('wind', { i: p.i }); } }
		s.vy = Math.min(s.vy + GY * DT, 1250);
		if (scene.sway) s.vx += scene.sway[0] * sin((s.t / scene.sway[1]) * TAU) * DT;
		s.x += s.vx * DT;
		s.y += s.vy * DT;
		if (s.hold) for (const p of props) {
			if (p.type !== 'bar' || (p === s.lastBar && s.t - s.barT < 0.45)) continue;
			const bx = at(p), dx = s.x - bx, dy = s.y - p.y, d = Math.sqrt(dx * dx + dy * dy);
			if (d > REACH || d < 1) continue;
			s.mode = 'swing';
			s.bar = p;
			s.len = Math.max(d, 30);
			// all his speed goes into the swing, in the direction in which it carries him round
			const tx = dy / d, ty = -dx / d, along = s.vx * tx + s.vy * ty, v = Math.sqrt(s.vx * s.vx + s.vy * s.vy), sp = clamp(Math.max(Math.abs(along), v * 0.88), 330, 820) * (along === 0 ? s.dir : Math.sign(along));
			s.vx = tx * sp;
			s.vy = ty * sp;
			s.swung = 0;
			p.hit = s.t;
			note('grab', { i: p.i, id: p.id });
			return;
		}
	};
	const swing = () => {
		const p = s.bar, bx = at(p);
		s.len += (ARM - s.len) * 0.1;
		s.vy += GY * DT;
		s.x += s.vx * DT;
		s.y += s.vy * DT;
		let dx = s.x - bx, dy = s.y - p.y;
		const d = Math.sqrt(dx * dx + dy * dy) || 1;
		dx /= d;
		dy /= d;
		s.x = bx + dx * s.len;
		s.y = p.y + dy * s.len;
		const out = s.vx * dx + s.vy * dy;
		s.vx -= out * dx;
		s.vy -= out * dy;
		const before = s.a, aim = atan2(-dx, dy);
		s.a = aim;
		const da = norm(aim - before);
		s.swung += da;
		s.w = da / DT;
		if (Math.abs(s.swung) > TAU) { s.swung -= Math.sign(s.swung) * TAU; note('giant', { i: p.i }); }
		s.dir = s.vx < 0 ? -1 : 1;
		if (!s.hold) {
			s.mode = 'fly';
			s.lastBar = p;
			s.barT = s.t;
			s.bar = null;
			s.vx *= 1.06;
			s.vy *= 1.06;
			s.w = clamp(s.w, -6, 6);
			leave();
			note('let', { i: p.i });
		}
	};
	const run = () => {
		const p = s.roof;
		s.vx += (RUN * s.dir - s.vx) * 0.03;
		s.x += s.vx * DT;
		s.y = p.y - FEET;
		s.a = s.rolling > 0 ? s.a + 13 * s.dir * DT : 0;
		if (s.rolling > 0 && (s.rolling -= DT) <= 0) s.a = 0;
		if (s.x > p.x + p.w + 6 || s.x < p.x - 6) {
			s.mode = 'fly';
			s.vy = -150;
			s.w = 0.6 * s.dir;
			leave();
			note('edge');
		}
	};
	const jump = () => {
		s.mode = 'fly';
		s.rolling = 0;
		s.a = 0;
		s.vx = Math.max(Math.abs(s.vx), RUN) * 1.08 * s.dir;
		s.vy = -500;
		s.w = 0.6 * s.dir;
		s.hold = false; // the press that jumps does not curl him up
		leave();
		note('jump');
	};

	/** Things that touch the flying or swinging body. */
	const touch = () => {
		for (const p of props) {
			if (p.off) continue;
			const px = at(p);
			if (p.type === 'reel') { const dx = s.x - px, dy = s.y - p.y; if (dx * dx + dy * dy < 48 * 48) { p.off = true; p.hit = s.t; note('reel', { i: p.i }); } continue; }
			if (p.type === 'break' || p.type === 'birds') {
				if (s.x + R > px && s.x - R < px + p.w && s.y + R > p.y && s.y - R < p.y + p.h) {
					p.off = true;
					p.hit = s.t;
					p.dir = Math.sign(s.vx) || 1;
					if (p.type === 'break') { const k = p.soft || 0.9; s.vx *= k; s.vy *= k; }
					note(p.type === 'birds' ? 'birds' : 'break', { i: p.i, id: p.id, kind: p.kind });
				}
				continue;
			}
			if (p.type === 'awn' && s.mode === 'fly' && s.vy > 0) {
				const k = (s.x - px) / p.w;
				if (k < -0.06 || k > 1.06) continue;
				const top = p.y + clamp(k, 0, 1) * (p.fall || 0);
				if (s.y + 26 > top && s.y - 10 < top + 14 && s.y + 26 - s.vy * DT <= top + 16) {
					s.vy = -clamp(s.vy * 0.9, 430, 900) * (p.up || 1);
					s.vx = s.vx * 0.94 + (p.push || 0);
					s.y = top - 27;
					p.hit = s.t;
					p.at = clamp(k, 0.1, 0.9);
					leave();
					note('bounce', { i: p.i, id: p.id });
				}
				continue;
			}
			if (p.type === 'goal' && s.vy > -50) {
				const depth = wet(p) ? 6 : -22;
				if (s.x > px + 4 && s.x < px + p.w - 4 && s.y > p.y + depth && s.y < p.y + depth + 46) return finish(p);
			}
			if (p.type === 'roof') {
				const nx = clamp(s.x, p.x, p.x + p.w), ny = clamp(s.y, p.y, p.y + p.h), foot = s.y + 40;
				// from above, on his feet or curled up
				if (s.mode === 'fly' && s.vy > 0 && s.x > p.x - 4 && s.x < p.x + p.w + 4 && foot >= p.y && foot - s.vy * DT <= p.y + 12) {
					if (p.no) return crash(p.no, 0, -1);
					const up = Math.abs(norm(s.a)) < 1.05, hard = s.vy > 760;
					if (s.hold || (up && !hard)) {
						s.mode = 'run';
						s.roof = p;
						s.y = p.y - FEET;
						s.rolling = s.hold ? 0.46 : 0;
						s.dir = s.vx < 0 ? -1 : 1;
						if (s.hold) note('roll'); else { s.a = 0; note('foot'); }
						s.vy = 0;
						return;
					}
					return crash(hard && up ? 'hard' : 'tilt', 0, -1);
				}
				const dx = s.x - nx, dy = s.y - ny, d2 = dx * dx + dy * dy;
				if (d2 < R * R) {
					const d = Math.sqrt(d2);
					if (d > 0.01) return crash('wall', dx / d, dy / d);
					return crash('wall', s.vx > 0 ? -1 : 1, 0);
				}
			}
		}
		if (s.y + 24 > scene.ground) { crash('ground', 0, -1); s.low = true; }
	};

	const rag = () => {
		const P = s.rag, still = s.t - s.ragT;
		let move = 0;
		for (const q of P) {
			const vx = (q.x - q.ox) * 0.9985, vy = (q.y - q.oy) * 0.9985;
			q.ox = q.x;
			q.oy = q.y;
			q.x += vx;
			q.y += vy + GY * DT * DT;
			move += Math.abs(vx) + Math.abs(vy);
		}
		for (let n = 0; n < 5; n++) {
			for (const [a, b, len] of STICKS) {
				const p = P[a], q = P[b], dx = q.x - p.x, dy = q.y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 0.01, k = ((d - len) / d) * 0.5;
				p.x += dx * k; p.y += dy * k; q.x -= dx * k; q.y -= dy * k;
			}
			// the knees and elbows never fold through the body
			for (const [a, b, min] of [[8, 2, 17], [10, 2, 17], [4, 1, 14], [6, 1, 14], [0, 8, 34], [0, 10, 34], [7, 9, 6]]) {
				const p = P[a], q = P[b], dx = q.x - p.x, dy = q.y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 0.01;
				if (d < min) { const k = ((d - min) / d) * 0.5; p.x += dx * k; p.y += dy * k; q.x -= dx * k; q.y -= dy * k; }
			}
			for (let i = 0; i < P.length; i++) {
				const q = P[i], r = SIZE[i];
				const rub = (nx, ny, deep) => {
					q.x += nx * deep;
					q.y += ny * deep;
					const vx = q.x - q.ox, vy = q.y - q.oy, vn = vx * nx + vy * ny, tx = vx - vn * nx, ty = vy - vn * ny;
					q.ox = q.x - (tx * 0.86 - vn * nx * 0.32);
					q.oy = q.y - (ty * 0.86 - vn * ny * 0.32);
				};
				if (q.y + r > scene.ground) { s.low = true; rub(0, -1, q.y + r - scene.ground); }
				for (const o of props) {
					// once he has touched the ground, the basin and the mats are a wall: luck comes only from above
					if (o.type !== 'roof' && !(o.type === 'goal' && s.low)) continue;
					const p = o.type === 'goal' ? { x: o.x, y: o.y, w: o.w, h: scene.ground - o.y + 40 } : o;
					if (q.x + r > p.x && q.x - r < p.x + p.w && q.y + r > p.y && q.y - r < p.y + p.h) {
						const l = q.x + r - p.x, rr = p.x + p.w - q.x + r, t = q.y + r - p.y, b = p.y + p.h - q.y + r, m = Math.min(l, rr, t, b);
						if (m === t) rub(0, -1, t); else if (m === l) rub(-1, 0, l); else if (m === rr) rub(1, 0, rr); else rub(0, 1, b);
					}
				}
			}
		}
		s.x = (P[1].x + P[2].x) / 2;
		s.y = (P[1].y + P[2].y) / 2;
		s.vx = (P[2].x - P[2].ox) / DT;
		s.vy = (P[2].y - P[2].oy) / DT;
		for (const p of props) {
			if (p.off) continue;
			const px = at(p);
			if (p.type === 'break' && s.x + 20 > px && s.x - 20 < px + p.w && s.y + 26 > p.y && s.y - 20 < p.y + p.h) { p.off = true; p.hit = s.t; p.dir = Math.sign(s.vx) || 1; note('break', { i: p.i, id: p.id, kind: p.kind, limp: true }); }
			if (p.type === 'awn' && s.vy > 60 && s.x > px && s.x < px + p.w) {
				const top = p.y + ((s.x - px) / p.w) * (p.fall || 0);
				if (s.y + 12 > top && s.y - 14 < top) { for (const q of P) { q.oy = q.y + (4.2 + Math.abs(q.y - q.oy) * 0.5); q.ox = q.x - (q.x - q.ox) - 0.4; } p.hit = s.t; p.at = clamp((s.x - px) / p.w, 0.1, 0.9); note('bounce', { i: p.i, limp: true }); }
			}
			if (p.type === 'goal' && !s.low && s.vy > -40 && s.x > px + 6 && s.x < px + p.w - 6 && s.y > p.y - 12 && s.y < p.y + 60) return finish(p, true);
		}
		s.still = move < 1.1 ? s.still + DT : 0;
		if (s.still > 0.35 || still > 3.4) { s.mode = 'done'; s.doneT = s.t; note('over'); }
	};

	return {
		s, props, log, scene,
		/** The same moment once more, to look ahead (help.js); its log starts empty. Only here, the server needs none. */
		fork: () => take(scene, { s, props }),
		launch(vx, vy) {
			if (s.mode !== 'aim') return;
			const v = Math.sqrt(vx * vx + vy * vy), k = v > POWER ? POWER / v : 1;
			s.vx = vx * k;
			s.vy = vy * k;
			s.dir = s.vx < 0 ? -1 : 1;
			s.mode = 'fly';
			s.w = 0.6 * s.dir;
			note('leap');
		},
		hold(v) {
			if (v && !s.hold && s.mode === 'run' && s.rolling <= 0.12) { jump(); return; }
			s.hold = v;
		},
		step() {
			s.t += DT;
			s.n++;
			if (s.mode === 'fly') fly(); else if (s.mode === 'swing') swing(); else if (s.mode === 'run') run(); else if (s.mode === 'rag') return rag();
			if (s.mode === 'fly' || s.mode === 'swing' || s.mode === 'run') touch();
			if (s.t > 30 && s.mode !== 'done') { s.mode = 'done'; s.doneT = s.t; s.why = 'slow'; note('over'); }
		},
	};
}

/** What the director asked for: { what, n, id }. */
export const wished = (log, w) => log.filter((e) => (e.what === w.what || (w.what === 'foot' && e.what === 'roll')) && !e.limp && (!w.id || e.id === w.id)).length >= (w.n || 1);

const PTS = { grab: 150, giant: 260, flip: 220, bounce: 120, break: 110, birds: 90, roll: 160, foot: 60, jump: 40, wind: 70, reel: 150, dive: 350, centre: 200 };
const MOST = { giant: 2, flip: 5 }; // hanging on one bar for ever is no stunt
/** Points of a take: every feat counts (the same one only a few times), and each new kind of feat raises the chain. */
export function points(log, ok) {
	let sum = 0;
	const kinds = new Set(), list = [], seen = {};
	for (const e of log) {
		if (e.limp || !PTS[e.what] || (seen[e.what] = (seen[e.what] || 0) + 1) > (MOST[e.what] || 6)) continue;
		if (e.what !== 'reel') kinds.add(e.what + (e.id || ''));
		const k = 1 + Math.min(kinds.size ? kinds.size - 1 : 0, 8) * 0.25, p = Math.round(PTS[e.what] * k);
		sum += p;
		list.push({ ...e, p, k });
	}
	return { sum: Math.round(ok ? sum + 300 : sum * 0.25), chain: kinds.size, list };
}

/** A whole take from its input { v:[vx, vy], keys:[[tick, hold]…] }: the finished sim. */
export function replay(scene, { v, keys }) {
	const sim = take(scene);
	sim.launch(v[0], v[1]);
	for (let q = 0; sim.s.mode !== 'done' && sim.s.n < 4000;) {
		while (q < keys.length && keys[q][0] <= sim.s.n) sim.hold(keys[q++][1]);
		sim.step();
	}
	return sim;
}
/** What a finished take is worth in the daily scene and the duel: { ok, stars, pts }; up to 100 for the middle, so that two
 * good takes are seldom equal. Whole numbers only, as in PHP. */
export function rate(sim, wish, level) {
	const { s, log } = sim, w = wished(log, wish) ? 1 : 0, reels = log.filter((e) => e.what === 'reel').length >= 3 ? 1 : 0, stars = s.ok ? 1 + w + reels : 0;
	return { ok: s.ok, stars, pts: Math.floor((points(log, s.ok).sum * (4 + level) * (s.ok ? 3 + stars : 4)) / 20 + 0.5) + (s.ok ? s.near : 0) };
}
