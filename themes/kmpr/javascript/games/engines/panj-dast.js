/**
 * «دست پنهان» (until 2026-12-27 «پوکر پنج‌دست») — two players build five poker hands each: four open ones on the table, card by card, and the hidden one in the
 * hand. Points only. Rules + robot: panj-dast/rules.js · cards, table: panj-dast/cards.js · movement, fire: panj-dast/air.js ·
 * online: inc/games-panj-dast.php (the server deals; it never sends what a seat may not know). Side 0 on this screen is always me.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { avatarId, avatarSvg } from '../lib/avatar.js';
import { reactions } from '../lib/reactions.js';
import { store } from '../lib/store.js';
import { esc, fa, clamp, listeners } from '../lib/util.js';
import { BURN, KIND, allowed, kindOf, newRound, outcome, put, rankOf, reading, robot, shuffled, value } from './panj-dast/rules.js';
import { FIRE, MARK, SPRITE, cardName, tableArt } from './panj-dast/cards.js';
import { WAYS, createAir } from './panj-dast/air.js';

export const achievements = CATALOG['panj-dast'].achievements;

const LEVEL = { easy: ['آسان', 500], medium: ['متوسط', 1200], hard: ['حرفه‌ای', 2200] };
const WAY_KEY = 'kmpr_pd_way';
const RATIO = 1.42;
const BOT = { style: 'bot', hue: 172 };
/** Whose laugh is it? Everybody not named here is small and sweet. */
const VOICE = {
	laugh_high: 'farfari mobolan roosari chatri gojei bereh mambozorg malekeh gorbeh roobah kolahi panguan rooh',
	laugh_low: 'rishoo hedfoni sarashpaz dozd ninja shovalie fazanavard joghd ordak panda hendooneh',
	laugh_big: 'sibiloo jadugar pahlevan khers shir div yooz',
	laugh_bot: 'robot',
};
const voiceOf = (id) => Object.keys(VOICE).find((k) => VOICE[k].split(' ').includes(id)) || 'laugh_tiny';
const ICON = {
	way: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="10" y="7" width="9" height="13" rx="1.2" transform="rotate(12 14.500 13.500)"/><path d="M3 9h4M2.500 13h4M4 17h3M8 4l2 1.500"/></svg>',
};

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('pd-stage');
	const L = listeners();
	const quick = api.reducedMotion;
	let mode = null;
	let st = null; // { r: round (rules.js; online the rival's secrets are numbers), score, target, round, phase, ms, … }
	let g = null; // geometry
	let dead = false;

	/* ---------- timers that stop while paused, hidden or under the menu ---------- */
	let timers = [];
	let paused = false;
	let held = document.hidden;
	const arm = (t) => {
		t.at = Date.now();
		t.id = setTimeout(() => {
			if (ui.layerOpen) {
				t.left = 250;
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
		return t;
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
	/** A scene that a tap may shorten: the next step comes at once. */
	let scene = null;
	const step = (fn, ms) => {
		const t = later(() => {
			if (scene === t) scene = null;
			fn();
		}, quick ? Math.min(ms, 900) : ms);
		scene = t;
	};
	const hurry = () => {
		if (!scene || held) return false;
		const t = scene;
		scene = null;
		clearTimeout(t.id);
		timers = timers.filter((x) => x !== t);
		t.fn();
		return true;
	};

	const ui = createMatchUI(stage, api, {
		ai: [
			{ id: 'easy', label: 'آسان', hint: 'گاهی بی‌فکر می‌گذارد؛ برای یاد گرفتن خوب است' },
			{ id: 'medium', label: 'متوسط', hint: 'دست‌های خودش را خوب می‌سازد' },
			{ id: 'hard', label: 'حرفه‌ای', hint: 'دست‌های تو را هم می‌خواند و حساب می‌کند' },
		],
		online: true,
		ownBar: true,
		clock: 40,
		note: 'پنج دست می‌سازی: چهار تا رو، یکی پنهان. فقط امتیاز جمع می‌شود.',
		options: [{ key: 'target', label: 'مسابقه تا', choices: [[1, 'یک برد'], [3, '۳ امتیاز'], [5, '۵ امتیاز']], value: 1, online: true }],
		onlineBar: (ps, v) => {
			people = [ps[v.seat], ps[1 - v.seat]].map((p, i) => ({ ...p, name: i ? p.name : 'تو' }));
			renderPeople();
			return { list: ps, active: null, score: null };
		},
		onReact: (re, now, seat) => rx.on(re, now, seat),
		onRoomState: (v) => netState(v),
		resultCap: 26000, // the hands are compared first
		onRoundResolved: () => new Promise((ok) => (net && (net.busy || net.n !== net.view.state.n) ? net.wait.push(ok) : ok())),
		resultText: (v) => netResult(v),
		summary: () => (st && st.target > 1 ? `نتیجه: تو ${fa(st.score[0])}، حریف ${fa(st.score[1])}` : ''),
		onStart: (m) => {
			mode = m;
			sheet(false);
			if (isNet()) return netReset(m.view); // onRoomState follows at once
			dropNet();
			newMatch();
		},
		onMenu: () => {
			clearTimers();
			mode = null;
			st = null;
			dropNet();
			idle();
		},
	});
	const isNet = () => !!mode && mode.type === 'online';

	/* ---------- DOM ---------- */
	ui.board.innerHTML = `<div class="pd" data-pd dir="ltr" tabindex="0" role="application" aria-label="دست پنهان: با جهت‌ها کارت را انتخاب کن، با ۱ تا ۴ بگذار، با B بسوزان">${SPRITE}
		<div class="pd-art" data-art></div>
		${[0, 1, 2, 3].map((k) => `<div class="pd-lane" data-lane="${k}"><i class="pd-ghost"></i></div>`).join('')}
		<div class="pd-pack" data-pack aria-hidden="true"><i></i><i></i><i></i></div>
		<div class="pd-fire pd-fire--1" data-fire1>${FIRE}</div>
		<button type="button" class="pd-fire pd-fire--0" data-fire0 aria-label="سوزاندن کارت">${FIRE}<span>بسوزان</span></button>
		<div class="pd-who pd-who--1" data-who1 dir="rtl"></div>
		<div class="pd-cards" data-cards></div>
		${[0, 1].map((s) => [0, 1, 2, 3].map((k) => `<span class="pd-tag pd-tag--${s}" data-tag="${s}${k}" dir="rtl"></span>`).join('')).join('')}
		${[0, 1, 2, 3].map((k) => `<span class="pd-mark" data-mark="${k}">${MARK}</span>`).join('')}
		<div class="pd-duel" data-duel hidden><p data-d1 dir="rtl"></p><i></i><p data-d0 dir="rtl"></p></div>
		<div class="pd-top" data-top></div>
	</div>`;
	const q = (s) => ui.root.querySelector(s);
	const foot = q('.mx-foot');
	foot.insertAdjacentHTML('afterbegin', '<div class="pd-who pd-who--0" data-who0 dir="rtl"></div>');
	foot.insertAdjacentHTML('beforeend', `<button type="button" class="pd-way" data-way-btn aria-haspopup="true" aria-expanded="false" aria-label="سبک گذاشتن کارت" title="سبک گذاشتن کارت">${ICON.way}</button>
		<div class="pd-sheet" data-ways role="group" aria-label="سبک گذاشتن کارت" hidden>${WAYS.map(([k, t], i) => `<button type="button" data-way="${i}" aria-pressed="false"><span class="pd-mini pd-mini--${k}" aria-hidden="true"><i><b></b><u></u></i></span>${t}</button>`).join('')}</div>`);
	const el = { pd: q('[data-pd]'), art: q('[data-art]'), cards: q('[data-cards]'), pack: q('[data-pack]'), fire: [q('[data-fire0]'), q('[data-fire1]')], who: [q('[data-who0]'), q('[data-who1]')], duel: q('[data-duel]'), top: q('[data-top]'), wayBtn: q('[data-way-btn]'), ways: q('[data-ways]') };
	const lanes = [...ui.root.querySelectorAll('[data-lane]')];
	const tags = [0, 1].map((s) => [0, 1, 2, 3].map((k) => q(`[data-tag="${s}${k}"]`)));
	const marks = [...ui.root.querySelectorAll('[data-mark]')];
	const air = createAir(el.cards, { quick, later, sfx: (n) => api.sfx(n) });
	const rx = reactions({ api, stage, side: (own) => q(`[data-who${own ? 0 : 1}] .pd-av`), room: () => (isNet() ? ui.room : null) });
	el.wayBtn.before(rx.button);
	foot.append(rx.tray);
	const status = (t, tone = '') => ui.status(t, tone);

	/* ---------- way of putting a card ---------- */
	let way = 0;
	try {
		way = clamp(parseInt(localStorage.getItem(WAY_KEY), 10) || 0, 0, WAYS.length - 1);
	} catch (e) {
		/* private mode */
	}
	const sheet = (on) => {
		el.ways.hidden = !on;
		el.wayBtn.setAttribute('aria-expanded', String(on));
		el.ways.querySelectorAll('[data-way]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.way) === way)));
	};
	L.on(stage, 'click', (e) => {
		if (el.wayBtn.contains(e.target)) {
			api.sfx('click');
			return sheet(el.ways.hidden);
		}
		const b = e.target.closest('[data-way]');
		if (b) {
			way = Number(b.dataset.way);
			try {
				localStorage.setItem(WAY_KEY, String(way));
			} catch (err) {
				/* private mode: for this page only */
			}
			api.sfx('card_lay');
			sheet(false);
			return el.pd.focus({ preventScroll: true });
		}
		if (!el.ways.hidden && !el.ways.contains(e.target)) sheet(false);
	});

	/* ---------- places ---------- */
	const geometry = (W, H) => {
		const wide = W > H * 1.2;
		const side = wide ? clamp(W * 0.17, 104, 190) : 0; // rival, pack, fire beside the lanes
		const top = wide ? 0 : clamp(H * 0.105, 50, 74);
		const band = clamp(H * 0.075, 36, 56);
		const lw = Math.min((W - side) / 4, wide ? 270 : 170);
		const free = H - top - band - 22;
		const fits = (cw, flat) => {
			const d = flat ? Math.max(17, cw * 0.4) : Math.max(17.5, cw * 0.3);
			const row = flat ? cw * RATIO : cw * RATIO + d * 4;
			const long = flat ? cw + d * 4 : cw;
			const hw = Math.min(cw * (wide ? 1.15 : 1.12), 118);
			return long <= lw - 14 && row * 2 + 24 + hw * RATIO + 12 <= free ? { cw, d, row, long, hw, flat } : null;
		};
		let best = null;
		for (const flat of wide ? [true, false] : [false]) for (let cw = 130; cw > 30; cw--) {
			const f = fits(cw, flat);
			if (f) {
				if (!best || f.cw > best.cw + 2) best = f;
				break;
			}
		}
		best ||= { cw: 31, d: 15, row: 104, long: 31, hw: 34, flat: false };
		const { cw, d, row, long, hw, flat } = best;
		const lh = row * 2 + band + 24;
		const x0 = (W - side - lw * 4) / 2;
		const hand = hw * RATIO;
		const slack = Math.max(0, H - top - lh - hand - 14);
		const y0 = top + (wide ? 2 : 2) + slack * 0.3;
		const lane = { x: x0, y: y0, w: lw, h: lh };
		const b = { y: y0 + (lh - band) / 2, h: band };
		const fire = clamp(hw * 0.95, 44, 78);
		const handY = Math.min(H - hand / 2 - 3, y0 + lh + 12 + slack * 0.35 + hand / 2);
		const room = W - side - fire - 14;
		return { W, H, wide, side, top, cw, d, row, long, hw, flat, lane, band: b, hand: { x: fire + 10 + room / 2, y: handY, step: Math.min(hw + 6, (room - hw - 8) / 5) }, fire, back: wide ? Math.min(34, side * 0.24) : 25 };
	};
	/** Centre of card i in slot k. */
	const slotAt = (s, k, i) => {
		const { lane, band, flat, d, cw, row, long } = g;
		const x = lane.x + lane.w * (k + 0.5);
		const y = s ? band.y - 8 - row : band.y + band.h + 8;
		return flat ? { x: x - long / 2 + cw / 2 + i * d, y: y + (cw * RATIO) / 2, r: 0, s: 1, z: 10 + i } : { x, y: y + (cw * RATIO) / 2 + i * d, r: 0, s: 1, z: 10 + i };
	};
	const handAt = (i, n) => {
		const gap = n > 5 ? g.hw * 0.12 : 0;
		const x = g.hand.x + (i - (n - 1) / 2) * g.hand.step + (i === 5 ? gap : -gap / 4);
		return { x, y: g.hand.y, r: 0, s: g.hw / g.cw, z: 40 + i };
	};
	const backAt = (i, n) => {
		const w = g.back;
		const t = i - (n - 1) / 2;
		const [x, y] = g.wide ? [g.W - g.side / 2, g.H * 0.36] : [g.W * 0.44, g.top / 2 - 1];
		return { x: x + t * w * 0.48, y: y + Math.abs(t) * w * 0.05, r: t * 5, s: w / g.cw, z: 5 + i };
	};
	const packAt = () => (g.wide ? { x: g.W - g.side / 2, y: g.H * 0.66, w: Math.min(g.side * 0.42, g.cw) } : { x: 24, y: g.top / 2 - 1, w: 32 });
	const fireAt = (s) => (s ? (g.wide ? { x: g.W - g.side / 2, y: g.H * 0.88, w: clamp(g.side * 0.36, 38, 60) } : { x: g.W * 0.24, y: g.top / 2, w: 40 }) : { x: 8 + g.fire / 2, y: g.hand.y - 6, w: g.fire });
	const box = (e, x, y, w, h) => (e.style.cssText = `left:${(x - w / 2).toFixed(1)}px;top:${(y - h / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`);

	/** The seal of a lane: on the last card of the winner, in the band when nobody won it. */
	const seal = (m, k) => {
		const w = Number(m.dataset.w ?? -1);
		if (w < 0) return box(m, g.lane.x + g.lane.w * k + 14, g.band.y + g.band.h / 2, 18, 18);
		const p = slotAt(w, k, 4);
		const z = clamp(g.cw * 0.42, 20, 36);
		box(m, p.x + (g.flat ? 1 : -1) * (g.cw / 2 - z * 0.42), p.y + (g.cw * RATIO) / 2 - z * 0.42, z, z);
	};
	const layout = () => {
		if (dead) return;
		const cs = getComputedStyle(ui.board);
		const W = ui.board.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
		const H = ui.board.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
		if (W < 80 || H < 80) return;
		g = geometry(W, H);
		el.pd.style.cssText = `width:${W}px;height:${H}px;--cw:${g.cw}px;--d:${g.d}px;--hw:${g.hw}px`;
		el.pd.classList.toggle('is-flat', g.flat);
		el.pd.classList.toggle('is-wide', g.wide);
		el.art.innerHTML = tableArt(g);
		lanes.forEach((l, k) => box(l, g.lane.x + g.lane.w * (k + 0.5), g.lane.y + g.lane.h / 2, g.lane.w - 5, g.lane.h));
		tags.forEach((row, s) => row.forEach((t, k) => box(t, g.lane.x + g.lane.w * (k + 0.5), g.band.y + g.band.h * (s ? 0.25 : 0.75), g.lane.w - 8, g.band.h / 2)));
		marks.forEach(seal);
		const p = packAt();
		box(el.pack, p.x, p.y, p.w, p.w * RATIO);
		[0, 1].forEach((s) => {
			const f = fireAt(s);
			box(el.fire[s], f.x, f.y, f.w, s ? f.w : f.w + 16);
		});
		el.who[1].style.cssText = g.wide ? `right:0;top:0;width:${g.side}px;height:${(g.H * 0.27).toFixed(0)}px` : `right:0;top:0;height:${g.top - 4}px;max-width:${(g.W * 0.42).toFixed(0)}px`;
		drag = null;
		placeAll();
		render();
	};

	/* ---------- the cards on the table: T mirrors st.r with elements ---------- */
	let T = { hand: [[], []], slot: [[[], [], [], []], [[], [], [], []]] };
	const order = (a, b) => rankOf(b.c) - rankOf(a.c) || a.c - b.c;
	const wipe = () => {
		el.cards.innerHTML = '';
		T = { hand: [[], []], slot: [[[], [], [], []], [[], [], [], []]] };
	};
	/** Everything of the round as it stands, without movement. */
	const lay = (r) => {
		wipe();
		const mine = r.h[0].filter((c) => c !== r.dr || r.turn).sort((a, b) => rankOf(b) - rankOf(a) || a - b);
		if (!r.turn && r.dr !== null && r.dr !== undefined) mine.push(r.dr);
		T.hand[0] = mine.map((c, i) => air.make(c, true, handAt(i, mine.length)));
		const n = Array.isArray(r.h[1]) ? r.h[1].length : r.h[1];
		T.hand[1] = Array.from({ length: n }, (_, i) => air.make(-1, false, backAt(i, n)));
		r.s.forEach((all, s) => all.forEach((a, k) => (T.slot[s][k] = a.map((c, i) => air.make(c, true, slotAt(s, k, i))))));
	};
	const placeAll = () => {
		T.hand[0].forEach((c, i, a) => air.set(c, handAt(i, a.length)));
		T.hand[1].forEach((c, i, a) => air.set(c, backAt(i, a.length)));
		T.slot.forEach((all, s) => all.forEach((a, k) => a.forEach((c, i) => air.set(c, slotAt(s, k, i)))));
		if (duel) duelPlaces(true);
	};
	const settleHand = (s, ms = 320, but = null) => T.hand[s].forEach((c, i, a) => {
		if (c === but) return; // it comes by itself: a second glide would put it there at once
		const p = s ? backAt(i, a.length) : handAt(i, a.length);
		if (Math.abs(c.x - p.x) + Math.abs(c.y - p.y) > 1 || c.z !== p.z) air.go(c, p, { ms });
	});

	/* ---------- names ---------- */
	let people = [];
	const nameOf = (s) => (s ? (isNet() ? (people[1] && people[1].name) || 'حریف' : 'ربات') : 'تو');
	const renderPeople = () => {
		if (!isNet()) people = [{ name: 'تو', avatar: playerAvatar('me', 40) }, { name: mode ? `ربات ${LEVEL[mode.level || 'medium'][0]}` : 'حریف', avatar: avatarSvg('bot', BOT, 40) }];
		const on = st && st.r && ['mine', 'sent', 'rival'].includes(st.phase) ? st.r.turn : -1;
		people.forEach((p, s) => {
			if (!p) return;
			const sub = [st && st.target > 1 ? `${fa(st.score[s])} امتیاز` : '', st && st.r && st.r.dealer === s ? 'کارت می‌دهد' : ''].filter(Boolean).join('، ');
			const html = `<span class="pd-av${on === s ? ' is-on' : ''}${p.online === false ? ' is-away' : ''}">${p.avatar}</span><span class="pd-nm"><b>${esc(p.name)}</b>${sub ? `<small>${sub}</small>` : ''}</span>${s && p.friend ? p.friend : ''}`;
			if (el.who[s].dataset.h === html) return;
			const say = el.who[s].querySelector('.rx-say');
			el.who[s].dataset.h = html;
			el.who[s].innerHTML = html;
			if (say) el.who[s].firstChild.append(say);
		});
	};

	/* ---------- what is lit, what the hands are by now ---------- */
	let sel = null; // chosen card object
	let over = -1; // lane (or BURN) under the finger
	const mine = () => !!st && st.phase === 'mine' && !ui.layerOpen;
	const can = (c, k) => allowed(st.r, 0, c, k);
	const say = ({ k, to }) => (k >= 0 ? KIND[k] : to ? `رو به ${to}` : '');
	const render = () => {
		if (!g) return;
		const r = st && st.r;
		const lit = mine() && sel;
		lanes.forEach((l, k) => {
			const open = !!lit && can(sel.c, k);
			l.classList.toggle('is-open', open);
			l.classList.toggle('is-over', open && over === k);
			if (!open) return;
			const p = slotAt(0, k, r.s[0][k].length);
			box(l.firstChild, p.x - g.lane.x - g.lane.w * k - 2.5, p.y - g.lane.y, g.cw, g.cw * RATIO);
		});
		tags.forEach((row, s) => row.forEach((t, k) => {
			const a = r ? r.s[s][k] : [];
			const maybe = !s && lit && can(sel.c, k) ? say(reading([...a, sel.c])) : '';
			const text = maybe || say(reading(a));
			t.textContent = text;
			t.classList.toggle('is-maybe', !!maybe && maybe !== say(reading(a)));
			t.classList.toggle('is-long', text.length > 9);
		}));
		const burnt = r ? [r.b[0] !== null, !!r.b[1] || r.b[1] === 0] : [false, false];
		el.fire.forEach((f, s) => f.classList.toggle('is-out', burnt[s]));
		const hot = !!lit && can(sel.c, BURN);
		el.fire[0].classList.toggle('is-open', hot);
		el.fire[0].classList.toggle('is-over', hot && over === BURN);
		el.fire[0].disabled = !hot;
		T.hand[0].forEach((c) => {
			c.el.classList.toggle('is-sel', c === sel);
			c.el.classList.toggle('is-new', !!r && st.phase === 'mine' && c.c === r.dr);
			c.el.classList.toggle('is-mine', mine());
		});
		const left = !r ? 3 : Array.isArray(r.pk) ? r.pk.length : r.pk;
		el.pack.dataset.n = Math.min(3, Math.ceil(left / 14));
		renderPeople();
	};
	const tellTurn = () => {
		const full = st.r.s[0].every((a) => a.length > 4);
		if (full) status('جاها پر شد؛ یکی را بسوزان', 'turn');
		else status(sel ? 'جایش را انتخاب کن' : 'نوبت توست؛ یک کارت بگذار', 'turn');
	};
	const choose = (c) => {
		sel = c;
		over = -1;
		if (c) api.sfx('type');
		render();
		if (mine()) tellTurn();
	};

	/* ---------- scenes ---------- */
	const drop = (html, cls = '') => {
		el.top.className = `pd-top ${cls}`;
		el.top.innerHTML = html;
	};
	/** A card leaves a hand for a slot. The state has already changed; `next` when it lies there. */
	const showPut = (s, c, k, w, next) => {
		const hand = T.hand[s];
		let i = s ? Math.floor(Math.random() * hand.length) : hand.findIndex((x) => x.c === c);
		if (i < 0) i = hand.length - 1;
		const [card] = hand.splice(i, 1);
		card.el.classList.remove('is-sel', 'is-new', 'is-mine', 'is-drag');
		if (s) air.show(card, c, false);
		const row = T.slot[s][k];
		row.push(card);
		if (!s) hand.sort(order);
		const ms = air.go(card, slotAt(s, k, row.length - 1), { way: w, up: true });
		air.land(w, lanes[k]);
		settleHand(s);
		render();
		later(() => {
			if (s) {
				card.el.classList.add('is-last');
				later(() => card.el.classList.remove('is-last'), 1500);
			}
			next();
		}, ms + 40);
	};
	const showBurn = (s, c, next) => {
		const hand = T.hand[s];
		let i = s ? Math.floor(Math.random() * hand.length) : hand.findIndex((x) => x.c === c);
		if (i < 0) i = hand.length - 1;
		const [card] = hand.splice(i, 1);
		card.el.classList.remove('is-sel', 'is-new', 'is-mine', 'is-drag');
		if (!s) hand.sort(order);
		const size = clamp(g.cw * 1.7, 84, 150) / g.cw;
		const p = { x: g.lane.x + g.lane.w * 2, y: g.band.y + g.band.h / 2 + (s ? g.cw * 0.35 : 0), r: s ? 4 : -4, s: size, z: 300 };
		settleHand(s);
		render();
		const who = people[s] || {};
		const go = () => {
			card.el.remove();
			air.burn(el.cards, p, g.cw * size, g.cw * size * RATIO, s ? -1 : c, 1150);
			api.sfx('card_burn');
			el.fire[s].classList.add('is-flare');
			later(() => el.fire[s].classList.remove('is-flare'), 1100);
			const id = s ? (isNet() ? avatarId(rivalOf().player, (rivalOf().avatar || {}).style) : 'robot') : avatarId(store.player.hash || store.player.id, (store.player.avatar || {}).style);
			if (!s) {
				// the other one sees me laugh; here only a small smile
				const av = el.who[0].querySelector('.pd-av');
				av.insertAdjacentHTML('beforeend', `<span class="pd-grin">${avatarSvg(store.player.hash || store.player.id, { ...(store.player.avatar || {}), mood: 'laugh' }, 40)}</span>`);
				later(() => av.querySelector('.pd-grin')?.remove(), 1700);
				return step(next, 1250);
			}
			later(() => {
				const look = isNet() ? { ...(rivalOf().avatar || {}), mood: 'laugh' } : { ...BOT, mood: 'laugh' };
				drop(`<div class="pd-laugh"><span>${avatarSvg(isNet() ? rivalOf().player : 'bot', look, 148)}</span><b dir="rtl">${esc(who.name || 'حریف')} یک کارت سوزاند</b></div>`);
				el.top.firstChild.style.top = `${clamp(g.band.y - g.cw * 1.5, 92, g.H * 0.42)}px`;
				el.top.firstChild.style.left = `${p.x}px`;
				api.sfx(voiceOf(id));
				step(() => {
					el.top.firstChild?.classList.add('is-gone');
					later(() => {
						drop('');
						next();
					}, 240);
				}, 2000);
			}, quick ? 0 : 620);
		};
		if (!air.go(card, p, { ms: 520, lift: 0.05 })) return go();
		later(go, 540);
	};
	/** The card of this turn comes from the pack: for me open, for the rival face down. */
	const showDraw = (s, c, next) => {
		const p = packAt();
		const card = air.make(s ? -1 : c, false, { x: p.x, y: p.y, r: 0, s: p.w / g.cw, z: 60 });
		T.hand[s].push(card);
		const n = T.hand[s].length;
		api.sfx('card_deal');
		settleHand(s, 300, card); // the others make room first
		const ms = air.go(card, s ? backAt(n - 1, n) : handAt(n - 1, n), { ms: s ? 460 : 640, up: !s, lift: s ? 0.12 : 0.35, arc: s ? 0 : 22, turnAt: 0.28 });
		render();
		later(next, ms + 20);
	};
	/** Ten cards, one by one, first to the one who begins. */
	const showDeal = (r, next) => {
		wipe();
		render();
		const first = 1 - r.dealer;
		const hand = r.h[0].filter((c) => !(r.turn === 0 && c === r.dr));
		const p = packAt();
		status(r.dealer ? `${nameOf(1)} کارت می‌دهد` : 'تو کارت می‌دهی');
		api.sfx('card_shuffle');
		const wait = quick ? 0 : 950;
		for (let i = 0; i < 10; i++) {
			const s = i % 2 ? r.dealer : first;
			const j = i >> 1;
			later(() => {
				const card = air.make(s ? -1 : hand[j], false, { x: p.x, y: p.y, r: 0, s: p.w / g.cw, z: 60 + i });
				T.hand[s].push(card);
				air.go(card, s ? backAt(j, 5) : handAt(j, 5), { ms: 420, up: !s, lift: 0.1, arc: 10 });
				if (!quick) api.sfx('card_deal');
			}, wait + (quick ? 0 : i * 170));
		}
		later(() => {
			T.hand[0].sort(order);
			settleHand(0, 380);
			later(next, quick ? 60 : 420);
		}, wait + (quick ? 40 : 10 * 170 + 420));
	};

	/* ---------- the comparison ---------- */
	let duel = null; // { rows: [[card], [card]] } while the hidden hands lie in the middle
	/** Cards that make the hand first: groups, then high ones; a straight in a row. */
	const tidy = (a) => {
		const n = {};
		a.forEach((c) => (n[rankOf(c)] = (n[rankOf(c)] || 0) + 1));
		return a.slice().sort((x, y) => n[rankOf(y)] - n[rankOf(x)] || rankOf(y) - rankOf(x));
	};
	const duelPlaces = (now) => {
		const w = Math.min(g.cw * 1.35, (g.lane.w * 4 - 30) / 5.4, (g.H - 130) / 2 / RATIO, 120);
		const cx = g.lane.x + g.lane.w * 2;
		const h = w * RATIO;
		const gap = 26;
		const cy = Math.max(g.band.y + g.band.h / 2, h + gap / 2 + 46);
		el.duel.style.setProperty('--h', `${h + gap + 2}px`);
		el.duel.style.cssText += `;left:${cx}px;top:${cy}px`;
		return duel.rows.map((row, s) => row.map((c, i) => {
			const p = { x: cx + (i - 2) * w * 1.07, y: cy + (s ? -1 : 1) * (h / 2 + gap / 2 + 1), r: 0, s: w / g.cw, z: 320 + i };
			if (now) air.set(c, p);
			return p;
		}));
	};
	const tally = (n) => `${nameOf(0)} ${fa(n[0])}، ${isNet() ? 'حریف' : 'ربات'} ${fa(n[1])}`;
	/** lr = { s, h, w, c, win, sc } seen from my side. */
	const showdown = (lr, next) => {
		st.phase = 'show';
		sel = null;
		render();
		el.pd.classList.add('is-show');
		status('حالا دست‌ها را می‌سنجیم');
		const n = [0, 0];
		const lane = (k) => {
			if (k > 3) return hidden();
			lanes.forEach((l, i) => l.classList.toggle('is-now', i === k));
			const w = lr.w[k];
			if (w >= 0) n[w]++;
			[0, 1].forEach((s) => {
				tags[s][k].textContent = KIND[kindOf(value(lr.s[s][k]))];
				tags[s][k].classList.remove('is-maybe');
				tags[s][k].classList.toggle('is-win', w === s);
				tags[s][k].classList.toggle('is-lose', w === 1 - s);
				T.slot[s][k].forEach((c) => c.el.classList.toggle('is-lose', w === 1 - s));
				if (w === s) T.slot[s][k].forEach((c, i) => !quick && c.el.firstChild.animate?.({ transform: ['none', 'translateY(-7px)', 'none'] }, { duration: 420, delay: i * 45, easing: 'ease-out' }));
			});
			marks[k].dataset.w = w;
			seal(marks[k], k);
			api.sfx(w ? (w > 0 ? [['triangle', 330, 330, 0.3, 0.09]] : [['sine', 440, 440, 0.2, 0.06]]) : [['triangle', 587, 587, 0.3, 0.1], ['sine', 880, 880, 0.4, 0.05, 0.05]]);
			status(tally(n));
			step(() => lane(k + 1), 1150);
		};
		const hidden = () => {
			lanes.forEach((l) => l.classList.remove('is-now'));
			el.pd.classList.add('is-duel');
			el.duel.hidden = false;
			el.duel.querySelectorAll('p').forEach((x) => ((x.textContent = ''), (x.className = '')));
			status('و دست‌های پنهان…', 'turn');
			const [a, b] = lr.h.map(tidy);
			const rows = [a.map((c) => T.hand[0].find((x) => x.c === c) || air.make(c, true, handAt(2, 5))), b.map((c, i) => T.hand[1][i] || air.make(-1, false, backAt(i, 5)))];
			duel = { rows };
			const to = duelPlaces(false);
			rows[0].forEach((c, i) => air.go(c, to[0][i], { ms: 560, delay: quick ? 0 : i * 50 }));
			rows[1].forEach((c, i) => {
				air.show(c, b[i], false);
				air.go(c, to[1][i], { ms: 560, delay: quick ? 0 : i * 50 });
			});
			api.sfx('card_gather');
			step(() => {
				rows[1].forEach((c, i) => later(() => {
					air.turn(c, true, 0, 340);
					later(() => (air.show(c, c.c, true), c.el.firstChild.getAnimations({ subtree: true }).forEach((x) => x.cancel())), 345);
					api.sfx('card_turn');
				}, quick ? 0 : i * 210));
				step(verdict, 5 * 210 + 520);
			}, 900);
		};
		const verdict = () => {
			const w = lr.w[4];
			if (w >= 0) n[w]++;
			duel.rows.forEach((row, s) => {
				const t = el.duel.querySelector(`[data-d${s}]`);
				row.forEach((c, i) => {
					air.show(c, c.c, true);
					c.el.classList.toggle('is-lose', w === 1 - s);
					if (w === s && !quick) c.el.firstChild.animate?.({ transform: ['none', 'translateY(-9px)', 'none'] }, { duration: 460, delay: i * 50, easing: 'ease-out' });
				});
				t.textContent = KIND[kindOf(value(lr.h[s]))];
				t.className = w === s ? 'is-win' : w === 1 - s ? 'is-lose' : '';
			});
			api.sfx(w ? [['triangle', 330, 330, 0.3, 0.09]] : [['triangle', 587, 587, 0.3, 0.1], ['sine', 880, 880, 0.4, 0.05, 0.05]]);
			status(tally(n));
			step(() => finale(lr, next), 1900);
		};
		step(() => lane(0), 700);
	};
	const finale = (lr, next) => {
		st.score = lr.sc.slice();
		renderPeople();
		const [a, b] = lr.c;
		const text = lr.win < 0 ? 'مساوی شد؛ امتیازی نمی‌رسد' : lr.win ? 'این دست را باختی' : 'این دست مال توست';
		const kinds = (s) => [...lr.s[s], lr.h[s]].map((x) => KIND[kindOf(value(x))]);
		const [me, him] = [kinds(0), kinds(1)];
		const foe = isNet() ? 'حریف' : 'ربات';
		const rows = lr.w.map((w, i) => `<li${w < 0 ? '' : ` data-w="${w}"`}><span>${me[i]}</span><i>${i < 4 ? fa(i + 1) : 'پنهان'}</i><span>${him[i]}</span></li>`).join('');
		if (!lr.win) {
			if (lr.w[4] === 0 && a - b === 1) api.unlock('hidden');
			if (a === 5) api.unlock('sweep');
		}
		[...lr.s[0], lr.h[0]].forEach((x) => {
			const k = kindOf(value(x));
			if (k === 6) api.unlock('full');
			if (k === 5 || k === 8) api.unlock('flush');
			if (k === 7) api.unlock('four');
		});
		const last = lr.win >= 0 && lr.sc[lr.win] >= st.target;
		status('');
		if (last) return next();
		api.sfx(lr.win > 0 ? 'over' : lr.win ? 'coin' : 'level');
		el.pd.classList.add('is-told');
		drop(`<div class="pd-end" dir="rtl"><b>${text}</b><ol><li class="pd-hd"><span>تو <em>${fa(a)}</em></span><i></i><span>${foe} <em>${fa(b)}</em></span></li>${rows}</ol>${st.target > 1 ? `<p>امتیاز مسابقه: تو ${fa(lr.sc[0])}، ${foe} ${fa(lr.sc[1])}</p>` : ''}${isNet() ? '' : '<button type="button" data-pdnext>دست بعد</button>'}</div>`, 'is-end');
		if (isNet()) return step(next, 4200);
		st.phase = 'next';
		st.go = next;
		el.top.querySelector('[data-pdnext]').focus({ preventScroll: true });
		api.save();
	};
	const clean = () => {
		duel = null;
		scene = null;
		drop('');
		el.duel.hidden = true;
		el.pd.classList.remove('is-show', 'is-duel', 'is-told');
		lanes.forEach((l) => l.classList.remove('is-now'));
		marks.forEach((m) => delete m.dataset.w);
		tags.flat().forEach((t) => t.classList.remove('is-win', 'is-lose'));
	};

	/* ---------- a game against the robot ---------- */
	const newMatch = () => {
		clearTimers();
		st = { score: [0, 0], target: Number(mode.options && mode.options.target) || 1, round: 0, won: 0, ms: 0, phase: 'deal', dealer: Math.random() < 0.5 ? 0 : 1, way: Math.floor(Math.random() * WAYS.length) };
		clockAt = Date.now();
		nextRound();
	};
	const nextRound = () => {
		clean();
		st.round++;
		st.dealer = 1 - st.dealer;
		st.phase = 'deal';
		sel = null;
		st.r = newRound(shuffled(), st.dealer);
		showDeal(st.r, turn);
	};
	const turn = () => {
		const r = st.r;
		st.phase = r.turn ? 'rival' : 'sent';
		showDraw(r.turn, r.dr, () => {
			if (!r.turn) {
				st.phase = 'mine';
				sel = null;
				render();
				tellTurn();
				return api.save();
			}
			status('ربات فکر می‌کند…');
			api.save();
			later(() => {
				const [c, k] = robot(r, 1, mode.level || 'medium');
				play(1, c, k, Math.random() < 0.75 ? st.way : Math.floor(Math.random() * WAYS.length));
			}, 520 + Math.random() * 620);
		});
	};
	/** Somebody's card goes to its place. */
	const play = (s, c, k, w) => {
		sel = null;
		over = -1;
		if (isNet()) return netPlay(c, k, w);
		st.phase = s ? 'rival' : 'sent';
		const { r } = st;
		const end = put(r, s, c, k);
		if (navigator.vibrate && api.touch && !s) navigator.vibrate(12);
		if (!s) status('');
		const next = end ? endRound : turn;
		k === BURN ? showBurn(s, c, next) : showPut(s, c, k, w, next);
	};
	const endRound = () => {
		const { r } = st;
		const o = outcome(r.s, r.h);
		const sc = st.score.slice();
		if (o.winner >= 0) sc[o.winner]++;
		st.won += o.n[0];
		const lr = { s: r.s, h: r.h, w: o.w, c: o.n, win: o.winner, sc };
		showdown(lr, () => (o.winner >= 0 && sc[o.winner] >= st.target ? endMatch(lr) : nextRound()));
	};
	const endMatch = (lr) => {
		st.phase = 'over';
		tick();
		render();
		const [a, b] = lr.c;
		const [name, base] = LEVEL[mode.level || 'medium'];
		const result = st.target > 1 ? ` نتیجه مسابقه: تو ${fa(st.score[0])}، ربات ${fa(st.score[1])}.` : '';
		const best = lr.s[0].concat([lr.h[0]]).map(value).sort((x, y) => y - x)[0];
		const top = `بهترین دستت: ${KIND[kindOf(best)]}.`;
		if (!lr.win) {
			api.unlock('first_win');
			if (mode.level === 'hard') api.unlock('win_hard');
			const raw = base * { 1: 1, 3: 2, 5: 3 }[st.target] + st.won * 40;
			const score = Math.round(Math.min(7900, raw, (st.ms / 1000) * 55)); // inside the server's points-per-second cap
			api.sfx('level');
			return api.over({ score, meta: { mode: mode.level, result: 'win', moves: st.round, summary: `ربات «${name}» را بردی: ${fa(a)} دست در برابر ${fa(b)}.${result} ${top}` } });
		}
		api.sfx('over');
		const tip = lr.w[4] === 1 && b - a === 1 ? 'این بار دست پنهانش کار را تمام کرد؛ گاهی یک کارت خوب را برای خودت نگه دار.' : a === 0 ? 'از همان اول هر جا را برای یک هدف نگه دار: یکی رنگ، یکی جفت.' : 'ببین حریف کجا ضعیف است و همان‌جا را ببر؛ سه دست کافی است.';
		ui.result({ title: 'ربات برد', text: `${fa(b)} دست در برابر ${fa(a)}.${result} ${tip}`, tone: 'loss', onPrimary: newMatch });
	};

	/* ---------- online ----------
	 * n = events so far; `last` = the card that was put, `lr` = the round that ended with it. net.n = the last event on this screen. */
	let net = null; // { view, at, n, busy, sent, wait: [fn] }
	const rivalOf = () => (net && net.view && net.view.players.find((x) => x.seat !== net.view.seat)) || {};
	const dropNet = () => {
		if (net) net.wait.splice(0).forEach((f) => f());
		net = null;
		rx.show(false);
	};
	const netReset = (view) => {
		clearTimers();
		dropNet();
		clean();
		net = { view, at: view.state.started_at, n: 0, busy: false, sent: 0, wait: [] };
		st = { r: null, score: [0, 0], target: view.state.target, round: 0, ms: 0, phase: 'deal' };
		sel = null;
		wipe();
		render();
		rx.show(!view.state.over);
	};
	/** The state with me as side 0. */
	const turned = ({ state: s, seat }) => {
		if (!seat) return s;
		const two = (a) => a && [a[1], a[0]];
		const who = (x) => (x < 0 ? x : 1 - x);
		const lr = s.lr && { ...s.lr, s: two(s.lr.s), h: two(s.lr.h), c: two(s.lr.c), sc: two(s.lr.sc), w: s.lr.w.map(who), win: who(s.lr.win) };
		return { ...s, h: two(s.h), s: two(s.s), b: two(s.b), score: two(s.score), turn: 1 - s.turn, dealer: 1 - s.dealer, last: s.last && { ...s.last, s: 1 - s.last.s }, lr };
	};
	const table = (s) => ({ pk: s.pk, h: s.h, s: s.s, b: [s.b[0], s.b[1] || null], dealer: s.dealer, turn: s.turn, dr: s.dr });
	const netState = (view) => {
		if (!isNet() || !view.state || !view.state.s) return;
		if (!net || net.at !== view.state.started_at) netReset(view); // the first view, or a rematch
		net.view = view;
		pump();
	};
	const pump = () => {
		if (!net || net.busy) return;
		const s = turned(net.view);
		if (s.n === net.n) {
			if (s.over && st.phase !== 'over') {
				st.phase = 'over'; // somebody left
				status('');
				rx.show(false);
				render();
			}
			return net.wait.splice(0).forEach((f) => f());
		}
		const my = net;
		net.busy = true;
		const done = () => {
			if (net !== my) return;
			net.busy = false;
			net.n = s.n;
			pump();
		};
		const over = () => {
			st.phase = 'over';
			rx.show(false);
			status('');
			render();
			done();
		};
		const round = () => {
			clean();
			Object.assign(st, { r: table(s), score: s.score, phase: 'deal', round: s.round });
			sel = null;
			showDeal(st.r, () => draw());
		};
		const draw = () => {
			st.phase = 'sent';
			showDraw(s.turn, s.dr, stand);
		};
		const stand = () => {
			st.phase = s.turn ? 'rival' : 'mine';
			render();
			if (s.turn) status(`نوبت ${nameOf(1)}`);
			else {
				api.sfx([['sine', 660, 660, 0.08, 0.05]]);
				tellTurn();
			}
			done();
		};
		if (!net.n) {
			// first look, also after a reload
			Object.assign(st, { score: s.score, round: s.round });
			if (s.over) return over();
			if (s.n === s.on && (!s.lr || s.lr.n !== s.n)) return round();
			clean();
			st.r = table(s);
			lay(st.r);
			return stand();
		}
		const l = s.last;
		const ended = s.lr && s.lr.n > net.n ? s.lr : null;
		const closed = () => ({ ...table(s), h: ended.h, s: ended.s, dr: null, pk: 0, b: [true, true] }); // the state is a round further already
		if (!l || l.n !== net.n + 1 || (ended && ended.n !== l.n)) {
			// more than one event missed: straight to how it stands
			clean();
			st.r = ended ? closed() : table(s);
			lay(st.r);
			if (ended) return showdown(ended, s.over ? over : round);
			st.score = s.score;
			return s.over ? over() : stand();
		}
		const own = !l.s && net.sent === l.n; // my card is on its way already
		const next = () => {
			if (ended) {
				st.r = closed();
				return showdown(ended, s.over ? over : round);
			}
			st.r = table(s);
			render();
			draw();
		};
		if (own) return net.landed ? next() : (net.then = next);
		// before the new card of the next player is drawn
		st.r = ended ? closed() : { ...table(s), dr: null };
		st.phase = 'sent';
		sel = null;
		if (l.k === BURN) return showBurn(l.s, l.s ? -1 : l.c, next);
		showPut(l.s, l.c, l.k, l.y, next);
	};
	const netPlay = async (c, k, w) => {
		const my = net;
		const n = net.n;
		const was = st.r;
		st.phase = 'sent';
		status('');
		Object.assign(net, { sent: n + 1, landed: false, then: null });
		if (navigator.vibrate && api.touch) navigator.vibrate(12);
		// my card moves at once; the server has the last word
		const r = { ...was, h: [was.h[0].filter((x) => x !== c), was.h[1]], s: [was.s[0].map((a, i) => (i === k ? [...a, c] : a)), was.s[1]], b: k === BURN ? [c, was.b[1]] : was.b, dr: null, turn: 1 };
		st.r = r;
		const landed = () => {
			if (net !== my) return;
			net.landed = true;
			const f = net.then;
			net.then = null;
			f && f();
		};
		k === BURN ? showBurn(0, c, landed) : showPut(0, c, k, w, landed);
		const res = ui.room ? await ui.room.move({ c, k, y: w, n }).catch(() => null) : null;
		if (dead || net !== my || (res && res.ok) || net.n !== n || net.busy) return;
		// it did not get there: take it back
		clearTimers();
		clean();
		net.sent = 0;
		st.r = was;
		st.phase = 'mine';
		lay(was);
		render();
		status(res ? res.message || 'نشد؛ دوباره بگذار' : 'به سرور نرسید؛ دوباره بگذار', 'loss');
		pump();
	};
	const netResult = (v) => {
		const s = v.state;
		if (!s || !s.s) return null;
		const me = v.seat;
		const won = s.winner === me;
		const out = s.forfeit !== undefined && s.forfeit !== null;
		const score = s.target > 1 ? `نتیجه: تو ${fa(s.score[me])}، حریف ${fa(s.score[1 - me])}.` : '';
		const text = out ? (s.forfeit === me ? 'از بازی بیرون رفتی.' : 'حریف از بازی بیرون رفت.') : s.lr ? `${fa(s.lr.c[me])} دست تو، ${fa(s.lr.c[1 - me])} دست حریف.` : '';
		return { title: won ? 'بردی!' : 'این بار نشد', text: `${text} ${score}`.trim() };
	};

	/* ---------- pointer: tap a card, then a lit place; or drag it there ---------- */
	let drag = null;
	const local = (e) => {
		const r = el.pd.getBoundingClientRect();
		return [e.clientX - r.left, e.clientY - r.top];
	};
	/** Place under a point: 0–3, BURN or -1. */
	const placeAt = (x, y) => {
		const f = fireAt(0);
		if (Math.abs(x - f.x) < f.w * 0.7 + 4 && Math.abs(y - f.y) < f.w * 0.75 + 8) return BURN;
		if (y < g.band.y || y > g.lane.y + g.lane.h + 6) return -1;
		const k = Math.floor((x - g.lane.x) / g.lane.w);
		return k >= 0 && k < 4 ? k : -1;
	};
	const cardAt = (x, y) => {
		const a = T.hand[0];
		const h = (g.hw * RATIO) / 2 + 8;
		if (Math.abs(y - g.hand.y) > h) return null;
		for (let i = a.length - 1; i >= 0; i--) if (Math.abs(x - a[i].x) < Math.max(g.hw, g.hand.step) / 2 + 1) return a[i];
		return null;
	};
	L.on(el.pd, 'pointerdown', (e) => {
		if (!api.running || ui.layerOpen || drag || (e.button && e.pointerType === 'mouse') || e.target.closest('[data-pdnext], .kc-fr, a')) return;
		if (st && st.phase !== 'mine' && hurry()) return;
		if (!mine()) return;
		const [x, y] = local(e);
		const card = cardAt(x, y);
		drag = { id: e.pointerId, x, y, card, on: false };
		try {
			el.pd.setPointerCapture(e.pointerId);
		} catch (err) {
			/* synthetic event */
		}
	});
	L.on(el.pd, 'pointermove', (e) => {
		if (!drag || drag.id !== e.pointerId || !drag.card) return;
		const [x, y] = local(e);
		if (!drag.on) {
			if (Math.hypot(x - drag.x, y - drag.y) < 9) return;
			drag.on = true;
			if (sel !== drag.card) choose(drag.card);
			drag.card.el.classList.add('is-drag');
		}
		const c = drag.card;
		c.x = x;
		c.y = y - (e.pointerType === 'touch' ? g.hw * 0.55 : 0);
		c.el.style.transform = `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px) rotate(-3deg) scale(${(c.s * 1.06).toFixed(3)})`;
		const k = placeAt(c.x, c.y);
		const now = k >= 0 && can(c.c, k) ? k : -1;
		if (now !== over) {
			over = now;
			render();
		}
	});
	const endDrag = (e, cancel) => {
		if (!drag || drag.id !== e.pointerId) return;
		const { card, on, x, y } = drag;
		drag = null;
		if (on) {
			card.el.classList.remove('is-drag');
			const k = over;
			over = -1;
			if (!cancel && mine() && k >= 0 && can(card.c, k)) return play(0, card.c, k, way);
			const i = T.hand[0].indexOf(card);
			air.go(card, handAt(i, T.hand[0].length), { ms: 260 });
			return choose(null);
		}
		if (cancel || !mine()) return;
		if (card) return choose(sel === card ? null : card);
		const k = placeAt(x, y);
		if (k < 0) return sel && choose(null);
		if (!sel) return status('اول یک کارت از دستت بردار', 'turn');
		if (can(sel.c, k)) return play(0, sel.c, k, way);
		api.sfx('wrong');
		status(k === BURN ? 'در این دست یک کارت سوزانده‌ای' : 'اینجا پر است؛ جای دیگری را انتخاب کن', 'loss');
	};
	L.on(el.pd, 'pointerup', (e) => endDrag(e, false));
	L.on(el.pd, 'pointercancel', (e) => endDrag(e, true));
	const goNext = () => {
		if (!st || st.phase !== 'next' || !st.go) return;
		const f = st.go;
		st.go = null;
		api.sfx('click');
		f();
	};
	L.on(el.pd, 'click', (e) => {
		if (e.target.closest('[data-pdnext]')) return goNext();
		// keyboard and screen readers press the fire itself (a pointer has been handled above)
		if (!e.detail && el.fire[0].contains(e.target) && mine() && sel && can(sel.c, BURN)) play(0, sel.c, BURN, way);
	});
	L.on(window, 'keydown', (e) => {
		if (!api.running || !st || !mode || ui.layerOpen || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
		if (e.key === 'Escape' && !el.ways.hidden) {
			e.stopPropagation();
			return sheet(false);
		}
		if (e.target.closest && e.target.closest('input, textarea, select, button, a, dialog')) return;
		const go = e.key === ' ' || e.key === 'Enter';
		if (go && st.phase !== 'mine') {
			e.preventDefault();
			return st.phase === 'next' ? goNext() : void hurry();
		}
		if (!mine()) return;
		const a = T.hand[0];
		if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			e.preventDefault();
			const d = e.key === 'ArrowLeft' ? -1 : 1;
			const i = sel ? (a.indexOf(sel) + d + a.length) % a.length : d > 0 ? 0 : a.length - 1;
			choose(a[i]);
			return status(cardName(a[i].c), 'turn');
		}
		const k = /^Digit[1-4]$|^Numpad[1-4]$/.test(e.code) ? Number(e.code.slice(-1)) - 1 : e.code === 'KeyB' ? BURN : -1;
		if (k < 0) return;
		if (!sel) return tellTurn();
		if (can(sel.c, k)) play(0, sel.c, k, way);
		else api.sfx('wrong');
	});

	/** Behind the menu: a table in the middle of a game. */
	const idle = () => {
		clearTimers();
		clean();
		sel = null;
		people = [];
		const s = [[[25, 12, 38], [6, 19, 45], [13, 14, 15, 16], [10, 11]], [[22, 48], [27, 29, 33, 36], [9, 35], [0, 26, 39]]];
		const demo = { pk: 22, h: [[37, 24, 50, 5, 31], 5], s, b: [null, null], dealer: 1, turn: 1, dr: null };
		if (g) lay(demo);
		else later(() => !st && g && lay(demo), 60);
		render();
		status('');
	};

	const ro = new ResizeObserver(layout);
	ro.observe(ui.board);
	layout();
	idle();

	const inst = {
		noAutoPause: true,
		/** QC hooks */
		get _s() {
			return st;
		},
		_net: () => net && { n: net.n, busy: net.busy, seat: net.view.seat, v: net.view.state },
		_g: () => g,
		/** Points on the screen: of my card c, of the place k. */
		_card(c) {
			const x = T.hand[0].find((t) => t.c === c);
			const r = el.pd.getBoundingClientRect();
			return x && [r.left + x.x, r.top + x.y];
		},
		_place(k) {
			const r = el.pd.getBoundingClientRect();
			const f = fireAt(0);
			return k === BURN ? [r.left + f.x, r.top + f.y] : [r.left + g.lane.x + g.lane.w * (k + 0.5), r.top + g.band.y + g.band.h + g.row / 2];
		},
		_sel: () => sel && sel.c,
		_busy: () => !!drag || !mine(),
		/** Continue with this round (tests, pictures). */
		_set(r, more = {}) {
			clearTimers();
			clean();
			Object.assign(st, { r, phase: r.turn ? 'rival' : 'mine' }, more);
			sel = null;
			lay(r);
			render();
			if (!r.turn) tellTurn();
		},
		_burn: (s, c, f = () => {}) => showBurn(s, c, f),
		_play: (s, c, k, w = 0) => play(s, c, k, w),
		_end: () => endRound(),
		serialize() {
			if (!st || !mode || isNet() || !st.r || st.phase === 'over') return null;
			tick();
			const { score, target, round, won, ms, dealer, way: w } = st;
			// between two rounds: the next one is dealt again
			const live = ['mine', 'sent', 'rival'].includes(st.phase) && st.r.pk.length + (st.r.dr !== null) > 0;
			return { r: live ? st.r : null, score, target, round: live ? round : round - (st.phase === 'deal' ? 1 : 0), won, ms, dealer, way: w };
		},
		restore(d) {
			if (!d || !mode || !st) return;
			for (const k of ['score', 'target', 'round', 'won', 'ms', 'dealer', 'way']) if (d[k] !== undefined) st[k] = d[k];
			if (!d.r || !Array.isArray(d.r.pk) || !Array.isArray(d.r.h)) return clearTimers(), nextRound();
			clearTimers();
			clean();
			st.r = d.r;
			sel = null;
			lay(st.r);
			if (st.r.turn) {
				st.phase = 'rival';
				render();
				status('ربات فکر می‌کند…');
				later(() => play(1, ...robot(st.r, 1, mode.level || 'medium'), st.way || 0), 700);
			} else {
				st.phase = 'mine';
				render();
				tellTurn();
			}
		},
		start(opts = {}) {
			clearTimers();
			paused = false;
			syncHold();
			ui.start(opts);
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
