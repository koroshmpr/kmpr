/**
 * «رنگ‌بازی» — a 30-second paint race on one shared board: paint cells your colour (the opponent's cells
 * can be repainted), most cells when the clock stops wins. Drag to paint; every brush has the same capped
 * speed, so choosing WHERE to paint decides the race.
 * Power-ups (AI / local only): «۳ در ۳» splash and «ردیف و ستون» roller — paint the badge to fire it.
 * Modes: vs bot (3 levels), local 2P (two views of the same board, mirrored on portrait phones),
 * ONLINE (server owns the board: inc/games-rooms-extra.php kmpr_room_cr_*; classic rules, no power-ups).
 * Drawing: one canvas, vector only. HUD and countdown are DOM.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { Particles } from '../lib/fx.js';
import { FONT, clamp, fa, listeners, pick, rand } from '../lib/util.js';

export const achievements = CATALOG['color-race'].achievements;

const CD = 3;
const DUR = 30;
const RATE = 10.5; // paints per second for every brush (the server allows 12)
const BURST = 3; // quick taps with two thumbs are not lost
const QUEUE = 10; // cells waiting behind the finger
const THAW = 1.5; // short count after a pause
const LEVELS = {
	easy: { name: 'آرام', rate: 2.6, steal: 0.7, noise: 2.2, react: 1.1, item: 0.3, bonus: 0 },
	medium: { name: 'سریع', rate: 4.5, steal: 1.2, noise: 1.2, react: 0.6, item: 1.6, bonus: 800 },
	hard: { name: 'برق‌آسا', rate: 6.7, steal: 1.5, noise: 0.5, react: 0.3, item: 3.5, bonus: 1600 },
};
const NAMES = ['کهربایی', 'فیروزه‌ای'];
const COL = [
	{ main: '#f5a524', dark: '#a8650b', light: '#ffd07a' },
	{ main: '#2dd4bf', dark: '#128072', light: '#8ff5e7' },
];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
const KEYS = { ArrowUp: [1, 0, -1], ArrowDown: [1, 0, 1], ArrowLeft: [1, -1, 0], ArrowRight: [1, 1, 0], KeyW: [0, 0, -1], KeyS: [0, 0, 1], KeyA: [0, -1, 0], KeyD: [0, 1, 0] };
const ICON = {
	splash: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z"/></svg>',
	cross: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M12 3v18M3 12h18"/></svg>',
};

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('cr-stage');
	const L = listeners();
	const calm = api.reducedMotion;
	let mode = null;
	let cols = 6;
	let rows = 8;
	let cells = []; // owner: -1 | 0 | 1
	let prev = []; // owner before the last paint (drawn under the growing one)
	let grow = []; // 0 → 1 paint animation
	let born = []; // round time of the last paint
	let cnt = [0, 0];
	let phase = 'idle'; // idle | cd | play | end
	let t = 0; // seconds since the round started (incl. countdown)
	let raf = 0;
	let lastFrame = 0;
	let thaw = 0;
	let frozen = false;
	let paused = false;
	let tapWait = false;
	let wasHidden = false;
	let shown = ''; // what the countdown layer shows now
	let lastSec = -1;
	let lead = -1;
	let reveal = 0;
	let finished = false;
	let series = [0, 0, 0];
	let seriesKey = '';
	let stat = null;
	let brush = [];
	let items = []; // { i, k, age }
	let nextItem = 0;
	let wave = []; // cells a power-up is about to paint: { at, i, who }
	let floats = [];
	let bot = null;
	const timers = new Set();
	const parts = new Particles(90);
	const pointers = new Map();
	// online
	let mySeat = 0;
	let offset = -Infinity;
	let startedAt = 0;
	let outbox = [];
	let inflight = [];
	let netT = 0;
	let lastAsk = 0;
	let serverOver = false;
	let seenV = 0;

	const isLocal = () => !!mode && mode.type === 'local';
	const isOnline = () => !!mode && mode.type === 'online';
	const isAi = () => !!mode && mode.type === 'ai';
	const later = (fn, ms) => {
		const id = setTimeout(() => {
			timers.delete(id);
			fn();
		}, ms);
		timers.add(id);
	};

	const ui = createMatchUI(stage, api, {
		localDesc: 'هم‌زمان؛ هر نفر نیمه خودش را رنگ کند',
		ai: [
			{ id: 'easy', label: 'آرام', hint: 'برای یاد گرفتن بازی' },
			{ id: 'medium', label: 'سریع', hint: 'خانه‌هایت را پس می‌گیرد' },
			{ id: 'hard', label: 'برق‌آسا', hint: 'سریع، دقیق و عاشق سطل‌های رنگ' },
		],
		local: true,
		online: true,
		seatLabel: (seat) => NAMES[seat],
		activeSeat: () => null,
		onStart: (m) => {
			if (m.type === 'online' && !m.room) return ui.menu(); // a late reply of a room the player already left
			mode = m;
			const key = m.type + (m.level || '');
			if (key !== seriesKey) series = [0, 0, 0];
			seriesKey = key;
			if (m.type === 'online') startOnline(m.view);
			else startRound();
		},
		onRoomState: (view) => onlineState(view),
		resultText: (view) => {
			const st = view.state;
			const me = view.seat;
			if (st.forfeit !== undefined && st.forfeit !== null) return null; // the kit explains who left
			const c = st.counts || cnt;
			const d = Math.abs(c[0] - c[1]);
			const hint = st.winner === me ? 'دفعه بعد هم اول خانه‌های حریف را پس بگیر.' : d <= 3 ? 'خیلی نزدیک بود؛ رنگ‌های آخر نتیجه را عوض می‌کنند.' : 'انگشتت را بکش و روی خانه‌های حریف تمرکز کن.';
			return { title: st.winner === 'draw' ? 'مساوی!' : st.winner === me ? 'بردی!' : 'باختی', text: `${fa(c[me])} خانه برای تو، ${fa(c[1 - me])} خانه برای حریف. ${hint}` };
		},
		onMenu: () => {
			stopAll();
			mode = null;
			phase = 'idle';
			seriesKey = '';
			newBoard();
			renderPlayers();
		},
	});

	/* ---------- DOM ---------- */
	const wrap = document.createElement('div');
	wrap.className = 'cr';
	wrap.innerHTML = `
		<div class="cr__hud">
			<span class="cr__count cr__count--a" data-count aria-label="خانه‌های کهربایی">۰</span>
			<span class="cr__tug" aria-hidden="true"><i data-tug></i></span>
			<span class="cr__timer" data-timer role="timer" aria-label="ثانیه مانده">${fa(DUR)}</span>
			<span class="cr__count cr__count--b" data-count aria-label="خانه‌های فیروزه‌ای">۰</span>
		</div>
		<div class="cr__field" data-field><canvas role="img" aria-label="صفحه رنگ‌آمیزی. با کلیدهای جهت حرکت و رنگ کن."></canvas></div>
		<div class="cr__cd" data-cd hidden><b data-n></b><div class="cr__tip" data-tip></div></div>`;
	ui.board.appendChild(wrap);
	const $ = (s) => wrap.querySelector(s);
	const field = $('[data-field]');
	const canvas = $('canvas');
	const ctx = canvas.getContext('2d');
	const hudEl = $('.cr__hud');
	const countEls = [...wrap.querySelectorAll('[data-count]')];
	const timerEl = $('[data-timer]');
	const cdEl = $('[data-cd]');
	const cdN = $('[data-n]');
	const tipEl = $('[data-tip]');
	const setText = (el, s) => el.textContent !== s && (el.textContent = s);

	/* ---------- board geometry ---------- */
	const geo = { w: 0, h: 0, dpr: 1, cell: 48, views: [] };
	const PAD = 7;

	const transpose = () => {
		const nc = rows;
		const map = (i) => (i % cols) * nc + Math.floor(i / cols);
		const turn = (a) => {
			const out = new Array(a.length);
			a.forEach((v, i) => (out[map(i)] = v));
			return out;
		};
		cells = turn(cells);
		prev = turn(prev);
		grow = turn(grow);
		born = turn(born);
		items.forEach((it) => (it.i = map(it.i)));
		wave.forEach((w) => (w.i = map(w.i)));
		brush.forEach((b) => {
			b.q = b.q.map(map);
			b.cur = map(b.cur);
		});
		if (bot) {
			bot.i = map(bot.i);
			[bot.x, bot.y] = [bot.y, bot.x];
		}
		rows = cols;
		cols = nc;
		pointers.clear();
		parts.clear();
		floats = [];
	};

	const layout = () => {
		const w = field.clientWidth;
		const h = field.clientHeight;
		if (!w || !h) return;
		const local = isLocal();
		// The board always has 48 cells vs the bot (same scores on phone and desktop); it just turns.
		if (!local && !isOnline() && cols !== rows && cols > rows !== w > h) transpose();
		const row = local && w > h * 1.1;
		wrap.classList.toggle('is-split', local && !row);
		const gap = row ? 20 : 68;
		const vw = row ? (w - gap) / 2 : w;
		const vh = local && !row ? (h - gap) / 2 : h;
		const cell = Math.max(20, Math.floor(Math.min((vw - PAD * 2) / cols, (vh - PAD * 2 - 3) / rows, 84)));
		const bw = cell * cols;
		const bh = cell * rows;
		const at = (cx, cy, rot, seat) => ({ x: Math.round(cx - bw / 2), y: Math.round(cy - bh / 2), w: bw, h: bh, rot, seat });
		if (!local) geo.views = [at(w / 2, h / 2, false, -1)];
		// Arrow keys + right side = player 1 (the players bar is right-to-left too); WASD + left side = player 2.
		else if (row) geo.views = [at(w / 2 + gap / 2 + bw / 2 + PAD, h / 2, false, 0), at(w / 2 - gap / 2 - bw / 2 - PAD, h / 2, false, 1)];
		else geo.views = [at(w / 2, h / 2 + gap / 2 + bh / 2 + PAD, false, 0), at(w / 2, h / 2 - gap / 2 - bh / 2 - PAD, true, 1)];
		geo.cell = cell;
		geo.w = w;
		geo.h = h;
		geo.dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.round(w * geo.dpr);
		canvas.height = Math.round(h * geo.dpr);
		wrap.style.setProperty('--bw', `${bw + PAD * 2}px`);
		draw();
	};
	const ro = new ResizeObserver(layout);
	ro.observe(field);

	const newBoard = () => {
		if (isOnline()) [cols, rows] = [6, 6];
		else if (isLocal()) [cols, rows] = [6, 5];
		else [cols, rows] = field.clientWidth > field.clientHeight ? [8, 6] : [6, 8];
		const n = cols * rows;
		cells = new Array(n).fill(-1);
		prev = new Array(n).fill(-1);
		grow = new Array(n).fill(1);
		born = new Array(n).fill(-9);
		cnt = [0, 0];
		items = [];
		wave = [];
		floats = [];
		parts.clear();
		pointers.clear();
		const mid = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
		brush = [0, 1].map(() => ({ tok: BURST, q: [], cur: mid, keys: [], rep: 0, on: false, streak: 0, last: -9 }));
		bot = { i: 0, x: 0.5, y: 0.5, fx: 0.5, fy: 0.5, wait: 0.35, dur: 0.35 };
		layout();
		hud();
	};

	/* ---------- HUD ---------- */
	const hud = () => {
		setText(countEls[0], fa(cnt[0]));
		setText(countEls[1], fa(cnt[1]));
		const tot = cnt[0] + cnt[1];
		hudEl.style.setProperty('--p', tot ? (cnt[0] / tot).toFixed(3) : '0.5');
		const left = phase === 'play' ? clamp(Math.ceil(CD + DUR - t), 0, DUR) : phase === 'end' ? 0 : DUR;
		setText(timerEl, fa(left));
		timerEl.classList.toggle('is-low', phase === 'play' && left <= 5);
	};

	const tips = () => {
		const me = isOnline() ? mySeat : 0;
		const touch = api.touch;
		const how = isLocal()
			? touch ? 'هر کس روی صفحه سمت خودش انگشت بکشد' : 'بازیکن ۱: کلیدهای جهت · بازیکن ۲: W A S D'
			: touch ? 'انگشتت را بکش؛ خانه‌های حریف را هم پس بگیر' : 'با موس بکش یا کلیدهای جهت را نگه دار';
		tipEl.innerHTML = `${isLocal() ? '' : `<p class="cr__you" style="--c:${COL[me].main}"><i></i>رنگ تو: ${NAMES[me]}</p>`}<p>${how}</p>${
			isOnline() ? '' : `<p class="cr__legend"><span>${ICON.splash}۳ در ۳ خانه</span><span>${ICON.cross}ردیف و ستون</span></p>`
		}`;
	};
	const showCount = (key, text, sound) => {
		if (shown === key) return;
		shown = key;
		cdEl.hidden = !key;
		wrap.classList.toggle('is-counting', !!key && key !== 'go');
		if (!key) return;
		cdN.textContent = text;
		cdN.classList.toggle('is-text', !/^[۰-۹]$/.test(text));
		cdEl.classList.toggle('is-go', key === 'go' || key[0] === 'r');
		cdN.classList.remove('pop');
		void cdN.offsetWidth;
		cdN.classList.add('pop');
		if (sound) api.sfx(sound);
	};

	/* ---------- painting ---------- */
	const setCell = (i, who, tint = true) => {
		if (cells[i] === who) return;
		if (cells[i] >= 0) cnt[cells[i]]--;
		if (who >= 0) cnt[who]++;
		prev[i] = cells[i];
		cells[i] = who;
		born[i] = t;
		grow[i] = calm ? 1 : 0;
		if (!calm && tint && who >= 0) {
			geo.views.forEach((v) => {
				const p = centre(v, i);
				parts.burst(p.x, p.y, { n: 3, color: COL[who].light, speed: geo.cell * 2.6, life: 0.35, size: geo.cell * 0.09, drag: 0.6 });
			});
		}
	};
	const centre = (v, i) => {
		let c = i % cols;
		let r = Math.floor(i / cols);
		if (v.rot) {
			c = cols - 1 - c;
			r = rows - 1 - r;
		}
		return { x: v.x + (c + 0.5) * geo.cell, y: v.y + (r + 0.5) * geo.cell };
	};

	const mine = (who) => (isOnline() ? who === mySeat : who === 0);
	const countMine = (who) => {
		if (!stat || !mine(who)) return;
		stat.paints.push(t);
		const n = stat.paints.length;
		if (n >= 40 && !isLocal() && t - stat.paints[n - 40] <= 10) api.unlock('fast');
	};

	const fire = (it, who) => {
		items.splice(items.indexOf(it), 1);
		const c = it.i % cols;
		const r = Math.floor(it.i / cols);
		let n = 0;
		for (let i = 0; i < cells.length; i++) {
			const dc = Math.abs((i % cols) - c);
			const dr = Math.abs(Math.floor(i / cols) - r);
			if (!(it.k === 'splash' ? dc <= 1 && dr <= 1 : !dc || !dr) || i === it.i) continue;
			if (cells[i] !== who) n++;
			wave.push({ at: t + (calm ? 0 : Math.max(dc, dr) * 0.05), i, who });
		}
		n++;
		floats.push({ i: it.i, text: `+${fa(n)}`, who, age: 0 });
		if (stat) stat.best[who] = Math.max(stat.best[who], n);
		if (stat) stat.items[who]++;
		api.sfx(isAi() && who === 1 ? 'hit' : 'boom');
	};

	/** One brush stroke on a cell. Returns true when it used paint. */
	const paint = (i, who) => {
		const it = items.length ? items.find((x) => x.i === i) : null;
		if (cells[i] === who && !it) return false;
		if (cells[i] !== who) {
			setCell(i, who);
			countMine(who);
			if (isOnline()) outbox.push(i);
		}
		if (!isAi() || who === 0) {
			const b = brush[who];
			b.streak = t - b.last < 0.35 ? Math.min(b.streak + 1, PENTA.length * 2) : 0;
			b.last = t;
			const f = (who ? 330 : 440) * Math.pow(2, PENTA[Math.min(PENTA.length - 1, b.streak >> 1)] / 12);
			api.sfx([['triangle', f, f * 1.5, 0.06, 0.035]]);
		}
		if (it) fire(it, who);
		return true;
	};

	const drain = (who) => {
		const b = brush[who];
		while (b.q.length && b.tok >= 1) if (paint(b.q.shift(), who)) b.tok--;
	};
	const want = (i, who) => {
		if (i < 0) return;
		const b = brush[who];
		if (b.q.includes(i) || (cells[i] === who && !items.some((x) => x.i === i))) return;
		b.q.push(i);
		if (b.q.length > QUEUE) b.q.shift();
		drain(who);
	};

	/* ---------- pointer ---------- */
	const local = (e) => {
		const r = canvas.getBoundingClientRect();
		return { x: e.clientX - r.left, y: e.clientY - r.top };
	};
	const cellAt = (v, x, y) => {
		let c = Math.floor((x - v.x) / geo.cell);
		let r = Math.floor((y - v.y) / geo.cell);
		if (c < 0 || r < 0 || c >= cols || r >= rows) return -1;
		if (v.rot) {
			c = cols - 1 - c;
			r = rows - 1 - r;
		}
		return r * cols + c;
	};
	const seatOf = (v) => (v.seat >= 0 ? v.seat : isOnline() ? mySeat : 0);
	const canPaint = () => phase === 'play' && !frozen;

	L.on(wrap, 'pointerdown', (e) => {
		if (!tapWait) return;
		e.preventDefault();
		tapWait = false;
	});
	L.on(canvas, 'pointerdown', (e) => {
		if (!mode || phase === 'end' || (e.pointerType === 'mouse' && e.button)) return;
		e.preventDefault();
		const p = local(e);
		// the nearest view, so a finger landing a few pixels outside still belongs to its side
		let v = geo.views[0];
		if (geo.views[1]) {
			const d = (q) => Math.max(q.x - p.x, p.x - q.x - q.w, 0) + Math.max(q.y - p.y, p.y - q.y - q.h, 0);
			if (d(geo.views[1]) < d(v)) v = geo.views[1];
		}
		p.seat = v.seat;
		pointers.set(e.pointerId, p);
		brush[seatOf(v)].on = false;
		if (canPaint()) want(cellAt(v, p.x, p.y), seatOf(v));
	});
	L.on(window, 'pointermove', (e) => {
		const p = pointers.get(e.pointerId);
		if (!p) return;
		if (e.pointerType === 'mouse' && !e.buttons) {
			pointers.delete(e.pointerId);
			return;
		}
		const q = local(e);
		const v = geo.views.find((x) => x.seat === p.seat);
		if (v && canPaint()) {
			// walk the segment so a quick swipe leaves no holes
			const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / (geo.cell * 0.3)));
			let last = -1;
			for (let k = 1; k <= n; k++) {
				const i = cellAt(v, p.x + ((q.x - p.x) * k) / n, p.y + ((q.y - p.y) * k) / n);
				if (i !== last) want(i, seatOf(v));
				last = i;
			}
		}
		p.x = q.x;
		p.y = q.y;
	});
	const up = (e) => pointers.delete(e.pointerId);
	L.on(window, 'pointerup', up);
	L.on(window, 'pointercancel', up);

	/* ---------- keyboard (physical keys: works with a Persian layout) ---------- */
	const step = (who, code) => {
		const b = brush[who];
		const [, dx, dy] = KEYS[code];
		const c = clamp((b.cur % cols) + dx, 0, cols - 1);
		const r = clamp(Math.floor(b.cur / cols) + dy, 0, rows - 1);
		b.cur = r * cols + c;
		b.on = true;
		if (canPaint()) want(b.cur, who);
	};
	const keySeat = (k) => (isLocal() ? 1 - k[0] : isOnline() ? mySeat : 0);
	L.on(document, 'keydown', (e) => {
		if (!mode || ui.layerOpen || paused || e.ctrlKey || e.metaKey || e.altKey || !['cd', 'play'].includes(phase)) return;
		const a = document.activeElement;
		if (a && a !== document.body && !stage.contains(a) && a !== stage) return;
		const k = KEYS[e.code];
		const press = e.code === 'Space' || e.code === 'Enter';
		if (!k && (!press || (a && a.closest && a.closest('button')))) return;
		e.preventDefault();
		if (tapWait) {
			tapWait = false;
			return;
		}
		if (press) {
			const who = isLocal() ? (e.code === 'Enter' ? 0 : 1) : isOnline() ? mySeat : 0;
			brush[who].on = true;
			if (canPaint()) want(brush[who].cur, who);
			return;
		}
		const b = brush[keySeat(k)];
		if (e.repeat || b.keys.includes(e.code)) return;
		b.keys.push(e.code);
		b.rep = 0.17;
		step(keySeat(k), e.code);
	});
	L.on(document, 'keyup', (e) => brush.forEach((b) => (b.keys = b.keys.filter((x) => x !== e.code))));
	const dropKeys = () => brush.forEach((b) => (b.keys = []));
	L.on(window, 'blur', dropKeys);

	/* ---------- bot: one visible brush that walks the board ---------- */
	const botAim = (lv) => {
		let best = -1;
		let top = -1e9;
		const cx = bot.i % cols;
		const cy = Math.floor(bot.i / cols);
		for (let i = 0; i < cells.length; i++) {
			const it = items.find((x) => x.i === i && x.age > lv.react);
			if (!it && (cells[i] === 1 || (cells[i] === 0 && t - born[i] < lv.react))) continue;
			const dist = Math.max(Math.abs((i % cols) - cx), Math.abs(Math.floor(i / cols) - cy));
			const s = (cells[i] === 0 ? lv.steal : 1) + (it ? lv.item : 0) - dist * 0.3 + Math.random() * lv.noise;
			if (s > top) {
				top = s;
				best = i;
			}
		}
		return best;
	};
	const botStep = (dt) => {
		const lv = LEVELS[mode.level] || LEVELS.medium;
		bot.wait -= dt;
		const k = clamp(1 - bot.wait / bot.dur, 0, 1);
		bot.x = bot.fx + ((bot.i % cols) + 0.5 - bot.fx) * k;
		bot.y = bot.fy + (Math.floor(bot.i / cols) + 0.5 - bot.fy) * k;
		if (bot.wait > 0) return;
		paint(bot.i, 1);
		const i = botAim(lv);
		if (i < 0) {
			bot.dur = bot.wait = 0.15;
			return;
		}
		const dist = Math.max(Math.abs((i % cols) - (bot.i % cols)), Math.abs(Math.floor(i / cols) - Math.floor(bot.i / cols)));
		bot.fx = bot.x;
		bot.fy = bot.y;
		bot.i = i;
		// it hurries a little when behind and relaxes when far ahead, so rounds stay close
		const mood = 1 - clamp((cnt[1] - cnt[0]) / cells.length, -0.4, 0.4) * 0.8;
		bot.dur = (rand(0.85, 1.15) / (lv.rate * mood)) * (1 + 0.12 * Math.max(0, dist - 1));
		bot.wait += bot.dur;
	};

	/* ---------- one simulation step of a running round ---------- */
	const update = (dt) => {
		const own = isOnline() ? mySeat : 0;
		for (let who = 0; who < 2; who++) {
			const b = brush[who];
			b.tok = Math.min(BURST, b.tok + dt * RATE);
			if (b.keys.length) {
				b.rep -= dt;
				while (b.rep <= 0) {
					b.rep += 1 / RATE;
					step(who, b.keys[b.keys.length - 1]);
				}
			}
			drain(who);
		}
		// a resting finger keeps its cell
		pointers.forEach((p) => {
			const v = geo.views.find((x) => x.seat === p.seat);
			if (v) want(cellAt(v, p.x, p.y), seatOf(v));
		});
		if (isAi()) botStep(dt);
		if (!isOnline()) {
			for (let k = 0; k < wave.length; k++) {
				const w = wave[k];
				if (w.at > t) continue;
				wave.splice(k--, 1);
				setCell(w.i, w.who);
			}
			items.forEach((it) => (it.age += dt));
			nextItem -= dt;
			if (nextItem <= 0) {
				nextItem = rand(4, 5.5);
				if (items.length < 2 && CD + DUR - t > 1.5) {
					const free = cells.map((_, i) => i).filter((i) => i !== bot.i && !items.some((x) => x.i === i) && !brush[0].q.includes(i));
					items.push({ i: pick(free), k: Math.random() < 0.55 ? 'splash' : 'cross', age: 0 });
					api.sfx('flip');
				}
			}
		}
		const diff = cnt[own] - cnt[1 - own];
		if (diff <= -5) stat.trailed = true;
		stat.low = Math.min(stat.low, diff);
		const now = diff > 0 ? own : diff < 0 ? 1 - own : lead;
		if (now !== lead) {
			if (lead >= 0) stat.swaps++;
			if (lead >= 0 && !isLocal() && t - CD > 3 && t - stat.said > 2.5) {
				stat.said = t;
				ui.status(now === own ? 'جلو افتادی!' : 'حریف جلو افتاد؛ خانه‌هایش را پس بگیر!', now === own ? 'win' : 'loss');
			}
			lead = now;
		}
	};

	/* ---------- loop ---------- */
	const stopLoop = () => {
		cancelAnimationFrame(raf);
		raf = 0;
	};
	const stopAll = () => {
		stopLoop();
		clearInterval(netT);
		netT = 0;
		timers.forEach(clearTimeout);
		timers.clear();
		frozen = wasHidden = tapWait = false;
		reveal = 0;
		showCount('');
	};
	L.on(document, 'visibilitychange', () => document.hidden && (wasHidden = true));
	const held = () => !isOnline() && (paused || tapWait || wasHidden || ui.layerOpen);

	const animate = (dt) => {
		for (let i = 0; i < grow.length; i++) if (grow[i] < 1) grow[i] = Math.min(1, grow[i] + dt / 0.17);
		parts.update(dt);
		for (let k = floats.length - 1; k >= 0; k--) if ((floats[k].age += dt) > 0.9) floats.splice(k, 1);
	};

	const loop = (now) => {
		raf = requestAnimationFrame(loop);
		const dt = clamp((now - lastFrame) / 1000 || 0, 0, 0.1);
		lastFrame = now;
		if (phase === 'end') {
			reveal += dt;
			animate(dt);
			draw();
			if (reveal > 1.4) stopLoop();
			return;
		}
		if (held()) {
			if (!frozen) {
				pointers.clear();
				dropKeys();
			}
			frozen = true;
			wasHidden = document.hidden;
			thaw = phase === 'play' ? THAW : 0;
			if (tapWait) showCount('tap', 'برای شروع بزن');
			return;
		}
		if (frozen && thaw > 0) {
			thaw -= dt;
			const n = Math.ceil(thaw / (THAW / 3));
			if (n > 0) return showCount('r' + n, fa(n), 'click');
		}
		frozen = false;
		const was = phase;
		t = isOnline() ? Date.now() / 1000 + offset - startedAt : t + dt;
		phase = t < CD ? 'cd' : t < CD + DUR ? 'play' : 'end';
		if (was === 'play' && phase === 'cd') phase = 'play'; // the online clock may be corrected by a few ms
		if (phase === 'cd') {
			const n = clamp(Math.ceil(CD - t), 1, CD);
			showCount('c' + n, fa(n), 'click');
		} else if (phase === 'play') {
			if (was === 'cd') {
				showCount('go', 'رنگ کن!', 'level');
				ui.status(isLocal() ? 'هر دو نفر رنگ کنید!' : 'بکش و رنگ کن!', 'turn');
			}
			if (t - CD > 0.6) showCount('');
			update(dt);
			const left = Math.ceil(CD + DUR - t);
			if (left !== lastSec && left <= 5) api.sfx([['sine', 700 + (5 - left) * 80, 700, 0.07, 0.06]]);
			lastSec = left;
		}
		hud();
		animate(dt);
		draw();
		if (phase === 'end') endRound();
	};
	const startLoop = () => {
		stopLoop();
		lastFrame = performance.now();
		raf = requestAnimationFrame(loop);
	};

	/* ---------- drawing ---------- */
	/** Adds one cell to the path; sides that touch the same colour lose their gap and round corners. */
	const tile = (x, y, s, l, u, r, d) => {
		const g = 1.5;
		const R = s * 0.24;
		const x0 = l ? x - 0.3 : x + g;
		const y0 = u ? y - 0.3 : y + g;
		const x1 = r ? x + s + 0.3 : x + s - g;
		const y1 = d ? y + s + 0.3 : y + s - g;
		const a = l || u ? 0 : R;
		const b = r || u ? 0 : R;
		const c = r || d ? 0 : R;
		const e = l || d ? 0 : R;
		ctx.moveTo(x0 + a, y0);
		ctx.lineTo(x1 - b, y0);
		if (b) ctx.quadraticCurveTo(x1, y0, x1, y0 + b);
		ctx.lineTo(x1, y1 - c);
		if (c) ctx.quadraticCurveTo(x1, y1, x1 - c, y1);
		ctx.lineTo(x0 + e, y1);
		if (e) ctx.quadraticCurveTo(x0, y1, x0, y1 - e);
		ctx.lineTo(x0, y0 + a);
		if (a) ctx.quadraticCurveTo(x0, y0, x0 + a, y0);
		ctx.closePath();
	};
	/** Soft inner corner where an L-shaped area turns (x, y = grid point, sx, sy = towards the other cell). */
	const fillet = (x, y, sx, sy) => {
		const px = x - sx * 1.5;
		const py = y - sy * 1.5;
		const f = geo.cell * 0.13;
		// same winding as tile(), or the overlap would become a hole
		const turn = sx !== sy;
		ctx.moveTo(turn ? px : px + sx * f, turn ? py + sy * f : py);
		ctx.quadraticCurveTo(px, py, turn ? px + sx * f : px, turn ? py : py + sy * f);
		ctx.lineTo(px - sx, py - sy);
		ctx.closePath();
	};
	const joined = (i, j) => cells[i] === cells[j] && grow[j] >= 1;
	const region = (who, dy) => {
		const s = geo.cell;
		ctx.beginPath();
		for (let i = 0; i < cells.length; i++) {
			if (cells[i] !== who || grow[i] < 1) continue;
			const c = i % cols;
			const r = Math.floor(i / cols);
			const l = c > 0 && joined(i, i - 1);
			const u = r > 0 && joined(i, i - cols);
			const rt = c < cols - 1 && joined(i, i + 1);
			const d = r < rows - 1 && joined(i, i + cols);
			tile(c * s, r * s + dy, s, l, u, rt, d);
			if (l && u && !joined(i, i - cols - 1)) fillet(c * s, r * s + dy, -1, -1);
			if (rt && u && !joined(i, i - cols + 1)) fillet((c + 1) * s, r * s + dy, 1, -1);
			if (l && d && !joined(i, i + cols - 1)) fillet(c * s, (r + 1) * s + dy, -1, 1);
			if (rt && d && !joined(i, i + cols + 1)) fillet((c + 1) * s, (r + 1) * s + dy, 1, 1);
		}
		ctx.fill();
	};
	const badge = (it) => {
		const s = geo.cell;
		const x = ((it.i % cols) + 0.5) * s;
		const y = (Math.floor(it.i / cols) + 0.5) * s;
		const k = calm ? 1 : Math.min(1, it.age / 0.2) * (1 + Math.sin(it.age * 6) * 0.05);
		const r = s * 0.36 * k;
		ctx.fillStyle = 'rgb(2 6 23 / 0.45)';
		ctx.beginPath();
		ctx.arc(x, y + 3, r, 0, 7);
		ctx.fill();
		ctx.fillStyle = '#fff';
		ctx.beginPath();
		ctx.arc(x, y, r, 0, 7);
		ctx.fill();
		ctx.fillStyle = '#16213a';
		if (it.k === 'splash') {
			const d = r * 0.26;
			for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) ctx.fillRect(x + a * r * 0.4 - d / 2, y + b * r * 0.4 - d / 2, d, d);
		} else {
			ctx.fillRect(x - r * 0.12, y - r * 0.62, r * 0.24, r * 1.24);
			ctx.fillRect(x - r * 0.62, y - r * 0.12, r * 1.24, r * 0.24);
		}
	};
	const panel = (x, y, w, h, r) => {
		ctx.beginPath();
		ctx.moveTo(x + r, y);
		ctx.arcTo(x + w, y, x + w, y + h, r);
		ctx.arcTo(x + w, y + h, x, y + h, r);
		ctx.arcTo(x, y + h, x, y, r);
		ctx.arcTo(x, y, x + w, y, r);
		ctx.closePath();
	};
	const ring = (i, color, w, inset) => {
		const s = geo.cell;
		ctx.strokeStyle = color;
		ctx.lineWidth = w;
		panel((i % cols) * s + inset, Math.floor(i / cols) * s + inset, s - inset * 2, s - inset * 2, s * 0.2);
		ctx.stroke();
	};

	const drawView = (v) => {
		const s = geo.cell;
		ctx.save();
		if (v.rot) {
			ctx.translate(v.x + v.w, v.y + v.h);
			ctx.rotate(Math.PI);
		} else ctx.translate(v.x, v.y);
		panel(-PAD, -PAD, v.w + PAD * 2, v.h + PAD * 2 + 2, s * 0.24 + PAD);
		ctx.fillStyle = '#0c1526';
		ctx.fill();
		ctx.lineWidth = 1.5;
		ctx.strokeStyle = v.seat >= 0 ? COL[v.seat].dark : 'rgb(255 255 255 / 0.1)';
		ctx.stroke();
		// empty cells (also under the growing ones)
		ctx.fillStyle = '#1a2640';
		ctx.beginPath();
		for (let i = 0; i < cells.length; i++) if (cells[i] < 0 || (grow[i] < 1 && prev[i] < 0)) tile((i % cols) * s, Math.floor(i / cols) * s, s);
		ctx.fill();
		// paint with a thick lower edge
		const win = phase === 'end' && !isOnline() ? (cnt[0] === cnt[1] ? 2 : cnt[0] > cnt[1] ? 0 : 1) : 2;
		for (let who = 0; who < 2; who++) {
			ctx.globalAlpha = win < 2 && who !== win ? Math.max(0.35, 1 - reveal * 2) : 1;
			ctx.fillStyle = COL[who].dark;
			region(who, 2.5);
			ctx.fillStyle = COL[who].main;
			region(who, 0);
		}
		ctx.globalAlpha = 1;
		// studs: dot = amber, bar = teal, so the sides differ without colour too
		for (let i = 0; i < cells.length; i++) {
			const who = cells[i];
			if (who < 0) continue;
			const x = ((i % cols) + 0.5) * s;
			const y = (Math.floor(i / cols) + 0.5) * s;
			if (grow[i] < 1) {
				if (prev[i] >= 0) {
					ctx.fillStyle = COL[prev[i]].main;
					ctx.beginPath();
					tile(x - s / 2, y - s / 2, s);
					ctx.fill();
				}
				const k = 1 - Math.pow(1 - grow[i], 3);
				const z = s * (0.25 + 0.75 * k);
				ctx.fillStyle = COL[who].light;
				ctx.beginPath();
				tile(x - z / 2, y - z / 2, z);
				ctx.fill();
				continue;
			}
			if (win === who && !calm) {
				const w = Math.sin(clamp(reveal * 4 - ((i % cols) + Math.floor(i / cols)) * 0.16, 0, 1) * Math.PI);
				if (w > 0.01) {
					ctx.fillStyle = `rgb(255 255 255 / ${(w * 0.5).toFixed(2)})`;
					ctx.fillRect(x - s / 2, y - s / 2, s, s);
				}
			}
			ctx.fillStyle = COL[who].dark;
			ctx.globalAlpha = 0.32;
			ctx.beginPath();
			if (who) ctx.rect(x - s * 0.13, y - s * 0.035, s * 0.26, s * 0.07);
			else ctx.arc(x, y, s * 0.075, 0, 7);
			ctx.fill();
			ctx.globalAlpha = 1;
		}
		items.forEach(badge);
		// queued cells + keyboard cursor
		for (let who = 0; who < 2; who++) {
			const b = brush[who];
			if (!b) continue;
			for (let k = 0; k < b.q.length; k++) ring(b.q[k], COL[who].light, 2, 3);
			if (b.on && (v.seat < 0 || v.seat === who)) {
				ring(b.cur, '#0c1526', 5, 2.5);
				ring(b.cur, '#fff', 2.5, 2.5);
			}
		}
		if (isAi() && phase === 'play') {
			ctx.beginPath();
			ctx.arc(bot.x * s, bot.y * s, s * 0.17, 0, 7);
			ctx.fillStyle = COL[1].light;
			ctx.fill();
			ctx.lineWidth = 3;
			ctx.strokeStyle = '#0c1526';
			ctx.stroke();
		}
		for (const f of floats) {
			const x = clamp(((f.i % cols) + 0.5) * s, s * 0.6, v.w - s * 0.6);
			const y = (Math.floor(f.i / cols) + 0.5) * s - (calm ? 0 : f.age * s * 0.7);
			ctx.globalAlpha = Math.min(1, (0.9 - f.age) * 4);
			ctx.font = `900 ${Math.round(s * 0.62)}px ${FONT}`;
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.direction = 'ltr';
			ctx.lineJoin = 'round';
			ctx.lineWidth = 6;
			ctx.strokeStyle = '#0c1526';
			ctx.strokeText(f.text, x, Math.max(s * 0.4, y));
			ctx.fillStyle = COL[f.who].light;
			ctx.fillText(f.text, x, Math.max(s * 0.4, y));
			ctx.globalAlpha = 1;
		}
		ctx.restore();
	};
	const draw = () => {
		if (!geo.w || !cells.length) return;
		ctx.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
		ctx.clearRect(0, 0, geo.w, geo.h);
		geo.views.forEach(drawView);
		parts.draw(ctx);
	};

	/* ---------- rounds ---------- */
	const resetRound = () => {
		stopAll();
		t = 0;
		phase = 'cd';
		lastSec = -1;
		lead = -1;
		finished = false;
		nextItem = 3.5;
		stat = { paints: [], best: [0, 0], items: [0, 0], trailed: false, low: 0, swaps: 0, said: 0 };
		newBoard();
		tips();
	};
	const startRound = () => {
		resetRound();
		renderPlayers();
		ui.status('آماده…');
		startLoop();
	};
	const rematch = () => ui.enter({ type: mode.type, level: mode.level, options: mode.options }); // new run token + clock

	const bar = (name, avatar, seat) => ({ name, avatar: playerAvatar(avatar), sub: NAMES[seat], seat });
	const renderPlayers = () => {
		if (isOnline()) return;
		if (!mode) ui.players([bar('شما', 'me', 0), bar('حریف', { player: 'cr-bot', avatar: { style: 'blocks', hue: 172 } }, 1)]);
		else if (isAi()) ui.players([bar('شما', 'me', 0), bar(`ربات ${LEVELS[mode.level].name}`, { player: 'cr-bot-' + mode.level, avatar: { style: 'bot', hue: 172 } }, 1)], null, series);
		else ui.players([bar('بازیکن ۱', { player: 'cr-p1', avatar: { style: 'blocks', hue: 38 } }, 0), bar('بازیکن ۲', { player: 'cr-p2', avatar: { style: 'blocks', hue: 172 } }, 1)], null, series);
	};

	/** What happened + one useful hint (AI rounds). */
	const story = (a, b) => {
		const out = [`${fa(a)} خانه برای تو، ${fa(b)} خانه برای ربات.`];
		if (a > b && stat.trailed) out.push(`${fa(-stat.low)} خانه عقب بودی و برگشتی!`);
		else if (stat.swaps > 7) out.push(`${fa(stat.swaps)} بار جای نفر اول عوض شد!`);
		else if (stat.best[0] > 1) out.push(`بهترین ضربه‌ات ${fa(stat.best[0])} خانه را یک‌جا گرفت.`);
		if (stat.items[0] < stat.items[1]) out.push('دفعه بعد نشان‌های سفید را زودتر از ربات بزن.');
		else if (a <= b) out.push(stat.paints.length < 60 ? 'انگشتت را بکش؛ تک‌ضربه کندتر است.' : 'به‌جای خانه‌های خالی، خانه‌های ربات را پس بگیر.');
		else if (a > cells.length * 0.75 && mode.level !== 'hard') out.push('این ربات دیگر حریفت نیست؛ یکی سخت‌تر را امتحان کن.');
		else out.push('پنج ثانیه آخر، خانه‌های ربات را پس بگیر تا فاصله بیشتر شود.');
		return out.join(' ');
	};

	const endRound = () => {
		if (finished) return;
		finished = true;
		pointers.clear();
		dropKeys();
		brush.forEach((b) => {
			b.q = [];
			b.on = false;
		});
		items = [];
		wave = [];
		showCount('');
		if (isOnline()) {
			ui.status('زمان تمام شد؛ در حال شمردن…');
			flush();
			return;
		}
		const [a, b] = cnt;
		const w = a === b ? 2 : a > b ? 0 : 1;
		series[w]++;
		renderPlayers();
		if (isLocal()) {
			const title = w === 2 ? 'مساوی!' : `بازیکن ${fa(w + 1)} برد!`;
			ui.status(title, 'win');
			api.sfx('level');
			later(() => ui.result({ title, text: `${fa(a)} خانه کهربایی، ${fa(b)} خانه فیروزه‌ای.${Math.abs(a - b) <= 3 && w < 2 ? ' چه رقابت نزدیکی!' : ''}`, tone: 'win', onPrimary: rematch }), 1100);
			return;
		}
		const text = story(a, b);
		if (w === 0) {
			api.unlock('first_win');
			if (a > cells.length * 0.75) api.unlock('domination');
			if (stat.trailed) api.unlock('comeback');
			const score = Math.min(20000, a * 100 + (a - b) * 50 + LEVELS[mode.level].bonus);
			ui.status('بردی!', 'win');
			api.sfx('level');
			later(() => api.over({ score, meta: { mode: mode.level, result: 'win', moves: stat.paints.length, summary: text } }), 1100);
		} else {
			ui.status(w === 2 ? 'مساوی' : 'ربات برد', w === 2 ? '' : 'loss');
			api.sfx('over');
			later(() => ui.result({ title: w === 2 ? 'مساوی!' : 'ربات برد', text, tone: w === 2 ? 'accent' : 'loss', onPrimary: rematch }), 1100);
		}
	};

	/* ---------- online ---------- */
	const send = async (list) => {
		try {
			return await ui.room.move({ cells: list });
		} catch (e) {
			return { ok: false, code: 'net' };
		}
	};
	const flush = async () => {
		if (!ui.room || !outbox.length || inflight.length) return;
		const round = startedAt;
		inflight = outbox.splice(0, 16);
		const res = await send(inflight);
		if (round !== startedAt) return; // a rematch started meanwhile
		if (!(res && res.ok) && !serverOver && res && ['busy', 'early', 'net'].includes(res.code)) outbox.unshift(...inflight);
		inflight = [];
		if (ui.room && ui.room.view && !serverOver) applyServer(ui.room.view); // drop paints the server refused
	};
	/** Runs on a timer (not rAF) so a hidden tab still sends its paints and closes the round. */
	const net = () => {
		if (!ui.room || serverOver) return;
		if (Date.now() / 1000 + offset - startedAt > CD + DUR + 0.7) {
			if (Date.now() - lastAsk < 1000) return;
			lastAsk = Date.now();
			outbox = [];
			send([]);
		} else flush();
	};

	const startOnline = (view) => {
		// Clear the network state of the previous round first (its flush may still be on the way).
		outbox = [];
		inflight = [];
		serverOver = false;
		seenV = 0;
		lastAsk = 0;
		offset = -Infinity;
		startedAt = Number(view.state && view.state.started_at) || 0;
		mySeat = view.seat;
		resetRound();
		applyServer(view);
		ui.status('آماده…');
		netT = setInterval(net, 250);
		startLoop();
	};

	const applyServer = (view) => {
		const st = view.state;
		if (!st || typeof st.cells !== 'string') return;
		// `now` is rounded down and arrives late, so every sample is at or below the real offset: keep the best one.
		if (view.now) offset = Math.max(offset, view.now - Date.now() / 1000);
		if (view.v < seenV) return; // a slow poll that left before our last move
		seenV = view.v;
		const mineWaiting = new Set([...outbox, ...inflight]);
		for (let i = 0; i < cells.length && i < st.cells.length; i++) {
			const c = st.cells[i];
			const v = c === '0' ? 0 : c === '1' ? 1 : -1;
			if (cells[i] !== v && !mineWaiting.has(i)) setCell(i, v, v === 1 - mySeat);
		}
		hud();
	};

	const onlineState = (view) => {
		if (!isOnline()) return renderPlayers();
		const st = view.state;
		if (!st || typeof st.cells !== 'string') return;
		if (view.v < seenV) return;
		mySeat = view.seat;
		if (!st.over && (serverOver || (startedAt && Number(st.started_at) !== startedAt))) {
			startOnline(view);
			return;
		}
		if (st.over) outbox = inflight = [];
		applyServer(view);
		if (st.over && !serverOver) {
			serverOver = true;
			stopAll();
			phase = 'end';
			finished = true;
			const quit = st.forfeit !== undefined && st.forfeit !== null;
			if (st.winner === mySeat) {
				api.unlock('first_win');
				if (!quit && cnt[mySeat] > cells.length * 0.75) api.unlock('domination');
				if (!quit && stat.trailed) api.unlock('comeback');
			}
			ui.status(st.winner === 'draw' ? 'مساوی' : st.winner === mySeat ? 'بردی!' : 'باختی', st.winner === mySeat ? 'win' : st.winner === 'draw' ? '' : 'loss');
			brush.forEach((b) => (b.q = []));
			hud();
			startLoop();
		}
	};

	newBoard();
	renderPlayers();

	const inst = {
		noAutoPause: true,
		start(opts = {}) {
			stopAll();
			paused = false;
			ui.start(opts);
			if (opts.restoring && mode && !isOnline()) tapWait = true; // page reload: wait for the player
		},
		pause() {
			paused = true;
		},
		resume() {
			paused = false;
		},
		destroy() {
			stopAll();
			mode = null;
			phase = 'idle';
			ro.disconnect();
			L.off();
			ui.destroy();
			stage.classList.remove('cr-stage');
			stage.kmprDebug = null;
		},
		// read-only QC hook
		get dbg() {
			return { mode, phase, t, cols, rows, cells, cnt, items, geo, bot, brush, stat, series, frozen, raf, netT, timers: timers.size, mySeat, offset, startedAt };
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
