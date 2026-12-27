/**
 * «حکم» — the Persian trick-taking card game for two, three or four players, against bots or online.
 * One flow for every version: the table is drawn from a *view* of the game (own hand + everything face up). The view comes
 * from hokm/rules.js (bots) or from the server (inc/games-hokm*.php) and may be several steps ahead; sync() → advance() shows
 * the steps the table has not seen yet, one after another: first ace, shuffle, deal, trump, burning, drawing, tricks.
 * What moves is in hokm/air.js (flights), what a card looks like in hokm/cards.js. Rules: see hokm/rules.js.
 * Places on screen («slots») are seen from me: 0 me, then to the right; sides: two teams, or three single players.
 */
import { createMatchUI, playerAvatar, BTN_PRIMARY } from '../lib/match.js';
import { esc, fa, listeners } from '../lib/util.js';
import { chairMove, chairsHtml, mixHtml } from '../lib/chairs.js';
import { createAir } from './hokm/air.js';
import { createGuard } from './hokm/guard.js';
import { PIC2, PIC3, PIC4, SHOW, SUITS, cardClass, cardFace, cardName, sprite, suitIcon, use } from './hokm/cards.js';
import { PILES } from './hokm/piles.js';
import { RULES, beats, botMove, chooseTrump, dealRound, gameMove, gameView, legalOf, newGame, rankOf, settleRound, sideOf, suitOf, winnerOf } from './hokm/rules.js';

