/**
 * «مرج» — slide-and-merge size puzzle: 1B + 1B → 2B … 512B + 512B → 1KB and up, on a 4×4 board.
 * Twist: a "conflict" tile blocks the board now and then. It never slides or merges; after two merges right next to
 * it, it is resolved into a copy of the tile you just merged — so opening it beside a big merge is a real plan.
 * DOM tiles moved by CSS transitions (a new move retargets a running slide), no rAF loop.
 */
import { CATALOG } from '../catalog.js';
import { fa, listeners } from '../lib/util.js';

export const achievements = CATALOG.merge.achievements;

/* ---------- rules (pure; tested in node) ----------
 * cell value: 0 empty, -1 conflict, v ≥ 1 → size 2^(v-1) bytes. dir: 0 left, 1 right, 2 up, 3 down. */
const SIZE = 16;
const KB = 11; // v of 1KB
const CONFLICT = { from: 6, first: 10, gap: 16, need: 2, empty: 6 };
const UNDOS = 3;
const MAX_SCORE = 400000; // cap in kmpr_game_engines()
const LINES = [0, 1, 2, 3].map((d) => [0, 1, 2, 3].map((k) => [0, 1, 2, 3].map((i) => (d === 0 ? k * 4 + i : d === 1 ? k * 4 + 3 - i : d === 2 ? i * 4 + k : (3 - i) * 4 + k))));
const near = (a, b) => Math.abs((a >> 2) - (b >> 2)) + Math.abs((a & 3) - (b & 3)) === 1;
const bytes = (v) => 2 ** (v - 1);

function slide(c, dir) {
	const cells = Array(SIZE).fill(0);
	const moves = [];
	const merges = [];
	for (const ln of LINES[dir]) {
		let w = 0; // next free slot
		let last = -1; // slot of a tile that may still merge
		for (let k = 0; k < 4; k++) {
			const from = ln[k];
			const v = c[from];
			if (!v) continue;
			if (v < 0) {
				cells[from] = v;
				w = k + 1;
				last = -1;
			} else if (last >= 0 && cells[ln[last]] === v) {
				const to = ln[last];
				cells[to] = v + 1;
				merges.push({ to, v: v + 1 });
				moves.push({ from, to, gone: true });
				last = -1;
			} else {
				last = w++;
				cells[ln[last]] = v;
				moves.push({ from, to: ln[last] });
			}
		}
	}
	return { cells, moves, merges, moved: moves.some((m) => m.from !== m.to) };
}
const canMove = (c) => LINES.some((_, d) => slide(c, d).moved);

