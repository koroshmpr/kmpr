/**
 * «گل‌چین» — a calm flower-sorting puzzle in a small flower shop.
 * Tap a vase = lift its front stems, tap another = put them there. Four equal stems are tied and leave the shelf.
 *
 *  golchin-rules.js    rules, solver, level n (pure)
 *  golchin-flowers.js  twelve drawn flowers, their names and lines
 *  inc/games-golchin.php  online race (deals the shelves, replays every move)
 *
 * Modes: solo (endless shelves, saved on the device, no clock) and online (three equal shelves, first one done wins).
 * The board is DOM: vases are buttons, stems are placed by transform. State first, pictures follow: input never waits.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { fa, esc, listeners, h } from '../lib/util.js';
import * as G from './golchin-rules.js';
import { FLOWERS, symbols, flowerSvg } from './golchin-flowers.js';

export const achievements = CATALOG.golchin.achievements;

/* ---------- progress on this device ---------- */
const KEY = 'kmpr_golchin_v1';
const P = (() => {
	try {
		return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
	} catch (e) {
		return {};
	}
})();
P.lvl = Math.max(1, P.lvl | 0);
P.book = P.book || [];
const save = () => {
	try {
		localStorage.setItem(KEY, JSON.stringify(P));
	} catch (e) {
		/* private mode */
	}
};

