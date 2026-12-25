/**
 * «پاسور» (چهاربرگ) for 2, 3 or 4 — the rules, pure: no DOM, no timers.
 * MIRROR of inc/games-pasur.php: same constants, same order of the capture sets, same state. A change here is a change
 * there; tools/game-qc/new-games/pasur.test.js --rules plays hundreds of games of the PHP side again with this file.
 *
 * Card = suit * 13 + rank · suits 0 پیک, 1 دل, 2 خاج, 3 خشت · ranks 0–8 = 2–10, 9 سرباز, 10 بی‌بی, 11 شاه, 12 آس.
 * Seats 0..np-1, the turn goes to seat + 1. Side = who has one pile and one score: the seat, or in fours the team (seat & 1).
 * State: np, help, len, m (match no. in the room), hand, first / dealer / turn / last (seats), deal, pile, hands[seat], table,
 *        won / sur / full / pts [side], n (moves so far), ev (last move), log (the last moves), res (last finished hand), winner (side), over, series [side].
 * sur = surs that count now (a sur first cancels one of a rival) · full = 50 or more points at the start of this hand of the
 * long match: surs of that side neither count nor cancel · help 1: a card that can take must take · 0: it may be laid down.
 */
export const MAKE = 11; // a number card and what it takes make eleven
export const CARDS = 4; // cards per player in a deal, and on the table at the start
export const DEALS = { 2: 6, 3: 4, 4: 3 }; // by number of players
export const FULL = 62; // the long match
export const LOG = 12; // moves a view tells again: the others may have played several since the last look
export const LIMIT = 50; // from here on no more surs, in the long match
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
/** The side of a seat, and how many sides there are. */
export const sideOf = (np, seat) => (np === 4 ? seat & 1 : seat);
export const sidesOf = (np) => (np === 3 ? 3 : 2);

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
const each = (n, v) => Array.from({ length: n }, () => (Array.isArray(v) ? [] : v));

/**
 * Put a fresh deck on the table: the first four cards lie open. A jack goes under the pile, and so does a second king or
 * queen: only a card from a hand takes, so two kings of the opening would lie side by side as if somebody forgot to take.
 */
export function dealHand(s, deck) {
	const pile = deck.slice();
	const table = [];
	const back = [];
	while (table.length < CARDS) {
		const c = pile.shift();
		const r = rankOf(c);
		(r === J || ((r === Q || r === K) && table.some((x) => rankOf(x) === r)) ? back : table).push(c);
	}
	pile.push(...back);
	const n = sidesOf(s.np);
	s.table = table;
	s.pile = pile;
	s.won = each(n, []);
	s.sur = each(n, 0);
	s.full = s.pts.map((p) => s.len === FULL && p >= LIMIT);
	s.last = -1;
	s.deal = 0;
	s.turn = (s.dealer + 1) % s.np;
	return dealCards(s);
}
function dealCards(s) {
	s.hands = each(s.np, []);
	for (let i = 1; i <= s.np; i++) s.hands[(s.dealer + i) % s.np] = s.pile.splice(0, CARDS);
	s.deal++;
	return s;
}
/** opt: { np: 2|3|4, len: 1 (one hand) | 62, help: 1|0 }. prev = the state of the match before (rematch). */
export function newMatch(opt, first, deck, prev = null) {
	const o = typeof opt === 'object' && opt ? opt : { len: opt };
	const np = [3, 4].includes(Number(o.np)) ? Number(o.np) : 2;
	const d = prev ? (prev.first + 1) % np : first;
	const n = sidesOf(np);
	return dealHand({ np, help: o.help === undefined || Number(o.help) ? 1 : 0, len: Number(o.len) === FULL ? FULL : 1, m: prev ? prev.m + 1 : 1, hand: 1, first: d, dealer: d, turn: 0, deal: 0, pile: [], hands: each(np, []), table: [], won: each(n, []), sur: each(n, 0), full: each(n, false), last: -1, pts: each(n, 0), n: 0, ev: null, log: [], res: null, winner: null, over: false, series: prev ? prev.series.slice() : [0, 0, 0].slice(0, np === 4 ? 2 : 3) }, deck);
}

