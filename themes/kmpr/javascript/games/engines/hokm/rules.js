/**
 * «حکم» — rules and bots without any DOM, for two, three and four players.
 * Card = suit * 13 + rank (rank 0..12 = 2..A), play runs seat → seat + 1. Side = seat & 1 (two and four), or the seat itself (three).
 * One game object for all of them: newGame → gameMove / botMove, and gameView = what one seat may see. The server has the same
 * rules in inc/games-hokm.php: keep RULES, the moves and the keys of the view in sync.
 * A bot only ever receives its own cards + what was played face up (+ what it burnt itself).
 */
import { shuffle } from '../../lib/util.js';

/** burn = cards put away before the draw (two players: the hakem draws first and so 11 times, the other 10); points of a round. */
export const RULES = { burn: { hakem: 3, other: 2 }, points: { win: 1, kot: 2, kotHakem: 3 }, out3: 26 /* three players: the 2 of clubs stays in the box */ };

const suitOf = (c) => (c / 13) | 0;
const rankOf = (c) => c % 13;
const DECK = Array.from({ length: 52 }, (_, i) => i);
const team = (s) => s & 1;
export const sideOf = (n, s) => (n === 3 ? s : s & 1);

/** Cards of `hand` that may be played on `trick` ([{ s, c }]). */
function legalOf(hand, trick) {
	if (!trick.length) return hand;
	const led = suitOf(trick[0].c);
	const same = hand.filter((c) => suitOf(c) === led);
	return same.length ? same : hand;
}
/** Does card b beat a (a is currently winning)? */
const beats = (b, a, trump) => (suitOf(b) === suitOf(a) ? b > a : suitOf(b) === trump);
/** Index of the winning card in a trick. */
function winnerOf(trick, trump) {
	let w = 0;
	for (let i = 1; i < trick.length; i++) if (beats(trick[i].c, trick[w].c, trump)) w = i;
	return w;
}
/**
 * Is the round over? `won` = tricks per side. null, or { w, kot, tie, pts }.
 * Seven tricks win. Three: as soon as two players have six each, the third one wins (tie); so nobody ever has eight.
 */
export function roundResult(n, won, hakem) {
	const lead = Math.max(...won);
	const w = won.indexOf(lead);
	const end = (w, kot, tie) => ({ w, kot, tie, pts: RULES.points[!kot ? 'win' : sideOf(n, hakem) === w ? 'kot' : 'kotHakem'] });
	if (n !== 3) return lead < 7 ? null : end(w, won[1 - w] === 0, false);
	if (lead >= 7) return end(w, lead === won[0] + won[1] + won[2], false); // (more than 7: a round from before this rule)
	return won.filter((x) => x === 6).length === 2 ? end(won.indexOf(Math.min(...won)), false, true) : null;
}
/** Pick trump from the first five cards. */
function chooseTrump(five) {
	const sc = [0, 0, 0, 0];
	five.forEach((c) => (sc[suitOf(c)] += 4 + Math.max(0, rankOf(c) - 8)));
	return sc.indexOf(Math.max(...sc));
}

