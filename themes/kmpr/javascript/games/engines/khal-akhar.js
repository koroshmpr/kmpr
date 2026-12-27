/**
 * خال آخر — the dealer (a lovebird, «ارزن») turns a card after every guess: colour, lower / higher, inside / outside, suit.
 * Four right in a row = one point. Rules: khal-akhar/rules.js · pictures: art.js · tune: sound.js · the server is the
 * dealer online: inc/games-khal-akhar.php.
 *
 * Ways (lib/match.js): alone, 2–4 on this device, or a table of 2–4 online. One card = `play()` with its steps
 * pull → turn → tell → settle; a tap or Space makes the rest of it quick. Online the card is already sliding out of the
 * box while my guess is on its way, and it only turns when the server has said what it is.
 */
import { CATALOG } from '../catalog.js';
import { BTN_PRIMARY, createMatchUI, playerAvatar } from '../lib/match.js';
import { reactions } from '../lib/reactions.js';
import { esc, fa, h, listeners } from '../lib/util.js';
import { AIM, CHOICES, EQUAL, fresh, guess, newMatch, rankOf, shuffled, stop, verdict } from './khal-akhar/rules.js';
import { ASK, BACK, ICON, SPRITE, STAND, SUIT_FA, WALL, SOLO_PIC, cardFa, face, rankFa, suit } from './khal-akhar/art.js';
import { CHIRP, EQ, FULL, HOLD, RIGHT, tune } from './khal-akhar/sound.js';

export const achievements = CATALOG['khal-akhar'].achievements;

