/**
 * What goes on in his head in «بیبو علیه تو». Pure and without a page, so a test can play it thousands of times.
 * He keeps small tables of where the player goes, each for one situation (after a hit, from this lane, after these two lanes),
 * and aims where they agree. Old habits fade, so a player who changes is only surprising for a while.
 * Lanes: 0 left, 1 middle, 2 right.
 */
const FADE = 0.9, POWER = { all: 0.7, at: 1, two: 1.1, hit: 1.3 };
const kind = (key) => key.split(':')[0];
export const LANE = ['چپ', 'وسط', 'راست'];

export function mind(memory, rnd = Math.random) {
	const T = {}; // key → [weight of lane 0, 1, 2, times seen]
	for (const [k, v] of Object.entries(memory || {})) if (/^(all|hit|at:\d|two:\d\d)$/.test(k) && Array.isArray(v) && v.length === 4 && v.every((n) => n >= 0 && n < 1e4)) T[k] = [...v];
	let last = 1, prev = -1, hurt = false;
	const keys = () => ['all', `at:${last}`, ...(prev >= 0 ? [`two:${prev}${last}`] : []), ...(hurt ? ['hit'] : [])];
	return {
		/** Where he expects the player among these lanes; sure: 0…1. */
		guess(lanes = [0, 1, 2]) {
			const s = [0, 0, 0];
			for (const k of keys()) {
				const c = T[k];
				if (!c) continue;
				const n = c[0] + c[1] + c[2], w = (POWER[kind(k)] * n) / (n + 3);
				for (const l of lanes) s[l] += w * ((c[l] + 0.4) / (n + 1.2));
			}
			const sum = lanes.reduce((a, l) => a + s[l], 0), order = [...lanes].sort((a, b) => s[b] - s[a] || rnd() - 0.5);
			const lane = sum < 0.25 || rnd() < 0.08 ? lanes[Math.floor(rnd() * lanes.length)] : order[0];
			return { lane, sure: sum ? s[lane] / sum : 0 };
		},
		/** The player went there. weight: how free that choice was. */
		learn(lane, weight, wasHit) {
			if (weight) for (const k of keys()) { const c = (T[k] ||= [0, 0, 0, 0]); for (let i = 0; i < 3; i++) c[i] *= FADE; c[lane] += weight; c[3]++; }
			prev = last;
			last = lane;
			hurt = wasHit;
		},
		start() { last = 1; prev = -1; hurt = false; },
		/** The habit he is most sure of, in words; '' when he found none. */
		tell() {
			let best = null;
			for (const [k, c] of Object.entries(T)) {
				const n = c[0] + c[1] + c[2], l = c.indexOf(Math.max(...c.slice(0, 3))), p = c[l] / (n || 1), v = p * { all: 0.8, at: 1, two: 0.85, hit: 1.2 }[kind(k)]; // the simple ones are nicer to hear
				if (c[3] >= 5 && p >= 0.6 && (!best || v > best.v)) best = { k, l, v };
			}
			if (!best) return '';
			const [t, a] = best.k.split(':'), to = LANE[best.l];
			if (t === 'hit') return `بعد از هر ضربه می‌روی ${to}.`;
			if (t === 'two') return `بعد از «${LANE[a[0]]}، ${LANE[a[1]]}» می‌روی ${to}.`;
			if (t === 'at') return +a === best.l ? `${LANE[a]} که باشی، دلت نمی‌آید تکان بخوری.` : `از ${LANE[a]} معمولاً می‌پری ${to}.`;
			return `بیشتر وقت‌ها سر از ${to} درمی‌آوری.`;
		},
		get memory() { return Object.fromEntries(Object.entries(T).map(([k, c]) => [k, c.map((v) => Math.round(v * 100) / 100)])); },
	};
}

/**
 * Five hands and the endless one. look: he looks where he will strike · lie: he smirks, and strikes elsewhere · mask: his face
 * is hidden, he strikes where he thinks you go. beats: length of a turn; glance: how long he looks, in beats (0 = all the time).
 */
export const HEARTS = 4, TURNS = 20, ENDLESS = 5;
export const HANDS = [
	{ look: 15, mask: 5, plain: 6, beats: 4, glance: 0, arm: 'slipper' },
	{ look: 8, lie: 7, mask: 5, plain: 1, beats: 4, glance: 2.2, arm: 'swat' },
	{ look: 9, lie: 6, mask: 5, plain: 1, beats: 4, glance: 2, arm: 'pot', swap: 5 },
	{ look: 9, lie: 6, mask: 5, plain: 1, beats: 4, glance: 2, arm: 'weight', run: 1 },
	{ look: 8, lie: 7, mask: 5, plain: 1, beats: 4, fast: 10, glance: 1.6, arm: 'all', swap: 5, run: 2 },
	{ look: 7, lie: 6, mask: 4, plain: 2, beats: 4, fast: 16, glance: 1.6, arm: 'all', swap: 7, run: 3 },
];
/** The order of one hand: mixed, the first ones plain, never three alike in a row except «look». */
export function deal(H, rnd = Math.random) {
	const left = { look: H.look - H.plain, lie: H.lie || 0, mask: H.mask }, out = Array(H.plain).fill('look');
	for (;;) {
		const n = left.look + left.lie + left.mask;
		if (!n) return out;
		let ok = Object.keys(left).filter((k) => left[k] && !(k !== 'look' && out[out.length - 1] === k && out[out.length - 2] === k));
		if (!ok.length) ok = Object.keys(left).filter((k) => left[k]);
		let r = rnd() * ok.reduce((a, k) => a + left[k], 0);
		const k = ok.find((q) => (r -= left[q]) < 0) || ok[0];
		left[k]--;
		out.push(k);
	}
}
/** What he does this turn: where he strikes and where he seems to look. */
export function plan(kind, him, at, rnd = Math.random) {
	if (kind === 'lie') {
		const seen = rnd() < 0.8 ? [0, 1, 2].filter((l) => l !== at)[Math.floor(rnd() * 2)] : at; // the safe place is seldom where you stand
		return { seen, ...him.guess([0, 1, 2].filter((l) => l !== seen)) };
	}
	const g = kind === 'look' && rnd() < 0.3 ? { lane: at, sure: 0 } : him.guess();
	return { seen: kind === 'look' ? g.lane : -1, ...g };
}
