/**
 * JotA — «سفر فضانورد» (Journey of the Astronaut)
 * Re-imagined from my old React prototype (github.com/koroshmpr/React-Games/JotA):
 * a side-scrolling space shooter with auto-fire. Fly up/down, split asteroids, dodge comets
 * (always announced by a red lane first), collect power-ups and beat a saucer boss every third stage.
 * Between two stages the station (jota-station.js) sells one piece of gear for a life; it stays visible on the suit.
 * All art is painted once into small offscreen sprites; the frame only blits them.
 */
import { CATALOG } from '../catalog.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles, Shake, Starfield, FloatTexts } from '../lib/fx.js';
import { GEAR, gearName, offers, openStation } from './jota-station.js';
import { clamp, rand, pick, listeners, GAME_KEYS, fa, FONT, loadFont } from '../lib/util.js';

export const achievements = CATALOG.jota.achievements;

// hue: accent of the stage, sky: two background tones, rock: light/dark rock tones, world: planet style
const STAGES = [
	{ name: 'مدار زمین', hue: '#38bdf8', sky: ['#050a1c', '#0a2040'], rock: ['#9fb0c7', '#33415a'], world: 'earth' },
	{ name: 'کمربند سیارک', hue: '#fbbf24', sky: ['#0a0a18', '#2a1d1c'], rock: ['#d1ad84', '#4e392f'], world: 'belt' },
	{ name: 'قلمرو ناشناخته', hue: '#a78bfa', sky: ['#080719', '#1f1645'], rock: ['#ada6cf', '#39325e'], world: 'ring' },
	{ name: 'قمر یخی', hue: '#5eead4', sky: ['#04101a', '#0a3038'], rock: ['#b4d8dc', '#2f5560'], world: 'ice' },
	{ name: 'سحابی سرخ', hue: '#fb7185', sky: ['#0d0617', '#3a1230'], rock: ['#cfa3b0', '#553247'], world: 'nebula' },
];
const BOSS_HULL = [['#fb7185', '#7f1d3a'], ['#fbbf24', '#7c3a12'], ['#a78bfa', '#3b2380']];
const STAGE_TIME = 32;
const BANNER = 2.4;
const VH = 540;
const TAU = Math.PI * 2;
const MUZZLE = { x: 44, y: 5 };
// The server refuses runs above 900 points per second (inc/games.php): stay under it whatever happens.
const PPS = 850;
const ROCK_R = [0, 14, 22, 34];
const ROCK_PTS = [0, 25, 50, 100];
const PICK = { oxygen: '#34d399', triple: '#38bdf8', shield: '#a5b4fc' };
const HINT = {
	rock: 'سیارک بزرگ را از دور بزن تا تکه‌هایش به تو نرسند.',
	comet: 'خط قرمز یعنی شهاب در راه است؛ فوری از آن ردیف بیرون برو.',
	shot: 'تیرها به جای الانت نشانه می‌روند؛ مدام کمی جابه‌جا شو.',
	drone: 'بشقاب‌پرنده موجی می‌آید؛ منتظر بمان تا از جلویت رد شود.',
	boss: 'از غول فاصله بگیر و فقط وقتی روبه‌رویت است شلیک کن.',
};
const SFX = {
	shot: [['triangle', 640, 300, 0.05, 0.02]],
	hit: [['square', 280, 170, 0.04, 0.022]],
	power: [['triangle', 523, 784, 0.12, 0.07], ['triangle', 784, 1175, 0.16, 0.06, 0.09]],
	star: [['sine', 1175, 1568, 0.09, 0.05]],
	warn: [['sine', 880, 880, 0.08, 0.05], ['sine', 880, 880, 0.08, 0.05, 0.16]],
	alarm: [['sawtooth', 220, 330, 0.28, 0.05], ['sawtooth', 220, 330, 0.28, 0.05, 0.36]],
	comet: [['noise', 0, 0, 0.35, 0.05]],
	enemy: [['square', 420, 180, 0.09, 0.025]],
	shield: [['sine', 700, 220, 0.25, 0.08]],
	gear: [['square', 196, 196, 0.05, 0.03], ['square', 262, 262, 0.05, 0.03, 0.09], ['triangle', 523, 1047, 0.3, 0.08, 0.18], ['sine', 1568, 1568, 0.25, 0.04, 0.34]],
};
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };

/* ---------- sprites (painted once) ---------- */
const sprite = (w, h, paint, res = 2) => {
	const c = document.createElement('canvas');
	c.width = Math.ceil(w * res);
	c.height = Math.ceil(h * res);
	const g = c.getContext('2d');
	g.scale(res, res);
	g.translate(w / 2, h / 2);
	g.lineCap = g.lineJoin = 'round';
	paint(g);
	return { c, w, h };
};
const radial = (g, x, y, r, stops) => {
	const q = g.createRadialGradient(x, y, 0, x, y, r);
	stops.forEach(([o, c]) => q.addColorStop(o, c));
	return q;
};
const disc = (g, x, y, r, fill) => {
	g.fillStyle = fill;
	g.beginPath();
	g.arc(x, y, r, 0, TAU);
	g.fill();
};
const box = (g, x, y, w, h, r, fill) => {
	g.fillStyle = fill;
	g.beginPath();
	if (g.roundRect) g.roundRect(x, y, w, h, r);
	else g.rect(x, y, w, h);
	g.fill();
};
const glow = (color, r) => sprite(r * 2, r * 2, (g) => disc(g, 0, 0, r, radial(g, 0, 0, r, [[0, color], [0.35, color + '66'], [1, color + '00']])), 1);

