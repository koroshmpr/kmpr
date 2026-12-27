/**
 * «پوکر پنج‌دست»: rules and robot. The same rules live in inc/games-panj-dast.php: change both (panj-dast.test.js --rules).
 *
 * Two players, 52 cards. The dealer (alternates) gives five cards each, one by one, first to the other: that is the hidden hand.
 * The other one begins. A turn: a card from the pack comes into the hand, then one of the six goes open on one of your own four
 * slots, or, once a round, face down into the fire. 26 cards each: 5 in the hand, 20 on the slots, 1 burnt. Then the slots that
 * face each other are compared, and last the two hidden hands. Whoever wins more of the five gets the point.
 *
 * card = suit × 13 + rank (suits: 0 spades, 1 hearts, 2 clubs, 3 diamonds; rank 0 = 2 … 12 = ace)
 */
export const BURN = 4; // the fifth place a card can go to
export const rankOf = (c) => c % 13;
export const suitOf = (c) => (c / 13) | 0;
export const KIND = ['کارت بلند', 'جفت', 'دو جفت', 'سه‌تایی', 'استریت', 'رنگ', 'فول', 'چهارتایی', 'استریت رنگ'];
const BASE = 13 ** 5;

const cnt = new Uint8Array(13);
/** Five cards → one number: a larger one is a better hand, equal ones are equal. */
export function value(a) {
	cnt.fill(0);
	let mask = 0;
	const s = suitOf(a[0]);
	let flush = true;
	for (let i = 0; i < 5; i++) {
		const r = a[i] % 13;
		cnt[r]++;
		mask |= 1 << r;
		if (((a[i] / 13) | 0) !== s) flush = false;
	}
	let top = -1; // highest card of a straight
	if (mask === 0b1000000001111) top = 3; // A 2 3 4 5
	else for (let r = 12; r > 3; r--) if (mask === 0b11111 << (r - 4)) top = r;
	if (top >= 0) return (flush ? 8 : 4) * BASE + top;
	let tie = 0;
	let big = 0;
	let pairs = 0;
	for (let n = 4; n > 0; n--)
		for (let r = 12; r >= 0; r--)
			if (cnt[r] === n) {
				tie = tie * 13 + r;
				if (n > big) big = n;
				if (n === 2) pairs++;
			}
	const kind = big === 4 ? 7 : big === 3 ? (pairs ? 6 : 3) : flush ? 5 : pairs;
	return kind * BASE + tie;
}
export const kindOf = (v) => (v / BASE) | 0;

/** What 1 to 5 cards are by now: { k: kind or -1, to: 'رنگ' | 'استریت' | '' (still possible, from three cards on) } */
export function reading(a) {
	if (a.length === 5) return { k: kindOf(value(a)), to: '' };
	const n = [];
	a.forEach((c) => (n[rankOf(c)] = (n[rankOf(c)] || 0) + 1));
	const many = n.filter((x) => x > 1).sort((x, y) => y - x);
	if (many.length) return { k: many[0] === 4 ? 7 : many[0] === 3 ? 3 : many.length, to: '' };
	if (a.length < 3) return { k: -1, to: '' };
	const flush = a.every((c) => suitOf(c) === suitOf(a[0]));
	const near = spread(a);
	return { k: -1, to: flush && near ? 'استریت رنگ' : flush ? 'رنگ' : near ? 'استریت' : '' };
}
/** Different ranks that still fit into one straight. */
const spread = (a) => {
	const r = a.map(rankOf);
	const low = r.map((x) => (x === 12 ? -1 : x));
	return Math.max(...r) - Math.min(...r) < 5 || Math.max(...low) - Math.min(...low) < 5;
};

