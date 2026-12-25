/**
 * «تخته‌نرد» — the rules, pure; used by the engine, the robot and the tests. The server has the same in inc/games-takhte.php (change both).
 * Position = Int8Array(52): 26 cells per side, seen from that side: 0 = borne off, 1..24 = points
 * (1..6 = own home), 25 = bar. Point i of one side is point 25 - i of the other.
 */
export const startBoard = () => {
	const b = new Int8Array(52);
	for (const o of [0, 26]) {
		b[o + 24] = 2;
		b[o + 13] = 5;
		b[o + 8] = 3;
		b[o + 6] = 5;
	}
	return b;
};
export const pipCount = (b, s) => {
	let n = 0;
	for (let i = 1; i < 26; i++) n += i * b[s * 26 + i];
	return n;
};
/** Destination of one checker with one die, or -1 when the move is illegal. */
export const dest = (b, s, from, d) => {
	const o = s * 26;
	if (!b[o + from] || (from < 25 && b[o + 25])) return -1;
	const to = from - d;
	if (to > 0) return b[(1 - s) * 26 + 25 - to] > 1 ? -1 : to;
	for (let i = 25; i > 6; i--) if (b[o + i]) return -1;
	if (to < 0) for (let i = from + 1; i < 7; i++) if (b[o + i]) return -1;
	return 0;
};
export const isHit = (b, s, to) => to > 0 && b[(1 - s) * 26 + 25 - to] === 1;
export const applyMove = (b, s, from, d) => {
	const n = b.slice();
	const to = Math.max(0, from - d);
	const o = s * 26;
	n[o + from]--;
	n[o + to]++;
	if (to) {
		const q = (1 - s) * 26;
		if (n[q + 25 - to] === 1) {
			n[q + 25 - to] = 0;
			n[q + 25]++;
		}
	}
	return n;
};
export const keyOf = (b) => String.fromCharCode.apply(null, b);
/** All distinct legal plays: as many dice as possible, and the larger one when only one of two fits. */
export const allPlays = (b, s, dice) => {
	const run = (order) => {
		let level = [{ b, m: [] }];
		for (const d of order) {
			const next = new Map();
			for (const p of level)
				for (let i = 25; i; i--) {
					if (dest(p.b, s, i, d) < 0) continue;
					const nb = applyMove(p.b, s, i, d);
					const k = keyOf(nb);
					if (!next.has(k)) next.set(k, { b: nb, m: [...p.m, [i, d]] });
				}
			if (!next.size) break;
			level = [...next.values()];
		}
		return level;
	};
	if (dice.length !== 2 || dice[0] === dice[1]) return run(dice);
	const hi = Math.max(...dice);
	const lo = Math.min(...dice);
	const x = run([hi, lo]);
	const y = run([lo, hi]);
	const lx = x[0].m.length;
	const ly = y[0].m.length;
	if (lx !== ly || lx < 2) return lx >= ly ? x : y; // a single playable die: the larger one wins
	const seen = new Set(x.map((p) => keyOf(p.b)));
	return x.concat(y.filter((p) => !seen.has(keyOf(p.b))));
};
/** Legal next single moves [{ from, to, d, hit }] with the dice that are left. */
export const nextMoves = (b, s, dice) => {
	const depth = (bb, dd) => {
		let best = 0;
		for (const d of new Set(dd))
			for (let i = 25; i; i--) {
				if (dest(bb, s, i, d) < 0) continue;
				if (dd.length === 1) return 1;
				const rest = dd.slice();
				rest.splice(rest.indexOf(d), 1);
				best = Math.max(best, 1 + depth(applyMove(bb, s, i, d), rest));
				if (best === dd.length) return best;
			}
		return best;
	};
	const total = depth(b, dice);
	let out = [];
	if (!total) return out;
	for (const d of new Set(dice))
		for (let i = 25; i; i--) {
			const to = dest(b, s, i, d);
			if (to < 0) continue;
			const rest = dice.slice();
			rest.splice(rest.indexOf(d), 1);
			if (1 + (rest.length ? depth(applyMove(b, s, i, d), rest) : 0) === total) out.push({ from: i, to, d, hit: isHit(b, s, to) });
		}
	if (total === 1 && dice.length === 2 && dice[0] !== dice[1]) {
		const hi = Math.max(...dice);
		if (out.some((m) => m.d === hi)) out = out.filter((m) => m.d === hi);
	}
	return out;
};
/** 0 = not finished, 1 = win, 2 = mars (loser bore nothing off). */
export const outcome = (b, s) => (b[s * 26] < 15 ? 0 : b[(1 - s) * 26] ? 1 : 2);
