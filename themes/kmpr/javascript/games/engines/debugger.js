/**
 * «دیباگر» — turn circuit tiles so the flow runs from main() to return.
 * From board 2 some path tiles hold a bug: the flow fixes it for good, and return stays locked until every bug
 * is fixed. From board 4 a few tiles are read-only. Boards grow 5×5 → 7×7; each one is built around a real path
 * and locked path tiles are already right, so it can always be solved.
 * No setTimeout: the win / time-out pauses run on the frame clock, so pause, restart and destroy are safe.
 */
import { CATALOG } from '../catalog.js';
import { fa, clamp, listeners, shuffle, randInt, pick } from '../lib/util.js';

export const achievements = CATALOG.debugger.achievements;

const START = 120, MAX_TIME = 240, HINT = 10, MAX_SCORE = 100000; // caps: kmpr_game_engines()
const WIN_T = 1.25, LOSE_T = 1.1, LOW = 15;
// directions: 0 up, 1 right, 2 down, 3 left (bit 1<<d)
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const rot = (m, k) => ((m << (k & 3)) | (m >> (4 - (k & 3)))) & 15;
// Every tile is one of three shapes (up+right, up+down, up+right+down) plus a number of quarter turns.
const SHAPES = { 3: 'M50-1V28Q50 50 72 50H101', 5: 'M50-1V101', 7: 'M50-1V101M50 50H101' };
const split = (m) => {
	for (const b of [3, 5, 7]) for (let k = 0; k < 4; k++) if (rot(b, k) === m) return [b, k];
	return [5, 0];
};
const gain = (level) => clamp(25 - (level - 6) * 2, 9, 25); // seconds a solved board gives back
const sizeOf = (level) => Math.min(7, 5 + ((level - 1) >> 1));

const BUG = '<svg class="dbg__bug" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m8.5 5.5-2-2M15.5 5.500l2-2M7 11H3M7 15.500l-3.5 2.500M17 11h4M17 15.500l3.5 2.5"/></g><path d="M12 5a4 4 0 0 1 4 3.500H8A4 4 0 0 1 12 5ZM7 10h4.200v10.400A5.2 5.2 0 0 1 7 15.300Zm10 0h-4.200v10.400a5.2 5.2 0 0 0 4.2-5.100Z" fill="currentColor"/></svg>';
const LOCK = '<svg class="dbg__lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor"/></svg>';
const code = (t) => `<bdi dir="ltr" class="dbg__c">${t}</bdi>`;

/** A random self-avoiding walk from the left edge to the right edge. */
function walk(n) {
	const sy = randInt(0, n - 1), ey = randInt(0, n - 1), seen = new Set(), path = [];
	const go = (x, y) => {
		const i = y * n + x;
		path.push(i);
		seen.add(i);
		if (x === n - 1 && y === ey) return true;
		for (const d of shuffle([0, 1, 1, 2, 3])) {
			const nx = x + DX[d], ny = y + DY[d];
			if (nx >= 0 && ny >= 0 && nx < n && ny < n && !seen.has(ny * n + nx) && go(nx, ny)) return true;
		}
		path.pop();
		return false;
	};
	go(0, sy);
	return { sy, ey, path };
}

/** Breadth-first flow from main(): distance per tile (-1 = no power). */
function flow(b) {
	const { n, sy, ey } = b, dist = new Array(n * n).fill(-1), m = (i) => rot(b.base[i], b.k[i]);
	const q = [];
	if (m(sy * n) & 8) q.push(sy * n), (dist[sy * n] = 0);
	for (let h = 0; h < q.length; h++) {
		const i = q[h], x = i % n, y = (i - x) / n, mi = m(i);
		for (let d = 0; d < 4; d++) {
			const nx = x + DX[d], ny = y + DY[d], j = ny * n + nx;
			if (!(mi & (1 << d)) || nx < 0 || ny < 0 || nx >= n || ny >= n || dist[j] >= 0) continue;
			if (m(j) & (1 << ((d + 2) & 3))) q.push(j), (dist[j] = dist[i] + 1);
		}
	}
	const end = ey * n + n - 1;
	return { dist, count: q.length, out: dist[end] >= 0 && !!(m(end) & 2) };
}

