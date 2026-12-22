/**
 * «تاکسی تهران» — a yellow taxi in evening traffic, seen from behind. Three lanes: change lane to avoid cars, buses
 * and potholes, drive past the kerb to pick up passengers, grab fuel to repair a dent. 3 crashes = game over.
 * Controls: ← → / A D, tap a side, or swipe (one lane per swipe step).
 *
 * World model: everything has `d`, the travelled distance at which it reaches the taxi, and `r`, its closing speed
 * relative to the road (parked things 1, traffic 0.7). Its place is always z = (d - dist) * r, so motion does not
 * depend on frame rate or stage size, and the planner can reason about fairness in plain distance.
 * Screen: k = F / (F + z) is the perspective scale (1 at the taxi). x is counted in lanes (-1, 0, 1).
 * All artwork is painted once into sprites (100 art units = one lane) and only blitted per frame.
 */
import { CATALOG } from '../catalog.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { fa, listeners, rand, pick, clamp, lerp, loadFont, FONT } from '../lib/util.js';

export const achievements = CATALOG['tehran-taxi'].achievements;

const VH = 320, HY = 108, PY = 278, F = 170, FAR = 1000;
const TRAFFIC = 0.7;
const BEAM = 0.42; // perspective scale where the headlights fade out
const DISTRICT = 3000; // distance units (10 = 1 m on the meter)
const PLACES = ['میدان ولیعصر', 'میدان انقلاب', 'میدان آزادی', 'پل همت', 'میدان ونک', 'پارک‌وی', 'میدان تجریش'];
const CALLS = ['مستقیم!', 'دربست!', 'تجریش!', 'ونک!', 'انقلاب!', 'آزادی!'];
const LAT = { car: 0.56, nissan: 0.56, bus: 0.58, moto: 0.42, hole: 0.45 }; // lateral hit distance, in lanes
const LEN = { car: 45, nissan: 48, bus: 60, moto: 34, hole: 18 };
const TIPS = {
	car: 'آخرین تصادف با سواری بود؛ دو ماشین جلوتر را نگاه کن.',
	nissan: 'نیسان آبی یک‌دفعه می‌پیچد؛ وقتی چراغش چشمک می‌زند، به لاین کناری‌اش نرو.',
	bus: 'اتوبوس دید را می‌گیرد؛ زودتر از لاینش بیرون برو.',
	moto: 'پیک موتوری ناگهان لاین عوض می‌کند؛ چشمک نارنجی را ببین.',
	hole: 'چاله بین دو مخروط نارنجی است؛ از دور دنبال مخروط بگرد.',
};
// dusk → night → dawn
const SKIES = [
	{ sky: ['#141a3c', '#4a3767', '#d98362'], far: '#352f58', near: '#1b2044', city: '#161a3a', ground: '#1a2140', walk: ['#474c70', '#3e4366'], road: '#272d4a', disc: ['#ffd9a0', 0.24, 0.72, 13] },
	{ sky: ['#070c20', '#0f1b3d', '#28406f'], far: '#1a2a52', near: '#101b3a', city: '#0b142e', ground: '#0e1730', walk: ['#333d5e', '#2b3553'], road: '#1c243d', disc: ['#e8eeff', 0.22, 0.4, 8] },
	{ sky: ['#1c3059', '#4c6f9c', '#efc6a4'], far: '#5a7098', near: '#33496f', city: '#273a5e', ground: '#253a52', walk: ['#66758f', '#5b6a85'], road: '#333e58', disc: ['#fff0cf', 0.76, 0.74, 12] },
];
let current = null;