/** Who gets the points of the clubs (`n` = clubs by side), or -1. Three players without seven: two equal → the third one. */
export function clubsTo(n) {
	const seven = n.findIndex((x) => x >= CLUBS);
	if (seven >= 0 || n.length < 3) return seven;
	const [a, b, c] = n;
	if (a === b && b === c) return -1;
	if (a === b) return 2;
	if (a === c) return 1;
	if (b === c) return 0;
	return n.indexOf(Math.max(a, b, c));
}
/** [clubs, 2♣, 10♦, aces, jacks, surs, points] of one side; `clubs7` = it gets the points of the clubs. */
export function countUp(won, sur, clubs7 = null) {
	const clubs = won.filter((c) => suitOf(c) === CLUB).length;
	const c2 = won.includes(C2) ? 1 : 0;
	const d10 = won.includes(D10) ? 1 : 0;
	const ace = won.filter((c) => rankOf(c) === A).length;
	const jack = won.filter((c) => rankOf(c) === J).length;
	return [clubs, c2, d10, ace, jack, sur, ((clubs7 === null ? clubs >= CLUBS : clubs7) ? PTS.clubs : 0) + c2 * PTS.c2 + d10 * PTS.d10 + ace * PTS.ace + jack * PTS.jack + sur * PTS.sur];
}

/** Which rival side loses a sur when `seat` makes one: the most surs, equal → the next in turn. -1 = nobody has one. */
export function cancels(np, seat, sur) {
	const me = sideOf(np, seat);
	let x = -1;
	for (let i = 1; i < np; i++) {
		const k = sideOf(np, (seat + i) % np);
		if (k !== me && sur[k] > (x < 0 ? 0 : sur[x])) x = k;
	}
	return x;
}

/**
 * Play card `c` of `seat`, taking the table cards `t`. Changes `s`. Returns '' or the reason it is refused
 * (over, turn, card, take = with help, sum = without help: a set that this card cannot take).
 * newDeck() gives the deck of the next hand when this move ends one.
 */
export function play(s, seat, c, t, newDeck) {
	if (s.over) return 'over';
	if (s.turn !== seat) return 'turn';
	if (!s.hands[seat].includes(c)) return 'card';
	const opts = optionsOf(c, s.table);
	const take = t.length ? opts.find((o) => same(o, t)) : opts.length && s.help ? null : [];
	if (!take) return s.help ? 'take' : 'sum';
	const side = sideOf(s.np, seat);
	s.hands[seat] = s.hands[seat].filter((x) => x !== c);
	let sur = false;
	let x = null;
	if (take.length) {
		s.table = s.table.filter((y) => !take.includes(y));
		s.won[side].push(c, ...take);
		s.last = seat;
		sur = !s.table.length && rankOf(c) !== J && s.deal < DEALS[s.np] && !s.full[side];
		if (sur) {
			const r = cancels(s.np, seat, s.sur);
			if (r < 0) s.sur[side]++;
			else s.sur[(x = r)]--;
		}
	} else s.table.push(c);
	s.n++;
	s.ev = { n: s.n, h: s.hand, d: s.deal, s: seat, c, t: take, sur, x };
	s.log = s.log.concat(s.ev).slice(-LOG);
	s.turn = (seat + 1) % s.np;
	if (s.hands.some((h) => h.length)) return '';
	if (s.pile.length) {
		dealCards(s);
		return '';
	}
	endHand(s, newDeck);
	return '';
}
function endHand(s, newDeck) {
	const left = s.table;
	if (s.last >= 0) s.won[sideOf(s.np, s.last)].push(...left);
	const cl = clubsTo(s.won.map((w) => w.filter((c) => suitOf(c) === CLUB).length));
	const r = s.won.map((w, x) => countUp(w, s.sur[x], x === cl));
	s.pts = s.pts.map((p, x) => p + r[x][6]);
	s.res = { h: s.hand, ev: s.ev, left, to: s.last, r, cl, won: s.won.map((w) => w.slice()), pts: s.pts.slice() };
	s.table = [];
	const top = Math.max(...s.pts);
	if (s.pts.filter((p) => p === top).length === 1 && (s.len !== FULL || top >= FULL)) {
		s.over = true;
		s.winner = s.pts.indexOf(top);
		s.series[s.winner]++;
		return;
	}
	s.hand++;
	s.dealer = (s.dealer + 1) % s.np;
	dealHand(s, newDeck());
}

/** What one seat may know: never another hand, the pile or its order, or the cards of a pile while the hand runs. */
export function viewOf(s, seat) {
	const clubs = (w) => w.filter((c) => suitOf(c) === CLUB).length;
	return {
		np: s.np, seat, side: sideOf(s.np, seat), help: s.help, len: s.len, m: s.m, hand: s.hand, dealer: s.dealer, turn: s.turn, deal: s.deal, deals: DEALS[s.np], pile: s.pile.length,
		me: s.hands[seat].slice(), cnt: s.hands.map((h) => h.length), table: s.table.slice(),
		got: s.won.map((w) => w.length), clubs: s.won.map(clubs), sur: s.sur.slice(), pts: s.pts.slice(), full: s.full.slice(), last: s.last,
		n: s.n, ev: s.ev, log: s.log.slice(), res: s.res, winner: s.winner, over: s.over, forfeit: s.forfeit ?? null, series: s.series.slice(),
	};
}

