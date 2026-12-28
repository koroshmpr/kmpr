/** «بدلکار» — what the directors say, the names of the things, and the tunes (all composed for this game). */
export const BARS = { laundry: 'بند رخت', clock: 'ساعت', sign: 'تابلو', heart: 'قلب', lustre: 'لوستر', gallows: 'فانوس', neon: 'ستارهٔ نئون', pole: 'پرچم', vine: 'پیچک', anchor: 'لنگر', bat: 'خفاش', hook: 'قلاب', ring: 'لاستیک', lampion: 'فانوس کاغذی', pipe: 'لوله', wire: 'سیم برق', ribbon: 'روبان' };
/** name · sound · weight of the crash (camera shake) */
export const BREAKS = {
	melon: ['هندوانه‌ها', 'squish', 5], cake: ['کیک', 'squish', 3], boxes: ['جعبه‌ها', 'body', 4], droid: ['ربات', 'spark', 5], barrel: ['بشکه', 'wood', 6], veg: ['صندوق سبزی', 'wood', 4],
	pots: ['کوزه‌ها', 'shatter', 5], orange: ['صندوق پرتقال', 'wood', 4], ice: ['یخ‌ها', 'shatter', 5], pumpkin: ['کدوتنبل', 'squish', 4], ketchup: ['سس‌ها', 'shatter', 4], tnt: ['دینامیت', 'boom', 14],
	samovar: ['سماور', 'metal', 5], tyres: ['لاستیک‌ها', 'body', 5], typewriter: ['ماشین تحریر', 'metal', 5], milk: ['شیشه‌های شیر', 'shatter', 4], clockbox: ['ساعت دیواری', 'metal', 5], mirror: ['آینه', 'shatter', 5],
};
/** What the director wants, in a few words. */
export function wishText(film, w, fa) {
	const n = w.n > 1 ? ` ${fa(w.n)} بار` : '';
	if (w.what === 'grab') return `${n ? n.trim() + ' ' : ''}از ${BARS[film.bar]} آویزان شو`;
	if (w.what === 'bounce') return n ? 'از هر دو سایه‌بان بپر' : 'از سایه‌بان بپر بالا';
	if (w.what === 'break') return `${BREAKS[film.break][0]} را بشکن${n ? ` (${fa(w.n)} بار)` : ''}`;
	if (w.what === 'birds') return `${n ? n.trim() + ' ' : ''}از وسط پرنده‌ها رد شو`;
	if (w.what === 'wind') return `${n ? n.trim() + ' ' : ''}سوار باد شو`;
	return 'روی بام فرود بیا و بدو';
}
/** After a fall: one line of his own, and lines for the way he fell. */
export const AGAIN = {
	spiel: ['اشکال ندارد، آدم‌فضایی‌ها هم بار اول افتادند!', 'خیلی احساسی افتادی. حالا احساسی فرود بیا!'],
	chaplin: ['(شانه بالا می‌اندازد و عصایش را می‌چرخاند)', '(با دست: افتادن مالِ من است، نه تو)'],
	wes: ['سه میلی‌متر از وسط خارج شدی.', 'افتادنت قرینه نبود.'],
	greta: ['قشنگ افتادی! حالا قشنگ نیفت.', 'صورتی بمان. دوباره!'],
	lucas: ['این را بعداً با کامپیوتر درست می‌کنم. ولی دوباره!', 'لوستر با تو نبود.'],
	leone: ['(سه دقیقه فقط نگاهت می‌کند)', 'خوب نبود. بد بود. لیمو می‌خواهی؟'],
	scorse: ['به این می‌گویی افتادن؟ من افتادن دیده‌ام!', 'با این سرعت، سبزی هم پلاسید.'],
	miller: ['گرد و خاکش کم بود!', 'چه روزی! چه روز قشنگی برای دوباره!'],
	miya: ['صدای باد را گوش نکردی.', 'آرام. بعد دوباره آرام.'],
	copp: ['پیشنهادی بده که نتوانم رد کنم.', 'تو به خانوادهٔ من توهین کردی. و به تشک.'],
	cameron: ['از این عمیق‌تر هم می‌شد افتاد.', 'روی در جا بود، نه؟'],
	burton: ['غم‌انگیز بود. خوشم آمد. دوباره.', 'حتی خفاش‌ها هم خجالت کشیدند.'],
	taran: ['خوب بود، ولی قبلش باید ده دقیقه حرف می‌زدی!', 'سس کم داشت!'],
	bay: ['انفجارش کم بود!', 'بیشتر! بلندتر! دوباره!'],
	jack: ['نسخهٔ بلندش را هم بیفت!', 'یک لاستیک برای افتادن همه.'],
	kuro: ['باران را دوباره روشن کنید.', 'سامورایی با صورت فرود نمی‌آید.'],
	fincher: ['نود و نه تای دیگر.', 'قانون اول: دربارهٔ این افتادن حرف نمی‌زنیم.'],
	kubrick: ['دوباره. فقط صد و هفده تای دیگر.', '(فقط نگاه می‌کند. ترسناک است.)'],
	hitch: ['همه دیدند. حتی همسایهٔ روبه‌رو.', 'من خودم هم توی این صحنه بودم. ندیدی؟'],
	denis: ['شن رفت توی لنز. باشکوه بود.', 'آهسته‌تر بیفت.'],
	nolan: ['از آخر به اول که ببینی، نیفتادی.', 'فکر کنم هنوز خوابیم. دوباره.'],
	aron: ['دردش واقعی نبود.', 'نزدیک بود. نزدیک، بی‌نقص نیست.'],
};
export const FALL = {
	ground: ['زمین نقش مکمل است، نه نقش اول!', 'خوب افتادی. فقط جای غلط.', 'تشک را برای تماشا نگذاشته‌ایم!'],
	wall: ['از در هم می‌شد رفت!', 'دیوار بازیگر ما نبود!', 'دیوار گفت: کات!'],
	tilt: ['با پا فرود می‌آیند، نه با ابرو!', 'سرت را برای گریم لازم داریم!'],
	hard: ['موقع فرود روی بام نگه دار تا غلت بزنی!', 'زانوها دستمزد جدا می‌خواهند!'],
	slow: ['خوابت برد؟', 'فیلم صامت داریم، فیلم ثابت نداریم!'],
};
export const GOT = [
	['گرفتیم! خواسته‌ام را هم انجام بدهی عالی می‌شود.', 'قابل استفاده است. تقریباً.', 'خب، زنده‌ای. شروع خوبی است.'],
	['خیلی خوب بود! یک چیز کوچک ماند.', 'همین! فقط کمی بیشتر.', 'مادرم هم خوشش آمد. تقریباً.'],
	['کات! همین بود! همین!', 'این می‌رود روی پوستر!', 'دارم گریه می‌کنم. بنویسید باد بود.'],
];
export const LUCKY = ['این… توی فیلم‌نامه نبود، ولی نگهش می‌داریم!', 'بگوییم عمدی بود؟ بگوییم عمدی بود.'];
export const FEAT = { grab: 'آویزان!', giant: 'دور کامل!', flip: 'پشتک!', bounce: 'بوینگ!', break: 'بوم!', birds: 'پِر!', roll: 'غلت!', foot: 'روی بام!', jump: 'پرش!', wind: 'سوار باد!', reel: 'حلقه!', dive: 'شیرجه!', centre: 'وسطِ وسط!' };

