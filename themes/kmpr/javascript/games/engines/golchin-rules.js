/**
 * Rules of «گل‌چین», pure (no DOM): apply a move, solve a shelf, make level n. The online server replays moves with the same
 * rules in PHP (inc/games-golchin.php): change both together.
 *
 * A shelf = { lay: 'abca/bbca//', ord: 'ca', lock: { 6: 1 }, buds: Set(stem ids) }
 *   lay   vases split by «/», one letter per stem, the last letter is the front stem; empty part = empty vase
 *   ord   the first bouquets must be tied in this order; while it lasts no other vase may be completed
 *   lock  ribbon vase: opens once that many bouquets are tied
 *   buds  stems whose kind is not known before they come to the front
 */
export const CAP = 4;
export const LETTERS = 'abcdefghijkl';
export const kindOf = (ch) => LETTERS.indexOf(ch);

/** Playing state: v[i] = stem ids back → front (null = the vase left the shelf), k = letter per stem id. */
export function open(shelf, extra = false) {
	let id = 0;
	const k = [];
	const v = shelf.lay.split('/').map((s) => [...s].map((ch) => (k.push(ch), id++)));
	if (extra) v.push([]);
	const S = { v, k, tied: [], ord: shelf.ord || '', lock: shelf.lock || {}, hid: new Set(shelf.buds || []) };
	reveal(S);
	return S;
}
function reveal(S) {
	S.v.forEach((a) => a && a.length && S.hid.delete(a[a.length - 1]));
}
export const locked = (S, i) => !!S.lock[i] && S.tied.length < S.lock[i];
/** Front stems of one kind that are lifted together. */
export function run(S, i) {
	const a = S.v[i];
	if (!a || !a.length) return 0;
	let n = 1;
	while (n < a.length && S.k[a[a.length - 1 - n]] === S.k[a[a.length - 1]] && !S.hid.has(a[a.length - 1 - n])) n++;
	return n;
}
/** Why a move is impossible ('' = possible): gone | lock | empty | full | kind | order */
export function why(S, from, to) {
	const a = S.v[from], b = S.v[to];
	if (!a || !b || from === to) return 'gone';
	if (locked(S, to)) return 'lock';
	if (!a.length) return 'empty';
	if (b.length >= CAP) return 'full';
	const f = S.k[a[a.length - 1]];
	if (b.length && S.k[b[b.length - 1]] !== f) return 'kind';
	const n = Math.min(run(S, from), CAP - b.length);
	if (b.length + n === CAP && b.every((x) => S.k[x] === f) && S.tied.length < S.ord.length && S.ord[S.tied.length] !== f) return 'order';
	return '';
}
/** Plays a possible move; returns { n: stems moved, tied: letter | '' , ids }. */
export function apply(S, from, to) {
	const n = Math.min(run(S, from), CAP - S.v[to].length);
	const ids = S.v[from].splice(S.v[from].length - n, n).reverse();
	S.v[to].push(...ids);
	reveal(S);
	const b = S.v[to], f = S.k[b[0]];
	if (b.length === CAP && b.every((x) => S.k[x] === f)) {
		S.v[to] = null;
		S.tied.push(f);
		return { n, ids, tied: f, all: b };
	}
	return { n, ids, tied: '' };
}
export const done = (S) => S.v.every((a) => !a || !a.length);

/** Moves worth trying: no pouring of a one-kind vase into an empty one, one empty vase is as good as another. */
export function moves(S) {
	const out = [];
	S.v.forEach((a, i) => {
		if (!a || !a.length) return;
		let empty = false;
		const whole = run(S, i) === a.length;
		S.v.forEach((b, j) => {
			if (!b || why(S, i, j)) return;
			if (!b.length) {
				if (empty || whole) return;
				empty = true;
			}
			out.push([i, j]);
		});
	});
	return out;
}

