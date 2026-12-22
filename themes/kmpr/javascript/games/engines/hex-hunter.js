/**
 * «معمای رنگ» — colour-code puzzle for web people.
 * Swatch → pick its code, or code → pick its swatch. Formats progress hex → rgb() → hsl(), then mixed.
 * Distractors get perceptually closer every level (OKLab distance, never below what an eye can tell apart);
 * per-question timer; 3 lives; streak multiplier; a small stock of «remove two» helps.
 * After every answer all four tiles show colour + code, and a miss compares both colours side by side.
 */
import { CATALOG } from '../catalog.js';
import { clamp, rand, shuffle, listeners, fa, esc } from '../lib/util.js';

export const achievements = CATALOG['hex-hunter'].achievements;

const PER_LEVEL = 5;
const WAIT_OK = 0.75; // seconds between questions
const WAIT_LEVEL = 1.5;
const WAIT_MISS = 2.4; // long enough to compare the two colours…
const SKIP_AFTER = 1; // …but a tap may skip it after this
const DIGITS = { '۱': 1, '۲': 2, '۳': 3, '۴': 4, '٤': 4, 1: 1, 2: 2, 3: 3, 4: 4 };
const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
const CROSS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';

/* ---------- colour maths ---------- */
const hsl2rgb = (h, s, l) => {
	s /= 100;
	l /= 100;
	const k = (n) => (n + h / 30) % 12;
	const a = s * Math.min(l, 1 - l);
	const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
	return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
};
const rgb2hsl = ([r, g, b]) => {
	r /= 255;
	g /= 255;
	b /= 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	let h = 0;
	let s = 0;
	const l = (max + min) / 2;
	if (max !== min) {
		const d = max - min;
		s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
		if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
		else if (max === g) h = (b - r) / d + 2;
		else h = (r - g) / d + 4;
		h *= 60;
	}
	return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
};
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const css = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const fmt = (c, f) => {
	if (f === 'hex') return hex(c);
	if (f === 'rgb') return css(c);
	const [h, s, l] = rgb2hsl(c);
	return `hsl(${h}, ${s}%, ${l}%)`;
};
/** Code with its red / green / blue parts tinted, so the notation explains itself. */
const codeHtml = (c, f) => {
	if (f === 'hsl') return esc(fmt(c, f));
	const p = f === 'hex' ? c.map((v) => v.toString(16).padStart(2, '0')) : c;
	const t = p.map((v, i) => `<i class="hexh-${'rgb'[i]}">${v}</i>`);
	return f === 'hex' ? '#' + t.join('') : `rgb(${t.join(', ')})`;
};
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** OKLab: distances here follow the eye, unlike raw RGB distances. */
const lab = (c) => {
	const r = lin(c[0]);
	const g = lin(c[1]);
	const b = lin(c[2]);
	const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b);
	const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b);
	const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
	return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
};
const dist = (a, b) => 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ink = (c) => (lab(c)[0] > 0.6 ? '#0a1120' : '#fff');

/* ---------- difficulty ---------- */
const FORMATS = ['hex', 'rgb', 'hsl'];
const formatFor = (level) => FORMATS[level <= 3 ? 0 : level <= 6 ? 1 : level <= 9 ? 2 : Math.floor(Math.random() * 3)];
const isNewFormat = (level) => level === 1 || level === 4 || level === 7;
const timeFor = (level) => Math.max(4.5, 11 - (level - 1) * 0.6) + (isNewFormat(level) ? 1.5 : 0);
const gapFor = (level) => Math.max(6, 17 - (level - 1) * 1.1) + (isNewFormat(level) ? 3 : 0);

