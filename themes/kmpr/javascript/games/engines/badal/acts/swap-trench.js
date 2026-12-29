/**
 * «کانال ستارهٔ مرغ» — the film of the director who owns a galaxy and one lamp, played by the rule of swap.js. On the screen: a small ship in a
 * long canyon of steel, a duel with swords of light, a star that bursts. The temper of this director: SWITCH THE COMPUTER OFF AND TRUST. In the
 * shots that matter the storyboard goes dark; only a lamp blinks, twice, and then comes the cut.
 * Behind the scenes: the canyon is made of egg boxes, the swords are fluorescent tubes, the black lord wears a cooking pot, and what bursts is a pillow.
 */
import { TAU, lerp, clamp, lin, rad, rr, dot, path, line, layer, dice } from '../art.js';
import { p as P, e as E, R, two, stubble } from '../brick.js';
import { ACTORS } from '../people.js';
import { figure, stride, ease, streaks } from './kit.js';
import { text, double, shy, crew, mic, hall, ladder, pair, camera, label, keep, note } from './studio.js';

/** The pilot of a very old ship: white shirt, black waistcoat; no hat today. */
const STAR = { ...ACTORS.ford, body: ['#fbf6ea', '#d8cdb8'], legs: ['#33415e', '#1f2a42'], stripe: '#d8302c', shoe: '#1c1a26', belt: '#4a2f1e', hat: 0, hi: 0, mid: 0, prop: 0, back: 0, face: () => stubble('rgba(70,45,30,.22)'), chest: () => { P('M132 206H168L150 262Z', '#f0b987'); two(() => P('M124 206L92 214 96 316H132L128 240Z', '#26232e')); R(100, 262, 18, 5, 2, '#4a4656'); }, hair: () => P('M80 150C68 94 100 60 154 60 206 60 232 94 220 150L209 146Q209 120 195 106 160 122 116 98 98 110 91 146Z', ['#8a5c38', '#4e3220', 60, 150]) };
const DBL = double(STAR), SHY = shy(STAR);
/** The black lord: a pot on his head, a curtain for a cloak. */
const LORD = { ...crew(), body: ['#2c2a36', '#121118'], legs: ['#22202a', '#0f0e14'], shoe: '#0c0b10', belt: '#4a4656', skin: 'fair', eye: { k: 'dot' }, brow: 0, mouth: 0, ears: 0, back: () => P('M100 206L50 384H250L200 206Z', ['#3a1f2c', '#17101a', 206, 384]), chest: () => { R(126, 236, 48, 30, 4, '#4a4656'); for (const [x, c] of [[136, '#ff4d5e'], [150, '#8fe3ff'], [164, '#ffd23f']]) E(x, 251, 5, 5, c); }, over: () => { P('M88 142H212V204Q150 220 88 204Z', '#17151d'); for (let i = 0; i < 5; i++) R(126 + i * 11, 176, 5, 22, 2, '#5a5666'); }, hat: () => { P('M78 140V96Q78 74 100 74H200Q222 74 222 96V140Z', ['#4a4656', '#15131b', 74, 140]); R(70, 134, 160, 12, 6, '#5a5666'); R(140, 62, 20, 14, 5, '#5a5666'); R(46, 96, 32, 13, 6, '#2a2832'); R(222, 96, 32, 13, 6, '#2a2832'); } };
const tube = (c, on) => (t) => { R(-5, -8, 10, 26, 3, '#8a93a4'); if (on) { R(-15, -170, 30, 168, 15, c[2]); R(-9, -164, 18, 160, 9, c[1]); R(-4.5, -160, 9, 152, 4.5, c[0]); } else R(-5, -160, 10, 154, 4, '#c9ced8'); };
const BLUE = ['#f2fdff', 'rgba(110,200,255,.75)', 'rgba(110,200,255,.25)'], RED = ['#fff0ee', 'rgba(255,80,80,.8)', 'rgba(255,80,80,.28)'];
const stars = (g, x, y, t, r = 26) => { for (let i = 0; i < 5; i++) { const w = t * 5 + (i / 5) * TAU; dot(g, x + Math.cos(w) * r, y + Math.sin(w) * r * 0.26, 3.5, 3.5, '#ffe169'); } };
/** A hen that has lost her way. */
const hen = (g, x, y, z, t) => { g.save(); g.translate(x, y); g.scale(-z, z); const b = Math.abs(Math.sin(t * 9)) * 3; for (const d of [-6, 6]) { line(g, [[d, -10], [d + Math.sin(t * 9 + d) * 3, 0]], '#f0932a', 3.5); } g.translate(0, -b); path(g, [[-20, -26], [-38, -44], [-32, -24], [-36, -20]], '#e8ddd0'); dot(g, -2, -22, 23, 16, '#fff'); dot(g, -6, -22, 13, 8, '#eadfd2'); rr(g, 8, -50, 18, 32, 9, '#fff'); for (const [q, r] of [[11, 5], [17, 6], [23, 5]]) dot(g, q, -52, r, r, '#e2352f'); path(g, [[25, -42], [38, -37], [25, -33]], '#f0a02a'); dot(g, 25, -30, 3.5, 5, '#e2352f'); dot(g, 19, -41, 2.6, 3, '#1b1520'); g.restore(); };

