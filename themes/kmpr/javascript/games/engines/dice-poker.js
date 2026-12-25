/**
 * «پوکر تاس» — an original poker-dice duel set in a tea house (قهوه‌خانه).
 * Five dice, up to three rolls per turn, hold any dice between rolls; best hand wins the hand,
 * first to win the majority of 3/5/7 hands wins the match.
 * Modes: vs AI (3 levels), local pass-and-play, and ONLINE rooms — online every die is rolled on the
 * server (inc/games-dice.php), the client only says which dice it holds.
 * The local game uses the very same state shape and rules as the server handler.
 *
 * State changes at once; the screen follows through sync(): live → rolling (dice tumble) → reveal (both hands
 * compared) → live. So the last roll of a hand is always seen, and nobody can act while dice are in the air.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { fa, h, listeners } from '../lib/util.js';

export const achievements = CATALOG['dice-poker'].achievements;

const ROLLS = 3;
export const RANKS = ['هیچ', 'جفت', 'دو جفت', 'سه‌تایی', 'ردیف', 'فول', 'چهارتایی', 'پنج‌تایی'];

/* ---------- rules (mirror of inc/games-dice.php) ---------- */
export function evalHand(dice) {
	const c = {};
	dice.forEach((d) => (c[d] = (c[d] || 0) + 1));
	const g = Object.entries(c).map(([f, n]) => [n, Number(f)]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
	const counts = g.map((x) => x[0]);
	const faces = g.map((x) => x[1]);
	const s = [...dice].sort((a, b) => a - b);
	const straight = g.length === 5 && s[4] - s[0] === 4;
	let rank = 0;
	if (counts[0] === 5) rank = 7;
	else if (counts[0] === 4) rank = 6;
	else if (counts[0] === 3 && counts[1] === 2) rank = 5;
	else if (straight) rank = 4;
	else if (counts[0] === 3) rank = 3;
	else if (counts[0] === 2 && counts[1] === 2) rank = 2;
	else if (counts[0] === 2) rank = 1;
	return [rank, ...faces];
}
export const cmpHand = (a, b) => {
	for (let i = 0; i < Math.max(a.length, b.length); i++) {
		const d = (a[i] || 0) - (b[i] || 0);
		if (d) return d;
	}
	return 0;
};
const roll6 = () => 1 + Math.floor(Math.random() * 6);

const initState = (best, prev) => {
	const first = prev ? 1 - prev.first : 0;
	return {
		best_of: best, need: Math.ceil(best / 2), hand: 1, first, starter: first, turn: first,
		dice: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], held: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]],
		rolls: [0, 0], done: [false, false], score: [0, 0], last: null, winner: null, over: false, seq: 0,
		series: prev ? prev.series : [0, 0, 0],
	};
};
const localMove = (s, seat, move) => {
	if (s.over || s.turn !== seat || s.done[seat]) return null;
	if (move.a === 'roll') {
		if (s.rolls[seat] >= ROLLS) return null;
		const hold = s.rolls[seat] === 0 ? [0, 0, 0, 0, 0] : move.hold.map((v) => (v ? 1 : 0));
		s.dice[seat] = s.dice[seat].map((d, i) => (hold[i] ? d : roll6()));
		s.held[seat] = hold;
		s.rolls[seat]++;
		s.seq++;
		if (s.rolls[seat] >= ROLLS) stand(s, seat);
		return s;
	}
	if (move.a === 'stand' && s.rolls[seat] > 0) {
		stand(s, seat);
		return s;
	}
	return null;
};
const stand = (s, seat) => {
	s.done[seat] = true;
	if (!s.done[1 - seat]) {
		s.turn = 1 - seat;
		return;
	}
	const h = [evalHand(s.dice[0]), evalHand(s.dice[1])];
	const c = cmpHand(h[0], h[1]);
	const w = c === 0 ? 'draw' : c > 0 ? 0 : 1;
	if (w !== 'draw') s.score[w]++;
	s.last = { hand: s.hand, dice: s.dice.map((d) => [...d]), rank: [h[0][0], h[1][0]], winner: w };
	for (const p of [0, 1]) {
		if (s.score[p] >= s.need) {
			s.over = true;
			s.winner = p;
			s.series[p]++;
			return;
		}
	}
	s.hand++;
	s.starter = 1 - s.starter;
	s.turn = s.starter;
	s.dice = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
	s.held = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
	s.rolls = [0, 0];
	s.done = [false, false];
};

/** «فول ۶ و ۲», «جفت ۵»… */
const handName = (dice) => {
	const [r, a, b] = evalHand(dice);
	if (r === 0) return RANKS[0];
	if (r === 2 || r === 5) return `${RANKS[r]} ${fa(a)} و ${fa(b)}`;
	return r === 4 ? `ردیف تا ${fa(a)}` : `${RANKS[r]} ${fa(a)}`;
};

/* ---------- AI: exact solver over the 252 possible hands ----------
 * A hand is a base-6 number of face counts, so «held dice + rolled dice» is a plain addition. */