const LEGEND = {
	hex: 'دو رقم اول <i class="hexh-r">قرمز</i>، دو تای وسط <i class="hexh-g">سبز</i>، دو تای آخر <i class="hexh-b">آبی</i>. هر چه به <bdi>ff</bdi> نزدیک‌تر، پرنورتر.',
	rgb: 'سه عدد به ترتیب <i class="hexh-r">قرمز</i>، <i class="hexh-g">سبز</i> و <i class="hexh-b">آبی</i> هستند؛ از ۰ (خاموش) تا ۲۵۵ (پرنور).',
	hsl: 'عدد اول جای رنگ روی این نوار است؛ دومی پررنگی، سومی روشنی.<span class="hexh__hue" dir="ltr"><b>0</b><b>120</b><b>240</b><b>360</b></span>',
};
const TIP = {
	hex: 'دفعه بعد اول ببین کدام جفت رقم بزرگ‌تر است: اولی قرمز، وسطی سبز، آخری آبی.',
	rgb: 'دفعه بعد اول بزرگ‌ترین عدد را پیدا کن: به ترتیب قرمز، سبز و آبی.',
	hsl: 'دفعه بعد از عدد اول شروع کن: صفر قرمز است، ۱۲۰ سبز و ۲۴۰ آبی.',
};
/** One plain sentence: how the picked colour differs from the right one. */
const whyWrong = (target, got, format) => {
	if (format === 'hsl') {
		const [h, s, l] = rgb2hsl(target);
		const [h2, s2, l2] = rgb2hsl(got);
		const dh = Math.abs(((h2 - h + 540) % 360) - 180);
		if (dh > 15) return 'جای رنگش روی چرخه (عدد اول) فرق دارد.';
		if (Math.abs(l2 - l) >= Math.abs(s2 - s) * 0.6) return `انتخابت ${l2 > l ? 'روشن‌تر' : 'تیره‌تر'} است؛ عدد سوم را ببین.`;
		return `انتخابت ${s2 > s ? 'پررنگ‌تر' : 'کم‌رنگ‌تر'} است؛ عدد دوم را ببین.`;
	}
	let k = 0;
	for (let i = 1; i < 3; i++) if (Math.abs(got[i] - target[i]) > Math.abs(got[k] - target[k])) k = i;
	return `انتخابت ${['قرمز', 'سبز', 'آبی'][k]} ${got[k] > target[k] ? 'بیشتری' : 'کمتری'} دارد.`;
};

