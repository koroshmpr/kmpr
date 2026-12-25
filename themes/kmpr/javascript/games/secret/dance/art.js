/**
 * Everything drawn for the dance: his cardboard partner (his own handiwork, so: crooked), both of them from behind for the mirror, his
 * room, and the audience. Pixel rectangles on the grid of his body (10 × 10, 4 px each), like maestro/face.js.
 */
import { pix } from '../../lib/gapo-acts.js';

const K = '#05070f', C = '#c98f55', CD = '#8f5f33', CL = '#e2b07a', P = '#ff8ac2', PD = '#e0629f', M = '#2a1b2e';
const n = (v) => Math.round(v * 100) / 100;
export const box = (c, ...q) => { let d = ''; for (let i = 0; i < q.length; i += 4) d += `M${n(q[i])} ${n(q[i + 1])}h${n(q[i + 2])}v${n(q[i + 3])}h${n(-q[i + 2])}z`; return `<path fill="${c}" d="${d}"/>`; };
const svg = (cls, w, h, vb, inner) => `<svg class="${cls}" width="${w}" height="${h}" viewBox="${vb}" shape-rendering="crispEdges" aria-hidden="true">${inner}</svg>`;

/* ---------- the box ---------- */
const FLAPS = box(CD, 0, 0.9, 4.2, 1.1, 5.6, 0.2, 4, 0.5, 6.2, 0.7, 3.8, 1.3) + box(CL, 0.3, 1.1, 3.6, 0.5, 6.4, 0.9, 3.2, 0.5);
const CARTON = box(K, -0.35, 1.8, 10.7, 7.7) + box(C, 0, 2, 10, 7.2) + box(CD, 0, 8.7, 10, 0.5, 9.5, 2, 0.5, 7.2);
/** The paint did not reach every corner, and it ran. */
const PAINT = box(P, 0.4, 2.3, 8.8, 5.6, 0.1, 3.2, 0.4, 3.6, 9, 2.8, 0.5, 3.1, 1.2, 7.8, 5.6, 0.5, 2.1, 8.2, 0.5, 0.7, 5.4, 8.2, 0.45, 0.4) + box(PD, 0.4, 7.2, 1.6, 0.35, 3.6, 7.6, 2.6, 0.3, 7.4, 2.4, 1.6, 0.35) + box(C, 8.3, 7.1, 0.9, 0.8, 0.4, 2.3, 0.7, 0.4);
/** Two eyes of two sizes, lashes with a thick pen, a smile that slipped, one tooth. */
const FACE = box(M, 1, 3.7, 2.6, 0.45, 0.5, 3.1, 0.55, 0.75, 1.45, 2.85, 0.45, 0.95, 2.6, 3, 0.45, 0.8, 5.7, 3.2, 3.2, 0.5, 6, 2.45, 0.45, 0.85, 7.3, 2.3, 0.45, 0.95, 8.6, 2.6, 0.6, 0.7)
	+ box('#fff', 1.1, 4.1, 2.3, 1.9, 5.9, 3.7, 2.8, 2.5) + box(M, 2, 4.6, 0.95, 1.1, 6.3, 4.3, 1.15, 1.35) + box(PD, 0.7, 6.4, 1.3, 0.35, 0.9, 6.9, 1.2, 0.3, 7.8, 6.5, 1.3, 0.35, 7.6, 6.95, 1.1, 0.3)
	+ box(M, 3.4, 6.5, 0.5, 0.5, 3.9, 6.9, 1.2, 0.45, 5, 7.1, 1.1, 0.45, 6.1, 6.5, 0.45, 0.7) + box('#fff', 4.6, 7.3, 0.6, 0.55);
export const CARD = svg('gd-card-a', 40, 40, '0 0 10 10', FLAPS + CARTON + PAINT + FACE);
/** Behind the paint it is only a box: tape, and which way is up. */
export const CARD_BACK = svg('', 40, 40, '0 0 10 10', FLAPS + CARTON + box('#dcb98a', 4.2, 2, 1.6, 7) + box(CD, 7.2, 4, 0.5, 2.2, 6.7, 4.5, 1.5, 0.4, 6.7, 6.6, 1.5, 0.4) + box(PD, 0, 3.4, 0.4, 1.4, 9.6, 5, 0.4, 0.9));
export const RIBBON = svg('gd-ribbon', 26, 16, '0 0 13 8', '<path fill="#05070f" d="M0 0h5v1h3V0h5v8H8V7H5v1H0z"/><path fill="#e0246f" d="M1 1h3v1h1v4H4v1H1zM9 1h3v6H9V6H8V2h1z"/><path fill="#fff" d="M5 3h3v2H5z"/>');
export const TAPE = svg('gd-tape', 13, 5, '0 0 9 3', '<path fill="#efe2b8" opacity=".9" d="M0 0h9v3H0z"/><path fill="#cdbb84" d="M0 0h1v1H0zM8 2h1v1H8zM0 2h1v1H0z"/>');
/** Her arms are strips of the same cardboard. */
export const PAW = svg('', 16, 16, '0 0 4 4', box(K, 0.4, 0, 3.2, 4, 0, 0.4, 4, 3.2) + box(C, 0.5, 0.5, 3, 3) + box(P, 0.5, 0.5, 2.6, 2.4) + box(CD, 0.5, 3, 3, 0.5));
const feet = (c) => ['is-l', 'is-r'].map((s) => svg(`gd-foot ${s}`, 12, 6, '0 0 6 3', `<path fill="${c}" d="M1 0h4v2h-4z"/>`)).join('');
export const FEET = feet('#38e0c8'), CARD_FEET = feet(CD);

