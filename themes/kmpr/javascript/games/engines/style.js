/**
 * «استایل روز» — a daily styling theme, a runway with votes, and a duel.
 *   style-data.js wardrobe + themes · style-rules.js codes, scoring, stylist · style-art.js drawing · inc/games-style.php server
 *   style-show.js catwalk + audience · style-bibo.js «بیبو» and «نینو» at the window
 *   style-shop.js + style-people.js the shop: customers with a story (the main way to play)
 *
 * Screens: home → shop:talk → studio:shop → shop:show → shop:after … → shop:end · studio → walk → note (daily look) · help → sets → look («استایل‌یار», real life, no points) · runway (vote / yesterday) · duel (match.js: robot or online).
 * Duel: online = server view, robot = createBot() with the same view, so one renderer serves both (0 = me, 1 = opponent).
 * The robot's clock stands still while the menu is open or the tab is hidden; online follows the server clock.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { api as rest } from '../lib/api.js';
import { store } from '../lib/store.js';
import { fa, esc, h, listeners, loadFont, FONT } from '../lib/util.js';
import { DATA as D } from './style-data.js';
import { CLOTH, SLOTS, needs, encode, parse, score, note, suggest, randomLook, dayOf, themeOf, row, dayRow, outfits, lesson, PLACES, SKY } from './style-rules.js';
import { figure, swatch } from './style-art.js';
import { walk, people } from './style-show.js';
import { visit, biboSeat } from './style-bibo.js';
import { createShop } from './style-shop.js';

export const achievements = CATALOG.style.achievements;

const DRESS = 90000;
const INTRO = 3500;
const BOTS = {
	easy: { tries: 1, x: 1, t: [30000, 60000], name: 'ربات تازه‌کار', hue: 42 },
	medium: { tries: 5, x: 1.5, t: [26000, 55000], name: 'ربات خوش‌پوش', hue: 172 },
	hard: { tries: 40, x: 2, t: [22000, 48000], name: 'ربات طراح', hue: 8 },
};
const TABS = [['T', 'بلوز'], ['D', 'مانتو'], ['B', 'پایین'], ['O', 'کت'], ['S', 'کفش'], ['G', 'کیف'], ['H', 'سر'], ['A', 'زیور'], ['F', 'چهره']];
const NONE = { D: 'بدون مانتو', O: 'بدون کت', G: 'بدون کیف' };
const TAG = { c: 'کلاسیک', r: 'رمانتیک', s: 'خیابانی', p: 'مجلسی', t: 'سنتی', a: 'هنری', g: 'اسپرت', w: 'راحت برای راه رفتن', k: 'گرم و نرم', n: 'مناسب باران', u: 'خنک' };
const WEATHER = ['هوا گرم', 'هوا ملایم', 'هوا خنک', 'هوا سرد'];

const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
	undo: svg('<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5.500 5.500 0 0 1 0 11H8"/>'),
	magic: svg('<path d="M4 20 15 9M13 7l4 4M18 3v4M16 5h4M5 4v3M3.500 5.500h3M19 15v3M17.500 16.500h3"/>'),
	back: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
	none: svg('<circle cx="12" cy="12" r="8.500"/><path d="m6 18 12-12"/>'),
	photo: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>'),
	T: svg('<path d="M9 4 4 7l2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 0 1-6 0z"/>'),
	D: svg('<path d="M9 3 5 6l1.500 5L8 10 6.500 21h11L16 10l1.500 1L19 6l-4-3-3 4zM12 7v14"/>'),
	B: svg('<path d="M7 3h10l2 18h-5.500L12 10l-1.500 11H5zM7 6.500h10"/>'),
	O: svg('<path d="M9 3 4 6 3 17h3.500V20H11l1-11 1 11h4.500v-3H21L20 6l-5-3-3 6z"/>'),
	S: svg('<path d="M3 8v8.500c0 1 .8 1.500 1.500 1.500h15c1 0 1.500-.7 1.500-1.700 0-2-2-2.800-4-3.300-3-.8-4.500-2.500-5.500-5-1 1.300-5 2-8.500 0zM3 14.500h18"/>'),
	G: svg('<path d="M5 9h14l1.500 11h-17zM8.500 9V7a3.500 3.500 0 0 1 7 0v2"/>'),
	H: svg('<path d="M4 16c0-6 2.500-11 8-11s8 5 8 11M3 16h18v3.500H3zM12 5V3"/>'),
	A: svg('<path d="M5 4c0 7 3 10 7 10s7-3 7-10M12 14l3 3-3 4-3-4z"/>'),
	F: svg('<circle cx="12" cy="13" r="7.500"/><path d="M4.500 12C8 12 11 9.500 12 5.500c1 4 4 6.500 7.500 6.500M9.500 16q2.500 1.800 5 0"/>'),
	help: svg('<path d="M12 7c0-3-4-3-4-.5M12 7v3L3 16.500c-1 .8-.5 2 .7 2h16.600c1.200 0 1.700-1.200.7-2L12 10"/>'),
	walk: svg('<path d="M9 3h6l5 18H4zM12 7v2M12 13v2"/>'),
	duel: svg('<path d="M4 20 14 10M20 20 10 10M4 4h4l4 4M20 4h-4l-1.500 1.500"/>'),
	ok: svg('<path d="m5 12.500 4.500 4.500L19 7.500"/>'),
};
/** Rank of a stylist: all votes ever won on the runway. */
const TITLES = [[0, 'تازه‌وارد'], [5, 'خوش‌ذوق'], [20, 'استایلیست'], [60, 'طراح'], [150, 'ستاره رانوی']];
const titleOf = (n) => TITLES.filter(([x]) => n >= x).pop()[1];
const nextTitle = (n) => TITLES.find(([x]) => n < x);
const bdi = (s) => `<bdi>${esc(s)}</bdi>`;
const sum = (l) => l.reduce((a, b) => a + b, 0);
const BASIC = { skin: 1, hair: 0, hc: 1, T: { i: 2, c: 1, p: 0 }, B: { i: 1, c: 20, p: 0 }, O: null, D: null, H: { i: 8, c: 23, p: 0 }, S: { i: 0, c: 0 }, G: null, A: [] };
const copy = (l) => JSON.parse(JSON.stringify(l));

/* ---------- device memory: face, today's look, days played ---------- */
const KEY = 'kmpr_style_v1';
const mem = (() => {
	try {
		return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
	} catch (e) {
		return {};
	}
})();
const memSave = () => {
	try {
		localStorage.setItem(KEY, JSON.stringify(mem));
	} catch (e) {
		/* private mode */
	}
};
const myFace = () => ({ skin: 1, hair: 0, hc: 1, ...(mem.me || {}) });
const basic = () => ({ ...copy(BASIC), ...myFace() });

/** Backdrop picture of a theme or a place (drawn by style-places.js, saved by tools/game-qc/new-games/style.places.js). */
const placeUrl = (k) => `${((window.kmprGames || {}).img || '/wp-content/themes/kmpr/public/images/').replace(/\/?$/, '/')}games/style/${k}.webp`;
const sceneUrl = (t) => placeUrl(row(t)[5]);
const place = (k, cls = 'st-scene') => `<img class="${cls}" src="${placeUrl(k)}" alt="" width="600" height="760" decoding="async" draggable="false">`;
const scene = (t, cls = '') => `<img class="${cls}" src="${sceneUrl(t)}" alt="" width="600" height="760" decoding="async" draggable="false">`;

async function call(path, body = {}) {
	const g = window.kmprGames || {};
	const p = store.player;
	try {
		const r = await fetch(`${(g.rest || '/wp-json/kmpr/v1/games').replace(/\/$/, '')}/style/${path}`, {
			method: 'POST', cache: 'no-store', credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json', ...(g.nonce ? { 'X-WP-Nonce': g.nonce } : {}) },
			body: JSON.stringify({ player_id: p.id, nickname: p.nickname || rest.userName || '', avatar: p.avatar, ...body }),
		});
		return (await r.json()) || { ok: false };
	} catch (e) {
		return { ok: false, message: 'اینترنت وصل نیست. کمی بعد دوباره امتحان کن.' };
	}
}

/* ================================================================== *
 * Robot duel: same view as the server
 * ================================================================== */
