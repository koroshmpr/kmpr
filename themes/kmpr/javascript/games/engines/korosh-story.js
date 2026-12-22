/**
 * «کوروش دیباگر» — comic-book story: intro (the bug that broke deploy night), one panel before every stage, outro.
 * Panels are drawn procedurally on canvas (no images); text lives in DOM (caption box + speech bubble).
 */
import { drawHero } from '../lib/hero.js';
import { OL, font, initFont, fa, esc, rich, put, svg, gate, onKey, numKeys, shuffle, loop, drawText } from './korosh-kit.js';
import { CAST, person, drawPerson, drawYousef, drawMaedeh, drawL90, drawBeetle, heart } from './korosh-cast.js';

export const GAME_NAME = 'کوروش دیباگر';

// Inspired by the owner's real project nights (Kaleh «Mast Seven» campaign, Gilda store, Khanesarmaye).
export const CHAPTERS = ['شبی که سایت کاله خوابید', 'روز قرعه‌کشی ماست سون', 'فروشگاه گیلدا و درگاه قطع', 'از وردپرس تا اپلیکیشن'];

export const INTRO = [
	{ scene: 'desk', tired: 1, mood: 'tired', cap: 'هر برنامه‌نویس چند شب دارد که هیچ‌وقت یادش نمی‌رود. یکی از شب‌های کوروش در آژانس ماکان: شب قبل از قرعه‌کشی بزرگ کمپین ماست سون کاله.', say: 'همه‌چی آماده‌ست. فردا روز بزرگیه ☕' },
	{ scene: 'alarm', mood: 'shock', cap: 'ساعت ۲۳:۵۸. صفحه قرمز می‌شود: سایت از دسترس خارج شده است!', say: 'سایت پایینه؟! فردا قرعه‌کشیه!' },
	{ scene: 'army', mood: 'shock', cap: 'باگ‌ها از همه طرف هجوم می‌آورند و دکمه DEPLOY قفل می‌شود. وقت زیادی نمانده.', say: 'نه نه نه… مردم منتظرن!' },
	{ scene: 'dive', mood: 'fire', cap: 'کوروش تصمیم می‌گیرد سایت را از نو بسازد؛ همین امشب. عینک، قهوه، شیرجه توی کد.', say: 'تا صبح یه سایت جدید بالا میارم.' },
];

// one panel per stage (4 worlds × 3 stages; every 3rd is a boss)
export const STAGES = [
	{ scene: 'alarm', mood: 'shock', cap: 'برنامه‌نویس‌های کاله یک ادیت روی پلاگین لاگین زده‌اند؛ درخواست‌ها بی‌پایان شده و سایت خوابیده. کوروش و نگار تا ساعت ۱۱ شب در شرکت می‌مانند تا مقصر را پیدا کنند.', say: 'نگار: لاگ‌ها رو ببین… همه‌ش wp-login ـه!' },
	{ scene: 'desk', tired: 1, mood: 'tired', cap: 'ساعت ۱۱ شب، خانه. با بکاپ و چند فانکشن باگ‌دار از نسخه اول ChatGPT، لندینگ ماست سون باید تا ساعت ۱ روی یک دامنه دیگر بالا بیاید: ۷ عکس از لحظه‌های خاص، امتیاز و کد معرف.', say: 'ChatGPT جان، این بار درست بنویس…' },
	{ mood: 'shock', cap: 'فردا صبح: دامنه سایتی که قرعه‌کشی رویش است تمام شده! یک ربات دامنه‌ربا هم منتظر است تا آن را بقاپد.', say: 'تمدید! همین الان!' },
	{ scene: 'bam', mood: 'shock', cap: 'بام تهران، قرعه‌کشی زنده و جمعیت زیاد. کوروش و نگار استرس دارند که سایت قطع شود یا باگی قرعه‌کشی را خراب کند.', say: 'نگار: فقط تا لحظه قرعه‌کشی دووم بیار…' },
	{ scene: 'akhgari', mood: 'fire', cap: 'ظهر جمعه. آقای اخگری (قدبلند، مثل بابالنگ‌دراز): «قرعه‌کشی کاله داریم؛ ۳۰ تا، توی تالار جشن!» کوروش در اتاق فنی پشت سن است و مجری را نمی‌بیند؛ نگار مثل کارگردان جایی ایستاده که هر دو را ببیند.', say: 'نگار: آماده… الان بزن!' },
	{ mood: 'shock', cap: 'قرعه‌کشی آخر، بزرگ‌ترین جایزه… و سرور زیر بار هنگ می‌کند! سه کلید ری‌استارت را به ترتیبی که نشان داده می‌شود بزن.', say: 'نه الان!… ری‌استارت!' },
	{ scene: 'bazaar', mood: 'fire', cap: 'روزهای جنگ بود و کوروش بیکار شده بود. با اینترنت قطع‌ووصل و بدون هیچ منبع و AI، سایت فروشگاه گیلدا را تنهایی کدنویسی و طراحی کرد. حالا جنس لازم است: بازار عمده کیف‌فروش‌ها، پایین بهارستان.', say: '۲۰ تا کیف با همین بودجه… چونه می‌زنیم!' },
	{ scene: 'studio', mood: 'happy', cap: 'اینترنت برگشت. عکس‌های ساده‌ای که از کیف‌ها روی تخت گرفته بود را با جمینای به عکس‌های صنعتی تبدیل می‌کند، چند تیزر می‌سازد و مقاله می‌نویسد تا سایت کامل سرپا شود.', say: 'روی تخت عکس گرفتم… جمینای، معجزه کن! ✨' },
	{ mood: 'shock', cap: 'مشتری‌ها آمدند… و درگاه پرداخت قطع است! هر مشکلی که حل می‌شد، یکی دیگر سبز می‌شد. مسیر پرداخت را از سبد خرید تا بانک وصل کن، قبل از اینکه مشتری‌ها بروند.', say: 'امروز این درگاه وصل می‌شه!' },
	{ scene: 'desk', mood: 'fire', cap: 'خانه سرمایه. کوروشِ قالب وردپرس و مقاله حالا باید جدی‌تر کد بزند: Next.js. اولین قدم، App Router: هر صفحه کجای پروژه ساخته می‌شود؟', say: 'page.tsx، layout.tsx، route.ts… یاد می‌گیرم!' },
	{ mood: 'fire', cap: 'قیمت طلا، سکه، دلار و تتر هر ثانیه عوض می‌شود. افزونه قیمت روز و اپ تترچند باید زنده بمانند؛ ولی API سهمیه دارد و هر لحظه ممکن است فرمتش عوض شود.', say: 'هیچ قیمتی نباید کهنه بمونه!' },
	{ mood: 'fire', cap: 'از یک قالب وردپرس به ساختن اپلیکیشن رسید: دستیار تریدر، تترچند، ابزار شبا، لندینگ‌ساز… حالا ارباب ددلاین با همه تیکت‌ها با هم آمده. AI کمک می‌کند، ولی کدش را باید خوب بخوانی.', say: 'ددلاین یا نه، امشب همه رو تحویل می‌دیم!' },
];

export const OUTRO = [
	{ scene: 'win', mood: 'happy', cap: 'از سربازی و نامه‌رسانی، تا ترجمه کتاب روسی، لندینگ کاله، فروشگاه گیلدا و حالا اپلیکیشن‌ها… آخرین تیکت هم تحویل شد.', say: 'و این تازه شروعشه! 🚀' },
	{ scene: 'desk', tired: 0.7, mood: 'happy', cap: 'این‌ها فقط چند شب از کار کوروش بودند. هر پروژه چالش خودش را دارد، و هر چالش یک راه‌حل.', say: 'تا پروژه بعدی… و باگ بعدی' },
];

