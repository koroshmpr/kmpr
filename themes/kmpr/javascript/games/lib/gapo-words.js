/**
 * What «بیبو» means. His language opens with his house: from the first visit to its class (talk room of /games/bibo/) the bubbles over
 * him carry a line in Persian, and the class keeps a notebook of everything this visitor has heard from him.
 * A phrase without a line here is shown without a meaning. «nino» stays a sound on purpose (BIBO-STORY.md).
 */
import { PHRASE } from './gapo-tongue.js';

export const MEAN = {
	tune: 'این آهنگ منه!', mute: 'داشتم می‌رقصیدم!', sing: 'لا لا لا…', please: 'خواهش می‌کنم…', chain: 'بلدم باهاش کار کنم.', sword: 'یک قدم دیگر بیا تا ببینی!', gun: 'دست‌ها بالا!',
	box: 'من یک جعبه‌ام.', cry: 'اشکم را درآوردی.', boxer: 'دینگ دینگ! راند اول.', karate: 'اول احترام، بعد تخته.', crane: 'نفس نکش…',
	ninja: 'تو من را ندیدی.', sumo: 'این زمین مال من است.', punch: 'بیا جلو ببینم!', charge: 'از سر راهم برو کنار!', ghost: 'تو من را نمی‌بینی.',
	bow: 'امر بفرمایید قربان!', mega: 'آهای مردم! ببینید کی دستم می‌زند!', mime: 'اینجا یک دیوار است!', huh: 'چی را نگاه می‌کنی؟', yum: 'به‌به، چه خوشمزه!',
	oops: 'تقصیر تو بود!', rob: 'دیگر مال من شد.', bored: 'خب؟ بنویس دیگر.', ate: 'مزه داد!', dodge: 'نخوردم! نخوردم!', turn: 'من رفتم.', glare: 'به من دست نزن!',
	bite: 'به نظر خوشمزه می‌آیی.', faint: 'باختم…', hide: 'کسی اینجا نیست.', bribe: 'این سکه را بگیر و برو.', spin: 'سرم گیج رفت.', sulk: 'بس است دیگر!',
	nino: 'نی… نو…', back: 'آشتی؟',
	bravo: 'آفرین، قشنگ بود!', moved: 'آن‌قدر قشنگ بود که دلم لرزید.', thanks: 'ممنونم، ممنونم.', wrong: 'این دیگر چه بود؟', loud: 'وای گوشم!', fed: 'بس است!', forgot: 'چطور بود… یادم رفت.', found: 'آهان، اینجاست!',
	dance: 'برقصیم!', sorry: 'ببخشید، ببخشید!', phew: 'آخیش، نزدیک بود.', like: 'دیدی؟ مثل خودت!',
	gobi: 'گوبی! آمدم، آمدم!', keep: 'آهنگ دست خودت، من رفتم بازی!', start: 'خواستی آهنگ را روشن کن، من رفتم بازی!', fun: 'چه بازی‌ای کردیم!', whyoff: 'چرا آهنگ را خاموش کردی؟ دوباره روشنش کن!',
	am1: 'صبح بخیر! یا هنوز دیشب است؟', am2: 'قهوه‌ام کو؟ آهان، دستم است.', am3: 'زود بیدار شدم. یادم نیست چرا.', am4: 'صبحانه خوردی؟ من دو بار خوردم.',
	noon1: 'وای، پختم! الان کمپوت می‌شوم.', noon2: 'بیا زیر سایهٔ من، جا هست.', noon3: 'ناهار چی داریم؟ من همه‌اش را می‌خواهم.', noon4: 'ناهار خوردم؟ یادم نیست، دوباره می‌خورم.',
	pm1: 'عصر بخیر! وقت چای و بازی است.', pm2: 'یک دست بازی کنیم، بعدش هم یکی دیگر.', pm3: 'یک کاری داشتم… ولش کن، بازی!', pm4: 'چای ریختم. کجا گذاشتمش؟',
	eve1: 'شب بخیر! نه، هنوز زود است.', eve2: 'امروز خیلی خوش گذشت. چی بود امروز؟', eve3: 'چراغ‌ها روشن شد، چه قشنگ!', eve4: 'شام خوردی؟ برای من هم نگه دار.',
	late1: 'فقط یک دست دیگر، بعد خواب.', late2: 'گوسفند شمردم. سه تا بود… یا چهار تا؟', late3: 'هیس… بقیه خوابند.', late4: 'تو چرا بیداری؟',
};

const HEARD = 'kmpr_gapo_heard', ABC = 'kmpr_bibo_abc';
const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
export const heard = () => { try { return JSON.parse(read(HEARD)) || []; } catch (e) { return []; } };
export const hear = (k) => { const a = heard(); if (a.includes(k) || !PHRASE[k]) return; write(HEARD, JSON.stringify([...a, k])); dispatchEvent(new CustomEvent('kmpr:gapo-heard', { detail: k })); };
/** This visitor has been to his class. */
export const knows = () => read(ABC) === '1';
export const learnt = () => write(ABC, '1');