function build(level) {
	const n = sizeOf(level), N = n * n;
	// the walk closest to the wanted length: short on the first boards, winding later
	const want = Math.min(n + 1 + level, n === 7 ? 22 : 13);
	let w = null;
	for (let t = 0; t < 40; t++) {
		const c = walk(n);
		if (!w || Math.abs(c.path.length - want) < Math.abs(w.path.length - want)) w = c;
	}
	const { sy, ey, path } = w, on = new Set(path), base = [], sol = [];
	const mask = new Array(N).fill(0);
	path.forEach((i, p) => {
		if (!p) mask[i] |= 8;
		if (p === path.length - 1) mask[i] |= 2;
		[path[p - 1], path[p + 1]].forEach((j) => {
			if (j !== undefined) mask[i] |= j === i - n ? 1 : j === i + 1 ? 2 : j === i + n ? 4 : 8;
		});
	});
	for (let i = 0; i < N; i++) {
		// decoys: mostly plain wires; a T now and then opens a second route
		const [b, k] = mask[i] ? split(mask[i]) : [pick([3, 3, 5, 5, 7]), randInt(0, 3)];
		base.push(b);
		sol.push(k);
	}
	const inner = path.slice(2, -1);
	const bugs = shuffle(inner).slice(0, level < 2 ? 0 : level < 4 ? 1 : level < 6 ? 2 : 3);
	const locks = level < 4 ? [] : [...shuffle(inner.filter((i) => !bugs.includes(i))).slice(0, 1), ...shuffle([...Array(N).keys()].filter((i) => !on.has(i))).slice(0, Math.min(4, level - 3))];
	const b = { n, sy, ey, base, sol, path, k: [], bug: new Array(N).fill(0), lock: new Array(N).fill(0) };
	bugs.forEach((i) => (b.bug[i] = 1));
	locks.forEach((i) => (b.lock[i] = 1));
	do {
		b.k = sol.map((k, i) => (b.lock[i] ? k : on.has(i) ? k + (base[i] === 5 ? randInt(0, 1) : randInt(0, 3)) : randInt(0, 3)));
		if (level === 1) b.k[path[0]] = sol[path[0]]; // the first board shows at once what a live wire looks like
	} while (wrong(b).length < path.length * 0.55 || path.slice(2).some((i) => b.bug[i] && flow(b).dist[i] >= 0));
	return b;
}
/** Path tiles that do not sit like the solution yet, from main() on. */
const wrong = (b) => b.path.filter((i) => rot(b.base[i], b.k[i]) !== rot(b.base[i], b.sol[i]));

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.innerHTML = `<div class="dbg" data-dbg>
		<div class="dbg__head">
			<dl class="dbg__stats">
				<div><dt>تخته</dt><dd data-lvl></dd></div>
				<div><dt>باگ مانده</dt><dd data-bugs></dd></div>
				<div class="dbg__clock"><dt>وقت</dt><dd dir="ltr" data-time></dd></div>
			</dl>
			<div class="dbg__bar" aria-hidden="true"><i></i></div>
		</div>
		<div class="dbg__wrap">
			<span class="dbg__io dbg__io--in" dir="ltr">main()</span>
			<div class="dbg__board" role="group" aria-label="تخته کد"></div>
			<span class="dbg__io dbg__io--out" dir="ltr">return</span>
			<div class="dbg__pop" aria-live="polite"></div>
		</div>
		<div class="dbg__foot">
			<p class="dbg__msg" aria-live="polite"></p>
			<button type="button" class="dbg__hint"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.700c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/></svg><span>راهنما</span><small>${fa(HINT)} ثانیه کم می‌شود</small></button>
		</div>
	</div>`;
	const $ = (q) => stage.querySelector(q);
	const root = $('[data-dbg]'), boardEl = $('.dbg__board'), outEl = $('.dbg__io--out'), msgEl = $('.dbg__msg'), popEl = $('.dbg__pop');
	const timeEl = $('[data-time]'), barEl = $('.dbg__bar i'), hintEl = $('.dbg__hint');
	let s = null, raf = 0, last = 0, shown = -1, cells = [], lit = [];

	const text = (el, t) => el.textContent !== t && (el.textContent = t);
	const say = (html) => {
		if (msgEl.dataset.t !== html) msgEl.innerHTML = msgEl.dataset.t = html;
	};
	// restart a one-shot CSS animation class
	const flash = (el, c) => {
		el.classList.remove(c);
		void el.offsetWidth;
		el.classList.add(c);
	};
	const clock = () => {
		const t = Math.max(0, Math.ceil(s.left));
		if (t === shown) return;
		shown = t;
		timeEl.textContent = `${fa(Math.floor(t / 60))}:${fa(Math.floor((t % 60) / 10))}${fa(t % 10)}`;
		barEl.style.transform = `scaleX(${Math.min(1, t / START)})`;
		root.classList.toggle('is-low', t <= LOW);
		hintEl.disabled = t <= HINT;
		if (s.phase === 'play' && t <= 5 && t > 0) api.sfx('click');
	};
	const label = (i) => {
		const b = s.b, x = i % b.n;
		const tags = [lit[i] >= 0 && 'روشن', b.bug[i] === 1 && 'باگ', b.bug[i] === 2 && 'باگ رفع‌شده', b.lock[i] && 'قفل'].filter(Boolean);
		return `ردیف ${fa((i - x) / b.n + 1)} ستون ${fa(x + 1)}${tags.length ? `، ${tags.join('، ')}` : ''}`;
	};
	/** Build the tiles once per board; later changes only touch classes and the turn. */
	const deal = () => {
		const b = s.b;
		root.style.setProperty('--n', b.n);
		root.style.setProperty('--sy', b.sy);
		root.style.setProperty('--ey', b.ey);
		boardEl.innerHTML = b.base.map((m, i) => `<button type="button" class="dbg__t" data-i="${i}" tabindex="-1" style="--x:${(i % b.n) + Math.floor(i / b.n)}"><i class="dbg__f"></i><svg class="dbg__w" viewBox="0 0 100 100" aria-hidden="true"><path d="${SHAPES[m]}"/><path d="${SHAPES[m]}"/><path d="${SHAPES[m]}"/></svg>${b.bug[i] ? BUG : ''}${b.lock[i] ? LOCK : ''}</button>`).join('');
		cells = [...boardEl.children];
		lit = [];
		popEl.innerHTML = '';
		s.cur = clamp(s.cur ?? b.sy * b.n, 0, cells.length - 1);
		cells[s.cur].tabIndex = 0;
		text($('[data-lvl]'), fa(s.level));
		shown = -1;
		clock();
		update();
	};
	const bugsLeft = () => s.b.bug.filter((v) => v === 1).length;
	/** Re-run the flow and paint the difference. Returns { out, grew, fixed }. */
	const update = () => {
		const b = s.b, f = flow(b), before = lit.filter((d) => d >= 0).length;
		let fixed = 0;
		cells.forEach((c, i) => {
			const on = f.dist[i] >= 0, was = lit[i] >= 0;
			if (b.bug[i] === 1 && on && s.phase === 'play') {
				b.bug[i] = 2;
				fixed++;
			}
			// new power runs outward tile by tile
			c.style.setProperty('--d', on && !was ? Math.min(12, Math.max(0, f.dist[i] - Math.max(0, before - 1))) : 0);
			c.classList.toggle('is-lit', on);
			c.classList.toggle('is-bug', b.bug[i] === 1);
			c.classList.toggle('is-fixed', b.bug[i] === 2);
			c.classList.toggle('is-lock', !!b.lock[i]);
			c.children[1].style.transform = `rotate(${b.k[i] * 90}deg)`;
		});
		lit = f.dist;
		cells.forEach((c, i) => c.setAttribute('aria-label', label(i)));
		const left = bugsLeft();
		text($('[data-bugs]'), fa(left));
		outEl.classList.toggle('is-locked', left > 0);
		outEl.classList.toggle('is-on', f.out && !left);
		return { out: f.out, grew: f.count > before, fixed, left };
	};
	const guide = (r = {}) => {
		const left = bugsLeft();
		if (r.out && left) return say(`${code('return')} قفل است؛ هنوز ${fa(left)} باگ مانده.`);
		if (left) return say(r.fixed ? `باگ رفع شد! ${fa(left)} تای دیگر مانده.` : s.level < 4 ? `جریان را از باگ رد کن تا رفع شود؛ بعد برو سراغ ${code('return')}.` : s.level === 4 ? 'خانه‌های قفل‌دار نمی‌چرخند؛ از کنارشان راه باز کن.' : `اول باگ‌ها، بعد ${code('return')}.`);
		say(s.level === 1 ? `روی خانه‌ها بزن تا بچرخند و جریان از ${code('main()')} به ${code('return')} برسد.` : `باگی نمانده؛ جریان را به ${code('return')} برسان.`);
	};
	const next = () => {
		s.b = build(s.level);
		s.bt = 0;
		s.phase = 'play';
		root.dataset.phase = 'play';
		deal();
		guide();
		api.save();
	};
	const win = () => {
		const { n, bug } = s.b, bugs = bug.filter(Boolean).length;
		const pts = 600 + n * 150 + Math.max(0, Math.round(60 - s.bt)) * 12 + bugs * 50, sec = gain(s.level);
		s.phase = root.dataset.phase = 'win';
		s.pt = WIN_T;
		s.score = Math.min(MAX_SCORE, s.score + pts);
		s.left = Math.min(MAX_TIME, s.left + sec);
		s.best = Math.min(s.best || 999, s.bt);
		s.bugs += bugs;
		api.setScore(s.score);
		api.sfx('level');
		clock();
		popEl.innerHTML = `<div class="dbg__card"><b>Build شد!</b><span>${fa(pts)} امتیاز</span><em>${fa(sec)} ثانیه وقت بیشتر</em></div>`;
		s.b.path.forEach((i, p) => cells[i].style.setProperty('--d', p));
		say(s.bt < 15 ? 'عالی! زیر ۱۵ ثانیه حل شد.' : 'جریان کامل شد.');
		api.unlock('first');
		if (s.bt < 15) api.unlock('fast');
		if (n === 7) api.unlock('big');
		if (s.level >= 6) api.unlock('six');
		s.level++;
		api.save();
	};
	const after = () => {
		const r = update();
		if (r.out && !r.left) return win();
		if (r.fixed) api.sfx('coin');
		else if (r.grew) {
			const f = 420 + 28 * Math.min(20, lit.filter((d) => d >= 0).length);
			api.sfx([['triangle', f, f * 1.25, 0.08, 0.05]]);
		} else api.sfx('flip');
		if (r.out) flash(outEl, 'is-no');
		guide(r);
	};
	const turn = (i, by = 1) => {
		if (!s || s.phase !== 'play' || !api.running || !cells[i]) return;
		focusCell(i, false);
		if (s.b.lock[i]) {
			api.sfx('wrong');
			flash(cells[i], 'is-no');
			return say('این خانه قفل است و نمی‌چرخد.');
		}
		s.b.k[i] += by;
		after();
	};
	/** Put the first wrong path tile right and lock it. */
	const hint = () => {
		if (!s || s.phase !== 'play' || !api.running || s.left <= HINT) return;
		const i = wrong(s.b)[0];
		if (i === undefined) return;
		s.left -= HINT;
		s.hints++;
		while (rot(s.b.base[i], s.b.k[i]) !== rot(s.b.base[i], s.b.sol[i])) s.b.k[i]++;
		s.b.lock[i] = 1;
		cells[i].insertAdjacentHTML('beforeend', LOCK);
		clock();
		after();
		flash(cells[i], 'is-hint');
	};
	const focusCell = (i, real = true) => {
		if (cells[s.cur]) cells[s.cur].tabIndex = -1;
		s.cur = i;
		cells[i].tabIndex = 0;
		if (real) cells[i].focus({ preventScroll: true });
	};
	const end = () => {
		const done = s.level - 1, left = wrong(s.b).length;
		const tip = left > 0 && left <= 3 ? `تخته آخر فقط ${fa(left)} خانه تا Build فاصله داشت!` : done > 5 ? 'از تخته ۷ به بعد وقت اضافه کمتر می‌شود؛ اول راه باگ‌ها را پیدا کن، بعد بچرخان.' : done && !s.hints ? 'دفعه بعد اگر گیر کردی، دکمه راهنما یک خانه را درست می‌کند.' : 'از main شروع کن و خانه به خانه جلو برو؛ مسیر از باگ‌ها رد می‌شود.';
		const what = done ? `${fa(done)} تخته Build شد${s.bugs ? ` و ${fa(s.bugs)} باگ رفع شد` : ''}؛ سریع‌ترین در ${fa(Math.max(1, s.best))} ثانیه.` : 'وقت پیش از اولین Build تمام شد.';
		s.phase = 'over';
		api.over({ score: s.score, meta: { boards: done, summary: `${what} ${tip}` } });
	};
	const tick = (now) => {
		if (!s || s.phase === 'over') return;
		const dt = clamp((now - last) / 1000, 0, 0.1);
		last = now;
		if (s.phase === 'play') {
			s.left -= dt;
			s.bt += dt;
			clock();
			if (s.left <= 0) {
				// time out: show the way the flow should have taken, then the end screen
				s.phase = root.dataset.phase = 'lose';
				s.pt = LOSE_T;
				api.sfx('hurt');
				say('وقت تمام شد؛ مسیر درست این بود.');
				s.b.path.forEach((i, p) => {
					cells[i].classList.add('is-way');
					cells[i].style.setProperty('--d', p);
					cells[i].children[1].style.transform = `rotate(${s.b.sol[i] * 90}deg)`;
				});
			}
		} else if ((s.pt -= dt) <= 0) {
			if (s.phase === 'lose') return end();
			next();
		}
		raf = requestAnimationFrame(tick);
	};
	const loop = () => {
		cancelAnimationFrame(raf);
		last = performance.now();
		raf = requestAnimationFrame(tick);
	};

	L.on(boardEl, 'click', (e) => {
		const t = e.target.closest('.dbg__t');
		if (t) turn(Number(t.dataset.i));
	});
	L.on(boardEl, 'contextmenu', (e) => {
		const t = e.target.closest('.dbg__t');
		if (!t) return;
		e.preventDefault();
		if (!api.touch) turn(Number(t.dataset.i), -1);
	});
	L.on(hintEl, 'click', hint);
	L.on(window, 'keydown', (e) => {
		if (!s || s.phase === 'over' || !api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		const el = e.target.closest ? e.target.closest('button, a, input, textarea, select') : null;
		const mine = !el || boardEl.contains(el);
		if (el && !root.contains(el)) return;
		const d = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key), n = s.b.n;
		if (d >= 0) {
			e.preventDefault();
			const x = clamp((s.cur % n) + DX[d], 0, n - 1), y = clamp(Math.floor(s.cur / n) + DY[d], 0, n - 1);
			// the first key press only shows where the cursor is
			focusCell(boardEl.contains(document.activeElement) ? y * n + x : s.cur);
		} else if (mine && (e.key === ' ' || e.key === 'Enter')) {
			// a held key must not spin the tile; the keyup click of a focused button is cancelled too
			e.preventDefault();
			if (!e.repeat) {
				focusCell(s.cur);
				turn(s.cur, e.shiftKey ? -1 : 1);
			}
		} else if (e.code === 'KeyH' && !e.repeat) hint();
	});
	L.on(boardEl, 'keyup', (e) => e.key === ' ' && e.preventDefault());

	const inst = {
		start() {
			s = { score: 0, level: 1, left: START, hints: 0, bugs: 0, best: 0 };
			root.classList.remove('is-paused');
			api.setScore(0);
			next();
			loop();
		},
		pause() {
			cancelAnimationFrame(raf);
			root.classList.add('is-paused'); // hides the wires: no free thinking time
		},
		resume() {
			root.classList.remove('is-paused');
			if (s && s.phase !== 'over') loop();
		},
		serialize() {
			if (!s || s.phase === 'over' || s.phase === 'lose') return null;
			const { level, score, left, hints, bugs, best, bt } = s;
			// during the win pause only the run is kept: the next board is dealt on restore
			return { v: 2, level, score, left, hints, bugs, best, bt, b: s.phase === 'play' ? s.b : null };
		},
		restore(d) {
			if (!d || d.v !== 2 || !(d.level > 0)) throw new Error('old snapshot'); // the shell drops it
			const { b, v, ...run } = d;
			s = { ...run };
			next();
			if (!b || !b.base || b.base.length !== b.n * b.n) return;
			s.b = b;
			s.bt = d.bt;
			deal();
			guide();
		},
		destroy() {
			cancelAnimationFrame(raf);
			L.off();
			s = null;
			stage.innerHTML = '';
		},
		// QC hook (tools/game-qc): read the state, turn a tile, solve the board through the real rules
		get _s() {
			return s;
		},
		turn,
		hint,
		solve() {
			for (const i of s ? wrong(s.b) : []) while (s.phase === 'play' && rot(s.b.base[i], s.b.k[i]) !== rot(s.b.base[i], s.b.sol[i])) turn(i);
		},
	};
	// a live board behind the start screen
	s = { level: 3, left: START, phase: 'idle', b: build(3) };
	for (const i of wrong(s.b).slice(0, 5)) s.b.k[i] = s.b.sol[i];
	deal();
	s = null;
	stage.kmprDebug = inst;
	current = inst;
	return inst;
}
export function destroy() {
	current && current.destroy();
	current = null;
}