const P6 = [1, 6, 36, 216, 1296, 7776];
const N_KEYS = 6 ** 6;
const keyOf = (dice) => dice.reduce((k, d) => k + P6[d - 1], 0);
let T = null;
const tables = () => {
	if (T) return T;
	const fact = [1, 1, 2, 6, 24, 120];
	const rolls = [0, 1, 2, 3, 4, 5].map((n) => {
		const out = [];
		const rec = (f, left, dice, p) => {
			if (f === 6) out.push([keyOf(dice) + left * P6[5], p / fact[left], dice.concat(Array(left).fill(6))]);
			else for (let i = 0; i <= left; i++) rec(f + 1, left - i, dice.concat(Array(i).fill(f)), p / fact[i]);
		};
		rec(1, n, [], fact[n] / 6 ** n);
		return out;
	});
	const hands = rolls[5].map(([key, , dice]) => {
		const holds = new Map();
		for (let m = 0; m < 32; m++) {
			const kept = dice.filter((_, i) => (m >> i) & 1);
			holds.set(keyOf(kept), 5 - kept.length);
		}
		return { key, val: evalHand(dice), holds: [...holds] };
	});
	return (T = { rolls, hands });
};
/* chance that a standing hand survives a perfect reply, per rank: [with face 1, + per face] (solved offline) */
const STAND = [[0, 0], [0, 0.007], [0.02, 0.024], [0.235, 0.033], [0.47, 0], [0.486, 0.038], [0.711, 0.035], [0.957, 0.007]];
const holdValue = (V, key, n) => {
	let x = 0;
	for (const [k, p] of tables().rolls[n]) x += p * V[key + k];
	return x;
};
/** noise = how far from perfect play a level is (0 = perfect). */
const NOISE = { easy: 2.4, medium: 0.5, hard: 0 }; // a careful casual player wins ~72% / 57% / 43% of best-of-3 matches
export function aiDecide(s, seat, level) {
	const left = ROLLS - s.rolls[seat];
	if (left === ROLLS) return { a: 'roll', hold: [0, 0, 0, 0, 0] };
	const { hands } = tables();
	const opp = s.done[1 - seat] ? evalHand(s.dice[1 - seat]) : null;
	let V = new Float64Array(N_KEYS);
	for (const x of hands) {
		const c = opp ? cmpHand(x.val, opp) : 0;
		V[x.key] = opp ? (c > 0 ? 1 : c === 0 ? 0.5 : 0) : STAND[x.val[0]][0] + STAND[x.val[0]][1] * (x.val[1] - 1);
	}
	const dice = s.dice[seat];
	const now = V[keyOf(dice)];
	for (let r = 1; r < left; r++) {
		const next = V.slice();
		for (const x of hands) for (const [k, n] of x.holds) next[x.key] = Math.max(next[x.key], holdValue(V, k, n));
		V = next;
	}
	const noise = NOISE[level] || 0;
	const fuzz = () => (noise ? (Math.random() - 0.5) * noise : 0);
	let best = now >= 1 ? 9 : now <= 0 ? -9 : now + fuzz(); // a won hand stands, a lost one never does
	let move = { a: 'stand' };
	const seen = new Set();
	for (let m = 0; m < 31; m++) {
		const hold = dice.map((_, i) => (m >> i) & 1);
		const kept = dice.filter((_, i) => hold[i]);
		const k = keyOf(kept);
		if (seen.has(k)) continue;
		seen.add(k);
		const v = holdValue(V, k, 5 - kept.length) + fuzz();
		if (v > best + 1e-9) {
			best = v;
			move = { a: 'roll', hold };
		}
	}
	return move;
}

/* ---------- drawing ---------- */
const FACE = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] }; // cube turn that shows a face
const LOCK = '<svg class="dp-die__lock" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 7V5.2a3 3 0 0 1 6 0V7" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3.2" y="7" width="9.6" height="6.6" rx="1.8" fill="currentColor"/></svg>';
const dieHtml = (i) => `<button type="button" class="dp-die is-blank" data-i="${i}" aria-pressed="false"><span class="dp-die__cube">${[1, 2, 3, 4, 5, 6].map((f) => `<i class="dp-f${f}"></i>`).join('')}</span>${LOCK}</button>`;
const CUP = '<svg class="dp-cup" viewBox="0 0 20 24" aria-hidden="true"><path class="dp-cup__tea" d="M5 8h10c0 2-1.6 3-1.6 5.200 0 2 1.300 2.800 1.200 5.300-.1 1.300-1 2-2.200 2H7.600c-1.200 0-2.100-.7-2.200-2-.1-2.500 1.200-3.300 1.200-5.300C6.600 11 5 10 5 8Z"/><path class="dp-cup__glass" d="M4 3c0 5.500 2.200 6.500 2.200 9.800S4.500 16 4.500 18.700C4.500 20.800 5.800 22 7.500 22h5c1.700 0 3-1.200 3-3.300 0-2.700-1.700-2.600-1.700-5.900S16 8.500 16 3Z"/></svg>';
/* ladder glyphs: five squares, equal shades = equal dice */
const GLYPH = { 1: 'aabcd', 2: 'aabbc', 3: 'aaabc', 5: 'aaabb', 6: 'aaaab', 7: 'aaaaa' };
const glyph = (r) => `<svg viewBox="0 0 48 12" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => (r === 4 ? `<rect x="${i * 10}" y="${8 - i * 2}" width="8" height="${4 + i * 2}" rx="1.500"/>` : `<rect x="${i * 10}" y="2" width="8" height="8" rx="2" class="g-${GLYPH[r][i]}"/>`)).join('')}</svg>`;