/** Seeded RNG kept in the state, so an undo followed by the same move gives the same tile. */
function rnd(g) {
	g.rs = (g.rs + 0x6d2b79f5) | 0;
	let t = Math.imul(g.rs ^ (g.rs >>> 15), 1 | g.rs);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const spots = (g, ok = () => true) => g.c.map((v, i) => i).filter((i) => !g.c[i] && ok(i));
function spawn(g) {
	const e = spots(g);
	if (!e.length) return -1;
	const i = e[Math.floor(rnd(g) * e.length)];
	g.c[i] = rnd(g) < 0.9 ? 1 : 2;
	return i;
}
/** c cells, h merges the conflict still needs, sc score, mv moves, cw moves until the next conflict, res resolved, mx biggest tile. */
function newGame(seed) {
	const g = { c: Array(SIZE).fill(0), h: 0, sc: 0, mv: 0, cw: CONFLICT.first, res: 0, mx: 1, rs: seed | 0 };
	spawn(g);
	spawn(g);
	g.mx = Math.max(...g.c);
	return g;
}
/** Play one move on `g` (mutated). Returns null when nothing moves, else what happened (for the view). */
function step(g, dir) {
	const r = slide(g.c, dir);
	if (!r.moved) return null;
	const ev = { moves: r.moves, merges: r.merges, gain: 0, hit: -1, open: null, spawn: -1, conflict: -1 };
	g.c = r.cells;
	g.mv++;
	for (const m of r.merges) ev.gain += bytes(m.v);
	const at = g.c.indexOf(-1);
	if (at >= 0) {
		const by = r.merges.filter((m) => near(m.to, at));
		if (by.length) {
			ev.hit = at;
			g.h = Math.max(0, g.h - by.length);
			if (!g.h) {
				const v = Math.max(...by.map((m) => m.v));
				g.c[at] = v;
				g.res++;
				g.cw = CONFLICT.gap;
				ev.open = { i: at, v };
				ev.gain += bytes(v);
			}
		}
	}
	g.sc = Math.min(MAX_SCORE, g.sc + ev.gain);
	g.mx = Math.max(g.mx, ...g.c);
	ev.spawn = spawn(g);
	if (g.mx >= CONFLICT.from && !g.c.includes(-1) && !ev.open && --g.cw <= 0 && spots(g).length >= CONFLICT.empty) {
		// never in a corner (a corner has only two neighbours)
		const e = spots(g, (i) => ![0, 3, 12, 15].includes(i));
		if (e.length) {
			const i = e[Math.floor(rnd(g) * e.length)];
			g.c[i] = -1;
			g.h = CONFLICT.need;
			ev.conflict = i;
		}
	}
	return ev;
}
const copy = (g) => ({ ...g, c: g.c.slice() });
export const rules = { slide, step, newGame, canMove, copy, near, CONFLICT, KB };

/* ---------- view ---------- */
const parts = (v) => (v >= KB + 10 ? [2 ** (v - KB - 10), 'MB'] : v >= KB ? [2 ** (v - KB), 'KB'] : [bytes(v), 'B']);
const label = (v) => parts(v).join('');
const bdi = (v) => `<bdi dir="ltr" class="mg__sz">${label(v)}</bdi>`;
/** Plain-text name for the end screen (the site font draws Latin digits as Persian ones there). */
const named = (v) => `${fa(parts(v)[0])} ${{ B: 'بایت', KB: 'کیلوبایت', MB: 'مگابایت' }[parts(v)[1]]}`;
const face = (v) => {
	const [n, u] = parts(v);
	return `<b>${n}</b><i>${u}</i>`;
};
const chip = (v) => `<span class="mg__mini" data-v="${Math.min(v, 16)}" dir="ltr">${label(v)}</span>`;
const BEST_KEY = 'kmpr_merge_tile';
const SLIDE_MS = 110;
const svg = (d, s = 18) => `<svg width="${s}" height="${s}" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I_UNDO = '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>';
// two sides running into each other
const I_CONFLICT = '<path d="M2 12h7M5.8 8.4 9.4 12l-3.6 3.6M22 12h-7M18.2 8.4 14.6 12l3.6 3.6M12 5v14"/>';

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.insertAdjacentHTML(
		'beforeend',
		`<div class="mg is-demo" data-mg><div class="mg__in">
		<div class="mg__top">
			<p class="mg__stat"><span>بزرگ‌ترین</span><span data-mg-max></span></p>
			<p class="mg__stat mg__stat--goal"><span>هدف بعدی</span><span data-mg-goal></span></p>
			<p class="mg__stat"><span>رکورد کاشی</span><span data-mg-rec></span></p>
		</div>
		<div class="mg__board" data-mg-board role="group" aria-label="صفحه چهار در چهار مرج">
			<div class="mg__cells" aria-hidden="true">${'<i></i>'.repeat(SIZE)}</div>
			<div class="mg__tiles" data-mg-tiles></div>
			<div class="mg__fx" data-mg-fx aria-hidden="true"></div>
			<div class="mg__end" data-mg-end hidden>
				<p class="mg__endt">راهی نمانده!</p>
				<p class="mg__endp">می‌توانی برگردی و مسیر دیگری را امتحان کنی.</p>
				<div class="mg__endb">
					<button type="button" class="mg__btn mg__btn--main" data-mg-undo></button>
					<button type="button" class="mg__btn" data-mg-finish>پایان بازی</button>
				</div>
			</div>
		</div>
		<div class="mg__bar">
			<button type="button" class="mg__btn" data-mg-undo></button>
			<p class="mg__msg" data-mg-msg aria-live="polite"></p>
		</div>
	</div></div>`
	);
	const root = stage.querySelector('[data-mg]');
	const $ = (q) => root.querySelector(`[data-mg-${q}]`);
	const board = $('board');
	const layer = $('tiles');
	const fx = $('fx');
	const endBox = $('end');
	const msgEl = $('msg');
	const cellEls = [...root.querySelectorAll('.mg__cells i')];
	const undoBtns = [...root.querySelectorAll('[data-mg-undo]')];
	const calm = api.reducedMotion;

	let g = null; // rules state
	let run = null; // { left, used, hist, over, dead, chain, tipped }
	let tiles = new Map(); // cell → { v, el, face }
	let landing = null; // work waiting for the slide to finish
	let landT = 0;
	let overT = 0;
	let record = 0;
	try {
		record = Number(localStorage.getItem(BEST_KEY)) || 0;
	} catch (e) {
		/* private mode */
	}

	const anim = (el, frames, opts) => (calm || !el.animate ? null : el.animate(frames, opts));
	const pop = (t, big) => anim(t.face, [{ transform: 'scale(1)' }, { transform: `scale(${big ? 1.18 : 1.1})` }, { transform: 'scale(1)' }], { duration: big ? 240 : 160, easing: 'ease-out' });
	const place = (el, i) => {
		el.style.setProperty('--x', i & 3);
		el.style.setProperty('--y', i >> 2);
	};
	const paint = (t, v) => {
		t.v = v;
		t.face.dataset.v = v < 0 ? 'x' : String(Math.min(v, 16));
		if (v < 0) {
			t.face.innerHTML = `${svg(I_CONFLICT, 24)}<span class="mg__pips">${'<u></u>'.repeat(CONFLICT.need)}</span>`;
			t.face.setAttribute('aria-label', 'کانفلیکت');
			pips(t);
		} else {
			t.face.dataset.n = String(String(parts(v)[0]).length);
			t.face.innerHTML = face(v);
			t.face.setAttribute('aria-label', label(v));
		}
	};
	const pips = (t) => t.face.querySelectorAll('u').forEach((u, k) => u.classList.toggle('is-on', k < CONFLICT.need - g.h));
	const addTile = (i, v, delay = 0) => {
		const el = document.createElement('div');
		el.className = 'mg__t';
		el.innerHTML = '<div class="mg__f" role="img"></div>';
		const t = { el, face: el.firstChild, v: 0 };
		place(el, i);
		paint(t, v);
		layer.appendChild(el);
		tiles.set(i, t);
		anim(t.face, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 150, delay, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'backwards' });
		return t;
	};
	const rebuild = () => {
		clearTimeout(landT);
		landing = null;
		layer.textContent = '';
		tiles = new Map();
		g.c.forEach((v, i) => v && addTile(i, v));
	};
	/** Finish the pending part of the last move now (called on time, or early by the next move / pause). */
	const land = () => {
		clearTimeout(landT);
		const fn = landing;
		landing = null;
		fn && fn();
	};

	const say = (html, tone = '') => {
		msgEl.innerHTML = html;
		msgEl.dataset.tone = tone;
	};
	const sync = () => {
		$('max').innerHTML = chip(g.mx);
		$('goal').innerHTML = chip(Math.max(5, g.mx + 1));
		$('rec').innerHTML = record ? chip(record) : '<span class="mg__none">ندارد</span>';
		const can = run && run.left > 0 && run.hist.length > 0;
		undoBtns.forEach((b) => {
			b.disabled = !can;
			b.innerHTML = `${svg(I_UNDO)}<span>برگشت</span><span class="mg__left">${fa(run ? run.left : UNDOS)}</span>`;
			b.setAttribute('aria-label', `برگشت؛ ${fa(run ? run.left : UNDOS)} بار مانده`);
		});
		// the four cells where a merge counts for the conflict
		const at = g.c.indexOf(-1);
		cellEls.forEach((el, i) => el.classList.toggle('is-near', at >= 0 && near(i, at)));
	};
	const conflictMsg = () => say(g.h > 1 ? 'کانفلیکت! دو مرج در خانه‌های کنارش بزن تا باز شود.' : 'یک مرج دیگر کنار کانفلیکت بزن؛ خودش کپی همان مرج می‌شود.', 'warn');

	/* --- effects (short WAAPI animations, removed when done) --- */
	const spark = (i, v) => {
		if (calm || fx.childElementCount > 30) return;
		const n = v >= KB ? 14 : 8;
		for (let k = 0; k < n; k++) {
			const p = document.createElement('i');
			p.className = 'mg__p';
			p.dataset.v = String(Math.min(v, 16));
			place(p, i);
			fx.appendChild(p);
			const a = (k / n) * Math.PI * 2;
			const d = 26 + (k % 3) * 12;
			const an = anim(p, [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(.2)`, opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.1,.7,.3,1)' });
			if (an) an.onfinish = () => p.remove();
			else p.remove();
		}
	};
	const floatScore = (i, n) => {
		if (calm || fx.childElementCount > 40) return;
		const f = document.createElement('span');
		f.className = 'mg__float';
		f.textContent = `+${fa(n)}`;
		place(f, i);
		fx.appendChild(f);
		const an = anim(f, [{ transform: 'translateY(0)', opacity: 0 }, { transform: 'translateY(-14px)', opacity: 1, offset: 0.25 }, { transform: 'translateY(-34px)', opacity: 0 }], { duration: 700, easing: 'ease-out' });
		if (an) an.onfinish = () => f.remove();
		else f.remove();
	};

	/* --- end of the run --- */
	const finish = () => {
		if (!run || run.over || !api.running) return;
		run.over = true;
		clearTimeout(overT);
		endBox.hidden = true;
		const parted = [`بزرگ‌ترین کاشی ${named(g.mx)} شد؛ ${fa(g.mv)} حرکت`];
		if (g.res) parted.push(`، ${fa(g.res)} کانفلیکت حل‌شده`);
		if (run.chain > 2) parted.push(` و بهترین حرکت با ${fa(run.chain)} مرج`);
		const tip = g.c.includes(-1)
			? 'دفعه بعد کانفلیکت را زودتر باز کن؛ بهتر است آخرین مرج کنارش بزرگ باشد.'
			: run.used < UNDOS && run.left
				? 'دفعه بعد وقتی صفحه شلوغ شد، از «برگشت» هم کمک بگیر.'
				: g.mx < 9
					? 'دفعه بعد بزرگ‌ترین کاشی را در یک گوشه نگه دار و بیشتر به دو جهت بکش.'
					: `هدف بعدی ${named(g.mx + 1)} است؛ کاشی‌ها را از گوشه به ترتیب اندازه بچین.`;
		api.over({ score: g.sc, meta: { tile: label(g.mx), moves: g.mv, conflicts: g.res, summary: `${parted.join('')}. ${tip}` } });
	};
	const checkDead = () => {
		run.dead = !canMove(g.c);
		root.classList.toggle('is-dead', run.dead);
		if (!run.dead) {
			endBox.hidden = true;
			return;
		}
		clearTimeout(overT);
		if (run.left && run.hist.length) {
			overT = setTimeout(() => {
				if (!run || !run.dead || run.over || !api.running) return;
				api.sfx('wrong');
				endBox.hidden = false;
				if (!api.touch) undoBtns[0].focus({ preventScroll: true });
			}, 450);
		} else {
			say('راهی نمانده…', 'warn');
			overT = setTimeout(finish, 1000);
		}
	};

	/* --- one move --- */
	const milestone = (i) => {
		const v = g.mx;
		const extra = v >= KB && run.left < UNDOS;
		if (extra) run.left++;
		if (v > record) {
			record = v;
			try {
				localStorage.setItem(BEST_KEY, String(v));
			} catch (e) {
				/* private mode */
			}
		}
		if (v < 6) return;
		say(`${bdi(v)} ساخته شد! ${extra ? 'یک «برگشت» هدیه گرفتی.' : `هدف بعدی ${bdi(v + 1)}`}`, 'good');
		spark(i, v);
		if (v >= 8) api.sfx('level');
		if (v >= KB) {
			anim(board, [{ boxShadow: '0 0 0 0 rgb(245 165 36 / .8)' }, { boxShadow: '0 0 0 22px rgb(245 165 36 / 0)' }], { duration: 700, easing: 'ease-out' });
		}
	};
	const move = (dir) => {
		if (!g || !run || run.over || !api.running) return;
		land();
		if (run.dead) return;
		const before = copy(g);
		const ev = step(g, dir);
		if (!ev) {
			const ax = dir < 2 ? 'X' : 'Y';
			const s = dir % 2 ? 5 : -5;
			anim(layer, [{ transform: 'none' }, { transform: `translate${ax}(${s}px)` }, { transform: 'none' }], { duration: 130, easing: 'ease-out' });
			return;
		}
		run.hist.push(before);
		if (run.hist.length > UNDOS) run.hist.shift();

		// slide: outer elements get a new target; merged pairs meet and are resolved in land()
		const next = new Map();
		const gone = [];
		const at = before.c.indexOf(-1);
		if (at >= 0) next.set(at, tiles.get(at));
		for (const m of ev.moves) {
			const t = tiles.get(m.from);
			if (m.from !== m.to) place(t.el, m.to);
			if (m.gone) gone.push(t);
			else next.set(m.to, t);
		}
		tiles = next;
		const delay = calm ? 0 : SLIDE_MS - 30;
		addTile(ev.spawn, g.c[ev.spawn], delay);
		if (ev.conflict >= 0) addTile(ev.conflict, -1, delay + 60);

		const grew = g.mx > before.mx;
		const top = ev.merges.reduce((a, b) => (b.v > a.v ? b : a), { v: 0 });
		landing = () => {
			gone.forEach((t) => t.el.remove());
			for (const m of ev.merges) {
				const t = tiles.get(m.to);
				if (!t) continue;
				paint(t, m.v);
				pop(t, m.v >= 8);
			}
			if (ev.hit >= 0) {
				const t = tiles.get(ev.hit);
				if (ev.open) {
					paint(t, ev.open.v);
					pop(t, true);
					spark(ev.hit, ev.open.v);
				} else if (t) {
					pips(t);
					anim(t.face, [{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 180 });
				}
			}
			if (ev.gain >= 8) floatScore(top.to, ev.gain);
		};
		if (calm) land();
		else landT = setTimeout(land, SLIDE_MS);

		// sound: one soft voice per move, higher for bigger merges
		if (ev.open) api.sfx('coin');
		else if (ev.conflict >= 0) api.sfx('wrong');
		else if (top.v) {
			const f = 196 * 2 ** ((Math.min(top.v, 16) * 2) / 12);
			api.sfx([['triangle', f, f * 1.5, 0.1, 0.06]]);
		} else api.sfx([['sine', 190, 150, 0.04, 0.03]]);

		// message line
		if (ev.open) say(`کانفلیکت حل شد و ${bdi(ev.open.v)} شد!`, 'good');
		else if (g.c.includes(-1)) conflictMsg();
		else if (top.v) say(`<bdi dir="ltr" class="mg__log">merge ${label(top.v - 1)} + ${label(top.v - 1)} → ${label(top.v)}</bdi>`);
		else if (g.mv > 3) say('');
		if (grew) milestone(g.c.indexOf(g.mx));
		if (ev.conflict >= 0) conflictMsg();

		if (ev.gain) api.setScore(g.sc);
		run.chain = Math.max(run.chain, ev.merges.length);
		if (ev.merges.length) api.unlock('first');
		if (ev.merges.length >= 4) api.unlock('combo');
		if (g.mx >= 10 && !run.used) api.unlock('noundo');
		if (g.mx >= KB) api.unlock('kb');
		if (g.mx >= KB + 1) api.unlock('mb');
		if (g.sc >= 20000) api.unlock('s20k');
		sync();
		api.save();
		checkDead();
	};
	const undo = () => {
		if (!run || run.over || !api.running || !run.left || !run.hist.length) return;
		clearTimeout(overT);
		g = run.hist.pop();
		run.left--;
		run.used++;
		api.sfx('flip');
		rebuild();
		api.setScore(g.sc);
		if (g.c.includes(-1)) conflictMsg();
		else say(run.left ? `یک حرکت برگشتی؛ ${fa(run.left)} برگشت دیگر داری.` : 'یک حرکت برگشتی؛ این آخرین برگشت بود.');
		checkDead();
		sync();
		api.save();
	};

	/* --- input --- */
	let drag = null;
	L.on(root, 'pointerdown', (e) => {
		if (!api.running || drag || e.button > 0 || e.target.closest('button')) return;
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
	});
	const trySwipe = (e, min) => {
		if (!drag || e.pointerId !== drag.id || drag.done) return;
		const dx = e.clientX - drag.x;
		const dy = e.clientY - drag.y;
		const ax = Math.abs(dx);
		const ay = Math.abs(dy);
		if (Math.max(ax, ay) < min || Math.max(ax, ay) < Math.min(ax, ay) * 1.2) return;
		drag.done = true; // one move per swipe, fired while the finger is still moving
		move(ax > ay ? (dx < 0 ? 0 : 1) : dy < 0 ? 2 : 3);
	};
	L.on(window, 'pointermove', (e) => trySwipe(e, 24));
	L.on(window, 'pointerup', (e) => {
		trySwipe(e, 12);
		if (drag && e.pointerId === drag.id) drag = null;
	});
	L.on(window, 'pointercancel', (e) => drag && e.pointerId === drag.id && (drag = null));
	const DIRS = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3, KeyA: 0, KeyD: 1, KeyW: 2, KeyS: 3 };
	let keyAt = 0;
	L.on(window, 'keydown', (e) => {
		if (!api.running || !run || run.over || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea, select')) return;
		const d = DIRS[e.code] ?? DIRS[e.key];
		if (d !== undefined) {
			e.preventDefault();
			if (e.repeat && performance.now() - keyAt < 130) return;
			keyAt = performance.now();
			move(d);
		} else if ((e.code === 'KeyU' || e.code === 'Backspace') && !e.repeat) {
			e.preventDefault();
			undo();
		}
	});
	undoBtns.forEach((b) => L.on(b, 'click', undo));
	L.on($('finish'), 'click', finish);

	/* --- lifecycle --- */
	const begin = (state, r) => {
		clearTimeout(overT);
		drag = null;
		g = state;
		run = { left: UNDOS, used: 0, hist: [], chain: 0, over: false, dead: false, ...r };
		root.classList.remove('is-dead', 'is-paused', 'is-demo');
		endBox.hidden = true;
		rebuild();
		sync();
	};
	const okState = (x) => x && Array.isArray(x.c) && x.c.length === SIZE && x.c.every((v) => Number.isInteger(v) && v >= -1 && v < 22) && x.c.some(Boolean) && ['h', 'sc', 'mv', 'cw', 'res', 'mx', 'rs'].every((k) => Number.isFinite(x[k]));

	const inst = {
		/** test/debug hook */
		_dbg: {
			rules,
			get g() {
				return g;
			},
			get run() {
				return run;
			},
			set(c, more = {}) {
				begin({ ...g, c: c.slice(), mx: Math.max(...c), h: c.includes(-1) ? CONFLICT.need : 0, ...more }, {});
			},
			move,
			undo,
		},
		serialize: () => (!g || !run || run.over ? null : { g: copy(g), l: run.left, u: run.used, hs: run.hist.map(copy), ch: run.chain }),
		restore(d) {
			if (!d || !okState(d.g)) throw new Error('bad snapshot');
			begin(copy(d.g), { left: Math.min(UNDOS, Math.max(0, d.l | 0)), used: d.u | 0, hist: (d.hs || []).filter(okState).map(copy), chain: d.ch | 0 });
			api.setScore(g.sc);
			if (g.c.includes(-1)) conflictMsg();
			else say('از همان‌جا ادامه بده.');
			checkDead();
		},
		start() {
			begin(newGame((Math.random() * 2 ** 32) | 0));
			api.setScore(0);
			say(api.touch ? 'به هر طرف بکش؛ دو کاشی هم‌اندازه یکی می‌شوند.' : 'با جهت‌نماها یا کشیدن موس؛ دو کاشی هم‌اندازه یکی می‌شوند.');
		},
		pause() {
			clearTimeout(overT);
			drag = null;
			land();
			root.classList.add('is-paused');
		},
		resume() {
			root.classList.remove('is-paused');
			if (run && run.dead && !run.over && endBox.hidden) checkDead();
		},
		destroy() {
			clearTimeout(landT);
			clearTimeout(overT);
			landing = null;
			run = null;
			L.off();
			root.remove();
		},
	};

	// attract board behind the start screen
	g = { ...newGame(7), c: [0, 0, 1, 2, 1, 3, 2, 4, 3, 5, 6, 5, 11, 10, 9, 7], mx: 11 };
	rebuild();
	sync();
	stage.kmprDebug = inst; // QC hook (tools/game-qc)
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
