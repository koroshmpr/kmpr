/**
 * «آسانسور هتل» — the film of the director who wants everything pink, neat and EXACTLY IN THE MIDDLE, played by the rule of swap.js. On the
 * screen: a grand hotel in the snow; a lady with a cup takes its lift, a sledge and a cable car, and none of the three keeps its manners.
 * The temper of this director: half a centimetre. His tricks hang a little crooked; a tap only counts while the bubble of the spirit level
 * is in the middle.
 * Behind the scenes: the lift is a frame of cardboard before a roll of painted floors, the snow comes out of a pillow, the cable car is two cartons.
 */
import { TAU, lerp, clamp, lin, rad, rr, dot, path, line, dice } from '../art.js';
import { p as P, e as E, R } from '../brick.js';
import { ACTORS } from '../people.js';
import { figure, stride, ease, streaks } from './kit.js';
import { text, double, shy, crew, mic, cat, hall, ladder, pair, camera, label, keep, note } from './studio.js';

const STAR = ACTORS.meryl, DBL = double(STAR), SHY = shy(STAR);
/** The page of the hotel, who comes with the luggage at the wrong moment. */
const PAGE = { ...crew('#8a4a9a', ['#8a4a9a', '#5e2f70']), legs: ['#5e2f70', '#42204f'], mouth: ['smile', 190, '#7c2f2c', 12], hat: () => { P('M96 112L100 66Q150 54 200 66L204 112Z', ['#8a4a9a', '#5e2f70', 60, 112]); R(94, 100, 112, 14, 4, '#e8b93c'); } };
const phone = () => { R(-9, -44, 18, 58, 9, '#2c2438'); E(0, -42, 15, 10, '#2c2438'); E(0, 14, 15, 10, '#2c2438'); E(0, -44, 9, 5, '#e8b93c'); };
const suitcase = (g, x, y, z = 1, c = '#b3563a') => { g.save(); g.translate(x, y); g.scale(z, z); rr(g, -21, -30, 42, 30, 5, c); rr(g, -21, -20, 42, 5, 0, '#ffd98a'); line(g, [[-7, -30], [-5, -36], [5, -36], [7, -30]], '#2c1a1a', 3.5); g.restore(); };
const stars = (g, x, y, t, r = 26) => { for (let i = 0; i < 5; i++) { const w = t * 5 + (i / 5) * TAU; dot(g, x + Math.cos(w) * r, y + Math.sin(w) * r * 0.26, 3.5, 3.5, '#ffe169'); } };
const flakes = (g, W, H, t, k = 26, v = 40) => { for (let i = 0; i < k; i++) { const x = ((i * 137) % 100) / 100 * W + Math.sin(t + i) * 12, y = (((i * 61) % 100) / 100 * H + t * v * (0.7 + (i % 5) * 0.14)) % H; dot(g, x, y, 1.8 + (i % 3), 1.8 + (i % 3), 'rgba(255,255,255,.85)'); } };