/* ---------- a round ---------- */
export const shuffled = (rand = Math.random) => {
	const p = Array.from({ length: 52 }, (_, i) => i);
	for (let i = 51; i; i--) {
		const j = Math.floor(rand() * (i + 1));
		[p[i], p[j]] = [p[j], p[i]];
	}
	return p;
};
/** pack: the last one is the top. */
export function newRound(pack, dealer) {
	const r = { pk: pack.slice(), h: [[], []], s: [[[], [], [], []], [[], [], [], []]], b: [null, null], dealer, turn: 1 - dealer, dr: null };
	for (let i = 0; i < 10; i++) r.h[i % 2 ? dealer : 1 - dealer].push(r.pk.pop());
	return draw(r);
}
const draw = (r) => {
	r.dr = r.pk.pop();
	r.h[r.turn].push(r.dr);
	return r;
};
/** Can this card go there (k: 0–3 = slot, BURN)? */
export const allowed = (r, seat, c, k) => r.turn === seat && r.h[seat].length === 6 && r.h[seat].includes(c) && (k === BURN ? r.b[seat] === null : k >= 0 && k < 4 && r.s[seat][k].length < 5);
/** Plays it (r changes). → true when that was the last card of the round. */
export function put(r, seat, c, k) {
	r.h[seat].splice(r.h[seat].indexOf(c), 1);
	if (k === BURN) r.b[seat] = c;
	else r.s[seat][k].push(c);
	r.dr = null;
	if (!r.pk.length) return true;
	r.turn = 1 - seat;
	draw(r);
	return false;
}
/** The five comparisons: w[i] = seat or -1 (equal), n = won hands per seat, winner = seat or -1. */
export function outcome(s, h) {
	const w = [];
	const n = [0, 0];
	for (let i = 0; i < 5; i++) {
		const d = value(i < 4 ? s[0][i] : h[0]) - value(i < 4 ? s[1][i] : h[1]);
		w.push(d > 0 ? 0 : d < 0 ? 1 : -1);
		if (d) n[d > 0 ? 0 : 1]++;
	}
	return { w, n, winner: n[0] > n[1] ? 0 : n[1] > n[0] ? 1 : -1 };
}

/* ---------- a sensible card without thinking far: easy and medium robot, and whoever lets the time run out (server) ---------- */
const FULL = [0, 24, 50, 62, 74, 82, 91, 97, 99]; // how good five cards are, about the chance to win with them
const SUITED = [0, 0, 11, 33, 55];
const NEAR = [0, 0, 8, 24, 44];
const HAND = 5; // the hidden hand is one of five: tenths of its worth
const GROUP = [0, 33, 56, 68, 0, 0, 0, 97];
/** Worth of 0 to 5 cards on a slot, whole numbers (the server counts the same). */
export function worth(a) {
	const n = a.length;
	if (!n) return 250;
	const high = Math.max(...a.map(rankOf));
	if (n === 5) {
		const v = value(a);
		return FULL[kindOf(v)] * 10 + (kindOf(v) < 4 ? high * 4 : high);
	}
	const { k } = reading(a);
	if (k > 0) return GROUP[k] * 10 - n * 12 + high;
	const flush = a.every((c) => suitOf(c) === suitOf(a[0]));
	const near = spread(a);
	const open = [25, 25, 20, 13, 5][n]; // nothing yet, but room
	return Math.max(flush ? SUITED[n] : 0, near ? NEAR[n] : 0, open) * 10 + (flush && near ? 40 : 0) + high * 2;
}
/** Every allowed move of the one whose turn it is: [card, place, worth]. left = my turns after this one. */
export function options(r, seat) {
	const out = [];
	const left = r.pk.length >> 1;
	const was = r.s[seat].map(worth);
	for (const c of r.h[seat]) {
		const rest = (worth(r.h[seat].filter((x) => x !== c)) * HAND / 10) | 0;
		for (let k = 0; k < 4; k++) if (r.s[seat][k].length < 5) out.push([c, k, rest + worth([...r.s[seat][k], c]) - was[k]]);
		if (r.b[seat] === null) out.push([c, BURN, rest - left * 6 - (left ? 60 : 0)]); // the fire is worth more later
	}
	return out;
}
export const careful = (r, seat) => options(r, seat).reduce((a, b) => (b[2] > a[2] ? b : a));

