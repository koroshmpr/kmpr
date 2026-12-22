/**
 * «حکم» — the Persian trick-taking card game: you + an AI partner against two AI players.
 * Rules: the first ace dealt makes the first hakem; the hakem sees 5 cards, names trump, then 4 + 4 more are
 * dealt. Play runs to the right (counter-clockwise), suit must be followed, first team to 7 tricks wins the
 * round: 1 point, 7-0 («کُت») 2 points, 3 when the hakem's own team is shut out. A winning hakem stays,
 * otherwise the player on the right becomes hakem.
 * Card = suit * 13 + rank (rank 0..12 = 2..A). Seats: 0 you, 1 right, 2 partner, 3 left; team = seat & 1.
 * The AI only ever receives viewOf(): its own hand + what was played face-up (never the hidden hands).
 */
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { fa, listeners, shuffle } from '../lib/util.js';

/* ================= rules (pure) ================= */
const suitOf = (c) => (c / 13) | 0;
const rankOf = (c) => c % 13;
const DECK = Array.from({ length: 52 }, (_, i) => i);
const team = (s) => s & 1;

/** Cards of `hand` that may be played on `trick` ([{ s, c }]). */
function legalOf(hand, trick) {
	if (!trick.length) return hand;
	const led = suitOf(trick[0].c);
	const same = hand.filter((c) => suitOf(c) === led);
	return same.length ? same : hand;
}
/** Does card b beat a (a is currently winning)? */
const beats = (b, a, trump) => (suitOf(b) === suitOf(a) ? b > a : suitOf(b) === trump);
/** Index of the winning card in a trick. */
function winnerOf(trick, trump) {
	let w = 0;
	for (let i = 1; i < trick.length; i++) if (beats(trick[i].c, trick[w].c, trump)) w = i;
	return w;
}
/** Points for a finished round. */
const roundPoints = (won, hakem) => {
	const w = won[0] > won[1] ? 0 : 1;
	return { w, kot: won[1 - w] === 0, pts: won[1 - w] ? 1 : team(hakem) === w ? 2 : 3 };
};
/** Pick trump from the first five cards. */
function chooseTrump(five) {
	const sc = [0, 0, 0, 0];
	five.forEach((c) => (sc[suitOf(c)] += 4 + Math.max(0, rankOf(c) - 8)));
	return sc.indexOf(Math.max(...sc));
}

/* ================= AI ================= */
/** Everything seat `s` is allowed to know. `played` = 52 flags, `voids` = suits a seat failed to follow. */
const viewOf = (st, s) => ({ me: s, hand: st.hands[s].slice(), trump: st.trump, hakem: st.hakem, trick: st.trick.map((x) => ({ s: x.s, c: x.c })), played: st.played.slice(), voids: st.voids.map((v) => v.slice()), won: st.won.slice() });

/** Rule-of-thumb player. memory=false → only aces are known to be masters (easy level). */
function heuristic(v, memory = true) {
	const { hand, trick, trump, played, voids, me } = v;
	const legal = legalOf(hand, trick);
	if (legal.length === 1) return legal[0];
	const mine = new Uint8Array(52);
	const len = [0, 0, 0, 0];
	for (const c of hand) ((mine[c] = 1), len[suitOf(c)]++);
	/** No higher card of the suit is still in another hand. */
	const master = (c) => {
		if (!memory) return rankOf(c) === 12;
		for (let x = c + 1; suitOf(x) === suitOf(c) && x < 52; x++) if (!played[x] && !mine[x]) return false;
		return true;
	};
	let out = 13 - len[trump]; // trumps still outside my hand
	for (let c = trump * 13; c < trump * 13 + 13; c++) if (played[c]) out--;
	if (!memory) out = 13;
	const low = (list) => list.reduce((a, c) => (rankOf(c) < rankOf(a) ? c : a));
	const high = (list) => list.reduce((a, c) => (rankOf(c) > rankOf(a) ? c : a));
	const R = (me + 1) & 3;
	const P = (me + 2) & 3;
	const L = (me + 3) & 3;

	if (!trick.length) {
		let best = legal[0];
		let bs = -1e9;
		for (const c of legal) {
			const s = suitOf(c);
			const r = rankOf(c);
			let sc;
			if (s === trump) {
				if (out <= 0) sc = 2 - r * 0.1; // nobody else has trump: keep it to ruff
				else if (master(c)) sc = len[trump] >= 4 ? 34 + r * 0.1 : 9;
				else sc = len[trump] >= 5 ? 12 - r * 0.2 : -6 - r;
			} else {
				const cut = memory && out > 0 ? (voids[R][s] && !voids[R][trump] ? 1 : 0) + (voids[L][s] && !voids[L][trump] ? 1 : 0) : 0;
				if (master(c)) sc = 40 - cut * 34 - len[s] + r * 0.1;
				else {
					sc = 10 - r * 0.9 + (len[s] === 1 && len[trump] ? 5 : 0);
					if (r >= 9 && len[s] < 4) sc -= 5; // do not walk an unprotected honour into the ace
					if (memory && out > 0 && voids[P][s] && !voids[P][trump]) sc += 16 - cut * 9; // partner can ruff
				}
			}
			if (sc > bs) ((bs = sc), (best = c));
		}
		return best;
	}

	const wi = winnerOf(trick, trump);
	const top = trick[wi].c;
	const partner = trick[wi].s === P;
	const last = trick.length === 3;
	const led = suitOf(trick[0].c);
	const win = legal.filter((c) => beats(c, top, trump));
	const discard = () => {
		let best = legal[0];
		let bs = 1e9;
		for (const c of legal) {
			const s = suitOf(c);
			let sc = rankOf(c) + (s === trump ? 30 : 0) + (master(c) ? 12 : 0);
			if (s !== trump && len[trump]) sc += len[s] * 0.6; // shorten a side suit to ruff later
			if (s !== trump && rankOf(c) < 11 && len[s] === 2 && legal.some((x) => suitOf(x) === s && rankOf(x) === 11)) sc += 4; // guard the king
			if (sc < bs) ((bs = sc), (best = c));
		}
		return best;
	};
	const next = R; // the opponent still to play after me (if any)
	if (suitOf(legal[0]) === led && legal.every((c) => suitOf(c) === led)) {
		// following suit
		if (!win.length || (partner && (last || master(top) || suitOf(top) !== led))) return low(legal);
		if (last) return low(win);
		const h = high(win);
		if (partner) return master(h) && rankOf(h) - rankOf(top) > 2 && !(memory && voids[next][led]) ? h : low(legal);
		if (master(h)) return h;
		return trick.length === 2 ? h : low(legal); // third hand high, second hand low
	}
	// void in the led suit
	const trumps = win.filter((c) => suitOf(c) === trump);
	if (!trumps.length) return discard();
	if (partner) {
		// never cut the partner when the trick is already safe
		if (last || suitOf(top) === trump || master(top) || rankOf(top) >= 10 || trick.length < 2) return discard();
		return memory && !voids[next][led] && rankOf(top) >= 7 ? discard() : low(trumps);
	}
	if (!last && memory && voids[next][led] && !voids[next][trump] && out > 0) {
		// the next opponent can over-ruff: use a master trump if it is cheap to do so
		const m = trumps.filter(master);
		if (m.length) return low(m);
	}
	return low(trumps);
}

