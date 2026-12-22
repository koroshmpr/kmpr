/**
 * «کاشی‌کار» — rotate-the-tile puzzle on Persian tilework (girih straps / eslimi vines).
 * Every tile carries a 4-bit mask of the edges its line leaves through (N1 E2 S4 W8). A panel is solved when every
 * line meets its neighbour's line and nothing runs into the border. Boards are generated from the level number
 * (same level = same board), the pattern is symmetrical and the solver guarantees that it is the ONLY solution.
 * Levels never end: 5 named panels of 6 levels, then the palettes repeat with new boards.
 * A run = the levels played until the end of a panel; progress lives in localStorage `kmpr_kashi_v1`.
 */
import { CATALOG } from '../catalog.js';
import { clamp, fa, listeners } from '../lib/util.js';

export const achievements = CATALOG.kashi.achievements;

const KEY = 'kmpr_kashi_v1';
const PER = 6;
const HINT = 5; // turns added by one hint
const MAX_SCORE = 60000; // server cap (inc/games.php)
const GROUPS = [
	{ id: 'fir', name: 'فیروزه', style: 0, n: [3, 3, 3, 4, 4, 4] },
	{ id: 'laj', name: 'لاجورد', style: 1, n: [4, 4, 4, 5, 5, 5] },
	{ id: 'zaf', name: 'زعفران', style: 0, n: [5, 5, 5, 5, 6, 6] },
	{ id: 'zom', name: 'زمرد', style: 1, n: [5, 6, 6, 6, 6, 7] },
	{ id: 'shn', name: 'شنگرف', style: 0, n: [6, 6, 7, 7, 7, 7] },
];
export const groupOf = (i) => {
	const g = Math.floor(i / PER);
	const G = GROUPS[g % GROUPS.length];
	return { ...G, g, size: g < GROUPS.length ? G.n[i % PER] : [6, 6, 7, 7, 7, 7][i % PER], style: g < GROUPS.length ? G.style : g % 2 };
};

