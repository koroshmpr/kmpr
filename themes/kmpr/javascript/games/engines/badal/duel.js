/**
 * «بدلکار» — the duel against a robot: the same phases and the same view as the server gives online (inc/games-badal.php,
 * kmpr_room_bd_*), so the page has only one way to show a duel. Also: which scene of the pool a day gets.
 */
import { POOL } from './pool.js';
import { ACTORS } from './people.js';
import { replay, rate } from './physics.js';

export const START = [170, 470], TRIES = 3, INTRO = 3500, SHOOT = 75000, GRACE = 9000, SHOW = 25000;
/** Days since 1970 in Tehran, and the scene of such a day (kmpr_bd_scene). */
export const today = () => Math.floor((Date.now() / 1000 + 12600) / 86400);
export const sceneOf = (day, n = POOL.length) => { let k = 37; while (n % k === 0) k += 2; return (day * k) % n; };

/** How much a robot's hand shakes (1 = the hand for which the scenes were made), and how its points count for the player. */
export const BOTS = {
	easy: { name: 'سیاهی‌لشکر', hint: 'بیشتر می‌افتد تا بپرد', q: 2.7, hue: 150, x: 0.6 },
	medium: { name: 'بدل حرفه‌ای', hint: 'معمولاً یک برداشت خوب می‌گیرد', q: 1.5, hue: 30, x: 0.8 },
	hard: { name: 'افسانهٔ پشت‌بام', hint: 'کم اشتباه می‌کند و هر سه حلقه را می‌خواهد', q: 0.75, hue: 330, x: 1 },
};
const gauss = () => { let a = 0; for (let i = 0; i < 6; i++) a += Math.random(); return (a - 3) / 0.7071; };
const r3 = (x) => Math.floor(x * 1000 + 0.5) / 1000;
export const played = (c, v, keys) => { const p = POOL[c]; return rate(replay({ ...p, start: START }, { v, keys }), p.wish, p.lv); };
export function shaken({ v, keys }, q) {
	const a = Math.atan2(v[1], v[0]) + gauss() * 0.045 * q, sp = Math.hypot(...v) * (1 + gauss() * 0.03 * q);
	let last = 0;
	return { v: [r3(Math.cos(a) * sp), r3(Math.sin(a) * sp)], keys: keys.map(([t, h]) => [(last = Math.max(last, Math.round(t + gauss() * 5 * q))), h]) };
}
const any = (l) => l[Math.floor(Math.random() * l.length)];

export function createBot(level, now, changed, m = 1, old = []) {
	const who = any(Object.keys(ACTORS)), S = { m, round: -1, hist: [], wins: [0, 0], winner: null, over: false, series: [0, 0, 0], sc: [] };
	let plan = [];
	for (const lv of [[1, 2], [2, 3], [3]]) {
		const films = S.sc.map((c) => POOL[c].f);
		S.sc.push(any(POOL.map((p, i) => i).filter((i) => lv.includes(POOL[i].lv) && !films.includes(POOL[i].f) && !old.includes(i))));
	}
	const open = () => {
		S.round++;
		Object.assign(S, { phase: 'shoot', at: now() + INTRO, n: [0, 0], best: [null, null], ready: [0, 0] });
		S.until = S.at + SHOOT;
		plan = [];
		for (let t = S.at; plan.length < TRIES;) plan.push({ t: (t += 6500 + Math.random() * 6000), ...shaken(POOL[S.sc[S.round]].solve, BOTS[level].q) });
	};
	const take = (seat, v, keys, w) => {
		const r = played(S.sc[S.round], v, keys);
		if (!S.best[seat] || S.best[seat].p < r.pts) S.best[seat] = { v, keys, who: w, p: r.pts, s: r.stars };
		S.n[seat]++;
		if (S.n[seat] >= TRIES || (seat && (r.stars === 3 || (r.stars && level === 'easy')))) S.ready[seat] = 1;
	};
	const close = () => {
		const [a, b] = S.best.map((x) => (x ? x.p : 0)), w = a === b ? null : a > b ? 0 : 1;
		if (w !== null) S.wins[w]++;
		S.hist.push({ c: S.sc[S.round], b: S.best, w });
		Object.assign(S, { phase: 'show', until: now() + SHOW, ready: [0, 0], best: [null, null] });
		if (Math.max(...S.wins) < 2 && S.round < 2) return;
		const sum = (x) => S.hist.reduce((n, h) => n + (h.b[x] ? h.b[x].p : 0), 0), end = S.wins[0] - S.wins[1] || sum(0) - sum(1);
		S.winner = end === 0 ? 'draw' : end > 0 ? 0 : 1;
		S.over = true;
	};
	const tick = () => {
		if (S.over) return false;
		if (S.phase === 'shoot') {
			let hit = false;
			while (!S.ready[1] && plan.length && now() >= plan[0].t) { const p = plan.shift(); take(1, p.v, p.keys, who); hit = true; }
			if (S.ready[0] && S.ready[1]) return close(), true;
			if (S.ready[0] && plan.length && plan[0].t > now() + 2200) plan.forEach((p, i) => (p.t = Math.min(p.t, now() + 2200 * (i + 1)))); // nobody likes to wait for a robot
			if (now() > S.until + GRACE) return close(), true;
			return hit;
		}
		if (S.ready[0]) return open(), true; // a robot is always ready for the next scene
		return false;
	};
	open();
	return {
		s: S, who,
		step() { if (tick()) changed(); },
		async move(x) {
			if (S.over || x.r !== S.round || S.ready[0]) return false;
			if (x.a === 'take' && S.phase === 'shoot' && x.k === S.n[0]) take(0, x.v, x.keys, x.who);
			else if ((x.a === 'done' && S.phase === 'shoot') || (x.a === 'next' && S.phase === 'show')) S.ready[0] = 1;
			else return false;
			tick();
			changed();
			return true;
		},
		view: () => ({ ...S, now: now(), scene: S.sc[S.round], landed: S.best.map((b) => (b && b.s ? 1 : 0)), mine: S.best[0] ? S.best[0].p : 0, forfeit: null }),
	};
}