// side story: Maedeh is upset about the overtime → drive the L90 through Tehran traffic → reach her on foot
export const SIDE_NAME = 'مائده';
export const SIDE_STORY = [
	[
		{ scene: 'phone', who: 'maedeh', mood: 'angry', cap: 'ساعت ۹ شب. کوروش هنوز سر کد است که گوشی می‌لرزد: «مائده»، حسابی شاکی.', say: 'باز تا الان سر کاری؟! قرار بود ساعت ۷ بیای!' },
		{ scene: 'drive', mood: 'fire', cap: 'لپ‌تاپ بسته شد، سوییچ ال ۹۰ برداشته شد. حالا فقط ترافیک تهران مانده… و چاله‌ها.', say: 'دارم میام! فقط این ترافیک…' },
	],
	[
		{ mood: 'fire', cap: 'ال ۹۰ پارک شد، ولی تا خانه مائده هنوز راه است و تماس‌ها و ایمیل‌های کاری دنبالش افتاده‌اند. گل جمع کن تا حوصله‌اش تمام نشود!', say: 'امشب هیچ تماس کاری‌ای جواب نمی‌دم!' },
	],
];
// second side mission (index 2 → stage 102): war days, fetch the Sheba site files from the office in Pasdaran
SIDE_STORY.push([
	{ scene: 'phone', phone: 'تسک فوری 🚨', mood: 'shock', cap: 'روزهای جنگ. کوروش برای امنیت به بومهن رفته… که یک پیام کاری می‌رسد.', say: 'فایل‌های سایت شبا روی لپ‌تاپ شرکته؟! باید برم پاسداران…' },
	{ scene: 'drive', car: '207', mood: 'fire', cap: 'با پسرخاله و ۲۰۷ او راه می‌افتند؛ از بومهن تا شرکت در پاسداران. آسمان آرام نیست.', say: 'پسرخاله: کمربندت رو ببند، گاز می‌دم!' },
]);
export const WAR_NAME = 'ماموریت پاسداران';
export const WAR_OUTRO = [
	{ scene: 'desk', tired: 0.6, mood: 'happy', cap: 'لپ‌تاپ برداشته شد و هر دو سالم برگشتند. همان شب، از خانه در بومهن، سایت شبا دوباره بالا آمد.', say: 'تسک: انجام شد ✓ … ولی دیگه نمی‌رم!' },
];
// third side mission (index 3 → stage 103): the laptop-bag zipper breaks → Manouchehri St. in the rain, tasks keep coming
SIDE_STORY.push([
	{ scene: 'zipper', mood: 'shock', cap: 'صبح. کوروش لپ‌تاپ را توی کیف می‌گذارد و زیپ جیبش… وا می‌رود!', say: 'نه! زیپ کیفم خراب شد؟!' },
	{ mood: 'shock', cap: 'تنها جایی که درستش می‌کند خیابان منوچهری است. بیرون باران می‌بارد و تسک‌ها پشت سر هم می‌رسند؛ باید باگ هر تسک را سر راه دیباگ کند.', say: 'باشه باشه، اینم دیباگ می‌کنم… فقط کیفم!' },
]);
export const RAIN_NAME = 'زیپ کیف · منوچهری';
export const RAIN_OUTRO = [
	{ scene: 'shop', mood: 'happy', cap: 'خیابان منوچهری. استادکار زیپ را عوض می‌کند؛ تسک‌ها هم یکی‌یکی بسته شده‌اند.', say: 'زیپش مثل روز اول شد! حالا تسک بعدی…' },
];
// chapter «سربازی» (stages 110–112) — chapter zero: courier missions, the Shahriar fuel bluff, the Maragheh clearance run
export const ARMY_NAME = 'سربازی';
export const ARMY_STORY = [
	[{ scene: 'army', mood: 'fire', cap: 'اول از همه: سربازی. محل خدمت مجتمع فنی ۲۲۱ مراغه است، ولی کوروش مامور تهران است؛ نامه‌بر پادگان‌ها. شب‌ها هم کلاس برنامه‌نویسی.', say: 'ماموریت امروز: سه نامه، سه پادگان، یک روز!' }],
	[{ scene: 'fuel', mood: 'shock', cap: 'باک خالی است. پمپ‌بنزین پادگان شهریار فقط به پادگان‌های خودی بنزین می‌دهد… باید زبان‌بازی کرد.', say: 'مسئول پمپ: از کدوم پادگانی؟' }],
	[{ scene: 'class', mood: 'fire', cap: 'شب قبل از تسویه، سر کلاس برنامه‌نویسی.', say: 'استاد، تمرین رو فردا شب تحویل می‌دم؛ باید برم مراغه تسویه کنم و برگردم!' }],
];
export const ARMY_OUTRO = [
	{ scene: 'grade', mood: 'happy', cap: 'رفت، تسویه کرد، برگشت… و فردا شب پروژه را تحویل استاد داد.', say: 'استاد: نمره واقعی‌ات ۱۳۰ از ۱۰۰ بود… ولی بیشتر از ۱۰۰ نمی‌شه داد!' },
];
/** The Shahriar fuel bluff: 3 questions, pick the smooth answer; two slips and he gets suspicious. */
const FUEL_Q = [
	{ q: 'از کدوم پادگانی؟', a: [['پادگان ۳۲۱… همین بغل!', 1], ['مجتمع فنی ۲۲۱ مراغه', 0, 'مراغه؟! اینجا شهریاره ها…'], ['راستش فقط بنزین می‌خوام', 0, 'یعنی چی فقط بنزین؟!']] },
	{ q: 'نامه ماموریتت کو؟', a: [['ایناهاش، مهرش هم خورده 📨', 1], ['جا گذاشتم', 0, 'بدون نامه؟ عمراً!'], ['تو کیفمه… زیپش خرابه', 0, 'باز کن ببینم…']] },
	{ q: 'چند لیتر؟', a: [['تا باک پر شه؛ فرمانده منتظره', 1], ['۲۰۰ لیتر', 0, '۲۰۰ لیتر؟! ماشین داری یا تانکر؟'], ['هرچی شد به حساب ۲۲۱ مراغه بنویس', 0, 'مراغه؟ مگه نگفتی ۳۲۱؟!']] },
];
export function showDialog(host, { done, sound }) {
	const el = document.createElement('div');
	el.className = 'kr-comic kr-dlg';
	el.innerHTML = `<div class="kr-comic__box"><p class="kr-comic__k">سربازی · پمپ‌بنزین پادگان شهریار</p>
		<div class="kr-comic__page kr-dlg__page"><div class="kr-comic__panel kr-comic__main"><div class="kr-comic__in"><canvas width="640" height="300" aria-hidden="true"></canvas></div><p class="kr-comic__say is-on is-shout" data-d-q></p></div></div>
		<div class="kr-dlg__opts" data-d-opts role="group" aria-label="جواب‌ها"></div>
		<div class="kr-comic__bar"><span class="kr-comic__dots" data-d-sus></span></div></div>`;
	host.appendChild(el);
	const cx = el.querySelector('canvas').getContext('2d'); cx.scale(2, 2);
	let i = 0, sus = 0, react = '', t = 0, wait = 0, after = null;
	const update = (dt) => { t += dt; if (after && (wait -= dt) <= 0) { const f = after; after = null; f(); } };
	const frame = () => {
		const w = 320, h = 150;
		const g = cx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fcd34d'); g.addColorStop(1, '#fde68a'); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
		cx.fillStyle = '#78716c'; cx.fillRect(0, h * 0.82, w, h); cx.fillStyle = '#b91c1c'; cx.fillRect(w * 0.55, h * 0.18, w * 0.4, 12); cx.fillStyle = '#e5e7eb'; cx.fillRect(w * 0.58, h * 0.26, 6, h * 0.56); cx.fillRect(w * 0.9, h * 0.26, 6, h * 0.56);
		cx.fillStyle = '#ef4444'; cx.strokeStyle = OL; cx.lineWidth = 2; cx.beginPath(); cx.roundRect(w * 0.66, h * 0.44, 22, 40, 3); cx.fill(); cx.stroke(); cx.fillStyle = '#fff'; cx.fillRect(w * 0.66 + 4, h * 0.44 + 6, 14, 10); // pump
		cx.save(); cx.translate(w * 0.24, h * 0.82); cx.scale(1.9, 1.9); drawHero(cx, 0, -32, 'big', 'army', 'stand', 1); cx.restore();
		drawPerson(cx, w * 0.82, h * 0.82, 1.7, 'soldier', { mood: sus >= 1 ? 'angry' : 'meh' }, t);
		if (sus) { cx.font = `900 14px ${font()}`; cx.textAlign = 'center'; cx.fillStyle = '#dc2626'; cx.fillText('؟'.repeat(sus), w * 0.82, h * 0.18); }
	};
	const meter = () => { put(el.querySelector('[data-d-sus]'), `شک مسئول پمپ ${'●'.repeat(sus)}${'○'.repeat(2 - sus)}`); };
	const ask = () => {
		const r = FUEL_Q[i];
		put(el.querySelector('[data-d-q]'), react ? `${react} ${r.q}` : r.q);
		el.querySelector('[data-d-opts]').innerHTML = shuffle(r.a.map((a, k) => [a, k])).map(([a, k]) => `<button type="button" class="kr-dlg__opt" data-k="${k}">${a[0]}</button>`).join('');
		meter();
	};
	el.addEventListener('click', (e) => {
		const b = e.target.closest('.kr-dlg__opt');
		if (!b || gate.paused || after) return;
		const a = FUEL_Q[i].a[Number(b.dataset.k)];
		if (a[1]) { sound && sound('coin'); react = 'آهان… باشه'; }
		else { sus++; sound && sound('wrong'); react = a[2]; }
		if (sus >= 2) { put(el.querySelector('[data-d-q]'), `${a[2]} برو بیرون!`); el.querySelector('[data-d-opts]').innerHTML = ''; meter(); after = () => { close(); done && done(false); }; wait = 1.6; return; }
		i++;
		if (i >= FUEL_Q.length) { put(el.querySelector('[data-d-q]'), 'باشه بابا، برو بزن… ⛽ باک پر شد!'); el.querySelector('[data-d-opts]').innerHTML = ''; sound && sound('level'); after = () => { close(); done && done(true, { sus }); }; wait = 1.5; return; }
		ask();
	});
	ask();
	const lp = loop(update, frame), off = numKeys(el, '.kr-dlg__opt');
	const close = () => { lp.stop(); off(); el.remove(); };
	close.pause = lp.pause; close.resume = lp.resume; close.answer = (k) => el.querySelector(`.kr-dlg__opt[data-k="${k}"]`)?.click();
	return close;
}

// chapter «بیورزونانس» (stages 107–109) — the very beginning: OCR puzzle → 25,000 articles → learning WordPress + boss Azizi
export const BIO_NAME = 'بیورزونانس';
export const BIO_STORY = [
	[
		{ scene: 'bio', mood: 'shock', cap: 'خیلی قبل از همه این‌ها: شرکت بیورزونانس. کوروش هم طراح سایت است و هم مترجم کتاب‌های پزشکی روسی. مائده و شایان هم آنجا هستند.', say: 'اسکن کتاب‌ها رو OCR کردم… این حروف روسی چرا قاطی شدن؟!' },
	],
	[
		{ scene: 'articles', mood: 'shock', cap: 'حالا حدود ۲۵ هزار مقاله باید روی سایت برود؛ بدون هیچ راهی برای آپلود یکجا. حسین هم مدام ایراد می‌گیرد.', say: 'یکی‌یکی؟! تا سال بعد طول می‌کشه…' },
	],
	[
		{ scene: 'azizi', mood: 'fire', cap: 'آقای عزیزی نتیجه می‌خواهد و امتحان می‌گیرد: سؤال وردپرسی می‌پرسد و سه بلوک جواب بالای سرت است. جواب درست را از زیر بزن تا اعتمادش ۱۰۰٪ شود. کتاب‌های مهارت توی مسیر کمکت می‌کنند.', say: 'بپرس! وردپرس رو یاد گرفتم.' },
	],
];
export const BIO_OUTRO = [
	{ scene: 'levelup', mood: 'happy', cap: 'وردپرس، PHP، جاوااسکریپت… کوروش حالا یک برنامه‌نویس واقعی است. و این شروع راهی بود که به پند پلاس رسید.', say: 'مرحله بعد: پند پلاس! 🚀' },
];

// chapter «پند پلاس» (stages 104–106): morning traffic & parking → Yousef's Trello QC storm → boss Mr. Bakhshi
export const PAND_NAME = 'پند پلاس';
export const PAND_STORY = [
	[
		{ scene: 'traffic', mood: 'fire', cap: 'آژانس تبلیغاتی پند، ساعت ۷:۲۰. اول مائده را سوار می‌کند، بعد شایان را… و باید قبل از ساعت ۸ برسند وگرنه تاخیر می‌خورند.', say: 'لایی می‌کشم، به موقع می‌رسیم!' },
	],
	[
		{ scene: 'trello', who: 'yousef', mood: 'happy', cap: 'یوسف از تیم UI/UX، QCها را تندتند در ترلو می‌فرستد. هر کارت را باید به ستون درستش بفرستی: UI، موبایل یا لینک و فرم… و هرچه تندتر ببندی، یوسف تندتر می‌فرستد.', say: 'یوسف: ببینم کی کم میاره' },
	],
	[
		{ scene: 'bakhshi', mood: 'fire', cap: 'آقای بخشی می‌خواهد هر سه را اخراج کند. با پریدن روی سرش چیزی درست نمی‌شود: شایان و یوسف بک‌لینک، کلمه کلیدی و سرعت پرت می‌کنند؛ جمعشان کن تا رتبه سایت به ۱ برسد. از برگه‌های «اخراج» فرار کن!', say: 'رتبه رو می‌بریم بالا. ببین!' },
	],
];
export const PAND_OUTRO = [
	{ scene: 'rank', mood: 'happy', cap: 'رتبه سایت رسید صفحه اول گوگل… و این بار آقای بخشی بود که وسایلش را جمع کرد و رفت.', say: 'شایان و یوسف: تیم‌ورک!' },
];
export const SIDE_OUTRO = [
	{ scene: 'meet', who: 'maedeh', mood: 'happy', cap: 'بالاخره رسید؛ با یک دسته گل و یک قول: امشب لپ‌تاپ تعطیل است.', say: 'این دفعه رو می‌بخشمت…' },
];

// end-of-chapter cutscene after the Kaleh lottery boss: the Makan year-end party
export const AWARD = [
	{ scene: 'party', mood: 'shock', cap: 'جشن پایان سال آژانس ماکان، در یک تالار شلوغ. بعد از کمپین ماست سون کاله، وقت اعلام بهترین کارمند سال است…', say: 'نگار: و بهترین کارمند امسال… کوروش! 👏' },
	{ scene: 'award', mood: 'happy', cap: 'کوروش روی سن می‌رود و تندیس را می‌گیرد. شایان، رفیقی که همیشه کمکش کرده، ردیف اول نشسته؛ مائده هم کنارش دست می‌زند.', say: 'می‌خوام از کسی تشکر کنم که همیشه پشتم بوده…' },
	{ scene: 'gaffe', mood: 'happy', cap: 'همه منتظر اسم شایان‌اند. کوروش (که از هیجان مهمانی حسابی گیج است) میکروفون را محکم می‌گیرد…', say: '…آقا محمدحسین! واقعاً ممنونم!' },
	{ scene: 'laugh', mood: 'shock', cap: 'سالن از خنده منفجر شد. محمدحسین هنوز نفهمیده برای چه تشکر شنیده، و شایان هنوز هم این را یادش می‌آورد.', say: 'شایان: من بودم که همه شب‌ها کمکت کردم!' },
];

