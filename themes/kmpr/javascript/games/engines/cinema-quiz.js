/**
 * «فیلم‌باز» — guess the film from emoji, a little mystery at a time.
 * Every question starts with emoji only (full points); «سرنخ» reveals a one-line plot, then the director
 * (fewer points each). Iranian cinema, world cinema and animation; 12 questions, 3 lives, 20 s each,
 * streak multiplier. No posters or stills — clues are emoji + text written for this game.
 * Facts kept to what is certain (title + director); no years, no quotes.
 */
import { CATALOG } from '../catalog.js';
import { fa, esc, listeners, shuffle } from '../lib/util.js';

export const achievements = CATALOG['cinema-quiz'].achievements;

const Q_PER_RUN = 12;
const LIVES = 3;
const TIME = 20;

/* g: ir = سینمای ایران · w = سینمای جهان · a = انیمیشن · d: 1 easy … 3 hard */
const FILMS = [
	{ t: 'جدایی نادر از سیمین', e: '👨‍👩‍👧 ⚖️ 💔', p: 'زن و شوهری برای جدایی به دادگاه می‌روند و یک حادثه برای پرستار پدر بیمار همه‌چیز را پیچیده می‌کند.', dir: 'اصغر فرهادی', g: 'ir', d: 1 },
	{ t: 'درباره الی', e: '🏖️ 🪁 🌊 ❓', p: 'سفر چند دوست قدیمی به شمال با گم شدن یکی از مهمان‌ها به معمایی تلخ تبدیل می‌شود.', dir: 'اصغر فرهادی', g: 'ir', d: 2 },
	{ t: 'فروشنده', e: '🎭 🏚️ 🚪 🩸', p: 'زوجی بازیگر به خانه‌ای تازه می‌روند و حادثه‌ای در همان خانه زندگی‌شان را به هم می‌ریزد.', dir: 'اصغر فرهادی', g: 'ir', d: 2 },
	{ t: 'بچه‌های آسمان', e: '👟 👦 👧 🏃', p: 'خواهر و برادری که فقط یک جفت کفش دارند، نوبتی از آن استفاده می‌کنند و پسر برای جایزه یک کفش در مسابقه دو شرکت می‌کند.', dir: 'مجید مجیدی', g: 'ir', d: 1 },
	{ t: 'رنگ خدا', e: '👦 🦯 🌾 🐦', p: 'پسری نابینا تعطیلاتش را در روستا می‌گذراند و با دست‌هایش دنیا را می‌شناسد.', dir: 'مجید مجیدی', g: 'ir', d: 2 },
	{ t: 'طعم گیلاس', e: '🚗 🍒 ⛰️ 🕳️', p: 'مردی با ماشینش در حاشیه شهر می‌چرخد و دنبال کسی است که در کاری عجیب کمکش کند.', dir: 'عباس کیارستمی', g: 'ir', d: 3 },
	{ t: 'خانه دوست کجاست؟', e: '📓 🏠 👦 ❓', p: 'پسری دفتر مشق همکلاسی‌اش را اشتباهی برداشته و برای پس دادنش به روستای بغل می‌رود.', dir: 'عباس کیارستمی', g: 'ir', d: 2 },
	{ t: 'گاو', e: '🐄 👨‍🌾 💔 🌾', p: 'روستایی‌ای که گاوش را بیش از هر چیز دوست دارد، بعد از مرگ گاو کم‌کم خودش را گاو می‌پندارد.', dir: 'داریوش مهرجویی', g: 'ir', d: 3 },
	{ t: 'اجاره‌نشین‌ها', e: '🏢 🔨 🧱 😅', p: 'ساکنان یک ساختمان کلنگی بر سر تعمیر و مالکیت ساختمان به جان هم می‌افتند.', dir: 'داریوش مهرجویی', g: 'ir', d: 2 },
	{ t: 'سنتوری', e: '🎶 🎹 💔 🌧️', p: 'نوازنده‌ای با استعداد که زندگی و عشقش را از دست می‌دهد.', dir: 'داریوش مهرجویی', g: 'ir', d: 2 },
	{ t: 'قیصر', e: '🔪 🧔 🛁 ⚔️', p: 'مردی برای گرفتن انتقام خواهر و برادرش راه می‌افتد.', dir: 'مسعود کیمیایی', g: 'ir', d: 3 },
	{ t: 'آژانس شیشه‌ای', e: '✈️ 🏢 🪖 🔒', p: 'رزمنده‌ای برای اعزام دوست مجروحش به خارج، در یک آژانس هواپیمایی گروگان‌گیری می‌کند.', dir: 'ابراهیم حاتمی‌کیا', g: 'ir', d: 2 },
	{ t: 'متری شیش و نیم', e: '🚔 💊 🏚️ 👮', p: 'پلیس مبارزه با مواد مخدر رد یک قاچاقچی بزرگ را می‌گیرد.', dir: 'سعید روستایی', g: 'ir', d: 2 },
	{ t: 'ابد و یک روز', e: '👨‍👩‍👧‍👦 🏚️ 💍 😢', p: 'خانواده‌ای پرجمعیت در جنوب شهر بر سر ازدواج خواهر کوچک‌تر با هم درگیر می‌شوند.', dir: 'سعید روستایی', g: 'ir', d: 3 },
	{ t: 'شهر موش‌ها', e: '🐭 🏙️ 🧀 🎒', p: 'موش‌های کوچولوی یک شهر عروسکی ماجراهای شیرینی را پشت سر می‌گذارند.', dir: 'مرضیه برومند', g: 'ir', d: 1 },
	{ t: 'کلاه قرمزی و پسرخاله', e: '🧢 🦊 🏙️ 📺', p: 'عروسک کلاه‌به‌سر و پسرخاله‌اش برای دیدن دنیا به تهران می‌آیند.', dir: 'ایرج طهماسب', g: 'ir', d: 1 },
	{ t: 'بادکنک سفید', e: '👧 🐟 💵 🎈', p: 'دختربچه‌ای شب عید با اسکناسی که دارد می‌رود ماهی قرمز بخرد و پولش گم می‌شود.', dir: 'جعفر پناهی', g: 'ir', d: 3 },
	{ t: 'لیلی با من است', e: '🎥 🪖 😨 😂', p: 'فیلم‌برداری ترسو برای گرفتن وام مسکن ناچار به جبهه می‌رود.', dir: 'کمال تبریزی', g: 'ir', d: 2 },
	{ t: 'خیلی دور، خیلی نزدیک', e: '🩺 🏜️ 🔭 👨‍👦', p: 'پزشکی که فهمیده پسرش بیمار است، برای پیدا کردنش به کویر می‌رود.', dir: 'رضا میرکریمی', g: 'ir', d: 3 },

	{ t: 'تایتانیک', e: '🚢 🧊 💑 🌊', p: 'عشقی که روی عرشه یک کشتی بزرگ شکل می‌گیرد، تا شبی که کشتی به کوه یخ می‌خورد.', dir: 'جیمز کامرون', g: 'w', d: 1 },
	{ t: 'پدرخوانده', e: '🤵 🍊 🐴 🔫', p: 'پسر کوچک یک خانواده مافیایی، ناخواسته وارث قدرت پدرش می‌شود.', dir: 'فرانسیس فورد کاپولا', g: 'w', d: 2 },
	{ t: 'پارک ژوراسیک', e: '🦖 🏝️ 🧬 🚙', p: 'در جزیره‌ای که دایناسورها را دوباره زنده کرده‌اند، سیستم امنیتی از کار می‌افتد.', dir: 'استیون اسپیلبرگ', g: 'w', d: 1 },
	{ t: 'آرواره‌ها', e: '🦈 🏖️ 🚤 😱', p: 'یک کوسه بزرگ ساحل یک شهر تفریحی را ناامن کرده است.', dir: 'استیون اسپیلبرگ', g: 'w', d: 2 },
	{ t: 'ای.تی.', e: '👽 🚲 🌕 📞', p: 'پسری یک موجود فضایی گمشده را پنهان می‌کند و کمکش می‌کند به خانه برگردد.', dir: 'استیون اسپیلبرگ', g: 'w', d: 1 },
	{ t: 'ماتریکس', e: '💊 🕶️ 💻 🐇', p: 'هکری می‌فهمد دنیایی که در آن زندگی می‌کند یک شبیه‌سازی کامپیوتری است.', dir: 'واچوفسکی‌ها', g: 'w', d: 1 },
	{ t: 'رستگاری در شاوشنک', e: '⛓️ 🔨 📚 🌧️', p: 'بانکداری که بی‌گناه به زندان افتاده، سال‌ها صبورانه نقشه می‌کشد.', dir: 'فرانک دارابونت', g: 'w', d: 2 },
	{ t: 'فارست گامپ', e: '🏃 🍫 🪶 🏓', p: 'مردی ساده‌دل بی‌آنکه بخواهد در اتفاق‌های مهم تاریخ کشورش حضور دارد.', dir: 'رابرت زمکیس', g: 'w', d: 1 },
	{ t: 'بازگشت به آینده', e: '🚗 ⏰ ⚡ 👴', p: 'نوجوانی با ماشین زمانِ یک دانشمند به جوانی پدر و مادرش سفر می‌کند.', dir: 'رابرت زمکیس', g: 'w', d: 1 },
	{ t: 'جنگ ستارگان', e: '⭐ ⚔️ 🌌 🤖', p: 'جوانی روستایی به شورشیان کهکشان می‌پیوندد تا با امپراتوری بجنگد.', dir: 'جورج لوکاس', g: 'w', d: 1 },
	{ t: 'تلقین', e: '💤 🌀 🏙️ 🎲', p: 'گروهی که وارد رویای آدم‌ها می‌شوند، این بار باید فکری را در ذهن کسی بکارند.', dir: 'کریستوفر نولان', g: 'w', d: 2 },
	{ t: 'میان‌ستاره‌ای', e: '🚀 🌽 🕳️ ⏳', p: 'زمین دیگر قابل سکونت نیست و گروهی از فضانوردان دنبال خانه‌ای تازه می‌گردند.', dir: 'کریستوفر نولان', g: 'w', d: 2 },
	{ t: 'شوالیه تاریکی', e: '🦇 🃏 🏙️ 🔥', p: 'قهرمان نقاب‌دار شهر با جنایتکاری روبه‌رو می‌شود که فقط هرج‌ومرج می‌خواهد.', dir: 'کریستوفر نولان', g: 'w', d: 2 },
	{ t: 'گلادیاتور', e: '⚔️ 🏛️ 🦁 👑', p: 'ژنرالی که خانواده‌اش را از دست داده، به‌عنوان گلادیاتور برای انتقام به رم برمی‌گردد.', dir: 'ریدلی اسکات', g: 'w', d: 2 },
	{ t: 'سکوت بره‌ها', e: '🐑 🤫 🕵️‍♀️ 🔒', p: 'کارآموز اف‌بی‌آی برای پیدا کردن یک قاتل از یک زندانی خطرناک کمک می‌گیرد.', dir: 'جاناتان دمی', g: 'w', d: 3 },
	{ t: 'روانی', e: '🏨 🚿 🔪 👵', p: 'زنی که با پول دزدی فرار کرده، شب را در متلی دورافتاده می‌گذراند.', dir: 'آلفرد هیچکاک', g: 'w', d: 3 },
	{ t: 'هری پاتر و سنگ جادو', e: '⚡ 🧙 🦉 🏰', p: 'پسری یتیم در یازده‌سالگی می‌فهمد جادوگر است و به مدرسه جادوگری می‌رود.', dir: 'کریس کلمبوس', g: 'w', d: 1 },
	{ t: 'ارباب حلقه‌ها: یاران حلقه', e: '💍 🌋 🧝 🧙', p: 'یک هابیت مأمور می‌شود حلقه‌ای خطرناک را به کوهی آتشفشانی برساند و نابود کند.', dir: 'پیتر جکسون', g: 'w', d: 1 },

	{ t: 'شیرشاه', e: '🦁 👑 🌅 🐗', p: 'شیر جوانی که عمویش تاج‌وتخت را از او گرفته، باید برگردد و جایگاهش را پس بگیرد.', dir: 'راجر آلرز و راب مینکاف', g: 'a', d: 1 },
	{ t: 'داستان اسباب‌بازی', e: '🤠 🚀 🧸 👦', p: 'وقتی کسی نگاه نمی‌کند، اسباب‌بازی‌ها زنده‌اند؛ و یک کلانتر عروسکی به اسباب‌بازی تازه حسودی می‌کند.', dir: 'جان لستر', g: 'a', d: 1 },
	{ t: 'در جستجوی نمو', e: '🐠 🔍 🌊 🐢', p: 'یک ماهی دلقک نگران، اقیانوس را برای پیدا کردن پسرش زیر پا می‌گذارد.', dir: 'اندرو استنتون', g: 'a', d: 1 },
	{ t: 'وال-ئی', e: '🤖 🌱 🗑️ 🚀', p: 'ربات تنهایی که زباله‌های زمین را جمع می‌کند، عاشق رباتی کاوشگر می‌شود.', dir: 'اندرو استنتون', g: 'a', d: 2 },
	{ t: 'بالا', e: '🎈 🏠 👴 🐦', p: 'پیرمردی خانه‌اش را با هزاران بادکنک به پرواز درمی‌آورد و پسربچه‌ای ناخواسته همسفرش می‌شود.', dir: 'پیت داکتر', g: 'a', d: 1 },
	{ t: 'راتاتویی', e: '🐀 👨‍🍳 🍲 🗼', p: 'موشی که آرزو دارد سرآشپز شود، در یک رستوران پاریسی پنهانی آشپزی می‌کند.', dir: 'برد برد', g: 'a', d: 1 },
	{ t: 'یخ‌زده', e: '❄️ 👸 ⛄ 🏔️', p: 'خواهری برای پیدا کردن خواهرش که قدرت یخ دارد و پادشاهی را در زمستان فرو برده، راهی کوهستان می‌شود.', dir: 'کریس باک و جنیفر لی', g: 'a', d: 1 },
	{ t: 'شرک', e: '👹 🐴 👸 🐉', p: 'غولی بدعنق برای پس گرفتن مردابش قبول می‌کند یک شاهزاده را از قلعه‌ای نجات دهد.', dir: 'اندرو ادامسون و ویکی جنسن', g: 'a', d: 1 },
];
const GROUPS = { all: 'همه فیلم‌ها', ir: 'سینمای ایران', w: 'سینمای جهان', a: 'انیمیشن' };
const BASE = [100, 60, 30]; // points by clues used (0 = emoji only)

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	let s = null;
	let group = 'all';
	let timer = 0;
	let nextT = 0;

	const root = document.createElement('div');
	root.className = 'cq';
	root.innerHTML = `<div class="cq__screen" data-screen></div>`;
	stage.appendChild(root);
	const screen = root.querySelector('[data-screen]');

	const startScreen = () => {
		clearInterval(timer);
		screen.innerHTML = `
			<div class="cq__intro">
				<div class="cq__marquee" aria-hidden="true"><span>🎬</span><span>🍿</span><span>🎞️</span></div>
				<h2 class="cq__title">فیلم‌باز</h2>
				<p class="cq__lead">فیلم را از روی ایموجی‌ها حدس بزن. گیر کردی؟ سرنخ بگیر: اول داستان، بعد کارگردان. هرچه سرنخ کمتر، امتیاز بیشتر.</p>
				<div class="cq__groups" role="group" aria-label="دسته فیلم‌ها">
					${Object.entries(GROUPS).map(([k, l]) => `<button type="button" class="cq__chip" data-group="${k}" aria-pressed="${k === group}">${l}</button>`).join('')}
				</div>
				<button type="button" class="cq__btn cq__btn--go" data-go>شروع نمایش 🎬</button>
			</div>`;
	};

	const pool = () => FILMS.filter((f) => group === 'all' || f.g === group);

	const newRun = () => {
		// easy → hard, shuffled inside each tier
		const p = pool();
		const tiers = [1, 2, 3].map((d) => shuffle(p.filter((f) => f.d === d)));
		const picked = [];
		const want = [5, 4, 3];
		tiers.forEach((t, i) => picked.push(...t.slice(0, want[i])));
		// small pools (one group) → top up from what is left
		const rest = shuffle(p.filter((f) => !picked.includes(f)));
		while (picked.length < Q_PER_RUN && rest.length) picked.push(rest.pop());
		picked.sort((a, b) => a.d - b.d);
		return { qs: picked.slice(0, Q_PER_RUN), i: -1, score: 0, lives: LIVES, streak: 0, best: 0, right: 0, noClue: 0, iran: 0, over: false };
	};

	const options = (film) => {
		const same = FILMS.filter((f) => f !== film && f.g === film.g);
		const other = FILMS.filter((f) => f !== film && f.g !== film.g);
		const wrong = shuffle(same).slice(0, 3);
		while (wrong.length < 3) wrong.push(shuffle(other)[0]);
		return shuffle([film, ...wrong]);
	};

	const next = () => {
		clearTimeout(nextT);
		s.i++;
		if (s.i >= s.qs.length || s.lives <= 0) return finish();
		const film = s.qs[s.i];
		s.q = { film, clues: 0, left: TIME, opts: options(film), done: false };
		api.hud({ level: s.i + 1, levelLabel: 'سؤال', lives: s.lives, extra: s.streak > 1 ? `×${fa(s.streak)}` : '—', extraLabel: 'پشت‌سرهم' });
		render();
		clearInterval(timer);
		timer = setInterval(tick, 250);
	};

	const tick = () => {
		if (!s || !s.q || s.q.done || !api.running) return;
		s.q.left = Math.max(0, s.q.left - 0.25);
		const bar = screen.querySelector('[data-time]');
		if (bar) bar.style.transform = `scaleX(${s.q.left / TIME})`;
		if (s.q.left <= 0) answer(-1);
	};

	const clue = () => {
		if (!s || !s.q || s.q.done || s.q.clues >= 2) return;
		s.q.clues++;
		api.sfx('flip');
		render();
	};

	const answer = (idx) => {
		const q = s && s.q;
		if (!q || q.done) return;
		q.done = true;
		clearInterval(timer);
		const ok = idx >= 0 && q.opts[idx] === q.film;
		q.pick = idx;
		if (ok) {
			s.streak++;
			s.best = Math.max(s.best, s.streak);
			s.right++;
			const mult = 1 + Math.min(s.streak - 1, 10) * 0.1;
			const pts = Math.round(((BASE[q.clues] + Math.round(q.left * 2.5)) * mult) / 5) * 5;
			s.score += pts;
			q.pts = pts;
			api.setScore(s.score);
			api.sfx('coin');
			api.unlock('first');
			if (q.clues === 0 && ++s.noClue >= 5) api.unlock('emoji5');
			if (q.film.g === 'ir' && ++s.iran >= 5) api.unlock('iran5');
			if (s.streak >= 8) api.unlock('streak8');
			if (s.score >= 2000) api.unlock('s2k');
		} else {
			s.streak = 0;
			s.lives--;
			api.sfx('wrong');
			if (navigator.vibrate && api.touch) navigator.vibrate(30);
		}
		api.hud({ lives: s.lives, extra: s.streak > 1 ? `×${fa(s.streak)}` : '—' });
		render();
		nextT = setTimeout(next, ok ? 1400 : 2400);
	};

	const finish = () => {
		clearInterval(timer);
		s.over = true;
		const all = s.right === s.qs.length;
		if (all && s.lives === LIVES) api.unlock('perfect');
		screen.innerHTML = `<div class="cq__intro"><div class="cq__marquee" aria-hidden="true"><span>🎞️</span><span>🏁</span><span>🎞️</span></div><h2 class="cq__title">پایان نمایش</h2><p class="cq__lead">${fa(s.right)} فیلم از ${fa(s.qs.length)} را درست حدس زدی.</p></div>`;
		api.over({ score: s.score, meta: { level: s.i, summary: `${fa(s.right)} فیلم از ${fa(s.qs.length)} · بیشترین جواب پشت‌سرهم ${fa(s.best)} · ${GROUPS[group]}` } });
	};

	const render = () => {
		const q = s.q;
		const f = q.film;
		const cls = (i) => {
			if (!q.done) return '';
			if (q.opts[i] === f) return ' is-right';
			return i === q.pick ? ' is-wrong' : ' is-dim';
		};
		screen.innerHTML = `
			<div class="cq__q">
				<div class="cq__top">
					<span class="cq__count">سؤال ${fa(s.i + 1)} از ${fa(s.qs.length)}</span>
					<span class="cq__lives" aria-label="${fa(s.lives)} جان">${'🍿'.repeat(Math.max(0, s.lives))}</span>
				</div>
				<div class="cq__time" aria-hidden="true"><i data-time style="transform:scaleX(${q.left / TIME})"></i></div>
				<div class="cq__screenbox">
					<p class="cq__emoji" aria-label="سرنخ ایموجی">${esc(f.e)}</p>
					${q.clues >= 1 ? `<p class="cq__clue"><b>داستان:</b> ${esc(f.p)}</p>` : ''}
					${q.clues >= 2 ? `<p class="cq__clue"><b>کارگردان:</b> ${esc(f.dir)}</p>` : ''}
					${q.done ? `<p class="cq__verdict ${q.pick >= 0 && q.opts[q.pick] === f ? 'is-ok' : 'is-bad'}">${q.pick >= 0 && q.opts[q.pick] === f ? `درست! +${fa(q.pts)}` : q.pick < 0 ? `وقت تمام شد — «${esc(f.t)}»` : `نه! جواب: «${esc(f.t)}»`}</p>` : ''}
				</div>
				<div class="cq__opts">
					${q.opts.map((o, i) => `<button type="button" class="cq__opt${cls(i)}" data-opt="${i}" ${q.done ? 'disabled' : ''}><span class="cq__key">${fa(i + 1)}</span>${esc(o.t)}</button>`).join('')}
				</div>
				<button type="button" class="cq__btn cq__btn--clue" data-clue ${q.done || q.clues >= 2 ? 'disabled' : ''}>🔎 ${q.clues === 0 ? 'سرنخ: داستان' : 'سرنخ: کارگردان'} <small>(امتیاز ${fa(BASE[Math.min(2, q.clues + 1)])})</small></button>
			</div>`;
	};

	L.on(root, 'click', (e) => {
		const g = e.target.closest('[data-group]');
		if (g) {
			group = g.dataset.group;
			screen.querySelectorAll('[data-group]').forEach((b) => b.setAttribute('aria-pressed', String(b === g)));
			api.sfx('click');
			return;
		}
		if (e.target.closest('[data-go]')) {
			s = newRun();
			api.setScore(0);
			next();
			return;
		}
		const o = e.target.closest('[data-opt]');
		if (o && s && !s.over) return answer(Number(o.dataset.opt));
		if (e.target.closest('[data-clue]')) clue();
	});
	L.on(window, 'keydown', (e) => {
		if (!api.running || !s || s.over || !s.q) return;
		if (e.target.closest && e.target.closest('input, textarea')) return;
		const n = '1234'.indexOf(e.key) >= 0 ? Number(e.key) - 1 : '۱۲۳۴'.indexOf(e.key);
		if (n >= 0) { e.preventDefault(); answer(n); }
		else if (e.key === 'h' || e.key === 'H' || e.key === 'ا') { e.preventDefault(); clue(); }
	});

	startScreen();

	const inst = {
		get _s() {
			return s;
		},
		start() {
			clearTimeout(nextT);
			s = null;
			api.hud({ level: 1, levelLabel: 'سؤال', lives: LIVES, extra: '—', extraLabel: 'پشت‌سرهم' });
			api.setScore(0);
			startScreen();
		},
		pause() {},
		resume() {},
		destroy() {
			clearInterval(timer);
			clearTimeout(nextT);
			L.off();
			root.remove();
		},
	};
	stage.kmprDebug = inst; // read-only QC hook
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