/* ---------- logic ---------- */
export const turn = (m, k = 1) => {
	k &= 3;
	return ((m << k) | (m >> (4 - k))) & 15;
};
/** Number of quarter turns after which a tile looks the same again. */
const period = (m) => (m === 0 || m === 15 ? 1 : m === 5 || m === 10 ? 2 : 4);
const rng = (a) => () => {
	a = (a + 0x6d2b79f5) | 0;
	let t = Math.imul(a ^ (a >>> 15), 1 | a);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const NB = (i, n) => [i >= n ? i - n : -1, i % n < n - 1 ? i + 1 : -1, i < n * n - n ? i + n : -1, i % n ? i - 1 : -1];

/** Narrow the options of every cell; false on a contradiction. */
function propagate(dom, n, nb) {
	let changed = true;
	while (changed) {
		changed = false;
		for (let i = 0; i < n * n; i++) {
			let must = 0;
			let may = 0;
			for (let d = 0; d < 4; d++) {
				const j = nb[i][d];
				if (j < 0) continue;
				const back = 1 << ((d + 2) & 3);
				if (dom[j].every((m) => m & back)) must |= 1 << d;
				if (dom[j].some((m) => m & back)) may |= 1 << d;
			}
			const keep = dom[i].filter((m) => (m & must) === must && !(m & ~may));
			if (!keep.length) return false;
			if (keep.length < dom[i].length) {
				dom[i] = keep;
				changed = true;
			}
		}
	}
	return true;
}
/** Number of solutions (up to `limit`). */
export function countSolutions(masks, n, limit = 2) {
	const nb = masks.map((_, i) => NB(i, n));
	const go = (dom, left) => {
		if (!propagate(dom, n, nb)) return 0;
		let best = -1;
		dom.forEach((o, i) => o.length > 1 && (best < 0 || o.length < dom[best].length) && (best = i));
		if (best < 0) return 1;
		let c = 0;
		for (const m of dom[best]) {
			const d = dom.slice();
			d[best] = [m];
			c += go(d, left - c);
			if (c >= left) break;
		}
		return c;
	};
	return go(masks.map((m) => [...new Set([0, 1, 2, 3].map((k) => turn(m, k)))]), limit);
}
/** All edges agree with the neighbours (cell i only). */
export const joined = (g, n, i) => NB(i, n).every((j, d) => !!(g[i] & (1 << d)) === (j >= 0 && !!(g[j] & (1 << ((d + 2) & 3)))));

// symmetries of the pattern: generators as (row, col, last index) → [row, col]
const SYM = {
	d2: [(r, c, e) => [r, e - c], (r, c, e) => [e - r, c]],
	c4: [(r, c, e) => [c, e - r]],
	d4: [(r, c, e) => [c, e - r], (r, c, e) => [r, e - c]],
	dx: [(r, c) => [c, r], (r, c, e) => [e - c, e - r]],
	v: [(r, c, e) => [r, e - c]],
};
/** Orbits of the inner edges under a symmetry group: [[a, dir, b], …][] */
function orbits(n, gens) {
	const id = (a, b) => (a < b ? a * 100 + b : b * 100 + a);
	const seen = new Set();
	const out = [];
	for (let a = 0; a < n * n; a++) {
		for (const d of [1, 2]) {
			const b = NB(a, n)[d];
			if (b < 0 || seen.has(id(a, b))) continue;
			const orb = [[a, b]];
			seen.add(id(a, b));
			for (let q = 0; q < orb.length; q++) {
				for (const f of gens) {
					const [x, y] = orb[q].map((i) => {
						const [r, c] = f(Math.floor(i / n), i % n, n - 1);
						return r * n + c;
					});
					if (!seen.has(id(x, y))) {
						seen.add(id(x, y));
						orb.push([x, y]);
					}
				}
			}
			out.push(orb);
		}
	}
	return out;
}
function connected(g, n) {
	const seen = new Set([0]);
	const q = [0];
	while (q.length) {
		const i = q.pop();
		NB(i, n).forEach((j, d) => {
			if (j >= 0 && g[i] & (1 << d) && !seen.has(j)) {
				seen.add(j);
				q.push(j);
			}
		});
	}
	return seen.size === n * n;
}

const cache = new Map();
/** Board of level i: { n, sol, start (masks), min (fewest turns), par (turns for the star), time (seconds for the star) } */
export function board(i) {
	if (cache.has(i)) return cache.get(i);
	const { size: n } = groupOf(i);
	const R = rng(7919 * (i + 1) + 41);
	const names = n < 4 ? ['d2', 'c4', 'dx'] : n < 5 ? ['d2', 'dx', 'c4'] : ['d4', 'c4', 'd2', 'dx'];
	const prev = [];
	for (let j = Math.max(0, i - 2 * PER); j < i; j++) prev.push(board(j).sol.join());
	let sol = null;
	for (let t = 0; t < 4000 && !sol; t++) {
		const orb = orbits(n, SYM[i ? names[(i + (t >> 5)) % names.length] : 'd2']);
		for (let u = 0; u < 32 && !sol; u++) {
			const p = 0.55 + R() * 0.25;
			const g = Array(n * n).fill(0);
			for (const o of orb) {
				if (R() > p) continue;
				for (const [a, b] of o) {
					const d = NB(a, n).indexOf(b);
					g[a] |= 1 << d;
					g[b] |= 1 << ((d + 2) & 3);
				}
			}
			const full = g.filter((m) => m === 15).length;
			const kinds = new Set(g.map((m) => (period(m) === 2 ? 'i' : [1, 2, 4, 8].includes(m) ? 'e' : period(m) === 1 ? 'x' : [7, 11, 13, 14].includes(m) ? 't' : 'l'))).size;
			if (g.includes(0) || full > n * n * (n < 4 ? 0.3 : 0.2) || kinds < (n < 4 ? 2 : 3) || !connected(g, n)) continue;
			// no picture comes back within two panels
			if (prev.includes(g.join())) continue;
			if (countSolutions(g, n) === 1) sol = g;
		}
	}
	let min = 0;
	const start = sol.map((m) => {
		const p = period(m);
		if (p === 1 || R() > (i ? 0.9 : 0.6)) return m;
		const k = 1 + Math.floor(R() * (p - 1)); // turns needed to solve this tile
		min += k;
		return turn(m, 4 - k);
	});
	const b = { n, sol, start, min, par: Math.ceil(min * 1.4), time: 15 + min * 2 };
	cache.set(i, b);
	return b;
}
/** Quarter turns (clockwise) from mask a to mask b. */
export const turnsTo = (a, b) => [0, 1, 2, 3].find((k) => turn(a, k) === b);
export const starsOf = (b, moves, time) => 1 + (moves <= b.par ? 1 : 0) + (time <= b.time ? 1 : 0);
export const pointsOf = (b, moves, time) => {
	const base = b.n * b.n * 20;
	return Math.round((base + base * 0.5 * clamp(b.min / Math.max(1, moves), 0, 1) + base * 0.5 * clamp(1 - time / (b.time * 2), 0, 1)) / 10) * 10;
};

/* ---------- tile art (viewBox −50…50) ---------- */
const poly = (pts) => `M${pts.map((p) => p.map((v) => +v.toFixed(1)).join(' ')).join('L')}Z`;
const star = (R, r, k = 8, a0 = 0, cx = 0, cy = 0) =>
	poly(Array.from({ length: k * 2 }, (_, i) => {
		const a = a0 + (i * Math.PI) / k;
		const q = i % 2 ? r : R;
		return [cx + q * Math.sin(a), cy - q * Math.cos(a)];
	}));
const KH = 0.765; // inner/outer radius of the khatam (two crossed squares)
const flower = (R, k = 8, w = 0.42) =>
	Array.from({ length: k }, (_, i) => `<path transform="rotate(${(i * 360) / k})" d="M0 0C${-R * w} ${-R * 0.45} ${-R * w * 0.8} ${-R * 0.85} 0 ${-R}C${R * w * 0.8} ${-R * 0.85} ${R * w} ${-R * 0.45} 0 0Z"/>`).join('');
const strap = (d) => `<path class="o" d="${d}"/><path class="l" d="${d}"/><path class="c" d="${d}"/>`;
const leaf = (x, y, a, s = 1) => `<path class="f" transform="translate(${x} ${y})rotate(${a})scale(${s})" d="M0 0C-9 -5 -10 -16 0 -26C10 -16 9 -5 0 0Z"/>`;

const CORNER = [
	[-50, -50],
	[50, -50],
	[50, 50],
	[-50, 50],
];
/** The part of the glaze every tile shares: quarter stars (girih) or quarter flowers (eslimi) that meet at the grid corners. */
const ground = (style) =>
	`<path class="g" d="M-50-50H50V50H-50Z"/>` +
	(style
		? CORNER.map(([x, y]) => `<g transform="translate(${x} ${y})"><circle class="s" r="25"/><g class="p">${flower(23)}</g><circle class="a" r="6"/></g>`).join('')
		: CORNER.map(([x, y]) => `<path class="s" d="${star(31, 31 * KH, 8, 0, x, y)}"/><path class="p" d="${star(20, 20 * 0.5, 8, 0, x, y)}"/><circle class="a" cx="${x}" cy="${y}" r="6"/>`).join(''));

// canonical tiles: 1 = end (N), 5 = straight (N S), 3 = bend (N E), 7 = tee (N E S), 15 = cross
const ART = [
	{
		1: strap('M0-50V-14') + `<path class="r" d="${star(23, 23 * KH)}"/><path class="a" d="${star(14, 7)}"/>`,
		5: strap('M0-50V-26L15 0L0 26V50M0 26L-15 0L0-26') + `<path class="a" d="M0-11L6.500 0L0 11L-6.500 0Z"/>`,
		3: strap('M0-50V-25L25 0H50') + `<path class="r" d="${star(13, 13 * KH, 8, 0, 9, -9)}"/><path class="a" d="${star(7, 3.6, 8, 0, 9, -9)}"/><path class="p" d="${star(17, 6.5, 4, Math.PI / 4, -12, 12)}"/><circle class="a" cx="-12" cy="12" r="3"/>`,
		7: strap('M0-50V-26L26 0L0 26V50M50 0H26M0-26L-26 0L0 26') + `<path class="a" d="${star(14, 6, 4)}"/>`,
		15: strap('M0-50V-31M50 0H31M0 50V31M-50 0H-31M0-31L31 0L0 31L-31 0ZM-22-22H22V22H-22Z') + `<path class="p" d="${star(17, 17 * KH)}"/><path class="a" d="${star(12, 6)}"/>`,
	},
	{
		1: strap('M0-50V-6') + leaf(0, 2, -100, 0.95) + leaf(0, 2, 100, 0.95) + leaf(0, 0, 145, 1) + leaf(0, 0, -145, 1) + leaf(0, 0, 180, 1.15) + `<circle class="r" r="8"/><circle class="a" r="4.500"/>`,
		5: strap('M0-50V50') + [70, -70, 110, -110].map((a) => leaf(0, 0, a, 0.95)).join('') + `<circle class="r" r="8"/><circle class="a" r="4.500"/>`,
		3: strap('M0-50A50 50 0 0 0 50 0') + leaf(14, -14, 225, 1.35) + leaf(12, -12, 262, 1) + leaf(12, -12, 188, 1) + `<circle class="r" cx="14.600" cy="-14.600" r="8"/><circle class="a" cx="14.600" cy="-14.600" r="4.500"/>`,
		7: strap('M0-50V50M0 0H50') + `<g class="f">${flower(25)}</g>` + leaf(-10, 0, 270, 1) + `<circle class="r" r="10"/><circle class="a" r="5.500"/>`,
		15: strap('M0-50V50M-50 0H50') + `<circle class="r" r="30"/><g class="f">${flower(28)}</g><circle class="r" r="10"/><circle class="a" r="5.500"/>`,
	},
];
const CANON = [1, 5, 3, 7, 15];
/** Base art + the quarter turns that bring it to `mask`. */
const artOf = (mask, style) => {
	const m = CANON.find((c) => turnsTo(c, mask) !== undefined);
	return { html: `<svg viewBox="-50 -50 100 100" aria-hidden="true">${ground(style)}${ART[style][m]}</svg>`, k: turnsTo(m, mask) };
};
/** Border strip of the panel: `k` little star tiles per side. */
const frameSvg = (k) =>
	`<svg viewBox="0 0 ${k * 20} ${k * 20}" aria-hidden="true"><defs><pattern id="ks-fr" width="20" height="20" patternUnits="userSpaceOnUse"><path class="fs" d="${star(8.4, 8.4 * KH, 8, 0, 10, 10)}"/><path class="fa" d="${star(4.4, 2.2, 8, 0, 10, 10)}"/><path class="fp" d="M0 7L3 10L0 13ZM20 7L17 10L20 13ZM7 0L10 3L13 0ZM7 20L10 17L13 20Z"/></pattern></defs><path class="fg" d="M0 0H${k * 20}V${k * 20}H0Z"/><path fill="url(#ks-fr)" d="M0 0H${k * 20}V${k * 20}H0Z"/></svg>`;

const ic = (d) => `<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
	bulb: ic('<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.700c.6.500 1 1.200 1 2V17h6v-.3c0-.8.4-1.500 1-2A7 7 0 0 0 12 2z"/>'),
	redo: ic('<path d="M3 12a9 9 0 1 0 3-6.700L3 8M3 3v5h5"/>'),
	grid: ic('<rect x="3" y="3" width="7" height="7" rx="1.500"/><rect x="14" y="3" width="7" height="7" rx="1.500"/><rect x="3" y="14" width="7" height="7" rx="1.500"/><rect x="14" y="14" width="7" height="7" rx="1.500"/>'),
	next: ic('<path d="M15 5l-7 7 7 7"/>'),
	x: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
	lock: ic('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
};
const STAR = star(11, 5, 5, 0, 12, 12.6);
const starsHtml = (k) => `<span class="ks__stars" role="img" aria-label="${fa(k)} ستاره">${[1, 2, 3].map((j) => `<svg viewBox="0 0 24 24" class="${j <= k ? 'is-on' : ''}" aria-hidden="true"><path d="${STAR}"/></svg>`).join('')}</span>`;
const clock = (t) => `${fa(Math.floor(t / 60))}:${fa(Math.floor((t % 60) / 10))}${fa(Math.floor(t % 10))}`;

/* ---------- progress ---------- */
const load = () => {
	let d = null;
	try {
		d = JSON.parse(localStorage.getItem(KEY));
	} catch (e) {
		/* ignore */
	}
	const int = (v) => (Number.isInteger(v) && v >= 0 && v < 9999 ? v : 0);
	d = d && typeof d === 'object' ? d : {};
	const max = int(d.max);
	return { cur: Math.min(int(d.cur), max), max, st: d.st && typeof d.st === 'object' ? d.st : {}, nh: int(d.nh) };
};

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.insertAdjacentHTML(
		'beforeend',
		`<div class="ks" data-ks>
		<div class="ks__top">
			<span class="ks__chip ks__name" data-ks-name></span>
			<span class="ks__chip" data-ks-moves></span>
			<span class="ks__chip ks__time" data-ks-time aria-label="زمان"></span>
		</div>
		<div class="ks__panel" data-ks-panel>
			<div class="ks__frame" data-ks-frame></div>
			<div class="ks__board" data-ks-board role="group" aria-label="تابلوی کاشی"></div>
			<span class="ks__gain" data-ks-gain aria-hidden="true"></span>
		</div>
		<div class="ks__foot">
			<p class="ks__tip" data-ks-tip aria-live="polite"></p>
			<div class="ks__bar" data-ks-bar></div>
		</div>
		<div class="ks__sheet" data-ks-sheet role="dialog" aria-label="انتخاب نقش" hidden></div>
	</div>`
	);
	const root = stage.querySelector('[data-ks]');
	const $ = (q) => root.querySelector(`[data-ks-${q}]`);
	const el = Object.fromEntries(['name', 'moves', 'time', 'panel', 'frame', 'board', 'gain', 'tip', 'bar', 'sheet'].map((k) => [k, $(k)]));
	const P = load();
	const save = () => {
		try {
			localStorage.setItem(KEY, JSON.stringify(P));
		} catch (e) {
			/* private mode */
		}
	};
	let s = null; // run
	let cells = [];
	let deg = [];
	let iv = 0;
	let winT = 0;
	let last = 0;
	let shownSec = -1;
	let frameK = 0;

	/* --- drawing --- */
	/** Whole-pixel tiles (no uneven hairlines between them); the panel shrinks a few pixels to match. */
	const fit = () => {
		el.panel.style.width = '';
		const w = el.panel.clientWidth;
		if (!w || !cells.length) return;
		const n = Math.sqrt(cells.length);
		const k = [22, 44].find((q) => (w * (1 - 2 / q)) / n >= 44.5) || 66; // a thinner border keeps the tiles finger-sized
		const size = (Math.floor((w * (1 - 2 / k)) / n) * n * k) / (k - 2);
		el.panel.style.width = `${size}px`;
		el.board.style.inset = `${size / k}px`;
		if (k === frameK) return;
		frameK = k;
		el.frame.innerHTML = frameSvg(k);
	};
	const draw = (i, g, done) => {
		const G = groupOf(i);
		const n = G.size;
		root.dataset.pal = G.id;
		el.panel.classList.toggle('is-lit', done);
		el.panel.classList.toggle('is-still', done);
		el.board.style.setProperty('--n', n);
		el.board.innerHTML = g
			.map((m, c) => {
				const { html, k } = artOf(m, G.style);
				const r = Math.floor(c / n);
				const q = c % n;
				deg[c] = k * 90;
				return `<div class="ks__cell" role="button" tabindex="-1" data-i="${c}" data-qc-target aria-label="کاشی ردیف ${fa(r + 1)} ستون ${fa(q + 1)}" style="--d:${Math.round(Math.hypot(r - (n - 1) / 2, q - (n - 1) / 2) * 110)}ms"><div class="ks__tile" style="transform:rotate(${k * 90}deg)">${html}</div></div>`;
			})
			.join('');
		cells = [...el.board.children];
		deg.length = cells.length;
		fit();
	};
	const paintJoined = () => {
		let k = 0;
		cells.forEach((c, i) => {
			const on = joined(s.g, s.b.n, i);
			if (on) k++;
			c.classList.toggle('is-on', on);
		});
		return k;
	};
	const paintCur = () => {
		cells.forEach((c, i) => c.classList.toggle('is-cur', s.keys && i === s.cur && !s.won));
	};
	const paintTop = () => {
		el.moves.textContent = `چرخش ${fa(s.moves)} از ${fa(s.b.par)}`;
		el.moves.classList.toggle('is-over', s.moves > s.b.par);
		const t = Math.floor(s.t);
		if (t !== shownSec) {
			shownSec = t;
			el.time.textContent = clock(t);
		}
	};
	const playBar = () => {
		el.bar.innerHTML = `<button type="button" class="ks__btn ks__btn--main" data-do="hint">${I.bulb}<span>راهنما</span></button>
			<button type="button" class="ks__btn" data-do="reset">${I.redo}<span>از نو</span></button>
			<button type="button" class="ks__btn" data-do="sheet">${I.grid}<span>نقش‌ها</span></button>`;
	};
	const tipFor = (i) =>
		i === 0
			? 'روی کاشی بزن تا بچرخد؛ همه خط‌ها باید به هم برسند و هیچ خطی به لبه تابلو نرود.'
			: i === 1
				? 'کاشی روشن یعنی خطش با همه همسایه‌ها جور است.'
				: i === 2
					? 'از گوشه‌ها و لبه‌ها شروع کن؛ خط هیچ‌وقت به بیرون تابلو نمی‌رود.'
					: `ستاره‌ها: کامل‌کردن نقش، حداکثر ${fa(s.b.par)} چرخش، زیر ${fa(s.b.time)} ثانیه`;

	/* --- levels --- */
	const openLevel = (i, saved) => {
		clearTimeout(winT);
		const b = board(i);
		Object.assign(s, { i, b, g: saved ? saved.g : b.start.slice(), moves: saved ? saved.m : 0, t: saved ? saved.t : 0, hints: saved ? saved.h : 0, won: false, shown: false, cur: saved ? s.cur : Math.floor((b.n * b.n) / 2) });
		P.cur = i;
		P.max = Math.max(P.max, i);
		save();
		shownSec = -1;
		draw(i, s.g, false);
		root.classList.remove('is-won');
		el.gain.textContent = '';
		el.name.textContent = `${groupOf(i).name}، نقش ${fa(i + 1)}`;
		api.hud({ level: i + 1, levelLabel: 'نقش' });
		el.tip.textContent = tipFor(i);
		playBar();
		s.on = paintJoined();
		paintCur();
		paintTop();
		if (i === 0 && !s.moves) {
			const c = s.g.findIndex((m, k) => m !== b.sol[k]);
			if (cells[c]) cells[c].classList.add('is-nudge');
		}
		if (i >= 9) api.unlock('ten');
	};
	const rotate = (c, k = 1) => {
		s.g[c] = turn(s.g[c], k);
		deg[c] += 90 * k;
		cells[c].firstElementChild.style.transform = `rotate(${deg[c]}deg)`;
		const top = el.board.querySelector('.is-top');
		if (top) top.classList.remove('is-top');
		cells[c].classList.add('is-top');
		const nudge = el.board.querySelector('.is-nudge');
		if (nudge) nudge.classList.remove('is-nudge');
	};
	// short plucked note on a Shur-like scale: rises while the panel comes together
	const SCALE = [294, 318, 349, 392, 440, 466, 523, 587];
	const after = (c) => {
		const was = cells[c].classList.contains('is-on');
		const k = paintJoined();
		const f = SCALE[Math.min(7, Math.floor((k / cells.length) * 8))];
		api.sfx(!was && cells[c].classList.contains('is-on') ? [['triangle', f, f, 0.22, 0.08], ['sine', f * 2, f * 2, 0.12, 0.03]] : [['triangle', 190, 150, 0.05, 0.07]]);
		paintTop();
		if (k === cells.length) win();
	};
	const tap = (c) => {
		if (!api.running || !s || s.won || s.over || !el.sheet.hidden || !cells[c]) return;
		s.cur = c;
		paintCur();
		s.moves++;
		rotate(c);
		after(c);
	};
	const hint = () => {
		if (!s || s.won) return;
		// a tile that is still wrong; prefer one that touches the finished part so the picture grows
		const wrong = s.g.map((m, k) => k).filter((k) => s.g[k] !== s.b.sol[k]);
		if (!wrong.length) return;
		const near = (k) => NB(k, s.b.n).filter((j) => j < 0 || s.g[j] === s.b.sol[j]).length;
		const c = wrong.reduce((a, k) => (near(k) > near(a) ? k : a));
		s.hints++;
		s.moves += HINT;
		P.nh = 0;
		save();
		rotate(c, turnsTo(s.g[c], s.b.sol[c]));
		cells[c].classList.remove('is-hint');
		void cells[c].offsetWidth; // restart the ring animation
		cells[c].classList.add('is-hint');
		el.tip.textContent = `یک کاشی سر جایش نشست؛ ${fa(HINT)} چرخش به شمارنده اضافه شد.`;
		after(c);
	};

	const win = () => {
		const { b, i } = s;
		s.won = true;
		const stars = starsOf(b, s.moves, s.t);
		const pts = pointsOf(b, s.moves, s.t);
		const old = s.done[i];
		if (!old || pts > old.pts) s.done[i] = { pts, stars, t: Math.round(s.t), over: s.moves > b.par, slow: s.t > b.time, h: s.hints };
		s.score = Math.min(MAX_SCORE, Object.values(s.done).reduce((a, d) => a + d.pts, 0));
		s.stars = stars;
		P.st[i] = Math.max(P.st[i] || 0, stars);
		P.max = Math.max(P.max, i + 1);
		P.cur = i + 1;
		P.nh = s.hints ? 0 : P.nh + 1;
		save();
		api.setScore(s.score);
		api.save();
		paintCur();
		el.gain.textContent = `+${fa(pts)}`;
		el.panel.classList.add('is-lit');
		api.sfx([0, 2, 4, 7].map((k, j) => ['triangle', SCALE[k], SCALE[k], 0.5, 0.07, j * 0.13]).concat([['sine', 1174, 1174, 0.7, 0.03, 0.52]]));
		winT = setTimeout(showWin, api.reducedMotion ? 250 : 1100);
	};
	const showWin = () => {
		if (!s || !s.won || s.shown) return;
		s.shown = true;
		const { b, i } = s;
		const end = (i + 1) % PER === 0;
		root.classList.add('is-won');
		el.tip.textContent = `${fa(s.moves)} چرخش (سقف ستاره ${fa(b.par)})، ${fa(Math.floor(s.t))} ثانیه (سقف ستاره ${fa(b.time)})`;
		el.bar.innerHTML = `${starsHtml(s.stars)}
			<button type="button" class="ks__btn" data-do="reset" aria-label="همین نقش از نو">${I.redo}</button>
			<button type="button" class="ks__btn ks__btn--main" data-do="next"><span>${end ? 'پایان تابلو' : 'نقش بعدی'}</span>${I.next}</button>`;
		if (!api.touch) el.bar.querySelector('[data-do="next"]').focus({ preventScroll: true });
		api.unlock('first');
		if (!s.hints && s.moves <= b.min) api.unlock('perfect');
		if (s.t < 30) api.unlock('fast');
		if (P.nh >= 5) api.unlock('nohint');
		if (i + 1 >= 9) api.unlock('ten');
	};
	const finish = () => {
		if (!s || s.over) return;
		s.over = true;
		clearInterval(iv);
		const D = Object.entries(s.done).map(([i, d]) => ({ i: +i, ...d }));
		const total = D.reduce((a, d) => a + d.stars, 0);
		const best = D.reduce((a, d) => (d.stars > a.stars || (d.stars === a.stars && d.pts > a.pts) ? d : a), D[0]);
		const miss = (k) => D.filter((d) => d[k]).length;
		const tip = D.every((d) => d.stars === 3)
			? `همه ستاره‌ها مال تو شد؛ نقش ${fa(P.cur + 1)} از تابلوی «${groupOf(P.cur).name}» منتظرت است.`
			: miss('h')
				? `هر راهنما ${fa(HINT)} چرخش خرج دارد؛ دفعه بعد اول گوشه‌ها و لبه‌ها را کامل کن.`
				: miss('over') >= miss('slow')
					? 'برای ستاره چرخش، اول جای درست کاشی را در ذهنت پیدا کن، بعد بزن.'
					: 'برای ستاره زمان، از گوشه‌ها شروع کن و دورتادور تابلو به وسط برس.';
		const done = D.length === 1 ? 'یک نقش کامل شد' : `${fa(D.length)} نقش کامل شد`;
		api.over({ score: s.score, meta: { result: 'win', levels: D.length, stars: total, summary: `${done} و ${fa(total)} ستاره از ${fa(D.length * 3)} گرفتی. بهترین نقش: شماره ${fa(best.i + 1)} در ${fa(best.t)} ثانیه. ${tip}` } });
	};
	const next = () => {
		if (!s || !s.won || !s.shown || s.over) return;
		if ((s.i + 1) % PER === 0) finish();
		else openLevel(s.i + 1);
	};

	/* --- level list --- */
	const sheet = (on) => {
		if (!s || s.over || (on && s.won && !s.shown)) return;
		el.sheet.hidden = !on;
		root.classList.toggle('is-sheet', on);
		if (!on) {
			el.sheet.innerHTML = '';
			stage.focus({ preventScroll: true });
			return;
		}
		const last = Math.max(GROUPS.length, Math.floor(P.max / PER) + 1);
		const rows = Array.from({ length: last }, (_, g) => {
			const G = groupOf(g * PER);
			let sum = 0;
			const items = Array.from({ length: PER }, (_, k) => {
				const i = g * PER + k;
				const st = clamp(P.st[i] | 0, 0, 3);
				sum += st;
				const open = i <= P.max;
				return `<button type="button" class="ks__lv${i === s.i ? ' is-now' : ''}" data-lv="${i}"${open ? '' : ' disabled'} aria-label="نقش ${fa(i + 1)}${open ? '' : '، قفل'}">${open ? `<b>${fa(i + 1)}</b>${starsHtml(st)}` : I.lock}</button>`;
			}).join('');
			return `<section data-pal="${G.id}"><h3><i></i>${G.name}<span>${fa(sum)} ستاره از ${fa(PER * 3)}</span></h3><div class="ks__lvs">${items}</div></section>`;
		}).join('');
		const end = s.score > 0 && s.run > 6;
		el.sheet.innerHTML = `<header><h2>نقش‌ها</h2>${end ? '<button type="button" class="ks__btn" data-do="end">پایان و ثبت امتیاز</button>' : ''}<button type="button" class="ks__btn" data-do="close" aria-label="بستن">${I.x}</button></header><div class="ks__list">${rows}</div>`;
		const now = el.sheet.querySelector('.is-now');
		if (now) {
			const list = el.sheet.querySelector('.ks__list');
			list.scrollTop = now.closest('section').offsetTop - list.offsetTop;
			if (!api.touch) now.focus({ preventScroll: true });
		}
	};

	/* --- clock --- */
	const tick = () => {
		const now = performance.now();
		const dt = Math.min(1, (now - last) / 1000);
		last = now;
		if (!s || s.over || !api.running) return;
		s.run += dt;
		if (s.won || !el.sheet.hidden) return;
		s.t += dt;
		paintTop();
	};
	const run = () => {
		clearInterval(iv);
		last = performance.now();
		iv = setInterval(tick, 200);
	};

	/* --- input --- */
	const cellAt = (e) => {
		const c = e.target.closest('[data-i]');
		return c ? +c.dataset.i : -1;
	};
	L.on(el.board, 'pointerdown', (e) => {
		if (e.button > 0 || cellAt(e) < 0) return;
		e.preventDefault();
		if (s) s.keys = false;
		tap(cellAt(e));
	});
	// assistive tech sends a click without a pointer
	L.on(el.board, 'click', (e) => e.detail === 0 && !e.pointerType && cellAt(e) >= 0 && tap(cellAt(e)));
	L.on(el.board, 'contextmenu', (e) => e.preventDefault());
	L.on(root, 'click', (e) => {
		if (!api.running || !s) return;
		const lv = e.target.closest('[data-lv]');
		const b = e.target.closest('[data-do]');
		if (lv && !lv.disabled) {
			sheet(false);
			api.sfx('click');
			openLevel(+lv.dataset.lv);
			return;
		}
		if (!b) return;
		const act = b.dataset.do;
		if (act === 'next') next();
		else if (act === 'hint') hint();
		else if (act === 'reset') {
			api.sfx('click');
			openLevel(s.i);
		} else if (act === 'sheet') sheet(true);
		else if (act === 'close') sheet(false);
		else if (act === 'end') {
			sheet(false);
			finish();
			return;
		}
		// keep Space for the board, not for the button that was just clicked
		if (!api.touch && act !== 'sheet' && !(s.won && s.shown)) stage.focus({ preventScroll: true });
	});
	L.on(window, 'keydown', (e) => {
		if (!api.running || !s || s.over || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea')) return;
		if (!el.sheet.hidden) {
			const all = [...el.sheet.querySelectorAll('[data-lv]:not([disabled])')];
			const mv = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: PER, ArrowUp: -PER }[e.key];
			if (mv && all.length) {
				e.preventDefault();
				const at = all.indexOf(document.activeElement);
				all[at < 0 ? 0 : clamp(at + mv, 0, all.length - 1)].focus();
			} else if (e.key === 'Backspace') sheet(false);
			return;
		}
		const n = s.b.n;
		const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
		if (mv) {
			e.preventDefault();
			if (s.won) return;
			if (s.keys) s.cur = clamp(Math.floor(s.cur / n) + mv[0], 0, n - 1) * n + clamp((s.cur % n) + mv[1], 0, n - 1);
			s.keys = true;
			paintCur();
			cells[s.cur].focus({ preventScroll: true });
		} else if (e.key === ' ' || e.key === 'Enter') {
			if (e.target.closest && e.target.closest('button')) return; // the button handles it
			e.preventDefault();
			if (e.repeat) return;
			if (s.won) next();
			else {
				s.keys = true;
				tap(s.cur);
			}
		} else if (e.code === 'KeyH' && !e.repeat) hint();
	});
	const ro = 'ResizeObserver' in window ? new ResizeObserver(fit) : null;
	if (ro) ro.observe(root);

	// behind the start screen: a finished panel (never the one that is about to be played)
	const idle = P.cur ? P.cur - 1 : 4;
	draw(idle, board(idle).sol, true);
	el.moves.hidden = el.time.hidden = true;

	const inst = {
		/** QC hook (read-only use) */
		get _s() {
			return s;
		},
		start() {
			clearTimeout(winT);
			el.sheet.hidden = true;
			root.classList.remove('is-paused', 'is-sheet');
			s = { done: {}, score: 0, run: 0, over: false, keys: false };
			el.moves.hidden = el.time.hidden = false;
			openLevel(P.cur);
			run();
		},
		pause() {
			clearInterval(iv);
			clearTimeout(winT);
			root.classList.add('is-paused');
		},
		resume() {
			root.classList.remove('is-paused');
			run();
			if (s && s.won) showWin();
		},
		serialize() {
			if (!s || s.over) return null;
			const base = { v: 1, done: s.done, sc: s.score, run: s.run };
			return s.won ? { ...base, i: s.i + 1 } : { ...base, i: s.i, g: s.g, m: s.moves, t: s.t, h: s.hints };
		},
		restore(d) {
			if (!d || !Number.isInteger(d.i) || d.i < 0 || d.i > P.max) return;
			s.done = d.done && typeof d.done === 'object' ? d.done : {};
			s.score = Number(d.sc) || 0;
			s.run = Number(d.run) || 0;
			const b = board(d.i);
			const ok = Array.isArray(d.g) && d.g.length === b.sol.length && d.g.every((m, k) => turnsTo(m, b.sol[k]) !== undefined);
			openLevel(d.i, ok ? { g: d.g.slice(), m: d.m | 0, t: Number(d.t) || 0, h: d.h | 0 } : null);
		},
		destroy() {
			clearInterval(iv);
			clearTimeout(winT);
			if (ro) ro.disconnect();
			L.off();
			root.remove();
			s = null;
		},
	};
	stage.kmprDebug = inst;
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
