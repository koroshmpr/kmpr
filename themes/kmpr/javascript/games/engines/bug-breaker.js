/**
 * «باگ‌شکن» — an original dev-themed brick breaker.
 * The paddle is a laptop, the ball is a «{ }» code ball, the bricks are bugs: plain bugs (1 hit),
 * armored bugs (2 hits), golden bugs (bonus) and «فایروال» blocks that never break.
 * Power-ups drop from broken bugs: قهوه (wider laptop), مالتی‌ترد (every ball splits into 3), هات‌فیکس (safety
 * line that saves the last ball once), لینتر (the laptop shoots), بریک‌پوینت (slow balls).
 *
 * World units: the field is always W wide, whatever the screen is; layout() only changes the scale and the
 * free height between the bugs and the laptop, so a rotation never moves a brick or distorts a run.
 *
 * Physics: fixed 1/120 s step, velocities in units/s, and the ball moves in sub-steps no longer than ~70% of its
 * radius, so even a long frame can never tunnel it through a brick or the laptop (the same bug that once sank
 * «کوروش دیباگر» into flat ground). All art is drawn in code; tiles and the backdrop are cached bitmaps.
 */
import { CATALOG } from '../catalog.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { clamp, rand, pick, listeners, fa, faDec, FONT, loadFont } from '../lib/util.js';

export const achievements = CATALOG['bug-breaker'].achievements;

const TAU = Math.PI * 2;
const W = 440;
const COLS = 10;
const CELL_W = W / COLS;
const CELL_H = 28;
const BRICK_W = CELL_W - 4;
const BRICK_H = CELL_H - 4;
const BRICK_TOP = 44;
const ZONE = BRICK_TOP + 7 * CELL_H + 12; // below this line a height change may move balls
const BALL_R = 8.5;
const PAD_H = 13;
const WIDE_ADD = 46;
const MAX_BALLS = 6;
const POWER_CHANCE = 0.2;
const STEP = 1 / 120;
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

const BG = '#070d1c';
const INK = '#f1f5f9';
const MUTED = '#a3b1c6';
const GREEN = '#34d399';
const GOLD = '#fbbf24';
const STEEL = '#8fb0ea';
const RED = '#fb7185';

/* Level patterns: '.' empty · '1' bug · '2' armored bug · 'g' golden bug · '#' firewall (unbreakable). */
const LEVELS = [
	['..........', '1111111111', '1111111111', '1111111111'],
	['1.1.1.1.1.', '.2.2.2.2.2', '1.1.1.1.1.', '.1.1.1.1.1', '2.2.2.2.2.'],
	['....gg....', '...1111...', '..122221..', '.11111111.', '1111111111', '##......##'],
	['2222222222', '1........1', '1.11gg11.1', '1.1####1.1', '1........1', '1111111111'],
	['1#1#1#1#1#', '1111111111', '2222222222', '1111111111', '#.#.gg.#.#'],
	['g........g', '22.2222.22', '11.1111.11', '##.####.##', '1111111111', '2222222222'],
	['..11..11..', '.22....22.', '.11.gg.11.', '11......11', '.11....11.', '.22....22.', '..11..11..'],
	['1111111111', '2.2.2.2.2.', '.#.#..#.#.', '1111gg1111', '.2.2.2.2.2', '1111111111'],
	['1........1', '.1......1.', '.22222222.', '22g2222g22', '2222222222', '.2.2222.2.', '#..2..2..#'],
	['12........', '1212......', '121212....', 'g1212121..', '##..121212', '....##..12'],
	['2222222222', '2111gg1112', '21######12', '2111111112', '2222222222'],
	['#.1.11.1.#', '1212121212', '2121212121', '##..gg..##', '2222222222', '1111111111'],
];
const PTS = { 1: 50, 2: 120, g: 300 };
/* d = 24×24 stroke icon, t = seconds (0 = instant) */
const POWERS = {
	coffee: { name: 'قهوه', note: 'لپ‌تاپ پهن', color: '#fbbf24', t: 12, d: 'M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9ZM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12.5 3v3' },
	multi: { name: 'مالتی‌ترد', note: 'هر توپ سه تا', color: '#7dd3fc', t: 0, d: 'M12 21v-7M12 14 5 7M12 14l7-7M12 14V4M5 11V7h4M19 11V7h-4M9.5 6.5 12 4l2.5 2.5' },
	hotfix: { name: 'هات‌فیکس', note: 'خط نجات', color: '#34d399', t: 0, d: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3ZM9 12h6M12 9v6' },
	laser: { name: 'لینتر', note: 'شلیک خودکار', color: '#fb7185', t: 7, d: 'M13 3 5 14h6l-1 7 8-11h-6l1-7Z' },
	slow: { name: 'بریک‌پوینت', note: 'توپ آهسته', color: '#c4b5fd', t: 9, d: 'M12 4a8 8 0 1 0 .01 0ZM12 8v4.5l3 1.8' },
};
const KINDS = Object.keys(POWERS);
const SFX_PAD = [['triangle', 420, 520, 0.06, 0.05]];
/* The longer the chain, the higher the note (pentatonic). */
const SFX_BRICK = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24].map((n) => [['triangle', 523 * 2 ** (n / 12), 560 * 2 ** (n / 12), 0.09, 0.05]]);
const SFX_ARMOR = [['square', 260, 220, 0.06, 0.035]];
const SFX_WALL = [['sine', 300, 300, 0.03, 0.02]];
const SFX_LASER = [['square', 1100, 500, 0.05, 0.012]];
const SFX_LOST = [['sawtooth', 300, 90, 0.35, 0.05]];

/** Keep «+۲۰» / «×۳» in reading order inside right-to-left text. */
const ltr = (t) => `\u2066${t}\u2069`;
/** Ball speed on a 500-unit-high field; taller fields scale it, so a fall takes the same time on every screen. */
const speedFor = (lvl) => Math.min(600, 360 + (lvl - 1) * 16);
const padFor = (lvl) => Math.max(74, 94 - (lvl - 1) * 2);

let current = null;

