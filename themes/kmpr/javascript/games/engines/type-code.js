/**
 * «تایپ کد» — 60-second typing test in a small code editor (JS snippets, Persian sentences, or mixed).
 * A real (transparent) <input> captures typing so mobile keyboards and Persian IMEs work.
 * Hardware keyboards: the wrong layout (Persian/English) is translated by physical key, so mixed mode needs no switching.
 * Score = round(netWPM × accuracy² × 10), capped at 3000. While running it shows what is already earned.
 */
import { CATALOG } from '../catalog.js';
import { fa, esc, listeners, shuffle } from '../lib/util.js';

export const achievements = CATALOG['type-code'].achievements;

const DURATION = 60;
const MAX_SCORE = 3000;
const MAX_WRONG = 8; // typing stops after this many letters past the first mistake
const SWITCH_WAIT = 4; // phones: the clock waits this long for a keyboard-language change
const MODE_KEY = 'kmpr_tc_mode';

const JS = [
	['let x = 42;', "const name = 'kmpr';", 'count += 1;', 'return true;', 'list.push(item);', 'el.hidden = false;', 'let i = 0;', 'break;', 'score = 100;', 'npm run build', 'git push', 'await save();', 'clearTimeout(t);', 'export default App;'],
	['const sum = (a, b) => a + b;', 'if (user) greet(user.name);', "document.querySelector('#app');", 'for (const p of posts) render(p);', 'export default function App() {}', "import { useState } from 'react';", 'const [open, setOpen] = useState(false);', "git commit -m 'fix login'", 'while (queue.length) run(queue.pop());', 'const last = list[list.length - 1];', "throw new Error('not found');"],
	["const res = await fetch('/wp-json/kmpr/v1/games');", 'items.filter((i) => i.done).map((i) => i.id);', "btn.addEventListener('click', (e) => e.preventDefault());", 'const { data, error } = await api.get(url);', 'localStorage.setItem(key, JSON.stringify(value));', 'const total = cart.reduce((sum, p) => sum + p.price, 0);', "const isMobile = window.matchMedia('(max-width: 640px)');", 'const unique = [...new Set(tags)].sort();'],
	['Object.entries(scores).sort(([, a], [, b]) => b - a).slice(0, 10);', 'const wait = (ms) => new Promise((done) => setTimeout(done, ms));', 'new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && show(e.target)));', "wp_enqueue_script('kmpr-games', $src, [], $ver, ['strategy' => 'defer']);", 'const clamp = (value, min, max) => Math.min(max, Math.max(min, value));', "try { await login(user); } catch (err) { toast(err.message, 'error'); }"],
];

const FA = [
	['کد تمیز بنویس', 'سایت سریع است', 'طراحی وب', 'رنگ و فونت', 'دکمه را بزن', 'سلام دنیا', 'قهوه و کد', 'یک باگ کوچک', 'نسخه تازه آمد', 'صفحه را ببند', 'فایل را ذخیره کن', 'وقت استراحت'],
	['هر روز یک خط کد بهتر از دیروز', 'سرعت سایت روی سئو اثر دارد', 'اول موبایل را طراحی کن', 'کاربر حوصله صبر کردن ندارد', 'باگ را پیدا کن و آرام بمان', 'قبل از انتشار یک بار تست کن', 'فاصله خالی هم بخشی از طراحی است', 'نام خوب نصف خوانایی کد است'],
	['اول مسئله را بفهم و بعد کد بنویس', 'کاربر باید در سه ثانیه بفهمد سایت درباره چیست', 'تست نوشتن یعنی خواب راحت در شب انتشار', 'یک دکمه خوب از صد پاراگراف بهتر است', 'کد را برای آدم بنویس نه فقط برای مرورگر', 'هر عکس سنگین چند مشتری را فراری می دهد', 'پشتیبان بگیر پیش از آن که لازم شود'],
	['طراحی خوب دیده نمی شود اما وقتی نباشد همه متوجه نبودنش می شوند', 'سئو یعنی ساختار درست و محتوای مفید برای آدم ها نه فقط برای ربات ها', 'هر کامپوننت باید یک کار را انجام دهد و آن را خیلی خوب انجام دهد', 'بهترین کد آن است که شش ماه بعد هم بدون توضیح بفهمی چه کار می کند'],
];