/** Random deal of the unseen cards that fits everything seen so far (counts + shown voids). */
function sampleHands(v) {
	const inTrick = [0, 0, 0, 0];
	v.trick.forEach((x) => (inTrick[x.s] = 1));
	const base = v.hand.length; // I am to move, so everybody not in the trick yet holds as many cards
	const pool = DECK.filter((c) => !v.played[c] && !v.hand.includes(c));
	const others = [1, 2, 3].map((d) => (v.me + d) & 3);
	for (let tries = 0; tries < 12; tries++) {
		const hands = [[], [], [], []];
		hands[v.me] = v.hand.slice();
		const room = [0, 0, 0, 0];
		others.forEach((s) => (room[s] = base - inTrick[s]));
		const free = tries < 11;
		const can = (s, c) => room[s] > 0 && (!free || !v.voids[s][suitOf(c)]);
		const opts = (c) => others.filter((s) => !v.voids[s][suitOf(c)]).length;
		const list = shuffle(pool).sort((a, b) => opts(a) - opts(b));
		let ok = true;
		for (const c of list) {
			let total = 0;
			for (const s of others) if (can(s, c)) total += room[s];
			if (!total) {
				ok = false;
				break;
			}
			let r = Math.random() * total;
			let to = -1;
			for (const s of others)
				if (can(s, c)) {
					to = s;
					r -= room[s];
					if (r < 0) break;
				}
			hands[to].push(c);
			room[to]--;
		}
		if (ok) return hands;
	}
	return null;
}

/** Hard level: play every candidate out on plausible deals and keep the best average. */
function search(v, samples, budget) {
	const legal = legalOf(v.hand, v.trick);
	if (legal.length === 1) return legal[0];
	// neighbours in the same suit are the same card for this trick
	const cand = legal.slice().sort((a, b) => a - b).filter((c, i, a) => {
		if (!i || suitOf(a[i - 1]) !== suitOf(c)) return true;
		for (let x = a[i - 1] + 1; x < c; x++) if (!v.played[x] || v.trick.some((t) => t.c === x)) return true;
		return false;
	});
	if (cand.length === 1) return cand[0];
	const guess = heuristic(v);
	const sum = cand.map((c) => (c === guess ? 0.02 : 0));
	const t0 = performance.now();
	let n = 0;
	for (; n < samples && (n < 6 || performance.now() - t0 < budget); n++) {
		const deal = sampleHands(v);
		if (!deal) break;
		cand.forEach((c, i) => (sum[i] += playOut(v, deal, c)));
	}
	return n ? cand[sum.indexOf(Math.max(...sum))] : guess;
}
function playOut(v, deal, first) {
	const st = { hands: deal.map((h) => h.slice()), trump: v.trump, hakem: v.hakem, trick: v.trick.slice(), played: v.played.slice(), voids: v.voids.map((x) => x.slice()), won: v.won.slice() };
	let s = v.me;
	let c = first;
	for (;;) {
		put(st, s, c);
		if (st.trick.length === 4) {
			s = st.trick[winnerOf(st.trick, st.trump)].s;
			st.won[team(s)]++;
			st.trick = [];
			if (st.won[team(s)] === 7 || !st.hands[s].length) break;
		} else s = (s + 1) & 3;
		c = heuristic({ me: s, hand: st.hands[s], trump: st.trump, trick: st.trick, played: st.played, voids: st.voids });
	}
	const r = roundPoints(st.won, st.hakem);
	const mine = r.w === team(v.me) ? 1 : -1;
	return mine * r.pts + (st.won[team(v.me)] - st.won[1 - team(v.me)]) * 0.04;
}
/** Move a card from a hand to the trick and record what everybody learns from it. */
function put(st, s, c) {
	const h = st.hands[s];
	h.splice(h.indexOf(c), 1);
	if (st.trick.length && suitOf(st.trick[0].c) !== suitOf(c)) st.voids[s][suitOf(st.trick[0].c)] = 1;
	st.trick.push({ s, c });
	st.played[c] = 1;
}
/** level: easy | medium | hard — always gets a view, never the state. */
function decide(v, level, samples = 48, budget = 28) {
	if (level === 'hard') return search(v, samples, budget);
	if (level === 'easy' && Math.random() < 0.22) {
		// a beginner's slip: a random legal card, but never a trump on the partner's trick
		const legal = legalOf(v.hand, v.trick);
		const own = v.trick.length && v.trick[winnerOf(v.trick, v.trump)].s === ((v.me + 2) & 3);
		const ok = own ? legal.filter((c) => suitOf(c) !== v.trump) : legal;
		return (ok.length ? ok : legal)[Math.floor(Math.random() * (ok.length || legal.length))];
	}
	return heuristic(v, level !== 'easy');
}
const emptyRound = () => ({ trick: [], played: new Array(52).fill(0), voids: [0, 1, 2, 3].map(() => [0, 0, 0, 0]), won: [0, 0] });

