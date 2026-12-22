/**
 * «درست یا غلط» — mental-math sprint on flash cards. A claim appears: is it right?
 * Right side = درست, left side = غلط: buttons, arrow keys and swiping the card all agree.
 * 60 s on the clock, +1 s per correct, −2 s per mistake; every 3 in a row raise the multiplier (max ×10).
 * All game time (clock, answer reveal) runs in one rAF loop, so pause / restart / destroy leave nothing behind.
 */
import { CATALOG } from '../catalog.js';
import { fa, faDec, clamp, listeners, randInt, pick } from '../lib/util.js';

export const achievements = CATALOG['math-sprint'].achievements;
const START = 60;
const REVEAL = 1; // s the right answer stays on screen after a mistake (clock stopped)
const GAP = 110; // ms: ignores accidental double taps, not fast players
const SWIPE = 64; // px
// Server caps (inc/games.php: max 120000, pps 600) — stay just under so a very fast run is never refused.
const MAX = 120000, PPS = 590;
const OPS = { '+': 'جمع', '−': 'تفریق', '×': 'ضرب', '÷': 'تقسیم' };
const TIPS = {
	'+': 'در جمع، اول یکان‌ها را چک کن.',
	'−': 'در تفریق، جواب را با عدد دوم جمع بزن و ببین به اولی می‌رسی یا نه.',
	'×': 'در ضرب، اول رقم آخر را چک کن.',
	'÷': 'در تقسیم، جواب را در عدد دوم ضرب کن.',
};
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
let current = null;

const multOf = (combo) => 1 + Math.min(9, Math.floor(combo / 3));