/** Depth-first search with memory. Returns the moves as [[from, to], …], or null (no way, or `cap` positions seen). */
export function solve(S0, cap = 12000) {
	const seen = new Set();
	const key = (S) => S.tied.length + S.v.map((a, i) => (a ? (locked(S, i) ? '!' : '') + a.map((x) => S.k[x]).join('') : '-')).sort().join('/');
	const copy = (S) => ({ ...S, v: S.v.map((a) => a && a.slice()), tied: S.tied.slice(), hid: new Set() });
	const path = [];
	const rate = (S, [i, j]) => {
		const a = S.v[i], b = S.v[j], n = run(S, i);
		return (b.length ? 4 + b.length : 0) + (n === a.length ? 3 : 0) + (b.length + n > CAP ? -6 : 0) + n;
	};
	const go = (S) => {
		if (done(S)) return true;
		const id = key(S);
		if (seen.has(id) || seen.size > cap) return false;
		seen.add(id);
		const list = moves(S).map((m) => [rate(S, m), m]).sort((x, y) => y[0] - x[0]);
		for (const [, m] of list) {
			const N = copy(S);
			apply(N, m[0], m[1]);
			path.push(m);
			if (go(N)) return true;
			path.pop();
		}
		return false;
	};
	return go(copy(S0)) ? path.slice() : null;
}

/* ---------- levels ---------- */
const rng = (seed) => {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};
// flowers join the shop in this order (indices of FLOWERS), look-alikes far apart
const JOIN = [0, 1, 6, 3, 5, 2, 7, 4, 9, 8, 11, 10];
const FIRST = [3, 4, 4, 5, 5, 6, 5, 6, 6, 6];
const poolSize = (n) => Math.min(12, 3 + Math.floor((n - 1) * 0.75));
export function plan(n) {
	const r = rng(n * 7919 + 17);
	const wave = [0, 1, 2, -1, 1][n % 5]; // hard and easy shelves take turns
	const K = n <= FIRST.length ? FIRST[n - 1] : Math.max(6, Math.min(10, 6 + Math.floor((n - 6) / 9) + wave));
	let tw = { 4: 'o', 6: 'o', 7: 'b', 9: 'b', 10: 'r' }[n] || '';
	if (n > 10) {
		const x = r();
		tw = x < 0.2 ? '' : x < 0.42 ? 'o' : x < 0.64 ? 'b' : x < 0.82 ? 'r' : n > 18 ? 'ob' : 'o';
	}
	return { K, order: tw.includes('o'), buds: tw.includes('b'), ribbon: tw.includes('r') };
}
const cache = new Map();
/** Level n (1 …): the same shelf for everybody, always solvable. */
export function level(n) {
	if (cache.has(n)) return cache.get(n);
	const p = plan(n);
	const size = Math.max(p.K, poolSize(n));
	let out = null;
	for (let t = 0; !out; t++) {
		const r = rng(n * 104729 + t * 7 + 3);
		const mix = (a) => {
			for (let i = a.length - 1; i > 0; i--) {
				const j = Math.floor(r() * (i + 1));
				[a[i], a[j]] = [a[j], a[i]];
			}
			return a;
		};
		const fresh = n === 1 || size > Math.max(plan(n - 1).K, poolSize(n - 1)) ? [JOIN[size - 1]] : [];
		const kinds = [...fresh, ...mix(JOIN.slice(0, size).filter((k) => !fresh.includes(k)))].slice(0, p.K);
		const deck = mix(kinds.flatMap((k) => Array(CAP).fill(LETTERS[k])));
		const vases = Array.from({ length: p.K }, (_, i) => deck.slice(i * CAP, i * CAP + CAP).join(''));
		if (vases.some((s) => new Set(s).size === 1 || (n > 5 && /(.)\1\1/.test(s)))) continue;
		const shelf = { n, lay: [...vases, '', ''].join('/'), ord: p.order ? mix(kinds.slice()).slice(0, p.K > 6 ? 3 : 2).map((k) => LETTERS[k]).join('') : '', lock: p.ribbon ? { [p.K + 1]: p.K > 7 && t < 40 ? 2 : 1 } : {} };
		if (!solve(open(shelf), t < 60 ? 1500 : 12000)) {
			if (t > 90) p.order = p.ribbon = false; // (never reached in the first 400 levels, see the test)
			continue;
		}
		const front = CAP - 1;
		shelf.buds = p.buds ? mix(Array.from({ length: p.K }, (_, i) => i)).slice(0, Math.ceil(p.K * 0.6)).flatMap((i) => [0, 1, 2].filter((d) => d < front).map((d) => i * CAP + d)) : [];
		shelf.fresh = fresh;
		out = shelf;
	}
	cache.set(n, out);
	return out;
}
