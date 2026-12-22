/**
 * «پازل کشویی» — sliding tiles, 3×3 → 5×5. One clock for the whole run; solve as many boards as you can.
 * Every board opens solved (that is the goal), then shuffles itself. Tiles are persistent DOM nodes moved with
 * transforms; one rAF loop owns the clock and the phases, so pause / restart never leave a timer behind.
 */
import { CATALOG } from '../catalog.js';
import { clamp, fa, listeners, pick } from '../lib/util.js';

export const achievements = CATALOG['slide-puzzle'].achievements;
/** Boards of a run: n, shuffle steps (gentle first board of each size), seconds added when solved. */
const BOARDS = [
	{ n: 3, mix: 18, add: 15 },
	{ n: 3, mix: 220, add: 20 },
	{ n: 4, mix: 60, add: 40 },
	{ n: 4, mix: 400, add: 40 },
	{ n: 5, mix: 160, add: 45 },
	{ n: 5, mix: 700, add: 15 },
];
const TIME = 180;
const MAX_TIME = 240;
const SWIPE = 18; // px before a drag that began on a blocked tile counts as a swipe
let current = null;

const size = (n) => `${fa(n)}×${fa(n)}`;
const clock = (sec) => `${fa(Math.floor(sec / 60))}:${fa(sec % 60).padStart(2, '۰')}`;
const boardOf = (level) => BOARDS[Math.min(level, BOARDS.length) - 1];
const goalOf = (n) => [...Array(n * n).keys()].map((i) => (i + 1) % (n * n));
const inPlace = (t) => t.reduce((k, v, i) => k + (v && v === i + 1 ? 1 : 0), 0);
/** How many numbers are right from 1 upwards without a break: the real progress on a board. */
const prefix = (t) => {
	let k = 0;
	while (k < t.length - 1 && t[k] === k + 1) k++;
	return k;
};

