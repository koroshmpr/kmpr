/**
 * «مار نئونی» — neon snake.
 * Two modes (wraparound / walls), a fresh block layout every level, power-ups
 * (slow-mo, ghost, double points, shrink), timed golden apple, eating chains.
 * No menu before a run: the board waits, the first direction (key, swipe, pad) starts it.
 * All drawing is in CSS pixels; board, food and tiles are cached sprites.
 */
import { CATALOG } from '../catalog.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { rand, pick, clamp, lerp, listeners, GAME_KEYS, fa, FONT, loadFont } from '../lib/util.js';

export const achievements = CATALOG.snake.achievements;

const APPLES_PER_LEVEL = 5;
const GOLD_LIFE = 6;
const POWER_LIFE = 9;
const CHAIN_TIME = 4.5; // seconds to reach the next apple and keep the chain
const ARM_TIME = 1.5; // new blocks are outlines (harmless) for this long
const GRACE = 0.09; // last-moment turn window in front of an obstacle
const HOLD = 1.5; // count-in after a pause
const DEATH_TIME = 0.8;
const MODE_KEY = 'kmpr_snake_mode';
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const FLIP = { up: 'down', down: 'up', left: 'right', right: 'left' };
// Icons: 24px stroke paths, shared by the canvas tiles and the legend.
const POWERS = {
	slow: { label: 'آهسته', color: '#38bdf8', dur: 6, icon: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2' },
	ghost: { label: 'شبح', color: '#a78bfa', dur: 6, icon: 'M5 20v-9a7 7 0 0 1 14 0v9l-2.4-2-2.3 2-2.3-2-2.3 2-2.3-2zM9.6 10.5v1M14.4 10.5v1' },
	double: { label: 'امتیاز دوبل', color: '#fbbf24', dur: 8, icon: 'M6 12.5l6-6 6 6M6 18.5l6-6 6 6' },
	shrink: { label: 'کوتاه‌شدن', color: '#fb7185', dur: 0, icon: 'M4 4l6 6M10 5v5H5M20 20l-6-6M14 19v-5h5' },
};
const MODES = {
	wrap: ['بی‌دیوار', 'از هر لبه رد شو و از طرف دیگر برگرد.'],
	walls: ['دیواردار <bdi dir="ltr">×۱٫۵</bdi>', 'لبه‌ها کشنده‌اند، ولی امتیازها یک‌ونیم برابر است.'],
};
const SHAPES = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]]];