/** Milliseconds of one card, by stage; the server counts with the sums (KMPR_CHD_SHOW). */
const T = { light: 260, draw: 420, hold: [120, 220, 380, 640], flip: [300, 340, 420, 760], tell: 380, settle: 230, bad: 620, full: 1700, pass: 420 };
const RANKED = { aim: AIM.time, val: 3 }; // the only solo match whose score goes on the board
const ROBOT = ['نخودی', 'کشمش', 'پسته', 'فندق'];
const WORDS = [['قرمز', 'مشکی'], ['کمتر', 'بیشتر'], ['داخل', 'بیرون'], SUIT_FA];
const PLACE = ['رنگ', 'کمتر یا بیشتر', 'داخل یا بیرون', 'خال'];
const KEYS = ['size', 'bots', 'aim', 'pts', 'min']; // settings of an online table
const SUITS_GOT = 'kmpr_ch_suits'; // suits said right in the last stage so far, e.g. «013»
const NAMES = 'kmpr_ch_names'; // last names on this device
const SETUP = 'kmpr_ch_set'; // last choice per way to play
const get = (k, d) => {
	try {
		return JSON.parse(localStorage.getItem(k)) ?? d;
	} catch (e) {
		return d;
	}
};
const put = (k, v) => {
	try {
		localStorage.setItem(k, JSON.stringify(v));
	} catch (e) {
		/* private mode */
	}
};
const BACK_ICON = '<svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('ch-root');
	const L = listeners();
	const calm = api.reducedMotion;
	let mode = null;
	let net = null; // online: { me, people, V: the server's state, off, … }
	let S = null; // the match as far as it was shown (rules.js)
	let phase = 'idle'; // idle · ask (somebody has to guess) · play (a card is on its way) · over
	let cur = null; // the card on its way: { g, ev, landed }
	let remain = 0; // ms left in a time match on this device
	let names = [];
	let paused = false;
	let direct = null; // a set-up that needs no question (restart, resume, waiting for others)
	let k = 1; // speed of the running card: smaller = quicker

	/* ---------- clock: every step and movement stops while paused, in a hidden tab or under a sheet ---------- */
	const tasks = new Set();
	const anims = new Set();
	const held = () => paused || document.hidden || ui.layerOpen || !sheetEl.hidden;
	const arm = (t) => {
		t.at = performance.now();
		t.id = setTimeout(() => {
			tasks.delete(t);
			t.fn();
		}, t.ms);
	};
	const later = (fn, ms) => {
		const t = { fn, ms: ms * k, id: 0, at: 0 };
		tasks.add(t);
		if (!held()) arm(t);
	};
	const stopTask = (t) => {
		clearTimeout(t.id);
		t.id = 0;
		t.ms = Math.max(0, t.ms - (performance.now() - t.at));
	};
	const sync = () => {
		const off = held();
		tasks.forEach((t) => (off && t.id ? stopTask(t) : !off && !t.id && arm(t)));
		anims.forEach((a) => (off ? a.pause() : a.playState === 'paused' && a.play()));
		wrap.classList.toggle('is-held', off);
	};
	const clearTasks = () => {
		tasks.forEach((t) => clearTimeout(t.id));
		tasks.clear();
		anims.forEach((a) => a.cancel());
		anims.clear();
		cur = null;
		k = 1;
	};
	/** A tap while a card is on its way: the rest of it goes quickly. */
	const hurry = () => {
		if (phase !== 'play' || k < 0.5) return;
		k = 0.34;
		tasks.forEach((t) => {
			if (t.id) stopTask(t);
			t.ms *= 0.34;
			if (!held()) arm(t);
		});
		anims.forEach((a) => (a.playbackRate = 3));
	};
	const anim = (el, frames, ms, opt = {}) => {
		const a = el.animate(frames, { duration: Math.max(1, calm ? Math.min(ms, 120) : ms * k), easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'both', ...opt });
		anims.add(a);
		a.onfinish = a.oncancel = () => anims.delete(a);
		if (held()) a.pause();
		return a;
	};

	/* ---------- stage ---------- */
	const here = (t) => (api.touch ? t : t.replace('گوشی را می‌گیرد', 'جلو می‌آید').replace('گوشی', 'دستگاه'));
	const ui = createMatchUI(stage, api, {
		solo: { title: 'تکی', desc: 'فقط تو و ارزن. در سه دقیقه رکورد بزن، یا بی‌عجله بازی کن.', go: 'تنها بازی می‌کنم', color: '#8a4b22', pic: SOLO_PIC, wait: 'تا بیایند تنها بازی می‌کنم' },
		local: true,
		localOwn: true,
		localTitle: 'دورهمی روی همین گوشی',
		online: true,
		ownBar: true,
		table: {
			look: { local: [here('دورهمی روی همین گوشی'), here('دو تا چهار نفر؛ هر کس نوبتش شد گوشی را می‌گیرد.'), 'بازیکن‌ها را می‌نویسم'], online: ['آنلاین با آدم واقعی', 'دو تا چهار نفر سر یک میز، هر کس با گوشی خودش.', 'ساختن یا پیدا کردن میز'] },
			ways: {
				title: 'سر کدام میز؟',
				quick: ['همین حالا یک میز پیدا کن', 'سر میزی می‌نشینی که منتظر بازیکن است. اگر نباشد، میز تازه‌ای باز می‌شود.', 'میز پیدا کن'],
				invite: ['با دوستانم', 'میز می‌سازی، لینکش را می‌فرستی و هر وقت دو نفر یا بیشتر شدید شروع می‌کنی.', 'میز بساز'],
			},
			room: { engine: 'khal-akhar', path: '/khal-akhar', lobby: (v, kit) => lobbyHtml(v, kit), pace: ({ state: s, seat }) => (s.ph === 'lobby' ? 1500 : s.over ? 2500 : s.turn === seat ? 2500 : 900) },
		},
		onReact: (re, now, seat) => rx.on(re, now, seat),
		summary: () => (S ? S.seats.map((x) => `${name(x)} ${fa(S.pts[x])}`).join(' · ') : ''),
		onStart: (m) => {
			mode = m;
			const set = direct;
			direct = null;
			clearTasks();
			if (m.type === 'online') return netStart();
			net = null;
			if (set) return begin(set);
			S = null;
			idle();
			setup(m.type);
		},
		onRoomState: (v) => onView(v),
		onLobby: () => {
			reset();
			seenLobby = true;
		},
		onMenu: () => {
			seenLobby = false;
			reset();
		},
	});
	const reset = () => {
		clearTasks();
		mode = net = S = null;
		sheet('');
		idle();
	};

	const wrap = h(`<div class="ch" data-n="1">
		${SPRITE}
		<div class="ch-top" data-top></div>
		<div class="ch-zone">
			${WALL}
			<div class="ch-sign" data-sign hidden></div>
			<div class="ch-mat"></div>
			<div class="ch-aside" data-aside></div>
			<div class="ch-stand" data-stand>${STAND}</div>
			<div class="ch-big" data-big hidden><div class="ch-big__in" data-in>${BACK}<div data-face></div></div><span class="ch-mark" data-mark></span></div>
			<p class="ch-say" data-say role="status"></p>
			<div class="ch-rx" data-rxbox></div>
			<button type="button" class="ch-self" data-self hidden>ارزن به جایت حدس می‌زند. <b>خودم بازی می‌کنم</b></button>
		</div>
		<ol class="ch-spots">${PLACE.map((t, i) => `<li class="ch-spot"><span class="ch-spot__c"><i>${ASK[i]}</i></span><small>${t}</small></li>`).join('')}</ol>
		<div class="ch-ask"><p class="ch-q" data-q></p><div class="ch-btns" data-btns role="group" aria-label="حدس تو"></div></div>
	</div>`);
	ui.board.appendChild(wrap);
	const sheetEl = h('<div class="mx-layer ch-sheet" data-sheet hidden></div>');
	ui.root.appendChild(sheetEl);
	const q = (s) => wrap.querySelector(s);
	const [topEl, standEl, bigEl, inEl, faceEl, markEl, sayEl, asideEl, signEl, qEl, btnsEl, selfEl] = ['top', 'stand', 'big', 'in', 'face', 'mark', 'say', 'aside', 'sign', 'q', 'btns', 'self'].map((x) => q(`[data-${x}]`));
	const spots = [...wrap.querySelectorAll('.ch-spot')];
	const rx = reactions({ api, stage, side: (own, seat) => topEl.querySelector(`[data-seat="${own ? net?.me : seat}"] [data-av]`), room: () => (net ? ui.room : null) });
	q('[data-rxbox]').append(rx.button, rx.tray);
	const watch = new MutationObserver(sync);
	watch.observe(ui.root.querySelector('[data-layer]'), { attributes: true, attributeFilter: ['hidden'] });
	watch.observe(sheetEl, { attributes: true, attributeFilter: ['hidden'] });
	const bird = (state) => (standEl.dataset.bird = state);
	const say = (text, tone = '') => {
		sayEl.textContent = text;
		sayEl.dataset.tone = tone;
	};

	/* ---------- who plays ---------- */
	const person = (seat) => net && net.people.find((p) => p.seat === seat);
	const name = (seat) => (net ? (seat === net.me ? 'تو' : person(seat)?.nick || ROBOT[seat]) : mode && mode.type === 'local' ? names[seat] : 'تو');
	/** The one whose turn it is guesses on this device. */
	const mine = () => !!S && !S.over && (net ? S.turn === net.me && !person(net.me)?.auto : true);
	const robot = (seat, px) => playerAvatar({ player: 'ch-bot-' + seat, avatar: { style: 'bot', hue: [20, 140, 48, 280][seat] } }, px);
	const avatar = (seat) =>
		net ? (seat === net.me ? playerAvatar('me') : (person(seat) ? playerAvatar(person(seat)) : robot(seat)))
			: mode && mode.type === 'local' ? playerAvatar({ player: 'ch-seat-' + seat + names[seat] }) : playerAvatar('me');
	const drawTop = () => {
		const seats = S ? S.seats.slice() : [0];
		if (net) while (seats[0] !== net.me && seats.includes(net.me)) seats.push(seats.shift()); // I am always the first
		else seats.sort((a, b) => a - b);
		wrap.dataset.n = seats.length;
		topEl.innerHTML = seats.map((x) => `<div class="ch-who" data-seat="${x}"><span class="ch-who__av" data-av>${avatar(x)}</span><span class="ch-who__t"><b>${esc(name(x))}</b><small data-hit></small></span><strong data-pts aria-label="امتیاز"></strong><i class="ch-who__clock"></i></div>`).join('');
		topEl.dataset.who = net ? net.people.map((p) => p.seat + p.player).join() : '';
		scores();
	};
	const scores = () => {
		if (!S) return;
		topEl.querySelectorAll('[data-seat]').forEach((el) => {
			const x = Number(el.dataset.seat);
			const p = person(x);
			const gone = !!p && x !== net.me && (p.left || !p.online);
			el.classList.toggle('is-on', S.turn === x && !S.over);
			el.classList.toggle('is-away', gone);
			el.querySelector('[data-pts]').textContent = fa(S.pts[x]);
			el.querySelector('[data-hit]').textContent = gone ? 'رفته' : `${fa(S.hit[x])} درست`;
		});
	};

	/* ---------- places, buttons, question ---------- */
	const spotCard = (i, c, g, ok) => {
		const el = spots[i];
		el.querySelector('.ch-spot__c').innerHTML = c === null ? `<i>${ASK[i]}</i>` : `<span class="ch-card">${face(c)}</span>`;
		el.querySelector('small').textContent = c === null ? PLACE[i] : g === null ? cardFa(c) : WORDS[i][g];
		el.classList.toggle('is-ok', c !== null && ok);
		el.classList.toggle('is-no', c !== null && !ok);
		if (c === null) el.removeAttribute('aria-label');
		else el.setAttribute('aria-label', `${PLACE[i]}: ${cardFa(c)}`);
	};
	const nowSpot = (i) => spots.forEach((el, x) => el.classList.toggle('is-now', x === i));
	const aside = (list) => (asideEl.innerHTML = list.map((c) => `<span class="ch-card">${face(c)}</span>`).join(''));
	const emptySpots = () => {
		spots.forEach((_, i) => spotCard(i, null));
		aside([]);
	};
	const question = () => {
		const [a, b] = S.hand;
		if (S.st === 0) return 'کارت اول چه رنگی است؟';
		if (S.st === 1) return `کارت بعدی از ${rankFa(a)} کمتر است یا بیشتر؟`;
		if (S.st === 3) return 'خال کارت آخر چیست؟';
		const [lo, hi] = rankOf(a) < rankOf(b) ? [a, b] : [b, a];
		return `بین ${rankFa(lo)} و ${rankFa(hi)} می‌افتد یا بیرون؟`;
	};
	const drawButtons = (st) => {
		if (btnsEl.dataset.st === String(st)) return;
		btnsEl.dataset.st = st;
		const pic = st === 3 ? [0, 1, 2, 3].map(suit) : [[ICON.red, ICON.black], [ICON.low, ICON.high], [ICON.inside, ICON.outside]][st];
		btnsEl.innerHTML = WORDS[st].map((w, i) => `<button type="button" class="ch-btn" data-g="${i}">${pic[i]}<b>${w}</b></button>`).join('');
	};
	/** g = the guess that was made (−1 none); on = it can be pressed. */
	const buttons = (on, g = -1) => {
		btnsEl.classList.toggle('is-on', on);
		btnsEl.querySelectorAll('button').forEach((b) => {
			b.setAttribute('aria-disabled', String(!on));
			b.classList.toggle('is-said', Number(b.dataset.g) === g);
		});
		btnsEl.classList.toggle('is-out', g >= 0);
	};

	/** Waits for the guess of the one whose turn it is. */
	const ask = () => {
		phase = 'ask';
		k = 1;
		const me = mine();
		scores();
		nowSpot(S.st);
		drawButtons(S.st);
		buttons(me);
		qEl.textContent = me || !net ? question() : `${name(S.turn)} حدس می‌زند…`;
		bird('wait');
		if (!sayEl.dataset.tone) say('');
		const many = S.seats.length > 1;
		ui.status(me ? (net ? 'نوبت توست' : many ? `نوبت ${name(S.turn)}` : S.st ? `${fa(S.st)} از ${fa(4)} درست` : 'چهار حدس درست، یک امتیاز') : `نوبت ${name(S.turn)}`, me ? 'turn' : '');
		api.save();
	};

	/* ---------- one card ---------- */
	const press = (g) => {
		if (phase !== 'ask' || !mine() || held() || !api.running) return;
		if (g > (S.st === 3 ? 3 : 1)) return;
		api.sfx('click');
		if (net) {
			play(g, null, 60);
			net.send({ a: 'guess', g, n: S.n });
		} else {
			const c = S.deck.at(-1);
			play(g, [S.turn, S.st, g, c, verdict(S.st, g, S.hand, c), 0], 60);
			api.save();
		}
	};
	const play = (g, ev, wait) => {
		phase = 'play';
		cur = { g, ev, landed: false };
		nowSpot(S.st);
		drawButtons(S.st);
		buttons(false, g);
		say('');
		later(pull, wait);
	};
	const box = (el) => el.getBoundingClientRect();
	/** Transform that puts the big card where `el` is. */
	const onto = (el, turn = 0) => {
		const a = box(bigEl);
		const b = box(el);
		return `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px) rotate(${turn}deg) scale(${b.width / a.width})`;
	};
	const pull = () => {
		faceEl.innerHTML = '';
		markEl.className = 'ch-mark';
		markEl.innerHTML = '';
		bigEl.hidden = false;
		bigEl.className = 'ch-big';
		bird('pull');
		api.sfx('card_deal');
		anim(inEl, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(0)' }], 1);
		anim(bigEl, [{ transform: onto(standEl.querySelector('.cb-out')), opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: `${onto(standEl.querySelector('.cb-out'), -7)} translateY(-34%)`, offset: 0.4 }, { transform: 'none', opacity: 1 }], T.draw);
		later(() => {
			cur.landed = true;
			if (cur.ev) turn();
			else anim(bigEl, [{ transform: 'none' }, { transform: 'translateY(-1.500%)' }, { transform: 'none' }], 1100, { iterations: Infinity });
		}, T.draw);
	};
	/** The held breath, then the card: every stage makes you wait a little longer; the last one shows a corner first. */
	const turn = () => {
		const [, st, , c] = cur.ev;
		const [hold, flip] = [T.hold[st], T.flip[st]];
		anims.forEach((a) => a.effect.getTiming().iterations === Infinity && a.cancel());
		faceEl.innerHTML = face(c);
		if (k === 1) api.sfx(HOLD[st]);
		bird('hold');
		const all = hold + flip;
		const at = hold / all;
		const peek = [
			[{ transform: 'rotateY(0)' }, { transform: 'rotateY(0) scale(1.03)', offset: at }, { transform: 'rotateY(180deg)' }],
			[{ transform: 'rotateY(0)' }, { transform: 'rotateY(16deg) scale(1.04)', offset: at }, { transform: 'rotateY(180deg)' }],
			[{ transform: 'rotateY(0)' }, { transform: 'rotateY(26deg) scale(1.05)', offset: at * 0.6 }, { transform: 'rotateY(12deg) scale(1.06)', offset: at }, { transform: 'rotateY(180deg)' }],
			[{ transform: 'rotateY(0)' }, { transform: 'rotateY(30deg) scale(1.06)', offset: at * 0.5 }, { transform: 'rotateY(14deg) scale(1.08)', offset: at }, { transform: 'rotateY(66deg) scale(1.1)', offset: at + (1 - at) * 0.5 }, { transform: 'rotateY(180deg)' }],
		][st];
		anim(inEl, peek, all, { easing: 'ease-in-out' });
		later(() => api.sfx('card_turn'), hold + flip * 0.45);
		later(tell, all);
	};
	const tell = () => {
		const [who, st, g, c, r, by] = cur.ev;
		apply(cur.ev);
		bigEl.classList.add(r === EQUAL ? 'is-eq' : r ? 'is-ok' : 'is-no');
		markEl.className = `ch-mark is-shown is-${r === EQUAL ? 'eq' : r ? 'ok' : 'no'}`;
		markEl.innerHTML = r === EQUAL ? ICON.eq : r ? ICON.ok : ICON.no;
		if (g !== cur.g) buttons(false, g);
		if (r === EQUAL) {
			api.sfx(EQ);
			say('مساوی شد؛ یکی دیگر', 'eq');
			bird('hold');
		} else if (r) {
			api.sfx(RIGHT[st]);
			bird('glad');
			mark(who, st, g);
		} else {
			api.sfx('wrong');
			bird('sad');
			anim(bigEl, [{ transform: 'none' }, { transform: 'translateX(-5%)' }, { transform: 'translateX(5%)' }, { transform: 'translateX(-3%)' }, { transform: 'none' }], 320);
		}
		if (by === 1) say(who === net?.me ? 'وقتت تمام شد؛ ارزن حدس زد' : 'ارزن به جایش حدس زد', 'eq');
		topEl.querySelector(`[data-seat="${who}"] [data-hit]`).textContent = `${fa(S.hit[who])} درست`;
		later(() => settle(r, st, g, c), T.tell);
	};
	/** The match moves on by this card. */
	const apply = (ev) => {
		if (net) {
			const V = net.V;
			S.deck = [ev[3]];
			const last = V.over && S.n + 1 === V.n;
			if (S.aim === AIM.free) S.stop = last;
			guess(S, ev[2], { late: last, pack: () => [], by: ev[5] });
		} else guess(S, cur.g, { late: remain <= 0 });
	};
	const settle = (r, st, g, c) => {
		const to = r === EQUAL ? asideEl : spots[st].querySelector('.ch-spot__c');
		anim(bigEl, [{ transform: 'none' }, { transform: onto(to) }], T.settle);
		anim(markEl, [{ opacity: 1 }, { opacity: 0 }], T.settle * 0.6);
		later(() => {
			bigEl.hidden = true;
			anims.forEach((a) => a.cancel());
			api.sfx('card_lay');
			if (r === EQUAL) {
				asideCards = [...asideCards, c];
				aside(asideCards);
				return next();
			}
			spotCard(st, c, g, !!r);
			if (r && st < 3) return next();
			turnEnds(!!r, cur.ev[0]);
		}, T.settle);
	};
	let asideCards = [];
	const turnEnds = (full, who) => {
		nowSpot(-1);
		rowOf(full, who);
		if (full) {
			const el = topEl.querySelector(`[data-seat="${who}"]`);
			api.sfx(FULL);
			bird('fly');
			say(`${who === net?.me || !net ? 'چهار از چهار!' : `${name(who)}: چهار از چهار!`}`, 'win');
			wrap.classList.add('is-full');
			spots.forEach((s, i) => anim(s.firstElementChild, [{ transform: 'none' }, { transform: 'translateY(-14%) scale(1.06)' }, { transform: 'none' }], 380, { delay: i * 90 * k, fill: 'none' }));
			petals();
			later(() => {
				el.querySelector('[data-pts]').textContent = fa(S.pts[who]);
				anim(el.querySelector('[data-pts]'), [{ transform: 'scale(1)' }, { transform: 'scale(1.700)' }, { transform: 'scale(1)' }], 420, { fill: 'none' });
			}, 420);
		}
		later(
			() => {
				wrap.classList.remove('is-full');
				api.sfx('card_gather');
				[...spots.map((s) => s.querySelector('.ch-card')), ...asideEl.children].filter(Boolean).forEach((el, i) => anim(el, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(35%) rotate(-6deg)', opacity: 0 }], 200, { delay: i * 25 * k }));
				later(() => {
					anims.forEach((a) => a.cancel());
					emptySpots();
					asideCards = [];
					say('');
					if (S.over) return over();
					const mixed = net ? net.V.sh === S.n && S.n : S.sh === S.n;
					if (mixed) return mix(pass);
					pass();
				}, 260);
			},
			full ? T.full : T.bad
		);
	};
	/** The pack is short: all cards go back and are shuffled. */
	const mix = (then) => {
		bird('mix');
		say('همه کارت‌ها دوباره بُر می‌خورند', 'eq');
		api.sfx('card_shuffle');
		later(() => (say(''), then()), 1000);
	};
	const pass = () => {
		scores();
		const last = S.turn === S.seats[0] && (net ? net.V.stop || (S.aim === AIM.time && now() >= net.V.until) : S.stop || (S.aim === AIM.time && remain <= 0));
		if (S.seats.length < 2 && !last) return next();
		const me = net && S.turn === net.me;
		say(last ? 'دور آخر!' : me ? 'نوبت توست' : `نوبت ${name(S.turn)}`, 'turn');
		ui.status(me ? 'نوبت توست' : `نوبت ${name(S.turn)}`, me ? 'turn' : '');
		if (me) api.sfx(CHIRP);
		later(() => (say(''), next()), T.pass);
	};
	const next = () => {
		cur = null;
		phase = 'ask';
		if (net) netNext();
		else ask();
	};
	const petals = () => {
		if (calm) return;
		const z = q('.ch-zone');
		const box = h(`<div class="ch-petals" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<i style="--x:${(i * 41) % 100}%;--d:${(i % 7) * 70}ms;--r:${(i * 67) % 360}deg;--c:${['#ffd440', '#f08a4b', '#e0485a', '#86c543', '#fff3d6'][i % 5]}"></i>`).join('')}</div>`);
		z.appendChild(box);
		setTimeout(() => box.remove(), 2200);
	};

	/* ---------- achievements ---------- */
	let row = 0; // my full turns one after another
	const mark = (who, st, g) => {
		if (net && who !== net.me) return;
		if (st === 2 && g === 0) {
			const [a, b] = S.hand;
			if (Math.abs(rankOf(a) - rankOf(b)) <= 3) api.unlock('needle'); // at most two ranks between
		}
		if (st !== 3) return;
		api.unlock('four');
		const got = [...new Set(String(get(SUITS_GOT, '')) + g)].filter((x) => '0123'.includes(x)).sort().join('');
		put(SUITS_GOT, got);
		if (got.length === 4) api.unlock('suits');
	};
	const rowOf = (full, who) => {
		if (net && who !== net.me) return;
		if (!net && S.seats.length > 1) return;
		row = full ? row + 1 : 0;
		if (row === 2) api.unlock('twice');
	};

	/* ---------- the sign: how long the match goes ---------- */
	const now = () => Date.now() / 1000 + (net?.off || 0);
	const clockText = (s) => `${fa(Math.floor(s / 60))}:${fa(s % 60).padStart(2, '۰')}`;
	const drawSign = () => {
		const s = S && !S.over ? S : null;
		signEl.hidden = !s;
		if (!s) return;
		let html;
		let hot = false;
		const lastRound = net ? net.V.stop : s.stop;
		if (s.aim === AIM.pts) html = `<span>تا ${fa(s.val)} امتیاز</span>`;
		else if (s.aim === AIM.time) {
			const left = Math.max(0, Math.ceil(net ? net.V.until - now() : remain / 1000));
			hot = left <= 20;
			html = left ? `<b dir="ltr">${clockText(left)}</b>` : `<span>${s.seats.length > 1 ? 'دور آخر' : 'نوبت آخر'}</span>`;
		} else if (lastRound) html = `<span>${s.seats.length > 1 ? 'دور آخر' : 'نوبت آخر'}</span>`;
		else if ((!net || ui.room?.view?.host) && s.tn[s.seats[0]]) html = '<button type="button" data-end>پایان بازی</button>';
		else html = '<span>آزاد</span>';
		signEl.classList.toggle('is-hot', hot);
		if (signEl.dataset.h !== html) signEl.innerHTML = signEl.dataset.h = html;
	};
	const endOpen = () => {
		if (net) return void net.send({ a: 'end' });
		if (phase === 'play' && fresh(S)) S.stop = true; // the first card of the round is already on its way
		else if (!stop(S)) return;
		drawSign();
		if (S.over) return over();
		if (S.seats.length > 1) say('این دور که تمام شود، نتیجه را می‌بینید', 'turn');
	};
	let tickAt = performance.now();
	const clock = setInterval(() => {
		const t = performance.now();
		const go = ui.root.querySelector('[data-ch-go]');
		if (go) go.textContent = fa(Math.max(1, Math.ceil(go.dataset.chGo - Date.now() / 1000)));
		if (S && !net && S.aim === AIM.time && !held() && api.running && (phase === 'ask' || phase === 'play')) {
			const was = remain;
			remain = Math.max(0, remain - Math.min(1000, t - tickAt));
			if (was > 10000 && remain <= 10000) api.sfx([['square', 520, 520, 0.05, 0.05, 0]]);
		}
		tickAt = t;
		drawSign();
		// time for a guess at an online table
		const V = net && net.V;
		const run = !!(V && S && phase === 'ask' && V.dl && !S.over && S.n === V.n);
		const left = run ? V.dl - now() : 99;
		topEl.querySelectorAll('.ch-who__clock').forEach((el) => (el.style.transform = `scaleX(${run && Number(el.parentNode.dataset.seat) === S.turn ? Math.max(0, Math.min(1, left / 18)) : 0})`));
		if (run && mine() && left <= 7 && left > 0 && !held()) ui.status(`${fa(Math.ceil(left))} ثانیه وقت داری`, 'turn');
	}, 200);

	/* ---------- a match on this device ---------- */
	const begin = (set) => {
		sheet('');
		clearTasks();
		const n = mode.type === 'local' ? set.players : 1;
		names = (set.names || []).slice(0, n);
		mode.options = { set };
		api.setMode({ type: mode.type, options: { set } });
		const seats = [0, 1, 2, 3].slice(0, n);
		const first = Math.floor(Math.random() * n);
		S = newMatch({ seats: [...seats.slice(first), ...seats.slice(0, first)], aim: set.aim, val: set.val, deck: shuffled() });
		remain = set.aim === AIM.time ? set.val * 60000 : 0;
		row = 0;
		open();
		api.sfx('card_shuffle');
		bird('mix');
		phase = 'play';
		say(n > 1 ? `${name(S.turn)} شروع می‌کند` : 'ارزن بُر می‌زند…', 'turn');
		later(() => (say(''), next()), 900);
	};
	/** An empty table for S. */
	const open = () => {
		bigEl.hidden = true;
		wrap.classList.remove('is-full');
		asideCards = S.side.slice();
		spots.forEach((_, i) => (i < S.hand.length ? spotCard(i, S.hand[i], null, true) : spotCard(i, null)));
		aside(asideCards);
		drawButtons(S.st);
		buttons(false);
		nowSpot(-1);
		drawTop();
		drawSign();
		say('');
		qEl.textContent = '';
	};
	const idle = () => {
		phase = 'idle';
		bigEl.hidden = true;
		selfEl.hidden = true;
		rx.show(false);
		emptySpots();
		asideCards = [];
		nowSpot(-1);
		drawButtons(0);
		buttons(false);
		drawTop();
		drawSign();
		say('');
		qEl.textContent = '';
		bird('wait');
		ui.status('');
	};
	const isRanked = (s) => s.seats.length === 1 && s.aim === RANKED.aim && s.val === RANKED.val;
	const table = (online = false) => {
		const list = S.seats.slice().sort((a, b) => S.pts[b] - S.pts[a] || S.hit[b] - S.hit[a] || a - b);
		return `<ol class="ch-places">${list.map((x) => `<li class="${S.win.includes(x) ? 'is-first' : ''}${online && x === net.me ? ' is-me' : ''}">${avatar(x)}<b>${esc(name(x))}</b><span>${fa(S.pts[x])} امتیاز</span><small>${fa(S.hit[x])} حدس درست</small></li>`).join('')}</ol>`;
	};
	const winText = () => {
		const names_ = S.win.map(name);
		const second = S.seats.filter((x) => !S.win.includes(x)).map((x) => S.pts[x]);
		if (S.win.length > 1) return 'امتیاز و حدس‌های درستشان برابر شد.';
		return second.length && Math.max(...second) === S.pts[S.win[0]] ? `امتیازها برابر بود؛ ${names_[0]} حدس‌های درست بیشتری داشت.`.replace('تو حدس‌های درست بیشتری داشت', 'تو حدس‌های درست بیشتری داشتی') : '';
	};
	const over = (quiet = false) => {
		phase = 'over';
		k = 1;
		buttons(false);
		nowSpot(-1);
		drawSign();
		scores();
		qEl.textContent = '';
		rx.show(false);
		selfEl.hidden = true;
		if (net) return netOver(quiet);
		bird('glad');
		if (S.seats.length > 1) {
			const w = S.win.map(name);
			ui.status('');
			api.sfx('level');
			return later(() => ui.result({ title: w.length > 1 ? `${w.slice(0, -1).join('، ')} و ${w.at(-1)} با هم بردند` : `${w[0]} برد!`, text: winText(), html: table(), tone: 'win', onPrimary: () => begin({ ...mode.options.set, names }) }), 350);
		}
		const [p, r, t] = [S.pts[0], S.hit[0], S.tn[0]];
		if (isRanked(S)) {
			const score = p * 100 + r * 10;
			if (score >= 800) api.unlock('gold');
			api.setScore(score);
			return later(() => api.over({ score, meta: { mode: 'solo', result: 'win', summary: `${fa(p)} نوبت کامل و ${fa(r)} حدس درست در سه دقیقه` } }), 350);
		}
		api.sfx('level');
		later(() => ui.result({ title: `${fa(p)} امتیاز`, text: `${fa(r)} حدس درست در ${fa(t)} نوبت.`, tone: 'accent', onPrimary: () => begin(mode.options.set) }), 350);
	};

	/* ---------- the sheet before a match on this device ---------- */
	const sheet = (html) => {
		sheetEl.hidden = !html;
		sheetEl.innerHTML = html ? `<div class="w-full max-w-md my-auto">${html}</div>` : '';
		sheetEl.scrollTop = 0;
	};
	const seg = (key, label, list, value, off = () => false) =>
		`<div class="ch-set"><span>${label}</span><div role="group" aria-label="${label}">${list.map(([v, l]) => `<button type="button" data-${key}="${v}" aria-pressed="${v === value}"${off(v) ? ' disabled' : ''}>${l}</button>`).join('')}</div></div>`;
	const num = (list) => list.map((v) => [v, fa(v)]);
	/** The three aims and the values of the chosen one; `at(key)` = name of the data attribute. */
	const aimHtml = (o, at = (x) => x) =>
		seg(at('aim'), 'تا کی؟', [[0, 'امتیازی'], [1, 'زمانی'], [2, 'آزاد']], o.aim) + (o.aim === AIM.pts ? seg(at('pts'), 'چند امتیاز؟', num(CHOICES.pts), o.pts) : o.aim === AIM.time ? seg(at('min'), 'چند دقیقه؟', num(CHOICES.min), o.min) : '');
	const AIM_TEXT = (o, solo) => (o.aim === AIM.pts ? (solo ? 'ببین با چند نوبت می‌رسی.' : 'هر که زودتر برسد؛ دورِ آخر هم کامل بازی می‌شود.') : o.aim === AIM.time ? (solo ? (o.min === RANKED.val ? 'همین سه دقیقه رکوردت را می‌سازد و به جدول می‌رود.' : 'برای تمرین؛ به جدول نمی‌رود.') : 'وقت که تمام شود، دور آخر کامل بازی می‌شود.') : 'هر وقت خواستی خودت تمامش می‌کنی.');
	let form = null;
	const setup = (type) => {
		const last = get(SETUP, {})[type] || {};
		const pick = (v, list, d) => (list.includes(v) ? v : d);
		form = { type, players: pick(last.players, [2, 3, 4], 2), aim: pick(last.aim, [0, 1, 2], type === 'solo' ? AIM.time : AIM.pts), pts: pick(last.pts, CHOICES.pts, 2), min: pick(last.min, CHOICES.min, type === 'solo' ? 3 : 5), names: [0, 1, 2, 3].map((i) => String((get(NAMES, []) || [])[i] || '').slice(0, 14)) };
		drawSetup();
	};
	const drawSetup = () => {
		const f = form;
		const solo = f.type === 'solo';
		const at = document.activeElement && sheetEl.contains(document.activeElement) ? [...document.activeElement.attributes].find((a) => a.name.startsWith('data-')) : null;
		sheet(`<div class="mxm ch-form" style="--c:${solo ? '#8a4b22' : '#a8480f'}">
			<div class="mxm-top"><button type="button" class="mxm-back" data-back>${BACK_ICON}<span>برگشت</span></button></div>
			<div class="mxm-head"><h2 class="mxm-title" tabindex="-1">${solo ? 'تنها با ارزن' : 'کی‌ها بازی می‌کنند؟'}</h2></div>
			${solo ? '' : `${seg('players', 'چند نفر؟', num([2, 3, 4]), f.players)}<div class="ch-names">${f.names.slice(0, f.players).map((n, i) => `<input data-name="${i}" maxlength="14" value="${esc(n)}" placeholder="بازیکن ${fa(i + 1)}" aria-label="اسم بازیکن ${fa(i + 1)}" class="game-nick__input mxm-input" autocomplete="off">`).join('')}</div>`}
			${aimHtml(f)}
			<p class="mxm-sub" aria-live="polite">${AIM_TEXT(f, solo)}</p>
			<button type="button" class="mxm-go" data-begin>شروع بازی</button></div>`);
		const el = (at && sheetEl.querySelector(`[${at.name}="${at.value}"]`)) || (api.touch ? null : sheetEl.querySelector('[data-begin]'));
		if (el) el.focus({ preventScroll: true });
	};
	L.on(sheetEl, 'click', (e) => {
		const b = e.target.closest('button');
		if (!b) return;
		api.sfx('click');
		sheetEl.querySelectorAll('[data-name]').forEach((x) => (form.names[x.dataset.name] = x.value.trim().slice(0, 14)));
		const key = ['players', 'aim', 'pts', 'min'].find((x) => b.dataset[x] !== undefined);
		if (key) {
			form[key] = Number(b.dataset[key]);
			return drawSetup();
		}
		if (b.dataset.back !== undefined) return ui.menu();
		if (b.dataset.begin === undefined) return;
		const { type, players, aim, pts, min } = form;
		put(SETUP, { ...get(SETUP, {}), [type]: { players, aim, pts, min } });
		if (type === 'local') put(NAMES, form.names);
		begin({ players, aim, val: aim === AIM.pts ? pts : aim === AIM.time ? min : 0, names: form.names.slice(0, players).map((n, i) => n || `بازیکن ${fa(i + 1)}`) });
	});
	L.on(sheetEl, 'keydown', (e) => e.key === 'Enter' && e.target.matches('input') && (e.preventDefault(), sheetEl.querySelector('[data-begin]').click()));

	/* ---------- online: the cards of the server, one after another ---------- */
	let seenLobby = false; // the match began while this page was looking: show it from the first card
	/** One call after the other: Room.move() drops a call while another one is on its way (two quick taps in the lobby). */
	let line = Promise.resolve();
	const inLine = (move) => {
		const { room } = ui;
		return (line = line.then(() => (ui.room === room && room ? room.move(move) : { ok: false })).catch(() => ({ ok: false, message: 'اینترنت قطع شد؛ دوباره بزن.' })));
	};
	const netStart = () => {
		S = null;
		row = 0;
		const my = (net = { me: ui.room.view.seat, people: [], V: null, gone: new Set(), bad: 0, off: 0 });
		net.send = (m) =>
			inLine(m).then((res) => {
				if (net !== my || res.ok) return;
				if (m.a === 'guess') netSnap(); // refused or lost: show the table as the server has it
				if (res.message && res.code !== 'stale') ui.status(res.message, 'loss');
			});
		api.setScore(0);
	};
	const onView = (view) => {
		if (!net || !view.state || view.state.ph !== 'play') return;
		net.me = view.seat;
		net.people = view.players;
		net.V = view.state;
		if (view.now) net.off = view.now - Date.now() / 1000;
		view.players.forEach((p) => {
			const away = p.left || !p.online;
			if (p.seat === net.me || away === net.gone.has(p.seat)) return;
			net.gone[away ? 'add' : 'delete'](p.seat);
			if (S && !net.V.over) api.toast(`<span>${away ? `${esc(p.nick)} رفت؛ ارزن به جایش حدس می‌زند.` : `${esc(p.nick)} برگشت.`}</span>`);
		});
		selfEl.hidden = !person(net.me)?.auto || net.V.over;
		if (!S || S.m !== net.V.m) return netOpen();
		if (topEl.dataset.who !== net.people.map((p) => p.seat + p.player).join()) drawTop(); // a late friend took a robot's chair
		else if (phase === 'ask') scores();
		drawSign();
		netNext();
	};
	const netOpen = () => {
		clearTasks();
		const v = net.V;
		if (!seenLobby || v.n > 12) return netSnap(true);
		S = newMatch({ seats: v.seats, aim: v.aim, val: v.val, deck: [], m: v.m });
		open();
		rx.show(true);
		phase = 'play';
		bird('mix');
		api.sfx('card_shuffle');
		say(S.turn === net.me ? 'تو شروع می‌کنی' : `${name(S.turn)} شروع می‌کند`, 'turn');
		later(() => (say(''), next()), 1000);
	};
	/** The table exactly as the server has it, without a film. */
	const netSnap = (first = false) => {
		clearTasks();
		const v = net.V;
		S = { ...newMatch({ seats: v.seats, aim: v.aim, val: v.val, deck: [], m: v.m }), turn: v.turn, st: v.st, hand: v.hand.slice(), side: v.side.slice(), pts: v.pts.slice(), hit: v.hit.slice(), tn: v.tn.slice(), stop: v.stop, over: v.over, win: v.win.slice(), n: v.n, sh: v.sh };
		phase = 'ask';
		open();
		// the words under the cards of this turn, from the story
		v.log.slice(-v.hand.length - v.side.length || v.log.length).filter((e) => e[4] === 1 && e[0] === v.turn).forEach((e) => v.hand[e[1]] === e[3] && spotCard(e[1], e[3], e[2], true));
		rx.show(!v.over);
		if (v.over) return over(first);
		ask();
	};
	/** The next card this page has not shown yet; '' = up to date, null = too far behind. */
	const netPeek = () => {
		const { n, log } = net.V;
		const d = n - S.n;
		return d <= 0 ? '' : d > 16 || d > log.length ? null : log[log.length - d];
	};
	const netNext = () => {
		if (!net || !S || !net.V || phase === 'over' || S.m !== net.V.m) return;
		const e = netPeek();
		if (phase === 'play') {
			if (e && cur && !cur.ev) {
				cur.ev = e; // the answer to my own guess
				if (cur.landed) turn();
			}
			return;
		}
		if (e === null) return netSnap();
		const V = net.V;
		if (e) {
			if (e[0] !== S.turn || e[1] !== S.st) return netSnap();
			k = V.n - S.n > 9 ? 0.5 : 1;
			ui.status(e[0] === net.me ? 'نوبت توست' : `نوبت ${name(e[0])}`, e[0] === net.me ? 'turn' : '');
			qEl.textContent = e[0] === net.me ? question() : `${name(e[0])} می‌گوید «${WORDS[e[1]][e[2]]}»`;
			return play(e[2], e, e[0] === net.me ? 60 : e[5] === 2 ? 480 : T.light);
		}
		if (S.n > V.n) return;
		if (V.over && !S.over) {
			Object.assign(S, { over: true, win: V.win.slice() });
			return over();
		}
		if (V.turn !== S.turn || V.st !== S.st || V.pts.join() !== S.pts.join() || V.hit.join() !== S.hit.join() || V.hand.join() !== S.hand.join()) {
			net.bad++;
			return netSnap();
		}
		ask();
	};
	const netOver = (quiet) => {
		const won = S.win.includes(net.me);
		const w = S.win.map(name);
		const title = won ? (w.length > 1 ? 'با هم بردید!' : 'بردی!') : w.length > 1 ? `${w.slice(0, -1).join('، ')} و ${w.at(-1)} بردند` : `${w[0]} برد`;
		bird(won ? 'glad' : 'sad');
		ui.status(title, won ? 'win' : '');
		if (won && !quiet) petals();
		later(() => ui.tableResult({ won, seen: quiet, title, text: winText() || (won ? 'ارزن هم برایت بال زد.' : 'یک بازی دیگر؛ شاید کارت‌ها با تو باشند.'), html: `<div class="col-span-2">${table(true)}</div><button type="button" class="${BTN_PRIMARY}" data-tb="again" data-autofocus>یک بازی دیگر</button>` }), quiet ? 60 : 900);
	};

	/** Lobby of the table (`kit` = top, heading, invite from lib/match.js). */
	const lobbyHtml = (v, kit) => {
		const { opts } = v.state;
		v.at ||= Date.now() / 1000; // the same answer may be drawn again later
		const end = v.state.go && v.state.go - v.now + v.at; // on the clock of this device
		const n = v.players.length;
		const bots = opts.bots ? Math.max(0, opts.size - n) : 0;
		const chairs = v.players.map((p) => `<div class="ch-chair">${playerAvatar(p.seat === v.seat ? 'me' : p, 44)}<b>${esc(p.nick)}</b><small>${p.seat === v.seat ? 'تو' : 'آمد'}</small></div>`).concat([0, 1, 2, 3].filter((x) => !v.players.some((p) => p.seat === x)).slice(0, Math.max(0, opts.size - n)).map((x) => (opts.bots ? `<div class="ch-chair is-free">${robot(x, 44)}<b>${ROBOT[x]}</b><small>ربات</small></div>` : '<div class="ch-chair is-free"><i>؟</i><b>خالی</b><small>هنوز نیامده</small></div>')));
		const host = v.players[0];
		const count = [`${fa(n)} نفر`, bots ? `${fa(bots)} ربات` : ''].filter(Boolean).join(' و ');
		const start = v.host ? `<button type="button" class="mxm-go" data-tb="start"${n < 2 ? ' disabled' : ''}>${n < 2 ? 'منتظر نفر دوم…' : `شروع با ${count}`}</button>` : n < 2 ? '' : `<p class="mxm-sub">هر وقت ${esc(host.nick)} شروع را بزند، بازی شروع می‌شود.</p>`;
		const tb = (key) => `tb="${key}" data-t`;
		const aimLine = opts.aim === AIM.pts ? `تا ${fa(opts.pts)} امتیاز` : opts.aim === AIM.time ? `${fa(opts.min)} دقیقه` : `آزاد، تا وقتی ${esc(host.nick)} تمامش کند`;
		return `${kit.top}
			${kit.heading(n < 2 ? (v.public ? 'منتظر بازیکن…' : 'منتظر دوستانت…') : 'میز خال آخر', n < 2 ? (v.public ? 'همین‌جا بمان؛ هر کس دنبال میز بگردد، اینجا می‌نشیند.' : 'لینک را بفرست و همین‌جا بمان. از دو نفر می‌شود شروع کرد.') : '')}
			<div class="ch-chairs" data-n="${opts.size}">${chairs.join('')}</div>
			${end ? `<p class="ch-go" role="status">بازی تا <b data-ch-go="${end}">${fa(Math.max(1, Math.ceil(end - Date.now() / 1000)))}</b> ثانیه دیگر خودش شروع می‌شود${n < opts.size ? '؛ شاید یکی دیگر هم برسد' : ''}.</p>` : ''}
			<p class="mxm-err" data-mx-err role="alert"></p>
			${n < 2 && !v.public ? kit.invite : start}
			${v.host ? `<div class="ch-sets">${seg(tb('size'), 'چند نفره؟', num([2, 3, 4]), opts.size, (x) => x < n)}${seg(tb('bots'), 'جای خالی', [[0, 'خالی بماند'], [1, 'ربات بنشیند']], opts.bots)}${aimHtml(opts, tb)}</div>` : `<p class="mxm-sub">${aimLine}</p>`}
			${n < 2 && !v.public ? start : kit.invite}
			${n < 2 ? '<button type="button" class="mxm-small" data-tb="alone">تا بیایند تنها بازی می‌کنم</button>' : ''}
			<button type="button" class="mxm-small" data-mx="cancel">از این میز می‌روم</button>`;
	};
	L.on(ui.root, 'click', (e) => {
		const b = e.target.closest('[data-tb], [data-self]');
		if (!b || !ui.room) return;
		api.sfx('click');
		const a = b.dataset.tb || 'back';
		if (a === 'alone') {
			direct = { aim: AIM.free, val: 0 };
			return ui.meanwhile({ type: 'solo' });
		}
		const once = a === 'start' || a === 'again';
		if (once) b.disabled = true;
		const set = KEYS.includes(a);
		const old = set ? [...b.parentNode.children].map((x) => [x, x.getAttribute('aria-pressed')]) : [];
		old.forEach(([x]) => x.setAttribute('aria-pressed', String(x === b))); // chosen at once, the server confirms
		inLine(set ? { a: 'opts', [a]: Number(b.dataset.t) } : { a }).then((res) => {
			if (once) b.disabled = false;
			if (res.ok) return;
			old.forEach(([x, was]) => x.setAttribute('aria-pressed', was));
			const err = ui.root.querySelector('[data-mx-err]');
			if (err && res.message) err.textContent = res.message;
		});
	});

	/* ---------- input ---------- */
	L.on(wrap, 'click', (e) => {
		if (e.target.closest('.ch-rx, [data-self]')) return;
		if (e.target.closest('[data-end]')) return (api.sfx('click'), endOpen());
		const b = e.target.closest('[data-g]');
		if (b && phase === 'ask') return press(Number(b.dataset.g));
		if (!held()) hurry();
	});
	L.on(window, 'keydown', (e) => {
		if (!S || held() || !api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		const el = e.target.closest ? e.target : document.body;
		if (el.closest('input, textarea, dialog, .ch-rx')) return;
		if (e.key === ' ') {
			if (el.closest('button, a, summary') && !el.closest('[data-g]')) return;
			if (phase !== 'play') return el.closest('[data-g]') ? null : e.preventDefault();
			e.preventDefault();
			return e.repeat ? null : hurry();
		}
		let g = e.key.length === 1 ? Math.max('1234'.indexOf(e.key), '۱۲۳۴'.indexOf(e.key)) : -1;
		if (S.st < 3 && e.key === 'ArrowRight') g = 0; // the right-hand button is the first one
		if (S.st < 3 && e.key === 'ArrowLeft') g = 1;
		if (S.st === 1 && e.key === 'ArrowDown') g = 0;
		if (S.st === 1 && e.key === 'ArrowUp') g = 1;
		if (g < 0) return;
		e.preventDefault();
		if (!e.repeat) press(g);
	});
	L.on(document, 'visibilitychange', sync);
	const quiet = tune(api, () => held() || !api.running || !S || S.over || !!(cur && cur.landed) || phase === 'idle');

	idle();

	const inst = {
		noAutoPause: true,
		/** test/debug hook (read-only use) */
		get _s() {
			return S;
		},
		get _net() {
			return net;
		},
		get _phase() {
			return phase;
		},
		serialize() {
			if (!S || !mode || net || S.over) return null;
			const { log, ...s } = S;
			return { s, remain, g: cur && phase === 'play' ? cur.g : -1 };
		},
		restore(d) {
			const s = d && d.s;
			const cards = (a, max) => Array.isArray(a) && a.length <= max && a.every((c) => Number.isInteger(c) && c >= 0 && c < 52);
			if (!mode || net || !S || !s || !cards(s.deck, 52) || !cards(s.hand, 3) || !cards(s.side, 9) || !Array.isArray(s.seats) || s.seats.length !== S.seats.length || !s.seats.includes(s.turn) || s.deck.length < 5) return;
			clearTasks();
			const four = (a) => [0, 1, 2, 3].map((i) => Math.min(9999, Math.max(0, Math.floor(Number(a && a[i]) || 0))));
			S = { ...S, seats: s.seats, turn: s.turn, st: s.hand.length, hand: s.hand, side: s.side, deck: s.deck, pts: four(s.pts), hit: four(s.hit), tn: four(s.tn), stop: !!s.stop, n: Number(s.n) || 0, sh: Number(s.sh) || 0 };
			remain = Math.min(S.val * 60000, Math.max(0, Number(d.remain) || 0));
			if (d.g >= 0 && d.g < (S.st === 3 ? 4 : 2)) guess(S, d.g, { late: remain <= 0 }); // the guess was made before the page went: it counts
			open();
			if (S.over) return over();
			phase = 'ask';
			ask();
		},
		start(opts = {}) {
			paused = false; // the shell pauses the engine on game over and never resumes it before a new run
			clearTasks();
			sheet('');
			const m = opts.mode;
			const set = m && m.options && m.options.set;
			direct = set && [0, 1, 2].includes(set.aim) && (m.type !== 'local' || [2, 3, 4].includes(set.players)) ? set : null;
			ui.start(opts);
		},
		pause() {
			paused = true;
			sync();
		},
		resume() {
			paused = false;
			sync();
		},
		destroy() {
			clearTasks();
			clearInterval(clock);
			quiet();
			rx.destroy();
			watch.disconnect();
			L.off();
			ui.destroy();
			stage.classList.remove('ch-root');
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
		},
	};
	inst._r = { onView, ui, newMatch, guess, verdict };
	stage.kmprDebug = inst; // QC hook (tools/game-qc/new-games)
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
