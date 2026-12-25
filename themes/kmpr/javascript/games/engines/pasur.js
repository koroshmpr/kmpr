/**
 * «پاسور» (چهاربرگ) for two, three or four around a table: against robots (3 levels) or online.
 * Rules and robots: pasur-rules.js · server: inc/games-pasur.php, inc/games-pasur-table.php (deal and check every move).
 * pasur/table.js = who sits where, first question, lobby · pasur/jack.js = the jack who clears the table · pasur/count.js = the
 * count at the end of a hand · drawings: pasur-art.js.
 *
 * Everything on screen comes from a view (viewOf / the room), for the robot game too; the full local state `S` is only
 * touched by play() and the robots' turns. A view may be several moves ahead (`log` = the last moves): pump() brings the screen
 * to it step by step: a move, the end of a hand (`res` → sweep, count, sheet), a new hand, a new deal. `seen` = what was already
 * shown, so nothing plays twice; when moves are missing the table is set at once (hard()).
 * Seats come from the rules, «slots» are seen from me (0 = me, then to the right), sides share a pile (fours: seat & 1).
 * `help` off: nothing on the table is lit, the player gathers the cards himself (`hunt`) and confirms.
 */
import { createMatchUI, playerAvatar, BTN_PRIMARY } from '../lib/match.js';
import { reactions } from '../lib/reactions.js';
import { chairMove } from '../lib/chairs.js';
import { esc, fa, h, listeners, shuffle } from '../lib/util.js';
import * as R from './pasur-rules.js';
import { cardFace, cardName, rugSvg, SPRITE, suitIcon, TEA } from './pasur-art.js';
import { NAMES, OPTIONS, SIZE, VARIANTS, WAY, keeperOf, seatHtml } from './pasur/table.js';
import { createJack, WAYS } from './pasur/jack.js';
import { createCount } from './pasur/count.js';

