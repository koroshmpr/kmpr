/**
 * «حافظه استک» — memory pairs for developers.
 * Levels 1–2: identical tech pairs. Level 3+: match a tool with its file extension / command
 * (levels 3–4 keep the brand tint on the extension card as a hint, from level 5 it is neutral).
 * Every level opens with a peek; leftover time becomes bonus; the run ends when the clock hits zero.
 */
import { CATALOG } from '../catalog.js';
import { fa, esc, listeners, shuffle } from '../lib/util.js';

export const achievements = CATALOG['stack-memory'].achievements;

const MAX_SCORE = 100000; // server caps: inc/games.php kmpr_game_engines()
const MAX_PPS = 380;

/* ---------- card art: 48×48 inline SVG ---------- */
const txt = (s, y, size, fill, extra = '') => `<text x="24" y="${y}" font-size="${size}" font-weight="900" text-anchor="middle" fill="${fill}" ${extra}>${s}</text>`;
const tile = (s, bg, fg) => `<rect x="5" y="5" width="38" height="38" rx="7" fill="${bg}"/>${txt(s, 35, 21, fg)}`;
const shield = (n, a, b) => `<path d="M7 5h34l-3.2 32.5L24 43l-13.8-5.5z" fill="${a}"/><path d="M24 8.5h13.2l-2.5 26.6L24 39.5z" fill="${b}"/>${txt(n, 32, 22, '#fff')}`;
const SNAKE = 'M23.6 6c-8.8 0-8.6 3.9-8.6 3.9v5.6h9v1.6H11.3S5 16.4 5 24.6s5.4 8 5.4 8H14v-4.8s-.2-5.6 5.5-5.6H28s5.3.1 5.3-5.2v-6.4S34 6 23.6 6z';
const WAVE = 'M27 0c-7.2 0-11.7 3.6-13.5 10.8 2.7-3.6 5.85-4.95 9.45-4.05 2.05.5 3.5 2 5.15 3.65 2.65 2.7 5.7 5.8 12.4 5.8 7.2 0 11.7-3.6 13.5-10.8-2.7 3.6-5.85 4.95-9.45 4.05-2.05-.5-3.5-2-5.15-3.65C36.75 3.1 33.7 0 27 0z';
const BRACE = 'M18 7c-6 0-7 3-7 8s0 8-5 9c5 1 5 4 5 9s1 8 7 8';