/** Test hook: the pure rules, without any DOM. */
export const _rules = { suitOf, rankOf, legalOf, beats, winnerOf, roundPoints, chooseTrump, viewOf, heuristic, sampleHands, decide, put, emptyRound, DECK };

/* ================= drawing ================= */
const SUITS = [
	{ name: 'پیک', d: 'M12 2C8.5 6.6 3.5 9.5 3.5 14a4.3 4.3 0 0 0 7.3 3.1C10.6 19.3 9.8 20.9 8.3 22h7.4c-1.5-1.1-2.3-2.7-2.5-4.9A4.3 4.3 0 0 0 20.5 14C20.5 9.5 15.5 6.6 12 2Z' },
	{ name: 'دل', d: 'M12 21.5C7 17 2.5 13.3 2.5 8.6A5 5 0 0 1 12 6.3a5 5 0 0 1 9.5 2.3c0 4.7-4.5 8.4-9.5 12.9Z' },
	{ name: 'گشنیز', d: 'M12 2.5a4.5 4.5 0 0 0-3.9 6.75A4.5 4.5 0 1 0 10.9 16.2C10.7 18.9 9.9 20.8 8.3 22h7.4c-1.6-1.2-2.4-3.1-2.6-5.8A4.5 4.5 0 1 0 15.9 9.25 4.5 4.5 0 0 0 12 2.5Z' },
	{ name: 'خشت', d: 'M12 1.8C14 5.6 16.8 9 20 12c-3.2 3-6 6.4-8 10.2C10 18.4 7.2 15 4 12c3.2-3 6-6.4 8-10.2Z' },
];
const SHOW = [1, 0, 3, 2]; // suit order on screen: red and black alternate
const RANK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_FA = ['دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه', 'ده', 'سرباز', 'بی‌بی', 'شاه', 'آس'];
const CROWN = 'M3 7.5l4.6 3.8L12 4.5l4.4 6.8L21 7.5 19.3 18.5H4.7Z';
const EMBLEM = { 9: 'M12 3l7 2.6v5.2c0 4.7-2.8 8-7 10.2-4.2-2.2-7-5.5-7-10.2V5.6Z', 10: 'M12 3c1.8 2 2.6 4 2.3 6.2C16.3 8 18.6 7.7 21 8.6c-.6 2.7-2.2 4.6-4.8 5.5 1.4 1.6 1.9 3.5 1.5 5.7-2.5-.1-4.4-1.2-5.7-3.2-1.3 2-3.2 3.1-5.7 3.2-.4-2.2.1-4.1 1.5-5.7C5.2 13.2 3.6 11.3 3 8.6c2.4-.9 4.7-.6 6.7.6C9.4 7 10.2 5 12 3Z', 11: CROWN };
const sprite = `<svg class="hk-defs" width="0" height="0" aria-hidden="true">${SUITS.map((s, i) => `<symbol id="hk-s${i}" viewBox="0 0 24 24"><path d="${s.d}"/></symbol>`).join('')}${[9, 10, 11].map((r) => `<symbol id="hk-e${r}" viewBox="0 0 24 24"><path d="${EMBLEM[r]}"/></symbol>`).join('')}<symbol id="hk-star" viewBox="0 0 48 48"><rect x="10" y="10" width="28" height="28"/><rect x="10" y="10" width="28" height="28" transform="rotate(45 24 24)"/></symbol></svg>`;
const use = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#hk-${id}"/></svg>`;
const suitIcon = (s, cls = 'hk-suit') => `<svg class="${cls} hk-x${s}" aria-hidden="true"><use href="#hk-s${s}"/></svg>`;
const cardName = (c) => `${RANK_FA[rankOf(c)]} ${SUITS[suitOf(c)].name}`;
function cardFace(c) {
	const s = suitOf(c);
	const r = rankOf(c);
	const mid = r === 12 ? use('star', 'hk-card__star') + use('s' + s, 'hk-card__pip') : r > 8 ? use('star', 'hk-card__star') + use('e' + r, 'hk-card__pip') : use('s' + s, 'hk-card__pip hk-card__pip--big');
	return `<span class="hk-card__ix"><b>${RANK[r]}</b>${use('s' + s)}</span><span class="hk-card__mid">${mid}</span>`;
}
const cardClass = (c) => `hk-card hk-x${suitOf(c)}`;