// Body colour ramps (head → tail), built once.
const ramp = (h0, h1, s, l0, l1) => Array.from({ length: 16 }, (_, i) => `hsl(${lerp(h0, h1, i / 15)},${s}%,${lerp(l0, l1, i / 15)}%)`);
const SKINS = {
	live: { body: ramp(156, 186, 72, 56, 38), edge: '#0a3a3a', head: '#5eead4', eye: '#04121f' },
	ghost: { body: ramp(256, 262, 45, 34, 24), edge: '#a78bfa', head: '#c4b5fd', eye: '#1e1b4b' },
	dead: { body: ramp(220, 220, 14, 46, 32), edge: '#1e293b', head: '#94a3b8', eye: '#0f172a' },
};
// Left-to-right isolate, so «+۱۲» keeps its sign on the left in an RTL canvas.
const plus = (n) => '\u2066+' + fa(n) + '\u2069';
const icon = (P) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${P.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P.icon}"/></svg>`;

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '4/5');
	const L = listeners();
	const fx = new Particles(api.reducedMotion ? 60 : 260);
	const shake = new Shake(!api.reducedMotion);
	const texts = new FloatTexts();
	const accent = api.accent || '#34d399';
	let s = null;
	let mode = 'wrap';
	try {
		mode = localStorage.getItem(MODE_KEY) === 'walls' ? 'walls' : 'wrap';
	} catch (e) {
		/* ignore */
	}

	let loop = null;
	let clock = 0; // drives idle animation; stops with the loop
	let ready = false; // onResize fires synchronously inside createCanvas
	let grid = { cell: 20, ox: 0, oy: 0 };
	const cv = createCanvas(stage, { onResize: () => ready && resized() });
	cv.canvas.setAttribute('aria-label', 'صحنه بازی مار نئونی');
	const { ctx, view } = cv;

	/* ---------- DOM: ready panel + d-pad ---------- */
	const panel = document.createElement('div');
	panel.className = 'snk-ready';
	panel.hidden = true;
	panel.innerHTML = `
		<div class="snk-mode" role="group" aria-label="حالت بازی">${Object.keys(MODES).map((m) => `<button type="button" data-mode="${m}">${MODES[m][0]}</button>`).join('')}</div>
		<p class="snk-ready__desc" aria-live="polite"></p>
		<ul class="snk-ready__legend" aria-label="پاورآپ‌ها">${Object.values(POWERS).map((P) => `<li>${icon(P)}${P.label}</li>`).join('')}</ul>
		<p class="snk-ready__go">${api.touch ? 'برای شروع انگشتت را روی صفحه بکش' : 'برای شروع یک کلید جهت یا <bdi>WASD</bdi> بزن'}</p>`;
	stage.appendChild(panel);

	const pad = document.createElement('div');
	pad.className = 'snk-pad';
	pad.hidden = true;
	pad.innerHTML = [['up', 'بالا', 0], ['left', 'چپ', -90], ['down', 'پایین', 180], ['right', 'راست', 90]]
		.map(([d, t, r]) => `<button type="button" data-dir="${d}" aria-label="${t}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="transform:rotate(${r}deg)"><path d="m5 15 7-7 7 7"/></svg></button>`)
		.join('');
	stage.appendChild(pad);

	/* ---------- layout ---------- */
	const STRIP = 32; // level pips + active power-ups, above the board
	/** Free rectangle for the board after the strip and the d-pad. */
	const area = () => {
		const M = 10;
		let w = view.w - M * 2;
		let h = view.h - STRIP - M - 4;
		if (!pad.hidden) {
			const side = view.w > view.h;
			pad.classList.toggle('is-side', side);
			if (side) w -= pad.offsetWidth + 10;
			else h -= pad.offsetHeight + 16;
		}
		return { x: M, y: STRIP + 4, w: Math.max(80, w), h: Math.max(80, h) };
	};
	/** Board size for a new run: similar cell count on every screen, shape follows the screen. */
	const boardSize = () => {
		const a = area();
		const n = clamp((a.w * a.h) / 784, 300, 480);
		const ratio = clamp(a.w / a.h, 0.55, 2.3);
		const rows = clamp(Math.round(Math.sqrt(n / ratio)), 11, 24);
		return { rows, cols: clamp(Math.round(rows * ratio), 12, 34) };
	};
	const layout = () => {
		const a = area();
		const cell = Math.min(a.w / s.cols, a.h / s.rows);
		grid = { cell, ox: a.x + (a.w - cell * s.cols) / 2, oy: a.y + (a.h - cell * s.rows) / 2 };
		panel.style.cssText = `left:${grid.ox}px;top:${grid.oy}px;width:${cell * s.cols}px;height:${cell * s.rows * 0.74}px`;
		paintStatic();
	};
	const resized = () => {
		// Until the first move the board still adapts (fullscreen and rotation arrive after start()).
		if (!s.started) s = newRun();
		layout();
		if (!loop.running) draw();
	};

	/* ---------- cached sprites ---------- */
	const board = document.createElement('canvas');
	const sprites = {};
	const roundRect = (c, x, y, w, h, r) => {
		c.beginPath();
		if (c.roundRect) c.roundRect(x, y, w, h, r);
		else c.rect(x, y, w, h);
	};
	/** Sprite of `size` cells, drawn in a unit space: 1 = one cell, origin = centre. */
	const sprite = (size, paint) => {
		const c = document.createElement('canvas');
		const px = Math.ceil(grid.cell * size * view.dpr);
		c.width = c.height = px;
		const g = c.getContext('2d');
		g.scale(px / size, px / size);
		g.translate(size / 2, size / 2);
		paint(g);
		return { c, size };
	};
	const glow = (g, color, r) => {
		const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
		gr.addColorStop(0, color + '66');
		gr.addColorStop(1, color + '00');
		g.fillStyle = gr;
		g.fillRect(-r, -r, r * 2, r * 2);
	};
	const apple = (light, dark, halo) => (g) => {
		glow(g, halo, 1);
		const gr = g.createRadialGradient(-0.12, -0.1, 0.04, 0, 0.05, 0.46);
		gr.addColorStop(0, light);
		gr.addColorStop(1, dark);
		g.fillStyle = gr;
		g.beginPath();
		g.moveTo(0, -0.2);
		g.bezierCurveTo(0.16, -0.36, 0.44, -0.26, 0.4, 0.06);
		g.bezierCurveTo(0.38, 0.32, 0.18, 0.46, 0, 0.38);
		g.bezierCurveTo(-0.18, 0.46, -0.38, 0.32, -0.4, 0.06);
		g.bezierCurveTo(-0.44, -0.26, -0.16, -0.36, 0, -0.2);
		g.fill();
		g.strokeStyle = '#8b5e3c';
		g.lineWidth = 0.07;
		g.lineCap = 'round';
		g.beginPath();
		g.moveTo(0, -0.2);
		g.quadraticCurveTo(0, -0.34, 0.06, -0.42);
		g.stroke();
		g.fillStyle = '#4ade80';
		g.beginPath();
		g.moveTo(0.04, -0.3);
		g.quadraticCurveTo(0.14, -0.5, 0.34, -0.42);
		g.quadraticCurveTo(0.24, -0.24, 0.04, -0.3);
		g.fill();
		g.fillStyle = 'rgba(255,255,255,.55)';
		g.beginPath();
		g.ellipse(-0.18, -0.08, 0.06, 0.11, 0.5, 0, 7);
		g.fill();
	};
	const paintStatic = () => {
		const { cell, ox, oy } = grid;
		const { cols, rows } = s;
		const W = cols * cell;
		const H = rows * cell;
		board.width = cv.canvas.width;
		board.height = cv.canvas.height;
		const g = board.getContext('2d');
		g.scale(view.dpr, view.dpr);
		const bg = g.createLinearGradient(0, 0, 0, view.h);
		bg.addColorStop(0, '#0b1224');
		bg.addColorStop(1, '#070c1a');
		g.fillStyle = bg;
		g.fillRect(0, 0, view.w, view.h);
		const walls = s.mode === 'walls';
		g.save();
		roundRect(g, ox, oy, W, H, 10);
		g.fillStyle = '#101a33';
		g.fill();
		g.clip();
		g.fillStyle = '#121e3b';
		for (let y = 0; y < rows; y++) for (let x = y % 2; x < cols; x += 2) g.fillRect(ox + x * cell, oy + y * cell, cell, cell);
		g.restore();
		roundRect(g, ox - 2, oy - 2, W + 4, H + 4, 12);
		if (walls) {
			g.lineWidth = 8;
			g.strokeStyle = 'rgba(251,113,133,.16)';
			g.stroke();
			g.lineWidth = 3.5;
			g.strokeStyle = '#fb7185';
		} else {
			g.lineWidth = 2;
			g.strokeStyle = 'rgba(94,234,212,.5)';
			g.setLineDash([5, 9]);
		}
		g.stroke();

		sprites.apple = sprite(2, apple('#ff8fa0', '#e11d48', '#fb7185'));
		sprites.gold = sprite(2, apple('#fff3b0', '#f59e0b', '#fbbf24'));
		sprites.block = sprite(1, (c) => {
			roundRect(c, -0.45, -0.42, 0.9, 0.88, 0.2);
			c.fillStyle = '#2b3654';
			c.fill();
			roundRect(c, -0.45, -0.46, 0.9, 0.82, 0.2);
			c.fillStyle = '#64748b';
			c.fill();
			roundRect(c, -0.34, -0.36, 0.68, 0.6, 0.13);
			c.fillStyle = '#52607a';
			c.fill();
		});
		for (const k of Object.keys(POWERS)) {
			const P = POWERS[k];
			sprites[k] = sprite(2, (c) => {
				glow(c, P.color, 0.95);
				roundRect(c, -0.45, -0.45, 0.9, 0.9, 0.26);
				c.fillStyle = '#0b1224';
				c.fill();
				c.lineWidth = 0.08;
				c.strokeStyle = P.color;
				c.stroke();
				c.scale(0.03, 0.03);
				c.translate(-12, -12);
				c.lineWidth = 2.8;
				c.lineCap = c.lineJoin = 'round';
				c.stroke(new Path2D(P.icon));
			});
		}
	};

	/* ---------- run state ---------- */
	const wrapAbs = (d, n) => {
		const a = Math.abs(d);
		return s.mode === 'wrap' ? Math.min(a, n - a) : a;
	};
	/** Steps between two cells, counting the way through the edge in wrap mode. */
	const dist = (ax, ay, bx, by) => wrapAbs(ax - bx, s.cols) + wrapAbs(ay - by, s.rows);
	const at = (list, x, y) => list.find((p) => p.x === x && p.y === y);
	const occupancy = () => {
		const o = new Uint8Array(s.cols * s.rows);
		const mark = (p) => p && (o[p.y * s.cols + p.x] = 1);
		s.snake.forEach(mark);
		s.blocks.forEach(mark);
		mark(s.apple);
		mark(s.power);
		return o;
	};
	/** Random free cell at least `far` steps from the head; falls back to any free cell; null = board full. */
	const freeCell = (far) => {
		const o = occupancy();
		const h = s.snake[0];
		const good = [];
		const any = [];
		for (let i = 0; i < o.length; i++) {
			if (o[i]) continue;
			any.push(i);
			if (dist(i % s.cols, Math.floor(i / s.cols), h.x, h.y) >= far) good.push(i);
		}
		const list = good.length ? good : any;
		if (!list.length) return null;
		const i = pick(list);
		return { x: i % s.cols, y: Math.floor(i / s.cols) };
	};
	const spawnApple = () => {
		s.apple = null;
		const c = freeCell(3);
		if (c) s.apple = { ...c, golden: s.eaten > 3 && Math.random() < 0.14, t: 0 };
	};
	const spawnPower = () => {
		const c = freeCell(4);
		if (!c) return;
		const kinds = Object.keys(POWERS).filter((k) => k !== 'shrink' || s.snake.length >= 9);
		s.power = { ...c, kind: pick(kinds), t: 0 };
	};
	/** New layout for the level. Pieces never touch each other or the border, so no cell becomes a trap. */
	const layBlocks = () => {
		for (const b of s.blocks) {
			const p = toPx(b.x, b.y);
			fx.burst(p.x, p.y, { n: 3, color: '#64748b', speed: 70, life: 0.5 });
		}
		s.blocks = [];
		const target = Math.min(2 + s.level * 2, Math.round(s.cols * s.rows * 0.1));
		const o = occupancy();
		const h = s.snake[0];
		const [dx, dy] = DIRS[s.dir];
		const lane = (x, y) => {
			for (let k = 1; k <= 9; k++) if ((h.x + dx * k + s.cols) % s.cols === x && (h.y + dy * k + s.rows) % s.rows === y) return true;
			return false;
		};
		for (let tries = 0; tries < 300 && s.blocks.length < target; tries++) {
			const bx = 1 + Math.floor(Math.random() * (s.cols - 2));
			const by = 1 + Math.floor(Math.random() * (s.rows - 2));
			const piece = pick(SHAPES).map(([x, y]) => ({ x: bx + x, y: by + y, t: 0, on: false }));
			const ok = piece.every((p) => p.x < s.cols - 1 && p.y < s.rows - 1 && !o[p.y * s.cols + p.x] && dist(p.x, p.y, h.x, h.y) > 4 && !lane(p.x, p.y) && !s.blocks.some((b) => Math.abs(b.x - p.x) < 2 && Math.abs(b.y - p.y) < 2));
			if (ok) s.blocks.push(...piece);
		}
	};
	const newRun = () => {
		const { cols, rows } = boardSize();
		const cx = Math.floor(cols / 2);
		const cy = Math.floor(rows * 0.84);
		return {
			cols, rows, mode,
			snake: [0, 1, 2].map((i) => ({ x: cx - i, y: cy })),
			tail: null, // cell the tail is leaving (for smooth motion)
			dir: 'right',
			queue: [],
			grow: 0, k: 1, hold: 0, grace: 0,
			score: 0, level: 1, eaten: 0, golds: 0, powersTaken: 0,
			chain: 0, chainT: 0, bestChain: 0, maxLen: 3,
			apple: null, power: null, blocks: [], bulges: [],
			effects: { slow: 0, ghost: 0, double: 0 },
			powerTimer: 6, cause: '',
			dead: false, deadT: 0, started: false,
		};
	};
	// 0.135 s per cell at level 1, easing towards 0.068 s (never faster).
	const tickTime = () => (0.068 + 0.067 * Math.pow(0.87, s.level - 1)) * (s.effects.slow > 0 ? 1.7 : 1);
	const skin = () => (s.dead ? SKINS.dead : s.effects.ghost > 0 && (s.effects.ghost > 1.5 || Math.floor(s.effects.ghost * 8) % 2 === 0) ? SKINS.ghost : SKINS.live);

	const setPad = (on) => {
		if (pad.hidden !== on) return;
		pad.hidden = !on;
		resized();
	};
	const setMode = (m) => {
		mode = s.mode = m;
		try {
			localStorage.setItem(MODE_KEY, m);
		} catch (e) {
			/* ignore */
		}
		showMode();
		paintStatic();
	};
	const showMode = () => {
		panel.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
		panel.querySelector('.snk-ready__desc').textContent = MODES[mode][1];
	};
	const begin = (d) => {
		if (d === FLIP[s.dir]) s.snake.reverse();
		s.dir = d;
		s.started = true;
		panel.hidden = true;
		spawnApple();
		api.sfx('click');
		stage.focus({ preventScroll: true });
	};
	/** One entry point for keys, swipes and the pad. */
	const turn = (d) => {
		if (!s || s.dead || !api.running) return;
		if (!s.started) return begin(d);
		s.hold = 0; // a player who already steers does not need the rest of the count-in
		const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
		if (d === last || d === FLIP[last]) return;
		if (s.queue.length < 3) s.queue.push(d);
	};

	const die = (cause) => {
		s.dead = true;
		s.cause = cause;
		shake.add(6, 0.3);
		const c = toPx(s.snake[0].x, s.snake[0].y);
		fx.burst(c.x, c.y, { n: 36, color: '#fb7185', speed: 240, life: 0.8 });
		api.sfx('hurt');
		if (navigator.vibrate) navigator.vibrate(90);
	};
	const say = (x, y, text, color, size) => texts.add(clamp(x, 50, view.w - 50), Math.max(y, STRIP + 24), text, color, size);

	const eat = (x, y) => {
		const golden = s.apple.golden;
		s.chain = s.chainT > 0 ? s.chain + 1 : 1;
		s.chainT = CHAIN_TIME;
		s.bestChain = Math.max(s.bestChain, s.chain);
		const base = golden ? 60 : 10 + s.level * 2;
		const bonus = Math.min(s.chain - 1, 5) * 2;
		const pts = Math.round((base + bonus) * (s.effects.double > 0 ? 2 : 1) * (s.mode === 'walls' ? 1.5 : 1));
		s.score += pts;
		s.eaten++;
		s.grow += golden ? 3 : 1;
		s.bulges.push(0);
		const c = toPx(x, y);
		fx.burst(c.x, c.y, { n: golden ? 30 : 14, color: golden ? '#fde047' : '#fb7185', speed: 170, life: 0.55 });
		say(c.x, c.y - 18, plus(pts), golden ? '#fde047' : '#fecdd3', golden ? 24 : 18);
		api.sfx(golden ? 'level' : 'coin');
		if (golden) {
			s.golds++;
			api.unlock('golden');
		}
		if (s.mode === 'walls' && s.eaten >= 15) api.unlock('walls');
		if (s.eaten % APPLES_PER_LEVEL === 0) {
			s.level++;
			layBlocks();
			api.hud({ level: s.level });
			api.sfx('level');
			say(grid.ox + (s.cols * grid.cell) / 2, grid.oy + s.rows * grid.cell * 0.3, `مرحله ${fa(s.level)}`, '#f8fafc', 28);
			if (s.level >= 5) api.unlock('level5');
		}
		api.setScore(s.score);
		if (s.score >= 3000) api.unlock('s3k');
		spawnApple();
	};
	const takePower = (x, y) => {
		const kind = s.power.kind;
		const P = POWERS[kind];
		const c = toPx(x, y);
		s.power = null;
		fx.burst(c.x, c.y, { n: 18, color: P.color, speed: 180, life: 0.55 });
		say(c.x, c.y - 18, P.label, P.color, 17);
		api.sfx('ach');
		if (++s.powersTaken >= 3) api.unlock('power');
		if (kind === 'shrink') {
			const cut = Math.floor(s.snake.length / 3);
			if (s.snake.length - cut >= 3) {
				s.snake.length -= cut;
				s.tail = null;
			}
			s.score += 15;
			api.setScore(s.score);
		} else s.effects[kind] = P.dur;
	};

	/** Move one cell. Returns false while the grace window holds the snake in front of an obstacle. */
	const step = (waited) => {
		if (s.queue.length) s.dir = s.queue.shift();
		const [dx, dy] = DIRS[s.dir];
		const h = s.snake[0];
		let nx = h.x + dx;
		let ny = h.y + dy;
		let hit = '';
		const ghost = s.effects.ghost > 0;
		if (nx < 0 || ny < 0 || nx >= s.cols || ny >= s.rows) {
			if (s.mode === 'walls' && !ghost) hit = 'wall';
			nx = (nx + s.cols) % s.cols;
			ny = (ny + s.rows) % s.rows;
		}
		if (!hit && !ghost) {
			const b = at(s.blocks, nx, ny);
			if (b && b.on) hit = 'block';
			else {
				// The last segment moves away in the same step, unless the snake is growing.
				const n = s.snake.length - (s.grow ? 0 : 1);
				for (let i = 0; i < n; i++) if (s.snake[i].x === nx && s.snake[i].y === ny) hit = 'self';
			}
		}
		if (hit) {
			if (waited < GRACE) return false;
			die(hit);
			return true;
		}
		s.snake.unshift({ x: nx, y: ny });
		if (s.grow > 0) {
			s.grow--;
			s.tail = null;
		} else s.tail = s.snake.pop();
		for (let i = 0; i < s.bulges.length; i++) s.bulges[i]++;
		if (s.bulges.length && s.bulges[0] > s.snake.length) s.bulges.shift();
		if (s.apple && s.apple.x === nx && s.apple.y === ny) eat(nx, ny);
		if (s.power && s.power.x === nx && s.power.y === ny) takePower(nx, ny);
		if (s.snake.length !== s.shownLen) {
			s.shownLen = s.snake.length;
			s.maxLen = Math.max(s.maxLen, s.shownLen);
			api.hud({ extra: fa(s.shownLen) });
			if (s.maxLen >= 20) api.unlock('len20');
		}
		if (!s.apple) {
			spawnApple();
			if (!s.apple) {
				// no free cell anywhere: the board is complete
				s.dead = true;
				s.cause = 'full';
				api.sfx('level');
			}
		}
		return true;
	};

	const summary = () => {
		if (s.cause === 'full') return `باورنکردنی! کل صفحه را پر کردی: ${fa(s.eaten)} سیب و طول ${fa(s.maxLen)}.`;
		const why = { wall: 'به دیوار خوردی', block: 'به مانع خوردی', self: 'به بدن خودت خوردی' }[s.cause];
		if (!s.eaten) return `${why} و سیبی نخوردی. ${s.mode === 'walls' ? 'حالت بی‌دیوار برای گرم‌شدن راحت‌تر است.' : 'آرام شروع کن؛ سرعت فقط با مرحله‌ها بالا می‌رود.'}`;
		const tip = s.bestChain < 3
			? 'سیب‌ها را پشت سر هم و سریع بخور تا زنجیره امتیاز بیشتری بدهد.'
			: { wall: 'یک خانه از لبه فاصله بگیر تا جای پیچیدن داشته باشی.', block: 'موقع عوض شدن مرحله، مانع‌های تازه اول کم‌رنگ‌اند؛ همان لحظه مسیرت را عوض کن.', self: 'وقتی بلند شدی، کنار لبه‌ها حرکت کن تا وسط صفحه باز بماند.' }[s.cause];
		return `${fa(s.eaten)} سیب خوردی، طولت به ${fa(s.maxLen)} رسید${s.bestChain > 2 ? ` و بهترین زنجیره‌ات ${fa(s.bestChain)} سیب بود` : ''}. ${why}؛ ${tip}`;
	};

	const update = (dt) => {
		clock += dt;
		fx.update(dt);
		texts.update(dt);
		shake.update(dt);
		if (!s.started) return;
		if (s.dead) {
			s.deadT += dt;
			if (s.deadT > DEATH_TIME && !s.reported) {
				s.reported = true;
				api.over({ score: s.score, meta: { level: s.level, length: s.maxLen, mode: s.mode, summary: summary() } });
			}
			return;
		}
		if (s.hold > 0) {
			s.hold -= dt;
			return;
		}
		for (const k in s.effects) s.effects[k] = Math.max(0, s.effects[k] - dt);
		s.chainT = Math.max(0, s.chainT - dt);
		if (s.apple) {
			s.apple.t += dt;
			if (s.apple.golden && s.apple.t > GOLD_LIFE) {
				s.apple.golden = false; // turns into a normal apple in place
				s.apple.t = 0;
			}
		}
		if (s.power) {
			s.power.t += dt;
			if (s.power.t > POWER_LIFE) s.power = null;
		} else if ((s.powerTimer -= dt) <= 0) {
			s.powerTimer = rand(7, 13);
			spawnPower();
		}
		for (const b of s.blocks) {
			b.t += dt;
			// Solid only when it cannot appear on top of the player or right in front of them.
			if (!b.on && b.t > ARM_TIME && !at(s.snake, b.x, b.y) && dist(b.x, b.y, s.snake[0].x, s.snake[0].y) > 2) b.on = true;
		}
		s.k += dt / tickTime();
		let guard = 0;
		while (s.k >= 1 && !s.dead && guard++ < 4) {
			if (!step(s.grace)) {
				s.k = 1;
				s.grace += dt;
				break;
			}
			s.grace = 0;
			s.k = s.dead ? 1 : Math.min(s.k - 1, 1);
		}
	};

	/* ---------- render ---------- */
	const toPx = (x, y) => ({ x: grid.ox + (x + 0.5) * grid.cell, y: grid.oy + (y + 0.5) * grid.cell });
	const stamp = (sp, x, y, scale = 1) => {
		const d = grid.cell * sp.size * scale;
		ctx.drawImage(sp.c, grid.ox + (x + 0.5) * grid.cell - d / 2, grid.oy + (y + 0.5) * grid.cell - d / 2, d, d);
	};
	// Snake polyline in unwrapped cell coordinates (reused buffers; a board has at most 720 cells).
	const X = new Float32Array(1024);
	const Y = new Float32Array(1024);
	const near = (d, n) => (d > 1 ? d - n : d < -1 ? d + n : d);
	const buildPath = () => {
		const b = s.snake;
		const n = b.length;
		X[0] = b[0].x;
		Y[0] = b[0].y;
		for (let i = 1; i < n; i++) {
			X[i] = X[i - 1] + near(b[i].x - b[i - 1].x, s.cols);
			Y[i] = Y[i - 1] + near(b[i].y - b[i - 1].y, s.rows);
		}
		const moving = s.k < 1;
		let m = n;
		if (moving && s.tail) {
			X[n] = X[n - 1] + near(s.tail.x - b[n - 1].x, s.cols) * (1 - s.k);
			Y[n] = Y[n - 1] + near(s.tail.y - b[n - 1].y, s.rows) * (1 - s.k);
			m++;
		}
		if (moving) {
			X[0] = lerp(X[1], X[0], s.k);
			Y[0] = lerp(Y[1], Y[0], s.k);
		}
		return m;
	};
	const line = (x0, y0, x1, y1) => {
		const { cell, ox, oy } = grid;
		ctx.beginPath();
		ctx.moveTo(ox + (x0 + 0.5) * cell, oy + (y0 + 0.5) * cell);
		ctx.lineTo(ox + (x1 + 0.5) * cell + 0.01, oy + (y1 + 0.5) * cell);
		ctx.stroke();
	};
	/** Draw segment i (or the part f0…f1 of it) where it lies on the board; twice when it crosses an edge. */
	const segment = (i, f0 = 0, f1 = 1) => {
		const { cols, rows } = s;
		const x0 = lerp(X[i], X[i + 1], f0);
		const y0 = lerp(Y[i], Y[i + 1], f0);
		const x1 = lerp(X[i], X[i + 1], f1);
		const y1 = lerp(Y[i], Y[i + 1], f1);
		const ax = Math.floor((X[i] + 0.5) / cols) * cols;
		const ay = Math.floor((Y[i] + 0.5) / rows) * rows;
		const bx = Math.floor((X[i + 1] + 0.5) / cols) * cols;
		const by = Math.floor((Y[i + 1] + 0.5) / rows) * rows;
		line(x0 - ax, y0 - ay, x1 - ax, y1 - ay);
		if (ax !== bx || ay !== by) line(x0 - bx, y0 - by, x1 - bx, y1 - by);
	};
	let face = 0; // drawn head angle, eases towards the direction
	const drawHead = (sk, dt, halo) => {
		const { cell, ox, oy } = grid;
		const [dx, dy] = DIRS[s.dir];
		let turnBy = Math.atan2(dy, dx) - face;
		turnBy = Math.atan2(Math.sin(turnBy), Math.cos(turnBy));
		face += turnBy * (dt ? Math.min(1, dt * 26) : 1);
		const hx = ((X[0] + 0.5 + s.cols * 2) % s.cols) - 0.5;
		const hy = ((Y[0] + 0.5 + s.rows * 2) % s.rows) - 0.5;
		const ap = s.apple;
		const hungry = ap && !s.dead ? clamp(1.5 - Math.hypot(ap.x - hx, ap.y - hy) / 1.6, 0, 1) : 0;
		// near an edge the head shows on both sides
		for (const sx of hx < 0.2 ? [0, s.cols] : hx > s.cols - 1.2 ? [0, -s.cols] : [0]) {
			for (const sy of hy < 0.2 ? [0, s.rows] : hy > s.rows - 1.2 ? [0, -s.rows] : [0]) {
				ctx.save();
				ctx.translate(ox + (hx + sx + 0.5) * cell, oy + (hy + sy + 0.5) * cell);
				ctx.rotate(face);
				ctx.scale(cell, cell);
				if (halo) {
					ctx.beginPath();
					ctx.ellipse(0.02, 0, 0.53, 0.47, 0, 0, 7);
					ctx.fillStyle = sk.edge;
					ctx.fill();
					ctx.restore();
					continue;
				}
				if (!s.dead && !api.reducedMotion && clock % 2.4 < 0.22) {
					ctx.strokeStyle = '#fb7185';
					ctx.lineWidth = 0.07;
					ctx.beginPath();
					ctx.moveTo(0.4, 0);
					ctx.lineTo(0.68, 0);
					ctx.lineTo(0.8, -0.1);
					ctx.moveTo(0.68, 0);
					ctx.lineTo(0.8, 0.1);
					ctx.stroke();
				}
				ctx.beginPath();
				// mouth: a wedge that opens next to an apple
				const mouth = hungry * 0.55;
				ctx.ellipse(0.02, 0, 0.46, 0.4, 0, mouth, Math.PI * 2 - mouth);
				if (mouth) ctx.lineTo(0.08, 0);
				ctx.fillStyle = sk.head;
				ctx.fill();
				for (const e of [-0.21, 0.21]) {
					if (s.dead) {
						ctx.strokeStyle = sk.eye;
						ctx.lineWidth = 0.06;
						ctx.beginPath();
						ctx.moveTo(0, e - 0.08);
						ctx.lineTo(0.16, e + 0.08);
						ctx.moveTo(0.16, e - 0.08);
						ctx.lineTo(0, e + 0.08);
						ctx.stroke();
						continue;
					}
					ctx.fillStyle = '#fff';
					ctx.beginPath();
					ctx.arc(0.06, e, 0.135, 0, 7);
					ctx.fill();
					ctx.fillStyle = sk.eye;
					ctx.beginPath();
					ctx.arc(0.11, e, 0.075, 0, 7);
					ctx.fill();
				}
				ctx.restore();
			}
		}
	};
	const drawSnake = (dt) => {
		const { cell } = grid;
		const m = buildPath();
		const sk = skin();
		// after a crash the body dissolves from the tail
		const last = s.dead && s.cause !== 'full' ? Math.ceil((m - 1) * clamp(1 - s.deadT / (DEATH_TIME * 0.85), 0, 1)) : m - 1;
		const width = (i) => {
			let w = 0.72 * Math.min(1, 0.4 + (m - 1 - i) * 0.13);
			for (const b of s.bulges) w += 0.18 * Math.max(0, 1 - Math.abs(b - i) / 1.2);
			return w * cell;
		};
		/** One pass over the body; parts with a changing width (tail, a swallowed apple) are split finer. */
		const pass = (extra, colors) => {
			for (let i = last - 1; i >= 0; i--) {
				if (colors) ctx.strokeStyle = colors[Math.min(15, Math.floor((i * 16) / Math.max(12, m)))];
				let parts = i > m - 7 ? 4 : 1;
				for (const b of s.bulges) if (Math.abs(b - i - 0.5) < 1.8) parts = 4;
				for (let q = parts - 1; q >= 0; q--) {
					ctx.lineWidth = width(i + (q + 0.5) / parts) + extra;
					segment(i, q / parts, (q + 1) / parts);
				}
			}
		};
		ctx.lineCap = 'round';
		ctx.strokeStyle = sk.edge;
		pass(cell * 0.15);
		drawHead(sk, dt, true);
		pass(0, sk.body);
		ctx.strokeStyle = 'rgba(255,255,255,.16)';
		ctx.lineWidth = cell * 0.13;
		ctx.setLineDash([cell * 0.01, cell * 0.5]);
		for (let i = last - 2; i >= 1; i--) segment(i);
		ctx.setLineDash([]);
		drawHead(sk, 0.0001);
	};
	const drawStrip = () => {
		const y = STRIP / 2 + 1;
		const L0 = grid.ox;
		const R0 = grid.ox + s.cols * grid.cell;
		// level progress (right)
		ctx.textBaseline = 'middle';
		ctx.textAlign = 'right';
		ctx.font = `700 13px ${FONT}`;
		ctx.fillStyle = '#a3b1c9';
		const label = 'تا مرحله بعد';
		ctx.fillText(label, R0 - 2, y);
		const x0 = R0 - 12 - (s.labelW ||= ctx.measureText(label).width);
		const done = s.eaten % APPLES_PER_LEVEL;
		for (let i = 0; i < APPLES_PER_LEVEL; i++) {
			ctx.beginPath();
			ctx.arc(x0 - i * 13, y, 4, 0, 7);
			ctx.fillStyle = i < done ? accent : '#24304d';
			ctx.fill();
		}
		// active power-ups (left): icon + remaining time
		let x = L0 + 2;
		for (const k in s.effects) {
			const left = s.effects[k];
			if (left <= 0) continue;
			const P = POWERS[k];
			ctx.save();
			ctx.translate(x, y - 10);
			ctx.scale(20 / 24, 20 / 24);
			ctx.strokeStyle = P.color;
			ctx.lineWidth = 2.4;
			ctx.lineJoin = 'round';
			ctx.stroke((P.path ||= new Path2D(P.icon)));
			ctx.restore();
			ctx.fillStyle = '#24304d';
			ctx.fillRect(x + 24, y - 2, 26, 4);
			ctx.fillStyle = P.color;
			ctx.fillRect(x + 24, y - 2, (26 * left) / P.dur, 4);
			x += 58;
		}
		if (s.chain > 1 && s.chainT > 0 && x0 - 70 - x > 66) {
			ctx.textAlign = 'left';
			ctx.fillStyle = '#fde68a';
			ctx.globalAlpha = Math.min(1, s.chainT);
			ctx.fillText(`زنجیره ${fa(s.chain)}`, x + 2, y);
			ctx.globalAlpha = 1;
		}
	};
	let lastDraw = 0;
	const draw = () => {
		const dt = clock - lastDraw;
		lastDraw = clock;
		const { cell, ox, oy } = grid;
		const W = s.cols * cell;
		const H = s.rows * cell;
		ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
		ctx.globalAlpha = 1;
		ctx.fillStyle = '#0b1224';
		ctx.fillRect(0, 0, view.w, view.h);
		ctx.save();
		shake.apply(ctx);
		ctx.drawImage(board, 0, 0, view.w, view.h);

		ctx.save();
		ctx.beginPath();
		ctx.rect(ox, oy, W, H);
		ctx.clip();
		for (const b of s.blocks) {
			if (b.on) stamp(sprites.block, b.x, b.y);
			else {
				// outline = "a block is coming here"
				ctx.globalAlpha = api.reducedMotion ? 0.8 : 0.55 + 0.35 * Math.sin(b.t * 12);
				ctx.strokeStyle = '#fda4af';
				ctx.lineWidth = 2;
				roundRect(ctx, ox + (b.x + 0.12) * cell, oy + (b.y + 0.12) * cell, cell * 0.76, cell * 0.76, cell * 0.2);
				ctx.stroke();
				ctx.globalAlpha = 1;
			}
		}
		const pop = (t) => Math.min(1, 0.3 + t * 5);
		const beat = api.reducedMotion ? 1 : 1 + Math.sin(clock * 5) * 0.05;
		if (s.apple) {
			const a = s.apple;
			stamp(a.golden ? sprites.gold : sprites.apple, a.x, a.y, 1.08 * pop(a.t) * beat);
		}
		if (s.power && (POWER_LIFE - s.power.t > 2 || Math.floor(s.power.t * 6) % 2)) stamp(sprites[s.power.kind], s.power.x, s.power.y, 1.05 * pop(s.power.t));
		drawSnake(dt);
		ctx.restore();

		if (s.apple && s.apple.golden) {
			const p = toPx(s.apple.x, s.apple.y);
			ctx.strokeStyle = '#fde047';
			ctx.lineWidth = 2.5;
			ctx.beginPath();
			ctx.arc(p.x, p.y, cell * 0.72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - s.apple.t / GOLD_LIFE));
			ctx.stroke();
		}
		if (s.started) drawStrip();
		fx.draw(ctx);
		texts.draw(ctx);
		if (s.hold > 0) {
			ctx.fillStyle = 'rgba(7,12,26,.45)';
			ctx.fillRect(ox, oy, W, H);
			ctx.fillStyle = '#f8fafc';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.font = `900 64px ${FONT}`;
			ctx.fillText(fa(Math.ceil((s.hold / HOLD) * 3)), ox + W / 2, oy + H / 2);
			const p = toPx(s.snake[0].x, s.snake[0].y); // where the head is
			ctx.strokeStyle = accent;
			ctx.lineWidth = 3;
			ctx.beginPath();
			ctx.arc(p.x, p.y, cell, 0, 7);
			ctx.stroke();
		}
		ctx.restore();
	};

	loop = createLoop((dt) => {
		update(dt);
		draw();
	});

	/* ---------- input ---------- */
	// Physical keys, so WASD works in every keyboard layout.
	const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
	L.on(window, 'keydown', (e) => {
		if (!api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		const d = KEYS[e.code] || KEYS[e.key];
		if (d) {
			e.preventDefault();
			setPad(false); // keyboard player on a touch laptop: the board gets the room (a touch brings the pad back)
			if (!e.repeat) turn(d);
			return;
		}
		if (!s.started) {
			if (e.key === '1' || e.key === '۱') setMode('wrap');
			else if (e.key === '2' || e.key === '۲') setMode('walls');
			else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && !panel.contains(e.target)) {
				e.preventDefault();
				turn(s.dir);
			}
		} else if (GAME_KEYS.has(e.key)) e.preventDefault();
	});
	L.on(panel, 'click', (e) => {
		const b = e.target.closest('[data-mode]');
		if (!b || !api.running) return;
		setMode(b.dataset.mode);
		api.sfx('click');
	});
	L.on(pad, 'pointerdown', (e) => {
		const b = e.target.closest('[data-dir]');
		if (!b) return;
		e.preventDefault();
		turn(b.dataset.dir);
		if (navigator.vibrate) navigator.vibrate(8);
	});
	// Swipes anywhere on the board; a held finger can chain turns. A plain tap only starts the run.
	let sw = null;
	const swipeStart = (e) => {
		if (!api.running || sw) return;
		sw = { x: e.clientX, y: e.clientY, id: e.pointerId, used: false };
		if (e.pointerType === 'touch') setPad(true);
	};
	const swipeMove = (e) => {
		if (!sw || sw.id !== e.pointerId) return;
		const dx = e.clientX - sw.x;
		const dy = e.clientY - sw.y;
		if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
		turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
		sw.x = e.clientX;
		sw.y = e.clientY;
		sw.used = true;
	};
	const drop = (e) => {
		if (!sw || sw.id !== e.pointerId) return;
		if (e.type === 'pointerup' && !sw.used && !s.started && !panel.contains(e.target)) turn(s.dir);
		sw = null;
	};
	// The mode switch sits on the board, so a swipe may also begin on it.
	for (const el of [cv.canvas, panel]) {
		L.on(el, 'pointerdown', swipeStart);
		L.on(el, 'pointermove', swipeMove);
	}
	L.on(window, 'pointerup', drop);
	L.on(window, 'pointercancel', drop);

	s = newRun();
	ready = true;
	layout();
	draw();
	loadFont().then(() => {
		if (current !== inst) return;
		s.labelW = 0;
		if (!loop.running) draw();
	});

	const hudAll = () => {
		api.hud({ level: s.level, levelLabel: 'مرحله', extra: fa(s.snake.length), extraLabel: 'طول' });
		s.shownLen = s.snake.length;
	};
	const KEEP = ['cols', 'rows', 'mode', 'snake', 'dir', 'grow', 'score', 'level', 'eaten', 'golds', 'powersTaken', 'chain', 'chainT', 'bestChain', 'maxLen', 'apple', 'power', 'blocks', 'effects', 'powerTimer'];
	const inst = {
		/** test/debug hook (read-only use) */
		get _s() {
			return s;
		},
		/** Optional shell hook: tiny JSON snapshot of the run (null = nothing worth resuming). */
		serialize() {
			if (s.dead || !s.started) return null;
			return Object.fromEntries(KEEP.map((k) => [k, s[k]]));
		},
		restore(d) {
			if (!d || !Array.isArray(d.snake) || !d.snake.length || !DIRS[d.dir] || !(d.cols > 0 && d.rows > 0)) return;
			const run = newRun();
			KEEP.forEach((k) => d[k] !== undefined && (run[k] = d[k]));
			run.started = true;
			run.maxLen = Math.max(run.maxLen, run.snake.length);
			run.blocks.forEach((b) => (b.on ??= true)); // snapshots of the previous version
			s = run;
			mode = s.mode;
			panel.hidden = true;
			layout();
			hudAll();
			api.setScore(s.score);
			if (!s.apple) spawnApple();
			draw();
		},
		start() {
			fx.clear();
			texts.list.length = 0;
			sw = null;
			panel.hidden = false;
			pad.hidden = !api.touch;
			cv.fit(); // the stage has just changed size (focus mode); also rebuilds the run through resized()
			s = newRun();
			layout();
			showMode();
			hudAll();
			api.setScore(0);
			loop.start();
		},
		pause() {
			loop.stop();
			sw = null;
		},
		resume() {
			if (s.started && !s.dead) s.hold = HOLD;
			loop.start();
		},
		destroy() {
			loop.stop();
			L.off();
			panel.remove();
			pad.remove();
			cv.destroy();
			if (current === inst) current = null;
		},
	};
	current = inst;
	stage.kmprDebug = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
}
