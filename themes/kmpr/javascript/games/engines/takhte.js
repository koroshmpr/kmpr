/**
 * «تخته‌نرد» — Persian backgammon (public domain rules; takhte-rules.js): vs AI (3 levels), two players on one device, or online
 * (inc/games-takhte.php throws the dice and checks every turn; side 0 of the board on screen is always me, see «online»).
 * A win is one point, a mars (loser bore nothing off) is two; a match is 1, 3 or 5 points. No doubling cube.
 * The AI is a tiny neural network trained by self-play (weights at the end of the file); it rates every legal
 * play, and the hard level also averages over the opponent's best answers to all 21 rolls.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { reactions } from '../lib/reactions.js';
import { esc, fa, clamp, listeners } from '../lib/util.js';
import { startBoard, pipCount, isHit, applyMove, allPlays, nextMoves, outcome } from './takhte-rules.js';

export const achievements = CATALOG.takhte.achievements;

/* ---------- AI: 196 inputs → 24 hidden → P(win), P(win mars), P(lose mars), seen by the side that just moved ---------- */
const NI = 196;
const NH = 24;
let net = null;
const loadNet = () => {
	const raw = atob(WEIGHTS);
	const q = (i) => (raw.charCodeAt(i) << 24) >> 24;
	const W = new Float32Array(NI * NH);
	for (let j = 0; j < NH; j++) for (let i = 0; i < NI; i++) W[i * NH + j] = q(j * NI + i) * SCALE[j]; // stored per hidden unit, read per input
	const V = Float32Array.from({ length: NH * 3 }, (_, i) => q(NI * NH + i) * SCALE[NH]);
	net = { W, V, h: new Float32Array(NH) };
};
/** Expected points for side `s`, who has just moved (the opponent rolls next). */
export const equity = (b, s) => {
	const r = outcome(b, s);
	if (r) return r;
	if (!net) loadNet();
	const { W, V, h } = net;
	for (let j = 0; j < NH; j++) h[j] = BIAS[j];
	const add = (i, v) => {
		for (let j = 0, k = i * NH; j < NH; j++) h[j] += W[k + j] * v;
	};
	for (let k = 0; k < 2; k++) {
		const o = (k ? 1 - s : s) * 26;
		const f = k * 98;
		for (let i = 1; i < 25; i++) {
			const c = b[o + i];
			if (!c) continue;
			const q = f + (i - 1) * 4;
			if (c === 1) add(q, 1);
			else {
				add(q + 1, 1);
				if (c > 2) add(q + 2, 1);
				if (c > 3) add(q + 3, (c - 3) / 2);
			}
		}
		if (b[o + 25]) add(f + 96, b[o + 25] / 2);
		if (b[o]) add(f + 97, b[o] / 15);
	}
	for (let j = 0; j < NH; j++) h[j] = 1 / (1 + Math.exp(-h[j]));
	const out = (n) => {
		let a = BIAS[NH + n];
		for (let j = 0; j < NH; j++) a += V[n * NH + j] * h[j];
		return 1 / (1 + Math.exp(-a));
	};
	return 2 * out(0) - 1 + out(1) - out(2);
};
/** Expected points after the opponent's best answer, averaged over all rolls. */
const lookAhead = (b, s) => {
	let sum = 0;
	for (let i = 1; i < 7; i++)
		for (let j = 1; j <= i; j++) {
			let best = -9;
			for (const p of allPlays(b, 1 - s, i === j ? [i, i, i, i] : [i, j])) best = Math.max(best, equity(p.b, 1 - s));
			sum -= best * (i === j ? 1 : 2);
		}
	return sum / 36;
};
const NOISE = { easy: 0.65, medium: 0.28, hard: 0 };
export const aiPlay = (b, s, dice, level) => {
	const plays = allPlays(b, s, dice);
	if (plays.length < 2) return plays[0].m;
	plays.forEach((p) => (p.e = equity(p.b, s) + (Math.random() + Math.random() - 1) * NOISE[level]));
	plays.sort((x, y) => y.e - x.e);
	if (level !== 'hard' || plays[0].e >= 1.98) return plays[0].m;
	const top = plays.slice(0, 5).filter((p) => p.e > plays[0].e - 0.12);
	if (top.length < 2) return top[0].m;
	const t0 = Date.now();
	const seen = [];
	for (const p of top) {
		if (seen.length && Date.now() - t0 > 140) break; // slow phone: settle for the candidates rated so far
		p.e = lookAhead(p.b, s);
		seen.push(p);
	}
	return seen.sort((x, y) => y.e - x.e)[0].m;
};

