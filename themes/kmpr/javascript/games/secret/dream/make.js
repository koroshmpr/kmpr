/** Makes levels of «خواب بیبو» from a number: the same number gives the same level in every browser (whole numbers only). */
import { load, solve, turn } from './rules.js';

export function dice(seed) {
	let a = seed >>> 0;
	const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0); };
	return (n) => next() % n;
}
export const KINDS = ['room', 'brick', 'snake', 'metro', 'chess'];

/** One try: a room with bars of wall, and the things of its kind. */
function sketch(roll, n, kinds) {
	const g = Array.from({ length: n * n }, (_, i) => { const x = i % n, y = (i - x) / n; return x === 0 || y === 0 || x === n - 1 || y === n - 1 ? '#' : '.'; });
	const free = () => { for (let k = 0; k < 60; k++) { const i = (1 + roll(n - 2)) * n + 1 + roll(n - 2); if (g[i] === '.') return i; } return 0; };
	const bars = Math.round(((n - 2) * (n - 2)) / 7) + roll(3);
	for (let k = 0; k < bars; k++) { let i = free(); const d = roll(2) ? 1 : n, long = 1 + roll(3); for (let j = 0; j < long && g[i] === '.'; j++, i += d) g[i] = '#'; }
	const out = {};
	if (kinds.includes('snake')) {
		const w = 2 + roll(3), h = 2 + roll(3), x = 1 + roll(n - 1 - w), y = 1 + roll(n - 1 - h), c = [];
		for (let a = 0; a < w; a++) c.push(y * n + x + a);
		for (let b = 1; b < h; b++) c.push((y + b) * n + x + w - 1);
		for (let a = w - 2; a >= 0; a--) c.push((y + h - 1) * n + x + a);
		for (let b = h - 2; b > 0; b--) c.push((y + b) * n + x);
		if (c.length < 6) return null;
		c.forEach((i) => (g[i] = '~'));
		out.snake = [roll(2) ? c : c.reverse(), c.length > 8 ? 4 : 3, roll(c.length)];
	}
	const put = (c) => { const i = free(); g[i] = c; };
	if (kinds.includes('brick')) for (let k = 3 + roll(3); k; k--) put('b');
	if (kinds.includes('metro')) { put('1'); put('1'); if (n > 8 && roll(2)) { put('2'); put('2'); } }
	if (kinds.includes('chess')) for (let k = 1 + roll(kinds.length > 1 ? 2 : 3); k; k--) put('RBN'[roll(3)]);
	if (kinds.includes('alarm')) for (let k = 1 + roll(3); k; k--) put('A');
	put('P');
	const s = free();
	if (g[s + n] !== '#') return null;
	g[s] = 'S';
	out.map = Array.from({ length: n }, (_, y) => g.slice(y * n, y * n + n).join('').replace(/~/g, '.')).join('|');
	return out;
}
const OF = { brick: /b/g, metro: /[12]/g, chess: /[RBN]/g, alarm: /A/g };
/** Would the level be the same without this thing? Then it is only decoration, and the level is thrown away. */
const matters = (def, kind, par) => { const q = solve(load(kind === 'snake' ? { map: def.map } : { ...def, map: def.map.replace(OF[kind], '.') }), 3000).par; return kind === 'metro' ? !q || q > par : q !== par; };

/** One level, or null. want: { n, kinds, min, max: turns, ways: at most so many shortest answers } */
export function attempt(roll, { n, kinds, min, max, ways = 2 }) {
	const def = sketch(roll, n, kinds);
	if (!def) return null;
	const L = load(def), r = solve(L, 6000);
	if (r.par < min || r.par > max || r.ways > ways) return null;
	if (!kinds.every((k) => k === 'room' || matters(def, k, r.par))) return null;
	return { ...def, par: r.par, path: r.path, states: r.states, wakes: r.wakes };
}

/** The day in Tehran (UTC+3:30 all year) as a whole number, counted from 1970. */
export const today = (now = Date.now()) => Math.floor((now + 12600000) / 86400000);
const PLAN = [['snake'], ['metro'], ['brick', 'alarm'], ['chess'], ['snake', 'brick'], ['metro', 'alarm'], ['chess', 'brick']];
/** «خواب روز»: the same for everybody, 6 to 9 turns. */
export function daily(day) {
	const roll = dice(day * 7919 + 13), kinds = PLAN[day % 7];
	for (let k = 0; k < 20000; k++) { const l = attempt(roll, { n: 8 + (day % 2), kinds, min: 6, max: 9, ways: k < 6000 ? 2 : 9 }); if (l) return { ...l, kinds, tries: k + 1 }; }
	return null;
}