/* ---------- the strong robot: imagines how the five hands can end and counts the ways to win three of them ---------- */
const pickBest = (fix, pool, m) => {
	if (!m) return value(fix);
	let best = 0;
	const a = [...fix, 0, 0, 0, 0, 0].slice(0, 5);
	const go = (i, k) => {
		if (k === 5) {
			const v = value(a);
			if (v > best) best = v;
			return;
		}
		for (; i <= pool.length - (5 - k); i++) {
			a[k] = pool[i];
			go(i + 1, k + 1);
		}
	};
	go(0, fix.length);
	return best;
};
const sample = (list, n, rand) => {
	const a = list.slice();
	const out = [];
	for (; n > 0 && a.length; n--) out.push(...a.splice(Math.floor(rand() * a.length), 1));
	return out;
};
export function clever(r, seat, rand = Math.random, T = 18) {
	const me = r.s[seat];
	const he = r.s[1 - seat];
	const hand = r.h[seat];
	const left = r.pk.length >> 1; // my turns after this one
	const seen = new Set([...hand, ...me.flat(), ...he.flat(), r.b[seat]]);
	const unseen = Array.from({ length: 52 }, (_, i) => i).filter((c) => !seen.has(c));
	const wide = (m) => Math.min(8, m && m + (m > 2 ? 2 : 3)); // out of how many cards somebody fills m places
	const deals = Array.from({ length: T }, () => sample(unseen, unseen.length, rand));
	const col = (fix, own, t, at) => {
		const m = 5 - fix.length;
		const from = deals[t];
		const n = Math.max(0, wide(m) - own.length);
		return pickBest(fix, [...own, ...Array.from({ length: n }, (_, i) => from[(at + i) % from.length])], m);
	};
	const rival = he.map((a, k) => deals.map((_, t) => col(a, [], t, 7 * k + 3)));
	// his hidden hand: five kept out of what he saw
	const his = deals.map((d) => pickBest([], d.slice(-Math.min(8, 6 + ((21 - left) >> 3))), 5));
	const list = options(r, seat).sort((a, b) => b[2] - a[2]).slice(0, left > 14 ? 9 : 14);
	const beats = (mine, his2) => {
		let n = 0;
		for (const a of mine) for (const b of his2) n += a > b ? 2 : a === b ? 1 : 0;
		return n / (2 * mine.length * his2.length);
	};
	const memo = new Map();
	const chance = (k, fix, rest) => {
		const m = 5 - fix.length;
		// cards of my hand that fit: same suit, same rank or near; at most two of them are really free
		const help = m ? rest.filter((c) => worth([...fix, c]) > worth(fix) + 30).slice(0, 2) : [];
		const key = k + '|' + fix.join() + '|' + help.join();
		if (!memo.has(key)) memo.set(key, beats(deals.map((_, t) => col(fix, help, t, 11 * k)), rival[k]));
		return memo.get(key);
	};
	let best = null;
	for (const o of list) {
		const [c, k] = o;
		const rest = hand.filter((x) => x !== c);
		const p = me.map((a, i) => chance(i, i === k ? [...a, c] : a, rest));
		// the hidden hand gets better with every card that still comes
		const more = Math.min(4, Math.round(left / 5));
		p.push(beats(deals.map((d) => (more ? pickBest([], [...rest, ...d.slice(0, more)], 5) : value(rest))), his));
		// chance to win three or more of five
		let d = [1, 0, 0, 0, 0, 0];
		for (const x of p) d = d.map((v, i) => v * (1 - x) + (i ? d[i - 1] * x : 0));
		const win = d[3] + d[4] + d[5] + p.reduce((a, x) => a + x, 0) * 0.04 + o[2] * 0.00004 - (k === BURN ? left * 0.002 : 0);
		if (!best || win > best[0]) best = [win, c, k];
	}
	return [best[1], best[2]];
}

export function robot(r, seat, level, rand = Math.random) {
	if (level === 'hard') return clever(r, seat, rand);
	const noise = level === 'easy' ? 420 : 60;
	return options(r, seat).reduce((a, b) => {
		const w = [...b, b[2] + (rand() + rand() - 1) * noise];
		return !a || w[3] > a[3] ? w : a;
	}, null).slice(0, 2);
}
