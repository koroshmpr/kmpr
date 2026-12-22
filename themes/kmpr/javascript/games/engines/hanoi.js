/**
 * «برج‌های هانوی» — move the whole tower to the last peg; a bigger disk never sits on a smaller one.
 * 3 → 7 disks, a clock per tower; fewer moves = more points. Disks are persistent DOM nodes moved with CSS
 * transitions (lift → across → drop); one rAF loop owns the clock and the «won» scene, so pause / restart
 * never leave a timer behind.
 */
import { CATALOG } from '../catalog.js';
import { clamp, fa, listeners } from '../lib/util.js';

export const achievements = CATALOG.hanoi.achievements;
const FIRST = 3; // disks of the first tower
const LAST = 7;
const TIME = { 3: 60, 4: 90, 5: 150, 6: 240, 7: 390 };
const HINT_COST = 10; // seconds
const DRAG = 10; // px before a press becomes a drag
const GOAL = 2;
const RAMP = ['#fde9a9', '#fcd670', '#fbbf24', '#f0962a', '#d96f1e', '#b4501c', '#8a3a1c']; // small → big disk
let current = null;

const clock = (sec) => `${fa(Math.floor(sec / 60))}:${fa(sec % 60).padStart(2, '۰')}`;
const least = (n) => 2 ** n - 1;
/** Fewest moves left from any legal position, and the first of them. */
function plan(pegs, n) {
	let to = GOAL;
	let dist = 0;
	let move = null;
	for (let d = n; d; d--) {
		const at = pegs.findIndex((p) => p.includes(d));
		if (at === to) continue;
		dist += 2 ** (d - 1);
		move = [at, to];
		to = 3 - at - to; // everything smaller has to wait on the third peg
	}
	return { dist, move };
}
const svg = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.innerHTML = `<div class="hn">
		<div class="hn__head">
			<dl class="hn__stats">
				<div><dt>برج</dt><dd data-lvl></dd></div>
				<div><dt>حرکت</dt><dd><span data-moves></span> <small data-min></small></dd></div>
				<div class="hn__clock" data-clock><dt>وقت</dt><dd dir="ltr" data-time></dd></div>
			</dl>
			<div class="hn__bar" aria-hidden="true"><i data-bar></i></div>
		</div>
		<div class="hn__board" data-board><div class="hn__field"><div class="hn__in" data-in>
			${[0, 1, 2]
				.map((i) => `<button type="button" class="hn__peg${i === GOAL ? ' is-goal' : ''}" data-p="${i}" style="--p:${i}"><i class="hn__rod"></i><i class="hn__ghost"></i><span class="hn__no">${fa(i + 1)}${i === GOAL ? '<b>مقصد</b>' : ''}</span></button>`)
				.join('')}
			<i class="hn__base"></i><div data-disks aria-hidden="true"></div>
		</div></div><div class="hn__pop" data-pop role="status"></div></div>
		<div class="hn__foot">
			<p class="hn__hint" data-hint aria-live="polite"></p>
			<div class="hn__btns">
				<button type="button" class="hn__btn" data-help>${svg('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>')}راهنما <small>${fa(HINT_COST)} ثانیه</small></button>
				<button type="button" class="hn__btn" data-redo>${svg('<path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5"/>')}چیدن از اول</button>
			</div>
		</div></div>`;
	const root = stage.firstElementChild;
	const $ = (k) => root.querySelector(`[data-${k}]`);
	const [board, inner, box, pop, hint, movesEl, timeEl, clockEl, bar] = ['board', 'in', 'disks', 'pop', 'hint', 'moves', 'time', 'clock', 'bar'].map($);
	const pegEls = [...root.querySelectorAll('.hn__peg')];
	let s = null;
	let disks = []; // disks[d] = node, 1 = smallest
	let raf = 0;
	let last = 0;
	let shownSec = -1;
	let drag = null;
	let cursor = 0;

	/* ---------- view ---------- */
	const top = (i) => s.pegs[i][s.pegs[i].length - 1] || 0;
	const legal = (i) => i !== s.from && (!top(i) || top(i) > top(s.from));
	const say = (t) => {
		if (hint.textContent !== t) hint.textContent = t;
	};
	const showHint = () => {
		if (s.won) say(s.n < LAST ? `آفرین! برج بعدی ${fa(s.n + 1)} دیسک دارد.` : 'هر پنج برج را جابه‌جا کردی!');
		else if (s.tip) say(`دیسک ${fa(top(s.tip[0]))} را به میله ${fa(s.tip[1] + 1)} ببر.`);
		else if (s.from >= 0) say('حالا میله مقصد را بزن؛ جای نقطه‌چین یعنی مجاز است.');
		else if (!s.moves && s.n === FIRST) say('همه دیسک‌ها را به میله ۳ ببر. روی یک میله بزن یا دیسک را بکش.');
		else if (!s.moves) say('اول برج کوچک‌تر را روی میله ۲ بساز تا بزرگ‌ترین دیسک آزاد شود.');
		else if (s.n === FIRST) say('دیسک بزرگ‌تر روی کوچک‌تر نمی‌نشیند.');
		else say(`${fa(s.pegs[GOAL].length)} دیسک از ${fa(s.n)} روی میله مقصد است.`);
	};
	/** Put every node where the state says; `moved` = the disk that travels across before it drops. */
	const draw = (moved = 0) => {
		s.pegs.forEach((peg, p) => {
			peg.forEach((d, k) => {
				const up = p === s.from && k === peg.length - 1;
				const el = disks[d];
				el.style.setProperty('--p', p);
				el.style.setProperty('--k', up ? s.n + 0.95 : k);
				el.classList.toggle('is-up', up);
				el.classList.toggle('is-move', d === moved);
			});
			const el = pegEls[p];
			el.style.setProperty('--k', peg.length);
			el.classList.toggle('is-from', p === s.from);
			el.classList.toggle('is-ok', s.from >= 0 && legal(p));
			el.classList.toggle('is-tip', !!s.tip && s.tip[s.from === s.tip[0] ? 1 : 0] === p);
			el.setAttribute('aria-label', `میله ${fa(p + 1)}${p === GOAL ? '، مقصد' : ''}: ${peg.length ? `${fa(peg.length)} دیسک، بالایی شماره ${fa(top(p))}` : 'خالی'}${p === s.from ? '، بلند شده' : ''}`);
		});
		if (s.from >= 0) inner.style.setProperty('--gw', disks[top(s.from)].style.getPropertyValue('--w'));
		movesEl.textContent = fa(s.moves);
		showHint();
	};
	const showTime = () => {
		const sec = Math.max(0, Math.ceil(s.left));
		if (sec === shownSec) return;
		const ticking = shownSec === sec + 1;
		shownSec = sec;
		timeEl.textContent = clock(sec);
		bar.style.transform = `scaleX(${clamp(sec / TIME[s.n], 0, 1)})`;
		clockEl.classList.toggle('is-low', sec <= 10);
		if (ticking && sec <= 10 && sec > 0) api.sfx('type');
	};
	const flash = (el, cls) => {
		el.classList.remove(cls);
		void el.offsetWidth; // restart the CSS animation
		el.classList.add(cls);
	};

	/* ---------- towers ---------- */
	const stack = () => {
		s.pegs = [[...Array(s.n).keys()].map((k) => s.n - k), [], []];
		s.moves = 0;
		s.from = -1;
		s.tip = null;
	};
	/** Nodes and labels of an n-disk tower. */
	const build = () => {
		const n = s.n;
		drag = null;
		inner.style.setProperty('--n', n);
		box.innerHTML = [...Array(n).keys()]
			.map((k) => {
				const c = Math.round((k / (n - 1)) * (RAMP.length - 1));
				return `<div class="hn__disk" style="--w:${30 + ((k + 1) / n) * 64}%;--c:${RAMP[c]};--i:${n - k}"><span class="${c > 3 ? 'is-dark' : ''}">${fa(k + 1)}</span></div>`;
			})
			.join('');
		disks = [null, ...box.children];
		$('lvl').innerHTML = `${fa(n)} <small>دیسک</small>`;
		$('min').textContent = `از حداقل ${fa(least(n))}`;
		pop.innerHTML = '';
		root.classList.remove('is-won');
	};
	const tower = (n) => {
		s.n = n;
		s.won = false;
		s.left = TIME[n];
		stack();
		build();
		draw();
		showTime();
	};
	const won = () => {
		const { n, moves } = s;
		const min = least(n);
		// Same scale as ever: up to 5 points for each of (2.5 s × fewest moves + 12 s), by the share of time left.
		const pts = Math.max(100, min * 40 - (moves - min) * 15) + Math.round((min * 2.5 + 12) * (s.left / TIME[n])) * 5;
		s.score += pts;
		s.done++;
		if (moves === min) s.clean++;
		s.won = true;
		s.wait = 1.9;
		api.setScore(s.score);
		api.sfx('level');
		scene(pts);
		api.unlock('first');
		if (moves === min) api.unlock('perfect');
		if (n === 5) api.unlock('five');
		if (n === LAST) api.unlock('seven');
		api.save();
	};
	const scene = (pts) => {
		const extra = s.moves - least(s.n);
		root.classList.add('is-won');
		pop.innerHTML = `<div class="hn__card"><b dir="ltr">+${fa(pts)}</b><span>${extra ? `${fa(s.moves)} حرکت؛ ${fa(extra)} تا بیشتر از حداقل` : 'بی‌نقص؛ با کمترین حرکت ممکن'}</span></div>`;
		showHint();
	};
	const next = () => {
		if (s.n < LAST) return tower(s.n + 1);
		s.over = true;
		api.over({
			score: s.score,
			meta: {
				result: 'win',
				summary: `هر پنج برج را تا ۷ دیسک جابه‌جا کردی${s.clean ? `؛ ${fa(s.clean)} برج با کمترین حرکت ممکن` : ''}. ${s.clean < 5 ? 'دفعه بعد سعی کن همه برج‌ها بی‌نقص باشند.' : 'رکورد بعدی را فقط با سرعت بیشتر می‌زنی.'}`,
			},
		});
	};
	const end = () => {
		s.over = true;
		// The unfinished tower still counts a little: 20 points for every disk that sits right on the goal peg.
		const { dist } = plan(s.pegs, s.n);
		let k = 0;
		while (s.pegs[GOAL][k] === s.n - k) k++;
		s.score += k * 20;
		const part = k ? ` ${fa(k)} دیسک هم درست روی میله مقصد بود: ${fa(k * 20)} امتیاز.` : '';
		const near = dist <= 7 && s.moves ? ` فقط ${fa(dist)} حرکت دیگر مانده بود!` : '';
		const tip = s.n === FIRST ? 'دفعه بعد دیسک ۱ را اول به میله ۳ ببر، بعد دیسک ۲ را به میله ۲.' : `دفعه بعد: ${s.n % 2 ? 'با تعداد فرد، دیسک ۱ را اول به میله ۳ ببر' : 'با تعداد زوج، دیسک ۱ را اول به میله ۲ ببر'} و بعد یک‌درمیان جابه‌جایش کن.`;
		const done = s.done ? `${fa(s.done)} برج جابه‌جا شد${s.clean ? ` (${fa(s.clean)} تا بی‌نقص)` : ''} و وقت برج ${fa(s.n)} دیسکی تمام شد.` : 'وقت برج اول تمام شد.';
		api.over({ score: s.score, meta: { summary: `${done}${near}${part} ${tip}` } });
	};

	/* ---------- moves ---------- */
	const live = () => {
		if (!s || s.over || !api.running) return false;
		if (!s.won) return true;
		if (s.wait < 1.1) s.wait = 0; // a tap skips the rest of the «won» scene
		return false;
	};
	const lift = (i) => {
		if (!top(i)) {
			flash(pegEls[i], 'is-no');
			if (!s.tip) say('این میله خالی است؛ میله‌ای را بزن که دیسک دارد.');
			return false;
		}
		s.from = i;
		if (s.tip && s.tip[0] !== i) s.tip = null;
		api.sfx([['triangle', 420, 560, 0.05, 0.05]]);
		draw();
		return true;
	};
	const putBack = () => {
		s.from = -1;
		api.sfx([['triangle', 420, 320, 0.05, 0.04]]);
		draw();
	};
	/** Drop the lifted disk on peg i. A forbidden peg refuses it and the disk stays in the air. */
	const drop = (i) => {
		if (i === s.from) return putBack();
		if (!legal(i)) {
			api.sfx('wrong');
			flash(pegEls[i], 'is-no');
			say(`نمی‌شود؛ دیسک ${fa(top(i))} کوچک‌تر از دیسک ${fa(top(s.from))} است.`);
			return;
		}
		const d = s.pegs[s.from].pop();
		s.pegs[i].push(d);
		s.from = -1;
		s.tip = null;
		s.moves++;
		const f = 520 - d * 45; // big disks sound lower
		api.sfx([['triangle', f, f * 0.7, 0.09, 0.07, 0.12]]);
		draw(d);
		if (s.pegs[GOAL].length === s.n) won();
		else api.save();
	};
	const tap = (i) => {
		if (!live()) return;
		cursor = i;
		s.from < 0 ? lift(i) : drop(i);
	};
	const help = () => {
		if (!live()) return;
		if (s.tip) return flash(pegEls[s.tip[s.from === s.tip[0] ? 1 : 0]], 'is-no');
		if (s.left <= HINT_COST + 2) return say('برای راهنما وقت کافی نمانده؛ خودت ادامه بده!');
		s.left -= HINT_COST;
		s.tip = plan(s.pegs, s.n).move;
		s.from = s.tip[0];
		api.sfx('coin');
		draw();
		showTime();
	};
	const redo = () => {
		if (!live() || (!s.moves && s.from < 0)) return;
		drag = null;
		stack();
		api.sfx('flip');
		disks.forEach((el) => el && el.classList.remove('is-drag'));
		draw();
	};

	/* ---------- input: tap a peg then another, drag a disk, or 1 2 3 / arrows + space ---------- */
	const pegAt = (x) => {
		const r = inner.getBoundingClientRect();
		return clamp(Math.floor(((x - r.left) / r.width) * 3), 0, 2);
	};
	const stopDrag = () => {
		if (drag && drag.el) {
			drag.el.classList.remove('is-drag');
			pegEls.forEach((p) => p.classList.remove('is-over'));
		}
		drag = null;
	};
	L.on(board, 'pointerdown', (e) => {
		root.classList.remove('is-key');
		if (e.button > 0 || drag || !live()) return;
		const i = (cursor = pegAt(e.clientX));
		if (s.from >= 0 && i !== s.from) return drop(i);
		const fresh = s.from < 0;
		if (fresh && !lift(i)) return;
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY, fresh, el: null };
	});
	L.on(board, 'mousedown', (e) => e.preventDefault()); // keep the focus on the stage: keys stay with the cursor
	L.on(window, 'pointermove', (e) => {
		if (!drag || e.pointerId !== drag.id || !s || s.from < 0) return;
		const dx = e.clientX - drag.x;
		const dy = e.clientY - drag.y;
		if (!drag.el) {
			if (Math.hypot(dx, dy) < DRAG) return;
			drag.el = disks[top(s.from)];
			drag.el.style.setProperty('--dx', '0px');
			drag.el.style.setProperty('--dy', '0px');
			drag.el.classList.add('is-drag'); // also ends the lift transition, so the box below is the final one
			// The disk hangs from the finger, not from the top of the rod; on touch a little above it, to stay visible.
			const r = drag.el.firstChild.getBoundingClientRect();
			drag.oy = drag.y - (r.top + r.height / 2) - (e.pointerType === 'touch' ? r.height * 0.7 : 0);
		}
		drag.el.style.setProperty('--dx', `${dx}px`);
		drag.el.style.setProperty('--dy', `${dy + drag.oy}px`);
		const over = pegAt(e.clientX);
		pegEls.forEach((p, k) => p.classList.toggle('is-over', k === over && legal(k)));
	});
	const release = (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		const { el, fresh } = drag;
		stopDrag();
		if (!s || s.over || s.from < 0) return;
		if (el) {
			if (e.type === 'pointerup' && api.running) drop(pegAt(e.clientX));
			if (s.from >= 0) {
				// refused, cancelled or let go at home: back down, without wiping the reason
				const why = hint.textContent;
				const bad = s.from !== pegAt(e.clientX) && e.type === 'pointerup';
				s.from = -1;
				draw();
				if (bad) say(why);
			}
		} else if (!fresh && api.running) putBack();
	};
	L.on(window, 'pointerup', release);
	L.on(window, 'pointercancel', release);
	// Enter / Space on a focused peg and assistive tech (real pointers were handled on press).
	L.on(board, 'click', (e) => {
		const p = e.target.closest('.hn__peg');
		if (p && e.detail === 0) tap(+p.dataset.p);
	});
	L.on(board, 'focusin', (e) => e.target.dataset.p && (cursor = +e.target.dataset.p));
	L.on($('help'), 'click', help);
	L.on($('redo'), 'click', redo);
	const show = (i) => {
		cursor = i;
		root.classList.add('is-key');
		pegEls.forEach((p, k) => p.classList.toggle('is-cur', k === i));
	};
	L.on(window, 'keydown', (e) => {
		if (!api.running || !s || e.repeat || drag || e.ctrlKey || e.metaKey || e.altKey) return;
		const t = e.target;
		if (t.closest && t.closest('input, textarea, dialog')) return;
		const num = '123۱۲۳١٢٣'.indexOf(e.key);
		if (num >= 0 && e.key.length === 1) {
			show(num % 3);
			tap(num % 3);
		} else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			e.preventDefault();
			show(clamp(cursor + (e.key === 'ArrowLeft' ? -1 : 1), 0, 2));
			if (t.dataset && t.dataset.p) pegEls[cursor].focus();
		} else if (['Enter', ' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
			if (!e.key.startsWith('Arrow') && t.closest && t.closest('button, a')) return; // the browser clicks it
			e.preventDefault();
			show(cursor);
			// up lifts, down drops, space / enter do whichever fits
			if (e.key === 'ArrowUp' ? s.from < 0 || s.won : e.key === 'ArrowDown' ? s.from >= 0 || s.won : true) tap(cursor);
		} else if (e.code === 'KeyH') help();
		else if (e.code === 'KeyR') redo();
	});

	/* ---------- clock ---------- */
	const tick = (now) => {
		if (!s || s.over) return;
		const dt = clamp((now - last) / 1000, 0, 0.1);
		last = now;
		if (s.won) {
			s.wait -= dt;
			if (s.wait <= 0) next();
		} else {
			s.left -= dt;
			showTime();
			if (s.left <= 0) {
				stopDrag();
				return end();
			}
		}
		if (!s.over) raf = requestAnimationFrame(tick);
	};
	const loop = () => {
		cancelAnimationFrame(raf);
		last = performance.now();
		raf = requestAnimationFrame(tick);
	};
	const fresh = () => ({ score: 0, done: 0, clean: 0, over: false });

	const inst = {
		start() {
			s = fresh();
			cursor = 0;
			shownSec = -1;
			root.classList.remove('is-key');
			api.setScore(0);
			tower(FIRST);
			loop();
		},
		pause() {
			cancelAnimationFrame(raf);
			if (drag && s && !s.over) {
				stopDrag();
				s.from = -1;
				draw();
			}
		},
		resume() {
			if (s && !s.over) loop();
		},
		serialize() {
			if (!s || s.over) return null;
			const { n, pegs, moves, left, score, done, clean, won: w } = s;
			return { n, pegs, moves, left, score, done, clean, won: w };
		},
		restore(d) {
			const all = d.pegs.flat().sort((a, b) => a - b);
			if (!TIME[d.n] || d.pegs.length !== 3 || all.length !== d.n || all.some((v, i) => v !== i + 1) || d.pegs.some((p) => p.some((v, i) => i && v > p[i - 1]))) throw new Error('bad snapshot');
			Object.assign(s, { score: d.score, done: d.done, clean: d.clean });
			tower(d.n);
			Object.assign(s, { pegs: d.pegs, moves: d.moves, left: d.left });
			if (d.won) Object.assign(s, { won: true, wait: 0.6 });
			draw();
			showTime();
			api.setScore(s.score);
		},
		destroy() {
			cancelAnimationFrame(raf);
			L.off();
			s = null;
			delete stage.kmprDebug;
			stage.innerHTML = '';
		},
		get state() {
			return s;
		},
	};
	stage.kmprDebug = inst; // test hook
	// Attract frame behind the start screen.
	s = fresh();
	tower(FIRST);
	s = null;
	current = inst;
	return inst;
}
export function destroy() {
	current && current.destroy();
	current = null;
}