/** One claim for a level: { op, a, b, r (true result), shown, truth }. */
function claim(lvl, truth) {
	const k = Math.min(lvl, 12);
	const op = pick(k < 2 ? ['+', '−'] : k < 4 ? ['+', '−', '×'] : ['+', '−', '×', '÷']);
	const big = 7 + k * 6;
	let a = randInt(2, big), b = randInt(2, big), r, near;
	if (op === '×') {
		a = randInt(2, 4 + k * 2); b = randInt(2, 9 + k); r = a * b;
		near = [r + a, r - a, r + b, r - b, r + 10, r - 10, r + 2];
	} else if (op === '÷') {
		b = randInt(2, 9 + k); r = randInt(2, 9 + k); a = b * r;
		near = [r + 1, r - 1, r + 2, r - 2];
	} else {
		if (op === '−' && b > a) [a, b] = [b, a];
		r = op === '−' ? a - b : a + b;
		near = [r + 1, r - 1, r + 2, r - 2, r + 10, r - 10];
	}
	const shown = truth ? r : pick(near.filter((n) => n !== r && n >= (op === '÷' ? 1 : 0)));
	return { op, a, b, r, shown, truth };
}

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	const calm = api.reducedMotion;
	const card = `<div class="ms__card" data-ms-card><p class="ms__ask"></p><p class="ms__eq" dir="ltr"></p><p class="ms__fix"></p><i class="ms__stamp ms__stamp--yes">${TICK}</i><i class="ms__stamp ms__stamp--no">${CROSS}</i></div>`;
	stage.innerHTML = `<div class="ms"><div class="ms__in">
		<div class="ms__top">
			<div class="ms__lvl"><b data-ms-lvl></b><i><s data-ms-lp></s></i></div>
			<div class="ms__combo"><b dir="ltr" data-ms-combo></b><span data-ms-pips><i></i><i></i><i></i></span></div>
			<div class="ms__time"><em dir="ltr" data-ms-dt></em><b data-ms-time></b><small>ثانیه</small></div>
			<div class="ms__bar"><i data-ms-bar></i></div>
		</div>
		<button type="button" class="ms__btn ms__btn--yes" data-a="1">${TICK}درست</button>
		<div class="ms__deck" data-ms-deck>${card}${card}<b class="ms__gain" dir="ltr" data-ms-gain></b></div>
		<button type="button" class="ms__btn ms__btn--no" data-a="0">${CROSS}غلط</button>
		<p class="ms__hint" data-ms-hint>${api.touch ? 'دکمه را بزن یا کارت را به راست و چپ بکش' : 'کلید راست: درست، کلید چپ: غلط'}</p>
	</div></div>`;
	const $ = (q) => stage.querySelector(`[data-ms-${q}]`);
	const root = stage.firstElementChild;
	const el = { lvl: $('lvl'), lp: $('lp'), combo: $('combo'), pips: [...$('pips').children], time: $('time'), dt: $('dt'), bar: $('bar'), deck: $('deck'), gain: $('gain'), hint: $('hint') };
	const cards = [...stage.querySelectorAll('[data-ms-card]')].map((n) => ({ n, ask: n.children[0], eq: n.children[1], fix: n.children[2] }));
	let s = null, raf = 0, last = 0, front = 0, drag = null;

	/* --- motion: transform/opacity only; every animation is dropped on restart and destroy --- */
	const move = (n, frames, ms, easing = 'ease-out') => n.animate && n.animate(frames, { duration: ms, easing });
	const settle = () => stage.getAnimations && stage.getAnimations({ subtree: true }).forEach((a) => a instanceof CSSTransition || a.cancel());
	const pop = (n, text, cls) => {
		n.textContent = text;
		n.className = n.className.split(' ')[0] + ' ' + cls;
		move(n, calm ? [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }] : [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none', offset: 0.2 }, { opacity: 1, transform: 'none', offset: 0.65 }, { opacity: 0, transform: 'translateY(-14px)' }], 750);
	};

	/* --- drawing --- */
	const paint = (c, q, ask) => {
		c.n.className = 'ms__card';
		c.n.style.cssText = '';
		c.ask.textContent = ask;
		c.fix.textContent = '';
		const left = `${fa(q.a)} ${q.op} ${fa(q.b)}`, right = `= ${fa(q.shown)}`;
		// Font size follows the widest line (portrait: two lines, wide card: one line).
		c.eq.style.setProperty('--two', Math.max(left.length, right.length, 5));
		c.eq.style.setProperty('--one', left.length + right.length + 1);
		c.eq.innerHTML = `<span>${fa(q.a)} <i>${q.op}</i> ${fa(q.b)}</span> <span><i>=</i> <b>${fa(q.shown)}</b></span>`;
	};
	const hud = () => {
		const lvl = s ? s.lvl : 0, n = s ? s.n : 0, combo = s ? s.combo : 0, m = multOf(combo);
		el.lvl.textContent = `سطح ${fa(lvl + 1)}`;
		el.lp.style.transform = `scaleX(${(n % 8) / 8})`;
		el.combo.textContent = `×${fa(m)}`;
		el.combo.parentNode.classList.toggle('is-on', m > 1);
		el.pips.forEach((p, i) => p.classList.toggle('is-on', m === 10 || i < combo % 3));
	};
	const clock = () => {
		const t = Math.max(0, Math.ceil(s ? s.left : START));
		el.bar.style.transform = `scaleX(${clamp((s ? s.left : START) / START, 0, 1)})`;
		if (s && t === s.shownT) return;
		el.time.textContent = fa(t);
		root.classList.toggle('is-low', t <= 10);
		if (s) {
			if (t <= 5 && t > 0 && t < s.shownT) api.sfx('type');
			s.shownT = t;
		}
	};

	/* --- rules --- */
	const next = (ask = 'این حساب درست است؟') => {
		let q;
		// Fair coin, but never more than 4 equal answers in a row and never the same sum twice in a row.
		const truth = s.run >= 4 ? !s.q.truth : Math.random() < 0.5;
		do q = claim(s.lvl, truth); while (s.q && q.op === s.q.op && q.a === s.q.a && q.b === s.q.b);
		s.run = s.q && s.q.truth === truth ? s.run + 1 : 1;
		s.q = q;
		s.asked = s.play;
		const old = cards[front];
		front ^= 1;
		const c = cards[front];
		c.n.getAnimations && c.n.getAnimations().forEach((a) => a.cancel());
		paint(c, q, ask);
		c.n.classList.add('is-front');
		old.n.classList.remove('is-front');
		drag = null;
		if (!calm) move(c.n, [{ transform: 'translateY(14px) scale(0.94)' }, { transform: 'none' }], 160);
	};
	/** Throw the answered card to its side; the next one is already live underneath. */
	const toss = (c, side, from) => {
		c.n.classList.add(side > 0 ? 'to-yes' : 'to-no');
		const a = move(c.n, calm ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: `translateX(${from}px) rotate(${from / 28}deg)`, opacity: 1 }, { transform: `translateX(${side * 115}%) rotate(${side * 14}deg)`, opacity: 0 }], calm ? 120 : 240, 'cubic-bezier(.3,.1,.6,1)');
		if (a) c.n.classList.add('is-out');
		if (a) a.onfinish = () => c.n.classList.remove('is-out');
	};
	const answer = (yes, from = 0) => {
		if (!s || s.over || s.reveal > 0 || !api.running) return;
		const now = performance.now();
		if (now - s.at < GAP) return;
		s.at = now;
		const q = s.q, c = cards[front], ok = yes === q.truth, st = s.ops[q.op];
		st.t += s.play - s.asked;
		st.n++;
		if (!ok) {
			st.bad++;
			s.wrong++;
			s.combo = 0;
			s.left -= 2;
			s.reveal = REVEAL;
			c.n.style.cssText = '';
			c.n.classList.add('is-bad');
			c.ask.textContent = q.truth ? 'درست بود!' : 'غلط بود!';
			c.fix.innerHTML = q.truth ? 'همین جواب درست است' : `جواب درست: <b>${fa(q.r)}</b>`;
			if (!calm) move(c.n, [{ transform: 'none' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-4px)' }, { transform: 'none' }], 280);
			pop(el.dt, `−${fa(2)}`, 'is-bad');
			api.sfx('wrong');
			hud();
			clock();
			return;
		}
		s.n++;
		s.combo++;
		s.best = Math.max(s.best, s.combo);
		if (s.left + 0.5 < START) pop(el.dt, `+${fa(1)}`, '');
		s.left = Math.min(START, s.left + 1);
		const was = s.score, m = multOf(s.combo);
		s.score = Math.floor(Math.max(was, Math.min(MAX, PPS * s.play + 40, was + 50 * m + Math.min(s.lvl, 12) * 10)));
		api.setScore(s.score);
		if (s.score > was) pop(el.gain, `+${fa(s.score - was)}`, m > 1 ? 'is-hot' : '');
		let ask;
		if (s.n % 8 === 0) {
			s.lvl++;
			ask = s.lvl === 2 ? 'از این‌جا ضرب هم هست' : s.lvl === 4 ? 'از این‌جا تقسیم هم هست' : `سطح ${fa(s.lvl + 1)}: عددها بزرگ‌تر شد`;
			api.sfx('level');
		} else {
			// The pitch climbs with the streak: you hear how well it goes.
			const f = 520 * Math.pow(2, Math.min(s.combo, 24) / 24);
			api.sfx([['triangle', f, f, 0.05, 0.07], ['triangle', f * 1.5, f * 1.5, 0.09, 0.06, 0.05]]);
		}
		if (s.combo % 3 === 0 && m > multOf(s.combo - 1) && !calm) move(el.combo, [{ transform: 'scale(1.5)' }, { transform: 'none' }], 260);
		if (s.n === 1) api.unlock('first');
		if (s.combo === 15) api.unlock('combo15');
		if (s.lvl === 4) api.unlock('divide');
		if (s.n === 40) api.unlock('n40');
		if (s.n === 3) el.hint.classList.add('is-off');
		hud();
		clock();
		next(ask);
		toss(c, yes ? 1 : -1, from);
	};
	const summary = () => {
		if (!s.n) return s.wrong ? 'این بار جواب درستی ثبت نشد. عجله نکن؛ هر اشتباه ۲ ثانیه از وقتت کم می‌کند.' : 'جوابی ندادی! حساب روی کارت را ببین و «درست» یا «غلط» را بزن.';
		const all = s.n + s.wrong, pct = Math.round((s.n / all) * 100);
		const ops = Object.keys(s.ops).filter((o) => s.ops[o].n);
		const worst = ops.slice().sort((a, b) => s.ops[b].bad - s.ops[a].bad)[0];
		const avg = (o) => s.ops[o].t / s.ops[o].n;
		const slow = ops.filter((o) => s.ops[o].n > 2).sort((a, b) => avg(b) - avg(a))[0];
		const tip = pct < 70 ? 'دفعه بعد کمی آرام‌تر: هر اشتباه ۲ ثانیه و کل زنجیره را می‌برد.'
			: s.ops[worst].bad > 1 ? `بیشتر اشتباه‌هایت در ${OPS[worst]} بود. ${TIPS[worst]}`
			: s.best < 12 ? 'زنجیره را نگه دار: هر ۳ جواب درست پشت‌سرهم، ضریب امتیاز را بالا می‌برد.'
			: slow ? `کندترین بخشت ${OPS[slow]} بود، میانگین ${faDec(avg(slow))} ثانیه. ${TIPS[slow]}` : '';
		return `${fa(s.n)} جواب درست از ${fa(all)} (دقت ${fa(pct)} درصد)، بهترین زنجیره ${fa(s.best)}. ${tip}`;
	};
	const tick = (now) => {
		if (!s || s.over) return;
		const dt = clamp((now - last) / 1000, 0, 0.25);
		last = now;
		s.play += dt;
		if (s.reveal > 0) {
			s.reveal -= dt;
			if (s.reveal <= 0 && s.left > 0) next();
		} else s.left -= dt;
		clock();
		if (s.left <= 0 && s.reveal <= 0) {
			s.over = true;
			return api.over({ score: s.score, meta: { summary: summary() } });
		}
		raf = requestAnimationFrame(tick);
	};
	const loop = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(tick); };

	/* --- input --- */
	// Buttons act on press (no click delay); `click` stays for Enter/Space and assistive tech.
	L.on(stage, 'pointerdown', (e) => {
		if (e.button) return;
		const b = e.target.closest('[data-a]');
		if (b) return answer(b.dataset.a === '1');
		if (drag || !s || s.over || s.reveal > 0 || !e.target.closest('.is-front')) return;
		drag = { id: e.pointerId, x: e.clientX, dx: 0, t: performance.now() };
		el.deck.setPointerCapture(e.pointerId);
	});
	L.on(stage, 'click', (e) => { const b = e.detail === 0 && e.target.closest('[data-a]'); if (b) answer(b.dataset.a === '1'); });
	L.on(el.deck, 'pointermove', (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		drag.dx = e.clientX - drag.x;
		const st = cards[front].n.style;
		st.transform = `translateX(${drag.dx}px) rotate(${drag.dx / 28}deg)`;
		st.setProperty('--yes', clamp(drag.dx / SWIPE, 0, 1));
		st.setProperty('--no', clamp(-drag.dx / SWIPE, 0, 1));
	});
	const drop = (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		const { dx, t } = drag, n = cards[front].n;
		drag = null;
		const flick = Math.abs(dx) > 28 && Math.abs(dx) / (performance.now() - t) > 0.5;
		if (e.type === 'pointerup' && (flick || Math.abs(dx) >= SWIPE)) answer(dx > 0, dx);
		if (n === cards[front].n && !s.reveal) {
			n.style.cssText = '';
			if (!calm && dx) move(n, [{ transform: `translateX(${dx}px) rotate(${dx / 28}deg)` }, { transform: 'none' }], 180);
		}
	};
	L.on(el.deck, 'pointerup', drop);
	L.on(el.deck, 'pointercancel', drop);
	L.on(window, 'keydown', (e) => {
		if (!api.running || e.altKey || e.ctrlKey || e.metaKey || (e.code !== 'ArrowRight' && e.code !== 'ArrowLeft')) return;
		e.preventDefault();
		if (!e.repeat) answer(e.code === 'ArrowRight');
	});

	const inst = {
		start() {
			settle();
			s = { score: 0, n: 0, wrong: 0, combo: 0, best: 0, lvl: 0, left: START, play: 0, reveal: 0, at: 0, run: 0, asked: 0, q: null, over: false, ops: {} };
			for (const o in OPS) s.ops[o] = { n: 0, bad: 0, t: 0 };
			cards.forEach((c) => { c.n.className = 'ms__card'; });
			root.classList.remove('is-paused');
			el.hint.classList.remove('is-off');
			api.setScore(0);
			hud();
			clock();
			next();
			loop();
		},
		pause() {
			cancelAnimationFrame(raf);
			if (drag) { drag = null; cards[front].n.style.cssText = ''; }
			// No free thinking time: the sum is hidden while the game is paused.
			root.classList.toggle('is-paused', !!s && !s.over);
		},
		resume() { root.classList.remove('is-paused'); if (s && !s.over) loop(); },
		destroy() { cancelAnimationFrame(raf); L.off(); settle(); s = null; stage.innerHTML = ''; },
		get _s() { return s; },
	};
	// Attract state behind the start screen.
	paint(cards[0], { a: 7, op: '×', b: 8, shown: 56 }, 'این حساب درست است؟');
	cards[0].n.classList.add('is-front');
	hud();
	clock();
	stage.kmprDebug = inst; // read-only QC hook
	current = inst;
	return inst;
}
export function destroy() { current && current.destroy(); current = null; }