const MODES = [
	{ id: 'js', label: 'JS' },
	{ id: 'fa', label: 'فارسی' },
	{ id: 'mix', label: 'ترکیبی' },
];

/* Physical keyboard: US and standard Persian (ISIRI 9147) characters by row; drives the key guide and layout translation. */
const ROWS = [
	['Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal', '`1234567890-=', '~!@#$%^&*()_+', '`1234567890-=', ''],
	['KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash', 'qwertyuiop[]\\', 'QWERTYUIOP{}|', 'ضصثقفغعهخحجچ\\', ''],
	['KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote', "asdfghjkl;'", 'ASDFGHJKL:"', 'شسیبلاتنمکگ', 'ؤئیإأآة'],
	['KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash', 'zxcvbnm,./', 'ZXCVBNM<>?', 'ظطزرذدپو./', '  ژ'],
].map(([codes, ...sets]) => codes.split(' ').map((code, i) => ({ code, js: [sets[0][i], sets[1][i]], fa: [sets[2][i], sets[3][i] || ''] })));
const KEY = {}; // code → key
const CHAR = { js: {}, fa: {} }; // char → [code, shift]
ROWS.flat().forEach((k) => {
	KEY[k.code] = k;
	['js', 'fa'].forEach((l) => k[l].forEach((c, sh) => c && c !== ' ' && (CHAR[l][c] = CHAR[l][c] || [k.code, sh])));
});

