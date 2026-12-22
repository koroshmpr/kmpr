/**
 * «کوروش در مترو تهران» — endless side-view runner along Tehran metro Line 1 (real station order, Tajrish → Kahrizak
 * and back). Jump turnstiles, boxes and rolling suitcases, run over benches, slide under the yellow signs, collect
 * tickets; a coffee absorbs one hit. Every station is a little faster.
 *
 * Units: world px (stage height = 200), speeds are px per 1/60 s frame (`f` = elapsed frames, exact integration, so
 * 60 and 120 Hz play the same). Obstacles and tickets live at a distance (`at`), never at a screen position:
 * the reaction time does not depend on the size of the stage. Heights (`z`) grow upwards from the platform.
 * Everything static is painted once into a sprite (see SPR / put), the frame itself is only drawImage calls.
 */
import { CATALOG } from '../catalog.js';
import { createCanvas } from '../lib/canvas.js';
import { fa, listeners, loadFont, rand, FONT } from '../lib/util.js';
import { drawHero } from '../lib/hero.js';

export const achievements = CATALOG['tehran-metro'].achievements;

const VH = 200, GROUND = 170, HX = 66, MIN_W = 400; // at least MIN_W world px are visible ahead on every screen
const G = 0.55, JUMP = 8.6, STAND = 31, LOW = 17, HALF = 5; // hero hitbox: standing / sliding height, half width
const SECTION = 1800, WALL = 0.6, AHEAD = 720; // station spacing, wall parallax, spawn look-ahead
const STATIONS = ['تجریش', 'قیطریه', 'شهید صدر', 'قلهک', 'دکتر شریعتی', 'میرداماد', 'شهید حقانی', 'شهید همت', 'مصلی', 'شهید بهشتی', 'شهید مفتح', 'هفت تیر', 'طالقانی', 'دروازه دولت', 'سعدی', 'امام خمینی', 'پانزده خرداد', 'خیام', 'میدان محمدیه', 'شوش', 'پایانه جنوب', 'خزانه', 'علی‌آباد', 'جوانمرد قصاب', 'شهر ری', 'پالایشگاه', 'باقرشهر', 'حرم مطهر', 'کهریزک'];
const LAST = STATIONS.length - 1;
const stIndex = (i) => ((i %= LAST * 2) > LAST ? LAST * 2 - i : i); // to the end of the line and back
const cruise = (st) => 3.3 + 4.1 * (1 - Math.exp(-st / 7)) + Math.min(0.8, Math.max(0, st - LAST) * 0.05); // running speed per station
const stName = (i) => STATIONS[stIndex(i)];

// w × top = hitbox; `under` = free height below (signs)
const KIND = {
	gate: { w: 22, top: 26 },
	box: { w: 24, top: 22 },
	stack: { w: 24, top: 44 },
	bench: { w: 92, top: 20 },
	bag: { w: 20, top: 25, rush: 1.35 }, // rolls towards the hero
	sign: { w: 48, top: 999, under: 24 },
};
const TIPS = {
	gate: ['ضربه بزن تا بپری', 'پرش: Space یا ↑'],
	sign: ['انگشتت را پایین بکش', 'سُر خوردن: کلید ↓'],
};
const HINTS = {
	sign: 'زیر تابلوی زرد زودتر سُر بخور',
	gate: 'برای گیت کمی زودتر بپر',
	box: 'روی جعبه‌ها هم می‌شود فرود آمد',
	stack: 'جعبه دوطبقه پرش زودتر می‌خواهد',
	bench: 'بپر روی نیمکت و از رویش بدو',
	bag: 'چمدان خودش به سمتت می‌آید؛ زودتر بپر',
};
const DING = [['sine', 784, 784, 0.35, 0.07], ['sine', 587, 587, 0.5, 0.07, 0.22]];
const SWISH = [['noise', 0, 0, 0.16, 0.035], ['triangle', 420, 190, 0.14, 0.03]];

