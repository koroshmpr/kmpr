/**
 * «شبِ کج‌وکوله» — the film of the shy director with the wild hair, played by the rule of swap.js. On the screen: a town where nothing is
 * straight, hedges cut into animals that come alive, a sledge down the curled hill, a windmill under a large moon.
 * The temper of this director: PATIENCE, BUT NOT TOO MUCH. His hedges are cut by hand (e.hold): press, wait until it has its shape, let go;
 * too short is a bush, too long is a stick.
 * Behind the scenes: the animals are green sponges on wheels, the snow comes out of a paper punch.
 */
import { lerp, clamp, lin, rad, rr, dot, path, line, dice } from '../art.js';
import { ACTORS } from '../people.js';
import { figure, ease, streaks, stride } from './kit.js';
import { label, keep, note, crew } from './studio.js';
import { frame } from './film-base.js';

const STAR = ACTORS.hugh, HELP = crew('#d8302c');
const C = [{ sky: ['#2c2456', '#6a4a8e', '#e09aa8'], moon: '#fff4d0', hill: ['#5a4a86', '#3e3568', '#2a2450'], house: ['#ffc4d0', '#bfe6d8', '#ffe6a0', '#c8c4f4'], green: ['#6cc06a', '#3f8f56'] }, { sky: ['#0e1a3a', '#24406e', '#7ab0c8'], moon: '#eaf6ff', hill: ['#3a5a80', '#28446a', '#182c4c'], house: ['#a8c8e8', '#d0b8e8', '#a8e0dc', '#e8c8d8'], green: ['#5aae88', '#2f7a6a'] }];
const curl = (g, x, y, r, w, c) => { g.beginPath(); for (let i = 0; i <= 46; i++) { const a = i * 0.26, q = r * (1 - i / 50); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a - 1.2) * q, y + Math.sin(a - 1.2) * q); } g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.stroke(); };
const house = (g, x, y, z, c, a) => { g.save(); g.translate(x, y); g.transform(1, 0, a, 1, 0, 0); g.scale(z, z); rr(g, -26, -64, 52, 66, 2, c); path(g, [[-34, -62], [6, -112], [34, -62]], '#4a3a6e'); rr(g, -8, -26, 17, 28, 3, '#4a3a6e'); for (const d of [-19, 7]) { rr(g, d, -52, 13, 15, 2, '#ffe28a'); line(g, [[d + 6.5, -52], [d + 6.5, -37]], '#8a6a5a', 1.6); } g.restore(); };
const town = (c, W, H, n, y0 = 0) => {
	const m = C[n], r = dice(12); c.fillStyle = lin(c, 0, 0, 0, 220, ...m.sky); c.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) dot(c, r() * W, r() * 120, 1.4, 1.4, 'rgba(255,255,255,.75)');
	const X = W * 0.72; dot(c, X, 78, 120, 120, rad(c, X, 78, 120, 'rgba(255,245,210,.45)', 'rgba(255,240,200,0)')); dot(c, X, 78, 50, 50, m.moon); for (const [a, b, q] of [[-16, -10, 9], [14, 12, 12], [8, -24, 6]]) dot(c, X + a, 78 + b, q, q * 0.9, 'rgba(180,160,150,.25)');
	// the curled hill
	const hx = W * 0.24; path(c, [[hx - 120, 224], [hx - 50, 170], [hx - 12, 108], [hx + 28, 74], [hx + 52, 80], [hx + 26, 118], [hx + 34, 172], [hx + 130, 224]], m.hill[0]); curl(c, hx + 40, 96, 27, 13, m.hill[0]);
	m.hill.slice(1).forEach((q, i) => { c.beginPath(); c.moveTo(0, H); c.lineTo(0, 190 + i * 24 + y0); for (let k = 0; k < 4; k++) c.quadraticCurveTo(W * (k * 0.25 + 0.12), 164 + i * 26 + y0 + (k % 2) * 34, W * (k + 1) * 0.25, 192 + i * 24 + y0); c.lineTo(W, H); c.fillStyle = q; c.fill(); if (!i) for (let k = 0; k < 6; k++) house(c, W * (0.06 + k * 0.175), 204 + y0 + (k % 2) * 6, 0.72 + (k % 3) * 0.12, m.house[k % 4], (k % 2 ? -1 : 1) * 0.16); });
};
/** Hedges cut into shapes; k = 0 a bush … 1 the animal. */
const hedge = (g, id, x, y, z, k = 1, t = 0, m = C[0], legs = 0) => {
	const [a, b] = m.green, D = (px, py, r, q = 1) => { dot(g, px, py, r, r * q, b); dot(g, px - r * 0.12, py - r * 0.16, r * 0.86, r * q * 0.84, a); }; g.save(); g.translate(x, y); g.scale(z, z);
	g.save(); g.globalAlpha = clamp(k * 3 - 0.4, 0, 1);
	if (id === 'dino') { for (const [d, q] of [[-26, 0], [22, 1.6]]) { const s = Math.sin(legs + q) * 0.4; g.save(); g.translate(d, -34); g.rotate(s); rr(g, -11, 0, 22, 36, 8, b); g.restore(); } D(0, -58, 46, 0.72); line(g, [[-40, -56], [-78, -40], [-104, -52 + Math.sin(t * 5) * 6]], b, 19); line(g, [[32, -72], [52, -116]], b, 25); line(g, [[32, -74], [51, -116]], a, 17); D(64, -124, 23, 0.78); dot(g, 68, -130, 5, 6, '#fff'); dot(g, 70, -129, 2.6, 3.2, '#22182e'); line(g, [[62, -114], [80, -116]], '#22182e', 2.4); for (let i = 0; i < 5; i++) path(g, [[-34 + i * 16, -84 - (i === 2 ? 5 : 0)], [-24 + i * 16, -106 - (i === 2 ? 5 : 0)], [-16 + i * 16, -84]], '#ff9ab0'); }
	else { const w = Math.sin(t * 6) * 0.35; D(0, -44, 38, 0.66); g.save(); g.translate(-6, -52); g.rotate(-0.5 + w); path(g, [[0, 6], [-22, -58], [22, -66], [30, 0]], b); path(g, [[3, 2], [-14, -50], [16, -56], [24, -2]], a); g.restore(); line(g, [[30, -52], [54, -74], [46, -106]], b, 17); line(g, [[30, -53], [53, -74], [46, -106]], a, 10); D(50, -112, 14, 0.9); path(g, [[60, -116], [82, -109], [60, -104]], '#f0a03a'); dot(g, 53, -115, 2.6, 3.4, '#22182e'); line(g, [[-32, -44], [-56, -58]], b, 15); }
	g.restore();
	if (k < 1) { g.globalAlpha = clamp(1.5 - k * 1.9, 0, 1); for (const [px, py, r] of [[-36, -34, 34], [34, -34, 34], [0, -76, 38], [0, -34, 38]]) D(px, py, r); }
	g.restore();
};
const flakes = (g, W, H, t, k = 34) => { for (let i = 0; i < k; i++) { const y = ((i * 53 + t * (34 + (i % 5) * 9)) % (H + 20)) - 10, x = (((i * 97 + Math.sin(t * 1.4 + i) * 16) % W) + W) % W; dot(g, x, y, 2 + (i % 3), 2 + (i % 3), 'rgba(255,255,255,.92)'); } };
const mill = (g, x, y, z, a, c = '#6a5a8e', b = '#f4e4c8') => { g.save(); g.translate(x, y); g.scale(z, z); path(g, [[-34, 0], [-12, -112], [24, -112], [36, 0]], c); path(g, [[-20, -108], [10, -142], [32, -108]], '#3e3568'); g.translate(6, -106); g.rotate(a); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); line(g, [[0, 0], [0, -92]], '#4a3a5e', 5); rr(g, 2, -90, 22, 66, 2, b); for (let k = 0; k < 4; k++) line(g, [[2, -84 + k * 17], [24, -84 + k * 17]], '#a8907a', 1.6); } dot(g, 0, 0, 7, 7, '#4a3a5e'); g.restore(); };
const sledge = (g, x, y, z) => { g.save(); g.translate(x, y); g.scale(z, z); rr(g, -44, -9, 88, 10, 5, '#d9dee8'); rr(g, -48, -13, 96, 6, 3, '#fff'); g.restore(); };