const NONE = new Set();
/** `gear`: ids of jota-station.js that he wears; `spent`: the armour has taken its hit of this stage. */
const paintAstronaut = (g, gear = NONE, spent = false) => {
	const shape = (pts, fill, w = 2.5) => {
		g.beginPath();
		pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
		g.closePath();
		g.lineWidth = w;
		g.strokeStyle = ink;
		g.stroke();
		g.fillStyle = fill;
		g.fill();
	};
	const plate = spent ? ['#94a3b8', '#475569'] : ['#ffe08a', '#e08a1e'];
	const metal = (y0, y1) => {
		const q = g.createLinearGradient(0, y0, 0, y1);
		q.addColorStop(0, plate[0]);
		q.addColorStop(1, plate[1]);
		return q;
	};
	const limb = (pts, w, c) => {
		g.strokeStyle = c;
		g.lineWidth = w;
		g.beginPath();
		pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
		g.stroke();
	};
	const ink = '#0b1430';
	const suit = g.createLinearGradient(0, -34, 0, 32);
	suit.addColorStop(0, '#ffffff');
	suit.addColorStop(0.55, '#dbe4f0');
	suit.addColorStop(1, '#8fa3bf');
	// far leg, near leg (trailing: he is flying)
	limb([[-6, 14], [-20, 17], [-31, 26]], 14, ink);
	limb([[-6, 14], [-20, 17], [-31, 26]], 10, '#8fa3bf');
	limb([[-4, 18], [-17, 27], [-32, 33]], 15, ink);
	limb([[-4, 18], [-17, 27], [-32, 33]], 11, '#cbd7e6');
	limb([[-31, 33], [-36, 34]], 12, '#e14b5a');
	if (gear.has('armor')) {
		// knee and shin
		disc(g, -17, 26, 8, ink);
		disc(g, -17, 26, 6.3, metal(19, 33));
		limb([[-24, 30], [-30, 32]], 8, plate[1]);
	}
	if (gear.has('wings')) {
		const fin = g.createLinearGradient(-50, 0, -14, 0);
		fin.addColorStop(0, '#22d3ee');
		fin.addColorStop(1, '#1d4ed8');
		shape([[-20, 4], [-34, 13], [-55, 16], [-45, 5], [-26, -4]], fin, 4);
		shape([[-16, -6], [-30, -28], [-56, -40], [-49, -18], [-27, 6]], fin, 4);
		g.strokeStyle = '#a5f3fc';
		g.lineWidth = 2;
		g.beginPath();
		g.moveTo(-50, -34);
		g.lineTo(-31, -22);
		g.lineTo(-21, -5);
		g.stroke();
	}
	// jetpack
	g.save();
	g.translate(-19, 1);
	g.rotate(0.35);
	box(g, -9.5, -16.5, 19, 33, 9, ink);
	const jet = g.createLinearGradient(-8, 0, 8, 0);
	jet.addColorStop(0, '#ff8a8f');
	jet.addColorStop(1, '#c22f45');
	box(g, -8, -15, 16, 30, 7.5, jet);
	box(g, -5, -10, 3, 14, 1.5, '#ffffff66');
	box(g, -6, 14, 12, 5, 2, '#475569');
	g.restore();
	// torso
	g.save();
	g.rotate(0.25);
	box(g, -13.5, -9.5, 28, 33, 12, ink);
	box(g, -12, -8, 25, 30, 11, suit);
	box(g, -1, 3, 11, 8, 2.5, '#1e3a5f');
	disc(g, 2, 7, 1.6, '#38bdf8');
	disc(g, 6.5, 7, 1.6, '#fb7185');
	if (gear.has('armor')) {
		box(g, -12.5, -5, 26, 19, 7, ink);
		box(g, -11, -3.5, 23, 16, 6, metal(-4, 13));
		box(g, -8, -1.5, 9, 3, 1.5, '#ffffff88');
		disc(g, 5, 5, 4.4, ink);
		disc(g, 5, 5, 3, spent ? '#334155' : '#67e8f9');
	}
	if (gear.has('magnet')) {
		// horseshoe on the belt, tips down
		const arc = (w, c) => {
			g.strokeStyle = c;
			g.lineWidth = w;
			g.beginPath();
			g.moveTo(1, 29);
			g.lineTo(1, 23);
			g.arc(8, 23, 7, Math.PI, 0);
			g.lineTo(15, 29);
			g.stroke();
		};
		g.lineCap = 'butt';
		arc(9, ink);
		arc(5.5, '#ef4444');
		box(g, -1.8, 27, 5.6, 4.5, 0.5, '#f8fafc');
		box(g, 12.2, 27, 5.6, 4.5, 0.5, '#f8fafc');
		g.lineCap = 'round';
	}
	g.restore();
	if (gear.has('radar')) {
		// dish and beacon behind the helmet
		limb([[-4, -32], [-9, -43]], 5, ink);
		limb([[-4, -32], [-9, -43]], 2.4, '#cbd5e1');
		disc(g, -9, -44, 5.4, ink);
		disc(g, -9, -44, 3.8, '#4ade80');
	}
	// helmet + visor
	disc(g, 3, -17, 19.5, ink);
	disc(g, 3, -17, 18, radial(g, -3, -26, 34, [[0, '#ffffff'], [0.6, '#dbe4f0'], [1, '#8fa3bf']]));
	if (gear.has('armor')) {
		// a ridge over the helmet and a guard on the ear
		[[9, ink], [5.6, metal(-40, -14)]].forEach(([w, c]) => {
			g.strokeStyle = c;
			g.lineWidth = w;
			g.beginPath();
			g.arc(3, -17, 19, Math.PI * 1.06, Math.PI * 1.76);
			g.stroke();
		});
		disc(g, -7, -15, 7, ink);
		disc(g, -7, -15, 5.4, metal(-21, -9));
	}
	g.save();
	g.translate(9, -17);
	box(g, -9, -10, 21, 18, 8.5, ink);
	const vis = g.createLinearGradient(-6, -9, 8, 8);
	(gear.has('radar') ? ['#d9f99d', '#16a34a', '#064e3b'] : ['#7dd3fc', '#1d6fb8', '#0c2348']).forEach((c, i) => vis.addColorStop([0, 0.45, 1][i], c));
	box(g, -7.5, -8.5, 18, 15, 7, vis);
	box(g, -4, -6, 7, 3, 1.5, '#ffffffcc');
	g.restore();
	if (gear.has('radar')) {
		disc(g, -7, -15, 7, ink);
		disc(g, -7, -15, 5.4, '#4ade80');
		disc(g, -7, -15, 2.4, '#064e3b');
	}
	// ray gun with the three rings of the original
	if (gear.has('twin')) {
		box(g, 9, -6, 23, 21, 6, ink);
		box(g, 10.5, -4.5, 20, 18, 5, '#7c3aed');
		box(g, 13, -2, 11, 3, 1.5, '#ffffff66');
		[-1, 11].forEach((y) => {
			limb([[31, y], [42, y]], 7.5, ink);
			limb([[31, y], [42, y]], 4.5, '#c4b5fd');
			disc(g, 44, y, 3.2, '#fda4af');
		});
	} else {
		box(g, 11, -2, 20, 13, 6.5, ink);
		box(g, 12.5, -0.5, 17, 10, 5, jet);
		limb([[29, 5], [40, 5]], 3, '#94a3b8');
		[32, 35.5, 39].forEach((x, i) => limb([[x, 5 - 6 + i], [x, 5 + 6 - i]], 2, '#cbd5e1'));
		disc(g, 42.5, 5, 3.6, '#fda4af');
	}
	// arm
	limb([[0, 3], [8, 12], [19, 9]], 12, ink);
	limb([[0, 3], [8, 12], [19, 9]], 8.5, '#eef3f9');
	disc(g, 20, 8.5, 5, '#e14b5a');
	if (gear.has('armor')) {
		limb([[9, 12], [15, 10]], 11.5, ink);
		limb([[9, 12], [15, 10]], 8, plate[0]);
		disc(g, 0, 2, 9, ink);
		disc(g, 0, 2, 7.4, metal(-6, 9));
		disc(g, -2, -1, 2, '#ffffff99');
	}
};

// The companion: a round little robot with one eye and a barrel.
const paintBuddy = (g) => {
	const ink = '#0b1430';
	box(g, 6, -3.5, 15, 8, 4, ink);
	box(g, 7, -2, 12.5, 5, 2.5, '#fda4af');
	disc(g, 0, 0, 13.5, ink);
	disc(g, 0, 0, 12, radial(g, -4, -5, 20, [[0, '#ffffff'], [0.55, '#fcd34d'], [1, '#d97706']]));
	box(g, -6.5, -6, 16, 10, 5, ink);
	disc(g, 3, -1, 3.4, '#67e8f9');
	disc(g, 4, -2, 1.2, '#ffffff');
	box(g, -2, -19, 3, 7, 1.5, ink);
	disc(g, -0.5, -19, 3, '#fb7185');
};
const heroSprite = (gear, spent, res = 3) => sprite(136, 116, (g) => paintAstronaut(g, gear, spent), res);

const paintRock = (r, [light, dark]) => (g) => {
	const n = 11;
	const pts = Array.from({ length: n }, (_, i) => {
		const a = (i / n) * TAU;
		const k = r * rand(0.84, 1.1);
		return [Math.cos(a) * k, Math.sin(a) * k];
	});
	const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
	g.beginPath();
	g.moveTo(...mid(pts[n - 1], pts[0]));
	pts.forEach((p, i) => g.quadraticCurveTo(p[0], p[1], ...mid(p, pts[(i + 1) % n])));
	g.closePath();
	g.fillStyle = radial(g, -r * 0.35, -r * 0.4, r * 1.7, [[0, light], [0.75, dark], [1, dark]]);
	g.fill();
	g.strokeStyle = light + '90';
	g.lineWidth = 1.5;
	g.stroke();
	g.clip();
	for (let i = 0; i < 2 + r / 9; i++) {
		const a = rand(0, TAU);
		const d = rand(0.15, 0.7) * r;
		const q = r * rand(0.1, 0.24);
		disc(g, Math.cos(a) * d + 1, Math.sin(a) * d + 1, q, light + '70');
		disc(g, Math.cos(a) * d, Math.sin(a) * d, q, dark);
	}
};

const paintSaucer = (r, [light, dark]) => (g) => {
	const hull = g.createLinearGradient(0, -r * 0.4, 0, r * 0.5);
	hull.addColorStop(0, light);
	hull.addColorStop(1, dark);
	// dome
	g.fillStyle = radial(g, -r * 0.2, -r * 0.6, r, [[0, '#e0f7ffee'], [0.5, '#7dd3fc88'], [1, '#1e3a5fcc']]);
	g.beginPath();
	g.ellipse(0, -r * 0.18, r * 0.62, r * 0.62, 0, Math.PI, 0);
	g.fill();
	// belly
	g.fillStyle = dark;
	g.beginPath();
	g.ellipse(0, r * 0.2, r * 0.6, r * 0.34, 0, 0, TAU);
	g.fill();
	// hull
	g.fillStyle = hull;
	g.beginPath();
	g.ellipse(0, 0, r * 1.3, r * 0.4, 0, 0, TAU);
	g.fill();
	g.strokeStyle = '#ffffff55';
	g.lineWidth = r * 0.045;
	g.beginPath();
	g.ellipse(0, -r * 0.03, r * 1.22, r * 0.33, 0, Math.PI * 1.08, Math.PI * 1.92);
	g.stroke();
	g.fillStyle = '#0b143055';
	g.beginPath();
	g.ellipse(0, -r * 0.16, r * 0.64, r * 0.12, 0, 0, TAU);
	g.fill();
};

