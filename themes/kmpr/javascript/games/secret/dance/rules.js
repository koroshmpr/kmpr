/**
 * Rules of «هم‌پای بیبو», pure (no page, no sound; tools/game-qc/new-games/gapo-dance-game.test.js runs them in Node).
 * A phrase is eight beats with four steps, then four beats of break. A step: he shows it on one beat (his body), and does it on the next.
 * Moves: L R U D, T = turn, H = hold (two steps long). m is what HE does; what the box has to do is want(phrase, step).
 */
export const PHRASE = 8, BREAK = 4, SLOTS = 4;
export const MOVES = ['L', 'R', 'U', 'D', 'T', 'H'];
const AGAINST = { L: 'R', R: 'L', U: 'D', D: 'U', T: 'T', H: 'H' };
export const against = (m) => AGAINST[m];
/** Where somebody stands after a move: -1, 0 or 1 steps from home. */
export const goes = (at, m) => Math.max(-1, Math.min(1, at + (m === 'L' ? -1 : m === 'R' ? 1 : 0)));

/** Beats around a step in which an answer counts, and how close is «in time». */
export const EARLY = 0.72, LATE = 0.48, SHARP = 0.24;
export const LIMIT = 3;
/** One star for finishing, one for few mistakes, one for good time. */
export const stars = ({ mistakes, good, asked }) => 1 + (mistakes <= LIMIT ? 1 : 0) + (asked && good / asked >= 0.6 ? 1 : 0);

/** Four steps from a pool; must: a move that has to be in it. Nobody leaves the floor, nothing comes three times in a row. */
export function steps(pool, r, must = '') {
	for (let go = 0; ; go++) {
		const out = [];
		let at = 0, slot = 0;
		while (slot < SLOTS) {
			const ok = [...pool].filter((m) => (m !== 'L' || at > -1) && (m !== 'R' || at < 1) && (m !== 'H' || (slot < SLOTS - 1 && !out.some((s) => s.m === 'H'))) && !(out.length > 1 && out[out.length - 1].m === m && out[out.length - 2].m === m) && !(m === 'T' && out.length && out[out.length - 1].m === 'T'));
			const m = ok[Math.floor(r() * ok.length)], from = at;
			at = goes(at, m);
			out.push({ m, b: slot * 2 + 1, from, to: at, len: m === 'H' ? 2 : 0 });
			slot += m === 'H' ? 2 : 1;
		}
		if ((!must || out.some((s) => s.m === must)) && new Set(out.map((s) => s.m)).size > 1) return out;
		if (go > 200) return out;
	}
}
export const want = (P, s) => (P.mode === 'flip' ? AGAINST[s.m] : s.m);

/** What he makes of the four steps the player showed him: all of it, except one that he remembers a little differently. */
export function copied(moves, r) {
	const list = moves.slice(0, SLOTS);
	for (;;) {
		const k = 1 + Math.floor(r() * (SLOTS - 1)), other = ['L', 'R', 'U', 'D'].filter((m) => m !== list[k]);
		let at = 0;
		const out = list.map((m, i) => { const from = at; if (i === k) m = other[Math.floor(r() * other.length)]; if ((m === 'L' && at === -1) || (m === 'R' && at === 1)) m = AGAINST[m]; at = goes(at, m); return { m, b: i * 2 + 1, from, to: at, len: 0, odd: m !== list[i] }; });
		if (out.some((s) => s.odd)) return out; // the edge of the floor may have turned his slip back into the right step
	}
}