const ease = (x) => { x = Math.min(1, Math.max(0, x)); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }; // easeOutBack
const hall = (c, w, h, t) => {
	const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1e1b4b'); g.addColorStop(1, '#4c1d95');
	c.fillStyle = g; c.fillRect(0, 0, w, h);
	for (let i = 0; i < 3; i++) { const x = w * (0.2 + i * 0.3); c.strokeStyle = '#fde68a'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 12); c.stroke(); for (let j = 0; j < 7; j++) { c.fillStyle = `rgba(253,230,138,${0.5 + Math.sin(t * 4 + j + i) * 0.4})`; c.beginPath(); c.arc(x + (j - 3) * 4, 15 + Math.abs(j - 3), 1.6, 0, 7); c.fill(); } }
	c.fillStyle = '#7c2d12'; c.fillRect(0, h * 0.62, w, h * 0.06); c.fillStyle = '#9a3412'; c.fillRect(0, h * 0.68, w, h); // stage
	c.fillStyle = '#b91c1c'; c.fillRect(0, 0, w * 0.06, h * 0.62); c.fillRect(w * 0.94, 0, w * 0.06, h * 0.62); // curtains
	c.save(); c.translate(w / 2, h * 0.14); c.fillStyle = '#facc15'; c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.roundRect(-70, -9, 140, 18, 4); c.fill(); c.stroke();
	c.fillStyle = OL; c.font = `900 10px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('جشن سالانه آژانس ماکان', 0, 1); c.restore();
};
const crowd = (c, w, h, t, laugh) => { for (let i = 0; i < 18; i++) { const x = (i / 17) * w, j = laugh ? Math.abs(Math.sin(t * 10 + i)) * 3 : 0; c.fillStyle = i % 2 ? '#1e1b4b' : '#312e81'; c.beginPath(); c.arc(x, h - 6 - j, 11, 0, 7); c.fill(); } };
const trophy = (c, x, y, k) => { c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#facc15'; c.strokeStyle = OL; c.lineWidth = 1; c.beginPath(); c.moveTo(-4, -10); c.lineTo(4, -10); c.quadraticCurveTo(4, -3, 0, -2); c.quadraticCurveTo(-4, -3, -4, -10); c.fill(); c.stroke(); c.fillRect(-0.8, -2, 1.6, 3); c.fillRect(-3, 1, 6, 1.8); c.strokeRect(-3, 1, 6, 1.8); c.restore(); };
const bug = (c, x, y, r, col = '#ef4444', t = 0) => drawBeetle(c, x, y + r * 0.9, r / 7.5, -1, t, col !== '#ef4444');
// comic sound-effect lettering with a pop-in
const sfx = (c, text, x, y, size, rot, fill, t) => {
	if (t <= 0) return;
	const k = ease(t * 4);
	c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k);
	drawText(c, text, 0, 0, size, fill, 'center', size * 0.32);
	c.restore();
};
const burst = (c, x, y, r, n, fill, t = 1, spin = 0) => {
	const k = ease(t * 4); if (k <= 0) return;
	c.save(); c.translate(x, y); c.rotate(spin); c.scale(k, k); c.beginPath();
	for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r * 0.62 : r * (0.92 + ((i * 37) % 10) / 60); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
	c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OL; c.stroke(); c.restore();
};
const speed = (c, w, h, cx, cy, col, t, radial) => {
	c.save(); c.strokeStyle = col; c.lineCap = 'round';
	for (let i = 0; i < 26; i++) {
		const seed = (i * 7919) % 97 / 97;
		if (radial) { const a = i / 26 * Math.PI * 2 + seed * 0.2, r0 = 40 + ((t * 300 + seed * 200) % 160); c.lineWidth = 1 + seed * 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.6); c.lineTo(cx + Math.cos(a) * (r0 + 30), cy + Math.sin(a) * (r0 + 30) * 0.6); c.stroke(); }
		else { const y = 10 + seed * (h - 40), x = w - ((t * 520 + i * 61) % (w + 120)); c.lineWidth = 1 + seed * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40 + seed * 50, y); c.stroke(); }
	}
	c.restore();
};
let dots = null;
const halftone = (c, w, h) => {
	if (!dots) { const d = document.createElement('canvas'); d.width = d.height = 6; const x = d.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.16)'; x.beginPath(); x.arc(3, 3, 1.1, 0, 7); x.fill(); dots = c.createPattern(d, 'repeat'); }
	const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#000'); g.addColorStop(0.45, 'rgba(0,0,0,0)');
	c.save(); c.fillStyle = dots; c.globalAlpha = 0.9; c.fillRect(0, 0, w, h * 0.5); c.restore();
	c.save(); c.globalAlpha = 0.18; c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
};
const laptop = (c, x, y, w, screen, t) => {
	const h = w * 0.62;
	c.lineWidth = 2; c.strokeStyle = OL;
	c.fillStyle = '#334155'; c.beginPath(); c.roundRect(x, y - h, w, h, 4); c.fill(); c.stroke();
	c.fillStyle = screen; c.fillRect(x + 4, y - h + 4, w - 8, h - 8);
	c.fillStyle = '#94a3b8'; c.beginPath(); c.roundRect(x - 6, y, w + 12, 5, 2); c.fill(); c.stroke();
	if (screen !== '#7f1d1d') { for (let i = 0; i < 5; i++) { c.fillStyle = ['#4ade80', '#fbbf24', '#93c5fd'][i % 3]; c.fillRect(x + 8 + (i % 2) * 6, y - h + 9 + i * 6, Math.min(w - 20, (w - 30) * (0.4 + ((i * 37) % 50) / 100) * Math.min(1, t * 2 - i * 0.2)), 2.5); } }
	else { c.fillStyle = '#fecaca'; c.font = `900 12px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ERROR 500', x + w / 2, y - h / 2 + (Math.sin(t * 30) > 0 ? 1 : -1)); }
};
const room = (c, w, h, red, t) => {
	const flash = red ? (Math.sin(t * 14) > 0 ? 1 : 0.7) : 1;
	const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, red ? `rgb(${110 * flash} 20 30)` : '#111a3a'); g.addColorStop(1, red ? '#1c0509' : '#0a1024');
	c.fillStyle = g; c.fillRect(0, 0, w, h);
	c.fillStyle = red ? '#5b1820' : '#1e2a5a'; c.fillRect(w * 0.06, h * 0.12, w * 0.24, h * 0.36);
	c.fillStyle = '#fef3c7'; c.beginPath(); c.arc(w * 0.12, h * 0.22, 7, 0, 7); c.fill();
	c.fillStyle = red ? '#2a0a0f' : '#0f172a'; c.fillRect(w * 0.175, h * 0.12, 3, h * 0.36);
	c.fillStyle = '#7c4a24'; c.fillRect(0, h * 0.8, w, 6); c.fillStyle = '#4a2a12'; c.fillRect(0, h * 0.8 + 6, w, h);
};
const desk = (c, w, h, red, t) => {
	c.fillStyle = '#a16207'; c.fillRect(w * 0.46, h * 0.6, w * 0.5, 8); c.fillStyle = OL; c.fillRect(w * 0.48, h * 0.6 + 8, 5, h * 0.2); c.fillRect(w * 0.92, h * 0.6 + 8, 5, h * 0.2);
	laptop(c, w * 0.62, h * 0.6, 74, red ? '#7f1d1d' : '#0b1220', t);
};
const rainFx = (c, w, h, t, a = 1) => {
	c.save(); c.strokeStyle = `rgba(191,219,254,${0.55 * a})`; c.lineWidth = 1;
	for (let i = 0; i < 60; i++) { const sd = (i * 7919) % 97 / 97, x = (i * 37 + t * 40) % (w + 20) - 10, y = (sd * h + t * 260) % (h + 20) - 10; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y + 9); c.stroke(); }
	c.restore();
};
const scroller = (c, w, h, wd, t, sp = 1) => {
	const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, wd.sky[0]); g.addColorStop(1, wd.sky[1]);
	c.fillStyle = g; c.fillRect(0, 0, w, h);
	if (wd.theme === 'night' || wd.theme === 'under') for (let i = 0; i < 22; i++) { c.fillStyle = `rgb(255 255 255 / ${0.3 + ((i * 7) % 5) / 10})`; c.fillRect(((i * 71) - t * 20 * sp) % w + (((i * 71) - t * 20 * sp) % w < 0 ? w : 0), (i * 29) % (h * 0.6), 2, 2); }
	// far layer: the world's landmark, scrolling slowly
	const off = (t * 30 * sp) % 160;
	for (let k = -1; k < 3; k++) {
		const x = k * 160 - off + 60;
		c.fillStyle = 'rgba(0,0,0,.14)';
		if (wd.theme === 'plains') { c.beginPath(); c.roundRect(x, h * 0.3, 70, 70, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 6, h * 0.3 + 10, 40, 5); c.fillRect(x + 6, h * 0.3 + 20, 55, 4); }
		else if (wd.theme === 'under') { c.fillRect(x, h * 0.25, 40, h * 0.55); for (let j = 0; j < 5; j++) { c.fillStyle = j % 2 ? '#22c55e' : '#38bdf8'; c.fillRect(x + 6, h * 0.29 + j * 12, 4, 3); } }
		else if (wd.theme === 'desert') { c.beginPath(); c.moveTo(x, h * 0.8); c.quadraticCurveTo(x + 60, h * 0.45, x + 130, h * 0.8); c.fill(); c.fillStyle = '#b45309'; c.fillText && c.fillRect(x + 50, h * 0.62, 3, 12); }
		else if (wd.theme === 'date') { c.fillRect(x, h * 0.42, 50, h * 0.38); c.beginPath(); c.moveTo(x - 4, h * 0.42); c.lineTo(x + 25, h * 0.28); c.lineTo(x + 54, h * 0.42); c.fill(); c.fillStyle = '#fde68a'; c.fillRect(x + 10, h * 0.5, 7, 8); c.fillRect(x + 32, h * 0.5, 7, 8); }
		else { c.fillRect(x + 10, h * 0.3, 26, h * 0.5); c.fillStyle = '#fbbf24'; c.fillRect(x + 16, h * 0.36, 5, 5); c.fillRect(x + 25, h * 0.48, 5, 5); }
	}
	c.fillStyle = wd.dirt; c.fillRect(0, h * 0.8, w, h); c.fillStyle = wd.top; c.fillRect(0, h * 0.8, w, 6); c.fillStyle = wd.topD; c.fillRect(0, h * 0.8 + 6, w, 2);
	c.fillStyle = wd.dirtD; for (let x = -((t * 140 * sp) % 32); x < w; x += 32) c.fillRect(x, h * 0.8 + 14, 10, 4);
};