/* ---------- drawings ---------- */
const ico = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
	undo: ico('<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>'),
	vase: ico('<path d="M8 4h8M9 4c0 4-4 5-4 10a7 6 0 0 0 14 0c0-5-4-6-4-10"/><path d="M12 11v6M9 14h6"/>'),
	again: ico('<path d="M20 12a8 8 0 1 1-2.500-5.800"/><path d="M20 3v4.500h-4.500"/>'),
	book: ico('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M12 6.500c2 1.500 2 3.500 0 5-2-1.500-2-3.500 0-5z"/>'),
	close: ico('<path d="M6 6l12 12M18 6 6 18"/>'),
	ok: ico('<path d="m5 12.500 4.500 4.500L19 7.500"/>'),
	lock: ico('<rect x="5" y="11" width="14" height="9" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
};
const use = (k) => `<use href="#gl-${k}" x="-33" y="-33" width="66" height="66"/>`;
// four plain vases of one workshop; box 60×56, the opening is at y = 6
const POTS = [
	['#e9dcc3', '#c9b692', 'M14 6C14 20 6 24 6 38C6 50 16 54 30 54S54 50 54 38C54 24 46 20 46 6Z'],
	['#b9c7b4', '#8fa189', 'M12 6L16 54H44L48 6Z'],
	['#d7a184', '#b27a5d', 'M16 6C17 14 8 18 8 32C8 48 18 54 30 54S52 48 52 32C52 18 43 14 44 6Z'],
	['#a9bccb', '#7f96a8', 'M13 6C10 26 12 46 18 54H42C48 46 50 26 47 6Z'],
];
const pot = (i) => {
	const [a, b, d] = POTS[i % 4];
	return `<svg class="gl-pot" viewBox="0 0 60 56" aria-hidden="true"><path d="${d}" fill="${a}" stroke="#2a1c12" stroke-width="1.8" stroke-linejoin="round"/><path d="M46 14C46 24 53 26 53 37C53 48 46 52 36 53.500C46 46 44 24 40 10Z" fill="${b}" opacity=".55" clip-path="url(#gl-c${i % 4})"/>${i % 4 === 1 ? '<path d="M13 24H47M13 29H47" stroke="#fff8e8" stroke-width="2" opacity=".6" clip-path="url(#gl-c1)"/>' : i % 4 === 3 ? '<path d="M12.500 34q4.500-5 9 0t9 0 9 0 9 0" fill="none" stroke="#fff8e8" stroke-width="2" opacity=".6" clip-path="url(#gl-c3)"/>' : ''}<ellipse cx="30" cy="6.500" rx="17.500" ry="4.200" fill="#2d2119" stroke="#2a1c12" stroke-width="1.6"/></svg>`;
};
const RIBBON = '<svg class="gl-rib" viewBox="0 0 60 56" aria-hidden="true"><path d="M7 30H53V38H7Z" fill="#b3303f" stroke="#3b0c12" stroke-width="1.6"/><path d="M30 34C18 22 10 26 12 33S22 40 30 34ZM30 34C42 22 50 26 48 33S38 40 30 34Z" fill="#d4475a" stroke="#3b0c12" stroke-width="1.6" stroke-linejoin="round"/><path d="M28 36L20 50L26 48L30 38L34 48L40 50L32 36Z" fill="#d4475a" stroke="#3b0c12" stroke-width="1.6" stroke-linejoin="round"/><circle cx="30" cy="34" r="4" fill="#b3303f" stroke="#3b0c12" stroke-width="1.6"/></svg>';
/** Four stems in kraft paper. `head(x, y, s, r)` draws one flower. */
const bouquet = (k, own = false) => {
	const head = (x, y, s, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${own ? FLOWERS[k].svg : use(`f${k}`)}</g>`;
	return `<svg class="gl-bq" viewBox="-36 -42 72 88" aria-hidden="true"><path d="M-31 -10L-12 -24L8 -26L31 -10L3 42H-3Z" fill="#e2c598" stroke="#5a3d1c" stroke-width="1.6" stroke-linejoin="round"/>${head(-13, -13, 0.56, -16)}${head(13, -13, 0.56, 16)}${head(0, -22, 0.56, 0)}${head(0, -4, 0.6, 0)}<path d="M-31 -10C-20 6 -8 8 0 8S20 6 31 -10L4 42H-4Z" fill="#d2ae78" stroke="#5a3d1c" stroke-width="1.6" stroke-linejoin="round"/><path d="M-31 -10C-22 8 -12 14 0 42" fill="none" stroke="#5a3d1c" stroke-width="1.2" opacity=".5"/><path d="M-9.500 22H9.500L8 27H-8Z" fill="#b3303f" stroke="#3b0c12" stroke-width="1.2"/><path d="M0 24C-10 15 -15 20 -12 25S-4 28 0 24ZM0 24C10 15 15 20 12 25S4 28 0 24Z" fill="#d4475a" stroke="#3b0c12" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
};
const names = (s) => [...s].map((ch) => FLOWERS[G.kindOf(ch)].name);
const CARD_PIC = `<svg class="mxm-pic" viewBox="-60 -36 120 72" aria-hidden="true" focusable="false"><path d="M-60 26H60V36H-60Z" fill="#c08a55"/>${[[-30, 0], [0, 6], [30, 3]].map(([x, k], i) => `<g transform="translate(${x} 0)"><path d="M0 8V-8" stroke="#6fa35c" stroke-width="2.500"/><path d="M-9 8H9L7 26H-7Z" fill="${POTS[i][0]}"/><g transform="translate(0 -12) scale(.52)">${FLOWERS[k].svg}</g></g>`).join('')}</svg>`;

const HEX = '0123456789ab';
const DX = [5, -7, 7, -3]; // the stems lean a little, back → front

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('gl-stage');
	const L = listeners();
	const still = api.reducedMotion;
	let dead = false;
	let mode = null; // null | 'solo' | 'online'
	let shelf = null; // { lay, ord, lock, buds, n }
	let S = null; // rules state
	let log = ''; // moves of this shelf, two characters each
	let extra = false; // helper vase taken
	let clean = true; // no undo, no helper on this shelf
	let known = null; // buds seen so far (they stay open after an undo)
	let up = -1; // lifted vase
	let gen = 0; // drops late animations of an older shelf
	let score = 0;
	let busy = 0; // bouquets being tied
	let geo = null;
	let vases = [];
	let stems = [];
	let tips = 0;
	const later = new Set();
	const after = (ms, fn) => {
		const id = setTimeout(() => {
			later.delete(id);
			if (!dead) fn();
		}, still ? Math.min(ms, 60) : ms);
		later.add(id);
	};

	const ui = createMatchUI(stage, api, {
		solo: { title: 'تنها، در مغازه', desc: 'قفسه به قفسه، بدون زمان و بدون باخت.', go: 'باز کردن مغازه', color: '#7b4a24', pic: CARD_PIC, wait: 'تا بیاید تنها گل می‌چینم' },
		online: true,
		summary: () => (mode === 'online' ? '' : `قفسه ${fa(P.lvl)}`),
		resultDelay: 1700,
		resultText: (v) => {
			const s = v.state, me = v.seat, o = 1 - me;
			if (s.forfeit !== null && s.forfeit !== undefined) return null;
			const n = (x) => s.plan.slice(0, s.k[x]).reduce((a, b) => a + b, 0) + s.n[x];
			const rest = s.plan.reduce((a, b) => a + b, 0) - n(s.winner === me ? o : me);
			return s.winner === me ? { title: 'بردی!', text: `هر سه قفسه را جمع کردی؛ حریف ${fa(rest)} دسته‌گل عقب بود.` } : { title: 'این بار نشد', text: `${rest < 4 ? 'فقط ' : ''}${fa(rest)} دسته‌گل دیگر مانده بود.` };
		},
		onStart,
		onRoomState: (v) => mode === 'online' && onRoom(v),
		onMenu: () => reset(),
	});

	/* ---------- DOM ---------- */
	const root = h(`<div class="gl" dir="rtl">${symbols()}<svg width="0" height="0" class="gl-defs" aria-hidden="true">${POTS.map((p, i) => `<clipPath id="gl-c${i}"><path d="${p[2]}"/></clipPath>`).join('')}</svg>
		<header class="gl-top" data-top></header>
		<div class="gl-shop" data-shop><div class="gl-shelves" data-shelves></div><div class="gl-board" data-board></div></div>
		<p class="gl-say" data-say aria-live="polite"></p>
		<div class="gl-count" data-count aria-hidden="true"></div>
		<div class="gl-tools" data-tools></div>
		<div class="gl-over" data-over hidden></div>
	</div>`);
	ui.board.appendChild(root);
	const $ = (q) => root.querySelector(q);
	const [topEl, shop, planks, board, sayEl, countEl, tools, over] = ['top', 'shop', 'shelves', 'board', 'say', 'count', 'tools', 'over'].map((k) => $(`[data-${k}]`));
	const say = (t, tone = '') => {
		sayEl.textContent = t;
		sayEl.dataset.tone = tone;
	};

	const reset = () => {
		gen++;
		later.forEach(clearTimeout);
		later.clear();
		busy = 0;
		mode = null;
		S = null;
		shelf = null;
		up = -1;
		N.view = null;
		board.innerHTML = planks.innerHTML = topEl.innerHTML = countEl.innerHTML = tools.innerHTML = '';
		say('');
		over.hidden = true;
		root.querySelectorAll('.gl-fly').forEach((e) => e.remove());
	};

	/* ---------- a shelf ---------- */
	function load(sh, moves = '', withExtra = false, seen = []) {
		gen++;
		busy = 0;
		shelf = sh;
		extra = withExtra;
		log = '';
		known = new Set(seen);
		clean = !withExtra;
		up = -1;
		over.hidden = true;
		root.querySelectorAll('.gl-fly').forEach((e) => e.remove());
		S = replay(moves);
		build();
		place(false);
		paint();
		if (mode === 'solo') keep();
	}
	/** State after a move text (stops at the first impossible move). */
	function replay(moves) {
		const buds = (shelf.buds || []).filter((x) => !known.has(x));
		const s = G.open({ ...shelf, buds }, extra);
		log = '';
		for (let i = 0; i + 1 < moves.length; i += 2) {
			const a = parseInt(moves[i], 36), b = parseInt(moves[i + 1], 36);
			if (G.why(s, a, b)) break;
			G.apply(s, a, b);
			log += moves[i] + moves[i + 1];
		}
		learn(s);
		return s;
	}
	const learn = (s) => (shelf.buds || []).forEach((x) => !s.hid.has(x) && known.add(x));
	const keep = () => {
		P.cur = { l: P.lvl, mv: log, x: extra ? 1 : 0, k: [...known], c: clean ? 1 : 0 };
		save();
	};

	function build() {
		board.innerHTML = '';
		vases = S.v.map((_, i) => {
			const helper = extra && i === S.v.length - 1;
			const b = h(`<button type="button" class="gl-v" data-v="${i}">${pot(helper ? 1 : (i * 3 + (shelf.n || 0)) % 4)}${shelf.lock && shelf.lock[i] ? RIBBON : ''}</button>`);
			board.appendChild(b);
			return b;
		});
		stems = S.k.map((ch, id) => {
			const e = h(`<span class="gl-s"><i></i><svg viewBox="-33 -33 66 66" aria-hidden="true">${use(S.hid.has(id) ? 'bud' : `f${G.kindOf(ch)}`)}</svg></span>`);
			board.appendChild(e);
			return e;
		});
		geo = null;
	}

	/* Where everything stands. Unit u: a flower head is 40u wide, a vase with four stems is 164u high. */
	function measure() {
		const W = shop.clientWidth, H = shop.clientHeight, n = S.v.length;
		if (!W || !H) return null;
		let best = null;
		for (let cols = 2; cols <= n; cols++) {
			const rows = Math.ceil(n / cols), u = Math.min(W / (cols * 63), H / (rows * 167), 2.2);
			if (!best || u > best.u + 0.01) best = { u, cols, rows };
		}
		const { u, cols, rows } = best;
		const cw = Math.min(W / cols, 63 * u * 1.5), rh = Math.min(H / rows, 184 * u);
		const y0 = (H - rh * rows) / 2;
		const spots = S.v.map((_, i) => {
			const r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, n - r * cols);
			return { x: W / 2 + ((inRow - 1) / 2 - c) * cw, y: y0 + (r + 1) * rh - 9 * u, r, c };
		});
		return { u, cols, rows, cw, rh, y0, spots, W, H };
	}
	function lay() {
		geo = measure();
		if (!geo) return false;
		const { u, cw, rh, y0, rows, spots } = geo;
		board.style.setProperty('--u', `${u}px`);
		planks.innerHTML = Array.from({ length: rows }, (_, r) => `<i style="top:${(y0 + (r + 1) * rh - 11 * u).toFixed(1)}px;height:${(9 * u).toFixed(1)}px"></i>`).join('');
		vases.forEach((b, i) => {
			const w = Math.min(cw, 74 * u), top = Math.max(0, spots[i].y - 160 * u);
			b.style.cssText = `left:${(spots[i].x - w / 2).toFixed(1)}px;top:${top.toFixed(1)}px;width:${w.toFixed(1)}px;height:${(spots[i].y - top).toFixed(1)}px`;
		});
		return true;
	}
	/** Puts every stem where the state says; with `move` the ones that changed place fly there. */
	function place(move) {
		if (!S || (!geo && !lay())) return;
		const { u, spots } = geo;
		const T = (p) => `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) scale(${p[2]})`;
		const seen = new Set();
		S.v.forEach((a, i) => {
			vases[i].classList.toggle('is-gone', !a);
			vases[i].classList.toggle('is-locked', G.locked(S, i));
			if (!a) return;
			const next = G.locked(S, i) ? 0 : G.run(S, i), lifted = up === i ? next : 0;
			a.forEach((id, d) => {
				seen.add(id);
				const e = stems[id], front = a.length - 1 - d;
				const hi = front < lifted, behind = front - Math.max(1, next) + 1; // picked flowers come out to the front, so the one behind them shows
				const y = spots[i].y - (61 + (G.CAP - 1 - d) * 23) * u, p = [spots[i].x + DX[d] * u, y + (hi ? 11 * u : 0), hi ? 1.2 : 1];
				e.classList.toggle('is-next', front < next && !hi);
				e.classList.toggle('is-out', hi);
				e.style.setProperty('--lit', front < next ? 1 : [1, 0.9, 0.8, 0.72][Math.min(3, behind)]);
				e.style.setProperty('--sat', front < next ? 1 : [1, 0.97, 0.93, 0.9][Math.min(3, behind)]);
				const from = e._p;
				e._p = p;
				e.hidden = false;
				e.style.zIndex = (hi ? 20 : 10) + d;
				e.style.transform = T(p);
				// the stem runs from under the head to the middle of the opening
				const dy = spots[i].y - 47 * u - p[1], dx = spots[i].x - p[0];
				e.firstChild.style.height = `${Math.max(0, Math.hypot(dx, dy)).toFixed(1)}px`;
				e.firstChild.style.rotate = `${(-Math.atan2(dx, dy)).toFixed(3)}rad`;
				if (!move || still || !from || (Math.abs(from[0] - p[0]) < 1 && Math.abs(from[1] - p[1]) < 1)) return;
				const far = Math.abs(from[0] - p[0]) > 20 * u || Math.abs(from[1] - p[1]) > 60 * u;
				if (!far) e.animate([{ transform: T(from) }, { transform: T(p) }], { duration: 130, easing: 'ease-out' });
				else {
					const o = move[id] || 0, top = Math.min(from[1], p[1]) - 26 * u;
					e.style.zIndex = 60 + o;
					e.classList.add('is-air');
					e.animate([{ transform: T(from) }, { transform: T([from[0] * 0.55 + p[0] * 0.45, top, 1.12]), offset: 0.5 }, { transform: T(p) }], { duration: 330, delay: o * 55, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'backwards' }).onfinish = () => {
						e.classList.remove('is-air');
						if (e._p === p) e.style.zIndex = (hi ? 20 : 10) + d;
					};
				}
			});
		});
		stems.forEach((e, id) => {
			if (seen.has(id)) return;
			if (!(e._hold > performance.now())) e.hidden = true;
			e._p = null;
		});
	}
	/** Everything that is not a stem: buds, names for screen readers, order, tied bouquets, buttons. */
	function paint() {
		if (!S) return;
		stems.forEach((e, id) => {
			const ref = `#gl-${S.hid.has(id) ? 'bud' : `f${G.kindOf(S.k[id])}`}`, el = e.querySelector('use');
			if (el.getAttribute('href') === ref) return;
			el.setAttribute('href', ref);
			if (ref !== '#gl-bud' && !still) e.lastChild.animate([{ scale: 0.4 }, { scale: 1.2 }, { scale: 1 }], { duration: 380, easing: 'ease-out' });
		});
		vases.forEach((b, i) => {
			const a = S.v[i];
			b.disabled = !a;
			b.classList.toggle('is-up', up === i);
			b.classList.toggle('is-can', up >= 0 && up !== i && !!a && !G.why(S, up, i));
			const t = !a ? 'خالی شد' : G.locked(S, i) ? 'روبان‌دار، هنوز بسته' : a.length ? a.slice().reverse().map((x) => (S.hid.has(x) ? 'غنچه' : FLOWERS[G.kindOf(S.k[x])].name)).join('، ') : 'خالی';
			b.setAttribute('aria-label', `گلدان ${fa(i + 1)}: ${t}`);
			b.setAttribute('aria-pressed', String(up === i));
		});
		paintTop();
		paintCount();
		paintTools();
	}
	const total = () => shelf.lay.replace(/\//g, '').length / G.CAP;
	const ticket = () => {
		if (!S.ord) return '';
		return `<div class="gl-order" role="img" aria-label="سفارش مشتری به ترتیب: ${names(S.ord).join('، ')}"><span>سفارش</span>${[...S.ord].map((ch, i) => `<i class="${i < S.tied.length ? 'is-ok' : i === S.tied.length ? 'is-now' : ''}"><svg viewBox="-33 -33 66 66">${use(`f${G.kindOf(ch)}`)}</svg></i>`).join('')}</div>`;
	};
	function paintTop() {
		let html;
		if (mode === 'online') html = vines();
		else html = `<div class="gl-name"><b>قفسه ${fa(shelf.n)}</b></div>${ticket()}<button type="button" class="gl-ib" data-do="book" aria-label="دفتر گل">${I.book}<span>دفتر گل</span></button>`;
		if (topEl._h !== html) topEl.innerHTML = topEl._h = html;
	}
	function paintCount() {
		const n = total();
		const html = Array.from({ length: n }, (_, i) => `<span data-slot="${i}">${S.tied[i] ? bouquet(G.kindOf(S.tied[i])) : ''}</span>`).join('');
		countEl.style.setProperty('--n', n);
		if (countEl._h !== html) countEl.innerHTML = countEl._h = html;
	}
	function paintTools() {
		const b = (act, label, icon, off) => `<button type="button" class="gl-tool" data-do="${act}" ${off ? 'disabled' : ''}>${icon}<span>${label}</span></button>`;
		const html = b('undo', 'برگشت', I.undo, !log) + (mode === 'solo' ? b('extra', extra ? 'گلدان کمکی آمد' : 'گلدان کمکی', I.vase, extra) : '') + b('restart', 'از اول', I.again, !log);
		if (tools._h !== html) tools.innerHTML = tools._h = html;
	}

	/* ---------- moves ---------- */
	const tick = (n) => api.sfx([['square', n, n, 0.05, 0.028]]);
	const glass = (k) => api.sfx([['sine', 520 + k * 34, 520 + k * 34, 0.22, 0.035]]);
	const chord = (i) => {
		const f = 293.7 * [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25, 2.5, 3, 3.333][i % 10];
		api.sfx([['triangle', f, f, 0.7, 0.07, 0], ['triangle', f * 1.25, f * 1.25, 0.7, 0.06, 0.09], ['triangle', f * 1.5, f * 1.5, 0.9, 0.07, 0.18]]);
	};
	const nudge = (i) => {
		if (!still) vases[i].animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '0' }], { duration: 200 });
		tick(210);
	};
	function tap(i) {
		if (!S || !S.v[i] || N.wait > 0 || !over.hidden || (N.view && N.view.over)) return;
		if (up < 0) {
			if (G.locked(S, i)) {
				say(`این گلدان بعد از ${S.lock[i] - S.tied.length > 1 ? fa(S.lock[i] - S.tied.length) + ' دسته‌گل' : 'یک دسته‌گل'} باز می‌شود.`);
				return nudge(i);
			}
			if (!S.v[i].length) return nudge(i);
			up = i;
			tick(420);
			if (tips === 1 && mode === 'solo' && P.lvl === 1) say('حالا بگذارش کنار همان گل، یا در یک گلدان خالی.');
			tips = Math.max(tips, 2);
			root.classList.remove('is-first');
		} else if (up === i) {
			up = -1;
			tick(360);
		} else {
			const w = G.why(S, up, i);
			if (w === 'kind' || w === 'full') {
				// the usual slip: the player wants this vase now
				if (S.v[i].length && !G.locked(S, i)) up = i;
				tick(420);
			} else if (w) {
				if (w === 'order') {
					say(`اول باید ${names(S.ord[S.tied.length])[0]} آماده شود؛ مشتری همین را خواسته.`, 'warn');
					const o = $('.gl-order');
					if (o && !still) o.animate([{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], { duration: 350 });
				} else if (w === 'lock') say(S.lock[i] - S.tied.length > 1 ? `هنوز ${fa(S.lock[i] - S.tied.length)} دسته‌گل مانده تا روبانش باز شود.` : 'یک دسته‌گل ببند تا روبانش باز شود.');
				nudge(i);
				return;
			} else return void pour(up, i);
		}
		place({});
		paint();
	}
	function pour(a, b) {
		const r = G.apply(S, a, b);
		log += HEX[a] + HEX[b];
		learn(S);
		up = -1;
		if (r.tied) {
			// the four stems land first, then they are tied
			const spot = geo.spots[b], u = geo.u;
			const g = gen;
			const all = r.all.map((id) => stems[id]);
			all.forEach((e, d) => {
				const o = r.ids.indexOf(r.all[d]);
				const p = [spot.x + DX[d] * u, spot.y - (61 + (3 - d) * 23) * u];
				e._hold = performance.now() + 900;
				if (o >= 0 && e._p && !still) e.animate([{ transform: `translate(${e._p[0]}px,${e._p[1]}px) scale(1.1)` }, { transform: `translate(${(e._p[0] + p[0]) / 2}px,${Math.min(e._p[1], p[1]) - 26 * u}px) scale(1.12)`, offset: 0.5 }, { transform: `translate(${p[0]}px,${p[1]}px)` }], { duration: 330, delay: o * 55, fill: 'backwards', easing: 'cubic-bezier(.4,.1,.3,1)' });
				e.style.transform = `translate(${p[0]}px,${p[1]}px)`;
				e.style.zIndex = 60 + d;
			});
			busy++;
			const slot = S.tied.length - 1, kind = G.kindOf(r.tied);
			place({});
			paint();
			vases[b].classList.remove('is-gone');
			const hide = countEl.querySelector(`[data-slot="${slot}"]`);
			hide && hide.classList.add('is-wait');
			after(380 + r.n * 50, () => g === gen && tie(b, all, kind, slot, g));
			meet(kind);
		} else {
			glass(G.kindOf(S.k[r.ids[0]]));
			place(Object.fromEntries(r.ids.map((id, o) => [id, o])));
			paint();
		}
		if (mode === 'solo') {
			keep();
			if (!r.tied) hint();
		} else if (r.tied) push();
	}
	/** Stems gather, paper and ribbon close around them, the bouquet goes to the counter. */
	function tie(i, els, kind, slot, g) {
		chord(slot);
		if (navigator.vibrate && api.touch) navigator.vibrate(12);
		const { u, spots } = geo, s = spots[i];
		const mid = [s.x, s.y - 92 * u];
		els.forEach((e, d) => {
			e._hold = 0;
			if (!still) e.animate([{ transform: e.style.transform }, { transform: `translate(${mid[0] + [-9, 9, 0, 0][d] * u}px,${mid[1] + [-4, -4, -12, 4][d] * u}px) scale(.8)` }], { duration: 170, easing: 'ease-in' }).onfinish = () => (e.hidden = !S || !S.v.some((a) => a && a.includes(stems.indexOf(e))));
			else e.hidden = true;
		});
		vases[i].classList.add('is-gone');
		const slotEl = () => countEl.querySelector(`[data-slot="${slot}"]`);
		const land = () => {
			if (g !== gen) return;
			busy--;
			slotEl()?.classList.remove('is-wait');
			if (mode === 'solo') {
				if (G.done(S) && !busy) finish();
				else hint();
			}
		};
		if (still) return land();
		after(150, () => {
			if (g !== gen) return;
			const R = root.getBoundingClientRect(), B = board.getBoundingClientRect(), t = slotEl()?.getBoundingClientRect();
			const w = 74 * u;
			const f = h(`<span class="gl-fly" style="width:${w}px;left:${B.left - R.left + mid[0] - w / 2}px;top:${B.top - R.top + mid[1] - w * 0.5}px">${bouquet(kind)}${Array.from({ length: 6 }, (_, k) => `<i style="--a:${k * 60 + 20}deg;background:${FLOWERS[kind].c}"></i>`).join('')}</span>`);
			root.appendChild(f);
			const F = f.getBoundingClientRect();
			const to = t && t.width ? `translate(${t.left + t.width / 2 - F.left - F.width / 2}px,${t.top + t.height / 2 - F.top - F.height / 2}px) scale(${Math.min(t.width / F.width, t.height / F.height)})` : 'translateY(40px) scale(.3)';
			f.animate([{ transform: 'scale(.55)', opacity: 0.4 }, { transform: 'scale(1.14)', opacity: 1, offset: 0.22 }, { transform: 'scale(1)', offset: 0.34 }, { transform: 'scale(1)', offset: 0.56 }, { transform: to }], { duration: 950, easing: 'ease-in-out' });
			after(930, () => {
				f.remove();
				land();
			});
		});
	}
	/** First bouquet of a kind → a page in the flower book. */
	function meet(kind) {
		api.unlock('first_bouquet');
		if (mode !== 'solo' || P.book.includes(kind)) return;
		P.book.push(kind);
		news.push(kind);
		save();
		if (P.book.length >= 6) api.unlock('book_half');
		if (P.book.length >= FLOWERS.length) api.unlock('book_full');
	}
	let news = [];
	const undo = () => {
		if (!log || !over.hidden || (N.view && N.view.over)) return;
		gen++;
		busy = 0;
		root.querySelectorAll('.gl-fly').forEach((e) => e.remove());
		up = -1;
		clean = false;
		S = replay(log.slice(0, -2));
		stems.forEach((e) => (e._hold = 0));
		api.sfx('flip');
		place({});
		paint();
		say('');
		if (mode === 'solo') keep();
	};
	const restart = () => {
		if (!log || !over.hidden) return;
		clean = false;
		gen++;
		busy = 0;
		root.querySelectorAll('.gl-fly').forEach((e) => e.remove());
		up = -1;
		S = replay('');
		stems.forEach((e) => (e._hold = 0));
		api.sfx('flip');
		place({});
		paint();
		say('');
		if (mode === 'solo') keep();
	};
	const helper = () => {
		if (extra || mode !== 'solo' || !over.hidden) return;
		const mv = log;
		extra = true;
		gen++;
		busy = 0;
		root.querySelectorAll('.gl-fly').forEach((e) => e.remove());
		S = replay(mv);
		up = -1;
		clean = false;
		build();
		place(false);
		paint();
		if (!still) vases[vases.length - 1].animate([{ scale: 0.4, opacity: 0 }, { scale: 1.1, opacity: 1 }, { scale: 1 }], { duration: 320 });
		glass(4);
		say('یک گلدان خالی اضافه شد.');
		keep();
	};
	/** No way on → say it once, softly. */
	function hint() {
		root.classList.remove('is-stuck');
		if (G.done(S)) return;
		if (!G.moves(S).length) {
			root.classList.add('is-stuck');
			say(extra ? 'راه بسته شد؛ چند قدم برگرد و از یک گلدان دیگر شروع کن.' : 'راه بسته شد؛ یک قدم برگرد یا گلدان کمکی بگیر.', 'warn');
		} else if (sayEl.dataset.tone === 'warn') say('');
	}

	/* ---------- solo ---------- */
	const tipFor = (sh) => {
		if (sh.n === 1) return 'روی یک گلدان بزن: همیشه گل جلویی، پایین‌ترین گل، بیرون می‌آید.';
		if (sh.n === 2) return 'نوبت گل‌ها از جلو به عقب است: اول پایینی، آخر از همه بالایی.';
		if (sh.ord && sh.buds.length) return 'هم سفارش داریم، هم غنچه؛ حواست به هر دو باشد.';
		if (sh.ord) return `مشتری اول ${names(sh.ord[0])[0]} می‌خواهد، بعد ${names(sh.ord[1])[0]}${sh.ord[2] ? ` و بعد ${names(sh.ord[2])[0]}` : ''}.`;
		if (sh.buds.length) return 'غنچه وقتی باز می‌شود که به جلوی گلدان برسد.';
		if (Object.keys(sh.lock).length) return Object.values(sh.lock)[0] > 1 ? 'روبان این گلدان بعد از دو دسته‌گل باز می‌شود.' : 'روبان این گلدان با اولین دسته‌گل باز می‌شود.';
		return '';
	};
	function openLevel() {
		tips = 1;
		news = [];
		const sh = G.level(P.lvl), c = P.cur && P.cur.l === P.lvl ? P.cur : null;
		load(sh, c ? c.mv : '', !!(c && c.x), c ? c.k : []);
		clean = c ? !!c.c : true;
		say(tipFor(sh));
		root.classList.remove('is-stuck');
		root.classList.toggle('is-first', P.lvl <= 2 && !c); // the front flowers wave until the first touch
		if (G.done(S)) finish(); // closed exactly between the last bouquet and the card
		if (!still && !c) board.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0' }], { duration: 300, easing: 'ease-out' });
	}
	function finish() {
		const n = P.lvl, sh = shelf;
		score += total() * 10 + 30 + (clean ? 20 : 0) + (sh.ord ? 10 : 0);
		api.setScore(score);
		if (sh.ord) {
			P.ord = (P.ord | 0) + 1;
			if (P.ord >= 3) api.unlock('order');
		}
		if (clean && n >= 8) api.unlock('one_breath');
		if (n >= 20) api.unlock('shelf20');
		P.lvl = n + 1;
		P.cur = null;
		save();
		api.save && api.save();
		api.sfx('level');
		const f = news.length ? FLOWERS[news[news.length - 1]] : null;
		const line = sh.ord ? 'مشتری با سفارشش راضی رفت.' : clean ? 'بی‌برگشت و بی‌کمک، از اول تا آخر.' : 'همه گل‌ها سر جای خودشان رفتند.';
		over.innerHTML = `<div class="gl-card" role="dialog" aria-label="پایان قفسه ${fa(n)}">
			<h2 tabindex="-1">قفسه ${fa(n)} جمع شد</h2>
			<div class="gl-card__row" style="--n:${S.tied.length > 5 ? Math.ceil(S.tied.length / 2) : S.tied.length}">${S.tied.map((ch) => bouquet(G.kindOf(ch))).join('')}</div>
			${f ? `<div class="gl-new">${flowerSvg(FLOWERS.indexOf(f), 84)}<p><small>${news.length > 1 ? `${fa(news.length)} گل تازه در دفتر؛ یکی‌شان` : 'گل تازه در دفتر'}</small><b>${f.name}</b><span>${f.say}</span></p></div>` : `<p class="gl-card__line">${line}</p>`}
			<div class="gl-card__acts"><button type="button" class="gl-btn is-main" data-do="next">قفسه بعد</button><button type="button" class="gl-btn" data-do="book">دفتر گل</button><button type="button" class="gl-btn" data-do="shut">تعطیل کردن مغازه</button></div>
		</div>`;
		over.hidden = false;
		if (!api.touch) over.querySelector('[data-do="next"]').focus({ preventScroll: true });
		setTimeout(() => !dead && G.level(P.lvl), 350); // deal the next one while the card is read
	}

	/* ---------- the flower book ---------- */
	let backTo = '';
	function openBook() {
		if (over.querySelector('.gl-book') && !over.hidden) return;
		backTo = over.hidden ? '' : over.innerHTML;
		const has = (i) => P.book.includes(i);
		over.innerHTML = `<div class="gl-book" role="dialog" aria-label="دفتر گل">
			<header><h2 tabindex="-1">دفتر گل</h2><p>${P.book.length >= FLOWERS.length ? 'هر دوازده گل این‌جاست.' : 'از هر گلی یک دسته ببندی، صفحه‌اش باز می‌شود.'}</p><button type="button" class="gl-ib" data-do="shutbook" aria-label="بستن دفتر">${I.close}</button></header>
			<ul>${FLOWERS.map((f, i) => (has(i) ? `<li>${flowerSvg(i, 92)}<b>${f.name}</b><p>${f.say}</p></li>` : `<li class="is-off">${flowerSvg(i, 92)}<b>هنوز نیامده</b></li>`)).join('')}</ul>
		</div>`;
		over.hidden = false;
		over.querySelector('h2').focus({ preventScroll: true });
		api.sfx('flip');
	}
	const closeBook = () => {
		over.innerHTML = backTo;
		over.hidden = !backTo;
		api.sfx('flip');
	};

	/* ---------- online: a race over three shelves ---------- */
	const N = { view: null, m: 0, k: -1, wait: 0, off: -Infinity, sending: false, dirty: false, who: ['', ''] };
	const vines = () => {
		const v = N.view;
		if (!v) return '';
		const me = v.seat, plan = v.plan;
		const row = (x, k, n) => `<div class="gl-vine${x === me ? ' is-me' : ''}"><span class="gl-vine__a">${x === me ? playerAvatar('me', 26) : N.av || ''}</span><b><bdi>${esc(x === me ? 'تو' : N.who[x] || 'حریف')}</bdi></b><span class="gl-vine__t" role="img" aria-label="قفسه ${fa(Math.min(3, k + 1))}، ${fa(n)} دسته‌گل">${plan.map((c, s) => `<i style="--c:${c}">${Array.from({ length: c }, (_, j) => `<u class="${s < k || (s === k && j < n) ? 'is-on' : ''}"></u>`).join('')}</i>`).join('')}</span></div>`;
		return `<div class="gl-race">${row(me, Math.max(v.k[me], N.k), N.k > v.k[me] ? 0 : S ? S.tied.length : 0)}${row(1 - me, v.k[1 - me], v.n[1 - me])}</div>${S ? ticket() : ''}`;
	};
	const nowS = () => Date.now() + N.off;
	function onRoom(room) {
		const st = room.state;
		if (!st || !st.plan) return;
		N.off = Math.max(N.off, st.now - Date.now());
		const o = room.players.find((p) => p.seat !== room.seat);
		N.who[1 - room.seat] = o ? o.nick : 'حریف';
		N.av = o ? playerAvatar(o, 26) : '';
		N.view = { ...st, seat: room.seat };
		if (st.m !== N.m) {
			N.m = st.m;
			N.k = -1;
			N.dirty = false;
		}
		if (st.over) {
			if (S) paintTop();
			up = -1;
			say('');
			return;
		}
		const k = st.k[room.seat];
		if (k !== N.k && st.shelf) {
			// the last bouquet of the old shelf may still be on its way to the counter
			const go = () => {
				if (!N.view || N.view.m !== N.m || N.k === k) return;
				N.k = k;
				load({ ...N.view.shelf, lock: {}, buds: [], n: k + 1 }, N.view.mv || '');
				say(k === 1 ? tipFor({ ...N.view.shelf, buds: [], lock: {} }) : k === 2 ? 'قفسه آخر!' : '');
				if (!still) board.animate([{ opacity: 0, translate: '-30px 0' }, { opacity: 1, translate: '0' }], { duration: 260, easing: 'ease-out' });
				count();
			};
			if (busy && N.k >= 0) after(900, go);
			else go();
			return;
		}
		if (S) paintTop();
	}
	/** 3-2-1 before the race; the clock of the server decides. */
	function count() {
		const v = N.view;
		if (mode !== 'online' || !v) return;
		const left = v.at - nowS();
		N.wait = left > 0 ? 1 : 0;
		let c = root.querySelector('.gl-321');
		if (left <= 0) {
			if (c) {
				c.remove();
				api.sfx('coin');
			}
			return;
		}
		if (!c) {
			c = h('<div class="gl-321"><p>سه قفسه، برای هر دو یکسان</p><b></b><p>هر کس زودتر جمع کند، برده.</p></div>');
			root.appendChild(c);
		}
		const n = fa(Math.min(3, Math.ceil(left / 1000)));
		const b = c.querySelector('b');
		if (b.textContent !== n) {
			b.textContent = n;
			tick(420);
		}
		later.add(setTimeout(() => !dead && count(), 120));
	}
	/** Sends all moves of this shelf after every bouquet; repeats until the server has them. */
	async function push() {
		N.dirty = true;
		if (N.sending) return;
		N.sending = true;
		const m = N.m;
		for (let t = 0; t < 40 && N.dirty && mode === 'online' && N.m === m && !dead; t++) {
			const room = ui.room;
			if (!room) break;
			const k = N.k, s = log;
			N.dirty = false;
			let r = null;
			try {
				r = await room.move({ a: 'mv', k, s });
			} catch (e) {
				room.fails++;
			}
			if (r && r.ok) continue;
			if (r && r.code === 'bad') {
				// cannot happen with equal rules; take the server's word
				N.k = -1;
				room.poll(true);
				break;
			}
			if (r && ['over', 'stale', 'status', 'auth', 'no_room'].includes(r.code)) break;
			N.dirty = true;
			await new Promise((ok) => setTimeout(ok, r && r.code === 'busy' ? 160 : 500 + Math.min(2500, t * 300)));
		}
		N.sending = false;
	}

	/* ---------- modes ---------- */
	function onStart(m) {
		reset();
		mode = m.type;
		root.dataset.mode = mode;
		if (mode === 'online') {
			N.m = 0;
			N.k = -1;
			N.off = -Infinity;
			return onRoom(m.view);
		}
		score = 0;
		api.setScore(0);
		return openLevel();
	}

	/* ---------- input ---------- */
	L.on(root, 'click', (e) => {
		const v = e.target.closest('[data-v]');
		if (v) return tap(Number(v.dataset.v));
		const b = e.target.closest('[data-do]');
		if (!b) return undefined;
		const act = b.dataset.do;
		if (act === 'undo') undo();
		else if (act === 'restart') restart();
		else if (act === 'extra') helper();
		else if (act === 'book') openBook();
		else if (act === 'shutbook') closeBook();
		else if (act === 'next') {
			api.sfx('click');
			openLevel();
		} else if (act === 'shut') {
			const n = P.lvl - 1;
			over.hidden = true;
			api.over({ score, meta: { summary: `امروز تا قفسه ${fa(n)} رسیدی. قفسه ${fa(n + 1)} منتظرت می‌ماند.`, result: 'win' } });
		}
		return undefined;
	});
	L.on(window, 'keydown', (e) => {
		if (!mode || !S || !api.running || ui.layerOpen || e.target.closest?.('input, textarea')) return;
		if (e.key === 'Escape' && over.querySelector('.gl-book') && !over.hidden) {
			e.preventDefault();
			e.stopImmediatePropagation();
			return closeBook();
		}
		if (!over.hidden) return;
		if (e.code === 'KeyU') return undo();
		if (e.key === 'Escape' && up >= 0) {
			e.preventDefault();
			e.stopImmediatePropagation();
			return tap(up);
		}
		const dir = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
		if (!dir || !geo) return;
		e.preventDefault();
		const live = S.v.map((a, i) => (a ? i : -1)).filter((i) => i >= 0);
		const cur = vases.indexOf(document.activeElement);
		if (cur < 0) return vases[live[0]]?.focus({ preventScroll: true });
		const c = geo.spots[cur];
		const next = live
			.filter((i) => i !== cur)
			.map((i) => ({ i, x: (c.x - geo.spots[i].x) * dir[0], y: (geo.spots[i].y - c.y) * dir[1], s: geo.spots[i] }))
			.filter((q) => (dir[0] ? q.x > 1 && Math.abs(q.s.y - c.y) < 1 : q.y > 1))
			.sort((p, q) => (dir[0] ? p.x - q.x : p.y * 10 + Math.abs(p.s.x - c.x) - q.y * 10 - Math.abs(q.s.x - c.x)))[0];
		if (next) vases[next.i].focus({ preventScroll: true });
	}, true);
	const ro = new ResizeObserver(() => {
		if (!S) return;
		geo = null;
		place(false);
	});
	ro.observe(shop);

	const inst = {
		noAutoPause: true,
		start: (opts) => ui.start(opts),
		pause() {},
		resume() {},
		serialize: () => (mode === 'solo' ? { score } : null),
		restore(d) {
			if (mode !== 'solo') return;
			score = Math.max(0, d.score | 0);
			api.setScore(score);
		},
		destroy() {
			dead = true;
			later.forEach(clearTimeout);
			ro.disconnect();
			L.off();
			ui.destroy();
			root.remove();
			stage.classList.remove('gl-stage');
		},
		/** Read-only view for tests. */
		get dbg() {
			return { mode, lvl: P.lvl, log, extra, busy, up, tied: S ? S.tied.join('') : '', v: S && S.v.map((a) => a && a.map((x) => S.k[x]).join('')), hid: S ? S.hid.size : 0, done: !!S && G.done(S), k: N.k, wait: N.wait, over: !over.hidden, plan: () => S && G.solve(S, 60000), score };
		},
	};
	stage.kmprDebug = inst;
	return inst;
}
