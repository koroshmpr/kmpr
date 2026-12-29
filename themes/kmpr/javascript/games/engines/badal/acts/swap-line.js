/**
 * «خط مونتاژ» — the film of the silent director, played by the rule of swap.js. On the screen: a brown picture of the old days; a little man
 * tightens screws, is swallowed by the machine, skates along an abyss, swings on the hook of a crane. Nobody says a word.
 * The temper of this director: THE BELT NEVER STOPS AND RUNS FASTER AND FASTER. His shots get shorter and shorter, and no trick of his is done
 * with one tap: three screws are three taps.
 * Behind the scenes (in colour): a wheel of cardboard, an abyss painted on paper, a rope over a pulley.
 */
import { TAU, lerp, clamp, lin, rad, rr, dot, path, line } from '../art.js';
import { l as Lp, R, e as E, p as P } from '../brick.js';
import { ACTORS } from '../people.js';
import { figure, stride, ease } from './kit.js';
import { text, double, shy, cat, mic, hall, ladder, pair, camera, label, keep, note } from './studio.js';

const STAR = ACTORS.bean, DBL = double(STAR), SHY = shy(STAR);
const BAND = () => { R(80, 138, 140, 26, 4, '#f4f0ea'); Lp('M214 150L236 142M214 154L238 160', '#f4f0ea', 6); };
const blind = (p) => ({ ...p, over: BAND }); // he skates with his eyes tied
const wrench = () => { R(-4, -46, 9, 52, 3, '#aeb6c4'); P('M-14-62L-14-46Q0-34 15-46V-62L7-56V-49H-6V-56Z', '#d8dee8'); };
const cup = () => { P('M-13-22H13L10 6H-10Z', '#fff'); E(0, -22, 13, 4, '#8a4a2a'); Lp('M13-16q12 0 8 10-3 5-10 4', '#fff', 4); };