/** manga close-up of Korosh's face with an emotion: tired | shock | fire | happy */
export function drawClose(c, w, h, mood, t, who) {
	c.save();
	c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
	const hx = 78, hy = 112; // head centre on this canvas
	if (mood === 'fire') speed(c, w, h, hx, hy, 'rgba(0,0,0,.85)', t, true);
	else if (mood === 'shock') { for (let i = 0; i < 26; i++) { const x = (i / 26) * w; c.fillStyle = '#111'; c.fillRect(x, 0, 2 + (i % 3), h * (0.35 + ((i * 37) % 10) / 40)); } }
	else if (mood === 'happy') { for (let i = 0; i < 9; i++) { const a = i * 0.7 + t, r = 50 + (i % 3) * 14; const x = hx + Math.cos(a) * r, y = hy + Math.sin(a) * r * 0.8; c.fillStyle = '#111'; c.save(); c.translate(x, y); c.rotate(t); c.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? 2 : 6; c.lineTo(Math.cos(k * Math.PI / 4) * rr, Math.sin(k * Math.PI / 4) * rr); } c.fill(); c.restore(); } }
	else halftone(c, w, h);
	if (who === 'yousef') {
		speed(c, w, h, 78, 110, 'rgba(0,0,0,.8)', t, true);
		drawYousef(c, 78, h + 22, 2.6, t, Math.abs(Math.sin(t * 9)));
		c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, w - 3, h - 3);
		c.restore();
		return;
	}
	if (who === 'maedeh') {
		if (mood === 'angry') { for (let i = 0; i < 26; i++) { c.fillStyle = '#111'; c.fillRect((i / 26) * w, 0, 2 + (i % 3), h * (0.3 + ((i * 37) % 10) / 40)); } }
		else for (let i = 0; i < 7; i++) { const u = (t * 0.3 + i / 7) % 1; heart(c, 20 + i * 20, h - u * h, 2.4, 1 - u); }
		drawMaedeh(c, 74, h + 92, 6, -1, mood === 'angry' ? 'angry' : 'happy', t);
		c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, w - 3, h - 3);
		c.restore();
		return;
	}
	const shake = mood === 'shock' ? Math.sin(t * 40) * 1.2 : 0;
	c.save(); c.translate(hx - 1.4 * 5 + shake, hy + 29.6 * 5); c.scale(5, 5);
	drawHero(c, 0, -32, 'big', 'none', 'stand', 1, 1, 1, null, 0, mood === 'tired' ? 1 : 0);
	c.restore();
	const ex = hx + 22, ey = hy - 8;
	if (mood === 'shock') {
		c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = 2;
		const d = (t * 30) % 20;
		c.beginPath(); c.moveTo(ex - 40, ey - 30 + d); c.quadraticCurveTo(ex - 47, ey - 18 + d, ex - 40, ey - 14 + d); c.quadraticCurveTo(ex - 33, ey - 18 + d, ex - 40, ey - 30 + d); c.fill(); c.stroke(); // sweat drop
		c.lineWidth = 2.5; [0, 1, 2].forEach((i) => { c.beginPath(); c.moveTo(ex + 18 + i * 8, ey - 22 - i * 3); c.lineTo(ex + 28 + i * 10, ey - 34 - i * 5); c.stroke(); }); // shock marks
	} else if (mood === 'fire') {
		c.strokeStyle = '#111'; c.lineWidth = 3;
		c.save(); c.translate(ex + 10, ey - 46); c.rotate(0.3); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { c.beginPath(); c.moveTo(a * 2, b * 2); c.quadraticCurveTo(a * 7, b * 1, a * 8, b * 8); c.stroke(); }); c.restore(); // anger vein
		c.fillStyle = '#fff'; c.beginPath(); c.moveTo(ex + 2, ey - 4); c.lineTo(ex + 14, ey - 9); c.lineTo(ex + 6, ey - 1); c.fill(); // glint on the lens
	} else if (mood === 'tired') {
		c.globalAlpha = 0.9; [0, 1, 2].forEach((i) => { const u = (t * 0.5 + i / 3) % 1; c.globalAlpha = 1 - u; c.font = `900 ${14 + i * 4}px ${font()}`; c.fillStyle = '#111'; c.fillText('z', 20 + u * 20, 60 - u * 40 + i * 10); }); c.globalAlpha = 1;
	}
	c.restore();
	// panel ink border inside the canvas edge
	c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, w - 3, h - 3);
}

