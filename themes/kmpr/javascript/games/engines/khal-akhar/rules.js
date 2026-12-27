/**
 * «خال آخر» — the rules, pure: no DOM, no timers, no clock.
 * MIRROR of inc/games-khal-akhar.php: a change here is a change there;
 * tools/game-qc/new-games/khal-akhar.test.js --rules plays thousands of turns of the PHP side again with this file.
 *
 * Card = suit * 13 + rank · suits 0 پیک, 1 دل, 2 گشنیز, 3 خشت (odd = red) · ranks 0–8 = 2–10, 9 سرباز, 10 بی‌بی, 11 شاه, 12 آس (highest).
 * A turn has four stages, one guess and one card each; the guess `g` is 0/1, in the last stage the suit:
 *   0 قرمز (0) / مشکی (1) · 1 کمتر (0) / بیشتر (1) than the first card · 2 داخل (0) / بیرون (1) of the first two · 3 which suit.
 * A rank equal to the first card (stage 1) or to one of the two borders (stage 2) is neither right nor wrong: laid aside, one more card.
 * Four right = one point. The first wrong guess, or the point, ends the turn.
 *
 * State: seats (in the order of play), turn, st (stage), hand (cards of this turn), side (laid aside in this turn), pts / hit / tn
 * [chair] = points / right guesses / finished turns, aim + val, stop (somebody ended an open match: this round is the last),
 * n (events so far), log (the last events: [chair, stage, guess, card, result, by whom]), sh (n at the last shuffle), deck, over, win (chairs).
 */
export const RED = 0;
export const LOW = 14; // a turn takes at most 13 cards: with fewer than this the pack is shuffled anew before it
export const LOG = 40;
export const AIM = { pts: 0, time: 1, free: 2 };
export const CHOICES = { pts: [1, 2, 3, 5], min: [3, 5, 8, 10] };
export const EQUAL = 2;

export const suitOf = (c) => (c / 13) | 0;
export const rankOf = (c) => c % 13;
export const isRed = (c) => suitOf(c) % 2 === 1;

export function shuffled(rnd = Math.random) {
	const a = Array.from({ length: 52 }, (_, i) => i);
	for (let i = 51; i > 0; i--) {
		const j = Math.floor(rnd() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

export function newMatch({ seats, aim, val, deck, m = 1 }) {
	return { m, aim, val, seats: seats.slice(), turn: seats[0], st: 0, hand: [], side: [], pts: [0, 0, 0, 0], hit: [0, 0, 0, 0], tn: [0, 0, 0, 0], stop: false, over: false, win: [], n: 0, log: [], sh: 0, deck: deck.slice() };
}

/** 1 = right, 0 = wrong, 2 = equal: another card. */
export function verdict(st, g, hand, c) {
	if (st === 0) return isRed(c) === (g === RED) ? 1 : 0;
	if (st === 3) return suitOf(c) === g ? 1 : 0;
	const r = rankOf(c);
	const a = rankOf(hand[0]);
	if (st === 1) return r === a ? EQUAL : r > a === (g === 1) ? 1 : 0;
	const b = rankOf(hand[1]);
	if (r === a || r === b) return EQUAL;
	const inside = r > Math.min(a, b) && r < Math.max(a, b);
	return inside === (g === 0) ? 1 : 0;
}

/** Most points, then most right guesses; still equal = they share it. */
export function winners(s) {
	const best = (list, v) => list.filter((x) => v[x] === Math.max(...list.map((y) => v[y])));
	return best(best(s.seats, s.pts), s.hit).sort((a, b) => a - b);
}

/**
 * One guess of the chair whose turn it is; the card comes from the end of the pack.
 * late: the time of the match is up (a time match ends with this round) · pack(): a new pack · by: 0 the player, 1 the house for them, 2 a robot
 */
export function guess(s, g, { late = false, pack = shuffled, by = 0 } = {}) {
	const who = s.turn;
	const c = s.deck.pop();
	const r = verdict(s.st, g, s.hand, c);
	s.log = s.log.concat([[who, s.st, g, c, r, by]]).slice(-LOG);
	s.n++;
	if (r === EQUAL) {
		s.side.push(c);
		return s;
	}
	s.hand.push(c);
	if (r) {
		s.hit[who]++;
		if (++s.st < 4) return s;
		s.pts[who]++;
	}
	// the turn is over
	s.tn[who]++;
	s.st = 0;
	s.hand = [];
	s.side = [];
	const i = s.seats.indexOf(who) + 1;
	if (i === s.seats.length && (s.aim === AIM.pts ? Math.max(...s.pts) >= s.val : s.aim === AIM.time ? late : s.stop)) return finish(s);
	s.turn = s.seats[i % s.seats.length];
	if (s.deck.length < LOW) {
		s.deck = pack();
		s.sh = s.n;
	}
	return s;
}

export function finish(s) {
	s.over = true;
	s.win = winners(s);
	return s;
}

/** Nobody has guessed yet in this round. */
export const fresh = (s) => s.turn === s.seats[0] && !s.st && !s.hand.length && !s.side.length;

/** Somebody ends an open match: at once between two rounds, otherwise after this round. False = nothing to end yet. */
export function stop(s) {
	if (s.over || s.aim !== AIM.free || !s.tn[s.seats[0]]) return false;
	s.stop = true;
	if (fresh(s)) finish(s);
	return true;
}

/** What a sensible player says from the open cards alone (empty chairs, lost time). `rnd` breaks even chances. */
export function sensible(s, rnd = Math.random) {
	const coin = () => (rnd() < 0.5 ? 0 : 1);
	if (s.st === 0) return coin();
	if (s.st === 3) return Math.min(3, Math.floor(rnd() * 4));
	const a = rankOf(s.hand[0]);
	if (s.st === 1) return a === 6 ? coin() : a < 6 ? 1 : 0;
	const inside = Math.abs(a - rankOf(s.hand[1])) - 1;
	return inside * 2 === 11 ? coin() : inside > 11 - inside ? 0 : 1;
}
