/** People of «معماهای خاله ریزبین» and «رمزنامه»: random, clearly different portraits and what can be said about them. */
import { shuffle, pick } from '../lib/util.js';

const NAMES = ['فرخ', 'مهین', 'جهانگیر', 'توران', 'ایرج', 'پروین', 'منوچهر', 'اختر', 'هوشنگ', 'شهلا', 'خسرو', 'نیره', 'بهمن', 'فروغ', 'سیروس', 'ملیحه', 'کیومرث', 'عفت', 'داریوش', 'زری'];
const JOBS = ['بلیت‌فروش', 'نوازنده', 'عکاس', 'خیاط', 'گریمور', 'روزنامه‌نگار', 'قهوه‌چی', 'نورپرداز', 'کتاب‌فروش', 'راننده', 'کلاه‌دوز', 'نقاش'];
export const COATS = { red: ['#d94848', 'قرمز'], blue: ['#3b7ddd', 'آبی'], green: ['#2f9e6b', 'سبز'], brown: ['#9a6a43', 'قهوه‌ای'] };
export const HATS = { none: 'کلاه', brim: 'کلاه لبه‌دار', cap: 'کلاه کپ', scarf: 'روسری' };
export const ITEMS = { none: '', flower: 'گل', umbrella: 'چتر', bag: 'کیف' };
const SKIN = ['#f6cfa8', '#e8b48a', '#d79a6d', '#f2c49b'], HAIR = ['#2b1d18', '#5a3520', '#8b8b93', '#1d1d28'], HATC = ['#46516e', '#7a4a6a', '#5d7a4a', '#c08a3e'], BG = ['#31415f', '#4a3a5e', '#2f5358', '#5a4a3a'];

/** n people; everyone differs from everyone else in at least one visible trait. */
export function crowd(n) {
	const out = [], seen = new Set(), names = shuffle(NAMES), jobs = shuffle(JOBS);
	while (out.length < n) {
		const name = names[out.length], woman = NAMES.indexOf(name) % 2 === 1;
		const p = {
			name, job: jobs[out.length % jobs.length], woman,
			hat: pick(woman ? ['none', 'scarf', 'scarf', 'brim'] : ['none', 'brim', 'cap', 'cap']),
			glasses: Math.random() < 0.45, stache: !woman && Math.random() < 0.5, coatK: pick(Object.keys(COATS)), item: pick(Object.keys(ITEMS)),
			long: woman, skin: pick(SKIN), hair: pick(HAIR), hatC: pick(HATC), bg: BG[out.length % 4],
		};
		p.coat = COATS[p.coatK][0];
		const sig = [p.hat, p.glasses, p.stache, p.coatK, p.item].join();
		if (seen.has(sig)) continue;
		seen.add(sig);
		out.push(p);
	}
	return out;
}
