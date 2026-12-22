/**
 * «اسم‌فامیل سریع» — the classic Iranian word game, made fast for one player.
 * A run has five columns (اسم, فامیل + three drawn ones), like the real paper sheet. For the current letter every
 * column must be filled: pick the ONE option that belongs to the column AND starts with the letter.
 * 60 s on the clock (max 75). Right: + up to 2 s, 0.2 s less with every finished sheet, so every run ends.
 * Wrong: −3 s and that column comes back later in the same sheet. Embedded word lists (no network).
 */
import { CATALOG } from '../catalog.js';
import { fa, faDec, esc, listeners, shuffle, pick } from '../lib/util.js';

export const achievements = CATALOG['esm-famil'].achievements;
const CATS = {
	اسم: 'علی آرش آرزو بهرام بابک بهار پریسا پرویز پیمان تینا تارا ترانه ثمین جواد جمشید جعفر چنگیز چکامه حسن حامد حمید خسرو خدیجه داریوش دلارام دانیال رضا رویا رامین زهرا زینب ژاله ژینا سارا سیاوش سپیده شیرین شهرام صبا صادق ضیا طاهره طوبی عباس عرفان غزاله غلامرضا فرهاد فریبا قاسم قباد کوروش کاوه کیمیا گلناز گیتی لیلا لادن مریم مهسا مجید نرگس نیما وحید ویدا هادی هومن یاسمن یوسف یلدا امید الهام',
	فامیل: 'احمدی اکبری امینی باقری بهرامی بهشتی پناهی پیروزی توکلی ترابی تقوی جعفری جلالی جمالی چراغی چگینی حسینی حیدری حبیبی خسروی خلیلی خدادادی داوودی درویشی دهقانی رضایی رحیمی رستمی زارعی زمانی زندی سعیدی سلیمانی شریفی شجاعی شفیعی صادقی صالحی صفری طاهری طباطبایی عباسی عزیزی علوی غلامی غفاری فتحی فلاحی فرهادی قاسمی قنبری قربانی کریمی کاظمی کاویانی گودرزی گلستانی لطفی لواسانی مرادی محمدی موسوی نوری نجفی نظری هاشمی همتی وحیدی وکیلی یزدانی یوسفی یعقوبی',
	شهر: 'آبادان آمل اصفهان ارومیه اهواز اراک اردبیل بابل بوشهر بیرجند بجنورد پاوه پردیس تبریز تهران تربت جیرفت جهرم چالوس چابهار حمیدیه خوی خرم‌آباد دزفول دامغان رشت رفسنجان زاهدان زنجان زابل ساری سمنان سنندج شیراز شاهرود شهرکرد صفاشهر طبس عسلویه فسا فومن قزوین قم قوچان کاشان کرج کرمان گرگان گناباد لاهیجان لار مشهد مراغه مریوان نیشابور نطنز ورامین همدان هشتگرد یزد یاسوج',
	کشور: 'آلمان ایران ایتالیا اسپانیا اتریش استرالیا آرژانتین برزیل بلژیک بحرین پرتغال پاکستان پرو ترکیه تایلند جامائیکا جیبوتی چین چک دانمارک روسیه رومانی ژاپن زیمبابوه زامبیا سوئد سوئیس سوریه شیلی صربستان عراق عمان غنا فرانسه فنلاند فیلیپین قطر قبرس قزاقستان کانادا کوبا کویت کره گرجستان گینه لبنان لهستان مصر مکزیک مالزی نروژ نپال هند هلند ونزوئلا ویتنام یونان یمن',
	حیوان: 'آهو اسب الاغ ببر بز بلبل پلنگ پروانه پنگوئن تمساح جغد جوجه جیرجیرک چلچله حلزون خرس خرگوش خروس دلفین دارکوب روباه راسو زرافه زنبور سگ سنجاب سوسک شتر شیر شغال صدف طوطی عقاب عقرب عنکبوت غاز فیل فلامینگو قورباغه قناری قو کبوتر کرگدن کفتار گاو گربه گرگ گورخر لاک‌پشت لک‌لک مار میمون مرغ مورچه نهنگ وزغ هدهد هزارپا یوزپلنگ',
	خوراکی: 'آلبالو آناناس انار انگور انجیر بادام به برنج پرتقال پسته پنیر توت تمشک ترشی جگر جو چای چغندر حلوا حلیم خرما خربزه خیار دوغ دلمه رشته رطب زردآلو زیتون زعفران سیب سمنو سوپ شلیل شکلات شلغم طالبی عدس عسل فندق فلفل فسنجان قارچ قیمه قیسی کیوی کشمش کباب گیلاس گلابی گردو لیمو لوبیا لواشک موز ماست نارنگی نان نخود وانیل ویفر هلو هویج هندوانه یتیمچه',
	اشیا: 'آینه انگشتر اتو بالش بشقاب بخاری پنکه پیراهن پرده تخت تلفن تابلو جارو جوراب جعبه چتر چراغ چاقو حوله خودکار خط‌کش دفتر دستکش دوربین رادیو روسری زنگ زنجیر سماور ساعت سطل شانه شمع صندلی صابون طناب طبل عینک عصا عروسک غربال فرش فنجان فانوس قاشق قیچی قفل کتاب کلید کیف گلدان گوشواره لیوان لباس لامپ مداد میز مسواک نردبان نخ وزنه ویولن هدفون هاون یخچال یخدان',
	شغل: 'آشپز آهنگر آرایشگر باغبان بازیگر برقکار پزشک پرستار پستچی تاجر تعمیرکار جراح جوشکار چوپان چاپچی حسابدار خلبان خیاط خبرنگار داروساز داور دامدار راننده رفتگر زرگر زنبوردار سرباز سفالگر شاعر شیمیدان صیاد صحاف طراح طلافروش عکاس عطار غواص فضانورد فروشنده قاضی قصاب قناد کارگر کفاش کتابدار گلفروش گوینده لوله‌کش لبنیاتی معلم مهندس معمار نجار نقاش نانوا هنرمند هتلدار وکیل وزیر',
};
const LIST = Object.fromEntries(Object.entries(CATS).map(([k, v]) => [k, v.split(' ')]));
/* A wrong option must be really wrong. Words that also fit another column, and pairs of columns that overlap by nature. */
const ALSO = {
	شیر: 'خوراکی اشیا', مرغ: 'خوراکی', جوجه: 'خوراکی', غاز: 'خوراکی', خروس: 'خوراکی', صدف: 'اسم خوراکی', کیوی: 'حیوان', کره: 'خوراکی',
	پروانه: 'اسم', آهو: 'اسم', هند: 'اسم', ایران: 'اسم', پردیس: 'اسم', عسل: 'اسم', بهار: 'شهر', انار: 'شهر', کویت: 'شهر', عمان: 'شهر', سرباز: 'شهر',
	طالبی: 'فامیل', قیسی: 'فامیل', گیلاس: 'اشیا', ساری: 'اشیا',
};
const OVERLAP = { فامیل: 'اسم شغل', شغل: 'فامیل', اشیا: 'خوراکی' };
const ONE = { اشیا: 'وسیله' };
/* Letters that sound or look alike: the tricky wrong options of later sheets. */
const TWINS = ['سصث', 'زذضظ', 'حه', 'قغ', 'تط', 'بپ', 'جچ', 'کگ'];
const first = (w) => (w[0] === 'آ' ? 'ا' : w[0]);
const say = (l) => (l === 'ا' ? 'الف' : l);
const fits = (w, cat) => LIST[cat].includes(w) || (ALSO[w] || '').split(' ').includes(cat);
const lettersFor = (cols) => [...new Set(LIST[cols[0]].map(first))].filter((l) => cols.every((c) => LIST[c].some((w) => first(w) === l)));