/* ================= AI ================= */
/** Rule-of-thumb player. memory=false → only aces are known to be masters (easy level). */
function heuristic(v, memory = true) {
	const { hand, trick, trump, played, voids, me } = v;
	const legal = legalOf(hand, trick);
	if (legal.length === 1) return legal[0];
	const mine = new Uint8Array(52);
	const len = [0, 0, 0, 0];
	for (const c of hand) ((mine[c] = 1), len[suitOf(c)]++);
	/** No higher card of the suit is still in another hand. */
	const master = (c) => {
		if (!memory) return rankOf(c) === 12;
		for (let x = c + 1; suitOf(x) === suitOf(c) && x < 52; x++) if (!played[x] && !mine[x]) return false;
		return true;
	};
	let out = 13 - len[trump]; // trumps still outside my hand
	for (let c = trump * 13; c < trump * 13 + 13; c++) if (played[c]) out--;
	if (!memory) out = 13;
	const low = (list) => list.reduce((a, c) => (rankOf(c) < rankOf(a) ? c : a));
	const high = (list) => list.reduce((a, c) => (rankOf(c) > rankOf(a) ? c : a));
	const R = (me + 1) & 3;
	const P = (me + 2) & 3;
	const L = (me + 3) & 3;

	if (!trick.length) {
		let best = legal[0];
		let bs = -1e9;
		for (const c of legal) {
			const s = suitOf(c);
			const r = rankOf(c);
			let sc;
			if (s === trump) {
				if (out <= 0) sc = 2 - r * 0.1; // nobody else has trump: keep it to ruff
				else if (master(c)) sc = len[trump] >= 4 ? 34 + r * 0.1 : 9;
				else sc = len[trump] >= 5 ? 12 - r * 0.2 : -6 - r;
			} else {
				const cut = memory && out > 0 ? (voids[R][s] && !voids[R][trump] ? 1 : 0) + (voids[L][s] && !voids[L][trump] ? 1 : 0) : 0;
				if (master(c)) sc = 40 - cut * 34 - len[s] + r * 0.1;
				else {
					sc = 10 - r * 0.9 + (len[s] === 1 && len[trump] ? 5 : 0);
					if (r >= 9 && len[s] < 4) sc -= 5; // do not walk an unprotected honour into the ace
					if (memory && out > 0 && voids[P][s] && !voids[P][trump]) sc += 16 - cut * 9; // partner can ruff
				}
			}
			if (sc > bs) ((bs = sc), (best = c));
		}
		return best;
	}

	const wi = winnerOf(trick, trump);
	const top = trick[wi].c;
	const partner = trick[wi].s === P;
	const last = trick.length === 3;
	const led = suitOf(trick[0].c);
	const win = legal.filter((c) => beats(c, top, trump));
	const discard = () => {
		let best = legal[0];
		let bs = 1e9;
		for (const c of legal) {
			const s = suitOf(c);
			let sc = rankOf(c) + (s === trump ? 30 : 0) + (master(c) ? 12 : 0);
			if (s !== trump && len[trump]) sc += len[s] * 0.6; // shorten a side suit to ruff later
			if (s !== trump && rankOf(c) < 12 && len[s] === 2 && legal.some((x) => suitOf(x) === s && rankOf(x) === 11) && !legal.includes(s * 13 + 12)) sc += rankOf(c) === 11 ? 8 : 4; // the king and its guard
			if (sc < bs) ((bs = sc), (best = c));
		}
		return best;
	};
	const next = R; // the opponent still to play after me (if any)
	if (suitOf(legal[0]) === led && legal.every((c) => suitOf(c) === led)) {
		// following suit
		if (!win.length || (partner && (last || master(top) || suitOf(top) !== led))) return low(legal);
		if (last) return low(win);
		const h = high(win);
		if (partner) return master(h) && rankOf(h) - rankOf(top) > 2 && !(memory && voids[next][led]) ? h : low(legal);
		if (master(h)) return h;
		return trick.length === 2 ? h : low(legal); // third hand high, second hand low
	}
	// void in the led suit
	const trumps = win.filter((c) => suitOf(c) === trump);
	if (!trumps.length) return discard();
	if (partner) {
		// never cut the partner when the trick is already safe
		if (last || suitOf(top) === trump || master(top) || rankOf(top) >= 10 || trick.length < 2) return discard();
		return memory && !voids[next][led] && rankOf(top) >= 7 ? discard() : low(trumps);
	}
	if (!last && memory && voids[next][led] && !voids[next][trump] && out > 0) {
		// the next opponent can over-ruff: use a master trump if it is cheap to do so
		const m = trumps.filter(master);
		if (m.length) return low(m);
	}
	return low(trumps);
}

/* ---------- three players: everyone for himself ---------- */
const worth3 = {};
/**
 * What a score is worth to me (tricks of me, the next, the one after; hk = who of us is hakem), if every further trick were
 * anybody's: my points minus half of theirs. Knows the sweep and that a tie of the two others is my point.
 */
