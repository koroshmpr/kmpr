/**
 * «پاسور» (چهاربرگ) — the rules, pure: no DOM, no timers.
 * MIRROR of inc/games-pasur.php: same constants, same order of the capture sets, same state. A change here is a change
 * there; tools/game-qc/new-games/pasur.test.js --rules plays hundreds of games of the PHP side again with this file.
 *
 * Card = suit * 13 + rank · suits 0 پیک, 1 دل, 2 خاج, 3 خشت · ranks 0–8 = 2–10, 9 سرباز, 10 بی‌بی, 11 شاه, 12 آس.
 * State: len, m (match no. in the room), hand, first / dealer / turn (seats), deal 1–6, pile, hands[2], table, won[2], sur[2],
 *        last (seat of the last capture), pts[2], n (moves so far), ev (last move), res (last finished hand), winner, over, series.
 */
export const MAKE = 11; // a number card and what it takes make eleven
export const CARDS = 4; // cards per player in a deal, and on the table at the start
export const DEALS = 6;
export const FULL = 62; // the long match
export const PTS = { clubs: 7, c2: 2, d10: 3, ace: 1, jack: 1, sur: 5 };
export const CLUBS = 7; // this many clubs win the clubs
export const J = 9;
export const Q = 10;
export const K = 11;
export const A = 12;
export const CLUB = 2;
export const C2 = 26; // دو خاج
export const D10 = 47; // ده خشت

export const suitOf = (c) => (c / 13) | 0;
export const rankOf = (c) => c % 13;
/** Number value: ace 1, 2–10; 0 for a picture. */
export const valueOf = (c) => {
	const r = c % 13;
	return r === A ? 1 : r < J ? r + 2 : 0;
};

/** Every set of table cards that `c` can take (empty list → it stays on the table). */
export function optionsOf(c, table) {
	const r = rankOf(c);
	if (r === J) {
		const all = table.filter((x) => rankOf(x) !== Q && rankOf(x) !== K);
		return all.length ? [all] : [];
	}
	if (r === Q || r === K) return table.filter((x) => rankOf(x) === r).map((x) => [x]);
	const nums = table.filter((x) => valueOf(x));
	const out = [];
	const walk = (i, left, set) => {
		if (!left) return void out.push(set);
		for (let k = i; k < nums.length; k++) {
			const v = valueOf(nums[k]);
			if (v <= left) walk(k + 1, left - v, set.concat(nums[k]));
		}
	};
	walk(0, MAKE - valueOf(c), []);
	return out;
}
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x)) && new Set(a).size === a.length;

/** Put a fresh deck on the table: the first four cards that are not jacks lie open, a jack goes under the pile. */
export function dealHand(s, deck) {
	const pile = deck.slice();
	const table = [];
	const back = [];
	while (table.length < CARDS) {
		const c = pile.shift();
		(rankOf(c) === J ? back : table).push(c);
	}
	pile.push(...back);
	s.table = table;
	s.pile = pile;
	s.won = [[], []];
	s.sur = [0, 0];
	s.last = -1;
	s.deal = 0;
	s.turn = 1 - s.dealer;
	return dealCards(s);
}
function dealCards(s) {
	const d = s.dealer;
	s.hands = [[], []];
	s.hands[1 - d] = s.pile.splice(0, CARDS);
	s.hands[d] = s.pile.splice(0, CARDS);
	s.deal++;
	return s;
}
/** len: 1 = one hand, 62 = first to 62. prev = the state of the match before (rematch). */
export function newMatch(len, first, deck, prev = null) {
	const d = prev ? 1 - prev.first : first;
	return dealHand({ len: len === FULL ? FULL : 1, m: prev ? prev.m + 1 : 1, hand: 1, first: d, dealer: d, turn: 1 - d, deal: 0, pile: [], hands: [[], []], table: [], won: [[], []], sur: [0, 0], last: -1, pts: [0, 0], n: 0, ev: null, res: null, winner: null, over: false, series: prev ? prev.series : [0, 0, 0] }, deck);
}

/** [clubs, 2♣, 10♦, aces, jacks, surs, points] of one side. */
export function countUp(won, sur) {
	const clubs = won.filter((c) => suitOf(c) === CLUB).length;
	const c2 = won.includes(C2) ? 1 : 0;
	const d10 = won.includes(D10) ? 1 : 0;
	const ace = won.filter((c) => rankOf(c) === A).length;
	const jack = won.filter((c) => rankOf(c) === J).length;
	return [clubs, c2, d10, ace, jack, sur, (clubs >= CLUBS ? PTS.clubs : 0) + c2 * PTS.c2 + d10 * PTS.d10 + ace * PTS.ace + jack * PTS.jack + sur * PTS.sur];
}

/**
 * Play card `c` of `seat`, taking the table cards `t`. Changes `s`. Returns '' or the reason it is refused.
 * newDeck() gives the deck of the next hand when this move ends one.
 */
