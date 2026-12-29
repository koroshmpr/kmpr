/**
 * «رقص پنج‌شنبه» — the film of the director who paints the world pink and gives a party every night, played by the rule of swap.js. On the
 * screen: a doll's house with no walls, a floor of light, everybody dances. The temper of this director: THE CUTS LIE ON THE BEAT. The film
 * brings its own music; who listens changes places without looking, twice as fast in the middle. Then the music stops and nobody moves.
 * Behind the scenes: the turntable is a pizza tray on a bearing, she flies on a washing line, and the pink slide is an ironing board.
 */
import { TAU, lerp, clamp, lin, rad, rr, dot, path, line } from '../art.js';
import { p as P, e as E, R, l as Lp } from '../brick.js';
import { ACTORS } from '../people.js';
import { figure, stride, ease } from './kit.js';
import { text, double, shy, crew, mic, cat, hall, ladder, pair, camera, label, keep, note } from './studio.js';

/** Her costume for this film: a pink overall with a star on it; the hair stays, so that everybody knows her. */
const STAR = { ...ACTORS.margot, body: ['#ff8cc0', '#e85a9c'], arm: ['#ffb3d6', '#f07ab2'], arm2: ['#ffb3d6', '#f07ab2'], legs: ['#ff8cc0', '#e85a9c'], shoe: '#fff', belt: '#ffe08a', prop: null, face: () => { E(116, 178, 12, 8, 'rgba(255,90,150,.35)'); E(184, 178, 12, 8, 'rgba(255,90,150,.35)'); }, chest: () => { P('M150 226L158 246 180 247 163 260 169 281 150 269 131 281 137 260 120 247 142 246Z', '#fff'); for (const [x, y] of [[106, 226], [194, 226], [104, 296], [196, 296]]) E(x, y, 4, 4, '#ffe08a'); } };
const DBL = double(STAR), SHY = shy(STAR);
/** Four who dance behind her; and the one with the flowers, whom nobody has asked. */
const FRIENDS = [['#ffd23f', ['#7fd6e8', '#4aa8c4']], ['#8fe3a8', ['#c79cf0', '#9468cc']], ['#ff9a6a', ['#ffe08a', '#e8b23c']], ['#c79cf0', ['#8fe3a8', '#58b878']]].map(([c, b]) => ({ ...crew(c, b), mouth: ['grin', 188, '#7c2f2c', 18] }));
const SUITOR = { ...crew('#fff', ['#8fd0f0', '#5aa4d0']), skin: 'fair', legs: ['#fff', '#d9d3e6'], mouth: ['grin', 187, '#7c2f2c', 22], hat: 0, hair: () => P('M80 142C70 98 92 62 150 60 208 60 232 92 220 142L209 140Q208 116 194 106 150 100 106 106 92 118 91 140Z', ['#ffe08a', '#d79c34', 60, 142]), chest: () => { P('M124 206H176L150 262Z', '#fff'); } };
const flowers = () => { P('M-13-8H13L4 30H-4Z', '#fff'); for (const [x, y, c] of [[-13, -20, '#ff6fa8'], [0, -28, '#ffd23f'], [13, -20, '#ff6fa8'], [-5, -13, '#fff'], [7, -12, '#c79cf0']]) { E(x, y, 9, 9, c); E(x, y, 3.4, 3.4, '#e8a020'); } Lp('M-6-6l-4-6M6-6l4-6', '#4fa86a', 3); };
const stars = (g, x, y, t, r = 26) => { for (let i = 0; i < 5; i++) { const w = t * 5 + (i / 5) * TAU; dot(g, x + Math.cos(w) * r, y + Math.sin(w) * r * 0.26, 3.5, 3.5, '#ffe169'); } };
const TILE = ['#ff8cc0', '#8fe3ff', '#ffe08a', '#c79cf0', '#8fe3a8'];

