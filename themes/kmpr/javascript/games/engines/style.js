/**
 * «استایل روز» — a daily styling theme, a runway with votes, and a duel.
 *   style-data.js wardrobe + themes · style-rules.js codes, scoring, stylist · style-art.js drawing · inc/games-style.php server
 *
 * Screens: home → studio → note (daily look) · runway (vote / yesterday) · duel (match.js: robot or online).
 * Duel: online = server view, robot = createBot() with the same view, so one renderer serves both (0 = me, 1 = opponent).
 * The robot's clock stands still while the menu is open or the tab is hidden; online follows the server clock.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { api as rest } from '../lib/api.js';
import { store } from '../lib/store.js';
import { fa, esc, h, listeners, loadFont, FONT } from '../lib/util.js';
import { DATA as D } from './style-data.js';
import { CLOTH, needs, encode, parse, score, note, suggest, dayOf, themeOf } from './style-rules.js';
import { figure, scene, swatch } from './style-art.js';

export const achievements = CATALOG.style.achievements;

const DRESS = 90000;
const INTRO = 3500;
const BOTS = {
	easy: { tries: 1, x: 1, t: [30000, 60000], name: 'ربات تازه‌کار', hue: 42 },
	medium: { tries: 5, x: 1.5, t: [26000, 55000], name: 'ربات خوش‌پوش', hue: 172 },
	hard: { tries: 40, x: 2, t: [22000, 48000], name: 'ربات طراح', hue: 8 },
};
const TABS = [['T', 'بلوز'], ['D', 'مانتو و پیراهن'], ['B', 'شلوار و دامن'], ['O', 'کت و پالتو'], ['H', 'شال و کلاه'], ['S', 'کفش'], ['G', 'کیف'], ['A', 'زیورآلات'], ['F', 'چهره و مو']];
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
	ok: svg('<path d="m5 12.500 4.500 4.500L19 7.500"/>'),
};
const bdi = (s) => `<bdi>${esc(s)}</bdi>`;
const sum = (l) => l.reduce((a, b) => a + b, 0);
const BASIC = { skin: 1, hair: 0, hc: 1, T: { i: 0, c: 0, p: 0 }, B: { i: 0, c: 5, p: 0 }, O: null, D: null, H: { i: 0, c: 2, p: 0 }, S: { i: 2, c: 3 }, G: null, A: [] };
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
	let mode = null; // null | 'solo' | 'runway' | 'ai' | 'online'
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
	const dots = (t) => `<span class="st-dots" aria-label="رنگ‌های پیشنهادی: ${D.themes[t][4].map((c) => D.colors[c][0]).join('، ')}">${D.themes[t][4].map((c) => `<i style="background:${D.colors[c][1]}"></i>`).join('')}</span>`;
	const chips = (t) => `<span class="st-tags">${[WEATHER[D.themes[t][2]], ...[...D.themes[t][3]].map((x) => TAG[x])].map((x) => `<i>${x}</i>`).join('')}</span>`;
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
		const [title, , , , , , hint] = D.themes[t];
		go('home', `<div class="st-pic">${scene(t, 'st-scene')}${figure(mine || suggest(t, 30, myFace(), seeded(today())), { cls: 'st-fig' })}</div>
			<div class="st-side">
				<p class="st-kick">موضوع امروز${dots(t)}</p>
				<h2 class="st-title">${title}</h2>
				<p class="st-hint">${hint}</p>
				${btn('solo', mine ? 'ادامه استایل امروز' : 'یک استایل بساز', 'is-main')}
				<div class="st-two">
					<button type="button" class="st-card" data-do="runway"><b>رانوی</b><span>به استایل‌های امروز رأی بده</span></button>
					<button type="button" class="st-card" data-do="duel"><b>دوئل استایل</b><span>با یک دوست یا ربات، ۹۰ ثانیه وقت</span></button>
				</div>
			</div>`, 'st-split st-home');
	}
	/** The same picture for a whole day. */
	const seeded = (n) => {
		let s = (n * 7919 + 1) % 2147483647;
		return () => (s = (s * 48271) % 2147483647) / 2147483647;
	};

	/* ================================================================== *
	 * Studio (daily look and duel)
	 * ================================================================== */
	function studio(key, t, look, { duel = false } = {}) {
		const [title, , , , , , hint] = D.themes[t];
		if (!go(`studio:${key}`, `<div class="st-pic">
				${scene(t, 'st-scene')}
				<div class="st-top">${duel ? `<b class="st-clock" data-clock aria-hidden="true"></b>` : backBtn}<div class="st-theme"><b>${title}</b><span>${hint}</span></div>${dots(t)}${chips(t)}</div>
				<div class="st-figbox" data-fig></div>
				<div class="st-tools"><button type="button" class="st-ic" data-do="undo" aria-label="یک قدم برگشت">${IC.undo}</button><button type="button" class="st-ic st-ic--wide" data-do="magic">${IC.magic}<span>یه پیشنهاد بده</span></button></div>
				${btn('done', duel ? 'آماده‌ام' : 'تمام شد', 'is-main st-done')}
			</div>
			<div class="st-tray">
				<div class="st-tabs" role="tablist" aria-label="کمد لباس" data-row="tabs">${TABS.map(([s, n]) => `<button type="button" role="tab" data-do="tab" data-s="${s}">${n}</button>`).join('')}</div>
				<div class="st-items" data-row="items"></div>
				<p class="st-cap" data-cap aria-live="polite"></p>
				<div class="st-cols" data-row="cols"></div>
				<div class="st-pats" data-row="pats"></div>
			</div>`, 'st-split st-studio')) return;
		E = { t, look, hist: [], tab: look.D && !look.T ? 'D' : 'T', acc: 0, memo: { T: look.T || BASIC.T, B: look.B || BASIC.B, D: look.D || { i: 0, c: 15, p: 0 }, O: look.O || { i: 0, c: 6, p: 0 }, G: look.G || { i: 2, c: 3 } } };
		draw();
		tray(true);
	}
	const draw = () => {
		$('[data-fig]').innerHTML = figure(E.look, { cls: 'st-fig' });
		$('[data-do="undo"]').disabled = !E.hist.length;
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
			cols = D.colors.map(([n, c], i) => `<button type="button" class="st-col${cur && cur.c === i ? ' is-on' : ''}${D.themes[E.t][4].includes(i) ? ' is-hint' : ''}" data-do="col" data-k="${i}" aria-pressed="${!!cur && cur.c === i}" aria-label="${n}" title="${n}" ${cur ? '' : 'disabled'}><i style="background:${c}"></i></button>`).join('');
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
	const change = (fn) => {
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
		changed();
	};
	const changed = () => {
		draw();
		tray();
		if (mode === 'solo') {
			mem.day = today();
			mem.draft = encode(E.look);
		}
		mem.me = { skin: E.look.skin, hair: E.look.hair, hc: E.look.hc };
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
	});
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
	const bars = (r) => [['موضوع', r.theme, 45], ['رنگ', r.color, 35], ['تعادل', r.balance, 20]].map(([n, v, m]) => `<div class="st-bar"><span>${n}</span><i><b style="--p:${(v / m).toFixed(3)}"></b></i><em>${fa(v)} از ${fa(m)}</em></div>`).join('');
	const verdict = (l, t, sent) => {
		const r = score(l, t);
		const n = note(l, t, r);
		const g = r.total >= 90 ? 'عالی شد' : r.total >= 78 ? 'خیلی خوب' : r.total >= 62 ? 'خوب است' : 'جای کار دارد';
		go('note', `<div class="st-pic">${scene(t, 'st-scene')}${figure(l, { cls: 'st-fig' })}</div>
			<div class="st-side">
				<p class="st-kick">نظر استایلیست برای «${D.themes[t][0]}»</p>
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
		const r = verdict(l, t, mem.sent === `${today()}:${mem.draft}`);
		api.sfx(r.total >= 78 ? 'level' : 'coin');
		api.unlock('first_look');
		if (r.total >= 90) api.unlock('sharp');
		if (mem.days.length >= 3) api.unlock('three_days');
	};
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
	const crowd = `<svg class="st-crowd" viewBox="0 0 1600 44" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${Array.from({ length: 66 }, (_, i) => `<path d="M${i * 25 - 12} 44q0-16 13-17a9 9 0 1 1 8 0q13 1 13 17z" opacity="${i % 2 ? 1 : 0.8}"/>`).join('')}</svg>`;
	const tabs = (on) => `<div class="st-seg" role="tablist">${[['now', 'امروز'], ['top', 'برترین‌های دیروز']].map(([k, n]) => `<button type="button" role="tab" data-do="rw-${k}" aria-selected="${k === on}">${n}</button>`).join('')}</div>`;
	const rwHead = (on, t) => `<div class="st-rwtop">${backBtn}${tabs(on)}</div><p class="st-rwq">${t === null ? '' : `<b>${D.themes[t][0]}</b>`}<span data-q></span></p>`;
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
		$('.st-rwq b').textContent = D.themes[res.theme][0];
		const mine = res.mine;
		foot.innerHTML = mine ? (mine.seen ? `استایل تو را تا حالا ${fa(mine.seen)} نفر دیده‌اند؛ رتبه‌ات فردا معلوم می‌شود.` : 'استایل تو روی رانوی است؛ رتبه‌ات فردا معلوم می‌شود.') : '';
		if (!res.pair) {
			q.textContent = '';
			box.innerHTML = `<div class="st-empty">${mine ? figure(parse(mine.look), { cls: 'st-fig' }) : ''}<p>${res.votes ? 'همه استایل‌های این ساعت را دیدی. بعداً سر بزن، شاید تازه‌ها رسیده باشند.' : 'هنوز استایلی روی رانوی نیست.'}</p>${mine ? btn('rw-top', 'برترین‌های دیروز') : btn('solo', 'استایل خودت را بساز', 'is-main')}</div>`;
			return;
		}
		pair = res.pair;
		q.textContent = 'کدام به موضوع بیشتر می‌آید؟';
		const card = (x, k) => `<button type="button" class="st-cand" data-do="vote" data-k="${k}" aria-label="استایل ${k ? 'سمت چپ' : 'سمت راست'}${x.shop ? '، ویترین کارکید' : ''}">${figure(parse(x.look), { cls: 'st-fig' })}<span class="st-by${x.shop ? ' is-shop' : ''}" data-by>${x.shop ? 'ویترین کارکید' : 'یک بازیکن'}</span></button>`;
		box.innerHTML = `${card(pair.a, 0)}${card(pair.b, 1)}${crowd}`;
	};
	const vote = async (k) => {
		if (!pair) return;
		const p = pair;
		pair = null;
		api.sfx('flip');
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
		$('.st-rwq').innerHTML = `<b>${D.themes[res.theme][0]}</b><span>موضوع دیروز</span>`;
		const me = res.me;
		const line = me ? `<p class="st-mine">${me.rank ? `استایل تو رتبه ${fa(me.rank)} از ${fa(me.of)} شد؛ ${fa(me.wins)} رأی از ${fa(me.seen)} نفر.` : 'استایل دیروزت رأی نگرفت؛ دیروز کسی به آن نرسید.'}</p>` : '';
		box.innerHTML = res.rows.length
			? `${line}<ol class="st-top10">${res.rows.map((r, i) => `<li class="${r.me ? 'is-me' : ''}"><em>${fa(i + 1)}</em>${figure(parse(r.look), { cls: 'st-fig', shadow: false })}<b>${bdi(r.nick)}</b><span>${fa(r.wins)} رأی از ${fa(r.seen)}</span></li>`).join('')}</ol>`
			: `<div class="st-empty">${line}${figure(suggest(res.theme, 60, {}, seeded(res.day)), { cls: 'st-fig' })}<p>دیروز استایلی رأی نگرفت؛ این پیشنهاد استایلیست کارکید برای آن موضوع است.</p>${btn('solo', 'یک استایل بساز', 'is-main')}</div>`;
	};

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
			go(`wait:${k}`, () => `<div class="st-pic">${scene(V.theme, 'st-scene')}${figure(parse(V.mine) || basic(), { cls: 'st-fig' })}</div><div class="st-side"><p class="st-kick">استایل تو آماده است</p><p class="st-title" data-wait></p><p class="st-hint" data-left></p></div>`, 'st-split');
			$('[data-wait]').textContent = P[1].off ? 'ارتباط حریف قطع شده' : `${P[1].name} هنوز جلوی کمد است…`;
			$('[data-left]').textContent = `تا ${fa(Math.max(0, Math.ceil((V.until - t) / 1000)))} ثانیه دیگر هر دو استایل را می‌بینید.`;
			return null;
		}
		if (t < V.at) {
			const [title, , , , , , hint] = D.themes[V.theme];
			go(`intro:${k}`, () => `<div class="st-intro">${scene(V.theme, 'st-scene')}<div><p class="st-vs">${P[0].av}<b>${bdi(P[0].name)}</b><i>${fa(V.wins[0])}</i><i>${fa(V.wins[1])}</i><b>${bdi(P[1].name)}</b>${P[1].av}</p><p class="st-kick">موضوع ${fa(V.round + 1)} از ${fa(3)}</p><h2 class="st-title">${title}</h2><p class="st-hint">${hint}</p>${chips(V.theme)}<p class="st-hint">۹۰ ثانیه وقت داری</p></div></div>`, 'st-full');
			return null;
		}
		if (scr !== `studio:${k}`) {
			studio(k, V.theme, parse(V.mine) || basic(), { duel: true });
			draft = [encode(E.look), performance.now()];
		}
		return null;
	};
	const paintShow = () => {
		const h0 = V.hist[V.hist.length - 1];
		const key = `show:${V.m}:${V.hist.length}:${V.over ? 1 : 0}`;
		const fresh = go(key, () => {
			const quit = V.forfeit === 0 ? 'از بازی بیرون رفتی.' : V.forfeit === 1 ? `${bdi(P[1].name)} از بازی بیرون رفت.` : '';
			const head = V.over ? (V.winner === 'draw' ? 'دوئل مساوی شد' : V.winner === 0 ? 'دوئل را بردی!' : 'این دوئل را باختی') : h0.w === null ? 'این موضوع مساوی شد' : h0.w === 0 ? 'این موضوع مال تو شد' : `این موضوع مال ${bdi(P[1].name)} شد`;
			const side = (x) => {
				const l = parse(h0.l[x]);
				const r = l && score(l, h0.t);
				return `<div class="st-cand st-cand--duel${h0.w === x ? ' is-win' : ''}">${l ? figure(l, { cls: 'st-fig' }) : '<p class="st-hint">به موقع نرسید</p>'}<div class="st-res"><b>${bdi(P[x].name)}</b><strong>${fa(h0.s[x])}</strong>${r ? `<div class="st-bars">${bars(r)}</div>` : ''}</div></div>`;
			};
			const l0 = h0 && parse(h0.l[0]);
			return `<div class="st-shead"><p class="st-kick">${h0 ? D.themes[h0.t][0] : ''}<span class="st-wins">${fa(V.wins[0])} : ${fa(V.wins[1])}</span></p><h2 class="st-title">${head}</h2>${quit ? `<p class="st-hint">${quit}</p>` : l0 ? `<p class="st-hint">${note(l0, h0.t).tip}</p>` : ''}</div>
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
	const toImage = (s, w, hh) => new Promise((ok, no) => {
		const i = new Image();
		i.onload = () => ok(i);
		i.onerror = no;
		i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.replace('<svg ', `<svg width="${w}" height="${hh}" `))}`;
	});
	const picture = async (code, t) => {
		await loadFont();
		const c = document.createElement('canvas');
		c.width = 1080;
		c.height = 1350;
		const x = c.getContext('2d');
		x.drawImage(await toImage(scene(t), 1080, 1130), 0, 0);
		x.drawImage(await toImage(figure(parse(code)), 414, 1096), 333, 26);
		x.fillStyle = '#221e1c';
		x.fillRect(0, 1130, 1080, 220);
		D.themes[t][4].forEach((k, i) => {
			x.fillStyle = D.colors[k][1];
			x.fillRect(70 + i * 58, 1258, 46, 46);
		});
		x.direction = 'rtl';
		x.textAlign = 'right';
		x.fillStyle = '#f6f0e4';
		let size = 62;
		do x.font = `900 ${size}px ${FONT}`;
		while (x.measureText(D.themes[t][0]).width > 940 && (size -= 4) > 30);
		x.fillText(D.themes[t][0], 1010, 1222);
		x.font = `700 34px ${FONT}`;
		x.fillStyle = '#d9cdb8';
		x.fillText('استایل روز در کارکید', 1010, 1294);
		x.direction = 'ltr';
		x.textAlign = 'left';
		x.fillText('kmpr.ir/games', 270, 1294);
		return new Promise((ok) => c.toBlob(ok, 'image/png'));
	};
	const photo = async (b) => {
		const last = V && V.hist[V.hist.length - 1];
		const [code, t] = last ? [last.l[0], last.t] : [mem.draft, theme()];
		if (!parse(code)) return;
		b.disabled = true;
		try {
			const blob = await picture(code, t);
			const file = new File([blob], 'karcade-style.png', { type: 'image/png' });
			if (api.touch && navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], text: `استایل من برای «${D.themes[t][0]}»\nkmpr.ir/games` });
			else {
				const a = document.createElement('a');
				a.href = URL.createObjectURL(blob);
				a.download = 'karcade-style.png';
				a.click();
				setTimeout(() => URL.revokeObjectURL(a.href), 4000);
				api.toast('عکس استایلت ذخیره شد');
			}
		} catch (e) {
			if (!e || e.name !== 'AbortError') api.toast('عکس ساخته نشد. دوباره بزن.', 'warn');
		}
		b.disabled = false;
	};

	/* ---------- events ---------- */
	L.on(root, 'click', (e) => {
		const b = e.target.closest('[data-do]');
		if (!b || b.disabled) return;
		const k = Number(b.dataset.k);
		const act = b.dataset.do;
		if (['wear', 'none', 'col', 'pat', 'hair', 'hc', 'skin', 'magic', 'undo'].includes(act)) {
			if (!E || E.sent) return;
			rustle();
		} else if (act !== 'vote') api.sfx('click');
		if (act === 'wear') wear(k);
		else if (act === 'none') change((l) => (l[E.tab] = null));
		else if (act === 'col') change(() => target() && (target().c = k));
		else if (act === 'pat') change(() => target() && (target().p = k));
		else if (act === 'hair' || act === 'hc' || act === 'skin') change((l) => (l[act] = k));
		else if (act === 'undo') undo();
		else if (act === 'magic') change((l) => Object.assign(l, suggest(E.t, 8, { skin: l.skin, hair: l.hair, hc: l.hc })));
		else if (act === 'tab') {
			E.tab = b.dataset.s;
			if (E.tab === 'A' && !E.look.A.some((a) => a.i === E.acc) && E.look.A.length) E.acc = E.look.A[0].i;
			tray(true);
		} else if (act === 'done') mode === 'solo' ? finishLook() : ready();
		else if (act === 'home') home();
		else if (act === 'solo') solo();
		else if (act === 'edit') {
			scr = '';
			studio('solo', theme(), todays() || basic());
		} else if (act === 'send') send(b);
		else if (act === 'finish') {
			const r = score(parse(mem.draft), theme());
			api.over({ score: r.total * 5, meta: { result: 'win', summary: `استایل «${D.themes[theme()][0]}»، ${fa(r.total)} از ${fa(100)}` } });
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
			if (type === 'solo') return solo();
			if (type === 'runway') return runway();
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
		_dbg: { get scr() { return scr; }, get mode() { return mode; }, get V() { return V; }, get E() { return E; }, get pair() { return pair; }, get P() { return P; } },
	};
	stage.kmprDebug = inst;
	return inst;
}