const POS = { 2: ['me', 'top'], 3: ['me', 'right', 'left'], 4: ['me', 'right', 'top', 'left'] };
const NAMES = { 2: ['تو', 'حریف'], 3: ['تو', 'حریف راست', 'حریف چپ'], 4: ['تو', 'حریف راست', 'یارت', 'حریف چپ'] };
const HINTS = {
	easy: ['گاهی اشتباه می‌کند', 'گاهی اشتباه می‌کنند', 'حریف‌ها گاهی اشتباه می‌کنند؛ یارت از آن‌ها بهتر است'],
	medium: ['برگ‌های رفته را به یاد دارد', 'برگ‌های رفته را به یاد دارند', 'برگ‌های رفته را به یاد دارند'],
	hard: ['حکم‌ها را می‌شمارد و چند دست جلوتر را می‌سنجد', 'حکم‌ها را می‌شمارند و چند دست جلوتر را می‌سنجند', 'حکم‌ها را می‌شمارند و چند دست جلوتر را می‌سنجند'],
};
const MULT = { easy: 1, medium: 1.5, hard: 2 };
const WIN_BASE = { 1: 300, 3: 600, 5: 900, 7: 1200 };
const TARGETS = [[3, '۳ (کوتاه)'], [5, '۵'], [7, '۷']];
const TIE = 'اگر دو نفر شش‌تایی شوند، نفر سوم این دور را می‌برد.';
const LATE = 'وقتت تمام شد؛ به‌جایت بازی شد';
const FAST = 'kmpr_hokm_fast';
/** The time of whoever is to decide (online): a ring round the picture that empties. */
const RING = '<svg class="hk-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" pathLength="100"/></svg>';
const PILE = 'kmpr_hokm_pile'; // my arrangement of won tricks
const HINT = 'kmpr_hokm_pile_hint';
const read = (k) => {
	try {
		return localStorage.getItem(k);
	} catch (e) {
		return null; // private window
	}
};
const write = (k, v) => {
	try {
		localStorage.setItem(k, v);
	} catch (e) {
		/* private window */
	}
};
/** A small, always equal tilt per card: nobody lays cards down straight. */
const tilt = (c) => ((c * 37) % 11) - 5;
const rand = (a, b) => a + Math.random() * (b - a);

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('hk-stage');
	const L = listeners();
	const calm = api.reducedMotion;
	let mode = null;
	let st = null; // what is on the table right now (in slots), always at or behind the view
	/** The running game: { N, me, names, V = newest view, i = cards shown, log, send, game? (bots), room? (online) } */
	let net = null;
	let N = 4;
	let fast = read(FAST) === '1';
	const readPile = () => Math.min(PILES.length - 1, Math.max(0, parseInt(read(PILE), 10) || 0));
	/** Arrangement per slot: mine is remembered, every robot has its own taste, people choose theirs themselves. */
	let piles = [readPile(), 0, 0, 0];
	const speed = () => (fast ? 0.5 : 1);
	const duo = () => N === 2;
	const side = (slot) => sideOf(N, slot);
	const nameOf = (slot) => (slot && net && net.names[slot]) || NAMES[N][slot]; // myself is always «تو»
	let variant = 'four';
	const LEVELS = [['easy', 'آسان'], ['medium', 'متوسط'], ['hard', 'حرفه‌ای']].map(([id, label]) => ({
		id,
		label,
		get hint() {
			return HINTS[id][{ two: 0, three: 1 }[variant] ?? 2];
		},
	}));
	const ways = {
		title: 'سر کدام میز؟',
		quick: ['همین حالا یک میز پیدا کن', 'سر میزی می‌نشینی که منتظر بازیکن است. اگر نباشد، میز تازه‌ای باز می‌شود.', 'میز پیدا کن'],
		invite: ['با دوستانم', 'میز می‌سازی، لینکش را می‌فرستی و هر وقت دو نفر یا بیشتر شدید شروع می‌کنی.', 'میز بساز'],
	};

	const ui = createMatchUI(stage, api, {
		ai: LEVELS,
		local: false,
		online: true,
		ownBar: true,
		variantTitle: 'حکم چندنفره؟',
		variantDefault: 'four', // saved games from before the two-player version
		onVariant: (v) => (variant = v),
		variants: [
			{ id: 'two', title: 'دونفره', desc: 'تو و یک حریف؛ برگ‌هایت را خودت از روی دسته انتخاب می‌کنی.', go: 'دونفره بازی می‌کنم', color: '#8a2342', pic: PIC2 },
			{
				id: 'three',
				title: 'سه‌نفره',
				desc: 'هر کس برای خودش؛ بدون یار و با ۱۷ برگ در دست.',
				go: 'سه‌نفره بازی می‌کنم',
				color: '#2f6b4f',
				pic: PIC3,
				look: {
					ai: ['با ربات', 'دو حریف ربات‌اند. سختی‌شان را خودت انتخاب می‌کنی.', 'انتخاب سختی'],
					online: ['آنلاین با آدم واقعی', 'دو یا سه نفر سر یک میز؛ جای خالی را ربات پر می‌کند.', 'ساختن یا پیدا کردن میز'],
				},
				ways,
				room: { engine: 'hokm3', path: '/hokm3', lobby: (v, kit) => lobbyHtml(v, kit) },
			},
			{
				id: 'four',
				title: 'چهارنفره',
				desc: 'تو و یارت مقابل دو حریف؛ جای خالی را ربات پر می‌کند.',
				go: 'چهارنفره بازی می‌کنم',
				color: '#1d5a8c',
				pic: PIC4,
				look: {
					ai: ['با ربات', 'یارت و دو حریف ربات‌اند. سختی‌شان را خودت انتخاب می‌کنی.', 'انتخاب سختی'],
					online: ['آنلاین با آدم واقعی', 'دو تا چهار نفر سر یک میز؛ جای خالی را ربات پر می‌کند.', 'ساختن یا پیدا کردن میز'],
				},
				ways,
				room: { engine: 'hokm4', path: '/hokm4', lobby: (v, kit) => lobbyHtml(v, kit) },
			},
		],
		options: [
			{ key: 'target', label: 'بازی تا چند امتیاز؟', choices: [[1, '۱ (سریع)'], [3, '۳'], [7, '۷']], value: 3, when: (v, kind) => v === 'four' && kind === 'ai' },
			{ key: 'best_of', label: 'بازی تا چند امتیاز؟', choices: TARGETS, value: 3, when: (v, kind) => v !== 'four' || kind === 'online' },
		],
		summary: () => (st ? score() : ''),
		onStart: (m) => {
			reset();
			mode = m;
			if (m.type === 'online') return netStart(m.room);
			variant = m.options.v;
			const n = { two: 2, three: 3 }[variant] || 4;
			botStart(newGame(n, Number(n === 4 ? m.options.target : m.options.best_of) || 3));
		},
		onRoomState: (v) => sync(v),
		onLobby: () => reset(),
		resultCap: 9000, // the last trick may still be on its way
		onRoundResolved: () => new Promise((ok) => (net ? (net.shown = ok) : ok())),
		resultText: (v) => {
			const s = v.state;
			if (s.forfeit !== undefined && s.forfeit !== null) return null;
			return { text: `${fa(s.pts[v.seat])} امتیاز تو، ${fa(s.pts[1 - v.seat])} امتیاز حریف` };
		},
		onMenu: () => {
			mode = null;
			reset();
		},
	});
	const reset = () => {
		stop();
		air.drop();
		guard.release(true);
		clearTimeout(looking);
		if (kept) clearTimeout(kept.id);
		kept = null;
		st = null;
		net = null;
		clearTable();
		hand.textContent = '';
		handEls.clear();
		dress();
		renderAll();
		say('');
	};
	/** «تو ۲، حریف ۱» */
	const score = () => (N === 3 ? [0, 1, 2].map((s) => `${nameOf(s)} ${fa(st.pts[s])}`).join('، ') : `${duo() ? 'تو' : 'ما'} ${fa(st.pts[0])}، حریف ${fa(st.pts[1])}`);

	/* ---------- DOM ---------- */
	const bar = ui.root.querySelector('[data-bar]');
	bar.innerHTML = `<div class="hk-score" data-score></div>`;
	const wrap = document.createElement('div');
	wrap.className = 'hk';
	wrap.innerHTML = `${sprite}
		<div class="hk-table" data-table>
			<div class="hk-cloth" data-cloth aria-hidden="true"></div>
			<div class="hk-seats" data-seats></div>
			<div class="hk-pile" data-pile aria-hidden="true">${'<span class="hk-bk"></span>'.repeat(5)}</div>
			<div class="hk-burnt" data-burnt hidden><span class="hk-burnt__in" data-burnt-in></span><small>سوخته</small></div>
			<div class="hk-trick" data-trick></div>
			<div class="hk-held hk-held--top" data-rival hidden><span class="hk-bk"></span></div>
			<div class="hk-held" data-held hidden></div>
			<div class="hk-ask" data-ask hidden></div>
			<button type="button" class="hk-keep" data-keep disabled></button>
			<p class="hk-note" data-note hidden></p>
			<div class="hk-stamp" data-stamp aria-hidden="true"></div>
			<div class="hk-panel" data-panel hidden></div>
			<button type="button" class="hk-btn hk-self" data-self hidden>ربات به جایت بازی می‌کند؛ خودم ادامه می‌دهم</button>
		</div>
		<div class="hk-line"><span class="hk-me" data-me><span class="hk-me__av" aria-hidden="true">${playerAvatar('me', 40)}</span>${RING}<span class="hk-crown" data-crown role="img" aria-label="حاکم تویی" hidden>${use('e11')}</span></span><p class="hk-msg" data-msg aria-live="polite"></p><div class="hk-req" data-req role="status" hidden></div><button type="button" class="hk-fast" data-fast aria-pressed="${fast}">تندتر</button></div>
		<div class="hk-hand" data-hand role="group" aria-label="برگ‌های تو"></div>
		<div class="hk-air" data-air aria-hidden="true"></div>`;
	ui.board.appendChild(wrap);
	const $ = (n) => wrap.querySelector(`[data-${n}]`);
	const cloth = $('cloth');
	const [table, seatsEl, pileEl, burntEl, burntIn, trickEl, rivalEl, heldEl, ask, note, stampEl, panel, msg, hand] = ['table', 'seats', 'pile', 'burnt', 'burnt-in', 'trick', 'rival', 'held', 'ask', 'note', 'stamp', 'panel', 'msg', 'hand'].map($);
	const scoreEl = bar.querySelector('[data-score]');
	const air = createAir($('air'), { calm, speed });
	const { spot, fly, later } = air;
	const handEls = new Map();
	const picks = new Set(); // two players: cards chosen to be burnt
	let seatEls = [];
	let fanEls = [];
	let wonEls = [];
	let rings = [];
	const guard = createGuard(table, { calm, speed, sfx: (n) => api.sfx(n) });

	const botFace = (s) => playerAvatar({ player: 'hokm-' + s, avatar: { style: 'bot', hue: [0, 214, 38, 160][s] } }, 40);
	/** Seats, light and stacks for this number of players. */
	const layout = () => {
		if (wrap.dataset.n === String(N)) return;
		wrap.dataset.n = N;
		const pos = POS[N];
		seatsEl.innerHTML = pos.map((p, s) => `<i class="hk-glow hk-glow--${p}" data-glow="${s}"></i>${s ? `<div class="hk-seat hk-seat--${p}" data-seat="${s}"><div class="hk-who"><span class="hk-seat__av"><span data-av></span>${RING}${use('e11', 'hk-seat__crown')}</span><b class="hk-seat__n" data-n></b><small class="hk-seat__s" data-sub hidden></small></div><div class="hk-fan" data-fan aria-hidden="true"></div></div>` : ''}`).join('') + (N === 4 ? pos.slice(0, 2) : pos).map((p, i) => (i ? `<div class="hk-won hk-won--${p}" data-won="${i}" aria-hidden="true" hidden></div>` : `<button type="button" class="hk-won hk-won--${p}" data-won="0" hidden></button>`)).join('');
		seatEls = pos.map((_, s) => (s ? seatsEl.querySelector(`[data-seat="${s}"]`) : hand));
		fanEls = pos.map((_, s) => (s ? seatEls[s].querySelector('[data-fan]') : null));
		wonEls = [...seatsEl.querySelectorAll('[data-won]')];
		rings = pos.map((_, s) => (s ? seatEls[s] : $('me')).querySelector('.hk-ring circle'));
	};
	/** Faces and names of the people of this game (`players` = the online list). */
	const dress = (players = []) => {
		layout();
		for (let s = 1; s < N; s++) {
			const p = net && net.room ? players.find((x) => slotOf(x.seat) === s) : null;
			const gone = !!p && (p.left || p.auto || !p.online);
			const el = seatEls[s];
			const av = el.querySelector('[data-av]');
			const key = p ? p.player : 'bot';
			if (av.dataset.k !== key) ((av.dataset.k = key), (av.innerHTML = p ? playerAvatar(p, 40) : botFace(s)));
			if (net) net.names[s] = p ? p.nick : NAMES[N][s];
			el.querySelector('[data-n]').textContent = nameOf(s);
			const sub = el.querySelector('[data-sub]');
			sub.textContent = !net || !net.room ? '' : duo() ? (gone ? 'ارتباطش قطع شده' : '') : p ? (gone ? 'ربات به جایش' : N === 4 && s === 2 ? 'یارت' : '') : 'ربات';
			sub.hidden = !sub.textContent;
			el.classList.toggle('is-away', gone);
			el.dataset.bot = p && (duo() || !gone) ? '' : 1;
		}
		const me = net && net.room && players.find((x) => x.seat === net.me);
		$('self').hidden = !(me && me.auto && !net.V.over);
	};
	let kept = null; // { until, next } = a line that stays for a moment; what is said meanwhile comes after it
	const say = (t, tone = '', stay = 0) => {
		if (kept && !stay && t) return void (kept.next = [t, tone]);
		if (kept) clearTimeout(kept.id);
		kept = null;
		if (msg.textContent !== t) msg.textContent = t;
		msg.dataset.tone = tone;
		ui.status(t);
		if (!stay) return;
		const k = (kept = { next: null });
		k.id = setTimeout(() => {
			kept = null;
			if (k.next) say(...k.next);
		}, stay);
	};
	/** The time was up and the game went on without me: said twice in a match at most. */
	const late = () => {
		if (!net || !net.room || (net.lateIn === st.m ? net.lates : 0) >= 2) return;
		net.lates = net.lateIn === st.m ? net.lates + 1 : 1;
		net.lateIn = st.m;
		say(LATE, '', 2600);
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
	const wait = (ms, fn, keep = false) => {
		stop();
		step = { fn, left: (calm && !keep ? Math.min(ms, 500) : ms) * speed(), id: 0, at: 0 };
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
		air.settle();
		if (!step || !step.id) return true;
		clearTimeout(step.id);
		fire();
		return true;
	};

	/* ---------- render ---------- */
	const renderBar = () => {
		const s = st || { won: [0, 0, 0], pts: [0, 0, 0], target: 0, trump: -1, hakem: -1 };
		const live = net && net.room && duo() ? ' mx-pl' : '';
		const box = (t, name) =>
			`<div class="hk-side hk-side--${t}${live}"><span class="hk-side__n">${esc(name)}</span><b class="hk-side__p">${fa(s.pts[t])}${s.target ? `<small> از ${fa(s.target)}</small>` : ''}</b>${
				N === 3 ? `<span class="hk-side__w">${fa(s.won[t])} دست</span>` : `<span class="hk-pips" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<i class="${i < s.won[t] ? 'on' : ''}"></i>`).join('')}</span><span class="sr-only">${fa(s.won[t])} دست</span>`
			}</div>`;
		const known = s.trump >= 0 && !s.naming;
		const mid = known ? `<div class="hk-trump hk-x${s.trump}" data-plate role="img" aria-label="حکم: ${SUITS[s.trump].name}"><small>حکم</small>${use('s' + s.trump)}</div>` : '<div class="hk-trump is-open" data-plate><small>حکم هنوز معلوم نیست</small></div>';
		cloth.innerHTML = known ? use('s' + s.trump) : '';
		cloth.className = `hk-cloth${known ? ` is-on hk-x${s.trump}` : ''}`;
		scoreEl.dataset.n = N;
		scoreEl.innerHTML = N === 3 ? [0, 1, 2].map((t) => box(t, nameOf(t))).join('') + mid : `${box(0, duo() ? 'تو' : 'ما')}${mid}${box(1, duo() ? nameOf(1) : 'حریف')}`;
	};
	/** Whose turn it is: light on that side of the table, ring round the face. */
	const renderTurn = () => {
		const s = !st ? -1 : st.ph === 'trump' ? st.hakem : st.ph === 'draw' || (st.ph === 'play' && st.trick.length < N) ? st.turn : st.ph === 'burn' ? (st.burnt[0] ? 1 : 0) : -1;
		seatsEl.querySelectorAll('[data-glow]').forEach((el) => el.classList.toggle('is-on', Number(el.dataset.glow) === s));
		for (let i = 1; i < N; i++) {
			seatEls[i].classList.toggle('is-turn', i === s);
			seatEls[i].classList.toggle('is-hakem', !!st && st.hakem === i);
		}
		$('crown').hidden = !(st && st.hakem === 0);
		$('me').classList.toggle('is-turn', s === 0);
		renderClock();
		renderKeep();
	};
	/** Rings: only for the decision the server is waiting for, and only when the table on the screen has come that far. */
	const renderClock = () => {
		const v = net && net.room && st && net.V;
		const at = v && v.dl && !v.over && v.round === st.round && v.ph === st.ph && (v.ph !== 'play' || (net.i === v.plays.length && st.trick.length < N)) && (v.ph !== 'draw' || v.acts.length === st.acts);
		const who = !at ? [] : v.turn < 0 ? [0, 1].filter((s) => !v.burnt[s]).map(slotOf) : [slotOf(v.turn)];
		rings.forEach((el, s) => {
			const key = who.includes(s) ? `${v.dl}.${v.dt}` : '';
			if ((el.dataset.k || '') === key) return;
			el.dataset.k = key;
			el.getAnimations().forEach((a) => a.cancel());
			el.parentNode.classList.toggle('is-on', !!key);
			if (!key) return;
			const all = (v.dt || 40) * 1000;
			const left = (v.dl - (Date.now() / 1000 + (net.off || 0))) * 1000;
			const warm = Math.max(0, 1 - 10000 / all);
			const c = ['#d9f2e6', '#ff9d3c'];
			const a = el.animate([{ offset: 0, strokeDashoffset: 0, stroke: c[warm ? 0 : 1] }, ...(warm ? [{ offset: warm, strokeDashoffset: 100 * warm, stroke: c[0] }, { offset: Math.min(1, warm + 0.02), strokeDashoffset: 100 * Math.min(1, warm + 0.02), stroke: c[1] }] : []), { offset: 1, strokeDashoffset: 100, stroke: c[1] }], { duration: all, delay: Math.max(0, left - all), fill: 'both', easing: calm ? 'steps(12)' : 'linear' });
			if (left < all) a.currentTime = all - Math.max(0, left);
		});
	};
	/** Backs in the other hands; returns the cards that are new. */
	const renderFan = (s) => {
		const f = fanEls[s];
		const n = st ? st.cnt[s] : 0;
		const fresh = [];
		while (f.children.length > n) f.lastChild.remove();
		while (f.children.length < n) {
			const el = document.createElement('span');
			el.className = 'hk-bk is-new';
			f.appendChild(el);
			fresh.push(el);
		}
		const turn = { right: N === 4 ? -90 : -7, left: N === 4 ? 90 : 7 }[POS[N][s]] || 0;
		[...f.children].forEach((el, i) => {
			const m = i - (n - 1) / 2;
			el.style.setProperty('--i', m);
			el.style.setProperty('--r', (m * -1.6).toFixed(1) + 'deg');
			el.dataset.r = turn;
		});
		if (fresh.length) void f.offsetWidth;
		fresh.forEach((el) => el.classList.remove('is-new'));
		return fresh;
	};
	const renderPile = () => {
		const n = st ? st.pile : 0;
		pileEl.classList.toggle('is-empty', !n);
		[...pileEl.children].forEach((el, i) => (el.hidden = i > Math.ceil(n / 11)));
	};
	const renderBurnt = () => {
		const n = st ? st.ash : 0;
		burntEl.hidden = !(st && duo() && (st.ph === 'burn' || st.ph === 'draw'));
		while (burntIn.children.length > Math.min(n, 7)) burntIn.lastChild.remove();
		while (burntIn.children.length < Math.min(n, 7)) {
			const el = document.createElement('span');
			el.className = 'hk-bk';
			el.style.rotate = `${((burntIn.children.length * 47) % 34) - 17}deg`;
			burntIn.appendChild(el);
		}
	};
	/** Tricks taken: one small packet each, laid out in the owner's way. Returns the last packet of a side. */
	const renderWon = (t = 0) => {
		wonEls.forEach((el, i) => {
			const n = st ? st.won[i] : 0;
			const by = keeper(i);
			el.hidden = !n;
			el.className = `hk-won hk-won--${POS[N][by]}`;
			if (!i) {
				el.disabled = by !== 0; // only the one who keeps them arranges them
				el.setAttribute('aria-label', `چیدن دوبارهٔ دست‌ها: ${fa(n)} دست ${N === 4 ? 'ما' : 'تو'}`);
			}
			const fresh = [];
			while (el.children.length > n) el.lastChild.remove();
			while (el.children.length < n) {
				const k = document.createElement('span');
				k.className = 'hk-bk is-new';
				el.appendChild(k);
				fresh.push(k);
			}
			[...el.children].forEach((k, j) => {
				const p = PILES[piles[by]](j, n);
				k.dataset.r = p.r;
				k.dataset.z = p.s || 1;
				for (const v of ['x', 'y', 'r']) k.style.setProperty('--' + v, p[v].toFixed(3));
				k.style.setProperty('--s', p.s || 1);
				k.style.setProperty('--k', j);
			});
			if (fresh.length) void el.offsetWidth;
			fresh.forEach((k) => k.classList.remove('is-new'));
		});
		return wonEls[t] && wonEls[t].lastChild;
	};
	/** Who has the tricks of side t in front of him (a slot): as shown now, st.keep; four players only. */
	const keeper = (t) => (N === 4 && st && st.keep ? st.keep[t] : t);
	/** … and as the game has it for the round on the table. */
	const keepers = () => {
		const v = net && net.V;
		const by = v && st && (v.round === st.round ? v.kp && v.kp.by : v.lr && v.lr.round === st.round && v.lr.by);
		return [0, 1].map((t) => (by && by[t ^ (net.me & 1)] >= 0 ? slotOf(by[t ^ (net.me & 1)]) : t));
	};
	/** A tap on my own pile lays it out differently; it is remembered, the others at the table see it too. */
	const nextPile = () => {
		piles[0] = (piles[0] + 1) % PILES.length;
		write(PILE, piles[0]);
		renderWon();
		api.sfx('card_gather');
		if (!net.room) return;
		const my = net;
		clearTimeout(net.layId);
		// only the last choice goes out, not more often than the server takes it
		net.layId = setTimeout(() => {
			if (net !== my || !st || keeper(0)) return;
			net.laid = performance.now();
			net.send({ a: 'lay', w: piles[0] }, true);
		}, Math.max(500, 3200 - (performance.now() - (net.laid || -9999))));
	};
	/** Tastes of robots online: the same for everybody at the table, now and then a new one between two rounds. */
	const taste = (seat, round) => {
		const mix = (r) => [...`${net.code}${net.V.m}${seat}.${r}`].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) >>> 3;
		let p = mix(0) % PILES.length;
		for (let r = 2; r <= round; r++) if (mix(r) % 4 === 0) p = (mix(r) >> 2) % PILES.length;
		return p;
	};
	/** What the others chose, and who keeps the tricks: shown as soon as no card is in the air. */
	let looking = 0;
	const lookAround = () => {
		clearTimeout(looking);
		if (!net || !st || !net.V) return;
		if (air.busy || guard.busy) return void (looking = setTimeout(lookAround, 180));
		if (net.room) for (let s = 1; s < N; s++) piles[s] = PILES[(net.V.lay || [])[(net.me + s) % N] ?? -1] ? net.V.lay[(net.me + s) % N] : taste((net.me + s) % N, st.round);
		const old = st.keep;
		const now = N === 4 ? keepers() : null;
		const moved = old && now ? [0, 1].filter((t) => st.won[t] && old[t] !== now[t]) : [];
		const from = moved.map((t) => [...wonEls[t].children].map((k) => k.getBoundingClientRect()));
		st.keep = now;
		if (moved.length) moved.forEach((t) => [...wonEls[t].children].forEach((k) => k.classList.add('is-new')));
		renderWon();
		if (!moved.length) return;
		// the whole pile is pushed across the table to the partner
		api.sfx('card_gather');
		moved.forEach((t, i) =>
			[...wonEls[t].children].forEach((k, j) => {
				const a = from[i][j];
				const b = k.getBoundingClientRect();
				k.classList.remove('is-new');
				if (calm || !k.animate) return;
				k.animate({ translate: [`${a.left + a.width / 2 - b.left - b.width / 2}px ${a.top + a.height / 2 - b.top - b.height / 2}px`, '0px 0px'] }, { duration: 620 * speed(), delay: j * 22 * speed(), easing: 'cubic-bezier(.35,.05,.2,1)', fill: 'backwards' });
			})
		);
	};

	/* ---------- four players: which partner keeps the tricks ---------- */
	const keepBtn = $('keep');
	const req = $('req');
	const renderKeep = () => {
		const v = net && st && net.V;
		const kp = v && N === 4 && v.round === st.round && v.ph === 'play' && st.ph === 'play' && v.kp;
		const robots = [1, 3].every((s) => seatEls[s] && seatEls[s].dataset.bot);
		// nobody is disturbed while thinking: in the turn of a rival; against two robots nobody else thinks, so in my own
		const free = kp && !kp.mv && !kp.ask && st.won[0] && st.trick.length < N && (robots ? myTurn() : st.turn > 0 && st.turn & 1);
		keepBtn.classList.toggle('is-on', !!free);
		keepBtn.disabled = !free;
		if (free) {
			keepBtn.classList.toggle('is-mine', !keeper(0));
			keepBtn.textContent = keeper(0) ? 'بده من نگه دارم' : 'تو نگه دار';
			keepBtn.setAttribute('aria-label', keeper(0) ? 'دست‌های برده را بده من نگه دارم' : 'دست‌های برده را تو نگه دار، یار');
		}
		// what my partner asks me
		const asks = kp && kp.ask && slotOf(kp.ask[0]) === 2 ? kp.ask : null;
		const left = asks ? asks[1] - 1 - (Date.now() / 1000 + (net.off || 0)) : 0;
		if (left <= 0) req.hidden = true;
		else if (req.hidden) {
			req.innerHTML = `<span>${keepers()[0] ? 'یارت می‌گوید دست‌ها را تو نگه دار' : 'یارت می‌خواهد دست‌ها پیش او باشد'}</span><button type="button" data-say="yes">باشه</button><button type="button" data-say="no">نه</button>`;
			req.hidden = false;
			setTimeout(() => net && renderKeep(), left * 1000 + 50);
		}
		msg.hidden = !req.hidden;
	};
	const askKeep = () => {
		if (keepBtn.disabled) return;
		keepBtn.disabled = true;
		keepBtn.classList.remove('is-on');
		if (net.room && !seatEls[2].dataset.bot) say('از یارت پرسیدم…', '', 2200);
		net.asked = `${st.m}.${st.round}`;
		net.send({ a: 'ask' }, true);
	};
	/** The answer of my partner, and a finger near my tricks. */
	const hearSay = (old, v) => {
		if (old.round === v.round && old.m === v.m && v.kp && old.kp && v.kp.mv !== old.kp.mv && net.asked === `${v.m}.${v.round}`) say(v.kp.mv === 1 ? 'یارت گفت باشه' : 'یارت گفت نه؛ این دور همین‌طور بماند', '', 1900);
		if ((v.pk || 0) > (old.pk || 0)) {
			say('یکی چشمش به دست‌هایت است', '', 1900);
			const el = wonEls[0];
			if (!calm && el && !el.hidden && el.animate) el.animate({ rotate: ['0deg', '-4deg', '3deg', '-2deg', '0deg'] }, { duration: 460 });
		}
	};
	/** I reach for a rival's tricks: his hand is there at once. */
	const reach = (t) => {
		const s = keeper(t);
		const el = wonEls[t];
		if (!t || el.hidden || el.querySelector('.is-air')) return;
		const bot = !!seatEls[s].dataset.bot;
		if (!guard.play(el, POS[N][s], { color: getComputedStyle(seatEls[s]).getPropertyValue('--tc'), bot, face: seatEls[s].querySelector('.hk-who') })) return;
		if (!net.room || bot || performance.now() - (net.peeked || -99999) < 20500) return;
		net.peeked = performance.now();
		net.send({ a: 'peek', c: (net.me + s) % N }, true);
	};
	const myTurn = () => !!st && st.ph === 'play' && st.turn === 0 && st.trick.length < N && !!st.hand.length && !!net && net.ready;
	/** I lead next and only my own trick is still being put away: a tap may cut that short. */
	const early = () => !!st && !!net && !!step && st.ph === 'play' && !!st.hand.length && net.V.round === st.round && net.V.ph === 'play' && net.V.turn === net.me && net.i === net.V.plays.length && !myTurn();
	const burning = () => !!st && st.ph === 'burn' && !st.sent && !st.burnt[0];
	const canTouch = () => myTurn() || burning() || early();
	let sel = -1; // keyboard / finger selection (a card)
	let armed = -1; // lifted by a first tap: the next tap on it plays it
	let geo = { cw: 0, at: [], strip: new Map(), key: '', moved: 0 }; // where every card of my hand stands
	/** Black and red alternate, the trump first. Settled anew only when a card with another suit arrives or trump is named. */
	const sortSuits = () => {
		const has = [0, 1, 2, 3].filter((x) => st.hand.some((c) => suitOf(c) === x));
		if (st.order && st.orderOf === st.trump && has.every((x) => st.suits.includes(x))) return;
		const from = Math.max(0, st.trump);
		const ring = [0, 1, 2, 3].map((i) => (from + i) % 4); // پیک، دل، گشنیز، خشت, turned so that the trump begins
		const show = ring.filter((x) => has.includes(x));
		const clash = (l) => l.filter((x, i) => i && (x & 1) === (l[i - 1] & 1)).length;
		let best = show;
		const walk = (done, rest) => {
			if (!rest.length) return void (clash(done) < clash(best) && (best = done));
			rest.forEach((x, i) => walk([...done, x], rest.filter((_, j) => j !== i)));
		};
		const lead = show.includes(st.trump) ? 1 : 0;
		walk(show.slice(0, lead), show.slice(lead));
		Object.assign(st, { order: best.concat(ring.filter((x) => !best.includes(x))), orderOf: st.trump, suits: has });
	};
	const renderHand = () => {
		if (st) sortSuits();
		const key = (c) => st.order.indexOf(suitOf(c)) * 13 + 12 - rankOf(c);
		const list = st ? st.hand.slice().sort((a, b) => key(a) - key(b)) : [];
		const turn = myTurn();
		const legal = turn ? legalOf(st.hand, st.trick) : [];
		for (const [c, el] of handEls)
			if (!list.includes(c)) {
				el.remove();
				handEls.delete(c);
			}
		if (!list.includes(sel) || (armed >= 0 && !canTouch())) sel = armed = -1;
		const fresh = [];
		const bend = list.length > 13 ? 0.5 : 1;
		list.forEach((c, i) => {
			let el = handEls.get(c);
			if (!el) {
				el = document.createElement('button');
				el.type = 'button';
				el.dataset.c = c;
				el.innerHTML = cardFace(c);
				el.setAttribute('aria-label', cardName(c));
				el.className = cardClass(c) + ' is-new';
				el.tabIndex = -1;
				handEls.set(c, el);
				fresh.push(el);
			}
			const m = i - (list.length - 1) / 2;
			el.style.setProperty('--r', (el.dataset.r = (m * 0.95 * bend).toFixed(2)) + 'deg');
			el.style.setProperty('--y', (m * m * 0.36 * bend).toFixed(1) + 'px');
			el.style.zIndex = i + 1;
			const ok = legal.includes(c);
			el.classList.toggle('is-trump', suitOf(c) === st.trump);
			el.classList.toggle('is-ok', (turn && ok) || burning());
			el.classList.toggle('is-pick', picks.has(c));
			el.classList.toggle('is-off', turn && !ok);
			el.classList.toggle('is-sel', c === sel);
			el.setAttribute('aria-disabled', String(!((turn && ok) || burning())));
			if (hand.children[i] !== el) hand.insertBefore(el, hand.children[i] || null);
		});
		measure();
		if (fresh.length) void hand.offsetWidth;
		fresh.forEach((el) => el.classList.remove('is-new'));
	};
	/** One row, spread over the width. Where the strips get narrow, the cards that may be played take the room of the others. */
	const measure = () => {
		const els = [...hand.children];
		const n = els.length;
		if (!n) return;
		const cw = els[0].offsetWidth;
		const room = hand.clientWidth - cw - 24;
		const most = cw * (n > 5 ? 0.66 : 1.06);
		const even = Math.min(most, room / Math.max(1, n - 1));
		const ok = els.slice(0, -1).map((el) => el.classList.contains('is-ok'));
		const [on, off] = [ok.filter(Boolean).length, ok.filter((x) => !x).length];
		let [wide, thin] = [even, even];
		if (even < 34 && off && (on || els[n - 1].classList.contains('is-ok'))) {
			wide = on ? Math.max(even, Math.min(38, most, (room - off * Math.min(even, 12)) / on)) : even;
			thin = Math.min(even, (room - on * wide) / off);
		}
		const steps = ok.map((x) => (x ? wide : thin));
		let x = -steps.reduce((a, b) => a + b, 0) / 2;
		const arc = parseFloat(getComputedStyle(hand).getPropertyValue('--arc')) || 1;
		geo.cw = cw;
		geo.ch = els[0].offsetHeight;
		geo.base = els[0].offsetTop;
		geo.at = [];
		geo.strip.clear();
		els.forEach((el, i) => {
			const a = (parseFloat(el.dataset.r) * Math.PI) / 180;
			geo.at.push({ c: Number(el.dataset.c), x: hand.clientWidth / 2 + x, y: parseFloat(el.style.getPropertyValue('--y')) * arc, sin: Math.sin(a), cos: Math.cos(a) });
			geo.strip.set(Number(el.dataset.c), i < n - 1 ? steps[i] : cw);
			el.style.setProperty('--x', x.toFixed(1) + 'px');
			x += steps[i] || 0;
		});
		hand.classList.toggle('is-dense', even < 21);
		const key = `${n}:${wide.toFixed(0)}:${thin.toFixed(0)}`;
		if (key !== geo.key) geo.moved = performance.now();
		geo.key = key;
	};
	const clearTable = () => {
		trickEl.textContent = '';
		stampEl.textContent = '';
		stampEl.className = 'hk-stamp';
		for (const el of [panel, ask, note, heldEl, rivalEl]) el.hidden = true;
		panel.textContent = '';
		ask.textContent = '';
	};
	const slotEl = (s, c, r) => {
		const el = document.createElement('div');
		el.className = `${cardClass(c)} hk-slot hk-slot--${POS[N][s]}`;
		el.dataset.s = s;
		el.dataset.c = c;
		el.dataset.r = r;
		el.style.rotate = r + 'deg';
		el.innerHTML = cardFace(c);
		trickEl.appendChild(el);
		return el;
	};
	const lean = (s, c) => tilt(c) + ({ right: 9, left: -9 }[POS[N][s]] || 0);
	const stamp = (html, cls = '') => {
		stampEl.innerHTML = html;
		stampEl.className = 'hk-stamp';
		void stampEl.offsetWidth; // restart the pop animation
		stampEl.className = `hk-stamp is-on ${cls}`;
	};
	const renderAll = () => {
		renderBar();
		renderTurn();
		renderHand();
		for (let s = 1; s < N; s++) renderFan(s);
		renderPile();
		renderBurnt();
		renderWon();
	};

	/* ---------- acts with cards ---------- */
	/** Cards go from `from` to a hand: mine turn over on the way, the others stay closed. */
	const toHand = (s, cards, from, up = 0) => {
		if (s) {
			st.cnt[s] += cards;
			renderFan(s).forEach((el, i) => fly({ from, to: spot(el), el, ms: 330, delay: i * 45 }));
			return;
		}
		st.hand.push(...cards);
		renderHand();
		cards.forEach((c, i) => {
			const el = handEls.get(c);
			fly({ from, to: spot(el), el, c, up: [up, 1], ms: 380, delay: i * 45 });
		});
	};
	const toAsh = (from, c = -1, delay = 0) =>
		fly({ from, to: spot(burntIn), c, up: [1, 0], ms: 340, delay, spin: 14, done: () => {
			st.ash++;
			renderBurnt();
			api.sfx('card_lay');
		} });
	/** Packets from the pile, one after another: [[slot, cards]]. */
	const deal = (packets, gap, then) => {
		packets.forEach(([s, cards], i) =>
			later(i * gap, () => {
				st.pile -= s ? cards : cards.length;
				renderPile();
				api.sfx('card_deal');
				toHand(s, cards, spot(pileEl));
			})
		);
		wait(packets.length * gap + 420, () => {
			air.settle();
			then();
		});
	};
	/** The pack lies in front of the dealer, who sits before the hakem (two players: in the middle). */
	const packAt = (s) => (pileEl.dataset.at = duo() || s < 0 ? 'mid' : POS[N][s]);
	/** Everything on the table goes back to the pack, which is shuffled. */
	const shuffleUp = (then) => {
		const to = spot(pileEl);
		const all = [...trickEl.children, ...wonEls.flatMap((x) => [...x.children]), ...handEls.values()].slice(0, 26);
		all.forEach((el, i) => fly({ from: spot(el), to, c: el.dataset.c === undefined ? -1 : Number(el.dataset.c), up: [1, 0], ms: 320, delay: i * 12 }));
		Object.assign(st, { hand: [], cnt: st.cnt.map(() => 0), won: st.won.map(() => 0), trick: [], pile: N === 3 ? 51 : 52, ash: 0 });
		clearTable();
		renderAll();
		wait(all.length ? 480 : 120, () => {
			air.settle();
			api.sfx('card_shuffle');
			if (!calm) {
				pileEl.classList.add('is-empty');
				air.riffle(spot(pileEl), 1020 * speed());
			}
			packAt(-1);
			wait(1040, () => {
				air.settle();
				renderPile();
				then();
			});
		});
	};

	/* ---------- the running game ---------- */
	const slotOf = (seat) => (seat - net.me + N) % N;
	/** A value per side, seen from me. */
	const mine = (a) => (N === 3 ? [0, 1, 2].map((i) => a[(i + net.me) % 3]) : net.me & 1 ? [a[1], a[0]] : a.slice());
	const mySide = (w) => (N === 3 ? slotOf(w) : w ^ (net.me & 1));
	const seatsFor = (n) => {
		N = n;
		variant = { 2: 'two', 3: 'three' }[n] || 'four';
		dress();
		renderBar();
	};
	const netStart = (room) => {
		const v = room.view;
		net = { me: v.seat || 0, names: [], V: null, i: 0, log: [], room, ready: false };
		seatsFor({ hokm3: 3, hokm4: 4 }[v.engine] || 2);
		piles = [readPile(), 0, 0, 0];
		net.code = v.code || '';
		let queue = Promise.resolve();
		const my = net;
		// aside = nothing of the game itself (an arrangement, a question): if it does not get through, nothing happens
		net.send = (m, aside = false) => {
			queue = queue
				.then(() => (net === my ? room.move({ w: piles[0], ...m }) : null))
				.catch(() => ({ ok: false, message: 'اینترنت قطع شد؛ دوباره بزن.' }))
				.then((res) => {
					if (net !== my || !res || res.ok || aside) return;
					// refused or lost: show the table as the server has it
					stop();
					snap(net.V);
					advance();
					if (res.message) say(res.message, 'bad');
				});
		};
		api.setScore(0);
	};
	/** Against bots: the same view, without a server. A bot decides only when its turn is shown. */
	const botStart = (game, saved) => {
		stop();
		air.drop();
		st = null;
		net = { me: 0, names: [], V: null, i: 0, log: [], ready: false, game, saved };
		seatsFor(game.n);
		piles = [readPile(), ...[1, 2, 3].map(() => Math.floor(Math.random() * PILES.length))];
		net.names = NAMES[N].slice();
		net.send = (m) => {
			const ok = gameMove(game, 0, m);
			if (ok) shown();
			return ok;
		};
		api.setScore(saved ? saved.score : 0);
		shown();
	};
	const shown = () => {
		sync({ seat: 0, players: [], state: gameView(net.game, 0) });
		api.save();
	};
	const levelOf = (s) => (N === 4 && s === 2 ? { easy: 'medium', medium: 'medium', hard: 'hard' }[mode.level] : mode.level);
	/** One decision of the bot that is waited for. */
	const pump = () => {
		const g = net.game;
		for (let s = 1; s < N; s++) {
			if (g.over || (g.turn !== s && g.ph !== 'burn')) continue;
			const m = botMove(g, s, levelOf(s));
			if (m && gameMove(g, s, m)) return shown();
		}
	};
	const sync = (view) => {
		if (!net || !view.state || view.state.ph === 'lobby') return;
		const first = !net.V;
		const before = net.V;
		if (view.seat !== undefined && view.seat !== null) net.me = view.seat;
		net.V = view.state;
		if (view.now) net.off = view.now - Date.now() / 1000;
		dress(view.players);
		if (before) hearSay(before, net.V);
		if (st) {
			lookAround();
			renderClock();
			renderKeep();
		}
		if (st && st.ph !== 'cut') renderBar();
		if (net.V.over && net.V.forfeit !== undefined && net.V.forfeit !== null) {
			stop();
			air.settle();
			clearTable();
			return net.shown && net.shown();
		}
		if (first || !step) advance();
	};
	/** Lead, trick and tricks won after the cards of `plays` (in slots). */
	const tally = (v, plays) => {
		let turn = slotOf(v.hakem);
		let trick = [];
		const won = N === 3 ? [0, 0, 0] : [0, 0];
		const own = [];
		plays.forEach((c) => {
			if (trick.length === N) trick = [];
			trick.push({ s: turn, c });
			if (!turn) own.push(c);
			turn = (turn + 1) % N;
			if (trick.length === N) {
				turn = trick[winnerOf(trick, v.trump)].s;
				won[side(turn)]++;
			}
		});
		return { turn, trick: trick.length === N ? [] : trick, won, own };
	};
	const clean = () => ({ naming: false, order: null, orderOf: -1, suits: [], trick: [], won: N === 3 ? [0, 0, 0] : [0, 0], hand: [], cnt: new Array(N).fill(0), trump: -1, turn: -1, pile: 0, ash: 0, acts: 0, burnt: [false, false], sent: false, held: null, up: false, asked: false, thought: false, called: false, downBy: 0, cut: false, busy: false, keep: null });
	/** Take over a view at once, without acts. */
	const snap = (v) => {
		const t = tally(v, v.plays);
		air.drop();
		picks.clear();
		clearTable();
		Object.assign(st, clean(), { ph: v.ph, round: v.round, m: v.m, target: v.target, hakem: slotOf(v.hakem), pts: mine(v.pts), trump: v.trump, won: t.won, trick: t.trick, turn: t.turn, hand: v.hand.slice(), cnt: v.cnt.map((_, s) => v.cnt[(s + net.me) % N]) });
		if (duo() && v.ph !== 'play') {
			st.acts = v.acts.length;
			st.burnt = mine(v.burnt);
			st.sent = st.burnt[0];
			st.pile = 42 - 2 * st.acts;
			st.ash = st.acts + [0, 1].reduce((a, s) => a + (st.burnt[s] ? RULES.burn[s === st.hakem ? 'hakem' : 'other'] : 0), 0);
		} else if (v.ph === 'trump') st.pile = (N === 3 ? 51 : 52) - 5 * N;
		net.i = v.plays.length;
		net.log = v.plays.slice();
		packAt(v.ph === 'trump' ? (st.hakem + N - 1) % N : -1);
		st.keep = N === 4 ? keepers() : null;
		lookAround();
		renderAll();
		st.trick.forEach((x) => slotEl(x.s, x.c, lean(x.s, x.c)));
	};
	const newStats = () => ({ tricks: 0, kots: 0, kotted: 0, ruffs: 0, over: 0, lostHakem: 0, best: '', worst: 0 });
	/** A new match (or one we come back to). */
	const open = (v) => {
		const old = net.saved;
		net.saved = null;
		st = { level: (mode && mode.level) || 'medium', score: old ? old.score : 0, back: !!(old && old.back), stats: (old && old.stats) || newStats(), ...clean(), ph: 'cut', round: v.round, m: v.m, target: v.target, hakem: -1, pts: mine(v.pts) };
		const left = v.dl ? v.dl - (Date.now() / 1000 + (net.off || 0)) : 99;
		if (old || v.over || v.round > 1 || !v.cut.length || v.plays.length >= N || (v.acts && v.acts.length) || left < (duo() ? 50 : 42)) {
			snap(v);
			return v.over ? finish() : advance();
		}
		clearTable();
		st.pile = N === 3 ? 51 : 52;
		packAt(-1);
		renderAll();
		say('اولین آس به هر که برسد، حاکم است');
		// open cards one by one until the first ace: its owner is the first hakem
		let i = 0;
		const cut = () => {
			const s = slotOf((i + 1) % N);
			const c = v.cut[i++];
			const el = slotEl(s, c, lean(s, c));
			st.pile--;
			renderPile();
			fly({ from: spot(pileEl), to: spot(el), el, c, up: [0, 1], ms: 240 });
			api.sfx('card_turn');
			if (i < v.cut.length) return wait(i > 8 ? 110 : 230, cut);
			wait(300, () => {
				air.settle();
				st.hakem = s;
				el.classList.add('is-win');
				api.sfx('coin');
				renderBar();
				renderTurn();
				say(s ? `آس به ${nameOf(s)} رسید؛ ${nameOf(s)} حاکم است` : 'آس به تو رسید؛ حاکم شدی!', 'good');
				wait(1500, () => newRound(net.V.m === v.m && net.V.round === 1 ? net.V : v));
			});
		};
		wait(500, cut);
	};
	/** Shuffle, then five cards each: two players one by one, a table in packets; the hakem gets the first ones. */
	const newRound = (v0) => {
		let v = v0;
		Object.assign(st, { round: v.round, pts: mine(v.pts), hakem: slotOf(v.hakem), trump: -1, ph: 'deal' });
		picks.clear();
		net.i = 0;
		net.log = [];
		renderBar();
		renderTurn();
		say('');
		shuffleUp(() => {
			const keep = st.stats;
			if (net.V.m === st.m && net.V.round === st.round) v = net.V;
			Object.assign(st, clean(), { stats: keep, pile: N === 3 ? 51 : 52 });
			if (!net.room) for (let s = 1; s < N; s++) if (Math.random() < 0.25) piles[s] = Math.floor(Math.random() * PILES.length); // a robot tries something else
			lookAround();
			const all = v.hand.concat(tally(v, v.plays).own);
			const five = all.slice(0, 5);
			// a table that is already further on (two players: burnt or drawn) is taken over as it is
			if (duo() && v.ph !== 'trump' && !(v.ph === 'burn' && !v.burnt[net.me])) {
				snap(v);
				return advance();
			}
			packAt((st.hakem + N - 1) % N);
			const order = Array.from({ length: N }, (_, i) => (st.hakem + i) % N);
			const packets = duo() ? five.flatMap((c) => order.map((s) => [s, s ? 1 : [c]])) : order.map((s) => [s, s ? 5 : five]);
			wait(duo() ? 60 : 340, () =>
				deal(packets, duo() ? 130 : 290, () => {
					st.ph = 'trump';
					advance();
				})
			);
		});
	};
	/** Show the next step that the table has not seen yet, or wait for a move. */
	const advance = () => {
		if (!net || !net.V || step) return;
		const v = net.V;
		if (!st || v.m !== st.m) return open(v);
		if (st.ph === 'cut' || st.ph === 'deal' || st.ph === 'between' || st.ph === 'over') return;
		air.settle(true);
		net.ready = false;
		if (st.held && st.held.stage !== 1) return st.held.stage === 'wait' && second();
		// the round on the table may already be over on the server: its cards are in `lr`
		let src = v.round === st.round ? v : v.lr && v.lr.round === st.round ? v.lr : null;
		const lost = !src || net.log.some((c, i) => i < src.plays.length && src.plays[i] !== c) || src.plays.length - net.i > 3 * N || (duo() && src === v && v.acts.length - st.acts > 3 && st.ph !== 'play') || (src !== v && st.ph !== 'play' && N === 2);
		if (lost) {
			snap(v);
			if (v.over) return finish();
			src = v;
		}
		if (st.trick.length === N) return wait(Math.max(60, 360 - since()), resolve);
		if (st.ph === 'trump') return showTrump(v, src);
		if (st.ph === 'burn') return showBurn(v);
		if (st.ph === 'draw') return showDraw(v);
		if (net.i < src.plays.length) {
			// a card that somebody has thrown; several at once come at the pace of a table
			const gap = st.trick.length ? 520 : 640;
			if (since() < gap && !net.game) return wait(gap - since(), advance);
			if (!st.turn && net.room && src === v) late(); // my time was up
			lay(st.turn, src.plays[net.i]);
			return advance();
		}
		if (src !== v || v.over) return closeRound(v.lr, slotOf(v.over ? v.lr.hakem : v.hakem));
		if (net.i > v.plays.length) return renderTurn(); // my card is still on its way
		net.ready = true;
		renderTurn();
		tieNote();
		if (st.turn) {
			renderHand();
			say(st.trick.length ? `نوبت ${nameOf(st.turn)}` : `${nameOf(st.turn)} شروع می‌کند`);
			return net.game && wait(Math.max(80, (st.trick.length ? rand(420, 720) : rand(560, 900)) - since()), pump);
		}
		if (st.hand.length === 1 && net.last !== `${st.m}.${st.round}`) {
			net.last = `${st.m}.${st.round}`;
			renderHand();
			return wait(460, () => {
				net.ready = true;
				tryPlay(st.hand[0]); // the last card plays itself
			});
		}
		renderHand();
		prompt();
	};
	/** Time since the last card was thrown (in the speed of the table). */
	const since = () => (performance.now() - (net.t || 0)) / speed();
	/** Three players: the rule that surprises people, once, when it can happen. */
	const tieNote = () => {
		if (N !== 3 || net.noted) return;
		const [a, b] = st.won.slice().sort((x, y) => y - x);
		if (a !== 6 || b !== 5) return;
		net.noted = true;
		note.textContent = TIE;
		note.hidden = false;
		setTimeout(() => (note.hidden = true), 6500);
	};

	/* ---------- trump ---------- */
	const showTrump = (v, src) => {
		renderTurn();
		if (!st.asked) {
			st.asked = true;
			if (st.hakem) say(`${nameOf(st.hakem)} دارد حکم را انتخاب می‌کند…`);
			else if (src.trump < 0) askTrump();
		}
		if (src.trump < 0) return st.hakem && net.game ? wait(rand(900, 1500), pump) : undefined;
		if (st.hakem && !net.game && !st.thought) {
			st.thought = true;
			return wait(1000, advance);
		}
		if (!st.hakem && !st.called && !panel.hidden) late();
		st.trump = src.trump;
		st.ph = 'deal';
		st.naming = true;
		panel.hidden = true;
		if (panel.contains(document.activeElement)) stage.focus({ preventScroll: true });
		renderBar();
		renderHand();
		api.sfx('level');
		stamp(`<small>حکم</small>${use('s' + st.trump, `hk-x${st.trump}`)}<b>${SUITS[st.trump].name}</b>`, 'is-trump');
		say(`${nameOf(st.hakem)} ${SUITS[st.trump].name} را حکم ${st.hakem ? 'کرد' : 'کردی'}`);
		wait(1250, () => {
			toPlate();
			if (duo()) {
				st.ph = 'burn';
				renderBurnt();
				return advance();
			}
			// the rest, four by four; my own cards in the order they were dealt
			const five = st.hand.slice();
			const all = net.V.round === st.round ? net.V : null;
			const rest = all ? all.hand.concat(tally(all, all.plays).own).filter((c) => !five.includes(c)) : [];
			const order = Array.from({ length: N }, (_, i) => (st.hakem + i) % N);
			const packets = [];
			for (let k = 0; k < (N === 3 ? 12 : 8); k += 4) order.forEach((s) => packets.push([s, s ? 4 : rest.slice(k, k + 4)]));
			deal(packets, 230, () => {
				st.ph = 'play';
				st.turn = st.hakem;
				packAt(-1);
				renderTurn();
				say(st.hakem ? `${nameOf(st.hakem)} شروع می‌کند` : 'تو شروع می‌کنی');
				wait(300, advance);
			});
		});
	};
	/** The big suit leaves the middle for its place in the bar; from now on it is also woven into the cloth. */
	const toPlate = () => {
		const from = stampEl.getBoundingClientRect();
		const art = stampEl.querySelector('svg');
		stampEl.className = 'hk-stamp';
		st.naming = false;
		renderBar();
		const plate = bar.querySelector('[data-plate]');
		if (calm || !plate.animate || !art) return;
		const to = plate.getBoundingClientRect();
		const root = ui.root.getBoundingClientRect();
		const g = document.createElement('span');
		const w = 112;
		g.className = `hk-flysuit hk-x${st.trump}`;
		g.style.cssText = `left:${to.left + to.width / 2 - w / 2 - root.left}px;top:${to.top + to.height / 2 - w / 2 - root.top}px`;
		g.appendChild(art);
		ui.root.appendChild(g);
		const dx = from.left + from.width / 2 - to.left - to.width / 2;
		const dy = from.top + from.height / 2 - to.top - to.height / 2;
		const ms = 520 * speed();
		g.animate({ transform: [`translate(${dx}px,${dy}px) scale(1)`, `translate(${dx * 0.5}px,${dy * 0.55}px) scale(1.12)`, `translate(0,0) scale(${((to.height * 0.6) / w).toFixed(2)})`] }, { duration: ms, easing: 'ease-in-out', fill: 'both' });
		plate.lastElementChild.animate({ opacity: [0, 0, 1] }, { duration: ms, easing: 'step-end' });
		setTimeout(() => {
			g.remove();
			plate.isConnected && plate.animate({ scale: [1, 1.14, 1] }, { duration: 260 });
		}, ms);
	};
	const askTrump = () => {
		say('حاکم تویی: خالی را حکم کن که از آن بیشتر و قوی‌تر داری', 'turn');
		panel.innerHTML = `<p class="hk-panel__t">کدام خال حکم باشد؟</p><div class="hk-pick">${SHOW.map((s) => `<button type="button" data-trump="${s}" aria-label="حکم ${SUITS[s].name}">${suitIcon(s)}<b>${SUITS[s].name}</b><small>${fa(st.hand.filter((c) => suitOf(c) === s).length)} برگ</small></button>`).join('')}</div>`;
		panel.hidden = false;
		if (!api.touch) panel.querySelector(`[data-trump="${chooseTrump(st.hand)}"]`).focus({ preventScroll: true });
	};
	const callTrump = (t) => {
		if (st.ph !== 'trump' || st.called) return;
		st.called = true;
		panel.hidden = true;
		say('');
		net.send({ a: 'trump', c: t });
	};

	/* ---------- two players: burning ---------- */
	const need = (s) => RULES.burn[s === st.hakem ? 'hakem' : 'other'];
	const showBurn = (v) => {
		const done = v.ph === 'burn' ? mine(v.burnt) : [true, true];
		if (done[1] && !st.burnt[1]) {
			// theirs: closed cards out of the fan
			st.burnt[1] = true;
			const n = need(1);
			const from = [...fanEls[1].children].slice(-n).map((el) => spot(el));
			st.cnt[1] -= n;
			renderFan(1);
			from.forEach((f, i) => toAsh(f, -1, i * 130));
			if (st.burnt[0]) say(`${nameOf(1)} ${fa(n)} برگ سوزاند`);
		}
		if (done[0] && !st.burnt[0]) {
			if (!st.sent) late();
			if (!st.sent) burn(st.hand.filter((c) => !v.hand.includes(c)).slice(0, need(0))); // the time was up
			st.burnt[0] = true;
		}
		renderTurn();
		if (st.burnt[0] && st.burnt[1]) {
			return wait(820, () => {
				air.settle();
				st.ph = 'draw';
				renderBurnt();
				advance();
			});
		}
		if (st.sent) say('منتظر حریف: او هم باید برگ بسوزاند');
		else if (ask.hidden) {
			ask.className = 'hk-ask hk-ask--burn';
			ask.innerHTML = `${st.round === 1 ? '<p>بعد از این، نوبتی از روی دسته برگ برمی‌دارید.</p>' : ''}<button type="button" class="hk-btn" data-burn disabled>بسوزان</button>`;
			ask.hidden = false;
			say(`حکم ${SUITS[st.trump].name} است؛ ${fa(need(0))} برگ انتخاب کن تا بسوزد`, 'turn');
			renderHand();
		}
		if (net.game && !st.burnt[1]) wait(st.sent ? rand(500, 900) : rand(1600, 2600), pump);
	};
	const togglePick = (c) => {
		if (picks.has(c)) picks.delete(c);
		else {
			if (picks.size >= need(0)) picks.delete([...picks][0]); // one too many: the oldest choice goes back
			picks.add(c);
		}
		api.sfx('card_turn');
		renderHand();
		const b = ask.querySelector('[data-burn]');
		if (b) b.disabled = picks.size !== need(0);
		if (b && !b.disabled && !api.touch) b.focus({ preventScroll: true });
	};
	const burn = (c, send = false) => {
		const from = c.map((x) => spot(handEls.get(x)));
		picks.clear();
		st.sent = true;
		ask.hidden = true;
		st.hand = st.hand.filter((x) => !c.includes(x));
		renderHand();
		c.forEach((x, i) => toAsh(from[i], x, i * 110));
		stage.focus({ preventScroll: true });
		if (!send) return;
		st.burnt[0] = true;
		renderTurn();
		say('منتظر حریف: او هم باید برگ بسوزاند');
		net.send({ a: 'burn', c });
		if (step) return;
		advance();
	};

	/* ---------- two players: drawing, strictly in turn ---------- */
	const drawer = () => (st.acts % 2 ? 1 - st.hakem : st.hakem); // the hakem draws first
	/** The top card comes off the pile to the player in turn. c = its face, when I may see it. */
	const lift = (el, c = -1) => {
		el.hidden = false;
		el.dataset.r = el === rivalEl ? -5 : 0;
		if (el === heldEl) el.innerHTML = c < 0 ? '<span class="hk-bk"></span>' : `<span class="${cardClass(c)}" role="img" aria-label="${cardName(c)}">${cardFace(c)}</span>`;
		const from = spot(pileEl);
		st.pile--;
		renderPile();
		api.sfx(c < 0 ? 'card_deal' : 'card_turn');
		fly({ from, to: spot(el), el, c, up: [0, 1], ms: 360, lift: 0.1 });
	};
	const showDraw = (v) => {
		st.turn = drawer();
		renderTurn();
		if (st.acts === 21) return endDraw(v);
		const known = v.ph === 'play' || v.acts.length > st.acts;
		if (st.turn) {
			if (!st.up) {
				st.up = true;
				lift(rivalEl);
				rivalEl.classList.add('is-think');
				say(`نوبت ${nameOf(1)}: برگ اول را نگاه می‌کند`);
				return wait(rand(700, 1250), known || net.game ? () => (known ? advance() : pump()) : advance);
			}
			return known ? rivalAct(v.acts[st.acts]) : undefined;
		}
		if (known) {
			// the time was up: the choice was made for me
			if (!st.held) lift(heldEl);
			choose(v.acts[st.acts] ? 'keep' : 'pass', false);
			return late();
		}
		if (st.held || v.up === null) return;
		st.held = { stage: 1, c: v.up };
		lift(heldEl, v.up);
		ask.className = 'hk-ask';
		ask.innerHTML = '<button type="button" class="hk-btn hk-btn--no" data-draw="pass"><b>نمی‌خواهم</b><small>بعدی مال من</small></button><button type="button" class="hk-btn" data-draw="keep"><b>می‌خواهم</b><small>بعدی می‌سوزد</small></button>';
		ask.hidden = false;
		renderHand();
		say(st.acts > 18 ? 'نوبت توست: برگ آخر را انتخاب کن' : 'نوبت توست: این برگ را می‌خواهی؟', 'turn');
		if (!api.touch) ask.querySelector(`[data-draw="${net.lastDraw || 'keep'}"]`).focus({ preventScroll: true });
	};
	/** The other player, seen from outside: the first card one way, the second the other. */
	const rivalAct = (kept) => {
		const away = () => {
			const from = spot(rivalEl);
			rivalEl.hidden = true;
			return from;
		};
		const go = (keep) => (keep ? toHand(1, 1, away()) : toAsh(away()));
		rivalEl.classList.remove('is-think');
		st.up = false;
		st.busy = true;
		say(kept ? `${nameOf(1)} برداشت؛ برگ بعدی‌اش می‌سوزد` : `${nameOf(1)} نخواست؛ برگ بعدی مال اوست`);
		go(kept);
		wait(240, () => {
			lift(rivalEl);
			wait(560, () => {
				air.settle();
				go(!kept);
				st.acts++;
				wait(360, advance);
			});
		});
	};
	/** My answer about the first card: it goes where I said and the second one comes. */
	const choose = (a, send = true) => {
		if (!st || st.ph !== 'draw' || (send && (!st.held || st.held.stage !== 1))) return;
		const keep = a === 'keep';
		const c = st.held ? st.held.c : -1;
		air.settle();
		net.lastDraw = a;
		away(keep, c);
		st.held = { stage: 'wait', keep };
		ask.hidden = true;
		wait(240, () => {
			lift(heldEl);
			wait(330, advance);
		});
		if (send) net.send({ a, k: st.acts });
	};
	/** The card in front of me goes to my hand or to the burnt ones. */
	const away = (keep, c) => {
		const from = spot(heldEl);
		heldEl.hidden = true;
		heldEl.style.translate = '';
		if (!keep) return toAsh(from, c);
		if (c >= 0) toHand(0, [c], from, 1);
		else st.late = true; // the server chose it: the hand follows with the next look
		const el = handEls.get(c);
		el && el.classList.add('is-got');
		setTimeout(() => el && el.classList.remove('is-got'), 1100);
		return null;
	};
	/** The second card: there is only one thing to do with it, so it is said and done. */
	const second = () => {
		const v = net.V;
		if (v.ph === 'draw' && v.acts.length <= st.acts) return undefined;
		air.settle();
		const keep = !st.held.keep;
		const c = keep ? v.saw[1] : v.saw[2];
		st.held = { stage: 2, c, keep };
		heldEl.innerHTML = `<span class="${cardClass(c)}" role="img" aria-label="${cardName(c)}">${cardFace(c)}</span>`;
		const at = spot(heldEl);
		fly({ from: at, to: at, el: heldEl, c, up: [0, 1], ms: 300, lift: 0.05 });
		api.sfx('card_turn');
		ask.className = `hk-ask hk-ask--one ${keep ? 'is-keep' : 'is-burn'}`;
		ask.innerHTML = `<button type="button" class="hk-btn${keep ? '' : ' hk-btn--no'}" data-draw="ok" style="--t:${1950 * speed()}ms"><b>${keep ? 'برمی‌دارم' : 'می‌سوزد'}</b><small>${keep ? 'قبلی را نخواستی' : 'قبلی را برداشتی'}</small></button>`;
		ask.hidden = false;
		say(keep ? 'این یکی مال توست' : 'این یکی می‌سوزد', 'turn');
		if (!api.touch) ask.firstElementChild.focus({ preventScroll: true });
		return wait(2000, confirm, true);
	};
	const confirm = () => {
		if (!st || !st.held || st.held.stage !== 2) return;
		const { keep, c } = st.held;
		stop();
		air.settle();
		ask.hidden = true;
		st.held = null;
		st.acts++;
		away(keep, c);
		if (st.late) {
			// a card I did not see being chosen is in the view of the server
			st.late = false;
			const miss = net.V.hand.filter((x) => !st.hand.includes(x));
			if (miss.length && net.V.acts.length <= st.acts) toHand(0, miss, spot(heldEl), 1);
		}
		wait(300, advance);
	};
	const endDraw = (v) => {
		say(`دست‌ها کامل شد؛ ${nameOf(st.hakem)} شروع ${st.hakem ? 'می‌کند' : 'می‌کنی'}`);
		wait(420, () => {
			air.settle();
			// the burnt cards leave the table
			if (!calm) burntEl.animate({ translate: ['0 0', '-140% 0'], opacity: [1, 0] }, { duration: 380 * speed(), easing: 'ease-in' });
			wait(380, () => {
				const now = net.V.round === st.round ? net.V : v;
				Object.assign(st, { ph: 'play', turn: st.hakem, pile: 0, ash: 0, hand: now.hand.concat(tally(now, now.plays).own), cnt: [13, 13] });
				renderAll();
				wait(320, advance);
			});
		});
	};

	/* ---------- tricks ---------- */
	const prompt = () => {
		if (!st.trick.length) return say('نوبت توست: هر برگی خواستی بازی کن', 'turn');
		const led = suitOf(st.trick[0].c);
		if (st.hand.some((c) => suitOf(c) === led)) return say(`نوبت توست: باید ${SUITS[led].name} بازی کنی`, 'turn');
		const mate = N === 4 && st.trick[winnerOf(st.trick, st.trump)].s === 2;
		const cut = led !== st.trump && st.hand.some((c) => suitOf(c) === st.trump);
		say(`${SUITS[led].name} نداری: ${!cut ? 'یک برگ کم‌ارزش رد کن' : mate ? 'دست فعلاً مال یارت است' : 'با حکم ببُر یا برگی رد کن'}`, 'turn');
	};
	/** A card is thrown from a hand to its place in the middle. */
	const lay = (s, c) => {
		stop();
		net.i++;
		net.log.push(c);
		net.ready = false;
		net.t = performance.now();
		if (!s && !handEls.has(c)) {
			st.hand.push(c); // played for me before I had seen it
			renderHand();
		}
		const from = s ? spot(fanEls[s].children[Math.floor(Math.random() * fanEls[s].children.length)] || seatEls[s]) : spot(handEls.get(c));
		const before = st.trick.length ? st.trick[winnerOf(st.trick, st.trump)] : null;
		if (s === 0 && N === 4 && before && before.s === 2 && st.trick.length === 3 && beats(c, before.c, st.trump) && legalOf(st.hand, st.trick).some((x) => !beats(x, before.c, st.trump))) st.stats.over++;
		st.trick.push({ s, c });
		if (s) {
			st.cnt[s]--;
			renderFan(s);
		} else st.hand = st.hand.filter((x) => x !== c);
		st.turn = (s + 1) % N;
		sel = armed = -1;
		renderHand();
		const ruff = !!before && suitOf(c) === st.trump && suitOf(st.trick[0].c) !== st.trump && beats(c, before.c, st.trump);
		if (ruff) return cutWith(s, c, from, before);
		const el = slotEl(s, c, lean(s, c));
		fly({
			from,
			to: spot(el),
			el,
			c,
			up: [s ? 0 : 1, 1],
			ms: 310,
			lift: 0.05,
			spin: tilt(c + 5) * 1.6,
			done: () => api.sfx('card_lay'),
		});
	};
	/** A trump on another suit: it comes in high and fast, lands across the card it beats and pushes it aside. */
	const cutWith = (s, c, from, before) => {
		const hard = suitOf(before.c) === st.trump; // over another trump
		const old = trickEl.querySelector(`[data-s="${before.s}"]`);
		const dir = s % 2 ? 1 : -1;
		const el = slotEl(s, c, lean(s, c) + dir * 9);
		el.classList.add('is-cut');
		const to = spot(el);
		const o = spot(old);
		// a third of the way towards the beaten card
		const x = (o.x - to.x) * 0.3;
		const y = (o.y - to.y) * 0.3;
		el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
		to.x += x;
		to.y += y;
		const ms = hard ? 400 : 360;
		const hit = () => {
			api.sfx(hard ? 'card_over' : 'card_ruff');
			const push = to.w * (hard || before.s === 0 ? 0.16 : 0.11);
			const far = Math.hypot(to.x - from.x, to.y - from.y) || 1;
			old.classList.add('is-beaten');
			old.style.translate = `${(((to.x - from.x) / far) * push).toFixed(1)}px ${(((to.y - from.y) / far) * push * 0.6).toFixed(1)}px`;
			old.style.rotate = `${Number(old.dataset.r) - dir * (hard ? 15 : 11)}deg`;
			if (calm) return;
			table.animate({ translate: ['0 0', `0 ${hard ? 3 : 2}px`, '0 0'] }, { duration: 130 });
			if (!s) return api.touch && api.soundOn && navigator.vibrate && navigator.vibrate(hard ? [14, 26, 20] : 16);
			const who = seatEls[s].querySelector('.hk-who');
			const tag = document.createElement('b');
			tag.className = 'hk-cutter';
			tag.textContent = 'برید!';
			who.appendChild(tag);
			tag.animate({ opacity: [0, 1, 1, 0], transform: ['scale(.7)', 'scale(1)', 'scale(1)', 'scale(1)'] }, { duration: 850 * speed(), fill: 'both' }).onfinish = () => tag.remove();
		};
		air.cutFx(from, to, st.trump, ms * speed(), hard, fast);
		fly({ from, to, el, c, up: [s ? 0 : 1, 1], ms, lift: hard ? 0.24 : 0.18, spin: dir * 16, ease: 'cubic-bezier(.5,0,.9,.6)', done: hit });
		// my trump took the lead from an opponent (remembered until the trick is over)
		if (s === 0 && side(before.s)) st.cut = true;
	};
	const resolve = () => {
		air.settle();
		const w = st.trick[winnerOf(st.trick, st.trump)].s;
		renderHand();
		renderTurn();
		[...trickEl.children].forEach((el) => el.classList.add(Number(el.dataset.s) === w ? 'is-win' : 'is-lost'));
		say(w === 0 ? 'این دست را بردی' : `${nameOf(w)} این دست را برد`, side(w) ? 'bad' : 'good');
		wait(w ? 720 : 560, () => gather(w));
	};
	/** The finished trick becomes one closed packet on the winner's side. */
	const gather = (w) => {
		const t = side(w);
		guard.release();
		if (N === 4 && !st.won[t]) st.keep = (st.keep || [0, 1]).map((x, i) => (i === t ? keepers()[t] : x)); // the first trick decides
		st.won[t]++;
		const pack = renderWon(t);
		const to = spot(pack);
		const cards = [...trickEl.children];
		cards.forEach((el, i) => fly({ from: spot(el), to, el: i === cards.length - 1 ? pack : null, c: Number(el.dataset.c), up: [1, 0], ms: 400, delay: i * 40, lift: 0.02 }));
		trickEl.textContent = '';
		stampEl.className = 'hk-stamp';
		api.sfx('card_gather');
		if (!t) {
			st.stats.tricks++;
			if (!net.room) api.setScore((st.score += 10 * MULT[st.level]));
			if (w === 0 && st.cut) {
				st.stats.ruffs++;
				api.unlock('ruff');
			}
		}
		st.cut = false;
		st.downBy = Math.max(st.downBy, Math.max(...st.won.slice(1)) - st.won[0]);
		st.trick = [];
		st.turn = w;
		renderBar();
		renderTurn();
		if (!t && !read(HINT)) {
			write(HINT, '1');
			later(560, () => !calm && wonEls[0].animate({ rotate: ['0deg', '-7deg', '5deg', '0deg'] }, { duration: 420 }));
		}
		const v = net.V;
		wait(w || v.round !== st.round || v.over ? 420 : 160, advance);
	};
	/** Score, statistics and the end screen of a round; lr = the finished round, `hakem` = slot of the next one. */
	const closeRound = (lr, hakem) => {
		const S = st.stats;
		const old = st.hakem;
		const w = mySide(lr.w);
		st.won = mine(lr.won);
		st.pts[w] += lr.pts;
		if (w === 0) {
			if (!net.room) api.setScore((st.score += Math.round(150 * lr.pts * MULT[st.level])));
			if (old === 0) api.unlock('hakem');
			if (lr.kot) {
				S.kots++;
				api.unlock('kot');
			}
			if (st.downBy >= 3) st.back = true;
			if (lr.kot) S.best = `کُت کردن حریف در دور ${fa(st.round)}`;
			else if (lr.tie && !S.kots) S.best = `بردن دور ${fa(st.round)} وقتی دو حریف شش‌تایی شدند`;
			else if (st.downBy >= 3 && !S.kots) S.best = `بردن دور ${fa(st.round)} با این‌که ${fa(st.downBy)} دست عقب بودی`;
		} else {
			if (lr.kot) S.kotted++;
			if (old === 0) S.lostHakem++;
		}
		S.worst = Math.max(S.worst, Math.max(...st.pts.slice(1)) - st.pts[0]);
		st.next = hakem;
		st.last = { w, kot: lr.kot, tie: lr.tie, pts: lr.pts, won: st.won.slice() };
		const done = st.pts[w] >= st.target;
		st.ph = done ? 'over' : 'between';
		api.sfx(w ? 'hurt' : 'level');
		renderBar();
		renderTurn();
		note.hidden = true;
		say(lr.tie ? `دو نفر شش‌تایی شدند؛ ${w ? nameOf(w) : 'تو'} ${w ? 'برد' : 'بردی'}` : w ? `این دور به ${N === 3 ? nameOf(w) : 'حریف'} رسید` : N === 4 ? 'این دور مال شما شد' : 'این دور مال تو شد', w ? 'bad' : 'good');
		wait(420, () => {
			air.settle();
			if (lr.kot) stamp(`<b>کُت!</b><small>${N === 3 ? 'هفت دست اول' : 'هفت بر صفر'}، ${fa(lr.pts)} امتیاز</small>`, w ? 'is-bad is-kot' : 'is-good is-kot');
			if (done) return wait(lr.kot ? 1500 : lr.tie ? 1300 : 700, finish);
			wait(lr.kot ? 1500 : 250, roundPanel);
		});
	};
	const roundPanel = () => {
		stampEl.className = 'hk-stamp';
		const l = st.last;
		const [a, b] = l.won.slice().sort((x, y) => y - x);
		const who = N === 3 ? (l.w ? `${esc(nameOf(l.w))} این دور را برد` : 'این دور را بردی!') : l.w ? 'حریف این دور را برد' : duo() ? 'این دور را بردی!' : 'این دور را بردید!';
		panel.innerHTML = `<p class="hk-panel__k ${l.w ? 'is-bad' : ''}">پایان دور ${fa(st.round)}</p><p class="hk-panel__t">${who}</p>
			<p class="hk-panel__p">${N === 3 ? (l.tie ? `${[0, 1, 2].filter((s) => s !== l.w).map((s) => esc(nameOf(s))).join(' و ')} شش‌تایی شدند؛ پس نفر سوم برنده است.` : l.kot ? 'هر هفت دست اول مال یک نفر شد (کُت).' : `${fa(a)} دست گرفت؛ نفر بعدی ${fa(b)} دست.`) : `نتیجه: ${fa(l.won[l.w])} بر ${fa(l.won[1 - l.w])}${l.kot ? ' (کُت)' : ''}`}</p>
			<p class="hk-panel__p">امتیاز ${N === 3 ? esc(nameOf(l.w)) : l.w ? 'حریف' : duo() ? 'تو' : 'ما'} در این دور: <b>${fa(l.pts)}</b></p>
			<p class="hk-panel__p">${st.next === 0 ? 'حاکم دور بعد: تو' : `حاکم دور بعد: ${esc(nameOf(st.next))}`}</p>
			<button type="button" class="hk-btn" data-next>دور بعد</button>`;
		panel.hidden = false;
		say(score());
		if (net.room) wait(6000 / speed(), nextRound, true); // the others go on too
		if (!api.touch) panel.querySelector('[data-next]').focus({ preventScroll: true });
	};
	const nextRound = () => {
		if (st.ph !== 'between' || panel.hidden) return;
		stop();
		stage.focus({ preventScroll: true });
		panel.hidden = true;
		const v = net.V;
		if (v.over || v.m !== st.m || v.plays.length > N) {
			st.ph = 'play';
			st.round = -1; // far ahead: take it over as it is
			return advance();
		}
		newRound(v);
	};
	const summary = (won) => {
		const S = st.stats;
		const tip =
			S.over >= 2
				? `${fa(S.over)} بار دست یارت را گرفتی؛ وقتی او برنده است برگ ضعیف بده.`
				: S.lostHakem && !won
					? 'وقتی حاکمی، خالی را حکم کن که از آن بیشتر داری و با آس‌ها شروع کن.'
					: duo() && !won
						? 'موقع برداشتن برگ، حکم و آس و شاه را نگه دار؛ برگ متوسط را رد کن تا شاید بهترش بیاید.'
						: N === 3 && !won
							? 'حواست به نفر سوم باشد: اگر تو و حریفت هر دو شش‌تایی شوید، دور مال اوست.'
							: !S.ruffs
								? 'یک خال کم‌تعداد را زود تمام کن تا بتوانی با حکم ببُری.'
								: won
									? st.level === 'hard'
										? 'حالا بازی تا هفت امتیاز را امتحان کن.'
										: 'آماده‌ای؛ یک سطح سخت‌تر را امتحان کن.'
									: 'آس‌ها را اول دور بازی کن، قبل از این‌که حریف خالش تمام شود.';
		const best = S.best ? ` بهترین لحظه: ${S.best}.` : S.ruffs ? ` ${fa(S.ruffs)} دست حریف را با حکم بُریدی.` : '';
		const pts = N === 3 ? [0, 1, 2].map((s) => `${nameOf(s)} ${fa(st.pts[s])}`).join('، ') + ' امتیاز' : `${duo() ? 'تو' : 'ما'} ${fa(st.pts[0])} امتیاز، حریف ${fa(st.pts[1])}`;
		return `${won ? 'بازی را بردی' : 'بازی را باختی'}: ${pts}. ${N === 4 ? 'تو و یارت در' : 'در'} ${fa(st.round)} دور ${fa(S.tricks)} دست ${N === 4 ? 'گرفتید' : 'گرفتی'}.${best} ${tip}`;
	};
	const finish = () => {
		st.ph = 'over';
		const won = st.pts[0] >= st.target;
		stampEl.className = 'hk-stamp';
		if (net.room) return netFinish(won);
		if (won) {
			api.unlock('first_win');
			if (st.level === 'hard') api.unlock('win_hard');
			if (st.back || st.stats.worst >= 3) api.unlock('comeback');
			const total = Math.min(8000, Math.round(st.score + (WIN_BASE[st.target] || 300) * MULT[st.level]));
			return api.over({ score: total, meta: { mode: st.level, target: st.target, result: 'win', summary: summary(true) } });
		}
		api.sfx('over');
		api.setScore(0);
		ui.result({ title: 'این بار نشد', text: summary(false), tone: 'loss', onPrimary: () => ui.enter({ type: 'ai', level: st.level, options: mode.options }) });
	};

	/** End of an online match: two players → lib/match.js shows the result, a table → here. */
	const netFinish = (won) => {
		if (st.back || st.stats.worst >= 3) won && api.unlock('comeback');
		if (duo()) return net.shown && net.shown();
		ui.tableResult({
			won,
			title: N === 3 ? (won ? 'بردی!' : `${nameOf(st.pts.indexOf(Math.max(...st.pts)))} برد`) : won ? 'بردید!' : 'باختید',
			text: N === 3 ? `${score()} امتیاز` : `${net.names[2] === NAMES[4][2] ? 'تو و یارت' : `تو و ${net.names[2]}`} ${fa(st.pts[0])} امتیاز، حریف‌ها ${fa(st.pts[1])} امتیاز`,
			html: `<button type="button" class="${BTN_PRIMARY}" data-tb="again" data-autofocus>یک بازی دیگر</button>`,
		});
	};
	/** Lobby of the table: chairs around me (`kit` = top, heading, invite from lib/match.js). */
	const lobbyHtml = (v, kit) => {
		const s = v.state;
		const n = v.players.length;
		const three = v.engine === 'hokm3';
		const size = three ? 3 : 4;
		const mid = [1, 0, 3, 2].map((x) => suitIcon(x)).join('');
		const chair = (slot) => { // three: everybody for themselves
			const c = (v.seat + slot) % 3;
			const p = v.players.find((x) => x.seat === c);
			const place = slot === 2 ? 3 : slot;
			if (p) return `<div class="hk-chair hk-chair--${place} is-t${slot}">${playerAvatar(slot ? p : 'me', 44)}<b>${esc(p.nick)}</b><small>${slot ? 'حریف' : 'تو'}</small></div>`;
			return `<button type="button" class="hk-chair hk-chair--${place} is-t${slot} is-free" data-tb="seat" data-c="${c}"><i aria-hidden="true">+</i><b>اینجا می‌نشینم</b><small>حریف: ربات</small></button>`;
		};
		const host = v.players[0];
		return `${kit.top}
			${kit.heading(v.public && n < 2 ? 'منتظر بازیکن…' : 'میز حکم', three ? 'هر کس برای خودش بازی می‌کند. جای خالی را ربات پر می‌کند.' : 'روبه‌رویی‌ها با هم یارند. جای خالی را ربات پر می‌کند.')}
			${three ? `<div class="hk-chairs" data-n="3">${[1, 2, 0].map(chair).join('')}<span class="hk-chairs__mid" aria-hidden="true">${mid}</span></div>` : chairsHtml(v, mid)}
			<p class="mxm-err" data-mx-err role="alert"></p>
			${n < 2 ? kit.invite : '' /* alone: calling somebody comes first */}
			${v.host ? `<div class="mxm-opts"><div class="flex items-center justify-between gap-3 flex-wrap"><span class="text-sm font-bold text-slate-300">بازی تا چند امتیاز؟</span><div class="flex gap-1.5" role="group" aria-label="بازی تا چند امتیاز؟">${TARGETS.map(([t, l]) => `<button type="button" class="hk-target" data-tb="target" data-t="${t}" aria-pressed="${s.target === t}">${l}</button>`).join('')}</div></div></div>` : `<p class="mxm-sub">بازی تا ${fa(s.target)} امتیاز</p>`}
			${
				s.go
					? '<p class="mxm-sub" role="status">میز پر شد؛ بازی همین حالا شروع می‌شود…</p>'
					: v.host
						? `<button type="button" class="mxm-go" data-tb="start"${n < 2 ? ' disabled' : ''}>${n < 2 ? 'منتظر نفر دوم…' : n < size ? `شروع با ${fa(n)} نفر و ${size - n > 1 ? fa(size - n) : 'یک'} ربات` : 'شروع بازی'}</button>`
						: `<p class="mxm-sub" role="status">هر وقت ${esc(host.nick)} شروع را بزند، بازی شروع می‌شود.</p>`
			}
			${three ? '' : mixHtml(v)}
			${n < 2 ? '' : kit.invite}
			${n < 2 ? '<button type="button" class="mxm-small" data-tb="bots">تا بیایند با ربات‌ها بازی می‌کنم</button>' : ''}
			<button type="button" class="mxm-small" data-mx="cancel">از این میز می‌روم</button>`;
	};
	L.on(ui.root, 'click', (e) => {
		const b = e.target.closest('[data-tb]');
		if (!b || !ui.room) return;
		api.sfx('click');
		const a = b.dataset.tb;
		if (a === 'bots') return ui.meanwhile({ type: 'ai', level: 'medium', options: { v: variant === 'three' ? 'three' : 'four' } });
		b.disabled = a === 'start' || a === 'again';
		ui.room.move(chairMove(b.dataset) || (a === 'target' ? { a: 'opts', target: Number(b.dataset.t) } : { a })).then((res) => {
			b.disabled = false;
			const err = ui.root.querySelector('[data-mx-err]');
			if (err && res && !res.ok && res.message) err.textContent = res.message;
		}, () => (b.disabled = false));
	});
	/** Online: the last seconds of my turn are said aloud before the bot decides for me. */
	const clock = setInterval(() => {
		if (!net || !net.room || !st || !net.V || !net.V.dl || net.V.over || ui.layerOpen) return;
		const mineNow = myTurn() || burning() || (st.ph === 'trump' && !st.hakem && !panel.hidden) || (st.held && st.held.stage === 1);
		const left = Math.ceil(net.V.dl - (Date.now() / 1000 + (net.off || 0)));
		if (!mineNow || left > 10 || left <= 0) return;
		api.sfx('type'); // a soft tick, only for me
		if (net.warned === net.V.dl) return;
		net.warned = net.V.dl;
		say('وقتت دارد تمام می‌شود', 'turn');
	}, 1000);

	/* ---------- input ---------- */
	const live = () => api.running && !ui.layerOpen && !!st && !!net;
	const refuse = (c) => {
		const el = handEls.get(c);
		if (el && el.animate && !calm) el.animate({ translate: ['0px', '-5px', '5px', '-3px', '0px'] }, { duration: 240 });
		api.sfx('wrong');
		if (st.trick.length) say(`باید ${SUITS[suitOf(st.trick[0].c)].name} بازی کنی`, 'bad');
	};
	/** My card goes on the table at once; the server only confirms it. */
	const tryPlay = (c) => {
		if (burning()) return togglePick(c);
		for (let i = 0; i < 6 && early(); i++) skip();
		if (!myTurn()) return;
		if (!legalOf(st.hand, st.trick).includes(c)) return refuse(c);
		if (navigator.vibrate && api.touch) navigator.vibrate(8);
		note.hidden = true;
		const my = net;
		lay(0, c);
		net.send({ a: 'play', c });
		if (net === my && !step) advance();
	};
	const select = (c) => {
		if (c !== armed) armed = -1;
		if (c === sel) return;
		sel = c;
		for (const [k, el] of handEls) el.classList.toggle('is-sel', k === sel);
	};
	/** Card under a pointer; near a border the playable neighbour wins (strips are narrow on phones). */
	const cardAt = (x, y) => {
		const box = hand.getBoundingClientRect();
		const n = geo.at.length;
		if (!n) return -1;
		// the point as the leaning card sees it: from its left side and from its top
		const inside = (k, px) => {
			const [dx, dy] = [px - box.left - k.x, y - box.top - geo.base - geo.ch - k.y];
			return [dx * k.cos + dy * k.sin + geo.cw / 2, geo.ch - dx * k.sin + dy * k.cos];
		};
		const lifted = armed >= 0 && geo.at.find((k) => k.c === armed);
		if (lifted) {
			const [ix, iy] = inside(lifted, x);
			if (iy < 0 && ix > -8 && ix < geo.cw + 8) return armed; // the part that stands out of the row
		}
		const at = (px) => {
			let i = n - 1;
			while (i > 0 && inside(geo.at[i], px)[0] < 0) i--;
			return geo.at[i].c;
		};
		if (inside(geo.at[0], x)[0] < -14 || inside(geo.at[n - 1], x)[0] > geo.cw + 14) return -1;
		const c = at(x);
		const ok = legalOf(st.hand, st.trick);
		if (ok.includes(c)) return c;
		return [at(x - 9), at(x + 9)].find((k) => ok.includes(k)) ?? c;
	};
	/** A finger is wider than these strips, or the row has moved this very moment: the first tap lifts, the second one plays. */
	const unsure = (c) => !burning() && legalOf(st.hand, st.trick).includes(c) && (geo.strip.get(c) < 21 || downAt - geo.moved < 350);
	let downAt = 0;
	let finger = null;
	const inHand = (e) => {
		const r = hand.getBoundingClientRect();
		return e.clientY > r.top - 46 && e.clientY < r.bottom + 30;
	};
	const grab = (el, e) => {
		finger = e.pointerId;
		try {
			el.setPointerCapture(e.pointerId);
		} catch (err) {
			/* synthetic pointer */
		}
	};
	L.on(hand, 'pointerdown', (e) => {
		if (!live() || !canTouch() || (e.button && e.pointerType === 'mouse')) return;
		grab(hand, e);
		downAt = performance.now();
		select(cardAt(e.clientX, e.clientY));
	});
	L.on(hand, 'pointermove', (e) => {
		if (!live() || !canTouch()) return;
		if (finger === e.pointerId) select(inHand(e) ? cardAt(e.clientX, e.clientY) : -1);
		else if (finger === null && e.pointerType === 'mouse') select(cardAt(e.clientX, e.clientY));
	});
	L.on(hand, 'pointerup', (e) => {
		if (finger !== e.pointerId) return;
		finger = null;
		if (!live() || !inHand(e)) return select(-1);
		const c = cardAt(e.clientX, e.clientY);
		if (e.pointerType !== 'mouse') {
			if (c >= 0 && c !== armed && unsure(c)) {
				select(c);
				armed = c;
				return say('دوباره روی همین برگ بزن تا بازی شود', 'turn');
			}
			select(-1);
		}
		if (c >= 0) tryPlay(c);
	});
	L.on(hand, 'pointercancel', () => {
		finger = null;
		select(-1);
	});
	L.on(hand, 'pointerleave', () => finger === null && armed < 0 && select(-1));
	// screen readers / keyboards activate the button itself (no pointer involved)
	L.on(hand, 'click', (e) => {
		const b = e.target.closest('[data-c]');
		if (b && e.detail === 0 && live()) tryPlay(Number(b.dataset.c));
	});
	/* the card in front of me: tap = into my hand, or drag it to my hand or to the burnt pile */
	let drag = null;
	const answer = (keep) => {
		if (!st.held) return;
		if (st.held.stage === 1) choose(keep ? 'keep' : 'pass');
		else if (st.held.stage === 2 && keep === st.held.keep) confirm();
	};
	const letGo = (e) => {
		if (!drag || drag.id !== e.pointerId) return;
		const { dx, dy } = drag;
		drag = null;
		finger = null;
		heldEl.classList.remove('is-drag');
		if (!live() || !st.held) return;
		const b = burntEl.getBoundingClientRect();
		const near = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) < Math.max(60, b.height * 0.9);
		const before = st.held;
		if (e.type === 'pointerup') {
			if (Math.hypot(dx, dy) < 8) answer(before.stage === 1 || before.keep);
			else if (near) answer(false);
			else if (e.clientY > hand.getBoundingClientRect().top - 24) answer(true);
		}
		if (st.held === before) heldEl.style.translate = '';
	};
	L.on(heldEl, 'pointerdown', (e) => {
		if (!live() || !st.held || st.held.stage === 'wait' || (e.button && e.pointerType === 'mouse')) return;
		air.settle();
		if (step) hold();
		grab(heldEl, e);
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
		heldEl.classList.add('is-drag');
	});
	L.on(heldEl, 'pointermove', (e) => {
		if (!drag || drag.id !== e.pointerId) return;
		drag.dx = e.clientX - drag.x;
		drag.dy = e.clientY - drag.y;
		heldEl.style.translate = `${drag.dx}px ${drag.dy}px`;
	});
	for (const ev of ['pointerup', 'pointercancel'])
		L.on(heldEl, ev, (e) => {
			letGo(e);
			arm();
		});
	L.on(wrap, 'click', (e) => {
		if (e.target.closest('[data-fast]')) {
			fast = !fast;
			$('fast').setAttribute('aria-pressed', fast);
			api.sfx('click');
			return write(FAST, fast ? '1' : '0');
		}
		const answered = live() && e.target.closest('[data-say]');
		if (answered) {
			req.hidden = true;
			msg.hidden = false;
			api.sfx('click');
			return net.send({ a: answered.dataset.say }, true);
		}
		if (!live() || !table.contains(e.target)) return;
		const t = e.target.closest('[data-trump]');
		if (t) return callTrump(Number(t.dataset.trump));
		const d = e.target.closest('[data-draw]');
		if (d) return d.dataset.draw === 'ok' ? confirm() : choose(d.dataset.draw);
		if (e.target.closest('[data-burnt]')) return answer(false);
		if (e.target.closest('[data-held]')) return;
		if (e.target.closest('[data-burn]')) return burning() && picks.size === need(0) && burn([...picks], true);
		if (e.target.closest('[data-keep]')) return askKeep();
		const pile = e.target.closest('[data-won]');
		if (pile && !Number(pile.dataset.won)) return !keeper(0) && performance.now() - (net.t || 0) > 250 && nextPile();
		if (pile) return reach(Number(pile.dataset.won));
		if (e.target.closest('[data-self]')) return net.send({ a: 'back' });
		if (e.target.closest('[data-next]')) return nextRound();
		if (panel.hidden && !(st.held && st.held.stage === 2)) skip();
	});
	L.on(window, 'keydown', (e) => {
		if (!live() || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea, dialog')) return;
		const arrow = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
		const press = e.key === 'Enter' || e.key === ' ';
		if (!arrow && !press) return;
		const open = !panel.hidden ? panel : !ask.hidden && !burning() ? ask : null;
		if (open) {
			const bs = [...open.querySelectorAll('button')];
			const i = bs.indexOf(document.activeElement);
			if (arrow) {
				e.preventDefault();
				bs[(i + (open === ask ? arrow : -arrow) + bs.length) % bs.length].focus({ preventScroll: true }); // the panel runs right to left
			} else if (i < 0 && !(document.activeElement && document.activeElement.closest('button, a'))) {
				e.preventDefault();
				bs[0].focus({ preventScroll: true });
			} else if (e.repeat) e.preventDefault();
			return;
		}
		// a button outside the hand (sound, quicker…) keeps its own Enter / Space
		const b = document.activeElement && document.activeElement.closest('button, a');
		if (press && b && !(hand.contains(b) || ask.contains(b))) return;
		e.preventDefault();
		if (burning() && press && !e.repeat && b && b.matches('[data-burn]')) return b.click();
		if (!canTouch()) return press && !e.repeat && skip();
		const order = [...hand.children].map((el) => Number(el.dataset.c));
		const ok = order.filter((c) => burning() || legalOf(st.hand, st.trick).includes(c));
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
	const ro = 'ResizeObserver' in window ? new ResizeObserver(() => st && renderHand()) : null;
	if (ro) ro.observe(hand);

	dress();
	renderAll();

	const inst = {
		noAutoPause: true,
		/** test hooks (read-only use) */
		get _s() {
			return st;
		},
		get _net() {
			return net;
		},
		get _piles() {
			return piles;
		},
		_lay: () => renderWon(),
		_look: () => lookAround(),
		get _idle() {
			return !step && !air.busy;
		},
		serialize() {
			if (!st || !mode || mode.type === 'online' || !net.game || net.game.over || st.ph === 'cut') return null;
			return { game: net.game, score: st.score, stats: st.stats, back: st.back };
		},
		restore(d) {
			if (!d || !mode) return;
			let g = d.game;
			if (!g && Array.isArray(d.pts) && Array.isArray(d.hands)) {
				// a four-hand game from before the new table: points and hakem stay, the round is dealt again
				if (d.phase === 'over' || !(d.hakem >= 0)) return;
				g = dealRound({ n: 4, m: 1, target: d.target || 3, pts: d.pts, round: Math.max(0, d.round - (d.phase === 'between' ? 0 : 1)), cut: [], hakem: d.hakem, lr: null, winner: null, over: false });
			}
			if (g && g.n === 2 && g.rv !== 2 && !g.over) {
				// saved while the other one drew first: this round is dealt again
				g.round--;
				dealRound(g);
			}
			if (g && g.n === 4 && !g.kp) g.kp = { by: g.hakem & 1 ? [(g.hakem + 1) % 4, (g.hakem + 2) % 4] : [(g.hakem + 2) % 4, (g.hakem + 1) % 4], mv: [0, 0], ask: [null, null] };
			if (g && g.n === 3 && !g.over && g.ph === 'play') settleRound(g); // saved with more tricks than the rule now allows
			if (g) botStart(g, d);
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
			air.drop();
			clearInterval(clock);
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
