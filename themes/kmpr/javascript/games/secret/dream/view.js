/**
 * The picture of «خواب بیبو»: a night sky that stands still, and a square board that turns in front of it. Walls and floor are
 * painted once on a canvas, everything else is an element on it. Only transforms move. Things that have an upright (he, the
 * pieces, the clocks) are turned back while the board turns, so they always stand on the floor of the moment.
 */
import { clamp, lerp } from '../../lib/util.js';
import { svg } from '../sprites.js';
import { guarded, snake } from './rules.js';

const T = 12; // art pixels of a square
export const TURN = 350;
/** floor, its pattern, wall, light edge, dark edge, inside of the wall; sky from top to bottom */
const LOOK = {
	room: { floor: '#1d1440', dot: '#291c56', wall: '#6a4fc4', lit: '#a792ff', dim: '#3b2a80', grain: '#7d63d6', sky: ['#120b2e', '#1b1145', '#2a1a62', '#40277e', '#5f3a96'] },
	brick: { floor: '#17213c', dot: '#202d50', wall: '#4d5f8f', lit: '#8ea6dd', dim: '#28345a', grain: '#5b6ea1', sky: ['#0b1026', '#111a3c', '#1b2857', '#2b3b74', '#46558f'] },
	snake: { floor: '#0a1a22', dot: '#12303a', wall: '#0f4650', lit: '#38e0c8', dim: '#072a31', grain: '#155a63', sky: ['#04101a', '#07202c', '#0a3440', '#0f4b52', '#1a6a66'] },
	metro: { floor: '#26203a', dot: '#322b4b', wall: '#8b86a8', lit: '#dcd8f2', dim: '#514c6e', grain: '#9c97ba', sky: ['#120f22', '#1c1733', '#2b2349', '#403362', '#5d497f'] },
	chess: { floor: '#2a1638', dot: '#3c2150', wall: '#8d5a86', lit: '#e3a9d2', dim: '#512f55', grain: '#9d6a96', sky: ['#160a22', '#241036', '#3a1a50', '#592a6a', '#844482'] },
	all: { floor: '#141433', dot: '#1f1f4c', wall: '#c07a3c', lit: '#ffd98a', dim: '#6b3f1e', grain: '#d08d4e', sky: ['#0d0a2a', '#1e1248', '#45205f', '#80346a', '#c25a62'] },
};
const ART = {
	pillow: '.CCCCCCCCCC.|CWWWWWWWWWWC|WWWCWWWWWWWW|WWCWWWWWWCWW|WWWWWWWWCWWW|CWWWWWWWWWWC|.CCCCCCCCCC.',
	clock: '.RR....RR.|RRRR..RRRR|RR.WWWW.RR|..WWKWWW..|.WWWKWWWW.|.WWWKKKWW.|.WWWWWWWW.|..WWWWWW..|.K.WWWW.K.|K........K',
	R: 'W.WW.W|WWWWWW|.WWWW.|.CWWW.|.CWWW.|.CWWW.|CWWWWW|CCCCCC',
	B: '..WW..|..RW..|.WRWW.|.WWWW.|.CWWW.|..WW..|.CWWW.|CCWWWW',
	N: '..WW..|.WWWW.|WWKWWW|WWWWWW|..CWWW|.CWWW.|.CWWWW|CCWWWW',
	brick: 'BBBBBBbBBBBB|YBBBBBbYBBBB|BBBBBBbBBBBB|bbbbbbbbbbbb|BBBbBBBBBBBB|YBBbYBBBBBBB|BBBbBBBBBBBB|bbbbbbbbbbbb|BBBBBBbBBBBB|YBBBBBbYBBBB|BBBBBBbBBBBB|bbbbbbbbbbbb',
	star: '...AA...|...YA...|.AAYYAA.|AAYYYYAA|.AYYYYA.|..AYYA..|.AAAAAA.|.A....A.',
};
const LINE = { 1: ['#f5a524', '#a8650f'], 2: ['#38e0c8', '#1d9c8d'] };
const door = (c) => `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><path fill="#05070f" d="M1 0h10v12H1z"/><path fill="${LINE[c][0]}" d="M2 1h8v2H2z"/><path fill="#fff" d="M3 4h2v5H3zM7 4h2v5H7z"/><path fill="${LINE[c][1]}" d="M2 4h1v7H2zM5 4h2v7H5zM9 4h1v7H9zM3 9h2v2H3zM7 9h2v2H7z"/></svg>`;
export const icon = (n, w) => svg(ART[n] || n, w);