/** The hall of the hotel: left and right alike, to the hair. */
const lobby = (g, W, H, night) => {
	const z = H / 262, m = W / 2 / z; g.save(); g.scale(z, z); g.translate(m, 0);
	g.fillStyle = lin(g, 0, 0, 0, 262, night ? '#b65a86' : '#f7b0bd', night ? '#e0829c' : '#fbd0cf'); g.fillRect(-m, 0, m * 2, 262);
	for (const d of [-1, 1]) { g.save(); g.scale(d, 1);
		for (let i = 0; i < 4; i++) { const x = 74 + i * 78; rr(g, x, 30, 58, 118, 29, night ? '#8f3f6c' : '#e87f98'); rr(g, x + 5, 35, 48, 108, 24, lin(g, 0, 35, 0, 143, night ? '#3a3a6e' : '#fff2d8', night ? '#7a6aa0' : '#ffd7a4')); line(g, [[x + 29, 36], [x + 29, 143]], night ? '#8f3f6c' : '#e87f98', 3); line(g, [[x + 5, 92], [x + 53, 92]], night ? '#8f3f6c' : '#e87f98', 3); rr(g, x - 13, 24, 9, 170, 3, '#fff0e4'); rr(g, x - 17, 20, 17, 8, 2, '#e8b93c'); }
		g.restore(); }
	g.fillStyle = '#c0485e'; g.fillRect(-m, 176, m * 2, 90); for (let x = -m - (m % 34); x < m; x += 34) rr(g, x + 5, 184, 24, 26, 3, '#a83a52');
	rr(g, -m, 170, m * 2, 8, 0, '#e8b93c'); g.fillStyle = lin(g, 0, 214, 0, 262, '#d8303f', '#96182c'); g.fillRect(-m, 214, m * 2, 60); for (const d of [-1, 1]) path(g, [[d * 60, 214], [d * 68, 214], [d * 118, 262], [d * 104, 262]], '#e8b93c');
	g.restore();
};
/** The iron gate of the lift with the dial of its floors, its middle at x. */
const gate = (g, x, y, w, h, q) => { rr(g, x - w / 2 - 12, y - 10, w + 24, h + 10, 8, '#a83a52'); rr(g, x - w / 2, y, w, h, 4, lin(g, 0, y, 0, y + h, '#d9303f', '#a01c30')); g.beginPath(); g.arc(x, y - 6, 30, Math.PI, 0); g.closePath(); g.fillStyle = '#fff6da'; g.fill(); g.strokeStyle = '#e8b93c'; g.lineWidth = 4; g.stroke(); const a = Math.PI * (1 + q); line(g, [[x, y - 8], [x + Math.cos(a) * 22, y - 8 + Math.sin(a) * 22]], '#7a1f2c', 4); dot(g, x, y - 8, 4, 4, '#7a1f2c'); };
/** Mountains, pink air, and the hotel in the exact middle. */
const alps = (g, W, H, night, big = 1) => {
	const m = W / 2, r = dice(5); g.fillStyle = lin(g, 0, 0, 0, H, ...(night ? ['#2a2a5c', '#6a4f8c', '#c98aa8'] : ['#f6a9b8', '#fbd3c6', '#fff0dc'])); g.fillRect(0, 0, W, H);
	if (night) { for (let i = 0; i < 40; i++) dot(g, r() * W, r() * H * 0.5, 1.3, 1.3, '#fff'); dot(g, m, 48, 24, 24, '#fff4d6'); }
	for (const [y, a, c, d] of [[0.46, 70, night ? '#4c4684' : '#e9b8c8', night ? '#6a5f9c' : '#fbe4e6'], [0.62, 54, night ? '#5e5696' : '#d9a0b8', night ? '#8a7cb4' : '#ffffff']]) for (let i = -3; i <= 3; i++) { const x = m + i * W * 0.21 + (y > 0.5 ? W * 0.105 : 0), b = H * (y + 0.24), t = H * y - a * (1 - Math.abs(i) * 0.13); path(g, [[x - W * 0.17, b], [x, t], [x + W * 0.17, b]], c); path(g, [[x - W * 0.045, t + (b - t) * 0.265], [x, t], [x + W * 0.045, t + (b - t) * 0.265], [x + W * 0.02, t + (b - t) * 0.2], [x, t + (b - t) * 0.33], [x - W * 0.02, t + (b - t) * 0.2]], d); }
	if (big) { const y = H * 0.74, z = big; g.save(); g.translate(m, y); g.scale(z, z); rr(g, -86, -56, 172, 60, 2, '#f08aa4'); rr(g, -34, -78, 68, 82, 2, '#f7a3b6'); path(g, [[-40, -78], [0, -104], [40, -78]], '#a83a62'); for (const d of [-1, 1]) { rr(g, d * 86 - 12, -72, 24, 76, 2, '#f7a3b6'); path(g, [[d * 86 - 15, -72], [d * 86, -94], [d * 86 + 15, -72]], '#a83a62'); } for (let a = 0; a < 3; a++) for (let i = -6; i <= 6; i++) rr(g, i * 12 - 2.6, -48 + a * 16, 5.2, 9, 2.5, night ? '#ffe08a' : '#fff4e0'); rr(g, -26, -72, 52, 13, 3, '#fff6da'); text(g, 'هتل', 0, -65, 11, '#a83a62'); g.restore(); }
	g.fillStyle = lin(g, 0, H * 0.72, 0, H, night ? '#b9aede' : '#ffffff', night ? '#7f76b4' : '#f3cfd8'); g.beginPath(); g.moveTo(0, H * 0.8); g.quadraticCurveTo(m, H * 0.7, W, H * 0.8); g.lineTo(W, H); g.lineTo(0, H); g.fill();
};
const fir = (g, x, y, z, c = '#3f7a6a') => { g.save(); g.translate(x, y); g.scale(z, z); rr(g, -3, -8, 6, 10, 1, '#6a4a34'); for (let i = 0; i < 3; i++) { path(g, [[-20 + i * 4, -6 - i * 14], [0, -36 - i * 14], [20 - i * 4, -6 - i * 14]], c); path(g, [[-9 + i * 2, -22 - i * 14], [0, -36 - i * 14], [9 - i * 2, -22 - i * 14], [0, -26 - i * 14]], '#fff'); } g.restore(); };
const sled = (g, x, y, z, a) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); g.beginPath(); g.moveTo(-40, -4); g.lineTo(34, -4); g.quadraticCurveTo(50, -4, 48, -20); g.strokeStyle = '#e8b93c'; g.lineWidth = 5; g.lineCap = 'round'; g.stroke(); for (const q of [-26, 0, 24]) line(g, [[q, -4], [q, -14]], '#7a4a30', 4); rr(g, -38, -21, 78, 8, 3, '#d8303f'); g.restore(); };
/** A cabin of the cable car, hanging from (x, y). */
const cabin = (g, x, y, z, a, front = false) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); if (!front) { line(g, [[0, 0], [0, 26]], '#5e2f3c', 5); dot(g, 0, 0, 7, 7, '#e8b93c'); rr(g, -46, 26, 92, 12, 5, '#a83a52'); rr(g, -42, 38, 84, 92, 4, '#f7c6cf'); rr(g, -36, 46, 72, 46, 4, '#cfeaf2'); } else { rr(g, -44, 92, 88, 44, 6, lin(g, 0, 92, 0, 136, '#f08aa4', '#c8506e')); rr(g, -44, 92, 88, 6, 3, '#e8b93c'); text(g, 'هتل', 0, 116, 15, '#fff6da'); } g.restore(); };