/** Space: 1200 × 300, deep blue with a violet cloud. */
let sky = null;
const space = () => sky ||= layer(1200, 300, 1.2, (g) => { g.fillStyle = lin(g, 0, 0, 0, 300, '#0b1030', '#1d1a4a', '#3a2460'); g.fillRect(0, 0, 1200, 300); for (const [x, y, r, c] of [[300, 90, 200, 'rgba(120,90,220,.35)'], [860, 190, 240, 'rgba(220,90,170,.22)'], [600, 40, 180, 'rgba(70,140,230,.25)']]) dot(g, x, y, r, r, rad(g, x, y, r, c, 'rgba(0,0,0,0)')); const q = dice(8); for (let i = 0; i < 190; i++) { const s = 0.6 + q() * 1.5; g.globalAlpha = 0.35 + q() * 0.65; dot(g, q() * 1200, q() * 300, s, s, '#fff'); } g.globalAlpha = 1; });
const deep = (g, W, H, x = 0) => { const L = space(), z = H / 300; g.drawImage(L.c, -(x % 300) - 60, 0, 1200 * z * 1.5, H); };
/** The wall of the canyon: towers that are the bumps of an egg box; h = how high, d = −1 hangs from above. */
const wall = (g, W, y, h, x, d, [a, b, c]) => { g.fillStyle = lin(g, 0, y, 0, y + d * h, a, b); g.fillRect(-10, Math.min(y, y + d * h), W + 20, h); for (let i = -1; i < W / 58 + 2; i++) { const X = i * 58 - (x % 58), k = Math.floor(x / 58) + i, t = 18 + ((k * 37) % 5) * 7; path(g, [[X + 5, y + d], [X + 14, y - d * t], [X + 40, y - d * t], [X + 50, y + d]], a); path(g, [[X + 33, y - d * t], [X + 40, y - d * t], [X + 50, y + d], [X + 41, y + d]], b); rr(g, X + 12, Math.min(y - d * t, y - d * t + d * 4), 30, 4, 2, c); for (let q = 0; q < 3; q++) if ((k + q) % 3) g.fillStyle = (k + q) % 4 ? '#ffe08a' : '#ff8a7a', g.fillRect(X + 17 + q * 7, y + d * (12 + q * 9), 4, 3); } };
/** The ship, open above, its middle at (x, y); the pilot sits in it: first `who`, then the hull. */
const ship = (g, x, y, z, a, t, pilot) => {
	g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z);
	for (const d of [-13, 13]) { const f = 34 + Math.sin(t * 50 + d) * 10; path(g, [[-74, d - 7], [-74 - f, d], [-74, d + 7]], 'rgba(143,227,255,.85)'); path(g, [[-74, d - 4], [-74 - f * 0.6, d], [-74, d + 4]], '#fff'); }
	path(g, [[-50, -14], [-84, -46], [-60, -46], [-20, -14]], '#c8382c');
	pilot();
	path(g, [[-76, -18], [30, -18], [96, 4], [30, 24], [-76, 22]], lin(g, 0, -18, 0, 24, '#f2f0ea', '#a7adbd')); path(g, [[30, -18], [96, 4], [60, 6], [26, -4]], '#d8302c'); g.fillStyle = '#d8302c'; g.fillRect(-60, 6, 78, 5);
	rr(g, -80, -20, 16, 16, 4, '#5a6274'); rr(g, -80, 6, 16, 18, 4, '#5a6274'); dot(g, -36, 0, 8, 8, '#5a6274'); dot(g, -36, 0, 4, 4, '#ffd23f'); path(g, [[4, -18], [24, -38], [32, -36], [34, -17]], 'rgba(143,227,255,.5)');
	path(g, [[-44, 20], [-66, 46], [-34, 46], [0, 22]], '#c8382c');
	g.restore();
};
/** The star of the hens: a grey ball with a trench, a comb and a beak. k = 0 whole … 1 gone. */
const henstar = (g, x, y, r, t) => { for (const [d, q] of [[-0.3, 0.16], [0, 0.2], [0.3, 0.16]]) dot(g, x + d * r, y - r * 1.02, r * q, r * q, '#c8382c'); dot(g, x, y, r, r, rad(g, x - r * 0.4, y - r * 0.4, r * 1.7, '#dfe3ec', '#8a93a8', '#474e64')); g.fillStyle = 'rgba(40,46,66,.5)'; g.fillRect(x - r * 0.99, y - r * 0.05, r * 1.98, r * 0.09); for (let i = 0; i < 16; i++) { const a = i * 2.4, d = Math.sqrt((i + 1) / 17) * r * 0.86; g.fillStyle = i % 3 ? 'rgba(255,226,140,.8)' : 'rgba(60,68,92,.5)'; g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.06, r * 0.035); } dot(g, x + r * 0.42, y - r * 0.42, r * 0.17, r * 0.17, '#3a4054'); dot(g, x + r * 0.44, y - r * 0.43, r * 0.08, r * 0.08, '#8fff9a'); path(g, [[x + r * 0.86, y - r * 0.4], [x + r * 1.24, y - r * 0.22], [x + r * 0.95, y - r * 0.12]], '#f0a02a'); };
const feathers = (g, x, y, k, r, n = 34) => { for (let i = 0; i < n; i++) { const a = i * 2.399, d = r * (0.25 + ((i * 37) % 20) / 22) * (1 - (1 - k) ** 2.4), X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d * 0.8 + k * k * 40; g.save(); g.translate(X, Y); g.rotate(a + k * 5 * (i % 2 ? 1 : -1)); dot(g, 0, 0, 10, 3.6, i % 4 ? '#fff' : '#ffe9c8'); line(g, [[-10, 0], [10, 0]], '#d9d0dc', 1.2); g.restore(); } };
const lamp = (g, x, y, z, k) => { if (k) { g.save(); g.globalCompositeOperation = 'lighter'; dot(g, x, y, 120 * z, 120 * z, rad(g, x, y, 120 * z, `rgba(255,232,150,${0.75 * k})`, 'rgba(255,232,150,0)')); g.restore(); } g.save(); g.translate(x, y); g.scale(z, z); line(g, [[0, -60], [0, -24]], '#8a93a4', 3); rr(g, -8, -26, 16, 14, 3, '#8a93a4'); dot(g, 0, 0, 16, 17, k > 0.1 ? '#fff6c0' : '#d9c98a'); dot(g, -5, -5, 4, 5, 'rgba(255,255,255,.8)'); g.restore(); };