const LEVELS = [
	{ id: 'easy', label: 'آسان', hint: 'گاهی کارت خوب را نمی‌بیند' },
	{ id: 'medium', label: 'متوسط', hint: 'مواظب سور است' },
	{ id: 'hard', label: 'حرفه‌ای', hint: 'کارت‌های رفته یادش می‌ماند' },
];
const WIN = { easy: 200, medium: 450, hard: 900 };
const MULT = { easy: 1, medium: 1.5, hard: 2 };
const RATIO = 1.42;
const CAPS = [4, 6, 9, 12, 16, 20];
const DECK = Array.from({ length: 52 }, (_, i) => i);
const PIC = { [R.J]: 'سرباز', [R.Q]: 'بی‌بی', [R.K]: 'شاه' };
const newDeck = () => shuffle(DECK);
const noSeen = (m = 0) => ({ m, hand: 0, deal: 0, ev: 0, res: 0 });
const zero = () => ({ got: [0, 0, 0], clubs: [0, 0, 0], sur: [0, 0, 0], cnt: [0, 0, 0, 0], pile: 0 });
const byValue = (a, b) => R.valueOf(a) - R.valueOf(b) || a - b;

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('ps-stage');
	const L = listeners();
	const calm = api.reducedMotion;
	let mode = null;
	let S = null; // robot game: the whole state
	let V = null; // newest view of my seat
	let N = 2;
	let me = 0;
	let people = []; // online: who sits where
	let seen = noSeen();
	let shown = zero(); // counters on screen: got, clubs, sur by side; cnt by seat
	let handNow = []; // my cards on screen
	let slots = []; // table: slot → card (or undefined)
	let pumping = false;
	let choosing = null; // help on, several sets: { c, opts, list }
	let hunt = null; // help off: { c, t: Set } = the card of my hand and what I gathered for it
	let sel = -1;
	let finished = false;
	let resolved = [];
	let stats = { sur: 0, his: 0, clubs: 0 };
	let off = -1e9; // server clock − this clock, seconds
	let drag = null; // the card under the finger
	let late = 0; // how often this match was told that the time played for me
	const cards = new Map(); // card → element

	const slotOf = (seat) => (seat - me + N) % N;
	const seatAt = (slot) => (me + slot) % N;
	const sideOf = (seat) => R.sideOf(N, seat);
	const mine = () => sideOf(me);
	/** Sides in the order of the screen: mine first. */
	const sides_ = () => (N === 3 ? [0, 1, 2].map(seatAt) : [mine(), 1 - mine()]);

	const rx = reactions({ api, stage, side: (own, seat) => (own ? meEl : seatEls[slotOf(seat)] || meEl).querySelector('[data-av]').parentNode, room: () => (isOnline() ? ui.room : null) });
	const ui = createMatchUI(stage, api, {
		onReact: (re, now, seat) => rx.on(re, now || Date.now() / 1000 + off, seat), // the short answers of a table have no `now`
		ai: LEVELS,
		local: false,
		online: true,
		variantTitle: 'پاسور چندنفره؟',
		variantDefault: 'two', // games saved before there were tables
		variants: VARIANTS,
		options: OPTIONS,
		summary: () => (V ? (V.len === R.FULL ? scores(V.pts) : 'یک دست پاسور') : ''),
		activeSeat: (v) => {
			people = v.players;
			queueMicrotask(sides); // presence changed too
			return v.state && !v.state.over ? v.state.turn : null;
		},
		onStart: (m) => {
			reset();
			mode = m;
			if (m.type === 'online') {
				me = m.view.seat;
				seatsFor({ pasur3: 3, pasur4: 4 }[m.view.engine] || 2);
				return; // onRoomState follows at once
			}
			const o = m.options || {};
			me = 0;
			people = [];
			seatsFor(SIZE[o.v] || 2);
			S = R.newMatch({ np: N, len: Number(o.len || o.best_of) || 1, help: o.help === undefined ? 1 : Number(o.help) }, Math.floor(Math.random() * N), newDeck());
			V = R.viewOf(S, 0);
			seen = noSeen(V.m);
			pump();
		},
		onRoomState: (v) => {
			if (!isOnline() || !v.state || !v.state.table) return;
			const first = !V;
			if (v.now) off = Math.max(off, v.now - Date.now() / 1000); // the quickest answer is the nearest to the server's clock
			if (V && v.state.n !== V.n) letTime();
			people = v.players;
			if (v.seat !== me) seatsFor(N, (me = v.seat));
			V = v.state;
			if (V.m !== seen.m) {
				if (!first) {
					stopAll();
					clearAll();
				}
				seen = noSeen(V.m);
				finished = false;
				late = 0;
				stats = { sur: 0, his: 0, clubs: 0 };
				if (V.n > 0 && !pumping) hard(V); // came back in the middle of a match
			}
			sides();
			pump();
		},
		onLobby: () => reset(),
		resultCap: 28000, // the own cards are counted and the points read first
		onRoundResolved: () => (pumping ? new Promise((ok) => resolved.push(ok)) : Promise.resolve()),
		resultText: (v) => {
			const s = v.state;
			if (!s || !s.pts) return null;
			const left = s.forfeit !== null && s.forfeit !== undefined;
			const pts = s.res ? `${scores(s.pts)} امتیاز.` : '';
			return { title: s.winner === v.seat ? 'بردی!' : 'این بار نشد', text: left ? `${s.forfeit === v.seat ? 'از بازی بیرون رفتی.' : 'حریف از بازی بیرون رفت.'} ${pts}` : `${pts}${stats.sur ? ` ${fa(stats.sur)} سور زدی.` : ''}` };
		},
		onMenu: () => {
			reset();
			sides();
			say('');
		},
	});
	const isOnline = () => !!mode && mode.type === 'online';
	/** «تو ۲۷، ربات ۳۱» */
	const scores = (pts) => sides_().map((s) => `${sideName(s)} ${fa(pts[s])}`).join('، ');

	/* ---------- DOM ---------- */
	const wrap = h(`<div class="ps">${SPRITE}
		<div class="ps-table" data-rug><div class="ps-art" data-art aria-hidden="true"></div><div class="ps-field" data-field></div>${TEA}<span class="ps-deck" data-deck aria-hidden="true"></span><div class="ps-seats" data-seats></div></div>
		<span class="ps-who ps-mine" data-seat="0"><span class="ps-av" data-av></span><span class="ps-nm"><b data-name></b><small data-sub></small></span></span>
		<div class="ps-line"><p class="ps-msg" data-msg aria-live="polite"></p><button type="button" class="ps-do" data-do hidden></button></div>
		<span class="ps-got ps-got--me" data-got="0"></span>
		<div class="ps-hand" data-hand></div>
		<div class="ps-cards" data-cards role="group" aria-label="کارت‌های تو و کارت‌های زمین"></div>
		<div class="ps-tray" data-tray hidden></div>
		<div class="ps-sur" data-sur aria-hidden="true" hidden></div>
		<button type="button" class="ps-btn ps-self" data-self hidden>ربات به جایت بازی می‌کند؛ خودم ادامه می‌دهم</button>
		<div class="ps-over" data-over hidden></div>
	</div>`);
	ui.board.appendChild(wrap);
	const $ = (n) => wrap.querySelector(`[data-${n}]`);
	const [layer, rug, field, handEl, deckEl, tray, over, surEl, msg, doBtn, seatsEl, selfBtn] = ['cards', 'rug', 'field', 'hand', 'deck', 'tray', 'over', 'sur', 'msg', 'do', 'seats', 'self'].map($);
	const meEl = $('seat="0"');
	let seatEls = [meEl];
	meEl.append(rx.button, rx.tray);
	const put = (el, html) => el._h !== html && (el.innerHTML = el._h = html);

	/** Chairs for n people. */
	function seatsFor(n) {
		N = n;
		if (wrap.dataset.n === String(n)) return;
		wrap.dataset.n = n;
		seatsEl.innerHTML = Array.from({ length: n - 1 }, (_, i) => seatHtml(n, i + 1)).join('');
		seatEls = [meEl, ...seatsEl.children];
		draw();
	}
	const gotEl = (side) => wrap.querySelector(`[data-got="${keeperOf(N, slotOf(side))}"]`);
	const say = (t, tone = '') => {
		if (msg.textContent !== t) msg.textContent = t;
		msg.dataset.tone = tone;
		ui.status(t, tone);
	};

	/* ---------- time: one list, a restart leaves nothing behind (a dropped wait never comes back) ---------- */
	const timers = new Set();
	let life = 0; // one more with every stop
	const wait = (ms) =>
		new Promise((ok) => {
			const id = setTimeout(() => {
				timers.delete(id);
				ok();
			}, calm ? Math.min(ms, 320) : ms);
			timers.add(id);
		});
	/** Hold the robot while the menu is open or the page is away. */
	let held = false;
	const calmNow = async () => {
		while (ui.layerOpen || held || (document.hidden && !isOnline())) await wait(200);
	};
	const stopAll = () => {
		life++;
		timers.forEach(clearTimeout);
		timers.clear();
		pumping = false;
		count.close();
		jack.clear();
		surEl.hidden = true;
		rug.classList.remove('is-sur');
		closeTray();
		endHunt();
		resolved.splice(0).forEach((f) => f());
	};
	const clearAll = () => {
		layer.textContent = '';
		cards.clear();
		handNow = [];
		slots = [];
		sel = -1;
		shown = zero();
	};
	function reset() {
		stopAll();
		clearAll();
		mode = S = V = null;
		seen = noSeen();
		finished = false;
		late = 0;
		stats = { sur: 0, his: 0, clubs: 0 };
		selfBtn.hidden = true;
		api.setScore(0);
		piles();
	}

	/* ---------- geometry ---------- */
	const g = { cw: 60, tw: 50, hand: null, field: null };
	const box = (el) => {
		const a = wrap.getBoundingClientRect();
		const b = el.getBoundingClientRect();
		return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height, cx: b.left - a.left + b.width / 2, cy: b.top - a.top + b.height / 2 };
	};
	const grid = (n) => {
		const { w: W, h: H } = g.field;
		const cap = CAPS.find((x) => x >= n) || n;
		const gap = Math.max(5, g.cw * 0.09);
		let best = null;
		for (let cols = 1; cols <= cap; cols++) {
			const rows = Math.ceil(cap / cols);
			const w = Math.min(Math.max(g.cw * (H > 330 && W > 500 ? 1.15 : 1), 84), (W - gap * (cols - 1)) / cols, (H - gap * (rows - 1)) / rows / RATIO);
			const far = Math.abs(Math.log(cols / rows / RATIO / (W / H)));
			if (!best || w > best.w + 0.5 || (w > best.w - 0.5 && far < best.far)) best = { cols, rows, w, far, gap };
		}
		return best;
	};
	const measure = () => {
		if (!wrap.clientWidth) return;
		g.hand = box(handEl);
		g.field = box(field);
		g.cw = Math.min((g.hand.w - 30) / 4, (g.hand.h - 12) / RATIO, 108);
		wrap.style.setProperty('--cw', g.cw.toFixed(1) + 'px');
	};
	const tilt = (c) => ((c * 37) % 11) / 2.2 - 2.3;
	const at = (el, x, y, k = 1, r = 0, ms = 260) => {
		el.style.transitionDuration = (calm ? 1 : ms) + 'ms';
		el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg) scale(${k.toFixed(3)})`;
	};
	const handSpot = (i, n) => {
		const { cx, cy, w } = g.hand;
		const st = Math.min(g.cw + 12, (w - g.cw - 4) / Math.max(1, n - 1));
		const m = i - (n - 1) / 2;
		return { x: cx + m * st, y: cy + m * m * 1.5, r: m * 1.6 };
	};
	const tableSpot = (i) => {
		const n = Math.max(4, slots.length);
		const G = grid(n);
		g.tw = G.w;
		const col = i % G.cols;
		const row = (i / G.cols) | 0;
		const ch = G.w * RATIO;
		const rows = Math.max(1, Math.ceil(slots.length / G.cols));
		// the last row stands in the middle too, not at one side beside an empty place
		const cols = Math.max(1, row < rows - 1 ? G.cols : Math.min(G.cols, slots.length - row * G.cols));
		return { x: g.field.cx + (col - (cols - 1) / 2) * (G.w + G.gap), y: g.field.cy + (row - (rows - 1) / 2) * (ch + G.gap), k: G.w / g.cw };
	};
	/** Put every card where it belongs. */
	const place = (ms = 260) => {
		handNow.forEach((c, i) => {
			const el = cards.get(c);
			const p = handSpot(i, handNow.length);
			if (el && el !== (drag && drag.el)) at(el, p.x, p.y, 1, p.r, ms);
		});
		slots.forEach((c, i) => {
			const el = c !== undefined && cards.get(c);
			if (!el) return;
			const p = tableSpot(i);
			at(el, p.x, p.y, p.k, tilt(c), ms);
		});
	};
	const table = () => slots.filter((c) => c !== undefined);
	const addSlot = (c) => {
		const free = slots.findIndex((x) => x === undefined);
		if (free >= 0) slots[free] = c;
		else slots.push(c);
	};
	const dropSlots = (list) => {
		slots = slots.map((c) => (list.includes(c) ? undefined : c));
		while (slots.length && slots[slots.length - 1] === undefined) slots.pop();
	};
	const spot = (el) => {
		const b = box(el);
		return { x: b.cx, y: b.cy };
	};
	const make = (c, from, k = 0.6) => {
		let el = cards.get(c);
		if (el) return el;
		el = document.createElement('div');
		el.className = `ps-card ps-x${R.suitOf(c)}${c === R.C2 || c === R.D10 ? ' is-gem' : ''}`;
		el.dataset.c = c;
		el.innerHTML = cardFace(c);
		el.setAttribute('aria-label', cardName(c));
		el.setAttribute('role', 'img');
		layer.appendChild(el);
		cards.set(c, el);
		if (from) {
			at(el, from.x, from.y, k, 0, 0);
			void el.offsetWidth;
		}
		return el;
	};
	const toHand = (c, from) => {
		const el = make(c, from);
		el.classList.add('is-mine');
		el.setAttribute('role', 'button');
		return el;
	};
	const flip = (el) => !calm && el.animate && el.animate({ rotate: ['y 88deg', 'y 0deg'] }, { duration: 260, easing: 'ease-out' });
	const drop = (c) => {
		const el = cards.get(c);
		el && el.remove();
		cards.delete(c);
	};
	const jack = createJack(layer, { at, wait, sfx: (x) => api.sfx(x) });
	const count = createCount(over, { api, calm });

	/* ---------- the people round the table ---------- */
	const stack = (n, sur) => `<span class="ps-stack${n ? '' : ' is-empty'}" style="--h:${Math.min(6, Math.ceil(n / 7))}">${'<i></i>'.repeat(Math.min(4, sur))}<b></b></span>`;
	const backsEl = (seat) => seatEls[slotOf(seat)].querySelector('[data-backs]');
	function piles() {
		sides_().forEach((s) => {
			const el = gotEl(s);
			if (!el) return;
			const help = !V || Number(V.help);
			put(el, `${stack(shown.got[s], shown.sur[s])}<span class="ps-got__t">${help ? `<span class="ps-got__c">${suitIcon(R.CLUB)}${fa(shown.clubs[s])}</span>` : ''}${shown.sur[s] ? `<span>${fa(shown.sur[s])} سور</span>` : ''}</span>`);
			el.setAttribute('aria-label', `${fa(shown.got[s])} کارت${help ? `، ${fa(shown.clubs[s])} خاج` : ''}، ${fa(shown.sur[s])} سور`);
		});
		for (let i = 1; i < N; i++) put(backsEl(seatAt(i)), '<i></i>'.repeat(shown.cnt[seatAt(i)]));
		deckEl.style.setProperty('--h', Math.ceil(shown.pile / 8));
		deckEl.hidden = !shown.pile;
	}
	const personAt = (seat) => (isOnline() ? people.find((x) => x.seat === seat) : null);
	const nameOf = (seat) => {
		if (seat === me) return 'تو';
		const p = personAt(seat);
		return p ? p.nick : NAMES[N][slotOf(seat)];
	};
	/** «ما» and «آن‌ها» in fours, else the player. */
	const sideName = (s) => (N === 4 ? (s === mine() ? 'ما' : 'آن‌ها') : nameOf(s));
	const botFace = (slot) => ({ player: 'pasur-' + slot, avatar: { style: 'bot', hue: [28, 28, 160, 214][N === 2 ? 0 : slot] } });
	const faceOf = (seat, size) => (seat === me ? playerAvatar('me', size) : playerAvatar(personAt(seat) || botFace(slotOf(seat)), size));
	const played = (p) => !!(p && (p.left || p.auto || (N > 2 && !p.online))); // a robot has the chair for now
	function sides() {
		if (!wrap.isConnected) return;
		rx.show(isOnline() && !!V && !V.over);
		const long = !!V && V.len === R.FULL;
		const lvl = LEVELS.find((l) => mode && l.id === mode.level);
		seatEls.forEach((el, i) => {
			const seat = seatAt(i);
			const p = personAt(seat);
			const s = sideOf(seat);
			put(el.querySelector('[data-av]'), `${faceOf(seat, 40)}${i && p ? `<i class="${p.online && !p.left ? 'is-on' : ''}"></i>` : ''}`);
			put(el.querySelector('[data-name]'), esc(nameOf(seat)));
			const pts = long && (N < 4 || keeperOf(N, i) === i) ? `${N === 4 ? (i ? 'آن‌ها ' : 'ما ') : ''}${fa(V.pts[s])}${N === 4 ? '' : ' امتیاز'}` : '';
			const who = !i ? '' : played(p) ? 'ربات به جایش' : p && N === 4 && i === 2 ? 'یارت' : isOnline() && !p ? 'ربات' : !isOnline() && N === 2 && lvl ? lvl.label : '';
			put(el.querySelector('[data-sub]'), pts || who);
			el.classList.toggle('is-away', i > 0 && played(p));
		});
		const mineNow = personAt(me);
		selfBtn.hidden = !(N > 2 && mineNow && mineNow.auto && V && !V.over);
		clock();
	}

	/* ---------- whose turn it is, and online its time: a ring around the picture that empties ---------- */
	const TURN = 40; // KMPR_PS_TIME; `dt` of the view when it is another
	let told = 0;
	let turnShown = -1; // while something is being shown, the one who acts
	const secLeft = () => (V && V.dl ? V.dl - Date.now() / 1000 - off : 1e9);
	function clock() {
		const live = !!V && !V.over;
		const turn = !live ? -1 : pumping ? turnShown : V.turn;
		const on = isOnline() && live && !!V.dl;
		const left = on ? secLeft() : 0;
		seatEls.forEach((el, i) => {
			const it = turn >= 0 && slotOf(turn) === i;
			el.classList.toggle('is-turn', it);
			const timed = on && !pumping && it;
			el.classList.toggle('is-timed', timed);
			el.classList.toggle('is-late', timed && left <= 10);
			if (timed) el.style.setProperty('--left', Math.max(0, Math.min(1, left / (V.dt || TURN))).toFixed(3));
		});
		const sec = Math.ceil(left);
		if (!on || pumping || V.turn !== me || sec > 10 || sec < 1 || sec === told) return;
		told = sec;
		if (sec <= 5) api.sfx([['sine', 660, 640, 0.07, 0.05, 0]]);
		if (!choosing && !hunt && over.hidden) say(`${fa(sec)} ثانیه وقت داری`, 'turn');
	}
	const ticking = setInterval(clock, 250);
	/** The turn went on without me: nothing half chosen or half dragged may stay. */
	function letTime() {
		if (choosing || hunt) cancel();
		if (!drag) return;
		drag.el.classList.remove('is-drag', 'is-top');
		drag = null;
		rug.classList.remove('is-drop');
	}
	const tellLate = () => {
		if (late++ < 2) api.toast('وقتت تمام شد؛ به‌جایت بازی شد.', 'warn');
	};

	/* ---------- the show ---------- */
	const deckSpot = () => spot(deckEl.hidden ? rug : deckEl);
	/** A back that flies from the pile to somebody's hand. */
	const toss = (seat) => {
		if (calm || !layer.animate) return;
		const [a, b] = [deckSpot(), spot(backsEl(seat))];
		const el = document.createElement('i');
		el.className = 'ps-fly';
		layer.appendChild(el);
		el.animate({ transform: [`translate(${a.x}px, ${a.y}px)`, `translate(${b.x}px, ${b.y}px) rotate(180deg) scale(.7)`] }, { duration: 240, easing: 'ease-out' }).onfinish = () => el.remove();
		setTimeout(() => el.remove(), 600);
	};
	const act = (seat) => {
		turnShown = seat;
		clock();
	};
	/** Moves that are not on the screen yet, oldest first. */
	const newer = (v) => (v.log || (v.ev ? [v.ev] : [])).filter((e) => e.n > seen.ev);
	const newHand = async (v) => {
		clearAll();
		seen.hand = v.hand;
		seen.deal = 0;
		// the four cards before anybody played
		let open = v.table.slice();
		newer(v).filter((e) => e.h === v.hand).reverse().forEach((e) => (open = e.t.length ? open.concat(e.t) : open.filter((c) => c !== e.c)));
		shown.pile = 48;
		piles();
		act(-1);
		const first = (v.dealer + 1) % N;
		say(`${v.dealer === me ? 'تو کارت می‌دهی' : `${nameOf(v.dealer)} کارت می‌دهد`}، ${first === me ? 'تو شروع می‌کنی' : `${nameOf(first)} شروع می‌کند`}`);
		await wait(350);
		for (const c of open) {
			const el = make(c, deckSpot());
			addSlot(c);
			flip(el);
			place(300);
			api.sfx('card_deal');
			await wait(110);
		}
		await wait(200);
	};
	const deal = async (v) => {
		seen.deal = v.deal;
		slots = table(); // close the gaps while the cards are moving anyway
		if (v.deal === v.deals) say('دور آخر؛ دیگر سور حساب نیست');
		handNow = [];
		// with me as I got them: what was already played for me in this deal belongs to it
		const mine_ = v.me.concat(newer(v).filter((e) => e.s === me && e.h === v.hand && e.d === v.deal).map((e) => e.c)).sort(byValue);
		for (const c of mine_) {
			const el = toHand(c, deckSpot());
			flip(el);
			handNow.push(c);
			for (let i = 1; i < N; i++) {
				const s = seatAt(i);
				toss(s);
				shown.cnt[s] = Math.min(R.CARDS, shown.cnt[s] + 1);
			}
			shown.pile = Math.max(0, shown.pile - N);
			piles();
			place(300);
			api.sfx('card_deal');
			await wait(95);
		}
		for (let i = 1; i < N; i++) shown.cnt[seatAt(i)] = R.CARDS;
		shown.pile = 52 - R.CARDS * (1 + N * v.deal);
		piles();
		await wait(v.deal === v.deals ? 900 : 260);
	};
	/** «۷ و ۴ شد یازده» */
	const story = (ev) => {
		const own = ev.s === me;
		const r = R.rankOf(ev.c);
		if (!ev.t.length) return own ? '' : `${nameOf(ev.s)} ${cardName(ev.c)} گذاشت`;
		if (r === R.J) return own ? 'سربازت زمین را جمع کرد' : `سرباز ${nameOf(ev.s)} زمین را جمع کرد`;
		if (PIC[r]) return own ? `${PIC[r]} را بردی` : `${nameOf(ev.s)} ${PIC[r]} را برد`;
		return `${N > 2 && !own ? `${nameOf(ev.s)}: ` : ''}${[ev.c, ...ev.t].map((c) => fa(R.valueOf(c))).join(' و ')} شد یازده`;
	};
	const showEv = async (ev) => {
		const own = ev.s === me;
		const good = sideOf(ev.s) === mine();
		seen.ev = ev.n;
		if (ev.a && own) tellLate();
		handNow = handNow.filter((c) => c !== ev.c);
		sel = -1;
		let el = cards.get(ev.c);
		if (!el) {
			el = make(ev.c, own ? { x: g.hand.cx, y: g.hand.cy } : spot(backsEl(ev.s)), own ? 1 : 0.4);
			flip(el);
		}
		if (!own) shown.cnt[ev.s] = Math.max(0, shown.cnt[ev.s] - 1);
		el.classList.remove('is-mine', 'is-can', 'is-sel', 'is-drag');
		el.setAttribute('role', 'img');
		piles();
		act(ev.s);
		layer.querySelectorAll('.is-dim, .is-pick').forEach((x) => x.classList.remove('is-dim', 'is-pick'));
		say(story(ev), ev.t.length ? (good ? 'good' : 'bad') : '');
		if (!ev.t.length) {
			addSlot(ev.c);
			place(300);
			api.sfx('card_deal');
			await wait(own ? 260 : 520);
			return;
		}
		const taken = ev.t.map((c) => make(c));
		const spots = ev.t.map((c) => tableSpot(Math.max(0, slots.indexOf(c))));
		el.classList.add('is-top');
		if (R.rankOf(ev.c) === R.J && !calm && el.animate) {
			place(260);
			taken.forEach((x) => x.classList.add('is-held'));
			api.sfx('card_lay');
			await jack.play({ jack: el, suit: R.suitOf(ev.c), cards: taken.map((x, i) => ({ el: x, x: spots[i].x, y: spots[i].y })), field: g.field, tw: { w: g.tw, k: g.tw / g.cw }, way: ev.n % WAYS.length });
			dropSlots(ev.t);
		} else {
			// lay it half over what it takes, then sweep all of it away
			const near = spots.reduce((a, b) => (b.y > a.y ? b : a));
			at(el, near.x + g.tw * 0.24, near.y + g.tw * 0.42, near.k * 1.06, 5, 300);
			place(260);
			taken.forEach((x) => x.classList.add('is-take'));
			api.sfx('card_lay');
			await wait(own ? 640 : 900);
			if (ev.ask) Object.assign(ev, await ev.ask); // my own card online: the server says whether it was a sur
			dropSlots(ev.t);
			const swept = !table().length && ev.d < V.deals;
			if (ev.sur) await surShow(ev);
			else if (swept && V.full && V.full[sideOf(ev.s)]) {
				say(good ? 'زمین خالی شد؛ ولی بعد از پنجاه امتیاز سور حساب نیست' : 'زمین خالی شد؛ سورشان بعد از پنجاه امتیاز حساب نیست');
				await wait(700);
			}
		}
		await sweep([ev.c, ...ev.t], ev.s, ev);
	};
	const sweep = async (list, seat, ev = null) => {
		const s = sideOf(seat);
		const sur = !!(ev && ev.sur);
		const to = spot(gotEl(s).querySelector('.ps-stack'));
		list.forEach((c, i) => {
			const el = cards.get(c);
			if (!el) return;
			el.classList.add('is-top');
			el.style.transitionDelay = i * 22 + 'ms';
			at(el, to.x, to.y, 0.3, sur && !i ? 90 : 0, 300);
		});
		api.sfx('card_gather');
		await wait(330 + list.length * 22);
		list.forEach(drop);
		slots = table(); // the rest moves together
		place(320);
		shown.got[s] += list.length;
		shown.clubs[s] += list.filter((c) => R.suitOf(c) === R.CLUB).length;
		if (sur && !cancelled(ev)) shown.sur[s]++;
		piles();
	};
	/** Did this sur go for one of a rival (its side) instead of counting? */
	const cancelled = (ev) => ev.x !== null && ev.x !== undefined && ev.x >= 0;
	const surShow = async (ev) => {
		const own = ev.s === me;
		const good = sideOf(ev.s) === mine();
		if (own) {
			stats.sur++;
			api.unlock('sur');
		} else if (!good) stats.his++;
		const gone = cancelled(ev);
		const line = gone ? (ev.x === mine() ? 'یک سور ما را خط زد' : N === 3 ? `یک سور ${nameOf(ev.x)} خط خورد` : 'یک سور حریف خط خورد') : own ? `زمین خالی شد، ${fa(R.PTS.sur)} امتیاز` : `${nameOf(ev.s)} زمین را خالی کرد`;
		const petals = Array.from({ length: good ? 16 : 0 }, (_, i) => `<i style="--a:${i * 22.5 + (i % 3) * 7}deg;--d:${5.2 + (i % 4) * 1.3}rem;--t:${(i % 5) * 40}ms"></i>`).join('');
		surEl.innerHTML = `<div class="ps-sur__in">${petals}<b>سور!</b><small>${esc(N < 4 && gone && ev.x === mine() ? 'یک سورت را خط زد' : line)}</small></div>`;
		const f = g.field;
		surEl.style.left = f.cx + 'px';
		surEl.style.top = f.cy + 'px';
		surEl.className = `ps-sur ${good ? 'is-mine' : 'is-his'}`;
		surEl.hidden = false;
		rug.classList.toggle('is-sur', good);
		if (good) {
			// a short run on the santur
			api.sfx([392, 466, 494, 587, 698, 784].map((f0, i) => ['triangle', f0, f0, 0.5, 0.13 + i * 0.008, i * 0.085]).concat([['sine', 1568, 1568, 0.6, 0.06, 0.56]]));
			if (own && navigator.vibrate && api.touch) navigator.vibrate([14, 60, 22]);
		} else api.sfx('wrong');
		if (gone) await strike(ev.x);
		else await wait(good ? 1650 : 1250);
		surEl.hidden = true;
		rug.classList.remove('is-sur');
	};
	/** The sur card that lay across a pile comes out, is struck through and is gone. */
	const strike = async (side) => {
		await wait(620);
		const pile = gotEl(side).querySelector('.ps-stack');
		const from = spot(pile);
		const words = box(surEl.firstElementChild); // below what is written, inside the table
		const rim = box(rug);
		const to = { x: g.field.cx, y: Math.min(rim.y + rim.h - 30, words.y + words.h + 34) };
		const el = h(`<span class="ps-strike"><i>سور</i><svg viewBox="0 0 60 40" aria-hidden="true"><path d="M4 34 56 6" pathLength="1"/></svg></span>`);
		layer.appendChild(el);
		shown.sur[side] = Math.max(0, shown.sur[side] - 1);
		piles();
		const pos = (p, k) => `translate(${p.x}px, ${p.y}px) scale(${k})`;
		el.style.transform = pos(to, 1);
		if (!calm && el.animate) el.animate({ transform: [pos(from, 0.4), pos(to, 1)] }, { duration: 380, easing: 'cubic-bezier(.3,.1,.25,1)' });
		await wait(400);
		el.classList.add('is-cut');
		api.sfx('card_ruff');
		await wait(780);
		if (!calm && el.animate) el.animate({ opacity: [1, 0] }, { duration: 200, fill: 'forwards' });
		await wait(190);
		el.remove();
	};

	/* ---------- end of a hand ---------- */
	const showRes = async (v) => {
		const { res } = v;
		act(-1);
		if (res.left.length && res.to >= 0) {
			slots = slots.map((c) => (c === undefined || res.left.includes(c) ? c : undefined));
			const s = sideOf(res.to);
			say(s === mine() ? `آخرین کارت‌های زمین به ${N === 4 ? 'ما' : 'تو'} رسید` : `آخرین کارت‌های زمین به ${N === 4 ? 'حریف‌ها' : nameOf(res.to)} رسید`);
			await wait(560);
			slots = [];
			await sweep(res.left.filter((c) => cards.has(c)), res.to);
			await wait(250);
		}
		seen.res = res.h;
		seen.ev = Math.max(seen.ev, res.ev.n);
		const order = sides_();
		const a = res.r[mine()];
		stats.clubs += a[0];
		if (a[0] >= R.CLUBS) api.unlock('clubs7');
		if (a[1] && a[2]) api.unlock('gems');
		if (!isOnline()) api.setScore(res.pts[mine()] * 10);
		const full = v.len === R.FULL;
		const most = Math.max(...res.r.map((r) => r[6]));
		const best = order.filter((s) => res.r[s][6] === most);
		const title = best.length > 1 ? 'این دست مساوی شد' : best[0] === mine() ? `این دست مال ${N === 4 ? 'ما' : 'تو'} شد` : N === 4 ? 'این دست را حریف‌ها بردند' : `این دست را ${esc(nameOf(best[0]))} برد`;
		const lines = [];
		if (!v.over && !full) lines.push('مساوی شدید؛ یک دست دیگر!');
		if (N === 3 && res.cl >= 0 && res.r[res.cl][0] < Math.max(...res.r.map((r) => r[0]))) lines.push(`دو نفر خاج مساوی دارند؛ هفت امتیازش به ${res.cl === me ? 'تو' : esc(nameOf(res.cl))} رسید.`);
		if (full && !v.over)
			order.forEach((s) => {
				if (res.pts[s] < R.LIMIT || res.pts[s] - res.r[s][6] >= R.LIMIT) return;
				if (s === mine()) lines.push(`به پنجاه ${N === 4 ? 'رسیدیم: از این به بعد سورمان' : 'رسیدی: از این به بعد سورت'} حساب نیست و سور کسی را هم خط نمی‌زند.`);
				else lines.push(N === 4 ? 'حریف‌ها به پنجاه رسیدند؛ دیگر سور ندارند.' : `${esc(nameOf(s))} به پنجاه رسید؛ دیگر سور ندارد.`);
			});
		say('');
		await calmNow();
		// online the others must not wait: 24 s for everything, and always 18 s left for my own card
		const t0 = Date.now();
		const left = () => (!isOnline() ? 1e9 : Math.min(24000 - (Date.now() - t0), V && !V.over && V.turn === me && V.hand > res.h && V.dl ? (secLeft() - 18) * 1000 : 1e9));
		const own = res.won ? res.won[mine()] : [];
		if (own.length) await stopped(count.leaf({ cards: own, surs: a[5], team: N === 4, left }));
		sides();
		api.sfx(best.includes(mine()) ? 'level' : 'click');
		await stopped(
			count.sheet({
				cols: order.map((s) => ({ name: s === mine() && N < 4 ? 'تو' : sideName(s), av: faceOf(s === mine() ? me : N === 4 ? seatAt(1) : s, 34), r: res.r[s], pts: res.pts[s] })),
				cl: res.cl === undefined ? order.findIndex((s) => res.r[s][0] >= R.CLUBS) : order.indexOf(res.cl),
				title,
				lines,
				full,
				next: v.over ? 'دیدن نتیجه' : 'دست بعد',
				left,
			})
		);
		count.close();
		if (over.contains(document.activeElement)) stage.focus({ preventScroll: true });
	};
	/** A promise of another module that never comes back once this match was stopped. */
	const stopped = (p) => {
		const mine_ = life;
		return new Promise((ok) => p.then((x) => mine_ === life && ok(x)));
	};

	/* ---------- bring the screen to the newest view ---------- */
	const pump = async () => {
		if (pumping || !V || !mode) return;
		pumping = true;
		for (;;) {
			const v = V;
			if (!g.hand) measure();
			const e = newer(v)[0];
			const unread = v.res && v.res.h > seen.res;
			if (e && seen.hand && e.n === seen.ev + 1 && e.h === seen.hand && e.d === seen.deal) {
				await showEv(e);
				continue;
			}
			if (unread && v.res.h === seen.hand && (!e || e.n > v.res.ev.n || e.n !== seen.ev + 1)) {
				await showRes(v);
				continue;
			}
			if (v.over && !e) break;
			const whole = !e || e.n === seen.ev + 1;
			if (v.hand !== seen.hand && !unread && whole && v.deal === 1) {
				await newHand(v);
				continue;
			}
			if (v.hand === seen.hand && v.deal === seen.deal + 1 && whole && (!e || e.d === v.deal)) {
				await deal(v);
				continue;
			}
			if (v.hand !== seen.hand || v.deal !== seen.deal || e) {
				hard(v); // something is missing in between (asleep for a while)
				continue;
			}
			if (S && !S.over && S.turn !== me) {
				const seat = S.turn;
				act(seat);
				say(`${nameOf(seat)} فکر می‌کند…`);
				await wait((N > 2 ? 480 : 560) + Math.random() * 320);
				await calmNow();
				const m = R.decide(R.botView(S, seat), levelOf(seat));
				R.play(S, seat, m.c, m.t, newDeck);
				V = R.viewOf(S, 0);
				api.save && api.save();
				continue;
			}
			break;
		}
		pumping = false;
		act(-1);
		sides();
		resolved.splice(0).forEach((f) => f());
		if (V.over) return finish();
		prompt();
	};
	/** My partner is never the weakest at the table. */
	const levelOf = (seat) => (N === 4 && seat === 2 && mode.level === 'easy' ? 'medium' : mode.level);
	/** Show a view at once, without the story before it. */
	function hard(v) {
		clearAll();
		seen = { m: v.m, hand: v.hand, deal: v.deal, ev: v.n, res: v.res ? v.res.h : 0 };
		shown = { got: v.got.slice(), clubs: v.clubs.slice(), sur: v.sur.slice(), cnt: v.cnt.slice(), pile: v.pile };
		v.table.forEach((c) => (make(c), addSlot(c)));
		handNow = v.me.slice().sort(byValue);
		handNow.forEach((c) => toHand(c));
		measure();
		piles();
		place(0);
	}

	const help = () => !V || !!Number(V.help);
	const canAct = () => !!V && !!mode && !pumping && !V.over && V.turn === me && handNow.length > 0 && !ui.layerOpen && over.hidden;
	const prompt = () => {
		const own = canAct() || (V && V.turn === me && !V.over);
		handNow.forEach((c) => cards.get(c) && cards.get(c).classList.toggle('is-can', !!own && help() && R.optionsOf(c, table()).length > 0));
		if (!V || V.over) return;
		if (!own) return say(`نوبت ${nameOf(V.turn)}…`);
		const easy = V.hand === 1 && V.deal === 1 && V.n < N * 2;
		say(!table().length ? 'زمین خالی است؛ یک کارت بگذار' : easy ? (help() ? 'نوبت توست: با زمین یازده بساز' : 'نوبت توست: یک کارت از دستت انتخاب کن') : 'نوبت توست', 'turn');
	};

	/* ---------- my move ---------- */
	const playCard = (c, t) => {
		if (!canAct()) return;
		if (t.length && !R.optionsOf(c, table()).some((o) => o.length === t.length && o.every((x) => t.includes(x)))) return wrong(c, t);
		closeTray();
		endHunt();
		if (navigator.vibrate && api.touch) navigator.vibrate(8);
		if (S) {
			const why = R.play(S, 0, c, t, newDeck);
			if (why) return why === 'sum' ? wrong(c, t) : place();
			V = R.viewOf(S, 0);
			api.save && api.save();
			return pump();
		}
		sendMove(c, t);
	};
	const sendMove = async (c, t) => {
		const room = ui.room;
		if (!room) return;
		const v = V;
		const move = { a: 'play', c, t };
		const its = (x) => x && (x.log || []).concat(x.ev || [], x.res ? x.res.ev : []).find((e) => e.n === v.n + 1);
		pumping = true;
		let req = room.move(move).catch(() => null);
		const swept = t.length > 0 && t.length === table().length && R.rankOf(c) !== R.J && v.deal < v.deals && !(v.full && v.full[mine()]);
		const ask = !swept ? null : req.then((r) => { const e = r && r.ok && its(room.view.state); return e ? { sur: e.sur, x: e.x } : { sur: true, x: null }; });
		await showEv({ n: v.n + 1, h: v.hand, d: v.deal, s: me, c, t, sur: false, ask });
		let res = await req;
		if (res && !res.ok && res.code === 'stale') {
			await wait(1100);
			if (ui.room === room && room.view.state.n === v.n) res = await room.move(move).catch(() => null);
		}
		if (ui.room !== room || !isOnline()) return;
		pumping = false;
		V = room.view.state;
		if ((!res || !res.ok) && (V.n === v.n || V.me.includes(c))) {
			// not taken: lost on the way, or the time was up a moment before it
			api.sfx('wrong');
			hard(V);
			if (V.n === v.n) api.toast(res && res.code === 'sum' ? 'این‌ها با هم یازده نمی‌شوند.' : 'حرکتت به سرور نرسید. دوباره بزن.', 'warn');
			else tellLate();
		}
		pump();
	};
	/** A tap on a card of the hand. */
	const tap = (c) => {
		if (!canAct()) return;
		if (!help()) return hunt && hunt.c === c ? cancel() : startHunt(c, hunt ? [...hunt.t] : []);
		if (choosing && choosing.c === c) return cancel();
		const opts = R.optionsOf(c, table());
		if (opts.length > 1) return openTray(c, opts);
		playCard(c, opts[0] || []);
	};
	const preview = (c) => {
		const all = c >= 0 && help() ? R.optionsOf(c, table()).flat() : [];
		if (!hunt) table().forEach((x) => cards.get(x).classList.toggle('is-pick', all.includes(x)));
	};
	const select = (c) => {
		sel = c;
		handNow.forEach((x) => cards.get(x).classList.toggle('is-sel', x === c || !!(hunt && hunt.c === x)));
		if (!choosing) preview(c);
	};

	/* ----- help off: the player gathers the cards on the table himself ----- */
	function startHunt(c, t = []) {
		hunt = { c, t: new Set(t) };
		api.sfx('click');
		select(c);
		paintHunt();
	}
	function paintHunt() {
		table().forEach((x) => cards.get(x).classList.toggle('is-pick', !!hunt && hunt.t.has(x)));
		handNow.forEach((x) => cards.get(x).classList.toggle('is-sel', !!hunt && hunt.c === x));
		doBtn.hidden = !hunt;
		msg.hidden = !!hunt;
		if (!hunt) return;
		const n = hunt.t.size;
		put(doBtn, `<span>${n ? 'برمی‌دارم' : 'می‌گذارم زمین'}</span>`);
		doBtn.classList.toggle('is-take', n > 0);
	}
	function endHunt() {
		if (!hunt) return;
		hunt = null;
		paintHunt();
	}
	/** A jack takes with one touch: he always takes everything but queens and kings. */
	const gather = (x) => {
		const all = R.rankOf(hunt.c) === R.J && R.optionsOf(hunt.c, table())[0];
		const set = all && all.includes(x) ? all : [x];
		const on = !hunt.t.has(x);
		set.forEach((k) => (on ? hunt.t.add(k) : hunt.t.delete(k)));
		api.sfx('click');
		paintHunt();
	};
	const confirm = () => hunt && playCard(hunt.c, [...hunt.t]);
	/** These cards do not go together: they stay, nothing is lost but time. */
	function wrong(c, t) {
		const r = R.rankOf(c);
		const text = r === R.Q || r === R.K ? `${PIC[r]} فقط یک ${PIC[r]} را برمی‌دارد` : r === R.J ? 'سرباز همه را برمی‌دارد، جز شاه و بی‌بی' : 'این‌ها با هم یازده نمی‌شوند';
		[c, ...t].forEach((x) => {
			const el = cards.get(x);
			if (el && el.animate && !calm) el.animate({ translate: ['0 0', '-5px 0', '5px 0', '-3px 0', '0 0'] }, { duration: 340 });
		});
		api.sfx('wrong');
		hunt = null;
		paintHunt();
		select(-1);
		place();
		say(text, 'bad');
	}

	/* several sets: show them where the hand is, or tap the cards on the table */
	function openTray(c, opts, list = opts) {
		const full = table().length;
		choosing = { c, opts, list };
		handNow.forEach((x) => cards.get(x).classList.toggle('is-sel', x === c));
		const all = opts.flat();
		table().forEach((x) => {
			cards.get(x).classList.toggle('is-pick', list.some((o) => o.includes(x)));
			cards.get(x).classList.toggle('is-dim', !all.includes(x));
		});
		const surOk = R.rankOf(c) !== R.J && V.deal < V.deals && !V.full[mine()];
		tray.innerHTML = `<div class="ps-tray__h"><i class="ps-mini ps-x${R.suitOf(c)}">${cardFace(c)}</i><b>کدام را برمی‌داری؟</b><button type="button" class="ps-tray__x" data-cancel aria-label="برگشت"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
			<div class="ps-tray__l${list.length > 3 ? ' is-many' : ''}">${list.map((o) => `<button type="button" class="ps-set" data-set="${opts.indexOf(o)}" aria-label="${o.map(cardName).join(' و ')}">${o.map((x) => `<i class="ps-mini ps-x${R.suitOf(x)}${x === R.D10 || x === R.C2 ? ' is-gem' : ''}">${cardFace(x)}</i>`).join('')}${surOk && o.length === full ? '<em>سور</em>' : ''}</button>`).join('')}</div>`;
		tray.hidden = false;
		say('');
		api.sfx('click');
		if (!api.touch) tray.querySelector('[data-set]').focus({ preventScroll: true });
	}
	function closeTray() {
		if (!choosing) return;
		choosing = null;
		if (tray.contains(document.activeElement)) stage.focus({ preventScroll: true });
		tray.hidden = true;
		tray.textContent = '';
		layer.querySelectorAll('.is-dim, .is-pick, .is-sel').forEach((x) => x.classList.remove('is-dim', 'is-pick', 'is-sel'));
	}
	function cancel() {
		closeTray();
		endHunt();
		select(-1);
		place();
		prompt();
	}
	/** A card on the table was tapped while choosing: one set left → take it, else keep the sets that have it. */
	const narrow = (x) => {
		const { c, opts, list } = choosing;
		const fit = list.filter((o) => o.includes(x));
		if (fit.length === 1) return playCard(c, fit[0]);
		if (fit.length) openTray(c, opts, fit);
		else if (opts.some((o) => o.includes(x))) openTray(c, opts, opts.filter((o) => o.includes(x)));
	};

	/* ---------- input ---------- */
	const cardOf = (e) => {
		const el = e.target.closest && e.target.closest('.ps-card');
		return el ? Number(el.dataset.c) : -1;
	};
	const pt = (e) => {
		const a = wrap.getBoundingClientRect();
		return { x: e.clientX - a.left, y: e.clientY - a.top };
	};
	const inside = (p, r) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
	const inRug = (p) => inside(p, box(rug));
	const under = (p) => table().find((c) => inside(p, box(cards.get(c))));
	// The tray opens on release, under the finger: the click of that same tap must not choose a set or close it.
	// Only a press that began with the tray open counts (detail 0 = keyboard).
	let armed = false;
	L.on(wrap, 'pointerdown', () => (armed = !!(choosing || hunt)), true);
	const stray = (e) => !(choosing || hunt) || (!armed && e.detail !== 0);
	/** The phone was locked or another app came in front with a finger on a card: its «up» may never arrive. */
	const lost = () => {
		if (!drag) return;
		drag.el.classList.remove('is-drag', 'is-top');
		drag = null;
		rug.classList.remove('is-drop');
		select(-1);
		place();
	};
	L.on(document, 'visibilitychange', lost);
	L.on(window, 'blur', lost);
	L.on(layer, 'pointerdown', (e) => {
		if (drag && e.isPrimary && drag.id !== e.pointerId) lost();
		if (!canAct() || drag || (e.pointerType === 'mouse' && e.button)) return;
		const c = cardOf(e);
		if (!handNow.includes(c)) return;
		drag = { id: e.pointerId, c, el: cards.get(c), from: pt(e), moved: false };
		try {
			layer.setPointerCapture(e.pointerId);
		} catch (err) {
			/* synthetic pointer */
		}
		if (!choosing && !hunt) select(c);
	});
	L.on(layer, 'pointermove', (e) => {
		if (!drag) {
			if (e.pointerType === 'mouse' && canAct() && !choosing && !hunt) {
				const c = cardOf(e);
				const k = handNow.includes(c) ? c : -1;
				if (k !== sel) select(k);
			}
			return;
		}
		if (drag.id !== e.pointerId) return;
		const p = pt(e);
		if (!drag.moved && Math.hypot(p.x - drag.from.x, p.y - drag.from.y) < 9) return;
		if (!drag.moved) {
			drag.moved = true;
			if (choosing) closeTray();
			endHunt();
			select(drag.c);
			drag.el.classList.add('is-drag', 'is-top');
		}
		at(drag.el, p.x, p.y - (api.touch ? 26 : 0), 1, 0, 0);
		rug.classList.toggle('is-drop', inRug(p));
	});
	const letGo = (e, play) => {
		if (!drag || drag.id !== e.pointerId) return;
		const d = drag;
		drag = null;
		rug.classList.remove('is-drop');
		d.el.classList.remove('is-drag', 'is-top');
		if (!play || !canAct()) return void (select(-1), place());
		if (!d.moved) return tap(d.c);
		const p = pt(e);
		if (!inRug(p)) return void (select(-1), place(), prompt());
		const x = under(p);
		if (!help()) {
			// on a free place it lies down; on a card = «with this one», the rest is gathered and confirmed as usual
			if (x === undefined) return playCard(d.c, []);
			place();
			startHunt(d.c);
			return gather(x);
		}
		const opts = R.optionsOf(d.c, table());
		const fit = opts.filter((o) => o.includes(x));
		if (opts.length <= 1) return playCard(d.c, opts[0] || []);
		if (fit.length === 1) return playCard(d.c, fit[0]);
		place();
		openTray(d.c, opts, fit.length ? fit : opts);
	};
	L.on(layer, 'pointerup', (e) => letGo(e, true));
	L.on(layer, 'pointercancel', (e) => letGo(e, false));
	L.on(layer, 'pointerleave', () => !drag && !choosing && !hunt && sel >= 0 && !api.touch && select(-1));
	L.on(layer, 'click', (e) => {
		const c = cardOf(e);
		if (!hunt && !choosing) {
			if (c >= 0 && !help() && canAct() && !handNow.includes(c)) say('اول یک کارت از دستت انتخاب کن', 'turn');
			return;
		}
		if (stray(e)) return;
		if (hunt) return void (c >= 0 && !handNow.includes(c) && canAct() && gather(c));
		if (c < 0) cancel();
		else if (!handNow.includes(c)) narrow(c);
	});
	L.on(doBtn, 'click', (e) => !stray(e) && confirm());
	const showSet = (e) => {
		const b = e.target.closest('[data-set]');
		if (!choosing || !b) return;
		const o = choosing.opts[Number(b.dataset.set)];
		table().forEach((x) => cards.get(x).classList.toggle('is-pick', o.includes(x)));
	};
	L.on(tray, 'pointerover', (e) => e.pointerType === 'mouse' && showSet(e));
	L.on(tray, 'focusin', (e) => !api.touch && showSet(e));
	L.on(tray, 'click', (e) => {
		if (stray(e)) return;
		if (e.target.closest('[data-cancel]')) return cancel();
		const b = e.target.closest('[data-set]');
		if (b) playCard(choosing.c, choosing.opts[Number(b.dataset.set)]);
	});
	L.on(selfBtn, 'click', () => {
		selfBtn.hidden = true;
		if (ui.room) ui.room.move({ a: 'back' }).catch(() => {});
	});
	/* the lobby and the result of a table for three or four */
	L.on(ui.root, 'click', (e) => {
		const b = e.target.closest('[data-tb]');
		if (!b || !ui.room) return;
		api.sfx('click');
		const a = b.dataset.tb;
		const v = ui.room.view;
		if (a === 'bots') return ui.meanwhile({ type: 'ai', level: 'medium', options: { v: WAY[v.engine === 'pasur3' ? 3 : 4], len: v.state.len, help: Number(v.state.help) } });
		b.disabled = a === 'start' || a === 'again';
		ui.room.move(chairMove(b.dataset) || (a === 'len' || a === 'help' ? { a: 'opts', [a]: Number(b.dataset.t) } : { a })).then((res) => {
			b.disabled = false;
			const err = ui.root.querySelector('[data-mx-err]');
			if (err && res && !res.ok && res.message) err.textContent = res.message;
		}, () => (b.disabled = false));
	});
	L.on(
		window,
		'keydown',
		(e) => {
			if (e.key !== 'Escape' || !(choosing || hunt) || ui.layerOpen) return;
			e.preventDefault();
			e.stopImmediatePropagation();
			cancel();
		},
		true
	);
	let cursor = -1; // help off, keyboard: the card on the table I am at
	const aim = (c) => {
		cursor = c;
		table().forEach((x) => cards.get(x).classList.toggle('is-aim', x === c));
	};
	const stepIn = (list, now, d) => list[now < 0 ? (d > 0 ? 0 : list.length - 1) : (now + d + list.length) % list.length];
	L.on(window, 'keydown', (e) => {
		if (!api.running || !mode || ui.layerOpen || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea, select, dialog')) return;
		const arrow = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
		const go = e.key === 'Enter' || e.key === ' ';
		if (!arrow && !go) return;
		const b = document.activeElement && document.activeElement.closest('button, a');
		if (go && b) return; // a focused button does its own job
		e.preventDefault();
		if (!over.hidden) return void (count.kind === 'leaf' ? count.next() : go && !e.repeat && count.next());
		if (choosing) {
			const list = [...tray.querySelectorAll('[data-set]')];
			return list[(list.indexOf(document.activeElement) - arrow + list.length) % list.length].focus({ preventScroll: true }); // right to left
		}
		if (!canAct()) return;
		if (hunt) {
			// arrows go over the table, Space gathers, Enter does it
			if (arrow && table().length) {
				aim(stepIn(table(), table().indexOf(cursor), arrow));
				doBtn.setAttribute('aria-label', cardName(cursor));
			} else if (e.key === ' ' && table().includes(cursor)) gather(cursor);
			else if (e.key === 'Enter' && !e.repeat) (aim(-1), confirm());
			return;
		}
		if (arrow) {
			select(stepIn(handNow, handNow.indexOf(sel), arrow));
			say(cardName(sel), 'turn');
		} else if (!e.repeat && handNow.includes(sel)) tap(sel);
	});

	/* ---------- end of the match ---------- */
	const finish = () => {
		if (finished) return;
		finished = true;
		const v = V;
		const won = v.winner === mine();
		say(won ? (N === 4 ? 'بردید!' : 'بردی!') : 'این بار نشد', won ? 'win' : 'loss');
		if (won) {
			if (v.len === R.FULL && v.forfeit === null) api.unlock('full62');
			if (!isOnline()) {
				api.unlock('first_win');
				if (mode.level === 'hard') api.unlock('win_hard');
			}
		}
		if (isOnline()) {
			if (N === 2) return; // lib/match.js shows it
			const win = sides_().find((s) => s === v.winner);
			return ui.tableResult({
				won,
				title: won ? (N === 4 ? 'بردید!' : 'بردی!') : N === 4 ? 'این بار نشد' : `${sideName(win)} برد`,
				text: `${scores(v.pts)} امتیاز.${stats.sur ? ` ${fa(stats.sur)} سور زدی.` : ''}`,
				html: `<button type="button" class="${BTN_PRIMARY}" data-tb="again" data-autofocus>یک بازی دیگر</button>`,
			});
		}
		const lvl = mode.level;
		const a = v.pts[mine()];
		const b = Math.max(...v.pts.filter((_, s) => s !== mine()));
		const tip = won
			? stats.sur
				? `${fa(stats.sur)} سور هم زدی!`
				: 'دفعه بعد دنبال سور هم باش.'
			: stats.his
				? 'اگر جمع زمین از یازده کمتر باشد، حریف می‌تواند سور بزند.'
				: 'خاج‌ها را زودتر جمع کن؛ هفت‌تایشان هفت امتیاز دارد.';
		const text = `${scores(v.pts)} امتیاز. ${tip}`;
		if (won) {
			const score = Math.min(5000, Math.round((WIN[lvl] + Math.min(60, a - b) * 8 * MULT[lvl]) * (v.len === R.FULL ? 2.5 : 1)));
			return api.over({ score, meta: { mode: lvl, result: 'win', summary: text } });
		}
		api.setScore(0);
		const options = { v: WAY[N], len: v.len, help: Number(v.help) };
		ui.result({ title: 'این بار نشد', text, tone: 'loss', onPrimary: () => ui.enter({ type: 'ai', level: lvl, options }) });
	};

	function draw() {
		if (!wrap.clientWidth) return;
		measure();
		const art = $('art');
		const key = `${art.clientWidth}x${art.clientHeight}`;
		if (draw.key !== key) {
			draw.key = key;
			art.innerHTML = rugSvg(art.clientWidth, art.clientHeight);
		}
		place(0);
	}
	const ro = 'ResizeObserver' in window ? new ResizeObserver(draw) : null;
	if (ro) [wrap, rug, handEl, field].forEach((el) => ro.observe(el));
	seatsFor(2);
	draw();
	piles();
	sides();

	const inst = {
		noAutoPause: true,
		/** read-only QC hook */
		qc() {
			if (!V) return null;
			const r = box(rug);
			let fit = 0;
			if (!pumping) table().forEach((c) => { const b = box(cards.get(c)); fit = Math.max(fit, r.x - b.x, b.x + b.w - r.x - r.w, r.y - b.y, b.y + b.h - r.y - r.h); });
			return { np: N, seat: me, m: V.m, hand: V.hand, deal: V.deal, n: V.n, len: V.len, help: help(), turn: V.turn, me: handNow.slice(), table: table(), can: canAct() && !choosing, tray: !tray.hidden, hunt: hunt ? [hunt.c, ...hunt.t] : null, count: count.kind === 'leaf', sheet: count.kind === 'sheet', busy: pumping, tw: Math.round(g.tw), fit: Math.round(fit), over: V.over, pts: V.pts };
		},
		_jack: jack,
		get _s() {
			return S;
		},
		get _v() {
			return V;
		},
		serialize() {
			if (!S || isOnline() || finished) return null;
			return { s: S, r: seen.res, t: stats };
		},
		restore(d) {
			if (!d || !mode || isOnline() || !d.s || !Array.isArray(d.s.hands) || !Array.isArray(d.s.pile)) return;
			const m = mode;
			reset();
			mode = m;
			S = JSON.parse(JSON.stringify(d.s));
			if (!S.np) Object.assign(S, { np: 2, help: 1, full: [false, false], log: [], res: null }); // saved before there were tables
			if (d.t) stats = d.t;
			me = 0;
			people = [];
			seatsFor(S.np);
			V = R.viewOf(S, 0);
			if (V.res && V.res.h > (d.r || 0)) {
				// the points of the last hand were not read yet
				seen = { m: V.m, hand: V.res.h, deal: V.deals, ev: V.res.ev.n, res: d.r || 0 };
			} else hard(V);
			api.setScore(V.pts[0] * 10);
			sides();
			pump();
		},
		start(opts = {}) {
			held = false;
			reset();
			ui.start(opts);
		},
		pause() {
			held = true;
		},
		resume() {
			held = false;
		},
		destroy() {
			reset();
			clearInterval(ticking);
			rx.destroy();
			ro && ro.disconnect();
			L.off();
			ui.destroy();
			stage.classList.remove('ps-stage');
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
