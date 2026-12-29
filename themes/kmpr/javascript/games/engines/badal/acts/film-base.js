/**
 * «بدلکار» — what every newer film of swap.js has in common, so that a film file is only its pictures and jokes:
 *   CLOSE  id → { arms, mood, turn, prop, back(c, W, H) the world behind (painted once), under / over(g, W, H, o) } close-ups of the star
 *   GREAT  id → (g, W, H, o) the danger on the screen; o.who = who is seen there (the double in the shade, or the poor star himself)
 *   TRICK  id → (g, who, x, L, o) what the double really does backstage
 *   wall(g, w, h, o) the painted wall · props(g, L, o) behind the actors · front(g, L, o) before them
 *   RING   name of a thing → (L, e) where its ring is · GUEST: name → { film(g, W, H, p, t), set(g, L, p, t, e), ring(L, e) }
 * L = the places of the hall: F floor, cx middle, mid the mark, bx by bw bh the wall.
 */
import { lerp } from '../art.js';
import { figure } from './kit.js';
import { double, shy, mic, cat, hall, ladder, pair, camera, keep } from './studio.js';

export const place = (W, H, low) => { const F = H - low, cx = W / 2 + 6, bh = Math.min(F - 44, 240); return { W, H, F, cx, bh, bw: 252, bx: cx - 120, by: F - bh, mid: cx + 8 }; };
const GUESTS = {
	mic: { film: (g, W, H, p) => mic(g, W * 0.3, lerp(-40, 86, p), 2, W * 0.1, -30), set: (g, L, p) => mic(g, L.cx + 8, lerp(0, L.F - 168, p), 1, L.cx - 90, -10), ring: (L, e) => [L.cx + 8, lerp(0, L.F - 168, e.p) + 4] },
	cat: { film: (g, W, H, p, t) => cat(g, lerp(W + 70, W * 0.78, p), H - 16, 2.3, t), set: (g, L, p, t) => cat(g, lerp(L.W + 30, L.cx + 62, p), L.F, 0.9, t), ring: (L, e) => [lerp(L.W + 30, L.cx + 62, e.p), L.F - 26] },
};
/** o as above, and { n, key, STAR, DBL?, Z? }. With two doubles DBL = [first, second]. */
export function frame(o) {
	const { key, STAR, CLOSE, GREAT, TRICK, RING = {} } = o, D = [].concat(o.DBL || double(STAR)), S = D.map((p, i) => shy(i ? { ...STAR, tiny: p.tiny } : STAR)), G = { ...GUESTS, ...o.GUEST }, Z = o.Z || 0.9;
	return {
		DBL: D[0], SHY: S[0],
		film(g, W, H, q) {
			const C = CLOSE[q.id], on = +q.on;
			if (!C) return GREAT[q.id](g, W, H, { ...q, who: on ? S[on - 1] : STAR, m: W / 2 });
			keep(g, `${key}${q.id}${Math.round(W)}`, W, H, (c) => C.back(c, W, H));
			if (C.under) C.under(g, W, H, q);
			figure(g, on ? D[on - 1] : STAR, W / 2 + (C.x || 0), H + 205, 3.1, { turn: on ? 0 : C.turn ?? 8, lean: C.lean ? C.lean(q) : 0, arms: on ? [2.7 + Math.sin(q.t * 12) * 0.25, 0.2] : typeof C.arms === 'function' ? C.arms(q) : C.arms || [0.2, 0.2], mood: on ? 'happy' : typeof C.mood === 'function' ? C.mood(q) : C.mood || 'cool', t: q.t, prop: on ? null : C.prop || null });
			if (C.over) C.over(g, W, H, q);
			return undefined;
		},
		stray(g, W, H, k, p, t) { if (G[k]) G[k].film(g, W, H, p, t); },
		where(k, e, W, H, low) { const L = place(W, H, low); return (RING[k] || G[k].ring || ((l, z) => [lerp(l.W + 30, l.cx + 66, z.p), l.F - 44]))(L, e); },
		set(g, W, H, q) {
			const { id, k, on, need, t, low, evs, hit, sec } = q, L = hall(g, W, H, low, (c, w, h) => o.wall(c, w, h, q)), C = CLOSE[id];
			if (o.props) o.props(g, L, q);
			ladder(g, L, { arms: need ? [2.2 + Math.sin(sec * 9) * 0.5, 1.2] : [0.3, 0.3], mood: need ? 'happy' : 'cool', t });
			const me = D[Math.max(0, (on || need || 1) - 1)] || D[0];
			const act = (who, x) => {
				const star = who === STAR;
				if (C) return figure(g, who, x, L.F, Z, star ? { turn: C.turn ?? 8, arms: typeof C.arms === 'function' ? C.arms(q) : C.arms || [0.2, 0.2], mood: typeof C.mood === 'function' ? C.mood(q) : C.mood || 'cool', t, prop: C.prop || null } : { turn: 0, arms: [2.7 + Math.sin(t * 12) * 0.25, 0.2], mood: 'happy', t });
				if (star) return figure(g, who, x + Math.sin(t * 40) * 2, L.F, Z, { arms: [2.7, 2.6], lift: 18, mood: hit ? 'dizzy' : 'shout', t });
				return TRICK[id](g, who, x, L, q);
			};
			pair(g, L, { k, on, t, STAR, DBL: me, act, Z });
			camera(g, L, t, o.flip ? o.flip(q) : 0);
			if (o.front) o.front(g, L, q);
			for (const e of Object.keys(evs)) if (evs[e].p > 0 && G[e]) G[e].set(g, L, evs[e].p, t, evs[e]);
		},
	};
}