/** An old arcade screen: a green snake, and on it a square red apple with a teal stem. */
export const OLD = (() => {
	const b = (x, y, c, w = 7, k = 7) => `<path fill="${c}" d="M${x} ${y}h${w}v${k}h-${w}z"/>`, way = [[3, 13], [4, 13], [5, 13], [6, 13], [6, 12], [6, 11], [6, 10], [7, 10], [8, 10], [9, 10], [10, 10], [11, 10]];
	return `<svg viewBox="0 0 192 160" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid meet"><path fill="none" stroke="#2f9e3e" stroke-width="2" d="M5 13h182v142H5z"/>${b(8, 5, '#2f9e3e', 22, 3)}${b(160, 5, '#2f9e3e', 24, 3)}${way.map(([x, y], i) => b(x * 8 + 8, y * 8 + 8, i === way.length - 1 ? '#a8ff8a' : '#4fd65a')).join('')}${b(100, 90, '#05070f', 2, 2)}<g class="is-apple">${b(136, 80, '#ff4d5a', 10, 7)}${b(136, 87, '#b3202f', 10, 1)}${b(140, 78, '#38e0c8', 2, 2)}</g></svg>`;
})();
const el = (cls, html = '') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; return e; };
/** cubic in and out */
const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

export function sky(cv, w, h, world) {
	const k = 4, W = (cv.width = Math.ceil(w / k)), H = (cv.height = Math.ceil(h / k)), x = cv.getContext('2d'), C = LOOK[world].sky;
	let s = 91;
	const r = (n) => (s = (s * 16807) % 2147483647) % n, band = H / C.length;
	C.forEach((c, i) => { x.fillStyle = c; x.fillRect(0, Math.round(i * band), W, Math.ceil(band)); if (i) for (let a = 0; a < W; a++) for (let b = 0; b < 6; b++) if ((a + b) % 2 === 0 && b < 5 - (a % 3)) x.fillRect(a, Math.round(i * band) - b, 1, 1); });
	for (let i = 0; i < (W * H) / 260; i++) { x.fillStyle = ['#fff', '#c9bcff', '#ffe1a0'][r(3)]; x.fillRect(r(W), r(Math.round(H * 0.75)), 1, 1); }
	// a big crescent
	const R = Math.round(Math.min(W, H) * 0.14), cx = Math.round(W * 0.82), cy = Math.round(H * 0.24);
	for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (a * a + b * b <= R * R && (a + R * 0.45) ** 2 + (b + R * 0.2) ** 2 > R * R * 0.86) { x.fillStyle = a * a + b * b > R * R * 0.86 ? '#f5c46a' : '#ffe1a0'; x.fillRect(cx + a, cy + b, 1, 1); }
	// hills of cloud at the bottom
	[[0.86, 9, 0.35, C[2]], [0.93, 7, 0.6, C[1]]].forEach(([y0, a, f, c], j) => { x.fillStyle = c; for (let i = 0; i < W; i++) { const y = Math.round(H * y0 - Math.abs(Math.sin(i * 0.045 + j * 2)) * a - Math.abs(Math.sin(i * 0.11 + j)) * a * f); x.fillRect(i, y, 1, H - y); } });
	cv.style.width = W * k + 'px';
	cv.style.height = H * k + 'px';
}

