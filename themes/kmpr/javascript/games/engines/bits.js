/**
 * «صفر و یک» — binary logic puzzle (a public-domain grid puzzle, dressed as compiling bits).
 * Fill every cell with 0 or 1: no three equal bits next to each other in a row/column,
 * every row and column has as many 0s as 1s, and no two rows (or columns) are identical.
 * Boards are generated on the fly (6×6 → 8×8) and can always be finished by the same deductions the
 * hint explains, so there is exactly one solution and never a guess. Each board has its own clock.
 */
import { CATALOG } from '../catalog.js';
import { fa, listeners, shuffle } from '../lib/util.js';

export const achievements = CATALOG.bits.achievements;

/** `deep`: the board may also need line counting (which completions of this line are still legal?). */
const BOARDS = [
	{ n: 6, extra: 6, time: 150, base: 300 },
	{ n: 6, extra: 2, time: 150, base: 400 },
	{ n: 6, extra: 0, time: 150, base: 500 },
	{ n: 8, extra: 10, time: 300, base: 800 },
	{ n: 8, extra: 4, time: 300, base: 1000 },
	{ n: 8, extra: 0, time: 300, base: 1200 },
	{ n: 8, extra: 4, time: 300, base: 1500, deep: true },
	{ n: 8, extra: 0, time: 270, base: 1800, deep: true },
];
const HINT_COST = 20;
const DONE_WAIT = 1.1; // seconds between a solved board and the next one
const ERR_WAIT = 0.45; // grace before a new mistake turns red (a tap may only pass through 0 on its way to 1)

/* ---------- logic (grid = Int8Array, -1 empty; lines 0..n-1 = rows, n..2n-1 = columns) ---------- */
const lines = (n) => {
	const out = [];
	for (let r = 0; r < n; r++) out.push([...Array(n).keys()].map((c) => r * n + c));
	for (let c = 0; c < n; c++) out.push([...Array(n).keys()].map((r) => r * n + c));
	return out;
};
/** Every legal single line (half ones, no three in a row). */
const PATTERNS = {};
const patterns = (n) => {
	if (PATTERNS[n]) return PATTERNS[n];
	const out = [];
	for (let m = 0; m < 1 << n; m++) {
		const p = [...Array(n).keys()].map((k) => (m >> k) & 1);
		if (p.reduce((a, b) => a + b) === n / 2 && !p.some((v, k) => k > 1 && v === p[k - 1] && v === p[k - 2])) out.push(p);
	}
	return (PATTERNS[n] = out);
};
const lineName = (k, n) => (k < n ? 'ردیف' : 'ستون');