function value3(a, b, c, hk) {
	const key = ((a * 18 + b) * 18 + c) * 3 + hk;
	if (worth3[key] !== undefined) return worth3[key];
	const r = roundResult(3, [a, b, c], hk);
	return (worth3[key] = r ? (r.w ? -r.pts / 2 : r.pts) : (value3(a + 1, b, c, hk) + value3(a, b + 1, c, hk) + value3(a, b, c + 1, hk)) / 3);
}
/** Chance of holding at least one of k unseen cards (h cards in that hand, u unseen in all). */
const has = (k, h, u) => (k <= 0 || h <= 0 ? 0 : h >= u ? 1 : 1 - Math.pow(1 - h / u, k));
/** The card with the best mix of «who gets this trick» and «what do I give away for it». Same as kmpr_hokm_bot3 in PHP. */
function tri(v) {
	const { hand, trick, trump, played, voids, me, won } = v;
	const legal = legalOf(hand, trick);
	if (legal.length === 1) return legal[0];
	const mine = new Uint8Array(52);
	for (const c of hand) mine[c] = 1;
	const left = [0, 0, 0, 0]; // unseen cards per suit
	for (let c = 0; c < 52; c++) if (!played[c] && !mine[c]) left[suitOf(c)]++;
	const u = left[0] + left[1] + left[2] + left[3];
	const above = (c) => {
		let k = 0;
		for (let x = c + 1; x < 52 && suitOf(x) === suitOf(c); x++) if (!played[x] && !mine[x]) k++;
		return k;
	};
	const A = (me + 1) % 3;
	const B = (me + 2) % 3;
	const hk = (v.hakem - me + 3) % 3;
	const [w0, w1, w2] = [won[me], won[A], won[B]];
	const V = [];
	V[me] = value3(w0 + 1, w1, w2, hk);
	V[A] = value3(w0, w1 + 1, w2, hk);
	V[B] = value3(w0, w1, w2 + 1, hk);
	const gain = Math.max(0.05, V[me] - (V[A] + V[B]) / 2); // a strong card is never thrown away for nothing
	const h = hand.length;
	/** Chance that y, still to play, beats card t (led suit L). */
	const beat = (t, y, L) => {
		const cut = voids[y][trump] ? 0 : suitOf(t) === trump ? has(above(t), h, u) : has(left[trump], h, u);
		if (L === trump) return cut;
		const none = voids[y][L] ? 1 : 1 - has(left[L], h, u);
		const follow = suitOf(t) === trump || voids[y][L] ? 0 : has(above(t), h, u);
		return Math.min(0.95, follow + none * cut);
	};
	const top = trick.length ? trick[winnerOf(trick, trump)] : null;
	let best = legal[0];
	let bs = -1e9;
	for (const c of legal) {
		const L = trick.length ? suitOf(trick[0].c) : suitOf(c);
		const mineNow = !top || beats(c, top.c, trump);
		const t = mineNow ? c : top.c;
		const holder = mineNow ? me : top.s;
		let e;
		if (trick.length === 2) e = V[holder];
		else if (trick.length === 1) {
			const p = beat(t, A, L);
			e = p * V[A] + (1 - p) * V[holder];
		} else {
			const p = beat(t, A, L);
			const q = beat(t, B, L);
			const pa = p * (1 - 0.5 * q);
			const pb = q * (1 - 0.5 * p);
			e = pa * V[A] + pb * V[B] + (1 - pa - pb) * V[holder];
		}
		const k = rankOf(c) / 12;
		const force = suitOf(c) === trump ? (mineNow ? 0.45 : 0.95) + 0.55 * k : above(c) ? k * k * 0.6 : 0.85;
		const sc = e - 0.9 * force * gain - k * 0.0005;
		if (sc > bs + 1e-9) ((bs = sc), (best = c));
	}
	return best;
}

