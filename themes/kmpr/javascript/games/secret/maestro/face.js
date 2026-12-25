/**
 * His face as a teacher, on his own 10 × 10 grid (the figure of kc-gapo-c): eyes, brows and mouth are parts, so one eye can get
 * narrow while the other stares. Also everything drawn for this game: glasses, hands, baton and the things on the stage.
 */
import { pix } from '../../lib/gapo-acts.js';

const K = '#05070f', W = '#fff', T = '#38e0c8', RED = '#ff4d5a', D = '#b3202f', M = '#7c1220', P = '#ff8f98';
const n = (v) => Math.round(v * 100) / 100;
const box = (c, ...q) => { let d = ''; for (let i = 0; i < q.length; i += 4) d += `M${n(q[i])} ${n(q[i + 1])}h${n(q[i + 2])}v${n(q[i + 3])}h${n(-q[i + 2])}z`; return `<path fill="${c}" d="${d}"/>`; };
const flip = (x, w, right) => (right ? 10 - x - w : x);

/** kind of eye at its place: s = 0 left, 1 right; lx, ly = where he looks (-1 … 1) */
const EYE = {
	open: (x, lx, ly) => box(W, x, 3, 3, 3) + box(K, x + 0.9 + lx * 0.9, 3.9 + ly * 0.9, 1.2, 1.2),
	wide: (x, lx, ly) => box(W, x, 2.5, 3, 4, x - 0.5, 3, 4, 3) + box(K, x + 1.05 + lx, 4.05 + ly, 0.9, 0.9),
	shine: (x) => box(W, x, 3, 3, 3) + box(K, x + 0.4, 3.3, 2.2, 2.5) + box(W, x + 0.7, 3.6, 0.8, 0.8, x + 1.8, 4.9, 0.45, 0.45),
	happy: (x) => box(K, x + 0.5, 3.2, 2, 0.5, x, 3.7, 1, 0.5, x + 2, 3.7, 1, 0.5, x, 4.2, 0.5, 1, x + 2.5, 4.2, 0.5, 1),
	shut: (x) => box(K, x, 4.2, 0.5, 0.5, x + 0.5, 4.7, 2, 0.5, x + 2.5, 4.2, 0.5, 0.5),
	tight: (x, lx, ly, s) => box(K, ...(s ? [x, 4.3, 1, 0.5, x + 1, 3.8, 1, 0.5, x + 1, 4.8, 1, 0.5, x + 2, 3.3, 1, 0.5, x + 2, 5.3, 1, 0.5] : [x + 2, 4.3, 1, 0.5, x + 1, 3.8, 1, 0.5, x + 1, 4.8, 1, 0.5, x, 3.3, 1, 0.5, x, 5.3, 1, 0.5])),
	thin: (x, lx) => box(D, x, 3.1, 3, 0.7) + box(W, x, 4.1, 3, 0.9) + box(K, x + 0.9 + lx * 0.9, 4.1, 1.2, 0.9, x, 3.7, 3, 0.45) + box(D, x, 5, 3, 0.4),
	half: (x, lx, ly) => box(W, x, 3, 3, 3) + box(K, x + 0.9 + lx * 0.9, 4.4 + Math.max(0, ly) * 0.4, 1.2, 1.2) + box(D, x, 3, 3, 1.2) + box(K, x, 4.2, 3, 0.4),
};
const BROW = {
	angry: (s) => box(K, flip(0.7, 1.2, s), 1.9, 1.2, 0.7, flip(1.9, 1.2, s), 2.4, 1.2, 0.7, flip(3.1, 1.1, s), 2.9, 1.1, 0.7),
	sad: (s) => box(K, flip(0.7, 1.2, s), 2.9, 1.2, 0.6, flip(1.9, 1.1, s), 2.45, 1.1, 0.6, flip(3, 1.1, s), 2, 1.1, 0.6),
	up: (s) => box(K, flip(1, 3, s), 2.05, 3, 0.5),
};
const MOUTH = {
	smile: box(M, 3.2, 6.4, 0.5, 0.5, 3.7, 6.9, 2.6, 0.5, 6.3, 6.4, 0.5, 0.5) + box(W, 4.15, 7.4, 0.8, 0.7, 5.05, 7.4, 0.8, 0.7),
	grin: box(M, 3.2, 6.3, 3.6, 1, 3.7, 7.3, 2.6, 0.6) + box(W, 3.9, 6.3, 2.2, 0.5) + box(P, 4.3, 7.3, 1.4, 0.45),
	sing: box(M, 4, 6.4, 2, 1.5) + box(P, 4.3, 7.4, 1.4, 0.5),
	o: box(K, 4.5, 6.8, 1, 1.2),
	flat: box(M, 3.9, 7, 2.2, 0.5),
	smirk: box(M, 3.8, 7.1, 2, 0.5, 5.8, 6.6, 0.7, 0.5) + box(W, 4.4, 7.6, 0.7, 0.5),
	sad: box(M, 3.7, 7.4, 0.5, 0.5, 4.2, 6.9, 1.6, 0.5, 5.8, 7.4, 0.5, 0.5),
	wobble: box(M, 3, 6.9, 0.8, 0.5, 3.8, 7.3, 0.8, 0.5, 4.6, 6.9, 0.8, 0.5, 5.4, 7.3, 0.8, 0.5, 6.2, 6.9, 0.8, 0.5),
	kiss: box(M, 4.5, 6.6, 0.8, 0.45, 5.1, 6.95, 0.45, 0.45, 4.5, 7.3, 0.8, 0.45),
	bite: box(M, 3.4, 6.6, 3.2, 1.2) + box(W, 3.8, 6.6, 2.4, 0.4),
};
/** l, r: eyes · bl, br: brows · mouth · lx, ly: where he looks · blush · feet: false when they move on their own */
export const paint = ({ l = 'open', r = l, bl = '', br = bl, mouth = 'smile', lx = 0, ly = 0, blush = false, feet = true }) =>
	`<g class="gm-leaf">${box(T, 4, 0, 2, 2)}</g>${feet ? box(T, 1, 9, 2, 1, 7, 9, 2, 1) : ''}${box(RED, 0, 2, 10, 6)}${box(D, 0, 8, 10, 1)}${blush ? box('#ffa9b0', 0.2, 6, 2.3, 1.3, 7.5, 6, 2.3, 1.3) : box(P, 0.5, 6.3, 1.6, 0.8, 7.9, 6.3, 1.6, 0.8)}${EYE[l](1, lx, ly, 0)}${EYE[r](6, lx, ly, 1)}<g class="gm-brow">${bl ? BROW[bl](0) : ''}${br ? BROW[br](1) : ''}</g>${MOUTH[mouth]}${box('#1c2540', 3.4, 8.3, 1.2, 1.5, 5.4, 8.3, 1.2, 1.5, 4.5, 8.7, 1, 0.7)}`;