export function mount(stage, api) {
	api.setRatio('4/3', '3/4');
	const L = listeners();
	const calm = !!api.reducedMotion;
	const fx = new Particles(calm ? 60 : 260);
	const shake = new Shake(!calm);
	const texts = new FloatTexts();
	const icons = {};
	for (const k of KINDS) icons[k] = new Path2D(POWERS[k].d);
	const back = document.createElement('canvas'); // static layer: page, field, panels
	const g = { k: 1, ox: 0, oy: 0, h: 500, wide: false, panel: 0 };
	const input = { target: null, left: false, right: false, id: null, held: 0 };
	let sprites = {};
	let s = null;
	let loop = null;
	let gone = false;
	let acc = 0;
	let wallAt = 0;

	const cv = createCanvas(stage, {
		vh: 540,
		onResize: () => {
			if (!loop) return; // first call comes before the engine is ready
			layout();
			if (!loop.running) draw();
		},
	});
	const { ctx, view, canvas } = cv;
	canvas.setAttribute('aria-label', 'صحنه بازی باگ‌شکن');
	canvas.style.touchAction = 'none';

	/* ---------- layout & cached art ---------- */
	const padY = () => g.h - 40;

	const layout = () => {
		const { w, h } = view;
		const oldH = g.h;
		g.wide = w > h * 1.2;
		if (g.wide) {
			g.h = 480;
			g.k = Math.min((h - 12) / g.h, (w - 12) / W);
			g.oy = (h - g.h * g.k) / 2;
		} else {
			// Phones: status strip above, free room for the thumb under the laptop.
			const strip = 48;
			const thumb = api.touch ? clamp(h * 0.12, 20, 92) : 10;
			g.k = Math.min((w - 12) / W, (h - strip - thumb) / 500);
			g.h = clamp((h - strip - thumb) / g.k, 500, 600);
			g.oy = strip;
		}
		g.ox = (w - W * g.k) / 2;
		g.panel = g.wide ? Math.min(250, g.ox - 44) : 0;
		if (g.panel < 130) g.panel = 0;
		if (s && oldH !== g.h) {
			const f = (y) => (y <= ZONE ? y : ZONE + ((y - ZONE) * (g.h - ZONE)) / (oldH - ZONE));
			for (const b of s.balls) { b.y = f(b.y); b.vx *= g.h / oldH; b.vy *= g.h / oldH; b.trail.length = 0; }
			for (const d of s.drops) d.y = f(d.y);
			s.ease = 0;
		}
		buildSprites();
		buildBack();
	};

	const box = (c, x, y, w, h, r) => {
		c.beginPath();
		c.moveTo(x + r, y);
		c.arcTo(x + w, y, x + w, y + h, r);
		c.arcTo(x + w, y + h, x, y + h, r);
		c.arcTo(x, y + h, x, y, r);
		c.arcTo(x, y, x + w, y, r);
		c.closePath();
	};
	const sprite = (w, h, paint) => {
		const c = document.createElement('canvas');
		const q = g.k * view.dpr;
		c.width = Math.max(1, Math.ceil(w * q));
		c.height = Math.max(1, Math.ceil(h * q));
		const x = c.getContext('2d');
		x.setTransform(c.width / w, 0, 0, c.height / h, c.width / 2, c.height / 2);
		x.lineCap = 'round';
		x.lineJoin = 'round';
		paint(x);
		return { c, w, h };
	};
	const put = (sp, x, y, k = 1) => ctx.drawImage(sp.c, x - (sp.w * k) / 2, y - (sp.h * k) / 2, sp.w * k, sp.h * k);

	const tile = (c, top, bottom, edge) => {
		const gr = c.createLinearGradient(0, -BRICK_H / 2, 0, BRICK_H / 2);
		gr.addColorStop(0, top);
		gr.addColorStop(1, bottom);
		c.fillStyle = gr;
		box(c, -BRICK_W / 2, -BRICK_H / 2, BRICK_W, BRICK_H, 6);
		c.fill();
		c.strokeStyle = edge;
		c.lineWidth = 1.2;
		box(c, -BRICK_W / 2 + 0.6, -BRICK_H / 2 + 0.6, BRICK_W - 1.2, BRICK_H - 1.2, 5.4);
		c.stroke();
	};
	/** Beetle seen from above, head down (it looks at the player); pupils are drawn live and follow the ball. */
	const beetle = (c, shell, dark, leg) => {
		c.strokeStyle = leg;
		c.lineWidth = 1.7;
		c.beginPath();
		for (const d of [-1, 1]) {
			c.moveTo(d * 6, -5); c.lineTo(d * 11, -7.5); c.lineTo(d * 13.5, -5);
			c.moveTo(d * 7, -1); c.lineTo(d * 13, -0.5);
			c.moveTo(d * 6, 2.5); c.lineTo(d * 11, 4.5); c.lineTo(d * 13, 8);
		}
		c.stroke();
		c.fillStyle = shell;
		c.beginPath(); c.ellipse(0, -2, 8.5, 7.5, 0, 0, TAU); c.fill();
		c.strokeStyle = dark;
		c.lineWidth = 1.2;
		c.beginPath(); c.moveTo(0, -9); c.lineTo(0, 2); c.stroke();
		c.fillStyle = dark;
		c.beginPath(); c.arc(-4.2, -4, 1.5, 0, TAU); c.arc(4.2, -4, 1.5, 0, TAU); c.fill();
		c.beginPath(); c.ellipse(0, 4.5, 7, 4.8, 0, 0, TAU); c.fill();
		c.fillStyle = '#fff';
		c.beginPath(); c.arc(-3.2, 4.3, 2.8, 0, TAU); c.arc(3.2, 4.3, 2.8, 0, TAU); c.fill();
	};
	const buildSprites = () => {
		const bw = CELL_W;
		const bh = CELL_H;
		sprites = {
			1: sprite(bw, bh, (c) => { tile(c, '#1d6f58', '#14503f', '#2f9d7c'); beetle(c, '#6ee7b7', '#0a3529', '#6ee7b7'); }),
			2: sprite(bw, bh, (c) => {
				tile(c, '#4a669c', '#2f4474', '#a9c3f5');
				beetle(c, '#cbdcfb', '#1c2b4f', '#cbdcfb');
				c.fillStyle = '#dbe7fd';
				for (const x of [-1, 1]) for (const y of [-1, 1]) { c.beginPath(); c.arc(x * 16.5, y * 8.5, 1.4, 0, TAU); c.fill(); }
			}),
			hurt: sprite(bw, bh, (c) => {
				tile(c, '#2c3d66', '#22304f', '#5876b0');
				beetle(c, '#8fb0ea', '#14203c', '#8fb0ea');
				c.strokeStyle = '#0a1122';
				c.lineWidth = 1.6;
				c.beginPath();
				c.moveTo(-20, -6); c.lineTo(-15, -3); c.lineTo(-17, 1); c.lineTo(-13, 5);
				c.moveTo(9, -12); c.lineTo(13, -8); c.lineTo(11, -5); c.lineTo(16, -1); c.lineTo(20, -2);
				c.stroke();
			}),
			g: sprite(bw, bh, (c) => { tile(c, '#a87412', '#74500c', '#fcd34d'); beetle(c, '#fde68a', '#5a3c06', '#fde68a'); }),
			'#': sprite(bw, bh, (c) => {
				tile(c, '#3a465e', '#2a3448', '#7486a3');
				c.strokeStyle = '#66768f';
				c.lineWidth = 1.3;
				c.beginPath();
				c.moveTo(-19, 0); c.lineTo(19, 0);
				c.moveTo(-7, -11); c.lineTo(-7, 0); c.moveTo(9, -11); c.lineTo(9, 0);
				c.moveTo(-13, 0); c.lineTo(-13, 11); c.moveTo(1, 0); c.lineTo(1, 11); c.moveTo(14, 0); c.lineTo(14, 11);
				c.stroke();
			}),
			flash: sprite(bw, bh, (c) => { c.fillStyle = '#fff'; box(c, -BRICK_W / 2, -BRICK_H / 2, BRICK_W, BRICK_H, 6); c.fill(); }),
			ball: sprite(46, 46, (c) => {
				const gr = c.createRadialGradient(0, 0, 5, 0, 0, 22);
				gr.addColorStop(0, 'rgba(125,211,252,0.5)');
				gr.addColorStop(1, 'rgba(125,211,252,0)');
				c.fillStyle = gr;
				c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fill();
				c.fillStyle = '#f8fafc';
				c.beginPath(); c.arc(0, 0, BALL_R, 0, TAU); c.fill();
				c.fillStyle = '#0f2747';
				c.font = `700 9.5px ${MONO}`;
				c.textAlign = 'center';
				c.textBaseline = 'middle';
				c.fillText('{}', 0, 0.5);
			}),
		};
		for (const k of KINDS) {
			sprites[k] = sprite(36, 36, (c) => {
				c.fillStyle = '#111c33';
				c.strokeStyle = POWERS[k].color;
				c.lineWidth = 2;
				c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.fill(); c.stroke();
				c.scale(0.78, 0.78);
				c.translate(-12, -12);
				c.lineWidth = 2.2;
				c.stroke(icons[k]);
			});
		}
	};

	/** Static layer in device pixels: background, editor field, side panels. */
	const buildBack = () => {
		back.width = canvas.width;
		back.height = canvas.height;
		const c = back.getContext('2d');
		const { w, h, dpr } = view;
		c.setTransform(dpr, 0, 0, dpr, 0, 0);
		c.fillStyle = BG;
		c.fillRect(0, 0, w, h);
		c.setTransform(dpr * g.k, 0, 0, dpr * g.k, g.ox * dpr, g.oy * dpr);
		const gr = c.createLinearGradient(0, 0, 0, g.h);
		gr.addColorStop(0, '#111c34');
		gr.addColorStop(1, '#0b1326');
		c.fillStyle = gr;
		box(c, 0, 0, W, g.h, 10);
		c.fill();
		// a quiet page of code behind the play
		const bars = [90, 150, 120, 60, 170, 130, 80, 40, 0, 110, 160, 90, 140, 50];
		for (let i = 0, y = 18; y < g.h - 12; i++, y += 24) {
			c.fillStyle = 'rgba(148,163,184,0.07)';
			box(c, 10, y - 3, 10, 6, 3); c.fill();
			const len = bars[i % bars.length];
			if (len) { c.fillStyle = 'rgba(148,163,184,0.035)'; box(c, 34 + (i % 4) * 14, y - 4, len, 8, 4); c.fill(); }
		}
		c.strokeStyle = 'rgba(148,163,184,0.28)';
		c.lineWidth = 2;
		c.beginPath(); // open at the bottom: that is where balls are lost
		c.moveTo(0, g.h); c.lineTo(0, 10); c.arcTo(0, 0, 10, 0, 10); c.lineTo(W - 10, 0); c.arcTo(W, 0, W, 10, 10); c.lineTo(W, g.h);
		c.stroke();
		const low = c.createLinearGradient(0, g.h - 26, 0, g.h);
		low.addColorStop(0, 'rgba(251,113,133,0)');
		low.addColorStop(1, 'rgba(251,113,133,0.16)');
		c.fillStyle = low;
		c.fillRect(1, g.h - 26, W - 2, 26);
		if (!g.wide && api.touch) {
			// a quiet rest for the thumb, so the hand never covers the laptop
			const y = g.oy + g.h * g.k + 14;
			const hh = Math.min(170, h - y - 14);
			if (hh >= 44) {
				c.setTransform(dpr, 0, 0, dpr, 0, 0);
				c.fillStyle = 'rgba(148,163,184,0.06)';
				box(c, g.ox + 4, y, W * g.k - 8, hh, 20); c.fill();
				c.strokeStyle = 'rgba(148,163,184,0.5)';
				c.lineWidth = 2.5;
				c.lineCap = c.lineJoin = 'round';
				const m = y + hh / 2;
				c.beginPath();
				for (const d of [-1, 1]) { c.moveTo(w / 2 + d * 58, m - 8); c.lineTo(w / 2 + d * 67, m); c.lineTo(w / 2 + d * 58, m + 8); }
				c.stroke();
				c.fillStyle = MUTED;
				c.font = `600 13px ${FONT}`;
				c.textAlign = 'center';
				c.textBaseline = 'middle';
				c.fillText('جای انگشت', w / 2, m);
			}
		}
		if (!g.panel) return;
		// left panel: what the power-ups do
		c.setTransform(dpr, 0, 0, dpr, 0, 0);
		const p = legend();
		c.direction = 'rtl';
		c.textBaseline = 'middle';
		c.textAlign = 'right';
		KINDS.forEach((k, i) => {
			const y = p.y + i * p.row + p.row / 2;
			const q = Math.min(34, p.row - 8);
			c.drawImage(sprites[k].c, p.x + p.w - q, y - q / 2, q, q);
			c.fillStyle = INK;
			c.font = `800 14px ${FONT}`;
			c.fillText(POWERS[k].name, p.x + p.w - q - 10, y - 9);
			c.fillStyle = MUTED;
			c.font = `500 12.5px ${FONT}`;
			c.fillText(POWERS[k].note, p.x + p.w - q - 10, y + 9);
		});
	};
	const legend = () => {
		const row = clamp(view.h / 7, 42, 58);
		return { x: g.ox - 20 - Math.min(170, g.panel), w: Math.min(170, g.panel), row, y: (view.h - row * KINDS.length) / 2 };
	};

	/* ---------- run & levels ---------- */
	const buildLevel = (lvl) => {
		const pat = LEVELS[(lvl - 1) % LEVELS.length];
		const again = lvl > LEVELS.length; // second lap: half of the plain bugs get armor
		s.grid = new Array(COLS * 7).fill(null);
		s.bricks = [];
		pat.forEach((row, r) => {
			for (let c = 0; c < COLS; c++) {
				let ch = row[c];
				if (ch === '.') continue;
				if (ch === '1' && again && (r + c) % 2 === 0) ch = '2';
				const b = { r, c, ch, x: c * CELL_W + 2, y: BRICK_TOP + r * CELL_H, hp: ch === '2' ? 2 : 1, hit: 0 };
				s.bricks.push(b);
				s.grid[r * COLS + c] = b;
			}
		});
		count();
		s.total = s.left;
	};
	const count = () => {
		s.left = s.bricks.reduce((n, b) => n + (b.ch !== '#' ? 1 : 0), 0);
	};
	const newBall = () => ({ x: s.pad.x + s.pad.w / 2, y: padY() - BALL_R - 1, vx: 0, vy: 0, stuck: true, aim: rand(0.4, 0.8) * pick([-1, 1]), idle: 0, trail: [], tick: 0 });

	const newRun = () => ({
		t: 0, score: 0, level: 1, lives: 3, combo: 0, comboT: 0, bestCombo: 0, broken: 0, taken: 0, clears: 0, lostThisLevel: false,
		pad: { x: W / 2 - padFor(1) / 2, w: padFor(1), flash: 0 },
		on: { coffee: 0, laser: 0, slow: 0 }, hotfix: false, gun: 0,
		balls: [], bricks: [], grid: [], drops: [], shots: [], pops: [], left: 0, total: 1, dry: 0, ease: 1, intro: 0,
		banner: '', sub: '', bannerT: 0, phase: 'play', overT: 0, launched: 0,
	});

	const startLevel = () => {
		buildLevel(s.level);
		setPad();
		s.balls = [newBall()];
		s.drops = [];
		s.shots = [];
		s.combo = 0;
		s.dry = 0;
		s.intro = 0;
		s.lostThisLevel = false;
		say(`مرحله ${fa(s.level)}`, '', 1.3);
		api.hud({ level: s.level, levelLabel: 'مرحله', lives: s.lives });
	};
	const say = (text, sub, t) => { s.banner = text; s.sub = sub; s.bannerT = t; };
	const setPad = () => {
		const p = s.pad;
		const cx = p.x + p.w / 2;
		p.w = padFor(s.level) + (s.on.coffee > 0 ? WIDE_ADD : 0);
		p.x = clamp(cx - p.w / 2, 0, W - p.w);
	};

	const pace = (extra = 0) => ((speedFor(s.level) + extra) * g.h) / 500;
	const aimAt = (b) => Math.sin(b.aim) * 0.85;
	const launch = () => {
		if (!s || s.phase !== 'play') return;
		const sp = pace();
		for (const b of s.balls) {
			if (!b.stuck) continue;
			const a = aimAt(b);
			b.vx = Math.sin(a) * sp;
			b.vy = -Math.cos(a) * sp;
			b.stuck = false;
			s.launched++;
			api.sfx(SFX_PAD);
		}
	};

	const mult = () => 1 + Math.min(s.combo, 10) * 0.2;
	const setScore = (n) => {
		s.score += n;
		api.setScore(s.score);
		if (s.score >= 20000) api.unlock('s20k');
	};
	const addScore = (n, x, y, color) => {
		const pts = Math.round((n * mult()) / 10) * 10;
		setScore(pts);
		texts.add(clamp(x, 30, W - 30), y, ltr(`+${fa(pts)}`), color, s.combo >= 5 ? 20 : 16);
	};

	/** One hit on a brick; `ball` is false for a linter shot (it scores but does not grow the chain). */
	const damage = (b, ball) => {
		b.hit = 0.14;
		if (b.ch === '#') {
			wallSound();
			return;
		}
		s.dry = 0;
		if (ball) {
			ball.idle = 0;
			s.combo++;
			s.comboT = 0.2;
			if (s.combo > s.bestCombo) s.bestCombo = s.combo;
			if (s.combo >= 10) api.unlock('combo10');
		}
		const x = b.x + BRICK_W / 2;
		const y = b.y + BRICK_H / 2;
		if (--b.hp > 0) {
			api.sfx(SFX_ARMOR);
			fx.burst(x, y, { n: 5, color: '#cbdcfb', speed: 120, life: 0.35, size: 2.5 });
			addScore(20, x, b.y, STEEL);
			return;
		}
		s.grid[b.r * COLS + b.c] = null;
		s.bricks.splice(s.bricks.indexOf(b), 1);
		s.left--;
		s.broken++;
		s.pops.push({ x, y, t: 0 });
		api.sfx(b.ch === 'g' ? 'coin' : SFX_BRICK[Math.min(s.combo, SFX_BRICK.length - 1)]);
		api.unlock('first');
		const color = b.ch === 'g' ? '#fde68a' : b.ch === '2' ? STEEL : '#6ee7b7';
		fx.burst(x, y, { n: b.ch === 'g' ? 22 : 10, color, speed: 190, life: 0.5, size: 4, gravity: 260 });
		addScore(PTS[b.ch], x, b.y, b.ch === 'g' ? '#fde68a' : INK);
		if (s.left <= 0) {
			levelClear();
			return;
		}
		if (b.ch === 'g') drop('multi', x, y);
		else if (s.drops.length < 3 && Math.random() < POWER_CHANCE) drop(pick(KINDS.filter((k) => k !== 'hotfix' || !s.hotfix)), x, y);
	};
	const drop = (kind, x, y) => s.drops.push({ kind, x: clamp(x, 20, W - 20), y, vy: 125 });

	const levelClear = () => {
		const bonus = 500 * s.level;
		setScore(bonus);
		api.sfx('level');
		if (!s.lostThisLevel) api.unlock('flawless');
		say(`مرحله ${fa(s.level)} پاک شد`, `${fa(bonus)} امتیاز جایزه`, 1.5);
		s.clears++;
		s.level++;
		if (s.level >= 5) api.unlock('level5');
		if (s.level % 3 === 1 && s.lives < 5) {
			s.lives++;
			s.sub += ' و یک جان اضافه';
			api.hud({ lives: s.lives });
		}
		for (let i = 0; i < 4 && !calm; i++) fx.burst(rand(60, W - 60), rand(90, 230), { n: 14, color: pick([GREEN, GOLD, '#7dd3fc']), speed: 220, life: 0.9, size: 4, gravity: 240 });
		s.phase = 'between';
		s.overT = 1.5;
	};

	const takePower = (kind) => {
		const P = POWERS[kind];
		api.sfx('coin');
		s.taken++;
		s.dry = 0;
		fx.burst(s.pad.x + s.pad.w / 2, padY(), { n: 12, color: P.color, speed: 150, life: 0.4, angle: -Math.PI / 2, spread: 2 });
		texts.add(clamp(s.pad.x + s.pad.w / 2, 80, W - 80), padY() - 26, `${P.name}: ${P.note}`, P.color, 17);
		if (P.t) {
			s.on[kind] = P.t;
			if (kind === 'coffee') setPad();
		} else if (kind === 'hotfix') s.hotfix = true;
		else {
			api.unlock('multi');
			launch();
			for (const b of s.balls.slice()) {
				for (const da of [-0.4, 0.4]) {
					if (s.balls.length >= MAX_BALLS) break;
					const sp = Math.hypot(b.vx, b.vy);
					const a = Math.atan2(b.vy, b.vx) + da;
					s.balls.push({ ...b, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, trail: [], tick: 0, idle: 0 });
				}
			}
		}
	};

	/* ---------- ball physics (sub-stepped) ---------- */
	const wallSound = () => {
		if (s.t - wallAt > 0.05 || s.t < wallAt) { wallAt = s.t; api.sfx(SFX_WALL); }
	};
	const cell = (r, c) => (r < 0 || r > 6 || c < 0 || c >= COLS ? null : s.grid[r * COLS + c]);

	const hitBrick = (ball) => {
		if (ball.y - BALL_R > ZONE) return;
		// Of the (at most four) cells the ball touches, take the nearest brick.
		const c0 = Math.floor((ball.x - BALL_R) / CELL_W);
		const c1 = Math.floor((ball.x + BALL_R) / CELL_W);
		const r0 = Math.floor((ball.y - BALL_R - BRICK_TOP) / CELL_H);
		const r1 = Math.floor((ball.y + BALL_R - BRICK_TOP) / CELL_H);
		let b = null;
		let dx = 0;
		let dy = 0;
		let best = BALL_R * BALL_R;
		for (let r = r0; r <= r1; r++) {
			for (let c = c0; c <= c1; c++) {
				const o = cell(r, c);
				if (!o) continue;
				const ex = ball.x - clamp(ball.x, o.x, o.x + BRICK_W);
				const ey = ball.y - clamp(ball.y, o.y, o.y + BRICK_H);
				const d = ex * ex + ey * ey;
				if (d < best) { best = d; b = o; dx = ex; dy = ey; }
			}
		}
		if (!b) return;
		// A corner that leans on a neighbour is part of a flat face, not a corner.
		if (dx && dy) {
			if (cell(b.r, b.c + Math.sign(dx))) dx = 0;
			else if (cell(b.r + Math.sign(dy), b.c)) dy = 0;
		}
		let depth;
		if (!dx && !dy) {
			// centre inside the brick (only after a rotation): leave through the nearest face
			const px = ball.x < b.x + BRICK_W / 2 ? b.x - ball.x : b.x + BRICK_W - ball.x;
			const py = ball.y < b.y + BRICK_H / 2 ? b.y - ball.y : b.y + BRICK_H - ball.y;
			if (Math.abs(px) < Math.abs(py)) { dx = Math.sign(px) || 1; depth = Math.abs(px) + BALL_R; } else { dy = Math.sign(py) || 1; depth = Math.abs(py) + BALL_R; }
		} else {
			const d = Math.hypot(dx, dy);
			depth = BALL_R - d;
			dx /= d;
			dy /= d;
		}
		ball.x += dx * depth;
		ball.y += dy * depth;
		const vn = ball.vx * dx + ball.vy * dy;
		if (vn >= 0) return; // already leaving
		ball.vx -= 2 * vn * dx;
		ball.vy -= 2 * vn * dy;
		damage(b, ball);
	};

	const turn = (ball, a, sp) => { ball.vx = Math.sin(a) * sp; ball.vy = -Math.cos(a) * sp; };

	const stepBall = (ball, h) => {
		ball.x += ball.vx * h;
		ball.y += ball.vy * h;
		if (ball.x < BALL_R) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); wallSound(); }
		else if (ball.x > W - BALL_R) { ball.x = W - BALL_R; ball.vx = -Math.abs(ball.vx); wallSound(); }
		if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); wallSound(); }
		// laptop: only while falling onto its top face; the landing point steers the ball (up to ~60°)
		const p = s.pad;
		const py = padY();
		if (ball.vy > 0 && ball.y + BALL_R >= py && ball.y <= py + PAD_H && ball.x >= p.x - BALL_R && ball.x <= p.x + p.w + BALL_R) {
			const off = clamp((ball.x - (p.x + p.w / 2)) / (p.w / 2), -1, 1);
			turn(ball, off * 1.05, Math.min(pace(80), Math.hypot(ball.vx, ball.vy) + 5));
			ball.y = py - BALL_R;
			ball.idle = 0;
			p.flash = 0.16;
			s.combo = 0;
			fx.burst(ball.x, py, { n: 4, color: '#bae6fd', speed: 90, life: 0.25, size: 2, angle: -Math.PI / 2, spread: 2 });
			api.sfx(SFX_PAD);
		}
		// hotfix line: saves the last ball, once
		if (s.hotfix && ball.vy > 0 && ball.y + BALL_R >= g.h - 8 && s.balls.every((o) => o === ball || o.y > g.h)) {
			ball.y = g.h - 8 - BALL_R;
			ball.vy = -Math.abs(ball.vy);
			s.hotfix = false;
			api.sfx('jump');
			fx.burst(ball.x, g.h - 10, { n: 18, color: GREEN, speed: 170, life: 0.5 });
			texts.add(clamp(ball.x, 70, W - 70), g.h - 70, 'هات‌فیکس نجاتت داد', GREEN, 17);
		}
		hitBrick(ball);
		// never flat enough to bounce sideways for ever (speed is kept)
		const sp = Math.hypot(ball.vx, ball.vy);
		if (sp && Math.abs(ball.vy) < sp * 0.24) {
			ball.vy = (ball.vy < 0 ? -1 : 1) * sp * 0.24;
			ball.vx = (ball.vx < 0 ? -1 : 1) * sp * 0.971;
		}
	};

	const moveBall = (ball, dt) => {
		// Trapped between firewalls: bend the path a little until it finds a way out.
		ball.idle += dt;
		if (ball.idle > 4.5) {
			ball.idle = 3.5;
			turn(ball, Math.atan2(ball.vx, -ball.vy) + rand(0.2, 0.6) * pick([-1, 1]), Math.hypot(ball.vx, ball.vy));
		}
		const n = Math.max(1, Math.ceil((Math.hypot(ball.vx, ball.vy) * dt) / (BALL_R * 0.7)));
		for (let i = 0; i < n && s.phase === 'play'; i++) stepBall(ball, dt / n);
		if (++ball.tick % 2 === 0) {
			ball.trail.push(ball.x, ball.y);
			if (ball.trail.length > 16) ball.trail.splice(0, 2);
		}
	};

	/* ---------- update ---------- */
	const summary = () => {
		const done = s.clears ? `${fa(s.clears)} مرحله را پاک کردی و ${fa(s.broken)} باگ شکستی` : `${fa(s.broken)} باگ شکستی و ${fa(s.left)} باگ در مرحله ${fa(s.level)} ماند`;
		const chain = s.bestCombo > 1 ? `؛ بلندترین زنجیره ${fa(s.bestCombo)} ضربه.` : '.';
		const tip =
			s.broken < 3 ? 'نقطه فرود توپ را نگاه کن، نه خود توپ را؛ لپ‌تاپ را زودتر به آنجا برسان.'
			: s.bestCombo < 8 ? 'با لبه لپ‌تاپ توپ را کج بفرست تا پشت باگ‌ها بیفتد؛ زنجیره بلند امتیاز را تا سه برابر می‌کند.'
			: s.taken < 3 ? 'پاورآپ‌ها را ول نکن؛ مالتی‌ترد و لینتر مرحله را خیلی زودتر تمام می‌کنند.'
			: 'وقتی چند توپ داری، فقط دنبال پایین‌ترین توپ برو.';
		return `${done}${chain} ${tip}`;
	};

	const loseLife = () => {
		s.lives--;
		s.lostThisLevel = true;
		s.combo = 0;
		s.on.coffee = s.on.laser = s.on.slow = 0;
		s.shots = [];
		setPad();
		api.sfx(SFX_LOST);
		shake.add(5, 0.3);
		api.hud({ lives: s.lives });
		if (s.lives <= 0) {
			s.phase = 'over';
			s.overT = 1.1;
			say('سیستم کرش کرد', '', 9);
			return;
		}
		s.balls = [newBall()];
		say('توپ افتاد', s.lives === 1 ? 'این آخرین جان است' : `${fa(s.lives)} جان مانده`, 1.1);
	};

	const update = (dt) => {
		s.t += dt;
		fx.update(dt);
		shake.update(dt);
		texts.update(dt);
		s.intro += dt;
		if (s.bannerT > 0) s.bannerT -= dt;
		if (s.comboT > 0) s.comboT -= dt;
		for (const b of s.bricks) if (b.hit > 0) b.hit -= dt;
		for (const o of s.pops) o.t += dt;
		if (s.pops.length && s.pops[0].t > 0.18) s.pops.shift();

		if (s.phase !== 'play') {
			s.overT -= dt;
			if (s.overT > 0) return;
			if (s.phase === 'between') {
				s.phase = 'play';
				startLevel();
			} else if (!s.reported) {
				s.reported = true;
				api.over({ score: s.score, meta: { level: s.level, summary: summary() } });
			}
			return;
		}
		// After a pause or a rotation the play eases back in instead of jumping at the player.
		if (s.ease < 1) {
			s.ease = Math.min(1, s.ease + dt / 0.9);
			dt *= 0.15 + 0.85 * s.ease;
		}

		const p = s.pad;
		if (p.flash > 0) p.flash -= dt;
		for (const k in s.on) {
			if (s.on[k] <= 0) continue;
			s.on[k] -= dt;
			if (s.on[k] <= 0 && k === 'coffee') setPad();
		}
		const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
		if (dir) {
			input.held = Math.min(1, input.held + dt / 0.16); // a short press = a small, precise move
			p.x += dir * (240 + 400 * input.held) * dt;
		} else {
			input.held = 0;
			if (input.target !== null) p.x += clamp(input.target - p.w / 2 - p.x, -2600 * dt, 2600 * dt);
		}
		p.x = clamp(p.x, 0, W - p.w);

		// balls
		const bdt = s.on.slow > 0 ? dt * 0.62 : dt;
		let loose = false;
		for (const ball of s.balls) {
			if (ball.stuck) {
				ball.x = p.x + p.w / 2;
				ball.y = padY() - BALL_R - 1;
				ball.aim += dt * 1.9;
				continue;
			}
			loose = true;
			moveBall(ball, bdt);
			if (s.phase !== 'play') return;
		}
		for (let i = s.balls.length - 1; i >= 0; i--) if (s.balls[i].y - BALL_R > g.h + 4) s.balls.splice(i, 1);
		if (!s.balls.length) {
			loseLife();
			if (s.phase !== 'play') return;
		}

		// linter shots
		if (s.on.laser > 0 && loose) {
			s.gun -= dt;
			if (s.gun <= 0) {
				s.gun = 0.34;
				s.shots.push({ x: p.x + 7, y: padY() - 4 }, { x: p.x + p.w - 7, y: padY() - 4 });
				api.sfx(SFX_LASER);
			}
		}
		for (let i = s.shots.length - 1; i >= 0; i--) {
			const o = s.shots[i];
			o.y -= 640 * dt;
			const b = cell(Math.floor((o.y - BRICK_TOP) / CELL_H), Math.floor(o.x / CELL_W));
			if (!b && o.y > 0) continue;
			s.shots.splice(i, 1);
			if (b) damage(b, false);
			if (s.phase !== 'play') return;
		}

		// the last stubborn bugs: send help instead of letting the level drag on
		if (loose) s.dry += dt;
		if (s.dry > (s.left < 4 ? 7 : 11)) {
			s.dry = 0;
			drop('laser', rand(60, W - 60), 20);
			texts.add(W / 2, ZONE + 20, 'کمک رسید!', POWERS.laser.color, 19);
		}

		// power-ups
		for (let i = s.drops.length - 1; i >= 0; i--) {
			const d = s.drops[i];
			d.y += d.vy * dt;
			const got = d.y + 13 >= padY() && d.y - 13 <= padY() + PAD_H && d.x >= p.x - 12 && d.x <= p.x + p.w + 12;
			if (!got && d.y < g.h + 20) continue;
			s.drops.splice(i, 1);
			if (got) takePower(d.kind);
		}
	};

	/* ---------- draw ---------- */
	const world = () => ctx.setTransform(view.dpr * g.k, 0, 0, view.dpr * g.k, g.ox * view.dpr, g.oy * view.dpr);
	const css = () => ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
	const text = (t, x, y, size, color, weight = 800, align = 'center') => {
		ctx.font = `${weight} ${size}px ${FONT}`;
		ctx.textAlign = align;
		ctx.fillStyle = color;
		ctx.fillText(t, x, y);
	};

	const drawBricks = () => {
		const intro = calm || s.intro > 0.9;
		const eye = s.balls[0];
		for (const b of s.bricks) {
			const x = b.x + BRICK_W / 2;
			const y = b.y + BRICK_H / 2;
			let k = b.hit > 0 ? 1 + b.hit * 0.6 : 1;
			if (!intro) {
				const t = clamp((s.intro - b.r * 0.05 - b.c * 0.025) / 0.25, 0, 1);
				k *= t * (1.7 - 0.7 * t);
			}
			if (k <= 0) continue;
			put(sprites[b.ch === '2' && b.hp < 2 ? 'hurt' : b.ch], x, y, k);
			if (b.hit > 0) { ctx.globalAlpha = b.hit * 3; put(sprites.flash, x, y, k); ctx.globalAlpha = 1; }
		}
		if (!intro) return;
		// all pupils in one path; they follow the ball
		ctx.fillStyle = '#0b1220';
		ctx.beginPath();
		for (const b of s.bricks) {
			if (b.ch === '#') continue;
			const x = b.x + BRICK_W / 2;
			const y = b.y + BRICK_H / 2 + 4.3;
			let ex = 0;
			let ey = 0.8;
			if (eye) {
				const d = Math.hypot(eye.x - x, eye.y - y) || 1;
				ex = ((eye.x - x) / d) * 1.2;
				ey = ((eye.y - y) / d) * 1.2;
			}
			ctx.rect(x - 3.2 + ex - 1.1, y + ey - 1.1, 2.2, 2.2);
			ctx.rect(x + 3.2 + ex - 1.1, y + ey - 1.1, 2.2, 2.2);
		}
		ctx.fill();
	};

	const drawPad = () => {
		const p = s.pad;
		const y = padY();
		if (p.flash > 0) {
			ctx.globalAlpha = p.flash * 2;
			ctx.fillStyle = '#7dd3fc';
			box(ctx, p.x - 5, y - 5, p.w + 10, PAD_H + 10, 10); ctx.fill();
			ctx.globalAlpha = 1;
		}
		ctx.fillStyle = '#64748b';
		box(ctx, p.x, y, p.w, PAD_H, 6); ctx.fill();
		ctx.fillStyle = p.flash > 0 ? '#fff' : '#dbe4f0';
		box(ctx, p.x, y, p.w, PAD_H - 3.5, 5); ctx.fill();
		// lid line, notch and power light: a closed laptop seen from the front
		ctx.fillStyle = '#94a3b8';
		ctx.fillRect(p.x + 5, y + 4, p.w - 10, 1.2);
		box(ctx, p.x + p.w / 2 - 10, y + 5, 20, 4.5, 2); ctx.fill();
		ctx.fillStyle = s.on.coffee > 0 ? GOLD : GREEN;
		ctx.beginPath(); ctx.arc(p.x + p.w - 10, y + 7.2, 1.7, 0, TAU); ctx.fill();
		if (s.on.laser > 0) {
			ctx.fillStyle = POWERS.laser.color;
			box(ctx, p.x + 3, y - 5, 8, 9, 2.5); ctx.fill();
			box(ctx, p.x + p.w - 11, y - 5, 8, 9, 2.5); ctx.fill();
		}
	};

	const drawBall = (b) => {
		const n = b.trail.length;
		ctx.fillStyle = '#7dd3fc';
		for (let i = 0; i < n; i += 2) {
			const q = (i + 2) / n;
			ctx.globalAlpha = q * 0.28;
			ctx.beginPath(); ctx.arc(b.trail[i], b.trail[i + 1], BALL_R * (0.25 + q * 0.6), 0, TAU); ctx.fill();
		}
		ctx.globalAlpha = 1;
		if (b.stuck && s.phase === 'play') {
			// sweeping aim line: launch when it points where you want
			const a = aimAt(b);
			ctx.fillStyle = '#7dd3fc';
			for (let i = 1; i <= 7; i++) {
				ctx.globalAlpha = 0.95 - i * 0.1;
				ctx.beginPath(); ctx.arc(b.x + Math.sin(a) * (10 + i * 14), b.y - Math.cos(a) * (10 + i * 14), 3 - i * 0.2, 0, TAU); ctx.fill();
			}
			ctx.globalAlpha = 1;
		}
		put(sprites.ball, b.x, b.y);
	};

	const drawField = () => {
		// chain multiplier, large and quiet behind the play
		if (s.combo >= 3) {
			ctx.globalAlpha = 0.16 + Math.max(0, s.comboT);
			text(ltr(`×${faDec(mult())}`), W / 2, ZONE + 62, 64, s.combo >= 10 ? GOLD : GREEN, 900);
			text(`زنجیره ${fa(s.combo)}`, W / 2, ZONE + 108, 18, INK, 700);
			ctx.globalAlpha = 1;
		}
		drawBricks();
		ctx.strokeStyle = '#fff';
		ctx.lineWidth = 2;
		for (const o of s.pops) {
			ctx.globalAlpha = Math.max(0, 1 - o.t / 0.18) * 0.8;
			const q = 1 + o.t * 2.5;
			box(ctx, o.x - (BRICK_W * q) / 2, o.y - (BRICK_H * q) / 2, BRICK_W * q, BRICK_H * q, 7); ctx.stroke();
		}
		ctx.globalAlpha = 1;
		if (s.hotfix) {
			ctx.fillStyle = GREEN;
			for (let x = 6; x < W - 10; x += 18) ctx.fillRect(x, g.h - 8, 12, 3);
		}
		ctx.fillStyle = POWERS.laser.color;
		for (const o of s.shots) ctx.fillRect(o.x - 1.5, o.y, 3, 12);
		for (const d of s.drops) {
			put(sprites[d.kind], d.x, d.y);
			text(POWERS[d.kind].name, clamp(d.x, 34, W - 34), d.y - 25, 14, POWERS[d.kind].color, 700);
		}
		drawPad();
		for (const b of s.balls) drawBall(b);
		fx.draw(ctx);
		texts.draw(ctx);
		if (s.bannerT > 0) {
			ctx.globalAlpha = Math.min(1, s.bannerT * 4);
			const y = ZONE + 66;
			const hh = s.sub ? 88 : 62;
			ctx.fillStyle = 'rgba(7,13,28,0.88)';
			box(ctx, W / 2 - 150, y - hh / 2, 300, hh, 18); ctx.fill();
			ctx.strokeStyle = s.phase === 'over' || (s.lostThisLevel && s.phase === 'play') ? 'rgba(251,113,133,0.6)' : 'rgba(52,211,153,0.45)';
			ctx.lineWidth = 1.5;
			ctx.stroke();
			text(s.banner, W / 2, s.sub ? y - 13 : y + 1, 27, INK, 900);
			if (s.sub) text(s.sub, W / 2, y + 21, 17, MUTED, 600);
			ctx.globalAlpha = 1;
		} else if (s.balls[0] && s.balls[0].stuck && s.phase === 'play') {
			const y = padY() - 150;
			text(api.touch ? 'انگشتت را بکش تا لپ‌تاپ حرکت کند' : 'با موس یا کلیدهای چپ و راست حرکت کن', W / 2, y, 19, INK, 700);
			text(api.touch ? 'وقتی انگشتت را برداری، توپ پرتاب می‌شود' : 'کلیک یا Space: پرتاب توپ', W / 2, y + 27, 17, MUTED, 600);
		}
	};

	/** Status around the field (CSS pixels): bugs left + running power-ups. */
	const drawStatus = () => {
		const bar = (x, y, w, h, q, color) => {
			ctx.fillStyle = 'rgba(148,163,184,0.18)';
			box(ctx, x, y, w, h, h / 2); ctx.fill();
			if (q <= 0) return;
			const n = Math.max(h, w * q); // fills from the right, like the text
			ctx.fillStyle = color;
			box(ctx, x + w - n, y, n, h, h / 2); ctx.fill();
		};
		const done = 1 - s.left / s.total;
		if (g.panel) {
			const w = Math.min(190, g.panel);
			const right = g.ox + W * g.k + 24 + w;
			const y = view.h / 2 - 62;
			text('باگ‌های مانده', right, y, 14, MUTED, 600, 'right');
			text(fa(s.left), right, y + 40, 44, INK, 900, 'right');
			bar(right - w, y + 74, w, 8, done, GREEN);
			if (s.bestCombo > 1) text(s.combo >= 3 ? `زنجیره ${fa(s.combo)}` : `بهترین زنجیره ${fa(s.bestCombo)}`, right, y + 108, 15, s.combo >= 3 ? GREEN : MUTED, 700, 'right');
			const p = legend();
			KINDS.forEach((k, i) => {
				const q = k === 'hotfix' ? (s.hotfix ? 1 : 0) : POWERS[k].t ? s.on[k] / POWERS[k].t : 0;
				if (q > 0) bar(p.x, p.y + (i + 1) * p.row - 6, p.w, 4, q, POWERS[k].color);
			});
			return;
		}
		const x0 = Math.max(12, g.ox + 4);
		const x1 = view.w - x0;
		text(s.left ? `${fa(s.left)} باگ مانده` : 'همه پاک شد', x1, 17, 15, INK, 800, 'right');
		bar(x1 - 118, 31, 118, 6, done, GREEN);
		let x = x0 + 16;
		for (const k of KINDS) {
			const q = k === 'hotfix' ? (s.hotfix ? 1 : 0) : POWERS[k].t ? s.on[k] / POWERS[k].t : 0;
			if (q <= 0) continue;
			ctx.strokeStyle = POWERS[k].color;
			ctx.fillStyle = '#111c33';
			ctx.lineWidth = 2.5;
			ctx.beginPath(); ctx.arc(x, 24, 15, 0, TAU); ctx.fill();
			ctx.beginPath(); ctx.arc(x, 24, 15, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, q)); ctx.stroke();
			ctx.save();
			ctx.translate(x - 8.4, 24 - 8.4);
			ctx.scale(0.7, 0.7);
			ctx.stroke(icons[k]);
			ctx.restore();
			x += 38;
		}
	};

	const draw = () => {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(back, 0, 0);
		ctx.textBaseline = 'middle';
		ctx.direction = 'rtl';
		ctx.lineCap = ctx.lineJoin = 'round';
		if (!s) return; // the start screen covers the stage
		css();
		drawStatus();
		ctx.save();
		ctx.beginPath();
		ctx.rect(g.ox, 0, W * g.k, g.oy + g.h * g.k);
		ctx.clip();
		world();
		shake.apply(ctx);
		drawField();
		ctx.restore();
	};

	loop = createLoop((dt) => {
		acc += dt; // the loop already caps dt at 50 ms
		while (acc >= STEP) {
			update(STEP);
			acc -= STEP;
		}
		draw();
	});

	/* ---------- input ---------- */
	const steer = (e) => {
		input.target = (cv.toWorld(e.clientX, e.clientY).x * view.scale - g.ox) / g.k;
	};
	L.on(canvas, 'pointerdown', (e) => {
		if (!api.running || !s) return;
		e.preventDefault();
		if (e.pointerType === 'mouse') {
			steer(e);
			launch();
		} else if (input.id === null) {
			input.id = e.pointerId;
			steer(e);
		} else launch(); // a second finger launches while the first one steers
	});
	// On window: the mouse keeps steering outside the canvas.
	L.on(window, 'pointermove', (e) => {
		if (api.running && s && (e.pointerType === 'mouse' || e.pointerId === input.id)) steer(e);
	});
	const lift = (e) => {
		if (e.pointerId !== input.id) return;
		input.id = null;
		if (e.type === 'pointerup' && api.running) launch();
	};
	L.on(window, 'pointerup', lift);
	L.on(window, 'pointercancel', lift);
	const side = (e) => (e.key === 'ArrowLeft' || e.code === 'KeyA' ? 'left' : e.key === 'ArrowRight' || e.code === 'KeyD' ? 'right' : '');
	L.on(window, 'keydown', (e) => {
		if (!api.running || !s || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea')) return;
		const d = side(e);
		const go = e.key === ' ' || e.key === 'ArrowUp';
		if (!d && !go) return;
		e.preventDefault();
		if (d) {
			input[d] = true;
			input.target = null;
		} else if (!e.repeat) launch();
	});
	L.on(window, 'keyup', (e) => {
		const d = side(e);
		if (d) input[d] = false;
	});
	const freeInput = () => {
		input.left = input.right = false;
		input.id = null;
	};

	layout();
	draw();
	loadFont().then(() => {
		if (gone) return;
		buildBack();
		if (!loop.running) draw();
	});

	const inst = {
		start() {
			fx.clear();
			texts.list.length = 0;
			freeInput();
			input.target = null;
			acc = 0;
			s = newRun();
			api.setScore(0);
			startLevel();
			loop.start();
		},
		pause() {
			freeInput();
			loop.stop();
		},
		resume() {
			if (s && s.balls.some((b) => !b.stuck)) s.ease = 0;
			loop.start();
		},
		destroy() {
			gone = true;
			loop.stop();
			L.off();
			cv.destroy();
		},
		/** Unfinished run: the level's bugs are kept, the ball waits on the laptop again. */
		serialize() {
			if (!s || s.phase === 'over') return null;
			const { score, level, lives, bestCombo, broken, taken, clears, hotfix, lostThisLevel } = s;
			return { v: 2, score, level, lives, bestCombo, broken, taken, clears, hotfix, lostThisLevel, hp: s.phase === 'play' ? s.grid.map((b) => (b ? b.hp : 0)).join('') : '' };
		},
		restore(d) {
			if (!d || d.v !== 2) return;
			const { hp, v, ...rest } = d;
			Object.assign(s, rest);
			startLevel();
			if (hp && hp.length === s.grid.length) {
				s.grid = s.grid.map((b, i) => (b && +hp[i] ? Object.assign(b, { hp: +hp[i] }) : null));
				s.bricks = s.grid.filter(Boolean);
				count();
				s.lostThisLevel = d.lostThisLevel;
			}
			s.intro = 9;
			draw();
		},
		/** test/debug hook */
		_dbg: { get s() { return s; }, g, input, update, launch, draw, takePower, LEVELS },
	};
	stage.kmprDebug = inst;
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