/** Random deal of the unseen cards that fits everything seen so far (counts + shown voids). */
function sampleHands(v) {
	const n = v.n || 4;
	const inTrick = [0, 0, 0, 0];
	v.trick.forEach((x) => (inTrick[x.s] = 1));
	const base = v.hand.length; // I am to move, so everybody not in the trick yet holds as many cards
	const pool = DECK.filter((c) => !v.played[c] && !v.hand.includes(c));
	const others = Array.from({ length: n - 1 }, (_, d) => (v.me + d + 1) % n);
	for (let tries = 0; tries < 12; tries++) {
		const hands = Array.from({ length: n }, () => []);
		hands[v.me] = v.hand.slice();
		const room = [0, 0, 0, 0];
		others.forEach((s) => (room[s] = base - inTrick[s]));
		const free = tries < 11;
		const can = (s, c) => room[s] > 0 && (!free || !v.voids[s][suitOf(c)]);
		const opts = (c) => others.filter((s) => !v.voids[s][suitOf(c)]).length;
		const list = shuffle(pool).sort((a, b) => opts(a) - opts(b));
		let ok = true;
		for (const c of list) {
			let total = 0;
			for (const s of others) if (can(s, c)) total += room[s];
			if (!total) {
				ok = false;
				break;
			}
			let r = Math.random() * total;
			let to = -1;
			for (const s of others)
				if (can(s, c)) {
					to = s;
					r -= room[s];
					if (r < 0) break;
				}
			hands[to].push(c);
			room[to]--;
		}
		if (ok) return hands;
	}
	return null;
}

/** Hard level: play every candidate out on plausible deals and keep the best average. */
function search(v, samples, budget) {
	const legal = legalOf(v.hand, v.trick);
	if (legal.length === 1) return legal[0];
	// neighbours in the same suit are the same card for this trick
	const cand = legal.slice().sort((a, b) => a - b).filter((c, i, a) => {
		if (!i || suitOf(a[i - 1]) !== suitOf(c)) return true;
		for (let x = a[i - 1] + 1; x < c; x++) if (!v.played[x] || v.trick.some((t) => t.c === x)) return true;
		return false;
	});
	if (cand.length === 1) return cand[0];
	const guess = v.n === 3 ? tri(v) : heuristic(v);
	const sum = cand.map((c) => (c === guess ? 0.02 : 0));
	const t0 = performance.now();
	let n = 0;
	for (; n < samples && (n < 6 || performance.now() - t0 < budget); n++) {
		const deal = sampleHands(v);
		if (!deal) break;
		cand.forEach((c, i) => (sum[i] += playOut(v, deal, c)));
	}
	return n ? cand[sum.indexOf(Math.max(...sum))] : guess;
}
function playOut(v, deal, first) {
	const n = v.n || 4;
	const st = { hands: deal.map((h) => h.slice()), trump: v.trump, hakem: v.hakem, trick: v.trick.slice(), played: v.played.slice(), voids: v.voids.map((x) => x.slice()), won: v.won.slice() };
	const bot = n === 3 ? tri : heuristic;
	const me = sideOf(n, v.me);
	let s = v.me;
	let c = first;
	let r = null;
	for (;;) {
		put(st, s, c);
		if (st.trick.length === n) {
			s = st.trick[winnerOf(st.trick, st.trump)].s;
			st.won[sideOf(n, s)]++;
			st.trick = [];
			r = roundResult(n, st.won, st.hakem);
			if (r || !st.hands[s].length) break;
		} else s = (s + 1) % n;
		c = bot({ n, me: s, hand: st.hands[s], trump: st.trump, hakem: st.hakem, trick: st.trick, played: st.played, voids: st.voids, won: st.won });
	}
	if (!r) return 0;
	if (n === 3) return (r.w === me ? 1 : -0.5) * r.pts;
	return (r.w === me ? 1 : -1) * r.pts + (st.won[me] - st.won[1 - me]) * 0.04;
}
/** Move a card from a hand to the trick and record what everybody learns from it. */
function put(st, s, c) {
	const h = st.hands[s];
	h.splice(h.indexOf(c), 1);
	if (st.trick.length && suitOf(st.trick[0].c) !== suitOf(c)) st.voids[s][suitOf(st.trick[0].c)] = 1;
	st.trick.push({ s, c });
	st.played[c] = 1;
}
/** level: easy | medium | hard — always gets a view, never the state. */
function decide(v, level, samples = 48, budget = 28) {
	const n = v.n || 4;
	if (level === 'hard') return search(v, samples, budget);
	if (level === 'easy' && Math.random() < 0.22) {
		// a beginner's slip: a random legal card, but never a trump on the partner's trick
		const legal = legalOf(v.hand, v.trick);
		const own = n === 4 && v.trick.length && v.trick[winnerOf(v.trick, v.trump)].s === ((v.me + 2) & 3);
		const ok = own ? legal.filter((c) => suitOf(c) !== v.trump) : legal;
		return (ok.length ? ok : legal)[Math.floor(Math.random() * (ok.length || legal.length))];
	}
	return n === 3 ? tri(v) : heuristic(v, level !== 'easy');
}