const makeOptions = (level, format) => {
	const target = hsl2rgb(rand(0, 360), rand(35, 95), rand(25, 75));
	const tl = lab(target);
	const gap = gapFor(level);
	const opts = [target];
	const labs = [tl];
	const texts = [fmt(target, format)];
	let spread = gap * 7;
	let far = gap * 2.4;
	for (let n = 0; opts.length < 4 && n < 4000; n++) {
		const c = target.map((v) => clamp(Math.round(v + rand(-spread, spread)), 0, 255));
		// Widen the search slowly: colours near a corner of the cube have few neighbours.
		spread = Math.min(255, spread + 0.4);
		far += 0.05;
		const cl = lab(c);
		if (dist(tl, cl) > far || labs.some((o) => dist(o, cl) < gap)) continue;
		const t = fmt(c, format);
		if (texts.includes(t)) continue;
		opts.push(c);
		labs.push(cl);
		texts.push(t);
	}
	const options = shuffle(opts);
	return { options, ans: options.indexOf(target) };
};

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	const root = document.createElement('div');
	root.className = 'hexh';
	root.innerHTML = `
		<div class="hexh__in">
			<div class="hexh__top">
				<div class="hexh__timer" aria-hidden="true"><span data-bar></span></div>
				<div class="hexh__meta">
					<button type="button" class="hexh__help" data-help><span>حذف دو گزینه</span><b data-help-n></b></button>
					<div class="hexh__pal" data-pal role="img">${'<i></i>'.repeat(PER_LEVEL)}</div>
					<span class="hexh__mult" data-mult></span>
				</div>
			</div>
			<p class="hexh__prompt" data-prompt></p>
			<div class="hexh__panel" data-panel></div>
			<div class="hexh__msg" data-msg role="status"></div>
			<div class="hexh__options" data-options role="group" aria-label="گزینه‌ها">${[1, 2, 3, 4]
				.map((n) => `<button type="button" class="hexh__opt" data-i="${n - 1}"><span class="hexh__key">${fa(n)}</span><code dir="ltr"></code></button>`)
				.join('')}</div>
		</div>
		<span class="hexh__fly" data-fly aria-hidden="true"></span>`;
	stage.appendChild(root);
	const $ = (q) => root.querySelector(`[data-${q}]`);
	const inner = root.firstElementChild;
	const bar = $('bar');
	const panel = $('panel');
	const optEl = $('options');
	const promptEl = $('prompt');
	const msgEl = $('msg');
	const helpEl = $('help');
	const helpN = $('help-n');
	const multEl = $('mult');
	const palEl = $('pal');
	const flyEl = $('fly');
	const btns = [...optEl.children];
	const reduced = api.reducedMotion;

	let s = null;
	let raf = 0;
	let last = 0;
	let running = false;

	const mult = () => Math.min(3, 1 + Math.floor(s.streak / 3));
	const anim = (el, frames, duration, easing = 'ease-out') => !reduced && el.animate && el.animate(frames, { duration, easing });
	const say = (html, tone = '') => {
		if (msgEl.dataset.html === html) return;
		msgEl.dataset.html = html;
		msgEl.dataset.tone = tone;
		msgEl.innerHTML = html;
	};

	const newRun = () => ({ score: 0, lives: 3, level: 1, correct: 0, streak: 0, bestStreak: 0, late: 0, miss: '', help: 2, pal: [], q: null, wait: 0, waited: 0, skip: false, done: false, over: false });

	const nextQuestion = () => {
		const format = formatFor(s.level);
		const time = timeFor(s.level);
		s.q = { ...makeOptions(s.level, format), format, reverse: Math.random() < 0.45, time, left: time, answered: false, cut: [] };
		s.wait = 0;
		if (s.pal.length >= PER_LEVEL) s.pal = [];
		render();
		anim(panel, [{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], 200);
		anim(optEl, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 200);
	};

	const status = () => {
		const m = mult();
		multEl.textContent = `ضریب ${fa(m)}`;
		multEl.dataset.on = m > 1 ? '1' : '0';
		[...palEl.children].forEach((p, i) => (p.style.background = s.pal[i] ? css(s.pal[i]) : ''));
		palEl.setAttribute('aria-label', `${fa(s.pal.length)} از ${fa(PER_LEVEL)} رنگ این مرحله`);
		helpN.textContent = fa(s.help);
		helpEl.setAttribute('aria-disabled', String(!canHelp()));
	};
	const canHelp = () => !!s.q && !s.q.answered && s.help > 0 && !s.q.cut.length;

	const render = () => {
		const q = s.q;
		const target = q.options[q.ans];
		promptEl.textContent = q.reverse ? 'این کد کدام رنگ است؟' : 'کد این رنگ کدام است؟';
		panel.className = 'hexh__panel' + (q.reverse ? ' is-code' : '');
		panel.style.background = q.reverse ? '' : css(target);
		panel.innerHTML = q.reverse ? `<code dir="ltr">${codeHtml(target, q.format)}</code>` : '<span class="sr-only">رنگ هدف</span>';
		optEl.className = 'hexh__options' + (q.reverse ? ' is-swatches' : '') + (q.format !== 'hex' ? ' is-long' : '');
		btns.forEach((b, i) => {
			const c = q.options[i];
			b.className = 'hexh__opt' + (q.cut.includes(i) ? ' is-cut' : '');
			b.setAttribute('aria-disabled', String(q.cut.includes(i)));
			b.style.setProperty('--c', css(c));
			b.style.setProperty('--ink', ink(c));
			b.firstChild.textContent = fa(i + 1);
			b.lastChild.innerHTML = codeHtml(c, q.format);
			if (q.reverse) b.setAttribute('aria-label', `گزینه ${fa(i + 1)}`);
			else b.removeAttribute('aria-label');
		});
		say(isNewFormat(s.level) ? LEGEND[q.format] : '');
		status();
	};

	/** Show colour + code everywhere; on a miss split the panel: right colour next to the picked one. */
	const reveal = (i) => {
		const q = s.q;
		const half = (k, label) => `<div style="background:${css(q.options[k])};color:${ink(q.options[k])}">${label ? `<small>${label}</small>` : ''}<code dir="ltr">${esc(fmt(q.options[k], q.format))}</code></div>`;
		panel.className = 'hexh__panel is-open';
		panel.innerHTML = i >= 0 && i !== q.ans ? half(q.ans, 'رنگ درست') + half(i, 'انتخاب تو') : half(q.ans, '');
		optEl.classList.add('is-open');
		btns.forEach((b, k) => {
			b.setAttribute('aria-disabled', 'true');
			b.removeAttribute('aria-label');
			if (k === q.ans) {
				b.classList.add('is-correct');
				b.firstChild.innerHTML = CHECK;
			} else if (k === i) {
				b.classList.add('is-wrong');
				b.firstChild.innerHTML = CROSS;
			}
		});
	};

	const answer = (i) => {
		if (!running || !s || s.done || !s.q || s.q.answered || s.q.cut.includes(i)) return;
		const q = s.q;
		const ok = i === q.ans;
		q.answered = true;
		s.waited = 0;
		s.skip = !ok;
		s.wait = ok ? WAIT_OK : WAIT_MISS;
		reveal(i);
		if (ok) {
			s.streak++;
			s.correct++;
			s.bestStreak = Math.max(s.bestStreak, s.streak);
			s.pal.push(q.options[i]);
			const pts = Math.round((50 + 50 * (q.left / q.time)) * mult() * Math.min(2, 1 + (s.level - 1) * 0.05) * (q.cut.length ? 0.5 : 1));
			s.score += pts;
			api.setScore(s.score);
			api.sfx('coin');
			fly('+' + fa(pts));
			say(s.streak < 9 && s.streak % 3 === 0 ? `${fa(s.streak)} تا پشت سر هم! از حالا امتیازت ${fa(mult())} برابر است.` : q.time - q.left < 2 ? 'سریع و درست!' : 'درست بود.', 'ok');
			api.unlock('first');
			if (s.streak >= 10) api.unlock('streak10');
			if (q.time - q.left < 1) api.unlock('fast');
			if (s.score >= 5000) api.unlock('s5k');
			if (s.correct % PER_LEVEL === 0) levelUp();
		} else {
			s.streak = 0;
			s.lives--;
			s.miss = q.format;
			if (i < 0) s.late++;
			api.hud({ lives: s.lives });
			api.sfx('wrong');
			anim(inner, [0, -7, 7, -4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 320);
			if (navigator.vibrate) navigator.vibrate(60);
			say(i < 0 ? 'وقت تمام شد؛ جواب درست این بود.' : whyWrong(q.options[q.ans], q.options[i], q.format), 'bad');
			if (s.lives <= 0) {
				s.done = true;
				s.skip = false;
				s.wait = 1.7;
			}
		}
		status();
	};

	const levelUp = () => {
		s.level++;
		s.wait = WAIT_LEVEL;
		api.hud({ level: s.level });
		api.sfx('level');
		if (s.level >= 7) api.unlock('hsl');
		if (s.level >= 10) api.unlock('level10');
		const fresh = isNewFormat(s.level);
		if (fresh) s.help = Math.min(3, s.help + 1);
		const what = fresh ? `کدها از حالا <bdi dir="ltr">${formatFor(s.level)}()</bdi> هستند. یک «حذف دو گزینه» هم گرفتی.` : s.level === 10 ? 'از این‌جا هر سه نوع کد قاطی می‌آیند.' : 'رنگ‌ها به هم نزدیک‌تر می‌شوند.';
		say(`<b>مرحله ${fa(s.level)}</b>؛ ${what}`, 'ok');
	};

	const help = () => {
		if (!running || !canHelp()) return;
		const q = s.q;
		s.help--;
		q.cut = shuffle([0, 1, 2, 3].filter((i) => i !== q.ans)).slice(0, 2);
		q.cut.forEach((i) => {
			btns[i].classList.add('is-cut');
			btns[i].setAttribute('aria-disabled', 'true');
		});
		api.sfx('flip');
		status();
	};

	const fly = (txt) => {
		const r = panel.getBoundingClientRect();
		const o = root.getBoundingClientRect();
		flyEl.textContent = txt;
		flyEl.style.left = r.left - o.left + r.width / 2 + 'px';
		flyEl.style.top = r.top - o.top + r.height * 0.3 + 'px';
		if (!flyEl.animate) return;
		const up = reduced ? '' : ' translateY(-28px)';
		flyEl.animate([{ opacity: 0, transform: 'translate(-50%,-50%)' }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0, transform: `translate(-50%,-50%)${up}` }], { duration: 750, easing: 'ease-out' });
		anim(palEl.children[s.pal.length - 1], [{ transform: 'scale(.2)' }, { transform: 'scale(1.5)' }, { transform: 'none' }], 380);
	};

	const finish = () => {
		running = false;
		s.over = true;
		cancelAnimationFrame(raf);
		const n = s.correct;
		const did = n ? `تا مرحله ${fa(s.level)} رفتی و ${fa(n)} رنگ را درست گفتی${s.bestStreak > 2 ? `؛ بهترین زنجیره‌ات ${fa(s.bestStreak)} تا بود` : ''}. ` : 'این بار هیچ رنگی درست نشد. ';
		const tip = s.late > 1 ? 'وقت کم آوردی؛ اگر بین چند گزینه ماندی، «حذف دو گزینه» را بزن.' : TIP[s.miss] || TIP.hex;
		api.over({ score: s.score, meta: { level: s.level, combo: s.bestStreak, summary: did + tip } });
	};

	const frame = (t) => {
		if (!running) return;
		const dt = clamp((t - last) / 1000, 0, 0.05);
		last = t;
		const q = s.q;
		if (s.wait > 0) {
			s.wait -= dt;
			s.waited += dt;
			if (s.wait <= 0) {
				if (s.done) return finish();
				nextQuestion();
			}
		} else if (!q.answered) {
			const was = Math.ceil(q.left);
			q.left = Math.max(0, q.left - dt);
			if (q.left <= 0) answer(-1);
			else if (q.left < 3 && Math.ceil(q.left) < was) api.sfx('type');
		}
		drawBar();
		raf = requestAnimationFrame(frame);
	};
	const drawBar = () => {
		const f = s.q.left / s.q.time;
		bar.style.transform = `scaleX(${f.toFixed(4)})`;
		const low = s.q.left < 3 ? '1' : '0';
		if (bar.dataset.low !== low) bar.dataset.low = low;
	};
	const skip = () => {
		if (running && s.skip && s.wait > 0 && s.waited >= SKIP_AFTER) s.wait = 0.001;
	};

	L.on(root, 'click', (e) => {
		if (!s || !s.q) return;
		if (s.q.answered) return skip();
		const b = e.target.closest('.hexh__opt');
		if (b) answer(Number(b.dataset.i));
		else if (e.target.closest('[data-help]')) help();
	});
	L.on(window, 'keydown', (e) => {
		// e.repeat: a held key must not answer the next question.
		if (!api.running || !running || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
		const n = DIGITS[e.key] || Number((/^(?:Digit|Numpad)([1-4])$/.exec(e.code) || [])[1]);
		if (n) {
			e.preventDefault();
			if (s.q.answered) skip();
			else answer(n - 1);
		} else if (e.code === 'KeyH') help();
		else if (/^Arrow/.test(e.key)) {
			// 2×2 grid, right-to-left: option 1 is top right.
			e.preventDefault();
			const at = btns.indexOf(document.activeElement);
			const to = at < 0 ? 0 : e.key === 'ArrowUp' || e.key === 'ArrowDown' ? at ^ 2 : at ^ 1;
			btns[to].focus();
		}
	});

	// attract preview
	s = newRun();
	s.pal = [[251, 113, 133], [56, 189, 248], [52, 211, 153]];
	s.q = { options: [[217, 119, 6], [56, 189, 248], [52, 211, 153], [167, 139, 250]], ans: 0, format: 'hex', reverse: false, time: 1, left: 1, answered: true, cut: [] };
	render();

	const go = () => {
		cancelAnimationFrame(raf);
		running = true;
		last = performance.now();
		raf = requestAnimationFrame(frame);
	};
	const hud = () => api.hud({ level: s.level, levelLabel: 'مرحله', lives: s.lives });

	const inst = {
		/** test/debug hook (read-only use) */
		get _s() {
			return s;
		},
		start() {
			s = newRun();
			hud();
			api.setScore(0);
			nextQuestion();
			go();
		},
		pause() {
			running = false;
			cancelAnimationFrame(raf);
		},
		resume() {
			if (s && s.q && !s.over) go();
		},
		serialize() {
			return s && !s.done ? s : null;
		},
		restore(d) {
			if (!d || !(d.lives > 0) || !(d.level > 0) || !d.q || !Array.isArray(d.q.options)) throw new Error('bad snapshot');
			s = { ...newRun(), ...d, wait: 0, over: false };
			hud();
			if (s.q.answered) nextQuestion();
			else render();
			drawBar();
		},
		destroy() {
			running = false;
			cancelAnimationFrame(raf);
			L.off();
			root.remove();
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
		},
	};
	stage.kmprDebug = inst;
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