/* --- sprites: name → [width, height, paint(ctx, arg)] in world px --- */
const box = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
const rect = (c, x, y, w, h, fill) => { c.fillStyle = fill; c.fillRect(x, y, w, h); };
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]); c.stroke(); };
const dot = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); };
const grad = (c, y0, y1, ...cols) => { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((x, i) => g.addColorStop(i / (cols.length - 1), x)); return g; };
const words = (c, t, x, y, px, col, align = 'center', weight = 900, dir = 'rtl') => { c.font = `${weight} ${px}px ${FONT}`; c.direction = dir; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x, y); };
const cup = (c, x, y, k) => {
	c.save(); c.translate(x, y); c.scale(k, k);
	c.beginPath(); c.moveTo(-5, -5); c.lineTo(5, -5); c.lineTo(3.8, 8); c.lineTo(-3.8, 8); c.closePath(); c.fillStyle = '#fff7ed'; c.fill();
	rect(c, -4.7, -1, 9.4, 4.6, '#c2733a'); box(c, -6, -8, 12, 3.4, 1.4, '#e7d3bf'); c.restore();
};
/** Korosh with a light rim, so the dark hair stays readable on the dark tunnel. */
const hero = (c, pose) => {
	const t = document.createElement('canvas');
	t.width = c.canvas.width; t.height = c.canvas.height;
	const g = t.getContext('2d');
	g.setTransform(c.getTransform());
	const cup1 = pose[0] === 'c' ? 'coffee' : 'none', p = pose.slice(1);
	g.translate(36, 52);
	if (p === 's') { g.translate(12, -4); g.rotate(-1.36); drawHero(g, 0, -32, 'big', 'none', 'jump', 1, 1, 1, null, 0, 0, cup1); }
	else if (p === 'j') drawHero(g, 0, -32, 'big', 'none', 'jump', 1, 1, 1, null, 0, 0, cup1);
	else if (p === 'i') drawHero(g, 0, -32, 'big', 'none', 'stand', 1, 1, 1, null, 0, 0, cup1);
	else drawHero(g, 0, -32, 'big', 'none', 'run', 1, 1, 1, p / 12, 0, 0, cup1);
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.shadowColor = 'rgba(196,214,255,.95)'; c.shadowBlur = t.width / 36;
	c.drawImage(t, 0, 0); c.drawImage(t, 0, 0);
	c.shadowBlur = 0; c.drawImage(t, 0, 0);
};
const SPR = {
	hero: [72, 60, hero],
	tunnel: [180, 130, (c) => {
		rect(c, 0, 0, 180, 130, grad(c, 0, 130, '#111838', '#1f2b5c', '#151d44'));
		for (let x = 0; x < 180; x += 90) { rect(c, x, 0, 12, 130, grad(c, 0, 130, '#1a2350', '#2b3970', '#1b2450')); rect(c, x + 12, 0, 1.5, 130, 'rgba(5,8,24,.45)'); }
		[58, 63, 69].forEach((y, i) => { rect(c, 0, y, 180, i === 1 ? 2.5 : 1.4, ['#2e3d78', '#0e1431', '#3a4a8a'][i]); });
		const g = c.createRadialGradient(141, 44, 1, 141, 44, 40); g.addColorStop(0, 'rgba(255,214,150,.4)'); g.addColorStop(1, 'rgba(255,214,150,0)');
		c.fillStyle = g; c.fillRect(100, 4, 80, 84); box(c, 134, 42, 14, 4, 2, '#ffe2b0');
	}],
	hall: [120, 130, (c) => {
		rect(c, 0, 0, 120, 130, grad(c, 0, 130, '#33427f', '#40519a', '#34447f'));
		c.fillStyle = 'rgba(255,255,255,.05)';
		for (let y = 11, r = 1; y < 116; y += 15, r++) for (let x = r % 2 ? -15 : 0; x < 120; x += 30) c.fillRect(x + 1, y + 1, 28, 13);
		rect(c, 0, 84, 120, 7, '#f43f5e'); rect(c, 0, 92.5, 120, 1.5, 'rgba(255,255,255,.35)');
		rect(c, 0, 116, 120, 3, '#8a9ad6'); rect(c, 0, 119, 120, 11, '#28346a');
	}],
	pillar: [16, 130, (c) => { const g = c.createLinearGradient(0, 0, 16, 0); g.addColorStop(0, '#55669f'); g.addColorStop(1, '#2a3770'); c.fillStyle = g; c.fillRect(0, 0, 16, 130); }],
	name: [128, 30, (c, i) => {
		box(c, 0, 0, 128, 30, 6, '#0f1737'); box(c, 1, 1, 126, 28, 5, '#18224e');
		dot(c, 112, 15, 9, '#f43f5e'); words(c, '۱', 112, 15.6, 12, '#fff');
		words(c, STATIONS[i], 53, 15.8, 14, '#fff');
	}],
	folk: [22, 44, (c, i) => {
		c.fillStyle = ['#1c2654', '#232e63', '#19214b'][i];
		dot(c, 11, 7, 5, c.fillStyle); c.beginPath(); c.roundRect(4, 13, 14, 19, 6); c.fill(); c.fillRect(6, 28, 4, 16); c.fillRect(12, 28, 4, 16);
		if (i === 1) { c.beginPath(); c.arc(11, 7, 6.4, 2.6, 6.8); c.fill(); c.beginPath(); c.moveTo(4, 18); c.lineTo(18, 18); c.lineTo(20, 38); c.lineTo(2, 38); c.fill(); }
		if (i === 2) box(c, 16, 26, 6, 8, 1.5, c.fillStyle);
	}],
	wagon: [240, 92, (c, front) => {
		box(c, 1, 0, 238, 84, front ? [30, 6, 4, 10] : 6, grad(c, 0, 84, '#8d9bcd', '#6676ad', '#4b5b92'));
		rect(c, 1, 56, 238, 7, '#d03355'); rect(c, 14, 84, 212, 5, '#0b1029');
		for (let i = front ? 1 : 0; i < 4; i++) {
			const x = 14 + i * 57; box(c, x, 14, 42, 28, 5, '#e9d3ad');
			dot(c, x + 13, 31, 5, '#4d5c94'); box(c, x + 6, 36.5, 14, 5.5, [4, 4, 0, 0], '#4d5c94');
			if (i % 2) { dot(c, x + 30, 29, 5, '#4d5c94'); box(c, x + 23, 34.5, 14, 7.5, [4, 4, 0, 0], '#4d5c94'); }
			rect(c, x + 48, 10, 1.2, 70, 'rgba(20,28,66,.35)');
		}
		if (front) { box(c, 8, 16, 34, 26, [14, 4, 4, 6], '#18224e'); dot(c, 11, 70, 3.4, '#fff3cf'); }
	}],
	ceil: [150, 24, (c) => { rect(c, 0, 0, 150, 24, grad(c, 0, 24, '#090e22', '#0e1532')); rect(c, 0, 22.5, 150, 1.5, '#2a3770'); box(c, 40, 14, 60, 4, 2, '#fff1cf'); }],
	floor: [48, 112, (c) => {
		rect(c, 0, 0, 48, 24, '#080c1e'); rect(c, 0, 8, 48, 1.6, '#5a6aa6'); rect(c, 0, 15, 48, 2, '#7484c0');
		for (let x = 4; x < 48; x += 16) rect(c, x, 9.6, 6, 5.4, '#161e44');
		rect(c, 0, 22, 48, 90, grad(c, 22, 72, '#46558f', '#26315f')); rect(c, 0, 22, 48, 2, '#93a3dc');
		rect(c, 0, 27, 48, 6, '#eab308'); for (let x = 3; x < 48; x += 6) dot(c, x, 30, 1.1, '#a16207');
		c.fillStyle = 'rgba(8,12,30,.28)'; c.fillRect(0, 33, 1.2, 79); c.fillRect(0, 52, 48, 1);
	}],
	gate: [30, 34, (c) => {
		box(c, 3, 6, 24, 28, [6, 6, 2, 2], '#0c1230'); box(c, 4, 7, 22, 27, [5, 5, 1, 1], grad(c, 7, 34, '#f1f5ff', '#9fb0dd'));
		box(c, 7, 11, 16, 6, 3, '#0c1230'); dot(c, 11, 14, 1.8, '#fb7185'); rect(c, 14, 13.2, 6, 1.6, '#fb7185');
		line(c, '#5b6a9e', 3, 15, 23, 5, 30); line(c, '#5b6a9e', 3, 15, 23, 25, 30); dot(c, 15, 23, 3.4, '#3c4a80');
		box(c, 4, 7, 22, 2, 1, '#fff');
	}],
	box: [28, 26, (c) => {
		box(c, 1, 1, 26, 25, 3, '#3a1f10'); box(c, 2, 2, 24, 23, 2, grad(c, 2, 25, '#eab07a', '#c07a42'));
		rect(c, 11, 2, 6, 23, 'rgba(255,240,220,.5)'); rect(c, 2, 2, 24, 1.8, '#ffd9ae'); box(c, 4, 16, 6, 5, 1, '#fff4e6'); rect(c, 5, 18, 4, 1, '#8a5a34');
	}],
	bench: [96, 24, (c) => {
		[12, 46, 80].forEach((x) => rect(c, x, 8, 4, 16, '#0f1737'));
		box(c, 1, 1, 94, 10, 4, '#0c1230'); box(c, 2, 2, 92, 8, 3, grad(c, 2, 10, '#7dd3fc', '#2f86c4'));
		c.fillStyle = 'rgba(12,18,48,.45)'; for (let x = 25; x < 90; x += 23) c.fillRect(x, 2, 1.4, 8);
	}],
	bag: [26, 40, (c) => {
		line(c, '#cbd5e1', 1.8, 17, 16, 17, 3, 24, 3); box(c, 2, 13, 22, 24, 5, '#1b1140'); box(c, 3, 14, 20, 22, 4, grad(c, 14, 36, '#b79bff', '#7443dd'));
		c.fillStyle = 'rgba(27,17,64,.35)'; [8, 13, 18].forEach((x) => c.fillRect(x, 17, 1.6, 16)); dot(c, 7, 37.6, 2.4, '#e2e8f0'); dot(c, 19, 37.6, 2.4, '#e2e8f0');
	}],
	sign: [52, 32, (c) => {
		box(c, 1, 0, 50, 32, 4, '#2b1a04'); box(c, 2, 1, 48, 30, 3, grad(c, 1, 31, '#fde047', '#f59e0b'));
		words(c, 'سُر بخور', 26, 11.5, 10.5, '#2b1a04');
		c.save(); c.beginPath(); c.rect(2, 21, 48, 8); c.clip(); for (let x = -6; x < 60; x += 9) line(c, '#2b1a04', 3.4, x, 31, x + 10, 19); c.restore();
	}],
	ticket: [22, 18, (c) => {
		c.shadowColor = 'rgba(52,211,153,.9)'; c.shadowBlur = c.canvas.width / 9; box(c, 3.5, 4, 15, 10, 2.4, '#34d399'); c.shadowBlur = 0;
		box(c, 3.5, 4, 15, 10, 2.4, '#34d399'); rect(c, 3.5, 7, 15, 2.6, '#ecfdf5'); rect(c, 6, 11, 6, 1.2, '#065f46'); dot(c, 18.5, 9, 1.6, '#12403a');
	}],
	coffee: [40, 40, (c) => { const g = c.createRadialGradient(20, 20, 4, 20, 20, 20); g.addColorStop(0, 'rgba(251,191,36,.6)'); g.addColorStop(1, 'rgba(251,191,36,0)'); c.fillStyle = g; c.fillRect(0, 0, 40, 40); cup(c, 20, 20, 1.05); }],
};