/* ---------- from behind, and somebody else ---------- */
export const BACK = pix(['....tt....', '....tt....', 'rrrrrrrrrr', 'rrrrrrrrrr', 'rrrrrrrrrr', 'rrrrrrrrrr', 'rrrrrrrrrr', 'rrrrrrrrrr', 'mmmmmmmmmm', '.tt....tt.']);
export const OTHER = pix(['....tt....', '....tt....', 'pppppppppp', 'pwwwppwwwp', 'pwkwppwkwp', 'pwwwppwwwp', 'pppppppppp', 'pppppppppp', 'qqqqqqqqqq', '.tt....tt.'], 'is-other').replace('</svg>', `${box('#e0246f', 6.3, 0.1, 1, 2, 7.3, 0.5, 1.5, 1.2, 8.8, 0.1, 1, 2)}${box('#fff', 7.7, 0.7, 0.7, 0.7)}${box(K, 1, 2.75, 3, 0.45, 0.5, 2.3, 0.6, 0.6, 6, 2.75, 3, 0.45, 8.9, 2.3, 0.6, 0.6)}${box('#ffc4df', 0.5, 6.3, 1.6, 0.8, 7.9, 6.3, 1.6, 0.8)}${box('#8a1f55', 4.2, 6.9, 1.6, 0.5)}</svg>`);

/* ---------- things of his ---------- */
export const PROPS = {
	bang: ['ww', 'ww', 'ww', 'ww', '..', 'ww'],
	roll: ['.kkkk.', 'kwwwwk', 'kwkkwk', 'kwwwwk', '.kkkk.', '...www'],
	drop: ['.s.', 'sws', 'sss'],
};
/** The hand of the player: it only comes to show what it can do. */
export const FINGER = svg('gd-finger', 30, 39, '0 0 10 13', '<path fill="#05070f" d="M3 0h2v1h1v4h1v1h2v1h1v4H9v2H2v-2H1V9H0V6h1V5h1v1V1h1z"/><path fill="#fff" d="M3 1h2v5h1v1h2v1h1v3H8v1H3v-1H2V9H1V7h1v1h1z"/><path fill="#c9bcff" d="M3 11h5v1H3zM8 8h1v3H8z"/>');