/* One spelling for lookalikes: Arabic ي/ك, half-space, vowel marks, «smart» quotes and dashes from phone keyboards, Persian digits. */
const norm = (s) =>
	s
		.replace(/ي/g, 'ی')
		.replace(/ك/g, 'ک')
		.replace(/[\u2018\u2019\u201a\u2032]/g, "'")
		.replace(/[\u201c\u201d\u201e\u2033]/g, '"')
		.replace(/[\u2013\u2014]/g, '-')
		.replace(/\u2026/g, '...')
		.replace(/[\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
		.replace(/[\u200c\u00a0]/g, ' ')
		.replace(/[\u064b-\u0652\u200e\u200f]/g, '');
/* آ ئ ؤ are long-press letters on phones: the plain letter counts too. */
const LOOSE = { آ: 'ا', أ: 'ا', إ: 'ا', ئ: 'ی', ؤ: 'و', ة: 'ه' };
const same = (a, b) => a === b || (a !== undefined && (LOOSE[a] || a) === (LOOSE[b] || b));

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '4/5');
	const L = listeners();
	const cell = (k, label) => `<div class="tc-stat"><dt>${label}</dt><dd data-tc-${k}>۰</dd></div>`;
	stage.innerHTML = `
	<div class="tc" data-tc>
		<div class="tc-top">
			<div class="tc-modes" role="radiogroup" aria-label="نوع متن">
				${MODES.map((m) => `<button type="button" role="radio" data-mode="${m.id}" class="tc-chip">${m.label}</button>`).join('')}
			</div>
			<dl class="tc-stats">${cell('time', 'ثانیه')}${cell('wpm', 'کلمه در دقیقه')}${cell('acc', 'دقت')}${cell('lines', 'قطعه')}</dl>
		</div>
		<div class="tc-card" data-tc-card>
			<div class="tc-bar" aria-hidden="true"><i data-tc-bar></i></div>
			<div class="tc-tab" aria-hidden="true"><i></i><bdi data-tc-file></bdi><span data-tc-pop></span></div>
			<div class="tc-code">
				<p class="tc-row tc-prev" data-tc-prev aria-hidden="true"></p>
				<div class="tc-view"><p class="tc-target" data-tc-target></p><i class="tc-caret" data-tc-caret aria-hidden="true"></i></div>
				<p class="tc-row tc-next" data-tc-next aria-hidden="true"></p>
			</div>
			<input type="text" class="tc-input" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="next" aria-label="محل تایپ" data-tc-input>
			<p class="tc-wake" aria-hidden="true">${api.touch ? 'اینجا بزن تا کیبورد باز شود' : 'اینجا کلیک کن و تایپ را ادامه بده'}</p>
		</div>
		<div class="tc-keys" dir="ltr" aria-hidden="true">
			${ROWS.map((r) => `<div>${r.map((k) => `<kbd data-k="${k.code}"></kbd>`).join('')}</div>`).join('')}
			<div><kbd class="tc-shift" data-k="shift">Shift</kbd><kbd class="tc-space" data-k="Space"></kbd></div>
		</div>
		<p class="tc-hint" data-tc-hint></p>
	</div>`;

	const $ = (s) => stage.querySelector(s);
	const root = $('[data-tc]');
	const card = $('[data-tc-card]');
	const targetEl = $('[data-tc-target]');
	const viewEl = targetEl.parentElement;
	const caret = $('[data-tc-caret]');
	const prevEl = $('[data-tc-prev]');
	const nextEl = $('[data-tc-next]');
	const input = $('[data-tc-input]');
	const wpmEl = $('[data-tc-wpm]');
	const accEl = $('[data-tc-acc]');
	const timeEl = $('[data-tc-time]');
	const linesEl = $('[data-tc-lines]');
	const barEl = $('[data-tc-bar]');
	const fileEl = $('[data-tc-file]');
	const popEl = $('[data-tc-pop]');
	const hintEl = $('[data-tc-hint]');
	const chips = [...stage.querySelectorAll('[data-mode]')];
	const keys = {};
	stage.querySelectorAll('[data-k]').forEach((k) => (keys[k.dataset.k] = k));

	let mode = api.touch ? 'fa' : 'mix';
	try {
		const m = localStorage.getItem(MODE_KEY);
		if (MODES.some((x) => x.id === m)) mode = m;
	} catch (e) {
		/* private mode */
	}
	let s = null;
	let raf = 0;
	let last = 0;
	let looping = false;
	let focusT = 0;
	let layout = ''; // script of the last letter from a hardware keyboard: 'fa' | 'js'
	let litKeys = [];
	let keyLang = '';
	let pools = {};

	const setText = (el, t) => el.textContent !== t && (el.textContent = t);
	const replay = (el, cls) => {
		el.classList.remove(cls);
		void el.offsetWidth;
		el.classList.add(cls);
	};
	const hint = (t, warn = false) => {
		setText(hintEl, t);
		hintEl.classList.toggle('is-warn', warn);
	};

	const nextSnippet = () => {
		const n = s.n++;
		const tier = n < 4 ? 0 : n < 8 ? 1 : n < 13 ? 2 : 3;
		// Mixed mode changes language every two lines
		const lang = mode === 'mix' ? (n % 4 < 2 ? 'js' : 'fa') : mode;
		const key = lang + tier;
		if (!pools[key] || !pools[key].length) pools[key] = shuffle((lang === 'js' ? JS : FA)[tier]);
		return { text: norm(pools[key].pop()), lang };
	};

	/* Letters typed correctly from the start of the line. */
	const goodPrefix = () => {
		const { text } = s.target;
		let n = 0;
		while (n < s.typed.length && same(s.typed[n], text[n])) n++;
		return n;
	};
	const accuracy = () => (s.total ? s.correct / s.total : 1);
	const wpmNow = (sec) => ((s.committed + goodPrefix()) / 5) * (60 / sec);
	const scoreNow = () => {
		const a = accuracy();
		return Math.round(Math.min(MAX_SCORE, wpmNow(DURATION) * a * a * 10));
	};

	/* --- drawing --- */
	const row = (el, item) => {
		el.dir = item && item.lang === 'fa' ? 'rtl' : 'ltr';
		el.classList.toggle('is-fa', !!item && item.lang === 'fa');
		setText(el, item ? item.text : '');
	};
	const placeCaret = () => {
		const cur = targetEl.querySelector('.tc-cur');
		if (!cur) return;
		const rtl = s.target.lang === 'fa';
		const top = cur.offsetTop;
		const h = cur.offsetHeight;
		// Long lines in a short view (keyboard open): keep the caret's text line visible.
		const over = top + h - viewEl.clientHeight;
		const lh = over > 0 ? parseFloat(getComputedStyle(targetEl).lineHeight) || h : 0;
		const shift = over > 0 ? -Math.ceil(over / lh) * lh : 0;
		targetEl.style.transform = shift ? `translateY(${shift}px)` : '';
		const x = cur.offsetLeft + (rtl ? cur.offsetWidth : 0);
		caret.style.height = h + 'px';
		caret.style.transform = `translate(${Math.round(x) - 1}px, ${Math.round(top + shift)}px)`;
	};
	const lightKey = () => {
		const { text, lang } = s.target;
		const n = goodPrefix();
		if (lang !== keyLang) {
			keyLang = lang;
			Object.keys(KEY).forEach((c) => setText(keys[c], lang === 'js' ? KEY[c].js[0].toUpperCase() : KEY[c].fa[0]));
		}
		litKeys.forEach((k) => k.classList.remove('is-on'));
		litKeys = [];
		if (s.typed.length > n) return; // a mistake is waiting: the hint line asks for Backspace
		const c = text[n];
		const hit = c === ' ' ? ['Space', 0] : CHAR[lang][c];
		if (!hit) return;
		litKeys.push(keys[hit[0]]);
		if (hit[1]) litKeys.push(keys.shift);
		litKeys.forEach((k) => k.classList.add('is-on'));
	};
	const render = () => {
		const { text, lang } = s.target;
		const v = s.typed;
		// Merge neighbours with the same state into one span (keeps Persian letters joined).
		let html = '';
		let st = '';
		let buf = '';
		const flush = () => {
			if (buf) html += `<span class="tc-${st}">${esc(buf)}</span>`;
			buf = '';
		};
		for (let i = 0; i < text.length; i++) {
			const now = i < v.length ? (same(v[i], text[i]) ? 'ok' : 'bad') : i === v.length ? 'cur' : 'todo';
			if (now !== st) flush();
			st = now;
			buf += text[i];
		}
		flush();
		if (v.length >= text.length) html += '<span class="tc-cur"> </span>';
		targetEl.innerHTML = html;
		placeCaret();
		lightKey();
	};
	const renderLines = () => {
		const { lang } = s.target;
		viewEl.dir = lang === 'js' ? 'ltr' : 'rtl';
		targetEl.classList.toggle('is-fa', lang === 'fa');
		input.dir = viewEl.dir;
		input.lang = lang === 'js' ? 'en' : 'fa';
		setText(fileEl, lang === 'js' ? 'app.js' : 'متن فارسی');
		row(prevEl, s.done);
		row(nextEl, s.next);
	};
	const updateTime = () => {
		const left = Math.max(0, DURATION - s.t);
		barEl.style.transform = `scaleX(${(left / DURATION).toFixed(4)})`;
		const sec = Math.ceil(left);
		if (sec === s.sec) return;
		s.sec = sec;
		setText(timeEl, fa(sec));
		root.classList.toggle('is-late', s.started && sec <= 10);
		if (s.started && sec <= 5 && sec > 0) api.sfx([['triangle', 620, 620, 0.06, 0.05]]);
	};
	const updateStats = () => {
		setText(wpmEl, fa(s.started ? wpmNow(Math.max(s.t, 3)) : 0));
		setText(accEl, fa(Math.round(accuracy() * 100)) + '٪');
	};

	/* --- rules --- */
	const commit = () => {
		const len = s.target.text.length;
		s.committed += len + 1;
		s.lines++;
		if (s.lineErr === 0 && len >= 15) api.unlock('clean_line');
		if (s.lines >= 10) api.unlock('lines10');
		const speed = len / 5 / (Math.max(0.6, s.t - s.lineT) / 60);
		if (len >= 10 && speed > s.best) s.best = speed;
		setText(linesEl, fa(s.lines));
		setText(popEl, s.lineErr ? `${fa(speed)} کلمه در دقیقه` : `بی‌غلط، ${fa(speed)} کلمه در دقیقه`);
		popEl.classList.toggle('is-clean', !s.lineErr);
		replay(popEl, 'is-in');
		replay(card, 'tc-pop');
		api.sfx(s.lineErr ? 'flip' : 'coin');
		s.done = s.target;
		s.target = s.next;
		s.next = nextSnippet();
		s.lineErr = 0;
		s.lineT = s.t;
		s.typed = '';
		input.value = '';
		if (api.touch && s.done.lang !== s.target.lang) {
			s.wait = SWITCH_WAIT;
			hint(s.target.lang === 'js' ? 'کیبورد را انگلیسی کن؛ زمان صبر می‌کند' : 'کیبورد را فارسی کن؛ زمان صبر می‌کند');
		} else hint('');
		renderLines();
		render();
	};

	const onInput = () => {
		if (!s || s.over || !api.running) return;
		const { text } = s.target;
		// A space pressed out of habit after the last line is not a mistake.
		let v = norm(input.value).replace(/^ +/, '');
		let from = 0;
		while (from < v.length && from < s.typed.length && v[from] === s.typed[from]) from++;
		let firstBad = 0;
		while (firstBad < v.length && same(v[firstBad], text[firstBad])) firstBad++;
		v = v.slice(0, Math.min(text.length, firstBad + MAX_WRONG));
		if (v === s.typed) {
			if (input.value !== v) input.value = v;
			return;
		}
		if (!s.started) {
			s.started = true;
			root.classList.add('is-started');
			chips.forEach((c) => (c.disabled = true));
			hint('');
		}
		s.wait = 0;
		// Every new letter is one keystroke; deletions are free, the mistake itself already counted.
		let bad = false;
		for (let i = from; i < v.length; i++) {
			s.total++;
			if (same(v[i], text[i])) s.correct++;
			else {
				bad = true;
				s.lineErr++;
				if (i === firstBad) s.miss[text[i]] = (s.miss[text[i]] || 0) + 1;
			}
		}
		if (bad) {
			replay(card, 'tc-err');
			api.sfx('wrong');
		} else if (v.length > from) api.sfx('type');
		s.typed = v;
		if (firstBad >= text.length) commit();
		else {
			if (input.value !== v) input.value = v;
			if (v.length > firstBad) hint(api.touch ? 'غلط قرمز را پاک کن و ادامه بده' : 'با Backspace تا غلط قرمز برگرد', true);
			else hint('');
			render();
		}
		updateStats();
		api.setScore(scoreNow());
	};

	const summary = (w, a) => {
		if (!s.committed && !goodPrefix()) return 'این بار متنی درست تایپ نشد. از حالت فارسی شروع کن و حرف‌ها را یکی‌یکی جلو ببر.';
		const out = [`${fa(w)} کلمه در دقیقه با دقت ${fa(a)}٪ و ${fa(s.lines)} قطعه کامل.`];
		if (s.best && s.lines > 1) out.push(`سریع‌ترین قطعه‌ات ${fa(s.best)} کلمه در دقیقه بود.`);
		const worst = Object.keys(s.miss).sort((x, y) => s.miss[y] - s.miss[x])[0];
		if (a < 90) out.push('کمی آرام‌تر تایپ کن؛ دقت در امتیاز دو بار ضرب می‌شود.');
		else if (worst && s.miss[worst] > 1) out.push(worst === ' ' ? 'بیشتر غلط‌ها سر فاصله بود؛ بین کلمه‌ها عجله نکن.' : `بیشترین غلطت روی \u2068${worst}\u2069 بود؛ دفعه بعد حواست به آن باشد.`);
		else out.push('دقتت عالی است؛ حالا می‌توانی تندتر بروی.');
		return out.join(' ');
	};
	const end = () => {
		s.over = true;
		stopLoop();
		input.blur();
		const w = Math.round(wpmNow(DURATION));
		const acc = accuracy();
		if (w >= 30) api.unlock('wpm30');
		if (w >= 50) api.unlock('wpm50');
		if (w >= 70) api.unlock('wpm70');
		if (acc >= 0.98 && s.total >= 50) api.unlock('acc98');
		const a = Math.round(acc * 100);
		api.over({ score: scoreNow(), meta: { wpm: w, accuracy: a, summary: summary(w, a) } });
	};

	const frame = (t) => {
		if (!looping) return;
		const dt = Math.min(0.25, Math.max(0, (t - last) / 1000));
		last = t;
		if (s.started && !s.over) {
			if (s.wait > 0) {
				s.wait -= dt;
				if (s.wait <= 0) hint('زمان دوباره راه افتاد؛ ادامه بده');
			}
			else {
				s.t += dt;
				if (s.t >= DURATION) {
					updateTime();
					end();
					return;
				}
				updateTime();
				if (s.t - s.statT > 0.25) {
					s.statT = s.t;
					updateStats();
				}
			}
		}
		raf = requestAnimationFrame(frame);
	};
	const startLoop = () => {
		if (looping) return;
		looping = true;
		last = performance.now();
		raf = requestAnimationFrame(frame);
	};
	function stopLoop() {
		looping = false;
		cancelAnimationFrame(raf);
	}

	/* --- focus + phone keyboard --- */
	const caretToEnd = () => {
		const n = input.value.length;
		if (input.selectionStart !== n || input.selectionEnd !== n) input.setSelectionRange(n, n);
	};
	const focusInput = () => {
		input.disabled = false;
		// Right away: iOS opens the keyboard only inside the tap. Again later: entering fullscreen may steal the focus.
		input.focus({ preventScroll: true });
		clearTimeout(focusT);
		focusT = setTimeout(() => api.running && document.activeElement !== input && input.focus({ preventScroll: true }), 60);
	};
	const vv = window.visualViewport;
	const fit = () => {
		let top = '';
		let height = '';
		if (vv && api.touch && vv.scale < 1.05) {
			const r = stage.getBoundingClientRect();
			const bottom = vv.offsetTop + vv.height;
			if (bottom < r.bottom - 80 && bottom > r.top) {
				const y = Math.max(0, vv.offsetTop - r.top);
				top = y + 'px';
				height = Math.max(96, bottom - r.top - y) + 'px';
			}
		}
		root.style.top = top;
		root.style.height = height;
	};
	if (vv) {
		L.on(vv, 'resize', fit);
		L.on(vv, 'scroll', fit);
	}
	const ro = new ResizeObserver(() => s && placeCaret());
	ro.observe(viewEl);
	document.fonts && document.fonts.ready.then(() => s && placeCaret());

	const reset = () => {
		s = { started: false, over: false, t: 0, sec: -1, statT: 0, wait: 0, total: 0, correct: 0, committed: 0, lines: 0, lineErr: 0, lineT: 0, best: 0, miss: {}, typed: '', target: null, next: null, done: null, n: 0 };
		pools = {};
		s.target = nextSnippet();
		s.next = nextSnippet();
		input.value = '';
		root.classList.remove('is-started', 'is-late');
		card.classList.remove('tc-err', 'tc-pop');
		popEl.classList.remove('is-in');
		setText(linesEl, fa(0));
		hint(api.touch ? 'نوع متن را انتخاب کن و تایپ کن؛ زمان با اولین حرف شروع می‌شود' : mode === 'mix' ? 'تایپ کن؛ زمان با اولین حرف شروع می‌شود و لازم نیست زبان کیبورد را عوض کنی' : 'تایپ کن؛ زمان با اولین حرف شروع می‌شود');
		chips.forEach((c) => {
			const on = c.dataset.mode === mode;
			c.disabled = false;
			c.setAttribute('aria-checked', String(on));
			c.classList.toggle('is-on', on);
		});
		renderLines();
		render();
		updateTime();
		updateStats();
	};
	const showMode = () => api.hud({ level: MODES.find((m) => m.id === mode).label, levelLabel: 'حالت' });

	chips.forEach((c) =>
		L.on(c, 'click', () => {
			if (!api.running || s.started) return;
			mode = c.dataset.mode;
			try {
				localStorage.setItem(MODE_KEY, mode);
			} catch (e) {
				/* private mode */
			}
			api.sfx('click');
			reset();
			showMode();
			focusInput();
		})
	);
	L.on(input, 'input', onInput);
	L.on(input, 'keydown', (e) => {
		if (e.key === 'Enter' || /^(Arrow|Home|End|Page)/.test(e.key)) {
			e.preventDefault(); // the caret always stays at the end of the typed text
			return;
		}
		if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || !api.running || s.over) return;
		if (/[\u0621-\u06cc]/.test(e.key)) layout = 'fa';
		else if (/[a-z]/i.test(e.key)) layout = 'js';
		const { lang } = s.target;
		const k = KEY[e.code];
		if (!k || !layout || layout === lang) return;
		const ch = k[lang][e.shiftKey ? 1 : 0] || k[lang][0];
		if (!ch || ch === ' ') return;
		e.preventDefault();
		input.value += ch;
		onInput();
	});
	['click', 'focus', 'select', 'keyup'].forEach((t) => L.on(input, t, caretToEnd));
	L.on(input, 'focus', () => card.classList.add('is-focus'));
	L.on(input, 'blur', () => card.classList.remove('is-focus'));
	['paste', 'drop', 'contextmenu'].forEach((t) => L.on(input, t, (e) => e.preventDefault()));
	// Clicking around the text must not take the keyboard away.
	L.on(root, 'pointerdown', (e) => {
		if (!api.running || e.target === input || e.target.closest('button')) return;
		e.preventDefault();
		focusInput();
	});
	L.on(root, 'mousedown', (e) => e.target !== input && !e.target.closest('button') && e.preventDefault());
	// Typing after pressing e.g. the sound button goes to the text (and «p» does not pause the test).
	L.on(
		window,
		'keydown',
		(e) => {
			if (!api.running || !s || s.over || e.key.length !== 1 || e.key === ' ' || e.ctrlKey || e.metaKey || e.altKey) return;
			if (e.target.closest && e.target.closest('input, textarea, select, dialog')) return;
			e.stopPropagation();
			input.focus({ preventScroll: true });
		},
		true
	);

	reset();
	input.disabled = true;

	const inst = {
		start() {
			reset();
			api.setScore(0);
			showMode();
			startLoop();
			focusInput();
			fit();
		},
		pause() {
			stopLoop();
			clearTimeout(focusT);
			input.disabled = true;
		},
		resume() {
			if (!s || s.over) return;
			startLoop();
			focusInput();
		},
		destroy() {
			stopLoop();
			clearTimeout(focusT);
			ro.disconnect();
			L.off();
			delete stage.kmprDebug;
			stage.innerHTML = '';
		},
		get run() {
			return s;
		},
	};
	stage.kmprDebug = inst; // QC hook
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