/** A cogwheel; screws = how many of three are tight. */
const gear = (g, x, y, r, a, [c, d], teeth = 12, screws = -1) => {
	g.save(); g.translate(x, y); g.rotate(a);
	g.beginPath(); for (let i = 0; i < teeth; i++) { const q = (i / teeth) * TAU, w = TAU / teeth; for (const [k, f] of [[0.86, 0], [0.86, 0.22], [1, 0.32], [1, 0.68], [0.86, 0.78]]) g.lineTo(Math.cos(q + w * f) * r * k, Math.sin(q + w * f) * r * k); } g.closePath(); g.fillStyle = c; g.fill();
	dot(g, 0, 0, r * 0.7, r * 0.7, d); dot(g, 0, 0, r * 0.62, r * 0.62, c);
	for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU; dot(g, Math.cos(q) * r * 0.4, Math.sin(q) * r * 0.4, r * 0.13, r * 0.13, d); }
	dot(g, 0, 0, r * 0.18, r * 0.18, d); dot(g, 0, 0, r * 0.09, r * 0.09, '#f4e6c4');
	if (screws >= 0) for (let i = 0; i < 3; i++) { const q = (i / 3) * TAU - 0.6; dot(g, Math.cos(q) * r * 0.62, Math.sin(q) * r * 0.62, 6, 6, i < screws ? '#1d8a4c' : '#d8302c'); line(g, [[Math.cos(q) * r * 0.62 - 3, Math.sin(q) * r * 0.62], [Math.cos(q) * r * 0.62 + 3, Math.sin(q) * r * 0.62]], '#fff', 2); }
	g.restore();
};
const stars = (g, x, y, t, r = 26) => { for (let i = 0; i < 5; i++) { const w = t * 5 + (i / 5) * TAU; dot(g, x + Math.cos(w) * r, y + Math.sin(w) * r * 0.26, 3.5, 3.5, '#ffe169'); } };
const steam = (g, x, y, t, k = 1) => { for (let i = 0; i < 5; i++) { const q = (t * 0.7 + i / 5) % 1; dot(g, x + Math.sin(i * 9 + q * 4) * 10 * k, y - q * 74 * k, (6 + q * 20) * k, (5 + q * 15) * k, `rgba(255,255,255,${0.5 * (1 - q)})`); } };
/** The wall of the factory, 700 × 300: high windows, pipes, dials. */
const factory = (g, W, H) => {
	const z = H / 262, w = W / z; g.save(); g.scale(z, z);
	g.fillStyle = lin(g, 0, 0, 0, 262, '#3f7f86', '#6fa8a0', '#a9c8a8'); g.fillRect(0, 0, w, 262);
	const n = Math.ceil(w / 118);
	for (let i = 0; i < n; i++) { const x = w / 2 + (i - n / 2) * 118 + 16; rr(g, x, 26, 86, 104, 5, '#2c5a60'); g.fillStyle = lin(g, 0, 30, 0, 126, '#fff6d4', '#f7d58e'); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) g.fillRect(x + 5 + a * 26, 31 + b * 32, 23, 29); path(g, [[x + 6, 130], [x + 80, 130], [x + 40, 262], [x - 60, 262]], 'rgba(255,244,200,.08)'); }
	for (const [y, c, d] of [[14, '#d98a4a', '#a85f2c'], [146, '#c9ced8', '#8a93a4']]) { g.fillStyle = lin(g, 0, y - 6, 0, y + 7, c, d); g.fillRect(0, y - 6, w, 13); for (let x = 40; x < w; x += 118) rr(g, x, y - 9, 10, 19, 2, d); }
	for (let i = 0; i < n; i++) { const x = w / 2 + (i - n / 2) * 118; line(g, [[x + 4, 150], [x + 4, 262]], '#a85f2c', 9); dot(g, x + 4, 178, 15, 15, '#2c3a44'); dot(g, x + 4, 178, 12, 12, '#fff6da'); line(g, [[x + 4, 178], [x + 4 + Math.cos(i * 2) * 9, 178 - Math.abs(Math.sin(i * 2)) * 9]], '#d8302c', 2.4); }
	g.fillStyle = lin(g, 0, 212, 0, 262, '#5e4a44', '#3a2c30'); g.fillRect(0, 214, w, 60); g.fillStyle = '#8a6a5a'; g.fillRect(0, 212, w, 4);
	g.restore();
};
/** The belt with screws on it, running to the left. */
const belt = (g, W, y, h, x) => { g.fillStyle = lin(g, 0, y, 0, y + h, '#5a5f70', '#2c2f3c'); g.fillRect(-10, y, W + 20, h); g.fillStyle = '#8a90a2'; g.fillRect(-10, y, W + 20, 4); for (let i = -1; i < W / 92 + 2; i++) { const X = i * 92 - (x % 92); rr(g, X, y - 13, 62, 17, 4, '#d9a860'); rr(g, X, y - 13, 62, 5, 3, '#f0c988'); for (const d of [16, 46]) { dot(g, X + d, y - 16, 8, 5, '#dfe5ee'); line(g, [[X + d - 5, y - 16], [X + d + 5, y - 16]], '#6a7284', 2); } } for (let X = -(x % 30); X < W; X += 30) dot(g, X, y + h - 9, 4, 4, '#8a90a2'); };

/** A close-up: [where he stands (0–1), which way he looks, arms, mood] */
const CLOSE = {
	work: [0.5, 1, [2.1, 2.1], 'cool'],
	feed: [0.44, 1, [0.2, 0.2], 'cool'],
	tic: [0.5, -1, [2.3, 2.3], 'cool'],
	tea: [0.46, 1, [2.25, 0.2], 'happy'],
	end: [0.5, 1, [0.25, 0.25], 'happy'],
};