/** Round and black, like every good old teacher: a soft shine on the frame, a glint in the glass. */
const F = '#0b0d14', S = '#4d556b';
const rim = (x) => box(F, x + 0.1, 2.2, 2.8, 0.6, x + 0.1, 6.2, 2.8, 0.5, x - 0.7, 3, 0.6, 3, x + 3.1, 3, 0.6, 3, x - 0.3, 2.6, 0.5, 0.5, x + 2.8, 2.6, 0.5, 0.5, x - 0.3, 5.9, 0.5, 0.5, x + 2.8, 5.9, 0.5, 0.5) + box(S, x + 0.4, 2.3, 1.2, 0.2, x - 0.6, 3.3, 0.2, 0.8) + box('#fff', x + 2.45, 3.05, 0.35, 0.35, x + 2.45, 3.55, 0.35, 0.35);
const svg = (cls, inner, w = 40, h = 40, vb = '0 0 10 10') => `<svg class="${cls}" width="${w}" height="${h}" viewBox="${vb}" shape-rendering="crispEdges" aria-hidden="true">${inner}</svg>`;
const front = rim(1) + rim(6) + box(F, 4.6, 3.5, 0.8, 0.5);
export const SPECS = svg('gm-specs is-front', front), SPECS_SIDE = svg('gm-specs is-side', rim(5) + box(F, 1.2, 3.8, 3.1, 0.5)), LOST = svg('gm-lost', front, 40, 20, '0 2 10 5');

