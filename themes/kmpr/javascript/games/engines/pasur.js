/**
 * «پاسور» (چهاربرگ) — a card evening on the carpet: against the robot (3 levels) or online (2 seats).
 * Rules and robot: pasur-rules.js · server: inc/games-pasur.php (mirror of the rules, deals and checks every move).
 *
 * Everything on screen comes from a view (viewOf / the room), for the robot game too; the full local state `S` is only
 * touched by play() and the robot's turn. pump() brings the screen to the newest view step by step: a move (`ev`), the
 * end of a hand (`res` → sweep, sheet), a new hand, a new deal. `seen` = what was already shown, so nothing plays twice.
 */
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { reactions } from '../lib/reactions.js';
import { esc, fa, h, listeners, shuffle } from '../lib/util.js';
import * as R from './pasur-rules.js';
import { cardFace, cardName, rugSvg, SPRITE, suitIcon, TEA } from './pasur-art.js';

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

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('ps-stage');
	const L = listeners();
	const calm = api.reducedMotion;
	let mode = null;
	let S = null; // robot game: the whole state
	let V = null; // newest view of my seat
	let me = 0;
	let seen = noSeen();
	let shown = { got: [0, 0], clubs: [0, 0], sur: [0, 0], opp: 0, pile: 0 }; // counters on screen
	let handNow = []; // my cards on screen
	let slots = []; // table: slot → card (or undefined)
	let pumping = false;
	let choosing = null; // { c, opts, list, i }
	let sheetDone = null;
	let sel = -1;
	let finished = false;
	let resolved = [];
	let stats = { sur: 0, his: 0, clubs: 0 };
	let off = -1e9; // server clock − this clock, seconds
	let drag = null; // the card under the finger
	let late = 0; // how often this match was told that the time played for me
	const cards = new Map(); // card → element

	const rx = reactions({ api, stage, side: (mine) => sideEl[mine ? 'me' : 'op'].querySelector('[data-av]').parentNode, room: () => (isOnline() ? ui.room : null) });
	const ui = createMatchUI(stage, api, {
		onReact: rx.on,
		ai: LEVELS,
		local: false,
		online: true,
		options: [{ key: 'best_of', label: 'بازی تا کجا؟', choices: [[1, 'کوتاه، یک دست'], [R.FULL, `کامل، تا ${fa(R.FULL)} امتیاز`]], value: 1 }],
		summary: () => (V ? (V.len === R.FULL ? `تو ${fa(V.pts[me])}، حریف ${fa(V.pts[1 - me])}` : 'یک دست پاسور') : ''),
		activeSeat: (v) => {
			queueMicrotask(sides); // presence changed too
			return v.state && !v.state.over ? v.state.turn : null;
		},
		onStart: (m) => {
			reset();
			mode = m;
			if (m.type === 'online') {
				me = m.view.seat;
				return; // onRoomState follows at once
			}
			me = 0;
			S = R.newMatch(Number(m.options && m.options.best_of) || 1, Math.random() < 0.5 ? 1 : 0, newDeck());
			V = R.viewOf(S, 0);
			seen = noSeen(V.m);
			pump();
		},
		onRoomState: (v) => {
			if (!isOnline() || !v.state || !v.state.table) return;
			const first = !V;
			if (v.now) off = Math.max(off, v.now - Date.now() / 1000); // the quickest answer is the nearest to the server's clock
			if (V && v.state.n !== V.n) letTime();
			me = v.seat;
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
				if (V.n > 1 && !pumping) hard(V); // came back in the middle of a match
			}
			pump();
		},
		resultCap: 26000, // the points of the last hand are read first
		onRoundResolved: () => (pumping ? new Promise((ok) => resolved.push(ok)) : Promise.resolve()),
		resultText: (v) => {
			const s = v.state;
			if (!s || !s.pts) return null;
			const left = s.forfeit !== null && s.forfeit !== undefined;
			const pts = s.res ? `امتیاز تو ${fa(s.pts[v.seat])}، امتیاز حریف ${fa(s.pts[1 - v.seat])}.` : '';
			return { title: s.winner === v.seat ? 'بردی!' : 'این بار نشد', text: left ? `${s.forfeit === v.seat ? 'از بازی بیرون رفتی.' : 'حریف از بازی بیرون رفت.'} ${pts}` : `${pts}${stats.sur ? ` ${fa(stats.sur)} سور زدی.` : ''}` };
		},
		onMenu: () => {
			reset();
			sides();
			say('');
		},
	});
	const isOnline = () => !!mode && mode.type === 'online';

	/* ---------- DOM ---------- */
	const side = (k) => `<div class="ps-side ps-side--${k}" data-side="${k}">
			<span class="ps-who"><span class="ps-av" data-av></span><span class="ps-nm"><b data-name></b><small data-pts></small></span></span>
			${k === 'op' ? '<span class="ps-backs" data-backs aria-hidden="true"></span>' : '<p class="ps-msg" data-msg aria-live="polite"></p>'}
			<span class="ps-got" data-got></span>
		</div>`;
	const wrap = h(`<div class="ps">${SPRITE}
		${side('op')}
		<div class="ps-rug" data-rug><div class="ps-art" data-art aria-hidden="true"></div><div class="ps-field" data-field></div><span class="ps-deck" data-deck aria-hidden="true"></span>${TEA}</div>
		${side('me')}
		<div class="ps-hand" data-hand></div>
		<div class="ps-cards" data-cards role="group" aria-label="کارت‌های تو و کارت‌های زمین"></div>
		<div class="ps-tray" data-tray hidden></div>
		<div class="ps-sur" data-sur aria-hidden="true" hidden></div>
		<div class="ps-over" data-over hidden><div class="ps-sheet" data-sheet role="dialog" aria-label="امتیازهای این دست"></div></div>
	</div>`);
	ui.board.appendChild(wrap);
	const $ = (n) => wrap.querySelector(`[data-${n}]`);
	const layer = $('cards');
	const rug = $('rug');
	const field = $('field');
	const handEl = $('hand');
	const deckEl = $('deck');
	const tray = $('tray');
	const over = $('over');
	const sheet = $('sheet');
	const surEl = $('sur');
	const msg = $('msg');
	const backs = $('backs');
	const sideEl = { op: wrap.querySelector('[data-side="op"]'), me: wrap.querySelector('[data-side="me"]') };
	sideEl.me.querySelector('.ps-who').appendChild(rx.button);
	sideEl.me.appendChild(rx.tray);
	const put = (el, html) => el._h !== html && (el.innerHTML = el._h = html);

	const say = (t, tone = '') => {
		if (msg.textContent !== t) msg.textContent = t;
		msg.dataset.tone = tone;
		ui.status(t, tone);
	};

	/* ---------- time: one list, a restart leaves nothing behind (a dropped wait never comes back) ---------- */
	const timers = new Set();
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
		timers.forEach(clearTimeout);
		timers.clear();
		pumping = false;
		sheetDone = null;
		over.hidden = true;
		surEl.hidden = true;
		rug.classList.remove('is-sur');
		closeTray();
		resolved.splice(0).forEach((f) => f());
	};
	const clearAll = () => {
		layer.textContent = '';
		cards.clear();
		handNow = [];
		slots = [];
		sel = -1;
		shown = { got: [0, 0], clubs: [0, 0], sur: [0, 0], opp: 0, pile: 0 };
	};
	const reset = () => {
		stopAll();
		clearAll();
		mode = S = V = null;
		seen = noSeen();
		finished = false;
		late = 0;
		stats = { sur: 0, his: 0, clubs: 0 };
		api.setScore(0);
		piles();
	};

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
		const gap = Math.max(5, g.cw * 0.1);
		let best = null;
		for (let cols = 1; cols <= cap; cols++) {
			const rows = Math.ceil(cap / cols);
			const w = Math.min(g.cw * 0.94, (W - gap * (cols - 1)) / cols, (H - gap * (rows - 1)) / rows / RATIO);
			const far = Math.abs(Math.log(cols / rows / RATIO / (W / H)));
			if (!best || w > best.w + 0.5 || (w > best.w - 0.5 && far < best.far)) best = { cols, rows, w, far, gap };
		}
		return best;
	};
	const measure = () => {
		if (!wrap.clientWidth) return;
		g.hand = box(handEl);
		g.field = box(field);
		const two = g.hand.w < g.hand.h * 1.3; // the hand stands beside the carpet: 2 × 2
		g.two = two;
		g.cw = two ? Math.min(g.hand.w * 0.42, (g.hand.h - 12) / 2 / RATIO, 124) : Math.min((g.hand.w - 34) / 4, (g.hand.h - 12) / RATIO, 108);
		wrap.style.setProperty('--cw', g.cw.toFixed(1) + 'px');
	};
	const tilt = (c) => ((c * 37) % 11) / 2.2 - 2.3;
	const at = (el, x, y, k = 1, r = 0, ms = 260) => {
		el.style.transitionDuration = (calm ? 1 : ms) + 'ms';
		el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg) scale(${k.toFixed(3)})`;
	};
	const handSpot = (i, n) => {
		const { cx, cy, w } = g.hand;
		if (g.two) return { x: cx + ((i % 2) - 0.5) * (g.cw + 10), y: cy + (((i / 2) | 0) - 0.5) * (g.cw * RATIO + 10), r: 0 };
		const st = Math.min(g.cw + 14, (w - g.cw - 4) / Math.max(1, n - 1));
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
		const cols = Math.max(1, Math.min(G.cols, slots.length));
		const rows = Math.max(1, Math.ceil(slots.length / G.cols));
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
	const flip = (el) => !calm && el.animate && el.animate({ rotate: ['y 88deg', 'y 0deg'] }, { duration: 260, easing: 'ease-out' });
	const drop = (c) => {
		const el = cards.get(c);
		el && el.remove();
		cards.delete(c);
	};

	/* ---------- the two strips ---------- */
	const stack = (n, sur) => `<span class="ps-stack${n ? '' : ' is-empty'}" style="--h:${Math.min(6, Math.ceil(n / 7))}">${'<i></i>'.repeat(Math.min(4, sur))}<b></b></span>`;
	const piles = () => {
		['me', 'op'].forEach((k) => {
			const s = k === 'me' ? me : 1 - me;
			const el = sideEl[k].querySelector('[data-got]');
			put(el, `${stack(shown.got[s], shown.sur[s])}<span class="ps-got__t"><span class="ps-got__c">${suitIcon(R.CLUB)}${fa(shown.clubs[s])}</span>${shown.sur[s] ? `<span>سور ${fa(shown.sur[s])}</span>` : ''}</span>`);
			el.setAttribute('aria-label', `${fa(shown.got[s])} کارت، ${fa(shown.clubs[s])} خاج، ${fa(shown.sur[s])} سور`);
		});
		put(backs, '<i></i>'.repeat(shown.opp));
		deckEl.style.setProperty('--h', Math.ceil(shown.pile / 8));
		deckEl.hidden = !shown.pile;
	};
	const oppName = () => {
		const p = isOnline() && ui.room && ui.room.view && ui.room.view.players.find((x) => x.seat !== me);
		return p ? p.nick : 'ربات';
	};
	function sides() {
		if (!wrap.isConnected) return;
		rx.show(isOnline() && !!V && !V.over);
		const pl = isOnline() && ui.room && ui.room.view ? ui.room.view.players : null;
		const foe = pl && pl.find((x) => x.seat !== me);
		const lvl = LEVELS.find((l) => mode && l.id === mode.level);
		const pts = (s) => (V && V.len === R.FULL ? `${fa(V.pts[s])} امتیاز` : '');
		put(sideEl.me.querySelector('[data-av]'), playerAvatar('me', 34));
		put(sideEl.me.querySelector('[data-name]'), 'تو');
		put(sideEl.me.querySelector('[data-pts]'), pts(me));
		put(sideEl.op.querySelector('[data-av]'), `${playerAvatar(foe || { player: 'pasur-bot', avatar: { style: 'bot', hue: 28 } }, 34)}${foe ? `<i class="${foe.online && !foe.left ? 'is-on' : ''}"></i>` : ''}`);
		put(sideEl.op.querySelector('[data-name]'), foe ? esc(foe.nick) : 'ربات');
		put(sideEl.op.querySelector('[data-pts]'), pts(1 - me) || (foe || !lvl ? '' : lvl.label));
		const t = V && !V.over && !pumping ? V.turn : -1;
		sideEl.me.classList.toggle('is-turn', t === me);
		sideEl.op.classList.toggle('is-turn', t === 1 - me);
		clock();
	}

	/* ---------- online: the time of a turn, a ring around the picture that empties ---------- */
	const TURN = 40; // KMPR_PS_TIME
	let told = 0;
	function clock() {
		const on = isOnline() && !!V && !V.over && !!V.dl && !pumping;
		const left = on ? V.dl - Date.now() / 1000 - off : 0;
		['me', 'op'].forEach((k) => {
			const el = sideEl[k];
			const mine = on && el.classList.contains('is-turn');
			el.classList.toggle('is-timed', mine);
			el.classList.toggle('is-late', mine && left <= 10);
			if (mine) el.style.setProperty('--left', Math.max(0, Math.min(1, left / TURN)).toFixed(3));
		});
		const sec = Math.ceil(left);
		if (!on || V.turn !== me || sec > 10 || sec < 1 || sec === told) return;
		told = sec;
		if (sec <= 5) api.sfx([['sine', 660, 640, 0.07, 0.05, 0]]);
		if (!choosing && over.hidden) say(`${fa(sec)} ثانیه وقت داری`, 'turn');
	}
	const ticking = setInterval(clock, 250);
	/** The turn went on without me: nothing half chosen or half dragged may stay. */
	function letTime() {
		if (choosing) cancel();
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
	const newHand = async (v) => {
		clearAll();
		seen.hand = v.hand;
		seen.deal = 0;
		shown.pile = 48;
		piles();
		sides();
		say(v.dealer === me ? `تو کارت می‌دهی، ${oppName()} شروع می‌کند` : `${oppName()} کارت می‌دهد، تو شروع می‌کنی`);
		const ev = v.ev && v.ev.h === v.hand && v.ev.n > seen.ev ? v.ev : null;
		const open = !ev ? v.table : ev.t.length ? v.table.concat(ev.t) : v.table.filter((c) => c !== ev.c);
		await wait(350);
		for (const c of open) {
			const el = make(c, deckSpot());
			addSlot(c);
			flip(el);
			place(300);
			api.sfx('flip');
			await wait(110);
		}
		await wait(200);
	};
	const deal = async (v) => {
		seen.deal = v.deal;
		const list = slots.filter((c) => c !== undefined);
		slots = list; // close the gaps while the cards are moving anyway
		if (v.deal === R.DEALS) say('دور آخر؛ دیگر سور حساب نیست');
		handNow = [];
		for (const c of v.me.slice().sort((a, b) => R.valueOf(a) - R.valueOf(b) || a - b)) {
			const el = make(c, deckSpot());
			el.classList.add('is-mine');
			el.setAttribute('role', 'button');
			flip(el);
			handNow.push(c);
			shown.opp++;
			shown.pile -= 2;
			piles();
			place(300);
			api.sfx('flip');
			await wait(90);
		}
		shown.opp = R.CARDS;
		shown.pile = v.pile;
		piles();
		await wait(v.deal === R.DEALS ? 900 : 260);
	};
	/** «۷ با ۴ شد یازده» */
	const story = (ev) => {
		const mine = ev.s === me;
		const r = R.rankOf(ev.c);
		if (!ev.t.length) return mine ? '' : `${oppName()} ${cardName(ev.c)} گذاشت`;
		if (r === R.J) return mine ? 'سربازت همه را برد' : 'سرباز حریف همه را برد';
		if (PIC[r]) return mine ? `${PIC[r]} را بردی` : `${oppName()} ${PIC[r]} را برد`;
		return `${[ev.c, ...ev.t].map((c) => fa(R.valueOf(c))).join(' و ')} شد یازده`;
	};
	const showEv = async (ev) => {
		const mine = ev.s === me;
		seen.ev = ev.n;
		if (ev.a && mine) tellLate();
		handNow = handNow.filter((c) => c !== ev.c);
		sel = -1;
		let el = cards.get(ev.c);
		if (!el) {
			el = make(ev.c, mine ? { x: g.hand.cx, y: g.hand.cy } : spot(backs), mine ? 1 : 0.5);
			flip(el);
		}
		if (!mine) shown.opp = Math.max(0, shown.opp - 1);
		el.classList.remove('is-mine', 'is-can', 'is-sel', 'is-drag');
		el.setAttribute('role', 'img');
		piles();
		sides();
		layer.querySelectorAll('.is-dim, .is-pick').forEach((x) => x.classList.remove('is-dim', 'is-pick'));
		say(story(ev), ev.t.length ? (mine ? 'good' : 'bad') : '');
		if (!ev.t.length) {
			addSlot(ev.c);
			place(300);
			api.sfx('flip');
			await wait(mine ? 260 : 460);
			return;
		}
		// lay it half over what it takes, then sweep all of it away
		const taken = ev.t.map((c) => make(c));
		const spots = ev.t.map((c) => tableSpot(Math.max(0, slots.indexOf(c))));
		const near = spots.reduce((a, b) => (b.y > a.y ? b : a));
		el.classList.add('is-top');
		at(el, near.x + g.tw * 0.24, near.y + g.tw * 0.42, near.k * 1.06, 5, 300);
		place(260);
		taken.forEach((x) => x.classList.add('is-take'));
		api.sfx('flip');
		await wait(mine ? 640 : 880);
		dropSlots(ev.t);
		if (ev.sur) await surShow(mine);
		await sweep([ev.c, ...ev.t], ev.s, ev.sur);
	};
	const sweep = async (list, s, sur = false) => {
		const to = spot(sideEl[s === me ? 'me' : 'op'].querySelector('.ps-stack'));
		list.forEach((c, i) => {
			const el = cards.get(c);
			if (!el) return;
			el.classList.add('is-top');
			el.style.transitionDelay = i * 25 + 'ms';
			at(el, to.x, to.y, 0.3, sur && !i ? 90 : 0, 300);
		});
		api.sfx(s === me ? 'coin' : 'click');
		await wait(330 + list.length * 25);
		list.forEach(drop);
		shown.got[s] += list.length;
		shown.clubs[s] += list.filter((c) => R.suitOf(c) === R.CLUB).length;
		if (sur) shown.sur[s]++;
		piles();
	};
	const surShow = async (mine) => {
		if (mine) {
			stats.sur++;
			api.unlock('sur');
		} else stats.his++;
		const petals = Array.from({ length: mine ? 16 : 0 }, (_, i) => `<i style="--a:${i * 22.5 + (i % 3) * 7}deg;--d:${5.2 + (i % 4) * 1.3}rem;--t:${(i % 5) * 40}ms"></i>`).join('');
		surEl.innerHTML = `<div class="ps-sur__in">${petals}<b>سور!</b><small>${mine ? `زمین خالی شد، ${fa(R.PTS.sur)} امتیاز` : 'حریف زمین را خالی کرد'}</small></div>`;
		const f = g.field;
		surEl.style.left = f.cx + 'px';
		surEl.style.top = f.cy + 'px';
		surEl.className = `ps-sur ${mine ? 'is-mine' : 'is-his'}`;
		surEl.hidden = false;
		rug.classList.toggle('is-sur', mine);
		if (mine) {
			// a short run on the santur
			api.sfx([392, 466, 494, 587, 698, 784].map((f0, i) => ['triangle', f0, f0, 0.5, 0.13 + i * 0.008, i * 0.085]).concat([['sine', 1568, 1568, 0.6, 0.06, 0.56]]));
			if (navigator.vibrate && api.touch) navigator.vibrate([14, 60, 22]);
		} else api.sfx('wrong');
		await wait(mine ? 1650 : 1250);
		surEl.hidden = true;
		rug.classList.remove('is-sur');
	};

	/* ---------- end of a hand ---------- */
	const showRes = async (v) => {
		const { res } = v;
		if (res.left.length && res.to >= 0) {
			slots = slots.map((c) => (c === undefined || res.left.includes(c) ? c : undefined));
			say(res.to === me ? 'آخرین کارت‌های زمین به تو رسید' : 'آخرین کارت‌های زمین به حریف رسید');
			await wait(520);
			slots = [];
			await sweep(res.left.filter((c) => cards.has(c)), res.to);
			await wait(250);
		}
		seen.res = res.h;
		const [a, b] = [res.r[me], res.r[1 - me]];
		stats.clubs += a[0];
		if (a[0] >= R.CLUBS) api.unlock('clubs7');
		if (a[1] && a[2]) api.unlock('gems');
		if (!isOnline()) api.setScore(res.pts[me] * 10);
		sides();
		const P = R.PTS;
		const cell = (p, note = '') => `<td class="${p ? '' : 'is-nil'}"><b>${fa(p)}</b>${note ? `<small>${note}</small>` : ''}</td>`;
		const row = (i, icon, name, note, x, y, nx = '', ny = '') => `<tr style="--i:${i}"><th scope="row"><span>${icon}<span>${name} <small>${note}</small></span></span></th>${cell(x, nx)}${cell(y, ny)}</tr>`;
		const mini = (c) => `<i class="ps-mini ps-x${R.suitOf(c)}">${cardFace(c)}</i>`;
		const word = (t) => `<i class="ps-mini ps-mini--w">${t}</i>`;
		const full = v.len === R.FULL;
		const head = a[6] === b[6] ? 'این دست مساوی شد' : a[6] > b[6] ? 'این دست مال تو شد' : `این دست را ${esc(oppName())} برد`;
		const again = !v.over && !full ? 'مساوی شدید؛ یک دست دیگر!' : '';
		sheet.innerHTML = `<div class="ps-sheet__top"><h3>${head}</h3>
				${again ? `<p>${again}</p>` : res.left.length && res.to >= 0 ? `<p>${fa(res.left.length)} کارت آخر زمین هم ${res.to === me ? 'به تو رسید، چون آخرین بار تو برداشتی.' : 'به حریف رسید، چون آخرین بار او برداشت.'}</p>` : ''}</div>
			<table><thead><tr><th scope="col"><span class="sr-only">امتیاز</span></th><th scope="col">تو</th><th scope="col">${isOnline() ? 'حریف' : 'ربات'}</th></tr></thead><tbody>
				${row(0, `<i class="ps-mini ps-mini--s">${suitIcon(R.CLUB)}</i>`, 'هفت خاج', 'هفت تا یا بیشتر', a[0] >= R.CLUBS ? P.clubs : 0, b[0] >= R.CLUBS ? P.clubs : 0, `${fa(a[0])} خاج`, `${fa(b[0])} خاج`)}
				${row(1, mini(R.D10), 'ده خشت', '', a[2] * P.d10, b[2] * P.d10)}
				${row(2, mini(R.C2), 'دو خاج', '', a[1] * P.c2, b[1] * P.c2)}
				${row(3, word('آس'), 'آس‌ها', 'هر کدام یک', a[3], b[3])}
				${row(4, word('J'), 'سربازها', 'هر کدام یک', a[4], b[4])}
				${row(5, word('سور'), 'سورها', 'هر کدام پنج', a[5] * P.sur, b[5] * P.sur, a[5] ? `${fa(a[5])} سور` : '', b[5] ? `${fa(b[5])} سور` : '')}
			</tbody><tfoot><tr style="--i:6"><th scope="row">جمع این دست</th><td>${fa(a[6])}</td><td>${fa(b[6])}</td></tr>
				${full ? `<tr class="is-all" style="--i:7"><th scope="row">کل بازی، تا ${fa(R.FULL)}</th><td>${fa(res.pts[me])}</td><td>${fa(res.pts[1 - me])}</td></tr>` : ''}</tfoot></table>
			<button type="button" class="ps-btn" data-next>${v.over ? 'دیدن نتیجه' : 'دست بعد'}</button>`;
		say('');
		await calmNow();
		over.hidden = false;
		api.sfx(a[6] >= b[6] ? 'level' : 'click');
		if (!api.touch) sheet.querySelector('[data-next]').focus({ preventScroll: true });
		await new Promise((ok) => {
			sheetDone = ok;
			if (isOnline()) wait(20000).then(ok); // the next hand does not wait for a reader
		});
		sheetDone = null;
		over.hidden = true;
		if (sheet.contains(document.activeElement)) stage.focus({ preventScroll: true });
	};

	/* ---------- bring the screen to the newest view ---------- */
	const pump = async () => {
		if (pumping || !V || !mode) return;
		pumping = true;
		for (;;) {
			const v = V;
			if (!g.hand) measure();
			if (v.res && v.res.h > seen.res) {
				if (v.res.ev.n > seen.ev) await showEv(v.res.ev);
				await showRes(v);
				continue;
			}
			if (v.over) break;
			if (v.hand !== seen.hand) {
				await newHand(v);
				continue;
			}
			const ev = v.ev && v.ev.h === v.hand && v.ev.n > seen.ev ? v.ev : null;
			if (ev && ev.d === seen.deal) {
				await showEv(ev);
				continue;
			}
			if (v.deal !== seen.deal) {
				await deal(v);
				continue;
			}
			if (S && !S.over && S.turn === 1) {
				say('ربات فکر می‌کند…');
				sideEl.op.classList.add('is-turn');
				await wait(560 + Math.random() * 320);
				await calmNow();
				const m = R.decide(R.botView(S, 1), mode.level);
				R.play(S, 1, m.c, m.t, newDeck);
				V = R.viewOf(S, 0);
				api.save && api.save();
				continue;
			}
			break;
		}
		pumping = false;
		sides();
		resolved.splice(0).forEach((f) => f());
		if (V.over) return finish();
		prompt();
	};
	/** Show a view at once, without the story before it. */
	const hard = (v) => {
		clearAll();
		seen = { m: v.m, hand: v.hand, deal: v.deal, ev: v.n, res: v.res ? v.res.h : 0 };
		shown = { got: v.got.slice(), clubs: v.clubs.slice(), sur: v.sur.slice(), opp: v.opp, pile: v.pile };
		v.table.forEach((c) => (make(c), addSlot(c)));
		handNow = v.me.slice().sort((a, b) => R.valueOf(a) - R.valueOf(b) || a - b);
		handNow.forEach((c) => {
			const el = make(c);
			el.classList.add('is-mine');
			el.setAttribute('role', 'button');
		});
		measure();
		piles();
		place(0);
	};

	const canAct = () => !!V && !!mode && !pumping && !V.over && V.turn === me && handNow.length > 0 && !ui.layerOpen && over.hidden;
	const prompt = () => {
		const mine = canAct() || (V && V.turn === me && !V.over);
		handNow.forEach((c) => cards.get(c) && cards.get(c).classList.toggle('is-can', !!mine && R.optionsOf(c, table()).length > 0));
		if (!V || V.over) return;
		if (!mine) return say(`نوبت ${oppName()}…`);
		const easy = V.hand === 1 && V.deal === 1 && V.n < 4;
		say(!table().length ? 'زمین خالی است؛ یک کارت بگذار' : easy ? 'نوبت توست: با زمین یازده بساز' : 'نوبت توست', 'turn');
	};

	/* ---------- my move ---------- */
	const playCard = (c, t) => {
		if (!canAct()) return;
		closeTray();
		if (navigator.vibrate && api.touch) navigator.vibrate(8);
		if (S) {
			if (R.play(S, 0, c, t, newDeck)) return place();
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
		pumping = true;
		const sur = t.length > 0 && t.length === table().length && R.rankOf(c) !== R.J && v.deal < R.DEALS;
		let req = room.move({ c, t }).catch(() => null);
		await showEv({ n: v.n + 1, h: v.hand, d: v.deal, s: me, c, t, sur });
		let res = await req;
		if (res && !res.ok && res.code === 'stale') {
			await wait(1100);
			if (ui.room === room && room.view.state.n === v.n) res = await room.move({ c, t }).catch(() => null);
		}
		if (ui.room !== room || !isOnline()) return;
		pumping = false;
		V = room.view.state;
		if ((!res || !res.ok) && (V.n === v.n || V.me.includes(c))) {
			// not taken: lost on the way, or the time was up a moment before it
			api.sfx('wrong');
			hard(V);
			if (V.n === v.n) api.toast('حرکتت به سرور نرسید. دوباره بزن.', 'warn');
			else tellLate();
		}
		pump();
	};
	/** A tap on a card of the hand. */
	const tap = (c) => {
		if (!canAct()) return;
		if (choosing && choosing.c === c) return cancel();
		const opts = R.optionsOf(c, table());
		if (opts.length > 1) return openTray(c, opts);
		playCard(c, opts[0] || []);
	};
	const preview = (c) => {
		const all = c >= 0 ? R.optionsOf(c, table()).flat() : [];
		table().forEach((x) => cards.get(x).classList.toggle('is-pick', all.includes(x)));
	};
	const select = (c) => {
		sel = c;
		handNow.forEach((x) => cards.get(x).classList.toggle('is-sel', x === c));
		if (!choosing) preview(c);
	};

	/* several sets: show them where the hand is, or tap the cards on the carpet */
	function openTray(c, opts, list = opts) {
		const full = table().length;
		choosing = { c, opts, list };
		handNow.forEach((x) => cards.get(x).classList.toggle('is-sel', x === c));
		const all = opts.flat();
		table().forEach((x) => {
			cards.get(x).classList.toggle('is-pick', list.some((o) => o.includes(x)));
			cards.get(x).classList.toggle('is-dim', !all.includes(x));
		});
		const surOk = R.rankOf(c) !== R.J && V.deal < R.DEALS;
		tray.innerHTML = `<div class="ps-tray__h"><i class="ps-mini ps-x${R.suitOf(c)}">${cardFace(c)}</i><b>کدام را برمی‌داری؟</b><button type="button" class="ps-tray__x" data-cancel aria-label="برگشت"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
			<div class="ps-tray__l">${list.map((o) => `<button type="button" class="ps-set" data-set="${opts.indexOf(o)}" aria-label="${o.map(cardName).join(' و ')}">${o.map((x) => `<i class="ps-mini ps-x${R.suitOf(x)}${x === R.D10 || x === R.C2 ? ' is-gem' : ''}">${cardFace(x)}</i>`).join('')}${surOk && o.length === full ? '<em>سور</em>' : ''}</button>`).join('')}</div>`;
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
	const cancel = () => {
		closeTray();
		select(-1);
		place();
		prompt();
	};
	/** A card on the carpet was tapped while choosing: one set left → take it, else keep the sets that have it. */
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
	const inRug = (p) => {
		const r = box(rug);
		return p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
	};
	const under = (p) => table().find((c) => {
		const r = box(cards.get(c));
		return p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
	});
	// The tray opens on release, under the finger: the click of that same tap must not choose a set or close it.
	// Only a press that began with the tray open counts (detail 0 = keyboard).
	let armed = false;
	L.on(wrap, 'pointerdown', () => (armed = !!choosing), true);
	const stray = (e) => !choosing || (!armed && e.detail !== 0);
	L.on(layer, 'pointerdown', (e) => {
		if (!canAct() || drag || (e.pointerType === 'mouse' && e.button)) return;
		const c = cardOf(e);
		if (!handNow.includes(c)) return;
		drag = { id: e.pointerId, c, el: cards.get(c), from: pt(e), moved: false };
		try {
			layer.setPointerCapture(e.pointerId);
		} catch (err) {
			/* synthetic pointer */
		}
		if (!choosing) select(c);
	});
	L.on(layer, 'pointermove', (e) => {
		if (!drag) {
			if (e.pointerType === 'mouse' && canAct() && !choosing) {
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
		const back = () => (select(-1), place());
		if (!inRug(p)) return back();
		const opts = R.optionsOf(d.c, table());
		const x = under(p);
		const fit = opts.filter((o) => o.includes(x));
		if (opts.length <= 1) return playCard(d.c, opts[0] || []);
		if (fit.length === 1) return playCard(d.c, fit[0]);
		place();
		openTray(d.c, opts, fit.length ? fit : opts);
	};
	L.on(layer, 'pointerup', (e) => letGo(e, true));
	L.on(layer, 'pointercancel', (e) => letGo(e, false));
	L.on(layer, 'pointerleave', () => !drag && !choosing && sel >= 0 && !api.touch && select(-1));
	L.on(layer, 'click', (e) => {
		if (stray(e)) return;
		const c = cardOf(e);
		if (c < 0) cancel();
		else if (!handNow.includes(c)) narrow(c);
	});
	L.on(tray, 'pointerover', (e) => {
		const b = e.target.closest('[data-set]');
		if (!choosing || !b || e.pointerType !== 'mouse') return;
		const o = choosing.opts[Number(b.dataset.set)];
		table().forEach((x) => cards.get(x).classList.toggle('is-pick', o.includes(x)));
	});
	L.on(tray, 'focusin', (e) => {
		const b = e.target.closest('[data-set]');
		if (!choosing || !b || api.touch) return;
		const o = choosing.opts[Number(b.dataset.set)];
		table().forEach((x) => cards.get(x).classList.toggle('is-pick', o.includes(x)));
	});
	L.on(tray, 'click', (e) => {
		if (stray(e)) return;
		if (e.target.closest('[data-cancel]')) return cancel();
		const b = e.target.closest('[data-set]');
		if (b) playCard(choosing.c, choosing.opts[Number(b.dataset.set)]);
	});
	const next = () => sheetDone && !ui.layerOpen && sheetDone();
	L.on(over, 'click', (e) => e.target.closest('[data-next]') && next());
	L.on(
		window,
		'keydown',
		(e) => {
			if (e.key !== 'Escape' || !choosing || ui.layerOpen) return;
			e.preventDefault();
			e.stopImmediatePropagation();
			cancel();
		},
		true
	);
	L.on(window, 'keydown', (e) => {
		if (!api.running || !mode || ui.layerOpen || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea, select, dialog')) return;
		const arrow = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
		const go = e.key === 'Enter' || e.key === ' ';
		if (!arrow && !go) return;
		const b = document.activeElement && document.activeElement.closest('button, a');
		if (go && b) return; // a focused button does its own job
		e.preventDefault();
		if (!over.hidden) return void (go && !e.repeat && next());
		if (choosing) {
			const list = [...tray.querySelectorAll('[data-set]')];
			const i = list.indexOf(document.activeElement);
			return list[(i - arrow + list.length) % list.length].focus({ preventScroll: true }); // right to left
		}
		if (!canAct()) return;
		if (arrow) {
			const i = handNow.indexOf(sel);
			select(handNow[i < 0 ? (arrow > 0 ? 0 : handNow.length - 1) : (i + arrow + handNow.length) % handNow.length]);
			say(cardName(sel), 'turn');
		} else if (!e.repeat && handNow.includes(sel)) tap(sel);
	});

	/* ---------- end of the match ---------- */
	const finish = () => {
		if (finished) return;
		finished = true;
		const v = V;
		const won = v.winner === me;
		say(won ? 'بردی!' : 'این بار نشد', won ? 'win' : 'loss');
		if (won) {
			if (v.len === R.FULL && v.forfeit === null) api.unlock('full62');
			if (!isOnline()) {
				api.unlock('first_win');
				if (mode.level === 'hard') api.unlock('win_hard');
			}
		}
		if (isOnline()) return;
		const lvl = mode.level;
		const [a, b] = [v.pts[0], v.pts[1]];
		const tip = won
			? stats.sur
				? `${fa(stats.sur)} سور هم زدی!`
				: 'دفعه بعد دنبال سور هم باش.'
			: stats.his
				? 'اگر جمع زمین از یازده کمتر باشد، حریف می‌تواند سور بزند.'
				: 'خاج‌ها را زودتر جمع کن؛ هفت‌تایشان هفت امتیاز دارد.';
		const text = `تو ${fa(a)} امتیاز، ربات ${fa(b)} امتیاز. ${tip}`;
		if (won) {
			const score = Math.min(5000, Math.round((WIN[lvl] + Math.min(60, a - b) * 8 * MULT[lvl]) * (v.len === R.FULL ? 2.5 : 1)));
			return api.over({ score, meta: { mode: lvl, result: 'win', summary: text } });
		}
		api.setScore(0);
		ui.result({ title: 'این بار نشد', text, tone: 'loss', onPrimary: () => ui.enter({ type: 'ai', level: lvl, options: { best_of: v.len } }) });
	};

	const draw = () => {
		if (!wrap.clientWidth) return;
		measure();
		const r = rug;
		const key = `${r.clientWidth}x${r.clientHeight}`;
		if (draw.key !== key) {
			draw.key = key;
			$('art').innerHTML = rugSvg(r.clientWidth, r.clientHeight);
		}
		place(0);
	};
	const ro = 'ResizeObserver' in window ? new ResizeObserver(draw) : null;
	if (ro) [wrap, rug, handEl].forEach((el) => ro.observe(el));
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
			return { m: V.m, hand: V.hand, deal: V.deal, n: V.n, len: V.len, me: handNow.slice(), table: table(), can: canAct() && !choosing, tray: !tray.hidden, sheet: !over.hidden, fit: Math.round(fit), over: V.over, pts: V.pts };
		},
		get _s() {
			return S;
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
			if (d.t) stats = d.t;
			V = R.viewOf(S, 0);
			if (V.res && V.res.h > (d.r || 0)) {
				// the points of the last hand were not read yet
				seen = { m: V.m, hand: V.res.h, deal: R.DEALS, ev: V.res.ev.n, res: d.r || 0 };
			} else hard(V);
			api.setScore(V.pts[0] * 10);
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