export function play(s, seat, c, t, newDeck) {
	if (s.over) return 'over';
	if (s.turn !== seat) return 'turn';
	if (!s.hands[seat].includes(c)) return 'card';
	const opts = optionsOf(c, s.table);
	const take = opts.length ? opts.find((o) => same(o, t)) : [];
	if (!take || (!opts.length && t.length)) return 'take';
	s.hands[seat] = s.hands[seat].filter((x) => x !== c);
	let sur = false;
	if (take.length) {
		s.table = s.table.filter((x) => !take.includes(x));
		s.won[seat].push(c, ...take);
		s.last = seat;
		sur = !s.table.length && rankOf(c) !== J && s.deal < DEALS;
		if (sur) s.sur[seat]++;
	} else s.table.push(c);
	s.n++;
	s.ev = { n: s.n, h: s.hand, d: s.deal, s: seat, c, t: take, sur };
	s.turn = 1 - seat;
	if (s.hands[0].length || s.hands[1].length) return '';
	if (s.pile.length) {
		dealCards(s);
		return '';
	}
	endHand(s, newDeck);
	return '';
}
function endHand(s, newDeck) {
	const left = s.table;
	if (s.last >= 0) s.won[s.last].push(...left);
	const r = [0, 1].map((x) => countUp(s.won[x], s.sur[x]));
	s.pts = s.pts.map((p, x) => p + r[x][6]);
	s.res = { h: s.hand, ev: s.ev, left, to: s.last, r, pts: s.pts.slice() };
	s.table = [];
	const [a, b] = s.pts;
	if (a !== b && (s.len !== FULL || Math.max(a, b) >= FULL)) {
		s.over = true;
		s.winner = a > b ? 0 : 1;
		s.series[s.winner]++;
		return;
	}
	s.hand++;
	s.dealer = 1 - s.dealer;
	dealHand(s, newDeck());
}

/** What one seat may know: never the other hand, the pile or its order. */
export function viewOf(s, seat) {
	const clubs = (w) => w.filter((c) => suitOf(c) === CLUB).length;
	return {
		len: s.len, m: s.m, hand: s.hand, dealer: s.dealer, turn: s.turn, deal: s.deal, pile: s.pile.length,
		me: s.hands[seat].slice(), opp: s.hands[1 - seat].length, table: s.table.slice(),
		got: s.won.map((w) => w.length), clubs: s.won.map(clubs), sur: s.sur.slice(), last: s.last, pts: s.pts.slice(),
		n: s.n, ev: s.ev, res: s.res, winner: s.winner, over: s.over, forfeit: s.forfeit ?? null, series: s.series.slice(),
	};
}

/* ================= the robot =================
 * It gets what a player at its place has seen: its own cards, the table and the captured cards. Never the other hand or the pile. */
export const botView = (s, seat) => ({ hand: s.hands[seat].slice(), table: s.table.slice(), mine: s.won[seat].slice(), his: s.won[1 - seat].slice(), n: s.hands[1 - seat].length, lastDeal: s.deal >= DEALS, sur: [s.sur[seat], s.sur[1 - seat]], last: s.last === seat ? 0 : s.last < 0 ? -1 : 1 });

const isClub = (c) => suitOf(c) === CLUB;
/** Rough points of a card, clubs count while neither side has seven. */
const worth = (c, clubsOpen) => (c === C2 ? 2 : c === D10 ? 3 : rankOf(c) === A || rankOf(c) === J ? 1 : 0) + (clubsOpen && isClub(c) ? 0.95 : 0) + 0.04;
const sum = (list, open) => list.reduce((a, c) => a + worth(c, open), 0);
const movesOf = (hand, table) => hand.flatMap((c) => {
	const o = optionsOf(c, table);
	return o.length ? o.map((t) => ({ c, t })) : [{ c, t: [] }];
});
const after = (table, m) => (m.t.length ? table.filter((x) => !m.t.includes(x)) : table.concat(m.c));
const isSur = (left, m, lastDeal) => m.t.length > 0 && !left.length && rankOf(m.c) !== J && !lastDeal;
const gain = (table, m, open, lastDeal) => (m.t.length ? sum(m.t, open) + worth(m.c, open) + (isSur(after(table, m), m, lastDeal) ? PTS.sur : 0) : 0);

