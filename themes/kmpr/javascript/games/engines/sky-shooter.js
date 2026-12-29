/**
 * «تیرانداز آسمان» — an original dusk shooting gallery.
 * Paper-origami birds, kites and little drones rise from behind the hills and cross a
 * parallax evening sky. Waves of two targets, three shots per wave, a hit quota per
 * round, a rare golden kite. All art is drawn in code; all sound is synthesized.
 *
 * The world is VH units high. Text and HUD are sized in CSS pixels through `u`
 * (world units per CSS pixel), so they stay readable on a 390px-high landscape phone.
 */
import { CATALOG } from '../catalog.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { clamp, lerp, rand, pick, listeners, fa, FONT, loadFont } from '../lib/util.js';

export const achievements = CATALOG['sky-shooter'].achievements;

const VH = 540;
const TAU = Math.PI * 2;
const WAVES = 5;
const PER_WAVE = 2;
const TOTAL = WAVES * PER_WAVE;
const SHOTS = 3;
const ACCENT = '#fbbf24';
const TYPES = {
	bird: { pts: 100, r: 30, cols: ['#ffffff', '#dfe6f5', '#f6a5a0'] },
	kite: { pts: 160, r: 30, cols: ['#4cc9d8', '#2a93ab', '#fbbf24'] },
	drone: { pts: 220, r: 28, cols: ['#e6ecf8', '#94a6c6', '#ff6b6b'] },
	golden: { pts: 600, r: 30, cols: ['#fde68a', '#f5b81f', '#fff7d6'] },
};
// One evening: the light changes from round to round (sky top → horizon, sun or moon, hills far → near).
const SKIES = [
	{ sky: ['#111a3d', '#3a2f63', '#a14d6a', '#f08a4b', '#fdc877'], orb: '#ffe9b8', glow: '253,190,110', oy: 0.66, far: '#6a3f63', snow: '#ffd9b0', hills: ['#3f2b54', '#271d42', '#130f28'], stars: 0.35 },
	{ sky: ['#0b1330', '#232a5c', '#5b3d78', '#b8597c', '#f0a07c'], orb: '#ffd2a6', glow: '240,130,120', oy: 0.74, far: '#4b3566', snow: '#eab7b8', hills: ['#2e2650', '#1d1a3c', '#0f0e25'], stars: 0.7 },
	{ sky: ['#060b1f', '#0f1a3f', '#1d2f63', '#33508a', '#6f8fc0'], orb: '#f2f5ff', glow: '170,195,255', oy: 0.24, far: '#2b3f6e', snow: '#cfdcf5', hills: ['#1c2b52', '#131f3f', '#0a1228'], stars: 1 },
	{ sky: ['#10204a', '#2c4a80', '#6f7fae', '#e3a3a0', '#ffd9a0'], orb: '#fff3cf', glow: '255,214,150', oy: 0.68, far: '#56628f', snow: '#ffe6cf', hills: ['#36426f', '#232e55', '#111933'], stars: 0.25 },
];
const SFX_SHOT = [['noise', 0, 0, 0.09, 0.09], ['square', 520, 90, 0.08, 0.04]];
const SFX_ESCAPE = [['sine', 500, 260, 0.25, 0.05]];
/** A run of hits is said aloud: [from how many, what is said, bonus]; past the list every fifth one counts. */
const COMBOS = [[3, 'سه‌تا پشت هم!', 0], [5, 'کمبوی ۵! دستت گرم شد', 50], [8, 'کمبوی ۸! چشم عقاب', 80], [10, 'کمبوی ۱۰! تک‌تیرانداز', 150], [15, 'کمبوی ۱۵! آتش‌بازی', 200], [20, 'کمبوی ۲۰! افسانه‌ای', 250]];
const comboAt = (n) => COMBOS.find((c) => c[0] === n) || (n > 20 && n % 5 === 0 ? [n, `کمبوی ${fa(n)}! شکست‌ناپذیر`, 250] : null);
const SFX_COMBO = [['triangle', 660, 660, 0.09, 0.06], ['triangle', 880, 880, 0.09, 0.06, 0.08], ['triangle', 1320, 1320, 0.18, 0.07, 0.16]];
/**
 * The crosshair of the mouse is a real cursor: the system moves it, so it is never a frame behind the hand
 * (drawn on the canvas it trails the mouse). k = its size, lock = over a target, shots = the lights under it.
 */