const _ = null;
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], HARM = [0, 1, 4, 5, 7, 8, 10], PENTA = [0, 2, 4, 7, 9, 12, 14];
export const TUNES = {
	// chase in the alleys: light and cheeky
	comic: { bpm: 126, root: 55, scale: MAJOR, drum: 'D.t.D.tk', bassOn: [0, 3, 4], bass: [0, 0, 3, 4, 5, 3, 4, 4], form: [0, 1, 0, 2, 3, 1, 3, 2], wave: 'triangle', vol: 0.07, hold: 0.9, lead: [[0, 2, _, 4, _, 2, 5, _], [4, _, 2, _, 1, 2, _, _], [5, 4, 2, _, 1, _, 0, _], [7, _, 6, 7, _, 4, _, 2]] },
	// long shadows, a whistle far away
	west: { bpm: 96, root: 52, scale: MINOR, drum: 'D..tD.t.', bassOn: [0, 3, 6], bass: [0, 0, 5, 4, 0, 3, 5, 4], form: [0, 1, 0, 2, 3, 3, 1, 2], wave: 'sine', vol: 0.1, hold: 2.2, echo: true, lead: [[4, _, _, 7, _, 4, _, _], [3, _, 4, 3, _, 0, _, _], [2, _, _, 1, _, _, _, _], [7, _, 8, _, 7, 4, _, _]] },
	// tiptoe through the night
	night: { bpm: 108, root: 50, scale: MINOR, drum: 'D.k.t.kk', bassOn: [0, 2, 5], bass: [0, 5, 3, 4, 0, 5, 1, 4], form: [0, 1, 2, 1, 3, 1, 2, 3], wave: 'triangle', vol: 0.066, hold: 1.2, echo: true, lead: [[0, _, 4, _, 2, _, 4, 5], [6, _, 5, _, 4, _, _, _], [3, _, 5, _, 7, 6, _, 3], [4, _, _, 1, 2, _, 0, _]] },
	// big sky, big drums
	epic: { bpm: 118, root: 48, scale: MINOR, drum: 'D.DtD.tt', bassOn: [0, 2, 4, 6], bass: [0, 0, 5, 5, 2, 2, 6, 4], form: [0, 1, 0, 2, 3, 1, 3, 2], wave: 'triangle', vol: 0.08, hold: 1.9, lead: [[0, _, _, 4, _, _, 7, _], [6, _, 5, _, 4, _, _, 2], [5, _, _, 4, _, 1, _, _], [7, _, 9, _, 8, _, 6, 4]] },
	// clouds go by
	soft: { bpm: 100, root: 57, scale: PENTA, drum: 'D.k.t.k.', bassOn: [0, 4], bass: [0, 3, 1, 4, 0, 3, 4, 0], form: [0, 1, 2, 1, 3, 2, 0, 3], wave: 'sine', vol: 0.09, hold: 2, echo: true, lead: [[4, _, 3, _, 2, 3, _, _], [1, _, 2, _, 4, _, _, _], [5, _, 4, 3, _, 2, _, 1], [6, _, 5, _, 3, _, 4, _]] },
	// tea under a paper lantern, but somebody is coming
	east: { bpm: 112, root: 50, scale: HARM, drum: 'D.tkD.t.', bassOn: [0, 3, 5], bass: [0, 0, 1, 0, 3, 3, 1, 0], form: [0, 1, 0, 2, 3, 1, 3, 2], wave: 'triangle', vol: 0.07, hold: 1.3, lead: [[0, 1, 2, _, 4, _, 2, _], [3, 2, 1, _, 0, _, _, _], [1, _, 2, 1, 0, _, _, _], [4, 5, 4, _, 3, 2, _, 1]] },
};
export const TUNE_OF = { spiel: 'comic', chaplin: 'comic', wes: 'comic', greta: 'comic', lucas: 'epic', leone: 'west', scorse: 'night', miller: 'epic', miya: 'soft', copp: 'west', cameron: 'soft', burton: 'night', taran: 'west', bay: 'epic', jack: 'epic', kuro: 'east', fincher: 'night', kubrick: 'night', hitch: 'night', denis: 'east', nolan: 'epic', aron: 'night' };