/* ---------- artwork: origin = ground centre, y grows upwards from it as negative numbers, 100 = one lane ---------- */
const rr = (g, x, y, w, h, r, fill) => {
	g.fillStyle = fill;
	g.beginPath();
	g.roundRect(x, y, w, h, r);
	g.fill();
};
const oval = (g, x, y, rx, ry, fill) => {
	g.fillStyle = fill;
	g.beginPath();
	g.ellipse(x, y, rx, ry, 0, 0, 7);
	g.fill();
};
const poly = (g, pts, fill) => {
	g.fillStyle = fill;
	g.beginPath();
	for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
	g.fill();
};
const glow = (g, x, y, r, rgb, a = 0.55) => {
	const c = g.createRadialGradient(x, y, 0, x, y, r);
	c.addColorStop(0, `rgba(${rgb},${a})`);
	c.addColorStop(1, `rgba(${rgb},0)`);
	g.fillStyle = c;
	g.fillRect(x - r, y - r, r * 2, r * 2);
};
const label = (g, t, x, y, size, fill, font = FONT) => {
	g.font = `900 ${size}px ${font}`;
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	g.fillStyle = fill;
	g.fillText(t, x, y);
};
const tail = (g, x, y, w, h) => {
	glow(g, x + w / 2, y + h / 2, 17, '255,70,70');
	rr(g, x, y, w, h, 3, '#ff4b4b');
	rr(g, x + 2, y + 2, w - 4, h / 3, 1.5, '#ffb3a6');
};
const plate = (g, y) => {
	rr(g, -13, y, 26, 8, 1.5, '#f4f6fb');
	rr(g, -13, y, 5, 8, 1.5, '#2453b8');
	rr(g, -5, y + 3, 15, 2, 0.5, '#1c2440');
};
const wheels = (g, x = 34) => {
	oval(g, 0, 0, x + 9, 7, 'rgba(4,8,20,.45)');
	rr(g, -x, -14, 14, 15, 4, '#090d1b');
	rr(g, x - 14, -14, 14, 15, 4, '#090d1b');
};
const sedan = (g, c, dark, taxi) => {
	wheels(g);
	poly(g, [-25, -64, 25, -64, 34, -38, -34, -38], dark);
	rr(g, -25, -67, 50, 7, 5, c);
	poly(g, [-22, -60, 22, -60, 29, -41, -29, -41], '#16233f');
	poly(g, [-22, -60, -4, -60, -14, -41, -29, -41], 'rgba(170,205,255,.28)');
	rr(g, -37, -43, 74, 34, 9, c);
	rr(g, -35, -42, 70, 5, 4, 'rgba(255,255,255,.28)');
	rr(g, -37, -17, 74, 9, 4, '#141b30');
	if (taxi) {
		for (let i = 0; i < 12; i++) rr(g, -21 + i * 3.5, i % 2 ? -34 : -30.5, 3.5, 3.5, 0, '#1a1c2b');
		glow(g, 0, -74, 24, '255,225,140', 0.5);
		rr(g, -17, -78, 34, 12, 3, '#fff3c9');
		label(g, 'TAXI', 0, -71.4, 9, '#20243a', 'Arial, sans-serif');
	}
	tail(g, -35, -35, 13, 9);
	tail(g, 22, -35, 13, 9);
	plate(g, -25);
};
const ART = {
	taxi: [120, 104, (g) => sedan(g, '#ffbf1f', '#c98a08', 1)],
	car0: [100, 80, (g) => sedan(g, '#e6ebf5', '#9eaac2')],
	car1: [100, 80, (g) => sedan(g, '#27b0a2', '#167468')],
	car2: [100, 80, (g) => sedan(g, '#d5475f', '#8c2940')],
	car3: [100, 80, (g) => sedan(g, '#8b97b3', '#59647e')],
	nissan: [104, 96, (g) => {
		wheels(g, 37);
		rr(g, -29, -72, 58, 30, 6, '#1f55b5');
		rr(g, -23, -67, 46, 17, 3, '#16233f');
		// load of watermelons
		[-25, -9, 8, 24].forEach((x, i) => {
			oval(g, x, -49 - (i % 2) * 3, 10, 9, '#2f8f4e');
			oval(g, x, -49 - (i % 2) * 3, 3, 9, '#1c6438');
		});
		rr(g, -39, -46, 78, 34, 4, '#3b82f0');
		rr(g, -35, -42, 70, 4, 2, 'rgba(255,255,255,.35)');
		rr(g, -21, -34, 42, 2, 1, '#2563c9');
		tail(g, -37, -36, 9, 15);
		tail(g, 28, -36, 9, 15);
		plate(g, -24);
		rr(g, -39, -14, 78, 6, 2, '#141b30');
	}],
	bus: [108, 136, (g) => {
		wheels(g, 40);
		rr(g, -43, -122, 86, 114, 9, '#d23a50');
		rr(g, -43, -122, 86, 8, 6, '#ee6a78');
		rr(g, -35, -98, 70, 38, 6, '#16233f');
		poly(g, [-33, -96, -8, -96, -22, -62, -33, -62], 'rgba(170,205,255,.22)');
		rr(g, -24, -114, 48, 13, 3, '#11172a');
		label(g, 'BRT', 0, -107, 11, '#ffc24a', 'Arial, sans-serif');
		rr(g, -43, -53, 86, 7, 0, '#f4f6fb');
		for (let i = 0; i < 4; i++) rr(g, -20, -40 + i * 4, 40, 2, 1, '#8f2136');
		tail(g, -40, -40, 12, 16);
		tail(g, 28, -40, 12, 16);
		rr(g, -43, -18, 86, 9, 4, '#141b30');
	}],
	moto: [64, 92, (g) => {
		oval(g, 0, 0, 20, 5, 'rgba(4,8,20,.45)');
		rr(g, -5, -24, 10, 25, 5, '#090d1b');
		rr(g, -20, -40, 40, 4, 2, '#3a4564');
		rr(g, -14, -62, 28, 26, 8, '#3f4c78');
		oval(g, 0, -70, 10, 11, '#f0f3fa');
		rr(g, -10, -73, 20, 5, 2, '#25304f');
		rr(g, -17, -54, 34, 28, 4, '#ff7a3d');
		rr(g, -17, -54, 34, 5, 3, '#ffa471');
		label(g, 'پیک', 0, -39, 13, '#fff');
		tail(g, -5, -24, 10, 6);
	}],
	hole: [96, 46, (g) => {
		oval(g, 0, -6, 34, 9, '#4d5878');
		oval(g, 0, -5, 30, 7, '#060a16');
		[-36, 36].forEach((x) => {
			rr(g, x - 9, -7, 18, 5, 2, '#c94d1c');
			poly(g, [x - 2, -38, x + 2, -38, x + 7, -6, x - 7, -6], '#ff7a2f');
			poly(g, [x - 3.4, -27, x + 3.4, -27, x + 5, -18, x - 5, -18], '#fff4e6');
		});
	}],
	fuel: [90, 84, (g) => {
		glow(g, 0, -38, 42, '80,235,170', 0.5);
		rr(g, -18, -60, 36, 42, 6, '#23c383');
		rr(g, -14, -68, 16, 11, 3, '#178a5d');
		rr(g, 6, -66, 8, 8, 2, '#0f6b47');
		rr(g, -4, -52, 8, 26, 2, '#fff');
		rr(g, -13, -43, 26, 8, 2, '#fff');
	}],
	tree: [150, 206, (g) => {
		oval(g, 0, 0, 34, 6, 'rgba(4,8,20,.3)');
		poly(g, [-5, -92, 5, -92, 9, 0, -9, 0], '#57475a');
		oval(g, 0, -118, 60, 50, '#1b5650');
		oval(g, -16, -142, 42, 38, '#236c5e');
		oval(g, 22, -132, 36, 32, '#287a67');
		oval(g, -10, -156, 24, 18, '#37937a');
	}],
	lamp: [120, 250, (g) => {
		rr(g, -3, -226, 6, 226, 3, '#6a7597');
		rr(g, -3, -228, 48, 5, 2, '#6a7597');
		glow(g, 38, -218, 28, '255,222,150', 0.8);
		rr(g, 26, -224, 24, 6, 3, '#fff0c4');
	}],
	shop: [190, 300, (g) => {
		rr(g, -90, -290, 180, 290, 4, '#28315a');
		for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) rr(g, -78 + x * 41, -276 + y * 56, 30, 38, 3, (x * 3 + y * 5) % 7 < 2 ? '#f2c47c' : '#3a4674');
		rr(g, -82, -88, 164, 88, 3, '#dfa96b');
		rr(g, -74, -80, 62, 56, 3, '#f7d79b');
		rr(g, 12, -80, 62, 56, 3, '#f7d79b');
		rr(g, -6, -88, 12, 88, 0, '#28315a');
		for (let i = 0; i < 8; i++) rr(g, -90 + i * 22.5, -108, 22.5, 25, [0, 0, 8, 8], i % 2 ? '#f4f6fb' : '#d5475f');
	}],
};
const person = (coat, scarf, skin, woman) => (g) => {
	oval(g, 0, -1, 34, 7, 'rgba(255,191,31,.28)');
	g.strokeStyle = '#ffbf1f';
	g.lineWidth = 2.5;
	g.beginPath();
	g.ellipse(0, -1, 34, 7, 0, 0, 7);
	g.stroke();
	rr(g, -9, -24, 7, 24, 3, '#1c2542');
	rr(g, 2, -24, 7, 24, 3, '#1c2542');
	rr(g, -14, woman ? -60 : -56, 28, woman ? 45 : 36, 9, coat);
	// raised arm towards the road (sprites are mirrored for the right kerb)
	g.strokeStyle = coat;
	g.lineCap = 'round';
	g.lineWidth = 8;
	g.beginPath();
	g.moveTo(11, -50);
	g.lineTo(28, -76);
	g.stroke();
	oval(g, 30, -80, 5, 5, skin);
	if (woman) oval(g, 0, -69, 13, 14, scarf);
	oval(g, 0, -69, 9.5, 10.5, skin);
	if (!woman) rr(g, -10.5, -81, 21, 10, 6, scarf);
	else rr(g, -9, -80, 18, 6, 4, scarf);
};
ART.man = [84, 100, person('#5fa8ff', '#2a2036', '#f0c09a', false)];
ART.woman = [84, 100, person('#e879c0', '#7b5cff', '#f3cba8', true)];
const PEOPLE = ['man', 'woman'];

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const calm = api.reducedMotion;
	const L = listeners();
	const parts = new Particles(120), floats = new FloatTexts(), shake = new Shake(!calm);
	let s = null, dead = false, sprites = {}, skies = [], fog = null, beam = null, LW = 50, cam = 0, resKey = '';

	const mk = (w, h, k, paint) => {
		const c = document.createElement('canvas');
		c.width = Math.max(1, Math.ceil(w * k));
		c.height = Math.max(1, Math.ceil(h * k));
		const g = c.getContext('2d');
		g.scale(k, k);
		g.direction = 'rtl';
		paint(g);
		return c;
	};
	/** Sprites are painted on first use at the size they have beside the taxi. */
	const sprite = (name) => {
		if (sprites[name]) return sprites[name];
		const gate = name.startsWith('gate:');
		const [w, h, paint] = gate ? [400, 200, (g) => gateArt(g, name.slice(5))] : ART[name];
		const img = mk(w, h, ((LW * 1.15) / 100) * view.scale * view.dpr, (g) => {
			g.translate(w / 2, h - 8);
			paint(g);
		});
		return (sprites[name] = { img, w, h });
	};
	const gateArt = (g, name) => {
		rr(g, -192, -180, 7, 180, 2, '#7c88ab');
		rr(g, 185, -180, 7, 180, 2, '#7c88ab');
		rr(g, -192, -172, 384, 7, 2, '#7c88ab');
		rr(g, -112, -188, 224, 66, 9, '#eef3fb');
		rr(g, -108, -184, 216, 58, 7, '#157a55');
		label(g, name, 0, -153, 34, '#fff');
	};
	/** One backdrop per time of day: sky, Alborz, Milad tower, Azadi arch and city lights. */
	const paintSky = (P) => (g) => {
		const w = view.vw + 40, X = (f) => 20 + f * view.vw;
		let c = g.createLinearGradient(0, 0, 0, HY);
		P.sky.forEach((v, i) => c.addColorStop(i / 2, v));
		g.fillStyle = c;
		g.fillRect(0, 0, w, HY + 2);
		const [dc, dx, dy, dr] = P.disc;
		glow(g, X(dx), dy * HY, dr * 4, '255,226,180', 0.35);
		oval(g, X(dx), dy * HY, dr, dr, dc);
		// mountains: fixed profile, repeated on wide screens
		const ridge = [0, 30, 26, 46, 44, 36, 66, 62, 88, 40, 112, 52, 140, 24, 170, 42, 200, 30];
		for (let o = -10; o < w; o += 200) {
			const pts = [o, HY + 2];
			for (let i = 0; i < ridge.length; i += 2) pts.push(o + ridge[i], HY - ridge[i + 1]);
			pts.push(o + 200, HY + 2);
			poly(g, pts, P.far);
			poly(g, [o + 66, HY - 62, o + 75, HY - 53, o + 69, HY - 55, o + 64, HY - 50, o + 59, HY - 55, o + 56, HY - 53], 'rgba(255,255,255,.55)');
			poly(g, [o + 112, HY - 52, o + 120, HY - 44, o + 113, HY - 46, o + 107, HY - 43, o + 104, HY - 48], 'rgba(255,255,255,.4)');
		}
		for (let x = 0, i = 0; x < w; i++) {
			const bw = 9 + ((i * 7) % 11), bh = 9 + ((i * 13) % 17);
			rr(g, x, HY - bh, bw + 0.5, bh + 2, 0, i % 2 ? P.near : P.city);
			for (let j = 0; j < 4; j++) if ((i * 5 + j * 3) % 4 < 2) rr(g, x + 2 + (j % 2) * 4, HY - bh + 3 + (j >> 1) * 5, 1.6, 2, 0, 'rgba(255,214,140,.75)');
			x += bw;
		}
		const m = X(0.68), a = X(0.3);
		poly(g, [m - 1.6, HY - 58, m + 1.6, HY - 58, m + 3.4, HY, m - 3.4, HY], P.city);
		poly(g, [m - 6, HY - 63, m + 6, HY - 63, m + 2.4, HY - 53, m - 2.4, HY - 53], P.city);
		rr(g, m - 4.5, HY - 67, 9, 4, 1.5, P.city);
		rr(g, m - 0.6, HY - 86, 1.2, 20, 0, P.city);
		rr(g, m - 5.4, HY - 62, 10.8, 1.3, 0, '#ffd58a');
		oval(g, m, HY - 86, 1.2, 1.2, '#ff5d5d');
		g.fillStyle = '#dfe4f2';
		g.beginPath();
		g.moveTo(a - 14, HY);
		g.quadraticCurveTo(a - 6, HY - 8, a - 6.5, HY - 23);
		g.lineTo(a + 6.5, HY - 23);
		g.quadraticCurveTo(a + 6, HY - 8, a + 14, HY);
		g.lineTo(a + 7, HY);
		g.quadraticCurveTo(a + 4, HY - 13, a, HY - 14);
		g.quadraticCurveTo(a - 4, HY - 13, a - 7, HY);
		g.fill();
	};
	const build = () => {
		LW = Math.min(view.vw * 0.3, 92);
		// phones resize in many small steps (address bar): repaint only when the size really changed
		const key = [LW, view.scale, view.dpr, view.vw].map((v) => v.toFixed(2)).join();
		if (key === resKey) return;
		resKey = key;
		sprites = {};
		skies = [];
		fog = mk(4, 60, 1, (g) => {
			const c = g.createLinearGradient(0, 0, 0, 60);
			c.addColorStop(0, 'rgba(150,165,215,.5)');
			c.addColorStop(1, 'rgba(150,165,215,0)');
			g.fillStyle = c;
			g.fillRect(0, 0, 4, 60);
		});
		beam = ctx.createLinearGradient(0, yAt(1), 0, yAt(BEAM));
		beam.addColorStop(0, 'rgba(255,236,180,.34)');
		beam.addColorStop(1, 'rgba(255,236,180,0)');
	};
	const skyAt = (i) => (skies[i] ||= mk(view.vw + 40, HY + 2, view.scale * Math.min(view.dpr, 2), paintSky(SKIES[i])));

	let cvReady = false;
	const cv = createCanvas(stage, {
		vh: VH,
		onResize: () => {
			// first call comes from inside createCanvas, before `cv` exists
			if (!cvReady) return;
			build();
			if (!loop.running) draw();
		},
	});
	const { ctx, view } = cv;
	cv.canvas.style.touchAction = 'none';
	cv.canvas.setAttribute('aria-label', 'تاکسی زرد در خیابان سه‌لاینه تهران');

	/* ---------- rules ---------- */
	const speedAt = (dist) => 210 + 300 * (1 - Math.exp(-dist / 9500));
	const fresh = () => ({ t: 0, dist: 0, slow: 1, lane: 0, x: 0, lives: 3, inv: 0, items: [], fare: 0, bonus: 0, streak: 0, top: 0, near: 0, score: 0, plan: 430, path: 0, fareAt: 700, fuelAt: 3400, gate: 1, dying: 0, by: '', rows: 0 });
	const hud = () => {
		api.hud({ lives: s.lives, extra: fa(s.fare), extraLabel: 'مسافر' });
	};
	/**
	 * Plan the next row of traffic. Fairness: a row blocks at most two lanes, and the gap to the next one is at least
	 * 0.72 s of driving — time for two lane changes and a reaction — so there is always a way through.
	 */
	const planRow = () => {
		const at = s.plan, v = speedAt(at), hard = clamp(at / 16000, 0, 1);
		const gap = v * lerp(1.45, 0.74, Math.sqrt(hard)) + rand(0, 90);
		const lanes = [-1, 0, 1];
		// usually block the lane that was open last time, so sitting still never works
		const first = Math.random() < 0.7 ? s.path : pick(lanes);
		const block = [first];
		if (s.rows > 2 && Math.random() < lerp(0.2, 0.62, hard)) block.push(pick(lanes.filter((l) => l !== first)));
		const open = lanes.filter((l) => !block.includes(l));
		block.forEach((lane, i) => {
			const r = Math.random();
			let kind = 'car';
			if (at > 900 && r < 0.17) kind = 'hole';
			else if (at > 1500 && r < 0.36) kind = 'bus';
			else if (at > 2600 && r < 0.36 + lerp(0.12, 0.3, hard)) kind = Math.random() < 0.6 ? 'nissan' : 'moto';
			const it = { kind, lane, x: lane, from: lane, d: at + (i ? rand(0, 24) : 0), r: kind === 'hole' ? 1 : TRAFFIC, img: kind === 'car' ? 'car' + Math.floor(Math.random() * 4) : kind, z: 0, near: 0, hit: 0 };
			// lane changers start beside their target, only from a lane that is open in this row
			if (kind === 'nissan' || kind === 'moto') {
				const side = open.filter((l) => Math.abs(l - lane) === 1);
				if (side.length) it.from = it.x = pick(side);
			}
			s.items.push(it);
		});
		s.path = pick(open);
		s.rows++;
		const outer = open.filter((l) => l);
		if (at >= s.fareAt && outer.length) {
			const lane = pick(outer);
			s.items.push({ kind: 'fare', lane, x: lane * 1.76, d: at, r: 1, img: pick(PEOPLE), z: 0 });
			s.fareAt = at + rand(420, 760) + Math.min(at / 40, 450);
		}
		if (at >= s.fuelAt) {
			s.items.push({ kind: 'fuel', lane: s.path, x: s.path, d: at + gap * 0.45, r: 1, img: 'fuel', z: 0 });
			s.fuelAt = at + (s.lives < 3 ? rand(2400, 3400) : rand(4200, 6000));
		}
		s.plan = at + gap;
	};
	const say = (x, y, text, color, px = 19) => floats.add(x, y, text, color, px / view.scale);
	const laneX = (x, k = 1) => view.vw / 2 + (x - cam) * LW * k;
	const burst = (x, y, color, n) => parts.burst(x, y, { n: calm ? n >> 1 : n, color, speed: 110, size: 3.4, gravity: 170, life: 0.6 });

	const move = (dir) => {
		if (!s || s.dying || !api.running) return;
		const to = clamp(s.lane + dir, -1, 1);
		if (to === s.lane) return;
		// leaving a lane at the last moment, right behind a vehicle, is a near miss («لایی»)
		const v = speedAt(s.dist) * 0.5;
		for (const it of s.items) if (it.r === TRAFFIC && it.lane === s.lane && !it.hit && it.d > s.dist && it.d - s.dist < v) it.near = 1;
		s.lane = to;
		api.sfx('flip');
	};
	const crash = (it) => {
		it.hit = 0.001;
		it.side = it.x > s.x ? 1 : it.x < s.x ? -1 : it.lane > 0 ? 1 : -1;
		s.by = it.kind;
		s.lives--;
		s.streak = 0;
		s.inv = 1.7;
		s.slow = 0.3;
		shake.add(4, 0.3);
		burst(laneX(s.x), PY - 26, '#ffbf1f', 14);
		burst(laneX(s.x), PY - 26, '#ff6b5a', 10);
		hud();
		if (s.lives <= 0) {
			s.dying = 0.9;
			api.sfx('boom');
		} else {
			api.sfx('hit');
			say(laneX(s.x), PY - 74, it.kind === 'hole' ? 'چاله!' : 'تصادف!', '#ff9a8a');
		}
	};
	const finish = () => {
		loop.stop();
		const m = fa(Math.floor(s.dist / 10));
		const best = s.top > 1 ? ` بهترین لحظه: ${fa(s.top)} مسافر پشت سر هم بدون تصادف.` : s.near ? ` ${fa(s.near)} بار هم لایی کشیدی.` : '';
		const tip = s.fare < 3 ? 'مسافرها کنار خیابان‌اند؛ از لاین کناری‌شان رد شو تا امتیاز بگیری.' : TIPS[s.by];
		api.over({ score: s.score, meta: { summary: `${m} متر رفتی و ${s.fare ? fa(s.fare) + ' مسافر' : 'هیچ مسافری'} سوار ${s.fare ? 'کردی' : 'نکردی'}.${best} ${tip}` } });
	};
	const update = (dt) => {
		parts.update(dt);
		floats.update(dt);
		shake.update(dt);
		if (s.dying) {
			s.dying -= dt;
			if (Math.random() < dt * 30) parts.burst(laneX(s.x), PY - 44, { n: 1, color: '#8d97b5', speed: 30, size: 8, gravity: -60, life: 0.7 });
			for (const it of s.items) if (it.hit) it.hit += dt;
			if (s.dying <= 0) finish();
			return;
		}
		s.t += dt;
		s.slow = Math.min(1, s.slow + dt * 0.75);
		const dy = speedAt(s.dist) * s.slow * dt;
		s.dist += dy;
		s.x += (s.lane - s.x) * (1 - Math.exp(-19 * dt));
		cam += (s.x * 0.32 - cam) * (1 - Math.exp(-7 * dt));
		if (s.inv > 0) s.inv -= dt;
		while (s.plan < s.dist + 1500) planRow();
		if (s.gate * DISTRICT < s.dist + FAR) {
			s.items.push({ kind: 'gate', x: 0, d: s.gate * DISTRICT, r: 1, img: 'gate:' + PLACES[s.gate % PLACES.length], z: 0 });
			s.gate++;
		}
		const list = s.items;
		for (let i = list.length - 1; i >= 0; i--) {
			const it = list[i];
			const u = it.d - s.dist;
			it.z = u * it.r;
			if (it.hit) {
				// knocked away: slides ahead and off to the side
				it.hit += dt;
				if (it.hit > 0.7) list.splice(i, 1);
				continue;
			}
			if (it.z < -110) {
				list.splice(i, 1);
				continue;
			}
			if (it.from !== undefined && it.from !== it.lane) {
				const q = clamp((430 - u) / 150, 0, 1);
				it.x = lerp(it.from, it.lane, q * q * (3 - 2 * q));
			}
			if (it.kind === 'gate') {
				if (u <= 0 && !it.done) {
					it.done = 1;
					api.sfx('type');
				}
			} else if (it.kind === 'fare') {
				if (u < 24 && u > -26 && Math.abs(s.x - it.lane) < 0.5) {
					list.splice(i, 1);
					s.fare++;
					s.streak++;
					s.top = Math.max(s.top, s.streak);
					const pay = 150 + 25 * Math.min(6, s.streak - 1);
					s.bonus += pay;
					api.sfx('coin');
					hud();
					say(laneX(s.x), PY - 72, `\u2066+${fa(pay)}\u2069`, '#ffd76a', 24);
					say(laneX(s.x), PY - 72 + 24 / view.scale, pick(CALLS), '#ffffff', 16);
					burst(laneX(s.x + it.lane * 0.4), PY - 40, '#ffd76a', 9);
					if (s.fare === 20) api.unlock('fare20');
				}
			} else if (it.kind === 'fuel') {
				if (u < 22 && u > -30 && Math.abs(s.x - it.x) < 0.6) {
					list.splice(i, 1);
					const full = s.lives >= 3;
					if (full) s.bonus += 100;
					else s.lives++;
					api.sfx('level');
					hud();
					say(laneX(s.x), PY - 72, full ? `\u2066+${fa(100)}\u2069` : 'یک جان برگشت', '#6df0b5');
					burst(laneX(s.x), PY - 40, '#6df0b5', 10);
				}
			} else if (it.z < 6 && it.z > -LEN[it.kind] && s.inv <= 0 && Math.abs(it.x - s.x) < LAT[it.kind]) {
				crash(it);
				if (s.dying) break;
			} else if (it.near && it.z < -12) {
				it.near = 0;
				if (s.inv <= 0) {
					s.near++;
					s.bonus += 30;
					api.sfx('jump');
					say(laneX(it.x), PY - 60, `لایی! \u2066+${fa(30)}\u2069`, '#8fd0ff', 16);
				}
			}
		}
		s.score = Math.floor(s.dist / 5) + s.bonus;
		if (s.score !== s.shown) api.setScore((s.shown = s.score));
		if (s.dist >= 8000) api.unlock('km');
		if (s.score >= 5000) api.unlock('s5k');
	};

	/* ---------- picture ---------- */
	const depth = (z) => F / (F + z);
	const yAt = (k) => HY + (PY - HY) * k;
	const put = (name, x, z, flip, alpha = 1, lift = 0, rot = 0) => {
		const k = depth(z), sp = sprite(name), u = (LW * k) / 100, a = alpha * clamp((FAR - z) / 160, 0, 1);
		const px = laneX(x, k), w = sp.w * u, h = sp.h * u;
		if (a <= 0 || px + w / 2 < 0 || px - w / 2 > view.vw) return;
		ctx.globalAlpha = a;
		if (flip || rot) {
			ctx.save();
			ctx.translate(px, yAt(k) - lift * u);
			ctx.rotate(rot);
			if (flip) ctx.scale(-1, 1);
			ctx.drawImage(sp.img, -w / 2, -h + 8 * u, w, h);
			ctx.restore();
		} else ctx.drawImage(sp.img, px - w / 2, yAt(k) - h + (8 - lift) * u, w, h);
		ctx.globalAlpha = 1;
	};
	/** Flat strip on the ground between lanes xa..xb and depths ka (near) .. kb (far). */
	const strip = (xa, xb, ka, kb, fill) => {
		const ya = yAt(ka), yb = yAt(kb);
		ctx.fillStyle = fill;
		ctx.beginPath();
		ctx.moveTo(laneX(xa, ka), ya);
		ctx.lineTo(laneX(xb, ka), ya);
		ctx.lineTo(laneX(xb, kb), yb);
		ctx.lineTo(laneX(xa, kb), yb);
		ctx.fill();
	};
	const ROW = 105; // distance between roadside objects
	const scenery = (n, z) => {
		const h = (n * 7) % 5;
		put('shop', -3.7, z);
		put('shop', 3.7, z);
		if (h === 0 || h === 3) {
			put('lamp', -2.3, z);
			put('lamp', 2.3, z, true);
		} else {
			put('tree', -2.45, z);
			put('tree', 2.45, z);
		}
	};
	const thing = (it) => {
		if (it.kind === 'gate') return put(it.img, 0, it.z, false, clamp((it.z - 10) / 110, 0, 1));
		if (it.hit) {
			const q = it.hit / 0.7;
			return put(it.img, it.x + it.side * q * 1.3, Math.max(0, it.z) + q * 70, false, 1 - q * q, it.kind === 'hole' ? 0 : Math.sin(q * 3) * 22, calm ? 0 : it.side * q * 0.7);
		}
		if (it.kind === 'fare') return put(it.img, it.x, it.z, it.lane > 0);
		if (it.kind === 'fuel') return put(it.img, it.x, it.z, false, 1, calm ? 6 : 6 + Math.sin(s.t * 6) * 5);
		put(it.img, it.x, it.z);
		// indicator of a lane changer: blinks well before it moves
		if (it.from !== it.lane) {
			const u = it.d - s.dist;
			if (u < 800 && u > 250 && Math.floor(u / 34) % 2) {
				const k = depth(it.z), w = LW * k, dir = it.lane > it.from ? 1 : -1;
				const x = laneX(it.x, k) + dir * w * (it.kind === 'moto' ? 0.22 : 0.42), y = yAt(k) - w * 0.42;
				oval(ctx, x, y, w * 0.13, w * 0.13, 'rgba(255,160,40,.4)');
				oval(ctx, x, y, w * 0.07, w * 0.07, '#ffb52e');
			}
		}
	};
	const taxi = () => {
		const x = s ? s.x : 0, tilt = s ? clamp(s.lane - s.x, -1, 1) : 0;
		// headlights lie on the road, so they follow its perspective
		ctx.fillStyle = beam;
		ctx.beginPath();
		ctx.moveTo(laneX(x - 0.32, 0.93), yAt(0.93));
		ctx.lineTo(laneX(x + 0.32, 0.93), yAt(0.93));
		ctx.lineTo(laneX(x + 0.62, BEAM), yAt(BEAM));
		ctx.lineTo(laneX(x - 0.62, BEAM), yAt(BEAM));
		ctx.fill();
		// blinks while it cannot be hit (steady half-tone with reduced motion)
		const a = s && s.inv > 0 && !s.dying && (calm || Math.floor(s.inv * 9) % 2) ? 0.5 : 1;
		put('taxi', x, 0, false, a, s && !calm ? Math.abs(Math.sin(s.dist / 26)) * 1.4 : 0, tilt * 0.13);
	};
	const pill = (text, x, y, color, align) => {
		const fs = (view.w > 700 && view.h > 520 ? 18 : 15) / view.scale;
		ctx.font = `800 ${fs}px ${FONT}`;
		ctx.textBaseline = 'middle';
		const w = ctx.measureText(text).width + fs * 1.4, h = fs * 1.9;
		const left = align === 'left' ? x : align === 'right' ? x - w : clamp(x - w / 2, 4, Math.max(4, view.vw - w - 4));
		rr(ctx, left, y, w, h, h / 2, 'rgba(8,13,32,.72)');
		ctx.textAlign = 'center';
		ctx.fillStyle = color;
		ctx.fillText(text, left + w / 2, y + h / 2 + fs * 0.06);
	};
	const draw = () => {
		if (!view.w || dead) return;
		cv.reset();
		ctx.direction = 'rtl';
		const dist = s ? s.dist : 0, vw = view.vw;
		const era = Math.floor(dist / DISTRICT) % 3, mix = s && dist > DISTRICT ? clamp((dist % DISTRICT) / 260, 0, 1) : 1;
		const P = SKIES[era];
		shake.apply(ctx);
		const sky = (i, a) => {
			ctx.globalAlpha = a;
			ctx.drawImage(skyAt(i), -20 - cam * 9, 0, vw + 40, HY + 2);
			ctx.globalAlpha = 1;
		};
		if (mix < 1) sky((era + 2) % 3, 1);
		sky(era, mix);
		// ground, pavement slabs (alternating, they carry the feeling of speed), kerb, asphalt, lane marks
		ctx.fillStyle = P.ground;
		ctx.fillRect(-9, HY, vw + 18, VH - HY + 9);
		const K0 = (VH + 6 - HY) / (PY - HY), Z0 = F / K0 - F;
		strip(-2.85, 2.85, K0, 0, P.walk[0]);
		const SLAB = 70, off = dist % (SLAB * 2);
		for (let z = -off - SLAB; z < FAR; z += SLAB * 2) {
			const a = Math.max(z, Z0), b = z + SLAB;
			if (b <= Z0) continue;
			const ka = depth(a), kb = depth(b);
			strip(-2.85, -1.56, ka, kb, P.walk[1]);
			strip(1.56, 2.85, ka, kb, P.walk[1]);
		}
		strip(-1.62, 1.62, K0, 0, '#0b1124'); // the «جوب» along the kerb
		strip(-1.56, 1.56, K0, 0, '#a7b1cc');
		strip(-1.5, 1.5, K0, 0, P.road);
		for (let z = -(dist % 120); z < FAR; z += 120) {
			const a = Math.max(z, Z0), b = z + 52;
			if (b <= Z0) continue;
			const ka = depth(a), kb = depth(b);
			strip(-0.518, -0.482, ka, kb, '#dfe6f6');
			strip(0.482, 0.518, ka, kb, '#dfe6f6');
		}
		ctx.drawImage(fog, -9, HY, vw + 18, 34);
		// far → near: roadside, traffic and the taxi share one depth order
		const list = s ? s.items : [];
		list.sort((a, b) => b.z - a.z);
		let i = 0, own = false;
		const until = (z) => {
			for (; i < list.length && list[i].z >= z; i++) {
				if (!own && list[i].z < 0) (own = true), taxi();
				thing(list[i]);
			}
		};
		for (let n = Math.floor((dist + FAR) / ROW); ; n--) {
			const z = n * ROW - dist;
			if (z < Z0 - 40) break;
			until(z);
			if (!own && z < 0) (own = true), taxi();
			scenery(n, z);
		}
		until(-1e4);
		if (!own) taxi();
		parts.draw(ctx);
		floats.draw(ctx);
		if (!s) return;
		cv.reset(); // the labels stay still while the street shakes
		pill(`${fa(Math.floor(dist / 10))} متر`, vw - 5, 5, '#fff', 'right');
		if (s.streak > 1) pill(`زنجیره ${fa(s.streak)}`, 5, 5, '#ffd76a', 'left');
		const y = 5 + 36 / view.scale;
		if (s.t < 3.6) pill(api.touch ? 'چپ یا راست صفحه را بزن' : 'با ← و → لاین عوض کن', vw / 2, y, '#fff');
		else if (!s.fare && s.dist < 2600) pill('از کنار مسافرها رد شو', vw / 2, y, '#ffd76a');
	};

	const loop = createLoop((dt) => {
		update(dt);
		if (loop.running) draw();
	});

	/* ---------- input ---------- */
	const hands = new Map(); // pointerId → { x, swiped }: two thumbs may tap at once
	L.on(window, 'keydown', (e) => {
		if (!api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		const dir = e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : 0;
		if (!dir) return;
		e.preventDefault();
		if (!e.repeat) move(dir);
	});
	L.on(cv.canvas, 'pointerdown', (e) => {
		if (e.button) return;
		hands.set(e.pointerId, { x: e.clientX, swiped: false });
		try {
			cv.canvas.setPointerCapture(e.pointerId);
		} catch (err) {
			/* synthetic pointer */
		}
	});
	L.on(cv.canvas, 'pointermove', (e) => {
		const p = hands.get(e.pointerId);
		if (!p) return;
		const dx = e.clientX - p.x;
		// a swipe answers while the finger still moves; keep sliding for the next lane
		if (Math.abs(dx) < (p.swiped ? 56 : 22)) return;
		p.swiped = true;
		p.x = e.clientX;
		move(dx > 0 ? 1 : -1);
	});
	L.on(cv.canvas, 'pointerup', (e) => {
		const p = hands.get(e.pointerId);
		hands.delete(e.pointerId);
		if (!p || p.swiped) return;
		const r = cv.canvas.getBoundingClientRect();
		move(e.clientX < r.left + r.width / 2 ? -1 : 1);
	});
	L.on(cv.canvas, 'pointercancel', (e) => hands.delete(e.pointerId));

	const clearFx = () => {
		parts.clear();
		floats.list.length = 0;
		shake.t = 0;
		hands.clear();
	};
	cvReady = true;
	build();
	draw();
	loadFont().then(() => {
		if (dead) return;
		sprites = {}; // signs were painted with the fallback font
		if (!loop.running) draw();
	});

	const inst = {
		start() {
			loop.stop();
			s = fresh();
			cam = 0;
			clearFx();
			api.setScore(0);
			hud();
			loop.start();
		},
		pause() {
			loop.stop();
			hands.clear();
		},
		resume() {
			if (!s || (s.lives <= 0 && !s.dying)) return;
			s.slow = Math.min(s.slow, 0.35); // ease back into traffic
			loop.start();
		},
		destroy() {
			dead = true;
			loop.stop();
			L.off();
			cv.destroy();
			sprites = {};
			skies = [];
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
		},
		serialize() {
			if (!s || s.dying || s.lives <= 0 || s.dist < 300) return null;
			const { dist, lane, lives, fare, bonus, streak, top, near, by } = s;
			return { dist: Math.round(dist), lane, lives, fare, bonus, streak, top, near, by };
		},
		restore(d) {
			if (!d || !(d.dist > 0) || !(d.lives > 0)) throw new Error('bad snapshot');
			s = { ...fresh(), ...d, t: 4, x: d.lane, inv: 1.5, rows: 9, plan: d.dist + 620, fareAt: d.dist + 700, fuelAt: d.dist + 2600, gate: Math.floor(d.dist / DISTRICT) + 1 };
			cam = s.x * 0.32;
			clearFx();
			hud();
			draw();
		},
		// read-only hooks for the QC scripts
		get s() {
			return s;
		},
		step: update,
		view: draw,
		loop,
		move,
	};
	current = inst;
	stage.kmprDebug = inst;
	return inst;
}
export function destroy() {
	current && current.destroy();
	current = null;
}
