/**
 * «رانر پیکسلی» — original endless runner.
 * A pixel-art developer (amber hoodie, headphones, backpack) sprints through a server-tower city at night:
 * jump the bugs, slide under the flying deadline clocks, double-jump the merge-conflict walls,
 * five coffees = focus mode (invincible dash). Colour code: rose = danger, cream/amber = good.
 * All art is small pixel grids rendered once to off-screen canvases (1 canvas px = 2 world units).
 */
import { CATALOG } from '../catalog.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { clamp, rand, pick, listeners, GAME_KEYS, fa, FONT, loadFont } from '../lib/util.js';

export const achievements = CATALOG['pixel-runner'].achievements;

const VH = 360;
const MIN_W = 820; // world units always visible across: same reaction time on every screen
const GROUND = 300;
const PX = 2;
const GRAV = 2300;
const JUMP_V = 760;
const DJUMP_V = 660;
const PLAYER_X = 90;
const M_PER_PX = 1 / 30;
const STEP = 1 / 120;
const FOCUS_CUPS = 5;
const FOCUS_T = 3.2;
const WALL_H = 140;
const ROSE = '#fb7185';
const AMBER = '#fbbf24';
const SKY = '#7dd3fc';

/* ---------- pixel art ---------- */
const COLORS = {
	k: '#7a4326', s: '#f3c19b', e: '#1b2145', a: SKY, h: '#f59e0b', H: '#c26a08', b: '#5d6ba3', g: '#a5f3fc',
	p: '#6d8dff', q: '#4059b8', d: '#f8fafc', D: '#aab6d6',
	r: ROSE, R: '#c93f5b', w: '#fff5f5', x: '#2a0c18', y: '#fda4af',
	c: '#fff1d6', C: '#e2c9a0', o: '#7c3f16', m: AMBER,
};
const HEAD = [
	'....kkkkkk....',
	'...kkkkkkkk...',
	'...kaakkkkkk..',
	'...kaakssssk..',
	'...aaaaseeee..',
	'...aaaasseses.',
	'....kkssssss..',
	'......ssss....',
	'..bbhhhhhh....',
	'.bbbhhhhhhh...',
	'.bgbhhHhhhhh..',
	'.bgbhhHhhhhss.',
	'.bbbhhHHHhhss.',
	'..bbhhhhhh....',
];
const LEGS_WIDE = [
	'....pppppp....',
	'...qqp.pppp...',
	'..qqq...pppp..',
	'.qqq.....ppp..',
	'Dqq.......pp..',
	'DDq.......pp..',
	'DD........ddd.',
	'..........ddd.',
];
const LEGS_PASS = [
	'....pppppp....',
	'....ppppqq....',
	'....pppqqqq...',
	'.....ppp.qqq..',
	'.....ppp.qqD..',
	'.....ppp.DDD..',
	'.....dddd.....',
	'.....dddd.....',
];
const LEGS_JUMP = [
	'....pppppp....',
	'...qppppppppp.',
	'..qqqq.pppppp.',
	'.qqq......ppdd',
	'DDq.......pddd',
	'DD............',
	'..............',
	'..............',
];
const LEGS_STAND = [
	'....pppppp....',
	'....ppppqq....',
	'....pp.qqq....',
	'....pp..qq....',
	'....pp..qq....',
	'....pp..qq....',
	'....ddd.DDD...',
	'....ddd.DDD...',
];
const SLIDE = [
	'...kkkkkk............',
	'..kaakkkkk...........',
	'..kaakssss...........',
	'..aaaaseee...........',
	'...aassss............',
	'.bbhhhhss............',
	'bbbhhhhhhh...........',
	'bgbhhHhhhhpppp.......',
	'.bbhhHHHhhppppppppp..',
	'...hhhssqqqqppppppddd',
	'........qqqqqDD...ddd',
];
const BUG = [
	'...y......y...',
	'....y....y....',
	'...rrrrrrrr...',
	'..rrrrrrrrrr..',
	'.rwwrrwwrrrrr.',
	'.rwxrrwxrrRrr.',
	'.rrrrrrrrRRrr.',
	'.rrxxxxrrRRrr.',
	'..rrrrrrRRRr..',
];
const CUP = [
	'cccccccc..',
	'coooooocCC',
	'cccccccc.C',
	'cccmmccC.C',
	'cccmmccCCC',
	'cccccccC..',
	'.cccccC...',
];
/** Moon / sun: stepped disc with a faint halo, 21×21. */
function disc(col) {
	const cv = document.createElement('canvas');
	cv.width = cv.height = 21;
	const c = cv.getContext('2d');
	c.fillStyle = col;
	for (let y = 0; y < 21; y++)
		for (let x = 0; x < 21; x++) {
			const d = Math.hypot(x - 10, y - 10);
			c.globalAlpha = d <= 6.4 ? 0.94 : d <= 10.3 ? 0.1 : 0;
			c.fillRect(x, y, 1, 1);
		}
	return cv;
}
const swapLegs = (rows) => rows.map((r) => r.replace(/[pqdD]/g, (c) => ({ p: 'q', q: 'p', d: 'D', D: 'd' })[c]));