/* ---------- the room ---------- */
export const DOOR = svg('gd-door', 38, 84, '0 0 19 42', '<path fill="#05070f" d="M0 0h19v42H0z"/><path fill="#7a4a34" d="M1 1h17v41H1z"/><path class="gd-leaf" fill="#b5714a" d="M2 2h15v40H2z"/><path fill="#8d5236" d="M4 5h11v13H4zM4 22h11v15H4z"/><path fill="#a2623f" d="M5 6h9v11H5zM5 23h9v13H5z"/><path fill="#ffc93c" d="M14 20h2v2h-2z"/><path class="gd-gap" fill="#ffe9a8" d="M2 2h4v40H2z"/>');
/** His hat hangs on it, and from far away it looks a little like somebody. */
export const STANDER = svg('gd-coat', 28, 76, '0 0 14 38', '<path fill="#05070f" d="M3 1h8v3h2v3h-2v1H8v26h3v2h2v2H1v-2h2v-2h3V8H3V7H1V4h2z"/><path fill="#1c2540" d="M4 2h6v3H4zM2 5h10v1H2z"/><path fill="#c9473f" d="M4 4h6v1H4z"/><path fill="#b07a48" d="M6 8h2v26H6z"/><path fill="#8f5f33" d="M2 35h10v2H2zM4 34h6v1H4z"/><path fill="#05070f" d="M2 11h10v16H2z"/><path fill="#3c5a8c" d="M3 12h8v14H3z"/><path fill="#2c4268" d="M3 12h2v14H3zM6 12h1v14H6z"/>');
export const CHAIRS = svg('gd-chairs', 54, 62, '0 0 27 31', '<path fill="#05070f" d="M1 9h3v8h12v3h2V9h3v22h-3V22h-1v9h-3v-9H4v9H1zM8 0h2v2h10V0h2v9H8z"/><path fill="#b5714a" d="M2 10h1v20H2zM15 21h1v9h-1zM4 18h11v1H4zM19 10h1v20h-1zM9 1h0v7h12V3H9z"/><path fill="#d98d5f" d="M9 3h12v2H9zM4 18h11v.6H4z"/>');
export const WINDOW = svg('gd-window', 64, 72, '0 0 32 36', '<path fill="#05070f" d="M0 0h32v36H0z"/><path fill="#1b2a6b" d="M2 2h13v15H2zM17 2h13v15H17zM2 19h13v14H2zM17 19h13v14H17z"/><path fill="#ffe1a0" d="M21 5h4v1h1v1h1v4h-1v1h-1v1h-4v-1h2v-1h1V7h-1V6h-2z"/><path fill="#fff" d="M5 6h1v1H5zM10 11h1v1h-1zM19 14h1v1h-1zM12 4h1v1h-1z"/><path fill="#24378a" d="M2 26h5v7H2zM9 23h6v10H9zM17 28h5v5h-5zM24 24h6v9h-6z"/><path fill="#f5a524" d="M4 28h1v1H4zM11 26h1v1h-1zM26 27h1v1h-1z"/>');
/** The dance as he understood it: two pairs of feet and an arrow that got lost. */
export const PLAN = svg('gd-plan', 48, 58, '0 0 24 29', '<path fill="#05070f" d="M0 1h24v28H0z"/><path fill="#fff6e0" d="M1 2h22v26H1z"/><path fill="#d9c59a" d="M1 26h22v2H1z"/><path fill="#c9473f" d="M11 0h2v3h-2zM10 1h4v1h-4z"/><path fill="#38a896" d="M4 6h2v3H4zM4 10h2v1H4zM8 7h2v3H8zM8 11h2v1H8zM5 18h2v3H5zM5 22h2v1H5zM10 19h2v3h-2zM10 23h2v1h-2z"/><path fill="#e0629f" d="M15 8h2v3h-2zM15 12h2v1h-2zM19 6h2v3h-2zM19 10h2v1h-2zM16 20h2v3h-2zM16 24h2v1h-2z"/><path fill="#2a1b2e" d="M6 14h7v1H6zM12 13h1v1h-1zM13 14h1v1h-1zM12 15h1v1h-1zM17 15h1v3h-1zM18 14h2v1h-2z"/>');
/** Small wet steps: past the place where the box stood, around it, to the door. */
export const TRACKS = svg('gd-tracks', 160, 26, '0 0 160 26', [[72, 14], [79, 17], [87, 20], [96, 23], [105, 20], [114, 23], [123, 20], [132, 23], [141, 20], [148, 15], [147, 8], [152, 2]].map(([x, y], i) => `<path fill="#8fc9ff" d="M${x} ${y}h5v2h-5z"/><path fill="#e9f6ff" d="M${x + (i % 2 ? 1 : 3)} ${y}h1v1h-1z"/>`).join(''));
/** Kitchen foil and patience. */
export const BALL = svg('gd-ball', 42, 42, '0 0 14 14', '<path fill="#05070f" d="M4 0h6v1h2v2h1v1h1v6h-1v1h-1v2h-2v1H4v-1H2v-2H1v-1H0V4h1V3h1V1h2z"/><path fill="#8fa0c4" d="M4 1h6v1h1v1h1v1h1v6h-1v1h-1v1h-1v1H4v-1H3v-1H2v-1H1V4h1V3h1V2h1z"/><g class="is-a"><path fill="#fff" d="M4 2h2v2H4zM8 4h2v2H8zM2 6h2v2H2zM6 8h2v2H6zM10 8h2v2h-2z"/><path fill="#c9d6ff" d="M6 5h2v2H6zM4 9h2v2H4zM10 3h1v2h-1zM8 10h2v2H8z"/></g><g class="is-b"><path fill="#fff" d="M6 2h2v2H6zM2 4h2v2H2zM10 6h2v2h-2zM4 7h2v2H4zM8 9h2v2H8z"/><path fill="#c9d6ff" d="M8 2h2v2H8zM4 5h2v2H4zM2 8h2v2H2zM6 10h2v2H6z"/></g>');
/** One of the machines from the hall, seen from behind; its screen lights the floor in front of it. */
export const machine = (c, i) => `<span class="gd-mac" style="--c:${c};--i:${i}">${svg('', 48, 66, '0 0 16 22', `<path class="is-glow" fill="${c}" d="M1 0h14v3H1z"/><path fill="#05070f" d="M1 2h14v3h1v17H0V5h1z"/><path fill="#141b38" d="M2 3h12v3H2zM1 7h14v15H1z"/><path fill="#26325e" d="M4 9h8v1H4zM4 11h8v1H4zM4 13h8v1H4zM2 7h1v15H2z"/><path class="is-glow" fill="${c}" d="M2 3h12v1H2z"/>`)}</span>`;