/** draw one panel; t = seconds since the panel appeared (drives the action) */
export function drawPanel(c, w, h, panel, t, worlds) {

	c.save();
	c.clearRect(0, 0, w, h);
	const shake = (amp, until) => { const a = Math.max(0, amp * (1 - t / until)); if (a) c.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a); };
	const heroAt = (x, y = h * 0.8, frame = 'stand', face = 1, k = 2.3, shoot = 0, tired = panel.tired ?? 0, rot = 0) => {
		c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k);
		drawHero(c, 0, -32, 'big', 'none', frame, face, 1, 1, frame === 'stand' ? null : (t * 1.8) % 1, shoot, tired);
		c.restore();
	};
	const sc = panel.scene;
	if (sc === 'desk') {
		const z = 1 + Math.min(0.08, t * 0.02); c.translate(w / 2, h / 2); c.scale(z, z); c.translate(-w / 2, -h / 2); // slow push-in
		room(c, w, h, false, t); desk(c, w, h, false, t);
		heroAt(w * 0.3);
		sfx(c, 'تیک… تاک…', w * 0.86, h * 0.18, 13, 0.08, '#93c5fd', t - 0.3);
		if (panel.tired) [0, 1, 2].forEach((i) => { const u = (t * 0.6 + i / 3) % 1; c.globalAlpha = 1 - u; sfx(c, 'z', w * 0.36 + u * 20, h * 0.2 - u * 26, 10 + i * 3, 0, '#e2e8f0', 1); c.globalAlpha = 1; });
	} else if (sc === 'alarm') {
		shake(10, 0.9);
		room(c, w, h, true, t); desk(c, w, h, true, t);
		const pop = ease((t - 0.15) * 2.2);
		if (pop > 0) { c.save(); c.translate(w * 0.62 + 37, h * 0.42); c.scale(pop * 1.6, pop * 1.6); bug(c, 0, 0, 12, '#ef4444', t); c.restore(); }
		const jump = t < 0.6 ? Math.sin((t / 0.6) * Math.PI) * 22 : 0;
		heroAt(w * 0.26, h * 0.8 - jump, t < 0.6 ? 'jump' : 'stand', 1, 2.3, 0, 0, t < 0.6 ? -0.12 : 0);
		burst(c, w * 0.52, h * 0.22, 34, 11, '#fde047', t - 0.15, t * 0.5);
		sfx(c, 'کرش!', w * 0.52, h * 0.22, 26, -0.15, '#ef4444', t - 0.15);
	} else if (sc === 'army') {
		shake(5, 3);
		const g = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7); g.addColorStop(0, '#991b1b'); g.addColorStop(1, '#1c0509');
		c.fillStyle = g; c.fillRect(0, 0, w, h);
		c.save(); c.translate(w / 2, 0); c.rotate(t * 3); c.fillStyle = 'rgba(248,113,113,.18)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, w, -0.3, 0.3); c.fill(); c.restore(); // alarm beam
		c.save(); c.translate(w * 0.5, h * 0.52);
		c.fillStyle = '#475569'; c.strokeStyle = OL; c.lineWidth = 3; c.beginPath(); c.roundRect(-50, -17, 100, 34, 17); c.fill(); c.stroke();
		c.fillStyle = '#cbd5e1'; c.font = `900 15px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DEPLOY', 0, 1);
		const drop = Math.min(1, Math.max(0, (t - 0.9) * 5));
		c.translate(0, -60 * (1 - drop));
		c.fillStyle = '#fbbf24'; c.beginPath(); c.roundRect(-14, -12, 28, 22, 4); c.fill(); c.stroke(); c.beginPath(); c.arc(0, -12, 8, Math.PI, 0); c.lineWidth = 4; c.stroke();
		c.restore();
		const n = Math.min(22, Math.floor(2 + t * 12));
		for (let i = 0; i < n; i++) { const a = i * 2.39 + t * (i % 2 ? 0.7 : -0.5), rr = 46 + (i % 5) * 14 + Math.sin(t * 5 + i) * 4; bug(c, w / 2 + Math.cos(a) * rr * 1.7, h * 0.52 + Math.sin(a) * rr * 0.75, 6 + (i % 3) * 2.5, i % 4 ? '#ef4444' : '#a855f7', t + i); }
		if (drop >= 1) { burst(c, w * 0.5, h * 0.5 - 12, 26, 9, '#fef08a', t - 1.1); sfx(c, 'قفل شد!', w * 0.5, h * 0.18, 22, 0.08, '#fbbf24', t - 1.1); }
	} else if (sc === 'dive') {
		c.fillStyle = '#020617'; c.fillRect(0, 0, w, h);
		for (let i = 9; i > 0; i--) { c.strokeStyle = `hsl(${140 + i * 8 + t * 60} 80% ${30 + i * 4}%)`; c.lineWidth = 4; c.beginPath(); c.ellipse(w * 0.68, h * 0.5, i * 13 + Math.sin(t * 6 + i) * 3, i * 9, 0, 0, 7); c.stroke(); }
		speed(c, w, h, w * 0.68, h * 0.5, 'rgba(134,239,172,.55)', t, true);
		c.fillStyle = '#4ade80'; c.font = `700 10px ui-monospace,monospace`;
		for (let i = 0; i < 22; i++) { const x = (i * 53) % w, y = ((i * 37 + t * 90) % (h + 20)) - 10; c.fillText(i % 3 ? '1' : '{ }', x, y); }
		const u = (t % 2.6) / 2.6, k = 2.4 * (1 - u * 0.75);
		heroAt(w * (0.12 + u * 0.56), h * (0.75 - Math.sin(u * Math.PI) * 0.35 + u * 0.05), 'jump', 1, k, 0, 0, -0.4 - u * 2.5);
		sfx(c, 'شیرجه!', w * 0.3, h * 0.2, 24, -0.12, '#4ade80', t - 0.3);
	} else if (sc === 'phone') {
		room(c, w, h, false, t); desk(c, w, h, false, t);
		heroAt(w * 0.3, h * 0.8, 'stand', 1, 2.3, 0, 0.8);
		const buzz = Math.sin(t * 50) * (Math.sin(t * 3) > 0 ? 1.5 : 0);
		c.save(); c.translate(w * 0.52 + buzz, h * 0.6 - 7); c.fillStyle = '#0f172a'; c.strokeStyle = OL; c.lineWidth = 1.5; c.beginPath(); c.roundRect(-9, -15, 18, 15, 3); c.fill(); c.stroke();
		c.fillStyle = '#f472b6'; c.fillRect(-7, -13, 14, 11); c.fillStyle = '#fff'; c.font = `900 6px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(panel.phone || 'مائده', 0, -7.5); c.restore();
		if (Math.sin(t * 3) > 0) { c.strokeStyle = '#f8fafc'; c.lineWidth = 1.5; [-1, 1].forEach((d) => { c.beginPath(); c.arc(w * 0.52, h * 0.6 - 14, 14 + (t * 20) % 6, d > 0 ? -0.6 : Math.PI - 0.6, d > 0 ? 0.6 : Math.PI + 0.6); c.stroke(); }); }
		sfx(c, 'ززز… ززز…', w * 0.6, h * 0.24, 18, -0.1, '#f472b6', t - 0.2);
	} else if (sc === 'drive') {
		const wd = worlds[panel.car === '207' ? 6 : 4] || worlds[0];
		scroller(c, w, h, wd, t, 2.5);
		speed(c, w, h, 0, 0, 'rgba(255,255,255,.6)', t, false);
		drawL90(c, w * 0.36, h * 0.8 + 2, 2.2, t, true, panel.car);
		if (panel.car === '207') { const u = t % 1.6; if (u < 0.5) { burst(c, w * 0.78, h * 0.5, 30 + u * 40, 10, '#fb923c', u, u * 2); burst(c, w * 0.78, h * 0.5, 16 + u * 20, 8, '#fde047', u, -u * 2); } sfx(c, 'بـــوم!', w * 0.78, h * 0.3, 22, 0.15, '#f97316', u < 0.5 ? u : 0); }
		const cx2 = w * 0.92 - ((t * 60) % (w * 0.5));
		c.save(); c.translate(cx2, h * 0.8); c.fillStyle = '#facc15'; c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.roundRect(-22, -22, 44, 16, 4); c.fill(); c.stroke(); c.fillStyle = '#111'; c.beginPath(); c.arc(-12, -5, 5, 0, 7); c.arc(12, -5, 5, 0, 7); c.fill(); c.restore(); // taxi ahead
		sfx(c, 'ویــــژ!', w * 0.62, h * 0.22, 24, -0.12, '#f8fafc', t - 0.2);
		if (panel.car !== '207') sfx(c, 'بوق! بوق!', w * 0.86, h * 0.4, 13, 0.15, '#facc15', t - 0.9);
	} else if (sc === 'meet') {
		const wd = worlds[5] || worlds[0];
		scroller(c, w, h, wd, 0, 0);
		c.fillStyle = '#fef9c3'; c.beginPath(); c.arc(w * 0.85, h * 0.18, 12, 0, 7); c.fill();
		for (let i = 0; i < 16; i++) { const x = i * (w / 15), y = h * 0.12 + Math.sin(i * 0.8) * 4 + 6; c.fillStyle = ['#f472b6', '#fde047', '#60a5fa', '#4ade80'][i % 4]; c.globalAlpha = 0.6 + Math.sin(t * 4 + i) * 0.4; c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); c.globalAlpha = 1; }
		heroAt(w * 0.36, h * 0.8, 'stand', 1, 2.3, 0, 0);
		drawMaedeh(c, w * 0.66, h * 0.8, 2.3, -1, t < 0.8 ? 'angry' : 'happy', t);
		// bouquet
		c.save(); c.translate(w * 0.45, h * 0.5); ['#f43f5e', '#fb7185', '#e11d48'].forEach((col, i) => { c.fillStyle = col; c.strokeStyle = OL; c.lineWidth = 1; c.beginPath(); c.arc(i * 4 - 4, -4 - (i % 2) * 3, 3, 0, 7); c.fill(); c.stroke(); }); c.strokeStyle = '#15803d'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(-2, 10); c.stroke(); c.restore();
		burst(c, w * 0.55, h * 0.24, 22, 9, '#fbcfe8', t - 0.8, t);
		sfx(c, '💗', w * 0.55, h * 0.24, 20, 0, '#f43f5e', t - 0.8);
	} else if (sc === 'party' || sc === 'award' || sc === 'gaffe' || sc === 'laugh') {
		if (sc !== 'party') shake(sc === 'laugh' ? 5 : 0, 3);
		hall(c, w, h, t);
		const stageY = h * 0.66;
		if (sc === 'party') {
			c.fillStyle = 'rgba(254,249,195,.18)'; c.beginPath(); c.moveTo(w * 0.5, 0); c.lineTo(w * 0.36 + Math.sin(t * 2) * 30, stageY); c.lineTo(w * 0.64 + Math.sin(t * 2) * 30, stageY); c.fill(); // roaming spotlight
			person(c, w * 0.5, stageY, 1.5, { ...CAST.negar, mood: 'smile' }, t);
			c.fillStyle = '#334155'; c.fillRect(w * 0.5 + 9, stageY - 26, 2, 26); c.beginPath(); c.arc(w * 0.5 + 10, stageY - 28, 2.6, 0, 7); c.fill(); // mic stand
			crowd(c, w, h, t, false);
			sfx(c, 'دررررر…', w * 0.2, h * 0.32, 18, -0.15, '#fde047', t - 0.2);
			sfx(c, 'کوروش!', w * 0.8, h * 0.32, 20, 0.12, '#f472b6', t - 1);
		} else {
			c.fillStyle = 'rgba(254,249,195,.22)'; c.beginPath(); c.moveTo(w * 0.5, 0); c.lineTo(w * 0.34, stageY); c.lineTo(w * 0.62, stageY); c.fill();
			const c0 = c; c0.save(); c0.translate(w * 0.47, stageY); c0.scale(1.45, 1.45); drawHero(c0, 0, -32, 'big', 'none', 'stand', 1, 1, 1, null, sc === 'award' ? 0.6 : 0, 0); c0.restore();
			if (sc === 'award') trophy(c, w * 0.47 + 18, stageY - 32 + Math.sin(t * 3), 1.6);
			c.fillStyle = '#334155'; c.fillRect(w * 0.47 + 22, stageY - 24, 2, 24); c.beginPath(); c.arc(w * 0.47 + 23, stageY - 26, 2.6, 0, 7); c.fill();
			person(c, w * 0.72, stageY, 1.35, { ...CAST.negar, clap: sc === 'award', mood: sc === 'laugh' ? 'laugh' : sc === 'gaffe' ? 'shock' : 'smile' }, t);
			// front row
			const fy = h * 0.98;
			person(c, w * 0.2, fy, 1.5, { ...CAST.shayan, clap: sc === 'award', point: sc === 'gaffe', palm: sc === 'laugh', mood: sc === 'gaffe' ? 'shock' : sc === 'laugh' ? 'meh' : 'smile' }, t);
			drawMaedeh(c, w * 0.36, fy + 2, 1.1, 1, 'happy', t);
			person(c, w * 0.84, fy, 1.5, { ...CAST.mh, clap: sc === 'award', q: sc !== 'award', mood: sc === 'laugh' ? 'smile' : sc === 'gaffe' ? 'shock' : 'smile' }, t);
			if (sc === 'award') { for (let i = 0; i < 30; i++) { const sd = (i * 7919) % 101 / 101, y = ((t * (50 + sd * 50) + sd * h) % (h + 20)) - 10; c.fillStyle = `hsl(${i * 37} 90% 60%)`; c.fillRect((i * 47) % w, y, 3, 5); } sfx(c, '👏 تشویق!', w * 0.22, h * 0.3, 16, -0.12, '#fde047', t - 0.3); }
			if (sc === 'gaffe') { c.strokeStyle = 'rgba(254,249,195,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(w * 0.5, h * 0.05); c.lineTo(w * 0.84, h * 0.62); c.stroke(); burst(c, w * 0.84, h * 0.42, 20, 9, '#fde047', t - 0.6, t); sfx(c, '؟!', w * 0.84, h * 0.42, 18, 0.1, '#ef4444', t - 0.6); }
			if (sc === 'laugh') { crowd(c, w, h + 30, t, true); sfx(c, 'هاهاهاها', w * 0.5, h * 0.3, 24, -0.08, '#fde047', t - 0.1); sfx(c, 'قهقهه!', w * 0.16, h * 0.18, 13, -0.2, '#f472b6', t - 0.5); }
		}
	} else if (sc === 'zipper') {
		shake(6, 0.8);
		room(c, w, h, false, t);
		heroAt(w * 0.3, h * 0.8, 'stand', 1, 2.3, 0, 0);
		// laptop bag with the zipper splitting open, laptop sliding out
		c.save(); c.translate(w * 0.56, h * 0.62); c.rotate(-0.08);
		c.fillStyle = '#1f2937'; c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.roundRect(-34, -22, 68, 44, 6); c.fill(); c.stroke();
		c.strokeStyle = '#9ca3af'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= 12; i++) { const x = -30 + i * 5, open = i > 5 ? (i - 5) * 1.6 : 0; c.lineTo(x, -16 - open + (i % 2) * 2); } c.stroke();
		const slide = Math.min(1, t * 1.4);
		c.fillStyle = '#cbd5e1'; c.beginPath(); c.roundRect(4 + slide * 26, -34 - slide * 8, 40, 26, 3); c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke();
		c.restore();
		burst(c, w * 0.8, h * 0.3, 26, 10, '#fde047', t - 0.2, t);
		sfx(c, 'زیــپ… تق!', w * 0.8, h * 0.3, 18, 0.1, '#ef4444', t - 0.2);
	} else if (sc === 'shop') {
		const wd = worlds[7] || worlds[0];
		scroller(c, w, h, wd, 0, 0);
		c.fillStyle = '#78350f'; c.fillRect(w * 0.5, h * 0.22, w * 0.44, h * 0.58); c.strokeStyle = OL; c.lineWidth = 2; c.strokeRect(w * 0.5, h * 0.22, w * 0.44, h * 0.58);
		c.fillStyle = '#fde68a'; c.fillRect(w * 0.53, h * 0.36, w * 0.38, h * 0.3);
		c.fillStyle = '#7c2d12'; c.beginPath(); c.roundRect(w * 0.52, h * 0.12, w * 0.4, 16, 3); c.fill(); c.stroke();
		c.fillStyle = '#fff'; c.font = `900 9px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('تعمیر کیف و چمدان · منوچهری', w * 0.72, h * 0.12 + 8);
		person(c, w * 0.78, h * 0.8, 1.5, { skin: '#d6a27c', hair: '#e5e7eb', style: 'short', top: '#57534e', beard: true, mood: 'smile', name: 'استادکار' }, t);
		heroAt(w * 0.3, h * 0.8, 'stand', 1, 2.3, 0, 0);
		c.save(); c.translate(w * 0.62, h * 0.6); c.fillStyle = '#1f2937'; c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.roundRect(-18, -12, 36, 24, 4); c.fill(); c.stroke(); c.strokeStyle = '#fbbf24'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-14, -8); c.lineTo(14, -8); c.stroke(); c.restore();
		burst(c, w * 0.62, h * 0.4, 16, 8, '#fef08a', t - 0.5, t);
		sfx(c, 'زیپ ✓', w * 0.62, h * 0.4, 14, 0, '#16a34a', t - 0.5);
		rainFx(c, w, h, t, 0.5);
	} else if (sc === 'army' || sc === 'fuel' || sc === 'class' || sc === 'grade') {
		if (sc === 'class' || sc === 'grade') {
			c.fillStyle = '#fef3c7'; c.fillRect(0, 0, w, h); c.fillStyle = '#f8fafc'; c.strokeStyle = OL; c.lineWidth = 2; c.fillRect(w * 0.08, h * 0.1, w * 0.5, h * 0.42); c.strokeRect(w * 0.08, h * 0.1, w * 0.5, h * 0.42);
			c.fillStyle = '#1e40af'; c.font = '700 8px ui-monospace,monospace'; c.textAlign = 'left'; ['<?php', '$score = 100;', '// real: 130', 'echo "PASS";'].forEach((l, i) => c.fillText(l, w * 0.11, h * 0.18 + i * 11));
			c.fillStyle = '#a16207'; c.fillRect(0, h * 0.8, w, h);
			drawPerson(c, w * 0.78, h * 0.8, 1.9, 'ostad', { mood: sc === 'grade' ? 'laugh' : 'smile' }, t);
			heroAt(w * 0.4, h * 0.8, 'stand', 1, 1.9, 0, sc === 'class' ? 0.5 : 0);
			if (sc === 'grade') { c.save(); c.translate(w * 0.62, h * 0.42); c.rotate(-0.12); c.fillStyle = '#fff'; c.strokeStyle = OL; c.lineWidth = 1.5; c.fillRect(-20, -14, 40, 28); c.strokeRect(-20, -14, 40, 28); c.fillStyle = '#16a34a'; c.font = `900 11px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('۱۰۰/۱۰۰', 0, -2); c.fillStyle = '#dc2626'; c.font = `900 7px ${font()}`; c.fillText('(۱۳۰!)', 0, 8); c.restore(); burst(c, w * 0.62, h * 0.2, 20, 9, '#fde047', t - 0.4, t); sfx(c, '۱۰۰!', w * 0.62, h * 0.2, 16, 0.1, '#16a34a', t - 0.4); }
			else sfx(c, 'فردا شب؟!', w * 0.78, h * 0.18, 14, 0.08, '#1e40af', t - 0.5);
		} else {
			const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, sc === 'fuel' ? '#fcd34d' : '#bae6fd'); g.addColorStop(1, '#fef3c7'); c.fillStyle = g; c.fillRect(0, 0, w, h);
			c.fillStyle = '#a8a29e'; c.fillRect(0, h * 0.8, w, h);
			// garrison gate: two posts, a striped barrier and a sentry booth (no insignia)
			c.fillStyle = '#d6d3d1'; c.strokeStyle = OL; c.lineWidth = 2; c.fillRect(w * 0.56, h * 0.3, 12, h * 0.5); c.strokeRect(w * 0.56, h * 0.3, 12, h * 0.5); c.fillRect(w * 0.92, h * 0.3, 12, h * 0.5); c.strokeRect(w * 0.92, h * 0.3, 12, h * 0.5);
			c.save(); c.translate(w * 0.6, h * 0.55); c.rotate(sc === 'army' ? -Math.min(0.8, t * 0.6) : 0); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : '#dc2626'; c.fillRect(i * 13, -3, 13, 6); } c.strokeRect(0, -3, 104, 6); c.restore();
			c.fillStyle = '#4d5d3a'; c.fillRect(w * 0.74, h * 0.4, 30, h * 0.4); c.strokeRect(w * 0.74, h * 0.4, 30, h * 0.4); c.fillStyle = '#bae6fd'; c.fillRect(w * 0.74 + 5, h * 0.46, 20, 12);
			c.fillStyle = OL; c.font = `900 9px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sc === 'fuel' ? 'پادگان شهریار' : 'پادگان', w * 0.75, h * 0.24);
			c.save(); c.translate(w * 0.32, h * 0.8); c.scale(2, 2); drawHero(c, 0, -32, 'big', 'army', sc === 'army' ? 'run1' : 'stand', 1, 1, 1, sc === 'army' ? (t * 1.8) % 1 : null); c.restore();
			if (sc === 'army') { for (let i = 0; i < 3; i++) { c.save(); c.translate(w * 0.18 + i * 14, h * 0.32 - Math.sin(t * 3 + i) * 4); c.rotate(-0.2 + i * 0.2); c.fillStyle = '#fef3c7'; c.strokeStyle = OL; c.lineWidth = 1.2; c.fillRect(-8, -5, 16, 10); c.strokeRect(-8, -5, 16, 10); c.beginPath(); c.moveTo(-8, -5); c.lineTo(0, 1); c.lineTo(8, -5); c.stroke(); c.restore(); } sfx(c, 'ماموریت غیرممکن!', w * 0.36, h * 0.12, 15, -0.06, '#dc2626', t - 0.3); }
			else { drawPerson(c, w * 0.66, h * 0.8, 1.7, 'soldier', { mood: 'meh' }, t); sfx(c, '⛽ ؟', w * 0.5, h * 0.2, 18, 0.1, '#b91c1c', t - 0.3); }
		}
	} else if (sc === 'bio' || sc === 'articles' || sc === 'azizi' || sc === 'levelup') {
		const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ecfdf5'); g.addColorStop(1, '#a7f3d0'); c.fillStyle = g; c.fillRect(0, 0, w, h);
		c.fillStyle = '#6ee7b7'; c.fillRect(0, h * 0.8, w, h); c.fillStyle = '#065f46'; c.font = `900 10px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('شرکت بیورزونانس', w * 0.5, h * 0.07);
		if (sc === 'bio') {
			c.fillStyle = '#a16207'; c.fillRect(w * 0.08, h * 0.58, w * 0.36, 7);
			for (let i = 0; i < 4; i++) { c.fillStyle = ['#dc2626', '#1d4ed8', '#15803d', '#7c3aed'][i]; c.fillRect(w * 0.1 + i * 13, h * 0.58 - 26 - (i % 2) * 4, 11, 26 + (i % 2) * 4); c.fillStyle = '#fff'; c.font = `900 6px serif`; c.fillText('РУС', w * 0.1 + i * 13 + 5.5, h * 0.58 - 12); }
			laptop(c, w * 0.3, h * 0.58, 50, '#0b1220', t);
			heroAt(w * 0.22, h * 0.8, 'stand', 1, 1.9, 0, 0.4);
			drawMaedeh(c, w * 0.62, h * 0.8, 1.5, -1, 'happy', t);
			drawPerson(c, w * 0.82, h * 0.8, 1.6, 'shayan2', { mood: 'smile' }, t);
			sfx(c, 'Б → 6 ?!', w * 0.36, h * 0.24, 16, -0.1, '#ef4444', t - 0.4);
		} else if (sc === 'articles') {
			for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#f8fafc' : '#e2e8f0'; c.strokeStyle = OL; c.lineWidth = 1; const x = w * 0.5 + Math.sin(i) * 6, y = h * 0.78 - i * 9; c.fillRect(x - 40, y, 80, 8); c.strokeRect(x - 40, y, 80, 8); }
			sfx(c, '۲۵٬۰۰۰ مقاله', w * 0.5, h * 0.18, 18, -0.05, '#0f766e', t - 0.2);
			heroAt(w * 0.24, h * 0.8, 'stand', 1, 1.9, 0, 0.6);
			drawPerson(c, w * 0.8, h * 0.8, 1.7, 'hossein', { mood: 'angry' }, t);
			sfx(c, 'هنوز تموم نشده؟!', w * 0.8, h * 0.32, 12, 0.08, '#dc2626', t - 0.8);
		} else if (sc === 'azizi') {
			drawPerson(c, w * 0.76, h * 0.8, 2, 'azizi', { mood: 'angry' }, t);
			heroAt(w * 0.26, h * 0.8, 'stand', 1, 2, 0, 0);
			['WP', 'PHP', 'JS'].forEach((b, i) => { c.save(); c.translate(w * 0.42 + i * 16, h * 0.62 - i * 4); c.rotate(-0.1 + i * 0.1); c.fillStyle = ['#2563eb', '#7c3aed', '#ca8a04'][i]; c.strokeStyle = OL; c.lineWidth = 1.2; c.fillRect(-7, -10, 14, 20); c.strokeRect(-7, -10, 14, 20); c.fillStyle = '#fff'; c.font = `900 5px ${font()}`; c.fillText(b, 0, 0); c.restore(); });
			sfx(c, 'نتیجه می‌خوام!', w * 0.76, h * 0.2, 15, 0.08, '#dc2626', t - 0.3);
		} else {
			speed(c, w, h, w * 0.3, h * 0.55, 'rgba(16,185,129,.6)', t, true);
			heroAt(w * 0.3, h * 0.8 - Math.abs(Math.sin(t * 4)) * 8, 'jump', 1, 2.1, 0.8, 0);
			['WP', 'PHP', 'JS', 'SQL', 'CSS'].forEach((b, i) => { const a = t * 1.5 + i * 1.256, x = w * 0.3 + Math.cos(a) * 70, y = h * 0.45 + Math.sin(a) * 34; c.fillStyle = '#fff'; c.strokeStyle = OL; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x - 14, y - 8, 28, 16, 4); c.fill(); c.stroke(); c.fillStyle = '#047857'; c.font = `900 8px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b, x, y + 0.5); });
			sfx(c, 'لول آپ!', w * 0.74, h * 0.3, 22, -0.1, '#10b981', t - 0.3);
		}
	} else if (sc === 'bazaar') {
		const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fcd34d'); g.addColorStop(1, '#fde68a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
		for (let i = 0; i < 4; i++) { const x = i * 84 - 10; c.fillStyle = ['#b45309', '#92400e', '#78350f', '#a16207'][i]; c.fillRect(x, 20, 78, 90); c.fillStyle = '#7f1d1d'; c.fillRect(x, 20, 78, 10); c.fillStyle = '#fef3c7'; c.fillRect(x + 6, 36, 66, 60); for (let j = 0; j < 3; j++) { c.save(); c.translate(x + 18 + j * 20, 70); c.fillStyle = ['#1f2937', '#be185d', '#0f766e'][(i + j) % 3]; c.strokeStyle = OL; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-7, -6); c.lineTo(7, -6); c.lineTo(8, 6); c.lineTo(-8, 6); c.closePath(); c.fill(); c.stroke(); c.restore(); } }
		c.fillStyle = '#a8a29e'; c.fillRect(0, h * 0.8, w, h);
		heroAt(w * 0.32, h * 0.8, 'stand', 1, 1.9, 0, 0); drawPerson(c, w * 0.62, h * 0.8, 1.7, 'mh', { mood: 'smile', name: 'فروشنده', hair: '#57534e', style: 'bald', stache: true, top: '#78350f' }, t);
		sfx(c, 'چند؟!', w * 0.62, h * 0.18, 18, 0.1, '#7c2d12', t - 0.3);
		sfx(c, 'پایین بهارستان', w * 0.22, h * 0.1, 11, -0.05, '#fff', t - 0.1);
	} else if (sc === 'studio') {
		c.fillStyle = '#e0e7ff'; c.fillRect(0, 0, w * 0.5, h);
		const g = c.createRadialGradient(w * 0.75, h * 0.5, 4, w * 0.75, h * 0.5, w * 0.4); g.addColorStop(0, '#fff'); g.addColorStop(1, '#d6b98c'); c.fillStyle = g; c.fillRect(w * 0.5, 0, w * 0.5, h);
		c.strokeStyle = OL; c.lineWidth = 3; c.beginPath(); c.moveTo(w * 0.5, 0); c.lineTo(w * 0.5, h); c.stroke();
		[[w * 0.25, 1.6], [w * 0.75, 2]].forEach(([x, k2]) => { c.save(); c.translate(x, h * 0.6); c.scale(k2, k2); c.fillStyle = '#111827'; c.strokeStyle = OL; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-11, -8); c.lineTo(11, -8); c.lineTo(13, 8); c.lineTo(-13, 8); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-5, -8); c.quadraticCurveTo(0, -17, 5, -8); c.stroke(); c.restore(); });
		sfx(c, 'قبل', w * 0.25, h * 0.14, 13, -0.05, '#475569', t - 0.1); sfx(c, 'بعد ✨', w * 0.75, h * 0.14, 15, 0.05, '#ca8a04', t - 0.5);
	} else if (sc === 'bam') {
		const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b1033'); g.addColorStop(1, '#4c1d95'); c.fillStyle = g; c.fillRect(0, 0, w, h);
		for (let i = 0; i < 40; i++) { c.fillStyle = '#fde68a'; c.fillRect((i * 37) % w, h * 0.42 + ((i * 53) % 30), 2, 2); }
		c.fillStyle = '#1e1b4b'; for (let i = 0; i < 22; i++) { const bh = 20 + ((i * 41) % 40); c.fillRect(i * 16, h * 0.62 - bh, 14, bh); }
		c.fillStyle = '#1e293b'; c.fillRect(0, h * 0.62, w, h);
		for (let i = 0; i < 30; i++) { const x = (i * 11) % w, y = h * 0.86 + Math.sin(i + t * 4) * 2; c.fillStyle = i % 3 ? '#334155' : '#475569'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); if (i % 4 === 0) { c.fillStyle = '#93c5fd'; c.fillRect(x - 1.5, y - 14, 3, 5); } }
		heroAt(w * 0.4, h * 0.78, 'stand', 1, 1.6, 0, 0); drawPerson(c, w * 0.55, h * 0.78, 1.5, 'negar', { mood: 'shock' }, t);
		c.fillStyle = '#f8fafc'; c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.roundRect(w * 0.66, h * 0.2, w * 0.28, h * 0.3, 4); c.fill(); c.stroke(); c.fillStyle = '#ef4444'; c.beginPath(); c.arc(w * 0.69, h * 0.25, 3, 0, 7); c.fill(); c.fillStyle = OL; c.font = `900 8px ${font()}`; c.textAlign = 'center'; c.fillText('LIVE · قرعه‌کشی', w * 0.8, h * 0.36);
		sfx(c, 'هــــو!', w * 0.2, h * 0.3, 16, -0.1, '#fde047', t - 0.3);
	} else if (sc === 'akhgari') {
		hall(c, w, h, t);
		drawPerson(c, w * 0.7, h * 0.66, 1.6, 'akhgari', { mood: 'smile' }, t);
		heroAt(w * 0.3, h * 0.66, 'stand', 1, 1.6, 0, 0.3); drawPerson(c, w * 0.45, h * 0.66, 1.4, 'negar', { mood: 'shock' }, t);
		sfx(c, '۳۰ قرعه‌کشی!', w * 0.7, h * 0.2, 16, 0.08, '#fde047', t - 0.4);
	} else if (sc === 'traffic') {
		shake(2, 9);
		const wd = worlds[8] || worlds[4];
		scroller(c, w, h, wd, 0, 0);
		for (let i = 0; i < 6; i++) { const x = i * 62 - 20 + Math.sin(t * 2 + i) * 1.5; c.fillStyle = ['#facc15', '#e2e8f0', '#94a3b8', '#facc15', '#ef4444', '#e2e8f0'][i]; c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.roundRect(x, h * 0.8 - 20, 48, 15, 4); c.fill(); c.stroke(); c.fillStyle = '#111'; c.beginPath(); c.arc(x + 10, h * 0.8 - 4, 5, 0, 7); c.arc(x + 38, h * 0.8 - 4, 5, 0, 7); c.fill(); }
		drawL90(c, w * 0.45, h * 0.8 + 2, 1.7, t, false);
		c.fillStyle = '#1d4ed8'; c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.roundRect(w * 0.82, h * 0.18, 34, 34, 4); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.font = `900 22px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('P', w * 0.82 + 17, h * 0.18 + 18);
		sfx(c, 'پر است!', w * 0.86, h * 0.48, 13, 0.12, '#ef4444', t - 0.5);
		sfx(c, '۸:۵۵', w * 0.14, h * 0.2, 20, -0.08, '#fde047', t - 0.1);
		sfx(c, 'بوق! بوق!', w * 0.5, h * 0.32, 18, 0.06, '#f8fafc', t - 0.3);
	} else if (sc === 'trello') {
		c.fillStyle = '#0ea5e9'; c.fillRect(0, 0, w, h);
		['To Do', 'QC', 'Done'].forEach((col, i) => { const x = w * 0.18 + i * w * 0.22; c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.roundRect(x, h * 0.1, w * 0.19, h * 0.62, 5); c.fill(); c.fillStyle = '#0f172a'; c.font = `900 9px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(col, x + w * 0.095, h * 0.16); for (let j = 0; j < 4; j++) { c.fillStyle = ['#fca5a5', '#fde68a', '#86efac'][i]; c.fillRect(x + 5, h * 0.22 + j * 16, w * 0.19 - 10, 11); } });
		for (let i = 0; i < 6; i++) { const u = (t * 1.6 + i / 6) % 1, x = w * 0.08 + u * w * 0.72, y = h * 0.3 + Math.sin(u * Math.PI) * -30 + i * 6; c.save(); c.translate(x, y); c.rotate(u * 3); c.fillStyle = '#fff'; c.strokeStyle = OL; c.lineWidth = 1.2; c.beginPath(); c.roundRect(-9, -6, 18, 12, 2); c.fill(); c.stroke(); c.fillStyle = '#ef4444'; c.fillRect(-7, -4, 6, 2); c.restore(); }
		drawPerson(c, w * 0.08, h * 0.98, 1.4, 'yousef', { mood: 'smile' }, t);
		heroAt(w * 0.9, h * 0.98, 'stand', -1, 1.7, 0.5, 0);
		sfx(c, 'QC: ۹۸… ۹۹… ۱۰۰!', w * 0.5, h * 0.86, 15, -0.04, '#fde047', t - 0.2);
		sfx(c, 'تق تق تق', w * 0.78, h * 0.08, 12, 0.1, '#fff', t - 0.5);
	} else if (sc === 'bakhshi' || sc === 'rank') {
		const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e2e8f0'); g.addColorStop(1, '#94a3b8'); c.fillStyle = g; c.fillRect(0, 0, w, h);
		c.fillStyle = '#cbd5e1'; c.fillRect(w * 0.05, h * 0.1, w * 0.3, h * 0.38); c.fillStyle = '#64748b'; c.fillRect(0, h * 0.8, w, h);
		c.fillStyle = '#1e293b'; c.font = `900 10px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('آژانس تبلیغاتی پند', w * 0.2, h * 0.07);
		if (sc === 'bakhshi') {
			shake(4, 1);
			drawPerson(c, w * 0.78, h * 0.8, 1.9, 'bakhshi', { mood: 'angry' }, t);
			c.save(); c.translate(w * 0.66, h * 0.44); c.rotate(-0.15); c.fillStyle = '#fff'; c.strokeStyle = OL; c.lineWidth = 1.5; c.beginPath(); c.rect(-14, -18, 28, 34); c.fill(); c.stroke(); c.fillStyle = '#dc2626'; c.font = `900 9px ${font()}`; c.fillText('اخراج!', 0, -6); c.fillStyle = '#94a3b8'; for (let i = 0; i < 3; i++) c.fillRect(-10, 2 + i * 5, 20, 2); c.restore();
			heroAt(w * 0.16, h * 0.8, 'stand', 1, 2, 0, 0);
			drawPerson(c, w * 0.32, h * 0.8, 1.5, 'shayan', { mood: 'shock' }, t);
			drawPerson(c, w * 0.45, h * 0.8, 1.5, 'yousef', { mood: 'shock' }, t);
			burst(c, w * 0.66, h * 0.2, 22, 10, '#fecaca', t - 0.3, t);
			sfx(c, 'اخراجید!', w * 0.66, h * 0.2, 16, 0.1, '#dc2626', t - 0.3);
		} else {
			// ranking chart shooting up to #1
			c.strokeStyle = '#16a34a'; c.lineWidth = 3; c.beginPath(); const k = Math.min(1, t * 0.8);
			for (let i = 0; i <= 20 * k; i++) { const x = w * 0.08 + (i / 20) * w * 0.26, y = h * 0.44 - Math.pow(i / 20, 2) * h * 0.3; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
			if (k >= 1) { burst(c, w * 0.34, h * 0.14, 16, 9, '#fde047', t - 1.25, t); sfx(c, '#1', w * 0.34, h * 0.14, 14, 0, '#16a34a', t - 1.25); }
			const leave = Math.min(1, t * 0.35);
			drawPerson(c, w * (0.7 + leave * 0.35), h * 0.8, 1.7, 'bakhshi', { mood: 'meh' }, t);
			c.fillStyle = '#a16207'; c.strokeStyle = OL; c.lineWidth = 1.5; c.beginPath(); c.rect(w * (0.7 + leave * 0.35) - 12, h * 0.8 - 30, 24, 14); c.fill(); c.stroke(); // carrying a box
			heroAt(w * 0.36, h * 0.8 - Math.abs(Math.sin(t * 5)) * 6, 'jump', 1, 1.9, 0.8, 0);
			drawPerson(c, w * 0.5, h * 0.8, 1.5, 'shayan', { mood: 'laugh', clap: true }, t);
			drawPerson(c, w * 0.6, h * 0.8, 1.5, 'yousef', { mood: 'laugh', clap: true }, t);
			sfx(c, 'صفحه اول گوگل!', w * 0.5, h * 0.3, 18, -0.06, '#16a34a', t - 0.6);
		}
	} else if (sc === 'win') {
		const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fde68a'); g.addColorStop(1, '#fb923c');
		c.fillStyle = g; c.fillRect(0, 0, w, h);
		for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + t * 0.4; c.strokeStyle = 'rgb(255 255 255 / 0.35)'; c.lineWidth = 7; c.beginPath(); c.moveTo(w * 0.66, h * 0.42); c.lineTo(w * 0.66 + Math.cos(a) * w, h * 0.42 + Math.sin(a) * w); c.stroke(); }
		burst(c, w * 0.66, h * 0.42, 62, 14, '#fef08a', t, t * 0.3);
		c.save(); c.translate(w * 0.66, h * 0.42); const pr = t > 0.5 && t < 0.7 ? 0.9 : 1; c.scale(pr, pr);
		c.fillStyle = '#22c55e'; c.strokeStyle = OL; c.lineWidth = 3; c.beginPath(); c.roundRect(-52, -18, 104, 36, 18); c.fill(); c.stroke();
		c.fillStyle = '#fff'; c.font = `900 15px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DEPLOY ✓', 0, 1); c.restore();
		for (let i = 0; i < 40; i++) { const sd = (i * 7919) % 101 / 101, y = ((t * (60 + sd * 60) + sd * h) % (h + 20)) - 10; c.fillStyle = `hsl(${i * 37} 90% 55%)`; c.save(); c.translate((i * 47) % w, y); c.rotate(t * 4 + i); c.fillRect(-3, -1.5, 6, 3); c.restore(); }
		c.fillStyle = '#16a34a'; c.fillRect(0, h * 0.8, w, h);
		const hop = Math.abs(Math.sin(t * 5)) * 14;
		heroAt(w * 0.24, h * 0.8 - hop, hop > 3 ? 'jump' : 'stand', 1, 2.3, 0.8, 0);
		sfx(c, 'دیپلوی شد!', w * 0.66, h * 0.15, 22, -0.06, '#22c55e', t - 0.4);
	} else if (panel.boss) {
		// VS face-off: diagonal split, hero vs boss
		shake(8, 1.2);
		const wd = worlds[panel.world];
		c.fillStyle = wd.sky[0]; c.fillRect(0, 0, w, h);
		c.save(); c.beginPath(); c.moveTo(w * 0.55, 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(w * 0.42, h); c.closePath(); c.clip();
		c.fillStyle = '#1c0509'; c.fillRect(0, 0, w, h); speed(c, w, h, w * 0.78, h * 0.5, 'rgba(244,63,94,.4)', t, true);
		const grow = 0.7 + ease(t * 1.5) * 0.3, r = 46 * grow;
		c.fillStyle = '#0b0b0e'; c.beginPath(); c.ellipse(w * 0.8, h * 0.66, r * 1.25, r, 0, 0, 7); c.fill();
		for (let i = -2; i <= 2; i++) { c.strokeStyle = '#0b0b0e'; c.lineWidth = 4; c.beginPath(); c.moveTo(w * 0.8 + i * 14, h * 0.66 + r * 0.6); c.lineTo(w * 0.8 + i * 20, h * 0.66 + r + 10); c.stroke(); }
		c.fillStyle = '#f43f5e'; [-1, 1].forEach((k) => { c.beginPath(); c.ellipse(w * 0.8 + k * 16, h * 0.6, 7, 3 + Math.abs(Math.sin(t * 3)) * 3, k * 0.3, 0, 7); c.fill(); });
		c.restore();
		c.save(); c.beginPath(); c.moveTo(0, 0); c.lineTo(w * 0.55, 0); c.lineTo(w * 0.42, h); c.lineTo(0, h); c.closePath(); c.clip();
		speed(c, w, h, w * 0.2, h * 0.5, 'rgba(255,255,255,.5)', t, true);
		heroAt(w * 0.2 + (1 - ease(t * 2)) * -60, h * 0.95, 'stand', 1, 2.7, 0.7, 0);
		c.restore();
		c.strokeStyle = OL; c.lineWidth = 5; c.beginPath(); c.moveTo(w * 0.55, 0); c.lineTo(w * 0.42, h); c.stroke();
		burst(c, w * 0.49, h * 0.42, 28, 10, '#fde047', t - 0.2, t);
		sfx(c, 'VS', w * 0.49, h * 0.43, 24, -0.1, '#ef4444', t - 0.2);
		sfx(c, worlds[panel.world].bossName, w * 0.76, h * 0.88, 13, -0.04, '#fca5a5', t - 0.5);
	} else {
		// run-and-gun: world scrolls, Korosh runs and blasts a bug with code
		const wd = worlds[panel.world];
		scroller(c, w, h, wd, t, 1);
		speed(c, w, h, 0, 0, 'rgba(255,255,255,.55)', t, false);
		const cyc = t % 2.2, hit = cyc > 0.75;
		const bx = w * 0.78 - cyc * 20, by = h * 0.8 - 10 - Math.abs(Math.sin(t * 6)) * 6;
		if (!hit) bug(c, bx, by, 10, '#ef4444', t);
		if (cyc > 0.35 && !hit) { const u = (cyc - 0.35) / 0.4, x = w * 0.33 + (bx - w * 0.33) * u; c.font = `900 14px ui-monospace,monospace`; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = OL; c.strokeText('</>', x, h * 0.62); c.fillStyle = '#22d3ee'; c.fillText('</>', x, h * 0.62); }
		if (hit && cyc < 1.6) { burst(c, bx, by - 6, 24, 9, '#fde047', (cyc - 0.75), cyc * 3); sfx(c, 'پاق!', bx, by - 8, 18, 0.2, '#f97316', cyc - 0.75); }
		bug(c, w * 0.95 - (t * 30) % 60, h * 0.8 - 8, 7, '#a855f7', t + 2);
		heroAt(w * 0.22, h * 0.8 - Math.abs(Math.sin(t * 9)) * 3, 'run1', 1, 2.2, cyc > 0.3 && cyc < 0.6 ? 1 : 0, 0);
		if (wd.theme === 'rain') rainFx(c, w, h, t);
	}
	c.restore();
	halftone(c, w, h);
}

/* ---------------- OCR puzzle (thinking stage): find the characters OCR swapped for look-alikes ---------------- */
const OCR_LINES = [
	['биорезонансная терапия', 'درمان بیورزونانس'], ['медицинская книга', 'کتاب پزشکی'], ['иммунная система', 'سیستم ایمنی'],
	['кровяное давление', 'فشار خون'], ['головная боль', 'سردرد'], ['диагностика организма', 'تشخیص وضعیت بدن'], ['частота колебаний', 'فرکانس نوسان'],
];
const LOOKALIKE = { о: '0', з: '3', б: '6', ч: '4', и: 'u', п: 'n', г: 'r', т: '7', а: '@', л: 'JI' };
/**
 * Two phases: 1) scan — press «اسکن» while the sliding page is inside the green zone (3 pages);
 * 2) OCR check — the book line (correct) sits above the OCR output; tap the characters that differ.
 * Returns close(); done(points, passed).
 */
export function showOCR(host, { done, sound }) {
	const PAGES = 4, SEC = 25;
	const lines = shuffle(OCR_LINES).slice(0, PAGES);
	const el = document.createElement('div');
	el.className = 'kr-comic kr-ocr';
	el.innerHTML = `<div class="kr-comic__box"><p class="kr-comic__k">بیورزونانس · اسکن و OCR کتاب پزشکی روسی</p>
		<div class="kr-ocr__page" data-o-body></div>
		<div class="kr-comic__bar"><span class="kr-comic__dots" data-o-score></span><button type="button" class="kr-comic__go" data-o-act></button></div></div>`;
	host.appendChild(el);
	const $ = (q) => el.querySelector(q), body = $('[data-o-body]'), act = $('[data-o-act]');
	let phase = 'scan', pts = 0, found = 0, total = 0, wait = 0, after = null;
	const later = (sec, fn) => { wait = sec; after = fn; };
	const score = () => { put($('[data-o-score]'), `امتیاز ${fa(pts)}`); };
	// ---- phase 1: scanning
	let scanned = 0, pos = 0, dir = 1, speed = 0.55;
	const scanUI = () => {
		body.innerHTML = rich(`<p class="kr-ocr__meta"><span>📠 مرحله ۱: اسکن کتاب</span><span data-o-cnt>${fa(scanned)} از ۳ صفحه</span></p>
			<div class="kr-ocr__scan"><i class="kr-ocr__zone"></i><span class="kr-ocr__sheet" data-o-sheet>${svg('book')}</span><i class="kr-ocr__light"></i></div>
			<p class="kr-ocr__hint">صفحه کتاب جلوی اسکنر جابه‌جا می‌شود؛ وقتی داخل نوار سبز است «اسکن!» را بزن (یا Space).</p>`);
		put(act, '📠 اسکن!');
	};
	const doScan = () => {
		if (scanned >= 3 || gate.paused) return; // extra taps after the last page
		if (Math.abs(pos - 0.5) < 0.11) { scanned++; pts += 200; speed += 0.18; sound && sound('coin'); el.querySelector('.kr-ocr__scan').classList.add('is-hit'); setTimeout(() => el.querySelector('.kr-ocr__scan') && el.querySelector('.kr-ocr__scan').classList.remove('is-hit'), 250); }
		else { pts = Math.max(0, pts - 50); sound && sound('wrong'); const sh = $('[data-o-sheet]'); sh.classList.remove('is-blur'); void sh.offsetWidth; sh.classList.add('is-blur'); }
		put($('[data-o-cnt]'), `${fa(scanned)} از ۳ صفحه`); score();
		if (scanned >= 3) { later(0.5, () => { phase = 'ocr'; i = 0; page(); }); }
	};
	// ---- phase 2: compare book vs OCR output
	let i = 0, wrongs = [], left = 0, t = 0;
	const page = () => {
		const [ru, tr] = lines[i], chars = [...ru];
		wrongs = shuffle(chars.map((ch, k) => (LOOKALIKE[ch] ? k : -1)).filter((k) => k >= 0)).slice(0, 2);
		left = wrongs.length; total += left; t = SEC;
		body.innerHTML = rich(`<p class="kr-ocr__meta"><span>🔍 مرحله ۲: صفحه ${fa(i + 1)} از ${fa(PAGES)}</span><span data-o-left></span></p><div class="kr-ocr__bar"><i data-o-bar></i></div>
			<p class="kr-ocr__lbl">📖 متن کتاب (درست):</p><p class="kr-ocr__line is-book" dir="ltr" lang="ru">${chars.map((ch) => `<span class="kr-ocr__bk">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('')}</p>
			<p class="kr-ocr__lbl">🖥 خروجی OCR (حرف‌های فرق‌دار را بزن):</p><p class="kr-ocr__line" dir="ltr" lang="ru">${chars.map((ch, k) => `<button type="button" class="kr-ocr__ch${ch === ' ' ? ' is-sp' : ''}" data-k="${k}">${wrongs.includes(k) ? LOOKALIKE[ch] : ch === ' ' ? '&nbsp;' : ch}</button>`).join('')}</p>
			<p class="kr-ocr__fa">ترجمه: ${tr}</p>`);
		put(act, 'صفحه بعد');
		upd();
	};
	const upd = () => { const l = $('[data-o-left]'); put(l, left ? `${fa(left)} اشتباه مانده` : 'صفحه تمیز شد ✓'); score(); };
	const next = () => { after = null; i++; if (i >= lines.length) return finish(); page(); };
	const finish = () => { close(); done && done(pts, found >= Math.ceil(total * 0.6), { found, total }); };
	const update = (dt) => {
		if (after && (wait -= dt) <= 0) { const f = after; after = null; f(); return; }
		if (phase === 'scan') {
			pos += dir * speed * dt; if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; }
			const sh = $('[data-o-sheet]'); if (sh) sh.style.insetInlineStart = `calc(${(pos * 100).toFixed(1)}% - 1rem)`;
		} else if (left) {
			t -= dt;
			const bar = $('[data-o-bar]'); if (bar) bar.style.transform = `scaleX(${Math.max(0, t / SEC)})`;
			if (t < SEC - 10) el.querySelectorAll('.kr-ocr__ch').forEach((b) => wrongs.includes(Number(b.dataset.k)) && !b.disabled && b.classList.add('is-hint'));
			if (t <= 0) next();
		}
	};
	el.addEventListener('click', (e) => {
		if (gate.paused) return;
		if (e.target.closest('[data-o-act]')) return phase === 'scan' ? doScan() : next();
		const b = e.target.closest('.kr-ocr__ch');
		if (!b || b.disabled || phase !== 'ocr') return;
		const k = Number(b.dataset.k);
		if (wrongs.includes(k)) {
			b.disabled = true; b.classList.remove('is-hint'); b.classList.add('is-ok'); b.textContent = [...lines[i][0]][k];
			found++; left--; pts += 150; sound && sound('coin');
			if (!left) { pts += Math.round(t) * 20; sound && sound('level'); upd(); later(0.7, next); }
		} else { b.classList.remove('is-bad'); void b.offsetWidth; b.classList.add('is-bad'); t = Math.max(0.5, t - 2); sound && sound('wrong'); }
		upd();
	});
	const off = onKey((e) => { if (phase === 'scan' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) doScan(); } });
	scanUI(); score();
	const lp = loop(update);
	const close = () => { lp.stop(); off(); el.remove(); };
	close.pause = lp.pause; close.resume = lp.resume;
	close.state = () => ({ phase, pos, wrongs, left, i });
	return close;
}

/**
 * Show a comic sequence over `host`; calls done() when finished or skipped. Returns a close() function.
 * worlds = WORLDS (for stage panels), label = small title over the panel, sound(name) = optional sfx.
 */
export function showComic(host, panels, { worlds, label = GAME_NAME, goal = '', done, skip = true, sound }) {
	initFont();
	const el = document.createElement('div');
	el.className = 'kr-comic';
	el.setAttribute('role', 'dialog');
	el.setAttribute('aria-label', label);
	el.innerHTML = `<div class="kr-comic__box">
		<p class="kr-comic__k">${esc(label)}</p>
		<div class="kr-comic__page" data-c-page>
			<div class="kr-comic__panel kr-comic__main" data-c-panel><div class="kr-comic__in"><canvas width="640" height="360" aria-hidden="true"></canvas></div>
				<p class="kr-comic__cap" data-c-cap aria-live="polite"></p></div>
			<div class="kr-comic__panel kr-comic__close" data-c-panel><div class="kr-comic__in"><canvas width="320" height="360" aria-hidden="true" data-c-close></canvas></div>
				<p class="kr-comic__say" data-c-say></p></div>
		</div>
		<div class="kr-comic__bar"><span class="kr-comic__dots" data-c-dots></span>${goal ? `<span class="kr-comic__goal">${rich(`🎯 چالش: ${goal}`)}</span>` : ''}
			${skip && panels.length > 1 ? '<button type="button" class="kr-comic__skip" data-c-skip>رد کردن</button>' : ''}
			<button type="button" class="kr-comic__go" data-c-go></button></div>
	</div>`;
	host.appendChild(el);
	const cv = el.querySelector('canvas'), cx = cv.getContext('2d'), cx2 = el.querySelector('[data-c-close]').getContext('2d');
	cx.scale(2, 2); cx2.scale(2, 2);
	const capEl = el.querySelector('[data-c-cap]'), sayEl = el.querySelector('[data-c-say]'), pn = el.querySelector('[data-c-page]');
	let i = 0, closed = false, t = 0, typed = -1, full = '';
	const SOUND = { desk: 'click', alarm: 'boom', army: 'wrong', dive: 'jump', win: 'level' };
	const frame = () => { const p = panels[i]; drawPanel(cx, 320, 180, p, t, worlds); drawClose(cx2, 160, 180, p.mood || 'fire', t, p.who); };
	const finishType = () => { typed = -1; put(capEl, full); sayEl.classList.add('is-on'); };
	const update = (dt) => { t += dt; if (typed >= 0) { typed += dt * 72; if (typed >= full.length) finishType(); else capEl._k = capEl.textContent = full.slice(0, typed); } };
	const show = () => {
		const p = panels[i];
		t = 0; typed = 0;
		full = p.cap;
		capEl._k = capEl.textContent = '';
		put(sayEl, p.say || '');
		sayEl.hidden = !p.say;
		sayEl.classList.remove('is-on');
		sayEl.classList.toggle('is-shout', ['shock', 'fire', 'angry'].includes(p.mood) || !!p.boss);
		el.querySelector('[data-c-dots]').innerHTML = panels.length > 1 ? panels.map((_, k) => `<i class="${k === i ? 'is-on' : ''}"></i>`).join('') : '';
		put(el.querySelector('[data-c-go]'), i < panels.length - 1 ? 'ادامه' : 'بزن بریم!');
		pn.classList.remove('is-in', 'is-alt'); void pn.offsetWidth; pn.classList.add('is-in'); if (i % 2) pn.classList.add('is-alt');
		if (sound) sound(SOUND[p.scene] || (p.boss ? 'boom' : 'shoot'));
	};
	const close = () => {
		if (closed) return;
		closed = true;
		lp.stop(); off();
		el.remove();
	};
	const next = () => { if (closed || gate.paused) return; if (typed >= 0) return finishType(); if (i < panels.length - 1) { i++; show(); } else { close(); done && done(); } };
	const off = onKey((e) => {
		if (e.repeat) return;
		if (['Enter', 'Space', 'ArrowLeft', 'KeyX'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); next(); }
	});
	el.addEventListener('click', (e) => {
		if (e.target.closest('[data-c-skip]')) { close(); done && done(); return; }
		if (e.target.closest('[data-c-go], [data-c-panel]')) next();
	});
	show();
	const lp = loop(update, frame);
	el.querySelector('[data-c-go]').focus({ preventScroll: true });
	close.pause = () => lp.pause(); close.resume = () => lp.resume();
	return close;
}
