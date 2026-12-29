/**
 * «از در آشپزخانه» — the film of the director who never stops talking and never stops the camera, played by the rule of swap.js. On the
 * screen: somebody important walks into a restaurant the back way: street, corridor, kitchen, hall, table, in ONE take.
 * The temper of this director: NO CUT. Nothing hides a change except what passes before the lens (F.cover): a pillar, a waiter with a cake,
 * a rack of garlic. Who changes in between is seen doing it.
 * Behind the scenes: he walks on a belt, the restaurant is a roll of painted cloth that runs past him, the pillars are cupboard doors on legs.
 */
import { lerp, clamp, lin, rr, dot, path, line, dice } from '../art.js';
import { ACTORS } from '../people.js';
import { figure, stride, ease } from './kit.js';
import { text, crew, treadmill, label, keep, note } from './studio.js';
import { frame } from './film-base.js';

const STAR = ACTORS.deniro, COOK = { ...crew('#fff', ['#ffffff', '#d5d2dc']), hat: (() => { const h = crew('#fff').hat; return h; })() }, WAITER = crew('#2a2438', ['#3a3448', '#1c1826']);
const LONG = 3000, V = 78;
export const onion = (g, x, y, r, a = 0, c = '#c86a8a') => { g.save(); g.translate(x, y); g.rotate(a); dot(g, 0, 0, r, r * 0.92, c); dot(g, -r * 0.3, 0, r * 0.4, r * 0.86, 'rgba(255,255,255,.22)'); path(g, [[-r * 0.25, -r * 0.8], [0, -r * 1.5], [r * 0.25, -r * 0.8]], '#7aa850'); g.restore(); };
const veg = (g, x, y, z = 1) => { g.save(); g.translate(x, y); g.scale(z, z); for (const [a, b, c] of [[-22, -8, '#4fa04a'], [-4, -14, '#62b85a'], [16, -8, '#4fa04a']]) { dot(g, a, b, 13, 12, c); dot(g, a - 3, b - 4, 5, 4, 'rgba(255,255,255,.25)'); } dot(g, -12, 2, 9, 9, '#e0482e'); dot(g, 5, 2, 9, 9, '#e8622e'); path(g, [[18, -2], [44, -18], [26, 8]], '#f0903a'); path(g, [[40, -16], [54, -26], [46, -12]], '#62b85a'); g.restore(); };
const cart = (g, x, y, z, roll) => { g.save(); g.translate(x, y); g.scale(z, z); for (const d of [-34, 34]) { dot(g, d, -9, 9, 9, '#2a2438'); line(g, [[d - Math.cos(roll) * 6, -9 - Math.sin(roll) * 6], [d + Math.cos(roll) * 6, -9 + Math.sin(roll) * 6]], '#c9ced8', 2.5); } rr(g, -48, -48, 96, 32, 5, lin(g, 0, -48, 0, -16, '#4a90b0', '#2c6484')); rr(g, -48, -40, 96, 5, 0, 'rgba(255,255,255,.35)'); line(g, [[48, -44], [66, -72]], '#c9ced8', 5); veg(g, 0, -52, 0.95); g.restore(); };
/** Street, corridor, kitchen, hall: one long wall that runs past. */
const world = (c, n) => {
	const r = dice(8), F = 214, zone = (x, w, a, b, floor, floor2) => { c.fillStyle = lin(c, 0, 0, 0, F, a, b); c.fillRect(x, 0, w, F); c.fillStyle = lin(c, 0, F, 0, 262, floor, floor2); c.fillRect(x, F, w, 60); };
	// the street at night
	zone(0, 640, '#141636', '#4a2c5e', '#3a3050', '#1c1830'); for (let i = 0; i < 6; i++) { const x = 14 + i * 104, h = 100 + r() * 60; rr(c, x, F - h, 92, h, 2, ['#5a2f48', '#3f3560', '#6a3a44'][i % 3]); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (r() > 0.35) rr(c, x + 11 + a * 26, F - h + 14 + b * 30, 17, 19, 2, r() > 0.4 ? '#ffd98a' : '#7a5a7a'); }
	rr(c, 214, 92, 178, 46, 8, '#1a1228'); c.strokeStyle = '#ff5a7a'; c.lineWidth = 4; c.strokeRect(220, 98, 166, 34); text(c, 'رستوران سبزی', 303, 116, 22, '#8fe3ff'); rr(c, 500, 84, 86, 130, 4, '#7a2a34'); rr(c, 508, 92, 70, 122, 3, '#4a1a24'); rr(c, 484, 66, 118, 16, 3, '#ffd23f'); text(c, 'درِ پشتی', 543, 74, 12, '#2a1a28');
	// the corridor
	zone(640, 560, '#a02c38', '#6a1a2a', '#7a5038', '#4a2c22'); for (let i = 0; i < 12; i++) c.fillStyle = 'rgba(255,200,150,.08)', c.fillRect(650 + i * 48, 0, 20, F); rr(c, 640, 150, 560, 6, 0, '#e8b93c'); for (let i = 0; i < 4; i++) { const x = 700 + i * 134; rr(c, x, 58, 58, 66, 4, '#e8b93c'); rr(c, x + 6, 64, 46, 54, 2, ['#8fc6cc', '#f0b878', '#c8a0d0', '#a0c878'][i]); dot(c, x + 29, 88, 12, 13, '#fdd3aa'); path(c, [[x + 12, 118], [x + 29, 98], [x + 46, 118]], '#2a2438'); dot(c, x + 96, 72, 9, 9, '#fff0b4'); dot(c, x + 96, 72, 26, 26, 'rgba(255,220,130,.18)'); }
	// the kitchen
	zone(1200, 900, '#cfe4e0', '#8fb4b4', '#d9e0dc', '#8a9a9c'); for (let y = 0; y < F; y += 22) for (let x = 1200 + ((y / 22) % 2) * 22; x < 2100; x += 44) c.fillStyle = 'rgba(255,255,255,.35)', c.fillRect(x, y, 21, 21); rr(c, 1200, 40, 900, 8, 0, '#6a7a84');
	for (let i = 0; i < 9; i++) { const x = 1240 + i * 96; line(c, [[x, 44], [x, 62]], '#4a5a64', 3); if (i % 3 === 2) for (let k = 0; k < 5; k++) onion(c, x + (k % 2 ? 7 : -7), 70 + k * 13, 9, 0, '#f4e8d8'); else { dot(c, x, 82, 21, 21, i % 2 ? '#b8683c' : '#5a6a74'); dot(c, x, 82, 15, 15, i % 2 ? '#d98a58' : '#7f929c'); } }
	for (let i = 0; i < 4; i++) { const x = 1230 + i * 220; rr(c, x, 144, 176, 76, 4, lin(c, 0, 144, 0, 220, '#eef4f6', '#9fb0b8')); rr(c, x - 5, 138, 186, 10, 3, '#fff'); if (i % 2) veg(c, x + 60, 136, 1); else { rr(c, x + 30, 108, 60, 32, 5, '#7f929c'); for (let k = 0; k < 3; k++) dot(c, x + 42 + k * 18, 96 - k * 7, 11, 9, 'rgba(255,255,255,.5)'); path(c, [[x + 118, 140], [x + 128, 116], [x + 136, 128], [x + 146, 110], [x + 154, 140]], '#ff9a2e'); path(c, [[x + 126, 140], [x + 134, 124], [x + 146, 140]], '#ffe169'); } }
	// the hall
	zone(2100, 900, '#3a1a4e', '#8a2c54', '#5a2440', '#2c1024'); for (let i = 0; i < 26; i++) { c.fillStyle = i % 2 ? 'rgba(255,120,150,.12)' : 'rgba(0,0,0,.14)'; c.fillRect(2100 + i * 36, 0, 36, F); } for (let i = 0; i < 40; i++) dot(c, 2100 + r() * 900, r() * 90, 2.4, 2.4, '#ffe9a8'); for (let i = 0; i < 5; i++) { const x = 2170 + i * 180; dot(c, x, 184, 52, 13, '#fff6ea'); path(c, [[x - 52, 184], [x + 52, 184], [x + 42, 226], [x - 42, 226]], '#e9d9dc'); rr(c, x - 4, 150, 8, 30, 2, '#fff'); dot(c, x, 144, 5, 8, '#ffd23f'); dot(c, x, 146, 24, 24, 'rgba(255,214,110,.22)'); }
	if (n) { c.fillStyle = 'rgba(20,20,70,.3)'; c.fillRect(0, 0, LONG, 262); }
};
const roll = (g, x, W, n) => { g.save(); g.beginPath(); g.rect(0, 0, W, 262); g.clip(); g.translate(-Math.min(x, LONG - W), 0); keep(g, 'kitchen' + n, LONG, 262, (c) => world(c, n)); g.restore(); };
/** What passes before the lens at a change: k tells which one. */
const cover = (g, x, H, k, t) => {
	const w = 300; g.save(); g.translate(x, 0);
	if (k % 3 === 0) { rr(g, -w / 2, -20, w, H + 40, 6, lin(g, -w / 2, 0, w / 2, 0, '#2c1226', '#7a3050', '#2c1226')); rr(g, -w / 2, 26, w, 12, 0, '#e8b93c'); rr(g, -62, 62, 124, 150, 5, '#f4e2b8'); text(g, 'امشب', 0, 90, 24, '#a02c38'); veg(g, -8, 138, 1.35); text(g, 'خورش یک‌نفس', 0, 186, 17, '#2a1a28'); } else if (k % 3 === 1) { figure(g, WAITER, 0, H + 250, 3.7, { turn: -30, arms: [1.6, 0.2], dir: -1, mood: 'cool', t }); rr(g, -150, 118, 300, 12, 6, '#d9dee8'); for (const [y, r, c] of [[84, 118, '#ffd6de'], [36, 84, '#fff'], [-8, 52, '#ffd6de']]) { rr(g, -r, y, r * 2, 40, 10, c); for (let i = -4; i <= 4; i++) dot(g, (i * r) / 4.6, y + 4, 10, 8, '#fff'); } } else { rr(g, -w / 2, -10, w, 18, 4, '#6a4a34'); for (let i = 0; i < 6; i++) { const a = -125 + i * 50; line(g, [[a, 0], [a, H]], '#c8a878', 5); for (let j = 0; j < 9; j++) onion(g, a + (j % 2 ? 12 : -12), 22 + j * 28, 21, 0, i % 2 ? '#f4e8d8' : '#c86a8a'); } }
	g.restore();
};
const CLOSE = {
	street: { arms: [0.3, 0.2], mood: 'cool' }, cook: { arms: ({ t }) => [2.5 + Math.sin(t * 9) * 0.2, 0.2], mood: 'happy' }, tip: { arms: ({ t }) => [1.2 + Math.sin(t * 5) * 0.2, 0.2], mood: 'happy' }, table: { arms: [0.4, 0.3], mood: 'cool' }, seat: { arms: [0.3, 0.3], mood: 'happy' },
};
export const FILM = (n) => {
	const v = n ? 0.92 : 1, F = 236;
	const film = frame({
		n, key: 'kitchen', STAR, CLOSE, GREAT: {},
		wall(g, w, h, { ft }) { g.scale(h / 262, h / 262); roll(g, ft * V, (w * 262) / h, n); },
		props(g, L, { evs, past, id, sec }) {
			for (const [y, d] of [[L.by - 2, 0], [L.F - 6, 0]]) { rr(g, L.bx - 16, y - 5, 12, 10, 3, '#6b4a34'); rr(g, L.bx + L.bw + 4, y - 5, 12, 10, 3, '#6b4a34'); }
			if (!past.slip && id !== 'slip') { const o = evs.onion.done >= 0, x = L.cx + 92; rr(g, x - 24, L.F - 32, 48, 32, 3, '#c98a54'); label(g, x, L.F - 14, 'پیاز', 0, 9, '#5a3a1c'); for (let i = 0; i < 5; i++) onion(g, o ? L.mid + 60 - i * 26 : x - 18 + i * 9, o ? L.F - 7 : L.F - 36, 8, i); }
			if (past.slip && !past.door && id !== 'door') { const a = evs.door.done >= 0 ? 0 : 0.35; g.save(); g.translate(L.cx + 92, L.F); g.rotate(a); rr(g, -26, -112, 52, 110, 4, '#9fb0b8'); dot(g, 0, -80, 13, 13, '#cfeaf2'); label(g, 0, -40, 'در', 0, 10, '#2a1a28'); g.restore(); }
			if (past.door && !past.cart && id !== 'cart') cart(g, L.cx + (evs.cart.done >= 0 ? 84 : 104), L.F, 0.62, sec);
			treadmill(g, L, true, sec);
		},
		front(g, L, { pass, i }) { if (pass === null) return; const x = L.mid - pass * 190; rr(g, x - 46, L.F - 158, 92, 150, 4, ['#7a3050', '#b98452', '#6a5a7a'][i % 3]); rr(g, x - 38, L.F - 150, 76, 62, 3, 'rgba(0,0,0,.14)'); rr(g, x - 38, L.F - 82, 76, 62, 3, 'rgba(0,0,0,.14)'); label(g, x, L.F - 104, 'درِ کمد', -0.05, 10); for (const d of [-20, 20]) { line(g, [[x + d, L.F - 8], [x + d + Math.sin(pass * 14) * 9, L.F + 8]], '#3b3f5c', 8); } }, // a helper walks behind a cupboard door
		RING: { onion: (L) => [L.cx + 92, L.F - 34], door: (L) => [L.cx + 92, L.F - 62], cart: (L) => [L.cx + 98, L.F - 40] },
		TRICK: {
			slip: (g, who, x, L, { evs, sec, t }) => { const ok = evs.onion.done >= 0; if (ok) for (let i = 0; i < 6; i++) onion(g, x - 44 + ((i * 18 + sec * 90) % 100), L.F - 7, 8, sec * 9 + i); figure(g, who, x + Math.sin(sec * 7) * 5, L.F - (ok ? 14 : 0), 0.9, { legs: [0.55 + Math.sin(sec * 13) * 0.3, -0.5 + Math.sin(sec * 11) * 0.3], arms: [2.4 + Math.sin(t * 15) * 0.5, -2.2 + Math.sin(t * 13) * 0.5], lean: -0.2 + Math.sin(sec * 6) * 0.12, mood: 'shout', t, ground: false }); },
			door: (g, who, x, L, { evs, sec, t }) => { const ok = evs.door.done >= 0, a = ok ? Math.sin(sec * 5) : 0, hit = ok && Math.abs(a) > 0.8; figure(g, who, x - a * 8, L.F, 0.9, { lean: hit ? -0.3 : 0.05, arms: [hit ? 2.4 : 0.6, hit ? -2 : -0.6], legs: hit ? [0.4, -0.3] : [0, 0], mood: hit ? 'dizzy' : 'cool', t }); if (ok) { g.save(); g.translate(x + 40 + a * 16, L.F); g.scale(0.4 + Math.abs(a) * 0.6, 1); rr(g, -27, -122, 54, 120, 4, '#9fb0b8'); dot(g, 0, -88, 14, 14, '#cfeaf2'); g.restore(); label(g, x + 44, L.F - 50, 'اسفنج', -0.06, 9); } },
			cart: (g, who, x, L, { evs, sec, t }) => { const ok = evs.cart.done >= 0, b = Math.abs(Math.sin(sec * 12)) * 4; figure(g, who, x, L.F - (ok ? 34 + b : 0), 0.88, { legs: ok ? [1.35, 1.2] : [0.5, -0.5], arms: [2.7 + Math.sin(t * 14) * 0.25, 2.5], mood: 'shout', t, ground: false }); if (ok) cart(g, x, L.F - b * 0.4, 0.72, sec * 14); },
			cloth: (g, who, x, L, { sec, t }) => { for (const d of [-44, 44]) line(g, [[x + d, L.F - 36], [x + d, L.F]], '#8a5a34', 6); rr(g, x - 60, L.F - 42, 120, 8, 3, '#c98a54'); g.save(); g.translate(x + Math.sin(sec * 3) * 12, L.F - 60); g.rotate(-1.45); figure(g, who, 0, 46, 0.82, { arms: [2.9, 2.8], legs: [0.1, -0.1], mood: 'shout', t, ground: false }); g.restore(); line(g, [[x + 60, L.F - 52], [L.cx + 170, L.F - 60]], '#e8d9b0', 3); },
		},
	});
	const shots = [
		['street', 0, 3.7 * v, 'یک‌نفس! بی‌کات! از در پشتی! برو برو!', ['onion', 0.6, 0]],
		['slip', 1, 3 * v, 'پیاز! بدل! کات نداریم، فقط پیاز داریم!'],
		['cook', 0, 3.5 * v, 'سلامِ آشپز! خودش! راه برو و سلام کن!', n ? [['door', 0.6, 0], ['cat', 1.2, 1.9]] : ['door', 0.6, 0]],
		['door', 1, 3 * v, 'درِ بادبزنی! بدل! دو طرفه می‌زند!'],
		['tip', 0, 3.5 * v, 'انعام بده! خودش! هنوز همان برداشت است!', ['cart', 0.6, 0]],
		['cart', 1, 3.1 * v, 'چرخ سبزی! بدل! ترمز؟ نه، ترمز یعنی کات!'],
		['table', 0, 2.9 * v, 'میز جلوی صحنه! خودش! لبخند!', ['cat', 0.5, 1.8]],
		['cloth', 1, 2.7 * v, 'پرید روی میز! بدل! رومیزی را بپا!'],
		['seat', 0, 3 * v, 'نشست! یک برداشت! حالا… نفس بکش.', ['mic', 0.6, 1.7]],
	];
	const near = (q) => (CLOSE[q[0]] ? 1 : 0);
	return {
		...film, boss: 'scorse', star: 'deniro', shots, cover: n ? 0.62 : 0.8, GOOD: ['slip', 'cart', 'cloth'], OUCH: ['nodoor'], HEY: { cat: 'mew' },
		how: 'کات نداریم: فقط وقتی چیزی از جلوی دوربین رد می‌شود عوضشان کن.',
		PREP: { onion: 'noonion', door: 'nodoor', cart: 'nocart' },
		TAG: { onion: 'پیازها را بریز', door: 'در را ول کن', cart: 'چرخ را هل بده', cat: 'گربه!', mic: 'میکروفون!' },
		DONE: { onion: 'پیاز ریخت!', door: 'در آماده!', cart: 'چرخ راه افتاد!', cat: 'پیشته!', mic: 'میکروفون بالا!' },
		HALL: { jump: ['وسط راه رفتن سبیل درآورد!', 'یک برداشت، دو تا آدم!'], noonion: ['روی چی سُر خورد؟ روی غرورش؟', 'کفِ به این تمیزی!'], nodoor: ['خودش خودش را زد!', 'در کجا بود؟'], nocart: ['روی هوا نشسته!', 'چرخ خیالی، ترمز واقعی!'] },
		SCOLD: { jump: ['جلوی دوربین عوض شدی! کات نداریم، می‌فهمی؟!', 'صبر کن یک ستون رد بشود! ستون!'], noonion: ['پیاز کو؟! آشپزخانه بی‌پیاز؟! مامانم ناراحت می‌شود!'], nodoor: ['در نخورد توی صورتش! هنر یعنی در!'], nocart: ['چرخ سبزی! سبزی! فیلم اسمش سبزی دارد!'] },
		film(g, W, H, q) {
			const { id, u, sec, ft, on, t, evs, pass, i } = q, m = W / 2, who = on ? film.DBL : STAR, c = near(shots[i]);
			// the camera goes nearer and further away, it never cuts
			const other = pass === null ? c : near(shots[clamp(i + (pass > 0 ? -1 : 1), 0, shots.length - 1)]), k = pass === null ? c : lerp(c, other, ease((1 - Math.abs(pass)) * 0.5)), z = lerp(1.05, 3.1, k), y = lerp(F, H + 205, k), zoom = lerp(1, 1.35, k);
			g.save(); g.translate(m, F); g.scale(zoom, zoom); g.translate(-m, -F); roll(g, ft * V, W, n); g.restore();
			if (k > 0) { g.fillStyle = `rgba(20,10,30,${k * 0.24})`; g.fillRect(0, 0, W, H); }
			const w = stride(ft * 7, 0.6), C = CLOSE[id];
			if (k > 0.5) {
				const wrong = on && c;
				if (id === 'cook' && !pass) { figure(g, COOK, W - 62, H + 120, 2.2, { dir: -1, turn: 14, arms: [2.4 + Math.sin(t * 8) * 0.2, 0.3], mood: 'happy', t }); }
				figure(g, who, m, y - w.bounce * 0.8, z, { turn: on ? 0 : 10, arms: wrong ? [2.7 + Math.sin(t * 12) * 0.25, 0.2] : C ? (typeof C.arms === 'function' ? C.arms(q) : C.arms) : [0.4, 0.2], mood: wrong ? 'happy' : C ? C.mood : 'cool', t, lean: Math.sin(ft * 7) * 0.02 });
				if (id === 'tip') for (let j = 0; j < 4; j++) { const p = (sec * 0.7 + j / 4) % 1; g.save(); g.translate(m + 90 + p * 130, 190 - Math.sin(p * 3) * 90); g.rotate(p * 7 + j); rr(g, -17, -9, 34, 18, 2, '#7fc48a'); dot(g, 0, 0, 5, 5, '#e6f6dc'); g.restore(); }
				if (id === 'seat') { rr(g, 0, 214, W, 60, 4, '#fff6ea'); dot(g, m + 120, 206, 34, 9, '#fff'); veg(g, m + 120, 200, 0.9); }
			} else if (id === 'slip') {
				const ok = evs.onion.done >= 0; if (ok) for (let j = 0; j < 9; j++) onion(g, ((j * 71 - sec * 60 + 900) % (W + 60)) - 30, F + 4 - (j % 3) * 3, 10, sec * 8 + j); if (ok) for (let j = 0; j < 5; j++) { const p = (sec * 0.8 + j / 5) % 1; onion(g, m - 60 + j * 30 - p * 40, F - 60 - Math.sin(p * 3.1) * 110, 9, p * 9); }
				figure(g, who, m + Math.sin(sec * 5) * 22, y - (ok ? 12 : 0), z, { legs: [0.6 + Math.sin(sec * 13) * 0.35, -0.6 + Math.sin(sec * 11) * 0.35], arms: [2.4 + Math.sin(t * 15) * 0.5, -2.2 + Math.sin(t * 13) * 0.5], lean: -0.24 + Math.sin(sec * 6) * 0.14, mood: 'shout', t, ground: false }); if (!ok) note(g, m + 120, 62, 'روی چی سُر می‌خورد؟', 16);
			} else if (id === 'door') {
				const ok = evs.door.done >= 0, a = ok ? Math.sin(sec * 5) : 0, hit = !ok ? sec > 1 : Math.abs(a) > 0.78;
				figure(g, who, m - a * 26, y, z, { lean: hit ? -0.35 * Math.sign(a || 1) : 0.04, arms: [hit ? 2.5 : 0.6, hit ? -2.2 : -0.6], legs: hit ? [0.5, -0.4] : w.legs, mood: hit ? 'dizzy' : 'cool', t, ground: !hit });
				if (ok) { for (const d of [-1, 1]) { g.save(); g.translate(m + d * 92, F + 4); g.scale(d * (0.35 + Math.max(0, d * a) * 0.65), 1); rr(g, -84, -176, 84, 176, 4, lin(g, -84, 0, 0, 0, '#dfe8ee', '#8fa2ac')); dot(g, -42, -126, 19, 19, '#cfeaf2'); rr(g, -78, -60, 72, 40, 2, 'rgba(60,80,90,.2)'); g.restore(); } if (hit) for (let j = 0; j < 5; j++) { const p = t * 5 + j * 1.26; dot(g, m - a * 60 + Math.cos(p) * 30, F - 138 + Math.sin(p) * 8, 4, 4, '#ffe169'); } } else note(g, m + 110, 60, 'خودش خودش را زد؟!', 16);
			} else if (id === 'cart') {
				const ok = evs.cart.done >= 0, b = Math.abs(Math.sin(sec * 14)) * 5; for (let j = 0; j < 7; j++) { const x = ((j * 97 - sec * 700) % (W + 160) + W + 160) % (W + 160) - 80; line(g, [[x, 60 + j * 22], [x + 60, 60 + j * 22]], 'rgba(255,255,255,.45)', 3); }
				figure(g, who, m, F - (ok ? 58 + b : 20), z, { legs: [1.35, 1.2], arms: [2.7 + Math.sin(t * 14) * 0.25, 2.5], lean: -0.1, mood: 'shout', t, ground: false }); if (ok) { cart(g, m, F + 4 - b * 0.4, 1.15, sec * 16); for (let j = 0; j < 4; j++) { const p = (sec * 1.5 + j / 4) % 1; dot(g, m - 60 - p * 140, F - 70 - Math.sin(p * 3) * 46, 8, 7, ['#62b85a', '#e0482e'][j % 2]); } } else note(g, m + 110, 60, 'چرخش کو؟', 17);
			} else { // cloth: over the table on his belly
				const x = lerp(m - 130, m + 90, ease(u)); for (const d of [-150, 150]) line(g, [[m + d, 196], [m + d, F + 10]], '#8a5a34', 9); rr(g, m - 190, 182, 380, 16, 5, '#fff6ea'); for (let j = 0; j < 9; j++) path(g, [[m - 186 + j * 42, 196], [m - 146 + j * 42, 196], [m - 166 + j * 42, 220]], '#f0dcd8'); for (let j = 0; j < 5; j++) { const p = clamp(sec * 1.4 - j * 0.24, 0, 1); dot(g, m - 110 + j * 62 + p * 60, 176 - Math.sin(p * 3.1) * 86, 14, 5 + p * 7, '#fff'); }
				g.save(); g.translate(x, 158); g.rotate(1.45); figure(g, who, 0, 60, z, { arms: [2.9, 2.8], legs: [0.12 + Math.sin(t * 16) * 0.2, -0.12], mood: 'shout', t, ground: false }); g.restore();
			}
			if (pass !== null) cover(g, m - pass * (m + 150), H, i + (pass > 0 ? 0 : 1), t);
		},
	};
};
