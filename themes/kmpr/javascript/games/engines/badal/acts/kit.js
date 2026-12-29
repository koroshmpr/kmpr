/**
 * «بدلکار» — the famous sequences (acts): what all of them share. An act is a small game of its own with one finger; a film plays its
 * act first, then the leap. The temper of the director is its rule (see the head of every act).
 *
 *   make({ who, n, seed, fx, say, shake, calm, touch }) → {
 *     how             one sentence: what the finger does
 *     goals()         [[text, done] × 3], the three stars; the first one = the scene is in the can
 *     step(dt)        always DT; down(side) / up(): the finger, side −1 left, 1 right
 *     over            null, or { ok, why, p points }
 *     draw(g, W, t)   the whole picture, 600 high
 *   }
 * Nothing in step() may depend on the clock or on chance except dice(seed): the premiere plays the same take again from its keys.
 */
import { hero, posture, line, clamp, dot } from '../art.js';
import { ACTORS } from '../people.js';
import { JOINT, use, backIn, legIn, armIn, chestIn, headIn } from '../brick.js';
import { FONT } from '../../../lib/util.js';

export const DT = 1 / 120;
export const ease = (k) => { const q = clamp(k, 0, 1); return q * q * (3 - 2 * q); };
export const word = (g, what, x, y, px, c = '#fff', edge = 'rgba(30,12,24,.86)') => { g.font = `900 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.lineJoin = 'round'; g.lineWidth = px * 0.22; g.strokeStyle = edge; g.strokeText(what, x, y); g.fillStyle = c; g.fillText(what, x, y); };
export const lead = (id) => ACTORS[id] || ACTORS.stunt;
/**
 * A figure with its soles at (x, y), z times as large. s: { mode: aim | run | fly | done, step (phase of the run), a, vy, hold, pose (eleven joints of its own) }
 * st: an object that keeps the last pose; o: mood, dir, prop, back … of hero().
 */
export function man(g, p, x, y, z, s, st, o = {}) {
	const px = s.step || 0, dir = o.dir || 1;
	g.save();
	g.translate(x, y);
	g.scale(z, z);
	const J = s.pose ? s.pose.map(([a, b]) => [a * dir, b - 46]) : posture({ mode: 'run', ok: true, a: 0, vy: 0, dir, ...s, x: px, y: -46 }, st, o.dt || 1 / 60, o.t || 0, 0, p).map(([a, b]) => [a - px, b]);
	if (s.a && s.pose) { g.translate(0, -46); g.rotate(s.a); g.translate(0, 46); }
	hero(g, J, p, o);
	g.restore();
}
/**
 * The lead of a sequence, turned a little to the side he goes: stiff pieces that swing in their joints, so that every pose reads at a glance.
 * (x, y) = his soles, z = how large. o: legs [far, near] and arms [front, back] as angles (+ = forwards), lean, turn (the look), lift (the hat
 * in the wind), mood, t, dir, prop: a drawing for the front hand, behind: a drawing for the back hand; ground: false = in the air
 */
export function figure(g, p, x, y, z, { legs = [0, 0], arms = [0.12, 0.12], lean = 0, turn = 10, lift = 0, mood = 'cool', t = 0, dir = 1, prop = null, behind = null, ground = true } = {}) {
	const S = 0.4 * z * (p.tiny || 1), sink = ground ? 72 * (1 - Math.cos(Math.min(Math.abs(legs[0]), Math.abs(legs[1])))) : 0;
	const leg = (side) => { g.save(); g.translate(side ? -12 : 12, 0); legIn(g, p, side, -legs[side]); g.restore(); };
	const hand = (side, a, f) => { const [hx, hy] = armIn(g, p, side, a); if (f) { g.save(); g.translate(hx, hy); use(g); f(t); g.restore(); } };
	g.save();
	g.translate(x, y);
	g.scale(S * dir, S);
	g.translate(-150, sink - JOINT.sole);
	g.translate(150, 322); g.rotate(lean); g.translate(-150, -322);
	backIn(g, p, t);
	g.save(); g.translate(150, 322); g.rotate(-lean * 0.7); g.translate(-150, -322); leg(1); leg(0); g.restore();
	if (p.tutu) for (let i = -4; i <= 4; i++) { g.save(); g.translate(150 + i * 13, 304); g.rotate(-i * 0.24); dot(g, 0, 18, 13, 31, i % 2 ? p.body[0] : p.body[1]); g.restore(); }
	g.save(); g.translate(150, 0); g.scale(0.9, 1); g.translate(-150, 0); chestIn(g, p, t); g.restore();
	g.save(); g.translate(150, 208); g.rotate(-lean * 0.55); g.translate(-150, -208); headIn(g, p, { mood, t, turn, lift }); g.restore();
	hand(0, arms[1], behind);
	hand(1, arms[0], prop);
	g.restore();
}
/** Legs, arms and bounce of a run; f = phase. */
export const stride = (f, w = 0.85) => { const q = Math.sin(f); return { legs: [q * w, -q * w], arms: [1.15 + Math.cos(f * 2) * 0.1, -q * 1.15], bounce: Math.abs(Math.cos(f)) * 7 }; };
/** Bars of the wide screen; k = 0…1 how far they are in, h = height of the strip that stays. */
export const bars = (g, W, k, h = 250) => { if (k <= 0) return; const d = ((600 - h) / 2) * k; g.fillStyle = '#07050a'; g.fillRect(0, 0, W, d); g.fillRect(0, 600 - d, W, d); };
/** Lines of speed or wind. */
export const streaks = (g, W, t, v, c, n = 14, y0 = 40, y1 = 560) => { for (let i = 0; i < n; i++) { const y = y0 + ((i * 97) % (y1 - y0)), l = 40 + ((i * 53) % 90), x = W + 120 - ((t * v * (0.7 + ((i * 31) % 10) / 14) + i * 211) % (W + 320)); line(g, [[x, y], [x + l, y]], c, 1.6 + (i % 3) * 0.6); } };