const START = 60;
const MAX = 75;
const ICON_OK = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
const ICON_NO = '<path d="M7 7l10 10M17 7L7 17"/>';
let current = null;

/** Four options for one question: `twin` = how many wrong ones start with the right letter. */
function options(cat, letter, level, avoid = []) {
	const all = LIST[cat].filter((w) => first(w) === letter);
	const fresh = all.filter((w) => !avoid.includes(w));
	const right = pick(fresh.length ? fresh : all);
	const skip = (OVERLAP[cat] || '').split(' ');
	const sameLetter = Object.keys(LIST).filter((c) => c !== cat && !skip.includes(c)).flatMap((c) => LIST[c].filter((w) => first(w) === letter && !fits(w, cat)));
	const twins = TWINS.find((t) => t.includes(letter)) || '';
	let sameCat = shuffle(LIST[cat].filter((w) => first(w) !== letter));
	if (level) sameCat = sameCat.filter((w) => twins.includes(first(w))).slice(0, 1).concat(sameCat);
	const wrong = new Set(shuffle(sameLetter).slice(0, level < 1 ? 1 : level < 4 ? 2 : 3));
	for (const w of sameCat) if (wrong.size < 3) wrong.add(w);
	return { right, words: shuffle([right, ...wrong]) };
}

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.innerHTML = `<div class="ef">
		<div class="ef__top">
			<p class="ef__time"><b data-ef-time></b> ثانیه <em data-ef-gain dir="ltr"></em></p>
			<p class="ef__chain"><span>زنجیره</span><b data-ef-chain></b><i class="ef__pips" aria-hidden="true">${'<i></i>'.repeat(10)}</i></p>
		</div>
		<div class="ef__bar"><i data-ef-bar></i></div>
		<div class="ef__main">
			<div class="ef__sheet"><div class="ef__row ef__row--head" data-ef-head></div><div class="ef__rows" data-ef-rows></div></div>
			<div class="ef__play">
				<div class="ef__card"><span class="ef__letter" data-ef-letter aria-hidden="true"></span><p class="ef__q" data-ef-q aria-live="polite"></p></div>
				<div class="ef__opts" role="group" aria-label="گزینه‌ها">${[1, 2, 3, 4].map((n) => `<button type="button" class="ef__opt"><kbd aria-hidden="true">${fa(n)}</kbd><span></span><svg viewBox="0 0 24 24" aria-hidden="true"></svg></button>`).join('')}</div>
			</div>
		</div>
	</div>`;
	const $ = (q) => stage.querySelector(q);
	const el = { root: $('.ef'), time: $('[data-ef-time]'), gain: $('[data-ef-gain]'), chain: $('[data-ef-chain]'), pips: [...stage.querySelectorAll('.ef__pips > i')], bar: $('[data-ef-bar]'), head: $('[data-ef-head]'), rows: $('[data-ef-rows]'), letter: $('[data-ef-letter]'), q: $('[data-ef-q]') };
	const opts = [...stage.querySelectorAll('.ef__opt')];
	let s = null;
	let raf = 0;
	let last = 0;
	let shownSec = -1;

	const again = (n, cls) => {
		n.classList.remove(cls);
		void n.offsetWidth;
		n.classList.add(cls);
	};
	const rowHtml = (r, now) =>
		`<div class="ef__row${now ? ' is-now' : ''}"><b>${esc(say(r.l))}</b>${s.cols.map((c) => `<span data-c="${c}">${esc(r.w[c] || '')}</span>`).join('')}</div>`;
	const cell = (c) => el.rows.firstElementChild.querySelector(`[data-c="${c}"]`);
	const drawChain = () => {
		el.chain.textContent = fa(s.combo);
		el.pips.forEach((p, i) => p.classList.toggle('is-on', i < s.combo));
	};
	const drawSheet = () => {
		el.head.innerHTML = `<b>حرف</b>${s.cols.map((c) => `<span>${c}</span>`).join('')}`;
		el.rows.innerHTML = rowHtml(s.row, true) + s.old.map((r) => rowHtml(r)).join('');
		drawChain();
		api.hud({ level: s.rounds + 1, levelLabel: 'برگه' });
	};

	const newSheet = () => {
		if (!s.bag.length) s.bag = shuffle(lettersFor(s.cols));
		s.row = { l: s.bag.pop(), w: {} };
		s.queue = shuffle(s.cols);
		drawSheet();
		again(el.rows.firstElementChild, 'is-in');
		ask();
	};
	const ask = () => {
		const cat = s.queue[0];
		const o = options(cat, s.row.l, s.rounds, s.said);
		s.answer = o.right;
		s.phase = 'ask';
		if (el.letter.textContent !== say(s.row.l)) {
			el.letter.textContent = say(s.row.l);
			el.letter.classList.toggle('is-long', s.row.l === 'ا');
			again(el.letter, 'is-pop');
		}
		el.q.innerHTML = `یک <b>${ONE[cat] || cat}</b> با «${say(s.row.l)}»`;
		opts.forEach((b, i) => {
			b.className = 'ef__opt';
			b.dataset.w = o.words[i];
			b.children[1].textContent = o.words[i];
		});
		s.cols.forEach((c) => cell(c).classList.toggle('is-now', c === cat));
	};
	const float = (txt, bad) => {
		el.gain.textContent = txt;
		el.gain.classList.toggle('is-bad', !!bad);
		again(el.gain, 'is-on');
	};
	/** The chosen word travels from the button to its cell on the sheet. */
	const fly = (btn, to) => {
		if (api.reducedMotion || !btn.animate) return;
		const a = btn.children[1].getBoundingClientRect();
		const b = to.getBoundingClientRect();
		const r = el.root.getBoundingClientRect();
		const n = document.createElement('span');
		n.className = 'ef__fly';
		n.textContent = s.answer;
		n.style.left = `${a.left - r.left}px`;
		n.style.top = `${a.top - r.top}px`;
		el.root.appendChild(n);
		const dx = b.left + b.width / 2 - a.left - a.width / 2;
		const dy = b.top + b.height / 2 - a.top - a.height / 2;
		n.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(0.7)`, opacity: 0.1 }], { duration: 260, easing: 'cubic-bezier(.3,.7,.3,1)' }).onfinish = () => n.remove();
	};
	const mark = (b, ok) => {
		b.classList.add(ok ? 'is-ok' : 'is-bad');
		b.children[2].innerHTML = ok ? ICON_OK : ICON_NO;
	};
	const choose = (btn) => {
		if (!s || !api.running || s.phase !== 'ask' || !btn) return;
		const ok = btn.dataset.w === s.answer;
		const cat = s.queue.shift();
		opts.forEach((b) => (b.dataset.w === s.answer ? mark(b, true) : b !== btn && b.classList.add('is-off')));
		s.said = [...s.said, s.answer].slice(-30);
		if (ok) {
			s.combo++;
			s.n++;
			s.best = Math.max(s.best, s.combo);
			const gain = Math.max(0, 2 - s.rounds * 0.2);
			s.left = Math.min(MAX, s.left + gain);
			if (gain >= 0.1) float(`+${faDec(gain)}`);
			s.score += 100 + Math.min(10, s.combo) * 15;
			api.setScore(s.score);
			api.sfx('coin');
			s.row.w[cat] = s.answer;
			const c = cell(cat);
			c.textContent = s.answer;
			c.classList.remove('is-now');
			again(c, 'is-new');
			fly(btn, c);
			if (s.n === 1) api.unlock('first');
			if (s.combo === 12) api.unlock('combo12');
		} else {
			mark(btn, false);
			s.combo = 0;
			s.miss = { c: cat, l: s.row.l, w: s.answer };
			s.left -= 3;
			s.queue.push(cat);
			float(`−${fa(3)}`, true);
			api.sfx('wrong');
		}
		drawChain();
		s.phase = 'wait';
		s.wait = ok ? 0.35 : 1.1;
		if (!s.queue.length) {
			// sheet finished: every column has a right word
			s.wait = 1;
			s.rounds++;
			s.score += 300;
			api.setScore(s.score);
			api.sfx('level');
			el.rows.firstElementChild.classList.add('is-full');
			el.q.innerHTML = `برگه «${say(s.row.l)}» کامل شد <b dir="ltr">+${fa(300)}</b>`;
			if (s.rounds === 3) api.unlock('three');
		}
		if (s.score >= 6000) api.unlock('s6k');
		api.save();
	};
	/** The feedback after an answer is over: next question, next sheet or the end. */
	const next = () => {
		if (s.left <= 0) return finish();
		if (s.queue.length) return ask();
		s.old = [s.row, ...s.old].slice(0, 12);
		newSheet();
	};
	const drawTime = () => {
		const sec = Math.max(0, Math.ceil(s.left));
		el.bar.style.transform = `scaleX(${Math.max(0, s.left / MAX).toFixed(4)})`;
		if (sec === shownSec) return;
		el.time.textContent = fa(sec);
		el.root.classList.toggle('is-low', sec <= 10);
		if (sec <= 10 && sec > 0 && sec < shownSec) api.sfx('type');
		shownSec = sec;
	};
	const finish = () => {
		s.phase = 'over';
		cancelAnimationFrame(raf);
		const m = s.miss;
		const tip = !s.n
			? 'کلمه‌ای را بزن که هم حرفش درست باشد، هم دسته‌اش.'
			: m
				? `یادت بماند: ${ONE[m.c] || m.c} با «${say(m.l)}» می‌شود ${m.w}.`
				: 'بدون حتی یک اشتباه! دفعه بعد کمی تندتر جواب بده.';
		api.over({ score: s.score, meta: { summary: (s.n ? `${fa(s.n)} جواب درست، ${fa(s.rounds)} برگه کامل، بهترین زنجیره ${fa(s.best)}. ` : 'این بار جواب درستی ثبت نشد. ') + tip } });
	};
	const tick = (now) => {
		if (!s || s.phase === 'over') return;
		raf = requestAnimationFrame(tick);
		const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
		last = now;
		// the clock waits while the answer is being shown
		if (s.phase === 'wait') {
			s.wait -= dt;
			if (s.wait <= 0) next();
		} else {
			s.left -= dt;
			if (s.left <= 0) {
				drawTime();
				return finish();
			}
		}
		drawTime();
	};
	const loop = () => {
		cancelAnimationFrame(raf);
		last = performance.now();
		raf = requestAnimationFrame(tick);
	};
	const newCols = () => {
		let cols;
		do cols = ['اسم', 'فامیل', ...shuffle(Object.keys(LIST).slice(2)).slice(0, 3)];
		while (lettersFor(cols).length < 10);
		return cols;
	};

	opts.forEach((b) => L.on(b, 'click', () => choose(b)));
	L.on(window, 'keydown', (e) => {
		if (!api.running || !s || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
		const i = '1234۱۲۳۴١٢٣٤'.indexOf(e.key);
		if (i >= 0 && e.key.length === 1) choose(opts[i % 4]);
	});

	const inst = {
		start() {
			s = { score: 0, n: 0, combo: 0, best: 0, rounds: 0, left: START, wait: 0, phase: 'ask', cols: newCols(), bag: [], old: [], said: [], queue: [], row: null, miss: null, answer: '' };
			shownSec = -1;
			el.root.classList.remove('is-paused');
			el.gain.classList.remove('is-on');
			el.letter.textContent = '';
			api.setScore(0);
			newSheet();
			drawTime();
			loop();
		},
		pause() {
			cancelAnimationFrame(raf);
			// no free thinking time behind the pause screen
			el.root.classList.toggle('is-paused', !!s && s.phase !== 'over');
		},
		resume() {
			el.root.classList.remove('is-paused');
			if (s && s.phase !== 'over') loop();
		},
		serialize: () => (s && s.phase !== 'over' ? { v: 2, ...s } : null),
		restore(d) {
			if (!d || d.v !== 2 || !Array.isArray(d.cols) || !d.row) return;
			s = { ...s, ...d };
			shownSec = -1;
			el.letter.textContent = '';
			drawSheet();
			if (s.phase === 'wait') next();
			else ask();
			if (s.phase !== 'over') drawTime();
		},
		destroy() {
			cancelAnimationFrame(raf);
			L.off();
			s = null;
			stage.innerHTML = '';
		},
	};
	current = inst;
	// test hook: rules + data integrity
	stage.kmprDebug = { LIST, ALSO, OVERLAP, lettersFor, options, fits, first, inst, get s() { return s; } };
	return inst;
}
export function destroy() {
	current && current.destroy();
	current = null;
}