/** What the other side can expect to take from `table` when each of `pool` is in a hand of n cards with the same chance. */
function threat(table, pool, n, open, lastDeal) {
	if (!pool.length || !n || !table.length) return 0;
	const g = pool.map((c) => Math.max(0, ...optionsOf(c, table).map((t) => gain(table, { c, t }, open, lastDeal)))).sort((a, b) => b - a);
	let none = 1;
	let e = 0;
	for (let i = 0; i < g.length && g[i] > 0 && none > 0.01; i++) {
		const p = Math.min(1, n / (g.length - i));
		e += none * p * g[i];
		none *= 1 - p;
	}
	return e;
}
function careful(v, pool, k = 0.8) {
	const open = v.mine.filter(isClub).length < CLUBS && v.his.filter(isClub).length < CLUBS;
	let best = null;
	let bs = -1e9;
	for (const m of movesOf(v.hand, v.table)) {
		const left = after(v.table, m);
		let sc = gain(v.table, m, open, v.lastDeal) - k * threat(left, pool, v.n, open, v.lastDeal) + Math.random() * 0.02;
		if (rankOf(m.c) === J && m.t.length) sc -= v.lastDeal ? 0 : 0.9; // a jack is worth keeping for a full table
		if (rankOf(m.c) === J && !m.t.length) sc -= 1.5;
		if (sc > bs) ((bs = sc), (best = m));
	}
	return best;
}
const quick = (hand, table, open, lastDeal) => {
	let best = null;
	let bs = -1e9;
	for (const m of movesOf(hand, table)) {
		const left = after(table, m);
		let pip = 0;
		for (const x of left) pip = valueOf(x) ? pip + valueOf(x) : 99;
		const sc = gain(table, m, open, lastDeal) - (left.length && pip < MAKE && !lastDeal ? 1.4 : 0) - (m.t.length ? 0 : worth(m.c, open) * 0.5) - (rankOf(m.c) === J ? 0.6 : 0);
		if (sc > bs) ((bs = sc), (best = m));
	}
	return best;
};
/** Real points of both piles, mine minus his. */
const diff = (x) => countUp(x.w[0], x.sur[0])[6] - countUp(x.w[1], x.sur[1])[6];
function step(x, who, m, lastDeal) {
	const left = after(x.table, m);
	const w = [x.w[0], x.w[1]];
	const sur = [x.sur[0], x.sur[1]];
	const h = [x.h[0], x.h[1]];
	h[who] = h[who].filter((c) => c !== m.c);
	if (m.t.length) w[who] = w[who].concat(m.c, m.t);
	if (isSur(left, m, lastDeal)) sur[who]++;
	return { table: left, w, sur, h, last: m.t.length ? who : x.last };
}
/** Last deal: every card left is in the other hand, so it can be read to the end. */
function solve(x, who, a, b) {
	if (!x.h[0].length && !x.h[1].length) {
		const w = x.last < 0 ? x.w : x.w.map((l, i) => (i === x.last ? l.concat(x.table) : l));
		return { v: diff({ ...x, w }) };
	}
	let best = null;
	for (const m of movesOf(x.h[who], x.table)) {
		const { v } = solve(step(x, who, m, true), 1 - who, a, b);
		if (!best || (who ? v < best.v : v > best.v)) best = { v, m };
		if (who) b = Math.min(b, v);
		else a = Math.max(a, v);
		if (a >= b) break;
	}
	return best;
}
const mix = (list) => {
	const a = list.slice();
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
};
/** level: easy | medium | hard → { c, t } */
export function decide(v, level) {
	const all = movesOf(v.hand, v.table);
	if (all.length === 1) return all[0];
	const seen = new Set([...v.hand, ...v.table, ...(level === 'hard' ? v.mine.concat(v.his) : [])]);
	const pool = [];
	for (let c = 0; c < 52; c++) if (!seen.has(c)) pool.push(c);
	if (level === 'easy') {
		if (Math.random() < 0.45) return all[Math.floor(Math.random() * all.length)];
		const open = true;
		return all.reduce((a, m) => (gain(v.table, m, open, v.lastDeal) + Math.random() * 0.5 > gain(v.table, a, open, v.lastDeal) ? m : a));
	}
	if (level !== 'hard') return careful(v, pool, 0.6);
	const root = (his) => ({ table: v.table, w: [v.mine, v.his], sur: v.sur, h: [v.hand, his], last: v.last });
	if (v.lastDeal && pool.length === v.n) return solve(root(pool), 0, -1e9, 1e9).m;
	// play every candidate out on likely hands
	const first = careful(v, pool);
	const score = all.map((m) => (m.c === first.c && same(m.t, first.t) ? 0.05 : 0));
	const t0 = Date.now();
	let rounds = 0;
	for (; rounds < 60 && (rounds < 12 || Date.now() - t0 < 60); rounds++) {
		const his = mix(pool).slice(0, v.n);
		all.forEach((m, i) => {
			let x = step(root(his), 0, m, v.lastDeal);
			for (let who = 1; x.h[0].length || x.h[1].length; who = 1 - who) {
				if (!x.h[who].length) continue;
				const open = x.w[0].filter(isClub).length < CLUBS && x.w[1].filter(isClub).length < CLUBS;
				x = step(x, who, quick(x.h[who], x.table, open, v.lastDeal), v.lastDeal);
			}
			const cl = x.w.map((w) => w.filter(isClub).length);
			const clubs = cl[0] >= CLUBS || cl[1] >= CLUBS ? 0 : (cl[0] - cl[1]) * 0.95;
			score[i] += (diff(x) + clubs - (rankOf(m.c) === J && !v.lastDeal ? 0.7 : 0)) / 12;
		});
	}
	return all[score.indexOf(Math.max(...score))];
}
