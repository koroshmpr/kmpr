/**
 * What happens in «بادیگارد بیبو»: the five levels, which hazard comes on which beat, and the lines on the screen.
 * n is always a beat of his walk: the hazard is where he is on that beat.
 */
import { pick } from '../lib/util.js';
import { ENDLESS } from './playlist.js';

export { ENDLESS };
export const NAMES = ['خیابان، دم غروب', 'بام بازار', 'پارک، زیر باران', 'پل، نیمه‌شب', 'ساحل، دم سحر'];
/**
 * ppb: art pixels he walks on one beat · beats: length · pair: chance of two hazards close together
 * later: something new once half of the level is over · rush: the last beats, things follow each other faster
 */
export const LEVELS = [
	{ ppb: 20, beats: 108, pair: 0, first: ['hole', 'crate', 'puddle'], later: 'melon', rush: 26, pool: ['hole', 'crate', 'puddle', 'melon'] },
	{ ppb: 20, beats: 112, pair: 0.15, first: ['dog', 'melon'], pool: ['melon', 'dog', 'hole', 'crate', 'melon'] },
	{ ppb: 22, beats: 112, pair: 0.3, first: ['rain', 'branch'], pool: ['rain', 'branch', 'puddle', 'dog', 'melon'] },
	{ ppb: 21, beats: 124, pair: 0.45, first: ['bat'], pool: ['bat', 'hole', 'rain', 'bat', 'crate', 'melon'] },
	{ ppb: 22, beats: 136, pair: 0.6, first: ['crab'], pool: ['crab', 'bat', 'rain', 'melon', 'puddle', 'dog', 'hole'] },
];
export const ROAD = { ppb: 21, stage: 96 }; // endless: beats in one place
export const TOOL = { hole: 1, puddle: 1, crate: 1, branch: 1, dog: 1, crab: 1, rain: 2, bat: 3, melon: 3 };
export const POUR = 8; // beats a rain lasts
const GROUND = ['hole', 'crate', 'puddle', 'dog', 'crab'], AIR = ['melon', 'bat'];

/** Hands out hazards one after another. level 0…4 or ENDLESS; seen: the kinds this player has met before. */
export function route(level, seen) {
	const E = level === ENDLESS, L = LEVELS[level], met = new Set(seen);
	let n = E ? 6 : 8, last = '', slot = 0, rains = 0, later = !E && L.later;
	const todo = E ? [] : [...L.first];
	return () => {
		if (!E && n > L.beats - 7) return null;
		const stage = E ? Math.floor(n / ROAD.stage) : level, place = LEVELS[stage % 5], hard = E ? Math.min(1, n / 420) : 0;
		const pair = E ? hard * 0.75 : L.pair, all = E && stage > 3 ? [...new Set(LEVELS.flatMap((q) => q.pool))] : place.pool;
		const rush = !E && L.rush && n > L.beats - L.rush, half = later && n > L.beats * 0.4;
		if (half) { todo.push(later); later = ''; }
		const k = todo.shift() || pick(all.filter((q) => q !== last && q !== later && !(q === 'rain' && rains > 0))), first = !met.has(k), out = [];
		if (first) n += 1;
		out.push({ k, n, first });
		met.add(k);
		last = k;
		rains--;
		slot++;
		if (k === 'rain') {
			rains = 3;
			// later there is something on the ground in the middle of a rain: let go for a moment, then back to him
			if (!first && (E ? hard > 0.3 : level > 2)) out.push({ k: pick(GROUND.filter((q) => met.has(q) || E)) || 'hole', n: n + 5 });
			n += POUR + 4;
		} else if (!first && Math.random() < pair) {
			// two at once: something that flies or rolls, two beats behind something on the ground
			const other = (AIR.includes(k) ? GROUND : AIR).filter((q) => met.has(q));
			if (k !== 'branch' && other.length) { out.push({ k: pick(other), n: n + 2 }); n += 2; }
			n += 4;
		} else if (rush) n += slot % 2 ? 2 : 3;
		else if (!E && L.rush) n += first ? 5 : n > L.beats * 0.4 ? 3 : 4;
		else n += first ? 5 : E ? (Math.random() < 0.3 + hard * 0.5 ? 3 : 4) : level > 2 && Math.random() < 0.4 ? 3 : 4;
		if (slot % 7 === 0 && !rush) n += 4; // a breath
		return out;
	};
}

export const HINTS = {
	hole: 'چاله! رویش بزن تا تخته بگذاری.',
	puddle: 'آب! رویش بزن تا تخته بگذاری.',
	crate: 'صندوق دارد می‌افتد! رویش بزن تا چوب زیرش بگذاری.',
	melon: 'هندوانه! بزن تا بشکند.',
	dog: 'هیس، سگ خواب است! بزن تا گوشش را با بالش بگیری.',
	rain: 'باران! انگشتت را کنار بیبو نگه دار تا چتر بگیری.',
	rainMouse: 'باران! موس را کنار بیبو نگه دار تا چتر بگیری.',
	branch: 'شاخه پایین است! بزن تا بالا نگهش داری.',
	bat: 'خفاش! بزن کنار تا به بیبو نرسد.',
	crab: 'خرچنگ! بزن تا سطل رویش بگذاری.',
};
const OPEN = [
	['بیبو هدفونش را گذاشت. دنیا گل و بلبل است!'],
	['دیشب رفیق شدیم. صبح یادش رفته!', 'بیبو باز تو را نشناخت.'],
	['سلام کردی، گاز گرفت. یعنی یادش نیست.', 'قولش یک شب هم دوام نیاورد.'],
	['داشت می‌آمد بغلت کند… وسط راه یادش رفت.', 'یک لحظه یادش بود. فقط یک لحظه.'],
	['این بار دیگر یادش می‌ماند… نه، نماند.', 'قلبش یادش بود، خودش نه.'],
	['بیبو راه افتاد و خیال برگشتن ندارد.'],
];
export const opening = (i) => pick(OPEN[i]);
export const closing = () => pick(['پس تو بودی! بیبو بالاخره فهمید.', 'بیبو پشت سرش را دید و خجالت کشید.', 'حالا فهمید مزاحم نبودی، رفیق بودی.', 'بیبو قول داد دیگر یادش نرود.']);
export const FINALE = ['فهمید! تمام راه، تو کنارش بودی.', 'هدفونش را به تو داد. تا فردا که باز یادش برود!'];