const same = (pool, must) => ({ mode: 'same', pool, must }), flip = (pool, must) => ({ mode: 'flip', pool, must }), lead = { mode: 'lead' }, copy = { mode: 'copy' }, recall = (...lost) => ({ mode: 'recall', lost });
const dark = (p) => ({ ...p, dark: true });
/** show: what is danced once without a clock before the music starts, the first time · solo: his own dances in the breaks */
export const PRACTICE = [
	{ title: 'با من بیا', rule: 'هر طرف رفت، جعبه را همان طرف ببر.', bpm: 96, style: 'disco', show: ['L', 'R', 'U'], solo: ['step', 'shoulders', 'kick'], plan: [same('LR'), same('LR'), same('LRU', 'U'), same('LRU', 'U'), same('LRD', 'D'), same('LRUD', 'D'), same('LRUD', 'U'), same('LRUD')] },
	{ title: 'برعکس', rule: 'این بار برعکس او: چپ رفت، تو راست برو.', bpm: 98, style: 'disco', mode: 'flip', show: ['L', 'R', 'U'], solo: ['wave', 'roll', 'robot'], plan: [flip('LR'), flip('LR'), flip('LRU', 'U'), flip('LRUD', 'D'), flip('LRUD', 'U'), same('LRUD'), flip('LRUD'), flip('LRUD', 'D')] },
	{ title: 'بچرخ، بایست', rule: 'چرخید، یک ضربه بزن. ایستاد، انگشتت را نگه دار تا خودش ول کند.', bpm: 96, style: 'slow', show: ['T', 'H'], solo: ['spin', 'disco', 'flip'], plan: [same('LRT', 'T'), same('LRUT', 'T'), same('LRH', 'H'), same('LRUH', 'H'), same('LRTH', 'H'), flip('LRUT', 'T'), same('LRUDH', 'H'), same('LRUDTH', 'H')] },
	{ title: 'تو یاد بده', rule: 'چهار قدم با تو، هر چه دلت می‌خواهد. بعد او تکرارش می‌کند.', bpm: 100, style: 'persian', show: [], solo: ['bandari', 'karam', 'gher'], plan: [same('LRUD'), lead, copy, lead, copy, lead, copy, lead, copy] },
	{ title: 'یادش رفت', rule: 'یک قدم را فراموش می‌کند و نگاهت می‌کند. همان قدم قبلی را برو.', bpm: 98, style: 'slow', show: [], solo: ['slide', 'gher', 'dj'], plan: [same('LRU'), recall(2), same('LRUD'), recall(1), same('LRUD'), recall(3), same('LRUDT'), recall(1, 3)] },
	{ title: 'چراغ خاموش', rule: 'چراغ می‌رود و می‌آید و آهنگ تندتر می‌شود. سایه‌اش را بخوان.', bpm: 104, faster: 4, style: 'disco', show: [], solo: ['disco', 'headspin', 'guitar'], plan: [same('LRUD'), dark(same('LRUD')), same('LRUDT', 'T'), dark(same('LRUD')), dark(same('LRUDT', 'T')), same('LRUDT'), dark(flip('LRU')), dark(same('LRUDT'))] },
	{ title: 'تمام رقص', rule: 'هر چه با هم تمرین کردید، یک‌جا.', bpm: 106, style: 'disco', last: true, show: [], solo: ['cossack', 'bandari', 'flip', 'worm', 'guitar'], plan: [same('LRUD'), flip('LRUD'), same('LRUTH', 'H'), lead, copy, same('LRUD'), recall(2), dark(same('LRUDT')), same('LRUDTH', 'T')] },
];
/** The phrases of one practice, ready to dance. Every time a little different; what the player leads is filled in later. */
export function program(n, r) {
	const L = PRACTICE[n], out = [];
	L.plan.forEach((p, i) => {
		const q = { mode: p.mode, dark: !!p.dark, lost: p.lost || [], bpm: L.bpm + (L.faster || 0) * i, steps: [] };
		if (p.mode === 'recall') q.steps = out[i - 1].steps.map((s, k) => ({ ...s, lost: p.lost.includes(k) }));
		else if (p.mode === 'lead') q.steps = Array.from({ length: SLOTS }, (_, k) => ({ m: '', b: k * 2 + 1, from: 0, to: 0, len: 0 }));
		else if (p.mode !== 'copy') q.steps = steps(p.pool, r, p.must);
		out.push(q);
	});
	return out;
}
