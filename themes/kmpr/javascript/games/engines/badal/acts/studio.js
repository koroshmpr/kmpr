/**
 * «بدلکار» — what the backstage of every film has (the films played by the rule of swap.js): the hall, the painted wall on its laths, lamps,
 * the camera, the star on his chair with tea, the double who waits; and the people and guests that turn up in more than one film.
 */
import { lerp, lin, rr, dot, path, line, studs, layer } from '../art.js';
import { p as P, e as El } from '../brick.js';
import { ACTORS } from '../people.js';
import { FONT } from '../../../lib/util.js';
import { figure, stride, ease } from './kit.js';

export const text = (g, s, x, y, px, c) => { g.font = `900 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = c; g.fillText(s, x, y); };
/** The double: the costume of the star on the man who never looks like him. */
export const double = (p) => ({ ...p, skin: 'fair', nose: 15, beard: null, eye: { k: 'white', w: 13, h: 14, r: 6.5 }, brow: ['#d9541e', 10, -3, 126, 8, 0], mouth: ['smile', 198, '#7c2f2c', 10],
	face: () => { El(100, 180, 13, 9, 'rgba(240,90,80,.35)'); El(200, 180, 13, 9, 'rgba(240,90,80,.35)'); },
	over: () => P('M150 176C132 166 112 170 96 186 90 194 82 190 80 182 82 206 112 208 132 198 142 194 148 190 150 188 152 190 158 194 168 198 188 208 218 206 220 182 218 190 210 194 204 186 188 170 168 166 150 176Z', '#d9541e'),
	hair: () => { for (const [x, y, r] of [[84, 120, 13], [78, 138, 12], [86, 152, 10], [216, 120, 13], [222, 138, 12], [214, 152, 10]]) El(x, y, r, r, '#e8662a'); } });
/** In a wide shot nobody sees a face: it lies in the shade. */
export const shy = (p) => ({ ...p, over: () => P('M80 112H220V160Q150 172 80 160Z', 'rgba(30,14,10,.5)') });
/** A helper of the crew; c = the colour of his cap. */
export const crew = (c = '#ffd23f', body = ['#5fb8d8', '#3f8fb0']) => ({ ...ACTORS.stunt, skin: 'tan', body, legs: ['#3b3f5c', '#2a2d44'], shoe: '#1c1a26', belt: '#2a2d44', arm: 0, chest: () => {}, mid: 0, prop: 0, back: 0, over: 0, beard: 0, ears: 1, hat: () => { P('M82 124C82 82 112 72 150 72S218 82 218 124Z', c); P('M196 112H252Q256 124 246 126H196Z', c); }, hair: () => P('M82 150V118H218V150L208 140H92Z', '#33211a') });
export const CREW = crew();
export const tea = () => { P('M-11-22H11L8 8H-8Z', 'rgba(255,255,255,.8)'); P('M-10-12H10L8 7H-8Z', '#c8542a'); El(0, 10, 15, 4, '#fff'); };
export const cat = (g, x, y, z, t, dir = -1) => {
	g.save(); g.translate(x, y); g.scale(z * dir, z);
	const w = Math.sin(t * 14);
	line(g, [[-20, -16], [-34, -30], [-30, -44]], '#e07f28', 6);
	for (const [lx, a] of [[-14, w], [-4, -w], [8, w], [18, -w]]) rr(g, lx - 3 + a * 3, -8, 6, 9, 2, '#d9741e');
	rr(g, -22, -26, 44, 20, 9, '#f0933a'); for (const sx of [-10, 0, 10]) rr(g, sx - 2, -26, 4, 10, 2, '#d9741e');
	path(g, [[10, -36], [14, -48], [20, -37]], '#f0933a'); path(g, [[24, -37], [31, -48], [34, -35]], '#f0933a'); rr(g, 8, -40, 28, 23, 8, '#f6a44a');
	dot(g, 17, -29, 2.6, 3.2, '#1a1010'); dot(g, 28, -29, 2.6, 3.2, '#1a1010'); dot(g, 23, -23, 2.4, 1.8, '#e8607a');
	g.restore();
};
export const mic = (g, x, y, z, x0, y0) => { line(g, [[x0, y0], [x, y - 20 * z]], '#15111f', 5 * z); g.save(); g.translate(x, y); g.rotate(0.25); dot(g, 0, 0, 13 * z, 25 * z, '#8a8f9e'); for (let i = -2; i <= 2; i++) line(g, [[-11 * z, i * 8 * z], [11 * z, i * 8 * z + 4 * z]], '#6a6f7e', 2 * z); dot(g, -4 * z, -8 * z, 3 * z, 7 * z, 'rgba(255,255,255,.3)'); g.restore(); };

/**
 * The hall with the painted wall: W × H in units of the set, the lowest `low` of them lie under the button. paint(g, w, h) paints the wall
 * (clipped, its corner at 0, 0). Gives back where everything is: F the floor, cx the middle, mid the mark before the camera, the wall bx by bw bh.
 */
export function hall(g, W, H, low, paint) {
	const F = H - low, cx = W / 2 + 6, bh = Math.min(F - 44, 240), bw = 252, bx = cx - 120, by = F - bh, mid = cx + 8;
	g.fillStyle = lin(g, 0, 0, 0, H, '#2b2540', '#463a5c'); g.fillRect(0, 0, W, H);
	g.fillStyle = 'rgba(255,255,255,.03)'; for (let y = 0, r = 0; y < F; y += 26, r++) for (let x = -(r % 2) * 26; x < W; x += 52) if ((x * 7 + r * 13) % 5 < 2) g.fillRect(x + 1, y + 1, 50, 24);
	for (const d of [-1, 1]) line(g, [[cx + 6 + d * (bw / 2 - 4), by + 40], [cx + 6 + d * (bw / 2 + 36), F]], '#c89a62', 7);
	rr(g, bx - 7, by - 7, bw + 14, bh + 7, 4, '#d9ad74');
	g.save(); g.beginPath(); g.rect(bx, by, bw, bh); g.clip(); g.translate(bx, by); paint(g, bw, bh); g.restore();
	line(g, [[0, 10], [W, 10]], '#15111f', 8);
	for (const [x, d] of [[cx - 120, 1], [cx + 6, 0], [cx + 132, -1]]) { line(g, [[x, 10], [x, 28]], '#15111f', 4); g.save(); g.translate(x, 36); g.rotate(-d * 0.5); rr(g, -15, -11, 30, 23, 5, '#15111f'); rr(g, -12, 11, 24, 5, 2, '#fff3bd'); g.restore(); g.save(); g.globalCompositeOperation = 'lighter'; path(g, [[x - 9 + d * 8, 48], [x + 12 + d * 8, 48], [x + 80 + d * 100, F], [x - 80 + d * 100, F]], 'rgba(255,238,180,.06)'); g.restore(); }
	g.fillStyle = lin(g, 0, F, 0, H, '#8a6f9a', '#54426a'); g.fillRect(0, F, W, H - F); studs(g, -10, W + 10, F + 1, '#b196c0', '#6a5580', 1.1); g.fillStyle = '#b196c0'; g.fillRect(0, F, W, 4);
	return { W, H, F, cx, bh, bw, bx, by, mid };
}
/** The belt he runs on without getting anywhere. */
export const treadmill = (g, L, runs, sec) => { rr(g, L.mid - 48, L.F - 9, 96, 11, 5, '#15111f'); for (let i = 0; i < 5; i++) dot(g, L.mid - 36 + i * 18 + (runs ? (sec * 60) % 18 - 9 : 0), L.F - 3.5, 3, 3, '#6a5580'); };
/** A helper on a ladder at the right edge; o = what figure() takes. Gives back where he stands. */
export const ladder = (g, L, o, who = CREW) => {
	const lx = Math.min(L.cx + 172, L.W - 22), F = L.F;
	line(g, [[lx - 14, F], [lx - 6, F - 96]], '#c89a62', 5); line(g, [[lx + 14, F], [lx + 6, F - 96]], '#c89a62', 5); for (let i = 1; i < 5; i++) line(g, [[lx - 13 + i * 1.6, F - i * 20], [lx + 13 - i * 1.6, F - i * 20]], '#c89a62', 4);
	figure(g, who, lx, F - 62, 0.62, { dir: -1, turn: 10, ...o });
	return lx;
};
/**
 * Both of them: who is before the camera stands on the mark, the other one beside it: the star on his chair with tea, the double hopping
 * on his toes. k = 0 … 1 how far the double is in; act(who, x) draws the one on the mark.
 */
export function pair(g, L, { k, on, t, STAR, DBL, act, Z = 0.9 }) {
	const { F, cx, mid } = L, e = ease(k), sx = lerp(mid, cx + 126, e), dx = lerp(cx - 100, mid, e), moving = k > 0.03 && k < 0.97;
	const walk = (who, x) => { const q = stride(t * 15, 0.7); figure(g, who, x, F - q.bounce * 0.5, Z, { ...q, dir: on ? 1 : -1, mood: 'cool', t }); };
	const star = () => { if (moving) walk(STAR, sx); else if (k >= 0.97) { rr(g, cx + 134, F - 46, 44, 5, 2, '#15111f'); line(g, [[cx + 138, F], [cx + 174, F - 44]], '#15111f', 4); line(g, [[cx + 174, F], [cx + 138, F - 44]], '#15111f', 4); rr(g, cx + 136, F - 78, 40, 22, 3, '#d8302c'); figure(g, STAR, sx, F, Z, { dir: -1, turn: 8, arms: [1.7 + Math.sin(t * 2) * 0.08, 0.2], mood: 'happy', t, prop: tea }); } else act(STAR, sx); };
	const dbl = () => { if (moving) walk(DBL, dx); else if (k <= 0.03) figure(g, DBL, dx, F - Math.abs(Math.sin(t * 5)) * 3, Z, { turn: 10, arms: [0.5, 0.9], legs: [0.5, -0.5], lean: 0.12, mood: 'cool', t }); else act(DBL, dx); };
	if (on) { star(); dbl(); } else { dbl(); star(); }
}
/** The camera on its three legs, at the left; flip = 0 … 1 how far it is turned upside down. */
export const camera = (g, L, t, flip = 0) => { g.save(); g.translate(Math.max(L.cx - 158, 22), L.F + 12); g.scale(0.8, 0.8); for (const d of [-24, 0, 24]) line(g, [[0, -62], [d, 0]], '#15111f', 6); g.translate(0, -84); g.scale(1, 1 - 2 * flip); g.translate(0, 84); rr(g, -24, -100, 50, 38, 6, '#2a2438'); rr(g, 24, -92, 24, 22, 4, '#15111f'); dot(g, 49, -81, 5, 9, '#8fe3ff'); dot(g, -8, -112, 15, 15, '#3a3350'); dot(g, 16, -110, 12, 12, '#3a3350'); if (Math.floor(t * 2) % 2) dot(g, 0, -90, 4, 4, '#ff4d5e'); g.restore(); };
/** A picture that never changes (the world behind a close-up) is painted once and kept: key → a layer w × h, drawn at (0, 0). */
const kept = new Map();
export const keep = (g, key, w, h, paint) => { let L = kept.get(key); if (!L) { if (kept.size > 30) kept.clear(); kept.set(key, (L = layer(Math.ceil(w), Math.ceil(h), 1.5, paint))); } g.drawImage(L.c, 0, 0, L.w, L.h); };
/** A word on the screen that has to be read over any picture. */
export const note = (g, x, y, what, px = 16) => { g.font = `900 ${px}px ${FONT}`; const w = g.measureText(what).width + px * 1.3; rr(g, x - w / 2, y - px * 0.95, w, px * 1.9, px * 0.6, 'rgba(18,12,28,.78)'); text(g, what, x, y + 1, px, '#fff'); };
/** A sign of cardboard with a word on it, as the crew labels its tricks. */
export const label = (g, x, y, what, a = 0, px = 9.5, c = '#d8302c') => { g.save(); g.translate(x, y); g.rotate(a); g.font = `900 ${px}px ${FONT}`; const w = g.measureText(what).width + 12; rr(g, -w / 2, -px * 0.95, w, px * 1.9, 3, '#fff'); text(g, what, 0, 1, px, c); g.restore(); };