/** A close-up: [which way he looks, arms, mood] */
const CLOSE = { pilot: [1, [1.9, 0.2], 'cool'], force: [1, [0.2, 0.2], 'happy'], shock: [-1, [2.6, 2.4], 'shout'], calm: [1, [2.4, 0.2], 'happy'], end: [1, [0.2, 0.2], 'happy'] };

export const FILM = (n, r) => {
	const v = n ? 0.94 : 1, wait = (a, b) => a + r() * b, dark = { blind: true };
	const shots = [
		['pilot', 0, 3.2 * v, 'خلبان! خودش! کمربند… این کشتی کمربند ندارد.', ['ship', 0.5]],
		['trench', 1, 3.6 * v, 'توی کانال! بدل! چپ! راست! چپ!'],
		['force', 0, wait(2.9, 1.3), 'کامپیوتر خاموش! خودش! به لامپ گوش بده…', ['plug', 0.4], dark],
		['duel', 1, 3.4 * v, 'شمشیرها! بدل! با لُرد قابلمه!'],
		['shock', 0, wait(2.7, 1.5), 'خودش! خبر بد! … لامپ را نگاه کن…', n ? [['pillow', 0.3], ['hen', 1, 2]] : ['pillow', 0.4], dark],
		['boom', 1, 3.4 * v, 'ستارهٔ مرغ ترکید! بدل! فرار کن!'],
		['calm', 0, 2.6 * v, 'هوف. خودش. کج بخند.', ['hen', 0.3, 1.8]],
		['swing', 1, 3.2 * v, 'لوستر را بگیر! بدل! از روی دره!'],
		['end', 0, n ? wait(3, 0.8) : 3.2, 'مدال! خودش! … بقیه‌اش را با کامپیوتر درست می‌کنم.', ['mic', 0.4, 1.8]],
	];
	const steel = n ? ['#8a6a8c', '#4a3658', '#e0b0d0'] : ['#8590a8', '#48506a', '#c9d2e6'];
	return {
		boss: 'lucas', star: 'ford', shots, GOOD: ['trench', 'duel', 'boom'], OUCH: ['noship'], HEY: { hen: 'click' },
		how: 'وسط کار، نوار خاموش می‌شود! لامپ دو بار چشمک می‌زند و بعد کات است: یک، دو، حالا!',
		PREP: { ship: 'noship', plug: 'noplug', pillow: 'nopillow' },
		TAG: { ship: 'سفینه را هُل بده جلو', plug: 'دوشاخه را بزن به برق', pillow: 'بالش را آویزان کن', hen: 'مرغِ واقعی!', mic: 'میکروفون!' },
		DONE: { ship: 'سفینه آماده!', plug: 'شمشیرها روشن!', pillow: 'انفجار آماده!', hen: 'کیش! کیش!', mic: 'میکروفون بالا!' },
		HALL: { noship: ['سفینه کو؟ روی چهارپایه پرواز می‌کند!', 'بنزین نداشت، صندلی آورد!'], noplug: ['با لولهٔ آب می‌جنگند؟', 'برقشان رفته!'], nopillow: ['پس کی می‌ترکد؟', 'از چی فرار می‌کند؟ همه‌چیز سالم است!'], hen: ['مرغ! یک مرغ توی فضا!', 'ستارهٔ مرغ همین بود؟'] },
		SCOLD: { noship: ['سفینه کو؟! با چهارپایه رفت توی کانال!'], noplug: ['دوشاخه! شمشیر بی‌برق یعنی لولهٔ پلیکا!'], nopillow: ['نترکید! بیست سال دیگر با کامپیوتر می‌ترکانم!'], hen: ['این مرغ مال قسمت بعدی بود!'] },
		/** What the audience sees; a box W wide and 262 high. */
		film(g, W, H, { id, u, sec, on, t, evs, lamp: k }) {
			const C = CLOSE[id], m = W / 2;
			if (C) {
				const [dir, arms, mood] = C;
				if (id === 'end') keep(g, `trenchend${n}${Math.round(W)}`, W, H, (c) => { c.fillStyle = lin(c, 0, 0, 0, H, '#f0c878', '#c8864a'); c.fillRect(0, 0, W, H); for (let i = -4; i <= 4; i++) { const x = m + i * 74; rr(c, x - 15, 0, 30, 200, 0, i % 2 ? '#d9a860' : '#e8bc74'); rr(c, x - 4, 20, 8, 150, 3, '#fff3d0'); } c.fillStyle = '#8a5a34'; c.fillRect(0, 200, W, 70); });
				else { deep(g, W, H, id === 'pilot' ? sec * 60 : 20); if (id !== 'shock') { streaks(g, W, t, id === 'force' ? 500 : 1100, 'rgba(200,225,255,.65)', 18, 10, 200); g.fillStyle = 'rgba(20,20,44,.5)'; g.fillRect(0, 0, W, 16); for (const d of [-1, 1]) { path(g, [[m + d * 96, 0], [m + d * 116, 0], [m + d * (W * 0.47), H], [m + d * (W * 0.42), H]], '#5a6274'); path(g, [[m + d * 100, 0], [m + d * 106, 0], [m + d * (W * 0.44), H], [m + d * (W * 0.425), H]], '#8a93a8'); } } }
				if (id === 'force') { g.fillStyle = 'rgba(8,8,30,.42)'; g.fillRect(0, 0, W, H); lamp(g, W * 0.82, 82, 1.2, k); g.save(); g.globalCompositeOperation = 'lighter'; dot(g, m, 130, 180, 150, rad(g, m, 130, 180, `rgba(143,200,255,${0.16 + k * 0.3})`, 'rgba(143,200,255,0)')); g.restore(); }
				if (id === 'shock') { g.fillStyle = `rgba(200,30,40,${0.18 + 0.1 * Math.sin(t * 9)})`; g.fillRect(0, 0, W, H); figure(g, LORD, W * 0.2, H + 96, 1.9, { turn: 14, arms: [1.8, 0.2], t }); lamp(g, W * 0.42, 66, 1.1, k); }
				figure(g, on ? DBL : STAR, id === 'shock' ? W * 0.6 : m, H + 205 + (id === 'pilot' ? Math.sin(t * 30) * 1.6 : 0), 3.1, { dir, turn: on ? 4 : 12, lean: id === 'force' && !on ? Math.sin(sec) * 0.03 : 0, arms: on ? [2.7 + Math.sin(t * 12) * 0.25, 0.2] : arms, mood: on ? 'happy' : mood, t });
				if (id === 'shock' && sec > 0.5) note(g, W * 0.2, 46, 'من… صاحب‌خانه‌ات هستم!', 15);
				if (id === 'pilot' || id === 'force' || id === 'calm') { g.fillStyle = lin(g, 0, 226, 0, 262, '#5a6274', '#2c3042'); g.fillRect(0, 230, W, 40); for (let i = 0; i < 14; i++) dot(g, W * 0.1 + i * W * 0.062, 240, 5, 4, id !== 'force' && Math.floor(t * 4 + i * 1.7) % 3 ? ['#ff6b81', '#ffd23f', '#8fff9a'][i % 3] : '#3a4054'); }
				if (id === 'end') { for (const d of [-1, 1]) line(g, [[m + d * 34, 214], [m + 12, 262]], '#d8302c', 8); for (let i = 0; i < 16; i++) { const q = (t * 0.4 + i / 16) % 1; dot(g, ((i * 137) % 100) / 100 * W, q * H, 3, 2, i % 2 ? '#fff6d0' : '#ffe08a'); } }
				return;
			}
			const who = on ? SHY : STAR, z = 0.62;
			if (id === 'trench') {
				const ok = evs.ship.done >= 0, x = sec * (ok ? 620 : 240), y = 128 + Math.sin(sec * 3.1) * 26, a = Math.cos(sec * 3.1) * 0.16;
				deep(g, W, H, sec * 30); wall(g, W, 196, 70, x * 0.55, 1, steel.map((c, i) => [n ? '#6a4f70' : '#66708a', n ? '#3a2a48' : '#383f58', n ? '#a07a9c' : '#8f9ab4'][i])); wall(g, W, 226, 60, x, 1, steel); wall(g, W, 24, 40, x * 0.8, -1, steel);
				for (let i = 0; i < 4; i++) { const q = ((sec * 1.7 + i * 0.27) % 1), Y = 70 + ((i * 53) % 90); line(g, [[W * (1.1 - q * 1.4), Y], [W * (1.1 - q * 1.4) + 44, Y + 3]], '#8fff9a', 5); line(g, [[W * (1.1 - q * 1.4), Y], [W * (1.1 - q * 1.4) + 44, Y + 3]], '#f0fff2', 2); }
				if (ok) { streaks(g, W, t, 1500, 'rgba(255,255,255,.5)', 12, 50, 200); ship(g, m, y + 10, 0.95, a, t, () => figure(g, who, -16, 24, z, { arms: [1.5, 1.4], lean: 0.08, mood: 'shout', t, ground: false })); } else { g.save(); g.translate(m, y + 44); g.rotate(a); for (const d of [-14, 14]) line(g, [[d * 0.6, -14], [d, 14]], '#c98a54', 5); rr(g, -20, -20, 40, 8, 3, '#e0b070'); figure(g, who, 0, 2, z, { legs: [1.3, 1.2], arms: [1.5, 1.4], mood: 'cool', t, ground: false }); g.restore(); note(g, m + 104, 60, 'با چهارپایه؟!', 16); }
			} else if (id === 'duel') {
				const ok = evs.plug.done >= 0, b = sec * 2.6, q = Math.abs(Math.sin(b * Math.PI)), hit = q < 0.24, G = 226;
				keep(g, `trenchhall${n}${Math.round(W)}`, W, H, (c) => { c.fillStyle = lin(c, 0, 0, 0, H, n ? '#3a1a34' : '#1c2448', n ? '#8a3a4c' : '#4a5a86'); c.fillRect(0, 0, W, H); dot(c, m, 104, 88, 88, '#0b1030'); for (let i = 0; i < 26; i++) dot(c, m + Math.cos(i * 2.4) * Math.sqrt(i / 26) * 82, 104 + Math.sin(i * 2.4) * Math.sqrt(i / 26) * 82, 1.4, 1.4, '#fff'); c.strokeStyle = '#8f9ab4'; c.lineWidth = 9; c.beginPath(); c.arc(m, 104, 92, 0, TAU); c.stroke(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; line(c, [[m + Math.cos(a) * 88, 104 + Math.sin(a) * 88], [m + Math.cos(a) * 60, 104 + Math.sin(a) * 60]], '#66708a', 6); } for (const d of [-1, 1]) for (let i = 0; i < 3; i++) rr(c, m + d * (138 + i * 62) - 18, 20, 36, 190, 4, i % 2 ? '#48506a' : '#5a647e'); c.fillStyle = '#262b40'; c.fillRect(0, 212, W, 60); c.fillStyle = '#8f9ab4'; c.fillRect(0, 210, W, 4); });
				const dx = 52 + q * 20, sw = Math.sin(b * Math.PI) * 0.7;
				figure(g, who, m - dx, G, 0.82, { ...(q > 0.6 ? { legs: [0.4, -0.4] } : {}), arms: [1.5 + sw, -0.5], lean: 0.1, mood: 'shout', t, prop: tube(BLUE, ok) }); figure(g, LORD, m + dx, G, 0.86, { dir: -1, arms: [1.5 - sw, -0.3], lean: 0.08, t, prop: tube(RED, ok) });
				if (ok && hit) { const Y = 150 - sw * 30; dot(g, m, Y, 52, 52, rad(g, m, Y, 52, 'rgba(255,255,255,.95)', 'rgba(255,240,160,.5)', 'rgba(255,240,160,0)')); for (let i = 0; i < 8; i++) { const a = i * 0.785 + sec; line(g, [[m + Math.cos(a) * 14, Y + Math.sin(a) * 14], [m + Math.cos(a) * 38, Y + Math.sin(a) * 38]], '#fff6c0', 3); } }
				if (!ok) note(g, m, 46, hit ? 'دَنگ!' : 'برق رفته!', 17);
			} else if (id === 'boom') {
				const ok = evs.pillow.done >= 0, k = ok ? clamp((sec - 0.7) / 1.9, 0, 1) : 0, X = W * 0.3, Y = 112, s = k ? Math.sin(sec * 50) * (1 - k) * 5 : 0; deep(g, W, H, sec * 40);
				g.save(); g.translate(s, s * 0.6);
				if (!k) henstar(g, X, Y, 72, t); else { dot(g, X, Y, 60 + k * 240, 60 + k * 240, rad(g, X, Y, 60 + k * 240, `rgba(255,255,255,${1 - k})`, `rgba(255,220,120,${0.8 * (1 - k)})`, 'rgba(255,140,90,0)')); g.save(); g.translate(X, Y); g.scale(1, 0.32); g.beginPath(); g.arc(0, 0, 40 + k * 330, 0, TAU); g.strokeStyle = `rgba(143,227,255,${1 - k})`; g.lineWidth = 14; g.stroke(); g.restore(); feathers(g, X, Y, k, 300); }
				g.restore();
				const x = lerp(W * 0.56, W * 0.78, ease(u)), y = 158 - u * 24 + Math.sin(sec * 7) * 4; streaks(g, W, t, 900, 'rgba(255,255,255,.4)', 8, 90, 220); ship(g, x, y, 0.8, -0.12, t, () => figure(g, who, -16, 24, z, { arms: [2.7, 2.5], mood: ok ? 'shout' : 'cool', t, ground: false }));
				if (!ok && sec > 0.9) note(g, X, 206, 'هنوز سالم است…', 16);
			} else { // swing: over the gorge on the great lustre
				const a = Math.cos(clamp(u * 1.1, 0, 1) * Math.PI) * -0.85, X = m, L = 116;
				keep(g, `trenchgorge${n}${Math.round(W)}`, W, H, (c) => { c.fillStyle = lin(c, 0, 0, 0, H, n ? '#4a2a4c' : '#2a3458', '#0c1024'); c.fillRect(0, 0, W, H); for (let i = 0; i < 9; i++) { const y = 20 + i * 28; c.fillStyle = 'rgba(143,170,220,.13)'; c.fillRect(W * 0.2, y, W * 0.6, 3); for (let q = 0; q < 9; q++) if ((q * 5 + i * 3) % 4 < 2) c.fillStyle = 'rgba(255,226,140,.55)', c.fillRect(W * 0.23 + q * W * 0.065, y + 9, 12, 4); } for (const d of [0, 1]) { const x = d ? W * 0.8 : -10; rr(c, x, 176, W * 0.2 + 10, 100, 0, lin(c, 0, 176, 0, 262, '#8f9ab4', '#48506a')); c.fillStyle = '#ffd23f'; for (let q = 0; q < 5; q++) path(c, [[x + q * 26, 176], [x + 13 + q * 26, 176], [x + 6 + q * 26, 184], [x - 7 + q * 26, 184]], '#ffd23f'); } });
				g.save(); g.translate(X, -40); g.rotate(-a); line(g, [[0, 0], [0, L]], '#e8b93c', 4); g.save(); g.globalCompositeOperation = 'lighter'; dot(g, 0, L + 14, 100, 80, rad(g, 0, L + 14, 100, 'rgba(255,232,150,.5)', 'rgba(255,232,150,0)')); g.restore(); path(g, [[-46, L + 14], [46, L + 14], [22, L], [-22, L]], '#e8b93c'); for (let i = -2; i <= 2; i++) { rr(g, i * 21 - 4, L - 8 - Math.abs(i) * -4, 8, 16, 3, '#fff6c0'); path(g, [[i * 19 - 4, L + 15], [i * 19 + 4, L + 15], [i * 19, L + 30]], '#cfeaff'); }
				figure(g, who, 0, L + 100, z * 1.05, { legs: [0.6 - a, -0.5 - a], arms: [3.05, 3.0], mood: 'shout', t, ground: false }); g.restore();
				for (let i = 0; i < 3; i++) { const q = (sec * 1.4 + i / 3) % 1; line(g, [[q * W * 1.1 - 40, 120 + i * 20], [q * W * 1.1, 112 + i * 20]], '#ff8a7a', 4); }
			}
		},
		stray(g, W, H, k, p, t) { if (k === 'mic') mic(g, W * 0.3, lerp(-40, 86, p), 2, W * 0.1, -30); else if (k === 'hen') hen(g, lerp(W + 80, W * 0.8, p), H - 14, 2.6, t); },
		where(k, e, W, H, low) { const F = H - low, cx = W / 2 + 6, bh = Math.min(F - 44, 240); return k === 'ship' ? [cx + 96, F - 34] : k === 'plug' ? [cx + 98, F - 30] : k === 'pillow' ? [cx + 86, F - bh + 38] : k === 'mic' ? [cx + 8, lerp(0, F - 168, e.p) + 4] : [lerp(W + 30, cx + 58, e.p), F - 24]; },
		/** The set; W × H in its own units, the lowest `low` of them are under the button. */
		set(g, W, H, { id, u, sec, k, on, need, t, low, evs, past, hit, lamp: li }) {
			const L = hall(g, W, H, low, (g, bw, bh) => { deep(g, bw, bh, id === 'trench' || id === 'boom' ? sec * 40 : 0); if (id === 'trench') wall(g, bw, bh - 26, 40, sec * 300, 1, ['#d9b98a', '#a8845a', '#f0d8b0']); }), { F, cx, by, mid } = L;
			const C = CLOSE[id], Z = 0.9, sh = evs.ship, pg = evs.plug, pl = evs.pillow;
			/** The ship of the crew: a carton on a broomstick, two bottles for engines. */
			const box = (x, y, a, z = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); for (const d of [-9, 11]) { rr(g, -66, d - 7, 26, 14, 5, 'rgba(143,227,255,.75)'); rr(g, -72, d - 3, 8, 6, 2, '#2f6fc0'); } path(g, [[-46, -16], [26, -16], [54, 2], [26, 20], [-46, 20]], '#d9a868'); path(g, [[26, -16], [54, 2], [36, 3], [24, -4]], '#d8302c'); line(g, [[-46, 2], [20, 2]], '#b98444', 2.5); g.restore(); label(g, x - 10, y + 6, 'موز', a, 8.5); };
			// the lamp of the director: what everything hangs on
			lamp(g, cx - 62, by + 44, 0.8, li);
			if (!past.trench && id !== 'trench') { const x = lerp(cx + 110, cx + 92, sh.done >= 0 ? 1 : 0); line(g, [[x, F], [x, F - 22]], '#c98a54', 5); box(x, F - 38, sh.done >= 0 ? Math.sin(t * 5) * 0.08 : 0.18, 0.66); }
			// the socket and the plug of the swords
			if (past.trench && !past.duel) { rr(g, cx + 86, F - 44, 26, 26, 4, '#fff'); for (const d of [-5, 5]) dot(g, cx + 99 + d, F - 31, 2.4, 3, '#26232e'); if (pg.done < 0) { rr(g, cx + 88, F - 10, 16, 10, 3, '#26232e'); for (const d of [-3, 3]) line(g, [[cx + 104, F - 5 + d], [cx + 110, F - 5 + d]], '#c9ced8', 2.4); line(g, [[cx + 88, F - 5], [cx + 60, F - 2], [cx + 40, F - 6]], '#26232e', 3); } else { rr(g, cx + 91, F - 38, 16, 14, 3, '#26232e'); line(g, [[cx + 99, F - 24], [cx + 80, F - 2], [cx + 40, F - 6]], '#26232e', 3); if (Math.floor(t * 9) % 3 === 0) stars(g, cx + 99, F - 50, t, 12); } }
			// the pillow that is the end of a star
			if (past.duel && !past.boom && id !== 'boom') { const up = pl.done >= 0, y = up ? by + 36 : by + 52; if (up) line(g, [[cx + 86, 10], [cx + 86, y - 14]], '#e8d9b0', 3); g.save(); g.translate(cx + 86, y); g.rotate(up ? Math.sin(t * 3) * 0.1 : 0.4); path(g, [[-30, -17], [0, -13], [30, -17], [26, 0], [30, 17], [0, 13], [-30, 17], [-26, 0]], '#fff'); path(g, [[-24, 12], [0, 9], [26, 12], [28, 16], [0, 13], [-28, 16]], '#dcd3e6'); g.restore(); dot(g, cx + 86, y, 3, 3, '#c8382c'); }
			const lx = ladder(g, L, { arms: need ? [2.4 + Math.sin(sec * 9) * 0.4, 1.2] : [0.3, 0.3], mood: need ? 'happy' : 'cool', t });
			if (id === 'boom' && pl.done >= 0) { const q = clamp((sec - 0.7) / 1.8, 0, 1); rr(g, lx - 52, F - 158, 38, 26, 9, '#fff'); if (q) feathers(g, lx - 40, F - 146, q, 190, 26); }
			const act = (who, x) => {
				const wrong = (who === DBL) !== !!need;
				if (C) { figure(g, who, x, F, Z, { dir: C[0], turn: 12, arms: wrong ? [2.7 + Math.sin(t * 12) * 0.25, 0.2] : C[1], mood: wrong ? 'happy' : C[2], t }); if (id === 'end' && !wrong) { line(g, [[x - 12, F - 70], [x + 3, F - 48]], '#d8302c', 3); line(g, [[x + 16, F - 70], [x + 3, F - 48]], '#d8302c', 3); dot(g, x + 3, F - 43, 8, 8, '#ffd23f'); } return; }
				if (wrong) return figure(g, who, x + Math.sin(t * 40) * 2, F, Z, { arms: [2.7, 2.6], lift: 18, mood: hit ? 'dizzy' : 'shout', t });
				if (id === 'trench' || id === 'boom') {
					if (id === 'trench' && sh.done < 0) { for (const d of [-14, 14]) line(g, [[x + d * 0.6, F - 34], [x + d, F]], '#c98a54', 5); rr(g, x - 20, F - 40, 40, 8, 3, '#e0b070'); return figure(g, who, x, F - 14, Z, { legs: [1.3, 1.2], arms: [1.5, 1.4], mood: 'cool', t, ground: false }); }
					const y = F - 34 + Math.sin(sec * 3.1) * 7, a = Math.cos(sec * 3.1) * 0.12; line(g, [[x, F], [x, y]], '#c98a54', 7); figure(g, who, x - 4, y + 22, Z, { arms: id === 'boom' ? [2.7, 2.5] : [1.5, 1.4], lean: 0.08, mood: 'shout', t, ground: false }); box(x, y, a, 1.05); for (let i = 0; i < 2; i++) { const X = x + 92 - ((sec * 140 + i * 90) % 180); if (id === 'trench') { path(g, [[X, F], [X + 6, F - 18], [X + 22, F - 18], [X + 28, F]], '#d9b98a'); path(g, [[X + 17, F - 18], [X + 22, F - 18], [X + 28, F], [X + 22, F]], '#a8845a'); } } if (id === 'trench') label(g, x + 66, F + 10, 'شانهٔ تخم‌مرغ', 0, 8, '#5a3a1c'); return;
				}
				if (id === 'duel') { const ok = pg.done >= 0, b = sec * 2.6, sw = Math.sin(b * Math.PI) * 0.6; figure(g, LORD, x + 44, F, Z * 0.94, { dir: -1, arms: [1.5 - sw, -0.3], t, prop: tube(RED, ok) }); return figure(g, who, x - 38, F, Z, { arms: [1.5 + sw, -0.5], lean: 0.1, mood: 'shout', t, prop: tube(BLUE, ok) }); }
				const a = Math.sin(sec * 3) * 0.16, Y = F - 142; g.save(); g.translate(x, 10); g.rotate(-a); line(g, [[0, 0], [0, Y - 10]], '#e8b93c', 3); path(g, [[-34, Y + 2], [34, Y + 2], [16, Y - 10], [-16, Y - 10]], '#e8b93c'); for (let i = -1; i <= 1; i++) { dot(g, i * 24, Y - 10, 5, 7, '#fff6c0'); path(g, [[i * 22 - 3, Y + 3], [i * 22 + 3, Y + 3], [i * 22, Y + 13]], '#cfeaff'); } figure(g, who, 0, F - 24, Z, { legs: [0.6 - a * 3, -0.5 - a * 3], arms: [3.05, 3.0], mood: 'shout', t, ground: false }); g.restore(); label(g, x + 56, F - 8, 'لوستر خاله', -0.06, 8);
			};
			pair(g, L, { k, on, t, STAR, DBL, act });
			camera(g, L, t);
			if (evs.mic.p > 0) mic(g, cx + 8, lerp(0, F - 168, evs.mic.p), 1, cx - 90, -10);
			if (evs.hen.p > 0) hen(g, lerp(W + 30, cx + 58, evs.hen.p), F, 0.9, t);
		},
	};
};