/* ================= the robot =================
 * It gets what somebody on that chair has seen: the own cards, the table, the captured cards (they went over the table in the
 * open), how many cards the others hold. Never another hand or the pile. */
export const botView = (s, seat) => ({ np: s.np, seat, help: s.help, len: s.len, hand: s.hands[seat].slice(), table: s.table.slice(), won: s.won.map((w) => w.slice()), cnt: s.hands.map((h) => h.length), deal: s.deal, sur: s.sur.slice(), full: s.full.slice(), last: s.last, pts: s.pts.slice() });

/* flat tables: the robot plays thousands of cards in its head */
const N52 = Array.from({ length: 52 }, (_, c) => c);
const VAL = N52.map(valueOf);
const RANK = N52.map(rankOf);
const FIX = N52.map((c) => (c === C2 ? PTS.c2 : c === D10 ? PTS.d10 : RANK[c] === A ? PTS.ace : RANK[c] === J ? PTS.jack : 0));
const isClub = (c) => suitOf(c) === CLUB;
/** Rough points of a card. `cw` = what a club is worth now: nothing once the seven are taken. */
const worth = (c, cw) => FIX[c] + (isClub(c) ? cw : 0) + 0.04;
const clubsOf = (won) => won.map((w) => w.filter(isClub).length);
const clubWorth = (np, clubs) => (clubs.some((n) => n >= CLUBS) ? 0 : np === 3 ? 0.75 : 0.95);
/** A sur of `side` now: nothing at 50 points or in the last deal; among three a cancelled sur hurts only one rival. */
const surWorth = (np, side, sur, full, lastDeal) => (lastDeal || full[side] ? 0 : np === 3 && sur.some((n, x) => x !== side && n > 0) ? 3 : PTS.sur);

const movesOf = (hand, table) => hand.flatMap((c) => {
	const o = optionsOf(c, table);
	return o.length ? o.map((t) => ({ c, t })) : [{ c, t: [] }];
});
const after = (table, m) => (m.t.length ? table.filter((x) => !m.t.includes(x)) : table.concat(m.c));

/** The best that card `c` can take: its worth (0 = takes nothing); the cards are in `pick` afterwards. */
let pick = [];
const path = [];
let top = 0;
function best(c, table, cw, sw) {
	const r = RANK[c];
	const own = worth(c, cw);
	pick = [];
	if (r === J) {
		let g = own;
		for (const x of table) if (RANK[x] !== Q && RANK[x] !== K) (pick.push(x), (g += worth(x, cw)));
		return pick.length ? g : 0;
	}
	top = 0;
	if (r === Q || r === K) {
		for (const x of table) {
			if (RANK[x] !== r) continue;
			const g = own + worth(x, cw) + (table.length === 1 ? sw : 0);
			if (g > top) ((top = g), (pick = [x]));
		}
		return top;
	}
	path.length = 0;
	walk(table, 0, MAKE - VAL[c], own, cw, sw);
	return top;
}
function walk(table, i, left, g, cw, sw) {
	if (!left) {
		if (path.length === table.length) g += sw;
		if (g > top) ((top = g), (pick = path.slice()));
		return;
	}
	for (let k = i; k < table.length; k++) {
		const v = VAL[table[k]];
		if (!v || v > left) continue;
		path.push(table[k]);
		walk(table, k + 1, left - v, g + worth(table[k], cw), cw, sw);
		path.pop();
	}
}