/* ================= the game ================= */
/**
 * First ace = first hakem · five cards are seen, the hakem names trump.
 * Two: hakem burns 3, the other 2 · then in turn, the hakem first: lift the top card, keep it (the next one is seen and burnt)
 * or refuse it (burnt, the next one must be taken), until both hold 13. `acts` = 1 kept / 0 refused, one per turn, public.
 * Three: 51 cards, 17 each, everyone for himself. Four: 13 each, partners sit opposite.
 * State = the same shape as on the server.
 */
const deck = (n) => shuffle(n === 3 ? DECK.filter((c) => c !== RULES.out3) : DECK);
const zeros = (n) => new Array(n === 3 ? 3 : 2).fill(0);
export function newGame(n, target, prev) {
	const d = deck(n);
	const cut = d.slice(0, d.findIndex((c) => rankOf(c) === 12) + 1);
	return dealRound({ n, m: ((prev && prev.m) || 0) + 1, target, pts: zeros(n), round: 0, cut, hakem: cut.length % n, lr: null, winner: null, over: false });
}
/** A new round for the hakem in s.hakem. */
export function dealRound(s) {
	const d = deck(s.n);
	const each = s.n === 2 ? 5 : s.n === 3 ? 17 : 13;
	Object.assign(s, { round: s.round + 1, trump: -1, ph: 'trump', turn: s.hakem, won: zeros(s.n), plays: [], hands: Array.from({ length: s.n }, (_, i) => d.slice(i * each, i * each + each)) });
	// four: who keeps the won tricks of each side (see kmpr_hokm_deal on the server)
	if (s.n === 4) s.kp = { by: s.hakem & 1 ? [-1, (s.hakem + 2) % 4] : [(s.hakem + 2) % 4, -1], mv: [0, 0], ask: [null, null] };
	return s.n === 2 ? Object.assign(s, { rv: 2 /* hakem draws first */, pile: d.slice(10), burnt: [false, false], acts: [], saw: [null, null], dead: [[], []] }) : s;
}
/** Cards of the running trick as [{ s, c }]. */
export function trickOf(s) {
	const k = s.plays.length % s.n;
	return k ? s.plays.slice(-k).map((c, i) => ({ s: (s.turn - k + i + s.n) % s.n, c })) : [];
}
/** One move ({ a: trump | burn | keep | pass | play, c }); false = not allowed. Changes `s`. */
export function gameMove(s, seat, m) {
	const hand = s.hands[seat];
	const n = s.n;
	if (s.over) return false;
	if (m.a === 'burn') {
		if (s.ph !== 'burn' || s.burnt[seat] || new Set(m.c).size !== RULES.burn[seat === s.hakem ? 'hakem' : 'other'] || m.c.some((c) => !hand.includes(c))) return false;
		s.hands[seat] = hand.filter((c) => !m.c.includes(c));
		s.dead[seat].push(...m.c);
		s.burnt[seat] = true;
		if (s.burnt[1 - seat]) Object.assign(s, { ph: 'draw', turn: s.hakem });
		return true;
	}
	if (m.a === 'keep' || m.a === 'pass') {
		if (s.ph !== 'draw' || s.turn !== seat) return false;
		const p = s.acts.length * 2;
		const keep = m.a === 'keep' ? 1 : 0;
		const got = s.pile[p + 1 - keep];
		const out = s.pile[p + keep];
		hand.push(got);
		s.dead[seat].push(out);
		s.saw[seat] = [keep, got, out];
		s.acts.push(keep);
		s.turn = 1 - seat;
		if (s.acts.length === 21) Object.assign(s, { ph: 'play', turn: s.hakem, pile: [] });
		return true;
	}
	if (m.a === 'ask') {
		// against robots: the partner says yes at once, one change per hand
		const t = seat & 1;
		if (n !== 4 || !s.kp || s.ph !== 'play' || s.kp.mv[t] || !s.won[t]) return false;
		s.kp.by[t] = (s.kp.by[t] + 2) % 4;
		s.kp.mv[t] = 1;
		return true;
	}
	if (s.ph !== m.a || s.turn !== seat) return false;
	if (m.a === 'trump') {
		if (!(m.c >= 0 && m.c < 4)) return false;
		Object.assign(s, { trump: m.c, ph: n === 2 ? 'burn' : 'play', turn: n === 2 ? -1 : s.hakem });
		return true;
	}
	const trick = trickOf(s);
	if (!hand.includes(m.c) || !legalOf(hand, trick).includes(m.c)) return false;
	hand.splice(hand.indexOf(m.c), 1);
	s.plays.push(m.c);
	trick.push({ s: seat, c: m.c });
	s.turn = (seat + 1) % n;
	if (trick.length < n) return true;
	s.turn = trick[winnerOf(trick, s.trump)].s;
	s.won[sideOf(n, s.turn)]++;
	if (s.kp && s.kp.by[s.turn & 1] < 0) s.kp.by[s.turn & 1] = s.turn;
	return settleRound(s);
}
/** Ends the round when it is decided. */
export function settleRound(s) {
	const n = s.n;
	const r = roundResult(n, s.won, s.hakem);
	if (!r) return true;
	s.pts[r.w] += r.pts;
	s.lr = { round: s.round, hakem: s.hakem, trump: s.trump, plays: s.plays, won: s.won, by: s.kp ? s.kp.by : null, ...r };
	// the hakem stays while their side wins; three players: whoever wins the round is the next one; otherwise it goes to the right
	if (sideOf(n, s.hakem) !== r.w) s.hakem = n === 3 ? r.w : (s.hakem + 1) % n;
	s.cut = [];
	if (s.pts[r.w] >= s.target) Object.assign(s, { ph: 'over', turn: -1, over: true, winner: r.w });
	else dealRound(s);
	return true;
}
/** What one player may see (the same keys as kmpr_hokm_view on the server). */
export function gameView(s, seat) {
	const { n, m, target, pts, round, cut, hakem, trump, ph, turn, won, plays, lr, winner, over } = s;
	const first = n > 2 && ph === 'trump'; // only the first five are on the table
	const v = { n, m, target, pts, round, cut, hakem, trump, ph, turn, won, plays, lr, winner, over, hand: first ? s.hands[seat].slice(0, 5) : s.hands[seat], cnt: s.hands.map((h) => (first ? 5 : h.length)) };
	if (n === 2) Object.assign(v, { burnt: s.burnt, acts: s.acts, up: ph === 'draw' && turn === seat ? s.pile[s.acts.length * 2] : null, saw: s.saw[seat] });
	if (s.kp) v.kp = { by: s.kp.by, mv: s.kp.mv[seat & 1], ask: s.kp.ask[seat & 1] };
	return JSON.parse(JSON.stringify(v));
}
/** Three and four players: what a bot in `seat` knows. */
export function tableKnow(s, seat) {
	const st = { hands: s.hands.map(() => []), trick: [], played: new Array(52).fill(0), voids: [0, 1, 2, 3].map(() => [0, 0, 0, 0]) };
	if (s.n === 3) st.played[RULES.out3] = 1;
	let t = s.hakem;
	for (const c of s.plays) {
		if (st.trick.length === s.n) st.trick = [];
		st.hands[t] = [c];
		put(st, t, c);
		t = st.trick.length === s.n ? st.trick[winnerOf(st.trick, s.trump)].s : (t + 1) % s.n;
	}
	return { n: s.n, me: seat, hand: s.hands[seat].slice(), trump: s.trump, hakem: s.hakem, trick: st.trick.length === s.n ? [] : st.trick, played: st.played, voids: st.voids, won: s.won.slice() };
}