/** The board of one level. me: his element, kept between levels. */
export function board(host, me, L, world, calm) {
	const n = L.n, P = LOOK[world], root = el('gd-board'), cv = document.createElement('canvas'), eyes = document.createElement('canvas'), x = cv.getContext('2d'), ex = eyes.getContext('2d');
	let c = 36, A = 0, live = [];
	cv.width = cv.height = eyes.width = eyes.height = n * T;
	const wall = (a, b) => a >= 0 && b >= 0 && a < n && b < n && L.wall[b * n + a];
	for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
		const X = a * T, Y = b * T;
		if (!wall(a, b)) {
			x.fillStyle = world === 'chess' && (a + b) % 2 ? P.dot : P.floor;
			x.fillRect(X, Y, T, T);
			x.fillStyle = P.dot;
			if (world === 'snake') { x.fillRect(X, Y, T, 1); x.fillRect(X, Y, 1, T); } else if (world !== 'chess') { x.fillRect(X + 5, Y + 5, 2, 2); if (world === 'metro') { x.fillRect(X, Y, T, 1); x.fillRect(X, Y + 6, T, 1); x.fillRect(X + ((b % 2) * 6), Y, 1, 6); } }
			continue;
		}
		x.fillStyle = P.wall;
		x.fillRect(X, Y, T, T);
		x.fillStyle = P.grain;
		if (world === 'room') { for (let i = 1; i < T; i += 3) { x.fillRect(X + i, Y + ((i + a * 3) % T), 1, 1); x.fillRect(X + i, Y + T - 1 - ((i + b * 3) % T), 1, 1); } } else if (world === 'metro') { x.fillRect(X + 1, Y + 1, 4, 4); x.fillRect(X + 7, Y + 7, 4, 4); } else { x.fillRect(X + 3, Y + 3, 2, 2); x.fillRect(X + 8, Y + 6, 2, 2); x.fillRect(X + 4, Y + 9, 1, 1); }
	}
	// a light line where a wall meets the room, so every side can be a floor
	for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) if (wall(a, b)) for (const [p, q] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
		if (a + p < 0 || b + q < 0 || a + p >= n || b + q >= n) continue;
		if (wall(a + p, b + q)) continue;
		const X = a * T, Y = b * T;
		x.fillStyle = P.dim;
		if (q) x.fillRect(X, Y + (q < 0 ? 2 : T - 3), T, 1); else x.fillRect(X + (p < 0 ? 2 : T - 3), Y, 1, T);
		x.fillStyle = P.lit;
		if (q) x.fillRect(X, Y + (q < 0 ? 0 : T - 2), T, 2); else x.fillRect(X + (p < 0 ? 0 : T - 2), Y, 2, T);
	}
	L.round.forEach((i) => { x.fillStyle = '#1d9c8d'; const X = (i % n) * T, Y = Math.floor(i / n) * T; x.fillRect(X + 4, Y + 4, 4, 1); x.fillRect(X + 4, Y + 7, 4, 1); x.fillRect(X + 4, Y + 4, 1, 4); x.fillRect(X + 7, Y + 4, 1, 4); });
	root.append(cv, eyes);
	const cell = (i, cls, html, up = true) => { const e = el('gd-it ' + cls, up ? `<div class="gd-up">${html}</div>` : html); e.dataset.i = i; root.append(e); return e; };
	const at = (e, i) => { e.dataset.i = i; e.style.transform = `translate(${(i % n) * c}px,${Math.floor(i / n) * c}px)`; };
	Object.entries(L.line).forEach(([i, [, l]]) => cell(+i, 'is-door', door(l)));
	const pillow = cell(L.pillow, 'is-pillow', svg(ART.pillow, 0)), bricks = L.bricks.map((i) => cell(i, 'is-brick', svg(ART.brick, 0), false)), body = snake(L, L.first.t).map((i, j) => cell(i, 'is-snake' + (j ? '' : ' is-head'), '<i></i><i></i>', false));
	const clocks = L.alarms.map((i) => cell(i, 'is-clock', svg(ART.clock, 0))), men = L.pieces.map(([k, i]) => cell(i, 'is-man', svg(ART[k], 0)));
	body.reverse().forEach((e) => root.append(e));
	body.reverse();
	root.append(me);
	const ups = [...root.querySelectorAll('.gd-up')];
	host.append(root);
	const move = (q) => { me.style.transform = `translate(${q[0] * c}px,${q[1] * c}px)`; };
	const still = () => { live.forEach((a) => a.cancel()); live = []; };
	const pose = () => { root.style.transform = `rotate(${A}deg)`; ups.forEach((u) => (u.style.transform = `rotate(${-A}deg)`)); };
	const api = {
		root, ups, clocks, body, pillow,
		get cell() { return c; },
		get angle() { return A; },
		size(side) { const r = devicePixelRatio || 1; c = Math.max(24, Math.floor((side / n) * r)) / r; const px = c * n + 'px'; root.style.width = root.style.height = cv.style.width = cv.style.height = eyes.style.width = eyes.style.height = px; root.style.setProperty('--c', c + 'px'); root.querySelectorAll('.gd-it').forEach((e) => at(e, +e.dataset.i)); },
		move,
		/** Shows a position as it is. */
		set(s, a) {
			still();
			A = a;
			pose();
			move([s.at % n, Math.floor(s.at / n)]);
			bricks.forEach((e, k) => e.classList.toggle('is-gone', !((s.br >> k) & 1)));
			men.forEach((e, k) => e.classList.toggle('is-gone', !((s.pc >> k) & 1)));
			if (L.long) snake(L, s.t).forEach((i, j) => at(body[j], i));
			api.watch(s);
		},
		/** Red corners on every square a piece looks at. */
		watch(s) {
			if (!L.pieces.length) return;
			const m = guarded(L, s);
			ex.clearRect(0, 0, n * T, n * T);
			for (let i = 0; i < n * n; i++) if (m[i]) { const X = (i % n) * T, Y = Math.floor(i / n) * T; ex.fillStyle = 'rgba(255,77,90,.3)'; ex.fillRect(X, Y, T, T); ex.fillStyle = '#ff4d5a'; for (const [a, b] of [[1, 1], [T - 4, 1], [1, T - 2], [T - 4, T - 2]]) ex.fillRect(X + a, Y + b, 3, 1); for (const [a, b] of [[1, 1], [T - 2, 1], [1, T - 4], [T - 2, T - 4]]) ex.fillRect(X + a, Y + b, 1, 3); }
		},
		snakeTo(s) { if (L.long) snake(L, s.t).forEach((i, j) => at(body[j], i)); },
		crack(k) { bricks[k].classList.add('is-gone'); },
		take(k) { men[k].classList.add('is-gone'); },
		/** A quarter turn; everything upright turns back by the same measure. Resolves when it stands. */
		turn(dir, ms = TURN) {
			still();
			const from = A, to = (A = A + dir * 90);
			pose();
			if (calm) { live = [root.animate([{ opacity: 1 }, { opacity: 0.15, offset: 0.4 }, { opacity: 1 }], { duration: 220 })]; return live[0].finished.catch(() => {}); }
			const u = Array.from({ length: 15 }, (_, i) => i / 14), o = { duration: ms };
			live = [root.animate(u.map((t) => ({ transform: `rotate(${lerp(from, to, ease(t))}deg) scale(${1 - 0.13 * Math.sin(t * Math.PI)})` })), o), ...ups.map((e) => e.animate(u.map((t) => ({ transform: `rotate(${-lerp(from, to, ease(t))}deg)` })), o))];
			return live[0].finished.catch(() => {});
		},
		/** Where the board is on the screen, 0…1 of a turn (for tests). */
		remove() { still(); root.remove(); },
	};
	return api;
}