let current = null;

export function mount(stage, api) {
	api.setRatio('16/9', '16/9');
	const L = listeners();
	const calm = api.reducedMotion;
	let s = null, raf = 0, last = 0, touch = null, held = false, dead = false;
	let k = 1, zoom = 1, W = MIN_W, top = 0, cache = new Map(); // device px per world px, visible width, world y offset
	const fx = Array.from({ length: 48 }, () => ({ on: 0 }));
	let fxI = 0;

	let cv = null;
	cv = createCanvas(stage, { vh: VH, onResize: () => layout() });
	const { ctx, view } = cv;
	cv.canvas.style.touchAction = 'none';
	cv.canvas.setAttribute('aria-label', 'کوروش در سکوی مترو می‌دود؛ بپر، سُر بخور و بلیت جمع کن');
	function layout() {
		if (!cv) return; // first fit() runs inside createCanvas()
		zoom = Math.min(1, view.vw / MIN_W);
		const nk = view.dpr * view.scale * zoom;
		if (nk !== k) { k = nk; cache = new Map(); }
		W = view.vw / zoom;
		top = (VH / zoom - VH) * 0.6; // narrow stage: spare height goes to the ceiling (60%) and the platform
		if (!raf) draw();
	}

	/** Draw sprite `name` with its top-left at world (x, y); painted once per size and argument. */
	const put = (name, x, y, arg = '') => {
		const key = name + arg, d = SPR[name];
		let c = cache.get(key);
		if (!c) {
			c = document.createElement('canvas');
			c.width = Math.ceil(d[0] * k); c.height = Math.ceil(d[1] * k);
			const g = c.getContext('2d');
			g.scale(c.width / d[0], c.height / d[1]); d[2](g, arg); // fill the last pixel column too
			cache.set(key, c);
		}
		ctx.drawImage(c, Math.round(x * k) / k, Math.round(y * k) / k, c.width / k, c.height / k); // whole device px: no seams between tiles
	};

	/* --- run state --- */
	const reset = () => {
		held = false; touch = null;
		fx.forEach((p) => { p.on = 0; });
		s = { t: 0, dist: 0, speed: 3.3, z: 0, vz: 0, ground: true, air: 0, slide: 0, want: 0, jump: 0, squash: 0, anim: 0, coffee: false, inv: 0, obs: [], tk: 0, items: [], next: 760, wave: 0, cof: SECTION * 2.2, station: 0, chain: 0, best: 0, pop: null, note: { t: `ایستگاه ${stName(0)}`, life: 2.2 }, train: null, rail: 0, shake: 0, die: 0, spin: 0, by: '', wait: 0 };
	};
	const score = () => Math.floor(s.dist / 4) + s.tk * 50;
	const hud = () => api.hud({ level: s.station + 1, levelLabel: 'ایستگاه', extra: fa(s.tk), extraLabel: 'بلیت' });
	const say = (t, life = 1.8) => { s.note = { t, life }; };
	const burst = (x, z, n, col, pow = 2) => {
		if (calm) n = Math.min(n, 3);
		for (; n--; ) { const p = fx[fxI++ % fx.length]; p.on = rand(18, 34); p.x = x + rand(-4, 4); p.z = z + rand(-3, 3); p.vx = rand(-pow, pow); p.vz = rand(0.2, pow * 1.4); p.c = col; p.r = rand(1.2, 2.6); }
	};

	/* --- track generator: every wave is passable, gaps are measured in seconds --- */
	const add = (kind, at, tip) => { s.obs.push({ k: kind, at, tip }); return at + KIND[kind].w; };
	const ticket = (at, z, g, n) => s.items.push({ at, z, g, n });
	const wave = () => {
		const lv = Math.min(1, s.station / 12), v = s.speed * 60, i = s.wave++, r = Math.random();
		let at = s.next, kind;
		if (i < 2) kind = ['gate', 'sign'][i];
		else if (r < 0.24) kind = 'gate';
		else if (r < 0.5) kind = 'sign';
		else if (r < 0.66) kind = 'box';
		else if (r < 0.8) kind = 'stack';
		else kind = r < 0.9 || s.station < 3 ? 'bench' : 'bag';
		const a = at, prize = i < 3 || Math.random() < 0.62, g = {};
		if (kind === 'stack') { add('box', at); at = add('stack', at + 24); } else at = add(kind, at, i < 2 ? kind : null);
		const mid = (a + at) / 2;
		if (prize) {
			if (kind === 'sign') [-20, 0, 20].forEach((d) => ticket(mid + d, 9, g, 3)); // the path under the sign…
			else if (kind === 'bench') [-28, 0, 28].forEach((d) => ticket(mid + d, 34, g, 3));
			else [-1, 0, 1].forEach((d) => ticket(mid + d * s.speed * 8, d ? 60 : 78, g, 3)); // …or the jump arc
		}
		// tighter pair from the third station on
		if (i > 4 && s.station > 1 && Math.random() < 0.18 + lv * 0.22 && kind !== 'bag') at = add(kind === 'sign' ? 'gate' : 'sign', at + v * (0.95 - lv * 0.13));
		const gap = v * (1.28 - lv * 0.34 + Math.random() * 0.5);
		if (at > s.cof && !s.coffee) { s.items.push({ at: at + gap / 2, z: 22, cup: true }); s.cof = at + SECTION * rand(3, 4.5); }
		else if (gap > v * 1.35 && Math.random() < 0.5) { const q = {}; [-18, 0, 18].forEach((d) => ticket(at + gap / 2 + d, 14, q, 3)); }
		s.next = at + gap;
	};
	const scr = (o) => HX + (o.at - s.dist) * (KIND[o.k].rush || 1);

	const finish = () => {
		dead = true;
		const m = Math.floor(s.dist / 10), chain = s.best > 4 ? ` · ${fa(s.best)} بلیت پشت‌سرهم` : '';
		const where = s.station ? `از تجریش تا ${stName(s.station)}` : 'هنوز در ایستگاه تجریش';
		api.over({ score: score(), meta: { summary: `${where} · ${fa(m)} متر · ${fa(s.tk)} بلیت${chain}. نکته: ${HINTS[s.by] || HINTS.gate}.` } });
	};
	const hit = (o, x) => {
		if (s.inv > 0) return;
		o.off = true;
		s.shake = 1;
		api.sfx('hurt');
		if (s.coffee) {
			s.coffee = false; s.inv = 1.5;
			burst(HX + 10, s.z + 20, 14, '#c2733a', 3); burst(x, s.z + 14, 6, '#fff7ed', 3);
			say('قهوه ریخت، ولی نجاتت داد!', 1.6);
			return;
		}
		s.by = o.k; s.die = 0.95; s.vz = 5; s.slide = 0; s.ground = false; s.note = null;
		burst(HX + 8, s.z + 16, 16, '#fda4af', 3.4);
	};

	const step = (f) => {
		const dt = f / 60;
		s.t += f;
		if (s.note && (s.note.life -= dt) <= 0) s.note = null;
		if (s.pop && (s.pop.life -= dt) <= 0) s.pop = null;
		if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 3);
		fx.forEach((p) => { if (p.on > 0) { p.on -= f; p.x += (p.vx - s.speed * 0.4) * f; p.z = Math.max(0, p.z + p.vz * f); p.vz -= 0.16 * f; } });
		if (s.train) { s.train.x -= (7 + s.speed * WALL) * f; if (s.train.x < -760) s.train = null; }
		// exact ballistic step
		const oldZ = s.z;
		if (!s.ground) { s.z += s.vz * f - 0.5 * G * f * f; s.vz -= G * f; }
		if (s.die) { // stumble, then the end screen
			s.speed *= Math.pow(0.9, f); s.dist += s.speed * f; s.spin += f * 0.11;
			if (s.z <= 0) { s.z = 0; s.vz = s.vz < -2 ? -s.vz * 0.35 : 0; }
			if ((s.die -= dt) <= 0) finish();
			return;
		}
		s.speed += (cruise(s.station) - s.speed) * Math.min(1, 0.02 * f);
		const dx = s.speed * f;
		s.dist += dx;
		s.anim = (s.anim + dx / 74) % 1;
		if (s.inv > 0) s.inv -= dt;
		if (s.squash > 0) s.squash = Math.max(0, s.squash - dt * 6);
		const st = Math.floor(s.dist / SECTION);
		if (st > s.station) {
			s.station = st;
			say(st % (LAST * 2) === LAST ? 'آخر خط! حالا برگرد سمت تجریش' : `ایستگاه ${stName(st)}`);
			api.sfx(DING); hud();
			if (st >= 2) api.unlock('st3'); // Tajrish is the first station
			if (st >= 7) api.unlock('st8');
		}
		// a train passes in the tunnel, once the station name is out of view
		if (!calm && !s.train && s.rail <= st && s.dist % SECTION > SECTION * 0.45) { s.rail = st + (Math.random() < 0.5 ? 1 : 2); s.train = { x: W + 10 }; }
		while (s.next < s.dist + AHEAD) wave();

		// floor under the feet + sign overhead
		let floor = 0, roof = false;
		s.obs.forEach((o) => {
			if (o.off) return;
			const d = KIND[o.k], x = scr(o);
			if (HX + HALF <= x || HX - HALF >= x + d.w) return;
			if (d.under) roof = true;
			else if (oldZ >= d.top - 6) floor = Math.max(floor, d.top);
		});
		if (s.ground) {
			if (s.z > floor + 0.5) { s.ground = false; s.vz = 0; s.air = 0; } // ran off an edge
			else s.z = floor;
		} else {
			s.air += dt;
			if (s.vz <= 0 && s.z <= floor) { s.z = floor; s.vz = 0; s.ground = true; s.squash = 1; burst(HX, floor, 4, 'rgba(203,213,255,.7)', 1.2); }
		}
		// input buffers
		if (s.jump > 0) {
			s.jump -= dt;
			if ((s.ground || (s.air < 0.09 && s.vz <= 0)) && !(roof && s.slide > 0)) { s.vz = JUMP; s.ground = false; s.air = 1; s.jump = s.slide = s.want = 0; api.sfx('jump'); burst(HX - 4, s.z, 4, 'rgba(203,213,255,.7)', 1.2); }
		}
		if (s.want > 0) {
			if (s.ground) { s.want = 0; s.slide = 0.62; api.sfx(SWISH); burst(HX - 6, s.z, 5, 'rgba(203,213,255,.7)', 1.4); }
			else { s.want -= dt; s.vz = Math.min(s.vz, -8); } // ↓ in the air = drop fast, then slide
		}
		if (s.slide > 0) { s.slide -= dt; if (s.slide <= 0 && (roof || (held && s.ground))) s.slide = 0.03; }

		// collisions
		const h = s.slide > 0 ? LOW : STAND;
		for (const o of s.obs) {
			const d = KIND[o.k], x = scr(o);
			if (o.off || HX + HALF <= x || HX - HALF >= x + d.w) continue;
			if (s.z < d.top - 3 && s.z + h > (d.under || 0)) { hit(o, x); if (s.die) return; }
		}
		s.obs = s.obs.filter((o) => scr(o) > -180);
		s.items = s.items.filter((t) => {
			const x = t.at - s.dist;
			if (Math.abs(x) < 14 && t.z > s.z - 6 && t.z < s.z + h + 10) {
				if (t.cup) { s.coffee = true; api.sfx('level'); api.unlock('coffee'); say('قهوه گرفتی: یک برخورد بخشیده می‌شود'); burst(HX, t.z, 10, '#fbbf24'); return false; }
				s.tk++; s.chain++; s.best = Math.max(s.best, s.chain);
				api.sfx('coin'); hud(); burst(HX + 6, t.z, 4, '#6ee7b7');
				if (s.tk >= 50) api.unlock('tickets50');
				if ((t.g.got = (t.g.got || 0) + 1) === t.n) s.pop = { t: `+${fa(t.n * 50)}`, life: 0.8, z: t.z };
				return false;
			}
			if (x < -20 && !t.cup && !t.miss) { t.miss = true; s.chain = 0; }
			return x > -HX - 20;
		});
		const now = score();
		api.setScore(now);
		if (now >= 5000) api.unlock('s5k');
	};

	/* --- drawing --- */
	const strip = (name, w, off, y) => { for (let x = -(((off % w) + w) % w); x < W; x += w) put(name, x, y); };
	const chip = (t, x, y, px, bg, col) => { // css px, centred
		ctx.font = `900 ${px}px ${FONT}`;
		const w = ctx.measureText(t).width + px * 1.7, h = px * 2, l = Math.max(6, Math.min(view.w - w - 6, x - w / 2));
		box(ctx, l, y - h / 2, w, h, h / 2, bg);
		words(ctx, t, l + w / 2, y + px * 0.08, px, col);
	};
	function draw() {
		if (!view.w) return;
		const d = s ? s.dist : 0, q = s && !calm ? s.shake * s.shake * 4 : 0;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		rect(ctx, 0, 0, cv.canvas.width, cv.canvas.height / 2, '#090e22');
		rect(ctx, 0, cv.canvas.height / 2, cv.canvas.width, cv.canvas.height / 2, '#26315f');
		ctx.setTransform(k, 0, 0, k, Math.round(q * Math.sin((s ? s.t : 0) * 1.9) * k), Math.round(top * k));

		// back wall: dark tunnel, lit station halls
		const off = d * WALL - HX, cyc = SECTION * WALL;
		strip('tunnel', 180, off, 20);
		for (let n = Math.max(0, Math.floor((off - 480) / cyc)); n * cyc - 80 < off + W; n++) {
			const x = n * cyc - 80 - off;
			if (x < -500) continue;
			for (let i = 0; i < 4; i++) put('hall', x + i * 120 - (i ? 0.3 * i : 0), 20);
			put('pillar', x - 8, 20); put('pillar', x + 470, 20);
			put('name', x + 176, 58, stIndex(n));
			[60, 136, 330, 352, 420].forEach((p, i) => put('folk', x + p, 85, (i + n) % 3));
		}
		strip('floor', 48, d, 128);
		if (s && s.train) for (let i = 0; i < 3; i++) put('wagon', s.train.x + i * 242, 52, i ? 0 : 1);
		strip('ceil', 150, d * 0.9, -1);
		if (!s) { put('hero', HX - 36, GROUND - 52, 'ci'); return; }

		// platform
		s.items.forEach((t) => {
			const x = HX + t.at - d;
			if (x > W + 20 || t.miss) return;
			const bob = calm ? 0 : Math.sin((s.t + t.at) / 9) * 1.6;
			if (t.cup) put('coffee', x - 20, GROUND - t.z - 20 + bob); else put('ticket', x - 11, GROUND - t.z - 9 + bob);
		});
		s.obs.forEach((o) => {
			const x = scr(o), a = o.k;
			if (x > W + 10) return;
			if (o.off && !s.die) return;
			if (a === 'sign') { rect(ctx, x + 7, -top - 2, 2.4, 118 + top, '#6d7dba'); rect(ctx, x + 38.6, -top - 2, 2.4, 118 + top, '#6d7dba'); put('sign', x - 2, GROUND - 24 - 32); return; }
			box(ctx, x - 2, GROUND - 1.5, KIND[a].w + 4, 4, 2, 'rgba(5,8,24,.45)');
			if (a === 'gate') put('gate', x - 4, GROUND - 33);
			else if (a === 'bench') put('bench', x - 2, GROUND - 22);
			else if (a === 'bag') put('bag', x - 3, GROUND - 39);
			else { put('box', x - 2, GROUND - 24); if (a === 'stack') put('box', x - 2, GROUND - 46); }
		});

		// hero
		if (!(s.inv > 0 && Math.floor(s.inv * 9) % 2)) {
			const y = GROUND - s.z, hold = s.coffee ? 'c' : 'n';
			const sh = 1 - Math.min(0.6, s.z / 120);
			ctx.fillStyle = 'rgba(5,8,24,.42)'; ctx.beginPath(); ctx.ellipse(HX, GROUND + 1.5, 13 * sh, 2.6 * sh, 0, 0, 7); ctx.fill();
			if (s.coffee) { ctx.strokeStyle = `rgba(251,191,36,${(0.55 + (calm ? 0 : Math.sin(s.t / 10) * 0.2)).toFixed(2)})`; ctx.lineWidth = 1.8; ctx.beginPath(); if (s.slide > 0) ctx.ellipse(HX - 6, y - 10, 27, 15, 0, 0, 7); else ctx.ellipse(HX, y - 21, 18, 27, 0, 0, 7); ctx.stroke(); }
			ctx.save();
			ctx.translate(HX, y);
			if (s.die) { ctx.translate(0, -14); ctx.rotate(-Math.min(1.45, s.spin)); ctx.translate(0, 14); }
			else if (s.squash > 0 && !calm && !(s.slide > 0)) ctx.scale(1 + s.squash * 0.08, 1 - s.squash * 0.09);
			put('hero', -36, -52, hold + (s.die ? 'j' : s.slide > 0 ? 's' : !s.ground ? 'j' : s.wait > 0 ? 'i' : Math.floor(s.anim * 12)));
			ctx.restore();
		}
		fx.forEach((p) => { if (p.on > 0) { ctx.globalAlpha = Math.min(1, p.on / 14); dot(ctx, p.x, GROUND - p.z, p.r, p.c); } });
		ctx.globalAlpha = 1;
		overlay();
	}
	/** HUD in css px so the text keeps a readable size on every stage. */
	const overlay = () => {
		const u = view.scale * zoom, X = (x) => x * u, Y = (z) => (GROUND - z + top) * u;
		ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
		const px = Math.max(13, Math.min(18, view.w / 56)), m = px * 1.1;
		// line map: this station → next one
		const w = Math.min(view.w - 24, px * 27), l = (view.w - w) / 2, y = m + px * 0.6;
		box(ctx, l, y - px * 1.05, w, px * 2.1, px, '#0b1130');
		words(ctx, stName(s.station), l + px * 8.4, y + 1, px, '#fff', 'right');
		words(ctx, stName(s.station + 1), l + w - px * 8.4, y + 1, px, '#aab6e6', 'left', 700);
		const a = l + px * 9.4, b = l + w - px * 9.4, c = a + (b - a) * ((s.dist % SECTION) / SECTION);
		line(ctx, '#3a4886', 3, a, y, b, y); line(ctx, '#fb7185', 3, a, y, c, y);
		dot(ctx, b, y, 4, '#aab6e6'); dot(ctx, c, y, 5.5, '#fff'); dot(ctx, c, y, 3, '#f43f5e');
		if (s.note) { ctx.globalAlpha = Math.min(1, s.note.life * 3); chip(s.note.t, view.w / 2, y + px * 2.9, px * 1.15, '#fff', '#111838'); ctx.globalAlpha = 1; }
		// first gate and first sign explain themselves
		s.obs.forEach((o) => { const x = scr(o); if (o.tip && !s.die && x < W - 20 && x > HX + 14) { const yy = Y(o.tip === 'sign' ? -11 : 98); chip(TIPS[o.tip][api.touch ? 0 : 1], X(x + KIND[o.k].w / 2), yy, px * 1.05, '#fb7185', '#1a0710'); } });
		if (s.pop) { ctx.globalAlpha = Math.min(1, s.pop.life * 3); words(ctx, s.pop.t, X(HX + 30), Y(s.pop.z + 14 + (0.8 - s.pop.life) * 26), px * 1.35, '#6ee7b7', 'center', 900, 'ltr'); ctx.globalAlpha = 1; }
		if (s.wait > 0) dot(ctx, view.w / 2, view.h * 0.45, px * 4, 'rgba(9,14,34,.85)');
		if (s.wait > 0) words(ctx, fa(Math.ceil(s.wait / 0.5)), view.w / 2, view.h * 0.46, px * 5, '#fff');
	};

	/* --- loop --- */
	const tick = (now) => {
		raf = 0;
		if (!s || dead) return;
		const f = Math.min(3, Math.max(0, (now - last) / 1000) * 60);
		last = now;
		// touch: a short hold without a swipe is a jump too
		if (touch && !touch.done && now - touch.t > 90) { touch.done = true; s.jump = 0.15; }
		if (s.wait > 0) s.wait -= f / 60; else step(f);
		if (!dead) draw();
		if (!dead) raf = requestAnimationFrame(tick);
	};
	const stop = () => { cancelAnimationFrame(raf); raf = 0; held = false; touch = null; };
	const loop = () => { stop(); last = performance.now(); raf = requestAnimationFrame(tick); };

	/* --- input --- */
	const live = () => api.running && s && !dead && !s.die && !(s.wait > 0);
	const jump = () => { s.jump = 0.15; s.want = 0; };
	const duck = () => { s.want = 0.5; s.jump = 0; held = true; };
	L.on(window, 'keydown', (e) => {
		const up = ['Space', 'ArrowUp', 'KeyW'].includes(e.code);
		if (!api.running || !s || (!up && e.code !== 'ArrowDown' && e.code !== 'KeyS')) return;
		e.preventDefault();
		if (!e.repeat && live()) (up ? jump : duck)();
	});
	L.on(window, 'keyup', (e) => { if (e.code === 'ArrowDown' || e.code === 'KeyS') held = false; });
	L.on(cv.canvas, 'pointerdown', (e) => {
		if (!live() || e.button > 0) return;
		held = false;
		if (e.pointerType === 'mouse') return jump();
		if (touch && !touch.done) jump(); // second thumb before the first one was decided
		touch = { id: e.pointerId, y: cv.toWorld(e.clientX, e.clientY).y, t: performance.now(), done: false };
	});
	L.on(cv.canvas, 'pointermove', (e) => { // decided while the finger is still moving; toWorld() follows the rotated stage
		if (!touch || touch.id !== e.pointerId || touch.swiped || !live()) return;
		const dy = (cv.toWorld(e.clientX, e.clientY).y - touch.y) * view.scale;
		if (dy > 16) { touch.swiped = touch.done = true; duck(); } else if (dy < -16 && !touch.done) { touch.swiped = touch.done = true; jump(); }
	});
	const lift = (e) => {
		if (!touch || touch.id !== e.pointerId) return;
		if (!touch.done && e.type === 'pointerup' && live()) jump();
		touch = null; held = false;
	};
	L.on(cv.canvas, 'pointerup', lift);
	L.on(cv.canvas, 'pointercancel', lift);

	layout();
	loadFont().then(() => { cache = new Map(); if (current === inst && !raf) draw(); });
	const inst = {
		start() { reset(); dead = false; api.setScore(0); hud(); loop(); },
		pause: stop,
		resume() { if (s && !dead) { s.wait = 1.5; loop(); } },
		destroy() { stop(); L.off(); cv.destroy(); cache.clear(); },
		serialize: () => (s && !dead && !s.die && s.dist > 400 ? { d: Math.round(s.dist), tk: s.tk, c: s.coffee ? 1 : 0, b: s.best } : null),
		restore(o) {
			reset(); dead = false;
			s.dist = Math.max(0, +o.d || 0); s.tk = Math.max(0, +o.tk || 0); s.coffee = !!o.c; s.best = +o.b || 0;
			s.station = Math.floor(s.dist / SECTION); s.wave = 9; s.rail = s.station + 1; s.next = s.dist + AHEAD; s.cof = s.dist + SECTION * 3;
			s.speed = cruise(s.station); s.note = null;
			hud(); draw();
		},
		get debug() { return s; },
	};
	stage.kmprDebug = inst; // read-only QC hook
	current = inst;
	return inst;
}
export function destroy() { current && current.destroy(); current = null; }