const LEVEL = { easy: 'آسان', medium: 'متوسط', hard: 'استاد قهوه‌خانه' };
const WIN_PTS = { easy: 150, medium: 400, hard: 800 };
const TIPS = [
	'سه عدد یکسان را نگه داشتن معمولاً بهتر از دنبال ردیف رفتن است.',
	'دو جفت داری؟ فقط تاس پنجم را بریز؛ شانس فول داری.',
	'وقتی نفر دوم هستی و جلو افتادی، همان‌جا بایست.',
];
const zero = () => [0, 0, 0, 0, 0];

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '4/5');
	stage.classList.add('dp-stage');
	const L = listeners();
	const ROLL_MS = api.reducedMotion ? 150 : 780;
	const REVEAL_MS = 2300;
	let mode = null;
	let s = null; // local / ai state (online: view.state)
	let view = null; // online view
	let hold = zero();
	let busy = false; // an online move is on its way
	let autoN = 0; // moves the time made (online)

	// what is on screen (follows the state through sync())
	let phase = 'live'; // live | rolling | reveal
	let shown = [zero(), zero()];
	let shownRolls = [0, 0];
	let shownScore = [0, 0];
	let shownTurn = 0;
	let lastHand = 0; // number of the last hand already revealed
	let rev = null; // hand being compared
	let revAt = 0; // when the comparison opened
	let pend = null; // my last roll: { seat, hold } → which dice tumble
	let aiHold = null; // dice the AI is about to keep
	let finished = false;
	let resolved = []; // online: result screen waits for the reveal

	// match stats (score, achievements, end-of-match hint)
	let bonus = 0;
	let lostHand = false;
	let best = null; // my best hand (five dice)
	let slip = ''; // what cost me a hand: 'behind' | 'early'
	let lastMove = null; // how my last turn ended: { behind, left }

	/* ---------- timers: one list, so a restart or destroy leaves nothing behind ---------- */
	const timers = new Set();
	const later = (ms, fn, wait = false) => {
		const id = setTimeout(() => {
			timers.delete(id);
			if (wait && (ui.layerOpen || document.hidden)) later(300, fn, true); // menu open / tab hidden: hold the show
			else fn();
		}, ms);
		timers.add(id);
	};
	const stopTimers = () => {
		timers.forEach(clearTimeout);
		timers.clear();
	};

	const ui = createMatchUI(stage, api, {
		ai: [
			{ id: 'easy', label: LEVEL.easy },
			{ id: 'medium', label: LEVEL.medium },
			{ id: 'hard', label: LEVEL.hard },
		],
		local: true,
		face: true,
		faceActs: [['.dp__actions [data-act="roll"]'], ['.dp__actions [data-act="stand"]']],
		online: true,
		clock: 30,
		options: [{ key: 'best_of', label: 'تعداد دست', choices: [[3, '۳ دست'], [5, '۵ دست'], [7, '۷ دست']], value: 3 }],
		seatLabel: (seat) => (seat === 0 ? 'تاس سفید' : 'تاس فیروزه‌ای'),
		summary: () => {
			const st = state();
			return st ? `دست ${fa(st.hand)}، نتیجه ${fa(st.score[bottom()])} به ${fa(st.score[1 - bottom()])}` : '';
		},
		activeSeat: (v) => (v.state && !v.state.over ? v.state.turn : null),
		onStart: (m) => {
			reset();
			mode = m;
			if (m.type === 'online') {
				view = m.view;
				adopt(view.state);
				return;
			}
			s = initState(Number(m.options && m.options.best_of) || 3, null);
			sync();
		},
		onRoomState: (v) => {
			if (!mode || mode.type !== 'online') return;
			const auto = v.state && v.state.auto;
			if (auto && auto.s === v.seat && auto.n !== autoN) hold = [...v.state.held[v.seat]]; // the time rolled for me: its choice, not mine
			autoN = auto ? auto.n : 0;
			view = v;
			sync();
		},
		onRoundResolved: () => new Promise((ok) => (phase === 'live' ? ok() : resolved.push(ok))),
		resultText: (v) => {
			const st = v.state;
			if (!st || !st.score) return null;
			const me = v.seat;
			const left = st.forfeit !== undefined && st.forfeit !== null;
			const score = `نتیجه دست‌ها: تو ${fa(st.score[me])}، حریف ${fa(st.score[1 - me])}.`;
			return {
				title: st.winner === me ? 'بردی!' : 'باختی',
				text: left ? `${st.forfeit === me ? 'بازی را ترک کردی.' : 'حریف بازی را ترک کرد.'} ${score}` : `${score}${best ? ` بهترین دستت: ${handName(best)}.` : ''}`,
			};
		},
		onMenu: () => {
			reset();
			sync();
			ui.players(defaultPlayers());
		},
	});

	const defaultPlayers = () => [
		{ name: 'تو', avatar: playerAvatar('me'), sub: 'تاس سفید', seat: 0 },
		{ name: 'حریف', avatar: playerAvatar({ player: 'dp-bot', avatar: { style: 'bot', hue: 172 } }), sub: 'تاس فیروزه‌ای', seat: 1 },
	];

	const reset = () => {
		stopTimers();
		mode = s = view = rev = pend = aiHold = best = lastMove = null;
		hold = zero();
		busy = false;
		phase = 'live';
		shown = [zero(), zero()];
		shownRolls = [0, 0];
		shownScore = [0, 0];
		shownTurn = 0;
		lastHand = bonus = 0;
		lostHand = finished = false;
		slip = '';
		resolved.splice(0).forEach((f) => f());
		api.setScore(0);
	};
	/** Take a state as already seen (rejoin / resume): no replayed animation. */
	const adopt = (st) => {
		if (!st || !st.dice) return render();
		shown = st.dice.map((d) => [...d]);
		shownRolls = [...st.rolls];
		shownScore = [...st.score];
		lastHand = st.last ? st.last.hand : 0;
		sync();
	};

	/* ---------- DOM ---------- */
	const row = (key) => `<div class="dp__row" data-row="${key}">
			<div class="dp__who"><b data-name></b><span class="dp__cups" data-cups></span></div>
			<div class="dp__dice" data-dice>${[0, 1, 2, 3, 4].map(dieHtml).join('')}</div>
			<p class="dp__rank" data-rank></p>
		</div>`;
	const wrap = h(`<div class="dp"><div class="dp__in">
		<div class="dp__table">
			${row('top')}
			<p class="dp__msg" data-msg aria-live="polite"><b></b><span></span></p>
			${row('me')}
		</div>
		<ul class="dp__ladder" aria-label="رده دست‌ها از ضعیف به قوی">
			<li class="dp__lt"><span>ضعیف به قوی</span><span>قوی‌ترین، بالا</span></li>
			${RANKS.slice(1).map((r, i) => `<li data-r="${i + 1}">${glyph(i + 1)}<span>${r}</span></li>`).join('')}
		</ul>
		<div class="dp__actions">
			<button type="button" class="dp__btn dp__btn--roll" data-act="roll"><span></span><kbd>Space</kbd></button>
			<button type="button" class="dp__btn dp__btn--stand" data-act="stand"><span>بایست</span><kbd>S</kbd></button>
		</div>
	</div></div>`);
	wrap.classList.toggle('is-touch', !!api.touch);
	ui.board.appendChild(wrap);
	const $ = (q) => wrap.querySelector(q);
	const rowEls = ['me', 'top'].map((k) => {
		const el = $(`[data-row="${k}"]`);
		return { el, name: el.querySelector('[data-name]'), cups: el.querySelector('[data-cups]'), rank: el.querySelector('[data-rank]'), dice: [...el.querySelectorAll('.dp-die')], rot: [0, 1, 2, 3, 4].map(() => [0, 0]) };
	});
	const ladder = [...wrap.querySelectorAll('[data-r]')];
	const msgB = $('[data-msg] b');
	const msgS = $('[data-msg] span');
	const btnRoll = $('[data-act="roll"]');
	const btnStand = $('[data-act="stand"]');
	const put = (el, t) => el.textContent !== t && (el.textContent = t);

	/* seat 0 sits at the bottom, except online where it is always me */
	const isOnline = () => !!mode && mode.type === 'online';
	const bottom = () => (isOnline() && view ? view.seat : 0);
	const rowOf = (seat) => rowEls[seat === bottom() ? 0 : 1];
	const state = () => (isOnline() ? view && view.state : s);
	const canAct = () => {
		const st = state();
		if (!mode || !st || !st.dice || st.over || busy || phase !== 'live' || ui.layerOpen || st.done[st.turn]) return false;
		return mode.type === 'local' || st.turn === bottom();
	};
	const canHold = () => canAct() && state().rolls[state().turn] > 0;
	const seatName = (seat) => {
		if (mode && mode.type === 'local') return seat === 0 ? 'سفید' : 'فیروزه‌ای';
		if (seat === bottom()) return 'تو';
		return mode && mode.type === 'ai' ? 'هوش مصنوعی' : 'حریف';
	};

	/** Set a die to a value; `spin` tumbles it there. */
	const setDie = (r, i, v, spin) => {
		const el = r.dice[i];
		el.classList.toggle('is-blank', !v);
		if (!v) return;
		const cube = el.firstElementChild;
		const [fx, fy] = FACE[v];
		const rot = r.rot[i];
		if (spin && !api.reducedMotion) {
			rot[0] = Math.round(rot[0] / 360) * 360 + 360;
			rot[1] = Math.round(rot[1] / 360) * 360 + 360 * (i % 2 ? 1 : -1);
			el.style.setProperty('--t', `${520 + i * 60}ms`);
			el.animate([{ translate: '0 0' }, { translate: '0 -32%', easing: 'ease-in' }, { translate: '0 0', offset: 0.62 }, { translate: '0 -8%', offset: 0.78 }, { translate: '0 0' }], { duration: 520 + i * 60, easing: 'ease-out' });
		} else {
			rot[0] = rot[1] = 0;
			el.style.setProperty('--t', '0ms');
		}
		cube.style.transform = `translateZ(calc(var(--d) / -2)) rotateX(${rot[0] + fx}deg) rotateY(${rot[1] + fy}deg)`;
	};

	/** A few sparks around a row (good hand / won hand). */
	const burst = (r) => {
		if (api.reducedMotion) return;
		for (let i = 0; i < 12; i++) {
			const p = document.createElement('i');
			p.className = 'dp__spark';
			p.style.insetInlineStart = `${12 + i * 7}%`;
			r.el.appendChild(p);
			const a = (i % 2 ? -1 : 1) * (10 + Math.random() * 26);
			p.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${a}px, ${-30 - Math.random() * 40}px) scale(0.3)`, opacity: 0 }], { duration: 600 + Math.random() * 350, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => p.remove();
		}
	};
	const floatText = (r, text) => {
		const p = document.createElement('b');
		p.className = 'dp__float';
		p.textContent = text;
		r.el.appendChild(p);
		p.animate([{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { transform: 'translateY(-16px)', opacity: 0 }], { duration: 1500 }).onfinish = () => p.remove();
	};

	/* ---------- render ---------- */
	const message = (st) => {
		if (!st || !st.dice) return ['پنج تاس، سه بار ریختن', 'بهترین دست می‌برد'];
		if (rev) {
			const w = rev.winner;
			const line = `${seatName(0)}: ${handName(rev.dice[0])}، ${seatName(1)}: ${handName(rev.dice[1])}`;
			if (w === 'draw') return ['مساوی! این دست حساب نیست', line];
			if (mode.type === 'local') return [`این دست مال ${seatName(w)} است`, line];
			return [w === bottom() ? 'این دست مال توست!' : `این دست را ${seatName(w)} برد`, line];
		}
		if (st.over) return ['پایان مسابقه', ''];
		if (phase === 'rolling') return ['تاس‌ها در هوا…', ''];
		const t = st.turn;
		const mine = mode.type === 'local' || t === bottom();
		const r = st.rolls[t];
		const opp = st.done[1 - t] ? st.dice[1 - t] : null;
		if (!mine) {
			const doing = aiHold ? 'این تاس‌ها را نگه می‌دارد' : mode.type === 'ai' ? 'هوش مصنوعی فکر می‌کند…' : 'حریف تاس می‌ریزد…';
			return [doing, opp ? `باید از ${handName(opp)} تو جلو بزند` : ''];
		}
		const who = mode.type === 'local' ? `نوبت ${seatName(t)}` : 'نوبت توست';
		if (!r) return [`${who}؛ تاس بریز`, opp ? `باید از ${handName(opp)} بهتر بسازی` : `دست ${fa(st.hand)}، برد با ${fa(st.need)} دست`];
		if (hold.every(Boolean)) return ['هر پنج تاس را نگه داشته‌ای', 'بایست، یا یکی را آزاد کن و دوباره بریز'];
		if (opp) {
			const c = cmpHand(evalHand(st.dice[t]), evalHand(opp));
			if (c > 0) return ['جلو افتادی!', 'بایست تا این دست را ببری'];
			return [c ? `هنوز عقبی؛ ${handName(opp)} را بزن` : 'مساوی هستید', 'تاس‌های خوب را نگه دار و دوباره بریز'];
		}
		return ['روی تاس‌های خوب بزن تا بمانند', api.touch ? 'بعد بقیه را دوباره بریز' : 'یا کلید ۱ تا ۵؛ بعد بقیه را دوباره بریز'];
	};

	const render = () => {
		const st = state();
		const ready = !!(st && st.dice);
		const live = canHold();
		const ranks = [0, 0];
		for (const seat of [0, 1]) {
			const r = rowOf(seat);
			const dice = shown[seat];
			const rolling = phase === 'rolling' && shownTurn === seat;
			const mineLive = live && st.turn === seat;
			const val = dice[0] && !rolling ? evalHand(dice) : null;
			const held = mineLive ? hold : rev ? zero() : phase === 'rolling' && pend && pend.seat === seat ? pend.hold : seat === 1 && aiHold ? aiHold : ready && isOnline() && seat !== bottom() && !st.done[seat] ? st.held[seat] : zero();
			ranks[seat] = val ? val[0] : 0;
			r.el.classList.toggle('is-s1', seat === 1);
			r.el.classList.toggle('is-turn', ready && !rev && !st.over && shownTurn === seat);
			r.el.classList.toggle('is-win', !!rev && rev.winner === seat);
			r.el.classList.toggle('is-lose', !!rev && rev.winner === 1 - seat);
			r.el.classList.toggle('is-busy', busy && seat === bottom());
			r.dice.forEach((b, i) => {
				const v = dice[i];
				// dice that make the hand (pairs and better; a straight uses all five)
				const part = !!val && val[0] > 0 && (val[0] === 4 || dice.filter((d) => d === v).length > 1);
				b.classList.toggle('is-held', !!held[i]);
				b.classList.toggle('is-part', part);
				b.classList.toggle('is-live', mineLive);
				b.setAttribute('aria-disabled', String(!mineLive));
				b.tabIndex = mineLive ? 0 : -1;
				b.setAttribute('aria-pressed', String(!!held[i]));
				b.setAttribute('aria-label', v ? `تاس ${fa(i + 1)}: ${fa(v)}${held[i] ? '، نگه‌داشته' : ''}` : `تاس ${fa(i + 1)}، هنوز ریخته نشده`);
			});
			put(r.name, ready ? seatName(seat) : seat ? 'حریف' : 'تو');
			put(r.rank, val ? handName(dice) : '');
			const need = ready ? st.need : 2;
			const cups = `${need}:${shownScore[seat]}`;
			if (r.cups.dataset.v !== cups) {
				r.cups.dataset.v = cups;
				r.cups.innerHTML = CUP.repeat(need);
				[...r.cups.children].forEach((c, i) => c.classList.toggle('is-full', i < shownScore[seat]));
				r.cups.setAttribute('role', 'img');
				r.cups.setAttribute('aria-label', `${fa(shownScore[seat])} برد از ${fa(need)}`);
			}
		}
		ladder.forEach((li, i) => {
			li.classList.toggle('is-me', ranks[bottom()] === i + 1);
			li.classList.toggle('is-op', ranks[1 - bottom()] === i + 1);
		});
		wrap.dataset.b = String(bottom());
		const [b, sub] = message(st);
		put(msgB, b);
		put(msgS, sub);
		msgB.parentNode.classList.toggle('is-rev', !!rev);

		const act = canAct();
		const n = ready ? st.rolls[st.turn] : 0;
		const off = (el, v) => el.setAttribute('aria-disabled', String(v));
		off(btnRoll, !act || n >= ROLLS || (n > 0 && hold.every(Boolean)));
		off(btnStand, !act || n < 1);
		put(btnRoll.firstElementChild, act && n > 0 ? `دوباره بریز (${fa(ROLLS - n)} مانده)` : 'ریختن تاس');

		if (mode && ready && !isOnline()) {
			// online: match.js draws the players bar
			const bot = { player: 'dp-bot-' + (mode.level || ''), avatar: { style: 'bot', hue: mode.level === 'hard' ? 340 : mode.level === 'medium' ? 265 : 172 } };
			const av = (seat) => (mode.type === 'ai' ? (seat ? playerAvatar(bot) : playerAvatar('me')) : playerAvatar({ player: 'dp-local-' + seat, avatar: { style: 'blocks', hue: seat ? 172 : 32 } }));
			const key = [mode.type, mode.level, st.over, shownTurn, shownScore].join();
			if (render.bar !== key) ui.players([0, 1].map((seat) => ({ name: seatName(seat), avatar: av(seat), sub: seat ? 'تاس فیروزه‌ای' : 'تاس سفید', seat })), st.over ? null : shownTurn, [...shownScore, 0]);
			render.bar = key;
		} else render.bar = '';
		if (mode && ready && phase !== 'reveal' && !(st.over && phase === 'live')) {
			const mine = mode.type === 'local' || shownTurn === bottom();
			ui.status(mode.type === 'local' ? `نوبت ${seatName(shownTurn)}` : mine ? 'نوبت توست' : `نوبت ${seatName(shownTurn)}`, mine ? 'turn' : '');
		}
	};

	/* ---------- the show: bring the screen to the current state ---------- */
	const sync = () => {
		if (phase !== 'live') return; // picked up again when the running animation ends
		const st = state();
		if (!st || !st.dice) return render();
		if (!st.last && lastHand) {
			// online rematch: a fresh match in the same room
			lastHand = 0;
			best = rev = null;
			lostHand = false;
			shownScore = [0, 0];
		}
		const ended = st.last && st.last.hand !== lastHand ? st.last : null;
		const target = ended ? ended.dice : st.dice;
		const spin = [0, 1].map((p) =>
			target[p].map((v, i) => {
				if (!v) return false;
				if (pend && pend.seat === p) return !pend.hold[i];
				if (ended) return v !== shown[p][i];
				return st.rolls[p] !== shownRolls[p] && st.rolls[p] > 0 && !st.held[p][i];
			})
		);
		const roller = spin[0].some(Boolean) ? 0 : spin[1].some(Boolean) ? 1 : -1;
		if (!ended && st.rolls[st.turn] === 0) hold = zero();
		if (!st.over || ended) rev = null;
		shown = target.map((d) => [...d]);
		shownRolls = ended ? [0, 0] : [...st.rolls];
		aiHold = null;
		[0, 1].forEach((p) => shown[p].forEach((v, i) => setDie(rowOf(p), i, v, spin[p][i])));
		if (!ended && roller < 0) {
			shownTurn = st.turn;
			shownScore = [...st.score];
			resolved.splice(0).forEach((f) => f());
			render();
			return next();
		}
		phase = 'rolling';
		if (roller >= 0) shownTurn = roller;
		render();
		later(roller >= 0 ? ROLL_MS : 250, () => {
			pend = null;
			if (roller >= 0) api.sfx('click');
			if (ended) return reveal(ended);
			phase = 'live';
			if (roller >= 0 && evalHand(shown[roller])[0] >= 4) {
				api.sfx('coin');
				burst(rowOf(roller));
			}
			sync();
		});
	};

	const reveal = (last) => {
		phase = 'reveal';
		lastHand = last.hand;
		rev = last;
		revAt = performance.now();
		const st = state();
		if (st) shownScore = [...st.score];
		account(last);
		render();
		ui.status('');
		later(REVEAL_MS, endReveal, !isOnline());
	};
	/** Tap / Space moves on, but not by the same quick tap that ended the hand. */
	const skip = () => {
		if (!ui.layerOpen && performance.now() - revAt > 700) endReveal();
	};
	const endReveal = () => {
		if (phase !== 'reveal') return;
		stopTimers();
		phase = 'live';
		resolved.splice(0).forEach((f) => f());
		const st = state();
		if (st && st.over) {
			render();
			return next();
		}
		rev = null;
		sync();
	};

	/** Score, achievements and end-of-match stats of a finished hand. */
	const account = (last) => {
		const me = bottom();
		const w = last.winner;
		const r = last.rank[me];
		if (mode.type !== 'local') {
			if (r === 4) api.unlock('straight');
			if (r === 5) api.unlock('full');
			if (r === 7) api.unlock('five');
			if (!best || cmpHand(evalHand(last.dice[me]), evalHand(best)) > 0) best = [...last.dice[me]];
			if (w === 1 - me) {
				lostHand = true;
				if (lastMove && lastMove.behind) slip = 'behind';
				else if (lastMove && lastMove.left && r < 3 && !slip) slip = 'early';
			}
			if (w === me && mode.type === 'ai' && r) {
				bonus = Math.min(600, bonus + r * 20);
				api.setScore(bonus);
				floatText(rowOf(me), `+${fa(r * 20)}`);
			}
		}
		lastMove = null;
		if (w !== 'draw') burst(rowOf(w));
		api.sfx(w === 'draw' ? 'flip' : w === me || mode.type === 'local' ? 'coin' : 'wrong');
	};

	/** What follows once the screen shows the current state. */
	const next = () => {
		if (!mode || !s || isOnline()) {
			const st = state();
			if (isOnline() && st && st.over) ui.status(st.winner === bottom() ? 'بردی!' : 'باختی', st.winner === bottom() ? 'win' : 'loss');
			return;
		}
		if (s.over) return finishLocal();
		if (mode.type === 'ai' && s.turn === 1) aiTurn();
	};

	const aiTurn = () => {
		stopTimers();
		later(
			s.rolls[1] === 0 ? 450 : 600,
			() => {
				const m = aiDecide(s, 1, mode.level);
				if (m.a === 'roll' && m.hold.some(Boolean)) {
					aiHold = m.hold;
					render();
					later(550, () => play(1, m), true);
				} else play(1, m);
			},
			true
		);
	};

	const play = (seat, m) => {
		if (m.a === 'roll') pend = { seat, hold: s.rolls[seat] ? [...m.hold] : zero() };
		if (!localMove(s, seat, m)) return void (pend = null);
		api.sfx(m.a === 'roll' ? 'flip' : 'click');
		sync();
		api.save && api.save();
	};

	const hint = (won) => {
		if (won) return mode.level === 'hard' ? 'بار بعد مسابقه ۷ دستی را امتحان کن.' : `حالا نوبت سطح «${LEVEL[mode.level === 'easy' ? 'medium' : 'hard']}» است.`;
		if (slip === 'behind') return 'وقتی حریف جلوتر است نایست؛ تا بار سوم بریز.';
		if (slip === 'early') return 'با دست ضعیف زود نایست؛ هنوز ریختن داشتی.';
		return TIPS[s.hand % 3];
	};
	const finishLocal = () => {
		if (finished) return;
		finished = true;
		stopTimers();
		const st = s;
		const again = () => {
			const m = mode;
			reset();
			mode = m;
			s = initState(st.best_of, st);
			sync();
			api.save && api.save();
		};
		if (mode.type === 'local') {
			ui.status(`${seatName(st.winner)} برد!`, 'win');
			later(700, () => ui.result({ title: `${seatName(st.winner)} برد!`, text: `نتیجه دست‌ها: سفید ${fa(st.score[0])}، فیروزه‌ای ${fa(st.score[1])}.`, tone: 'win', onPrimary: again }), true);
			return;
		}
		const lvl = mode.level;
		const won = st.winner === 0;
		const text = `${fa(st.score[0])} به ${fa(st.score[1])} ${won ? 'بردی' : 'باختی'}؛ سطح «${LEVEL[lvl]}». بهترین دستت: ${handName(best || st.dice[0])}. ${hint(won)}`;
		ui.status(won ? 'بردی!' : 'هوش مصنوعی برد', won ? 'win' : 'loss');
		if (won) {
			api.unlock('win_ai');
			if (!lostHand) api.unlock('sweep');
			api.sfx('level');
			const pts = Math.round(WIN_PTS[lvl] * (st.best_of >= 5 ? 1.5 : 1) + bonus);
			later(700, () => api.over({ score: pts, meta: { mode: lvl, result: 'win', summary: text } }), true);
		} else {
			api.sfx('over');
			api.setScore(0); // only a won match scores
			later(700, () => ui.result({ title: 'باختی', text, tone: 'loss', onPrimary: again }), true);
		}
	};

	/* ---------- my moves ---------- */
	const act = async (a) => {
		if (phase === 'reveal') return skip();
		if (!canAct()) return;
		const st = state();
		const t = st.turn;
		const n = st.rolls[t];
		if (a === 'roll' ? n >= ROLLS || (n > 0 && hold.every(Boolean)) : n < 1) return;
		const move = a === 'roll' ? { a, hold: n ? [...hold] : zero() } : { a };
		if (navigator.vibrate && api.touch) navigator.vibrate(a === 'roll' ? 14 : 6);
		if (a === 'stand') lastMove = { left: ROLLS - n, behind: !!st.done[1 - t] && cmpHand(evalHand(st.dice[t]), evalHand(st.dice[1 - t])) < 0 };
		else lastMove = null;
		if (!isOnline()) return play(t, move);

		const room = ui.room;
		if (!room) return;
		busy = true;
		if (a === 'roll') pend = { seat: t, hold: move.hold };
		api.sfx(a === 'roll' ? 'flip' : 'click');
		render();
		const res = await room.move(move).catch(() => null);
		if (ui.room !== room || !isOnline()) return; // left the room meanwhile
		busy = false;
		if (!res || !res.ok) {
			pend = null;
			api.sfx('wrong');
		}
		if (room.view) view = room.view;
		phase === 'live' ? sync() : render();
	};
	const toggle = (i) => {
		if (phase === 'reveal') return skip();
		if (!canHold()) return;
		hold[i] = hold[i] ? 0 : 1;
		api.sfx('click');
		render();
	};

	L.on(wrap, 'click', (e) => {
		const d = e.target.closest('.dp-die');
		if (d && d.classList.contains('is-live')) return toggle(Number(d.dataset.i));
		const b = e.target.closest('[data-act]');
		if (b) act(b.dataset.act);
		else if (phase === 'reveal') skip();
	});
	L.on(window, 'keydown', (e) => {
		if (!api.running || !mode || ui.layerOpen || e.ctrlKey || e.metaKey || e.altKey) return;
		const el = e.target.closest ? e.target : document.body;
		if (el.closest('input, textarea, select, dialog')) return;
		const go = e.key === ' ' || e.key === 'Enter';
		// a control reached with Tab keeps its own Enter / Space
		const ctl = go && el.closest('button, a, summary');
		if (ctl && ctl.matches(':focus-visible')) {
			if (!wrap.contains(ctl)) return;
			e.preventDefault();
			if (!e.repeat) ctl.click();
			return;
		}
		const d = ['12345', '۱۲۳۴۵', '١٢٣٤٥'].map((k) => k.indexOf(e.key)).find((k) => k >= 0);
		const stand = e.code === 'KeyS' || e.key === 'س';
		if (!go && !stand && d === undefined) return;
		e.preventDefault();
		if (e.repeat) return; // a held key must not burn all three rolls
		if (go) act('roll');
		else if (stand) act('stand');
		else toggle(d);
	});

	sync();
	ui.players(defaultPlayers());

	const inst = {
		noAutoPause: true,
		serialize() {
			if (!mode || isOnline() || !s || finished) return null;
			return { s, b: bonus, l: lostHand, h: lastHand, k: hold, m: best, p: slip };
		},
		restore(d) {
			if (!d || !mode || isOnline() || !d.s || !Array.isArray(d.s.dice) || d.s.dice.length !== 2) return;
			const m = mode;
			reset();
			mode = m;
			s = d.s;
			bonus = Number(d.b) || 0;
			lostHand = !!d.l;
			best = Array.isArray(d.m) ? d.m : null;
			slip = d.p || '';
			if (s.over && d.h === undefined) return void finishLocal();
			// a hand that ended just before the page closed is compared again (and counted once)
			lastHand = d.h === undefined ? (s.last ? s.last.hand : 0) : Number(d.h) || 0;
			const open = s.last && s.last.hand !== lastHand ? s.last : null;
			shown = (open ? open.dice : s.dice).map((x) => [...x]);
			shownRolls = [...s.rolls];
			shownScore = s.score.map((n, i) => n - (open && open.winner === i ? 1 : 0));
			api.setScore(bonus);
			if (Array.isArray(d.k) && d.k.length === 5) hold = d.k.map((v) => (v ? 1 : 0));
			sync();
		},
		start(opts = {}) {
			reset();
			ui.start(opts);
		},
		pause() {},
		resume() {},
		destroy() {
			reset();
			L.off();
			ui.destroy();
			stage.classList.remove('dp-stage');
		},
	};
	stage.kmprDebug = inst; // read-only QC hook
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