/** Turns the path of one turn into a function of time: [x, y] of his square, and what happens on the way. */
export function film(L, from, path) {
	const n = L.n, xy = (i) => [i % n, Math.floor(i / n)], seg = [];
	let t = 0, was = from, drop = 0;
	for (const q of path) {
		if (q.how === 'fall') { drop++; const d = Math.max(34, 96 - drop * 14); seg.push({ t, d, a: xy(was), b: xy(q.at), q }); t += d; was = q.at; } else if (q.how === 'walk') { drop = 0; seg.push({ t, d: 150, a: xy(was), b: xy(q.at), q }); t += 150; was = q.at; } else if (q.how === 'ride') { seg.push({ t, d: 420, a: xy(q.from), b: xy(q.at), q }); t += 420; was = q.at; } else { const d = q.how === 'break' ? 90 : q.how === 'land' ? 60 : 0; seg.push({ t, d, a: xy(was), b: xy(was), q }); t += d; if (q.how === 'land') drop = 0; }
	}
	return { ms: t, seg, at(ms) { const s = seg.find((k) => ms < k.t + k.d) || seg[seg.length - 1]; if (!s) return xy(from); const u = s.d ? clamp((ms - s.t) / s.d, 0, 1) : 1; return [lerp(s.a[0], s.b[0], u), lerp(s.a[1], s.b[1], u)]; } };
}