/** Pixel grid → small canvas (+1 px dark outline on every side). */
function bake(rows, line = '#070a18') {
	const w = Math.max(...rows.map((r) => r.length));
	const cv = document.createElement('canvas');
	cv.width = w + 2;
	cv.height = rows.length + 2;
	const c = cv.getContext('2d');
	const each = (fn) => rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && fn(ch, x + 1, y + 1)));
	if (line) {
		c.fillStyle = line;
		each((ch, x, y) => {
			c.fillRect(x - 1, y, 3, 1);
			c.fillRect(x, y - 1, 1, 3);
		});
	}
	each((ch, x, y) => {
		c.fillStyle = COLORS[ch];
		c.fillRect(x, y, 1, 1);
	});
	return cv;
}

function clockRows(up) {
	const rows = [];
	for (let y = 0; y < 15; y++) {
		let r = '';
		for (let x = -4; x < 19; x++) {
			const d = Math.hypot(x - 7, y - 7);
			let ch = '.';
			if (d <= 5.2) ch = 'w';
			else if (d <= 7.4) ch = x + y > 17 ? 'R' : 'r';
			if ((x === 7 && y > 2 && y < 8) || (y === 7 && x > 3 && x < 8)) ch = 'x';
			// flapping wings
			if ((x < 0 || x > 14) && ch === '.') {
				const k = x < 0 ? -1 - x : x - 15;
				const wy = up ? 5 - k : 7 + k;
				if (y >= wy && y < wy + 3) ch = 'd';
			}
			r += ch;
		}
		rows.push(r);
	}
	return rows;
}

function wallRows() {
	const rows = [];
	for (let y = 0; y < WALL_H / PX; y++) {
		const b = Math.floor(y / 10);
		const yy = y % 10;
		let r = '';
		for (let x = 0; x < 13; x++) {
			let ch = yy === 0 ? 'y' : yy === 9 ? 'x' : x > 10 ? 'R' : b % 2 ? 'R' : 'r';
			// « / » conflict marks, one per block
			const k = Math.abs(yy - 4.5) - 0.5;
			if (k <= 3 && k >= 0) {
				const cx = b % 2 ? 8 - k : 3 + k;
				if (x === cx || x === cx + 1) ch = 'w';
			}
			r += ch;
		}
		rows.push(r);
	}
	return rows;
}

const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const TILE = 512; // px → 1024 world units

/** One repeating strip of server towers: { body, leds }. */
function cityTile(seed, col, edge, win, minH, maxH, h) {
	const r = rng(seed);
	const mk = () => {
		const c = document.createElement('canvas');
		c.width = TILE;
		c.height = h;
		return c;
	};
	const body = mk();
	const leds = mk();
	const c = body.getContext('2d');
	const l = leds.getContext('2d');
	for (let x = 0; x < TILE; ) {
		const w = Math.min(TILE - x, 16 + Math.floor(r() * 22));
		const bh = Math.floor(minH + r() * (maxH - minH));
		const y = h - bh;
		c.fillStyle = col;
		c.fillRect(x, y, w, bh);
		c.fillStyle = edge;
		c.fillRect(x, y, w, 1);
		c.fillRect(x, y, 1, bh);
		if (r() < 0.4) c.fillRect(x + Math.floor(w / 2), y - 7, 1, 7); // antenna
		const rack = r() < 0.5;
		for (let yy = y + 5; yy < h - 3; yy += rack ? 5 : 6) {
			if (rack) {
				c.fillStyle = edge;
				c.fillRect(x + 4, yy, w - 9, 1);
				if (r() < 0.45) {
					l.fillStyle = r() < 0.6 ? '#7dd3fc' : AMBER;
					l.fillRect(x + w - 4, yy, 1, 1);
				}
			} else {
				for (let xx = x + 4; xx < x + w - 4; xx += 5) {
					if (r() < 0.62) continue;
					c.fillStyle = win;
					c.fillRect(xx, yy, 2, 3);
				}
			}
		}
		x += w + (r() < 0.35 ? 2 + Math.floor(r() * 5) : 0);
	}
	return { body, leds };
}

function buildArt() {
	const legs = [LEGS_WIDE, LEGS_PASS, swapLegs(LEGS_WIDE), swapLegs(LEGS_PASS)];
	return {
		run: legs.map((l) => bake([...HEAD, ...l])),
		jump: bake([...HEAD, ...LEGS_JUMP]),
		stand: bake([...HEAD, ...LEGS_STAND]),
		slide: bake(SLIDE),
		bug: [bake([...BUG, '.y..y..y..y...', 'y..y..y..y....']), bake([...BUG, '..y..y..y..y..', '..y...y..y..y.'])],
		clock: [bake(clockRows(true)), bake(clockRows(false))],
		wall: bake(wallRows()),
		moon: disc('#e6ecff'),
		sun: disc('#ffe3b0'),
		cup: bake(CUP),
		cupOff: bake(CUP.map((r) => r.replace(/[a-zA-Z]/g, 'E')), null),
		far: cityTile(77, '#1a2147', '#232c5a', '#33407a', 46, 104, 116),
		near: cityTile(4242, '#10162f', '#1a2246', '#4a5586', 18, 70, 82),
	};
}
COLORS.E = '#48548a';