const SEAT = ['تو', 'حریف راست', 'یارت', 'حریف چپ'];
const LEVELS = [
	{ id: 'easy', label: 'آسان', hint: 'حریف‌ها گاهی اشتباه می‌کنند؛ یارت از آن‌ها بهتر است' },
	{ id: 'medium', label: 'متوسط', hint: 'برگ‌های رفته را به یاد دارند' },
	{ id: 'hard', label: 'حرفه‌ای', hint: 'حکم‌ها را می‌شمارند و چند دست جلوتر را می‌سنجند' },
];
const MULT = { easy: 1, medium: 1.5, hard: 2 };
const WIN_BASE = { 1: 300, 3: 600, 7: 1200 };

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('hk-stage');
	const L = listeners();
	let mode = null;
	let st = null;
	const calm = api.reducedMotion;

	const ui = createMatchUI(stage, api, {
		ai: LEVELS,
		local: false,
		online: false,
		options: [{ key: 'target', label: 'بازی تا چند امتیاز؟', choices: [[1, '۱ (سریع)'], [3, '۳'], [7, '۷']], value: 3 }],
		summary: () => (st ? `ما ${fa(st.pts[0])}، حریف ${fa(st.pts[1])}` : ''),
		onStart: (m) => {
			mode = m;
			newMatch();
		},
		onMenu: () => {
			stop();
			mode = null;
			st = null;
			clearTable();
			hand.textContent = '';
			handEls.clear();
			renderBar();
			renderSeats();
			say('');
		},
	});

	/* ---------- DOM ---------- */
	const bar = ui.root.querySelector('[data-bar]');
	const seatHtml = (s) => `<div class="hk-seat hk-seat--${s}" data-seat="${s}"><span class="hk-seat__av">${playerAvatar({ player: 'hokm-' + s, avatar: { style: 'bot', hue: [0, 214, 38, 160][s] } }, 40)}${use('e11', 'hk-seat__crown')}</span><b class="hk-seat__n">${SEAT[s]}</b><span class="hk-back" aria-hidden="true"></span></div>`;
	bar.innerHTML = `<div class="hk-score" data-score></div>`;
	const wrap = document.createElement('div');
	wrap.className = 'hk';
	wrap.innerHTML = `${sprite}
		<div class="hk-table" data-table>${[2, 3, 1].map(seatHtml).join('')}<div class="hk-trick" data-trick></div><div class="hk-stamp" data-stamp aria-hidden="true"></div><div class="hk-panel" data-panel hidden></div></div>
		<p class="hk-msg" data-msg aria-live="polite"></p>
		<div class="hk-hand" data-hand role="group" aria-label="برگ‌های تو"></div>`;
	ui.board.appendChild(wrap);
	const $ = (n) => wrap.querySelector(`[data-${n}]`);
	const table = $('table');
	const trickEl = $('trick');
	const stampEl = $('stamp');
	const panel = $('panel');
	const msg = $('msg');
	const hand = $('hand');
	const scoreEl = bar.querySelector('[data-score]');
	const seatEls = [0, 1, 2, 3].map((s) => (s ? wrap.querySelector(`[data-seat="${s}"]`) : hand));
	const handEls = new Map();

	const say = (t, tone = '') => {
		if (msg.textContent !== t) msg.textContent = t;
		msg.dataset.tone = tone;
		ui.status(t);
	};

	/* ---------- one timer for the whole flow (holdable and skippable) ---------- */
	let step = null; // { fn, left, at, id }
	let held = false;
	const arm = () => {
		if (!step || step.id || held || document.hidden) return;
		step.at = performance.now();
		step.id = setTimeout(fire, step.left);
	};
	const fire = () => {
		if (!step) return;
		step.id = 0;
		if (ui.layerOpen) {
			// the match menu is open over the table: wait for it
			step.left = 200;
			return arm();
		}
		const f = step.fn;
		step = null;
		f();
	};
	const wait = (ms, fn) => {
		stop();
		step = { fn, left: calm ? Math.min(ms, 500) : ms, id: 0, at: 0 };
		arm();
	};
	const stop = () => {
		if (step) clearTimeout(step.id);
		step = null;
	};
	const hold = () => {
		if (!step || !step.id) return;
		clearTimeout(step.id);
		step.id = 0;
		step.left = Math.max(0, step.left - (performance.now() - step.at));
	};
	/** Tap on the table / Space: jump over the current pause. */
	const skip = () => {
		if (!step || !step.id || ui.layerOpen) return false;
		clearTimeout(step.id);
		fire();
		return true;
	};

	/* ---------- render ---------- */
	const pips = (n) => `<span class="hk-pips" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
	const renderBar = () => {
		const s = st || { won: [0, 0], pts: [0, 0], target: 0, trump: -1, hakem: -1 };
		const side = (t, name) => `<div class="hk-side hk-side--${t}"><span class="hk-side__n">${name}</span><b class="hk-side__p">${fa(s.pts[t])}${s.target ? `<small> از ${fa(s.target)}</small>` : ''}</b>${pips(s.won[t])}<span class="sr-only">${fa(s.won[t])} دست</span></div>`;
		scoreEl.innerHTML = `${side(0, 'ما')}<div class="hk-trump">${s.trump >= 0 ? `${suitIcon(s.trump)}<span>حکم: ${SUITS[s.trump].name}</span>` : '<span>حکم؟</span>'}${s.hakem >= 0 ? `<small>حاکم: ${SEAT[s.hakem]}</small>` : ''}</div>${side(1, 'حریف')}`;
	};
	const renderSeats = () => {
		for (let s = 1; s < 4; s++) {
			const el = seatEls[s];
			const n = !st || st.phase === 'cut' ? 0 : st.phase === 'trump' ? 5 : st.phase === 'deal' ? st.shown : st.hands[s].length;
			el.style.setProperty('--n', n);
			el.classList.toggle('is-empty', !n);
			el.classList.toggle('is-hakem', !!st && st.hakem === s);
			el.classList.toggle('is-turn', !!st && ((st.phase === 'play' && st.turn === s && st.trick.length < 4) || (st.phase === 'trump' && st.hakem === s)));
		}
	};
	const myCards = () => {
		if (!st || st.phase === 'cut') return [];
		const list = st.phase === 'trump' ? st.hands[0].slice(0, 5) : st.phase === 'deal' ? st.hands[0].slice(0, st.shown) : st.hands[0];
		const key = (c) => (suitOf(c) === st.trump ? 9 : SHOW[suitOf(c)]) * 13 + 12 - rankOf(c);
		return list.slice().sort((a, b) => key(a) - key(b));
	};
	const myTurn = () => !!st && st.phase === 'play' && st.turn === 0 && st.trick.length < 4 && !!st.hands[0].length;
	let sel = -1; // keyboard / finger selection (a card)
	let geo = { step: 0, left: 0, cw: 0 };
	const renderHand = () => {
		const list = myCards();
		const turn = myTurn();
		const legal = turn ? legalOf(st.hands[0], st.trick) : [];
		for (const [c, el] of handEls)
			if (!list.includes(c)) {
				el.remove();
				handEls.delete(c);
			}
		if (!list.includes(sel)) sel = -1;
		let fresh = 0;
		list.forEach((c, i) => {
			let el = handEls.get(c);
			if (!el) {
				el = document.createElement('button');
				el.type = 'button';
				el.dataset.c = c;
				el.innerHTML = cardFace(c);
				el.setAttribute('aria-label', cardName(c));
				el.style.setProperty('--d', `${fresh++ * 45}ms`);
				el.className = cardClass(c) + ' is-new';
				handEls.set(c, el);
			}
			const m = i - (list.length - 1) / 2;
			el.style.setProperty('--i', m);
			el.style.setProperty('--r', (m * 0.95).toFixed(2) + 'deg');
			el.style.setProperty('--y', (m * m * 0.36).toFixed(1) + 'px');
			el.style.zIndex = i + 1;
			const ok = legal.includes(c);
			el.classList.toggle('is-trump', suitOf(c) === st.trump);
			el.classList.toggle('is-ok', turn && ok);
			el.classList.toggle('is-off', turn && !ok);
			el.classList.toggle('is-sel', c === sel);
			el.setAttribute('aria-disabled', String(!(turn && ok)));
			el.tabIndex = -1;
			if (hand.children[i] !== el) hand.insertBefore(el, hand.children[i] || null);
		});
		measure();
	};
	/** Spread the fan over the available width. */
	const measure = () => {
		const n = handEls.size;
		if (!n) return;
		const cw = hand.firstElementChild.offsetWidth;
		const W = hand.clientWidth;
		geo.cw = cw;
		geo.step = Math.min(cw * (n > 5 ? 0.66 : 1.06), (W - cw - 24) / Math.max(1, n - 1));
		geo.left = W / 2 - (geo.step * (n - 1) + cw) / 2;
		hand.style.setProperty('--st', geo.step.toFixed(2) + 'px');
	};
	const clearTable = () => {
		trickEl.textContent = '';
		stampEl.textContent = '';
		stampEl.className = 'hk-stamp';
		panel.hidden = true;
		panel.textContent = '';
	};
	const rectOf = (el) => el.getBoundingClientRect();
	/** Slide `el` in from the centre of a rect. */
	const flyFrom = (el, from, ms = 300, rot = 0) => {
		if (!el.animate) return;
		if (calm) return el.animate({ opacity: [0, 1] }, { duration: 120 });
		const to = rectOf(el);
		el.animate({ translate: [`${from.left + from.width / 2 - to.left - to.width / 2}px ${from.top + from.height / 2 - to.top - to.height / 2}px`, '0px 0px'], rotate: [rot + 'deg', '0deg'] }, { duration: ms, easing: 'cubic-bezier(.2,.75,.3,1)' });
	};
	const layCard = (s, c, from, extra = '') => {
		const el = document.createElement('div');
		el.className = `${cardClass(c)} hk-slot hk-slot--${s} ${extra}`;
		el.dataset.s = s;
		el.innerHTML = cardFace(c);
		trickEl.appendChild(el);
		if (from) flyFrom(el, from, 290, s === 1 ? 35 : s === 3 ? -35 : 0);
		return el;
	};
	const renderTrick = () => {
		trickEl.textContent = '';
		if (st && st.phase === 'play') st.trick.forEach((x) => layCard(x.s, x.c));
	};
	const stamp = (html, cls = '') => {
		stampEl.innerHTML = html;
		stampEl.className = 'hk-stamp';
		void stampEl.offsetWidth; // restart the pop animation
		stampEl.className = `hk-stamp is-on ${cls}`;
	};
	const renderAll = () => {
		renderBar();
		renderSeats();
		renderHand();
	};

	/* ---------- match flow ---------- */
	const newMatch = () => {
		stop();
		clearTable();
		const target = Number(mode && mode.options && mode.options.target) || 3;
		st = { target, level: (mode && mode.level) || 'medium', pts: [0, 0], round: 0, phase: 'cut', hakem: -1, trump: -1, turn: -1, hands: [[], [], [], []], score: 0, back: false, ...emptyRound(), stats: { tricks: 0, kots: 0, kotted: 0, ruffs: 0, over: 0, lostHakem: 0, best: '', worst: 0 } };
		api.setScore(0);
		renderAll();
		say('اولین آس به هر که برسد، حاکم است');
		const deck = shuffle(DECK);
		let i = 0;
		const cut = () => {
			const s = (i + 1) & 3;
			const c = deck[i++];
			trickEl.querySelector(`[data-s="${s}"]`)?.remove();
			const el = layCard(s, c, rectOf(table), 'hk-slot--wide');
			api.sfx('flip');
			if (rankOf(c) < 12) return wait(i > 8 ? 75 : 170, cut);
			st.hakem = s;
			el.classList.add('is-win');
			api.sfx('coin');
			renderBar();
			renderSeats();
			say(s ? `آس به ${SEAT[s]} رسید؛ ${SEAT[s]} حاکم است` : 'آس به تو رسید؛ حاکم شدی!', 'good');
			wait(1500, startRound);
		};
		wait(500, cut);
	};
	const startRound = () => {
		clearTable();
		const deck = shuffle(DECK);
		Object.assign(st, emptyRound(), { phase: 'trump', trump: -1, round: st.round + 1, turn: st.hakem, shown: 5, downBy: 0 });
		st.hands = [0, 1, 2, 3].map((s) => deck.slice(s * 13, s * 13 + 13)); // dealt order: the first five are seen first
		api.save();
		askTrump();
	};
	const askTrump = () => {
		renderAll();
		api.sfx('flip');
		if (st.hakem) {
			say(`${SEAT[st.hakem]} دارد حکم را انتخاب می‌کند…`);
			return wait(1300, () => setTrump(chooseTrump(st.hands[st.hakem].slice(0, 5))));
		}
		say('حاکم تویی: خالی را حکم کن که از آن بیشتر و قوی‌تر داری', 'turn');
		const five = st.hands[0].slice(0, 5);
		panel.innerHTML = `<p class="hk-panel__t">کدام خال حکم باشد؟</p><div class="hk-pick">${[1, 0, 3, 2].map((s) => `<button type="button" data-trump="${s}" aria-label="حکم ${SUITS[s].name}">${suitIcon(s)}<b>${SUITS[s].name}</b><small>${fa(five.filter((c) => suitOf(c) === s).length)} برگ</small></button>`).join('')}</div>`;
		panel.hidden = false;
		if (!api.touch) panel.querySelector(`[data-trump="${chooseTrump(five)}"]`).focus({ preventScroll: true });
	};
	const setTrump = (t) => {
		if (!st || st.phase !== 'trump') return;
		st.trump = t;
		st.phase = 'deal';
		panel.hidden = true;
		if (panel.contains(document.activeElement)) stage.focus({ preventScroll: true });
		renderAll();
		api.sfx('level');
		stamp(`${suitIcon(t)}<b>حکم: ${SUITS[t].name}</b>`, 'is-trump');
		say(`${st.hakem ? SEAT[st.hakem] : 'تو'} ${SUITS[t].name} را حکم ${st.hakem ? 'کرد' : 'کردی'}`);
		wait(950, () => {
			st.shown = 9;
			renderAll();
			api.sfx('flip');
			wait(480, () => {
				st.phase = 'play';
				renderAll();
				api.sfx('flip');
				wait(750, () => {
					clearTable();
					api.save();
					next();
				});
			});
		});
	};

	const aiLevel = (s) => (s === 2 ? { easy: 'medium', medium: 'medium', hard: 'hard' }[st.level] : st.level);
	const next = () => {
		if (!st || st.phase !== 'play') return;
		renderSeats();
		if (st.trick.length === 4) return resolve();
		if (st.turn) {
			renderHand();
			const s = st.turn;
			say(st.trick.length ? '' : `${SEAT[s]} شروع می‌کند`);
			return wait(st.trick.length ? 480 : 620, () => play(s, decide(viewOf(st, s), aiLevel(s))));
		}
		if (st.hands[0].length === 1) return wait(420, () => play(0, st.hands[0][0])); // the last card plays itself
		renderHand();
		prompt();
	};
	const prompt = () => {
		if (!st.trick.length) return say('نوبت توست: هر برگی خواستی بازی کن', 'turn');
		const led = suitOf(st.trick[0].c);
		if (st.hands[0].some((c) => suitOf(c) === led)) return say(`نوبت توست: باید ${SUITS[led].name} بازی کنی`, 'turn');
		const mate = st.trick[winnerOf(st.trick, st.trump)].s === 2;
		const cut = led !== st.trump && st.hands[0].some((c) => suitOf(c) === st.trump);
		say(`${SUITS[led].name} نداری: ${!cut ? 'یک برگ کم‌ارزش رد کن' : mate ? 'دست فعلاً مال یارت است؛ می‌توانی رد کنی' : 'با حکم ببُر یا برگی رد کن'}`, 'turn');
	};
	const play = (s, c) => {
		if (!st || st.phase !== 'play' || st.turn !== s || !legalOf(st.hands[s], st.trick).includes(c)) return false;
		stop();
		const el = s === 0 ? handEls.get(c) : null;
		const from = rectOf(el || seatEls[s].querySelector('.hk-seat__av'));
		const before = st.trick.length ? st.trick[winnerOf(st.trick, st.trump)] : null;
		if (s === 0 && before && before.s === 2 && st.trick.length === 3 && beats(c, before.c, st.trump) && legalOf(st.hands[0], st.trick).some((x) => !beats(x, before.c, st.trump))) st.stats.over++;
		if (!st.trick.length) clearTable(); // a quick lead may skip the end of the last trick
		put(st, s, c);
		st.turn = (s + 1) & 3;
		sel = -1;
		renderHand();
		layCard(s, c, from);
		const ruff = before && suitOf(c) === st.trump && suitOf(st.trick[0].c) !== st.trump && beats(c, before.c, st.trump);
		api.sfx(ruff ? 'hit' : 'flip');
		if (ruff) stamp('<b>بُرش!</b>', team(s) ? 'is-bad' : 'is-good');
		else stampEl.className = 'hk-stamp';
		// your trump took the lead from an opponent (remembered until the trick is over)
		if (ruff && s === 0 && team(before.s)) st.cut = true;
		api.save();
		next();
		return true;
	};
	const resolve = () => {
		const w = st.trick[winnerOf(st.trick, st.trump)].s;
		renderHand();
		renderSeats();
		trickEl.querySelectorAll('.hk-slot').forEach((el) => el.classList.add(Number(el.dataset.s) === w ? 'is-win' : 'is-lost'));
		say(w === 0 ? 'این دست را بردی' : w === 2 ? 'یارت دست را برد' : `${SEAT[w]} دست را برد`, team(w) ? 'bad' : 'good');
		wait(880, () => collect(w));
	};
	const collect = (w) => {
		const slots = [...trickEl.children];
		const to = rectOf(w ? seatEls[w].querySelector('.hk-seat__av') : hand);
		if (!calm)
			slots.forEach((el) => {
				const r = rectOf(el);
				el.animate({ translate: ['0px 0px', `${to.left + to.width / 2 - r.left - r.width / 2}px ${to.top + to.height / 2 - r.top - r.height / 2}px`], scale: [1, 0.4], opacity: [1, 0.9, 0] }, { duration: 260, easing: 'ease-in', fill: 'forwards' });
			});
		const t = team(w);
		st.won[t]++;
		if (!t) {
			st.stats.tricks++;
			st.score += 10 * MULT[st.level];
			api.setScore(st.score);
			api.sfx('coin');
			if (w === 0 && st.cut) {
				st.stats.ruffs++;
				api.unlock('ruff');
			}
		}
		st.cut = false;
		st.downBy = Math.max(st.downBy || 0, st.won[1] - st.won[0]);
		st.trick = [];
		st.turn = w;
		renderBar();
		if (st.won[t] === 7) return endRound();
		api.save();
		wait(280, () => {
			clearTable();
			next();
		});
	};
	const endRound = () => {
		const r = roundPoints(st.won, st.hakem);
		const S = st.stats;
		const old = st.hakem;
		st.pts[r.w] += r.pts;
		if (r.w === 0) {
			st.score += Math.round(150 * r.pts * MULT[st.level]);
			api.setScore(st.score);
			if (old === 0) api.unlock('hakem');
			if (r.kot) {
				S.kots++;
				api.unlock('kot');
			}
			if (st.downBy >= 3) st.back = true;
			if (r.kot) S.best = `کُت کردن حریف در دور ${fa(st.round)}`;
			else if (st.downBy >= 3 && !S.kots) S.best = `بردن دور ${fa(st.round)} با این‌که ${fa(st.downBy)} دست عقب بودی`;
		} else {
			if (r.kot) S.kotted++;
			if (old === 0) S.lostHakem++;
		}
		S.worst = Math.max(S.worst, st.pts[1] - st.pts[0]);
		if (r.w !== team(old)) st.hakem = (old + 1) & 3;
		st.last = { w: r.w, kot: r.kot, pts: r.pts, won: st.won.slice(), stay: st.hakem === old };
		const done = st.pts[r.w] >= st.target;
		st.phase = done ? 'over' : 'between';
		api.save();
		api.sfx(r.w ? 'hurt' : 'level');
		say(r.w ? 'این دور به حریف رسید' : 'این دور مال شما شد', r.w ? 'bad' : 'good');
		wait(420, () => {
			clearTable();
			renderAll();
			if (r.kot) stamp(`<b>کُت!</b><small>هفت بر صفر، ${fa(r.pts)} امتیاز</small>`, r.w ? 'is-bad is-kot' : 'is-good is-kot');
			if (done) return wait(r.kot ? 1500 : 700, finish);
			wait(r.kot ? 1500 : 250, roundPanel);
		});
	};
	const roundPanel = () => {
		clearTable();
		renderAll();
		const l = st.last;
		panel.innerHTML = `<p class="hk-panel__k ${l.w ? 'is-bad' : ''}">پایان دور ${fa(st.round)}</p><p class="hk-panel__t">${l.w ? 'حریف این دور را برد' : 'این دور را بردید!'}</p>
			<p class="hk-panel__p">نتیجه: ${fa(l.won[l.w])} بر ${fa(l.won[1 - l.w])}${l.kot ? ' (کُت)' : ''}</p>
			<p class="hk-panel__p">امتیاز ${l.w ? 'حریف' : 'ما'} در این دور: <b>${fa(l.pts)}</b></p>
			<p class="hk-panel__p">${st.hakem === 0 ? 'حاکم دور بعد: تو' : `حاکم دور بعد: ${SEAT[st.hakem]}`}</p>
			<button type="button" class="hk-btn" data-next>دور بعد</button>`;
		panel.hidden = false;
		say(`ما ${fa(st.pts[0])} امتیاز، حریف ${fa(st.pts[1])} امتیاز`);
		if (!api.touch) panel.querySelector('[data-next]').focus({ preventScroll: true });
	};
	const summary = (won) => {
		const S = st.stats;
		const tip =
			S.over >= 2
				? `${fa(S.over)} بار دست یارت را گرفتی؛ وقتی او برنده است برگ ضعیف بده.`
				: S.lostHakem && !won
					? 'وقتی حاکمی، خالی را حکم کن که از آن بیشتر داری و با آس‌ها شروع کن.'
					: !S.ruffs
						? 'یک خال کم‌تعداد را زود تمام کن تا بتوانی با حکم ببُری.'
						: won
							? st.level === 'hard'
								? 'حالا بازی تا هفت امتیاز را امتحان کن.'
								: 'آماده‌ای؛ یک سطح سخت‌تر را امتحان کن.'
							: 'آس‌ها را اول دور بازی کن، قبل از این‌که حریف خالش تمام شود.';
		const best = S.best ? ` بهترین لحظه: ${S.best}.` : S.ruffs ? ` ${fa(S.ruffs)} دست حریف را با حکم بُریدی.` : '';
		return `${won ? 'بازی را بردی' : 'بازی را باختی'}: ما ${fa(st.pts[0])} امتیاز، حریف ${fa(st.pts[1])}. تو و یارت در ${fa(st.round)} دور ${fa(S.tricks)} دست گرفتید.${best} ${tip}`;
	};
	const finish = () => {
		const won = st.pts[0] > st.pts[1];
		clearTable();
		if (won) {
			api.unlock('first_win');
			if (st.level === 'hard') api.unlock('win_hard');
			if (st.back || st.stats.worst >= 3) api.unlock('comeback');
			const score = Math.min(8000, Math.round(st.score + (WIN_BASE[st.target] || 300) * MULT[st.level]));
			return api.over({ score, meta: { mode: st.level, target: st.target, result: 'win', summary: summary(true) } });
		}
		api.sfx('over');
		api.setScore(0);
		ui.result({ title: 'این بار نشد', text: summary(false), tone: 'loss', onPrimary: () => ui.enter({ type: 'ai', level: st.level, options: { target: st.target } }) });
	};

	/* ---------- input ---------- */
	const live = () => api.running && !ui.layerOpen && !!st;
	const refuse = (c) => {
		const el = handEls.get(c);
		if (el && el.animate && !calm) el.animate({ translate: ['0px', '-5px', '5px', '-3px', '0px'] }, { duration: 240 });
		api.sfx('wrong');
		if (st.trick.length) say(`باید ${SUITS[suitOf(st.trick[0].c)].name} بازی کنی`, 'bad');
	};
	const tryPlay = (c) => {
		if (!myTurn()) return;
		if (!legalOf(st.hands[0], st.trick).includes(c)) return refuse(c);
		if (navigator.vibrate && api.touch) navigator.vibrate(8);
		play(0, c);
	};
	const select = (c) => {
		if (c === sel) return;
		sel = c;
		for (const [k, el] of handEls) el.classList.toggle('is-sel', k === sel);
	};
	/** Card under a pointer; near a border the playable neighbour wins (strips are narrow on phones). */
	const cardAt = (x) => {
		const list = [...hand.children].map((el) => Number(el.dataset.c));
		if (!list.length) return -1;
		const px = x - rectOf(hand).left - geo.left;
		if (px < -14 || px > geo.step * (list.length - 1) + geo.cw + 14) return -1;
		const at = (p) => list[Math.max(0, Math.min(list.length - 1, Math.floor(p / geo.step)))];
		const c = at(px);
		const ok = legalOf(st.hands[0], st.trick);
		if (ok.includes(c)) return c;
		return [at(px - 9), at(px + 9)].find((k) => ok.includes(k)) ?? c;
	};
	let finger = null;
	const inHand = (e) => {
		const r = rectOf(hand);
		return e.clientY > r.top - 46 && e.clientY < r.bottom + 30;
	};
	L.on(hand, 'pointerdown', (e) => {
		if (!live() || !myTurn() || (e.button && e.pointerType === 'mouse')) return;
		finger = e.pointerId;
		try {
			hand.setPointerCapture(e.pointerId);
		} catch (err) {
			/* synthetic pointer */
		}
		select(cardAt(e.clientX));
	});
	L.on(hand, 'pointermove', (e) => {
		if (!live() || !myTurn()) return;
		if (finger === e.pointerId) select(inHand(e) ? cardAt(e.clientX) : -1);
		else if (finger === null && e.pointerType === 'mouse') select(cardAt(e.clientX));
	});
	L.on(hand, 'pointerup', (e) => {
		if (finger !== e.pointerId) return;
		finger = null;
		if (!live() || !inHand(e)) return select(-1);
		const c = cardAt(e.clientX);
		if (e.pointerType !== 'mouse') select(-1);
		if (c >= 0) tryPlay(c);
	});
	L.on(hand, 'pointercancel', () => {
		finger = null;
		select(-1);
	});
	L.on(hand, 'pointerleave', () => finger === null && select(-1));
	// screen readers / keyboards activate the button itself (no pointer involved)
	L.on(hand, 'click', (e) => {
		const b = e.target.closest('[data-c]');
		if (b && e.detail === 0 && live()) tryPlay(Number(b.dataset.c));
	});
	L.on(table, 'click', (e) => {
		if (!live()) return;
		const t = e.target.closest('[data-trump]');
		if (t) return setTrump(Number(t.dataset.trump));
		if (e.target.closest('[data-next]')) return nextRound();
		if (panel.hidden) skip();
	});
	const nextRound = () => {
		if (st.phase !== 'between' || panel.hidden) return;
		stage.focus({ preventScroll: true });
		startRound();
	};
	L.on(window, 'keydown', (e) => {
		if (!live() || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea, dialog')) return;
		const arrow = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
		const go = e.key === 'Enter' || e.key === ' ';
		if (!arrow && !go) return;
		if (!panel.hidden) {
			const bs = [...panel.querySelectorAll('button')];
			const i = bs.indexOf(document.activeElement);
			if (arrow) {
				e.preventDefault();
				bs[(i - arrow + bs.length) % bs.length].focus({ preventScroll: true }); // buttons run right to left
			} else if (i < 0) {
				e.preventDefault();
				bs[0].focus({ preventScroll: true });
			}
			return;
		}
		// a button outside the table (sound, mode…) keeps its own Enter / Space
		const b = document.activeElement && document.activeElement.closest('button, a');
		if (go && b && !wrap.contains(b)) return;
		e.preventDefault();
		if (!myTurn()) return go && !e.repeat && skip();
		const order = [...hand.children].map((el) => Number(el.dataset.c));
		const ok = order.filter((c) => legalOf(st.hands[0], st.trick).includes(c));
		if (arrow) {
			const i = ok.indexOf(sel);
			select(i < 0 ? ok[arrow > 0 ? 0 : ok.length - 1] : ok[(i + arrow + ok.length) % ok.length]);
			say(cardName(sel), 'turn');
			api.sfx('type');
		} else if (!e.repeat) {
			if (ok.includes(sel)) tryPlay(sel);
			else {
				select(ok[0]);
				say(cardName(sel), 'turn');
			}
		}
	});
	L.on(document, 'visibilitychange', () => (document.hidden ? hold() : arm()));
	const ro = 'ResizeObserver' in window ? new ResizeObserver(measure) : null;
	if (ro) ro.observe(hand);

	renderBar();
	renderSeats();

	const inst = {
		noAutoPause: true,
		/** test hooks (read-only use) */
		get _s() {
			return st;
		},
		get _idle() {
			return !step;
		},
		serialize() {
			if (!st || !mode || st.phase === 'cut' || st.phase === 'over') return null;
			return st;
		},
		restore(d) {
			if (!d || !mode || !Array.isArray(d.hands) || d.hands.length !== 4 || !Array.isArray(d.pts)) return;
			stop();
			clearTable();
			st = JSON.parse(JSON.stringify(d));
			if (st.phase === 'deal') st.phase = 'play';
			renderAll();
			renderTrick();
			if (st.phase === 'trump') askTrump();
			else if (st.phase === 'between') roundPanel();
			else wait(500, next);
		},
		start(opts = {}) {
			stop();
			held = false;
			ui.start(opts);
		},
		pause() {
			held = true;
			hold();
		},
		resume() {
			held = false;
			arm();
		},
		destroy() {
			stop();
			ro && ro.disconnect();
			L.off();
			ui.destroy();
			stage.classList.remove('hk-stage');
		},
	};
	stage.kmprDebug = inst; // QC hook (tools/game-qc)
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
