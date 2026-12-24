/** How the hazards of «بادیگارد بیبو» look, waiting and after our hand has been there. Units: art pixels, g: the road. */
import { art, COL } from './sprites.js';
import { HOLE } from './world.js';

const R = Math.round, g1 = '#0f4a3c', g2 = '#2f9e6e';
export const fill = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(R(a), R(b), R(w), R(h)); };
export const blit = (x, c, a, b) => x.drawImage(c, R(a), R(b));
const plank = (x, X, w, t, G) => { const y = G - 3 - Math.max(0, 1 - t * 6) * 18; fill(x, COL.K, X - 6, y - 1, w + 12, 7); fill(x, COL.B, X - 5, y, w + 10, 5); fill(x, '#d19557', X - 5, y, w + 10, 1); fill(x, COL.b, X - 2, y + 2, 2, 2); fill(x, COL.b, X + w, y + 2, 2, 2); };

/** What stands on the road. h: { k, st, ot, seed, y } · X: where · t: seconds, for small movements · near: about to happen */
export function prop(x, h, X, G, t, place, near = false) {
	const ok = h.st === 'ok';
	if (h.k === 'hole') {
		const col = HOLE[place], deep = place === 3 ? 34 : 30;
		fill(x, col[1], X - 1, G, 28, deep + 2); fill(x, col[0], X + 1, G, 24, deep);
		fill(x, COL.A, X - 4, G - 1, 4, 2); fill(x, COL.A, X + 26, G - 1, 4, 2);
		for (let j = 0; j < 4; j++) fill(x, col[1], X + 1 + ((j * 7 + h.seed) % 20), G + 6 + j * 6, 4, 2);
		if (ok) plank(x, X, 26, h.ot, G);
	} else if (h.k === 'puddle') {
		fill(x, '#2f6fc0', X, G, 30, 5); fill(x, '#2f6fc0', X + 3, G + 5, 24, 2); fill(x, COL.S, X + 3, G, 24, 2); fill(x, COL.W, X + 5 + (Math.sin(t * 1.6) + 1) * 6, G + 1, 6, 1); fill(x, '#123a72', X + 6, G + 7, 18, 1);
		if (ok) plank(x, X, 30, h.ot, G);
	} else if (h.k === 'crate') {
		const sway = h.st === 'wait' ? Math.sin(t * 3 + h.seed) * (near ? 2 : 1) : 0, y = G - 64 + (h.y || 0);
		fill(x, COL.K, X + 25, G - 97, 7, 97); fill(x, '#6a4a7a', X + 26, G - 96, 5, 96); fill(x, '#8f6aa0', X + 26, G - 96, 1, 96); fill(x, COL.K, X - 7, G - 98, 40, 7); fill(x, '#8f6aa0', X - 6, G - 97, 38, 2); fill(x, '#6a4a7a', X - 6, G - 95, 38, 3);
		if (h.st === 'wait' || ok) { fill(x, COL.Y, X + sway / 2, G - 92, 1, 28); if (!ok) { fill(x, COL.W, X - 2, G - 80, 2, 1); fill(x, COL.W, X + 1, G - 78, 3, 1); } } else fill(x, COL.Y, X, G - 92, 1, 9);
		if (ok) { const L = 43 * Math.min(1, h.ot * 6); fill(x, COL.K, X - 3, G - L, 6, L); fill(x, COL.B, X - 2, G - L, 4, L); fill(x, '#d19557', X - 2, G - L, 1, L); }
		if (h.st !== 'gone0') blit(x, art('crate'), X - 12 + sway, y);
	} else if (h.k === 'branch') {
		const up = ok ? Math.min(1, h.ot * 5) * 20 : h.st === 'gone0' ? 10 : 0, by = G - 22 - up + Math.sin(t * 2 + h.seed), tr = '#5b3a2a', hi = '#7d5238';
		fill(x, COL.K, X + 35, G - 104, 14, 104); fill(x, tr, X + 36, G - 104, 12, 104); fill(x, hi, X + 36, G - 104, 2, 104); for (let j = 0; j < 9; j++) fill(x, '#3d2418', X + 41 + (j % 3) * 2, G - 98 + j * 11, 3, 2);
		for (const [a, b, w, q, col] of [[8, -128, 70, 20, g1], [0, -116, 86, 16, g1], [14, -136, 48, 10, g2], [10, -112, 22, 6, g2], [50, -122, 18, 6, g2]]) fill(x, col, X + a, G + b, w, q);
		for (let j = 0; j < 36; j += 2) { const yy = by - (j / 36) * 8 * (1 - up / 24); fill(x, COL.K, X + j, yy - 1, 2, 7); fill(x, tr, X + j, yy, 2, 5); fill(x, hi, X + j, yy, 2, 1); }
		for (const [a, b] of [[-4, -4], [4, 5], [10, -8], [17, 3], [23, -9]]) { fill(x, COL.K, X + a - 1, by + b - 1, 9, 7); fill(x, g2, X + a, by + b, 7, 5); fill(x, '#5fd68f', X + a, by + b, 3, 2); }
		if (ok) { const L = 17 + up; fill(x, COL.K, X + 24, G - L + 2, 5, L - 2); fill(x, COL.B, X + 25, G - L + 2, 3, L - 2); fill(x, COL.B, X + 21, G - L, 2, 5); fill(x, COL.B, X + 30, G - L, 2, 5); }
	} else if (h.k === 'dog') {
		if (h.st === 'up') blit(x, art('dogup'), X - 2 + Math.sin(t * 40), G - 19);
		else {
			blit(x, art('dog'), X - 1, G - 15 + (Math.sin(t * 2) > 0 ? 1 : 0));
			if (ok) blit(x, art('pillow'), X - 5, G - 14 - Math.max(0, 1 - h.ot * 6) * 14);
			else for (let j = 0; j < 3; j++) { const u = (t * 0.5 + j / 3) % 1; fill(x, COL.W, X - 2 - u * 8, G - 18 - u * 18, 4, 1); fill(x, COL.W, X - u * 8, G - 17 - u * 18, 1, 1); fill(x, COL.W, X - 2 - u * 8, G - 16 - u * 18, 4, 1); }
		}
	} else if (h.k === 'crab') {
		blit(x, art('crab'), X - 1 + (ok ? 0 : Math.sin(t * 5 + h.seed) * 2), G - 16 - (!ok && Math.sin(t * 9) > 0.4 ? 1 : 0));
		if (ok) blit(x, art('bucket'), X, G - 13 - Math.max(0, 1 - h.ot * 6) * 18);
	}
}
/** The same thing on the way back in his memory, with our hand still at it. */
export function memo(x, k, X, G, t, place) {
	if (k === 'melon') { blit(x, art('half'), X, G - 9); blit(x, art('half'), X + 22, G - 9); } else if (k === 'bat') blit(x, art(Math.floor(t * 4) % 2 ? 'bat0' : 'bat1'), X + 2, G - 46);
	else if (k === 'rain') { blit(x, art('cloud'), X - 2, G - 92); for (let i = 0; i < 9; i++) fill(x, COL.S, X + 3 + i * 4, G - 76 + ((t * 90 + i * 13) % 26), 1, 5); fill(x, COL.K, X + 21, G - 38, 4, 22); fill(x, COL.Y, X + 22, G - 38, 2, 21); blit(x, art('umb'), X + 4, G - 49); } else prop(x, { k, st: 'ok', ot: 9, seed: 3 }, k === 'crate' ? X + 12 : X, G, t, place);
	const at = { hole: [8, 4], puddle: [10, 4], crate: [4, -14], branch: [22, 2], dog: [-1, -7], crab: [7, -5], melon: [11, -20], bat: [8, -30], rain: [14, -20] }[k];
	blit(x, art(k === 'rain' || k === 'crate' ? 'fist' : 'hand'), X + at[0], G + at[1]);
}
export const WIDE = { hole: 46, puddle: 50, crate: 58, branch: 92, dog: 50, crab: 46, melon: 48, bat: 46, rain: 58 };