/* ---------- small drawing helpers ---------- */
const SIDE = ['سفید', 'مشکی'];
const LEVEL = { easy: ['آسان', 500], medium: ['متوسط', 1200], hard: ['حرفه‌ای', 2200] };
const PIPS = [[], [4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const dieFace = (v) => `<svg viewBox="0 0 30 30" aria-hidden="true">${PIPS[v].map((i) => `<circle cx="${7 + (i % 3) * 8}" cy="${7 + Math.floor(i / 3) * 8}" r="${v === 1 ? 3.6 : 2.7}"/>`).join('')}</svg>`;
const icon = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
	undo: icon('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
	auto: icon('<rect x="4" y="4" width="13" height="13" rx="3"/><path d="M8.5 8.5h.01M12.5 12.5h.01"/><path d="M21 11v6a4 4 0 0 1-4 4h-6"/>'),
};
const AUTO_KEY = 'kmpr_takhte_auto';
const SND = {
	roll: [0, 0.07, 0.15, 0.22, 0.3].map((t, i) => ['noise', 0, 0, 0.045, 0.09 - i * 0.012, t]),
	put: [['sine', 340, 150, 0.07, 0.16], ['noise', 0, 0, 0.025, 0.05]],
	hit: [['sine', 200, 60, 0.2, 0.2], ['noise', 0, 0, 0.09, 0.12], ['triangle', 620, 300, 0.16, 0.05, 0.05]],
	off: [['sine', 520, 780, 0.09, 0.1], ['sine', 780, 1040, 0.1, 0.07, 0.07]],
	turn: [['sine', 660, 660, 0.08, 0.05]],
};

/**
 * Board geometry. `u` runs along the 12 points, `v` across the board; in portrait the board stands up
 * (x = v, y = u) so points stay finger-sized on phones. Side 0 always bears off at the high-v end of the tray.
 */
const geometry = (W, H) => {
	const port = W < H * 1.04;
	const long = port ? H : W;
	const short = port ? W : H;
	const f = clamp(Math.round(short * 0.03), 8, 18);
	const c = Math.min((long - f * 3) / 14.6, (short - f * 2) / 7);
	const S = Math.min(short - f * 2, c * 12);
	const bar = c * 1.25;
	const tray = c * 1.35;
	const g = { port, f, c, S, bar, tray, d: Math.min(c * 0.95, S * 0.097), long: c * 12 + bar + tray + f * 3, short: S + f * 2 };
	g.barU = f + c * 6;
	g.trayU = g.barU + bar + c * 6 + f;
	/** left edge (u) of an absolute point 1..24 (numbered from side 0) */
	g.pointU = (p) => {
		const col = p < 13 ? 12 - p : p - 13;
		return f + col * c + (col > 5 ? bar : 0);
	};
	g.xy = (u, v) => (port ? [v, u] : [u, v]);
	g.ds = Math.min(bar * 0.8, S * 0.115);
	return g;
};

const boardSvg = (g) => {
	const { f, c, S, bar, tray } = g;
	const n = (x) => x.toFixed(1);
	const rect = (u, v, w, h, a) => {
		const [x, y] = g.xy(u, v);
		const [rw, rh] = g.xy(w, h);
		return `<rect x="${n(x)}" y="${n(y)}" width="${n(rw)}" height="${n(rh)}" ${a}/>`;
	};
	const P = (u, v) => g.xy(u, v).map(n).join(' ');
	const [w, h] = g.xy(g.long, g.short);
	const k = f * 0.72;
	let s = `<svg width="${n(w)}" height="${n(h)}" viewBox="0 0 ${n(w)} ${n(h)}" aria-hidden="true"><defs>
		<linearGradient id="tk-f" x2="1" y2="1"><stop stop-color="#7a4d2c"/><stop offset="1" stop-color="#5c371f"/></linearGradient>
		<linearGradient id="tk-w" x2="1" y2="1"><stop stop-color="#4a2c1b"/><stop offset=".5" stop-color="#3a2114"/><stop offset="1" stop-color="#2c180e"/></linearGradient>
	</defs>
	<rect width="100%" height="100%" rx="${f}" fill="url(#tk-w)"/>
	<rect x="${n(f * 0.14)}" y="${n(f * 0.14)}" width="${n(w - f * 0.28)}" height="${n(h - f * 0.28)}" rx="${n(f * 0.8)}" fill="none" stroke="#8a5a34" stroke-width="1"/>`;
	for (const u of [f, g.barU + bar]) {
		// khatam-like inlay strip around each half: cream line with alternating teal and red pieces
		const strip = (col, w, dash, off) => (s += rect(u - k / 4, f - k / 4, c * 6 + k / 2, S + k / 2, `fill="none" stroke="${col}" stroke-width="${n(w)}" stroke-dasharray="${dash}" stroke-dashoffset="${n(off)}"`));
		strip('#1e0f08', k * 0.5 + 2, '', 0);
		strip('#d9b276', k * 0.5, '', 0);
		strip('#1f6d69', k * 0.3, `${n(k * 0.5)} ${n(k * 1.5)}`, 0);
		strip('#9c3524', k * 0.3, `${n(k * 0.5)} ${n(k * 1.5)}`, k);
		s += rect(u, f, c * 6, S, 'fill="url(#tk-f)"');
		// wood grain
		for (let i = 1; i < 8; i++) {
			const v = f + (S * i) / 8 + ((i * 37) % 11) - 5;
			s += `<path d="M${P(u, v)}C${P(u + c * 2, v + ((i * 5) % 9) - 4)} ${P(u + c * 4, v - ((i * 7) % 11) + 5)} ${P(u + c * 6, v)}" fill="none" stroke="#2c180e" stroke-opacity=".16"/>`;
		}
		// eight-pointed inlay in the middle of each half
		const [mx, my] = g.xy(u + c * 3, f + S / 2);
		const r = Math.min(S * 0.045, c * 0.5);
		const sq = `x="${n(mx - r)}" y="${n(my - r)}" width="${n(r * 2)}" height="${n(r * 2)}"`;
		s += `<g opacity=".75"><rect ${sq} fill="#d9b276"/><rect ${sq} fill="#d9b276" transform="rotate(45 ${n(mx)} ${n(my)})"/><circle cx="${n(mx)}" cy="${n(my)}" r="${n(r * 0.78)}" fill="#1f6d69"/><circle cx="${n(mx)}" cy="${n(my)}" r="${n(r * 0.34)}" fill="#d9b276"/></g>`;
	}
	for (let p = 1; p < 25; p++) {
		const u = g.pointU(p);
		const base = p < 13 ? f + S : f;
		const tip = p < 13 ? f + S * 0.57 : f + S * 0.43;
		s += `<path d="M${P(u + c * 0.05, base)}L${P(u + c / 2, tip)} ${P(u + c * 0.95, base)}Z" fill="${p % 2 ? '#dfbb82' : '#96402a'}" stroke="#2c180e" stroke-opacity=".45"/>`;
	}
	// bar hinge line + tray wells
	s += rect(g.barU + bar / 2 - 0.5, f, 1, S, 'fill="#1e0f08" opacity=".6"');
	for (const v of [f, f + S / 2 + 3]) s += rect(g.trayU, v, tray, S / 2 - 3, `rx="6" fill="#1f110a" stroke="#8a5a34" stroke-opacity=".6"`);
	return s + '</svg>';
};

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('tk-stage');
	const L = listeners();
	const quick = api.reducedMotion;
	let mode = null;
	let st = null;
	let g = null;
	let dead = false;

	/* ---------- timers that really stop while paused / hidden ---------- */
	let timers = [];
	let paused = false;
	let held = document.hidden;
	const arm = (t) => {
		t.at = Date.now();
		t.id = setTimeout(() => {
			if (ui.layerOpen) {
				t.left = 250; // the menu is open over a running game: wait
				return arm(t);
			}
			timers = timers.filter((x) => x !== t);
			t.fn();
		}, t.left);
	};
	const later = (fn, ms) => {
		const t = { fn, left: ms };
		timers.push(t);
		held || arm(t);
	};
	const clearTimers = () => {
		timers.forEach((t) => clearTimeout(t.id));
		timers = [];
	};
	let clockAt = Date.now();
	const tick = () => {
		if (st && !held) st.ms += Date.now() - clockAt;
		clockAt = Date.now();
	};
	const syncHold = () => {
		const now = paused || document.hidden;
		if (now === held) return;
		tick();
		held = now;
		timers.forEach((t) => {
			if (held) {
				clearTimeout(t.id);
				t.left = Math.max(0, t.left - (Date.now() - t.at));
			} else arm(t);
		});
	};
	L.on(document, 'visibilitychange', syncHold);

	const ui = createMatchUI(stage, api, {
		ai: [
			{ id: 'easy', label: 'آسان', hint: 'زیاد اشتباه می‌کند؛ برای یاد گرفتن خوب است' },
			{ id: 'medium', label: 'متوسط', hint: 'خوب بازی می‌کند، ولی گاهی مهره تک جا می‌گذارد' },
			{ id: 'hard', label: 'حرفه‌ای', hint: 'همه تاس‌های بعدی تو را حساب می‌کند' },
		],
		local: true,
		face: 'sides',
		faceActs: [['[data-tk-undo]'], ['[data-tk-main]'], ['[data-tk-auto]', true]],
		online: true,
		clock: 50,
		options: [{ key: 'target', label: 'مسابقه تا', choices: [[1, 'یک برد'], [3, '۳ امتیاز'], [5, '۵ امتیاز']], value: 1, online: true }],
		seatLabel: (seat) => `با مهره ${SIDE[seat]}`,
		onlineBar: (ps, v) => ({ list: [v.seat, 1 - v.seat].map((k, s) => ({ ...ps[k], sub: subLine(s) })), active: st && st.turn >= 0 && st.phase !== 'over' ? (st.turn ? 1 - v.seat : v.seat) : null, score: st && st.target > 1 ? st.score : null }),
		onReact: (re, now, seat) => rx.on(re, now, seat),
		onRoomState: (v) => netState(v),
		resultCap: 12000, // the last checkers leave the board first
		onRoundResolved: () => new Promise((ok) => (net && net.busy ? net.wait.push(ok) : ok())),
		resultText: (v) => netResult(v),
		summary: () => (st && st.target > 1 ? `نتیجه: ${who(0)} ${fa(st.score[0])}، ${who(1)} ${fa(st.score[1])}` : ''),
		onStart: (m) => {
			mode = m;
			if (isNet()) return netReset(m.view); // onRoomState follows at once
			net = null;
			setTone(false);
			newMatch();
		},
		onMenu: () => {
			clearTimers();
			mode = null;
			st = null;
			dropNet();
			setTone(false);
			idle();
		},
	});

	/* ---------- DOM ---------- */
	ui.board.innerHTML = `<div class="tk" data-tk dir="ltr" tabindex="0" role="application" aria-label="تخته نرد: با کلیدهای جهت‌دار و فاصله بازی کن">
		<div data-tk-bg></div><div class="tk-marks" data-marks></div><div data-tray></div><div data-men></div><div class="tk-marks tk-marks--top" data-ring></div><div data-dice></div><div data-fx></div>
	</div>`;
	const foot = ui.root.querySelector('.mx-foot');
	foot.insertAdjacentHTML(
		'beforeend',
		`<div class="tk-act" data-act-row>
			<button type="button" class="tk-btn" data-tk-undo disabled>${ICON.undo}<span>برگرد</span></button>
			<button type="button" class="tk-btn tk-btn--main" data-tk-main disabled>تاس بریز</button>
			<button type="button" class="tk-btn" data-tk-auto aria-pressed="false">${ICON.auto}<span>تاس خودکار</span></button>
		</div>`
	);
	const q = (s) => ui.root.querySelector(s);
	const el = { tk: q('[data-tk]'), bg: q('[data-tk-bg]'), marks: q('[data-marks]'), ring: q('[data-ring]'), tray: q('[data-tray]'), men: q('[data-men]'), dice: q('[data-dice]'), fx: q('[data-fx]'), undo: q('[data-tk-undo]'), main: q('[data-tk-main]'), auto: q('[data-tk-auto]') };
	let auto = false;
	try {
		auto = localStorage.getItem(AUTO_KEY) === '1';
	} catch (e) {
		/* ignore */
	}
	el.auto.setAttribute('aria-pressed', String(auto));

	const rx = reactions({ api, stage, side: (own) => faceSpot(own), room: () => (isNet() ? ui.room : null) });
	foot.querySelector('[data-mx="menu"]').before(rx.button);
	foot.append(rx.tray);
	/** The bar is drawn again and again: a reaction stands on its own spot above the picture. */
	const faceSpot = (own) => {
		const i = own ? 0 : 1;
		const at = ui.root.querySelectorAll('.mx-pl > span:first-child')[i];
		if (!at) return null;
		const spot = ui.root.querySelector(`[data-tk-say="${i}"]`) || ui.root.appendChild(Object.assign(document.createElement('div'), { className: 'tk-say' }));
		spot.dataset.tkSay = i;
		const r = at.getBoundingClientRect();
		const o = ui.root.getBoundingClientRect();
		spot.style.cssText = `left:${r.left - o.left}px;top:${r.top - o.top}px;width:${r.width}px;height:${r.height}px`;
		return spot;
	};

	const men = [0, 1].map((s) =>
		Array.from({ length: 15 }, () => {
			const m = document.createElement('div');
			m.className = `tk-man tk-man--${s}`;
			m.innerHTML = '<b></b>';
			el.men.appendChild(m);
			return m;
		})
	);
	/** Online the second seat plays the dark checkers, still from the bottom of its own screen. */
	let swap = false;
	const tone = (s) => (swap ? 1 - s : s);
	const setTone = (on) => {
		swap = on;
		men.forEach((list, s) => list.forEach((m) => {
			m.classList.toggle('tk-man--0', tone(s) === 0);
			m.classList.toggle('tk-man--1', tone(s) === 1);
		}));
	};
	/** stk[side][loc] = the checker elements standing there (bottom → top) */
	let stk = null;
	const deal = (b) => {
		stk = [0, 1].map((s) => {
			const pool = men[s].slice();
			return Array.from({ length: 26 }, (_, i) => pool.splice(0, b[s * 26 + i]));
		});
	};

	/* ---------- positions ---------- */
	const absP = (s, loc) => (s ? 25 - loc : loc);
	/** centre (u, v) of checker i of n */
	const slotUV = (s, loc, i, n) => {
		const { f, S, d } = g;
		if (!loc) return [g.trayU + g.tray / 2, s ? f + S * 0.25 : f + S * 0.75];
		if (loc === 25) {
			const room = S / 2 - g.ds * (st && st.dice.length > 2 ? 2.35 : 1.2) - d;
			const step = n > 1 ? Math.min(d, room / (n - 1)) : 0;
			const v = d / 2 + 2 + step * i;
			return [g.barU + g.bar / 2, s ? f + v : f + S - v];
		}
		const p = absP(s, loc);
		const step = n > 1 ? Math.min(d, (S * 0.485 - d) / (n - 1)) : 0;
		const v = d / 2 + 1 + step * i;
		return [g.pointU(p) + g.c / 2, p < 13 ? f + S - v : f + v];
	};
	const put = (m, u, v) => {
		const [x, y] = g.xy(u, v);
		m.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
	};
	/** tap zone of a location for side s: [u, v, w, h] */
	const zone = (s, loc) => {
		const { f, S, c } = g;
		if (loc === 25) return [g.barU, s ? f : f + S / 2, g.bar, S / 2];
		if (!loc) return [g.trayU, s ? f : f + S / 2, g.tray, S / 2];
		const p = absP(s, loc);
		return [g.pointU(p), p < 13 ? f + S * 0.52 : f, c, S * 0.48];
	};
	const boxCss = ([u, v, w, h]) => {
		const [x, y] = g.xy(u, v);
		const [bw, bh] = g.xy(w, h);
		return `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${bw.toFixed(1)}px;height:${bh.toFixed(1)}px`;
	};
	/** location (for side s) under a board pixel, or -1 */
	const hitTest = (s, x, y) => {
		const [u, v] = g.port ? [y, x] : [x, y];
		const high = v > g.f + g.S / 2;
		if (u >= g.trayU - g.f / 2) return high === !s ? 0 : -1;
		if (u >= g.barU && u < g.barU + g.bar) return 25;
		const col = clamp(Math.floor((u - g.f - (u > g.barU ? g.bar : 0)) / g.c), 0, 11);
		const p = high ? 12 - col : col + 13;
		return absP(s, p);
	};

	const place = () => {
		if (!stk) return;
		for (let s = 0; s < 2; s++)
			for (let loc = 0; loc < 26; loc++) {
				const a = stk[s][loc];
				a.forEach((m, i) => {
					const [u, v] = slotUV(s, loc, i, a.length);
					put(m, u, v);
					m.style.zIndex = m.dataset.fly ? 60 : i + 1;
					m.classList.toggle('is-off', !loc);
					m.firstChild.textContent = i === a.length - 1 && loc && a.length > (loc === 25 ? 2 : 5) ? fa(a.length) : '';
				});
			}
		const slab = (g.S / 2 - 12) / 15;
		el.tray.innerHTML = [0, 1]
			.map((s) => {
				const n = st ? st.b[s * 26] : 0;
				let h = '';
				for (let i = 0; i < n; i++) h += `<i class="tk-slab tk-slab--${tone(s)}" style="${boxCss([g.trayU + g.tray * 0.14, s ? g.f + 3 + slab * i : g.f + g.S - 3 - slab * (i + 1), g.tray * 0.72, slab - 1])}"></i>`;
				const [x, y] = g.xy(g.trayU + g.tray / 2, s ? g.f + g.S / 2 - 16 - g.d * 0.2 : g.f + g.S / 2 + 16 + g.d * 0.2);
				if (n) return n > 13 ? h : `${h}<b class="tk-off" style="left:${x}px;top:${y}px">${fa(n)}</b>`;
				return `<span class="tk-goal" style="${boxCss(zone(s, 0))}" dir="rtl"><span>مقصد <br>${!mode ? SIDE[s] : isNet() && s ? 'حریف' : who(s)}</span></span>`;
			})
			.join('');
	};

	const layout = () => {
		if (dead) return;
		const cs = getComputedStyle(ui.board);
		const W = ui.board.clientWidth - parseFloat(cs.paddingLeft) * 2;
		const H = ui.board.clientHeight - parseFloat(cs.paddingTop) * 2;
		if (W < 80 || H < 80) return;
		g = geometry(W, H);
		const [w, h] = g.xy(g.long, g.short);
		el.tk.style.width = w + 'px';
		el.tk.style.height = h + 'px';
		el.tk.style.setProperty('--d', g.d + 'px');
		el.tk.style.setProperty('--ds', g.ds + 'px');
		el.tk.classList.toggle('is-port', g.port);
		el.tk.classList.add('is-still'); // no sliding while resizing
		el.bg.innerHTML = boardSvg(g);
		drag = null;
		render();
		void el.tk.offsetWidth;
		el.tk.classList.remove('is-still');
	};

	/* ---------- names, players bar ---------- */
	const isNet = () => !!mode && mode.type === 'online';
	/** Side 1 is not played on this device: the robot, or the rival online. */
	const isAi = (s) => s === 1 && !!mode && mode.type !== 'local';
	const human = () => st && mode && !isAi(st.turn) && !ui.layerOpen;
	const who = (s) => (mode && mode.type === 'local' ? SIDE[s] : isNet() ? (s ? rival() : 'تو') : s ? 'ربات' : 'شما');
	const subLine = (s) => `<i class="tk-dot tk-dot--${tone(s)}"></i>${fa(pipCount(st ? st.b : startBoard(), s))} قدم<span class="tk-long"> مانده</span>`;
	const renderPlayers = () => {
		if (isNet()) return ui.refreshPlayers();
		const list = [0, 1].map((s) => ({
			name: mode && mode.type === 'local' ? SIDE[s] : s ? `ربات${mode ? ' ' + LEVEL[mode.level || 'medium'][0] : ''}` : 'شما',
			avatar: mode && mode.type === 'local' ? playerAvatar({ player: 'takhte-' + s, avatar: { style: 'blocks', hue: s ? 220 : 40 } }, 32) : s ? playerAvatar({ player: 'takhte-bot', avatar: { style: 'bot', hue: 28 } }, 32) : playerAvatar('me', 32),
			sub: subLine(s),
			seat: s,
		}));
		ui.players(list, st && st.turn >= 0 && st.phase !== 'over' && st.phase !== 'next' ? st.turn : null, st && st.target > 1 ? st.score : null);
	};

	/* ---------- moves available to the player ---------- */
	let sel = -1;
	let cur = -1; // keyboard cursor
	let opts = []; // legal next single moves
	/** Where the checker on `from` can go, also with several dice: Map(to → [moves]) */
	const targets = (from) => {
		const out = new Map();
		const walk = (b, left, at, path) => {
			const ms = nextMoves(b, st.turn, left).filter((m) => m.from === at);
			ms.sort((x, y) => y.d - x.d);
			const more = [];
			for (const m of ms) {
				const p = [...path, m];
				if (!out.has(m.to)) out.set(m.to, p);
				if (m.to) more.push([m, p]);
			}
			for (const [m, p] of more) {
				const rest = left.slice();
				rest.splice(rest.indexOf(m.d), 1);
				if (rest.length) walk(applyMove(b, st.turn, m.from, m.d), rest, m.to, p);
			}
		};
		walk(st.b, st.left, from, []);
		return out;
	};
	const refresh = () => {
		opts = st && st.phase === 'move' && !isAi(st.turn) ? nextMoves(st.b, st.turn, st.left) : [];
		const from = [...new Set(opts.map((o) => o.from))];
		sel = from.length === 1 ? from[0] : -1;
		cur = -1;
	};

	/* ---------- render ---------- */
	const renderMarks = () => {
		let h = '';
		let ring = '';
		const from = new Set(opts.map((o) => o.from));
		if (st && stk && !isAi(st.turn))
			for (const s of [0, 1]) for (let loc = 1; loc < 26; loc++) stk[s][loc].forEach((m, i, a) => {
				const top = s === st.turn && i === a.length - 1;
				m.classList.toggle('is-can', top && sel < 0 && from.has(loc));
				m.classList.toggle('is-sel', top && sel === loc);
			});
		else men.flat().forEach((m) => m.classList.remove('is-can', 'is-sel'));
		if (sel >= 0) {
			targets(sel).forEach((path, to) => {
				const s = st.turn;
				const hit = isHit(st.b, s, to);
				h += `<i class="tk-zone${hit ? ' is-hit' : ''}${to ? '' : ' is-tray'}${to && absP(s, to) < 13 ? ' is-low' : ''}" style="${boxCss(zone(s, to))}"></i>`;
				if (to) {
					const n = hit ? 0 : st.b[s * 26 + to];
					const [x, y] = g.xy(...slotUV(s, to, n, n + 1));
					const at = `style="left:${x}px;top:${y}px"></i>`;
					if (hit) ring += `<i class="tk-spot is-hit" ${at}`;
					else h += `<i class="tk-spot" ${at}`;
				}
			});
		}
		if (cur >= 0) h += `<i class="tk-cur" style="${boxCss(zone(st.turn, cur))}"></i>`;
		el.marks.innerHTML = h;
		el.ring.innerHTML = ring;
	};
	const renderDice = () => {
		let list = [];
		if (st && st.phase === 'open') list = st.dice.map((v, s) => [v, s, 0]);
		else if (st && st.turn >= 0 && st.phase !== 'next' && st.phase !== 'over') {
			if (st.dice.length) {
				const left = st.left.slice();
				list = st.dice.map((v) => {
					const i = left.indexOf(v);
					if (i >= 0) left.splice(i, 1);
					return [v, st.turn, i < 0 && !st.rolling];
				});
			} else list = [[st.last[0], st.turn, 0], [st.last[1], st.turn, 0]];
		}
		const cls = !st ? '' : st.phase === 'rolling' || st.rolling ? ' is-rolling' : st.phase === 'roll' ? (isAi(st.turn) ? ' is-wait' : ' is-ready') : '';
		el.dice.innerHTML = list
			.map(([v, s, used], i) => {
				const [x, y] = g.xy(g.barU + g.bar / 2, g.f + g.S / 2 + (i - (list.length - 1) / 2) * g.ds * 1.16);
				return `<i class="tk-die tk-die--${tone(s)}${cls}${used ? ' is-used' : ''}" style="left:${x}px;top:${y}px;--i:${i}">${dieFace(v)}</i>`;
			})
			.join('');
	};
	const renderActs = () => {
		let label = 'تاس بریز';
		let on = false;
		if (st) {
			const me = !isAi(st.turn);
			if (st.phase === 'roll' && me) on = true;
			else if (st.phase === 'move' && me) {
				if (opts.length) label = `${fa(st.left.length)} حرکت مانده`;
				else ((label = 'تأیید حرکت'), (on = true));
			} else if (st.phase === 'next') ((label = 'دست بعد'), (on = true));
			else if (!me) label = isNet() ? 'نوبت حریف' : 'نوبت ربات';
			else if (st.phase === 'over') label = 'تمام شد';
			else if (isNet() && st.phase === 'anim') label = 'تأیید شد';
		}
		el.main.textContent = label;
		el.main.disabled = !on;
		el.main.classList.toggle('is-ready', on);
		el.undo.disabled = !(st && st.phase === 'move' && !isAi(st.turn) && st.hist.length);
	};
	const render = () => {
		if (!g) return;
		place();
		renderMarks();
		renderDice();
		renderActs();
	};
	const idle = () => {
		deal(startBoard());
		opts = [];
		sel = cur = -1;
		el.fx.innerHTML = '';
		renderPlayers();
		render();
	};
	const status = (t, tone = '') => ui.status(t, tone);

	const pop = (s, loc, text, cls = '') => {
		const [u, v] = slotUV(s, loc, 1, 3);
		let [x, y] = g.xy(u, v);
		const [w] = g.xy(g.long, g.short);
		x = clamp(x, 46, w - 46);
		const n = document.createElement('div');
		n.className = 'tk-pop ' + cls;
		n.style.cssText = `left:${x}px;top:${y}px`;
		n.dir = 'rtl';
		n.innerHTML = (cls === 'is-hit' && !quick ? '<i></i><i></i><i></i><i></i><i></i><i></i>' : '') + `<b>${text}</b>`;
		el.fx.appendChild(n);
		later(() => n.remove(), 1000);
	};

	/* ---------- moving checkers ---------- */
	const doMove = (from, d) => {
		const s = st.turn;
		const to = Math.max(0, from - d);
		const hit = isHit(st.b, s, to);
		st.hist.push({ b: st.b, left: st.left.slice(), stk: stk.map((a) => a.map((x) => x.slice())), hit, mv: [from, d] });
		st.b = applyMove(st.b, s, from, d);
		st.left.splice(st.left.indexOf(d), 1);
		const m = stk[s][from].pop();
		if (hit) stk[1 - s][25].push(stk[1 - s][25 - to].pop());
		stk[s][to].push(m);
		m.dataset.fly = '1';
		m.classList.toggle('is-last', isAi(s));
		later(() => delete m.dataset.fly, 260);
		if (hit) {
			api.sfx(SND.hit);
			if (navigator.vibrate && api.touch) navigator.vibrate(isAi(s) ? [20, 40, 20] : 25);
			pop(s, to, isAi(s) ? 'خوردی!' : 'زدی!', 'is-hit');
		} else api.sfx(to ? SND.put : SND.off);
	};
	/** A player's checker: one or more dice in a row. */
	const play = (path) => {
		path.forEach((m) => doMove(m.from, m.d));
		refresh();
		render();
		renderPlayers();
		if (outcome(st.b, st.turn)) {
			st.phase = 'anim';
			renderActs();
			return later(commit, 450);
		}
		if (!opts.length) status(st.left.length ? 'حرکت دیگری نداری؛ تأیید کن' : 'تأیید کن یا برگرد', 'turn');
		else tellMove();
	};
	const tellMove = () => {
		if (st.b[st.turn * 26 + 25]) return status('اول مهره زده‌شده را وارد کن', 'turn');
		if (opts.every((o) => !o.to)) return status('مهره‌ها را بیرون ببر', 'turn');
		status(sel >= 0 ? 'خانه روشن را انتخاب کن' : 'یک مهره روشن را انتخاب کن', 'turn');
	};
	const undo = () => {
		if (!human() || st.phase !== 'move' || !st.hist.length) return;
		const p = st.hist.pop();
		st.b = p.b;
		st.left = p.left;
		stk = p.stk;
		api.sfx('flip');
		refresh();
		render();
		renderPlayers();
		tellMove();
	};

	/* ---------- flow ---------- */
	const newMatch = () => {
		clearTimers();
		st = { b: startBoard(), turn: -1, dice: [], left: [], last: [5, 6], phase: 'open', hist: [], score: [0, 0], target: Number(mode.options && mode.options.target) || 1, hits: [0, 0], turns: 0, bestDouble: 0, mars: 0, ms: 0 };
		clockAt = Date.now();
		newHand();
	};
	const newHand = () => {
		clearTimers();
		el.fx.innerHTML = '';
		Object.assign(st, { b: startBoard(), turn: -1, dice: [], left: [], phase: 'open', hist: [], rolling: false });
		deal(st.b);
		men.flat().forEach((m) => m.classList.remove('is-last'));
		refresh();
		render();
		renderPlayers();
		status('هر کدام یک تاس؛ بزرگ‌تر شروع می‌کند');
		later(openRoll, 500);
	};
	const d6 = () => 1 + Math.floor(Math.random() * 6);
	const spin = (count, done, mute = false) => {
		st.rolling = true;
		if (!mute) api.sfx(SND.roll);
		let n = quick ? 1 : 6;
		const step = () => {
			if (!n--) {
				st.rolling = false;
				return done();
			}
			st.dice = Array.from({ length: count }, d6);
			renderDice();
			later(step, 65);
		};
		step();
	};
	const openRoll = () =>
		spin(2, () => {
			st.dice = [d6(), d6()];
			st.last = st.dice.slice();
			renderDice();
			const [a, b] = st.dice;
			if (a === b) {
				status('مساوی! دوباره می‌ریزیم');
				return later(openRoll, 900);
			}
			const s = a > b ? 0 : 1;
			status(`${who(s)} با ${fa(Math.max(a, b))} شروع ${mode.type === 'ai' && !s ? 'می‌کنید' : 'می‌کند'}`, s ? '' : 'turn');
			later(() => {
				st.turn = s;
				afterRoll([Math.max(a, b), Math.min(a, b)]);
			}, 1100);
		});
	const startTurn = (s) => {
		st.turn = s;
		st.phase = 'roll';
		st.dice = [];
		st.left = [];
		st.hist = [];
		st.rolling = false; // a restored turn can interrupt a running roll
		st.turns++;
		refresh();
		render();
		renderPlayers();
		api.save();
		if (isAi(s)) {
			status('ربات تاس می‌ریزد…');
			return later(roll, 380);
		}
		api.sfx(SND.turn);
		status(mode.type === 'ai' ? 'نوبت شماست؛ تاس بریز' : `نوبت ${SIDE[s]}؛ تاس بریز`, 'turn');
		if (auto) later(roll, 420);
	};
	const roll = () => {
		if (!st || st.phase !== 'roll') return;
		st.phase = 'rolling';
		renderActs();
		if (isNet()) return netRoll();
		spin(2, () => {
			const a = d6();
			const b = d6();
			afterRoll(a === b ? [a, a, a, a] : [Math.max(a, b), Math.min(a, b)]);
		});
	};
	const afterRoll = (dice) => {
		const s = st.turn;
		st.dice = dice;
		st.left = dice.slice();
		st.last = dice.slice(0, 2);
		st.hist = [];
		st.phase = isAi(s) ? 'ai' : 'move';
		st.rolling = false;
		if (!isAi(s)) men[1].forEach((m) => mode.type === 'ai' && m.classList.remove('is-last'));
		refresh();
		render();
		renderPlayers();
		api.save();
		const dbl = dice.length > 2;
		if (!nextMoves(st.b, s, dice).length) {
			st.phase = 'pass';
			refresh();
			render();
			status(mode.type === 'ai' ? (s ? 'ربات حرکتی ندارد؛ نوبت شما' : 'حرکتی نداری؛ نوبت ربات') : `${SIDE[s]} حرکتی ندارد`, s ? '' : 'loss');
			if (!isAi(s)) api.sfx('wrong');
			return later(() => startTurn(1 - s), 1500);
		}
		if (isAi(s)) {
			status(dbl ? `ربات جفت ${fa(dice[0])} آورد` : 'ربات فکر می‌کند…');
			return later(aiTurn, 560);
		}
		if (dbl) {
			st.bestDouble = Math.max(st.bestDouble, dice[0]);
			pop(s, 25, `جفت ${fa(dice[0])}`, 'is-dbl');
		}
		tellMove();
	};
	const aiTurn = () => {
		const list = aiPlay(st.b, st.turn, st.dice, mode.level || 'medium');
		men[1].forEach((m) => m.classList.remove('is-last'));
		const step = () => {
			const m = list.shift();
			if (!m) return later(commit, 260);
			doMove(m[0], m[1]);
			render();
			renderPlayers();
			later(step, outcome(st.b, 1) ? 100 : 400);
		};
		step();
	};
	/** End of a turn: only now hits and achievements count (a move can be taken back before). */
	const commit = () => {
		if (isNet()) return netPlay();
		const s = st.turn;
		const hits = st.hist.filter((h) => h.hit).length;
		st.hits[s] += hits;
		if (mode.type === 'ai' && !s) {
			if (hits) api.unlock('hit');
			if (st.dice.length > 2 && st.hist.length === 4) api.unlock('double');
		}
		const r = outcome(st.b, s);
		if (r) return endHand(s, r);
		startTurn(1 - s);
	};
	const endHand = (s, pts) => {
		st.phase = 'over';
		st.score[s] += pts;
		const mars = pts > 1;
		const left = pipCount(st.b, 1 - s);
		const me = mode.type === 'ai' && !s;
		if (mars && !s) st.mars++;
		if (me && mars) api.unlock('mars');
		refresh();
		render();
		renderPlayers();
		const word = mars ? 'مارس! ' : '';
		if (st.score[s] < st.target) {
			st.phase = 'next';
			api.sfx(isAi(s) ? 'over' : 'level');
			render();
			status(`${word}این دست را ${me ? 'شما بردید' : `${who(s)} برد`}`, isAi(s) ? 'loss' : 'win');
			el.fx.innerHTML = `<div class="tk-banner" dir="rtl"><b>${word}${me ? 'بردید' : `${who(s)} برد`}</b><span>${fa(pts)} امتیاز · نتیجه: ${who(0)} ${fa(st.score[0])}، ${who(1)} ${fa(st.score[1])}</span></div>`;
			api.save();
			return;
		}
		const result = st.target > 1 ? ` نتیجه مسابقه: ${who(0)} ${fa(st.score[0])}، ${who(1)} ${fa(st.score[1])}.` : '';
		tick();
		if (mode.type === 'local') {
			api.sfx('level');
			status(`${SIDE[s]} برد!`, 'win');
			return later(() => ui.result({ title: `${word}${SIDE[s]} برد!`, text: `${mars ? `${SIDE[1 - s]} هیچ مهره‌ای بیرون نبرد؛ این برد دو امتیاز دارد.` : `${SIDE[1 - s]} ${fa(left)} قدم عقب ماند.`}${result} ضربه‌ها: سفید ${fa(st.hits[0])}، مشکی ${fa(st.hits[1])}.`, tone: 'win', onPrimary: newMatch }), 1200);
		}
		const [name, base] = LEVEL[mode.level || 'medium'];
		if (me) {
			api.unlock('first_win');
			if (mode.level === 'hard') api.unlock('win_hard');
			const raw = base * { 1: 1, 3: 1.6, 5: 2.2 }[st.target] + st.mars * base * 0.5 + Math.min(10, st.hits[0]) * 40 + left * 3;
			const score = Math.round(Math.min(7900, raw, (st.ms / 1000) * 55)); // inside the server's points-per-second cap
			const best = st.hits[0] > 2 ? `بهترین لحظه: ${fa(st.hits[0])} بار مهره ربات را زدی.` : st.bestDouble > 3 ? `بهترین لحظه: جفت ${fa(st.bestDouble)}.` : '';
			const tip = !mars && mode.level !== 'hard' ? 'سخت‌ترش کن: ربات قوی‌تر امتیاز بیشتری دارد.' : !mars ? 'برای مارس، زودتر خانه‌ات را ببند.' : '';
			status(`${word}بردید!`, 'win');
			api.sfx('level');
			return later(() => api.over({ score, meta: { mode: mode.level, result: 'win', mars, moves: st.turns, summary: `${word}ربات «${name}» را با ${fa(left)} قدم اختلاف بردی.${result} ${best} ${tip}`.replace(/ +/g, ' ').trim() } }), 1200);
		}
		const out = st.b[0];
		const tip = mars
			? 'وقتی خیلی عقبی، اول یک مهره بیرون ببر تا مارس نشوی.'
			: st.hits[1] > st.hits[0] + 1
				? `ربات ${fa(st.hits[1])} بار مهره تکت را زد؛ مهره‌ها را دوتایی جابه‌جا کن.`
				: st.hits[0] === 0
					? 'این بار دنبال مهره‌های تک ربات باش؛ هر ضربه کلی جلو می‌اندازدت.'
					: 'چند خانه پشت‌سرهم بگیر تا راه مهره‌های ربات بسته شود.';
		status(`${word}ربات برد`, 'loss');
		api.sfx('over');
		later(() => ui.result({ title: mars ? 'مارس شدید' : 'ربات برد', text: `${out ? `${fa(out)} مهره بیرون بردی و ` : ''}${fa(left)} قدم مانده بود.${result} ${tip}`, tone: 'loss', onPrimary: newMatch }), 1200);
	};

	/* ---------- online ----------
	 * The server tells what happened (`n` = events so far, `last` = the turn that ended, with the board before it), this tells it on
	 * the board, one after the other: net.n = the last event on screen. Half of the board that belongs to me becomes side 0. */
	let net = null; // { view, at, n, busy, wait: [fn], off: server clock − this clock }
	const rival = () => {
		const p = net && net.view && net.view.players.find((x) => x.seat !== net.view.seat);
		return (p && p.nick) || 'حریف';
	};
	const same = (a, b) => a.every((v, i) => v === b[i]);
	const dropNet = () => {
		if (net) net.wait.splice(0).forEach((f) => f());
		net = null;
		rx.show(false);
	};
	const netReset = (view) => {
		clearTimers();
		dropNet();
		setTone(view.seat === 1);
		net = { view, at: view.state.started_at, n: 0, busy: false, wait: [], off: -1e9, whirl: false };
		st = { b: startBoard(), turn: -1, dice: [], left: [], last: [5, 6], phase: 'open', hist: [], score: [0, 0], target: view.state.target, hits: [0, 0], turns: 0, bestDouble: 0, mars: 0, ms: 0, sent: 0 };
		el.fx.innerHTML = '';
		deal(st.b);
		men.flat().forEach((m) => m.classList.remove('is-last'));
		refresh();
		render();
		rx.show(!view.state.over);
	};
	/** The state as I see it: my half first. */
	const turned = ({ state: s, seat }) => {
		if (!seat) return { ...s, b: Int8Array.from(s.b), last: s.last && { ...s.last, b: Int8Array.from(s.last.b) } };
		const board = (b) => Int8Array.from([...b.slice(26), ...b.slice(0, 26)]);
		const two = (a) => [a[1], a[0]];
		return { ...s, b: board(s.b), turn: 1 - s.turn, open: two(s.open), score: two(s.score), auto: { ...s.auto, s: 1 - s.auto.s }, last: s.last && { ...s.last, s: 1 - s.last.s, b: board(s.last.b), h: two(s.last.h) } };
	};
	const netState = (view) => {
		if (!isNet() || !view.state || !view.state.b) return;
		if (!net || net.at !== view.state.started_at) netReset(view); // the first view, or a rematch
		if (view.now) net.off = Math.max(net.off, view.now - Date.now() / 1000);
		net.view = view;
		pump();
	};
	const pump = () => {
		if (!net || net.busy) return;
		const s = turned(net.view);
		if (s.n === net.n) {
			if (s.over && st.phase !== 'over') present(s); // somebody left
			renderPlayers();
			return net.wait.splice(0).forEach((f) => f());
		}
		const mine = net;
		const first = !net.n;
		const own = net.whirl; // I threw: the dice are already turning
		net.busy = true;
		net.whirl = false;
		const done = () => {
			if (net !== mine) return;
			net.busy = false;
			net.n = s.n;
			pump();
		};
		const settle = () => (s.on === s.n && !s.over ? opening(s, done) : (present(s), done()));
		if (first) net.autoN = s.auto.n;
		if (first) return settle(); // also after a reload: straight to how it stands
		if (s.last && s.last.n > net.n) return tell(s, own, settle);
		// only dice
		st.phase = 'rolling';
		spin(2, () => (present(s), done()), own);
	};
	const setBoard = (b) => {
		st.hist = [];
		if (same(st.b, b)) return;
		el.tk.classList.add('is-still');
		st.b = Int8Array.from(b);
		deal(st.b);
		place();
		void el.tk.offsetWidth;
		el.tk.classList.remove('is-still');
	};
	/** The turn that ended: dice when they were not seen yet, then checker by checker. */
	const tell = (s, own, next) => {
		const l = s.last;
		const count = () => {
			const hits = st.hist.filter((h) => h.hit).length;
			st.hits[l.s] += hits;
			st.score = l.h;
			if (l.s || s.auto.n !== net.autoN) return (net.autoN = s.auto.n);
			if (hits) api.unlock('hit');
			if (l.d.length > 2 && l.m.length === 4) api.unlock('double');
			if (l.w > 1) api.unlock('mars');
		};
		const after = () => {
			if (!l.w) return next();
			st.phase = 'over';
			refresh();
			render();
			renderPlayers();
			const word = l.w > 1 ? 'مارس! ' : '';
			status(`${word}این دست را ${l.s ? `${rival()} برد` : 'تو بردی'}`, l.s ? 'loss' : 'win');
			if (s.over) return later(next, 900);
			api.sfx(l.s ? 'over' : 'level');
			el.fx.innerHTML = `<div class="tk-banner" dir="rtl"><b>${word}${l.s ? `${esc(rival())} برد` : 'بردی'}</b><span>${fa(l.w)} امتیاز · نتیجه: تو ${fa(l.h[0])}، حریف ${fa(l.h[1])}</span></div>`;
			later(() => {
				el.fx.innerHTML = '';
				next();
			}, 3400);
		};
		if (!l.s && st.sent === l.n) {
			count();
			return after(); // my own turn is on the board already
		}
		men[1].forEach((m) => m.classList.remove('is-last'));
		const seen = l.m.length && net.n === l.n - 1; // the dice are lying there
		setBoard(l.b);
		st.turn = l.s;
		st.phase = l.s ? 'ai' : 'anim';
		const go = () => {
			st.rolling = false;
			st.dice = l.d;
			st.left = l.d.slice();
			st.last = l.d.slice(0, 2);
			refresh();
			render();
			renderPlayers();
			if (!l.m.length) {
				st.phase = 'pass';
				status(l.s ? `${rival()} حرکتی ندارد` : 'حرکتی نداری؛ نوبت حریف است', l.s ? '' : 'loss');
				if (!l.s) api.sfx('wrong');
				return later(next, 1700);
			}
			const list = l.m.slice();
			const step = () => {
				const m = list.shift();
				if (!m) {
					count();
					return later(after, 300);
				}
				doMove(m[0], m[1]);
				render();
				renderPlayers();
				later(step, 420);
			};
			later(step, seen ? 60 : 500);
		};
		if (seen) go();
		else spin(2, go, own);
	};
	const opening = (s, done) => {
		setBoard(s.b);
		Object.assign(st, { turn: -1, phase: 'open', dice: [], left: [], score: s.score, target: s.target });
		men[1].forEach((m) => m.classList.remove('is-last'));
		refresh();
		render();
		renderPlayers();
		status(`${s.target > 1 && s.n === 1 ? `مسابقه تا ${fa(s.target)} امتیاز. ` : ''}هر کدام یک تاس؛ بزرگ‌تر شروع می‌کند`);
		later(() => spin(2, () => {
			st.dice = s.open.slice();
			st.rolling = false;
			renderDice();
			status(s.turn ? `${rival()} با ${fa(s.dice[0])} شروع می‌کند` : `تو با ${fa(s.dice[0])} شروع می‌کنی`, s.turn ? '' : 'turn');
			later(() => {
				present(s);
				done();
			}, 1300);
		}), 600);
	};
	/** How it stands now. */
	const present = (s) => {
		setBoard(s.b);
		Object.assign(st, { turn: s.turn, score: s.score, target: s.target, rolling: false, dice: s.dice.slice(), left: s.dice.slice() });
		if (s.dice.length) st.last = s.dice.slice(0, 2);
		st.phase = s.over ? 'over' : s.ph === 'roll' ? 'roll' : s.turn ? 'ai' : 'move';
		if (!s.turn) men[1].forEach((m) => s.ph === 'move' && m.classList.remove('is-last'));
		refresh();
		render();
		renderPlayers();
		if (s.over) {
			rx.show(false);
			return status('');
		}
		if (st.phase === 'roll') {
			if (s.turn) return status(`${rival()} تاس می‌ریزد…`);
			api.sfx(SND.turn);
			status('نوبت توست؛ تاس بریز', 'turn');
			if (auto) later(roll, 420);
			return;
		}
		const dbl = s.dice.length > 2;
		if (s.turn) return status(dbl ? `${rival()} جفت ${fa(s.dice[0])} آورد` : `${rival()} ${fa(s.dice[0])} و ${fa(s.dice[1])} آورد`);
		if (dbl) pop(0, 25, `جفت ${fa(s.dice[0])}`, 'is-dbl');
		tellMove();
		// the last moment: what I have already moved counts
		const left = s.dl - Date.now() / 1000 - net.off;
		later(() => net && net.n === s.n && !net.busy && st.phase === 'move' && lastMoment(), Math.max(500, (left - 1.8) * 1000));
	};
	const lastMoment = () => {
		if (!st.hist.length || drag) return;
		if (opts.length) aiPlay(st.b, 0, st.left.slice(), 'medium').forEach(([from, d]) => doMove(from, d));
		refresh();
		render();
		st.phase = 'anim';
		commit();
	};
	const netSend = async (move, back) => {
		const mine = net;
		const n = net.n;
		const res = ui.room ? await ui.room.move({ ...move, n }).catch(() => null) : null;
		if (dead || net !== mine || (res && res.ok) || net.n !== n || net.busy) return;
		back();
		renderActs();
		if (!res) status('به سرور نرسید؛ دوباره بزن', 'loss');
	};
	const netRoll = () => {
		net.whirl = true;
		api.sfx(SND.roll);
		const mine = net;
		const turnDice = () => {
			if (net !== mine || !net.whirl) return;
			st.rolling = true;
			st.dice = [d6(), d6()];
			renderDice();
			if (!quick) later(turnDice, 65);
		};
		turnDice();
		netSend({ a: 'roll' }, () => {
			net.whirl = false;
			Object.assign(st, { phase: 'roll', rolling: false, dice: [] });
			renderDice();
		});
	};
	const netPlay = () => {
		st.phase = 'anim';
		st.sent = net.n + 1;
		renderActs();
		netSend({ a: 'play', m: st.hist.map((h) => h.mv) }, () => {
			st.phase = 'move';
			st.sent = 0;
		});
	};
	const netResult = (v) => {
		const s = v.state;
		if (!s || !s.b) return null;
		const won = s.winner === v.seat;
		const out = s.forfeit !== undefined && s.forfeit !== null;
		const mars = !out && s.last && s.last.w > 1;
		const rest = s.b.reduce((sum, c, i) => sum + (Math.floor(i / 26) === 1 - s.winner ? c * (i % 26) : 0), 0);
		const score = s.target > 1 ? `نتیجه: تو ${fa(s.score[v.seat])}، حریف ${fa(s.score[1 - v.seat])}.` : '';
		const text = out ? (s.forfeit === v.seat ? 'از بازی بیرون رفتی.' : 'حریف از بازی بیرون رفت.') : mars ? (won ? 'حریف هیچ مهره‌ای بیرون نبرد.' : 'هنوز مهره‌ای بیرون نبرده بودی.') : won ? `حریف ${fa(rest)} قدم عقب ماند.` : `${fa(rest)} قدم مانده بود.`;
		return { title: won ? (mars ? 'مارس! بردی' : 'بردی!') : mars ? 'مارس شدی' : 'این بار نشد', text: `${text} ${score}`.trim() };
	};

	const mainAction = () => {
		if (!st || !mode || ui.layerOpen) return;
		if (st.phase === 'next') return newHand();
		if (!human()) return;
		if (st.phase === 'roll') {
			roll();
		} else if (st.phase === 'move' && !opts.length) {
			st.phase = 'anim';
			api.sfx('click');
			commit();
		}
	};

	/* ---------- pointer: tap a checker then a lit point, or drag ---------- */
	let drag = null;
	const local = (e) => {
		const r = el.tk.getBoundingClientRect();
		return [e.clientX - r.left, e.clientY - r.top];
	};
	const choose = (loc, viaKey) => {
		sel = loc;
		cur = viaKey ? loc : -1;
		if (loc >= 0) api.sfx('type');
		renderMarks();
		tellMove();
	};
	const goTo = (to) => {
		const path = sel >= 0 && targets(sel).get(to);
		if (path) play(path);
		return !!path;
	};
	const onDice = (x, y) => {
		const [u, v] = g.port ? [y, x] : [x, y];
		return Math.abs(u - g.barU - g.bar / 2) < Math.max(26, g.bar * 0.7) && Math.abs(v - g.f - g.S / 2) < g.ds * 2.4;
	};
	L.on(el.tk, 'pointerdown', (e) => {
		if (!api.running || !human() || drag || (e.button && e.pointerType === 'mouse')) return;
		const [x, y] = local(e);
		if (st.phase === 'roll' || (st.phase === 'move' && !opts.length)) {
			if (st.phase === 'roll' || onDice(x, y)) mainAction();
			return;
		}
		if (st.phase !== 'move') return;
		const loc = hitTest(st.turn, x, y);
		const can = opts.some((o) => o.from === loc);
		drag = { id: e.pointerId, x, y, loc, can, m: null };
		try {
			el.tk.setPointerCapture(e.pointerId);
		} catch (err) {
			/* synthetic event */
		}
	});
	L.on(el.tk, 'pointermove', (e) => {
		if (!drag || drag.id !== e.pointerId || !drag.can) return;
		const [x, y] = local(e);
		if (!drag.m) {
			if (Math.hypot(x - drag.x, y - drag.y) < 9) return;
			if (sel !== drag.loc) choose(drag.loc);
			const a = stk[st.turn][drag.loc];
			drag.m = a[a.length - 1];
			drag.m.classList.add('is-drag');
		}
		drag.m.style.transform = `translate3d(${x}px,${y - (e.pointerType === 'touch' ? g.d * 0.7 : 0)}px,0)`;
	});
	const endDrag = (e, cancel) => {
		if (!drag || drag.id !== e.pointerId) return;
		const dr = drag;
		drag = null;
		if (dr.m) dr.m.classList.remove('is-drag');
		if (cancel || !st || st.phase !== 'move') return place();
		const [x, y] = local(e);
		if (dr.m) {
			// drop: the finger position, or the lifted checker's position, on a legal point
			const s = st.turn;
			if (goTo(hitTest(s, x, y)) || goTo(hitTest(s, x, y - g.d * 0.7))) return;
			api.sfx('flip');
			return place();
		}
		if (sel >= 0 && sel !== dr.loc && goTo(dr.loc)) return;
		if (dr.can) return choose(sel === dr.loc && new Set(opts.map((o) => o.from)).size > 1 ? -1 : dr.loc);
		if (st.b[st.turn * 26 + dr.loc] || sel >= 0) api.sfx('wrong');
		if (sel >= 0 && new Set(opts.map((o) => o.from)).size > 1) choose(-1);
	};
	L.on(el.tk, 'pointerup', (e) => endDrag(e, false));
	L.on(el.tk, 'pointercancel', (e) => endDrag(e, true));

	/* ---------- buttons + keyboard ---------- */
	const setAuto = () => {
		auto = !auto;
		el.auto.setAttribute('aria-pressed', String(auto));
		try {
			localStorage.setItem(AUTO_KEY, auto ? '1' : '0');
		} catch (e) {
			/* ignore */
		}
		api.sfx('click');
		if (auto && human() && st.phase === 'roll') mainAction();
	};
	L.on(foot, 'click', (e) => {
		if (!api.running) return;
		const b = e.target.closest('.tk-btn');
		if (!b) return;
		if (b === el.main) mainAction();
		else if (b === el.undo) undo();
		else return setAuto();
		stage.focus({ preventScroll: true }); // keep Space / arrows for the board
	});
	const ARROW = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
	const centre = (loc) => {
		const [u, v, w, h] = zone(st.turn, loc);
		return g.xy(u + w / 2, v + h / 2);
	};
	const moveCursor = ([dx, dy]) => {
		const list = sel >= 0 ? [...targets(sel).keys(), sel] : [...new Set(opts.map((o) => o.from))];
		if (!list.length) return;
		if (cur < 0) cur = sel >= 0 ? sel : -1;
		if (cur < 0) cur = list[0];
		else {
			const [x, y] = centre(cur);
			let best = 1e9;
			let to = cur;
			for (const l of list) {
				if (l === cur) continue;
				const [a, b] = centre(l);
				const along = (a - x) * dx + (b - y) * dy;
				const side = Math.abs((a - x) * dy) + Math.abs((b - y) * dx);
				if (along > 4 && along + side * 2 < best) ((best = along + side * 2), (to = l));
			}
			if (to === cur) to = list[(list.indexOf(cur) + 1) % list.length]; // nothing that way: next one
			cur = to;
		}
		renderMarks();
		const mine = st.b[st.turn * 26 + cur];
		status(cur === 25 ? 'مهره زده‌شده' : cur ? `خانه ${fa(cur)}${mine ? ` · ${fa(mine)} مهره` : ''}` : 'بیرون بردن', 'turn');
	};
	L.on(window, 'keydown', (e) => {
		if (!api.running || !st || !mode || ui.layerOpen || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea, select, button, a, dialog')) return;
		const go = e.key === ' ' || e.key === 'Enter';
		if (go || ARROW[e.key]) e.preventDefault();
		if (e.repeat && go) return;
		if (e.code === 'KeyU' || e.key === 'Backspace') return undo();
		if (e.code === 'KeyA') return setAuto();
		if (st.phase === 'move' && human() && opts.length) {
			if (ARROW[e.key]) return moveCursor(ARROW[e.key]);
			if (!go) return;
			if (cur < 0) return moveCursor([1, 0]);
			if (sel < 0) return choose(cur, true);
			if (cur === sel) return new Set(opts.map((o) => o.from)).size > 1 ? choose(-1) : moveCursor([1, 0]);
			goTo(cur);
		} else if (go) mainAction();
	});

	const ro = new ResizeObserver(layout);
	ro.observe(ui.board);
	idle();
	layout();

	const inst = {
		noAutoPause: true,
		/** QC hook */
		get _s() {
			return st;
		},
		_opts: () => ({ opts, sel }),
		_xy(loc, n = 0) {
			const [x, y] = g.xy(...slotUV(st.turn, loc, n, n + 1));
			const r = el.tk.getBoundingClientRect();
			return [r.left + x, r.top + y];
		},
		_set(b, turn, dice) {
			clearTimers();
			st.b = Int8Array.from(b);
			deal(st.b);
			st.turn = turn;
			dice ? afterRoll(dice) : startTurn(turn);
		},
		_net: () => net && { n: net.n, busy: net.busy, seat: net.view.seat, v: net.view.state },
		_timers: () => (held ? 0 : timers.length),
		serialize() {
			if (!st || !mode || isNet() || st.phase === 'over') return null;
			tick();
			const fresh = st.phase === 'open' || st.phase === 'next' || st.turn < 0;
			const rolled = st.phase === 'move' || st.phase === 'ai' || st.phase === 'pass' || st.phase === 'anim';
			// a turn in progress restarts from its first position with the same dice
			const b = st.hist.length ? st.hist[0].b : st.b;
			return { b: fresh ? null : [...b], turn: st.turn, dice: rolled ? st.dice : null, score: st.score, target: st.target, hits: st.hits, turns: st.turns, bestDouble: st.bestDouble, mars: st.mars, ms: st.ms };
		},
		restore(d) {
			if (!d || !mode || !st) return;
			for (const k of ['score', 'target', 'hits', 'turns', 'bestDouble', 'mars', 'ms']) if (d[k] !== undefined) st[k] = d[k];
			if (!Array.isArray(d.b) || d.b.length !== 52) return newHand();
			clearTimers();
			st.b = Int8Array.from(d.b);
			deal(st.b);
			st.turn = d.turn ? 1 : 0;
			if (d.dice) afterRoll(d.dice);
			else startTurn(st.turn);
		},
		start(opts2 = {}) {
			clearTimers();
			paused = false;
			syncHold();
			ui.start(opts2);
		},
		pause() {
			paused = true;
			syncHold();
		},
		resume() {
			paused = false;
			syncHold();
		},
		destroy() {
			dead = true;
			clearTimers();
			ro.disconnect();
			dropNet();
			rx.destroy();
			L.off();
			ui.destroy();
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

/* Network weights (int8, one scale per hidden unit), trained by TD(0) self-play for 160,000 games. */
const SCALE = [0.04282,0.06563,0.02924,0.02741,0.05944,0.04509,0.01636,0.03394,0.03252,0.02045,0.02473,0.02463,0.02591,0.0271,0.04602,0.04073,0.01107,0.05184,0.02021,0.04668,0.024,0.02447,0.03561,0.04951,0.07204];
const BIAS = [-1.343,1.798,-1.937,-1.416,-3.767,-1.718,-1.202,-0.8311,-0.2889,-0.9422,-0.8528,-2.228,-3.299,-1.545,-2.099,-1.607,-0.8916,-2.464,-2.354,-2.364,-1.272,-2.508,-1.196,-3.338,-0.003704,-1.516,-1.599];
const WEIGHTS = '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';