/* ---------- bots ---------- */
/** Knowledge of a bot in the play phase: gone[c] = played or burnt by itself. */
function duelKnow(s, seat) {
	const gone = new Uint8Array(52);
	const oppVoid = [0, 0, 0, 0];
	s.dead[seat].forEach((c) => (gone[c] = 1));
	let lead = s.hakem;
	for (let i = 0; i < s.plays.length; i += 2) {
		const [a, b] = [s.plays[i], s.plays[i + 1]];
		gone[a] = 1;
		if (b === undefined) break;
		gone[b] = 1;
		if (lead === seat && suitOf(a) !== suitOf(b)) oppVoid[suitOf(a)] = 1;
		if (beats(b, a, s.trump)) lead = 1 - lead;
	}
	return { hand: s.hands[seat].slice(), led: s.plays.length % 2 ? s.plays[s.plays.length - 1] : -1, trump: s.trump, gone, oppVoid, opp: s.hands[1 - seat].length, won: [s.won[seat], s.won[1 - seat]], hakem: s.hakem === seat };
}
/** Rule of thumb for two players. memory = false: only aces count as sure tricks. */
function duelHeur(k, memory = true) {
	const { hand, led, trump, gone, oppVoid } = k;
	const legal = legalOf(hand, led < 0 ? [] : [{ c: led }]);
	if (legal.length === 1) return legal[0];
	const low = (l) => l.reduce((a, c) => (rankOf(c) < rankOf(a) ? c : a));
	const len = [0, 0, 0, 0];
	for (const c of hand) len[suitOf(c)]++;
	if (led >= 0) {
		const win = legal.filter((c) => beats(c, led, trump));
		if (win.length) return low(win);
		let best = legal[0];
		let bs = 1e9;
		for (const c of legal) {
			const s = suitOf(c);
			const sc = rankOf(c) + (s === trump ? 30 : 0) + (rankOf(c) === 11 && len[s] === 2 && !hand.includes(c + 1) ? 5 : 0) + len[s] * 0.5;
			if (sc < bs) ((bs = sc), (best = c));
		}
		return best;
	}
	let out = 0;
	for (let c = trump * 13; c < trump * 13 + 13; c++) if (!gone[c] && !hand.includes(c)) out++;
	const sure = (c) => {
		if (!memory) return rankOf(c) === 12;
		for (let x = c + 1; suitOf(x) === suitOf(c) && x < 52; x++) if (!gone[x] && !hand.includes(x)) return false;
		return true;
	};
	const cuts = (s) => memory && out > 0 && oppVoid[s] && !oppVoid[trump];
	let best = legal[0];
	let bs = -1e9;
	for (const c of legal) {
		const s = suitOf(c);
		const r = rankOf(c);
		let sc;
		if (s === trump) sc = sure(c) ? (out > 0 && !oppVoid[trump] ? 30 + len[s] : 4) : len[s] > 5 ? 10 - r * 0.2 : -4 - r;
		else if (sure(c)) sc = cuts(s) ? 3 : 36 - len[s];
		else sc = 9 - r * 0.7 + (cuts(s) ? 6 : 0) + (len[s] === 1 && len[trump] ? 3 : 0) - (r >= 9 ? 4 : 0);
		if (sc > bs) ((bs = sc), (best = c));
	}
	return best;
}
/** Hard: play every candidate out against plausible hands of the other player. */
function duelSearch(k, samples = 60, budget = 30) {
	const legal = legalOf(k.hand, k.led < 0 ? [] : [{ c: k.led }]);
	if (legal.length === 1) return legal[0];
	const pool = DECK.filter((c) => !k.gone[c] && !k.hand.includes(c));
	const free = pool.filter((c) => !k.oppVoid[suitOf(c)]);
	const guess = duelHeur(k);
	const sum = legal.map((c) => (c === guess ? 0.02 : 0));
	const t0 = performance.now();
	for (let n = 0; n < samples && (n < 6 || performance.now() - t0 < budget); n++) {
		const opp = shuffle(free.length >= k.opp ? free : pool).slice(0, k.opp);
		legal.forEach((c, i) => (sum[i] += duelOut(k, opp, c)));
	}
	return legal[sum.indexOf(Math.max(...sum))];
}
function duelOut(k, opp, first) {
	const hands = [k.hand.slice(), opp.slice()];
	const gone = Uint8Array.from(k.gone);
	const voids = [k.oppVoid.slice(), [0, 0, 0, 0]]; // voids[x] = what x knows about the other
	const won = k.won.slice();
	let led = k.led;
	let s = 0;
	let c = first;
	for (;;) {
		hands[s].splice(hands[s].indexOf(c), 1);
		gone[c] = 1;
		if (led < 0) ((led = c), (s = 1 - s));
		else {
			if (suitOf(c) !== suitOf(led)) voids[1 - s][suitOf(led)] = 1;
			if (!beats(c, led, k.trump)) s = 1 - s;
			led = -1;
			if (++won[s] === 7 || !hands[s].length) break;
		}
		c = duelHeur({ hand: hands[s], led, trump: k.trump, gone, oppVoid: voids[s] });
	}
	const w = won[0] > won[1] ? 0 : 1;
	const pts = won[1 - w] ? RULES.points.win : (w === 0) === k.hakem ? RULES.points.kot : RULES.points.kotHakem;
	return (w ? -1 : 1) * pts + (won[0] - won[1]) * 0.04;
}
/** Worth of a card while the hand is being collected. */
const worth = (c, trump) => (suitOf(c) === trump ? 9 + rankOf(c) * 0.6 : ([3, 4.5, 6.5, 9][rankOf(c) - 9] ?? rankOf(c) * 0.2));
/** Next move of the bot in `seat`, or null when it has nothing to do. */
export function botMove(s, seat, level) {
	if (s.over) return null;
	if (s.n > 2) {
		if (s.turn !== seat) return null;
		return s.ph === 'trump' ? { a: 'trump', c: chooseTrump(s.hands[seat].slice(0, 5)) } : { a: 'play', c: decide(tableKnow(s, seat), level) };
	}
	const slip = level === 'easy' ? (Math.random() - 0.5) * 9 : 0;
	if (s.ph === 'trump') return s.turn === seat ? { a: 'trump', c: chooseTrump(s.hands[seat]) } : null;
	if (s.ph === 'burn') {
		if (s.burnt[seat]) return null;
		const list = s.hands[seat].slice().sort((a, b) => worth(a, s.trump) - worth(b, s.trump));
		return { a: 'burn', c: list.slice(0, RULES.burn[seat === s.hakem ? 'hakem' : 'other']) };
	}
	if (s.ph === 'draw') {
		if (s.turn !== seat) return null;
		return { a: worth(s.pile[s.acts.length * 2], s.trump) + slip > 4.9 ? 'keep' : 'pass' };
	}
	if (s.turn !== seat) return null;
	const k = duelKnow(s, seat);
	if (level === 'hard') return { a: 'play', c: duelSearch(k) };
	if (level === 'easy' && Math.random() < 0.22) {
		const l = legalOf(k.hand, k.led < 0 ? [] : [{ c: k.led }]);
		return { a: 'play', c: l[Math.floor(Math.random() * l.length)] };
	}
	return { a: 'play', c: duelHeur(k, level !== 'easy') };
}

export { suitOf, rankOf, legalOf, beats, winnerOf, chooseTrump, heuristic, tri, duelHeur, duelKnow, worth, sampleHands, decide };