/** Rows of letters, s px a letter (he himself: 4). */
export const pic = (rows, s = 4, cls = '') => pix(rows, cls).replace(/width="(\d+)" height="(\d+)"/, (_, a, b) => `width="${(a / 4) * s}" height="${(b / 4) * s}"`);
/** A mitten in the colour of his feet, a shade under it. */
export const HAND = svg('', box('#0e5f57', 0.5, 0, 3, 4, 0, 0.5, 4, 3) + box(T, 0.5, 0.5, 3, 2.5) + box('#1d9c8d', 0.5, 2.5, 3, 1) + box('#a5f5e8', 1, 0.9, 1, 0.5), 16, 16, '0 0 4 4');
/** The cork lies in the hand; it points to the right. */
export const BATON = `<svg class="gm-bat" width="36" height="6" viewBox="0 0 36 6" shape-rendering="crispEdges" aria-hidden="true"><path fill="${K}" d="M0 0h13v1h23v4H13v1H0z"/><path fill="#f5a524" d="M1 1h11v4H1z"/><path fill="#fff" d="M13 2h22v2H13z"/></svg>`;
export const PROP = {
	heart: ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
	ask: ['.www.', 'w...w', '...ww', '..w..', '.....', '..w..'],
	star: ['..w..', '..y..', 'wywyw', '..y..', '..w..'],
	note: ['..yy', '..y.', '..y.', 'yyy.', 'yy..'],
	tear: ['.t', 'tt', 'tt'],
	drop: ['.s.', '.s.', 'sws', 'sss'],
	puff: ['.ss.', 'ssss', '.ss.'],
	crumb: ['oo', 'bo'],
	sheet: ['wwwwwwwww', 'wsssssssw', 'wwkwwwwkw', 'wskskssks', 'wkkwkkwkk', 'wsssssssw', 'wwwwwwwww'],
};
/** The note stand from behind, tall and wide enough to hide him, with two sheets in it. */
export const STAND = `<svg class="gm-stand" width="52" height="50" viewBox="0 0 26 25" shape-rendering="crispEdges" aria-hidden="true"><path fill="${K}" d="M2 2h9v3h4V1h9v4h2v15h-2v1H2v-1H0V5h2z"/><path fill="#fff6e0" d="M3 3h7v3H3zM16 2h7v4h-7z"/><path fill="#d9c59a" d="M4 4h5v.5H4zM17 3h5v.5h-5zM17 4.500h5v.5h-5z"/><path fill="#a4622f" d="M1 6h24v14H1z"/><path fill="#c98144" d="M1 6h24v1.500H1z"/><path fill="#7d451d" d="M1 18.500h24V20H1zM3 9h1v7H3zM22 9h1v7h-1z"/><path fill="#ffd98a" d="M10 9h7v2h-7zM10 11h1v4h-1zM16 11h1v3h-1zM8 14h3v2H8zM14 13h3v2h-3z"/><path fill="${K}" d="M11 21h4v2h4v2H7v-2h4z"/></svg>`;
/** He stands on it: small, round at the front, worn in the middle. */
export const PODIUM = '<svg class="gm-podium" width="64" height="18" viewBox="0 0 32 9" shape-rendering="crispEdges" aria-hidden="true"><path fill="#05070f" d="M2 0h28v1h1v1h1v6h-1v1H1V8H0V2h1V1h1z"/><path fill="#e0a05c" d="M2 1h28v1H2z"/><path fill="#c07a3c" d="M1 2h30v2H1z"/><path fill="#8f5224" d="M1 5h30v3H1z"/><path fill="#6b3a17" d="M8 5h.5v3H8zM16 5h.5v3h-.5zM24 5h.5v3h-.5z"/><path fill="#ffd98a" d="M12 6h1v1h-1zM19.500 6h1v1h-1z"/></svg>';
/** Somebody lost it. Nobody says who. */
export const BOW = '<svg class="gm-bow" width="28" height="16" viewBox="0 0 7 4" shape-rendering="crispEdges" aria-hidden="true"><path fill="#05070f" d="M0 0h3v.5h1V0h3v4H4v-.5H3V4H0z"/><path fill="#e0246f" d="M.5.5h1.4V1h.8v2h-.8v.5H.5zM6.500 .5H5.100V1h-.8v2h.8v.5h1.4z"/><path fill="#fff" d="M2.800 1.200h1.400v1.600H2.800z"/></svg>';