/** The next forced cell: { i, v, by: [cells that prove it], why } or null. */
function deduce(g, n, L, deep) {
	const half = n / 2;
	for (const ln of L) {
		for (let k = 0; k + 2 < n; k++) {
			const [i, j, m] = [ln[k], ln[k + 1], ln[k + 2]];
			const [a, b, c] = [g[i], g[j], g[m]];
			if (a >= 0 && a === b && c < 0) return { i: m, v: 1 - a, by: [i, j], why: `کنار دو تا ${fa(a)} باید ${fa(1 - a)} بیاید` };
			if (b >= 0 && b === c && a < 0) return { i, v: 1 - b, by: [j, m], why: `کنار دو تا ${fa(b)} باید ${fa(1 - b)} بیاید` };
			if (a >= 0 && a === c && b < 0) return { i: j, v: 1 - a, by: [i, m], why: `بین دو تا ${fa(a)} باید ${fa(1 - a)} بیاید` };
		}
	}
	for (let k = 0; k < L.length; k++) {
		const cnt = [0, 0];
		for (const i of L[k]) if (g[i] >= 0) cnt[g[i]]++;
		if (cnt[0] + cnt[1] === n) continue;
		for (const v of [0, 1])
			if (cnt[v] === half)
				return { i: L[k].find((i) => g[i] < 0), v: 1 - v, by: L[k].filter((i) => g[i] === v), why: `این ${lineName(k, n)} هر ${fa(half)} تا ${fa(v)} را دارد؛ بقیه ${fa(1 - v)} است` };
	}
	if (!deep) return null;
	for (let k = 0; k < L.length; k++) {
		const ln = L[k];
		if (!ln.some((i) => g[i] < 0)) continue;
		const full = L.slice(k < n ? 0 : n, k < n ? n : 2 * n).filter((o) => o.every((i) => g[i] >= 0));
		const fits = patterns(n).filter((p) => ln.every((i, x) => g[i] < 0 || g[i] === p[x]) && !full.some((o) => o.every((i, x) => g[i] === p[x])));
		for (let x = 0; x < n; x++) {
			if (g[ln[x]] >= 0 || !fits.length || fits.some((p) => p[x] !== fits[0][x])) continue;
			const v = fits[0][x];
			return { i: ln[x], v, by: ln.filter((i) => g[i] >= 0), why: `اگر اینجا ${fa(1 - v)} بگذاری، این ${lineName(k, n)} دیگر درست پر نمی‌شود` };
		}
	}
	return null;
}
/** Can the grid be finished by deduction alone? (⇒ exactly one solution, no guessing) */
function solvable(grid, n, L, deep) {
	const g = Int8Array.from(grid);
	for (let d; (d = deduce(g, n, L, deep)); ) g[d.i] = d.v;
	return !g.includes(-1);
}
/** A random full grid, row by row from the legal patterns. */
function fullGrid(n, L) {
	const g = new Int8Array(n * n).fill(-1);
	let budget; // a dead end deep in the search is slower than starting over
	const row = (r) => {
		if (--budget < 0) return false;
		if (r === n) return !errors(g, n, L).bad.size;
		for (const p of shuffle(patterns(n))) {
			let ok = true;
			for (let c = 0; c < n; c++) {
				g[r * n + c] = p[c];
				if (r > 1 && p[c] === g[(r - 1) * n + c] && p[c] === g[(r - 2) * n + c]) ok = false;
				let same = 0;
				for (let q = 0; q <= r; q++) if (g[q * n + c] === p[c]) same++;
				if (same > n / 2) ok = false;
			}
			if (ok && row(r + 1)) return true;
		}
		for (let c = 0; c < n; c++) g[r * n + c] = -1;
		return false;
	};
	do budget = 60;
	while (!row(0));
	return g;
}
function generate({ n, extra, deep }) {
	const L = lines(n);
	const sol = fullGrid(n, L);
	const puzzle = Int8Array.from(sol);
	const order = shuffle([...Array(n * n).keys()]);
	for (const i of order) {
		puzzle[i] = -1;
		if (!solvable(puzzle, n, L, deep)) puzzle[i] = sol[i];
	}
	// easier boards: give back a few cells
	shuffle(order.filter((i) => puzzle[i] < 0))
		.slice(0, extra)
		.forEach((i) => (puzzle[i] = sol[i]));
	return { sol, puzzle, L };
}
/** Broken rules right now: cells, which of the three rules, and the first one in words. */
function errors(g, n, L) {
	const bad = new Set();
	const rules = [false, false, false];
	let msg = '';
	const add = (rule, idx, text) => {
		rules[rule] = true;
		msg = msg || text;
		idx.forEach((i) => bad.add(i));
	};
	const seen = new Map();
	L.forEach((ln, k) => {
		const name = `${lineName(k, n)} ${fa((k % n) + 1)}`;
		for (let x = 0; x + 2 < n; x++) {
			const a = g[ln[x]];
			if (a >= 0 && a === g[ln[x + 1]] && a === g[ln[x + 2]]) add(0, ln.slice(x, x + 3), `سه ${fa(a)} کنار هم در ${name}`);
		}
		for (const v of [0, 1]) {
			const cells = ln.filter((i) => g[i] === v);
			if (cells.length > n / 2) add(1, cells, `${name} بیشتر از ${fa(n / 2)} تا ${fa(v)} دارد`);
		}
		if (ln.some((i) => g[i] < 0)) return;
		const key = (k < n ? 'r' : 'c') + ln.map((i) => g[i]).join('');
		if (seen.has(key)) add(2, [...L[seen.get(key)], ...ln], `${name} عین ${lineName(k, n)} ${fa((seen.get(key) % n) + 1)} است`);
		else seen.set(key, k);
	});
	return { bad, rules, msg };
}

