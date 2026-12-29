/**
 * «ترانسِ برق» — the film of the director who blows everything up, played by the rule of swap.js. On the screen: the hero walks away and
 * does not look round while things go up behind him; the double flies, slides, hangs from a crane.
 * The temper of this director: NOW! NOT BEFORE, NOT AFTER. An explosion belongs on its moment (e.snap): the ring closes, and only when it
 * meets the round is it NOW.
 * Behind the scenes: an explosion is a sack of flour, an orange balloon and a pan of popcorn.
 */
import { lerp, clamp, lin, rad, rr, dot, path, line, dice } from '../art.js';
import { ACTORS } from '../people.js';
import { figure, ease, streaks, stride } from './kit.js';
import { label, keep, note, text, crew } from './studio.js';
import { frame } from './film-base.js';

const STAR = ACTORS.will, HELP = crew('#d8302c');
const C = [{ sky: ['#ff7a3c', '#ffb85a', '#ffe9b0'], city: ['#a8483c', '#7a2f3a'], road: ['#5a4450', '#2f2430'] }, { sky: ['#14305a', '#2c6a9a', '#ffb070'], city: ['#1f3a5e', '#14263e'], road: ['#2c3850', '#161e30'] }];
/** A ball of fire that is soft and round: k = seconds since it went up. */
const blast = (g, x, y, k, z = 1) => {
	if (k < 0) return; const e = 1 - Math.exp(-k * 5), f = ease(clamp((2.5 - k) / 1.3, 0, 1)); if (!f) return; g.save(); g.translate(x, y); g.scale(z, z);
	for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.02 + i * 0.12); dot(g, Math.cos(a) * 74 * e, Math.sin(a) * 74 * e - 12 - k * 16, 32 * e * f, 30 * e * f, '#6a4a54'); }
	for (const [c, r, d] of [['#e0482e', 46, 50], ['#ff8a2e', 40, 36], ['#ffc83c', 32, 20], ['#fff3b0', 22, 6]]) for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.04 + i * 0.153) + Math.sin(k * 7 + i) * 0.05; dot(g, Math.cos(a) * d * 1.5 * e, Math.sin(a) * d * 1.7 * e - 14, r * e * f * 0.72, r * e * f * 0.72, c); }
	if (k < 0.5) for (let i = 0; i < 12; i++) { const a = -Math.PI * i / 11, r = 60 + k * 300; line(g, [[Math.cos(a) * r, Math.sin(a) * r - 10], [Math.cos(a) * (r + 34), Math.sin(a) * (r + 34) - 10]], '#fff3b0', 5); }
	g.restore();
};
const bits = (g, x, y, k, z, C2) => { if (k < 0 || k > 1.8) return; for (let i = 0; i < 12; i++) { const a = -Math.PI * (0.08 + (i / 11) * 0.84), d = 210 * k * (0.6 + (i % 4) * 0.2) * z; g.save(); g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d + k * k * 190 * z); g.rotate(k * 7 + i); rr(g, -6 * z, -6 * z, 12 * z, 12 * z, 2, C2[i % C2.length]); g.restore(); } };
const car = (g, x, y, z, c = ['#ffd23f', '#d99a1c'], a = 0) => { g.save(); g.translate(x, y); g.scale(z, z); rr(g, -46, -52, 80, 34, [18, 22, 0, 0], c[1]); rr(g, -38, -46, 30, 20, 4, '#bfe4f0'); rr(g, -4, -46, 30, 20, 4, '#bfe4f0'); rr(g, -76, -34, 152, 26, 10, lin(g, 0, -34, 0, -8, ...c)); rr(g, 66, -28, 10, 8, 3, '#fff3a8'); for (const d of [-44, 44]) { dot(g, d, -10, 15, 15, '#1c161c'); dot(g, d, -10, 7, 7, '#c9ced8'); for (const q of [0, 2.1, 4.2]) dot(g, d + Math.cos(a + q) * 4, -10 + Math.sin(a + q) * 4, 1.6, 1.6, '#4a4450'); } g.restore(); };
const stall = (g, x, y, z) => { g.save(); g.translate(x, y); g.scale(z, z); for (const d of [-46, 46]) rr(g, d - 3, -92, 6, 92, 1, '#8a5a3c'); for (let i = 0; i < 6; i++) rr(g, -58 + i * 19.4, -104, 19.4, 24, [0, 0, 9, 9], i % 2 ? '#fff' : '#e0482e'); rr(g, -54, -36, 108, 36, 3, '#b8763c'); for (let i = 0; i < 5; i++) { dot(g, -38 + i * 19, -44, 12, 11, '#3f9a4a'); dot(g, -38 + i * 19, -44, 3, 10, '#24683a'); } g.restore(); };
const tower = (g, x, y, z) => { g.save(); g.translate(x, y); g.scale(z, z); for (const d of [-26, 26]) line(g, [[d, 0], [d * 0.6, -74]], '#6a5a64', 6); line(g, [[-24, -20], [18, -60]], '#6a5a64', 3); line(g, [[24, -20], [-18, -60]], '#6a5a64', 3); rr(g, -34, -124, 68, 54, 7, lin(g, -34, 0, 34, 0, '#e8b08a', '#b8684a')); path(g, [[-40, -122], [0, -148], [40, -122]], '#8a4a3c'); g.restore(); };
const city = (c, W, H, n) => { const m = C[n], r = dice(21); c.fillStyle = lin(c, 0, 0, 0, 205, ...m.sky); c.fillRect(0, 0, W, H); dot(c, W * 0.3, 150, 130, 130, rad(c, W * 0.3, 150, 130, 'rgba(255,248,210,.95)', 'rgba(255,220,140,0)')); dot(c, W * 0.3, 150, 34, 34, '#fffbe4'); m.city.forEach((q, k) => { for (let x = -10; x < W; x += 38 + k * 14) { const h = 40 + r() * (k ? 50 : 92); rr(c, x, 206 - h, 34 + k * 14, h + 4, 2, q); if (k) for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) if (r() > 0.4) rr(c, x + 8 + a * 18, 214 - h + b * 15, 8, 8, 1, n ? '#ffd98a' : '#ffb060'); } }); c.fillStyle = lin(c, 0, 204, 0, 262, ...m.road); c.fillRect(0, 204, W, 60); for (let x = 8; x < W; x += 70) rr(c, x, 232, 38, 5, 2, '#ffe169'); };