export const FILM = (n) => {
	const v = n ? 0.94 : 1, m = C[n], h = n ? [0.8, 1.35, 1.05] : [0.9, 1.25, 1.05], cut = (e) => (e.done >= 0 ? 1 : e.work > 0 ? clamp(e.work, 0, 1) : 0);
	const bg = (g, W, H, k = '') => keep(g, `hedge${k}${n}${Math.round(W)}`, W, H, (c) => town(c, W, H, n)), land = (g, W, sec, vv) => { const w = 520; for (let i = 0; i < Math.ceil(W / w) + 1; i++) { g.save(); g.translate(Math.floor(-((sec * vv) % w)) + i * w, 0); keep(g, 'hedger' + n, w, 262, (c) => { c.fillStyle = m.hill[1]; c.fillRect(0, 214, w, 50); for (let k = 0; k < 4; k++) house(c, 66 + k * 130, 220, 0.95 + (k % 2) * 0.12, m.house[k], (k % 2 ? -1 : 1) * 0.16); c.fillStyle = m.hill[2]; c.fillRect(0, 216, w, 48); for (let k = 0; k < 7; k++) curl(c, 30 + k * 74, 244, 9, 3.4, m.hill[1]); }); g.restore(); } };
	const film = frame({
		n, key: 'hedge' + n, STAR,
		CLOSE: {
			hill: { back: (c, W, H) => town(c, W, H, n), turn: 14, arms: [1.9, 0.2] },
			salad: { back: (c, W, H) => { c.fillStyle = lin(c, 0, 0, 0, H, '#ffd9c0', '#f0a8a8'); c.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 40) c.fillStyle = 'rgba(255,255,255,.3)', c.fillRect(x, 0, 18, H); c.save(); c.transform(1, 0, -0.12, 1, 0, 0); rr(c, W * 0.12, 34, 92, 108, 5, '#8a6aa0'); rr(c, W * 0.12 + 8, 42, 76, 92, 3, m.sky[1]); dot(c, W * 0.12 + 56, 70, 14, 14, m.moon); c.restore(); }, arms: ({ t }) => [1.9 + Math.sin(t * 15) * 0.35, 0.2], mood: 'happy', over: (g, W, H, { t }) => { for (let i = 0; i < 18; i++) { const q = (t * 1.1 + i / 18) % 1, a = -0.5 - (i % 7) * 0.34; g.save(); g.translate(W * 0.74 + Math.cos(a) * q * 150, 216 + Math.sin(a) * q * 190 + q * q * 150); g.rotate(q * 7 + i); rr(g, -8, -4, 16, 8, 2, ['#6cc06a', '#ff8a5a', '#ff5a6a', '#bfe67a'][i % 4]); g.restore(); } } },
			snow: { back: (c, W, H) => { town(c, W, H, n); c.fillStyle = 'rgba(220,240,255,.18)'; c.fillRect(0, 0, W, H); }, arms: [2.4, 2.2], mood: 'happy', over: (g, W, H, { t, evs }) => { if (evs.punch.done >= 0) flakes(g, W, H, t); } },
			lamp: { back: (c, W, H) => { town(c, W, H, n); for (const [x, y, z] of [[0.13, 222, 1.3], [0.88, 214, 1.1]]) { dot(c, W * x, y, 46 * z, 36 * z, '#f0862a'); for (const d of [-22, 0, 22]) dot(c, W * x + d * z, y, 13 * z, 35 * z, 'rgba(200,90,20,.3)'); for (const d of [-1, 1]) path(c, [[W * x + d * 8 * z, y - 4 * z], [W * x + d * 25 * z, y - 4 * z], [W * x + d * 16 * z, y - 18 * z]], '#ffe169'); path(c, [[W * x - 24 * z, y + 9 * z], [W * x + 24 * z, y + 9 * z], [W * x, y + 24 * z]], '#ffe169'); rr(c, W * x - 5 * z, y - 48 * z, 10 * z, 16 * z, 3, '#5a8a4a'); } }, turn: -14, arms: [0.2, 1.8] },
			end: { back: (c, W, H) => town(c, W, H, n), arms: [2.6, 0.2], mood: 'happy', over: (g, W, H, { t }) => flakes(g, W, H, t, 26) },
		},
		GREAT: {
			dino(g, W, H, { who, m: c, sec, t, evs }) { const ok = evs.dino.done >= 0, b = Math.abs(Math.sin(sec * 7)) * 9; bg(g, W, H, 'g'); land(g, W, sec, 210); if (ok) { hedge(g, 'dino', c, 250 - b, 1.42, 1, t, m, sec * 14); figure(g, who, c - 12, 158 - b * 1.4, 0.86, { arms: [2.7 + Math.sin(t * 13) * 0.2, 2.4], legs: [1.1, 0.9], lean: Math.sin(sec * 7) * 0.1, mood: 'shout', t, ground: false }); } else { hedge(g, 'dino', c, 250, 1.3, 0, t, m); figure(g, who, c, 150, 0.86, { arms: [2.6, 2.4], legs: [1.1, 0.9], mood: 'shout', t, ground: false }); note(g, c - 112, 48, 'سوارِ یک بوته؟', 16); } },
			swan(g, W, H, { who, m: c, sec, t, evs }) { const ok = evs.swan.done >= 0, y = 176 + Math.sin(sec * 2.4) * 16, a = Math.sin(sec * 2.4 + 1) * 0.12; bg(g, W, H, 'g'); for (let i = 0; i < 5; i++) { const x = ((i * 130 - sec * (90 + i * 20)) % (W + 160) + W + 160) % (W + 160) - 80; curl(g, x, 48 + (i * 47) % 150, 15, 5, 'rgba(255,240,250,.4)'); } g.save(); g.translate(c, y); g.rotate(a); if (ok) { hedge(g, 'swan', 0, 44, 1.4, 1, t, m); figure(g, who, -10, -22, 0.82, { arms: [2.6, 2.8], legs: [1.1, 0.9], mood: 'shout', t, ground: false }); } else { hedge(g, 'swan', 0, 44, 1.2, 0, t, m); figure(g, who, 0, -36, 0.82, { arms: [2.6, -2.5], legs: [0.9, 0.2], mood: 'shout', t, ground: false }); } g.restore(); if (!ok) note(g, c - 112, 48, 'بوته که پرواز نمی‌کند!', 15); },
			slide(g, W, H, { who, m: c, sec, t, evs }) { const ok = evs.punch.done >= 0; bg(g, W, H, 'g'); g.save(); g.translate(c, 206); g.rotate(0.3); g.fillStyle = ok ? '#f4fbff' : m.green[1]; g.fillRect(-W, 0, W * 2, 260); g.fillStyle = ok ? '#cfe6f4' : m.green[0]; g.fillRect(-W, 0, W * 2, 7); for (let i = 0; i < 6; i++) { const x = ((i * 120 - sec * 420) % 720 + 720) % 720 - 330; curl(g, x, 34, 12, 4, ok ? '#cfe0f0' : m.green[0]); } const b = Math.abs(Math.sin(sec * 8)) * 5; sledge(g, 0, 0 - b, 1.1); figure(g, who, 0, -8 - b, 0.95, { arms: [2.8, -2.4], legs: [1.2, 0.9], lean: ok ? -0.3 : 0.2, mood: 'shout', t, ground: false }); if (ok) for (let i = 0; i < 9; i++) { const q = (sec * 2.2 + i / 9) % 1; dot(g, -46 - q * 120, -6 - q * 46, 12 * (1 - q) + 3, 11 * (1 - q) + 3, 'rgba(255,255,255,.9)'); } g.restore(); if (ok) flakes(g, W, H, t * 2, 40); else note(g, c + 92, 52, 'سُرسُره روی چمن!', 16); },
			mill(g, W, H, { who, m: c, sec, t }) { const a = sec * 1.7; bg(g, W, H, 'g'); land(g, W, 0, 0); mill(g, c, 250, 1.5, a); g.save(); g.translate(c + 9, 91); g.rotate(a); g.translate(0, -128); g.rotate(-a * 0.35); figure(g, who, 0, 82, 0.78, { arms: [2.8, 2.6], legs: [0.6 + Math.sin(sec * 9) * 0.4, -0.4], mood: 'shout', t, ground: false }); g.restore(); },
		},
		wall(g, w, H) { keep(g, `hedgew${n}${Math.round(H)}`, w, H, (c) => { c.scale(H / 262, H / 262); town(c, (w * 262) / H, 262, n); }); },
		props(g, L, { id, evs, past, t }) {
			const X = L.cx + 88, clip = (k, e) => { hedge(g, k, X, L.F, 0.44, cut(e), t, C[0]); if (e.work > 0) for (let i = 0; i < 8; i++) { const q = (t * 2 + i / 8) % 1, a = i * 0.8; dot(g, X + Math.cos(a) * q * 46, L.F - 34 + Math.sin(a) * q * 40 + q * q * 24, 4, 2.6, C[0].green[i % 2], a + q * 6); } };
			if (!past.dino && id !== 'dino') clip('dino', evs.dino); if (past.dino && !past.swan && id !== 'swan') clip('swan', evs.swan);
			if (past.swan && !past.slide && id !== 'slide') { const e = evs.punch, d = e.work > 0 ? Math.abs(Math.sin(t * 18)) * 9 : 0; rr(g, X - 26, L.F - 12, 52, 12, 3, '#4a4f5e'); g.save(); g.translate(X - 22, L.F - 14); g.rotate(-0.24 + d * 0.02); rr(g, 0, -8, 54, 9, 4, '#d8302c'); g.restore(); label(g, X, L.F - 34, 'سوراخ‌کن', 0, 9); if (e.work > 0 || e.done >= 0) for (let i = 0; i < 9; i++) dot(g, X - 24 + ((i * 17) % 50), L.F - 2 - (i % 3) * 3, 3, 2.4, '#fff'); }
		},
		RING: { dino: (L) => [L.cx + 88, L.F - 32], swan: (L) => [L.cx + 88, L.F - 32], punch: (L) => [L.cx + 88, L.F - 24] },
		TRICK: {
			dino(g, who, x, L, { sec, t, evs }) { const ok = evs.dino.done >= 0, b = Math.abs(Math.sin(sec * 7)) * 4; for (const d of [-22, 18]) dot(g, x + d, L.F - 6, 6, 6, '#2a2438'); rr(g, x - 38, L.F - 15, 72, 6, 2, '#8a5a3c'); hedge(g, 'dino', x, L.F - 12 - b, 0.64, ok ? 1 : 0, t, C[0]); label(g, x - 4, L.F - 40 - b, 'اسفنج', 0, 9); figure(g, who, x - 8, L.F - 50 - b, 0.76, { arms: [2.7 + Math.sin(t * 13) * 0.2, 2.4], legs: [1.1, 0.9], lean: Math.sin(sec * 7) * 0.1, mood: 'shout', t, ground: false }); figure(g, HELP, x - 92, L.F, 0.6, { ...stride(sec * 12, 0.5), arms: [1.4, 1.3], mood: 'happy', t }); },
			swan(g, who, x, L, { sec, t, evs }) { const ok = evs.swan.done >= 0, y = Math.sin(sec * 2.4) * 8, a = Math.sin(sec * 2.4 + 1) * 0.1; for (const d of [-26, 26]) line(g, [[x + d, 0], [x + d, L.F - 40 + y]], '#e8d9b0', 2.5); g.save(); g.translate(x, L.F - 26 + y); g.rotate(a); rr(g, -34, -6, 68, 7, 2, '#8a5a3c'); label(g, 0, 8, 'تاب', 0, 9); hedge(g, 'swan', 0, -4, 0.56, ok ? 1 : 0, t, C[0]); figure(g, who, -6, -36, 0.76, { arms: [2.6, 2.8], legs: [1.1, 0.9], mood: 'shout', t, ground: false }); g.restore(); },
			slide(g, who, x, L, { sec, t, evs }) { const ok = evs.punch.done >= 0, b = Math.abs(Math.sin(sec * 8)) * 3; g.save(); g.translate(x, L.F - 22); g.rotate(0.2); rr(g, -76, 0, 152, 9, 3, '#a87048'); sledge(g, 0, -b, 0.72); label(g, 0, 5, 'سینی', 0, 9); figure(g, who, 0, -5 - b, 0.82, { arms: [2.8, -2.4], legs: [1.2, 0.9], lean: -0.24, mood: 'shout', t, ground: false }); g.restore(); path(g, [[x - 72, L.F - 36], [x - 72, L.F], [x - 58, L.F], [x - 58, L.F - 34]], '#8a5a3c'); if (ok) for (let i = 0; i < 20; i++) { const q = (sec * 0.8 + i / 20) % 1; dot(g, x - 60 + ((i * 37) % 130), lerp(40, L.F, q), 3, 2.4, '#fff'); } },
			mill(g, who, x, L, { sec, t }) { const a = Math.sin(sec * 1.7) * 0.9; line(g, [[x, L.F], [x, L.F - 112]], '#8a8f9e', 6); g.save(); g.translate(x, L.F - 112); g.rotate(a); rr(g, -5, -34, 10, 74, 3, '#f4e4c8'); rr(g, -34, -5, 68, 10, 3, '#f4e4c8'); g.translate(0, 34); g.rotate(-a * 0.6); figure(g, who, 0, 70, 0.78, { arms: [2.8, 2.6], legs: [0.6 + Math.sin(sec * 9) * 0.4, -0.4], mood: 'shout', t, ground: false }); g.restore(); label(g, x + 48, L.F - 128, 'پنکه', 0, 9); },
		},
	});
	const shots = [
		['hill', 0, 4 * v, 'خودش. آن بوته… دایناسور است، فقط هنوز نمی‌داند.', ['dino', 0.4, 0, { hold: h[0] }]],
		['dino', 1, 3.1 * v, 'بدل. سوارش شو. اسمش فریبرز است.'],
		['salad', 0, 4.1 * v, 'سالاد خرد کن. خودش. بعد، یک قو. قوی کمی غمگین.', ['swan', 0.4, 0, { hold: h[1] }]],
		['swan', 1, 3.1 * v, 'قو پرید. بدل. کج… کج‌تر… عالی.'],
		['snow', 0, 4 * v, 'برف می‌خواهم. خودش. برفی که از کاغذ آمده باشد.', ['punch', 0.4, 0, { hold: h[2] }]],
		['slide', 1, 3.1 * v, 'از تپهٔ پیچ‌خورده. بدل. جیغ هم بزن، آرام.'],
		['lamp', 0, 3.4 * v, 'خودش. به کدوها سلام کن. آن‌ها هم خجالتی‌اند.', n ? [['cat', 0.3, 1.8], ['mic', 1.3, 1.8]] : ['cat', 0.4, 1.9]],
		['mill', 1, 2.9 * v, 'آسیاب. بدل. دور ماه بچرخ. نه، زیر ماه.'],
		['end', 0, 3.2 * v, 'خودش. دست تکان بده، با احتیاط. کات. من گریه نمی‌کنم.', ['mic', 0.4, 1.8]],
	];
	return { ...film, boss: 'burton', star: 'hugh', shots, say: 3, ease: n ? 0.05 : 0, OVER: 'زیاد چیدی! دوباره', GOOD: ['dino', 'swan', 'slide'], OUCH: [], HEY: { cat: 'mew' },
		how: 'روی بوته نگه دار تا کمانِ سبز پر شود، بعد ول کن. نه کم، نه زیاد!',
		PREP: { dino: 'nodino', swan: 'noswan', punch: 'nosnow' },
		TAG: { dino: 'بوته را بچین: نگه دار', swan: 'قو را بچین: نگه دار', punch: 'برف بساز: نگه دار', cat: 'گربه!', mic: 'میکروفون!' },
		DONE: { dino: 'دایناسور شد!', swan: 'قو شد!', punch: 'برف آمد!', cat: 'پیشته!', mic: 'میکروفون بالا!' },
		HALL: { nodino: ['سوارِ شمشاد شد!', 'این دایناسور خیلی بوته است!'], noswan: ['قو یا کلم؟', 'بوته پرواز کرد!'], nosnow: ['زمستانِ سبز؟', 'سُرسُره روی چمن، شلوارش سبز شد!'] },
		SCOLD: { nodino: ['بوته ماند… بوته. فریبرز به دنیا نیامد.'], noswan: ['این قو نیست. این… کلم است. کلمِ غمگین.'], nosnow: ['برف نیامد. قلبم کمی کج شد.'] } };
};