/** The house without a front: three floors of pink rooms, a stair, palms. 262 high. */
const house = (g, W, H, night) => {
	const z = H / 262, w = W / z, m = w / 2; g.save(); g.scale(z, z);
	g.fillStyle = lin(g, 0, 0, 0, 262, ...(night ? ['#3a2a72', '#8a4a9c', '#ff9ac0'] : ['#8fdcf4', '#c9eef6', '#ffe3ee'])); g.fillRect(0, 0, w, 262);
	if (night) for (let i = 0; i < 40; i++) dot(g, ((i * 137) % 100) / 100 * w, ((i * 61) % 100) / 100 * 120, 1.3, 1.3, '#fff');
	for (const [x, s] of [[m - 236, 1], [m + 236, -1], [m - 300, 0.8], [m + 300, -0.8]]) { g.save(); g.translate(x, 214); g.scale(s, Math.abs(s)); line(g, [[0, 0], [8, -60], [4, -122]], '#d98ab4', 11); for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.05 + i * 0.15); g.beginPath(); g.moveTo(4, -122); g.quadraticCurveTo(4 + Math.cos(a) * 34, -122 + Math.sin(a) * 40 - 8, 4 + Math.cos(a) * 62, -122 + Math.sin(a) * 34 + 22); g.strokeStyle = '#4fbf9a'; g.lineWidth = 9; g.lineCap = 'round'; g.stroke(); } g.restore(); }
	path(g, [[m - 200, 34], [m, -26], [m + 200, 34]], '#f0609c'); rr(g, m - 186, 30, 372, 190, 4, '#fff4f8');
	const wall = ['#ffc2dc', '#ffd9a8', '#c8e8ff', '#ffd0e4', '#e2ccff', '#ffe6ae'];
	for (let f = 0; f < 2; f++) for (let i = 0; i < 3; i++) { const x = m - 180 + i * 122, y = 36 + f * 92; g.fillStyle = wall[f * 3 + i]; g.fillRect(x, y, 116, 84); g.fillStyle = 'rgba(255,255,255,.32)'; for (let q = 0; q < 6; q++) g.fillRect(x + 6 + q * 20, y, 8, 84); g.fillStyle = '#f07ab2'; g.fillRect(x, y + 78, 116, 6); }
	const X = (i) => m - 180 + i * 122; // the furniture: bed, wardrobe, mirror; sofa, stair, kitchen
	rr(g, X(0) + 12, 84, 70, 30, 6, '#ff8cc0'); rr(g, X(0) + 8, 66, 12, 48, 5, '#f0609c'); rr(g, X(0) + 22, 78, 24, 13, 6, '#fff');
	rr(g, X(1) + 14, 44, 88, 68, 4, '#fff'); for (let i = 0; i < 6; i++) rr(g, X(1) + 20 + i * 13, 52, 10, 34 + (i % 3) * 6, 3, TILE[i % 5]); for (let i = 0; i < 4; i++) path(g, [[X(1) + 20 + i * 20, 108], [X(1) + 34 + i * 20, 108], [X(1) + 34 + i * 20, 100]], '#f0609c');
	dot(g, X(2) + 58, 70, 22, 28, '#f0609c'); dot(g, X(2) + 58, 70, 18, 24, '#e6f8ff'); line(g, [[X(2) + 50, 80], [X(2) + 64, 56]], '#fff', 5); rr(g, X(2) + 24, 100, 68, 12, 4, '#fff');
	rr(g, X(0) + 14, 178, 84, 26, 9, '#8fd6e8'); rr(g, X(0) + 14, 160, 84, 24, 9, '#a9e4f2');
	for (let i = 0; i < 7; i++) rr(g, X(1) + 10 + i * 14, 198 - i * 11, 100 - i * 14, 8, 2, i % 2 ? '#f0609c' : '#ff8cc0');
	rr(g, X(2) + 12, 168, 92, 38, 4, '#fff'); for (let i = 0; i < 3; i++) dot(g, X(2) + 28 + i * 30, 187, 9, 9, TILE[i]); rr(g, X(2) + 20, 140, 32, 20, 3, '#f07ab2');
	g.fillStyle = lin(g, 0, 212, 0, 262, night ? '#c060a0' : '#ffb8d8', night ? '#7a3a80' : '#f58abc'); g.fillRect(0, 214, w, 60);
	g.restore();
};
/** The floor of light: its tiles change with the beat (b = beats since the start). */
const floor = (g, W, y, h, b, still) => { const n = 12, k = Math.floor(b), pulse = still ? 0 : 1 - (b % 1); for (let r = 0; r < 3; r++) { const a = y + (h * r * (r + 1)) / 12 * 2, c = y + (h * (r + 1) * (r + 2)) / 12 * 2; for (let i = -1; i <= n; i++) { const q = (v, Y) => W / 2 + (v - n / 2) * (W / n) * (0.72 + ((Y - y) / h) * 0.62); path(g, [[q(i, a), a], [q(i + 1, a), a], [q(i + 1, c), c], [q(i, c), c]], TILE[(((i + r * 2 + (still ? 0 : k)) % 5) + 5) % 5]); if ((i + r + k) % 2 && pulse > 0) path(g, [[q(i, a), a], [q(i + 1, a), a], [q(i + 1, c), c], [q(i, c), c]], `rgba(255,255,255,${pulse * 0.55})`); } } };
const ball = (g, x, y, r, t) => { line(g, [[x, y - r - 60], [x, y - r]], '#c9ced8', 3); dot(g, x, y, r, r, lin(g, x - r, y - r, x + r, y + r, '#ffffff', '#c79cf0')); for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(x, y + i * r * 0.36, Math.sqrt(Math.max(0, 1 - (i * 0.36) ** 2)) * r, r * 0.06, 0, 0, Math.PI); g.strokeStyle = 'rgba(120,70,150,.4)'; g.lineWidth = 1.6; g.stroke(); g.beginPath(); g.ellipse(x, y, Math.abs(Math.sin(t * 0.9 + i * 0.63)) * r, r, 0, 0, TAU); g.stroke(); } };
const beams = (g, x, y, t, W, H) => { g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const a = t * 0.7 + (i / 6) * TAU; path(g, [[x, y], [x + Math.cos(a) * W, y + Math.abs(Math.sin(a)) * H * 1.3], [x + Math.cos(a + 0.13) * W, y + Math.abs(Math.sin(a + 0.13)) * H * 1.3]], ['rgba(255,140,200,.13)', 'rgba(143,227,255,.13)', 'rgba(255,226,140,.13)'][i % 3]); } g.restore(); };
const paper = (g, W, H, t) => { for (let i = 0; i < 26; i++) { const x = ((i * 137) % 100) / 100 * W + Math.sin(t * 2 + i) * 14, y = (((i * 61) % 100) / 100 * H + t * 70 * (0.7 + (i % 5) * 0.12)) % H; g.save(); g.translate(x, y); g.rotate(t * 3 + i); g.fillStyle = TILE[i % 5]; g.fillRect(-4, -2.4, 8, 4.8); g.restore(); } };
/** Somebody who turns about himself like a top. */
const whirl = (g, who, x, y, z, a, o) => { const c = Math.cos(a), w = Math.max(0.16, Math.abs(c)); g.save(); g.translate(x, y); g.scale(w, 1); figure(g, who, 0, 0, z, { ...o, dir: c < 0 ? -1 : 1 }); g.restore(); };
/** The pink slide: a curve from (x0, y0) down to (x1, y1); at(k) = [x, y, angle]. */
const glide = (x0, y0, x1, y1) => (k) => { const x = lerp(x0, x1, k), f = (q) => lerp(y0, y1, ease(q) * 0.86 + q * 0.14); return [x, f(k), Math.atan2(f(Math.min(1, k + 0.02)) - f(Math.max(0, k - 0.02)), (x1 - x0) * 0.04)]; };
const chute = (g, at, w, c = ['#ff6fb0', '#ffb3d6']) => { for (const [d, q] of [[w, c[0]], [w * 0.62, c[1]]]) { g.beginPath(); for (let i = 0; i <= 20; i++) { const [x, y] = at(i / 20); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = q; g.lineWidth = d; g.lineCap = 'round'; g.stroke(); } };

/** A close-up: [which way she looks, arms, mood] */
const CLOSE = { hello: [1, [2.5, 0.2], 'happy'], wink: [1, [2.3, 0.2], 'cool'], smile: [-1, [0.2, 0.2], 'happy'], stop: [1, [2.4, 0.2], 'cool'], end: [1, [2.6, 2.6], 'happy'] };
/** The tune: a bass, claps and eight bars of our own, in half beats; _ = nothing. */
const _ = null, BASS = [0, 0, 5, 5, 3, 3, 4, 4], TUNE = [[4, _, 4, 5, 4, _, 2, _], [4, _, 4, 5, 7, _, 6, _], [5, _, 5, 6, 5, _, 4, 2], [2, 3, 4, _, 1, _, _, _], [4, _, 4, 5, 4, _, 2, _], [7, _, 7, 8, 9, _, 7, _], [5, 6, 7, _, 5, 4, 2, _], [1, 2, 1, _, 0, _, _, _]], MAJ = [0, 2, 4, 5, 7, 9, 11];
const hz = (d) => 523.25 * 2 ** ((MAJ[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7)) / 12);

export const FILM = (n) => {
	const B = n ? 0.45 : 0.52; // seconds of a beat
	const shots = [
		['hello', 0, 8 * B, 'سلام پنج‌شنبه! خودش! و … یک، دو، سه، چهار!', ['tray', 0.5]],
		['spin', 1, 4 * B, 'بچرخ! بدل! بچرخ!'],
		['wink', 0, 4 * B, 'چشمک! خودش!'],
		['jump', 1, 4 * B, 'بپر! بدل! روی ضرب!'],
		['smile', 0, 8 * B, 'لبخند! خودش! نفس بگیر… تندش می‌کنیم!', ['line', 0.4]],
		['fly', 1, 4 * B, 'پرواز! بدل! بال بزن!'],
		['wink', 0, 2 * B, 'خودش!'],
		['jump', 1, 2 * B, 'بدل!'],
		['wink', 0, 2 * B, 'خودش!'],
		['spin', 1, 2 * B, 'بدل!'],
		['stop', 0, 8 * B, '… آهنگ قطع شد. خودش. هیچ‌کس تکان نخورد.', [['board', 0.3], n ? ['suitor', 0.9, 1.9] : ['suitor', 1.2, 2]], { rest: true }],
		['slide', 1, 6 * B, 'آهنگ برگشت! بدل! از سرسره بیا پایین!'],
		['wink', 0, 4 * B, 'خودش! یک قلب برای همسایه‌ها!'],
		['jump', 1, 4 * B, 'همه با هم! بدل! بالاتر!'],
		['end', 0, 7 * B, 'خودش! دست‌ها بالا! … کات! عالی بود!', ['mic', 0.4, 1.8]],
	];
	const play = (i, fx, q) => {
		if (q.rest) { if (i % 8 === 0) fx('tick'); return; }
		const bar = Math.floor(i / 8) % 8, k = i % 8, l = TUNE[bar][k];
		if (k % 2 === 0) fx('beat'); else fx('hat');
		if (k === 2 || k === 6) fx('clap', { vol: 0.22 });
		fx('note', { f: hz(BASS[bar] - 14 + (k % 2 ? 7 : 0)), len: B * 0.42, vol: 1.1 });
		if (l !== _) fx('note', { f: hz(l), len: B * 0.8, vol: 0.9 });
	};
	return {
		boss: 'greta', star: 'margot', shots, GOOD: ['fly', 'slide', 'spin'], OUCH: ['notray', 'noline'], HEY: { suitor: 'click' },
		beat: { sec: B, play },
		how: 'کات‌ها روی ضرب آهنگ‌اند: گوش کن، نقطه‌های روی نوار را بشمار و با ضرب عوض شو.',
		PREP: { tray: 'notray', line: 'noline', board: 'noboard' },
		TAG: { tray: 'سینی پیتزا را بچرخان', line: 'بند رخت را ببند', board: 'میز اتو را بیاور', suitor: 'خواستگار با گل!', mic: 'میکروفون!' },
		DONE: { tray: 'صحنهٔ گردان آماده!', line: 'پرواز آماده!', board: 'سرسره آماده!', suitor: 'فعلاً نه!', mic: 'میکروفون بالا!' },
		HALL: { notray: ['پایش پیچ خورد!', 'این رقص بود یا زمین خوردن؟'], noline: ['پرواز کرد؟ نه، افتاد!', 'آخ! روی دماغش!'], noboard: ['سرسره کو؟ با باسن از پله آمد!', 'تَق تَق تَق! چند تا پله بود؟'], suitor: ['آن آقا با گل کی بود؟!', 'بیچاره! جوابش را ندادند!'] },
		SCOLD: { notray: ['سینی نچرخید! خودش پیچید!'], noline: ['بند رخت کو؟! پرواز بی‌بال؟'], noboard: ['سرسره کو؟! پله که صورتی نیست!'], suitor: ['آقا! امشب شبِ دخترهاست!'], stache: ['سبیل هم می‌تواند صورتی باشد. ولی نه امشب!'] },
		/** What the audience sees; a box W wide and 262 high. */
		film(g, W, H, { id, u, sec, on, t, evs }) {
			const C = CLOSE[id], m = W / 2, b = sec / B, hop = Math.abs(Math.sin(b * Math.PI)), rest = id === 'stop', who = on ? SHY : STAR, sway = Math.sin(b * Math.PI);
			if (C) {
				const [dir, arms, mood] = C;
				keep(g, `dance${n}c${Math.round(W)}`, W, H, (c) => { c.save(); c.translate(-W * 0.4, -H * 0.42); c.scale(1.8, 1.8); house(c, W, H, n); c.restore(); c.fillStyle = 'rgba(255,120,180,.16)'; c.fillRect(0, 0, W, H); });
				if (!rest) beams(g, W * 0.18, 10, t, W, H); ball(g, W * 0.16, 62, 34, rest ? 0 : t);
				if (rest) { g.fillStyle = 'rgba(50,40,90,.34)'; g.fillRect(0, 0, W, H); note(g, W * 0.82, 66, 'خِرررت!', 20); }
				figure(g, on ? DBL : STAR, m + (rest ? 0 : sway * 16), H + 205 - (rest ? 0 : hop * 9), 3.1, { dir, turn: on ? 4 : 12, lean: rest ? 0 : sway * 0.09, arms: on ? [2.7 + Math.sin(t * 12) * 0.25, 0.2] : rest ? arms : [arms[0] + sway * 0.25, arms[1]], mood: on ? 'happy' : mood, t: rest ? 1 : t });
				if (id === 'wink' && !on) { const k = (sec * 1.4) % 1; g.globalAlpha = 1 - k; const X = m + 130 + k * 60, Y = 130 - k * 70, r = 10 + k * 8; dot(g, X - r * 0.5, Y, r * 0.62, r * 0.62, '#ff4a8c'); dot(g, X + r * 0.5, Y, r * 0.62, r * 0.62, '#ff4a8c'); path(g, [[X - r * 1.02, Y + r * 0.3], [X + r * 1.02, Y + r * 0.3], [X, Y + r * 1.5]], '#ff4a8c'); g.globalAlpha = 1; }
				if (!rest) paper(g, W, H, t);
				return;
			}
			const G = 226, z = 0.62;
			keep(g, `dance${n}w${Math.round(W)}`, W, H, (c) => house(c, W, H, n));
			floor(g, W, 206, 58, b, false); beams(g, m, 14, t, W, H); ball(g, m, 34, 20, t);
			const ok = id === 'spin' ? evs.tray.done >= 0 : id === 'fly' ? evs.line.done >= 0 : id === 'slide' ? evs.board.done >= 0 : true;
			FRIENDS.forEach((f, i) => { const d = i - 1.5, x = m + d * W * 0.23 + (d > 0 ? 24 : -24), q = b * Math.PI + (i % 2) * 0.3; figure(g, f, x, G - 12 - Math.abs(Math.sin(q)) * 8, 0.46, { dir: d > 0 ? -1 : 1, legs: [Math.sin(q) * 0.5, -Math.sin(q) * 0.5], arms: [2 + Math.sin(q) * 0.8, 0.6 - Math.sin(q) * 0.8], lean: Math.sin(q) * 0.1, mood: 'happy', t: t + i }); });
			if (id === 'spin') {
				if (ok) { dot(g, m, G + 8, 58, 11, 'rgba(255,255,255,.75)'); whirl(g, who, m, G + 6, 0.78, sec * 13, { arms: [1.7, -1.7], legs: [0.25, -0.1], mood: 'happy', t }); for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(m, G - 24 - i * 28, 46 + i * 5, 9, 0, t * 9 + i, t * 9 + i + 3.4); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.stroke(); } }
				else { figure(g, who, m, G + 12, 0.78, { legs: [1.4, 1.2], arms: [2.2, 0.5], mood: 'dizzy', t, ground: false }); stars(g, m, G - 92, t); note(g, m + 92, 70, 'پیچ خورد!', 17); }
			} else if (id === 'jump') {
				const y = hop * 62; dot(g, m, G + 8, 34 - hop * 10, 6, 'rgba(120,30,90,.3)'); figure(g, who, m, G + 6 - y, 0.78, { legs: [hop * 1.35, -hop * 1.35], arms: [1 + hop * 1.7, -1 - hop * 1.2], mood: 'happy', t, ground: y < 3, turn: 4 });
			} else if (id === 'fly') {
				const k = ease(u), x = lerp(W * 0.12, W * 0.88, k), y = 128 + Math.sin(sec * 4) * 10; // over the heads of all of them
				if (ok) { g.save(); g.translate(x, y); g.rotate(1.3 + Math.sin(sec * 4) * 0.12); figure(g, who, 0, 52, 0.74, { arms: [2.9, 2.4 + Math.sin(sec * 9) * 0.3], legs: [0.18, -0.25], mood: 'happy', t, ground: false }); g.restore(); for (let i = 0; i < 9; i++) { const q = (t * 1.2 + i / 9) % 1; dot(g, x - 40 - q * 120, y + Math.sin(i * 5 + q * 5) * 18, 4 * (1 - q) + 1, 4 * (1 - q) + 1, TILE[i % 5]); } }
				else { const f = clamp(u / 0.4, 0, 1); if (f < 1) figure(g, who, lerp(W * 0.2, m, f), G + 6 - Math.sin(f * Math.PI) * 60, 0.76, { arms: [2.8, 2.4], legs: [0.9, -0.9], lean: 0.3, mood: 'happy', t, ground: false }); else { g.save(); g.translate(m + 30, G + 8); g.rotate(1.5); figure(g, who, 0, 0, 0.76, { arms: [2.9, 2.6], mood: 'dizzy', t, ground: false }); g.restore(); stars(g, m + 104, G - 36, t); note(g, m + 60, 74, 'تالاپ!', 20); } }
			} else {
				const at = glide(W * 0.24, 62, W * 0.74, 218), k = clamp(u * 1.15, 0, 1);
				if (ok) { line(g, [[W * 0.24, 66], [W * 0.24, 216]], '#f0609c', 6); chute(g, at, 30); const [x, y, a] = at(k); g.save(); g.translate(x, y - 6); g.rotate(a * 0.6); figure(g, who, 0, 8, 0.74, { legs: [1.45, 1.3], arms: [2.8, 2.6 + Math.sin(t * 14) * 0.2], lean: -0.2, mood: 'happy', t, ground: false }); g.restore(); }
				else { for (let i = 0; i < 9; i++) rr(g, W * 0.24 + i * W * 0.055, 74 + i * 16.5, W * 0.07, 160 - i * 16.5, 2, i % 2 ? '#e6dfe8' : '#d3cad8'); const s = u * 8, i = Math.floor(s), q = s - i; figure(g, who, W * 0.27 + s * W * 0.055, 84 + i * 16.5 - Math.sin(q * Math.PI) * 16, 0.74, { legs: [1.45, 1.3], arms: [1.8, 1.4], mood: 'dizzy', t, ground: false }); note(g, W * 0.76, 74, 'تَق تَق تَق!', 18); }
			}
			paper(g, W, H, t);
		},
		stray(g, W, H, k, p, t) { if (k === 'mic') mic(g, W * 0.3, lerp(-40, 86, p), 2, W * 0.1, -30); else if (k === 'suitor') figure(g, SUITOR, lerp(W + 110, W * 0.8, p), H + 150, 2.3, { dir: -1, turn: 10, arms: [1.9, 0.3], mood: 'happy', t, prop: flowers }); else if (k === 'cat') cat(g, lerp(W + 70, W * 0.78, p), H - 16, 2.3, t); },
		where(k, e, W, H, low) { const F = H - low, cx = W / 2 + 6, bh = Math.min(F - 44, 240); return k === 'tray' ? [cx + 92, F - 24] : k === 'line' ? [cx + 86, F - bh + 34] : k === 'board' ? [cx + 98, F - 60] : k === 'mic' ? [cx + 8, lerp(0, F - 168, e.p) + 4] : [lerp(W + 30, cx + 52, e.p), F - 40]; },
		/** The set; W × H in its own units, the lowest `low` of them are under the button. */
		set(g, W, H, { id, u, sec, k, on, need, t, low, evs, past, hit }) {
			const L = hall(g, W, H, low, (g, bw, bh) => keep(g, `danceset${n}${Math.round(bh)}`, bw, bh, (c) => { c.save(); c.translate(bw / 2, 0); c.scale(0.72, 1); c.translate(-bw * 0.7, 0); house(c, bw * 1.4, bh, n); c.restore(); })), { F, cx, by, mid } = L;
			const C = CLOSE[id], Z = 0.9, tr = evs.tray, ln = evs.line, bd = evs.board, b = sec / B, hop = Math.abs(Math.sin(b * Math.PI)), sway = Math.sin(b * Math.PI), rest = id === 'stop', flat = (x, y, a, r = 34) => { g.save(); g.translate(x, y); g.scale(1, 0.26); g.rotate(a); dot(g, 0, 0, r, r, '#c9ced8'); dot(g, 0, 0, r * 0.88, r * 0.88, '#f0c070'); for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU; dot(g, Math.cos(q) * r * 0.55, Math.sin(q) * r * 0.55, r * 0.15, r * 0.15, '#d8402c'); line(g, [[0, 0], [Math.cos(q + 0.5) * r * 0.86, Math.sin(q + 0.5) * r * 0.86]], '#c98a3c', 2); } g.restore(); };
			ball(g, cx + 6, by + 22, 15, rest ? 0 : t);
			// the tray of the pizza on its bearing
			if (!past.spin && id !== 'spin') { rr(g, cx + 84, F - 16, 16, 16, 3, '#8a93a4'); flat(cx + 92, F - 18, tr.done >= 0 ? t * 9 : 0.3); }
			// the washing line
			if (!past.fly && id !== 'fly') { const y = by + 34, up = ln.done >= 0; line(g, [[cx + 30, by + 8], [cx + 86, y + (up ? -14 : 12)], [cx + 142, by + 8]], '#e8d9b0', 3); for (const [d, c] of [[-24, '#8fe3ff'], [0, '#ff8cc0'], [24, '#ffe08a']]) if (!up) rr(g, cx + 78 + d, y + 4 - Math.abs(d) * 0.3, 15, 24, 3, c); if (up) { g.beginPath(); g.arc(cx + 86, y, 12, 0, TAU); g.strokeStyle = '#d8302c'; g.lineWidth = 5; g.stroke(); } }
			// the ironing board
			if (past.fly && !past.slide && id !== 'slide') { g.save(); g.translate(cx + 98, F); g.rotate(bd.done >= 0 ? -0.5 : 0); rr(g, -11, -112, 22, 106, 11, '#ff8cc0'); rr(g, -7, -106, 14, 92, 7, '#ffd0e4'); line(g, [[-9, -40], [12, 0]], '#8a93a4', 4); g.restore(); }
			ladder(g, L, { arms: rest ? [2.6, 0.3] : [1.4 + sway * 0.8, 1.4 - sway * 0.8], mood: rest ? 'cool' : 'happy', t: rest ? 1 : t });
			const act = (who, x) => {
				const wrong = (who === DBL) !== !!need;
				if (C) return figure(g, who, x + (rest ? 0 : sway * 5), F - (rest ? 0 : hop * 4), Z, { dir: C[0], turn: 12, lean: rest ? 0 : sway * 0.08, arms: wrong ? [2.7 + Math.sin(t * 12) * 0.25, 0.2] : C[1], mood: wrong ? 'happy' : C[2], t: rest ? 1 : t });
				if (wrong) return figure(g, who, x + Math.sin(t * 40) * 2, F, Z, { arms: [2.7, 2.6], lift: 18, mood: hit ? 'dizzy' : 'shout', t });
				if (id === 'spin') { if (tr.done < 0) { stars(g, x, F - 100, t); return figure(g, who, x, F, Z, { legs: [1.4, 1.2], arms: [2.2, 0.5], mood: 'dizzy', t, ground: false }); } rr(g, x - 8, F - 12, 16, 12, 3, '#8a93a4'); flat(x, F - 13, sec * 13, 38); return whirl(g, who, x, F - 15, Z, sec * 13, { arms: [1.7, -1.7], legs: [0.25, -0.1], mood: 'happy', t }); }
				if (id === 'jump') { rr(g, x - 40, F - 8, 80, 8, 4, '#3a3350'); dot(g, x, F - 8, 36, 5 - hop * 2, '#8fe3ff'); return figure(g, who, x, F - 9 - hop * 34, Z, { legs: [hop * 1.3, -hop * 1.3], arms: [1 + hop * 1.7, -1 - hop * 1.2], mood: 'happy', t, ground: hop < 0.05 }); }
				if (id === 'fly') {
					if (ln.done < 0) { g.save(); g.translate(x - 50, F - 12); g.rotate(1.5); figure(g, who, 0, 0, Z, { arms: [2.9, 2.6], mood: 'dizzy', t, ground: false }); g.restore(); return stars(g, x + 60, F - 50, t); }
					const y = F - 78 + Math.sin(sec * 4) * 7; for (const d of [-26, 26]) line(g, [[x + d * 1.4, 10], [x + d, y - 8]], '#e8d9b0', 2.5); g.save(); g.translate(x - 58, y); g.rotate(1.45 + Math.sin(sec * 4) * 0.08); figure(g, who, 0, 0, Z, { arms: [2.9, 2.4 + Math.sin(sec * 9) * 0.3], legs: [0.18, -0.25], mood: 'happy', t, ground: false }); g.restore(); for (const d of [-26, 26]) rr(g, x + d - 5, y - 14, 10, 13, 3, '#ff6fb0'); return;
				}
				if (bd.done < 0) { for (let i = 0; i < 3; i++) rr(g, x - 44 + i * 22, F - 36 + i * 12, 66 - i * 22, 36 - i * 12, 2, i % 2 ? '#e6dfe8' : '#c9bfd0'); const s = (u * 6) % 1; return figure(g, who, x - 24 + s * 40, F - 34 + s * 26 - Math.sin(s * 9) * 5, Z, { legs: [1.45, 1.3], arms: [1.8, 1.4], mood: 'dizzy', t, ground: false }); }
				const a = 0.5; g.save(); g.translate(x, F - 34); g.rotate(a); rr(g, -62, -8, 124, 15, 8, '#ff8cc0'); rr(g, -56, -6, 112, 7, 4, '#ffd0e4'); g.restore(); line(g, [[x - 40, F - 52], [x - 22, F]], '#8a93a4', 5); line(g, [[x - 10, F - 40], [x - 44, F]], '#8a93a4', 5);
				const s = clamp(((sec * 0.62) % 1) * 1.25, 0, 1); figure(g, who, x - 40 + s * 78, F - 56 + s * 42, Z, { legs: [1.35, 1.2], arms: [2.8, 2.6 + Math.sin(t * 14) * 0.2], lean: -0.2, mood: 'happy', t, ground: false });
			};
			pair(g, L, { k, on, t, STAR, DBL, act });
			camera(g, L, t);
			if (evs.mic.p > 0) mic(g, cx + 8, lerp(0, F - 168, evs.mic.p), 1, cx - 90, -10);
			if (evs.suitor.p > 0) figure(g, SUITOR, lerp(W + 30, cx + 52, evs.suitor.p), F, 0.62, { dir: -1, turn: 10, arms: [1.7, 0.3], mood: 'happy', t, prop: flowers });
		},
	};
};