function shuffled(n, steps) {
	const t = goalOf(n);
	do {
		let b = t.indexOf(0);
		let prev = -1;
		for (let k = 0; k < steps; k++) {
			const r = Math.floor(b / n);
			const c = b % n;
			const next = pick([r > 0 ? b - n : -1, r < n - 1 ? b + n : -1, c > 0 ? b - 1 : -1, c < n - 1 ? b + 1 : -1].filter((x) => x >= 0 && x !== prev));
			t[b] = t[next];
			t[next] = 0;
			prev = b;
			b = next;
		}
	} while (inPlace(t) > (n * n) / 2); // a loop in a short walk can end next to the goal
	return t;
}

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.innerHTML = `<div class="slp">
		<div class="slp__head">
			<dl class="slp__stats">
				<div><dt>تخته</dt><dd data-lvl></dd></div>
				<div><dt>حرکت</dt><dd data-moves></dd></div>
				<div class="slp__clock" data-clock><dt>وقت</dt><dd dir="ltr" data-time></dd></div>
			</dl>
			<div class="slp__bar" aria-hidden="true"><i data-bar></i></div>
		</div>
		<div class="slp__board" data-board><div class="slp__grid" data-grid role="group" aria-label="پازل؛ عدد ۱ بالا سمت چپ و جای خالی پایین سمت راست"></div><div class="slp__pop" data-pop role="status"></div></div>
		<div class="slp__foot">
			<ol class="slp__steps" data-steps aria-hidden="true"></ol>
			<p class="slp__hint" data-hint></p>
		</div></div>`;
	const root = stage.firstElementChild;
	const $ = (k) => root.querySelector(`[data-${k}]`);
	const [grid, pop, hint, movesEl, timeEl, clockEl, bar, steps] = ['grid', 'pop', 'hint', 'moves', 'time', 'clock', 'bar', 'steps'].map($);
	let s = null;
	let tiles = []; // tiles[value] = button
	let raf = 0;
	let last = 0;
	let shownSec = -1;

	/* ---------- view ---------- */
	const say = (t) => {
		if (hint.textContent !== t) hint.textContent = t;
	};
	const showHint = () => {
		if (s.phase === 'show') say(s.level === 1 ? 'اعداد را همین‌طور بچین؛ الان به‌هم می‌ریزد.' : `تخته ${size(s.n)}؛ آماده باش!`);
		else if (s.phase === 'won') say('آفرین! تخته بعدی در راه است.');
		else if (s.level === 1 && s.moves < 5) say('روی عددی بزن که هم‌ردیف یا هم‌ستون جای خالی است.');
		else if (s.n > 3 && s.moves < 12) say('اول ردیف بالا را کامل کن، بعد ردیف‌های پایین‌تر.');
		else say(`${fa(inPlace(s.t))} از ${fa(s.n * s.n - 1)} عدد سر جایش است.`);
	};
	const place = () => {
		const n = s.n;
		s.t.forEach((v, i) => {
			if (!v) return;
			const el = tiles[v];
			el.style.setProperty('--c', i % n);
			el.style.setProperty('--r', Math.floor(i / n));
			el.classList.toggle('is-ok', v === i + 1);
		});
		movesEl.textContent = fa(s.moves);
		showHint();
	};
	/** Create the nodes of an n×n board (slots carry the faint number that belongs there). */
	const build = () => {
		const n = s.n;
		grid.style.setProperty('--n', n);
		const at = (i) => `style="--c:${i % n};--r:${Math.floor(i / n)};--d:${(i % n) + Math.floor(i / n)}"`;
		const ids = [...Array(n * n - 1).keys()];
		grid.innerHTML =
			[...ids, n * n - 1].map((i) => `<span class="slp__slot" ${at(i)} aria-hidden="true">${i < n * n - 1 ? fa(i + 1) : ''}</span>`).join('') +
			ids.map((i) => `<button type="button" class="slp__tile" data-v="${i + 1}" ${at(i)}><span>${fa(i + 1)}</span></button>`).join('');
		tiles = [];
		grid.querySelectorAll('.slp__tile').forEach((el) => (tiles[+el.dataset.v] = el));
		$('lvl').textContent = fa(s.level);
		steps.innerHTML = BOARDS.slice(0, 5)
			.map((b, i) => `<li class="${i + 1 === Math.min(s.level, 5) ? 'is-now' : i + 1 < s.level ? 'is-done' : ''}">${size(b.n)}</li>`)
			.join('');
	};
	const showTime = () => {
		const sec = Math.max(0, Math.ceil(s.left));
		if (sec === shownSec) return;
		const running = shownSec > sec;
		shownSec = sec;
		timeEl.textContent = clock(sec);
		bar.style.transform = `scaleX(${clamp(sec / TIME, 0, 1)})`;
		clockEl.classList.toggle('is-low', sec <= 15);
		if (running && sec <= 10 && sec > 0) api.sfx('type');
	};

	/* ---------- phases: show (solved) → deal → play → won → show … ---------- */
	const phase = (name, wait = 0) => {
		s.phase = name;
		s.wait = wait;
		root.dataset.phase = name;
	};
	const newBoard = () => {
		const b = boardOf(s.level);
		s.n = b.n;
		s.t = goalOf(b.n);
		s.next = shuffled(b.n, b.mix);
		s.moves = 0;
		s.boardT = 0;
		s.rows = 0;
		pop.innerHTML = '';
		build();
		phase('show', s.level === 1 ? 1.1 : 0.6);
		place();
	};
	const deal = () => {
		s.t = s.next;
		s.next = null;
		s.rows = Math.floor(prefix(s.t) / s.n);
		phase('deal', 0.4);
		place();
	};
	const won = () => {
		const b = boardOf(s.level);
		const n = s.n;
		const sec = Math.max(1, Math.round(s.boardT));
		const pts = Math.max(150, n * n * 140 - s.moves * 4) + Math.max(0, Math.round(60 - s.boardT)) * 10;
		const best = s.solved > 0 && s.boardT < s.best;
		const before = s.left;
		s.left = Math.min(MAX_TIME, s.left + b.add);
		const extra = Math.round(s.left - before);
		s.score += pts;
		s.solved++;
		s.best = Math.min(s.best, s.boardT);
		s.big = Math.max(s.big, n);
		s.level++;
		phase('won', 1.6);
		place();
		showTime();
		api.setScore(s.score);
		api.sfx('level');
		pop.innerHTML = `<div class="slp__card"><b dir="ltr">+${fa(pts)}</b><span>${fa(sec)} ثانیه، ${fa(s.moves)} حرکت${best ? '؛ سریع‌ترین تخته‌ات' : ''}</span>${extra ? `<em>${fa(extra)} ثانیه وقت اضافه گرفتی</em>` : ''}</div>`;
		api.unlock('first');
		if (n === 4) api.unlock('four');
		if (n === 5) api.unlock('five');
		if (s.boardT < 20) api.unlock('fast');
		api.save();
	};
	/** Input outside «play» only fast-forwards the short scenes. */
	const skip = () => {
		if (s.phase === 'show') deal();
		else if (s.phase === 'won' && s.wait < 1.1) newBoard();
	};

	/* ---------- moves ---------- */
	/** Slide the tile at cell i (and everything between it and the gap). Returns false when it is blocked. */
	const slide = (i) => {
		const n = s.n;
		const b = s.t.indexOf(0);
		const row = Math.floor(i / n) === Math.floor(b / n);
		if (i === b || (!row && i % n !== b % n)) return false;
		const step = row ? (i > b ? 1 : -1) : i > b ? n : -n;
		if (s.phase === 'deal') phase('play'); // quick players may start before the shuffle has settled
		const before = inPlace(s.t);
		for (let p = b; p !== i; p += step) {
			s.t[p] = s.t[p + step];
			s.t[p + step] = 0;
			s.moves++;
		}
		const now = inPlace(s.t);
		place();
		if (now === n * n - 1) {
			won();
			return true;
		}
		const rows = Math.floor(prefix(s.t) / n);
		if (rows > s.rows) {
			// a whole row from the top is finished for the first time on this board
			s.rows = rows;
			api.sfx('coin');
			for (let v = (rows - 1) * n + 1; v <= rows * n; v++) flash(tiles[v], 'is-row');
		} else {
			const f = now > before ? 520 : 330;
			api.sfx([['triangle', f, f * 1.25, 0.05, 0.05]]);
		}
		return true;
	};
	const flash = (el, cls) => {
		el.classList.remove(cls);
		void el.offsetWidth; // restart the CSS animation
		el.classList.add(cls);
	};
	const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
	/** Move the tile next to the gap in a direction. */
	const push = (dir) => {
		const n = s.n;
		const b = s.t.indexOf(0);
		const c = (b % n) - DIRS[dir][0];
		const r = Math.floor(b / n) - DIRS[dir][1];
		if (c >= 0 && r >= 0 && c < n && r < n) slide(r * n + c);
	};
	const live = () => {
		if (!s || s.over || !api.running) return false;
		if (s.phase === 'play' || s.phase === 'deal') return true;
		skip();
		return false;
	};

	/* ---------- input: press a tile in line with the gap, swipe anywhere, or arrows / WASD ---------- */
	const drags = new Map();
	L.on(grid.parentNode, 'pointerdown', (e) => {
		if (e.button > 0 || !live()) return;
		// Cell from coordinates, not from the event target: a tile may still be gliding under the finger.
		const r = grid.getBoundingClientRect();
		const c = clamp(Math.floor(((e.clientX - r.left) / r.width) * s.n), 0, s.n - 1);
		const i = clamp(Math.floor(((e.clientY - r.top) / r.height) * s.n), 0, s.n - 1) * s.n + c;
		if (!slide(i)) drags.set(e.pointerId, { x: e.clientX, y: e.clientY, v: s.t[i] });
	});
	L.on(window, 'pointermove', (e) => {
		const d = drags.get(e.pointerId);
		if (!d) return;
		const dx = e.clientX - d.x;
		const dy = e.clientY - d.y;
		if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
		drags.delete(e.pointerId);
		if (live()) push(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
	});
	L.on(window, 'pointerup', (e) => {
		const d = drags.get(e.pointerId);
		drags.delete(e.pointerId);
		if (d && d.v && s && s.phase === 'play') flash(tiles[d.v], 'is-no');
	});
	L.on(window, 'pointercancel', (e) => drags.delete(e.pointerId));
	// Enter / Space on a focused tile and assistive tech (real pointer clicks were handled on press).
	L.on(grid, 'click', (e) => {
		const t = e.target.closest('.slp__tile');
		if (t && e.detail === 0 && live()) slide(s.t.indexOf(+t.dataset.v));
	});
	const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
	L.on(window, 'keydown', (e) => {
		const dir = KEYS[e.code] || KEYS[e.key];
		if (!dir || !api.running || !s || e.ctrlKey || e.metaKey || e.altKey) return;
		e.preventDefault();
		if (live()) push(dir);
	});

	/* ---------- clock ---------- */
	const end = () => {
		s.over = true;
		// The unfinished board still counts a little: 10 points for every number right from 1 upwards.
		const k = s.moves ? prefix(s.t) : 0;
		s.score += k * 10;
		const part = k ? ` ${fa(k)} عدد اول تخته آخر هم درست بود: ${fa(k * 10)} امتیاز.` : '';
		const summary = s.solved
			? `${fa(s.solved)} تخته حل کردی؛ سریع‌ترینش در ${fa(Math.max(1, Math.round(s.best)))} ثانیه.${part} ${s.big < 4 ? 'دفعه بعد: دو عدد آخر هر ردیف را با هم سر جایشان ببر.' : 'دفعه بعد: ردیف‌های بالا را کامل کن و دو ردیف آخر را ستون‌به‌ستون از چپ بچین.'}`
			: `این بار تخته‌ای کامل نشد.${part} دفعه بعد اول ۱ و ۲ و ۳ را در ردیف بالا بچین و دیگر به آن‌ها دست نزن.`;
		api.over({ score: s.score, meta: { summary } });
	};
	const tick = (now) => {
		if (!s || s.over) return;
		const dt = clamp((now - last) / 1000, 0, 0.1);
		last = now;
		if (s.phase === 'play') {
			s.left -= dt;
			s.boardT += dt;
			showTime();
			if (s.left <= 0) return end();
		} else {
			s.wait -= dt;
			if (s.wait <= 0) {
				if (s.phase === 'show') deal();
				else if (s.phase === 'deal') phase('play');
				else newBoard();
			}
		}
		raf = requestAnimationFrame(tick);
	};
	const loop = () => {
		cancelAnimationFrame(raf);
		last = performance.now();
		raf = requestAnimationFrame(tick);
	};
	const fresh = () => ({ score: 0, level: 1, left: TIME, solved: 0, best: Infinity, big: 0, over: false });

	const inst = {
		start() {
			s = fresh();
			drags.clear();
			root.classList.remove('is-paused');
			shownSec = -1;
			showTime();
			api.setScore(0);
			newBoard();
			loop();
		},
		pause() {
			cancelAnimationFrame(raf);
			drags.clear();
			// The numbers hide on the pause screen: a stopped clock must not be free thinking time.
			if (s && !s.over) root.classList.add('is-paused');
		},
		resume() {
			root.classList.remove('is-paused');
			if (s && !s.over) loop();
		},
		serialize() {
			if (!s || s.over) return null;
			const { score, level, left, solved, best, big, moves, boardT, phase: ph } = s;
			return { score, level, left, solved, best: solved ? best : 0, big, moves, boardT, t: ph === 'play' || ph === 'deal' ? s.t : null };
		},
		restore(d) {
			const n = boardOf(d.level).n;
			if (d.t && (d.t.length !== n * n || [...d.t].sort((a, b) => a - b).some((v, i) => v !== i))) throw new Error('bad snapshot');
			Object.assign(s, { score: d.score, level: d.level, left: d.left, solved: d.solved, best: d.solved ? d.best : Infinity, big: d.big });
			newBoard();
			if (d.t) {
				s.t = d.t;
				s.next = null;
				s.moves = d.moves;
				s.boardT = d.boardT;
				s.rows = Math.floor(prefix(s.t) / n);
				phase('play');
				place();
			}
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
	newBoard();
	deal();
	showTime();
	s = null;
	current = inst;
	return inst;
}
export function destroy() {
	current && current.destroy();
	current = null;
}
