/**
 * Rules of «خواب بیبو», without a screen: a square world that is turned by quarter turns. After a turn he falls towards the new
 * floor, walks to the side the world was turned to, drops off edges and rests at a wall. Nothing here is random, so solve()
 * proves every level (and the level of the day) before anybody sees it.
 *
 * A level: rows of letters. # wall · P pillow · S where he stands first · A alarm clock · b brick (breaks when he falls on it) ·
 * R B N rook, bishop, knight (whatever they guard wakes him; whoever enters their square takes them) · 1 1 / 2 2 a metro line (in
 * at one end, out at the other, once a turn). snake: [cells of its round, length, where its head is]; one step a turn.
 */
export const DIR = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // which way is down: g
export const rightOf = (g) => (g + 3) % 4;

export function load(def) {
	const rows = def.map.split('|'), n = rows.length, wall = new Uint8Array(n * n), item = {}, bricks = [], pieces = [], alarms = [], ends = {};
	let start = 0, pillow = 0;
	rows.forEach((r, y) => [...r].forEach((c, x) => {
		const i = y * n + x;
		if (c === '#') wall[i] = 1;
		else if (c === 'S') start = i;
		else if (c === 'P') pillow = i;
		else if (c === 'A') alarms.push(i);
		else if (c === 'b') { item[i] = ['b', bricks.length]; bricks.push(i); } else if ('RBN'.includes(c)) { item[i] = ['p', pieces.length]; pieces.push([c, i]); } else if (c === '1' || c === '2') (ends[c] ||= []).push(i);
	}));
	const line = {};
	Object.entries(ends).forEach(([c, [a, b]]) => { line[a] = [b, c]; line[b] = [a, c]; });
	const alarm = new Uint8Array(n * n);
	alarms.forEach((i) => (alarm[i] = 1));
	const [round, long, head] = def.snake || [[], 0, 0], L = { def, n, wall, item, bricks, pieces, alarms, alarm, line, start, pillow, round, long, head, sight: new Map() };
	L.first = { at: start, g: 0, f: 1, t: 0, br: (1 << bricks.length) - 1, pc: (1 << pieces.length) - 1 };
	return L;
}
export const step = (L, i, d) => i + DIR[d][0] + DIR[d][1] * L.n;
export const snake = (L, t) => { const m = L.round.length; return Array.from({ length: L.long }, (_, j) => L.round[(((L.head + t - j) % m) + m) % m]); };
const solid = (L, s, i) => L.wall[i] || (L.item[i] && L.item[i][0] === 'b' && (s.br >> L.item[i][1]) & 1);

/** Squares the pieces that are still there look at. */
export function guarded(L, s) {
	const key = s.br * 64 + s.pc;
	let m = L.sight.get(key);
	if (m) return m;
	m = new Uint8Array(L.n * L.n);
	const n = L.n, piece = (i) => L.item[i] && L.item[i][0] === 'p' && (s.pc >> L.item[i][1]) & 1;
	L.pieces.forEach(([c, i], k) => {
		if (!((s.pc >> k) & 1)) return;
		const x = i % n, y = (i - x) / n;
		if (c === 'N') { for (const [a, b] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]) if (x + a >= 0 && x + a < n && y + b >= 0 && y + b < n) m[(y + b) * n + x + a] = 1; return; }
		for (const [a, b] of c === 'R' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let j = 1; ; j++) { const q = (y + b * j) * n + x + a * j; if (x + a * j < 0 || x + a * j >= n || y + b * j < 0 || y + b * j >= n || solid(L, s, q)) break; m[q] = 1; if (piece(q)) break; }
	});
	for (let i = 0; i < n * n; i++) if (L.wall[i]) m[i] = 0;
	L.sight.set(key, m);
	return m;
}

/** One quarter turn, dir 1: clockwise, -1: the other way. Returns [state, end, path]; end: '', 'won' or what woke him. */
export function turn(L, from, dir, trace = null) {
	const s = { at: from.at, g: (from.g + (dir > 0 ? 3 : 1)) % 4, f: dir, t: L.long ? (from.t + 1) % L.round.length : 0, br: from.br, pc: from.pc };
	const body = L.long ? snake(L, s.t) : null, down = s.g, ahead = dir > 0 ? rightOf(s.g) : (rightOf(s.g) + 2) % 4;
	const note = trace ? (how, at, more) => trace.push({ how, at, ...more }) : () => {};
	const bad = () => (body && body.includes(s.at) ? 'snake' : L.pieces.length && guarded(L, s)[s.at] ? 'chess' : '');
	let used = '', fell = 0;
	/** he comes into a square; returns how it ends, if it does */
	const enter = (i, how) => {
		s.at = i;
		note(how, i);
		if (L.alarm[i]) return 'alarm';
		const it = L.item[i];
		if (it && it[0] === 'p' && (s.pc >> it[1]) & 1) { s.pc &= ~(1 << it[1]); note('take', i, { k: it[1] }); }
		let b = bad();
		if (b) return b;
		if (i === L.pillow) return 'won';
		const l = L.line[i];
		if (l && !used.includes(l[1])) {
			used += l[1];
			s.at = l[0];
			note('ride', l[0], { from: i, line: l[1] });
			b = bad();
			if (b) return b;
		}
		return '';
	};
	let end = bad();
	for (let k = 0; !end && k < 300; k++) {
		const below = step(L, s.at, down);
		if (!solid(L, s, below)) { fell++; end = enter(below, 'fall'); continue; }
		if (fell && !L.wall[below]) { s.br &= ~(1 << L.item[below][1]); note('break', below, { k: L.item[below][1] }); end = bad(); continue; }
		if (fell) note('land', s.at, { n: fell });
		fell = 0;
		const next = step(L, s.at, ahead);
		if (solid(L, s, next)) break;
		end = enter(next, 'walk');
	}
	return [s, end];
}

const keyOf = (s) => s.at + ',' + s.g + ',' + s.t + ',' + s.br + ',' + s.pc;
/** Every position that can be reached, breadth first. par: least turns (0: cannot be done), ways: how many shortest answers. */
export function solve(L, max = 40000, from = L.first) {
	const seen = new Map([[keyOf(from), { d: 0, ways: 1, up: null, dir: 0 }]]);
	let row = [[from, keyOf(from)]], par = 0, ways = 0, last = null, wakes = 0, moves = 0;
	for (let d = 1; row.length && !par && seen.size < max; d++) {
		const next = [];
		for (const [s, k] of row) for (const dir of [1, -1]) {
			const [q, end] = turn(L, s, dir), me = seen.get(k);
			moves++;
			if (end === 'won') { par = d; ways += me.ways; last ||= [k, dir]; continue; }
			if (end) { wakes++; continue; }
			const key = keyOf(q), old = seen.get(key);
			if (!old) { seen.set(key, { d, ways: me.ways, up: k, dir }); next.push([q, key]); } else if (old.d === d) old.ways += me.ways;
		}
		row = next;
	}
	const path = [];
	if (last) { path.push(last[1]); for (let k = last[0]; seen.get(k).up; k = seen.get(k).up) path.unshift(seen.get(k).dir); }
	return { par, ways, path, states: seen.size, wakes: moves ? wakes / moves : 0 };
}