// Distant scenery of a stage: one sprite that drifts slowly behind the action.
const paintWorld = ({ world, hue }) => {
	const planet = (g, r, a, b, detail) => {
		disc(g, 0, 0, r * 1.25, radial(g, 0, 0, r * 1.25, [[0.76, hue + '55'], [1, hue + '00']]));
		g.save();
		g.beginPath();
		g.arc(0, 0, r, 0, TAU);
		g.clip();
		disc(g, 0, 0, r, a);
		detail();
		disc(g, 0, 0, r * 2, radial(g, -r * 0.5, -r * 0.6, r * 1.9, [[0, '#ffffff18'], [0.35, b + '40'], [0.85, '#050a1cf2'], [1, '#050a1c']]));
		g.restore();
	};
	const blobs = (g, r, n, c, sx = 1, sy = 1) => {
		g.fillStyle = c;
		for (let i = 0; i < n; i++) {
			const a = rand(0, TAU);
			const d = Math.sqrt(Math.random()) * r;
			const q = r * rand(0.06, 0.2);
			g.beginPath();
			g.ellipse(Math.cos(a) * d, Math.sin(a) * d, q * sx, q * sy, -0.25, 0, TAU);
			g.fill();
		}
	};
	if (world === 'earth') {
		return { y: VH + 150, ...sprite(700, 700, (g) => planet(g, 275, '#1c5fae', '#0b2a5c', () => {
			blobs(g, 270, 12, '#2f8a6c', 1.5, 1);
			blobs(g, 270, 34, '#e8f3ff55', 2.6, 0.4);
		}), 1) };
	}
	if (world === 'ring') {
		return { y: 175, ...sprite(420, 260, (g) => {
			const ring = (from, to) => {
				[[1.95, 9, '66'], [1.65, 5, '99']].forEach(([k, w, al]) => {
					g.strokeStyle = hue + al;
					g.lineWidth = w;
					g.beginPath();
					g.ellipse(0, 0, 90 * k, 22 * k, -0.3, from, to);
					g.stroke();
				});
			};
			ring(Math.PI, TAU);
			planet(g, 90, '#6d5bd0', '#2a1c6e', () => {
				g.rotate(-0.3);
				[-60, -30, 5, 38].forEach((y, i) => box(g, -100, y, 200, 12 + i * 3, 0, i % 2 ? '#ffffff1c' : '#1e14504d'));
			});
			ring(0, Math.PI);
		}, 1.5) };
	}
	if (world === 'ice') {
		return { y: 200, ...sprite(360, 360, (g) => planet(g, 140, '#7cc9cf', '#174a56', () => {
			blobs(g, 135, 16, '#2c6f7a66');
			g.strokeStyle = '#eafffb70';
			g.lineWidth = 1.5;
			for (let i = 0; i < 7; i++) {
				let x = rand(-120, 60);
				let y = rand(-120, 90);
				g.beginPath();
				g.moveTo(x, y);
				for (let k = 0; k < 5; k++) g.lineTo((x += rand(8, 32)), (y += rand(-18, 18)));
				g.stroke();
			}
		}), 1.5) };
	}
	if (world === 'belt') {
		return { y: 250, ...sprite(1000, 420, (g) => {
			g.rotate(-0.18);
			for (let i = 0; i < 150; i++) {
				const k = rand(-1, 1);
				disc(g, rand(-480, 480), k * k * k * 120, rand(1, 6), pick(['#8a6a4a66', '#c49a6a55', '#5c463a88']));
			}
		}, 1) };
	}
	return { y: 170, ...sprite(440, 440, (g) => {
		disc(g, 0, 0, 220, radial(g, 0, 0, 220, [[0, '#ffb09c'], [0.12, '#e8707aaa'], [0.3, hue + '50'], [1, hue + '00']]));
	}, 1) };
};

let current = null;