const EYES = new Map();
const eyeCursor = (k, lock, shots) => {
	const key = `${k}|${lock}|${shots}`;
	if (EYES.has(key)) return EYES.get(key);
	const c = Math.ceil(40 * k);
	const R = (lock ? 15 : 18) * k;
	const f = (v) => +v.toFixed(1);
	let d = `M${f(c + R)} ${c}A${f(R)} ${f(R)} 0 1 1 ${f(c - R)} ${c}A${f(R)} ${f(R)} 0 1 1 ${f(c + R)} ${c}`;
	for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) d += `M${f(c + x * R * 0.55)} ${f(c + y * R * 0.55)}L${f(c + x * R * 1.45)} ${f(c + y * R * 1.45)}`;
	let dots = '';
	for (let i = 0; i < SHOTS; i++) dots += `<circle cx="${f(c + (i - 1) * 9 * k)}" cy="${f(c + 36 * k)}" r="${f(2.8 * k)}" fill="${i < shots ? ACCENT : '#fff'}" fill-opacity="${i < shots ? 1 : 0.3}"/>`;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${c * 2}" height="${c * 2}"><path d="${d}" fill="none" stroke="#080d20" stroke-opacity=".5" stroke-width="${f(4.5 * k)}"/><path d="${d}" fill="none" stroke="${lock ? ACCENT : '#fff'}" stroke-width="${f(2 * k)}"/><circle cx="${c}" cy="${c}" r="${f(2.4 * k)}" fill="${lock ? ACCENT : '#ff6b6b'}"/>${dots}</svg>`;
	const out = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${c} ${c}, crosshair`;
	EYES.set(key, out);
	return out;
};
const sfxPop = (n) => {
	const k = 1 + Math.min(n, 10) * 0.06; // the pop climbs with the streak
	return [['triangle', 820 * k, 1300 * k, 0.09, 0.07], ['noise', 0, 0, 0.06, 0.03, 0.02]];
};

const quotaFor = (round) => Math.min(9, 5 + Math.floor(round / 2));
const waveTime = (round) => Math.max(3.2, 7 - (round - 1) * 0.45);
/** Signed number that keeps its sign on the left inside right-to-left text. */
const signed = (n) => `\u2066${n < 0 ? '−' : '+'}${fa(Math.abs(n))}\u2069`;

let current = null;

export function mount(stage, api) {
	api.setRatio('16/9', '4/5');
	const L = listeners();
	const calm = api.reducedMotion;
	const fx = new Particles(200);
	const shake = new Shake(!calm);
	const texts = new FloatTexts();
	const shards = [];
	const aim = { x: 480, y: 220, by: api.touch ? 'touch' : 'mouse', show: 0 };
	let s = null;
	let loop = null;
	let ready = false; // onResize fires synchronously inside createCanvas — wait until mount finished

	const cv = createCanvas(stage, { vh: VH, onResize: () => ready && relayout() });
	cv.canvas.setAttribute('aria-label', 'صحنه بازی تیرانداز آسمان');
	let shown = null; // the cursor the canvas has now
	const { ctx, view } = cv;

	/* ---------- scenery (rebuilt only on resize / new round) ---------- */
	let u = 1; // world units per CSS pixel
	let ts = 1; // target scale: small landscape phones get slightly larger targets
	let ground = 46; // HUD strip height
	let clouds = [];
	let paths = null;
	let bg = null;
	let oldBg = null;
	let fade = 0;
	let par = 0; // parallax, -0.5..0.5

	const skyOf = (round) => SKIES[(round - 1) % SKIES.length];
	const wave2 = (x, off, amp, freq) => Math.sin(x * freq + off) * amp + Math.sin(x * freq * 2.3 + off * 1.7) * amp * 0.4;
	const nearY = (x) => VH - ground - 26 - wave2(x, 0.8, 13, 0.018);
	const midY = (x) => VH - ground - 74 - wave2(x, 2.1, 20, 0.011);

	const hillPath = (fn) => {
		const p = new Path2D();
		p.moveTo(-40, VH + 40);
		for (let x = -40; x <= view.vw + 40; x += 10) p.lineTo(x, fn(x));
		p.lineTo(view.vw + 40, VH + 40);
		p.closePath();
		return p;
	};

	const buildBg = (pal) => {
		const c = document.createElement('canvas');
		const k = view.scale * Math.min(view.dpr, 1.5);
		c.width = Math.max(1, Math.round(view.vw * k));
		c.height = Math.round(VH * k);
		const g = c.getContext('2d', { alpha: false });
		g.scale(k, k);
		const W = view.vw;
		const horizon = VH - ground - 90;
		const sky = g.createLinearGradient(0, 0, 0, horizon);
		pal.sky.forEach((col, i) => sky.addColorStop([0, 0.32, 0.62, 0.86, 1][i], col));
		g.fillStyle = sky;
		g.fillRect(0, 0, W, VH);
		// stars: fixed pseudo-random field, thinner towards the horizon
		g.fillStyle = '#e8eeff';
		for (let i = 0; i < 90; i++) {
			const sx = (i * 137.5) % W;
			const sy = ((i * 71.3) % 260) + 8;
			g.globalAlpha = pal.stars * (1 - sy / 290) * (0.35 + ((i * 29) % 10) / 16);
			const r = i % 9 ? 0.9 : 1.6;
			g.fillRect(sx, sy, r, r);
		}
		g.globalAlpha = 1;
		// sun / moon
		const ox = W * 0.68;
		const oy = VH * pal.oy;
		const glow = g.createRadialGradient(ox, oy, 8, ox, oy, 190);
		glow.addColorStop(0, `rgba(${pal.glow},0.6)`);
		glow.addColorStop(0.3, `rgba(${pal.glow},0.22)`);
		glow.addColorStop(1, `rgba(${pal.glow},0)`);
		g.fillStyle = glow;
		g.fillRect(0, 0, W, VH);
		g.fillStyle = pal.orb;
		g.beginPath();
		g.arc(ox, oy, 30, 0, TAU);
		g.fill();
		// Damavand on the horizon
		const mx = W * 0.3;
		const top = horizon - 118;
		const cone = new Path2D();
		cone.moveTo(mx - 300, horizon + 60);
		cone.quadraticCurveTo(mx - 90, horizon - 10, mx - 15, top + 3);
		cone.quadraticCurveTo(mx, top - 5, mx + 15, top + 2);
		cone.quadraticCurveTo(mx + 96, horizon - 14, mx + 310, horizon + 60);
		cone.closePath();
		g.fillStyle = pal.far;
		g.fill(cone);
		g.save();
		g.clip(cone);
		g.fillStyle = pal.snow;
		g.globalAlpha = 0.85;
		g.beginPath();
		g.moveTo(mx - 70, top - 12);
		[[-46, 44], [-32, 30], [-22, 58], [-9, 36], [3, 66], [15, 34], [27, 54], [38, 28], [58, 46]].forEach(([dx, dy]) => g.lineTo(mx + dx, top + dy));
		g.lineTo(mx + 70, top - 12);
		g.closePath();
		g.fill();
		// shaded side, away from the light
		g.globalAlpha = 0.16;
		g.fillStyle = '#0a1024';
		g.beginPath();
		g.moveTo(mx - 4, top - 8);
		g.lineTo(mx - 22, top + 70);
		g.lineTo(mx - 50, horizon + 60);
		g.lineTo(mx - 320, horizon + 60);
		g.closePath();
		g.fill();
		g.restore();
		// far ridge
		g.fillStyle = pal.hills[0];
		g.fill(hillPath((x) => horizon + 14 - wave2(x, 4, 15, 0.009)));
		return c;
	};

	const buildPaths = () => {
		const mid = hillPath(midY);
		// a few cypress trees on the middle hill
		for (const f of [0.07, 0.11, 0.55, 0.88, 0.915, 0.95]) {
			const x = f * view.vw;
			const y = midY(x) + 6;
			const h = 34 + ((f * 1000) % 7) * 3;
			mid.moveTo(x, y - h);
			mid.quadraticCurveTo(x + 9, y - h * 0.35, x + 3, y);
			mid.lineTo(x - 3, y);
			mid.quadraticCurveTo(x - 9, y - h * 0.35, x, y - h);
		}
		const near = hillPath(nearY);
		for (let x = -36, i = 0; x < view.vw + 36; x += 7, i++) {
			const y = nearY(x) + 3;
			const h = 7 + ((i * 37) % 11);
			near.moveTo(x - 2, y);
			near.lineTo(x + ((i * 13) % 7) - 3, y - h);
			near.lineTo(x + 2, y);
		}
		paths = { mid, near };
	};

	const relayout = () => {
		u = 1 / view.scale;
		if (view.w > 700 && view.h > 560) u *= 1.2; // roomy screens: slightly larger HUD
		ts = clamp(0.8 / view.scale, 1, 1.3);
		ground = Math.max(46, 42 * u);
		buildPaths();
		oldBg = null;
		bg = buildBg(skyOf(s ? s.round : 1));
		if (!clouds.length) clouds = Array.from({ length: 5 }, (_, i) => ({ f: rand(0, 1), y: 50 + i * 38, w: rand(110, 200), sp: rand(4, 10) }));
		aim.x = clamp(aim.x, 0, view.vw);
		if (s) for (const t of s.targets) t.x = clamp(t.x, 0, view.vw);
		draw();
	};

	/* ---------- run state ---------- */
	const newRun = () => ({
		t: 0,
		score: 0,
		round: 1,
		wave: 0,
		hits: 0,
		fired: 0,
		landed: 0, // shots that hit something
		escaped: 0,
		streak: 0,
		bestStreak: 0,
		doubles: 0,
		roundHits: 0,
		roundMiss: 0,
		shots: SHOTS,
		waveT: 0,
		targets: [],
		phase: 'intro', // intro | wave | between | over
		phaseT: 2.4,
		phaseLen: 2.4,
		praise: '',
		cross: false,
		goldenUsed: false,
		slow: 0,
		hold: 0,
		tracer: null,
		reported: false,
	});

	// Autosave: the state at the start of the current wave (an interrupted wave is replayed).
	const SAVE_KEYS = ['score', 'round', 'wave', 'hits', 'fired', 'landed', 'escaped', 'streak', 'bestStreak', 'doubles', 'roundHits', 'roundMiss'];
	let checkpoint = null;
	const mark = () => {
		checkpoint = { v: 1, golden: s.goldenUsed ? 1 : 0 };
		for (const k of SAVE_KEYS) checkpoint[k] = s[k];
	};

	const hudQuota = () => api.hud({ level: s.round, extra: `${fa(s.roundHits)} از ${fa(quotaFor(s.round))}` });
	const addScore = (n) => {
		s.score = Math.max(0, s.score + n);
		api.setScore(s.score);
		if (s.score >= 10000) api.unlock('s10k');
	};
	const floatText = (x, y, text, color, size) => {
		const px = size * u;
		const half = Math.min(view.vw / 2, (text.length * px) / 3.4 + 6);
		texts.add(clamp(x, half, view.vw - half), Math.max(y, 44 * u), text, color, px);
	};

	/* ---------- targets ---------- */
	const speedK = () => Math.min(2.4, 1 + (s.round - 1) * 0.12);
	const widthK = () => clamp(view.vw / 760, 0.62, 1.1); // narrow phones: slower sideways flight

	const makeTarget = (type, x, dir) => {
		const k = speedK();
		const t = { type, x, y: VH - ground + 10, vx: dir * rand(90, 170) * k * widthK(), vy: -rand(165, 215) * Math.min(k, 1.7), t: rand(0, 3), r: TYPES[type].r, state: 'fly', turnT: rand(0.8, 1.6), rot: 0, tx: x, ty: rand(110, 250) };
		if (type === 'golden') t.vx = dir * 250 * Math.min(k, 1.6) * widthK();
		return t;
	};

	const spawnWave = () => {
		mark();
		s.wave++;
		s.shots = SHOTS;
		s.waveT = waveTime(s.round);
		s.targets = [];
		// Crossing pair: two birds meet in the middle — the chance for «دو با یک تیر».
		s.cross = (s.round === 1 && s.wave === 2) || (s.wave > 1 && Math.random() < 0.28);
		if (s.cross) {
			const c = rand(0.4, 0.6) * view.vw;
			const d = Math.min(view.vw * 0.3, 175);
			const time = 1.25 / Math.sqrt(speedK());
			for (const dir of [1, -1]) {
				const t = makeTarget('bird', c - dir * d, dir);
				t.vx = (dir * d) / time;
				t.vy = -195 * Math.sqrt(speedK());
				t.turnT = time * 1.7;
				s.targets.push(t);
			}
			return;
		}
		const pool = s.round < 2 ? ['bird'] : s.round < 4 ? ['bird', 'bird', 'kite'] : ['bird', 'kite', 'drone', 'drone'];
		for (let i = 0; i < PER_WAVE; i++) {
			let type = pick(pool);
			if (!s.goldenUsed && s.round >= 2 && Math.random() < 0.1) {
				type = 'golden';
				s.goldenUsed = true;
			}
			s.targets.push(makeTarget(type, rand(0.15, 0.85) * view.vw, Math.random() < 0.5 ? 1 : -1));
		}
	};

	const flyTarget = (t, dt) => {
		const k = speedK();
		const R = t.r * ts;
		const low = VH - ground - 110;
		if (t.type === 'drone') {
			// dash to a point, hover, dash again
			t.turnT -= dt;
			if (t.turnT <= 0) {
				t.turnT = rand(0.9, 1.4) / Math.sqrt(k);
				t.tx = clamp(t.x + pick([-1, 1]) * rand(0.25, 0.5) * view.vw, R, view.vw - R);
				t.ty = rand(80, low - 40);
			}
			const e = 1 - Math.exp(-dt * 3.4 * Math.sqrt(k));
			const nx = lerp(t.x, clamp(t.tx, R, view.vw - R), e);
			if (dt > 0) t.vx = (nx - t.x) / dt;
			t.x = nx;
			t.y = lerp(t.y, t.ty, e);
		} else if (t.type === 'kite') {
			// lazy sideways sway around a slow drift
			t.turnT -= dt;
			if (t.turnT <= 0) {
				t.turnT = rand(1.2, 2);
				t.ty = rand(90, low - 30);
			}
			t.x += (t.vx * 0.45 + Math.cos(t.t * 2.4) * 120 * k * widthK()) * dt;
			t.y += clamp((t.ty - t.y) * 1.7, -210 * k, 90 * k) * dt;
		} else if (t.type === 'golden') {
			// long fast wave from wall to wall
			t.x += t.vx * dt;
			t.y = lerp(t.y, 170 + Math.sin(t.t * 2.6) * 75, 1 - Math.exp(-dt * 3));
		} else {
			t.turnT -= dt;
			if (t.turnT <= 0) {
				const cap = 190 * k * widthK();
				t.turnT = rand(0.7, 1.5);
				t.vx = clamp(-t.vx * rand(0.8, 1.2), -cap, cap);
				t.vy = -clamp(Math.abs(t.vy) * rand(0.6, 1.1), 70, 260) * (t.y < 150 ? -0.6 : 1);
			}
			t.x += t.vx * dt;
			t.y += (t.vy + Math.sin(t.t * 4) * 36) * dt;
			if (t.y > low && t.vy > 0) t.vy = -t.vy;
		}
		if (t.x < R) {
			t.x = R;
			t.vx = Math.abs(t.vx);
		} else if (t.x > view.vw - R) {
			t.x = view.vw - R;
			t.vx = -Math.abs(t.vx);
		}
		if (t.y < 58) {
			t.y = 58;
			t.vy = Math.abs(t.vy) * 0.6;
		}
	};

	const endWave = () => {
		let n = 0;
		for (const t of s.targets) {
			if (t.state !== 'fly') continue;
			t.state = 'flee';
			s.roundMiss++;
			s.escaped++;
			n++;
			floatText(t.x, t.y - 30, 'فرار کرد', '#ffc2c2', 14);
		}
		if (n) api.sfx(SFX_ESCAPE);
		s.phase = 'between';
		s.phaseT = n ? 1.05 : 0.8;
	};

	/* ---------- shooting ---------- */
	const hitRadius = (t) => Math.max(t.r * ts + 8, 26 / view.scale) + (aim.by === 'keys' ? 10 : 0);
	/** A target can be hit as soon as it can be seen above the front hill. */
	const reachable = (t) => t.state === 'fly' && t.y < nearY(t.x) + t.r * 0.6;
	const under = (x, y) => (s ? s.targets.filter((t) => reachable(t) && Math.hypot(t.x - x, t.y - y) <= hitRadius(t)) : []);

	const shatter = (t) => {
		const cols = TYPES[t.type].cols;
		const n = calm ? 6 : t.type === 'golden' ? 26 : 16;
		for (let i = 0; i < n; i++) {
			if (shards.length > 90) shards.shift();
			const a = rand(0, TAU);
			const v = rand(60, 260);
			shards.push({ x: t.x, y: t.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, a, va: rand(-9, 9), z: rand(4, 10) * ts, c: cols[i % 3], life: rand(0.6, 1.2) });
		}
	};

	const shoot = (x, y) => {
		if (!s || !api.running || s.phase !== 'wave' || s.shots <= 0 || s.hold > 0) return;
		const got = under(x, y);
		if (!got.length && y > VH - ground) return; // a thumb resting on the HUD strip is not a shot
		s.shots--;
		s.fired++;
		s.tracer = { x, y, t: 0.14 };
		api.sfx(SFX_SHOT);
		if (!got.length) {
			s.streak = 0;
			shake.add(1.5, 0.06);
			fx.burst(x, y, { n: 6, color: '#cbd5f5', speed: 90, life: 0.3, size: 2.5 });
			if (s.score > 0) {
				floatText(x, y - 20, signed(-Math.min(10, s.score)), '#ffc2c2', 14);
				addScore(-10);
			}
		} else {
			s.landed++;
			const first = s.shots === SHOTS - 1;
			let combo = null;
			for (const t of got) {
				t.state = 'fall';
				t.vy = -130;
				t.vx *= 0.3;
				s.hits++;
				s.roundHits++;
				s.streak++;
				s.bestStreak = Math.max(s.bestStreak, s.streak);
				combo = comboAt(s.streak) || combo;
				const gold = t.type === 'golden';
				const pts = Math.round(TYPES[t.type].pts * Math.min(2, 1 + (s.round - 1) * 0.1) * (first ? 1.2 : 1)) + (s.streak >= 3 ? Math.min(s.streak, 10) * 5 : 0);
				floatText(t.x + (got.length > 1 ? (t === got[0] ? -30 : 30) * u : 0), t.y - 34, signed(pts), gold ? '#fde047' : '#fff7ed', gold ? 26 : 19);
				shatter(t);
				addScore(pts);
				api.unlock('first');
				if (gold) api.unlock('golden');
			}
			api.sfx(sfxPop(s.streak));
			shake.add(4, 0.14);
			const special = got.length > 1 || got[0].type === 'golden';
			if (got.length > 1) {
				s.doubles++;
				api.unlock('double');
				floatText(x, y - 68, `دو با یک تیر! ${signed(200)}`, '#fde68a', 20);
				addScore(200);
			}
			if (special) {
				api.sfx('coin');
				if (!calm) s.slow = 0.4;
			}
			if (combo) {
				// a run of hits: said large in the middle of the sky, with a few points for it
				const [n, what, bonus] = combo;
				floatText(view.vw / 2, VH * 0.24, bonus ? `${what} ${signed(bonus)}` : what, n >= 10 ? '#fde047' : '#fde68a', Math.min(n >= 10 ? 30 : 24, (view.vw / u) * 0.062));
				if (bonus) addScore(bonus);
				api.sfx(SFX_COMBO);
				if (n >= 10) api.sfx('applause');
				if (!calm) fx.burst(view.vw / 2, VH * 0.24, { n: n >= 10 ? 26 : 12, color: '#fde68a', speed: 170, life: 0.6, size: 3 });
			}
			hudQuota();
		}
		if (s.shots <= 0 || s.targets.every((t) => t.state !== 'fly')) endWave();
	};

	/* ---------- rounds ---------- */
	const intro = (len) => {
		s.phase = 'intro';
		s.phaseT = s.phaseLen = len;
	};

	const endRound = () => {
		const quota = quotaFor(s.round);
		if (s.roundHits < quota) {
			s.phase = 'over';
			s.phaseT = s.phaseLen = 1.7;
			api.sfx('hurt');
			return;
		}
		const perfect = s.roundHits === TOTAL;
		const bonus = perfect ? 600 : (s.roundHits - quota) * 50;
		if (perfect) api.unlock('perfect_round');
		s.praise = `${perfect ? 'دور بی‌نقص!' : `دور ${fa(s.round)} پاس شد`}${bonus ? ' ' + signed(bonus) : ''}`;
		s.round++;
		addScore(bonus);
		if (s.round >= 5) api.unlock('round5');
		s.wave = s.roundHits = s.roundMiss = 0;
		s.goldenUsed = false;
		oldBg = bg;
		fade = calm ? 0 : 1;
		bg = buildBg(skyOf(s.round));
		intro(2.6);
		mark();
		hudQuota();
		api.sfx('level');
	};

	const summary = () => {
		const acc = s.fired ? Math.round((s.landed / s.fired) * 100) : 0;
		const short = quotaFor(s.round) - s.roundHits;
		if (!s.hits) return 'این بار هدفی نزدی. کافی است روی خود پرنده بزنی؛ هر موج سه تیر و چند ثانیه وقت داری.';
		let out = `تا دور ${fa(s.round)} رسیدی و ${fa(s.hits)} هدف زدی، با دقت ${fa(acc)} درصد.`;
		if (s.bestStreak >= 3) out += ` بهترین لحظه: ${fa(s.bestStreak)} هدف پشت سر هم.`;
		if (short === 1) return out + ' فقط یک هدف تا دور بعد مانده بود!';
		if (acc < 50) return out + ' دفعه بعد عجله نکن؛ بگذار پرنده کمی اوج بگیرد و بعد بزن.';
		if (!s.doubles) return out + ' وقتی دو هدف به هم می‌رسند شلیک کن؛ ۲۰۰ امتیاز اضافه دارد.';
		return out + ' دفعه بعد هدف سریع‌تر را اول بزن تا وقت کم نیاوری.';
	};

	/* ---------- update ---------- */
	const update = (real) => {
		par += ((calm || aim.by === 'touch' ? 0 : aim.x / view.vw - 0.5) - par) * (1 - Math.exp(-real * 4));
		fade = Math.max(0, fade - real / 1.2);
		if (!fade) oldBg = null;
		texts.update(real);
		shake.update(real);
		if (!calm) for (const c of clouds) c.f = (c.f + (c.sp * real) / (view.vw + 240)) % 1;
		if (aim.by === 'touch') aim.show = Math.max(0, aim.show - real * 2.6);
		if (!s) return;
		if (s.hold > 0) {
			s.hold -= real;
			return;
		}
		s.slow = Math.max(0, s.slow - real);
		const dt = s.slow > 0 ? real * 0.35 : real;
		fx.update(dt);
		s.t += dt;
		if (s.tracer && (s.tracer.t -= real) <= 0) s.tracer = null;
		for (let i = shards.length - 1; i >= 0; i--) {
			const p = shards[i];
			p.life -= dt;
			if (p.life <= 0) {
				shards.splice(i, 1);
				continue;
			}
			p.vx *= Math.exp(-dt * 1.8);
			p.vy = p.vy * Math.exp(-dt * 1.8) + 300 * dt;
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.a += p.va * dt;
		}
		for (const t of s.targets) {
			t.t += dt;
			if (t.state === 'fly') flyTarget(t, dt);
			else if (t.state === 'fall') {
				t.vy += 900 * dt;
				t.y += t.vy * dt;
				t.x += t.vx * dt;
				t.rot += dt * 8;
				if (t.y > VH + 40) t.state = 'gone';
			} else if (t.state === 'flee') {
				t.y -= 420 * dt;
				t.x += t.vx * 0.5 * dt;
				if (t.y < -60) t.state = 'gone';
			}
		}

		if (s.phase === 'wave') {
			s.waveT -= dt;
			if (s.waveT <= 0) endWave();
			return;
		}
		s.phaseT -= dt;
		if (s.phaseT > 0 || s.reported) return;
		if (s.phase === 'over') {
			s.reported = true;
			api.over({ score: s.score, meta: { round: s.round, level: s.round, summary: summary() } });
		} else if (s.phase === 'between' && (s.wave >= WAVES || s.roundMiss > TOTAL - quotaFor(s.round))) {
			endRound(); // all waves flown, or the quota can no longer be reached
		} else {
			spawnWave();
			s.phase = 'wave';
			s.praise = '';
		}
	};

	/* ---------- render ---------- */
	const poly = (fill, ...p) => {
		ctx.fillStyle = fill;
		ctx.beginPath();
		ctx.moveTo(p[0], p[1]);
		for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
		ctx.closePath();
		ctx.fill();
	};

	/** Origami crane facing right. */
	const drawBird = (t) => {
		const flap = t.state === 'fall' ? 0.5 : Math.sin(t.t * 11) * 0.75 + 0.2;
		const tip = -36 * flap;
		poly('#a9b6d3', -10, 1, 8, 1, 6, tip * 0.92 - 2); // far wing
		poly('#c3cee6', -12, 5, -38, -13, -4, -3); // tail
		poly('#dfe6f5', 7, 6, 27, -19, 15, 6); // neck
		poly('#f6a5a0', 27, -19, 39, -13, 24.5, -11); // folded head
		poly('#ffffff', -14, 3, 0, -5, 16, 4, 1, 13); // body
		poly('#cfd8ec', -14, 3, 16, 4, 1, 13);
		poly('#ffffff', -11, 1, 0, 2, -7, tip); // near wing: two folds
		poly('#e2e9f7', 0, 2, 9, 1, -7, tip);
	};

	const drawKite = (t) => {
		const [a, b, c] = TYPES[t.type].cols;
		ctx.rotate(Math.sin(t.t * 3) * 0.2);
		if (!t.icon) {
			ctx.strokeStyle = c;
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(0, 32);
			for (let k = 1; k <= 8; k++) ctx.lineTo(Math.sin(t.t * 6 - k * 0.7) * (2 + k * 0.9), 32 + k * 5.5);
			ctx.stroke();
			for (const k of [3, 6]) {
				const bx = Math.sin(t.t * 6 - k * 0.7) * (2 + k * 0.9);
				const by = 32 + k * 5.5;
				poly(a, bx, by, bx - 6, by - 4, bx - 6, by + 4);
				poly(a, bx, by, bx + 6, by - 4, bx + 6, by + 4);
			}
		}
		poly(a, 0, -32, 23, -4, 0, -4);
		poly(b, 0, -32, -23, -4, 0, -4);
		poly(b, 0, 32, 23, -4, 0, -4);
		poly(c, 0, 32, -23, -4, 0, -4);
		ctx.strokeStyle = 'rgba(16,24,52,0.5)';
		ctx.lineWidth = 1.2;
		ctx.beginPath();
		ctx.moveTo(0, -32);
		ctx.lineTo(0, 32);
		ctx.moveTo(-23, -4);
		ctx.lineTo(23, -4);
		ctx.stroke();
	};

	const drawDrone = (t) => {
		const spin = Math.abs(Math.sin(t.t * 31)) * 7 + 9;
		ctx.rotate(clamp(t.vx / 1400, -0.3, 0.3));
		ctx.strokeStyle = '#94a6c6';
		ctx.lineWidth = 4;
		ctx.lineCap = 'round';
		ctx.beginPath();
		ctx.moveTo(-24, -9);
		ctx.lineTo(-10, 0);
		ctx.lineTo(10, 0);
		ctx.lineTo(24, -9);
		ctx.moveTo(-9, 8);
		ctx.lineTo(-13, 15);
		ctx.moveTo(9, 8);
		ctx.lineTo(13, 15);
		ctx.stroke();
		ctx.lineCap = 'butt';
		ctx.fillStyle = 'rgba(230,238,255,0.75)';
		for (const x of [-24, 24]) {
			ctx.beginPath();
			ctx.ellipse(x, -13, spin, 2.4, 0, 0, TAU);
			ctx.fill();
		}
		ctx.fillStyle = '#e6ecf8';
		ctx.beginPath();
		ctx.ellipse(0, 1, 16, 10, 0, 0, TAU);
		ctx.fill();
		ctx.fillStyle = '#1b2547';
		ctx.beginPath();
		ctx.arc(0, 3, 5.5, 0, TAU);
		ctx.fill();
		ctx.fillStyle = Math.floor(t.t * 4) % 2 ? '#ff6b6b' : '#5ee0a0';
		ctx.beginPath();
		ctx.arc(0, 3, 2.4, 0, TAU);
		ctx.fill();
	};

	const drawTarget = (t, k = ts) => {
		ctx.save();
		ctx.translate(t.x, t.y);
		if (t.type === 'golden' && t.state !== 'fall') {
			ctx.fillStyle = 'rgba(253,224,71,0.16)';
			for (const r of [40, 54]) {
				ctx.beginPath();
				ctx.arc(0, 0, (r + Math.sin(t.t * 6) * 3) * k, 0, TAU);
				ctx.fill();
			}
		}
		ctx.scale(t.vx < 0 && t.type === 'bird' ? -k : k, k);
		if (t.state === 'fall') ctx.rotate(t.rot);
		if (t.type === 'bird') {
			ctx.rotate(clamp(t.vy / 900, -0.3, 0.2));
			drawBird(t);
		} else if (t.type === 'drone') drawDrone(t);
		else drawKite(t);
		ctx.restore();
	};

	const box = (x, y, w, h, r) => {
		ctx.beginPath();
		if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
		else ctx.rect(x, y, w, h);
	};
	const label = (text, x, y, size, color, weight = 700, align = 'center') => {
		ctx.font = `${weight} ${size * u}px ${FONT}`;
		ctx.textAlign = align;
		ctx.fillStyle = color;
		ctx.fillText(text, x, y);
	};

	/** Centre card: rows of [text, size, colour, weight]; `type` shows a target above the text. */
	const card = (rows, type) => {
		const age = s.phaseLen - s.phaseT;
		const inn = calm ? 1 : clamp(age / 0.25, 0, 1);
		const k = inn * clamp(s.phaseT / 0.2, 0, 1);
		let w = 0;
		let h = (type ? 76 : 22) * u;
		for (const [text, size, , weight] of rows) {
			ctx.font = `${weight} ${size * u}px ${FONT}`;
			w = Math.max(w, ctx.measureText(text).width);
			h += (size + 13) * u;
		}
		w = Math.min(w + 52 * u, view.vw - 20 * u);
		const x = view.vw / 2;
		let y = Math.max(34 * u, VH * 0.4 - h / 2) + (1 - inn) * 14 * u;
		ctx.globalAlpha = k;
		ctx.fillStyle = 'rgba(10,16,38,0.84)';
		box(x - w / 2, y, w, h, 20 * u);
		ctx.fill();
		ctx.strokeStyle = 'rgba(255,255,255,0.14)';
		ctx.lineWidth = u;
		ctx.stroke();
		if (type) drawTarget({ type, x, y: y + 42 * u, vx: 1, vy: 0, t: age, state: 'fly', icon: true }, u * 0.85);
		ctx.textBaseline = 'middle';
		y += (type ? 66 : 12) * u;
		for (const [text, size, color, weight] of rows) {
			label(text, x, y + ((size + 6) * u) / 2, size, color, weight);
			y += (size + 13) * u;
		}
		ctx.globalAlpha = 1;
	};

	const drawCards = () => {
		const quota = quotaFor(s.round);
		if (s.phase === 'intro') {
			const news = { 1: ['bird', 'هر موج سه تیر داری'], 2: ['kite', 'تازه: بادبادک'], 3: ['golden', 'بادبادک طلایی شش برابر می‌ارزد'], 4: ['drone', 'تازه: پهپاد، سریع و بی‌قرار'] }[s.round];
			const rows = [];
			if (s.praise) rows.push([s.praise, 15, '#fde68a', 700]);
			rows.push([`دور ${fa(s.round)}`, 30, '#ffffff', 900], [`${fa(quota)} هدف از ${fa(TOTAL)} تا را بزن`, 17, '#e2e8f6', 700]);
			if (news) rows.push([news[1], 14, '#b9c5e2', 400]);
			card(rows, news && news[0]);
		} else if (s.phase === 'over') {
			card([['به حد نصاب نرسیدی', 24, '#ffffff', 900], [`${fa(quota)} هدف لازم بود، ${fa(s.roundHits)} تا زدی`, 16, '#e2e8f6', 700]]);
		}
	};

	const drawHud = () => {
		const quota = quotaFor(s.round);
		const y = VH - ground / 2;
		ctx.textBaseline = 'middle';
		// Hits fill from the right, misses from the left; the tick marks the quota.
		const step = 15 * u;
		const r = 4.6 * u;
		const x0 = view.vw / 2 + (TOTAL / 2) * step;
		for (let i = 0; i < TOTAL; i++) {
			const x = x0 - (i + 0.5) * step - (i >= quota ? 4 * u : -4 * u);
			const hit = i < s.roundHits;
			ctx.fillStyle = hit ? ACCENT : i >= TOTAL - s.roundMiss ? '#e0566b' : i < quota ? 'rgba(226,232,250,0.42)' : 'rgba(226,232,250,0.18)';
			ctx.beginPath();
			ctx.arc(x, y, hit ? r * 1.15 : r, 0, TAU);
			ctx.fill();
		}
		ctx.fillStyle = '#fde68a';
		box(x0 - quota * step - u, y - 9 * u, 2 * u, 18 * u, u);
		ctx.fill();
		// shots left
		for (let i = 0; i < SHOTS; i++) {
			ctx.fillStyle = i < s.shots ? ACCENT : 'rgba(226,232,250,0.2)';
			box((16 + i * 11) * u, y - 9 * u, 6 * u, 18 * u, 3 * u);
			ctx.fill();
		}
		if (s.streak >= 3) label(`زنجیره ${fa(s.streak)}`, view.vw - 14 * u, y, 13, '#fde68a', 700, 'right');
		// wave timer
		if (s.phase === 'wave') {
			const k = clamp(s.waveT / waveTime(s.round), 0, 1);
			const w = 150 * u;
			ctx.fillStyle = 'rgba(8,13,32,0.55)';
			box(view.vw / 2 - w / 2, 14 * u, w, 6 * u, 3 * u);
			ctx.fill();
			if (k > 0.03) {
				ctx.fillStyle = k < 0.3 ? '#ff8a8a' : ACCENT;
				box(view.vw / 2 - (w * k) / 2, 14 * u, w * k, 6 * u, 3 * u);
				ctx.fill();
			}
			if (s.round === 1 && s.cross && s.targets.every((t) => t.state === 'fly')) label('وقتی به هم رسیدند بزن!', view.vw / 2, VH - ground - 2 * u, 15, '#ffffff', 700);
		}
	};

	const drawAim = () => {
		// a mouse aims with a real cursor (eyeCursor); on the canvas the eye is drawn only for the keys and for a finger
		const mouse = !!s && aim.by === 'mouse';
		const want = !s ? '' : mouse ? eyeCursor(+(u * view.scale).toFixed(2), !!(s.phase === 'wave' && under(aim.x, aim.y).length), s.shots) : 'none';
		if (want !== shown) cv.canvas.style.cursor = shown = want;
		if (!s || mouse || (aim.by === 'touch' && aim.show <= 0)) return;
		const { x, y } = aim;
		const touch = aim.by === 'touch';
		const lock = !touch && s.phase === 'wave' && under(x, y).length;
		ctx.save();
		ctx.translate(x, y);
		ctx.globalAlpha = touch ? aim.show : 1;
		const R = (touch ? 16 + (1 - aim.show) * 12 : lock ? 15 : 18) * u;
		ctx.beginPath();
		ctx.arc(0, 0, R, 0, TAU);
		for (let i = 0; i < 4; i++) {
			const c = Math.cos((i * TAU) / 4);
			const n = Math.sin((i * TAU) / 4);
			ctx.moveTo(c * R * 0.55, n * R * 0.55);
			ctx.lineTo(c * R * 1.45, n * R * 1.45);
		}
		ctx.strokeStyle = 'rgba(8,13,32,0.5)';
		ctx.lineWidth = 4.5 * u;
		ctx.stroke();
		ctx.strokeStyle = lock ? ACCENT : '#ffffff';
		ctx.lineWidth = 2 * u;
		ctx.stroke();
		ctx.fillStyle = lock ? ACCENT : '#ff6b6b';
		ctx.beginPath();
		ctx.arc(0, 0, 2.4 * u, 0, TAU);
		ctx.fill();
		// shots left, next to the eye
		if (!touch)
			for (let i = 0; i < SHOTS; i++) {
				ctx.fillStyle = i < s.shots ? ACCENT : 'rgba(255,255,255,0.3)';
				ctx.beginPath();
				ctx.arc((i - 1) * 9 * u, 36 * u, 2.8 * u, 0, TAU);
				ctx.fill();
			}
		ctx.restore();
	};

	const draw = () => {
		if (!bg) return;
		const pal = skyOf(s ? s.round : 1);
		cv.reset();
		ctx.direction = 'rtl';
		ctx.save();
		ctx.drawImage(bg, 0, 0, view.vw, VH);
		if (oldBg && fade > 0) {
			ctx.globalAlpha = fade;
			ctx.drawImage(oldBg, 0, 0, view.vw, VH);
			ctx.globalAlpha = 1;
		}
		shake.apply(ctx);
		ctx.fillStyle = 'rgba(255,255,255,0.07)';
		for (const c of clouds) {
			const x = view.vw + 120 - c.f * (view.vw + 240);
			for (const [dx, dy, w] of [[0, 0, 1], [0.22, -9, 0.6], [-0.2, 8, 0.7]]) {
				box(x + dx * c.w - (c.w * w) / 2, c.y + dy - 6, c.w * w, 12, 6);
				ctx.fill();
			}
		}
		ctx.save();
		ctx.translate(-par * 16, 0);
		ctx.fillStyle = pal.hills[1];
		ctx.fill(paths.mid);
		ctx.restore();
		if (s) for (const t of s.targets) if (t.state !== 'gone') drawTarget(t);
		ctx.save();
		ctx.translate(-par * 30, 0);
		ctx.fillStyle = pal.hills[2];
		ctx.fill(paths.near);
		ctx.restore();

		if (s) {
			for (const p of shards) {
				const c = Math.cos(p.a) * p.z;
				const n = Math.sin(p.a) * p.z;
				ctx.globalAlpha = clamp(p.life * 2, 0, 1);
				poly(p.c, p.x + c, p.y + n, p.x - n, p.y + c * 0.6, p.x - c * 0.8, p.y - n);
			}
			ctx.globalAlpha = 1;
			fx.draw(ctx);
			if (s.tracer) {
				const { x, y, t } = s.tracer;
				const k = t / 0.14;
				ctx.globalAlpha = k * 0.8;
				poly('#fff3c9', view.vw / 2 - 5 * u, VH, view.vw / 2 + 5 * u, VH, x, y);
				ctx.strokeStyle = '#fff3c9';
				ctx.lineWidth = 2 * u;
				ctx.beginPath();
				ctx.arc(x, y, (30 - k * 18) * u, 0, TAU);
				ctx.stroke();
				ctx.globalAlpha = 1;
			}
			drawHud();
			// soft dark edge: the numbers stay readable over the sun
			ctx.shadowColor = 'rgba(8,13,32,0.75)';
			ctx.shadowBlur = 4 * view.dpr;
			texts.draw(ctx);
			ctx.shadowColor = 'transparent';
			ctx.shadowBlur = 0;
			drawCards();
			drawAim();
			if (s.hold > 0) {
				ctx.textBaseline = 'middle';
				ctx.fillStyle = 'rgba(10,16,38,0.84)';
				box(view.vw / 2 - 50 * u, VH * 0.4 - 22 * u, 100 * u, 44 * u, 22 * u);
				ctx.fill();
				label('آماده...', view.vw / 2, VH * 0.4, 18, '#ffffff', 900);
			}
		}
		ctx.restore();
	};

	/* ---------- input ---------- */
	const held = new Set();
	let heldT = 0;
	const MOVE = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };

	// Keyboard aiming: gentle start for precision, then faster.
	const kbAim = (dt) => {
		if (!held.size) {
			heldT = 0;
			return;
		}
		heldT += dt;
		let dx = 0;
		let dy = 0;
		for (const c of held) {
			dx += MOVE[c][0];
			dy += MOVE[c][1];
		}
		const sp = (lerp(230, 640, clamp(heldT / 0.45, 0, 1)) * dt) / (dx && dy ? Math.SQRT2 : 1);
		aim.x = clamp(aim.x + clamp(dx, -1, 1) * sp, 0, view.vw);
		aim.y = clamp(aim.y + clamp(dy, -1, 1) * sp, 0, VH - ground);
		aim.by = 'keys';
	};

	const point = (e) => {
		const w = cv.toWorld(e.clientX, e.clientY);
		aim.x = w.x;
		aim.y = w.y;
		aim.by = e.pointerType === 'mouse' ? 'mouse' : 'touch';
	};
	L.on(cv.canvas, 'pointermove', (e) => e.pointerType === 'mouse' && point(e));
	L.on(cv.canvas, 'pointerdown', (e) => {
		if (!api.running || e.button > 0) return;
		e.preventDefault();
		point(e);
		aim.show = 1;
		shoot(aim.x, aim.y);
	});
	L.on(window, 'keydown', (e) => {
		if (!api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		// keys pressed on the shell's own buttons (sound, exit, …) belong to those buttons
		if (e.target.closest && e.target.closest('button, a, input, textarea, select')) return;
		if (e.key === ' ' || e.key === 'Enter') {
			e.preventDefault();
			if (e.repeat) return;
			aim.by = 'keys';
			shoot(aim.x, aim.y);
		} else if (MOVE[e.code]) {
			e.preventDefault();
			held.add(e.code);
		}
	});
	L.on(window, 'keyup', (e) => held.delete(e.code));

	loop = createLoop((dt) => {
		kbAim(dt);
		update(dt);
		draw();
	});
	ready = true;
	relayout();
	loadFont().then(() => !loop.running && ready && draw());

	const inst = {
		/** test/debug hook (read-only use) */
		get _s() {
			return s;
		},
		get _view() {
			return view;
		},
		_aim: aim,
		_reachable: reachable,
		start() {
			s = newRun();
			fx.clear();
			shards.length = texts.list.length = 0;
			shake.t = shake.mag = 0;
			held.clear();
			aim.x = view.vw / 2;
			aim.y = VH * 0.4;
			aim.by = api.touch ? 'touch' : 'mouse';
			aim.show = 0;
			fade = 0;
			bg = buildBg(skyOf(1));
			mark();
			api.hud({ levelLabel: 'دور', extraLabel: 'هدف' });
			hudQuota();
			api.setScore(0);
			loop.start();
		},
		pause() {
			held.clear();
			loop.stop();
		},
		resume() {
			if (!s) return;
			api.setScore(s.score); // after a restore the shell shows the score at exit, not at the checkpoint
			if (s.phase === 'wave') s.hold = 0.7;
			loop.start();
		},
		serialize() {
			return s && s.phase !== 'over' ? checkpoint : null;
		},
		restore(d) {
			if (!d || d.v !== 1 || !(d.round >= 1)) throw new Error('bad snapshot');
			s = newRun();
			for (const k of SAVE_KEYS) s[k] = Math.max(0, Math.floor(Number(d[k]) || 0));
			s.goldenUsed = !!d.golden;
			bg = buildBg(skyOf(s.round));
			intro(2);
			mark();
			hudQuota();
			draw();
		},
		destroy() {
			ready = false;
			loop.stop();
			L.off();
			cv.destroy();
			bg = oldBg = null;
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