/* ---------- markup ---------- */
const icon = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const mini = (bits) => `<span class="bt__mini" aria-hidden="true">${[...bits].map((b) => `<b data-v="${b}"><i></i></b>`).join('')}</span>`;
const RULES = [
	['111', 'سه رقم یکسان کنار هم ممنوع'],
	['0101', 'نصف ۰، نصف ۱'],
	['01|01', 'ردیف یا ستون تکراری ممنوع'],
];

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.insertAdjacentHTML(
		'beforeend',
		`<div class="bt" data-bt><div class="bt__in">
		<div class="bt__head">
			<div class="bt__prog"><span class="bt__steps" aria-hidden="true">${BOARDS.map((b) => `<i data-n="${b.n}"></i>`).join('')}</span><span data-bt-lvl></span></div>
			<span class="bt__time" role="timer" aria-label="زمان باقی‌مانده" data-bt-time></span>
			<span class="bt__clock" aria-hidden="true"><i data-bt-clock></i></span>
		</div>
		<div class="bt__wrap">
			<div class="bt__board" data-bt-board role="group" aria-label="جدول صفر و یک"></div>
			<p class="bt__pop" data-bt-pop hidden></p>
		</div>
		<p class="bt__msg" data-bt-msg role="status"></p>
		<ul class="bt__rules">${RULES.map(([b, t]) => `<li data-bt-rule>${b.split('|').map(mini).join('')}<span>${t}</span></li>`).join('')}</ul>
		<div class="bt__foot">
			<button type="button" class="bt__btn" data-bt-undo>${icon('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>')}<span>برگشت</span></button>
			<button type="button" class="bt__btn bt__btn--hint" data-bt-hint>${icon('<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/>')}<span>راهنما</span><small>${fa(HINT_COST)} ثانیه کم می‌کند</small></button>
		</div>
	</div></div>`
	);
	const root = stage.querySelector('[data-bt]');
	const $ = (q) => root.querySelector(q);
	const boardEl = $('[data-bt-board]');
	const [timeEl, clockEl, msgEl, popEl, undoEl, hintEl] = ['time', 'clock', 'msg', 'pop', 'undo', 'hint'].map((k) => $(`[data-bt-${k}]`));
	const ruleEls = [...root.querySelectorAll('[data-bt-rule]')];
	const stepEls = [...root.querySelectorAll('.bt__steps i')];
	let s = null;
	let raf = 0;
	let last = 0;
	let cells = [];
	let marks = [];
	let keys = !api.touch; // show the keyboard cursor (touch laptops: after the first key)

	const say = (text, tone = '') => {
		msgEl.textContent = text;
		msgEl.dataset.tone = tone;
	};
	const buildBoard = () => {
		const { n } = s;
		boardEl.style.setProperty('--n', n);
		boardEl.dataset.size = n;
		boardEl.classList.remove('is-done');
		popEl.hidden = true;
		boardEl.innerHTML =
			Array.from({ length: n * n }, (_, i) => `<button type="button" class="bt__cell${s.given[i] ? ' is-given' : ''}" data-i="${i}" tabindex="-1" style="--d:${Math.floor(i / n) + (i % n)}"><span class="bt__v"><i></i></span></button>`).join('') +
			// one light per row (right edge) and per column (bottom edge): on when that line is full and legal
			s.L.map((_, k) => `<i class="bt__mark${k < n ? '' : ' is-col'}" style="--k:${k % n}"></i>`).join('');
		cells = [...boardEl.querySelectorAll('.bt__cell')];
		marks = [...boardEl.querySelectorAll('.bt__mark')];
		const now = s.board - (s.solving ? 1 : 0);
		$('[data-bt-lvl]').textContent = `بورد ${fa(now + 1)} از ${fa(BOARDS.length)}`;
		stepEls.forEach((e, k) => (e.className = k < now ? 'is-on' : k === now ? 'is-now' : ''));
	};
	/** Repaint. New mistakes stay hidden while `s.quiet` runs; fixed ones clear at once. */
	const render = () => {
		const { n, g } = s;
		const err = errors(g, n, s.L);
		const quiet = s.quiet > 0;
		const shown = quiet ? new Set([...err.bad].filter((i) => s.shown.has(i))) : err.bad;
		const fresh = !quiet && err.bad.size && [...err.bad].some((i) => !s.shown.has(i));
		s.shown = shown;
		cells.forEach((c, i) => {
			const v = g[i] < 0 ? '' : String(g[i]);
			if (c.dataset.v !== v) {
				c.dataset.v = v;
				c.setAttribute('aria-label', `ردیف ${fa(Math.floor(i / n) + 1)} ستون ${fa((i % n) + 1)}: ${v ? fa(v) : 'خالی'}${s.given[i] ? '، ثابت' : ''}`);
			}
			c.classList.toggle('is-bad', shown.has(i));
			c.classList.toggle('is-cur', keys && i === s.cur);
			c.classList.toggle('is-by', !!s.tip && s.tip.by.includes(i));
			c.classList.toggle('is-hint', !!s.tip && s.tip.i === i);
		});
		let lit = 0;
		marks.forEach((m, k) => {
			const on = s.L[k].every((i) => g[i] >= 0 && !err.bad.has(i));
			lit += on;
			m.classList.toggle('is-on', on);
		});
		if (lit > s.lit && !s.solving) api.sfx('coin');
		s.lit = lit;
		ruleEls.forEach((e, k) => e.classList.toggle('is-broken', !quiet && err.rules[k]));
		undoEl.disabled = !s.hist.length || s.solving;
		const empty = g.reduce((k, v) => k + (v < 0), 0);
		if (s.solving) say('');
		else if (shown.size && !quiet) say(err.msg, 'bad');
		else if (s.tip) say(s.tip.why, 'tip');
		else if (!s.touched && !s.board) say('روی خانهٔ خالی بزن: یک بار ۰، دو بار ۱');
		else say(empty ? `${fa(empty)} خانه مانده` : '');
		if (fresh) api.sfx('wrong');
	};
	const clock = () => {
		const t = Math.max(0, Math.ceil(s.left));
		if (t === s.sec) return;
		if (t < s.sec && t <= 5 && t > 0) api.sfx('type');
		s.sec = t;
		timeEl.textContent = `${fa(Math.floor(t / 60))}:${fa(Math.floor((t % 60) / 10))}${fa(t % 10)}`;
		root.classList.toggle('is-low', t <= 15);
		clockEl.style.transform = `scaleX(${Math.min(1, t / s.time)})`;
		hintEl.disabled = s.left <= HINT_COST;
	};
	const setBoard = (cfg, b) => {
		Object.assign(s, { cfg, time: cfg.time, left: cfg.time, hints: 0, solving: false, cur: b.given.indexOf(false), hist: [], tip: null, shown: new Set(), quiet: 0, lit: 0, sec: -1, wait: 0 }, b);
		buildBoard();
		s.lit = 2 * s.n; // no «line done» sound for what was already there
		render();
		clock();
	};
	const startBoard = () => {
		const cfg = BOARDS[s.board];
		const { sol, puzzle, L: lns } = generate(cfg);
		setBoard(cfg, { n: cfg.n, sol, L: lns, g: puzzle, given: [...puzzle].map((v) => v >= 0) });
	};
	const finish = () => {
		const win = s.board >= BOARDS.length;
		s.over = true;
		cancelAnimationFrame(raf);
		const fast = s.best ? `سریع‌ترین: بورد ${fa(s.best[0])} در ${fa(s.best[1])} ثانیه. ` : '';
		const empty = s.g.reduce((k, v) => k + (v < 0), 0);
		let summary;
		if (win) {
			api.unlock('all');
			summary = `هر ${fa(BOARDS.length)} بورد کامل شد! ${fast}${s.used ? `${fa(s.used)} بار راهنما گرفتی؛ دفعهٔ بعد با راهنمای کمتر امتیازت بالاتر می‌رود.` : 'بدون حتی یک راهنما؛ دفعهٔ بعد فقط رکورد زمان می‌ماند.'}`;
		} else {
			const near = empty <= 5 ? `وقت بورد ${fa(s.board + 1)} تمام شد؛ فقط ${empty ? `${fa(empty)} خانه` : 'اصلاح چند خطا'} مانده بود. ` : `وقت بورد ${fa(s.board + 1)} تمام شد. `;
			const tip = s.board < 3 ? 'اول دو رقم یکسان کنار هم را پیدا کن؛ دو طرفشان همیشه رقم مخالف است.' : 'ردیفی را پیدا کن که نصف ۰ یا نصف ۱ آن پر شده؛ بقیه‌اش معلوم است.';
			summary = `${near}${fast}${tip}`;
		}
		api.over({ score: s.score, meta: { result: s.board ? 'win' : 'loss', boards: s.board, summary } });
	};
	const solved = () => {
		s.solving = true;
		s.wait = DONE_WAIT;
		s.tip = null;
		s.quiet = 0;
		const used = Math.max(1, Math.round(s.time - s.left));
		const bonus = Math.max(0, Math.round(s.left)) * 4;
		const gain = Math.max(100, s.cfg.base + bonus - s.hints * 50);
		s.score += gain;
		s.board++;
		if (!s.best || used < s.best[1]) s.best = [s.board, used];
		render();
		api.setScore(s.score);
		api.sfx('level');
		popEl.innerHTML = `<b>+${fa(gain)}</b><span>${s.hints ? `${fa(s.hints)} راهنما، ` : ''}${fa(used)} ثانیه</span>`;
		popEl.hidden = false;
		boardEl.classList.add('is-done');
		stepEls[s.board - 1].className = 'is-on';
		api.unlock('first');
		if (s.n === 6 && s.time - s.left < 40) api.unlock('fast');
		if (s.n === 8) api.unlock('byte');
		if (s.n === 8 && !s.hints) api.unlock('nohint');
		if (s.score >= 8000) api.unlock('s8k');
	};
	const next = () => {
		if (s.board >= BOARDS.length) return finish();
		api.hud({ level: s.board + 1, levelLabel: 'بورد' });
		startBoard();
	};
	const write = (i, v) => {
		s.g[i] = v;
		s.cur = i;
		s.touched = true;
		s.quiet = ERR_WAIT;
		const full = !s.g.includes(-1);
		if (full && !errors(s.g, s.n, s.L).bad.size) solved();
		else render();
	};
	const set = (i, v) => {
		if (!s || s.over || s.solving || !cells[i]) return;
		if (s.given[i]) {
			// fixed bit: say so instead of ignoring the tap
			s.cur = i;
			render();
			cells[i].classList.remove('is-no');
			void cells[i].offsetWidth;
			cells[i].classList.add('is-no');
			return;
		}
		if (s.g[i] === v) return;
		// taps in a row on one cell (empty → 0 → 1) are one undo step
		const h = s.hist[s.hist.length - 1];
		if (!h || h[0] !== i) s.hist.push([i, s.g[i]]);
		s.tip = null;
		api.sfx(v < 0 ? 'click' : 'flip');
		write(i, v);
	};
	const cycle = (i) => set(i, s.g[i] === -1 ? 0 : s.g[i] === 0 ? 1 : -1);
	const undo = () => {
		if (!s || s.over || s.solving || !s.hist.length) return;
		const [i, v] = s.hist.pop();
		s.tip = null;
		api.sfx('click');
		write(i, v);
	};
	const hint = () => {
		// not in the last seconds: a hint must always cost real time
		if (!s || s.over || s.solving || s.left <= HINT_COST) return;
		const w = s.g.findIndex((v, k) => v >= 0 && v !== s.sol[k]);
		const d = w >= 0 ? { i: w, v: s.sol[w], by: [], why: `این خانه اشتباه بود؛ ${fa(s.sol[w])} درست است` } : deduce(s.g, s.n, s.L, true) || { i: s.g.indexOf(-1), by: [], why: 'این خانه برایت پر شد' };
		if (d.i < 0) return;
		s.hints++;
		s.used++;
		s.left -= HINT_COST;
		// a hinted cell cannot be undone back to a wrong value
		s.hist = s.hist.filter((h) => h[0] !== d.i);
		s.tip = d;
		api.sfx('ach');
		write(d.i, s.sol[d.i]);
		clock();
	};

	const tick = (now) => {
		if (!s || s.over) return;
		const dt = Math.min(0.1, Math.max(0, now - last) / 1000);
		last = now;
		if (s.solving) {
			s.wait -= dt;
			if (s.wait <= 0) next();
		} else {
			s.left -= dt;
			if (s.quiet > 0) {
				s.quiet -= dt;
				if (s.quiet <= 0) render();
			}
			clock();
			if (s.left <= 0) finish();
		}
		if (!s.over) raf = requestAnimationFrame(tick);
	};

	L.on(boardEl, 'click', (e) => {
		const c = e.target.closest('[data-i]');
		if (c && api.running && s) cycle(Number(c.dataset.i));
	});
	L.on(boardEl, 'contextmenu', (e) => {
		const c = e.target.closest('[data-i]');
		if (!c) return;
		e.preventDefault();
		if (api.running) set(Number(c.dataset.i), -1);
	});
	L.on(hintEl, 'click', () => api.running && hint());
	L.on(undoEl, 'click', () => api.running && undo());
	L.on(window, 'keydown', (e) => {
		if (!api.running || !s || s.over || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea, select, dialog')) return;
		if (e.ctrlKey || e.metaKey) {
			// leave browser shortcuts (Cmd+1, Ctrl+0, Ctrl+H …) alone, except undo
			if (e.code === 'KeyZ' && !e.shiftKey) {
				e.preventDefault();
				undo();
			}
			return;
		}
		const { n } = s;
		const act = (fn) => {
			e.preventDefault();
			keys = true;
			fn();
		};
		const mv = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
		if (mv) {
			act(() => {
				const r = Math.floor(s.cur / n);
				const c = s.cur % n;
				if (!((mv === -1 && !c) || (mv === 1 && c === n - 1) || (mv === -n && !r) || (mv === n && r === n - 1))) s.cur += mv;
				render();
				cells[s.cur].focus({ preventScroll: true });
			});
		} else if (/^[0۰٠]$/.test(e.key)) act(() => set(s.cur, 0));
		else if (/^[1۱١]$/.test(e.key)) act(() => set(s.cur, 1));
		else if (e.key === ' ' || e.key === 'Enter') {
			// a focused button outside the board (hint, pause …) keeps its own Enter / Space
			if (e.target.closest && e.target.closest('button, a') && !boardEl.contains(e.target)) return;
			act(() => !e.repeat && cycle(s.cur));
		} else if (e.key === 'Backspace' || e.key === 'Delete') act(() => set(s.cur, -1));
		else if (e.repeat) return;
		else if (e.code === 'KeyH' || e.key === 'h') act(hint);
		else if (e.code === 'KeyZ' || e.key === 'z') act(undo);
	});

	const inst = {
		/** test/debug hook (read-only use) */
		get _s() {
			return s;
		},
		serialize() {
			if (!s || s.over) return null;
			return { b: s.board, sc: s.score, n: s.n, sol: [...s.sol], g: [...s.g], gv: s.given.map(Number), left: s.left, h: s.hints, u: s.used, f: s.best, dn: s.solving ? 1 : 0 };
		},
		restore(d) {
			if (!d || !Array.isArray(d.g) || !Array.isArray(d.sol) || !Array.isArray(d.gv) || (d.n !== 6 && d.n !== 8) || d.g.length !== d.n * d.n) return;
			const done = !!d.dn;
			s.board = Math.min(BOARDS.length - (done ? 0 : 1), d.b | 0);
			s.score = Number(d.sc) || 0;
			s.used = d.u | 0;
			s.best = Array.isArray(d.f) ? d.f : null;
			s.touched = true;
			const cfg = BOARDS[Math.max(0, s.board - (done ? 1 : 0))];
			setBoard(cfg, { n: d.n, L: lines(d.n), sol: Int8Array.from(d.sol), g: Int8Array.from(d.g), given: d.gv.map(Boolean), left: Number(d.left) || cfg.time, hints: d.h | 0, solving: done, wait: 0.3 });
			api.hud({ level: Math.min(BOARDS.length, s.board + 1), levelLabel: 'بورد' });
		},
		start() {
			cancelAnimationFrame(raf);
			root.classList.remove('is-paused');
			s = { board: 0, score: 0, over: false, used: 0, best: null, touched: false };
			api.setScore(0);
			api.hud({ level: 1, levelLabel: 'بورد' });
			startBoard();
			last = performance.now();
			raf = requestAnimationFrame(tick);
		},
		pause() {
			cancelAnimationFrame(raf);
			root.classList.add('is-paused');
		},
		resume() {
			root.classList.remove('is-paused');
			last = performance.now();
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(tick);
		},
		destroy() {
			cancelAnimationFrame(raf);
			L.off();
			s = null;
			root.remove();
		},
	};
	stage.kmprDebug = inst; // QC hook (tools/game-qc/new-games)
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
