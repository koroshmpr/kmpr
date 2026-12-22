/**
 * «قهوه‌چی» — Korosh's coffee bar. Customers order drinks; build the cup from ingredients and serve before
 * their patience runs out. Order of ingredients doesn't matter, the set must match exactly.
 * 3 lost customers = closing time. Faster serve = bigger tip; 8 serves = next day (new drinks, less patience).
 * DOM + inline SVG. The three seats are persistent nodes: never rebuild them while a finger may be down.
 * Every delay (leaving, day banner, closing) runs on the tick clock, so pause / destroy leave nothing behind.
 */
import { CATALOG } from '../catalog.js';
import { fa, faDec, esc, listeners, pick, clamp } from '../lib/util.js';

export const achievements = CATALOG.qahvechi.achievements;

const MAX_SCORE = 150000; // cap in kmpr_game_engines()
const PER_DAY = 8;
const CUP_MAX = 5;
const LIVES = 3;

const svg = (body, box = '0 0 24 24') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
const ING = {
	shot: { label: 'اسپرسو', day: 0, icon: svg('<ellipse cx="12" cy="12" rx="7" ry="9.5" transform="rotate(35 12 12)" fill="#9a5b2e"/><path d="M17 5c-1 5-9 6-10 14" fill="none" stroke="#4a2611" stroke-width="2.2" stroke-linecap="round"/>') },
	milk: { label: 'شیر', day: 0, icon: svg('<path d="M9 2h6v3l3 5v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V10l3-5z" fill="#e8eef7"/><path d="M6 12h12v6H6z" fill="#60a5fa"/><path d="M9 2h6v2.4H9z" fill="#94a3b8"/>') },
	foam: { label: 'فوم', day: 1, icon: svg('<path d="M6 19a4.5 4.5 0 0 1-.6-9A5 5 0 0 1 13 6.3a4.5 4.5 0 0 1 6.2 5A4 4 0 0 1 18 19z" fill="#fff"/><circle cx="9" cy="14" r="1.7" fill="#d5deea"/><circle cx="14.5" cy="12" r="2.2" fill="#d5deea"/>') },
	choc: { label: 'شکلات', day: 1, icon: svg('<rect x="4" y="3" width="16" height="18" rx="2.5" fill="#7b4126"/><path d="M6.5 5.5h4.5v5.5H6.5zM13 5.5h4.5v5.5H13zM6.5 13h4.5v5.5H6.5zM13 13h4.5v5.5H13z" fill="#a4603c"/>') },
	ice: { label: 'یخ', day: 2, icon: svg('<path d="m12 2 9 5v10l-9 5-9-5V7z" fill="#7dd3fc"/><path d="m12 2 9 5-9 5-9-5z" fill="#e0f5ff"/><path d="M12 12v10l9-5V7z" fill="#38bdf8"/>') },
	cin: { label: 'دارچین', day: 2, icon: svg('<g transform="rotate(-40 12 12)"><rect x="1.5" y="7" width="21" height="5" rx="2.5" fill="#d9772b"/><rect x="1.5" y="12.5" width="21" height="5" rx="2.5" fill="#b45a1b"/><path d="M5 9.5h14M5 15h14" stroke="#7a3a0e" stroke-width="1.3" stroke-linecap="round"/></g>') },
};
const KEYS = Object.keys(ING);
const SEAT_KEYS = { KeyQ: 0, KeyW: 1, KeyE: 2 };
const RECIPES = [
	{ name: 'اسپرسو', items: ['shot'], lvl: 0 },
	{ name: 'دوپیو', items: ['shot', 'shot'], lvl: 0 },
	{ name: 'لاته', items: ['shot', 'milk'], lvl: 0 },
	{ name: 'کاپوچینو', items: ['shot', 'milk', 'foam'], lvl: 1 },
	{ name: 'موکا', items: ['shot', 'choc', 'milk'], lvl: 1 },
	{ name: 'آیس لاته', items: ['shot', 'milk', 'ice'], lvl: 2 },
	{ name: 'کاپوچینو دارچینی', items: ['shot', 'milk', 'foam', 'cin'], lvl: 2 },
	{ name: 'آیس موکا', items: ['shot', 'choc', 'milk', 'ice'], lvl: 3 },
	{ name: 'ویژه کوروش', items: ['shot', 'shot', 'milk', 'foam', 'choc'], lvl: 4 },
];
const keyOf = (a) => [...a].sort().join();
const BY_KEY = new Map(RECIPES.map((r) => [keyOf(r.items), r]));
const THANKS = ['چسبید!', 'دمت گرم!', 'به‌به!', 'عالی بود!'];