/** What somebody with n cards can expect to take from `table`, each of `pool` in that hand with the same chance. */
function threat(table, pool, n, cw, sw) {
	if (!pool.length || !n || !table.length) return 0;
	const g = pool.map((c) => best(c, table, cw, sw)).sort((a, b) => b - a);
	let none = 1;
	let e = 0;
	for (let i = 0; i < g.length && g[i] > 0 && none > 0.01; i++) {
		const p = Math.min(1, n / (g.length - i));
		e += none * p * g[i];
		none *= 1 - p;
	}
	return e;
}
/** How much the chances of the next ones count: two and four players → the next rival; three → both; four → the partner's are good. */
export const NEXT = { 2: [0.8], 3: [0.55, 0.25], 4: [0.8, -0.15] };
/** Looks one move ahead. MIRROR: kmpr_ps_bot() in PHP takes the same card (with noise = 0). */
export function careful(v, pool, k = 1, noise = 0) {
	const cw = clubWorth(v.np, clubsOf(v.won));
	const lastDeal = v.deal >= DEALS[v.np];
	const sw = v.cnt.map((_, i) => surWorth(v.np, sideOf(v.np, i), v.sur, v.full, lastDeal));
	let out = null;
	let bs = -1e9;
	for (const m of movesOf(v.hand, v.table)) {
		const left = after(v.table, m);
		let sc = 0;
		if (m.t.length) {
			sc = worth(m.c, cw);
			for (const x of m.t) sc += worth(x, cw);
			if (!left.length && RANK[m.c] !== J) sc += sw[v.seat];
		}
		NEXT[v.np].forEach((w, i) => {
			const seat = (v.seat + 1 + i) % v.np;
			sc -= w * k * threat(left, pool, v.cnt[seat], cw, sw[seat]);
		});
		if (RANK[m.c] === J) sc -= m.t.length ? (lastDeal ? 0 : 0.9) : 1.5; // a jack is worth keeping for a full table
		if (noise) sc += Math.random() * noise;
		if (sc > bs) ((bs = sc), (out = m));
	}
	return out;
}

/* ----- two players, last deal: every card left is in the other hand, so it can be read to the end ----- */
const diff = (w, sur) => countUp(w[0], sur[0])[6] - countUp(w[1], sur[1])[6];
function solve(x, who, a, b) {
	if (!x.h[0].length && !x.h[1].length) return { v: diff(x.last < 0 ? x.w : x.w.map((l, i) => (i === x.last ? l.concat(x.table) : l)), x.sur) };
	let out = null;
	for (const m of movesOf(x.h[who], x.table)) {
		const h = x.h.slice();
		h[who] = h[who].filter((c) => c !== m.c);
		const w = x.w.slice();
		if (m.t.length) w[who] = w[who].concat(m.c, m.t);
		const { v } = solve({ table: after(x.table, m), w, sur: x.sur, h, last: m.t.length ? who : x.last }, 1 - who, a, b);
		if (!out || (who ? v < out.v : v > out.v)) out = { v, m };
		if (who) b = Math.min(b, v);
		else a = Math.max(a, v);
		if (a >= b) break;
	}
	return out;
}