// [name, colour, extension/command, art, is a command]
const TECH = [
	['JavaScript', '#f7df1e', '.js', tile('JS', '#f7df1e', '#1c1a05')],
	['TypeScript', '#5b9bdf', '.ts', tile('TS', '#3178c6', '#fff')],
	['Python', '#6ea8dc', '.py', `<path d="${SNAKE}" fill="#4b8bbe"/><path d="${SNAKE}" transform="rotate(180 24 24)" fill="#ffd43b"/><circle cx="19.5" cy="10.8" r="1.8" fill="#fff"/><circle cx="28.5" cy="37.2" r="1.8" fill="#fff"/>`],
	['PHP', '#9a9edb', '.php', `<ellipse cx="24" cy="24" rx="21" ry="13" fill="#777bb4"/>${txt('php', 29, 15, '#fff', 'font-style="italic"')}`],
	['HTML', '#f0714d', '<html>', shield('5', '#d4431b', '#ef652a')],
	['CSS', '#5c8df6', '.css', shield('3', '#1f54d6', '#3c7bf5')],
	['Sass', '#dc7fae', '.scss', `<circle cx="24" cy="24" r="19" fill="#cd6799"/>${txt('S', 34, 29, '#fff', 'font-style="italic" font-family="Georgia,serif"')}`],
	['Git', '#f4694f', 'git commit', '<rect x="9" y="9" width="30" height="30" rx="5" transform="rotate(45 24 24)" fill="#f05032"/><path d="M22 14v20M22 19c1 5 9 3 9 9" stroke="#fff" stroke-width="2.6" fill="none"/><g fill="#fff"><circle cx="22" cy="14" r="3.2"/><circle cx="22" cy="34" r="3.2"/><circle cx="31" cy="28" r="3.2"/></g>', 1],
	['Node.js', '#7cbf69', 'npm install', `<path d="M24 4l17.3 10v20L24 44 6.7 34V14z" fill="#4f8f40"/><path d="M24 4l17.3 10v20L24 44z" fill="#67ad55"/>${txt('N', 32, 22, '#fff')}`, 1],
	['React', '#61dafb', '.jsx', '<g fill="none" stroke="#61dafb" stroke-width="2.4"><ellipse cx="24" cy="24" rx="19.5" ry="7.6"/><ellipse cx="24" cy="24" rx="19.5" ry="7.6" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="19.5" ry="7.6" transform="rotate(120 24 24)"/></g><circle cx="24" cy="24" r="4" fill="#61dafb"/>'],
	['Vue', '#54c794', '.vue', '<path d="M3 8h9l12 20.5L36 8h9L24 43.5z" fill="#42b883"/><path d="M12 8h7.5L24 15.5 28.5 8H36L24 28.5z" fill="#1f6b52"/>'],
	['Docker', '#4aa9f2', 'Dockerfile', '<path d="M3 25h34c1-4 3-5 7-3-1 3-3 4-6 4-3 9-10 14-19 14C9 40 3 35 3 25z" fill="#2496ed"/><path d="M8 18h5v5H8zM14.5 18h5v5h-5zM21 18h5v5h-5zM27.5 18h5v5h-5zM14.5 11.5h5v5h-5zM21 11.5h5v5h-5zM21 5h5v5h-5z" fill="#7cc4fa"/><circle cx="12" cy="31" r="1.5" fill="#fff"/>'],
	['SQL', '#f2a63a', 'SELECT *', '<path d="M8 12v24c0 4 7 7 16 7s16-3 16-7V12z" fill="#e38c00"/><path d="M8 20c0 4 7 7 16 7s16-3 16-7M8 28.5c0 4 7 7 16 7s16-3 16-7" fill="none" stroke="#8a4f00" stroke-width="2"/><ellipse cx="24" cy="12" rx="16" ry="7" fill="#ffc061"/>', 1],
	['Markdown', '#cbd5e1', '.md', '<rect x="3.5" y="10.5" width="41" height="27" rx="5" fill="#1e293b" stroke="#cbd5e1" stroke-width="2.4"/><path d="M10 31V18l6 7 6-7v13M34 17v12M28.5 25l5.5 6 5.5-6" fill="none" stroke="#e2e8f0" stroke-width="3" stroke-linejoin="round"/>'],
	['JSON', '#b0e650', '.json', `<g fill="none" stroke="#a3e635" stroke-width="4" stroke-linecap="round"><path d="${BRACE}"/><path d="${BRACE}" transform="matrix(-1 0 0 1 48 0)"/></g><circle cx="24" cy="18" r="2.6" fill="#e2e8f0"/><circle cx="24" cy="30" r="2.6" fill="#e2e8f0"/>`],
	['WordPress', '#58aad0', 'wp-config.php', `<circle cx="24" cy="24" r="19.5" fill="#21759b" stroke="#a9d8ec" stroke-width="2"/>${txt('W', 33, 25, '#fff', 'font-family="Georgia,serif"')}`],
	['Tailwind', '#38bdf8', '@apply', `<g fill="#38bdf8" transform="translate(2.4 11) scale(.8)"><path d="${WAVE}"/><path d="${WAVE}" transform="translate(-13.5 16.2)"/></g>`, 1],
	['Linux', '#fcc624', 'sudo', '<path d="M24 4c-6 0-8 4-8 9 0 6-7 12-7 20 0 7 6 10 15 10s15-3 15-10c0-8-7-14-7-20 0-5-2-9-8-9z" fill="#2b3447" stroke="#94a3b8" stroke-width="1.6"/><path d="M24 19c-5 2-9 8-9 14 0 5 4 7 9 7s9-2 9-7c0-6-4-12-9-14z" fill="#f1f5f9"/><g fill="#fff"><circle cx="20.5" cy="12" r="2.8"/><circle cx="27.5" cy="12" r="2.8"/></g><g fill="#0f172a"><circle cx="21" cy="12.5" r="1.3"/><circle cx="27" cy="12.5" r="1.3"/></g><path d="M19.5 16.5L24 14.5l4.5 2L24 20.5zM8 41c0-4 4-6 7-4l3 5c-2 3-10 3-10-1zM40 41c0-4-4-6-7-4l-3 5c2 3 10 3 10-1z" fill="#fcc624"/>', 1],
	['Go', '#3cc4e4', '.go', '<path d="M2 20h9M5 26h6M2 32h8" stroke="#00add8" stroke-width="2.6" stroke-linecap="round"/><text x="30" y="34" font-size="25" font-weight="900" text-anchor="middle" fill="#3cc4e4" font-style="italic">Go</text>'],
	['Rust', '#dea584', '.rs', `<circle cx="24" cy="24" r="18.5" fill="none" stroke="#dea584" stroke-width="5" stroke-dasharray="3.6 3.66"/><circle cx="24" cy="24" r="15.5" fill="#2a1d18" stroke="#dea584" stroke-width="3"/>${txt('R', 31.5, 21, '#f0c4a8')}`],
];
// Longest unbreakable piece of a label: sets the font size so names never wrap mid-word.
const longest = (v) => Math.max(...v.split(/[ -]/).map((w) => w.length), 5);
const svg = (inner) => `<svg class="sm-ic" viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;
const FILE_ART = svg('<path d="M12 4h16l9 9v31H12z" fill="var(--c)" fill-opacity=".14" stroke="var(--c)" stroke-width="2.4" stroke-linejoin="round"/><path d="M28 4v9h9M18 24h13M18 30h13M18 36h8" fill="none" stroke="var(--c)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>');
const CMD_ART = svg('<rect x="4" y="8" width="40" height="32" rx="6" fill="var(--c)" fill-opacity=".14" stroke="var(--c)" stroke-width="2.4"/><path d="M13 18l7 6-7 6M24 31h10" fill="none" stroke="var(--c)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>');
const BACK_ART = svg('<path d="M15 14L5 24l10 10M33 14l10 10-10 10M28 10l-8 28" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>');

const LEVELS = [
	{ pairs: 6, ext: false },
	{ pairs: 8, ext: false },
	{ pairs: 8, ext: true },
	{ pairs: 10, ext: true },
	{ pairs: 12, ext: true },
];
const conf = (lv) => LEVELS[Math.min(lv, LEVELS.length) - 1];
const levelTime = (lv) => Math.round(conf(lv).pairs * Math.max(2.4, 6.2 - lv * 0.45) + 8);
const peekTime = (lv) => conf(lv).pairs * 2 * Math.max(0.1, 0.235 - lv * 0.015);
const goal = (lv) => (conf(lv).ext ? 'هر ابزار را با پسوند یا دستورش جفت کن' : 'جفت‌های یکسان را پیدا کن');

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.innerHTML = `
	<div class="sm${api.reducedMotion ? ' is-calm' : ''}" data-sm>
		<div class="sm-head">
			<p class="sm-goal" aria-live="polite" data-sm-goal></p>
			<p class="sm-found" data-sm-found></p>
			<div class="sm-bar" aria-hidden="true"><i data-sm-bar></i></div>
			<p class="sm-time" role="timer" aria-label="زمان باقی‌مانده" data-sm-time></p>
		</div>
		<div class="sm-area" data-sm-area><div class="sm-grid" role="group" aria-label="کارت‌های حافظه" data-sm-grid></div></div>
		<div class="sm-fx" aria-hidden="true" data-sm-fx></div>
		<div class="sm-banner" role="status" data-sm-banner hidden></div>
	</div>`;
	const $ = (k) => stage.querySelector(`[data-sm${k}]`);
	const root = $('');
	const area = $('-area');
	const grid = $('-grid');
	const goalEl = $('-goal');
	const foundEl = $('-found');
	const timeEl = $('-time');
	const bar = $('-bar');
	const fx = $('-fx');
	const banner = $('-banner');

	let s = null;
	let cards = [];
	let cols = 0;
	let cur = 0; // keyboard cursor
	let raf = 0;
	let last = 0;
	let looping = false;

	/* ---------- layout: the column count that gives the biggest, card-shaped cells ---------- */
	const layout = () => {
		const n = cards.length;
		const W = area.clientWidth;
		const H = area.clientHeight;
		if (!n || !W || !H) return;
		const gap = Math.min(W, H) < 420 ? 8 : 12;
		const cell = (c) => {
			const r = Math.ceil(n / c);
			const w0 = (W - gap * (c - 1)) / c;
			const h0 = (H - gap * (r - 1)) / r;
			const w = Math.min(w0, h0 * 1.3, 210);
			const h = Math.min(h0, w * 1.4, 220);
			return { c, w: Math.floor(w), h: Math.floor(h), a: w * h };
		};
		let best = null;
		for (let c = 2; c <= 12; c++) {
			if (n % c) continue;
			const k = cell(c);
			if (!best || k.a > best.a * (c > 5 ? 1.15 : 1)) best = k; // a very wide board has to be clearly bigger
		}
		// Players remember positions: keep the current columns on small resizes.
		if (cols && cols !== best.c && n % cols === 0) {
			const k = cell(cols);
			if (k.a > best.a * 0.72 && Math.min(k.w, k.h) >= 48) best = k;
		}
		cols = best.c;
		grid.style.gridTemplateColumns = `repeat(${cols}, ${best.w}px)`;
		grid.style.gridAutoRows = `${best.h}px`;
		grid.style.gap = `${gap}px`;
		grid.style.setProperty('--w', `${best.w}px`);
		grid.style.setProperty('--m', `${Math.min(best.w, best.h)}px`);
	};
	const ro = new ResizeObserver(layout);
	ro.observe(area);

	/* ---------- cards ---------- */
	const text = (c) => TECH[c.t][c.ext ? 2 : 0];
	const label = (c) => {
		const n = `کارت ${fa(c.idx + 1)}`;
		c.el.setAttribute('aria-label', c.done ? `${text(c)}، جفت شد` : c.open ? `${n}: ${text(c)}` : n);
	};
	const setOpen = (c, on) => {
		c.open = on;
		c.el.classList.toggle('is-open', on);
		label(c);
	};
	const markDone = (c) => {
		c.done = true;
		c.el.classList.add('is-done');
		c.el.setAttribute('aria-disabled', 'true');
		setOpen(c, true);
	};
	const newDeck = (lv) => {
		const techs = shuffle(TECH.map((_, i) => i)).slice(0, conf(lv).pairs);
		return shuffle(techs.flatMap((t) => [{ t, ext: false }, { t, ext: conf(lv).ext }]));
	};
	/** deck: [{ t: TECH index, ext }] → DOM, face up when `open` (new elements, so no flip runs). */
	const build = (lv, deck, open) => {
		const hadFocus = grid.contains(document.activeElement);
		grid.innerHTML = '';
		cur = 0;
		cols = 0;
		cards = deck.map((d, idx) => {
			const [, color, , art, cmd] = TECH[d.t];
			const el = document.createElement('button');
			const tint = d.ext && lv >= 5 ? '#aab8cf' : color;
			el.type = 'button';
			el.className = `sm-card${open ? ' is-open' : ''}`;
			el.tabIndex = idx ? -1 : 0;
			el.style.cssText = `--c:${tint};--b:${color};--i:${idx};--n:${longest(TECH[d.t][d.ext ? 2 : 0])}`;
			const c = { t: d.t, ext: !!d.ext, idx, open, done: false, el };
			el.innerHTML = `<span class="sm-inner"><span class="sm-face sm-back">${BACK_ART}</span><span class="sm-face sm-front">${d.ext ? (cmd ? CMD_ART : FILE_ART) : svg(art)}<span class="${d.ext ? 'sm-code' : 'sm-name'}" dir="ltr">${esc(text(c))}</span></span></span>`;
			label(c);
			grid.appendChild(el);
			return c;
		});
		layout();
		// The focused card was just removed: keep the keyboard player inside the grid.
		if (hadFocus) cards[0].el.focus({ preventScroll: true });
	};

	/* ---------- HUD + effects ---------- */
	const say = (t) => goalEl.textContent !== t && (goalEl.textContent = t);
	const showFound = () => (foundEl.textContent = `${fa(s.found)} از ${fa(cards.length / 2)}`);
	let shownSec = -1;
	const showTime = () => {
		const sec = Math.ceil(Math.max(0, s.left));
		if (sec !== shownSec) {
			shownSec = sec;
			timeEl.textContent = fa(sec);
			const low = sec <= 10 && !s.peek;
			root.classList.toggle('is-low', low);
			if (low && sec <= 5 && sec > 0 && s.left < s.total) api.sfx('type');
		}
		bar.style.transform = `scaleX(${Math.max(0, s.left / s.total)})`;
	};
	const at = (el) => {
		const r = el.getBoundingClientRect();
		const o = root.getBoundingClientRect();
		return [r.left - o.left + r.width / 2, r.top - o.top + r.height / 2];
	};
	const spawn = (cls, css, t = '') => {
		const n = document.createElement('span');
		n.className = cls;
		n.style.cssText = css;
		n.textContent = t;
		n.addEventListener('animationend', () => n.remove());
		fx.appendChild(n);
	};
	const matchFx = (a, b, pts, combo) => {
		const [x1, y1] = at(a.el);
		const [x2, y2] = at(b.el);
		const color = TECH[a.t][1];
		if (!api.reducedMotion) {
			spawn('sm-link', `left:${x1}px;top:${y1}px;width:${Math.hypot(x2 - x1, y2 - y1)}px;--a:${Math.atan2(y2 - y1, x2 - x1)}rad;background:${color}`);
			for (let i = 0; i < 10; i++) {
				const an = (i / 10) * 6.283;
				const d = 46 + (i % 3) * 16;
				spawn('sm-bit', `left:${x2}px;top:${y2}px;--x:${Math.cos(an) * d}px;--y:${Math.sin(an) * d}px;background:${i % 3 ? color : '#fff'}`);
			}
		}
		const x = Math.max(56, Math.min(root.clientWidth - 56, x2));
		const y = y2 - b.el.offsetHeight * 0.3;
		spawn('sm-pts', `left:${x}px;top:${y}px`, `+${fa(pts)}`);
		if (combo > 1) spawn('sm-pts is-combo', `left:${x}px;top:${y - 26}px`, `${fa(combo)} جفت پشت هم`);
	};

	/* ---------- rules ---------- */
	const addScore = (v) => {
		s.score = Math.min(s.score + v, Math.floor(Math.max(5, s.t) * MAX_PPS), MAX_SCORE);
		api.setScore(s.score);
		if (s.score >= 5000) api.unlock('s5k');
	};

	const startLevel = (lv) => {
		Object.assign(s, { level: lv, mistakes: 0, first: null, wrong: null, found: 0, between: 0, total: levelTime(lv), peek: peekTime(lv) });
		s.left = s.total;
		s.peekAll = s.peek;
		banner.hidden = true;
		fx.innerHTML = '';
		build(lv, newDeck(lv), true);
		say('جای کارت‌ها را به خاطر بسپار');
		root.classList.add('is-peek');
		shownSec = -1;
		showFound();
		showTime();
		api.hud({ level: lv, levelLabel: 'مرحله' });
	};

	const endPeek = () => {
		s.peek = 0;
		cards.forEach((c) => setOpen(c, false));
		root.classList.remove('is-peek');
		say(goal(s.level));
		api.sfx('flip');
		if (s.level >= 5) api.unlock('level5'); // not earlier: the toast would cover cards during the peek
	};

	const closeWrong = () => {
		s.wrong.forEach((c) => {
			c.el.classList.remove('is-wrong');
			setOpen(c, false);
		});
		s.wrong = null;
	};

	const flip = (c) => {
		if (!s || s.over || !api.running || s.peek > 0 || s.ending) return;
		if (s.between > 0) return;
		cards[cur].el.tabIndex = -1;
		cur = c.idx;
		c.el.tabIndex = 0;
		if (s.wrong) {
			// A fast player does not wait for the wrong pair to close.
			const same = s.wrong.includes(c);
			closeWrong();
			if (same) return;
		}
		if (c.done || c.open) return;
		setOpen(c, true);
		api.sfx('flip');
		if (!s.first) {
			s.first = c;
			return;
		}
		const a = s.first;
		s.first = null;
		s.moves++;
		if (a.t === c.t) {
			markDone(a);
			markDone(c);
			s.combo++;
			s.found++;
			s.pairs++;
			s.maxCombo = Math.max(s.maxCombo, s.combo);
			const pts = 40 + 10 * s.level + Math.min(4, s.combo - 1) * 20;
			addScore(pts);
			showFound();
			matchFx(a, c, pts, s.combo);
			const k = 1 + Math.min(6, s.combo - 1) * 0.122; // the chime climbs with the chain
			api.sfx([['triangle', 659 * k, 659 * k, 0.09, 0.08], ['triangle', 988 * k, 988 * k, 0.18, 0.08, 0.07]]);
			api.unlock('first_pair');
			if (s.combo >= 4) api.unlock('combo4');
			if (s.found === cards.length / 2) levelClear();
			if (api.save) api.save();
		} else {
			s.combo = 0;
			s.mistakes++;
			s.wrong = [a, c];
			s.wrongT = 0.85;
			a.el.classList.add('is-wrong');
			c.el.classList.add('is-wrong');
			api.sfx('wrong');
		}
	};

	const levelClear = () => {
		const time = Math.round(s.left * 10);
		const clean = s.mistakes === 0 ? 300 : 0;
		if (clean) api.unlock('perfect');
		if (s.left > s.total / 2) api.unlock('speed');
		addScore(time + clean);
		api.sfx('level');
		s.between = 2.2;
		const nx = s.level + 1;
		const news = nx === 3 ? 'از اینجا هر ابزار با پسوند یا دستورش جفت می‌شود' : nx === 5 ? 'از اینجا رنگ کارت‌ها کمکت نمی‌کند' : `مرحله بعد: ${fa(conf(nx).pairs)} جفت در ${fa(levelTime(nx))} ثانیه`;
		banner.innerHTML = `<b>مرحله ${fa(s.level)} تمام شد</b><dl><div><dt>زمان مانده</dt><dd>+${fa(time)}</dd></div>${clean ? `<div><dt>بدون اشتباه</dt><dd>+${fa(clean)}</dd></div>` : ''}</dl><p>${news}</p>`;
	};

	const summary = () => {
		const left = cards.length / 2 - s.found;
		const acc = s.moves ? s.pairs / s.moves : 0;
		const lead = s.pairs ? `زمان مرحله ${fa(s.level)} تمام شد؛ در کل ${fa(s.pairs)} جفت پیدا کردی${s.maxCombo > 1 ? ` و بهترین زنجیره‌ات ${fa(s.maxCombo)} جفت پشت هم بود` : ''}.` : 'زمان تمام شد و هنوز جفتی پیدا نشده بود.';
		const near = left <= 2 && s.pairs > 2 ? ` فقط ${fa(left)} جفت تا مرحله بعد مانده بود.` : '';
		const tip = acc < 0.35 ? ' دفعه بعد موقع نمایش کارت‌ها فقط یک یا دو ردیف را حفظ کن و از همان‌ها شروع کن.' : s.maxCombo < 4 ? ' دفعه بعد اول جفت‌هایی را باز کن که مطمئنی؛ زنجیره امتیاز بیشتری دارد.' : ' حافظه‌ات خوب است؛ دفعه بعد سریع‌تر باز کن تا زمان مانده امتیاز شود.';
		return lead + near + tip;
	};

	const timeUp = () => {
		// One beat to see the missing pairs, then the end screen.
		if (s.wrong) closeWrong();
		s.first = null;
		s.ending = 1.3;
		cards.forEach((c) => {
			if (c.done) return;
			setOpen(c, true);
			c.el.classList.add('is-missed');
		});
		say('زمان تمام شد');
		api.sfx('hurt');
	};
	const finish = () => {
		s.over = true;
		stopLoop();
		api.over({ score: s.score, meta: { level: s.level, moves: s.moves, combo: s.maxCombo, summary: summary() } });
	};

	const tick = (dt) => {
		s.t += dt;
		if (s.ending) {
			s.ending -= dt;
			if (s.ending <= 0) finish();
		} else if (s.peek > 0) {
			s.peek -= dt;
			bar.style.transform = `scaleX(${Math.max(0, s.peek / s.peekAll)})`;
			if (s.peek <= 0) endPeek();
		} else if (s.between > 0) {
			s.between -= dt;
			if (banner.hidden && s.between < 1.75) banner.hidden = false;
			if (s.between <= 0) startLevel(s.level + 1);
		} else {
			if (s.wrong && (s.wrongT -= dt) <= 0) closeWrong();
			s.left -= dt;
			showTime();
			if (s.left <= 0) timeUp();
		}
	};

	const frame = (t) => {
		if (!looping) return;
		const dt = Math.max(0, Math.min(0.05, (t - last) / 1000));
		last = t;
		if (s && !s.over) tick(dt);
		if (looping) raf = requestAnimationFrame(frame);
	};
	const startLoop = () => {
		root.classList.remove('is-paused');
		if (looping) return;
		looping = true;
		last = performance.now();
		raf = requestAnimationFrame(frame);
	};
	function stopLoop() {
		looping = false;
		cancelAnimationFrame(raf);
	}

	/* ---------- input: click + arrow keys (listening on the stage, which the shell focuses) ---------- */
	const cardOf = (e) => {
		const b = e.target.closest && e.target.closest('.sm-card');
		return b ? cards.find((x) => x.el === b) : null;
	};
	L.on(grid, 'click', (e) => {
		const c = cardOf(e);
		if (c) flip(c);
	});
	L.on(stage, 'keydown', (e) => {
		if (!api.running || !s || s.over) return;
		const on = cardOf(e);
		if (e.key === 'Enter' || e.key === ' ') {
			// On a card the browser turns the key into a click; ignore auto-repeat.
			if (on && !e.repeat) return;
			e.preventDefault();
			if (!on && !e.repeat) flip(cards[cur]);
			return;
		}
		const rtl = getComputedStyle(grid).direction === 'rtl';
		const step = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
		if (step === undefined) return;
		e.preventDefault();
		const from = on ? on.idx : cur;
		const j = on ? from + step : from; // the first arrow press only shows the cursor
		if (j < 0 || j >= cards.length) return;
		cards[cur].el.tabIndex = -1;
		cur = j;
		cards[j].el.tabIndex = 0;
		cards[j].el.focus({ preventScroll: true });
	});

	// Attract frame
	build(1, newDeck(1), false);
	cards.slice(0, 3).forEach((c) => setOpen(c, true));
	say(goal(1));
	foundEl.textContent = `${fa(0)} از ${fa(6)}`;
	timeEl.textContent = fa(levelTime(1));

	const inst = {
		start() {
			s = { t: 0, score: 0, moves: 0, pairs: 0, combo: 0, maxCombo: 0, over: false, ending: 0 };
			api.setScore(0);
			startLevel(1);
			startLoop();
		},
		pause() {
			stopLoop();
			// Hide the board while paused, otherwise pausing is a free look at the open cards.
			if (s && !s.over) root.classList.add('is-paused');
		},
		resume() {
			if (s && !s.over) startLoop();
		},
		serialize() {
			if (!s || s.over || s.ending) return null;
			const { level, left, peek, found, mistakes, score, t, moves, pairs, combo, maxCombo, between } = s;
			return {
				v: 2, level, left, peek, found, mistakes, score, t, moves, pairs, combo, maxCombo, between,
				first: s.first ? s.first.idx : -1,
				deck: cards.map((c) => [c.t, c.ext ? 1 : 0, c.done ? 1 : 0]),
			};
		},
		restore(d) {
			if (!d || d.v !== 2 || !Array.isArray(d.deck) || !(d.level >= 1) || d.deck.some((x) => !TECH[x[0]])) throw new Error('bad snapshot');
			const { deck, first, v, between, ...rest } = d;
			void v;
			Object.assign(s, rest);
			if (between > 0) startLevel(d.level + 1);
			else {
				const peeking = d.peek > 0;
				startLevel(d.level);
				Object.assign(s, rest);
				build(d.level, deck.map(([t, ext]) => ({ t, ext: !!ext })), peeking);
				if (!peeking) {
					root.classList.remove('is-peek');
					say(goal(d.level));
				}
				deck.forEach((x, i) => x[2] && markDone(cards[i]));
				if (cards[first] && !cards[first].done) {
					s.first = cards[first];
					setOpen(s.first, true);
				}
				shownSec = -1;
				showFound();
				showTime();
			}
			api.setScore(s.score);
			api.hud({ level: s.level });
		},
		destroy() {
			stopLoop();
			ro.disconnect();
			L.off();
			stage.innerHTML = '';
			delete stage.kmprDebug;
			s = null;
		},
		// test hook (tools/game-qc)
		get s() {
			return s;
		},
		get cards() {
			return cards;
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