/** A close-up: [arms, mood]; everybody stands in the exact middle and looks straight ahead. */
const CLOSE = { desk: [[0.2, 0.2], 'cool'], cake: [[0.2, 0.2], 'happy'], call: [[2.75, 0.2], 'cool'], pose: [[0.2, 0.2], 'cool'], end: [[0.2, 0.2], 'happy'] };

export const FILM = (n) => {
	const v = n ? 0.94 : 1, A = { aim: 1 };
	const shots = [
		['desk', 0, 3.8 * v, 'خودش. وسط. نه… نیم سانت. حالا.', ['lift', 0.35, 0, A]],
		['fall', 1, 3.2 * v, 'آسانسور افتاد! بدل! مرتب جیغ بزن!'],
		['cake', 0, 3.7 * v, 'شیرینی. خودش. درِ جعبه موازی، لطفاً.', n ? [['sled', 0.35, 0, A], ['page', 1.5, 2]] : ['sled', 0.35, 0, A]],
		['slope', 1, 3.4 * v, 'سورتمه! بدل! از وسطِ وسطِ کوه!'],
		['call', 0, 3.7 * v, 'تلفن. خودش. گوشی عمود. ممنون.', ['cable', 0.35, 0, A]],
		['cross', 1, 3.4 * v, 'تله‌کابین! بدل! از این به آن! قرینه!'],
		['pose', 0, 2.7 * v, 'قابِ عکس. خودش. پلک نزن.', ['page', 0.3, 1.9]],
		['ledge', 1, 3 * v, 'لبهٔ بام! بدل! دست‌ها هم‌اندازه!'],
		['end', 0, 3 * v, 'خودش. وسط. برف. … کات. قشنگ بود.', ['mic', 0.4, 1.8]],
	];
	return {
		boss: 'wes', star: 'meryl', shots, GOOD: ['fall', 'slope', 'cross'], OUCH: ['nocable'], HEY: { page: 'click' },
		how: 'همه‌چیز باید وسط باشد: وقتی حبابِ تراز سبز شد، روی دایره بزن.',
		PREP: { lift: 'nolift', sled: 'nosled', cable: 'nocable' },
		TAG: { lift: 'آسانسور را تراز کن', sled: 'سورتمه را تراز کن', cable: 'کابین را تراز کن', page: 'پادو با چمدان!', mic: 'میکروفون!' },
		DONE: { lift: 'آسانسور تراز!', sled: 'سورتمه تراز!', cable: 'کابین تراز!', page: 'طبقهٔ سوم، لطفاً!', mic: 'میکروفون بالا!' },
		HALL: { nolift: ['آسانسور که تکان نخورد!', 'از چی جیغ می‌زند؟'], nosled: ['سورتمه کو؟ روی چی نشسته؟', 'با لباس مهمانی سُر خورد!'], nocable: ['کابین دوم کجاست؟!', 'رفت توی هوا، بعد یادش افتاد!'], page: ['آن پسر با چمدان‌ها کی بود؟', 'انعامش را ندادند!'], mic: ['میکروفون هم وسط نبود!', 'آن چیست بالای سرش؟!'] },
		SCOLD: { nolift: ['آسانسور راه نیفتاد. و کج بود. و کج بود!'], nosled: ['سورتمه کو؟ روی برف خالی قرینه نیست!'], nocable: ['یک کابین؟! قرینه یعنی دوتا!'], page: ['پادو! تو مال سمت چپِ آن یکی فیلمی!'], mic: ['میکروفون، سه سانت از وسط خارج است!'] },
		/** What the audience sees; a box W wide and 262 high. */
		film(g, W, H, { id, u, sec, on, t, evs }) {
			const C = CLOSE[id], m = W / 2;
			if (C) {
				const [arms, mood] = C;
				keep(g, `lift${n}${id}${Math.round(W)}`, W, H, (c) => {
					if (id === 'end') return alps(c, W, H, n, 1.5);
					lobby(c, W, H, n); c.fillStyle = 'rgba(120,20,50,.12)'; c.fillRect(0, 0, W, H);
					if (id === 'desk') { rr(c, m - 122, 6, 244, 262, 10, '#a83a52'); rr(c, m - 110, 18, 220, 250, 6, lin(c, 0, 18, 0, 262, '#d9303f', '#8f1a2c')); for (const d of [-1, 1]) for (let i = 0; i < 4; i++) dot(c, m + d * 92, 104 + i * 26, 8, 8, i === 1 ? '#fff3a8' : '#e8b93c'); }
					if (id === 'pose') { c.fillStyle = '#c0485e'; c.fillRect(0, 0, W, H); for (let x = m % 40; x < W; x += 40) c.fillStyle = 'rgba(255,255,255,.07)', c.fillRect(x - 10, 0, 20, H); dot(c, m, 138, 142, 138, '#e8b93c'); dot(c, m, 138, 130, 126, '#fff0dc'); dot(c, m, 138, 124, 120, lin(c, 0, 20, 0, 262, '#8fc8d8', '#fbe0d8')); }
				});
				if (id === 'end') flakes(g, W, H, t);
				figure(g, on ? DBL : STAR, m, H + 205, 3.1, { turn: 0, arms: on ? [2.7 + Math.sin(t * 12) * 0.25, 0.2] : arms, mood: on ? 'happy' : mood, t, prop: id === 'call' && !on ? phone : null });
				if (id === 'cake') { // the pink box, opened towards us
					const o = ease(sec * 1.6); for (const d of [-1, 1]) path(g, [[m, 252 - 26 * o], [m + d * 118, 252 - 26 * o], [m + d * (118 + 34 * o), 252 - 62 * o], [m + d * 34 * o, 252 - 62 * o]], '#f7a3b6');
					if (o > 0.5) for (const [x, y, r, c] of [[-44, 0, 25, '#f7e2c8'], [44, 0, 25, '#f7e2c8'], [0, -5, 31, '#ffd6de']]) { dot(g, m + x, 224 + y, r, r * 0.86, c); dot(g, m + x, 206 + y, r * 0.66, r * 0.5, '#fff'); dot(g, m + x, 193 + y, 6, 6, '#d8303f'); }
					rr(g, m - 122, 226, 244, 50, 5, lin(g, 0, 226, 0, 262, '#f58fa8', '#d8607e')); rr(g, m - 9, 226, 18, 50, 0, '#5fa8c0'); text(g, 'شیرینی', m - 60, 241, 14, '#fff6da'); text(g, 'شیرینی', m + 60, 241, 14, '#fff6da');
				}
				if (id === 'pose') for (const d of [-1, 1]) { dot(g, m + d * (W * 0.38), 120, 17, 17, 'rgba(255,240,170,.35)'); rr(g, m + d * W * 0.38 - 4, 124, 8, 30, 2, '#e8b93c'); dot(g, m + d * W * 0.38, 116, 8, 11, '#fff3a8'); }
				return;
			}
			const who = on ? SHY : STAR, z = 0.6;
			if (id === 'fall') {
				const ok = evs.lift.done >= 0, y = ok ? sec * sec * 260 : 0, w = 146;
				g.fillStyle = '#7a2a44'; g.fillRect(0, 0, W, H);
				for (let i = -1; i < 4; i++) { const Y = i * 116 - (y % 116), no = Math.max(0, 9 - Math.floor(y / 116) - i); // the floors go by, left and right alike
					for (const d of [-1, 1]) { g.save(); g.translate(m, 0); g.scale(d, 1); g.fillStyle = i % 2 ? '#f4a6b6' : '#f7b8c2'; g.fillRect(w / 2 + 16, Y, m, 108); g.fillStyle = '#e8b93c'; g.fillRect(w / 2 + 16, Y + 104, m, 5); for (let q = 0; q < 3; q++) { rr(g, w / 2 + 42 + q * 62, Y + 30, 36, 74, 4, '#a83a52'); dot(g, w / 2 + 70 + q * 62, Y + 70, 2.6, 2.6, '#ffd98a'); } g.restore(); }
					if (ok || i === 1) { rr(g, m - w / 2 - 60, Y + 8, 30, 20, 4, '#fff6da'); text(g, ['هـ', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹', '۱۰'][no] || '۱', m - w / 2 - 45, Y + 19, 13, '#a83a52'); } }
				g.fillStyle = '#4a1a30'; g.fillRect(m - w / 2 - 16, 0, w + 32, H); for (const d of [-1, 1]) for (let i = 0; i < 9; i++) rr(g, m + d * (w / 2 + 8) - 3, ((i * 34 - y * 1.5) % 306 + 306) % 306 - 20, 6, 18, 2, '#8a4a5e');
				const Y = 34 + (ok ? Math.sin(sec * 34) * 3 : 0); line(g, [[m, 0], [m, Y]], '#c9ced8', 4); rr(g, m - w / 2, Y, w, 192, 8, '#a83a52'); rr(g, m - w / 2 + 9, Y + 10, w - 18, 174, 4, lin(g, 0, Y, 0, Y + 190, '#ffe0a8', '#f0a060')); 
				figure(g, who, m, Y + 180 - (ok ? 16 + Math.abs(Math.sin(sec * 9)) * 12 : 0), 0.92, ok ? { arms: [2.8 + Math.sin(t * 20) * 0.2, 2.8 - Math.sin(t * 20) * 0.2], legs: [0.5, -0.5], mood: 'shout', t, ground: false, turn: 0 } : { arms: [2.6, 2.6], mood: 'shout', t, turn: 0 });
				for (let i = 0; i < 8; i++) line(g, [[m - w / 2 + 14 + i * 17, Y + 10], [m - w / 2 + 14 + i * 17, Y + 184]], 'rgba(232,185,60,.4)', 2.4); rr(g, m - w / 2, Y + 176, w, 16, 5, '#7a1f38');
				if (ok) for (let i = 0; i < 10; i++) { const X = ((i * 71) % 100) / 100 * W, q = ((i * 47) % 100) / 100 * H; line(g, [[X, (q - y) % H + H], [X, (q - y) % H + H - 46]], 'rgba(255,255,255,.4)', 3); } else note(g, m + 128, 60, 'تکان هم نخورد!', 16);
			} else if (id === 'slope') {
				const ok = evs.sled.done >= 0, a = 0.3, X = m + Math.sin(sec * 2) * 10;
				keep(g, `liftalps${n}${Math.round(W)}`, W, H, (c) => alps(c, W, H, n, 0.62));
				g.save(); g.translate(m, 176); g.rotate(a); g.fillStyle = lin(g, 0, 0, 0, 150, n ? '#cfc6f0' : '#ffffff', n ? '#8a80c0' : '#f0c4d0'); g.fillRect(-W, 0, W * 2, 260);
				if (ok) { for (let i = 0; i < 8; i++) { const x = W * 0.8 - ((sec * 620 + i * 150) % (W * 1.6)); fir(g, x, i % 2 ? 4 : 66, i % 2 ? 0.8 : 1.5, i % 2 ? '#5a9080' : '#3f7a6a'); } streaks(g, W * 0.6, t, 900, 'rgba(255,255,255,.7)', 9, -90, 60); }
				else for (let i = 0; i < 4; i++) fir(g, -W * 0.5 + i * 130, i % 2 ? 4 : 66, i % 2 ? 0.8 : 1.5);
				g.translate(X - m, 0);
				if (ok) { const b = Math.abs(Math.sin(sec * 11)) * 5; sled(g, 0, 20 - b, 1, 0); figure(g, who, -4, 2 - b, z, { legs: [1.45, 1.3], arms: [2.7 + Math.sin(t * 13) * 0.2, 2.5], lean: -0.22, mood: 'shout', t, ground: false }); for (let i = 0; i < 7; i++) { const q = (sec * 2.4 + i / 7) % 1; dot(g, -36 - q * 90, 14 - Math.sin(q * 3) * 26, 5 + q * 10, 4 + q * 8, `rgba(255,255,255,${0.9 * (1 - q)})`); } }
				else { figure(g, who, 0, 14, z, { legs: [1.5, 1.4], arms: [0.6, 0.6], mood: 'dizzy', t, ground: false }); }
				g.restore(); flakes(g, W, H, t, 20, 90); if (!ok) note(g, m + 96, 56, 'سورتمه کو؟', 17);
			} else if (id === 'cross') {
				const ok = evs.cable.done >= 0, k = ease((u - 0.3) / 0.36), w = Math.sin(sec * 2.2) * 0.05, dx = lerp(150, 58, ease(u * 3.2)), Y = 24;
				keep(g, `liftalps${n}${Math.round(W)}`, W, H, (c) => alps(c, W, H, n, 0.62));
				line(g, [[0, Y - 5], [W, Y + 5]], '#5e2f3c', 3); line(g, [[0, Y + 5], [W, Y - 5]], '#5e2f3c', 3);
				const fall = !ok && u > 0.5 ? (u - 0.5) * 2 : 0; // he walks on, stops, looks down …
				cabin(g, m - dx, Y, 1, w); if (ok) cabin(g, m + dx, Y, 1, -w);
				const q = stride(sec * 10, 0.6), x = lerp(m - dx, m + (ok ? dx : 20), k); if (fall < 0.9) figure(g, who, x, Y + 128 - (k > 0 && k < 1 && ok ? Math.sin(k * Math.PI) * 12 : 0) + fall * fall * 190, z, { ...(k > 0 && k < 1 ? q : { legs: [0, 0] }), arms: fall ? [2.8, 2.7] : [1.6, -1.5], mood: fall ? 'shout' : 'cool', t, ground: !fall });
				cabin(g, m - dx, Y, 1, w, true); if (ok) cabin(g, m + dx, Y, 1, -w, true); else if (u > 0.4) note(g, m + 110, 60, u < 0.6 ? 'این یکی نیامد؟' : 'آآآآ…', 16);
				flakes(g, W, H, t, 20, 60);
			} else { // ledge: the roof of the hotel, straight on
				keep(g, `liftledge${n}${Math.round(W)}`, W, H, (c) => { alps(c, W, H, n, 0); for (let i = -5; i <= 5; i++) { const X = m + i * 46; rr(c, X - 13, 214 - (i % 2 ? 8 : 0), 26, 60, 2, i % 2 ? '#d9a0b8' : '#c98aa8'); path(c, [[X - 17, 214 - (i % 2 ? 8 : 0)], [X, 196 - (i % 2 ? 8 : 0)], [X + 17, 214 - (i % 2 ? 8 : 0)]], '#8f4a6c'); } c.fillStyle = lin(c, 0, 0, 0, 62, '#f7a3b6', '#e87f98'); c.fillRect(0, 0, W, 50); for (let i = -7; i <= 7; i++) rr(c, m + i * 40 - 12, 8, 24, 32, 12, n ? '#ffe08a' : '#fff4e0'); rr(c, 0, 48, W, 15, 3, '#fff0e4'); rr(c, 0, 60, W, 5, 0, '#e8b93c'); });
				const a = Math.sin(sec * 3) * 0.16; g.save(); g.translate(m, 62); g.rotate(a * 0.4); figure(g, who, 0, 106, 0.8, { legs: [a * 4, -a * 4], arms: [3.02, 3.02], mood: 'shout', t, ground: false, turn: 0 }); g.restore(); flakes(g, W, H, t, 26, 50);
			}
		},
		stray(g, W, H, k, p, t) { if (k === 'mic') mic(g, W * 0.3, lerp(-40, 86, p), 2, W * 0.1, -30); else if (k === 'page') { const x = lerp(W + 110, W * 0.8, p); figure(g, PAGE, x, H + 150, 2.3, { dir: -1, turn: 10, arms: [0.5, 0.3], mood: 'happy', t }); suitcase(g, x - 70, H - 4, 2); suitcase(g, x - 64, H - 64, 1.6, '#3f6f90'); } else if (k === 'cat') cat(g, lerp(W + 70, W * 0.78, p), H - 16, 2.3, t); },
		where(k, e, W, H, low) { const F = H - low, cx = W / 2 + 6, bh = Math.min(F - 44, 240); return k === 'lift' ? [cx + 92, F - 78] : k === 'sled' ? [cx + 92, F - 40] : k === 'cable' ? [cx + 88, F - bh + 52] : k === 'mic' ? [cx + 8, lerp(0, F - 168, e.p) + 4] : [lerp(W + 30, cx + 68, e.p), F - 44]; },
		/** The set; W × H in its own units, the lowest `low` of them are under the button. */
		set(g, W, H, { id, u, sec, k, on, need, t, low, evs, past, hit }) {
			const lf = evs.lift, sl = evs.sled, cb = evs.cable, snow = id === 'slope' || id === 'cross' || id === 'ledge' || id === 'end';
			const L = hall(g, W, H, low, (g, bw, bh) => {
				if (id === 'fall') { const y = lf.done >= 0 ? sec * 420 : 0; g.fillStyle = '#7a2a44'; g.fillRect(0, 0, bw, bh); for (let i = -1; i < 4; i++) { const Y = i * 96 - (y % 96); g.fillStyle = '#f7b8c2'; g.fillRect(0, Y, bw, 88); g.fillStyle = '#e8b93c'; g.fillRect(0, Y + 85, bw, 4); for (const q of [18, 206]) rr(g, q, Y + 24, 28, 61, 3, '#a83a52'); } }
				else keep(g, `liftset${n}${snow ? 1 : 0}${Math.round(bh)}`, bw, bh, (c) => { if (snow) alps(c, bw, bh, n, 0.8); else { lobby(c, bw, bh, n); gate(c, bw / 2 + 2, 58, 92, bh - 90, 0.7); } });
			}), { F, cx, by, mid } = L, C = CLOSE[id], Z = 0.9;
			const crook = (e) => e.tilt * 0.3; // how far a trick hangs out of the straight
			// the lift: a frame of cardboard on a string
			if (!past.fall && id !== 'fall') { g.save(); g.translate(cx + 92, F - 122); line(g, [[0, -(F - 132)], [0, 0]], '#e8d9b0', 2.5); g.rotate(crook(lf)); rr(g, -27, 0, 54, 86, 4, '#c98a54'); rr(g, -20, 8, 40, 71, 2, '#a83a52'); for (let i = 0; i < 4; i++) line(g, [[-13 + i * 9, 9], [-13 + i * 9, 78]], '#e8b93c', 2); g.restore(); label(g, cx + 92, F + 9, 'مقوا', 0, 8, '#5a3a1c'); }
			if (past.fall && !past.slope && id !== 'slope') { rr(g, cx + 62, F - 22, 60, 22, 3, '#c98a54'); sled(g, cx + 92, F - 24, 0.8, crook(sl)); }
			if (past.slope && !past.cross && id !== 'cross') { line(g, [[cx + 20, by + 14], [cx + 150, by + 14]], '#5e2f3c', 3); cabin(g, cx + 88, by + 14, 0.52, crook(cb)); cabin(g, cx + 88, by + 14, 0.52, crook(cb), true); }
			const lx = ladder(g, L, { arms: need ? [2.2 + Math.sin(sec * 9) * 0.5, 1.2] : [0.3, 0.3], mood: need ? 'happy' : 'cool', t });
			if (id === 'slope' || id === 'ledge' || id === 'end') { rr(g, lx - 40, F - 148 + Math.sin(t * 9) * 4, 32, 20, 8, '#fff'); for (let i = 0; i < 12; i++) { const q = (t * 0.5 + i / 12) % 1; dot(g, lerp(lx - 30, mid - 70, ((i * 37) % 12) / 12) + Math.sin(q * 9 + i) * 8, F - 136 + q * 130, 3, 2.2, 'rgba(255,255,255,.9)'); } } // snow out of a pillow
			const act = (who, x) => {
				const wrong = (who === DBL) !== !!need;
				if (C) { figure(g, who, x, F, Z, { turn: 0, arms: wrong ? [2.7 + Math.sin(t * 12) * 0.25, 0.2] : C[0], mood: wrong ? 'happy' : C[1], t, prop: id === 'call' && !wrong ? phone : null }); if (id === 'cake' && !wrong) { rr(g, x - 24, F - 60, 48, 20, 2, '#f58fa8'); rr(g, x - 3, F - 60, 6, 20, 0, '#5fa8c0'); dot(g, x, F - 63, 9, 6, '#fff'); dot(g, x, F - 69, 3, 3, '#d8303f'); } if (id === 'pose' && !wrong) { g.beginPath(); g.ellipse(x, F - 84, 50, 60, 0, 0, TAU); g.strokeStyle = '#e8b93c'; g.lineWidth = 7; g.stroke(); } return; }
				if (wrong) return figure(g, who, x + Math.sin(t * 40) * 2, F, Z, { arms: [2.7, 2.6], lift: 18, mood: hit ? 'dizzy' : 'shout', t });
				if (id === 'fall') {
					const go = lf.done >= 0, y = go ? Math.abs(Math.sin(sec * 9)) * 9 : 0; figure(g, who, x, F - 6 - y, Z * 0.96, { arms: [2.75 + Math.sin(t * 20) * 0.2, 2.75 - Math.sin(t * 20) * 0.2], legs: go ? [0.4, -0.4] : [0, 0], mood: 'shout', t, ground: !go, turn: 0 });
					if (!go) return; const s = Math.sin(sec * 34) * 2; g.strokeStyle = '#c98a54'; g.lineWidth = 10; g.strokeRect(x - 50 + s, F - 146, 100, 142); for (let i = 0; i < 5; i++) line(g, [[x - 32 + i * 16 + s, F - 140], [x - 32 + i * 16 + s, F - 8]], 'rgba(232,185,60,.45)', 2); return label(g, x + 24 + s, F - 146, 'این طرف بالا', 0, 7.5, '#5a3a1c');
				}
				if (id === 'slope') {
					if (sl.done < 0) return figure(g, who, x, F, Z, { legs: [1.5, 1.4], arms: [0.6, 0.6], mood: 'dizzy', t, ground: false });
					const a = 0.16 + Math.sin(sec * 11) * 0.05; for (const d of [-26, 26]) { for (let i = 0; i < 3; i++) dot(g, x + d, F - 4 - i * 6, 9, 3, '#8a93a4'); } g.save(); g.translate(x, F - 22); g.rotate(a); sled(g, 0, 0, 0.9, 0); figure(g, who, -4, -14, Z, { legs: [1.45, 1.3], arms: [2.7 + Math.sin(t * 13) * 0.2, 2.5], lean: -0.22, mood: 'shout', t, ground: false }); g.restore(); return;
				}
				if (id === 'cross') {
					const ok = cb.done >= 0, q2 = ease((u - 0.3) / 0.36), q = stride(sec * 10, 0.6), fall = !ok && u > 0.5; for (const d of ok ? [-1, 1] : [-1]) { rr(g, x + d * 34 - 25, F - 24, 50, 24, 3, '#c98a54'); label(g, x + d * 34, F - 11, 'کابین', 0, 8, '#5a3a1c'); }
					if (fall) stars(g, x + 14, F - 100, t); return figure(g, who, x + lerp(-34, ok ? 34 : 14, q2), F - (fall ? 0 : 24), Z * 0.94, fall ? { legs: [1.4, 1.2], arms: [2.4, 2.2], mood: 'dizzy', t, ground: false } : { ...(q2 > 0 && q2 < 1 ? q : {}), arms: [1.6, -1.5], mood: 'cool', t });
				}
				const a = Math.sin(sec * 3) * 0.12; rr(g, x - 56, F - 146, 112, 12, 3, '#fff0e4'); for (const d of [-50, 50]) line(g, [[x + d, 10], [x + d, F - 142]], '#e8d9b0', 2.5);
				g.save(); g.translate(x, F - 138); g.rotate(a * 0.4); figure(g, who, 0, 124, Z, { legs: [a * 4, -a * 4], arms: [3.02, 3.02], mood: 'shout', t, ground: false, turn: 0 }); g.restore(); label(g, x + 56, F - 8, '۱۴ سانت', -0.06, 8);
			};
			pair(g, L, { k, on, t, STAR, DBL, act });
			camera(g, L, t);
			if (evs.mic.p > 0) mic(g, cx + 8, lerp(0, F - 168, evs.mic.p), 1, cx - 90, -10);
			if (evs.page.p > 0) { const x = lerp(W + 30, cx + 68, evs.page.p); figure(g, PAGE, x, F, 0.62, { dir: -1, turn: 10, arms: [0.5, 0.3], mood: 'happy', t }); suitcase(g, x - 24, F, 0.7); suitcase(g, x - 22, F - 21, 0.6, '#3f6f90'); }
		},
	};
};