/* ----- hard: every candidate is played out to the end of the deal on likely hands ----- */
/** One quick card in the head: `c` and the cards it takes in `pick`. */
function quick(hand, table, cw, sw, danger) {
	let pip = 0;
	for (const x of table) pip = VAL[x] ? pip + VAL[x] : 99;
	let bc = -1;
	let bt = null;
	let bs = -1e9;
	for (const c of hand) {
		const g = best(c, table, cw, sw);
		const v = VAL[c];
		const jack = RANK[c] === J;
		let sc = g - (jack ? 0.6 : 0);
		if (g) {
			if (danger && v && pick.length < table.length && pip - (MAKE - v) < MAKE) sc -= danger;
		} else {
			sc -= worth(c, cw) * 0.5;
			if (danger && v && pip + v < MAKE) sc -= danger;
		}
		if (sc > bs) ((bs = sc), (bc = c), (bt = pick));
	}
	pick = bt;
	return bc;
}
/** Points of the others against mine: among three the one who leads counts more. */
const against = (p, me, pts) => {
	if (p.length < 3) return p[me] - p[1 - me];
	const o = [0, 1, 2].filter((x) => x !== me);
	const lead = p[o[0]] + pts[o[0]] >= p[o[1]] + pts[o[1]] ? 0 : 1;
	return p[me] - 0.65 * p[o[lead]] - 0.35 * p[o[1 - lead]];
};
function playOut(v, m, hands, base, lastDeal) {
	const { np } = v;
	const p = base.p.slice();
	const clubs = base.clubs.slice();
	const sur = v.sur.slice();
	const h = hands.map((x) => x.slice());
	let table = v.table.slice();
	let last = v.last;
	let who = v.seat;
	let left = v.cnt.reduce((a, b) => a + b, 0);
	let c = m.c;
	let t = m.t;
	for (;;) {
		const side = sideOf(np, who);
		const hw = h[who];
		hw.splice(hw.indexOf(c), 1);
		if (t.length) {
			p[side] += FIX[c];
			if (isClub(c)) clubs[side]++;
			for (const x of t) {
				p[side] += FIX[x];
				if (isClub(x)) clubs[side]++;
			}
			last = who;
			table = t.length === table.length ? [] : table.filter((x) => !t.includes(x));
			if (!table.length && !lastDeal && RANK[c] !== J && !v.full[side]) {
				const r = cancels(np, who, sur);
				if (r < 0) sur[side]++;
				else sur[r]--;
			}
		} else table.push(c);
		if (!--left) break;
		do who = (who + 1) % np;
		while (!h[who].length);
		const cw = clubWorth(np, clubs);
		const next = sideOf(np, (who + 1) % np);
		c = quick(h[who], table, cw, surWorth(np, sideOf(np, who), sur, v.full, lastDeal), lastDeal || v.full[next] ? 0 : 1.4);
		t = pick;
	}
	if (lastDeal && last >= 0) {
		const side = sideOf(np, last);
		for (const x of table) {
			p[side] += FIX[x];
			if (isClub(x)) clubs[side]++;
		}
	}
	const cl = lastDeal ? clubsTo(clubs) : clubs.findIndex((n) => n >= CLUBS);
	const cw = np === 3 ? 0.55 : 0.95;
	for (let x = 0; x < p.length; x++) p[x] += sur[x] * PTS.sur + (cl >= 0 ? (x === cl ? PTS.clubs : 0) : lastDeal ? 0 : clubs[x] * cw);
	return against(p, sideOf(np, v.seat), v.pts);
}
const mix = (a) => {
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
};
const MS = 45; // time to think …
const LEAST = 10; // … but at least so many deals
function deep(v, pool, all) {
	const lastDeal = v.deal >= DEALS[v.np];
	const first = careful(v, pool);
	const score = all.map((m) => (m.c === first.c && same(m.t, first.t) ? 0.3 : 0) - (RANK[m.c] === J && !lastDeal ? 0.7 : 0));
	const total = score.map(() => 0);
	const base = { p: v.won.map((w) => w.reduce((a, c) => a + FIX[c], 0)), clubs: clubsOf(v.won) };
	const deck = pool.slice();
	const t0 = Date.now();
	let n = 0;
	for (; n < 120 && (n < LEAST || Date.now() - t0 < MS); n++) {
		mix(deck);
		let i = 0;
		const hands = v.cnt.map((k, seat) => (seat === v.seat ? v.hand : deck.slice(i, (i += k))));
		all.forEach((m, x) => (total[x] += playOut(v, m, hands, base, lastDeal)));
	}
	let at = 0;
	total.forEach((x, i) => {
		score[i] += x / n;
		if (score[i] > score[at]) at = i;
	});
	return all[at];
}
/** The view of the two-player robot as it was before there were more chairs. */
const wide = (v) => (v.np ? v : { np: 2, seat: 0, help: 1, len: 1, hand: v.hand, table: v.table, won: [v.mine, v.his], cnt: [v.hand.length, v.n], deal: v.lastDeal ? DEALS[2] : 1, sur: v.sur, full: [false, false], last: v.last, pts: [0, 0] });
/** level: easy | medium | hard → { c, t } */
export function decide(view, level) {
	const v = wide(view);
	const all = movesOf(v.hand, v.table);
	if (level === 'easy' && !v.help && Math.random() < 0.25) {
		// nobody shows it what a card can take: now and then it overlooks something (never with a jack)
		const c = v.hand[Math.floor(Math.random() * v.hand.length)];
		if (RANK[c] !== J) return { c, t: [] };
	}
	if (all.length === 1) return all[0];
	const won = v.won.flat();
	const seen = new Set([...v.hand, ...v.table, ...won]);
	const pool = N52.filter((c) => !seen.has(c));
	if (level === 'easy') {
		if (Math.random() < 0.45) return all[Math.floor(Math.random() * all.length)];
		const lastDeal = v.deal >= DEALS[v.np];
		const sw = surWorth(v.np, sideOf(v.np, v.seat), v.sur, v.full, lastDeal);
		const gain = (m) => (m.t.length ? m.t.reduce((a, c) => a + worth(c, 0.95), worth(m.c, 0.95)) + (m.t.length === v.table.length && RANK[m.c] !== J ? sw : 0) : 0) + Math.random() * 0.5;
		return all.map((m) => [gain(m), m]).reduce((a, b) => (b[0] > a[0] ? b : a))[1];
	}
	// medium does not remember which cards are gone
	if (level !== 'hard') return careful(v, pool.concat(won), 0.75, 0.02);
	if (v.np === 2 && v.deal >= DEALS[2] && pool.length === v.cnt[1 - v.seat]) {
		const o = (a) => (v.seat ? [a[1], a[0]] : a);
		return solve({ table: v.table, w: o(v.won), sur: o(v.sur), h: [v.hand, pool], last: v.last < 0 ? -1 : v.last === v.seat ? 0 : 1 }, 0, -1e9, 1e9).m;
	}
	return deep(v, pool, all);
}
