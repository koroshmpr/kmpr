/**
 * «گشنه‌سواران» (slug and engine `sky-shooter`, was «تیرانداز آسمان») — the rules, pure (no page, no canvas).
 * Two hungry hunters at sunset, forks and a catapult. Only things that belong in the sky are shot at; every one of them carries (or is) food.
 * A sky is a list of events { id, t, kind, side, mini, twin } in seconds. Where a thing is, is a pure function of its age
 * (`put`), never a sum of small steps: a level is the same every time, a slow phone sees the same flight as a fast one,
 * and two people in an online game see one and the same sky.
 */
export const VH = 540; // height of the world
export const HEARTS = 5;
export const WAVE = 25; // seconds of a wave in the free game

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, k) => a + (b - a) * k;
const out = (k) => 1 - (1 - clamp(k, 0, 1)) ** 3;
const tri = (x, a = 0.07, b = 0.93) => { const w = b - a, m = (((x - a) % (2 * w)) + 2 * w) % (2 * w); return a + (m < w ? m : 2 * w - m); };

export const rng = (seed) => {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

/** What can be hit: how it flies, its size, points, how many hits it takes, what it sounds like. */
export const THINGS = {
	duck: { name: 'مرغابی', move: 'glide', r: 32, pts: 100, hear: 'bird', loot: 'chicken' },
	quail: { name: 'کبک', move: 'hop', r: 28, pts: 130, hear: 'bird', loot: 'chicken' },
	goose: { name: 'غاز', move: 'wave', r: 33, pts: 170, hear: 'bird', loot: 'chicken' },
	balloon: { name: 'بادکنک', move: 'rise', r: 30, pts: 100, hear: 'pop', loot: 'burger' },
	star: { name: 'بادکنک ستاره‌ای', move: 'sway', r: 31, pts: 140, hear: 'pop', loot: 'donut' },
	hotair: { name: 'بالن', move: 'climb', r: 38, pts: 230, hp: 2, hear: 'pop', loot: 'melon' },
	plane: { name: 'هواپیمای کاغذی', move: 'swoop', r: 29, pts: 130, hear: 'paper', loot: 'pizza' },
	drone: { name: 'پهپاد پیک', move: 'dash', r: 31, pts: 180, hear: 'metal', loot: 'pizza' },
	cargo: { name: 'پهپاد باربر', move: 'zig', r: 36, pts: 250, hp: 2, hear: 'metal', loot: 'cola' },
	kite: { name: 'بادبادک', move: 'sway', r: 31, pts: 110, hear: 'paper', loot: 'bread' },
	koi: { name: 'بادبادک ماهی', move: 'leaf', r: 31, pts: 150, hear: 'paper', loot: 'banana' },
	dragon: { name: 'بادبادک اژدها', move: 'zig', r: 33, pts: 210, hear: 'paper', loot: 'orange' },
	crow: { name: 'کلاغ', move: 'glide', r: 31, pts: 130, hear: 'bird', loot: 'cheese' },
	parrot: { name: 'طوطی', move: 'wave', r: 30, pts: 170, hear: 'bird', loot: 'cheese' },
	magpie: { name: 'زاغی', move: 'dash', r: 30, pts: 210, hear: 'bird', loot: 'cheese' },
	ufo: { name: 'بشقاب‌پرنده', move: 'zig', r: 33, pts: 160, hear: 'metal', loot: 'kebab' },
	rock: { name: 'شهاب‌سنگ', move: 'fall', r: 31, pts: 190, hear: 'stone', loot: 'kebab' },
	sat: { name: 'ماهواره', move: 'dash', r: 31, pts: 240, hear: 'metal', loot: 'chicken' },
	gold: { name: 'غاز طلایی', move: 'wave', r: 33, pts: 600, hear: 'bird', loot: 'gold' },
	bird: { name: 'گنجشک', move: 'glide', r: 26, pts: -150, friend: true, hear: 'bird' },
	stork: { name: 'لک‌لک بچه‌رسان', move: 'swoop', r: 34, pts: -200, friend: true, hear: 'bird' },
	// the last one of every chapter
	Goose: { name: 'غازِ نگهبان', move: 'boss', r: 84, pts: 1500, hp: 8, art: 'goose', hear: 'bird', loot: 'chicken' },
	Hotair: { name: 'بالنِ سبدکش', move: 'boss', r: 88, pts: 1700, hp: 10, art: 'hotair', hear: 'pop', loot: 'burger' },
	Cargo: { name: 'پهپادِ یخچال‌بر', move: 'boss', r: 86, pts: 1900, hp: 11, art: 'cargo', hear: 'metal', loot: 'pizza' },
	Dragon: { name: 'اژدهای هفت‌نخ', move: 'boss', r: 84, pts: 2100, hp: 12, art: 'dragon', hear: 'paper', loot: 'bread' },
	Crow: { name: 'شاه‌کلاغ', move: 'boss', r: 84, pts: 2300, hp: 14, art: 'crow', hear: 'bird', loot: 'cheese' },
	Ufo: { name: 'سفینهٔ مادر', move: 'boss', r: 88, pts: 2500, hp: 16, art: 'ufo', hear: 'metal', loot: 'kebab' },
};

/** A chapter: its place in the story (story.js), its three things of the sky. */
export const PACKS = [
	{ id: 'lake', name: 'تالاب', kinds: ['duck', 'quail', 'goose'], boss: 'Goose' },
	{ id: 'fair', name: 'شهربازی', kinds: ['balloon', 'star', 'hotair'], boss: 'Hotair' },
	{ id: 'town', name: 'شهر پیک‌ها', kinds: ['plane', 'drone', 'cargo'], boss: 'Cargo' },
	{ id: 'wind', name: 'دشت باد', kinds: ['kite', 'koi', 'dragon'], boss: 'Dragon' },
	{ id: 'ruin', name: 'خرابهٔ کلاغ‌ها', kinds: ['crow', 'parrot', 'magpie'], boss: 'Crow' },
	{ id: 'desert', name: 'کویر شب', kinds: ['ufo', 'rock', 'sat'], boss: 'Ufo' },
];
/** All 18 things a player can collect. A thing opens when the level that brings it is won; three are open from the start. */
export const SKY = PACKS.flatMap((p) => p.kinds);
export const FIRST = ['duck', 'balloon', 'kite'];
export const opensAt = (kind) => { const i = SKY.indexOf(kind); return FIRST.includes(kind) ? -1 : Math.floor(i / 3) * 6 + [0, 1, 3][i % 3]; };
export const packOf = (id) => PACKS.find((p) => p.id === id) || PACKS[0];

/* ---------- how things fly ---------- */
const LIFE = { glide: [5.6, 1], sway: [6.2, 1], dash: [5.6, 1], rise: [5.6, 1], climb: [7.4, 1], swoop: [3.4, 0.9], fall: [3.6, 0.9], toss: [2.7, 0.8], spin: [2.7, 0.9], zig: [5.8, 1], hop: [4.2, 0.9], leaf: [5.4, 1], wave: [3.9, 0.8], boss: [20, 0] };

/** An event becomes a thing: k = pace of the sky at its time. */
export function make(ev, seed, k = 1) {
	const T = THINGS[ev.kind], R = rng(seed * 7919 + ev.id * 104729 + 17), r = Array.from({ length: 12 }, R), [len, pow] = LIFE[T.move];
	return { ...ev, T, r, k, dir: r[0] < 0.5 ? -1 : 1, x0: ev.x ?? 0.14 + r[1] * 0.72, ph: r[2] * TAU, life: (T.friend ? 1.15 : 1) * (len / k ** pow), hp: ev.hp || T.hp || 1, full: ev.hp || T.hp || 1, x: 0.5, y: 999, rot: 0, flip: 1, hurt: 0 };
}

/** Put a thing where it is at the age `a`. base = the line of the front hill. Returns the thing. */
export function put(e, a, base) {
	const { r, dir, k } = e, u = a / e.life, q = Math.sqrt(k), low = base + 34;
	/** Up from behind the hill to height h; in the last part away over the top. */
	const rise = (h, sec) => { const y = mix(low, h, out(a / sec)), left = e.life - a; return left < 0.75 ? y - ((0.75 - left) / 0.75) ** 2 * (h + 70) : y; };
	let x = e.x0, y = 0, rot = 0;
	switch (e.T.move) {
		case 'glide': {
			const way = (0.6 + 0.4 * r[3]) * Math.min(1.4, q), at = (v) => tri(e.x0 + dir * way * v);
			x = at(u);
			e.flip = at(u + 0.01) >= x ? 1 : -1;
			y = rise(95 + r[4] * 165, 1.5 / q) + Math.sin(a * 2.5 * q + e.ph) * 26;
			break;
		}
		case 'sway':
			x = tri(e.x0 + dir * 0.2 * u + 0.13 * Math.sin(a * 1.9 * q + e.ph));
			y = rise(90 + r[4] * 150, 1.9 / q) + Math.sin(a * 3.1 + e.ph) * 14;
			rot = Math.sin(a * 2.6 + e.ph) * 0.2;
			break;
		case 'dash': {
			const seg = 1.05 / q, i = Math.floor(a / seg), f = out(((a / seg) % 1) * 1.7), at = (n) => [tri(e.x0 + (n ? (r[(n * 5 + 1) % 12] < 0.5 ? -1 : 1) * (0.2 + 0.28 * r[(n * 3 + 2) % 12]) : 0)), n ? 90 + r[(n * 7 + 3) % 12] * (base - 210) : low], A = at(i), B = at(i + 1);
			x = mix(A[0], B[0], f);
			y = mix(A[1], B[1], f) + Math.sin(a * 5) * 4;
			rot = (B[0] - A[0]) * (1 - f) * 0.9;
			if (e.life - a < 0.6) y -= ((0.6 - e.life + a) / 0.6) ** 2 * (y + 70);
			break;
		}
		case 'climb':
		case 'rise':
			x = clamp(e.x0 + 0.055 * Math.sin(a * 1.7 * q + e.ph), 0.05, 0.95);
			y = mix(low + 10, -70, u);
			rot = Math.sin(a * 1.7 * q + e.ph) * 0.12;
			break;
		case 'toss': {
			x = tri(e.x0 + dir * (0.12 + 0.24 * r[3]) * u);
			y = low + 14 - 4 * (low - 70 - r[4] * 130) * u * (1 - u);
			rot = e.ph + dir * a * (1.6 + r[5] * 1.6);
			break;
		}
		case 'spin':
			x = dir > 0 ? mix(-0.09, 1.09, u) : mix(1.09, -0.09, u);
			y = 130 + r[4] * (base - 260) - Math.sin(u * Math.PI) * 66;
			rot = dir * a * 5.4;
			break;
		case 'swoop': {
			const h = 95 + r[4] * 90, w = 60 + r[5] * 80, at = (v) => h + Math.sin(v * Math.PI * 1.9 + e.ph) * w * 0.7 + v * 50;
			x = dir > 0 ? mix(-0.09, 1.09, u) : mix(1.09, -0.09, u);
			y = at(u);
			rot = ((at(u + 0.02) - y) / 20) * dir;
			e.flip = dir;
			break;
		}
		case 'fall':
			x = (dir > 0 ? 0.02 : 0.98) + dir * (0.1 + 0.3 * r[3] + 0.55 * u);
			y = mix(-50, low + 10, u ** 1.15);
			rot = dir > 0 ? 0 : 0;
			e.flip = dir;
			break;
		case 'zig': {
			const p = e.ph + dir * a * 1.25 * q;
			x = 0.5 + 0.41 * Math.sin(p);
			y = mix(-60, 95 + r[4] * 130, out(a / 1.1)) + Math.sin(a * 4.4) * 13;
			rot = Math.cos(p) * 0.22 * dir;
			if (e.life - a < 0.6) y -= ((0.6 - e.life + a) / 0.6) ** 2 * (y + 70);
			break;
		}
		case 'hop':
			x = dir > 0 ? mix(-0.07, 1.07, u) : mix(1.07, -0.07, u);
			y = base - 26 - Math.abs(Math.sin(u * Math.PI * (2.6 + r[3]) + r[5])) * (165 + r[4] * 105);
			rot = Math.sin(a * 9) * 0.13;
			break;
		case 'leaf':
			x = clamp(e.x0 + 0.16 * Math.sin(a * 1.9 * q + e.ph), 0.05, 0.95);
			y = mix(-50, low + 10, u);
			rot = Math.cos(a * 1.9 * q + e.ph) * 0.34;
			break;
		case 'wave':
			x = dir > 0 ? mix(-0.08, 1.08, u) : mix(1.08, -0.08, u);
			y = 175 + (r[4] - 0.5) * 110 + Math.sin(a * 2.7 + e.ph) * 52;
			rot = Math.cos(a * 2.7 + e.ph) * 0.16 * dir;
			e.flip = dir;
			break;
		default: // boss
			x = 0.5 + 0.27 * Math.sin(a * 0.85) * Math.min(1, a / 2);
			y = mix(base + 110, 205, out(a / 1.6)) + Math.sin(a * 1.6) * 44 - (e.life - a < 0.8 ? ((0.8 - e.life + a) / 0.8) ** 2 * 420 : 0);
			rot = Math.sin(a * 1.3) * 0.07;
	}
	e.x = x;
	e.y = y;
	e.rot = rot;
	return e;
}

/* ---------- levels ---------- */
export const PER = 6;
export const BOSS = 4; // the last one of a chapter fills like four
export const LEVELS = PACKS.length * PER;
/** What is new in the third level of a chapter; from then on it comes back in every later chapter. */
export const TWISTS = {
	gold: ['غاز طلایی', 'تند رد می‌شود و ۶۰۰ امتیاز دارد'],
	bird: ['گنجشک را نزن!', 'رفیق ماست؛ هر گنجشک یک لقمه از شکمت کم می‌کند'],
	tough: ['پوست‌کلفت‌ها', 'بعضی‌ها دو چنگال می‌خواهند؛ ترک خورد، دوباره بزن'],
	stork: ['لک‌لک را نزن!', 'دارد بچه می‌برد؛ بگذار رد شود'],
	mini: ['ریزنقش‌ها', 'کوچک‌اند، ولی یک‌ونیم برابر امتیاز دارند'],
	mist: ['غبار کویر', 'پشت غبار گم می‌شوند؛ صبر کن تا بیرون بیایند'],
};
const TWIST = Object.keys(TWISTS);

export function level(n) {
	const c = Math.floor(n / PER), l = n % PER, d = n / (LEVELS - 1), pack = PACKS[c], R = rng(9001 + n * 131), K = pack.kinds;
	const news = l === 2 || l === 4 ? TWIST[c] : null;
	const kinds = l === 0 ? [K[0]] : l === 1 ? [K[0], K[1]] : l === 2 ? [K[0], K[1], K[1]] : l === 3 ? K : l === 4 ? [K[0], K[1], K[2], K[2]] : [K[0], K[2]];
	const pace = 1 + d * 0.8, count = Math.round((l === 5 ? 9 : 12) + d * 16), gap = mix(1.65, 0.66, d), most = Math.min(4, 1 + Math.floor((n + 2) / 5));
	const evs = [], chance = { gold: news === 'gold' ? 0 : c > 0 && l !== 5 ? 0.03 : 0, bird: news === 'bird' ? 0.24 : c > 1 && l > 2 ? 0.09 : 0, tough: news === 'tough' ? 0.4 : c > 2 && l > 3 ? 0.14 : 0, stork: news === 'stork' ? 0.3 : c > 3 && l > 2 ? 0.1 : 0, mini: news === 'mini' ? 0.4 : c === 5 && l > 1 ? 0.16 : 0 };
	let t = 1, good = 0, id = 0;
	const add = (kind, at, more) => evs.push({ id: id++, t: +at.toFixed(3), kind, side: -1, ...more });
	while (good < count) {
		const size = Math.min(count - good, 1 + Math.floor(R() * most));
		for (let i = 0; i < size; i++) {
			const kind = kinds[Math.floor(R() * kinds.length)];
			add(kind, t + i * (0.12 + R() * 0.3), { ...(R() < chance.mini ? { mini: 1 } : {}), ...(R() < chance.tough && !THINGS[kind].hp ? { hp: 2 } : {}) });
			good++;
			if (R() < chance.stork) add('stork', t + 0.3 + R() * 0.7);
			if (R() < chance.bird) add('bird', t + 0.4 + R() * 0.8);
		}
		if (R() < chance.gold) { add('gold', t + 0.5); good++; }
		t += size * gap + 0.25;
	}
	if (news === 'gold') for (const f of l === 2 ? [0.45, 0.85] : [0.25, 0.55, 0.85]) { add('gold', t * f); good++; }
	if (l === 5) { add(pack.boss, t + 1.6, { hp: THINGS[pack.boss].hp }); good += BOSS; for (let i = 0; i < 2 + c; i++) { add(K[0], t + 5 + i * 2.4); good++; } }
	evs.sort((a, b) => a.t - b.t).forEach((e, i) => (e.id = i));
	const need = Math.ceil(good * mix(0.55, 0.74, d));
	return { n, c, l, pack, pace, evs, good, need, two: Math.ceil((need + good) / 2), three: Math.max(Math.ceil(good * 0.94), need + 1), news, mist: news === 'mist' || (c === 5 && l === 5), boss: l === 5 ? pack.boss : null, seed: 9001 + n };
}
export const starsOf = (L, hits) => (hits < L.need ? 0 : hits >= L.three ? 3 : hits >= L.two ? 2 : 1);

/* ---------- the free game: no end, always a little more ---------- */
export const paceAt = (t) => 1 + Math.min(1.15, t / 165);
/** Events one after the other, as long as somebody asks. `kinds` = the sky the player chose; it comes in from the easy to the hard ones. */
export function endless(seed, kinds) {
	const R = rng(seed), K = [...kinds].sort((a, b) => THINGS[a].pts - THINGS[b].pts), queue = [];
	let t = 1, id = 0, gold = 14 + R() * 10;
	return {
		next() {
			while (queue.length < 6) {
				const w = Math.floor(t / WAVE), size = 1 + Math.floor(R() * Math.min(5, 1.4 + w * 0.5)), n = Math.min(K.length, 2 + Math.floor(w * 1.5));
				for (let i = 0; i < size; i++) {
					queue.push({ t: t + i * (0.1 + R() * 0.25), kind: K[Math.floor(R() * n)], side: -1, ...(w > 4 && R() < Math.min(0.35, (w - 4) * 0.07) ? { mini: 1 } : {}) });
					if (w > 1 && R() < Math.min(0.17, w * 0.028)) queue.push({ t: t + R(), kind: R() < 0.55 ? 'bird' : 'stork', side: -1 });
				}
				if (t > gold) { queue.push({ t: t + 0.4, kind: 'gold', side: -1 }); gold = t + 17 + R() * 12; }
				t += size * (0.3 + 1.05 * Math.exp(-t / 85)) + 0.2;
				queue.sort((a, b) => a.t - b.t);
			}
			return { ...queue.shift(), id: id++ };
		},
	};
}

/* ---------- two people: blue and red ---------- */
export const DUEL = 75; // seconds
export const BLOCK = 20; // together: the sky comes in parts of this many seconds
export const duelPace = (t) => 1 + Math.min(1, t / 130);
export const GOLD = 300, WRONG = -60;

/**
 * The duel against the robot; online the server makes the same kind of list (kmpr_sky_part in inc/games-sky.php).
 * kinds = the sky of the match. Every thing comes once for each side; the golden goose (side 2) counts for both.
 */
export function duelPart(R, from, sec, kinds, together) {
	const list = [], K = [...kinds].sort((a, b) => THINGS[a].pts - THINGS[b].pts);
	let t = from, gold = from + 6 + R() * 6;
	while (t < from + sec - 1) {
		const hard = Math.min(1, t / 75), size = 1 + Math.floor(R() * (1.6 + hard * 1.6));
		for (let i = 0; i < size; i++) {
			const kind = K[Math.floor(R() ** 1.3 * Math.min(K.length, 2 + Math.floor(t / 12)))], first = R() < 0.5 ? 0 : 1;
			for (const side of [first, 1 - first]) list.push({ t: +(t + R() * 0.9).toFixed(2), kind, side });
		}
		if (t > gold) { list.push({ t: +(t + 0.6).toFixed(2), kind: 'gold', side: 2 }); gold = t + 13; }
		t += size * (together ? 1.15 : 1.25) * (1.25 - hard * 0.45);
	}
	return list.sort((a, b) => a.t - b.t);
}