export function mount(stage, api) {
	const calm = api.reducedMotion;
	const L = listeners();
	const fx = new Particles(calm ? 140 : 420);
	const shake = new Shake(!calm);
	const stars = new Starfield();
	const texts = new FloatTexts();
	const keys = new Set();
	const rings = [];
	let s = null; // run state
	let pointer = null;
	let loop = null;
	let ready = false;
	let alive = true;

	/* ---------- cached art ---------- */
	let hero = heroSprite(NONE, false);
	const buddyArt = sprite(48, 48, paintBuddy, 3);
	let station = null;
	const has = (id) => s.gear.has(id);
	const dress = () => (hero = heroSprite(s.gear, s.gear.has('armor') && !s.armor));
	const drone = sprite(60, 48, paintSaucer(20, ['#c4b5fd', '#4c2f9e']), 3);
	const bosses = BOSS_HULL.map((h) => sprite(170, 120, paintSaucer(58, h)));
	const shotGlow = glow('#fb7185', 16);
	const softGlow = glow('#fde68a', 40);
	const cyanGlow = glow('#38bdf8', 60);
	const bolt = sprite(40, 12, (g) => {
		const q = g.createLinearGradient(-18, 0, 18, 0);
		q.addColorStop(0, '#38bdf800');
		q.addColorStop(0.7, '#7dd3fc');
		q.addColorStop(1, '#ffffff');
		box(g, -18, -2.6, 36, 5.2, 2.6, q);
	});
	const flame = sprite(44, 16, (g) => {
		const q = g.createLinearGradient(20, 0, -20, 0);
		q.addColorStop(0, '#ffffff');
		q.addColorStop(0.3, '#fde68a');
		q.addColorStop(0.7, '#fb923c');
		q.addColorStop(1, '#fb718500');
		g.fillStyle = q;
		g.beginPath();
		g.moveTo(20, -5);
		g.quadraticCurveTo(-2, -8, -21, 0);
		g.quadraticCurveTo(-2, 8, 20, 5);
		g.fill();
	});
	const star = sprite(36, 36, (g) => {
		g.beginPath();
		for (let i = 0; i < 10; i++) {
			const r = i % 2 ? 6.5 : 14;
			const a = (i / 10) * TAU - Math.PI / 2;
			g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
		}
		g.closePath();
		g.fillStyle = '#fbbf24';
		g.strokeStyle = '#fff3c4';
		g.lineWidth = 2;
		g.fill();
		g.stroke();
	});
	// capsule icons match the page text: O₂, three lines, diamond
	const capsule = {};
	Object.keys(PICK).forEach((k) => {
		capsule[k] = sprite(48, 48, (g) => {
			const c = PICK[k];
			disc(g, 0, 0, 23, radial(g, 0, 0, 23, [[0.5, c + '55'], [1, c + '00']]));
			disc(g, 0, 0, 16, '#0b1430');
			g.strokeStyle = g.fillStyle = c;
			g.lineWidth = 2.5;
			g.beginPath();
			g.arc(0, 0, 16, 0, TAU);
			g.stroke();
			if (k === 'triple') [-5, 0, 5].forEach((y) => box(g, -7, y - 1.4, 14, 2.8, 1.4, c));
			else if (k === 'shield') {
				g.rotate(Math.PI / 4);
				g.strokeRect(-6, -6, 12, 12);
				g.fillRect(-2.5, -2.5, 5, 5);
			} else {
				g.font = '700 15px Tahoma, Arial, sans-serif';
				g.direction = 'ltr';
				g.textAlign = 'center';
				g.textBaseline = 'middle';
				g.fillText('O₂', 0, 1);
			}
		});
	});

	let rockArt = null;
	let rockFor = -1;
	const rocksOf = (i) => {
		if (rockFor !== i) {
			rockFor = i;
			rockArt = ROCK_R.map((r) => (r ? [0, 1, 2].map(() => sprite(r * 2.4, r * 2.4, paintRock(r, STAGES[i].rock))) : null));
		}
		return rockArt;
	};

	// Sky + nebula of a stage at low resolution (it is all soft gradients).
	const paintSky = (th, vw) => {
		const c = document.createElement('canvas');
		c.width = Math.ceil(vw / 3);
		c.height = VH / 3;
		const g = c.getContext('2d');
		g.scale(1 / 3, 1 / 3);
		const q = g.createLinearGradient(0, 0, 0, VH);
		q.addColorStop(0, th.sky[0]);
		q.addColorStop(1, th.sky[1]);
		g.fillStyle = q;
		g.fillRect(0, 0, vw + 3, VH);
		const strong = th.world === 'nebula' ? '40' : '24';
		[[0.7, 0.25, 420], [0.25, 0.75, 360], [0.95, 0.9, 300]].forEach(([x, y, r], i) => {
			g.fillStyle = radial(g, vw * x, VH * y, r, [[0, th.hue + (i ? '18' : strong)], [1, th.hue + '00']]);
			g.fillRect(0, 0, vw + 3, VH);
		});
		return c;
	};
	const scene = { i: -1, vw: 0, sky: null, world: null, old: null, fade: 0, x: 0 };
	const setScene = (i, vw) => {
		if (scene.i === i && Math.abs(scene.vw - vw) < 2) return;
		const same = scene.i === i;
		scene.old = same || !scene.sky ? null : { sky: scene.sky, world: scene.world, x: scene.x };
		scene.fade = scene.old ? 1 : 0;
		if (!same) {
			scene.world = paintWorld(STAGES[i]);
			scene.x = vw * 0.74 + (scene.old ? 260 : 0);
		}
		scene.sky = paintSky(STAGES[i], vw);
		scene.i = i;
		scene.vw = vw;
	};

	const cv = createCanvas(stage, {
		vh: VH,
		onResize: (v) => {
			stars.resize(v.vw, VH);
			setScene(themeIndex(), v.vw);
			if (!ready) return;
			if (station) station.fit();
			if (s) s.p.x = clamp(s.p.x, 40, v.vw - 40);
			if (!loop.running) draw();
		},
	});
	cv.canvas.setAttribute('aria-label', 'صحنه بازی سفر فضانورد');
	const { ctx, view } = cv;

	function themeIndex() {
		return (s ? s.stage - 1 : 0) % STAGES.length;
	}
	const theme = () => STAGES[themeIndex()];
	const isBossStage = () => s.stage % 3 === 0;
	const pace = () => Math.min(2.4, 1 + (s.stage - 1) * 0.12);
	const mult = () => Math.min(5, 1 + Math.floor(s.combo / 4));
	/** Font size in world units, enlarged on small phones so that no text drops under ~12 CSS px. */
	const fs = (n) => n * clamp(0.85 / view.scale, 1, 1.5);

	const newRun = () => ({
		t: 0,
		score: 0,
		lives: 3,
		stage: 1,
		stageT: 0,
		banner: BANNER,
		alert: 0,
		boss: null,
		bossDue: false,
		hitThisStage: false,
		dying: 0,
		flash: 0,
		slow: 0,
		moved: 0,
		p: { x: 140, y: VH / 2, vx: 0, vy: 0, inv: 2, fire: 0, triple: 0, shield: 0 },
		bullets: [],
		enemyShots: [],
		rocks: [],
		drones: [],
		comets: [],
		pickups: [],
		spawnRock: 0.4,
		spawnDrone: 4,
		spawnStar: 3,
		spawnComet: 5,
		campY: VH / 2,
		campT: -2,
		drop: 7,
		oxygen: 18,
		combo: 0,
		comboT: 0,
		maxMult: 1,
		kills: 0,
		bosses: 0,
		cause: 'rock',
		gear: new Set(),
		armor: false, // the armour can take a hit in this stage
		dock: 0, // seconds until the station opens
		visits: 0,
		pop: 0,
		buddy: { x: 90, y: VH / 2 - 50, fire: 0.5 },
	});

	/* ---------- spawning ---------- */
	const addRock = (x, y, size, vx, vy) => {
		s.rocks.push({ x, y, r: ROCK_R[size], size, hp: size, vx: vx ?? -rand(85, 150) * pace(), vy: vy ?? rand(-35, 35), rot: rand(0, 6), vr: rand(-1.4, 1.4), art: Math.floor(rand(0, 3)), flash: 0 });
	};
	const addDrone = (x, baseY, t, lead = true) => {
		s.drones.push({ x, y: baseY, baseY, r: 20, hp: 2 + Math.floor(s.stage / 3), t, fire: lead ? rand(1.2, 2.4) : Infinity, flash: 0 });
	};
	const addPickup = (x, y, kind) => s.pickups.push({ x, y: clamp(y, 30, VH - 40), kind, t: 0, r: 16 });
	const addComet = () => {
		const p = s.p;
		s.comets.push({ x: view.vw + 60, y: clamp(p.y, 40, VH - 40), r: 15, warn: has('radar') ? 1.8 : 1, vx: -640 - 30 * Math.min(8, s.stage) });
		api.sfx(SFX.warn);
	};
	const spawnBoss = () => {
		const hp = 30 + s.stage * 8;
		s.boss = { x: view.vw + 120, y: VH / 2, r: 58, hp, max: hp, t: 0, fire: 1.6, shots: 0, flash: 0, enter: true, tier: s.stage / 3 };
		s.alert = 2;
		s.comets.length = 0;
		api.sfx(SFX.alarm);
	};

	/* ---------- scoring ---------- */
	const addScore = (v, x, y, color, size) => {
		v = Math.max(0, Math.min(v, Math.floor(PPS * s.t - s.score)));
		s.score += v;
		api.setScore(s.score);
		if (v) texts.add(x + rand(-10, 10), y + rand(-12, 12), '+' + fa(v), color, fs(size));
		if (s.score >= 25000) api.unlock('s25k');
	};
	const gain = (pts, x, y) => {
		s.combo++;
		s.comboT = 1.8;
		const m = mult();
		if (m > s.maxMult) s.maxMult = m;
		if (m >= 5) api.unlock('combo');
		addScore(pts * m, x, y, m > 1 ? '#fcd34d' : '#e2e8f0', m > 1 ? 18 : 15);
	};
	const ring = (x, y, r, color, life = 0.45) => rings.push({ x, y, r, color, life, max: life });
	const blast = (x, y, size, color) => {
		fx.burst(x, y, { n: calm ? 5 : 6 + size * 5, color, speed: 130 + size * 55, life: 0.6 });
		ring(x, y, 16 + size * 14, color, 0.3 + size * 0.06);
	};

	const hurt = (cause) => {
		const p = s.p;
		if (p.inv > 0 || s.dying) return;
		if (p.shield > 0) {
			p.shield = 0;
			p.inv = 1.2;
			ring(p.x, p.y, 90, '#a5b4fc');
			api.sfx(SFX.shield);
			return;
		}
		if (s.armor) {
			s.armor = false;
			dress();
			p.inv = 1.4;
			ring(p.x, p.y, 80, '#fbbf24');
			fx.burst(p.x, p.y, { n: calm ? 5 : 18, color: '#fcd34d', speed: 240, life: 0.5 });
			texts.add(clamp(p.x + 50, 100, view.vw - 100), p.y - 40, 'زره ضربه را گرفت', '#fcd34d', fs(18));
			api.sfx(SFX.shield);
			return;
		}
		s.lives--;
		s.hitThisStage = true;
		s.combo = 0;
		s.comboT = 0;
		s.flash = 0.45;
		s.cause = cause;
		p.inv = 2.2;
		shake.add(10, 0.35);
		blast(p.x, p.y, 4, '#fb7185');
		api.sfx('hurt');
		api.hud({ lives: s.lives });
		if (s.lives <= 0) {
			// let the explosion play in slow motion, then report the result
			s.dying = 1.5;
			pointer = null;
			blast(p.x, p.y, 7, '#fbbf24');
			fx.burst(p.x, p.y, { n: calm ? 12 : 60, color: '#e2e8f0', speed: 380, life: 1.2 });
			api.sfx('boom');
		}
	};

	const finish = () => {
		s.over = true;
		const left = Math.ceil(STAGE_TIME - s.stageT);
		const near = !s.boss && left > 0 && left <= 8 ? `فقط ${fa(left)} ثانیه تا ${isBossStage() ? 'غول' : 'مرحله بعد'} مانده بود!` : HINT[s.cause];
		const best = s.bosses ? ` ${s.bosses > 1 ? fa(s.bosses) + ' غول' : 'یک غول'} را هم شکست دادی.` : s.maxMult > 1 ? ` بهترین ضریبت: ${fa(s.maxMult)} برابر.` : '';
		// two short sentences: the end screen of a phone in landscape is only ~300px tall
		api.over({ score: s.score, meta: { stage: s.stage, combo: s.maxMult, lives: 0, summary: `تا مرحله ${fa(s.stage)} (${theme().name}) رسیدی${s.kills ? ` و ${fa(s.kills)} هدف زدی` : ''}.${best} ${near}` } });
	};

	const nextStage = () => {
		const clean = !s.hitThisStage;
		if (clean) api.unlock('flawless');
		s.stage++;
		s.stageT = 0;
		s.banner = BANNER;
		s.hitThisStage = false;
		s.bossDue = false;
		s.comets.length = 0;
		if (s.stage >= 3) api.unlock('stage3');
		addScore(500 * Math.min(10, s.stage - 1), view.vw / 2, VH * 0.3, '#fcd34d', 24);
		setScene(themeIndex(), view.vw);
		api.hud({ level: s.stage });
		api.sfx('level');
		if (has('armor') && !s.armor) {
			s.armor = true;
			dress();
		}
		// the station calls when there is something left to offer and he can pay for it
		s.free = !s.visits ? 'first' : clean ? 'flawless' : '';
		s.dock = s.gear.size < GEAR.length && (s.free || s.lives > 1) ? 1.1 : 0;
	};

	/* ---------- the station between two stages ---------- */
	const preview = (canvas, id) => {
		const art = heroSprite(new Set([...s.gear, id]), false, 2.4);
		canvas.width = art.c.width;
		canvas.height = art.c.height;
		const g = canvas.getContext('2d');
		g.scale(2.4, 2.4);
		disc(g, 68, 58, 58, radial(g, 68, 58, 58, [[0, '#38bdf855'], [1, '#38bdf800']]));
		g.drawImage(art.c, 0, 0, art.w, art.h);
		if (id === 'buddy' || has('buddy')) g.drawImage(buddyArt.c, 2, 2, 46, 46);
	};
	const wear = (id) => {
		const p = s.p;
		s.gear.add(id);
		if (id === 'armor') s.armor = true;
		if (id === 'buddy') Object.assign(s.buddy, { x: p.x - 60, y: p.y - 60 });
		dress();
		s.pop = 0.5;
		ring(p.x, p.y, 110, '#7dd3fc', 0.6);
		fx.burst(p.x, p.y, { n: calm ? 8 : 34, color: '#fde68a', speed: 260, life: 0.8 });
		texts.add(clamp(p.x + 60, 110, view.vw - 110), p.y - 50, gearName(id), '#fde68a', fs(22));
		api.sfx(SFX.gear);
		if (s.gear.size >= 3) api.unlock('gear');
	};
	const dock = () => {
		s.dock = 0;
		// a life may have gone while the last rocks flew by
		if (!s.free && s.lives < 2) return;
		pointer = null;
		keys.clear();
		const free = s.free;
		const list = offers(s.gear, !s.visits);
		s.visits++;
		station = openStation(stage, {
			list,
			lives: s.lives,
			free,
			touch: api.touch,
			paint: preview,
			done: (id) => {
				station = null;
				s.banner = BANNER;
				s.p.inv = Math.max(s.p.inv, 1.6);
				if (!id) return;
				if (!free) {
					s.lives--;
					api.hud({ lives: s.lives });
				}
				wear(id);
			},
		});
	};

	const killed = (o, pts, size, color, chance) => {
		s.kills++;
		blast(o.x, o.y, size, color);
		if (size > 1) shake.add(size * 1.3, 0.14);
		const m = mult();
		api.sfx([['noise', 0, 0, 0.08 + size * 0.05, 0.03 + size * 0.012], ['triangle', 260 + m * 70, 120 + m * 40, 0.12, 0.05]]);
		gain(pts, o.x, o.y);
		if (s.drop <= 0 && o.x < view.vw && Math.random() < chance) {
			s.drop = rand(9, 13);
			const air = s.lives < 5 && s.oxygen <= 0 && Math.random() < (s.lives < 3 ? 0.75 : 0.35);
			if (air) s.oxygen = 26;
			addPickup(o.x, o.y, air ? 'oxygen' : pick(['triple', 'shield']));
		}
	};

	/* ---------- update ---------- */
	const hitTest = (o) => {
		for (let i = s.bullets.length - 1; i >= 0; i--) {
			const b = s.bullets[i];
			const dx = b.x - o.x;
			const dy = b.y - o.y;
			if (dx * dx + dy * dy < (o.r + 5) * (o.r + 5)) {
				s.bullets.splice(i, 1);
				fx.burst(b.x, b.y, { n: 3, color: '#bae6fd', speed: 130, life: 0.22, size: 2 });
				return true;
			}
		}
		return false;
	};
	const powerTime = (kind) => (kind === 'triple' ? 7 : 8) * (has('radar') ? 1.5 : 1);
	const touches = (o, reach) => {
		const dx = o.x - s.p.x;
		const dy = o.y - s.p.y;
		const r = o.r + reach;
		return dx * dx + dy * dy < r * r;
	};

	const movePlayer = (dt) => {
		const p = s.p;
		const ox = p.x;
		const oy = p.y;
		if (pointer) {
			const k = 1 - Math.exp(-20 * dt);
			p.x += (pointer.tx - p.x) * k;
			p.y += (pointer.ty - p.y) * k;
			if (dt > 0) {
				p.vx = clamp((p.x - ox) / dt, -420, 420);
				p.vy = clamp((p.y - oy) / dt, -420, 420);
			}
		} else {
			// exact exponential drag: same feel at 60 and 120 Hz
			const k = Math.exp(-10 * dt);
			const tx = ((keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0)) * 440;
			const ty = ((keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0)) * 440;
			const nx = tx + (p.vx - tx) * k;
			const ny = ty + (p.vy - ty) * k;
			p.x += ((p.vx + nx) / 2) * dt;
			p.y += ((p.vy + ny) / 2) * dt;
			p.vx = nx;
			p.vy = ny;
		}
		p.x = clamp(p.x, 40, view.vw - 40);
		p.y = clamp(p.y, 40, VH - 44);
		s.moved += Math.abs(p.x - ox) + Math.abs(p.y - oy);
	};

	const updateBoss = (dt) => {
		const B = s.boss;
		const p = s.p;
		B.t += dt;
		B.flash = Math.max(0, B.flash - dt);
		const home = view.vw - 120;
		if (B.enter) {
			B.x -= 170 * dt;
			if (B.x <= home) {
				B.enter = false;
				B.t = 0;
			}
		} else B.x = home + Math.sin(B.t * 0.7) * 28;
		B.y = VH / 2 + Math.sin(B.t * Math.min(1.25, 0.7 + s.stage * 0.06)) * (VH / 2 - 95);
		B.fire -= dt;
		if (B.fire <= 0 && !B.enter) {
			B.fire = Math.max(0.85, 1.9 - s.stage * 0.08);
			B.shots++;
			const rage = B.hp < B.max / 2;
			const bx = B.x - 30;
			const by = B.y + 14;
			const base = Math.atan2(p.y - by, p.x - bx);
			const fan = !(B.shots % 3 === 0 && (rage || B.tier > 1));
			const n = fan ? (s.stage >= 6 ? 7 : 5) : 14;
			for (let k = 0; k < n; k++) {
				const a = fan ? base + (k - (n - 1) / 2) * 0.24 : base + ((k + 0.5) / n) * TAU;
				const v = fan ? 235 : 175;
				s.enemyShots.push({ x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 7 });
			}
			api.sfx(SFX.enemy);
		}
		if (B.hp < B.max / 2 && !calm && Math.random() < dt * 14) fx.burst(B.x + rand(-50, 50), B.y - 10, { n: 1, color: '#94a3b8', speed: 60, life: 0.8, size: 4, angle: -Math.PI / 2, spread: 0.8 });
		if (hitTest(B)) {
			B.hp--;
			B.flash = 0.06;
			if (B.hp % 3 === 0) api.sfx(SFX.hit);
			if (B.hp <= 0) {
				blast(B.x, B.y, 9, '#fb7185');
				blast(B.x + 30, B.y - 20, 6, '#fbbf24');
				ring(B.x, B.y, 320, '#fde68a', 0.9);
				shake.add(14, 0.6);
				api.sfx('boom');
				s.kills++;
				s.bosses++;
				s.boss = null;
				s.enemyShots.length = 0;
				s.slow = 0.5;
				addScore(2000 * B.tier, B.x - 40, B.y, '#fcd34d', 26);
				api.unlock('boss');
				addPickup(B.x, B.y, s.lives < 5 ? 'oxygen' : 'triple');
				nextStage();
			}
		} else if (touches(B, 10)) hurt('boss');
	};

	const update = (raw) => {
		if (!s || s.over) return;
		if (station) {
			// everything waits; only the sky goes on
			stars.update(raw, 0.6);
			return;
		}
		if (s.dock > 0 && !s.dying && (s.dock -= raw) <= 0) {
			dock();
			if (station) return;
		}
		let dt = raw;
		if (s.dying) {
			s.dying -= raw;
			dt = raw * 0.35;
			if (s.dying <= 0) {
				finish();
				return;
			}
		} else if (s.slow > 0) {
			s.slow -= raw;
			dt = raw * 0.4;
		}
		s.t += dt;
		const p = s.p;
		const v = pace();
		fx.update(dt);
		texts.update(raw);
		shake.update(raw);
		for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].life -= dt) <= 0) rings.splice(i, 1);
		s.warp = calm || s.banner <= 0 || s.stage === 1 ? 0 : Math.sin(Math.min(1, s.banner / BANNER) * Math.PI);
		stars.update(dt, v + s.warp * 9);
		scene.fade = Math.max(0, scene.fade - dt * 1.2);
		scene.x -= dt * (7 + s.warp * 60) * (scene.x > view.vw * 0.2 ? 1 : 0.15);
		s.flash = Math.max(0, s.flash - raw);
		s.pop = Math.max(0, s.pop - raw);
		s.alert = Math.max(0, s.alert - dt);
		if (s.banner > 0) s.banner -= dt;
		p.inv = Math.max(0, p.inv - dt);
		p.triple = Math.max(0, p.triple - dt);
		p.shield = Math.max(0, p.shield - dt);
		s.drop -= dt;
		s.oxygen -= dt;

		if (!s.dying) {
			movePlayer(dt);
			// jetpack sparks
			if (!calm && Math.random() < dt * 30) fx.burst(p.x - 40, p.y + 17, { n: 1, color: pick(['#fbbf24', '#fb923c', '#fb7185']), speed: 150, life: 0.35, size: 3, angle: Math.PI * 0.9, spread: 0.5 });
			// auto-fire
			p.fire -= dt;
			if (p.fire <= 0 && s.banner < BANNER - 0.6) {
				p.fire = Math.max(0, p.fire + (p.triple > 0 ? 0.17 : 0.19) * (has('twin') ? 1.2 : 1));
				const x = p.x + MUZZLE.x;
				const y = p.y + MUZZLE.y;
				if (has('twin')) s.bullets.push({ x, y: y - 6, vx: 780, vy: 0 }, { x, y: y + 6, vx: 780, vy: 0 });
				else s.bullets.push({ x, y, vx: 780, vy: 0 });
				if (p.triple > 0) s.bullets.push({ x, y, vx: 760, vy: -130 }, { x, y, vx: 760, vy: 130 });
				s.muzzle = 0.05;
				api.sfx(SFX.shot);
			}
			s.muzzle -= dt;
			if (has('buddy')) {
				const q = s.buddy;
				const k = 1 - Math.exp(-5 * dt);
				q.x += (p.x - 46 - q.x) * k;
				q.y += (clamp(p.y - 58, 26, VH) + (calm ? 0 : Math.sin(s.t * 3) * 6) - q.y) * k;
				q.fire -= dt;
				if (q.fire <= 0 && s.banner < BANNER - 0.6) {
					q.fire = 0.5;
					s.bullets.push({ x: q.x + 20, y: q.y, vx: 780, vy: 0 });
				}
			}
		}
		// the wings make him nimble: a smaller body for everything that hurts
		const slim = has('wings') ? 5 : 0;

		// stage clock → next stage or boss
		if (!s.boss && s.banner <= 0 && !s.dying) {
			s.stageT += dt;
			if (s.stageT >= STAGE_TIME) {
				if (!isBossStage()) nextStage();
				else if (!s.bossDue) {
					s.bossDue = true;
					spawnBoss();
				}
			}
		}

		// spawns (none during the banner, fewer next to a boss)
		if (s.banner <= 0 && !s.dying) {
			s.spawnRock -= dt;
			if (s.spawnRock <= 0) {
				s.spawnRock = Math.max(0.42, 1.3 - s.stage * 0.09) * (s.boss ? 2.6 : 1) * rand(0.7, 1.3);
				addRock(view.vw + 40, rand(44, VH - 44), Math.random() < 0.55 ? 3 : 2);
			}
			if (s.stage >= 2) {
				s.spawnDrone -= dt;
				if (s.spawnDrone <= 0) {
					s.spawnDrone = Math.max(1.9, 5 - s.stage * 0.35) * (s.boss ? 2 : 1);
					const y = rand(110, VH - 110);
					const t = rand(0, 6);
					const n = s.stage >= 4 && !s.boss && Math.random() < 0.35 ? 3 : 1;
					for (let i = 0; i < n; i++) addDrone(view.vw + 40 + i * 62, y, t - i * 0.55, i === 0);
				}
			}
			s.spawnStar -= dt;
			if (s.spawnStar <= 0) {
				s.spawnStar = rand(2.5, 4.5);
				addPickup(view.vw + 20, rand(60, VH - 60), 'star');
			}
			// comets: regular from stage 2; in any stage they also chase a player who parks in one lane
			if (Math.abs(p.y - s.campY) > 45) {
				s.campY = p.y;
				s.campT = 0;
			}
			s.campT += dt;
			s.spawnComet -= dt * (s.stage >= 2 && !s.boss ? 1 : 0);
			if (!s.comets.length && (s.spawnComet <= 0 || s.campT > 5)) {
				s.spawnComet = Math.max(3, 9 - s.stage * 0.6) * rand(0.8, 1.2);
				s.campT = 1;
				addComet();
			}
		}

		for (let i = s.bullets.length - 1; i >= 0; i--) {
			const b = s.bullets[i];
			b.x += b.vx * dt;
			b.y += b.vy * dt;
			if (b.x > view.vw + 20 || b.y < -20 || b.y > VH + 20) s.bullets.splice(i, 1);
		}

		for (let i = s.rocks.length - 1; i >= 0; i--) {
			const r = s.rocks[i];
			r.x += r.vx * dt;
			r.y += r.vy * dt;
			r.rot += r.vr * dt;
			r.flash = Math.max(0, r.flash - dt);
			if (r.y < r.r) r.vy = Math.abs(r.vy);
			else if (r.y > VH - r.r) r.vy = -Math.abs(r.vy);
			if (r.x < -60) {
				s.rocks.splice(i, 1);
				continue;
			}
			if (hitTest(r)) {
				r.flash = 0.07;
				if (--r.hp > 0) api.sfx(SFX.hit);
				else {
					s.rocks.splice(i, 1);
					api.unlock('first_kill');
					if (r.size > 1) {
						addRock(r.x, r.y, r.size - 1, r.vx * 0.9, -rand(45, 95));
						addRock(r.x, r.y, r.size - 1, r.vx * 0.9, rand(45, 95));
					}
					killed(r, ROCK_PTS[r.size], r.size, theme().rock[0], 0.4);
				}
			} else if (touches(r, 15 - slim)) {
				s.rocks.splice(i, 1);
				blast(r.x, r.y, r.size, theme().rock[0]);
				hurt('rock');
			}
		}

		for (let i = s.drones.length - 1; i >= 0; i--) {
			const d = s.drones[i];
			d.t += dt;
			d.x -= 110 * v * dt;
			d.y = clamp(d.baseY + Math.sin(d.t * 2.2) * 70, 34, VH - 40);
			d.flash = Math.max(0, d.flash - dt);
			d.fire -= dt;
			if (d.fire <= 0) {
				if (d.x < view.vw - 20 && d.x > p.x + 90 && !s.dying) {
					const a = Math.atan2(p.y - d.y, p.x - d.x);
					s.enemyShots.push({ x: d.x - 16, y: d.y + 4, vx: Math.cos(a) * 225, vy: Math.sin(a) * 225, r: 6 });
					api.sfx(SFX.enemy);
				}
				d.fire = rand(1.6, 2.8) / Math.min(2, v);
			}
			if (d.x < -40) s.drones.splice(i, 1);
			else if (hitTest(d)) {
				d.flash = 0.07;
				if (--d.hp > 0) api.sfx(SFX.hit);
				else {
					s.drones.splice(i, 1);
					killed(d, 120, 3, '#c4b5fd', 0.8);
				}
			} else if (touches(d, 15 - slim)) {
				s.drones.splice(i, 1);
				blast(d.x, d.y, 3, '#c4b5fd');
				hurt('drone');
			}
		}

		for (let i = s.comets.length - 1; i >= 0; i--) {
			const c = s.comets[i];
			if (c.warn > 0) {
				c.warn -= dt;
				if (c.warn <= 0) api.sfx(SFX.comet);
				continue;
			}
			c.x += c.vx * dt;
			if (!calm && Math.random() < dt * 60) fx.burst(c.x + 14, c.y, { n: 1, color: pick(['#fecaca', '#fb923c']), speed: 70, life: 0.45, size: 4, angle: 0, spread: 1.4 });
			if (c.x < -120) s.comets.splice(i, 1);
			else if (touches(c, 15 - slim)) {
				s.comets.splice(i, 1);
				hurt('comet');
			}
		}

		if (s.boss) updateBoss(dt);

		for (let i = s.enemyShots.length - 1; i >= 0; i--) {
			const e = s.enemyShots[i];
			e.x += e.vx * dt;
			e.y += e.vy * dt;
			if (e.x < -20 || e.x > view.vw + 20 || e.y < -20 || e.y > VH + 20) s.enemyShots.splice(i, 1);
			else if (touches(e, 12 - slim)) {
				s.enemyShots.splice(i, 1);
				hurt('shot');
			}
		}

		for (let i = s.pickups.length - 1; i >= 0; i--) {
			const k = s.pickups[i];
			k.t += dt;
			k.x -= 90 * dt;
			k.y += Math.cos(k.t * 3) * 24 * dt;
			if (s.dying) continue;
			// a light pull so that a near miss still counts as caught
			const dx = p.x - k.x;
			const dy = p.y - k.y;
			const d = Math.hypot(dx, dy);
			const pull = has('magnet') ? 420 : 260;
			if (d < (has('magnet') ? 280 : 110) && d > 1) {
				k.x += (dx / d) * pull * dt;
				k.y += (dy / d) * pull * dt;
			}
			if (k.x < -30) s.pickups.splice(i, 1);
			else if (touches(k, 28)) {
				s.pickups.splice(i, 1);
				const color = PICK[k.kind] || '#fde68a';
				ring(k.x, k.y, 44, color, 0.35);
				if (k.kind === 'star') {
					api.sfx(SFX.star);
					gain(50, k.x, k.y);
					continue;
				}
				api.sfx(SFX.power);
				if (k.kind === 'oxygen') {
					s.lives = Math.min(5, s.lives + 1);
					api.hud({ lives: s.lives });
				} else p[k.kind] = powerTime(k.kind);
				texts.add(clamp(k.x + 50, 90, view.vw - 90), k.y - 30, { oxygen: 'یک جان اضافه', triple: 'شلیک سه‌گانه', shield: 'سپر' }[k.kind], color, fs(20));
			}
		}

		if (s.comboT > 0 && (s.comboT -= dt) <= 0) s.combo = 0;
	};

	/* ---------- render ---------- */
	const blit = (a, x, y, k = 1) => ctx.drawImage(a.c, x - (a.w * k) / 2, y - (a.h * k) / 2, a.w * k, a.h * k);
	const text = (t, x, y, size, color, weight = 900, align = 'center', dir = 'rtl') => {
		ctx.direction = dir;
		ctx.textAlign = align;
		ctx.textBaseline = 'middle';
		ctx.font = `${weight} ${size}px ${FONT}`;
		ctx.fillStyle = color;
		ctx.fillText(t, x, y);
	};

	const drawBack = () => {
		const pad = 18; // hides the edge while the screen shakes
		const layer = (o) => {
			ctx.drawImage(o.sky, -pad, -pad, view.vw + pad * 2, VH + pad * 2);
			ctx.globalAlpha *= 0.8;
			blit(o.world, o.x, o.world.y);
		};
		layer(scene);
		if (scene.old && scene.fade > 0) {
			ctx.globalAlpha = scene.fade;
			layer(scene.old);
		}
		const warp = s ? s.warp || 0 : 0;
		ctx.fillStyle = '#e2e8f0';
		for (const l of stars.layers) {
			const w = l.size * (1 + warp * l.size * 26);
			for (const q of l.stars) {
				ctx.globalAlpha = 0.3 + l.size * 0.18 + (calm ? 0 : 0.18 * Math.sin(q.tw));
				ctx.fillRect(q.x, q.y, w, l.size);
			}
		}
		ctx.globalAlpha = 1;
	};

	const drawHero = (p, t) => {
		const blink = p.inv > 0 && (calm ? true : Math.floor(p.inv * 9) % 2 === 0);
		ctx.save();
		ctx.translate(p.x, p.y);
		ctx.globalAlpha = 0.35;
		blit(cyanGlow, 0, 0);
		ctx.rotate(clamp(p.vy / 1500, -0.24, 0.24));
		ctx.globalAlpha = blink ? 0.45 : 1;
		const k = clamp(0.8 + p.vx / 700, 0.45, 1.4) * (calm ? 1 : 0.9 + 0.15 * Math.sin(t * 40));
		ctx.save();
		ctx.translate(-27, 16);
		ctx.rotate(-0.35);
		ctx.drawImage(flame.c, -40 * k, -8, 42 * k, 16);
		ctx.restore();
		blit(hero, 0, 0, 1 + (s && !calm ? Math.sin((s.pop / 0.5) * Math.PI) * 0.35 : 0));
		if (s && s.muzzle > 0) blit(softGlow, MUZZLE.x + 4, MUZZLE.y, 0.45);
		ctx.restore();
		if (p.shield > 0 && (p.shield > 2 || Math.floor(p.shield * 6) % 2 === 0)) {
			ctx.fillStyle = 'rgba(165,180,252,0.12)';
			ctx.strokeStyle = '#a5b4fc';
			ctx.lineWidth = 2.5;
			ctx.beginPath();
			ctx.arc(p.x, p.y, 50 + (calm ? 0 : Math.sin(t * 6) * 1.5), 0, TAU);
			ctx.fill();
			ctx.stroke();
		}
	};

	const lit = (a, x, y, flash, k = 1) => {
		blit(a, x, y, k);
		if (flash > 0) {
			ctx.globalCompositeOperation = 'lighter';
			blit(a, x, y, k);
			ctx.globalCompositeOperation = 'source-over';
		}
	};
	const lights = (x, y, r, t, on) => {
		for (let k = -2; k <= 2; k++) disc(ctx, x + k * r * 0.46, y + r * 0.1 - Math.abs(k) * r * 0.04, r * 0.075, (Math.floor(t * 6) + k + 10) % 3 ? '#ffffff55' : on);
	};

	const drawBoss = (B) => {
		const art = bosses[(B.tier - 1) % bosses.length];
		if (B.fire < 0.5 && !B.enter) {
			// charging: the player sees every volley coming
			const k = 1 - B.fire / 0.5;
			ctx.globalAlpha = k;
			blit(shotGlow, B.x - 30, B.y + 14, 1 + k * 2.6);
			ctx.globalAlpha = 1;
		}
		// pilot: a single eye that follows the player
		const a = Math.atan2(s.p.y - B.y, s.p.x - B.x);
		lit(art, B.x, B.y, B.flash);
		disc(ctx, B.x, B.y - 25, 13, '#0b1430');
		disc(ctx, B.x + Math.cos(a) * 5, B.y - 25 + Math.sin(a) * 4, 6, B.hp < B.max / 2 ? '#fb7185' : '#a7f3d0');
		lights(B.x, B.y, B.r, B.t, '#fde68a');
	};

	const drawHud = () => {
		// bottom track: stage progress, or the boss's health
		const x = 20;
		const w = view.vw - 40;
		const y = VH - 14;
		const B = s.boss;
		const hue = B ? '#fb7185' : theme().hue;
		const k = B ? B.hp / B.max : Math.min(1, s.stageT / STAGE_TIME);
		box(ctx, x, y - 3, w, 6, 3, 'rgba(148,163,184,0.22)');
		if (k > 0.004) box(ctx, x, y - 3, Math.max(6, w * k), 6, 3, hue);
		if (B) {
			text('غول ' + theme().name, view.vw - 22, y - 8 - fs(14) / 2, fs(14), '#fecdd3', 700, 'right');
		} else {
			disc(ctx, x + w * k, y, 6, '#ffffff');
			if (isBossStage()) blit(bosses[(s.stage / 3 - 1) % 3], view.vw - 34, y - 14, 0.26);
		}
		// combo: multiplier and the time left to keep it
		const m = mult();
		if (m > 1) {
			const f = fs(24);
			text('×' + fa(m), 20, 14 + f / 2, f, m >= 5 ? '#fb923c' : '#fcd34d', 900, 'left', 'ltr');
			box(ctx, 20, 20 + f, f * 1.8, 4, 2, 'rgba(148,163,184,0.25)');
			box(ctx, 20, 20 + f, Math.max(4, f * 1.8 * clamp(s.comboT / 1.8, 0, 1)), 4, 2, '#fcd34d');
		}
		// active power-ups with a countdown ring
		let px = view.vw - 40;
		['triple', 'shield'].forEach((id) => {
			const max = powerTime(id);
			const left = s.p[id];
			if (left <= 0) return;
			blit(capsule[id], px, 36);
			ctx.strokeStyle = '#ffffff';
			ctx.lineWidth = 3;
			ctx.beginPath();
			ctx.arc(px, 36, 20, -Math.PI / 2, -Math.PI / 2 + (left / max) * TAU);
			ctx.stroke();
			px -= 52;
		});
		const cx = view.vw / 2;
		if (s.banner > 0 && !s.dock && !station) {
			ctx.globalAlpha = clamp(Math.min(s.banner * 2, (BANNER - s.banner) * 5), 0, 1);
			text('مرحله ' + fa(s.stage), cx, VH * 0.58, fs(40), '#ffffff');
			text(theme().name + (isBossStage() ? '؛ غول در راه است' : ''), cx, VH * 0.58 + fs(38), fs(20), theme().hue, 700);
			ctx.globalAlpha = 1;
		} else if (s.alert > 0) {
			ctx.globalAlpha = clamp(Math.min(s.alert * 2, (2 - s.alert) * 5), 0, 1);
			ctx.fillStyle = 'rgba(127,29,58,0.55)';
			ctx.fillRect(-20, VH * 0.62 - 40, view.vw + 40, 80);
			text('هشدار! غول این مرحله رسید', cx, VH * 0.62, fs(28), '#ffe4e6');
			ctx.globalAlpha = 1;
		}
		// one line of help until the player has really moved
		if (s.stage === 1 && s.moved < 160 && s.t < 12) text(api.touch ? 'انگشتت را روی صفحه بکش؛ شلیک خودکار است' : 'با کلیدهای جهت‌نما یا کشیدن ماوس حرکت کن؛ شلیک خودکار است', cx, VH - 56, fs(18), '#e2e8f0', 700);
	};

	const draw = () => {
		ctx.save();
		cv.reset();
		if (s) shake.apply(ctx);
		drawBack();
		if (!s) {
			// frame behind the start screen
			drawHero({ x: Math.min(view.vw * 0.24, 220), y: VH / 2, vx: 0, vy: 0, inv: 0, shield: 0 }, 0);
			ctx.restore();
			return;
		}
		for (const c of s.comets) {
			if (c.warn <= 0) continue;
			ctx.globalAlpha = (1 - c.warn) * 0.3 + 0.12;
			ctx.fillStyle = '#fb7185';
			ctx.fillRect(-20, c.y - 17, view.vw + 40, 34);
			ctx.globalAlpha = calm ? 1 : 0.6 + 0.4 * Math.sin(c.warn * 25);
			const x = view.vw - 34;
			ctx.beginPath();
			ctx.moveTo(x, c.y - 18);
			ctx.lineTo(x + 20, c.y + 15);
			ctx.lineTo(x - 20, c.y + 15);
			ctx.fill();
			text('!', x, c.y + 4, 24, '#2a0a18', 900, 'center', 'ltr');
			ctx.globalAlpha = 1;
		}
		for (const k of s.pickups) {
			if (k.kind === 'star') {
				blit(softGlow, k.x, k.y, 0.7);
				ctx.save();
				ctx.translate(k.x, k.y);
				ctx.rotate(calm ? 0 : Math.sin(k.t * 2) * 0.4);
				blit(star, 0, 0);
				ctx.restore();
			} else blit(capsule[k.kind], k.x, k.y);
		}
		const art = rocksOf(themeIndex());
		for (const r of s.rocks) {
			ctx.save();
			ctx.translate(r.x, r.y);
			ctx.rotate(r.rot);
			lit(art[r.size][r.art], 0, 0, r.flash);
			ctx.restore();
		}
		for (const d of s.drones) {
			if (d.fire < 0.35 && d.x > s.p.x + 90) blit(shotGlow, d.x - 16, d.y + 4, 1.6 - d.fire * 3);
			lit(drone, d.x, d.y, d.flash);
			lights(d.x, d.y, d.r, d.t, '#fde68a');
		}
		if (s.boss) drawBoss(s.boss);
		for (const c of s.comets) {
			if (c.warn > 0) continue;
			ctx.save();
			ctx.translate(c.x, c.y);
			ctx.scale(-1, 1);
			ctx.drawImage(flame.c, -120, -13, 126, 26); // tail
			ctx.restore();
			blit(shotGlow, c.x, c.y, 2);
			disc(ctx, c.x, c.y, 13, '#ffe4e6');
		}
		for (const b of s.bullets) {
			if (b.vy) {
				ctx.save();
				ctx.translate(b.x, b.y);
				ctx.rotate(b.vy > 0 ? 0.17 : -0.17);
				blit(bolt, -8, 0);
				ctx.restore();
			} else blit(bolt, b.x - 8, b.y);
		}
		for (const e of s.enemyShots) {
			blit(shotGlow, e.x, e.y, 1.15);
			disc(ctx, e.x, e.y, e.r * 0.72, '#ffe4e6');
		}
		if (!s.dying && !s.over) {
			if (has('buddy')) blit(buddyArt, s.buddy.x, s.buddy.y);
			drawHero(s.p, s.t);
		}
		for (const r of rings) {
			const k = r.life / r.max;
			ctx.globalAlpha = k * 0.8;
			ctx.strokeStyle = r.color;
			ctx.lineWidth = 1 + 5 * k;
			ctx.beginPath();
			ctx.arc(r.x, r.y, r.r * (1 - k * k), 0, TAU);
			ctx.stroke();
		}
		ctx.globalAlpha = 1;
		fx.draw(ctx);
		if (s.flash > 0) {
			ctx.globalAlpha = s.flash * (calm ? 0.25 : 0.5);
			ctx.fillStyle = '#e11d48';
			ctx.fillRect(-20, -20, view.vw + 40, VH + 40);
			ctx.globalAlpha = 1;
		}
		ctx.direction = 'ltr'; // «+۱۲۰», not «۱۲۰+»
		texts.draw(ctx);
		if (!s.over) drawHud();
		ctx.restore();
	};

	loop = createLoop((dt) => {
		update(dt);
		if (alive) draw();
	});

	/* ---------- input ---------- */
	const dirOf = (e) => KEYMAP[e.code] || KEYMAP[e.key];
	L.on(window, 'keydown', (e) => {
		if (!api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		if (station) return station.key(e);
		const k = dirOf(e);
		if (k) keys.add(k);
		if (k || GAME_KEYS.has(e.key)) e.preventDefault();
	});
	L.on(window, 'keyup', (e) => keys.delete(dirOf(e)));
	// Relative drag: the astronaut follows the finger's movement, never hides under it.
	L.on(cv.canvas, 'pointerdown', (e) => {
		if (!api.running || !s || s.dying || station || pointer || e.button > 0) return;
		const w = cv.toWorld(e.clientX, e.clientY);
		pointer = { x: w.x, y: w.y, tx: s.p.x, ty: s.p.y, id: e.pointerId, k: e.pointerType === 'mouse' ? 1 : 1.25 };
		try {
			cv.canvas.setPointerCapture(e.pointerId);
		} catch (err) {
			/* pointer already gone */
		}
	});
	L.on(cv.canvas, 'pointermove', (e) => {
		if (!pointer || e.pointerId !== pointer.id) return;
		const w = cv.toWorld(e.clientX, e.clientY);
		// clamping the target (not the finger) keeps the drag responsive after hitting an edge
		pointer.tx = clamp(pointer.tx + (w.x - pointer.x) * pointer.k, 40, view.vw - 40);
		pointer.ty = clamp(pointer.ty + (w.y - pointer.y) * pointer.k, 40, VH - 44);
		pointer.x = w.x;
		pointer.y = w.y;
	});
	const up = (e) => {
		if (pointer && e.pointerId === pointer.id) pointer = null;
	};
	['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => L.on(cv.canvas, t, up));

	ready = true;
	draw();
	loadFont().then(() => alive && !loop.running && draw());

	const inst = {
		start() {
			if (station) station.close();
			station = null;
			s = newRun();
			dress();
			fx.clear();
			texts.list.length = 0;
			rings.length = 0;
			shake.t = shake.mag = 0;
			keys.clear();
			pointer = null;
			setScene(0, view.vw);
			api.hud({ level: s.stage, lives: s.lives, levelLabel: 'مرحله' });
			api.setScore(0);
			loop.start();
		},
		pause() {
			keys.clear();
			pointer = null;
			loop.stop();
		},
		resume() {
			if (s) s.p.inv = Math.max(s.p.inv, 0.8); // a breath after coming back
			loop.start();
		},
		destroy() {
			alive = false;
			loop.stop();
			if (station) station.close();
			L.off();
			cv.destroy();
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
		},
		/* QC hooks */
		get s() {
			return s;
		},
		view,
		keys,
		update,
		draw,
		loop: () => loop,
		spawnBoss,
		addPickup,
		addComet,
		hurt,
		nextStage,
		look: (ids) => heroSprite(new Set(ids), false),
		wear,
		get station() {
			return station;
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