export const FILM = (n) => {
	const v = n ? 0.84 : 1; // how short his patience is
	const shots = [
		['work', 0, 3.7 * v, '(با دست: خودش. پیچ. پیچ. پیچ!)', ['gear', 0.4, 0, { taps: n ? 4 : 3 }]],
		['gears', 1, 3.3 * v, '(با دست: بدل! بپر توی چرخ‌دنده!)'],
		['feed', 0, 3.2 * v, '(با دست: خودش. ناهار. بلال!)', ['cliff', 0.35, 0, { taps: n ? 4 : 3 }]],
		['skate', 1, 2.9 * v, '(با دست: بدل! چشم‌بسته! لب پرتگاه!)'],
		['tic', 0, 2.9 * v, '(با دست: خودش. همه‌چیز پیچ است!)', ['hook', 0.3, 0, { taps: n ? 5 : 4 }]],
		['swing', 1, 2.5 * v, '(با دست: بدل! قلاب! تاب!)'],
		['tea', 0, 2.3 * v, '(با دست: چای! ده ثانیه! نه، دو!)', ['mic', 0.25, 1.7]],
		['run', 1, 2.2 * v, '(با دست: بدل! بدو! برعکس!)'],
		['end', 0, 2.6 * v, '(با دست: خودش. لبخند. تمام!)', ['cat', 0.3, 1.7]],
	];
	const V = n ? 1.25 : 1, ran = (id, sec) => sec * 60 * V * (1 + shots.findIndex((q) => q[0] === id) * 0.18); // the belt, faster from shot to shot
	return {
		boss: 'chaplin', star: 'bean', shots, GOOD: ['gears', 'skate', 'swing'], OUCH: ['nohook', 'nogear'],
		how: 'نوار نقاله هی تندتر می‌شود. هر حقه چند ضربه می‌خواهد: پشت سر هم بزن!',
		PREP: { gear: 'nogear', cliff: 'nocliff', hook: 'nohook' },
		TAG: { gear: 'پیچ‌ها را سفت کن', cliff: 'نقاشی پرتگاه را بچسبان', hook: 'قلاب را بکش بالا', mic: 'میکروفون!', cat: 'گربه!' },
		DONE: { gear: 'چرخ‌دنده آماده!', cliff: 'پرتگاه آماده!', hook: 'قلاب آماده!', mic: 'میکروفون بالا!', cat: 'پیشته!' },
		HALL: { nogear: ['چرخ‌دنده در رفت! پیچش شل بود!', 'کارخانه را خراب کرد!'], nocliff: ['پرتگاه کو؟ این که زمین صاف است!', 'برای چی دست و پا می‌زند؟'], nohook: ['آخ! این یکی صدا داشت!', 'قلاب به چی وصل بود؟'], mic: ['مگر صامت نبود؟ میکروفون برای چی؟', 'آن چیست بالای سرش؟!'] },
		SCOLD: { stache: ['(با دست: سبیل! سبیل!! نه!)'], star: ['(با دست: ستاره؟! توی خطر؟! وای!)'], nogear: ['(با دست: پیچ! پیچ شل بود!)'], nocliff: ['(با دست: پرتگاه کو؟! کو؟!)'], nohook: ['(با دست: قلاب! گرومپ!)'], mic: ['(با دست: فیلم صامت است! میکروفون؟!)'], cat: ['(با دست: گربه! بیرون!)'] },
		/** What the audience sees; a box W wide and 262 high. */
		film(g, W, H, { id, u, sec, on, t, evs }) {
			const C = CLOSE[id], back = (key, dark) => keep(g, `line${key}${Math.round(W)}`, W, H, (c) => { if (key === 'b') { c.translate(-W * 0.35, -H * 0.2); c.scale(1.7, 1.7); } factory(c, W, H); if (dark) { c.fillStyle = `rgba(20,24,30,${dark})`; c.fillRect(0, 0, W, H); } });
			if (C) {
				const [fx, dir, arms, mood] = C, jerk = Math.sin(sec * 17 * V);
				if (id === 'end') keep(g, `lineend${Math.round(W)}`, W, H, (c) => { c.fillStyle = lin(c, 0, 0, 0, H, '#9ccfe0', '#ffeec0'); c.fillRect(0, 0, W, H); dot(c, W * 0.78, 74, 90, 90, rad(c, W * 0.78, 74, 90, 'rgba(255,255,230,1)', 'rgba(255,255,230,0)')); path(c, [[0, 200], [W * 0.3, 170], [W * 0.62, 196], [W, 164], [W, H], [0, H]], '#8fae74'); path(c, [[W * 0.47, 184], [W * 0.53, 184], [W * 0.98, H], [W * 0.02, H]], '#d9c49a'); for (let i = 0; i < 5; i++) for (const d of [-1, 1]) { const q = i / 5, X = W / 2 + d * (30 + q * q * W * 0.6), Y = 190 + q * q * 70, r = 9 + q * 26; line(c, [[X, Y], [X, Y - r * 1.4]], '#6a4a34', 2 + q * 5); dot(c, X, Y - r * 2, r * 0.8, r, '#6f9a5c'); } }); else back('b', 0.18);
				if (id === 'tic') for (let i = 0; i < 9; i++) { const a = sec * 1.5 + (i / 9) * TAU, X = W / 2 + Math.cos(a) * W * 0.38, Y = 118 + Math.sin(a) * 84; g.save(); g.translate(X, Y); g.rotate(a * 2); g.beginPath(); for (let q = 0; q < 6; q++) g.lineTo(Math.cos((q / 6) * TAU) * 17, Math.sin((q / 6) * TAU) * 17); g.closePath(); g.fillStyle = '#dfe5ee'; g.fill(); dot(g, 0, 0, 8, 8, '#4a5262'); g.restore(); }
				const wild = id === 'tic' && !on, bob = id === 'work' && !on ? Math.abs(jerk) * 5 : 0;
				figure(g, on ? DBL : STAR, W * fx + (wild ? Math.sin(sec * 26) * 4 : 0), H + 205 + bob, 3.1, { dir, turn: on ? 4 : id === 'work' ? 0 : 12, lean: wild ? Math.sin(sec * 9) * 0.1 : 0, arms: on ? [2.7 + Math.sin(t * 12) * 0.25, 0.2] : id === 'work' || wild ? [arms[0] + jerk * 0.3, arms[1] - jerk * 0.3] : arms, mood: on ? 'happy' : id === 'feed' ? (u > 0.7 ? 'dizzy' : 'cool') : mood, t, prop: on ? null : id === 'tea' ? cup : id === 'work' || id === 'tic' ? wrench : null, behind: !on && (id === 'work' || id === 'tic') ? wrench : null });
				if (id === 'work') belt(g, W, 232, 40, ran(id, sec) * 2.2);
				if (id === 'feed' && !on) {
					const m = 209, x = W * fx + 14, quick = sec * (6 + sec * 9);
					line(g, [[W + 10, 60], [W * 0.82, 120], [x + 82, m]], '#8a93a4', 13); dot(g, W * 0.82, 120, 12, 12, '#d8302c');
					rr(g, x - 66, m - 17, 136, 34, 16, '#ffd34a'); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) dot(g, x - 56 + i * 14, m - 11 + (((j * 11 + quick * 6) % 33)) - 5, 5.6, 4.6, (i + j) % 2 ? '#ffe680' : '#eeb02c');
					for (let i = 0; i < 12; i++) { const q = (sec * 2.2 + i / 12) % 1, a = -0.3 - (i % 7) * 0.4; dot(g, x + Math.cos(a) * q * 170, m + Math.sin(a) * q * 130 + q * q * 90, 5, 4, '#ffd34a'); }
				}
				if (id === 'tea') { steam(g, W * fx + 120, 120, t, 1.2); note(g, W * 0.8, 60, 'استراحت: ۲ ثانیه', 15); }
				return;
			}
			const G = 222, z = 0.6, who = on ? SHY : STAR;
			back('a', 0.1);
			if (id === 'gears') {
				const ok = evs.gear.done >= 0, a = ran(id, sec) * 0.022, X = W * 0.42, Y = 188, r = 80;
				gear(g, W * 0.12, 60, 74, a * 1.24 + 0.2, ['#8a93a4', '#5a6274'], 12); gear(g, W * 0.74, 70, 84, a * 1.1, ['#8a93a4', '#5a6274'], 14);
				if (ok || u < 0.45) {
					gear(g, X, Y, r, -a, ['#c98a44', '#8a5a2c'], 14); gear(g, X + 158, Y + 26, 70, a * 1.31, ['#c98a44', '#8a5a2c'], 11);
					const q = lerp(-2.7, -0.42, ease(u)), R2 = r - 2; // he rides over the wheel and tightens it on the way
					g.save(); g.translate(X + Math.cos(q) * R2, Y + Math.sin(q) * R2); g.rotate(q + Math.PI / 2); figure(g, who, 0, 0, z, { ...stride(sec * 12, 0.5), arms: [1.6 + Math.sin(sec * 20) * 0.5, 2.2 - Math.sin(sec * 20) * 0.5], mood: 'shout', t, prop: wrench, behind: wrench, ground: false }); g.restore();
				} else { const f = ease((u - 0.45) * 5); gear(g, X - f * 120, Y + f * 6, r * 0.8, -a - f * 2, ['#c98a44', '#8a5a2c'], 14); figure(g, who, X + 60, G + 12, z, { legs: [1.4, 1.2], arms: [1.8, 1.4], mood: 'dizzy', t, ground: false }); stars(g, X + 60, G - 76, t); note(g, X + 60, 62, 'تِلِق!', 22); }
			} else if (id === 'skate') {
				const ok = evs.cliff.done >= 0, x = W * 0.5 + Math.sin(sec * 2.6 * V) * W * 0.24, edge = W * 0.56, Y = 150;
				if (ok) { // the floors of the shop, far below
					g.fillStyle = '#1c2028'; g.fillRect(edge, Y, W, H); for (let i = 0; i < 4; i++) { const y = Y + 26 + i * 25, d = i * 20; g.fillStyle = ['#7a6a58', '#665848', '#54483c', '#443a32'][i]; g.fillRect(edge + 34 + d, y, W, 7); for (let q = 0; q < 6; q++) { dot(g, edge + 60 + d + q * (44 - i * 5), y - 7 + i, 4 - i * 0.6, 6 - i * 0.8, ['#f0933a', '#5fb8d8', '#e8483c'][q % 3]); } } for (let i = 0; i < 3; i++) line(g, [[W * 0.7 + i * 70, Y], [W * 0.72 + i * 60, H]], 'rgba(255,255,255,.08)', 8);
					rr(g, -10, Y, edge + 12, H, 3, lin(g, 0, Y, 0, H, '#d9b98a', '#8a6a4a')); g.fillStyle = 'rgba(80,50,30,.35)'; for (let i = 0; i < 6; i++) g.fillRect(0, Y + 14 + i * 18, edge, 2); rr(g, edge - 14, Y - 3, 18, 9, 2, '#7a4a30');
					line(g, [[edge - 90, Y], [edge - 90, Y - 40]], '#7a4a30', 5); rr(g, edge - 122, Y - 62, 64, 26, 4, '#ffd23f'); text(g, 'خطر!', edge - 90, Y - 48, 16, '#7a1f1f');
				} else { rr(g, -10, Y, W + 20, H, 0, lin(g, 0, Y, 0, H, '#d9b98a', '#8a6a4a')); g.fillStyle = 'rgba(80,50,30,.35)'; for (let i = 0; i < 6; i++) g.fillRect(0, Y + 14 + i * 18, W, 2); note(g, W * 0.76, 66, 'این که زمین است!'); }
				const d = Math.cos(sec * 2.6 * V) > 0 ? 1 : -1, over = ok && x > edge;
				if (over) line(g, [[edge - 4, Y - 1], [x - 24, Y - 1]], '#7a4a30', 7);
				figure(g, blind(on ? DBL : STAR), x, Y - 6, z, { dir: d, legs: [Math.sin(sec * 7) * 0.6, over ? 0.7 : -Math.sin(sec * 7) * 0.6], arms: over ? [2.2 + Math.sin(t * 18) * 0.7, -1.8 + Math.cos(t * 16) * 0.7] : [1.4, -1.2], lean: over ? Math.sin(t * 9) * 0.25 : 0.12, mood: 'cool', t });
				for (const q of [-9, 9]) dot(g, x + q, Y - 3, 4, 4, '#2c2f3c');
			} else if (id === 'swing') {
				const ok = evs.hook.done >= 0, a = Math.sin(sec * 3.4 * V - 1.2) * 0.75, X = W * 0.5, L = 122;
				gear(g, W * 0.1, 214, 52, sec * 2, ['#c98a44', '#8a5a2c'], 11); gear(g, W * 0.9, 220, 60, -sec * 2, ['#8a93a4', '#5a6274'], 11); steam(g, W * 0.24, 206, t); steam(g, W * 0.78, 204, t + 0.4);
				if (ok || u < 0.3) { g.save(); g.translate(X, -26); g.rotate(-a); for (let i = 0; i < 11; i++) { g.beginPath(); g.ellipse(0, i * 11 + 8, i % 2 ? 3 : 5, 7, 0, 0, TAU); g.strokeStyle = '#dfe5ee'; g.lineWidth = 3; g.stroke(); } g.beginPath(); g.arc(0, L + 12, 11, -0.6, 2.7); g.strokeStyle = '#d8302c'; g.lineWidth = 6; g.stroke(); figure(g, who, 0, L + 96, z, { legs: [0.5 - a, -0.4 - a], arms: [3.05, 3.0], mood: 'shout', t, ground: false }); g.restore(); } else { line(g, [[X, 0], [X, 34]], '#dfe5ee', 4); figure(g, who, X, G + 8, z, { legs: [1.35, 1.2], arms: [2.6, 2.4], mood: 'dizzy', t, ground: false }); stars(g, X, G - 78, t); note(g, X + 84, 90, 'گرومپ!', 22); }
			} else { // run: the belt the wrong way round, and a press behind him
				const q = stride(sec * 20 * V), x = W * 0.56 + Math.sin(sec * 2.4) * 40, h = Math.abs(Math.sin(sec * 7)) * 66;
				belt(g, W, G, 44, -ran(id, sec) * 4 + 1e4);
				rr(g, W * 0.12, -10, 90, 110 + h, 4, lin(g, W * 0.12, 0, W * 0.12 + 90, 0, '#8a93a4', '#5a6274')); rr(g, W * 0.12 - 10, 92 + h, 110, 24, 4, '#d8302c'); for (let i = 0; i < 5; i++) path(g, [[W * 0.12 - 6 + i * 22, 116 + h], [W * 0.12 + 12 + i * 22, 116 + h], [W * 0.12 + 3 + i * 22, 130 + h]], '#dfe5ee');
				figure(g, who, x, G - 16 - q.bounce * 0.5, z, { ...q, lean: 0.24, mood: 'shout', t }); for (let i = 0; i < 4; i++) line(g, [[x - 60 - i * 9, G - 80 + i * 18], [x - 34 - i * 6, G - 80 + i * 18]], 'rgba(255,255,255,.7)', 3);
			}
		},
		/** The old days: everything brown, a flicker, a scratch. */
		grade(g, W, H, t) {
			g.save(); g.globalCompositeOperation = 'color'; g.fillStyle = '#b39a70'; g.fillRect(0, 0, W, H); g.restore();
			const f = Math.floor(t * 12); g.fillStyle = `rgba(${f % 2 ? '255,246,220' : '30,20,10'},${0.03 + ((f * 7) % 5) * 0.012})`; g.fillRect(0, 0, W, H);
			if (f % 5 < 2) g.fillStyle = 'rgba(255,250,230,.4)', g.fillRect(((f * 97) % 100) / 100 * W, 0, 1.4, H);
			for (let i = 0; i < 3; i++) dot(g, ((f * 53 + i * 211) % 100) / 100 * W, ((f * 31 + i * 97) % 100) / 100 * H, 2, 1.4, 'rgba(30,20,10,.5)');
		},
		stray(g, W, H, k, p, t) { if (k === 'mic') mic(g, W * 0.3, lerp(-40, 86, p), 2, W * 0.1, -30); else if (k === 'cat') cat(g, lerp(W + 70, W * 0.78, p), H - 16, 2.3, t); },
		where(k, e, W, H, low) { const F = H - low, cx = W / 2 + 6, bh = Math.min(F - 44, 240); return k === 'gear' ? [cx + 88, F - 46] : k === 'cliff' ? [cx + 100, F - 52] : k === 'hook' ? [cx + 90, F - bh + 34] : k === 'mic' ? [cx + 8, lerp(0, F - 168, e.p) + 4] : [lerp(W + 30, cx + 64, e.p), F - 22]; },
		/** The set; W × H in its own units, the lowest `low` of them are under the button. */
		set(g, W, H, { id, u, sec, k, on, need, t, low, evs, past, hit }) {
			const L = hall(g, W, H, low, (g, bw, bh) => keep(g, `lineset${Math.round(bh)}`, bw, bh, (c) => factory(c, bw, bh))), { F, cx, by, mid } = L;
			const C = CLOSE[id], Z = 0.9, gr = evs.gear, cl = evs.cliff, hk = evs.hook, CARD = ['#e0b070', '#b98444'];
			// the wheel of cardboard with its three screws
			if (!past.gears && id !== 'gears') { const s = gr.done >= 0 ? 9 : gr.hits; gear(g, cx + 88, F - 46, 42, gr.done >= 0 ? t * 1.5 : Math.sin(t * 5) * 0.12, CARD, 12, s); line(g, [[cx + 88, F - 46], [cx + 70, F]], '#8a5a2c', 5); line(g, [[cx + 88, F - 46], [cx + 106, F]], '#8a5a2c', 5); label(g, cx + 88, F + 9, 'مقوا', 0, 8, '#5a3a1c'); }
			// the abyss: a roll of paper, unrolled by every tap
			if (past.gears && !past.skate && id !== 'skate') { const x0 = cx + 86, q = cl.done >= 0 ? 1 : cl.hits / 3; rr(g, x0 - 6, F - 96, 40, 96, 3, '#e8dcc0'); g.save(); g.beginPath(); g.rect(x0 - 6, F - 96, 40, 16 + 80 * q); g.clip(); rr(g, x0 - 3, F - 93, 34, 90, 2, '#1c2028'); for (let i = 0; i < 5; i++) { g.fillStyle = '#7a6a58'; g.fillRect(x0 + i * 3, F - 84 + i * 17, 31, 4); } g.restore(); if (q < 1) rr(g, x0 - 10, F - 84 + 80 * q, 48, 11, 5, '#fff6da'); label(g, x0 + 14, F + 9, 'پرتگاه', 0, 8); }
			// the hook on its rope
			if (!past.swing && id !== 'swing') { const y = lerp(by + 78, by + 34, hk.done >= 0 ? 1 : hk.hits / 4); line(g, [[cx + 90, 10], [cx + 90, y - 10]], '#e8d9b0', 3); g.beginPath(); g.arc(cx + 90, y + 2, 11, -0.6, 2.7); g.strokeStyle = '#d8302c'; g.lineWidth = 6; g.stroke(); dot(g, cx + 90, 14, 9, 9, '#8a93a4'); }
			ladder(g, L, { arms: need ? [1.6 + Math.sin(sec * 9) * 0.5, 1.2] : [0.3, 0.3], mood: need ? 'happy' : 'cool', t });
			const act = (who, x) => {
				const wrong = (who === DBL) !== !!need;
				if (C) { const j = Math.sin(sec * 17 * V), busy = !wrong && (id === 'work' || id === 'tic'); if (id === 'work' || id === 'feed') rr(g, x + 26, F - 46, 44, 46, 4, '#8a93a4'); figure(g, who, x, F, Z, { dir: C[1], turn: 12, arms: wrong ? [2.7 + Math.sin(t * 12) * 0.25, 0.2] : busy ? [1.5 + j * 0.3, 1.5 - j * 0.3] : C[2], mood: wrong ? 'happy' : id === 'feed' && u > 0.7 ? 'dizzy' : C[3], t, prop: wrong ? null : id === 'tea' ? cup : busy ? wrench : null, behind: busy ? wrench : null }); if (id === 'feed' && !wrong) { g.save(); g.translate(x + 6, F - 74); rr(g, -22, -6, 44, 12, 6, '#ffd34a'); for (let i = 0; i < 6; i++) dot(g, -16 + i * 6.5, Math.sin(sec * 30 + i) * 2.5, 2.4, 2.2, '#eeb02c'); line(g, [[22, 0], [46, -20], [50, 30]], '#8a93a4', 5); g.restore(); } return; }
				if (wrong) return figure(g, who, x + Math.sin(t * 40) * 2, F, Z, { arms: [2.7, 2.6], lift: 18, mood: hit ? 'dizzy' : 'shout', t });
				if (id === 'gears') {
					if (gr.done < 0 && u > 0.45) { gear(g, x + 60, F - 34, 40, 1.2, CARD, 12, 0); stars(g, x - 20, F - 110, t); return figure(g, who, x - 20, F, Z, { legs: [1.4, 1.2], arms: [1.8, 1.4], mood: 'dizzy', t, ground: false }); }
					const q = stride(sec * 12, 0.5); gear(g, x, F - 40, 48, -sec * 2.4, CARD, 12, gr.done >= 0 ? 3 : gr.hits); line(g, [[x - 22, F], [x, F - 40], [x + 22, F]], '#8a5a2c', 6);
					return figure(g, who, x, F - 84 - q.bounce * 0.4, Z * 0.92, { ...q, arms: [1.6 + Math.sin(sec * 20) * 0.5, 2.2 - Math.sin(sec * 20) * 0.5], mood: 'shout', t, prop: wrench, behind: wrench, ground: false });
				}
				if (id === 'skate') {
					if (cl.done >= 0) { path(g, [[x - 74, F + 2], [x + 74, F + 2], [x + 92, F + 20], [x - 92, F + 20]], '#1c2028'); for (let i = 0; i < 3; i++) line(g, [[x - 70 - i * 6, F + 6 + i * 5], [x + 70 + i * 6, F + 6 + i * 5]], '#7a6a58', 2); label(g, x + 62, F + 12, 'نقاشی', 0, 8); }
					const X = x + Math.sin(sec * 2.6 * V) * 26; for (const q of [-13, 13]) dot(g, X + q, F - 3, 4.5, 4.5, '#2c2f3c');
					return figure(g, blind(who), X, F - 6, Z, { dir: Math.cos(sec * 2.6 * V) > 0 ? 1 : -1, legs: [Math.sin(sec * 7) * 0.5, -Math.sin(sec * 7) * 0.5], arms: [2.2 + Math.sin(t * 18) * 0.6, -1.6 + Math.cos(t * 16) * 0.6], lean: Math.sin(t * 9) * 0.2, mood: 'cool', t });
				}
				if (id === 'swing') {
					if (hk.done < 0 && u > 0.3) { stars(g, x, F - 100, t); return figure(g, who, x, F, Z, { legs: [1.35, 1.2], arms: [2.6, 2.4], mood: 'dizzy', t, ground: false }); }
					const a = Math.sin(sec * 3.4 * V - 1.2) * 0.2, Y = F - 132; g.save(); g.translate(x, 10); g.rotate(-a); line(g, [[0, 0], [0, Y - 10]], '#e8d9b0', 3); g.beginPath(); g.arc(0, Y, 9, -0.6, 2.7); g.strokeStyle = '#d8302c'; g.lineWidth = 5; g.stroke(); figure(g, who, 0, F - 22, Z, { legs: [0.5 - a * 3, -0.4 - a * 3], arms: [3.05, 3.0], mood: 'shout', t, ground: false }); g.restore(); return label(g, x + 58, F - 8, '۱۲ سانت', -0.06, 8);
				}
				const q = stride(sec * 20 * V); rr(g, x - 50, F - 10, 100, 11, 5, '#15111f'); for (let i = 0; i < 5; i++) dot(g, x - 38 + i * 18 + ((sec * 120) % 18) - 9, F - 4, 3, 3, '#6a5580'); figure(g, who, x, F - 9 - q.bounce * 0.6, Z, { ...q, lean: 0.2, mood: 'shout', t });
			};
			pair(g, L, { k, on, t, STAR, DBL, act });
			camera(g, L, t);
			if (evs.mic.p > 0) mic(g, cx + 8, lerp(0, F - 168, evs.mic.p), 1, cx - 90, -10);
			if (evs.cat.p > 0) cat(g, lerp(W + 30, cx + 64, evs.cat.p), F, 1, t);
		},
	};
};