const I = {
	heart: svg('<path d="M12 21 3.5 12.5a5.5 5.5 0 0 1 8.5-7 5.5 5.5 0 0 1 8.5 7z" fill="currentColor"/>'),
	coin: svg('<circle cx="12" cy="12" r="9.5" fill="#f59e0b"/><circle cx="12" cy="12" r="6" fill="none" stroke="#fde68a" stroke-width="2"/>'),
	lock: svg('<path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="5" y="11" width="14" height="9" rx="2.5" fill="currentColor"/>'),
	trash: svg('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10.5 11v5.5M13.5 11v5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
	togo: svg('<path d="M4 8h16l-2 16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" fill="#f8fafc"/><path d="m4.8 13 1 7h12.4l1-7z" fill="#f59e0b"/><path d="M3 5h18v3.5H3zM5.5 2.5h13V5h-13z" fill="#334155"/>', '0 0 24 27'),
};

/* ---- customers: flat busts from a few parts ---- */
const HAIR = {
	short: (h) => ['', `<path d="M35 50c-3-22 9-33 26-32 17 0 27 11 24 32-3-9-7-13-11-15-9 3-21 3-29 0-5 3-8 7-10 15z" fill="${h}"/>`],
	long: (h) => [`<path d="M33 48c-2-24 10-32 27-32s29 8 27 32c-1 14 5 24 2 36H31c-3-12 3-22 2-36z" fill="${h}"/>`, `<path d="M36 50c1-15 10-19 18-23 7 8 20 9 30 23 1-19-8-31-24-31S35 31 36 50z" fill="${h}"/>`],
	bun: (h) => [`<circle cx="60" cy="13" r="10" fill="${h}"/>`, `<path d="M35 50c-2-21 9-31 25-31s27 10 25 31c-4-10-12-16-25-16s-21 6-25 16z" fill="${h}"/>`],
	curly: (h) => [`<g fill="${h}"><circle cx="38" cy="38" r="12"/><circle cx="82" cy="38" r="12"/><circle cx="37" cy="54" r="9"/><circle cx="83" cy="54" r="9"/></g>`, `<g fill="${h}"><circle cx="46" cy="27" r="12"/><circle cx="61" cy="22" r="13"/><circle cx="76" cy="28" r="12"/></g>`],
	scarf: (h, t) => [`<path d="M29 52c-1-26 12-37 31-37s32 11 31 37c0 14 5 26-1 38H30c-6-12-1-24-1-38z" fill="${t}"/>`, `<path d="M36 47c1-14 9-22 24-22s23 8 24 22c-9-3-14-8-17-14-6 8-18 13-31 14z" fill="${h}"/><path d="M31 56c-1-26 10-37 29-37s30 11 29 37c-2 15-12 26-29 29-17-3-27-14-29-29zm6-4c0 16 10 27 23 27s23-11 23-27c0-18-9-28-23-28S37 34 37 52z" fill="${t}" fill-rule="evenodd"/>`],
	grandpa: (h) => ['', `<path d="M35 53c-4-12-1-20 5-23-1 8-2 14-5 23zM85 53c4-12 1-20-5-23 1 8 2 14 5 23z" fill="${h}"/><path d="M46 61c4-5 10-5 14-2 4-3 10-3 14 2-5 4-11 4-14 1-3 3-9 3-14-1z" fill="${h}"/>`],
	cap: (h, t) => [`<path d="M36 44h48v14H36z" fill="${h}"/>`, `<path d="M34 36c0-15 10-22 26-22s26 7 26 22z" fill="${t}"/><path d="M32 32h46c10 0 18 2 18 6H32z" fill="#0f172a"/>`],
};
// [skin, hair, style, clothes, extra]
const CAST = [
	['#f1c6a0', '#2b1d16', 'short', '#3b82f6', 'glasses'],
	['#f5d2b3', '#5b3420', 'long', '#e11d6b'],
	['#d9a074', '#17120f', 'curly', '#10b981'],
	['#f1c6a0', '#3a2418', 'scarf', '#8b5cf6'],
	['#e5b088', '#d7dde5', 'grandpa', '#64748b', 'glasses'],
	['#c88a5c', '#17120f', 'cap', '#ef4444', 'beard'],
	['#f5d2b3', '#9a4a1f', 'bun', '#14b8a6'],
	['#e5b088', '#17120f', 'short', '#f97316', 'beard'],
];
const bust = ([skin, hair, style, top, extra]) => {
	const [back, front] = HAIR[style](hair, top);
	const line = `fill="none" stroke="${extra === 'beard' ? '#e9b79c' : '#3a1d10'}" stroke-width="2.6" stroke-linecap="round"`;
	return `${back}<path d="M12 130c0-27 14-37 36-41h24c22 4 36 14 36 41z" fill="${top}"/><path d="M12 130c0-27 14-37 36-41l12 12 12-12c22 4 36 14 36 41H78c2-16-6-24-18-29-12 5-20 13-18 29z" fill="#000" opacity=".12"/>
<path d="M50 70h20v18c0 7-20 7-20 0z" fill="${skin}"/><path d="M50 76c6 6 14 6 20 0v6c-6 4-14 4-20 0z" fill="#000" opacity=".12"/>
<circle cx="36" cy="54" r="5" fill="${skin}"/><circle cx="84" cy="54" r="5" fill="${skin}"/><path d="M37 46c0-15 9-23 23-23s23 8 23 23c0 21-9 34-23 34S37 67 37 46z" fill="${skin}"/>
${extra === 'beard' ? `<path d="M37 53c3 9 8 9 23 9s20 0 23-9c0 19-9 30-23 30S37 72 37 53zm15 14c4 4 12 4 16 0z" fill="${hair}" fill-rule="evenodd"/>` : ''}${front}
<g class="qc-ey"><circle cx="51" cy="51" r="2.9" fill="#1c130f"/><circle cx="69" cy="51" r="2.9" fill="#1c130f"/></g>${extra === 'glasses' ? '<g fill="#fff" fill-opacity=".18" stroke="#0f172a" stroke-width="2.2"><circle cx="50.5" cy="51" r="7.5"/><circle cx="69.5" cy="51" r="7.5"/><path d="M58 50h4"/></g>' : ''}
<g class="qc-m0"><path d="M52 67c4 6 12 6 16 0z" fill="#fff" stroke="#3a1d10" stroke-width="1.8" stroke-linejoin="round"/></g><path class="qc-m1" d="M54 69h12" ${line}/><path class="qc-m2" d="M53 71c4-5 10-5 14 0" ${line}/><path class="qc-m2" d="M45 42l9 3M75 42l-9 3" fill="none" stroke="#1c130f" stroke-width="2.6" stroke-linecap="round"/>`;
};

const wall = () => {
	let o = '';
	[70, 130].forEach((y, r) => {
		o += `<rect x="0" y="${y}" width="900" height="5" rx="2" fill="#26375a"/>`;
		for (let x = 14 + r * 11, i = r; x < 890; x += 30, i++) {
			const k = (i * 5 + r) % 4;
			o += k === 0 ? `<path d="M${x} ${y - 14}h16v8a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z" fill="#33486f"/>`
				: k === 1 ? `<rect x="${x}" y="${y - 28}" width="15" height="28" rx="4" fill="#1f2f4f"/><rect x="${x}" y="${y - 18}" width="15" height="9" fill="#7c5a2b"/>`
				: k === 2 ? `<path d="M${x + 5} ${y - 34}h6v9l4 6v19H${x + 1}v-19l4-6z" fill="#2b4064"/>`
				: `<rect x="${x}" y="${y - 20}" width="18" height="20" rx="3" fill="#2a3b5e"/><rect x="${x + 3}" y="${y - 24}" width="12" height="5" rx="2" fill="#475f8c"/>`;
		}
	});
	return `<svg class="qc__wall" viewBox="0 0 900 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${o}</svg>`;
};

const SFX = {
	pour: { shot: 420, milk: 560, foam: 720, choc: 480, ice: 1250, cin: 860 },
	bell: [['sine', 1568, 1568, 0.18, 0.03], ['sine', 2093, 2093, 0.25, 0.025, 0.09]],
	low: [['triangle', 330, 262, 0.16, 0.05]],
	trash: [['noise', 0, 0, 0.12, 0.05], ['sine', 300, 120, 0.12, 0.04]],
};
const replay = (el, cls) => {
	el.classList.remove(cls);
	void el.offsetWidth;
	el.classList.add(cls);
};
let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.innerHTML = `<div class="qc"><div class="qc__in">
		<div class="qc__top">
			<span class="qc__day"><b data-q="day"></b><span class="qc__dots" data-q="dots">${'<i></i>'.repeat(PER_DAY)}</span></span>
			<span class="qc__lives" data-q="lives" role="img">${I.heart.repeat(LIVES)}</span>
			<span class="qc__tip">${I.coin}<span>انعام</span> <b data-q="tip"></b></span>
		</div>
		<div class="qc__room">${wall()}<span class="qc__sign" aria-hidden="true">کافه کوروش</span>
			<div class="qc__seats">${[0, 1, 2].map((i) => `<button type="button" class="qc__seat" data-seat="${i}" data-st="empty" disabled>
				<span class="qc__bubble"><b class="qc__name"></b><span class="qc__need"></span><span class="qc__pat"><i></i></span><span class="qc__gain" aria-hidden="true"></span></span>
				<span class="qc__who"><svg class="qc__bust" viewBox="0 0 120 130" aria-hidden="true"></svg><span class="qc__got">${I.togo}</span></span>
				<span class="qc__go">سرو کن<kbd>${'QWE'[i]}</kbd></span>
			</button>`).join('')}</div>
			<div class="qc__ban" data-q="ban" hidden></div>
		</div>
		<div class="qc__bench">
			<p class="qc__hint" data-q="hint" aria-live="polite"></p>
			<div class="qc__mix">
				<span class="qc__side"><small>توی فنجان</small><b data-q="name"></b><em data-q="streak"></em></span>
				<span class="qc__cup" data-q="cup" role="img"><span class="qc__fill" data-q="fill"></span></span>
				<button type="button" class="qc__trash" data-trash>${I.trash}<span>خالی کن</span></button>
			</div>
			<div class="qc__ings">${KEYS.map((k, i) => `<button type="button" class="qc__ing" data-ing="${k}">${ING[k].icon}<span>${ING[k].label}</span><kbd>${fa(i + 1)}</kbd><small>${I.lock}روز ${fa(ING[k].day + 1)}</small></button>`).join('')}</div>
		</div>
		<span class="qc__fly" aria-hidden="true">${I.togo}</span>
	</div></div>`;
	const root = stage.querySelector('.qc__in');
	const ui = {};
	root.querySelectorAll('[data-q]').forEach((n) => (ui[n.dataset.q] = n));
	const flyEl = root.querySelector('.qc__fly');
	const ingEls = [...root.querySelectorAll('[data-ing]')];
	const seatEls = [...root.querySelectorAll('[data-seat]')].map((el) => ({ el, name: el.querySelector('.qc__name'), need: el.querySelector('.qc__need'), bar: el.querySelector('.qc__pat i'), bust: el.querySelector('.qc__bust'), gain: el.querySelector('.qc__gain') }));
	let s = null;
	let raf = 0;
	let last = 0;

	/* ---- drawing (event-driven; only the patience bars move every frame) ---- */
	const hint = (t, tone = '') => {
		if (ui.hint.textContent !== t) ui.hint.textContent = t;
		ui.hint.dataset.tone = tone;
	};
	const drawHint = () => {
		if (s.say > 0) return;
		const c = !s.served && s.seats.find((x) => x && x.st === 'wait');
		if (!c) return hint(s.served ? '' : 'اولین مشتری دارد می‌آید…');
		const next = missing(c)[0];
		if (next) hint(`${ING[next].label} را بزن تا توی فنجان بریزد`);
		else hint(matches(c) ? 'آماده شد! روی خود مشتری بزن' : 'این با سفارش نمی‌خواند؛ فنجان را خالی کن');
	};
	const say = (t) => {
		hint(t, 'bad');
		s.say = 1.8;
	};
	const missing = (c) => {
		const cup = [...s.cup];
		return c.r.items.filter((k) => {
			const i = cup.indexOf(k);
			if (i < 0) return true;
			cup.splice(i, 1);
			return false;
		});
	};
	const matches = (c) => c.st === 'wait' && s.cup.length === c.r.items.length && !missing(c).length;
	const drawSeat = (i) => {
		const c = s.seats[i];
		const n = seatEls[i];
		n.el.dataset.st = c ? c.st : 'empty';
		n.el.disabled = !c || c.st !== 'wait';
		if (!c) return;
		if (n.c !== c) {
			n.c = c;
			n.bust.innerHTML = bust(CAST[c.face]);
			n.need.innerHTML = c.r.items.map((k) => `<span>${ING[k].icon}</span>`).join('');
			n.need.dataset.n = c.r.items.length;
			n.el.setAttribute('aria-label', `سفارش ${c.r.name}: ${c.r.items.map((k) => ING[k].label).join('، ')}`);
		}
		n.name.textContent = c.st === 'wait' ? c.r.name : c.word;
		drawMood(i);
	};
	/** `data-face`, not `data-mood`: the shell listens for clicks on [data-mood] (end-screen feedback). */
	const drawMood = (i) => {
		const c = s.seats[i];
		const k = c.pat / c.max;
		const m = c.st === 'happy' ? 0 : c.st === 'lost' || k < 0.28 ? 2 : k < 0.6 ? 1 : 0;
		if (m === c.mood && seatEls[i].el.dataset.face === String(m)) return;
		if (m === 2 && c.mood < 2 && c.st === 'wait') api.sfx(SFX.low);
		c.mood = m;
		seatEls[i].el.dataset.face = m;
	};
	/** Lit chips = already in the cup; the seat glows when the cup is exactly this order. */
	const drawMatch = () => {
		seatEls.forEach((n, i) => {
			const c = s.seats[i];
			const on = !!c && c.st === 'wait';
			n.el.classList.toggle('is-match', on && matches(c));
			if (!on) return;
			const left = missing(c);
			c.r.items.forEach((k, j) => {
				const at = left.indexOf(k);
				if (at >= 0) left.splice(at, 1);
				n.need.children[j].classList.toggle('is-in', at < 0);
			});
		});
		const first = !s.served && s.seats.find((c) => c && c.st === 'wait');
		const next = first && missing(first)[0];
		ingEls.forEach((b) => b.classList.toggle('is-next', b.dataset.ing === next));
		drawHint();
	};
	const drawCup = () => {
		const have = ui.fill.children.length;
		if (have > s.cup.length) ui.fill.innerHTML = '';
		for (let i = ui.fill.children.length; i < s.cup.length; i++) {
			const d = document.createElement('i');
			d.className = `qc-l qc-l--${s.cup[i]}`;
			ui.fill.appendChild(d);
		}
		const r = BY_KEY.get(keyOf(s.cup));
		ui.name.textContent = !s.cup.length ? 'خالی' : r ? r.name : 'بدون اسم';
		ui.cup.setAttribute('aria-label', s.cup.length ? `فنجان: ${s.cup.map((k) => ING[k].label).join('، ')}` : 'فنجان خالی');
		drawMatch();
	};
	const hud = () => {
		ui.day.textContent = `روز ${fa(s.lvl + 1)}`;
		[...ui.dots.children].forEach((d, i) => d.classList.toggle('is-on', i < s.served - s.lvl * PER_DAY));
		[...ui.lives.children].forEach((d, i) => d.classList.toggle('is-off', i >= LIVES - s.lost));
		ui.lives.setAttribute('aria-label', `${fa(s.lost)} مشتری از ${fa(LIVES)} از دست رفته`);
		ui.tip.textContent = fa(s.tips);
		ui.streak.textContent = s.streak > 1 ? `${fa(s.streak)} تا پشت سر هم` : '';
	};
	const lockIngs = () => ingEls.forEach((b) => (b.disabled = ING[b.dataset.ing].day > s.lvl));
	const drawAll = () => {
		lockIngs();
		hud();
		seatEls.forEach((n, i) => {
			n.c = null;
			n.el.classList.remove('is-in', 'is-no', 'is-match');
			drawSeat(i);
			bar(i);
		});
		ui.ban.hidden = true;
		ui.fill.innerHTML = '';
		drawCup();
	};
	const bar = (i) => {
		const c = s.seats[i];
		if (c) seatEls[i].bar.style.transform = `scaleX(${clamp(c.pat / c.max, 0, 1).toFixed(3)})`;
	};

	/* ---- rules ---- */
	const spawn = () => {
		const free = [0, 1, 2].filter((i) => !s.seats[i]);
		if (!free.length) return;
		const i = s.came ? pick(free) : 1; // the very first guest sits in the middle
		const open = RECIPES.filter((r) => r.lvl <= s.lvl);
		const fresh = open.filter((r) => r.lvl === s.lvl);
		// Day one opens with the two simplest orders; later days favour what has just been unlocked.
		const r = s.came === 0 ? RECIPES[0] : s.came === 1 ? RECIPES[2] : s.lvl && fresh.length && Math.random() < 0.35 ? pick(fresh) : pick(open);
		const faces = CAST.map((_, f) => f).filter((f) => !s.seats.some((c) => c && c.face === f) && f !== s.face);
		const max = Math.max(2.5, s.lvl < 5 ? 20 - s.lvl * 2.2 : 11.2 - (s.lvl - 4) * 0.8) + r.items.length * 2;
		s.face = pick(faces);
		s.came++;
		s.seats[i] = { r, face: s.face, pat: max, max, st: 'wait', leave: 0, mood: 0, word: '' };
		drawSeat(i);
		bar(i);
		replay(seatEls[i].el, 'is-in');
		drawMatch();
		api.sfx(SFX.bell);
	};
	const nextDay = () => {
		const clean = !s.dayLost;
		s.lvl++;
		s.dayLost = 0;
		if (clean) s.score += 150;
		const news = RECIPES.filter((r) => r.lvl === s.lvl);
		lockIngs();
		ui.ban.innerHTML = `<b>روز ${fa(s.lvl + 1)}</b>${clean ? `<span>دیروز هیچ مشتری‌ای نرفت: ${fa(150)} امتیاز جایزه</span>` : ''}${news.length ? news.map((r) => `<span class="qc__new"><em>جدید</em>${esc(r.name)}<i>${r.items.map((k) => ING[k].icon).join('')}</i></span>`).join('') : '<span>مشتری‌ها امروز کم‌حوصله‌ترند</span>'}`;
		ui.ban.hidden = false;
		s.ban = news.length ? 2.6 : 1.6;
		s.next = Math.max(s.next, 0.5);
		api.sfx('level');
	};
	const serve = (i) => {
		const c = s.seats[i];
		if (!c || c.st !== 'wait' || s.end) return;
		const n = seatEls[i];
		if (!s.cup.length) {
			say('اول مواد روی حباب را توی فنجان بریز');
			replay(ui.cup, 'is-no');
			return;
		}
		if (!matches(c)) {
			s.streak = 0;
			s.wrong++;
			c.pat = Math.min(c.pat, Math.max(0.5, c.pat - 3));
			bar(i);
			drawMood(i);
			hud();
			replay(n.el, 'is-no');
			api.sfx('wrong');
			say(`سفارشش «${c.r.name}» است؛ یکی از مواد فرق دارد`);
			return;
		}
		const k = c.pat / c.max;
		const tip = Math.round(20 * k);
		const took = c.max - c.pat;
		s.streak++;
		s.bestStreak = Math.max(s.bestStreak, s.streak);
		s.quick = Math.min(s.quick, Math.max(0.1, took));
		const gain = 100 + c.r.items.length * 40 + tip * 5 + Math.min(5, s.streak - 1) * 10;
		s.score += gain;
		s.tips += tip;
		s.served++;
		c.st = 'happy';
		c.word = pick(THANKS);
		c.leave = 0.85;
		s.cup = [];
		s.say = 0;
		// the finished cup flies from the bench to the guest
		const a = ui.cup.getBoundingClientRect();
		const b = n.el.querySelector('.qc__who').getBoundingClientRect();
		const o = root.getBoundingClientRect();
		flyEl.style.cssText = `left:${a.left + a.width / 2 - o.left}px;top:${a.top + a.height / 2 - o.top}px;--x:${b.left + b.width / 2 - a.left - a.width / 2}px;--y:${b.top + b.height * 0.75 - a.top - a.height / 2}px`;
		replay(flyEl, 'is-on');
		n.gain.textContent = `${fa(gain)}+`;
		drawSeat(i);
		drawCup();
		api.sfx('coin');
		if (s.served === 1) api.unlock('first');
		if (k > 0.8) api.unlock('fast');
		if (c.r.items.length >= 4) api.unlock('barista');
		if (s.served === 30) api.unlock('s30');
		if (s.served % PER_DAY === 0) nextDay();
		s.score = Math.min(MAX_SCORE, s.score);
		api.setScore(s.score);
		hud();
		// an empty café is boring: the next guest comes sooner
		if (!s.seats.some((x) => x && x.st === 'wait')) s.next = Math.min(s.next, 1.1);
	};
	const add = (k) => {
		if (s.end || ING[k].day > s.lvl) return;
		if (s.cup.length >= CUP_MAX) {
			replay(ui.cup, 'is-no');
			api.sfx('wrong');
			return say('فنجان پر است؛ سرو کن یا خالی‌اش کن');
		}
		s.cup.push(k);
		s.say = 0;
		api.sfx([['noise', 0, 0, 0.12, 0.025], ['sine', SFX.pour[k], SFX.pour[k] * 1.35, 0.12, 0.05]]);
		drawCup();
	};
	const trash = () => {
		if (!s.cup.length || s.end) return;
		s.cup = [];
		s.say = 0;
		api.sfx(SFX.trash);
		drawCup();
	};
	const lose = (i) => {
		const c = s.seats[i];
		c.st = 'lost';
		c.word = 'دیر شد…';
		c.leave = 0.9;
		s.lost++;
		s.dayLost++;
		s.streak = 0;
		s.gone.push(c.r.items.length);
		drawSeat(i);
		drawMatch();
		hud();
		replay(ui.lives, 'is-no');
		api.sfx('hurt');
		if (s.lost >= LIVES) s.end = 1;
		else say(`یک مشتری رفت؛ ${s.lost === 1 ? 'دو قلب' : 'یک قلب'} مانده`);
	};
	const summary = () => {
		if (!s.served) return 'هیچ سفارشی سرو نشد. مواد روی حباب مشتری را یکی‌یکی بزن، بعد روی خود مشتری ضربه بزن.';
		const tip = s.wrong > s.served / 5 ? 'قبل از سرو صبر کن دکمه «سرو کن» زیر مشتری روشن شود.'
			: s.gone.filter((n) => n >= 3).length >= 2 ? 'سفارش‌های بلند زمان می‌برند؛ آن‌ها را زودتر شروع کن.'
			: 'حواست به نوار بالای مشتری‌ها باشد؛ اول سراغ قرمزها برو.';
		return `تا روز ${fa(s.lvl + 1)} رسیدی و ${fa(s.served)} نوشیدنی سرو کردی، با ${fa(s.tips)} انعام. سریع‌ترین سرو: ${faDec(s.quick)} ثانیه${s.bestStreak > 2 ? `؛ بیشترین سرو پشت سر هم: ${fa(s.bestStreak)}` : ''}. ${tip}`;
	};
	const step = (dt) => {
		if (s.end) {
			s.end -= dt;
			if (s.end <= 0) {
				s.over = true;
				api.over({ score: s.score, meta: { summary: summary() } });
				return;
			}
		}
		if (s.say > 0 && (s.say -= dt) <= 0) drawHint();
		const calm = s.ban > 0; // patience waits while the «new day» card is up
		if (calm && (s.ban -= dt) <= 0) ui.ban.hidden = true;
		if (!s.end && !calm && (s.next -= dt) <= 0) {
			spawn();
			s.next = Math.max(0.9, 4.2 - s.lvl * 0.4) + Math.random() * 1.4;
		}
		for (let i = 0; i < 3; i++) {
			const c = s.seats[i];
			if (!c) continue;
			if (c.st !== 'wait') {
				c.leave -= dt;
				if (c.leave <= 0) {
					s.seats[i] = null;
					drawSeat(i);
				}
				continue;
			}
			if (calm || s.end) continue;
			c.pat -= dt;
			if (c.pat <= 0) lose(i);
			else {
				bar(i);
				drawMood(i);
			}
		}
	};
	const tick = (now) => {
		if (!s || s.over) return;
		const dt = clamp((now - last) / 1000, 0, 0.1);
		last = now;
		step(dt);
		if (!s.over) raf = requestAnimationFrame(tick);
	};
	const loop = () => {
		cancelAnimationFrame(raf);
		last = performance.now();
		raf = requestAnimationFrame(tick);
	};

	/* ---- input: act on press (two quick thumbs lose «click» events), click only for keyboard / screen readers ---- */
	const press = (e) => {
		if (!s || s.over || !api.running) return;
		const b = e.target.closest('button');
		if (!b || b.disabled) return;
		if (b.dataset.ing) add(b.dataset.ing);
		else if ('trash' in b.dataset) trash();
		else if (b.dataset.seat) serve(Number(b.dataset.seat));
	};
	L.on(root, 'pointerdown', (e) => {
		if (e.pointerType === 'mouse' && e.button) return;
		press(e);
	});
	L.on(root, 'click', (e) => e.detail === 0 && press(e));
	L.on(root, 'contextmenu', (e) => e.preventDefault());
	L.on(window, 'keydown', (e) => {
		if (!api.running || !s || s.over || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea, select, dialog')) return;
		// physical keys: the same on Persian and Latin layouts
		const d = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
		if (d) add(KEYS[d[1] - 1]);
		else if (e.code === 'Backspace' || e.code === 'Delete') trash();
		else if (e.code in SEAT_KEYS) serve(SEAT_KEYS[e.code]);
		else return;
		e.preventDefault();
	});

	const fresh = () => ({ next: 0.35, seats: [null, null, null], cup: [], lvl: 0, lost: 0, dayLost: 0, served: 0, tips: 0, score: 0, came: 0, face: -1, streak: 0, bestStreak: 0, wrong: 0, quick: 99, gone: [], say: 0, ban: 0, end: 0, over: false });
	const inst = {
		start() {
			s = fresh();
			root.classList.remove('is-paused');
			flyEl.classList.remove('is-on');
			api.setScore(0);
			drawAll();
			loop();
		},
		pause() {
			cancelAnimationFrame(raf);
			root.classList.add('is-paused');
		},
		resume() {
			root.classList.remove('is-paused');
			if (s && !s.over) loop();
		},
		serialize() {
			if (!s || s.over) return null;
			return { ...s, seats: s.seats.map((c) => c && c.st === 'wait' && { r: RECIPES.indexOf(c.r), face: c.face, pat: c.pat, max: c.max }) };
		},
		restore(d) {
			const seats = d.seats.map((c) => (c && RECIPES[c.r] && CAST[c.face] ? { ...c, r: RECIPES[c.r], st: 'wait', leave: 0, mood: 0, word: '' } : null));
			s = { ...fresh(), ...d, seats, cup: d.cup.filter((k) => ING[k]), say: 0, ban: 0, over: false };
			drawAll();
			loop();
		},
		destroy() {
			cancelAnimationFrame(raf);
			L.off();
			s = null;
			stage.innerHTML = '';
			delete stage.kmprDebug;
		},
		/* test hook: tools/game-qc */
		get state() {
			return s;
		},
		step,
	};
	stage.kmprDebug = inst;
	// still picture behind the start screen
	s = fresh();
	s.seats = [[2, 1], [0, 0], [1, 3]].map(([r, face], i) => ({ r: RECIPES[r], face, pat: 9 - i * 2, max: 10, st: 'wait', leave: 0, mood: 0, word: '' }));
	drawAll();
	s = null;
	current = inst;
	return inst;
}
export function destroy() {
	current && current.destroy();
	current = null;
}
