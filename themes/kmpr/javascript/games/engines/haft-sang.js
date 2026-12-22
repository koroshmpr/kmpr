/**
 * «هفت‌سنگ» — the Iranian street game, as a two-part arcade round (canvas).
 *   1) aim: drag and release (either pull back like a sling or push forward) to throw at the seven stones;
 *   2) run: collect the scattered stones (up to 3 at a time) and stack them back in the chalk circle while
 *      the rival kids throw plastic balls. Biggest-first is optional and pays a growing order bonus.
 *
 * World units: the stage always has the same AREA (560²) in world units, whatever its aspect ratio, so running
 * distances and difficulty match in portrait and landscape. (x, y) is the ground, z is height above it.
 * Logic runs in fixed 1/120 s steps; the static scenery is painted once per resize to an offscreen canvas.
 */
import { CATALOG } from '../catalog.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { clamp, rand, listeners, fa, h, lerp, FONT, loadFont } from '../lib/util.js';

export const achievements = CATALOG['haft-sang'].achievements;

const TAU = Math.PI * 2;
const STEP = 1 / 120;
const G = 620; // gravity of our throw
const RG = 300; // rivals throw flatter
const TH = 9; // stone thickness
const BR = 8; // ball radius
const HAND = 34; // release height
const MAX_CARRY = 3;
const SPEED = 205;
const DASH_T = 0.28;
const DASH_CD = 0.8;
const MAX_SCORE = 100000; // server cap
const STONES = [
	['#d9b98a', '#a98558'], ['#cfc4b4', '#968a7c'], ['#e3c79c', '#b08d5e'], ['#bfb3a6', '#877b70'],
	['#e9d5b0', '#b89a6c'], ['#d3a987', '#a07658'], ['#f0e2c6', '#bfa67e'],
];
/** Path a full ellipse. */
const oval = (c, x, y, a, b) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); };
/** Same, filled. */
const blob = (c, col, x, y, a, b = a) => { c.fillStyle = col; oval(c, x, y, a, b); c.fill(); };
/** Path a polyline x0,y0,x1,y1,… */
const line = (c, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
const widthOf = (i) => 54 - i * 4; // 0 = biggest

const SFX = {
	throw: [['triangle', 300, 620, 0.12, 0.05]],
	enemy: [['triangle', 420, 240, 0.12, 0.025]],
	clack: [['square', 210, 120, 0.05, 0.05], ['triangle', 520, 260, 0.06, 0.06, 0.02]],
	pick: [['triangle', 520, 700, 0.06, 0.06]],
	dash: [['noise', 0, 0, 0.1, 0.03], ['triangle', 260, 520, 0.1, 0.03]],
	block: [['square', 900, 700, 0.09, 0.05], ['triangle', 1400, 1200, 0.2, 0.04]],
	bounce: [['sine', 180, 110, 0.07, 0.05]],
};
// Each placed stone sounds a step higher than the last.
const placeSfx = (n) => [['square', 200, 120, 0.04, 0.05], ['triangle', 392 * Math.pow(1.122, n), 392 * Math.pow(1.122, n), 0.14, 0.07, 0.03]];

/** Difficulty by round (1-based). */
const tune = (r) => ({
	rivals: r < 2 ? 2 : r < 4 ? 3 : r < 8 ? 4 : 5,
	speed: Math.min(500, 235 + (r - 1) * 30),
	wind: Math.max(0.42, 0.95 - (r - 1) * 0.07),
	cd: Math.max(1.35, 2.9 - (r - 1) * 0.2),
	lead: clamp((r - 1) * 0.16, 0, 0.85),
	both: r < 3 ? 1 : r < 6 ? 2 : 3, // how many may wind up at once
	bouncy: r < 4 ? 0 : Math.min(0.5, (r - 3) * 0.14), // chance of a ball that comes back off the edge
	feint: r < 6 ? 0 : 0.18,
	sway: Math.min(0.13, 0.02 + (r - 1) * 0.018),
	preview: Math.max(0.4, 1.05 - (r - 1) * 0.12),
	spread: Math.min(1, 0.6 + (r - 1) * 0.1),
});

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	const calm = api.reducedMotion;
	const fx = new Particles(calm ? 60 : 180);
	const shake = new Shake(!calm);
	const texts = new FloatTexts();
	const bg = document.createElement('canvas');
	const bgx = bg.getContext('2d', { alpha: false });
	let s = null;
	let loop = null;
	let ready = false;
	let clock = 0; // cosmetic time
	/* Layout, in world units: W×H stage, gt = top of the ground, C = chalk circle, T = throw spot, px() = css px → units */
	const V = { k: 1, W: 0, H: 0, gt: 0, cx: 0, cy: 0, tx: 0, ty: 0, x0: 0, x1: 0, y0: 0, y1: 0, wide: false };
	const px = (n) => n / V.k;

	const cv = createCanvas(stage, {
		onResize: () => {
			if (!ready) return;
			layout();
			if (!loop.running) draw();
		},
	});
	cv.canvas.classList.add('hs-canvas');
	cv.canvas.setAttribute('aria-label', 'صحنه بازی هفت‌سنگ');
	const { ctx, view } = cv;

	const btn = h(`<button type="button" class="hs-dodge" tabindex="-1" hidden aria-label="جاخالی">
		<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="15" cy="4.5" r="2"/><path d="M14 9l-4 2 3 3-1 5M10 11l-3-1M13 9l3 3 3-.5M3 6h5M2 14h5M4 18h4"/></svg>
		<span>جاخالی</span></button>`);
	stage.appendChild(btn);

	/* ---------- layout ---------- */
	const layout = () => {
		if (!view.w) return;
		const old = { ...V };
		V.k = Math.sqrt(view.w * view.h) / 560;
		V.W = view.w / V.k;
		V.H = view.h / V.k;
		V.wide = V.W > V.H * 1.15;
		V.gt = V.H * (V.wide ? 0.3 : 0.25);
		V.x0 = 24;
		V.x1 = V.W - 24;
		V.y0 = V.gt + 26;
		V.y1 = V.H - 18;
		V.cx = V.W / 2;
		V.cy = lerp(V.y0, V.y1, V.wide ? 0.56 : 0.46);
		V.tx = V.wide ? V.W * 0.17 : V.W / 2;
		V.ty = V.wide ? V.cy + 26 : V.y1 - 34;
		if (s && old.W) {
			const mx = (x) => V.x0 + ((x - old.x0) / (old.x1 - old.x0)) * (V.x1 - V.x0);
			const my = (y) => V.y0 + ((y - old.y0) / (old.y1 - old.y0)) * (V.y1 - V.y0);
			const move = (o) => { o.x = mx(o.x); o.y = my(o.y); };
			[s.p, ...s.riv, ...s.balls, ...s.stones].forEach(move);
			for (const o of s.stones) { o.ax = mx(o.ax); o.ay = my(o.ay); o.bx = mx(o.bx); o.by = my(o.by); }
			for (const r of s.riv) { r.tx = mx(r.tx); r.ty = my(r.ty); }
			if (s.lid) move(s.lid);
			if (s.ph === 'aim' || s.ph === 'fly') { s.p.x = V.tx; s.p.y = V.ty; }
			if (s.ph === 'fly') { s.ball.x = mx(s.ball.x); s.ball.y = my(s.ball.y); }
		}
		aim.on = false;
		stick.id = null;
		paintBg();
	};
	const depth = (y) => lerp(0.86, 1.1, clamp((y - V.gt) / (V.H - V.gt), 0, 1));

	/* ---------- state ---------- */
	const aim = { on: false, id: null, sx: 0, sy: 0, rel: 0, pw: 0, kb: false, kr: 0, kp: 0.45 };
	const stick = { id: null, mouse: false, sx: 0, sy: 0, x: 0, y: 0 };
	const keys = { l: 0, r: 0, u: 0, d: 0 };

	const newRun = () => ({
		ph: 'aim', t: 0, round: 1, score: 0, lives: 3, throws: 3, fell: 0, hold: 0,
		p: { x: V.tx, y: V.ty, vx: 0, vy: 0, face: 1, back: !V.wide, run: 0, dash: 0, dx: 0, dy: 0, cd: 0, late: 0, inv: 0, lid: false, place: 0, act: 0 },
		stones: [], tower: [], carry: [], riv: [], balls: [], ball: null, lid: null, lidT: 0,
		runT: 0, chain: 0, hits: 0, dodges: 0, msg: '', msg2: '', msgT: 0, msgD: 1,
		st: { placed: 0, dodged: 0, best: 0, strikes: 0, hitCarry: 0, hitPlace: 0, miss: 0, clean: 0 },
	});

	const seats = (n) => {
		// Rivals line the two sides and the wall; every seat owns a stretch so they never bunch up.
		const side = V.y1 - V.y0 - 60;
		const top = V.x1 - V.x0;
		return (i, f) => {
			const u = ((i + f) / n) * (side * 2 + top);
			if (u < side) return [V.x0 + 2, V.y1 - 60 - u];
			if (u < side + top) return [V.x0 + (u - side), V.y0 + 2];
			return [V.x1 - 2, V.y0 + (u - side - top)];
		};
	};

	const startRound = () => {
		const T = tune(s.round);
		s.ph = 'aim';
		s.t = 0;
		s.throws = 3;
		s.fell = 0;
		s.hits = 0;
		s.dodges = 0;
		s.chain = 0;
		s.runT = 0;
		s.ball = null;
		s.balls = [];
		s.lid = null;
		s.lidT = s.round > 1 ? rand(4, 8) : 1e9;
		s.carry = [];
		s.tower = [0, 1, 2, 3, 4, 5, 6];
		s.stones = s.tower.map((i) => ({ i, st: 'tower', x: V.cx, y: V.cy, ax: 0, ay: 0, bx: 0, by: 0, tt: 0, dur: 1, z: 0, rot: 0, j: rand(-2, 2), pop: 0 }));
		Object.assign(s.p, { x: V.tx, y: V.ty, vx: 0, vy: 0, face: 1, back: !V.wide, dash: 0, cd: 0, late: 0, inv: 0, place: 0, act: 0 });
		const seat = seats(T.rivals);
		s.riv = Array.from({ length: T.rivals }, (_, i) => {
			const [x, y] = seat(i, 0.5);
			return { x, y, tx: x, ty: y, i, st: 'cool', t: 0, w: 1, face: x > V.cx ? -1 : 1, run: 0, moving: false, feint: false, cheer: rand(0, 3) };
		});
		aim.on = false;
		aim.rel = 0;
		aim.kr = 0;
		aim.kp = 0.45;
		say(`دور \u00a0${fa(s.round)}`, '', 1.2);
		syncHud();
	};

	const say = (msg, sub = '', d = 1.2) => { s.msg = msg; s.msg2 = sub; s.msgT = s.msgD = d; };
	const syncHud = () => {
		api.hud({ level: s.round, levelLabel: 'دور', lives: s.lives });
		btn.hidden = !(api.touch && s.ph === 'run');
	};
	const add = (n, x, y, label = '', color = '#ffe2a8') => {
		s.score = Math.min(MAX_SCORE, s.score + n);
		api.setScore(s.score);
		if (s.score >= 10000) api.unlock('s10k');
		if (x !== undefined) float(x, y, `${label ? label + ' ' : ''}+${fa(n)}`, color);
	};
	const float = (x, y, text, color) => {
		for (const f of texts.list) if (Math.abs(f.y - y) < px(18) && Math.abs(f.x - x) < px(110)) y = f.y - px(20); // never stack two labels
		texts.add(clamp(x, px(80), V.W - px(80)), y, text, color, px(17));
	};

	/* ---------- the throw ---------- */
	/** Fill `o` with the launch velocity. The flight TIME depends on power only, so every layout plays alike. */
	const launchVec = (o, rel, pw) => {
		const dx = V.cx - V.tx, dy = V.cy - V.ty, D = Math.hypot(dx, dy);
		const a = Math.atan2(dy, dx) + rel + Math.sin(s.t * 2.3) * tune(s.round).sway;
		const n = 300 + 460 * pw; // speed for a 300-unit throw
		const v = (n * D) / 300;
		o.x = V.tx; o.y = V.ty; o.z = HAND;
		o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v;
		o.vz = 60 + 0.2 * n + Math.max(0, pw - 0.8) * 90;
		return o;
	};
	const aimNow = () => (aim.on ? aim : { rel: aim.kr, pw: aim.kp });
	const throwBall = () => {
		const a = aimNow();
		s.ball = launchVec({ hit: false, bounced: false, life: 0, spin: 0 }, a.rel, a.pw);
		s.throws--;
		s.ph = 'fly';
		s.t = 0;
		s.p.act = 0.3;
		api.sfx(SFX.throw);
	};

	/** Landing spots: spread out, off the circle, never under the dodge button. */
	const landSpot = () => {
		const R = tune(s.round).spread;
		const bw = px(118);
		let best = null, bestD = -1;
		for (let n = 0; n < 24; n++) {
			const x = V.cx + rand(-1, 1) * (V.x1 - V.x0 - 60) * 0.5 * R;
			const y = clamp(V.cy + rand(-1, 1) * (V.y1 - V.y0) * 0.55 * R, V.y0 + 22, V.y1 - 16);
			const c = Math.hypot(x - V.cx, y - V.cy);
			if (c < 84 || (x > V.W - bw && y > V.H - bw)) continue;
			let d = c;
			for (const o of s.stones) if (o.st === 'air' || o.st === 'ground') d = Math.min(d, Math.hypot(o.bx - x, o.by - y));
			if (d > bestD) { bestD = d; best = [x, y]; }
			if (d > 90) break;
		}
		return best || [V.cx - 100, V.cy];
	};
	const flyTo = (o, x, y, z, bx, by, dur) => {
		o.st = 'air';
		o.ax = o.x = x; o.ay = o.y = y; o.z = o.z0 = z;
		o.bx = bx; o.by = by; o.tt = 0; o.dur = dur;
	};

	const hitTower = (b, off) => {
		const n = s.tower.length;
		const idx = clamp(Math.floor(b.z / TH), 0, n - 1);
		const D = Math.hypot(V.cx - V.tx, V.cy - V.ty);
		const force = ((Math.hypot(b.vx, b.vy) * 300) / D / 530) * (1 - 0.55 * off);
		// A hard, central, low hit clears everything; a rolling ball only shakes the upper stones off.
		const keep = clamp(idx + (b.bounced ? 2 : 0) - Math.round(force * 2.2), 0, n - 1);
		const down = s.tower.splice(keep);
		down.forEach((i, m) => {
			const [x, y] = landSpot();
			flyTo(s.stones[i], V.cx, V.cy, (keep + m) * TH, x, y, rand(0.6, 0.85));
		});
		s.fell += down.length;
		b.hit = true;
		b.vx *= -0.22; b.vy *= -0.22; b.vx += rand(-60, 60); b.vz = 130;
		api.sfx('boom');
		api.sfx(SFX.clack);
		shake.add(4 + down.length * 0.7, 0.28);
		fx.burst(V.cx, V.cy - 20, { n: 10 + down.length * 3, color: '#e8cfa2', speed: 200, life: 0.6, size: 4, gravity: 260 });
		api.unlock('first');
		if (down.length === 7) {
			s.st.strikes++;
			api.unlock('strike');
			add(340, V.cx, V.cy - 80, 'همه با هم!', '#ffd166');
		} else add(down.length * 20, V.cx, V.cy - 80, `${fa(down.length)} سنگ`);
		syncHud();
	};

	const afterThrow = () => {
		s.ball = null;
		if (s.fell >= 4 || (!s.throws && s.fell)) {
			s.ph = 'run';
			s.t = 0;
			s.runT = 0;
			s.p.back = false;
			const T = tune(s.round);
			s.riv.forEach((r, i) => { r.st = 'cool'; r.t = 1.3 + i * (T.cd / T.rivals); });
			say('بدو!', s.round === 1 ? 'سنگ‌ها را بردار و بیاور وسط دایره' : '', 1.1);
			syncHud();
			return;
		}
		s.ph = 'aim';
		s.t = 0;
		aim.kr = 0;
		if (s.throws) {
			if (s.fell) say(`${fa(7 - s.fell)} سنگ هنوز سرپاست`, 'یک پرتاب دیگر!', 0.9);
			return;
		}
		s.st.miss++;
		if (loseLife('نوبت سوخت!', 'هر سه پرتاب خطا رفت')) s.throws = 3;
	};

	/** @returns {boolean} true while there are lives left */
	const loseLife = (msg, sub) => {
		s.lives--;
		shake.add(7, 0.3);
		api.sfx('hurt');
		say(s.lives ? msg : 'بازی تمام شد', s.lives ? sub : '', s.lives ? 1 : 9);
		if (!s.lives) { s.ph = 'over'; s.t = 0; for (const r of s.riv) r.st = 'cool'; }
		syncHud();
		return s.lives > 0;
	};

	/* ---------- the run ---------- */
	const wish = { x: 0, y: 0 };
	const readInput = () => {
		let x = keys.r - keys.l, y = keys.d - keys.u;
		if (!x && !y && stick.id !== null) {
			// Mouse: run toward the pointer. Finger: floating joystick.
			const ox = stick.mouse ? s.p.x : stick.sx, oy = stick.mouse ? s.p.y - 14 : stick.sy;
			x = stick.x - ox; y = stick.y - oy;
			const d = Math.hypot(x, y), dead = stick.mouse ? 8 : px(7), full = stick.mouse ? 26 : px(34);
			if (d < dead) x = y = 0;
			else { const m = Math.min(1, d / full) / d; x *= m; y *= m; }
		} else if (x && y) { x *= 0.7071; y *= 0.7071; }
		wish.x = x; wish.y = y;
	};
	const dodge = () => {
		if (!s || s.ph !== 'run' || s.hold > 0) return;
		const p = s.p;
		if (p.cd > 0 || p.dash > 0) return;
		readInput();
		let { x, y } = wish;
		if (!x && !y) {
			// Standing still: step sideways out of the nearest ball's path.
			let near = null, nd = 1e9;
			for (const b of s.balls) if (b.live) { const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < nd) { nd = d; near = b; } }
			if (near) { x = -near.vy; y = near.vx; if ((x < 0 && p.x < V.x0 + 70) || (x > 0 && p.x > V.x1 - 70)) { x = -x; y = -y; } }
			else x = p.x > V.cx ? -1 : 1;
		}
		const m = Math.hypot(x, y) || 1;
		p.dx = x / m; p.dy = y / m;
		p.dash = DASH_T;
		p.cd = DASH_CD;
		p.late = DASH_T + 0.12;
		if (p.dx) p.face = p.dx > 0 ? 1 : -1;
		api.sfx(SFX.dash);
		btn.classList.add('is-cd');
		fx.burst(p.x, p.y, { n: 6, color: '#d9b59a', speed: 70, life: 0.35, size: 4 });
	};

	const placeStone = () => {
		s.carry.sort((a, b) => a - b); // biggest first
		const i = s.carry.shift();
		let next = 0;
		while (s.tower.includes(next)) next++;
		const ok = i === next;
		s.tower.push(i);
		const o = s.stones[i];
		o.st = 'tower'; o.pop = 1; o.x = V.cx; o.y = V.cy; o.rot = 0;
		s.st.placed++;
		s.chain = ok ? s.chain + 1 : 0;
		const top = V.cy - s.tower.length * TH - 22;
		api.sfx(placeSfx(s.tower.length));
		fx.burst(V.cx, V.cy - s.tower.length * TH, { n: 6, color: '#ffe9bd', speed: 90, life: 0.35, size: 3 });
		add(60 + (ok ? s.chain * 15 : 0), V.cx, top, ok && s.chain > 1 ? 'به ترتیب' : '', ok ? '#a7f3d0' : '#ffe2a8');
		syncHud();
		if (s.tower.length === 7) win();
	};

	const win = () => {
		s.ph = 'win';
		s.t = 0;
		s.p.dash = 0;
		s.p.back = false;
		for (const r of s.riv) r.st = 'cool';
		s.balls = [];
		s.lid = null;
		const time = clamp(Math.round((38 - s.runT) * 10), 0, 300);
		const bonus = 300 + Math.min(s.round, 12) * 100;
		const clean = s.hits === 0;
		const total = bonus + time + (clean ? 200 : 0);
		add(total); // shown in the banner, not as a floating label
		say('هفت‌سنگ!', `پاداش ${fa(total)}؛ ` + (clean ? 'حتی یک توپ هم نخوردی' : `در ${fa(s.runT)} ثانیه`), 2.1);
		if (!s.st.best || s.runT < s.st.best) s.st.best = s.runT;
		api.sfx('level');
		api.unlock('build');
		if (clean) { s.st.clean++; api.unlock('clean'); }
		if (!calm) for (const c of ['#ffd166', '#4fd1c5', '#ff8fa3', '#fff3d6']) fx.burst(V.cx, V.cy - 70, { n: 18, color: c, speed: 330, life: 1.3, size: 6, gravity: 320, drag: 0.93 });
		syncHud();
	};

	const hurt = (b) => {
		const p = s.p;
		b.live = false;
		b.vx *= -0.35; b.vy *= -0.35; b.vz = 120;
		if (p.lid) {
			p.lid = false;
			p.inv = 0.6;
			api.sfx(SFX.block);
			float(p.x, p.y - 80, 'سپر جلویش را گرفت', '#bfe3ff');
			fx.burst(p.x, p.y - 30, { n: 12, color: '#dbe7f3', speed: 180, life: 0.4 });
			return;
		}
		s.hits++;
		p.inv = 1.7;
		if (s.carry.length > 1) s.st.hitCarry++;
		if (Math.hypot(p.x - V.cx, p.y - V.cy) < 60) s.st.hitPlace++;
		for (const i of s.carry) {
			const a = rand(0, TAU);
			const x = clamp(p.x + Math.cos(a) * 56, V.x0 + 14, V.x1 - 14), y = clamp(p.y + Math.sin(a) * 46, V.y0 + 16, V.y1 - 10);
			flyTo(s.stones[i], p.x, p.y, 34, x, y, 0.45);
		}
		s.carry.length = 0;
		p.vx = b.vx * -0.5; p.vy = b.vy * -0.5;
		fx.burst(p.x, p.y - 34, { n: 16, color: '#ff8fa3', speed: 220, life: 0.45, size: 4 });
		loseLife('خوردی!', '');
	};

	const release = (r, T) => {
		const p = s.p;
		const rage = clamp((s.runT - 24) / 26, 0, 1);
		const v = T.speed * (1 + rage * 0.2);
		let tx = p.x, ty = p.y;
		const t0 = Math.hypot(tx - r.x, ty - r.y) / v;
		tx = clamp(tx + p.vx * t0 * T.lead, V.x0, V.x1);
		ty = clamp(ty + p.vy * t0 * T.lead, V.y0, V.y1);
		const d = Math.max(30, Math.hypot(tx - r.x, ty - r.y));
		const t = d / v;
		s.balls.push({
			x: r.x, y: r.y, z: 38, vx: ((tx - r.x) / d) * v, vy: ((ty - r.y) / d) * v,
			vz: (26 - 38 + 0.5 * RG * t * t) / t, live: true, near: 1e9, life: 1, spin: 0, back: Math.random() < T.bouncy ? 1 : 0, paid: false,
		});
		api.sfx(SFX.enemy);
	};

	const stepRival = (r, dt, T, seat) => {
		r.t -= dt;
		r.moving = false;
		if (r.st === 'wind') {
			r.face = s.p.x > r.x ? 1 : -1;
			if (r.t <= 0) {
				if (r.feint) { r.feint = false; r.t = 0.45; r.st = 'cool'; return; }
				release(r, T);
				r.st = 'throw';
				r.t = 0.25;
			}
			return;
		}
		if (r.st === 'throw') {
			if (r.t > 0) return;
			const rage = clamp((s.runT - 24) / 26, 0, 1);
			r.st = 'cool';
			r.t = T.cd * rand(0.8, 1.25) * (1 - rage * 0.4);
			[r.tx, r.ty] = seat(r.i, rand(0.12, 0.88));
			return;
		}
		const dx = r.tx - r.x, dy = r.ty - r.y, d = Math.hypot(dx, dy);
		if (d > 3) {
			const v = Math.min(d, 95 * dt) / d;
			r.x += dx * v; r.y += dy * v;
			r.run += dt * 11;
			r.moving = true;
			r.face = dx > 0 ? 1 : -1;
		}
		if (r.t > 0) return;
		let busy = 0;
		for (const o of s.riv) if (o.st === 'wind') busy++;
		// Never from point-blank: the player must have time to see it coming.
		if (busy >= T.both || Math.hypot(s.p.x - r.x, s.p.y - r.y) < 95 || s.p.inv > 0.9) { r.t = 0.2; return; }
		r.st = 'wind';
		r.w = r.t = T.wind;
		r.feint = Math.random() < T.feint;
	};

	const stepBalls = (dt) => {
		const p = s.p;
		for (let i = s.balls.length - 1; i >= 0; i--) {
			const b = s.balls[i];
			b.x += b.vx * dt; b.y += b.vy * dt;
			b.vz -= RG * dt; b.z += b.vz * dt;
			b.spin += dt * 9;
			if (b.z < BR) {
				b.z = BR;
				if (b.vz < -40) api.sfx(SFX.bounce);
				b.vz *= -0.55;
				// It is out of play once it touches the ground (a returning ball gets one free bounce).
				if (b.back === 2) b.back = 0;
				else if (!b.back) b.live = false;
				b.vx *= 0.8; b.vy *= 0.8;
			}
			if (b.back === 1 && (b.x < V.x0 - 10 || b.x > V.x1 + 10 || b.y < V.y0 - 14 || b.y > V.y1 + 6)) {
				// off the wall and back toward the player
				b.back = 2;
				const v = Math.hypot(b.vx, b.vy) * 0.8, d = Math.hypot(p.x - b.x, p.y - b.y) || 1;
				b.x = clamp(b.x, V.x0 - 10, V.x1 + 10); b.y = clamp(b.y, V.y0 - 14, V.y1 + 6);
				b.vx = ((p.x - b.x) / d) * v; b.vy = ((p.y - b.y) / d) * v;
				b.vz = clamp(0.5 * RG * (d / v), 40, 170);
				b.near = 1e9;
				api.sfx(SFX.bounce);
			}
			if (!b.live) b.life -= dt * 1.6;
			if (b.life <= 0 || b.x < -40 || b.x > V.W + 40 || b.y < V.gt - 30 || b.y > V.H + 60) { s.balls.splice(i, 1); continue; }
			if (!b.live) continue;
			const d = Math.hypot(b.x - p.x, (b.y - p.y) * 1.3);
			if (d < 20 && b.z < 58) {
				if (p.dash <= 0 && p.inv <= 0) { hurt(b); if (s.ph !== 'run') return; continue; }
			}
			// A ball that just whistled past during a dodge pays a little (capped, so it cannot be farmed).
			if (d > b.near + 2 && b.near < 46 && !b.paid && p.late > 0) {
				b.paid = true;
				s.st.dodged++;
				if (s.dodges++ < 10) add(40, p.x, p.y - 84, 'جاخالی!', '#9be7ff');
			}
			b.near = Math.min(b.near, d);
		}
	};

	const stepRun = (dt) => {
		const p = s.p;
		const T = tune(s.round);
		s.runT += dt;
		readInput();
		p.cd -= dt; p.late -= dt; p.inv -= dt;
		if (p.cd <= 0 && p.cd > -0.05) btn.classList.remove('is-cd');
		if (p.dash > 0) {
			p.dash -= dt;
			p.vx = p.dx * 440; p.vy = p.dy * 400;
		} else {
			const v = SPEED * (1 - s.carry.length * 0.08);
			const a = 1 - Math.exp(-dt * 15);
			p.vx += (wish.x * v - p.vx) * a;
			p.vy += (wish.y * v * 0.92 - p.vy) * a;
		}
		p.x = clamp(p.x + p.vx * dt, V.x0, V.x1);
		p.y = clamp(p.y + p.vy * dt, V.y0 + 6, V.y1);
		const sp = Math.hypot(p.vx, p.vy);
		p.run += dt * sp * 0.062;
		if (Math.abs(p.vx) > 20) p.face = p.vx > 0 ? 1 : -1;
		p.back = p.vy < -60 && Math.abs(p.vy) > Math.abs(p.vx) * 1.4;

		// pick up
		if (s.carry.length < MAX_CARRY) {
			for (const o of s.stones) {
				if (o.st !== 'ground' || Math.hypot(o.x - p.x, (o.y - p.y) * 1.15) > 27) continue;
				o.st = 'carry';
				s.carry.push(o.i);
				api.sfx(SFX.pick);
				fx.burst(o.x, o.y, { n: 5, color: '#e8cfa2', speed: 60, life: 0.3 });
				if (s.carry.length === MAX_CARRY) { if (s.round < 3) float(p.x, p.y - 96, 'دستت پر شد؛ برو وسط', '#ffe2a8'); break; }
			}
		}
		// stack
		if (s.carry.length && Math.hypot(p.x - V.cx, (p.y - V.cy) * 1.15) < 46) {
			p.place += dt;
			if (p.place > 0.17) { p.place = 0; placeStone(); if (s.ph !== 'run') return; }
		} else p.place = 0.1;

		// pot-lid shield
		s.lidT -= dt;
		if (s.lidT <= 0 && !s.lid && !p.lid) {
			const [x, y] = landSpot();
			s.lid = { x, y, t: 9 };
			s.lidT = rand(16, 24);
		}
		if (s.lid) {
			s.lid.t -= dt;
			if (Math.hypot(s.lid.x - p.x, s.lid.y - p.y) < 30) {
				s.lid = null;
				p.lid = true;
				api.sfx('coin');
				float(p.x, p.y - 84, 'درِ قابلمه: یک سپر!', '#bfe3ff');
			} else if (s.lid.t <= 0) s.lid = null;
		}

		const seat = seats(s.riv.length);
		for (const r of s.riv) stepRival(r, dt, T, seat);
		stepBalls(dt);
	};

	const stepFly = (dt) => {
		const b = s.ball;
		b.life += dt;
		b.spin += dt * 10;
		const x0 = b.x, y0 = b.y;
		b.x += b.vx * dt; b.y += b.vy * dt;
		b.vz -= G * dt; b.z += b.vz * dt;
		if (b.z < BR) {
			b.z = BR; b.vz *= -0.5; b.vx *= 0.82; b.vy *= 0.82;
			if (!b.hit) { b.bounced = true; if (b.vz > 30) api.sfx(SFX.bounce); }
		}
		if (!b.hit && s.tower.length) {
			// Closest approach: the moment the ball stops getting nearer to the tower's axis.
			const rx = V.cx - b.x, ry = V.cy - b.y;
			const v = Math.hypot(b.vx, b.vy) || 1;
			const along = (rx * b.vx + ry * b.vy) / v;
			const before = ((V.cx - x0) * b.vx + (V.cy - y0) * b.vy) / v;
			if (along <= 14 && before > 0 && b.z < s.tower.length * TH + BR * 0.6) {
				const off = Math.abs(rx * b.vy - ry * b.vx) / v;
				const lvl = clamp(Math.floor(b.z / TH), 0, s.tower.length - 1);
				const reach = widthOf(s.tower[lvl]) / 2 + BR;
				if (off < reach) { hitTower(b, off / reach); s.t = 0; return; }
			}
		}
		const slow = Math.hypot(b.vx, b.vy) < 25;
		if (b.hit ? s.t > 0.95 : s.t > 1.9 || slow || b.y < V.gt - 20 || b.x > V.W + 30 || b.x < -30 || b.y > V.H + 40) {
			if (!b.hit) float(clamp(b.x, 60, V.W - 60), clamp(b.y, V.gt + 20, V.H - 40) - 20, s.throws ? 'نخورد!' : 'آخ!', '#ffc9c9');
			afterThrow();
		}
	};

	const update = (dt) => {
		clock += dt;
		fx.update(dt);
		texts.update(dt);
		shake.update(dt);
		if (s.msgT > 0) s.msgT -= dt;
		if (s.hold > 0) { s.hold -= dt; return; } // short breath after resume
		s.t += dt;
		const p = s.p;
		if (p.act > 0) p.act -= dt;
		for (const o of s.stones) {
			if (o.pop > 0) o.pop = Math.max(0, o.pop - dt * 5);
			if (o.st !== 'air') continue;
			o.tt += dt / o.dur;
			const q = Math.min(1, o.tt);
			const e = 1 - (1 - q) * (1 - q);
			o.x = lerp(o.ax, o.bx, e); o.y = lerp(o.ay, o.by, e);
			// one big hop, one small
			o.z = q < 0.68 ? lerp(o.z0, 0, q / 0.68) + Math.sin((q / 0.68) * Math.PI) * 42 : Math.sin(((q - 0.68) / 0.32) * Math.PI) * 11;
			o.rot = (1 - q) * 5 * (o.i % 2 ? 1 : -1);
			if (q >= 1) { o.st = 'ground'; o.z = 0; o.rot = 0; api.sfx(SFX.clack); }
		}
		if (s.ph === 'aim') {
			const kv = (keys.r - keys.l) * dt;
			if (kv || keys.u - keys.d) {
				aim.kb = true;
				aim.kr = clamp(aim.kr + kv * 0.55, -0.7, 0.7);
				aim.kp = clamp(aim.kp + (keys.u - keys.d) * dt * 0.6, 0, 1);
			}
		} else if (s.ph === 'fly') stepFly(dt);
		else if (s.ph === 'run') stepRun(dt);
		else if (s.ph === 'win' && s.t > 2.2) {
			s.round++;
			if (s.round >= 5) api.unlock('round5');
			const life = s.round % 3 === 1 && s.lives < 3;
			if (life) s.lives++;
			startRound();
			if (life) say(`دور \u00a0${fa(s.round)}`, 'یک جان برگشت', 1.4);
			api.save && api.save();
		} else if (s.ph === 'over' && s.t > 1.3 && !s.done) {
			s.done = true;
			s.msgT = 0;
			api.over({ score: s.score, meta: { level: s.round, summary: summary() } });
		}
	};

	const summary = () => {
		const t = s.st;
		let a = `تا دور ${fa(s.round)} رسیدی و ${fa(t.placed)} سنگ چیدی.`;
		if (t.best) a += ` سریع‌ترین برجت ${fa(t.best)} ثانیه طول کشید.`;
		else if (t.dodged) a += ` ${fa(t.dodged)} توپ را هم جاخالی دادی.`;
		const tip = t.miss
			? 'برای پرتاب، نقطه‌ها را روی پایین برج بینداز؛ نیمه قدرت بهتر از تمام قدرت است.'
			: t.dodged < 3
				? 'حریف که دستش را بالا برد، یک لحظه صبر کن و بعد جاخالی بزن.'
				: t.hitPlace > 1
					? 'قبل از رفتن وسط دایره، بگذار حریف توپش را بیندازد.'
					: t.hitCarry
						? 'وقتی اوضاع شلوغ است با دو سنگ برگرد؛ دست پر کندتر می‌شوی.'
						: 'اول سنگ‌های بزرگ‌تر را بچین؛ ترتیب درست امتیاز بیشتری دارد.';
		return `${a} نکته: ${tip}`;
	};

	/* ---------- scenery (once per resize) ---------- */
	const paintBg = () => {
		const c = bgx;
		bg.width = cv.canvas.width;
		bg.height = cv.canvas.height;
		const f = view.dpr * V.k;
		c.setTransform(f, 0, 0, f, 0, 0);
		const { W, H, gt } = V;
		const grad = (x0, y0, x1, y1, ...st) => {
			const g = c.createLinearGradient(x0, y0, x1, y1);
			st.forEach((q, i) => g.addColorStop(i / (st.length - 1), q));
			return g;
		};
		const box = (x, y, w, hh, col) => { c.fillStyle = col; c.fillRect(x, y, w, hh); };
		let seed = 7;
		const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

		// sky and sun
		box(0, 0, W, gt, grad(0, 0, 0, gt, '#2b2a55', '#7b4668', '#e07a55', '#ffc27a'));
		const sx = W * 0.7, sy = gt * 0.42;
		const sun = c.createRadialGradient(sx, sy, 4, sx, sy, gt * 0.9);
		sun.addColorStop(0, 'rgba(255,236,190,.95)');
		sun.addColorStop(0.13, 'rgba(255,214,140,.75)');
		sun.addColorStop(1, 'rgba(255,170,100,0)');
		box(0, 0, W, gt, sun);
		// far roofs: domes and wind towers
		c.fillStyle = '#6a3d5c';
		for (let x = -20; x < W; ) {
			const w = 40 + rnd() * 50, hh = gt * (0.5 + rnd() * 0.1);
			c.fillRect(x, gt - hh, w + 1, hh);
			if (rnd() < 0.35) { c.beginPath(); c.arc(x + w / 2, gt - hh, w * 0.3, Math.PI, 0); c.fill(); }
			else if (rnd() < 0.5) {
				c.fillRect(x + w * 0.3, gt - hh - 26, 17, 28);
				c.fillStyle = '#4d2c4b';
				for (let i = 0; i < 3; i++) c.fillRect(x + w * 0.3 + 3 + i * 4.6, gt - hh - 22, 2, 13);
				c.fillStyle = '#6a3d5c';
			}
			x += w;
		}
		// the row of houses behind the pitch
		const wall = ['#c98962', '#b87457', '#d29b6c', '#bd7d5d'];
		let x = -30;
		for (let n = 0; x < W; n++) {
			const w = 128 + rnd() * 46, hh = Math.min(gt * 0.62, 118) * (0.86 + rnd() * 0.2), y = gt - hh;
			box(x, y, w + 0.5, hh, grad(0, y, 0, gt, wall[n % 4], '#8a5150'));
			c.fillStyle = 'rgba(70,30,40,.13)';
			for (let j = 0, yy = y + 8; yy < gt; yy += 6, j++) {
				c.fillRect(x, yy, w, 0.8);
				for (let xx = x + (j % 2) * 7; xx < x + w; xx += 14) c.fillRect(xx, yy, 0.8, 6);
			}
			box(x - 2, y - 5, w + 4, 6, '#e6b483');
			box(x - 2, y + 1, w + 4, 2, 'rgba(60,25,40,.35)');
			box(x + w - 1, y, 2, hh, 'rgba(60,25,40,.25)');
			if (n % 2 === 0) {
				// turquoise double door with a tiled arch
				const dw = 38, dh = Math.min(62, hh * 0.68), dx = x + w * 0.58, dy = gt - dh;
				c.fillStyle = '#f0c795';
				c.beginPath(); c.arc(dx + dw / 2, dy, dw / 2 + 6, Math.PI, 0); c.rect(dx - 6, dy, dw + 12, dh); c.fill();
				c.fillStyle = '#1f6f8b';
				c.beginPath(); c.arc(dx + dw / 2, dy, dw / 2, Math.PI, 0); c.fill();
				c.strokeStyle = '#ffd98f'; c.lineWidth = 1.2;
				c.beginPath();
				for (let i = 1; i < 6; i++) { const a = Math.PI * (1 + i / 6); c.moveTo(dx + dw / 2, dy); c.lineTo(dx + dw / 2 + Math.cos(a) * dw * 0.48, dy + Math.sin(a) * dw * 0.48); }
				c.stroke();
				box(dx, dy, dw, dh, '#2a8c93');
				box(dx + dw / 2 - 0.7, dy, 1.4, dh, '#15545f');
				for (const q of [3, dw / 2 + 3]) for (const g of [5, dh / 2 + 2]) { c.strokeStyle = '#1c6a74'; c.lineWidth = 1.4; c.strokeRect(dx + q, dy + g, dw / 2 - 6, dh / 2 - 9); }
				c.fillStyle = '#ffd98f';
				oval(c, dx + dw / 2 - 4, dy + dh * 0.5, 1.7, 1.7); c.arc(dx + dw / 2 + 4, dy + dh * 0.5, 1.7, 0, TAU); c.fill();
				// lit window with coloured glass
				const wx = x + w * 0.17, wy = y + hh * 0.24, ww = 32, wh = Math.min(34, hh * 0.38);
				box(wx - 3, wy - 3, ww + 6, wh + 6, '#7a4344');
				const glass = ['#ffdf8f', '#ff9d6c', '#6fc7c0', '#ffdf8f', '#e76f7a', '#ffdf8f'];
				for (let i = 0; i < 6; i++) box(wx + (i % 3) * (ww / 3) + 0.8, wy + (i > 2 ? wh / 2 : 0) + 0.8, ww / 3 - 1.6, wh / 2 - 1.6, glass[i]);
			} else {
				// swamp cooler on the roof, a shutter and bougainvillea spilling over the wall
				box(x + 16, y - 24, 30, 20, '#d8d2cc');
				for (let i = 0; i < 4; i++) box(x + 19, y - 21 + i * 4, 24, 1.6, '#9d8f92');
				const wx = x + w * 0.2, wy = y + hh * 0.3, wh = Math.min(32, hh * 0.36);
				box(wx - 3, wy - 3, 36, wh + 6, '#7a4344');
				box(wx, wy, 14, wh, '#3d7d78'); box(wx + 16, wy, 14, wh, '#3d7d78');
				for (let i = 0; i < 46; i++) {
					const u = rnd(), q = rnd() * rnd();
					c.fillStyle = i % 3 ? (i % 2 ? '#d6457a' : '#f06c98') : '#4c7a4e';
					const fr = 2.2 + rnd() * 2.6;
					oval(c, x + w * (0.55 + u * 0.42), y - 4 + q * hh * 0.5 * (1 - Math.abs(u - 0.5)), fr, fr); c.fill();
				}
			}
			x += w;
		}
		// festoon lights
		c.strokeStyle = 'rgba(45,20,45,.7)'; c.lineWidth = 1;
		const seg = 120, ly = gt * 0.24;
		for (let a = -30; a < W; a += seg) {
			c.beginPath(); c.moveTo(a, ly); c.quadraticCurveTo(a + seg / 2, ly + 26, a + seg, ly); c.stroke();
			for (let i = 1; i < 6; i++) {
				const u = i / 6, bx = a + seg * u, by = ly + 52 * u * (1 - u) + 3;
				blob(c, 'rgba(255,220,140,.25)', bx, by, 6, 6);
				blob(c, '#ffeab8', bx, by, 2.2, 2.2);
			}
		}
		// ground: paving in perspective, gutter along the wall, evening light
		box(0, gt, W, H - gt, grad(0, gt, 0, H, '#a8705c', '#7f5558', '#553f52'));
		c.strokeStyle = 'rgba(40,18,38,.16)'; c.lineWidth = 1;
		c.beginPath();
		for (let y = gt + 10, d = 11; y < H; y += d, d *= 1.13) { c.moveTo(0, y); c.lineTo(W, y); }
		for (let i = -14; i <= 14; i++) { c.moveTo(W / 2 + i * W * 0.075, gt); c.lineTo(W / 2 + i * W * 0.12, H); }
		c.stroke();
		box(0, gt, W, 5, '#5a3946');
		box(0, gt + 5, W, 3, '#c7906d');
		const lit = c.createRadialGradient(V.cx, V.cy, 10, V.cx, V.cy, Math.max(W, H) * 0.6);
		lit.addColorStop(0, 'rgba(255,196,130,.34)');
		lit.addColorStop(0.45, 'rgba(255,170,120,.1)');
		lit.addColorStop(1, 'rgba(30,18,48,.42)');
		box(0, gt, W, H - gt, lit);
		// chalk: circle, throwing line, a child's hopscotch
		c.strokeStyle = 'rgba(255,244,224,.62)'; c.lineWidth = 2.6; c.setLineDash([14, 2, 7, 3]);
		oval(c, V.cx, V.cy, 48, 40); c.stroke();
		c.beginPath();
		if (V.wide) { c.moveTo(V.tx + 24, V.cy - 40); c.lineTo(V.tx + 14, V.y1 - 12); }
		else { c.moveTo(V.cx - 62, V.ty - 6); c.lineTo(V.cx + 62, V.ty - 6); }
		c.stroke();
		c.setLineDash([]);
	};

	/* ---------- drawing ---------- */
	const rr = (x, y, w, hh, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, hh, r) : ctx.rect(x, y, w, hh); };
	const pen = (col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; };
	const fs = () => { ctx.fill(); ctx.stroke(); };
	const mid = () => { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; };
	const disc = (x, y, r, col) => { blob(ctx, col, x, y, r, r); };
	const shadow = (x, y, r, a = 0.3) => { blob(ctx, `rgba(30,12,36,${a})`, x, y, r, r * 0.42); };

	/** One flat stone, bottom centre at (x, y). */
	const stone = (i, x, y, sc = 1, rot = 0) => {
		const w = widthOf(i) * sc, t = TH * sc;
		ctx.save();
		ctx.translate(x, y - t / 2);
		if (rot) ctx.rotate(rot);
		ctx.fillStyle = STONES[i][1];
		ctx.strokeStyle = 'rgba(48,24,40,.75)';
		ctx.lineWidth = 1.4;
		rr(-w / 2, -t / 2, w, t, t * 0.48); fs();
		ctx.fillStyle = STONES[i][0];
		rr(-w / 2 + 1, -t / 2 + 0.6, w - 2, t * 0.56, t * 0.3); ctx.fill();
		ctx.restore();
	};
	/** The classic striped plastic ball. */
	const plastic = (x, y, r, spin, tint) => {
		disc(x, y, r, '#fff8ec');
		pen(tint, r * 0.34);
		const c = Math.cos(spin) * r * 0.55;
		ctx.beginPath();
		ctx.ellipse(x, y, Math.abs(c) + 0.1, r * 0.86, 0.5, 0, TAU);
		ctx.stroke();
		pen('rgba(48,20,40,.8)', 1.3);
		oval(ctx, x, y, r, r); ctx.stroke();
	};

	const HERO = { shirt: '#22b8b0', dark: '#128781', short: '#27406b', skin: '#f2c096', hair: '#2a1a1f', shoe: '#fff3df', style: 0 };
	const TEAM = [
		{ shirt: '#d8434e', dark: '#a02b3b', short: '#3b2a3f', skin: '#e9b088', hair: '#1f1418', shoe: '#ffd9a0', style: 1 },
		{ shirt: '#c93b57', dark: '#932642', short: '#4a3344', skin: '#d99a70', hair: '#3a2018', shoe: '#ffffff', style: 2 },
		{ shirt: '#e25a48', dark: '#a93a33', short: '#2f2b45', skin: '#f0bd95', hair: '#4a2a1a', shoe: '#ffd9a0', style: 3 },
	];
	const INK = '#331a2b';

	/** A kid, feet at (0,0) of the current transform. o: run, moving, face, back, arm (0–1 wind-up), up, blink */
	const kid = (c, o) => {
		const run = o.moving ? Math.sin(o.run) : 0;
		const bob = o.moving ? Math.abs(Math.cos(o.run)) * 2.6 : Math.sin(clock * 2.4 + (o.seed || 0)) * 0.7;
		const f = o.face;
		ctx.lineCap = 'round'; ctx.lineJoin = 'round';
		// legs
		for (const sd of [-1, 1]) {
			const sw = run * sd * 8, lift = o.moving ? Math.max(0, Math.cos(o.run) * sd) * 6 : 0;
			pen(c.skin, 6);
			line(ctx, sd * 5, -17 - bob, sd * 5 + sw * f, -4 - lift); ctx.stroke();
			ctx.fillStyle = c.shoe; pen(INK, 1.3);
			oval(ctx, sd * 5 + sw * f + 2 * f, -2.6 - lift, 6, 3.6); fs();
		}
		ctx.save();
		ctx.translate(0, -bob);
		if (o.moving) ctx.rotate(0.07 * f);
		// far arm
		const hand = (sd) => {
			let hx = sd * 15, hy = -22;
			if (o.up) { hx = sd * 15; hy = -58; }
			else if (o.arm > 0 && sd === -f) { hx = -f * (10 + o.arm * 7); hy = -30 - o.arm * 30; }
			else if (o.fling && sd === f) { hx = f * 22; hy = -38; }
			else if (o.hold) { hx = sd * 11; hy = -30; }
			else if (o.moving) { hx = sd * 13 - run * sd * 5; hy = -25 + run * sd * 5; }
			pen(c.skin, 5.6);
			line(ctx, sd * 10, -36, hx, hy); ctx.stroke();
			if (o.ball && sd === -f) plastic(hx, hy - 7, BR, clock, c === HERO ? '#22a39c' : '#d8434e');
		};
		hand(o.back ? f : -f);
		// shorts, shirt
		pen(INK, 1.5);
		ctx.fillStyle = c.short; rr(-10.5, -23, 21, 10, 4); fs();
		ctx.fillStyle = c.shirt; rr(-12, -41, 24, 21, 7); fs();
		ctx.fillStyle = c.dark; ctx.fillRect(-11, -26, 22, 3);
		if (c === HERO && !o.hold) {
			ctx.fillStyle = '#eafffb'; ctx.font = `900 11px ${FONT}`; mid();
			ctx.fillText('۷', 0, -32);
		}
		hand(o.back ? -f : f);
		// head
		pen(INK, 1.6);
		ctx.fillStyle = c.skin;
		oval(ctx, -13 * f * 0.9, -51, 3, 3); fs();
		oval(ctx, 0, -53, 14, 14); fs();
		ctx.fillStyle = c.hair;
		ctx.beginPath();
		if (o.back) ctx.arc(0, -54, 14.4, 0, TAU);
		else if (c.style === 1) { ctx.arc(0, -54, 14.6, Math.PI, 0); ctx.closePath(); } // cap
		else if (c.style === 2) for (let i = 0; i < 7; i++) { const a = Math.PI * (1 + i / 6); ctx.moveTo(Math.cos(a) * 12 + 5.6, -57 + Math.sin(a) * 9); ctx.arc(Math.cos(a) * 12, -57 + Math.sin(a) * 9, 5.6, 0, TAU); } // curls
		else if (c.style === 3) { ctx.arc(0, -54, 14.4, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(0, -63, -14 * 1, -55); } // short
		else { ctx.arc(0, -54, 14.6, Math.PI * 0.95, Math.PI * 2.03); ctx.lineTo(9 * f, -58); ctx.lineTo(5 * f, -54); ctx.lineTo(0, -59); ctx.lineTo(-6 * f, -53); ctx.closePath(); } // fringe
		ctx.fill();
		if (c.style === 1) {
			ctx.fillStyle = '#f4d9a8';
			ctx.beginPath(); ctx.arc(0, -56, 14.8, Math.PI, 0); ctx.closePath(); fs();
			if (!o.back) { rr(f > 0 ? 1 : -20, -58, 19, 4.6, 2.3); fs(); }
		}
		if (!o.back) {
			ctx.fillStyle = INK;
			if (o.hurt) {
				ctx.lineWidth = 1.8; ctx.beginPath();
				for (const ex of [-5, 5]) { ctx.moveTo(ex - 2, -53); ctx.lineTo(ex + 2, -49); ctx.moveTo(ex + 2, -53); ctx.lineTo(ex - 2, -49); }
				ctx.stroke();
			} else {
				oval(ctx, -4 + 3 * f, -51, 1.9, 2.7); ctx.ellipse(5 + 3 * f * 0.9, -51, 1.9, 2.7, 0, 0, TAU); ctx.fill();
				ctx.fillStyle = 'rgba(224,96,90,.35)';
				oval(ctx, -8 + 3 * f, -46, 2.6, 2.6); ctx.arc(8 + 2 * f, -46, 2.6, 0, TAU); ctx.fill();
			}
			ctx.lineWidth = 1.6; ctx.beginPath();
			if (o.up || o.arm > 0.3 || o.hurt) { ctx.fillStyle = '#7a2436'; ctx.ellipse(2 * f, -44.5, 3, o.up ? 3 : 2, 0, 0, TAU); ctx.fill(); }
			else ctx.arc(2 * f, -47, 3.4, 0.25, Math.PI - 0.25);
			ctx.stroke();
		}
		ctx.restore();
	};

	const lidArt = (x, y, r) => {
		ctx.fillStyle = '#c9d6e4'; pen(INK, 1.5);
		oval(ctx, x, y, r, r); fs();
		ctx.strokeStyle = '#8fa3b8'; oval(ctx, x, y, r * 0.68, r * 0.68); ctx.stroke();
		disc(x, y, r * 0.24, '#384a63');
	};

	const drawHero = () => {
		const p = s.p;
		const dirt = depth(p.y);
		const aiming = s.ph === 'aim' || s.ph === 'fly';
		shadow(p.x, p.y, 17 * dirt);
		if (s.ph === 'run' && p.inv > 0 && p.dash <= 0 && Math.floor(p.inv * 10) % 2) ctx.globalAlpha = 0.45;
		ctx.save();
		ctx.translate(p.x, p.y);
		ctx.scale(dirt, dirt);
		if (p.dash > 0 && !calm) {
			ctx.fillStyle = 'rgba(160,240,235,.28)';
			for (let i = 1; i < 4; i++) { oval(ctx, -p.dx * i * 13, -28 - p.dy * i * 13, 13 - i * 2, 24 - i * 4); ctx.fill(); }
		}
		if (p.dash > 0) {
			// a tumble: spin around the waist
			ctx.translate(0, -24);
			ctx.rotate((1 - p.dash / DASH_T) * TAU * (p.face || 1));
			ctx.scale(0.88, 0.88);
			ctx.translate(0, 28);
		} else {
			pen('rgba(150,245,235,.55)', 2);
			oval(ctx, 0, 0, 20, 9); ctx.stroke();
		}
		hero.run = p.run;
		hero.moving = s.ph === 'run' && Math.hypot(p.vx, p.vy) > 24 && s.hold <= 0;
		hero.face = p.face; hero.back = p.back;
		hero.arm = s.ph === 'aim' ? 0.35 + aimNow().pw * 0.65 : 0;
		hero.ball = s.ph === 'aim';
		hero.fling = aiming && p.act > 0;
		hero.up = s.ph === 'win';
		hero.hold = s.carry.length > 0;
		hero.hurt = s.ph === 'over' || (s.ph === 'run' && p.inv > 1.1);
		kid(HERO, hero);
		if (p.dash <= 0) s.carry.forEach((i, n) => stone(i, 0, -18 - n * 6.4, 0.68));
		if (p.lid && p.dash <= 0) lidArt(p.face * 15, -28, 12);
		ctx.restore();
		ctx.globalAlpha = 1;
	};
	const hero = { seed: 0 };
	const riv = { seed: 0 };

	const drawRival = (r) => {
		const d = depth(r.y);
		shadow(r.x, r.y, 16 * d);
		ctx.save();
		ctx.translate(r.x, r.y);
		ctx.scale(d, d);
		const w = r.st === 'wind' ? 1 - r.t / r.w : 0;
		riv.seed = r.cheer * 3; riv.run = r.run; riv.moving = r.moving && s.ph === 'run'; riv.face = r.face;
		riv.arm = r.st === 'wind' ? Math.min(1, w * 2.2) : 0;
		riv.ball = r.st === 'wind';
		riv.fling = r.st === 'throw';
		riv.up = s.ph === 'over';
		kid(TEAM[r.i % 3], riv);
		if (r.st === 'wind') {
			// a clear warning: a ring that closes as the throw comes
			pen('rgba(40,12,30,.5)', 5);
			oval(ctx, 0, -84, 8, 8); ctx.stroke();
			pen('#ffd166', 3.4);
			ctx.beginPath(); ctx.arc(0, -84, 8, -Math.PI / 2, -Math.PI / 2 + w * TAU); ctx.stroke();
		}
		ctx.restore();
	};

	const drawTower = () => {
		shadow(V.cx, V.cy, 32, 0.32);
		const n = s.tower.length;
		for (let j = 0; j < n; j++) {
			const o = s.stones[s.tower[j]];
			const sway = s.ph === 'run' && n > 4 ? Math.sin(clock * 3 + j * 0.4) * (j / 7) * 0.8 : 0;
			stone(o.i, V.cx + o.j + sway, V.cy + 2 - j * TH - o.pop * 10, 1 + o.pop * 0.12);
		}
	};

	const drawGroundStone = (o, next) => {
		shadow(o.x, o.y, widthOf(o.i) * 0.55, o.z > 0 ? 0.18 : 0.32);
		if (o.st === 'ground' && s.ph === 'run') {
			const near = o.i === next;
			ctx.strokeStyle = near ? '#ffd166' : 'rgba(255,240,214,.4)';
			ctx.lineWidth = near ? 2.6 : 1.4;
			const g = near ? 4 + Math.sin(clock * 5) * 2 : 2;
			oval(ctx, o.x, o.y - 2, widthOf(o.i) / 2 + 5 + g, 12 + g * 0.6); ctx.stroke();
		}
		stone(o.i, o.x, o.y - o.z, depth(o.y), o.rot);
	};

	const drawBall = (b, tint, k = 1) => {
		shadow(b.x, b.y, BR * (1.1 - Math.min(0.5, b.z / 160)), 0.34 * k);
		ctx.globalAlpha = k;
		if (b.live) {
			// motion streak: shows which balls still count
			pen('rgba(255,150,120,.5)', BR * 1.3); ctx.lineCap = 'round';
			line(ctx, b.x, b.y - b.z, b.x - b.vx * 0.07, b.y - b.z - (b.vy - b.vz) * 0.07); ctx.stroke();
		}
		plastic(b.x, b.y - b.z, BR + (b.live ? 1 : 0), b.spin, tint);
		ctx.globalAlpha = 1;
	};

	const sim = {};
	const demo = { rel: 0, pw: 0 };
	const drawAim = () => {
		let a = aimNow();
		if (!aim.on && !aim.kb) {
			// nobody is aiming yet: the first rounds show the gesture with a ghost finger
			if (s.round > 2 || s.hold > 0) return;
			const q = calm ? 0.8 : (s.t % 2.4) / 2.4;
			const e = clamp(q * 1.8, 0, 1);
			demo.pw = 0.45 * e;
			a = demo;
			const dx = V.tx - V.cx, dy = V.ty - V.cy, d = Math.hypot(dx, dy), len = px(16 + 150 * demo.pw);
			const gx = V.wide ? V.tx + 70 : V.tx + 66, gy = V.wide ? V.ty + 34 : V.ty - 78;
			ctx.globalAlpha = q > 0.85 ? (1 - q) / 0.15 : 1;
			pen('rgba(255,243,220,.6)', px(3)); ctx.lineCap = 'round';
			line(ctx, gx, gy, gx + (dx / d) * len, gy + (dy / d) * len); ctx.stroke();
			disc(gx + (dx / d) * len, gy + (dy / d) * len, px(13), 'rgba(255,243,220,.85)');
			ctx.globalAlpha = 1;
		}
		const T = tune(s.round);
		launchVec(sim, a.rel, a.pw);
		const D = Math.hypot(V.cx - V.tx, V.cy - V.ty), v = Math.hypot(sim.vx, sim.vy);
		const end = (D / v) * T.preview;
		for (let t = 0.05, i = 0; t < end; t += 0.045, i++) {
			const z = HAND + sim.vz * t - 0.5 * G * t * t;
			if (z < 0) break;
			ctx.globalAlpha = 0.95 - 0.5 * (t / end);
			disc(sim.x + sim.vx * t, sim.y + sim.vy * t - z, 3.4 - i * 0.07, '#fff6df');
			ctx.globalAlpha = 0.22;
			disc(sim.x + sim.vx * t, sim.y + sim.vy * t, 2.2, '#2a1026');
		}
		ctx.globalAlpha = 1;
		// power bar beside the thrower; the bright part is the sweet spot
		const bw = 8, bh = 62, bx = clamp(V.tx - 44, 8, V.W), by = V.ty - 66;
		ctx.fillStyle = 'rgba(20,16,40,.72)'; rr(bx - 3, by - 3, bw + 6, bh + 6, 7); ctx.fill();
		ctx.fillStyle = 'rgba(255,209,102,.4)'; ctx.fillRect(bx, by + bh * (1 - 0.56), bw, bh * 0.22);
		ctx.fillStyle = a.pw > 0.85 ? '#ff8a73' : a.pw > 0.33 && a.pw < 0.57 ? '#ffd166' : '#8fd8d2';
		ctx.fillRect(bx, by + bh * (1 - a.pw), bw, bh * a.pw);
	};

	const pill = (text, y, size = 14) => {
		ctx.font = `700 ${px(size)}px ${FONT}`;
		let w = ctx.measureText(text).width;
		const max = V.W - px(44);
		if (w > max) { ctx.font = `700 ${(px(size) * max) / w}px ${FONT}`; w = max; }
		ctx.fillStyle = 'rgba(18,20,46,.78)';
		rr(V.W / 2 - w / 2 - px(14), y - px(16), w + px(28), px(32), px(16)); ctx.fill();
		ctx.fillStyle = '#fff3dc'; mid();
		ctx.fillText(text, V.W / 2, y + px(1));
	};
	const big = (text, y, size, col) => {
		ctx.font = `900 ${px(size)}px ${FONT}`;
		mid(); ctx.lineJoin = 'round';
		pen('rgba(28,18,48,.85)', px(size * 0.2));
		ctx.strokeText(text, V.W / 2, y);
		ctx.fillStyle = col;
		ctx.fillText(text, V.W / 2, y);
	};

	const drawCat = () => {
		// the neighbourhood cat supervises from the gutter
		const x = V.W * 0.13, y = V.gt + 7, t = calm ? 0 : clock;
		ctx.save();
		ctx.translate(x, y);
		pen('#2f2433', 3.4); ctx.lineCap = 'round';
		ctx.beginPath(); ctx.moveTo(-7, -3); ctx.quadraticCurveTo(-17, -4, -16 + Math.sin(t * 1.7) * 3, -14); ctx.stroke();
		blob(ctx, '#2f2433', 0, -7, 7.5, 8);
		disc(3, -17, 5.6, '#2f2433');
		line(ctx, -2, -19, -1, -26, 3, -21, 7, -26, 8.4, -18); ctx.fill();
		if (Math.sin(t * 0.9) < 0.96) { disc(1, -17, 1.1, '#ffd166'); disc(5.4, -17, 1.1, '#ffd166'); }
		ctx.restore();
	};

	const order = [];
	const byY = (a, b) => a.y - b.y;
	const tw = { y: 0, tower: true };
	const draw = () => {
		if (!s) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(bg, 0, 0);
		const f = view.dpr * V.k;
		ctx.setTransform(f, 0, 0, f, 0, 0);
		ctx.direction = 'rtl';
		ctx.save();
		shake.apply(ctx);
		drawCat();
		let next = 0;
		while (s.tower.includes(next)) next++;
		if (s.ph === 'run' && s.carry.length) {
			// where to take them
			pen('#a7f3d0', 3);
			ctx.globalAlpha = 0.55 + Math.sin(clock * 6) * 0.3;
			oval(ctx, V.cx, V.cy, 48, 40); ctx.stroke();
			ctx.globalAlpha = 1;
		}
		order.length = 0;
		tw.y = V.cy;
		order.push(tw, s.p);
		for (const o of s.stones) if (o.st === 'air' || o.st === 'ground') order.push(o);
		for (const r of s.riv) order.push(r);
		for (const b of s.balls) order.push(b);
		if (s.ball) order.push(s.ball);
		if (s.lid) order.push(s.lid);
		order.sort(byY);
		for (const o of order) {
			if (o === tw) drawTower();
			else if (o === s.p) drawHero();
			else if (o === s.lid) {
				if (o.t > 2 || Math.floor(o.t * 6) % 2) { shadow(o.x, o.y, 13); lidArt(o.x, o.y - 14 + Math.sin(clock * 4) * 2, 12); }
			} else if (o === s.ball) drawBall(o, '#22a39c');
			else if (o.dur) drawGroundStone(o, next);
			else if (o.cheer !== undefined) drawRival(o);
			else drawBall(o, o.back ? '#7c3aed' : '#d8434e', clamp(o.life, 0, 1));
		}
		if (s.ph === 'aim' && ready !== 'idle') drawAim();
		fx.draw(ctx);
		texts.draw(ctx);
		ctx.restore();

		if (ready === 'idle') return;
		if (s.ph === 'run') {
			// progress, under the circle
			ctx.font = `900 ${px(15)}px ${FONT}`;
			mid();
			ctx.fillStyle = 'rgba(255,243,220,.85)';
			ctx.fillText(`${fa(s.tower.length)} \u00a0از \u00a0${fa(7)}`, V.cx, V.cy + 54);
		}
		// floating joystick
		if (s.ph === 'run' && stick.id !== null && !stick.mouse) {
			const r = px(44);
			ctx.fillStyle = 'rgba(18,20,46,.28)'; pen('rgba(255,243,220,.5)', px(2));
			oval(ctx, stick.sx, stick.sy, r, r); fs();
			const dx = stick.x - stick.sx, dy = stick.y - stick.sy, d = Math.hypot(dx, dy) || 1, m = Math.min(d, r) / d;
			disc(stick.sx + dx * m, stick.sy + dy * m, px(19), 'rgba(255,243,220,.75)');
		}
		const top = px(28), hintY = V.wide ? V.H - px(26) : V.gt + px(24);
		if (s.ph === 'aim') {
			if (s.round < 3 && s.msgT <= 0) pill(api.touch ? 'انگشتت را بکش و رها کن' : 'با موس بکش و رها کن، یا جهت‌نما و Space', hintY);
		} else if (s.ph === 'run' && s.round < 3 && s.msgT <= 0) {
			const t = s.runT;
			const msg = t < 7 ? (api.touch ? 'انگشتت را روی زمین بکش تا بدوی' : 'با جهت‌نماها یا WASD بدو') : t < 14 ? (api.touch ? 'توپ که آمد، دکمه جاخالی را بزن' : 'توپ که آمد، Space بزن: جاخالی') : t < 20 ? 'سنگِ حلقه‌طلایی امتیاز بیشتری دارد' : '';
			if (msg) pill(msg, top);
		}
		if (s.ph === 'aim' || s.ph === 'fly') {
			// throws left
			for (let i = 0; i < 3; i++) {
				ctx.globalAlpha = i < s.throws ? 1 : 0.28;
				plastic(V.W / 2 + (1 - i) * px(26), top, px(9), 0.6, '#22a39c');
			}
			ctx.globalAlpha = 1;
		}
		if (s.hold > 0) big('آماده', V.gt + (V.H - V.gt) * 0.2, 30, '#fff3dc');
		else if (s.msgT > 0) {
			const q = clamp((s.msgD - s.msgT) * 6, 0, 1), y = V.wide ? V.H - px(62) : lerp(V.gt, V.cy, 0.34);
			const hot = s.ph === 'win';
			ctx.globalAlpha = Math.min(1, s.msgT * 4);
			big(s.msg, y, (hot ? 46 : 32) * (calm ? 1 : 1.25 - 0.25 * q), hot ? '#ffd166' : '#fff3dc');
			if (s.msg2) big(s.msg2, y + px(hot ? 42 : 32), 16, '#fff3dc');
			ctx.globalAlpha = 1;
		}
	};

	/* ---------- input ---------- */
	const at = (e) => {
		const w = cv.toWorld(e.clientX, e.clientY);
		const m = view.scale / V.k;
		return { x: w.x * m, y: w.y * m };
	};
	const setAim = (q) => {
		let dx = q.x - aim.sx, dy = q.y - aim.sy;
		const bx = V.cx - V.tx, by = V.cy - V.ty;
		if (dx * bx + dy * by < 0) { dx = -dx; dy = -dy; } // pulling back = sling
		const d = Math.hypot(dx, dy);
		let a = Math.atan2(dy, dx) - Math.atan2(by, bx);
		a = Math.atan2(Math.sin(a), Math.cos(a));
		aim.rel = clamp(a, -0.75, 0.75);
		aim.pw = clamp((d - px(16)) / px(150), 0, 1);
		aim.ok = d > px(22);
	};
	L.on(cv.canvas, 'pointerdown', (e) => {
		if (!api.running || !s || (e.pointerType === 'mouse' && e.button)) return;
		e.preventDefault();
		stage.focus && stage.focus({ preventScroll: true });
		const q = at(e);
		try { cv.canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointer */ }
		if (s.ph === 'aim') {
			if (aim.on) return;
			Object.assign(aim, { on: true, id: e.pointerId, sx: q.x, sy: q.y, rel: 0, pw: 0, ok: false, kb: false });
		} else if (stick.id === null) Object.assign(stick, { id: e.pointerId, mouse: e.pointerType === 'mouse', sx: q.x, sy: q.y, x: q.x, y: q.y });
	});
	L.on(cv.canvas, 'pointermove', (e) => {
		if (!s) return;
		if (aim.on && e.pointerId === aim.id) setAim(at(e));
		else if (e.pointerId === stick.id) {
			const q = at(e);
			stick.x = q.x; stick.y = q.y;
			// the base follows a finger that wanders far, so turning back is instant
			const dx = q.x - stick.sx, dy = q.y - stick.sy, d = Math.hypot(dx, dy), max = px(52);
			if (!stick.mouse && d > max) { stick.sx += dx * (1 - max / d); stick.sy += dy * (1 - max / d); }
		}
	});
	const lift = (e) => {
		if (aim.on && e.pointerId === aim.id) {
			const go = e.type === 'pointerup' && aim.ok && s && s.ph === 'aim' && s.hold <= 0 && api.running;
			if (go) throwBall();
			aim.on = false;
		}
		if (e.pointerId === stick.id) stick.id = null;
	};
	L.on(cv.canvas, 'pointerup', lift);
	L.on(cv.canvas, 'pointercancel', lift);
	L.on(btn, 'pointerdown', (e) => {
		e.preventDefault();
		if (api.running) dodge();
	});
	// Screen readers and switch controls send a click without a pointer.
	L.on(btn, 'click', (e) => !e.detail && api.running && dodge());
	const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
	L.on(window, 'keydown', (e) => {
		if (!api.running || !s || e.ctrlKey || e.metaKey || e.altKey) return;
		const m = MAP[e.code] || MAP[e.key];
		if (m) { keys[m] = 1; e.preventDefault(); }
		if (e.code === 'Space' || e.key === ' ') {
			e.preventDefault();
			if (e.repeat) return;
			if (s.ph === 'aim' && s.hold <= 0 && s.t > 0.15) { aim.on = false; throwBall(); }
			else dodge();
		}
	});
	L.on(window, 'keyup', (e) => {
		const m = MAP[e.code] || MAP[e.key];
		if (m) keys[m] = 0;
	});
	const letGo = () => {
		keys.l = keys.r = keys.u = keys.d = 0;
		stick.id = null;
		aim.on = false;
	};

	let acc = 0;
	loop = createLoop((dt) => {
		acc += dt;
		while (acc >= STEP) { update(STEP); acc -= STEP; }
		draw();
	});

	// Attract frame behind the start screen
	ready = 'idle';
	layout();
	s = newRun();
	startRoundQuiet();
	function startRoundQuiet() {
		const hud = api.hud;
		api.hud = () => {};
		startRound();
		api.hud = hud;
		s.msgT = 0;
	}
	draw();
	loadFont().then(() => !loop.running && s && draw());

	const inst = {
		/** test hooks (read-only use in QC) */
		get _s() { return s; },
		_V: V,
		_step: update,
		_dodge: dodge,
		_keys: keys,
		_aim: aim,
		_throw: throwBall,
		start() {
			letGo();
			fx.clear();
			texts.list.length = 0;
			acc = 0;
			ready = true;
			s = newRun();
			btn.classList.remove('is-cd');
			api.setScore(0);
			startRound();
			loop.start();
		},
		pause() {
			letGo();
			loop.stop();
			draw();
		},
		resume() {
			if (s && s.ph === 'run') s.hold = 0.7;
			loop.start();
		},
		serialize() {
			if (!s || s.ph === 'over') return null;
			return { v: 1, s, L: { ...V } };
		},
		restore(d) {
			if (!d || d.v !== 1 || !d.s || !d.s.stones) throw new Error('bad snapshot');
			s = JSON.parse(JSON.stringify(d.s));
			ready = true;
			Object.assign(V, d.L); // layout() maps the saved positions onto this screen
			layout();
			api.setScore(s.score);
			syncHud();
			draw();
		},
		destroy() {
			loop.stop();
			L.off();
			btn.remove();
			cv.destroy();
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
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