/* ---------- time of day (one full day = 1000 m) ---------- */
const HOURS = [
	['#1a1f4a', '#a8576b'], // dusk
	['#080c1f', '#2f3a72'], // night
	['#171d45', '#7d5a86'], // dawn
	['#23457a', '#86a9c4'], // day
].map((h) => h.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))));
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;

const DEATH_TIP = {
	bug: 'باگ زمینت زد؛ وقتی نزدیک شد بپر، نه زودتر.',
	clock: 'ددلاین یقه‌ات را گرفت؛ زیر ساعت‌ها سُر بخور.',
	wall: 'دیوار مرج‌کانفلیکت بلند است؛ نزدیکش بپر و در هوا دوباره بپر.',
};
const HINT = { bug: 'بپر', clock: 'سُر بخور', wall: 'دو بار بپر' };

const lsGet = (k) => {
	try {
		return JSON.parse(localStorage.getItem(k));
	} catch (e) {
		return null;
	}
};
const lsSet = (k, v) => {
	try {
		localStorage.setItem(k, JSON.stringify(v));
	} catch (e) {
		/* private mode */
	}
};

let current = null;

export function mount(stage, api) {
	api.setRatio('16/9', '4/5');
	const L = listeners();
	const calm = api.reducedMotion;
	const fx = new Particles(calm ? 80 : 300);
	const shake = new Shake(!calm);
	const texts = new FloatTexts();
	const art = buildArt();
	const holds = new Set(); // pointers / keys that keep the slide going
	let learned = { bug: 0, clock: 0, wall: 0, ...lsGet('kmpr_pxr_seen') };
	let bestM = +lsGet('kmpr_pxr_best') || 0;
	let s = null;
	let banner = null;
	let timers = []; // dt-based, so they stop with the loop
	let loop = null;
	let ready = false; // onResize fires synchronously inside createCanvas — wait until mount finished

	/* ---------- view: at least MIN_W world units wide, ground near the bottom ---------- */
	const W = { w: MIN_W, h: VH, k: 1, oy: 0, css: 1 };
	const cv = createCanvas(stage, {
		vh: VH,
		onResize: () => {
			if (!ready) return;
			fit();
			if (!loop.running) draw();
		},
	});
	cv.canvas.setAttribute('aria-label', 'صحنه بازی رانر پیکسلی');
	const { ctx, view } = cv;
	const fit = () => {
		W.w = Math.max(MIN_W, view.vw);
		W.k = view.vw / W.w || 1;
		W.h = VH / W.k;
		W.oy = (W.h - VH) * 0.7;
		W.css = view.scale * W.k; // css px per world unit
		sky.q = -1;
	};
	/** Font size given in CSS px, whatever the zoom. */
	const font = (px, weight = 900) => `${weight} ${(px / W.css).toFixed(1)}px ${FONT}`;

	const slideBtn = document.createElement('button');
	slideBtn.type = 'button';
	slideBtn.className = 'pxr-slide';
	slideBtn.tabIndex = -1;
	slideBtn.hidden = true;
	slideBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg><span>سُر بخور</span>';
	stage.appendChild(slideBtn);

	const newRun = () => ({
		t: 0,
		dist: 0,
		speed: 300,
		boost: 1,
		coffee: 0,
		smashed: 0,
		bonus: 0,
		charge: 0,
		focusT: 0,
		focusN: 0,
		inv: 0,
		p: { y: GROUND, vy: 0, onGround: true, jumps: 0, slideT: 0, slideQ: false, buf: 0, sq: 0, usedDouble: false },
		obs: [],
		cups: [],
		gapPx: 60, // distance until the next obstacle enters
		n: 0,
		dead: false,
		anim: 0,
		scroll: 0,
		lastLevel: 1,
		best0: api.best || 0,
	});

	const score = () => Math.floor(s.dist) + s.coffee * 50 + s.smashed * 100 + s.bonus;
	const level = () => 1 + Math.floor((s.speed - 300) / 70);
	const say = (text, color = '#f8fafc', life = 1.6) => (banner = { text, color, life, max: life });
	const playing = () => s && !s.dead && api.running;

	/* ---------- actions ---------- */
	const groundJump = () => {
		const p = s.p;
		p.vy = -JUMP_V;
		p.onGround = false;
		p.jumps = 1;
		p.slideT = 0;
		p.buf = 0;
		p.slideQ = false;
		api.sfx('jump');
		fx.burst(PLAYER_X + 12, GROUND, { n: 6, color: '#8b98cc', speed: 90, life: 0.3, angle: Math.PI, spread: 1.4 });
	};
	/** Returns 1 for a jump from the ground, 2 for the air jump, 0 when nothing happened yet. */
	const jump = () => {
		if (!playing()) return 0;
		const p = s.p;
		if (p.onGround) {
			groundJump();
			return 1;
		}
		// about to land: remember the press instead of wasting the second jump
		const landing = p.vy > 0 && p.y + p.vy * 0.09 >= GROUND;
		if (p.jumps < 2 && !landing) {
			p.vy = -DJUMP_V;
			p.jumps = 2;
			p.usedDouble = true;
			p.slideQ = false;
			api.sfx([['square', 440, 880, 0.1, 0.05]]);
			fx.burst(PLAYER_X + 12, p.y, { n: 10, color: SKY, speed: 140, life: 0.35 });
			return 2;
		}
		p.buf = 0.14;
		return 0;
	};
	const slide = () => {
		if (!playing()) return;
		const p = s.p;
		if (p.onGround) {
			if (p.slideT <= 0) api.sfx([['noise', 0, 0, 0.12, 0.04]]);
			p.slideT = 0.6;
		} else {
			p.vy = Math.max(p.vy, 950); // fast fall, slide on landing
			p.slideQ = true;
			p.buf = 0;
		}
	};

	/* ---------- spawning: spacing is a distance measured in seconds of running, so it is always beatable ---------- */
	const spawn = (x) => {
		const lv = level();
		const r = Math.random();
		let type = 'bug';
		if (s.n === 2) type = 'clock'; // the first run teaches one move at a time
		else if (s.n > 2) type = lv < 2 ? (r < 0.62 ? 'bug' : 'clock') : r < 0.44 ? 'bug' : r < 0.77 ? 'clock' : 'wall';
		if (s.n > 2 && lv >= 2 && !s.wallSeen) type = 'wall';
		let gap = clamp(1.45 - s.t * 0.011, 0.78, 1.45) * rand(0.92, 1.35);
		let len = 28;
		const cup = Math.random() < 0.55 || s.n === 1;
		if (type === 'bug') {
			const pack = lv >= 5 && Math.random() < 0.2 ? 3 : lv >= 3 && Math.random() < 0.35 ? 2 : 1;
			for (let i = 0; i < pack; i++) s.obs.push({ type, x: x + i * 32, y: GROUND - 22, w: 28, h: 22, t: i * 0.3 });
			len = 28 + (pack - 1) * 32;
			if (cup) s.cups.push({ x: x + len / 2, y: GROUND - 104, t: 0 });
		} else if (type === 'clock') {
			s.obs.push({ type, x, y: GROUND - 64, w: 30, h: 30, t: 0 });
			if (cup) s.cups.push({ x: x + 15 + s.speed * 0.1, y: GROUND - 11, t: 0 });
		} else {
			// two jumps need a longer run-up than one, whatever came before
			const run = s.n ? s.speed * 0.3 : 0;
			x += run;
			s.gapPx += run;
			s.wallSeen = true;
			s.obs.push({ type, x, y: GROUND - WALL_H, w: 26, h: WALL_H, t: 0 });
			if (cup) s.cups.push({ x: x + 13, y: GROUND - WALL_H - 48, t: 0 });
			gap += 0.28;
		}
		s.n++;
		s.gapPx += len + gap * s.speed;
	};

	/* ---------- update ---------- */
	const hits = (o, sliding) => {
		const p = s.p;
		const x0 = PLAYER_X + 6;
		const x1 = x0 + (sliding ? 28 : 16);
		const top = p.y - (sliding ? 18 : 40);
		return x0 < o.x + o.w - 4 && x1 > o.x + 4 && top < o.y + o.h - 2 && p.y - 2 > o.y + 3;
	};
	const isSliding = () => s.p.slideT > 0 && s.p.onGround;

	const learn = (type) => {
		if (learned[type] >= 3) return;
		learned[type]++;
		lsSet('kmpr_pxr_seen', learned);
	};

	const die = (o) => {
		const p = s.p;
		s.dead = true;
		s.killer = o.type;
		s.boost = 1;
		banner = null;
		p.vy = -430;
		p.spin = 0;
		shake.add(7, 0.3);
		fx.burst(PLAYER_X + 14, p.y - 22, { n: 34, color: ROSE, speed: 280, life: 0.8, gravity: 500 });
		fx.burst(PLAYER_X + 14, p.y - 22, { n: 14, color: AMBER, speed: 200, life: 0.7, gravity: 500 });
		api.sfx('hurt');
		const sc = score();
		const m = Math.floor(s.dist);
		const rec = m > bestM && bestM > 0;
		if (m > bestM) lsSet('kmpr_pxr_best', (bestM = m));
		api.setScore(sc);
		const did = [`${fa(m)} متر دویدی`];
		if (s.coffee) did.push(`${fa(s.coffee)} قهوه خوردی`);
		if (s.smashed) did.push(`${fa(s.smashed)} مانع را در حالت تمرکز شکستی`);
		const what = did.length > 1 ? did.slice(0, -1).join('، ') + ' و ' + did[did.length - 1] : did[0];
		const summary = `${what}${rec ? '؛ دورترین دویدنت تا امروز' : ''}. ${DEATH_TIP[o.type]}`;
		// let the fall play for a moment before handing over to the shell
		timers.push({ t: 0.75, fn: () => api.over({ score: sc, meta: { level: level(), length: m, combo: s.coffee, summary } }) });
	};

	const land = () => {
		const p = s.p;
		p.y = GROUND;
		p.vy = 0;
		p.onGround = true;
		p.jumps = 0;
		p.usedDouble = false;
		p.sq = 0.12;
		if (p.buf > 0) return groundJump();
		if (p.slideQ || holds.size) {
			p.slideQ = false;
			slide();
		}
		fx.burst(PLAYER_X + 12, GROUND, { n: 5, color: '#5d6ba3', speed: 70, life: 0.25, angle: -Math.PI / 2, spread: 2.5 });
	};

	const drinkCup = (c) => {
		s.coffee++;
		api.sfx('coin');
		fx.burst(c.x, c.y, { n: 10, color: AMBER, speed: 140, life: 0.4 });
		texts.add(c.x, c.y - 14, '+' + fa(50), '#fde68a', 15 / W.css);
		if (s.coffee >= 10) api.unlock('coffee10');
		if (s.focusT > 0) return;
		if (++s.charge < FOCUS_CUPS) return;
		s.charge = 0;
		s.focusT = FOCUS_T;
		s.focusN++;
		api.unlock('focus');
		api.sfx('level');
		say('حالت تمرکز! از همه چیز رد شو', SKY, 1.8);
	};

	/** One fixed-size physics step (h ≤ 1/120 s): same jump on 30, 60 and 120 Hz screens. */
	const step = (h) => {
		const p = s.p;
		s.t += h;
		const focusing = s.focusT > 0;
		s.speed = s.t < 65 ? 300 + s.t * 7 : Math.min(860, 755 + (s.t - 65) * 1.2);
		s.boost += ((focusing ? 1.6 : 1) - s.boost) * Math.min(1, h * 9);
		const v = s.speed * s.boost;
		const dx = v * h;
		s.dist += dx * M_PER_PX; // metres (1 m = 30 px)
		s.scroll += dx;
		s.anim += h * (4.6 + v / 90);

		// physics
		if (p.buf > 0) p.buf -= h;
		if (p.sq > 0) p.sq -= h;
		if (!p.onGround) {
			p.y += p.vy * h + 0.5 * GRAV * h * h;
			p.vy += GRAV * h;
			if (p.y >= GROUND) land();
		} else if (p.slideT > 0) {
			p.slideT -= h;
			if (holds.size) p.slideT = Math.max(p.slideT, 0.05);
			// never stand up into a clock
			else if (p.slideT <= 0) for (const o of s.obs) if (o.type === 'clock' && hits(o, false)) p.slideT = 0.04;
		}
		if (focusing) {
			s.focusT -= h;
			if (s.focusT <= 0) s.inv = 0.8; // short grace: nobody dies on the frame the dash ends
		} else if (s.inv > 0) s.inv -= h;

		s.gapPx -= dx;
		if (s.gapPx <= 0) spawn(W.w + 40 + s.gapPx);

		for (let i = s.obs.length - 1; i >= 0; i--) {
			const o = s.obs[i];
			o.x -= dx;
			o.t += h;
			if (o.type === 'clock') o.y = GROUND - 64 + Math.sin(o.t * 4) * 4;
			if (o.x < -60) {
				s.obs.splice(i, 1);
				continue;
			}
			if (!o.done && o.x + o.w < PLAYER_X + 6) {
				o.done = true;
				if (s.inv <= 0) learn(o.type);
				if (o.type === 'wall' && p.usedDouble) api.unlock('double');
			}
			if (o.done || !hits(o, isSliding())) continue;
			if (s.focusT > 0) {
				s.obs.splice(i, 1);
				s.smashed++;
				shake.add(3, 0.12);
				fx.burst(o.x + o.w / 2, o.y + o.h / 2, { n: 18, color: pick([ROSE, '#fda4af']), speed: 260, gravity: 500 });
				texts.add(o.x + o.w / 2 + 20, Math.max(o.y - 10, GROUND - 90), '+' + fa(100), '#fde68a', 16 / W.css);
				api.sfx('hit');
			} else if (s.inv <= 0) {
				die(o);
				return;
			}
		}

		const slid = isSliding();
		for (let i = s.cups.length - 1; i >= 0; i--) {
			const c = s.cups[i];
			c.x -= dx;
			c.t += h;
			if (c.x < -20) s.cups.splice(i, 1);
			else if (c.x > PLAYER_X - 10 && c.x < PLAYER_X + (slid ? 46 : 38) && c.y > p.y - (slid ? 22 : 44) - 14 && c.y < p.y + 12) {
				s.cups.splice(i, 1);
				drinkCup(c);
			}
		}
	};

	const report = () => {
		const lv = level();
		if (lv !== s.lastLevel) {
			s.lastLevel = lv;
			api.hud({ level: lv });
			if (s.focusT <= 0) say('سرعت ' + fa(lv), '#cbd5f5', 1.1);
		}
		const m = Math.floor(s.dist);
		const sc = score();
		if (m !== s.shownM) {
			s.shownM = m;
			api.hud({ extra: fa(m) + ' متر' });
			if (m >= 500) api.unlock('m500');
			if (m >= 2000) api.unlock('m2000');
		}
		if (sc !== s.shown) {
			s.shown = sc;
			api.setScore(sc);
			if (sc >= 10000) api.unlock('s10k');
			if (s.best0 > 0 && sc > s.best0) {
				s.best0 = 0;
				say('رکوردت را رد کردی!', '#fde68a', 1.8);
				api.sfx([['triangle', 659, 988, 0.18, 0.07]]);
			}
		}
	};

	let trail = 0;
	const update = (dt) => {
		for (let i = timers.length - 1; i >= 0; i--) {
			timers[i].t -= dt;
			if (timers[i].t <= 0) timers.splice(i, 1)[0].fn();
		}
		fx.update(dt);
		texts.update(dt);
		shake.update(dt);
		if (banner && (banner.life -= dt) <= 0) banner = null;
		if (!s) return;
		if (s.dead) {
			const p = s.p;
			p.vy += 1500 * dt;
			p.y = Math.min(GROUND, p.y + p.vy * dt);
			if (p.y < GROUND) p.spin += dt * 9;
			return;
		}
		const n = Math.max(1, Math.ceil(dt / STEP));
		for (let i = 0; i < n && !s.dead; i++) step(dt / n);
		if (s.dead) return;
		if (s.focusT > 0 && (trail -= dt) <= 0) {
			trail = 0.025;
			fx.burst(PLAYER_X, s.p.y - rand(6, 40), { n: 1, color: pick([SKY, '#c4b5fd', AMBER]), speed: 200, life: 0.35, angle: Math.PI, spread: 0.5 });
		}
		report();
	};

	/* ---------- render ---------- */
	const sky = { q: -1, grad: null };
	const drawSky = (dist) => {
		// 80 steps a day: the gradient is rebuilt every ~12 m, not every frame
		const q = Math.floor(((dist % 1000) / 1000) * 80);
		if (q !== sky.q) {
			sky.q = q;
			const f = (q / 80) * 4;
			const a = HOURS[Math.floor(f) % 4];
			const b = HOURS[(Math.floor(f) + 1) % 4];
			const t = f % 1;
			sky.grad = ctx.createLinearGradient(0, -W.oy, 0, GROUND);
			sky.grad.addColorStop(0, mix(a[0], b[0], t));
			sky.grad.addColorStop(1, mix(a[1], b[1], t));
			sky.night = 1 - Math.min(1, Math.abs(f - 1.1) / 1.3);
		}
		ctx.fillStyle = sky.grad;
		ctx.fillRect(-20, -W.oy - 20, W.w + 40, W.h + 40);
		if (sky.night > 0) {
			ctx.fillStyle = '#dbe4ff';
			for (let i = 0; i < 46; i++) {
				ctx.globalAlpha = sky.night * (0.25 + (i % 4) * 0.18);
				ctx.fillRect(((i * 0.7549) % 1) * W.w, ((i * 0.5698) % 1) * (W.oy + 170) - W.oy, 2, 2);
			}
			ctx.globalAlpha = 1;
		}
		// moon / sun: a stepped pixel disc with a soft halo
		const x = Math.round(W.w * 0.74);
		const y = 78 - W.oy * 0.4;
		ctx.drawImage(sky.night > 0 ? art.moon : art.sun, x - 42, y - 42, 84, 84);
	};

	const strip = (img, speed, base) => {
		const span = TILE * PX;
		for (let x = -((s ? s.scroll * speed : 0) % span); x < W.w; x += span) ctx.drawImage(img, x, base - img.height * PX, span + 0.5, img.height * PX);
	};
	const spr = (img, x, y, px = PX) => ctx.drawImage(img, x - px, y - px, img.width * px, img.height * px);

	const capsule = (x, y, w, h) => {
		ctx.beginPath();
		ctx.arc(x + h / 2, y + h / 2, h / 2, Math.PI / 2, Math.PI * 1.5);
		ctx.arc(x + w - h / 2, y + h / 2, h / 2, -Math.PI / 2, Math.PI / 2);
		ctx.fill();
	};
	const pill = (text, cx, y, size, color, bg = 'rgba(7,10,26,0.82)') => {
		ctx.font = font(size);
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		const u = 1 / W.css;
		const w = ctx.measureText(text).width + 22 * u;
		const h = (size + 13) * u;
		ctx.fillStyle = bg;
		capsule(cx - w / 2, y - h / 2, w, h);
		ctx.fillStyle = color;
		ctx.fillText(text, cx, y + u);
	};

	/** Roadside board every 500 m and a flag at the longest distance so far. */
	const drawPosts = () => {
		const at = (m) => PLAYER_X + 14 + (m - s.dist) / M_PER_PX;
		const m = Math.max(1, Math.round(s.dist / 500)) * 500;
		const post = (x, text, col) => {
			if (x < -90 || x > W.w + 90) return;
			ctx.fillStyle = col;
			ctx.fillRect(x - 1.5, GROUND - 112, 3, 112);
			pill(text, x, GROUND - 118, 13, '#0b1024', col);
		};
		if (Math.abs(m - bestM) > 9) post(at(m), fa(m) + ' متر', '#93a1d6');
		if (bestM > 30) post(at(bestM), 'دورترین دویدنت', AMBER);
	};

	const drawHero = () => {
		if (!s) return spr(art.stand, PLAYER_X, GROUND - 44);
		const p = s.p;
		if (s.dead) {
			ctx.save();
			ctx.translate(PLAYER_X + 14, p.y - 14);
			ctx.rotate(calm ? -Math.PI / 2 : p.y < GROUND ? -p.spin : -Math.PI / 2);
			spr(art.jump, -14, -20);
			ctx.restore();
			return;
		}
		if (isSliding()) {
			ctx.fillStyle = 'rgba(203,213,245,0.35)';
			for (let i = 0; i < 3; i++) ctx.fillRect(PLAYER_X - 18 - i * 11 - ((s.scroll * 0.4) % 9), GROUND - 4 - i * 4, 8, 2);
			return spr(art.slide, PLAYER_X - 6, p.y - 22);
		}
		const img = p.onGround ? art.run[Math.floor(s.anim) % 4] : art.jump;
		if (s.focusT > 0 && !calm) {
			for (let i = 2; i; i--) {
				ctx.globalAlpha = 0.3 / i;
				spr(img, PLAYER_X - i * 13, p.y - 44);
			}
			ctx.globalAlpha = 1;
		}
		// landing squash / take-off stretch
		const q = calm ? 0 : p.onGround ? Math.max(0, p.sq) * 1.1 : -Math.min(0.08, Math.abs(p.vy) / 9000);
		const w = img.width * PX * (1 + q);
		const h = img.height * PX * (1 - q);
		if (s.inv > 0 && s.focusT <= 0) ctx.globalAlpha = Math.floor(s.inv * 12) % 2 ? 0.45 : 1;
		ctx.drawImage(img, PLAYER_X + 14 - w / 2, p.y + PX - h, w, h);
		ctx.globalAlpha = 1;
	};

	/** Five cups to fill; during the dash a draining bar. */
	const drawMeter = () => {
		const u = 1 / W.css;
		const w = 172 * u;
		const h = 34 * u;
		const x = W.w - w - 10 * u;
		const y = 10 * u - W.oy;
		ctx.fillStyle = 'rgba(7,10,26,0.72)';
		capsule(x, y, w, h);
		ctx.font = font(13);
		ctx.textAlign = 'right';
		ctx.textBaseline = 'middle';
		const on = s.focusT > 0;
		ctx.fillStyle = on ? SKY : '#cbd5f5';
		ctx.fillText('تمرکز', x + w - 15 * u, y + h / 2 + u);
		const bx = x + 15 * u;
		if (on) {
			ctx.fillStyle = 'rgba(125,211,252,0.22)';
			ctx.fillRect(bx, y + h / 2 - 4 * u, 100 * u, 8 * u);
			ctx.fillStyle = SKY;
			ctx.fillRect(bx + 100 * u * (1 - s.focusT / FOCUS_T), y + h / 2 - 4 * u, (100 * u * s.focusT) / FOCUS_T, 8 * u);
			return;
		}
		// fills right → left, like the text beside it
		for (let i = 0; i < FOCUS_CUPS; i++) {
			const cx = bx + (FOCUS_CUPS - 1 - i) * 20.5 * u;
			spr(i < s.charge ? art.cup : art.cupOff, cx + 1.5 * u, y + h / 2 - 5 * u, 1.55 * u);
		}
	};

	const draw = () => {
		ctx.save();
		cv.reset();
		ctx.imageSmoothingEnabled = false;
		ctx.scale(W.k, W.k);
		ctx.translate(0, W.oy);
		shake.apply(ctx);
		drawSky(s ? s.dist : 0);
		strip(art.far.body, 0.12, GROUND - 14);
		strip(art.near.body, 0.32, GROUND);
		ctx.globalAlpha = calm ? 0.7 : 0.6 + 0.4 * Math.sin((s ? s.t : 0) * 2.4);
		strip(art.near.leds, 0.32, GROUND);
		ctx.globalAlpha = 1;
		// ground
		ctx.fillStyle = '#0a0e22';
		ctx.fillRect(-20, GROUND, W.w + 40, W.h - GROUND + 40);
		ctx.fillStyle = '#5566a6';
		ctx.fillRect(-20, GROUND, W.w + 40, 2);
		ctx.fillStyle = '#1c2550';
		for (let x = -((s ? s.scroll : 0) % 48) - 48; x < W.w + 20; x += 48) {
			ctx.fillRect(x, GROUND + 9, 22, 2);
			ctx.fillRect(x + 28, GROUND + 20, 10, 2);
		}
		if (s) {
			drawPosts();
			if (s.focusT > 0 && !calm) {
				ctx.fillStyle = 'rgba(186,230,253,0.28)';
				for (let i = 0; i < 9; i++) {
					const span = W.w + 160;
					ctx.fillRect(span - ((s.scroll * (1.3 + (i % 3) * 0.3) + i * 211) % span) - 80, 60 + ((i * 67) % 220), 60 + (i % 3) * 26, 2);
				}
			}
			for (const c of s.cups) {
				const y = c.y + (calm ? 0 : Math.sin(c.t * 5) * 2);
				ctx.fillStyle = 'rgba(251,191,36,0.16)';
				ctx.beginPath();
				ctx.arc(c.x, y, 17, 0, 7);
				ctx.fill();
				spr(art.cup, c.x - 9, y - 7);
			}
			for (const o of s.obs) {
				const f = Math.floor(o.t * 9) % 2;
				if (o.type === 'bug') spr(art.bug[f], o.x, o.y);
				else if (o.type === 'clock') spr(art.clock[f], o.x - 8, o.y);
				else spr(art.wall, o.x, o.y);
			}
		}
		drawHero();
		fx.draw(ctx);
		if (s) {
			for (const o of s.obs) if (!o.done && !s.dead && learned[o.type] < 3 && o.x < W.w - 30) pill(HINT[o.type], o.x + o.w / 2, o.y - 24 / W.css - 4, 14, '#ffffff', 'rgba(159,28,62,0.92)');
			ctx.direction = 'ltr'; // «+۵۰» keeps its sign on the left
			texts.draw(ctx);
			ctx.direction = 'inherit';
			// HUD: outside the shake
			cv.reset();
			ctx.scale(W.k, W.k);
			ctx.translate(0, W.oy);
			drawMeter();
			if (banner) {
				ctx.globalAlpha = Math.min(1, banner.life * 4, (banner.max - banner.life) * 8 + 0.2);
				pill(banner.text, W.w / 2, (GROUND + W.h - W.oy) / 2 + 3, 15, banner.color, '#1c2550');
				ctx.globalAlpha = 1;
			}
		}
		ctx.restore();
	};

	loop = createLoop((dt) => {
		update(dt);
		draw();
	});

	/* ---------- input ---------- */
	const isDown = (e) => e.key === 'ArrowDown' || e.code === 'KeyS';
	L.on(window, 'keydown', (e) => {
		if (!api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.key === ' ' || e.key === 'ArrowUp' || e.code === 'KeyW') {
			if (!e.repeat) jump();
			e.preventDefault();
		} else if (isDown(e)) {
			if (!e.repeat) {
				holds.add('key');
				slide();
			}
			e.preventDefault();
		} else if (GAME_KEYS.has(e.key)) e.preventDefault();
	});
	L.on(window, 'keyup', (e) => isDown(e) && holds.delete('key'));
	L.on(window, 'blur', () => holds.clear());

	// Touch: the jump starts on contact (no wait for the finger to lift); pulling the same finger down turns it into a slide.
	let touch = null;
	L.on(cv.canvas, 'pointerdown', (e) => {
		if (!playing()) return;
		touch = { y: cv.toWorld(e.clientX, e.clientY).y, id: e.pointerId, t: s.t, made: jump(), used: false };
		try {
			cv.canvas.setPointerCapture(e.pointerId);
		} catch (err) {
			/* ignore */
		}
	});
	L.on(cv.canvas, 'pointermove', (e) => {
		if (!touch || touch.id !== e.pointerId || touch.used || !playing()) return;
		if ((cv.toWorld(e.clientX, e.clientY).y - touch.y) * view.scale < 18) return;
		touch.used = true;
		const p = s.p;
		if (touch.made === 1 && p.jumps === 1 && s.t - touch.t < 0.2) {
			// it was a swipe, not a tap: take the jump back
			p.y = GROUND;
			p.vy = 0;
			p.onGround = true;
			p.jumps = 0;
		}
		holds.add(e.pointerId);
		slide();
	});
	const release = (e) => {
		holds.delete(e.pointerId);
		if (touch && touch.id === e.pointerId) touch = null;
	};
	L.on(cv.canvas, 'pointerup', release);
	L.on(cv.canvas, 'pointercancel', release);
	L.on(slideBtn, 'pointerdown', (e) => {
		e.preventDefault();
		holds.add(e.pointerId);
		slide();
	});
	['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => L.on(slideBtn, t, release));
	L.on(slideBtn, 'contextmenu', (e) => e.preventDefault());

	ready = true;
	fit();
	draw();
	loadFont().then(() => ready && !loop.running && draw());

	const hud = () => api.hud({ level: level(), levelLabel: 'سرعت', extra: fa(Math.floor(s.dist)) + ' متر', extraLabel: 'مسافت' });
	const clean = () => {
		timers = [];
		banner = null;
		touch = null;
		holds.clear();
		fx.clear();
		texts.list.length = 0;
		slideBtn.hidden = !api.touch;
	};

	const inst = {
		/** test/debug hooks */
		get _s() {
			return s;
		},
		_step: update,
		_draw: draw,
		_view: W,
		/** Snapshot of the run (obstacles/cups included, a few hundred bytes). */
		serialize() {
			if (!s || s.dead || s.t < 1) return null;
			return JSON.parse(JSON.stringify(s));
		},
		restore(d) {
			if (!d || typeof d.dist !== 'number' || !d.p) return;
			const base = newRun();
			// `focus` (0..1) = the meter in snapshots of the previous version
			s = { ...base, charge: Math.round((d.focus || 0) * FOCUS_CUPS) % FOCUS_CUPS, inv: 0, ...d, p: { ...base.p, ...d.p }, dead: false };
			s.gapPx = d.gapPx ?? 200;
			s.inv = Math.max(s.inv, 0.8);
			clean();
			hud();
			api.setScore(score());
			draw();
		},
		start() {
			s = newRun();
			clean();
			hud();
			api.setScore(0);
			if (learned.bug < 3) say(api.touch ? 'بزن تا بپری؛ پایین بکش تا سُر بخوری' : 'بالا یا Space = پرش، پایین = سُر خوردن', '#f8fafc', 3.2);
			loop.start();
		},
		pause() {
			holds.clear();
			touch = null;
			loop.stop();
		},
		resume() {
			loop.start();
		},
		destroy() {
			ready = false;
			loop.stop();
			L.off();
			slideBtn.remove();
			cv.destroy();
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