export const FILM = (n) => {
	const v = n ? 0.94 : 1, at = n ? [1.5, 1.1, 1.75] : [1.7, 1.35, 1.9], WHAT = { taxi: (g, x, y, z) => car(g, x, y, z), stall, tower }, BITS = { taxi: ['#ffd23f', '#1c161c', '#bfe4f0'], stall: ['#3f9a4a', '#ff5a5a', '#fff'], tower: ['#e8b08a', '#8fd8f4', '#b8684a'] };
	const bg = (g, W, H) => keep(g, `boomg${n}${Math.round(W)}`, W, H, (c) => city(c, W, H, n)), run = (g, W, sec, vv) => { for (let i = 0; i < 12; i++) { const x = ((i * 90 - sec * vv) % (W + 180) + W + 180) % (W + 180) - 90; rr(g, x, 214 + (i % 3) * 15, 46, 4, 2, 'rgba(255,240,200,.35)'); } };
	/** The walk: he comes towards us, behind him it goes up. */
	const walk = (k) => ({ back: (c, W, H) => city(c, W, H, n), arms: ({ t }) => [0.2 + Math.sin(t * 5) * 0.1, 0.2], lean: ({ t }) => Math.sin(t * 5) * 0.03, mood: ({ evs }) => (evs[k].done >= 0 && evs[k].done < 1.2 ? 'happy' : 'cool'), under: (g, W, H, { evs }) => { const e = evs[k], X = W * 0.83; if (e.done < 0) WHAT[k](g, X, 214, 1.1); else { bits(g, X, 190, e.done, 1.1, BITS[k]); blast(g, X, 200, e.done, 1.7); } } });
	const film = frame({
		n, key: 'boom' + n, STAR,
		CLOSE: { walk: walk('taxi'), nut: walk('stall'), gum: walk('tower'),
			phone: { back: (c, W, H) => city(c, W, H, n), turn: -14, arms: [2.35, 0.2], under: (g, W, H, { sec }) => { const k = (sec * 0.9) % 1.7; blast(g, W * 0.14, 204, k, 0.8); } },
			end: { back: (c, W, H) => city(c, W, H, n), arms: [2.5, 0.2], mood: 'happy', under: (g, W, H, { sec }) => { for (let i = 0; i < 2; i++) blast(g, W * (0.14 + i * 0.72), 206, (sec + i * 0.8) % 1.9, 0.95); } } },
		GREAT: {
			fly(g, W, H, { who, m, u, sec, t, evs }) { const ok = evs.taxi.done >= 0, k = clamp(u / 0.75, 0, 1); bg(g, W, H); if (ok) { blast(g, m - 120, 214, sec, 1.35); bits(g, m - 120, 190, sec * 0.8, 1.2, BITS.taxi); } else car(g, m - 120, 236, 1.1); g.save(); g.translate(lerp(m - 70, m + 96, k), ok ? 176 - Math.sin(k * Math.PI) * 92 : 226); if (ok) g.rotate(0.3 + k * 5.6); figure(g, who, 0, ok ? 44 : 20, 0.95, ok ? { arms: [2.8, -2.7], legs: [0.9, -0.8], mood: 'shout', t, ground: false } : { ...stride(sec * 9, 0.7), mood: 'cool', t }); g.restore(); if (!ok) note(g, m + 40, 54, 'خودش پرید؟ هیچی نترکید!', 15); },
			slide(g, W, H, { who, m, sec, t, evs }) { const ok = evs.stall.done >= 0; bg(g, W, H); run(g, W, sec, 460); if (ok) { for (let i = 0; i < 3; i++) blast(g, m + 150 - ((sec * 150 + i * 150) % 440), 206, (sec * 0.9 + i * 0.5) % 1.6, 0.85); for (let i = 0; i < 10; i++) { const q = (sec * 0.8 + i / 10) % 1, x = ((i * 71) % 100) / 100 * W; g.save(); g.translate(x, -20 + q * 250); g.rotate(q * 8 + i); g.beginPath(); g.arc(0, 0, 13, 0, Math.PI); g.fillStyle = '#3f9a4a'; g.fill(); g.beginPath(); g.arc(0, 0, 10, 0, Math.PI); g.fillStyle = '#ff5a5a'; g.fill(); g.restore(); } } car(g, m - 6, 250 + Math.sin(sec * 23) * 1.6, 1.45, ['#4ab0dc', '#2c6e9a'], sec * 22); g.save(); g.translate(m + 6, 172); g.rotate(-1.2 + Math.sin(sec * 8) * 0.06); figure(g, who, 0, 46, 0.95, { arms: [2.8, 2.6], legs: [0.5 + Math.sin(sec * 11) * 0.3, -0.2], mood: 'shout', t, ground: false }); g.restore(); if (!ok) note(g, m, 44, 'از چی فرار می‌کنند؟', 16); },
			crane(g, W, H, { who, m, sec, t, evs }) { const ok = evs.tower.done >= 0, a = Math.sin(sec * 2.5) * 0.62; bg(g, W, H); if (ok) { blast(g, m + 110, 214, (sec * 0.8) % 1.8, 1.2); for (let i = 0; i < 20; i++) { const q = (sec * 1.4 + i / 20) % 1; dot(g, m - 150 + ((i * 47) % 310) + q * 20, q * 260, 4, 8, 'rgba(160,226,250,.85)', -0.1); } } line(g, [[m - 210, 26], [m + 210, 10]], '#ffd23f', 11); for (let i = 0; i < 11; i++) line(g, [[m - 200 + i * 40, 25 - i * 1.6], [m - 180 + i * 40, 12 - i * 1.5]], '#c8961c', 3); g.save(); g.translate(m, 18); g.rotate(a); line(g, [[0, 0], [0, 84]], '#2a2430', 4); g.beginPath(); g.arc(0, 94, 10, -1.4, 2.6); g.strokeStyle = '#c9ced8'; g.lineWidth = 6; g.stroke(); figure(g, who, 0, 182, 0.92, { arms: [2.9, 2.7], legs: [0.7 + Math.sin(sec * 6) * 0.3, -0.4], mood: 'shout', t, ground: false }); g.restore(); if (!ok) note(g, m + 100, 60, 'انفجار دیر کرده!', 16); },
			run(g, W, H, { who, m, sec, t }) { bg(g, W, H); run(g, W, sec, 420); for (let i = 0; i < 4; i++) blast(g, m - 90 - i * 62 + ((sec * 60) % 62), 214, 0.24 + ((sec * 0.96 + i * 0.4) % 1.3), 1.05); const q = stride(sec * 15, 1.15); figure(g, who, m + 40, 248 - q.bounce, 1.15, { ...q, arms: [2.5 + Math.sin(sec * 15) * 0.4, -2.2], lean: 0.24, mood: 'shout', t }); streaks(g, W, t, 800, 'rgba(255,240,200,.5)', 10, 40, 230); },
		},
		wall(g, w, h) { keep(g, `boomw${n}${Math.round(h)}`, w, h, (c) => { c.scale(h / 262, h / 262); city(c, (w * 262) / h, 262, n); }); },
		props(g, L, { id, evs, past, t }) {
			const X = L.cx + 88, up = (k, f) => { const d = evs[k].done; if (d < 0) f(); else if (d < 1.7) pow(g, X, L.F - 8, d, 0.85); };
			if (!past.fly && id !== 'fly') up('taxi', () => flour(g, X, L.F, 1)); if (past.fly && !past.slide && id !== 'slide') up('stall', () => balloon(g, X, L.F, 1, t)); if (past.slide && !past.crane && id !== 'crane') up('tower', () => pan(g, X, L.F, 1, t));
		},
		RING: { taxi: (L) => [L.cx + 88, L.F - 34], stall: (L) => [L.cx + 88, L.F - 40], tower: (L) => [L.cx + 88, L.F - 30] },
		TRICK: {
			fly(g, who, x, L, { u, sec, t, evs }) { const ok = evs.taxi.done >= 0, k = clamp(u / 0.75, 0, 1); rr(g, x - 60, L.F - 12, 46, 6, 3, '#4a90d8'); for (const d of [-54, -20]) line(g, [[x + d, L.F - 8], [x + d, L.F]], '#2a2438', 4); label(g, x - 37, L.F - 2, 'ترامپولین', 0, 7); if (ok) pow(g, x - 54, L.F - 8, sec, 0.9); g.save(); g.translate(lerp(x - 34, x + 26, k), ok ? L.F - 48 - Math.sin(k * Math.PI) * 74 : L.F - 34); if (ok) g.rotate(0.3 + k * 5.6); figure(g, who, 0, 38, 0.82, ok ? { arms: [2.8, -2.7], legs: [0.9, -0.8], mood: 'shout', t, ground: false } : { arms: [0.4, 0.4], mood: 'cool', t, ground: false }); g.restore(); },
			slide(g, who, x, L, { sec, t, evs }) { const ok = evs.stall.done >= 0; rr(g, x - 58, L.F - 46, 116, 30, 6, '#c98a54'); rr(g, x - 48, L.F - 40, 96, 18, 3, '#4ab0dc'); text(g, 'ماشین', x, L.F - 30, 12, '#fff'); for (const d of [-36, 36]) dot(g, x + d, L.F - 9, 9, 9, '#2a2438'); g.save(); g.translate(x + 8, L.F - 58); g.rotate(-1.15 + Math.sin(sec * 8) * 0.06); figure(g, who, 0, 40, 0.8, { arms: [2.8, 2.6], legs: [0.5 + Math.sin(sec * 11) * 0.3, -0.2], mood: 'shout', t, ground: false }); g.restore(); figure(g, HELP, x - 92, L.F, 0.6, { ...stride(sec * 13, 0.5), arms: [1.4, 1.3], mood: 'happy', t }); if (ok) for (let i = 0; i < 4; i++) { const q = (sec * 0.9 + i / 4) % 1; dot(g, x - 60 + i * 42, lerp(-10, L.F - 10, q), 9, 8, '#3f9a4a'); } },
			crane(g, who, x, L, { sec, t, evs }) { const ok = evs.tower.done >= 0, a = Math.sin(sec * 2.5) * 0.34; g.save(); g.translate(x, 14); g.rotate(a); line(g, [[0, 0], [0, L.F - 128]], '#e8d9b0', 3); rr(g, -14, L.F - 134, 28, 6, 3, '#ff8aa0'); label(g, 0, L.F - 146, 'چوب‌لباسی', 0, 8); figure(g, who, 0, L.F - 26, 0.86, { arms: [2.9, 2.7], legs: [0.7 + Math.sin(sec * 6) * 0.3, -0.4], mood: 'shout', t, ground: false }); g.restore(); if (ok) for (let i = 0; i < 16; i++) { const q = (sec * 0.9 + i / 16) % 1, X = x - 60 + ((i * 43) % 124); corn(g, X, L.F - 6 - Math.sin(q * Math.PI) * (50 + (i % 4) * 22), 4.6); } },
			run(g, who, x, L, { sec, t }) { const q = stride(sec * 15, 1); rr(g, x - 48, L.F - 9, 96, 11, 5, '#15111f'); for (let i = 0; i < 5; i++) dot(g, x - 36 + i * 18 + ((sec * 60) % 18) - 9, L.F - 3.5, 3, 3, '#6a5580'); figure(g, who, x, L.F - 8 - q.bounce * 0.7, 0.9, { ...q, arms: [2.5 + Math.sin(sec * 15) * 0.4, -2.2], lean: 0.22, mood: 'shout', t }); figure(g, HELP, x - 94, L.F, 0.62, { arms: [1.4 + Math.sin(sec * 12) * 0.3, 1.3], mood: 'happy', t }); for (let i = 0; i < 9; i++) { const p = (sec * 1.6 + i / 9) % 1; dot(g, lerp(x - 74, x - 20, p), L.F - 44 - Math.sin(p * 3) * 22, 5 + p * 7, 5 + p * 6, `rgba(255,246,230,${0.85 * (1 - p)})`); } label(g, x - 74, L.F - 22, 'آرد', 0, 9); },
		},
	});
	const shots = [
		['walk', 0, 4 * v, 'راه برو! خودش! برنگرد! دایره بسته شد: بوم!', ['taxi', 0.5, 0, { snap: at[0] }]],
		['fly', 1, 3 * v, 'بوووم! بدل! پرواز! تاکسی مجانی!'],
		['nut', 0, 3.8 * v, 'هنوز برنگرد! خودش! هندوانه‌ها! سروقت!', n ? [['stall', 0.5, 0, { snap: at[1] }], ['cat', 1.7, 1.86]] : ['stall', 0.5, 0, { snap: at[1] }]],
		['slide', 1, 3.1 * v, 'بومِ هندوانه‌ای! بدل! روی سقف! سُر!'],
		['gum', 0, 4 * v, 'برنگردی‌ها! خودش! منبع آب! سه، دو…', ['tower', 0.5, 0, { snap: at[2] }]],
		['crane', 1, 3.1 * v, 'بومِ خیس! بدل! جرثقیل! بودجه داریم!'],
		['phone', 0, 3.3 * v, 'خودش! به مادرت زنگ بزن! پشتت چیزی نیست! (هست!)', ['mic', 0.4, 1.9]],
		['run', 1, 2.9 * v, 'بدو! بدل! بوم! بوم! بوم! همه‌اش بوم!'],
		['end', 0, 3.2 * v, 'خودش! غروب! پرچم! کات! …بوم!', ['cat', 0.3, 1.8]],
	];
	return { ...film, boss: 'bay', star: 'will', shots, ease: n ? 0.05 : 0, GOOD: ['fly', 'slide', 'crane'], OUCH: [], HEY: { cat: 'mew' },
		how: 'انفجار باید سروقت باشد: وقتی حلقهٔ بیرونی به دایره رسید، بزن!',
		PREP: { taxi: 'late', stall: 'late', tower: 'late' },
		TAG: { taxi: 'بوم! سروقت', stall: 'بوم! سروقت', tower: 'بوم! سروقت', cat: 'گربه!', mic: 'میکروفون!' },
		DONE: { taxi: 'بووووم!', stall: 'بومِ هندوانه‌ای!', tower: 'بومِ خیس!', cat: 'پیشته!', mic: 'میکروفون بالا!' },
		HALL: { late: ['انفجار توی ترافیک مانده بود!', 'بوم کو؟ بوم می‌خواهیم!', 'پشت سرش هیچ خبری نبود!'] },
		SCOLD: { late: ['بوم نیامد! من هستم و یک صحنهٔ بی‌بوم!', 'دیر شد! بوم که صبر نمی‌کند!'] } };
};
function flour(g, x, y, z) { g.save(); g.translate(x, y); g.scale(z, z); rr(g, -22, -50, 44, 50, 13, '#f4ead6'); rr(g, -12, -58, 24, 12, 5, '#e0d2b8'); line(g, [[-13, -48], [13, -48]], '#c98a54', 3); label(g, 0, -24, 'آرد', 0, 12); g.restore(); }
function balloon(g, x, y, z, t) { g.save(); g.translate(x, y); g.scale(z, z); const b = 1 + Math.sin(t * 5) * 0.05; line(g, [[0, 0], [0, -26]], '#fff', 1.6); dot(g, 0, -50, 23 * b, 26 * b, '#ff8a2e'); dot(g, -8, -59, 6, 8, 'rgba(255,255,255,.5)'); path(g, [[-5, -22], [5, -22], [0, -28]], '#d8602c'); rr(g, -14, -5, 28, 5, 2, '#8a5a3c'); g.restore(); }
function pan(g, x, y, z, t) { g.save(); g.translate(x, y); g.scale(z, z); rr(g, -22, -10, 44, 10, 3, '#4a4f5e'); for (const d of [-10, 0, 10]) path(g, [[d - 4, -10], [d, -18 - Math.sin(t * 14 + d) * 3], [d + 4, -10]], '#5ab0ff'); rr(g, -28, -34, 56, 18, [3, 3, 10, 10], '#6a7080'); rr(g, 26, -32, 26, 6, 3, '#2a2438'); rr(g, -30, -40 - Math.abs(Math.sin(t * 16)) * 4, 60, 7, 3, '#8a90a0'); g.restore(); }
function corn(g, x, y, r) { for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 0.8]]) dot(g, x + a * r * 0.7, y + b * r * 0.7, r * 0.8, r * 0.8, '#fff8e4'); dot(g, x, y, r * 0.5, r * 0.5, '#ffd98a'); }
/** What an explosion is backstage: flour, popcorn, a bit of ribbon. */
function pow(g, x, y, k, z) { const e = 1 - Math.exp(-k * 5), f = clamp(1.5 - k, 0, 1); for (let i = 0; i < 8; i++) { const a = -Math.PI * (0.04 + i * 0.132); dot(g, x + Math.cos(a) * 46 * e * z, y + Math.sin(a) * 50 * e * z, 19 * e * z, 17 * e * z, `rgba(255,248,234,${0.85 * f})`); } for (let i = 0; i < 10; i++) { const a = -Math.PI * (0.1 + i * 0.09), d = 130 * k * z; if (f > 0.1) corn(g, x + Math.cos(a) * d, y + Math.sin(a) * d + k * k * 90, 4.4 * z); } }