function createBot(level, now, changed, saved) {
	const B = BOTS[level] || BOTS.easy;
	const s = saved || { m: 1, round: -1, hist: [], wins: [0, 0], th: [], over: false, winner: null };
	const open = () => {
		s.round++;
		s.phase = 'dress';
		s.at = now() + INTRO;
		s.until = s.at + DRESS;
		s.ready = [0, 0];
		s.look = ['', ''];
		s.bot = encode(suggest(s.th[s.round], B.tries));
		s.botAt = s.at + B.t[0] + Math.random() * (B.t[1] - B.t[0]);
	};
	const close = () => {
		const t = s.th[s.round];
		const r = s.look.map((c) => (parse(c) ? score(parse(c), t) : { total: 0, theme: 0 }));
		const d = r[0].total - r[1].total || r[0].theme - r[1].theme;
		if (d) s.wins[d > 0 ? 0 : 1]++;
		s.hist.push({ t, l: s.look, s: [r[0].total, r[1].total], w: d ? (d > 0 ? 0 : 1) : null });
		s.phase = 'show';
		s.until = 0;
		if (Math.max(...s.wins) >= 2 || s.round >= 2) {
			const e = s.wins[0] - s.wins[1] || sum(s.hist.map((x) => x.s[0] - x.s[1]));
			s.over = true;
			s.winner = e ? (e > 0 ? 0 : 1) : 'draw';
		}
	};
	if (!saved) {
		while (s.th.length < 3) {
			const t = Math.floor(Math.random() * D.themes.length);
			if (!s.th.includes(t)) s.th.push(t);
		}
		open();
	}
	return {
		s,
		view: () => ({ ...s, theme: s.th[s.round], mine: s.look[0] }),
		step() {
			if (s.phase !== 'dress' || s.over) return;
			if (!s.ready[1] && now() >= s.botAt) {
				s.ready[1] = 1;
				s.look[1] = s.bot;
				changed();
			}
			// nobody waits for a robot: it finishes two seconds after the player
			if (s.ready[0] && !s.ready[1]) s.botAt = Math.min(s.botAt, now() + 2000);
			if (s.ready[0] && s.ready[1]) {
				close();
				changed();
			}
		},
		move(m) {
			if (m.a === 'look' && s.phase === 'dress') {
				s.look[0] = m.l;
				if (m.ok) s.ready[0] = 1;
				changed();
			} else if (m.a === 'next' && s.phase === 'show' && !s.over) {
				open();
				changed();
			}
		},
	};
}

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('st-stage');
	const L = listeners();
	let dead = false;
	let scr = '';
	let mode = null; // null | 'shop' | 'solo' | 'runway' | 'ai' | 'online'
	let level = 'easy';
	let E = null; // the open studio
	let V = null; // duel view
	let bot = null;
	let P = [];
	let match = 0;
	let lastV = 0;
	let off = -Infinity;
	let T = 0;
	let lastP = performance.now();
	let loop = 0;
	let sending = false;
	let lastTick = 0;
	let draft = ['', 0]; // last look sent as a draft, when
	let counted = false;
	let ask = 0; // number of the newest runway request
	const timers = new Set();
	const later = (fn, ms) => {
		const t = setTimeout(() => {
			timers.delete(t);
			if (!dead) fn();
		}, ms);
		timers.add(t);
	};

	const today = () => dayOf(Date.now());
	const theme = () => themeOf(today());

	const ui = createMatchUI(stage, api, {
		ai: [
			{ id: 'easy', label: 'تازه‌کار', hint: 'هرچه دم دستش باشد می‌پوشد' },
			{ id: 'medium', label: 'خوش‌پوش', hint: 'رنگ‌ها را می‌شناسد، گاهی موضوع را فراموش می‌کند' },
			{ id: 'hard', label: 'طراح', hint: 'کمتر اشتباه می‌کند؛ باید دقیق باشی' },
		],
		online: true,
		summary: () => (V ? `دوئل، موضوع ${fa(V.round + 1)} از ${fa(3)}` : ''),
		onStart,
		onRoomState: (v) => mode === 'online' && onRoom(v),
		onMenu: () => home(),
	});
	const root = h('<div class="st"></div>');
	ui.board.appendChild(root);
	const $ = (q) => root.querySelector(q);
	const layer = ui.root.querySelector('[data-layer]');
	const mo = new MutationObserver(() => {
		// this game draws the end of a duel itself
		if (mode === 'online' && (layer.querySelector('[data-mx="rematch"]') || (V && V.over && !layer.querySelector('.mxm') && layer.querySelector('[data-mx="quick"]')))) return ui.hideLayer();
		// the first step of the duel sheet gets a way back to the start of this game
		const top = layer.querySelector('.mxm-top');
		if (top && !ui.mode && !top.querySelector('.mxm-back')) top.prepend(h(`<button type="button" class="mxm-back" data-st-home>${IC.back}<span>برگشت</span></button>`));
		return null;
	});
	mo.observe(layer, { childList: true });
	L.on(layer, 'click', (e) => {
		if (!e.target.closest('[data-st-home]')) return;
		ui.hideLayer();
		home();
	});

	const matchMenu = api._matchUI;
	api._matchUI = { ...matchMenu, open: () => (ui.mode ? matchMenu.open() : home()) };

	const held = () => !api.running || document.hidden || ui.layerOpen;
	const now = () => (mode === 'online' ? Date.now() + off : T + (held() ? 0 : Math.min(1500, performance.now() - lastP)));

	/** Swap the screen once per key; true when it was rebuilt. */
	const go = (key, html, cls = '') => {
		if (scr === key) return false;
		scr = key;
		if (!key.startsWith('studio')) E = null;
		root.className = `st ${cls}`;
		root.innerHTML = typeof html === 'function' ? html() : html;
		return true;
	};
	const btn = (act, label, cls = '', extra = '') => `<button type="button" class="st-btn ${cls}" data-do="${act}" ${extra}>${label}</button>`;
	const backBtn = '<button type="button" class="st-ic" data-do="home" aria-label="برگشت به صفحه اول بازی">' + IC.back + '</button>';
	const dots = (t) => `<span class="st-dots" aria-label="رنگ‌های پیشنهادی: ${row(t)[4].map((c) => D.colors[c][0]).join('، ')}">${row(t)[4].map((c) => `<i style="background:${D.colors[c][1]}"></i>`).join('')}</span>`;
	const chips = (t) => `<span class="st-tags">${[WEATHER[row(t)[2]], ...[...row(t)[3]].map((x) => TAG[x])].map((x) => `<i>${x}</i>`).join('')}</span>`;
	const rustle = () => api.sfx([['noise', 0, 0, 0.16, 0.035]]);
	const stopDuel = () => {
		clearInterval(loop);
		loop = 0;
		V = null;
		bot = null;
	};

	/* ================================================================== *
	 * Home
	 * ================================================================== */
	const todays = () => (mem.day === today() && parse(mem.draft) ? parse(mem.draft) : null);
	function home() {
		stopDuel();
		mode = null;
		api.setMode && api.setMode(null);
		scr = '';
		const t = theme();
		const mine = todays();
		const [title] = row(t);
		const f = shop.front();
		go('home', `<div class="st-pic st-in">${f.pic}</div>
			<div class="st-side">
				<p class="st-kick">${f.kick}</p>
				<h2 class="st-title">${f.title}</h2>
				<p class="st-hint">${f.hint}</p>
				${btn('shop', f.main, 'is-main')}
				<button type="button" class="st-card st-card--day" data-do="solo"><b>موضوع امروز: ${title}</b><span>${mine ? 'استایلت را کامل کن و' : 'یک استایل بساز،'} بفرست روی رانوی</span>${dots(t)}</button>
				<button type="button" class="st-rank" data-do="runway" data-rank hidden></button>
				<div class="st-grid">
					<button type="button" class="st-card" data-do="runway">${IC.walk}<b>رانوی</b><span>رأی بده، رتبه بگیر</span></button>
					<button type="button" class="st-card" data-do="duel">${IC.duel}<b>دوئل</b><span>با دوست یا ربات</span></button>
					<button type="button" class="st-card" data-do="help">${IC.help}<b>استایل‌یار</b><span>برای لباس‌های خودت</span></button>
					<button type="button" class="st-card" data-do="s-people">${IC.F}<b>مشتری‌ها</b><span>قصه‌شان تا اینجا</span></button>
				</div>
			</div>`, 'st-split st-home');
		bibo();
		standing();
	}
	/** Today's place while people vote, or yesterday's result, on the first page. */
	const standing = async () => {
		const [d] = (mem.sent || '').split(':').map(Number);
		const live = d === today();
		if (!live && d !== today() - 1) return;
		const res = await call(live ? 'pair' : 'top');
		const el = !dead && scr === 'home' && $('[data-rank]');
		const me = res.ok && (live ? res.mine : res.me);
		if (!el || !me) return;
		el.innerHTML = rankLine(me, res.career, live);
		if (!live) el.dataset.do = 'rw-top';
		el.hidden = false;
		root.classList.add('has-rank'); // small phones: the place is worth more than the explanation
	};
	const rankLine = (me, career, live) => {
		const nx = nextTitle(career);
		return `<strong>${me.rank ? fa(me.rank) : '؟'}</strong><span><b>${me.rank ? `${live ? 'الان' : 'دیروز'} رتبه ${fa(me.rank)} از ${fa(me.of)}، ${fa(me.wins)} رأی` : live ? 'روی رانوی است؛ هنوز کسی ندیده' : 'دیروز کسی به آن نرسید'}</b><small>${titleOf(career)}${nx ? `، ${fa(nx[0] - career)} رأی تا «${nx[1]}»` : ''}</small></span>`;
	};
	const bibo = () => visit($('.st-pic'), { mem, save: memSave, today: today(), later, coffee: (window.kmprGames || {}).styleCoffee || '' });
	let show = null; // the open catwalk
	/** One or two looks walk, then `next()`; at once when motion is not wanted. */
	const catwalk = (key, looks, t, s, next, names) => {
		if (calm()) return next();
		go(`walk:${key}`, '', 'st-walk');
		show = walk(root, looks, { scene: scene(t, 'st-scene'), names, score: s, sfx: (n) => api.sfx(n), later, extra: biboSeat, done: () => {
			show = null;
			if (scr === `walk:${key}`) next();
		} });
		return null;
	};
	/** The same picture for a whole day. */
	const seeded = (n) => {
		let s = (n * 7919 + 1) % 2147483647;
		return () => (s = (s * 48271) % 2147483647) / 2147483647;
	};

	/* ================================================================== *
	 * Studio (daily look and duel)
	 * ================================================================== */
	function studio(key, t, look, { duel = false, back = 'home', cust = null } = {}) {
		const [title, , , , , , hint] = row(t);
		if (!go(`studio:${key}`, `<div class="st-pic">
				${cust ? cust.pic : scene(t, 'st-scene')}
				<div class="st-top">${cust ? `${cust.head}${dots(t)}</div>${cust.extra}` : `${duel ? `<b class="st-clock" data-clock aria-hidden="true"></b>` : back === 'home' ? backBtn : backBtn.replace('data-do="home" aria-label="برگشت به صفحه اول بازی"', `data-do="${back}" aria-label="برگشت"`)}<div class="st-theme"><b>${title}</b><span>${hint || `${WEATHER[row(t)[2]]}؛ هر تکه را که خواستی عوض کن.`}</span></div>${dots(t)}</div>`}
				<div class="st-figbox" data-fig></div>
				<p class="st-live" data-live aria-live="polite"></p>
				<div class="st-tools"><button type="button" class="st-ic" data-do="undo" aria-label="یک قدم برگشت">${IC.undo}</button>${cust ? '' : `<button type="button" class="st-ic st-ic--wide" data-do="magic">${IC.magic}<span>کمک کن</span><em data-left-magic></em></button>`}</div>
				${btn('done', cust ? cust.done : duel ? 'آماده‌ام' : 'تمام شد', 'is-main st-done')}
			</div>
			<div class="st-tray">
				<div class="st-tabs" role="tablist" aria-label="کمد لباس" data-row="tabs">${TABS.filter(([s]) => !cust || s !== 'F').map(([s, n]) => `<button type="button" role="tab" data-do="tab" data-s="${s}">${IC[s]}<span>${n}</span></button>`).join('')}</div>
				<div class="st-items" data-row="items"></div>
				<p class="st-cap" data-cap aria-live="polite"></p>
				<div class="st-cols" data-row="cols"></div>
				<div class="st-pats" data-row="pats"></div>
			</div>`, `st-split st-studio${cust ? ' is-shop' : ''}`)) return;
		E = { t, look, cust, mood: cust ? cust.mood : 0, hist: [], magic: 3, tab: look.D && !look.T ? 'D' : 'T', acc: 0, memo: { T: look.T || BASIC.T, B: look.B || BASIC.B, D: look.D || { i: 0, c: 15, p: 0 }, O: look.O || { i: 0, c: 6, p: 0 }, G: look.G || { i: 2, c: 3 } } };
		draw();
		tray(true);
	}
	/** One short line under the figure: the next thing the stylist would do. */
	const live = () => {
		if (E.cust) return; // the customer speaks for herself
		const r = score(E.look, E.t);
		const el = $('[data-live]');
		el.innerHTML = `<i style="--p:${r.total / 100}"></i><span>${E.say || (r.total >= 92 ? 'همین خوب است؛ دست نزن!' : note(E.look, E.t, r).tip)}</span>`;
		E.say = '';
	};
	const draw = (fresh) => {
		const box = $('[data-fig]');
		box.innerHTML = figure(E.look, { cls: 'st-fig', mood: E.mood });
		if (fresh) {
			box.querySelectorAll(fresh === 'all' ? '.hd, .g-T, .g-O, .g-B, .g-D, .g-S, .g-G' : ['hair', 'hc', 'skin'].includes(fresh) ? '.hd' : `.g-${fresh}`).forEach((g) => g.classList.add('is-new'));
			sparks(box, fresh);
		}
		live();
		if (!E.cust) {
			$('[data-left-magic]').textContent = fa(E.magic);
			$('[data-do="magic"]').disabled = !E.magic;
		}
		$('[data-do="undo"]').disabled = !E.hist.length;
	};
	const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	const SPOT = { T: [50, 40], O: [50, 42], D: [50, 52], B: [50, 68], S: [50, 92], G: [32, 58], H: [50, 14], A: [50, 28], hair: [50, 16], hc: [50, 16], skin: [50, 20], all: [50, 46] };
	/** A small burst where the new piece landed, in its own colour. */
	const sparks = (box, s) => {
		if (calm()) return;
		const [x, y] = SPOT[s] || SPOT.all;
		const x0 = E.look[s];
		const c = x0 && x0.c >= 0 ? D.colors[x0.c][1] : '#f9a9b8'; // face, hair and jewels have no single colour
		const n = s === 'all' ? 16 : 9;
		const e = h(`<div class="st-burst" style="left:${x}%;top:${y}%" aria-hidden="true">${Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + (i % 2) * 0.3, d = (s === 'all' ? 7 : 4.2) + (i % 3) * 1.3; return `<i style="--x:${(Math.cos(a) * d).toFixed(2)}rem;--y:${(Math.sin(a) * d).toFixed(2)}rem;--c:${i % 3 ? c : '#fff'};--z:${0.5 + (i % 3) * 0.25}"></i>`; }).join('')}</div>`);
		box.appendChild(e);
		later(() => e.remove(), 750);
	};
	/** The picture jumps from the shelf to the figure; the piece itself is already on. */
	const fly = (b, s) => {
		const pic = b.querySelector('svg');
		if (!pic || calm() || !pic.animate) return;
		const a = pic.getBoundingClientRect(), f = $('[data-fig]').getBoundingClientRect(), o = root.getBoundingClientRect();
		const [x, y] = SPOT[s] || SPOT.all;
		const c = pic.cloneNode(true);
		// ids of the copy must not vanish with the shelf that is drawn again
		const k = `f${Date.now().toString(36)}`;
		c.innerHTML = c.innerHTML.replace(/(id="|url\(#)/g, `$1${k}`);
		c.setAttribute('class', 'st-fly');
		c.style.cssText = `left:${a.left - o.left}px;top:${a.top - o.top}px;width:${a.width}px;height:${a.height}px`;
		root.appendChild(c);
		const dx = f.left + (f.width * x) / 100 - a.left - a.width / 2, dy = f.top + (f.height * y) / 100 - a.top - a.height / 2;
		c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.55}px, ${dy * 0.8 - 26}px) scale(1.5) rotate(${dx > 0 ? 9 : -9}deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${dx}px, ${dy}px) scale(1.15)`, opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.3,.7,.4,1)' }).onfinish = () => c.remove();
	};
	/** The choice the colour and pattern rows belong to. */
	const target = () => (E.tab === 'A' ? E.look.A.find((a) => a.i === E.acc) || null : E.tab === 'F' ? null : E.look[E.tab]);
	const tray = (fresh) => {
		const { tab, look } = E;
		root.querySelectorAll('[data-do="tab"]').forEach((b) => {
			b.setAttribute('aria-selected', String(b.dataset.s === tab));
			if (fresh && b.dataset.s === tab) center(b);
		});
		const keep = ['items', 'cols', 'pats'].map((r) => $(`[data-row="${r}"]`)).map((e) => [e, fresh ? 0 : e.scrollLeft]);
		const act = document.activeElement && root.contains(document.activeElement) ? document.activeElement.dataset : null;
		const cur = target();
		const item = (act2, k, on, pic, label) => `<button type="button" class="st-item${on ? ' is-on' : ''}" data-do="${act2}" data-k="${k}" aria-pressed="${!!on}">${pic}<span>${label}</span></button>`;
		let items = '';
		let cols = '';
		let pats = '';
		if (tab === 'F') {
			items = D.hairs.map((n, i) => item('hair', i, look.hair === i, figure({ ...basic(), skin: look.skin, hc: look.hc, hair: i, H: null, T: { i: 2, c: 1, p: 0 }, A: [] }, { zoom: 'face' }), n)).join('');
			cols = D.hairColors.map((c, i) => `<button type="button" class="st-col${look.hc === i ? ' is-on' : ''}" data-do="hc" data-k="${i}" aria-pressed="${look.hc === i}" aria-label="رنگ مو ${fa(i + 1)}"><i style="background:${c}"></i></button>`).join('');
			pats = `<span class="st-lab">رنگ پوست</span>${D.skins.map((c, i) => `<button type="button" class="st-col${look.skin === i ? ' is-on' : ''}" data-do="skin" data-k="${i}" aria-pressed="${look.skin === i}" aria-label="رنگ پوست ${fa(i + 1)}"><i style="background:${c}"></i></button>`).join('')}`;
		} else {
			const isA = tab === 'A';
			const base = cur || E.memo[tab] || look[tab] || { c: 12, p: 0 };
			items = (NONE[tab] ? item('none', -1, !look[tab], IC.none, NONE[tab]) : '') + D[tab].map(([, n], i) => {
				const worn = isA ? look.A.find((a) => a.i === i) : null;
				const x = { i, c: isA ? (worn ? worn.c : 12) : base.c, p: base.p || 0 };
				return item('wear', i, isA ? worn : look[tab] && look[tab].i === i, figure(isA ? { A: [x] } : { [tab]: x, A: [] }, { zoom: tab }), n);
			}).join('');
			const mineFirst = row(E.t)[4];
			cols = [...mineFirst, ...D.colors.keys()].filter((c, k, a) => a.indexOf(c) === k).map((i) => [...D.colors[i], i]).map(([n, c, , , i]) => `<button type="button" class="st-col${cur && cur.c === i ? ' is-on' : ''}${row(E.t)[4].includes(i) ? ' is-hint' : ''}" data-do="col" data-k="${i}" aria-pressed="${!!cur && cur.c === i}" aria-label="${n}" title="${n}" ${cur ? '' : 'disabled'}><i style="background:${c}"></i></button>`).join('');
			if (CLOTH.includes(tab)) pats = D.patterns.map((n, i) => `<button type="button" class="st-pat${cur && cur.p === i ? ' is-on' : ''}" data-do="pat" data-k="${i}" aria-pressed="${!!cur && cur.p === i}" ${cur ? '' : 'disabled'}>${swatch(base.c, i)}<span>${n}</span></button>`).join('');
			else pats = `<p class="st-lab">${isA ? 'تا سه تکه، هر کدام یک رنگ' : 'این تکه فقط رنگ دارد'}</p>`;
		}
		[items, cols, pats].forEach((x, i) => {
			keep[i][0].innerHTML = x;
			keep[i][0].scrollLeft = keep[i][1];
		});
		if (fresh) root.querySelectorAll('.st-items .is-on, .st-cols .is-on').forEach(center);
		$('[data-cap]').textContent = tab === 'F' ? `مدل مو: ${D.hairs[look.hair]}` : cur ? [D[tab][cur.i][1], D.colors[cur.c][0], cur.p ? D.patterns[cur.p] : ''].filter(Boolean).join('، ') : tab === 'A' ? 'یک تکه انتخاب کن' : NONE[tab] || (look.D ? `زیر ${D.D[look.D.i][1]} دیده نمی‌شود` : '');
		if (act && act.do) root.querySelector(`[data-do="${act.do}"]${act.k !== undefined ? `[data-k="${act.k}"]` : act.s ? `[data-s="${act.s}"]` : ''}`)?.focus({ preventScroll: true });
	};
	/** Scroll a row (never the page) until the button is in the middle. */
	const center = (b) => {
		const row = b.closest('[data-row]');
		const a = b.getBoundingClientRect(), r = row.getBoundingClientRect();
		row.scrollBy({ left: a.left + a.width / 2 - r.left - r.width / 2, behavior: 'instant' });
	};
	/** Every change of clothes goes through here. */
	const change = (fn, fresh) => {
		const l = E.look;
		E.hist.push(encode(l));
		if (E.hist.length > 60) E.hist.shift();
		fn(l);
		// what a long garment covers comes off, what it needs comes back from the wardrobe
		const n = needs(l);
		['T', 'B', 'O'].forEach((s, i) => {
			if (!n[i]) l[s] = null;
			else if (s !== 'O' && !l[s]) l[s] = { ...E.memo[s] };
		});
		['T', 'B', 'O', 'D', 'G'].forEach((s) => l[s] && (E.memo[s] = { ...l[s] }));
		changed(fresh);
	};
	const changed = (fresh) => {
		if (E.cust) E.cust.changed(E.look, fresh); // she decides on her face before it is drawn
		draw(fresh);
		// the figure is painted first; the shelf (nine more pictures) follows a moment later
		const ed = E;
		requestAnimationFrame(() => later(() => E === ed && tray(), 0));
		if (mode === 'solo') {
			mem.day = today();
			mem.draft = encode(E.look);
		}
		if (!E.cust) mem.me = { skin: E.look.skin, hair: E.look.hair, hc: E.look.hc };
		memSave();
	};
	const wear = (i) => change((l) => {
		const s = E.tab;
		if (s === 'A') {
			const at = l.A.findIndex((a) => a.i === i);
			if (at >= 0) l.A.splice(at, 1);
			else {
				l.A = l.A.filter((a) => D.zones[a.i] !== D.zones[i]);
				if (l.A.length > 2) l.A = l.A.filter((a) => a.i !== (E.order || []).find((x) => l.A.some((y) => y.i === x)));
				if (l.A.length > 2) l.A.shift();
				l.A.push({ i, c: 12 });
				l.A.sort((a, b) => a.i - b.i);
				E.order = [...(E.order || []).filter((x) => x !== i), i];
			}
			E.acc = i;
			return;
		}
		const k = { T: 0, B: 1, O: 2 }[s];
		if (k !== undefined && !needs(l)[k]) l.D = null; // asked for something the long garment hides: take that off
		const from = l[s] || E.memo[s] || { c: 2 };
		l[s] = CLOTH.includes(s) ? { i, c: from.c, p: from.p || 0 } : { i, c: from.c };
	}, E.tab);
	/** «کمک کن»: changes the one piece that helps most and says why. Three times for a look, so the player stays the stylist. */
	const magic = () => {
		if (!E.magic) return;
		const l = E.look;
		const now0 = score(l, E.t).total;
		let best = null;
		for (let k = 0; k < 260; k++) {
			const x = randomLook(Math.random, { skin: l.skin, hair: l.hair, hc: l.hc }, E.t);
			const s = SLOTS[k % SLOTS.length];
			const y = copy(l);
			if (!x[s] || (s === 'D' && !l.D) || (['T', 'B', 'O'].includes(s) && !needs(l)[{ T: 0, B: 1, O: 2 }[s]])) continue;
			y[s] = x[s];
			const n = needs(y);
			if (s === 'D' && (!!y.T !== !!n[0] || !!y.B !== !!n[1] || (y.O && !n[2]))) continue;
			const v = score(y, E.t).total;
			if (!best || v > best[0]) best = [v, s, y[s]];
		}
		if (!best || best[0] <= now0) {
			E.say = 'چیز بهتری پیدا نکردم؛ همین خوب است.';
			return live();
		}
		const [, s, x] = best;
		const was = l[s];
		const nm = D[s][x.i][1], cl = D.colors[x.c][0];
		E.say = was && was.i === x.i ? `${nm} را ${cl} کردم؛ بقیه‌اش با خودت.` : `${nm} ${cl} گذاشتم؛ بقیه‌اش با خودت.`;
		E.magic--;
		E.tab = s;
		change((q) => (q[s] = x), s);
		return tray(true);
	};
	const undo = () => {
		if (!E || !E.hist.length) return;
		E.look = parse(E.hist.pop());
		changed();
	};

	/* ================================================================== *
	 * The daily look
	 * ================================================================== */
	const solo = () => {
		mode = 'solo';
		api.setMode({ type: 'solo' });
		api.begin();
		scr = '';
		studio('solo', theme(), todays() || basic());
	};
	/* ================================================================== *
	 * «استایل‌یار»: no clock, no points; three outfits for a real day, each with its reasons
	 * ================================================================== */
	let H3 = null; // { row, sets, look }
	const help = () => {
		mode = 'help';
		api.setMode({ type: 'help' });
		scr = '';
		const q = (mem.help = { place: 0, sky: 1, fav: -1, own: '', ...(mem.help || {}) });
		const pick = (act, list, on) => list.map((n, i) => `<button type="button" class="st-pick" data-do="${act}" data-k="${i}" aria-pressed="${on === i}">${n}</button>`).join('');
		go('help', `<div class="st-rwtop">${backBtn}<h2 class="st-title">استایل‌یار</h2></div>
			<div class="st-list st-ask">
				<h3>کجا می‌روی؟</h3><div class="st-picks">${pick('h-place', PLACES.map((x) => x[0]), q.place)}</div>
				<h3>هوا چطور است؟</h3><div class="st-picks">${pick('h-sky', SKY.map((x) => x[0]), q.sky)}</div>
				<h3>رنگی هست که دوست داری توی آن باشد؟ <small>اختیاری</small></h3><div class="st-picks st-favs">${D.colors.map(([n, c], i) => `<button type="button" class="st-col" data-do="h-fav" data-k="${i}" aria-pressed="${q.fav === i}" aria-label="${n}" title="${n}"><i style="background:${c}"></i></button>`).join('')}</div>
				<h3><label for="st-own">تکه‌ای داری که می‌خواهی حتماً بپوشی؟</label> <small>اختیاری</small></h3>
				<select id="st-own" data-own><option value="">فرقی ندارد</option>${[['T', 'بلوز'], ['O', 'کت و پالتو'], ['B', 'شلوار و دامن'], ['D', 'مانتو و پیراهن'], ['S', 'کفش'], ['G', 'کیف'], ['H', 'شال، کلاه و گیره']].map(([s, n]) => `<optgroup label="${n}">${D[s].map((x, i) => `<option value="${s}${i}"${q.own === s + i ? ' selected' : ''}>${x[1]}</option>`).join('')}</optgroup>`).join('')}</select>
			</div>${btn('h-go', 'سه ست پیشنهاد بده', 'is-main')}`, 'st-rw st-help');
	};
	const helpSets = (fresh) => {
		const q = mem.help;
		if (fresh || !H3) {
			const r = dayRow(q.place, q.sky, q.fav);
			H3 = { row: r, sets: outfits(r, { must: q.own ? { s: q.own[0], i: Number(q.own.slice(1)) } : null, fav: q.fav, keep: myFace() }), look: null };
		}
		scr = '';
		go('sets', `<div class="st-rwtop">${backBtn.replace('data-do="home" aria-label="برگشت به صفحه اول بازی"', 'data-do="help" aria-label="برگشت به سؤال‌ها"')}<h2 class="st-title">${H3.row[0]}</h2></div>
			<p class="st-rwq"><span>روی هر کدام بزن تا بگوید چرا جواب می‌دهد</span></p>
			<div class="st-cat st-sets" data-row="sets">${H3.sets.map((l, i) => `<button type="button" class="st-cand" data-do="h-pick" data-k="${i}">${scene(H3.row, 'st-scene')}${figure(l, { cls: 'st-fig' })}<span class="st-by">${l.D ? D.D[l.D.i][1] : D.B[l.B.i][1]}${l.O ? ` و ${D.O[l.O.i][1]}` : l.T && !l.D ? ` و ${D.T[l.T.i][1]}` : ''}</span></button>`).join('')}</div>
			${btn('h-go', 'سه تای دیگر')}`, 'st-rw st-help');
		api.sfx('flip');
	};
	const helpLook = (l) => {
		H3.look = copy(l);
		scr = '';
		go('look', `<div class="st-pic">${scene(H3.row, 'st-scene')}${figure(l, { cls: 'st-fig', mood: 1 })}</div>
			<div class="st-side">
				<p class="st-kick">${H3.row[0]}</p>
				<ul class="st-parts">${['D', 'O', 'T', 'B', 'S', 'G', 'H'].filter((s) => l[s]).map((s) => `<li><i style="background:${D.colors[l[s].c][1]}"></i>${D[s][l[s].i][1]} <span>${D.colors[l[s].c][0]}${l[s].p ? `، ${D.patterns[l[s].p]}` : ''}</span></li>`).join('')}</ul>
				<dl class="st-why">${lesson(l, H3.row).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
				<div class="st-acts">${btn('h-edit', 'خودم تغییرش می‌دهم', 'is-main')}${btn('photo', `${IC.photo}<span>عکس استایل</span>`)}${btn('h-sets', 'ست‌های دیگر')}</div>
			</div>`, 'st-split st-verdict st-look');
	};
	const bars = (r) => [['موضوع', r.theme, 45], ['رنگ', r.color, 35], ['تعادل', r.balance, 20]].map(([n, v, m]) => `<div class="st-bar"><span>${n}</span><i><b style="--p:${(v / m).toFixed(3)}"></b></i><em>${fa(v)} از ${fa(m)}</em></div>`).join('');
	const verdict = (l, t, sent) => {
		const r = score(l, t);
		const n = note(l, t, r);
		const g = r.total >= 90 ? 'عالی شد' : r.total >= 78 ? 'خیلی خوب' : r.total >= 62 ? 'خوب است' : 'جای کار دارد';
		go('note', `<div class="st-pic">${scene(t, 'st-scene')}${figure(l, { cls: 'st-fig' })}</div>
			<div class="st-side">
				<p class="st-kick">نظر استایلیست برای «${row(t)[0]}»</p>
				<p class="st-score"><b>${fa(r.total)}</b><span>${g}</span></p>
				<div class="st-bars">${bars(r)}</div>
				<p class="st-say">${n.good}</p>
				<p class="st-say is-tip"><b>نکته:</b> ${n.tip}</p>
				<div class="st-acts">${btn('send', sent ? 'روی رانوی است؛ برو رأی بده' : 'بفرست روی رانوی', 'is-main')}${btn('edit', 'تغییرش بده')}${btn('photo', `${IC.photo}<span>عکس استایل</span>`)}${btn('finish', 'ثبت امتیاز و پایان')}</div>
			</div>`, 'st-split st-verdict');
		return r;
	};
	const finishLook = () => {
		const l = E.look;
		const t = E.t;
		if (t !== theme()) api.toast('روز عوض شد؛ این استایل برای موضوع دیروز بود.', 'warn');
		mem.day = today();
		mem.draft = encode(l);
		mem.days = [...new Set([...(mem.days || []), today()])].slice(-3);
		memSave();
		const after = () => {
			const r = verdict(l, t, mem.sent === `${today()}:${mem.draft}`);
			api.sfx(r.total >= 78 ? 'level' : 'coin');
			api.unlock('first_look');
			if (r.total >= 90) api.unlock('sharp');
			if (mem.days.length >= 3) api.unlock('three_days');
		};
		// the same look does not walk twice
		if (walked === mem.draft) return after();
		walked = mem.draft;
		return catwalk('solo', [copy(l)], t, score(l, t).total, after);
	};
	let walked = '';
	/** «بفرست روی رانوی»: asks for a name first when there is none. */
	const send = async (b) => {
		if (mem.sent === `${today()}:${mem.draft}`) return runway();
		if (!store.player.nickname && !rest.userName) {
			const box = $('.st-acts');
			box.innerHTML = `<form class="st-nick" data-nick><label for="st-nick">اسمت روی رانوی چه باشد؟</label><input id="st-nick" name="nick" maxlength="24" autocomplete="nickname" required placeholder="مثلاً: سارا"><button class="st-btn is-main">بفرست</button></form>`;
			if (!api.touch) box.querySelector('input').focus();
			return null;
		}
		if (b) b.disabled = true;
		const res = await call('look', { look: mem.draft, day: today() });
		if (dead || scr !== 'note') return null;
		if (!res.ok) {
			if (b) b.disabled = false;
			return api.toast(esc(res.message || 'فرستاده نشد. دوباره بزن.'), 'warn');
		}
		mem.sent = `${today()}:${mem.draft}`;
		memSave();
		api.unlock('runway');
		return runway(res);
	};

	/* ================================================================== *
	 * Runway
	 * ================================================================== */
	const crowd = `<div class="st-crowd" aria-hidden="true">${people(16)}</div>`;
	const tabs = (on) => `<div class="st-seg" role="tablist">${[['now', 'امروز'], ['top', 'برترین‌های دیروز']].map(([k, n]) => `<button type="button" role="tab" data-do="rw-${k}" aria-selected="${k === on}">${n}</button>`).join('')}</div>`;
	const rwHead = (on, t) => `<div class="st-rwtop">${backBtn}${tabs(on)}</div><p class="st-rwq">${t === null ? '' : `<b>${row(t)[0]}</b>`}<span data-q></span></p>`;
	function runway(res) {
		stopDuel();
		mode = 'runway';
		api.setMode({ type: 'runway' });
		scr = '';
		go('runway', `${rwHead('now', theme())}<div class="st-cat" data-cat></div><p class="st-foot" data-foot aria-live="polite"></p>`, 'st-rw');
		return showPair(res || null);
	}
	let pair = null;
	const showPair = async (res) => {
		pair = null;
		const no = ++ask;
		const box = $('[data-cat]');
		if (!res) {
			box.innerHTML = '<span class="mx-dots" aria-hidden="true"><i></i><i></i><i></i></span>';
			res = await call('pair');
			if (dead || scr !== 'runway' || no !== ask) return;
		}
		const q = $('[data-q]');
		const foot = $('[data-foot]');
		if (!res.ok) {
			q.textContent = '';
			box.innerHTML = `<div class="st-empty"><p>${esc(res.message || 'رانوی الان باز نشد.')}</p>${btn('rw-now', 'دوباره امتحان کن', 'is-main')}</div>`;
			return;
		}
		$('.st-rwq b').textContent = row(res.theme)[0];
		const mine = res.mine;
		foot.innerHTML = mine ? `<span class="st-rank">${rankLine(mine, res.career, true)}</span>` : 'استایل خودت را هم بفرست تا بقیه به آن رأی بدهند.';
		if (!res.pair) {
			q.textContent = '';
			box.innerHTML = `<div class="st-empty">${mine ? figure(parse(mine.look), { cls: 'st-fig' }) : ''}<p>${res.votes ? 'همه استایل‌های این ساعت را دیدی. بعداً سر بزن، شاید تازه‌ها رسیده باشند.' : 'هنوز استایلی روی رانوی نیست.'}</p>${mine ? btn('rw-top', 'برترین‌های دیروز') : btn('solo', 'استایل خودت را بساز', 'is-main')}</div>`;
			return;
		}
		pair = res.pair;
		root.classList.remove('is-pose');
		q.textContent = 'کدام به موضوع بیشتر می‌آید؟';
		const card = (x, k) => `<button type="button" class="st-cand" data-do="vote" data-k="${k}" aria-label="استایل ${k ? 'سمت چپ' : 'سمت راست'}${x.shop ? '، ویترین کارکید' : ''}">${scene(theme(), 'st-scene')}${figure(parse(x.look), { cls: 'st-fig' })}<span class="st-by${x.shop ? ' is-shop' : ''}" data-by>${x.shop ? 'ویترین کارکید' : 'یک بازیکن'}</span></button>`;
		box.innerHTML = `${card(pair.a, 0)}${card(pair.b, 1)}${crowd}`;
	};
	const vote = async (k) => {
		if (!pair) return;
		const p = pair;
		pair = null;
		api.sfx('applause');
		root.classList.add('is-pose');
		root.querySelectorAll('.st-cand').forEach((b, i) => {
			b.classList.add(i === k ? 'is-yes' : 'is-no');
			b.disabled = true;
		});
		const t0 = performance.now();
		const no = ++ask;
		const res = await call('vote', { a: p.a.id, b: p.b.id, w: k, sig: p.sig });
		if (dead || scr !== 'runway' || no !== ask) return;
		if (res.counted) {
			mem.votes = (mem.votes || 0) + 1;
			memSave();
			if (mem.votes >= 20) api.unlock('jury');
			root.querySelectorAll('[data-by]').forEach((e, i) => res.names[i] && (e.innerHTML = `استایلِ ${bdi(res.names[i])}`));
		}
		later(() => scr === 'runway' && no === ask && showPair(res.ok ? res : null), Math.max(0, (res.counted ? 1500 : 300) - (performance.now() - t0)));
	};
	const topList = async () => {
		pair = null;
		const no = ++ask;
		go('top', `${rwHead('top', null)}<div class="st-list" data-list><span class="mx-dots" aria-hidden="true"><i></i><i></i><i></i></span></div>`, 'st-rw');
		const res = await call('top');
		if (dead || scr !== 'top' || no !== ask) return;
		const box = $('[data-list]');
		if (!res.ok) {
			box.innerHTML = `<div class="st-empty"><p>${esc(res.message || 'فهرست دیروز نیامد.')}</p>${btn('rw-top', 'دوباره امتحان کن', 'is-main')}</div>`;
			return;
		}
		$('.st-rwq').innerHTML = `<b>${row(res.theme)[0]}</b><span>موضوع دیروز</span>`;
		const me = res.me;
		const line = me ? `<p class="st-mine st-rank">${rankLine(me, res.career, false)}</p>` : '';
		box.innerHTML = res.rows.length
			? `${line}<ol class="st-top10">${res.rows.map((r, i) => `<li class="${r.me ? 'is-me' : ''}"><em>${fa(i + 1)}</em>${figure(parse(r.look), { cls: 'st-fig', shadow: false })}<b>${bdi(r.nick)}</b><span>${titleOf(r.career)}، ${fa(r.wins)} رأی از ${fa(r.seen)}</span></li>`).join('')}</ol>`
			: `<div class="st-empty">${line}${figure(suggest(res.theme, 60, {}, seeded(res.day)), { cls: 'st-fig' })}<p>دیروز استایلی رأی نگرفت؛ این پیشنهاد استایلیست کارکید برای آن موضوع است.</p>${btn('solo', 'یک استایل بساز', 'is-main')}</div>`;
	};

	/* ================================================================== *
	 * The shop
	 * ================================================================== */
	const shop = createShop({
		api, root, go, scene, place, mem, save: memSave, later, btn, backBtn, catwalk, calm, home,
		scr: () => scr,
		look: () => E.look,
		studio: (key, t, look, cust) => {
			mode = 'shop';
			studio(key, t, look, { cust });
		},
		/** Another face; `now` draws it at once, otherwise the next drawing has it. */
		face: (m, now0) => {
			E.mood = m;
			if (now0) draw();
		},
		put: (s, x) => {
			E.tab = s;
			change((l) => (l[s] = x), s);
			tray(true);
		},
		photo: (b, r) => photo(b, r),
	});

	/* ================================================================== *
	 * Duel
	 * ================================================================== */
	function onStart(m) {
		stopDuel();
		scr = '';
		root.innerHTML = '';
		mode = m.type;
		counted = false;
		T = 0;
		lastP = performance.now();
		loop = setInterval(tick, 200);
		if (mode === 'online') {
			lastV = 0;
			match = 0;
			off = -Infinity;
			return onRoom(m.view);
		}
		level = BOTS[m.level] ? m.level : 'easy';
		P = [{ name: 'تو', av: playerAvatar('me', 40) }, { name: BOTS[level].name, av: playerAvatar({ player: `st-${level}`, avatar: { style: 'bot', hue: BOTS[level].hue } }, 40) }];
		bot = createBot(level, now, onBot);
		return onBot();
	}
	const onBot = () => {
		if (dead || mode !== 'ai' || !bot) return;
		V = bot.view();
		paint();
		if (api.save) api.save();
	};
	const move = (m) => (mode === 'ai' ? bot && bot.move(m) : sendMove(m));
	/** Final looks and «next» are repeated until the server has them; a draft is sent once. */
	const sendMove = async (m) => {
		const room = ui.room;
		for (let k = 0; k < (m.a === 'look' && !m.ok ? 1 : 8); k++) {
			if (dead || !room || ui.room !== room || mode !== 'online') return false;
			let res = null;
			try {
				res = await room.move(m);
			} catch (e) {
				room.fails++;
			}
			if (res && res.ok) return true;
			if (res && res.code && !['busy', 'rate'].includes(res.code)) return false; // stale or over: the poll brings the truth
			await new Promise((r) => setTimeout(r, res && res.code === 'busy' ? 180 : 500 + k * 300));
		}
		return false;
	};
	const ready = async () => {
		if (!E || E.sent) return;
		const ed = E;
		ed.sent = true;
		$('.st-done').disabled = true;
		const done = await move({ a: 'look', r: V.round, l: encode(ed.look), ok: 1 });
		if (mode === 'online' && !done && E === ed) {
			ed.sent = false;
			const b = $('.st-done');
			if (b) b.disabled = false;
		}
	};

	const norm = (s, seat) => {
		const sw = (a) => (a ? [a[seat], a[1 - seat]] : a);
		const side = (x) => (x === null || x === undefined || x === 'draw' ? x : Number(x) === seat ? 0 : 1);
		return { ...s, ready: sw(s.ready), wins: sw(s.wins), winner: side(s.winner), forfeit: side(s.forfeit), hist: s.hist.map((x) => ({ t: x.t, l: sw(x.l), s: sw(x.s), w: side(x.w) })) };
	};
	const onRoom = (v) => {
		const st = v.state;
		if (!st || !st.phase || v.v < lastV) return;
		lastV = v.v;
		off = Math.max(off, st.now - Date.now());
		const f = (seat) => v.players.find((x) => x.seat === seat) || { nick: 'حریف' };
		const a = f(v.seat), b = f(1 - v.seat);
		P = [{ name: a.nick, av: playerAvatar(a, 40), again: a.rematch }, { name: b.nick, av: playerAvatar(b, 40), again: b.rematch, left: b.left, off: !b.online || b.left }];
		V = norm(st, v.seat);
		if (V.m !== match) {
			match = V.m;
			counted = false;
			scr = '';
		}
		paint();
	};

	const paint = () => {
		if (!V) return;
		const t = now();
		const k = `${V.m}:${V.round}`;
		if (V.over || V.phase === 'show') return paintShow();
		if (V.ready[0]) {
			go(`wait:${k}`, () => `<div class="st-pic">${scene(V.theme, 'st-scene')}${figure(parse(V.mine) || basic(), { cls: 'st-fig' })}</div><div class="st-side"><p class="st-kick">استایل تو آماده است</p><p class="st-title" data-wait></p><p class="st-hint" data-left></p></div>`, 'st-split') && bibo();
			$('[data-wait]').textContent = P[1].off ? 'ارتباط حریف قطع شده' : `${P[1].name} هنوز جلوی کمد است…`;
			$('[data-left]').textContent = `تا ${fa(Math.max(0, Math.ceil((V.until - t) / 1000)))} ثانیه دیگر هر دو استایل را می‌بینید.`;
			return null;
		}
		if (t < V.at) {
			const [title, , , , , , hint] = row(V.theme);
			go(`intro:${k}`, () => `<div class="st-intro">${scene(V.theme, 'st-scene')}<div><p class="st-vs">${P[0].av}<b>${bdi(P[0].name)}</b><i>${fa(V.wins[0])}</i><i>${fa(V.wins[1])}</i><b>${bdi(P[1].name)}</b>${P[1].av}</p><p class="st-kick">موضوع ${fa(V.round + 1)} از ${fa(3)}</p><h2 class="st-title">${title}</h2><p class="st-hint">${hint}</p>${chips(V.theme)}<p class="st-hint">۹۰ ثانیه وقت داری</p></div></div>`, 'st-full');
			return null;
		}
		if (scr !== `studio:${k}`) {
			studio(k, V.theme, parse(V.mine) || basic(), { duel: true });
			draft = [encode(E.look), performance.now()];
		}
		return null;
	};
	let shown = '';
	const paintShow = () => {
		const h0 = V.hist[V.hist.length - 1];
		const key = `show:${V.m}:${V.hist.length}:${V.over ? 1 : 0}`;
		// both walk once per theme, then the numbers
		const wk = `${V.m}:${V.hist.length}`;
		if (h0 && show && scr === `walk:${wk}`) return null;
		if (h0 && V.phase === 'show' && V.forfeit == null && shown !== wk && !scr.startsWith('show:') && scr) {
			shown = wk;
			const both = h0.l.map(parse);
			if (both.every(Boolean)) return catwalk(wk, both, h0.t, Math.max(...h0.s), paint, P.map((x) => bdi(x.name)));
		}
		const fresh = go(key, () => {
			const quit = V.forfeit === 0 ? 'از بازی بیرون رفتی.' : V.forfeit === 1 ? `${bdi(P[1].name)} از بازی بیرون رفت.` : '';
			const head = V.over ? (V.winner === 'draw' ? 'دوئل مساوی شد' : V.winner === 0 ? 'دوئل را بردی!' : 'این دوئل را باختی') : h0.w === null ? 'این موضوع مساوی شد' : h0.w === 0 ? 'این موضوع مال تو شد' : `این موضوع مال ${bdi(P[1].name)} شد`;
			const side = (x) => {
				const l = parse(h0.l[x]);
				const r = l && score(l, h0.t);
				return `<div class="st-cand st-cand--duel${h0.w === x ? ' is-win' : ''}">${scene(h0.t, 'st-scene')}${l ? figure(l, { cls: 'st-fig', mood: h0.w === x ? 1 : 0 }) : '<p class="st-hint">به موقع نرسید</p>'}<div class="st-res"><b>${bdi(P[x].name)}</b><strong>${fa(h0.s[x])}</strong>${r ? `<div class="st-bars">${bars(r)}</div>` : ''}</div></div>`;
			};
			const l0 = h0 && parse(h0.l[0]);
			return `<div class="st-shead"><p class="st-kick">${h0 ? row(h0.t)[0] : ''}<span class="st-wins">${fa(V.wins[0])} : ${fa(V.wins[1])}</span></p><h2 class="st-title">${head}</h2>${quit ? `<p class="st-hint">${quit}</p>` : l0 ? `<p class="st-hint">${note(l0, h0.t).tip}</p>` : ''}</div>
				<div class="st-cat">${h0 ? side(0) + side(1) + crowd : ''}</div>
				<div class="st-acts" data-acts></div>`;
		}, 'st-rw st-show');
		const box = $('[data-acts]');
		let html;
		if (!V.over) {
			const left = mode === 'online' ? ` (${fa(Math.max(0, Math.ceil((V.until - now()) / 1000)))})` : '';
			html = btn('next', V.ready[0] && mode === 'online' ? `منتظر حریف…${left}` : `موضوع بعدی${left}`, 'is-main', V.ready[0] && mode === 'online' ? 'disabled' : '') + btn('photo', `${IC.photo}<span>عکس استایل</span>`);
		} else if (mode === 'online') {
			html = (P[1].again && !P[0].again ? `<p class="st-hint">${bdi(P[1].name)} دوباره بازی می‌خواهد!</p>` : P[1].left ? '<p class="st-hint">حریف از اتاق رفت.</p>' : '') + (P[1].left ? btn('fresh', 'حریف تازه پیدا کن', 'is-main') : btn('rematch', P[0].again ? 'منتظر حریف…' : 'یک دوئل دیگر', 'is-main', P[0].again ? 'disabled' : '')) + btn('photo', `${IC.photo}<span>عکس استایل</span>`) + btn('leave', 'خروج');
		} else html = btn('submit', `ثبت ${fa(points())} امتیاز و ادامه`, 'is-main') + btn('photo', `${IC.photo}<span>عکس استایل</span>`);
		if (box._h !== html) {
			box._h = html;
			box.innerHTML = html;
		}
		if (fresh) {
			api.sfx(V.over ? (V.winner === 0 ? 'level' : 'over') : h0 && h0.w === 0 ? 'coin' : 'flip');
			if (V.over && !counted) {
				counted = true;
				if (V.winner === 0 && V.hist.length) later(() => api.unlock('first_win'), 1200);
			}
		}
	};
	const points = () => Math.min(800, Math.round(sum(V.hist.map((x) => x.s[0])) * BOTS[level].x) + (V.winner === 0 ? 150 : 0));

	/** Clock of a duel, 5 times a second. */
	function tick() {
		const p = performance.now();
		if (!held()) T += Math.min(1500, p - lastP);
		lastP = p;
		if (!V || (mode === 'ai' && held())) return;
		if (mode === 'ai') bot.step();
		if (!V) return;
		paint();
		const t = now();
		const c = $('[data-clock]');
		if (c && E && V.phase === 'dress') {
			const s = Math.max(0, Math.ceil((V.until - t) / 1000));
			if (c._s !== s) {
				c._s = s;
				c.textContent = fa(s);
				c.classList.toggle('is-hot', s <= 10);
				if (s <= 5 && s > 0) api.sfx('type');
			}
			if (s <= 0) ready();
			else if (mode === 'online' && !E.sent && p - draft[1] > 7000) {
				const code = encode(E.look);
				if (code !== draft[0]) sendMove({ a: 'look', r: V.round, l: code, ok: 0 });
				draft = [code, p];
			}
		}
		if (mode !== 'online' || !ui.room || !ui.room.view) return;
		const o = ui.room.view.players.find((x) => x.seat !== ui.room.view.seat);
		if (o && P[1]) P[1].off = !o.online || o.left;
		root.classList.toggle('is-offline', ui.room.fails >= 2);
		// deadlines are applied by whoever is awake (seat 1 a little later, so they rarely collide)
		const due = V.phase === 'dress' ? V.until + 3100 : V.until + 100;
		if (!V.over && t > due + ui.room.view.seat * 500 && p - lastTick > 1500 && !sending) {
			lastTick = p;
			sending = true;
			ui.room.move({ a: 'tick' }).catch(() => {}).then(() => (sending = false));
		}
	}

	/* ================================================================== *
	 * «عکس استایل»
	 * ================================================================== */
	const load = (src) => new Promise((ok, no) => {
		const i = new Image();
		i.onload = () => ok(i);
		i.onerror = no;
		i.src = src;
	});
	const picture = async (code, t) => {
		await loadFont();
		const c = document.createElement('canvas');
		c.width = 1080;
		c.height = 1350;
		const x = c.getContext('2d');
		const W = 1080, S = 1180, bg = await load(sceneUrl(t));
		x.drawImage(bg, 0, S - (W * 760) / 600, W, (W * 760) / 600);
		const fh = 1010, fw = (fh * 204) / 440;
		const doll = figure(parse(code), { mood: 1 }).replace('<svg ', `<svg width="${fw * 2}" height="${fh * 2}" `);
		x.drawImage(await load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(doll)}`), (W - fw) / 2, S - 108 - fh, fw, fh);
		x.fillStyle = '#fff8f3';
		x.fillRect(0, S, W, 1350 - S);
		row(t)[4].forEach((k, i) => {
			x.fillStyle = D.colors[k][1];
			x.beginPath();
			x.arc(96 + i * 62, 1294, 25, 0, 7);
			x.fill();
		});
		x.direction = 'rtl';
		x.textAlign = 'right';
		x.fillStyle = '#4b3358';
		let size = 62;
		do x.font = `900 ${size}px ${FONT}`;
		while (x.measureText(row(t)[0]).width > 940 && (size -= 4) > 30);
		x.fillText(row(t)[0], 1010, 1252);
		x.font = `700 34px ${FONT}`;
		x.fillStyle = '#7d6688';
		x.fillText('استایل روز در کارکید', 1010, 1312);
		x.direction = 'ltr';
		x.textAlign = 'left';
		x.fillText('kmpr.ir/games', 290, 1305);
		return new Promise((ok) => c.toBlob(ok, 'image/png'));
	};
	/** «قبل و بعد» of a customer: r = { b, l, name, title }. */
	const beforeAfter = async (r) => {
		await loadFont();
		const c = document.createElement('canvas');
		c.width = 1080;
		c.height = 1350;
		const x = c.getContext('2d');
		const bg = await load(placeUrl('shop')), fh = 900, fw = (fh * 204) / 440;
		x.direction = 'rtl';
		x.textAlign = 'center';
		for (const [k, code, mood, label] of [[1, r.b, 2, 'قبل'], [0, r.l, 1, 'بعد']]) {
			const x0 = k ? 540 : 0;
			x.save();
			x.beginPath();
			x.rect(x0, 0, 540, 1130);
			x.clip();
			if (k) x.filter = 'saturate(.35)';
			x.drawImage(bg, x0 + 270 - 450, -10, 900, 1140);
			x.filter = 'none';
			const doll = figure(parse(code), { mood }).replace('<svg ', `<svg width="${fw * 2}" height="${fh * 2}" `);
			x.drawImage(await load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(doll)}`), x0 + 270 - fw / 2, 1128 - 96 - fh, fw, fh);
			x.restore();
			x.fillStyle = k ? '#fff8f3' : '#c9396b';
			x.beginPath();
			x.roundRect ? x.roundRect(x0 + 190, 34, 160, 76, 38) : x.rect(x0 + 190, 34, 160, 76);
			x.fill();
			x.fillStyle = k ? '#755f80' : '#fff';
			x.font = `900 42px ${FONT}`;
			x.fillText(label, x0 + 270, 87);
		}
		x.fillStyle = '#fff8f3';
		x.fillRect(0, 1130, 1080, 220);
		x.fillRect(536, 0, 8, 1130);
		x.fillStyle = '#4b3358';
		let size = 56;
		const words = `${r.name}، ${r.title}`;
		do x.font = `900 ${size}px ${FONT}`;
		while (x.measureText(words).width > 960 && (size -= 3) > 28);
		x.fillText(words, 540, 1228);
		x.font = `700 34px ${FONT}`;
		x.fillStyle = '#755f80';
		x.fillText('استایل روز در کارکید', 700, 1296);
		x.direction = 'ltr';
		x.fillText('kmpr.ir/games', 330, 1296);
		return new Promise((ok) => c.toBlob(ok, 'image/png'));
	};
	const photo = async (b, cust) => {
		const last = V && V.hist[V.hist.length - 1];
		const [code, t] = last ? [last.l[0], last.t] : mode === 'help' ? [encode(H3.look), H3.row] : [mem.draft, theme()];
		if (!cust && !parse(code)) return;
		b.disabled = true;
		try {
			const blob = await (cust ? beforeAfter(cust) : picture(code, t));
			const file = new File([blob], 'karcade-style.png', { type: 'image/png' });
			if (api.touch && navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], text: cust ? `قبل و بعدِ ${cust.name}\nkmpr.ir/games` : `استایل من برای «${row(t)[0]}»\nkmpr.ir/games` });
			else {
				const a = document.createElement('a');
				a.href = URL.createObjectURL(blob);
				a.download = 'karcade-style.png';
				a.click();
				setTimeout(() => URL.revokeObjectURL(a.href), 4000);
				api.toast(cust ? 'عکس ذخیره شد' : 'عکس استایلت ذخیره شد');
			}
		} catch (e) {
			if (!e || e.name !== 'AbortError') api.toast('عکس ساخته نشد. دوباره بزن.', 'warn');
		}
		b.disabled = false;
	};

	/* ---------- events ---------- */
	L.on(root, 'click', (e) => {
		const b = e.target.closest('[data-do]');
		if (!b && show && !scr.includes(':0:')) return show.cheer(e.clientX, e.clientY);
		if (!b || b.disabled) return;
		const k = Number(b.dataset.k);
		const act = b.dataset.do;
		if (['wear', 'none', 'col', 'pat', 'hair', 'hc', 'skin', 'magic', 'undo'].includes(act)) {
			if (!E || E.sent) return;
			rustle();
		} else if (act !== 'vote') api.sfx('click');
		if (act === 'wear') {
			fly(b, E.tab);
			wear(k);
		}
		else if (act === 'none') change((l) => (l[E.tab] = null));
		else if (act === 'col') change(() => target() && (target().c = k), E.tab);
		else if (act === 'pat') change(() => target() && (target().p = k), E.tab);
		else if (act === 'hair' || act === 'hc' || act === 'skin') change((l) => (l[act] = k), act);
		else if (act === 'undo') undo();
		else if (act === 'magic') magic();
		else if (act === 'tab') {
			E.tab = b.dataset.s;
			if (E.tab === 'A' && !E.look.A.some((a) => a.i === E.acc) && E.look.A.length) E.acc = E.look.A[0].i;
			tray(true);
		} else if (act === 'done') mode === 'shop' ? shop.ready() : mode === 'solo' ? finishLook() : mode === 'help' ? helpLook(E.look) : ready();
		else if (shop.act(act, k, b)) return;
		else if (act === 'skip') show && show.skip();
		else if (act === 'home') home();
		else if (act === 'solo') solo();
		else if (act === 'help') help();
		else if (act === 'h-place' || act === 'h-sky' || act === 'h-fav') {
			const q = mem.help;
			q[act.slice(2)] = act === 'h-fav' && q.fav === k ? -1 : k;
			memSave();
			root.querySelectorAll(`[data-do="${act}"]`).forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.k) === q[act.slice(2)])));
		} else if (act === 'h-go') helpSets(true);
		else if (act === 'h-sets') helpSets();
		else if (act === 'h-pick') helpLook(H3.sets[k]);
		else if (act === 'h-edit') {
			scr = '';
			studio('help', H3.row, copy(H3.look), { back: 'h-look' });
		} else if (act === 'h-look') helpLook(H3.look);
		else if (act === 'edit') {
			scr = '';
			studio('solo', theme(), todays() || basic());
		} else if (act === 'send') send(b);
		else if (act === 'finish') {
			const r = score(parse(mem.draft), theme());
			api.over({ score: r.total * 5, meta: { result: 'win', summary: `استایل «${row(theme())[0]}»، ${fa(r.total)} از ${fa(100)}` } });
		} else if (act === 'photo') photo(b);
		else if (act === 'runway' || act === 'rw-now') runway();
		else if (act === 'rw-top') topList();
		else if (act === 'vote') vote(k);
		else if (act === 'duel') ui.menu();
		else if (act === 'next') move({ a: 'next', r: V.round });
		else if (act === 'submit') api.over({ score: points(), meta: { result: V.winner === 0 ? 'win' : V.winner === 'draw' ? 'draw' : 'loss', summary: V.winner === 0 ? 'دوئل را بردی' : V.winner === 'draw' ? 'دوئل مساوی شد' : 'این دوئل را باختی' } });
		else if (act === 'rematch' && ui.room) {
			b.disabled = true;
			ui.room.rematch();
		} else if (act === 'leave') ui.menu();
		else if (act === 'fresh') {
			ui.menu();
			matchMenu.quick();
		}
	});
	L.on(root, 'change', (e) => {
		if (!e.target.matches('[data-own]')) return;
		mem.help.own = e.target.value;
		memSave();
	});
	L.on(root, 'submit', (e) => {
		if (!e.target.matches('[data-nick]')) return;
		e.preventDefault();
		const n = e.target.elements.nick.value.trim().slice(0, 24);
		if (!n) return;
		store.set('nickname', n);
		send(e.target.querySelector('button'));
	});
	// a mouse wheel moves the shelves sideways
	L.on(root, 'wheel', (e) => {
		const row = e.target.closest('[data-row]');
		if (!row || row.scrollWidth <= row.clientWidth + 1 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
		e.preventDefault();
		row.scrollBy({ left: -e.deltaY, behavior: 'instant' });
	}, { passive: false });
	L.on(window, 'keydown', (e) => {
		if (!api.running || ui.layerOpen || e.target.closest('input, textarea')) return;
		if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && E && !E.sent) {
			e.preventDefault();
			undo();
		} else if (scr === 'runway' && pair && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
			e.preventDefault();
			vote(e.key === 'ArrowRight' ? 0 : 1);
		}
	});

	const inst = {
		noAutoPause: true,
		start(opts = {}) {
			lastP = performance.now();
			const type = opts.mode && opts.mode.type;
			if (opts.join) return ui.start(opts);
			if (ui.mode) ui.menu(); // «تغییر حالت» after a duel: that duel is over
			ui.hideLayer();
			if (type === 'shop') return shop.act('shop');
			if (type === 'solo') return solo();
			if (type === 'runway') return runway();
			if (type === 'help') return help();
			if (type === 'ai') return ui.start(opts);
			return home();
		},
		pause() {
			lastP = performance.now();
		},
		resume() {
			lastP = performance.now();
		},
		serialize: () => (mode === 'ai' && bot ? { s: bot.s, T, level, look: E ? encode(E.look) : '' } : null),
		restore(d) {
			if (!d || !d.s || mode !== 'ai') return;
			T = d.T;
			lastP = performance.now();
			if (d.s.phase === 'dress' && !d.s.ready[0] && d.look) d.s.look[0] = d.look;
			bot = createBot(level, now, onBot, d.s);
			scr = '';
			onBot();
		},
		destroy() {
			dead = true;
			clearInterval(loop);
			timers.forEach(clearTimeout);
			L.off();
			mo.disconnect();
			ui.destroy();
			root.remove();
			stage.classList.remove('st-stage');
		},
		// read-only hook for the QC tests
		_dbg: { get scr() { return scr; }, get mode() { return mode; }, get V() { return V; }, get E() { return E; }, get pair() { return pair; }, get P() { return P; }, shop },
	};
	stage.kmprDebug = inst;
	return inst;
}
