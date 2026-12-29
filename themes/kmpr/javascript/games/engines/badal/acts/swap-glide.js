/**
 * «باد مهربان» — the film of the gentle director with the big clouds, played by the rule of swap.js. On the screen: a girl flies on a kite
 * over the meadows, jumps on a castle in the sky, floats down under an umbrella and rides a very large, very soft sheep.
 * The temper of this director: THE WIND HAS TIME. Star and double are carried in and out by it and need a while (F.lag): the finger moves early.
 * Behind the scenes: kite and castle hang on fishing rods, the clouds are cotton wool, the friend is two helpers under a quilt.
 */
import { lerp, clamp, lin, rad, rr, dot, path, line, dice, studs } from '../art.js';
import { p as P, e as E, l as Ln } from '../brick.js';
import { ACTORS } from '../people.js';
import { figure, ease, streaks } from './kit.js';
import { label, keep, note } from './studio.js';
import { frame } from './film-base.js';

const STAR = ACTORS.emma;
const M = [{ sky: ['#4aa8e0', '#9fdcf2', '#eafbf4'], hill: ['#8fd06a', '#6cb854', '#4f9e48'], cloud: '#ffffff', under: '#d3ecf6' }, { sky: ['#e8805c', '#ffc08a', '#fff0c8'], hill: ['#a8b858', '#7f9a4a', '#5c7f44'], cloud: '#fff4e4', under: '#f4c8a8' }];
const cloud = (g, x, y, z, m) => { for (const [a, b, r] of [[-46, 4, 24], [-18, -14, 34], [20, -8, 30], [48, 6, 21], [0, 8, 34]]) dot(g, x + a * z, y + (b + 7) * z, r * z, r * z * 0.8, m.under); for (const [a, b, r] of [[-46, 2, 23], [-18, -16, 33], [20, -10, 29], [48, 4, 20], [0, 2, 32]]) dot(g, x + a * z, y + b * z, r * z, r * z * 0.8, m.cloud); };
const meadow = (c, W, H, m, y0 = 0.66) => { const r = dice(4); c.fillStyle = lin(c, 0, 0, 0, H * 0.8, ...m.sky); c.fillRect(0, 0, W, H); cloud(c, W * 0.16, 66, 1.05, m); cloud(c, W * 0.86, 92, 1.3, m); m.hill.forEach((q, i) => { const y = H * (y0 + i * 0.09); c.beginPath(); c.moveTo(0, H); c.lineTo(0, y + 10); for (let k = 0; k <= 4; k++) c.quadraticCurveTo(W * (k * 0.25 + 0.06), y - 26 + ((k + i) % 2) * 30, W * (k * 0.25 + 0.14), y + 4); c.lineTo(W + 40, H); c.fillStyle = q; c.fill(); }); for (let i = 0; i < 46; i++) dot(c, r() * W, H * (y0 + 0.13) + r() * H * 0.22, 2.4, 2, ['#fff', '#ffe169', '#ff9ab0'][i % 3]); };
/** The castle: an island with a house and a tree, hanging in the air. */
const castle = (g, x, y, z) => { g.save(); g.translate(x, y); g.scale(z, z); path(g, [[-92, 0], [92, 0], [58, 40], [22, 62], [-8, 84], [-44, 52]], lin(g, 0, 0, 0, 84, '#b08a6a', '#7a5a4c')); rr(g, -98, -10, 196, 18, 9, '#7cc05c'); studs(g, -94, 94, -9, '#9ad87a', '#5a9e48', 0.7); rr(g, -56, -66, 62, 58, 3, '#f4ead6'); rr(g, -66, -92, 24, 84, 3, '#fff6e4'); path(g, [[-70, -92], [-54, -122], [-38, -92]], '#d8604a'); path(g, [[-44, -66], [-22, -94], [12, -66]], '#d8604a'); rr(g, -26, -38, 20, 30, 8, '#8a5a3c'); rr(g, -60, -76, 11, 14, 5, '#7ac0dc'); rr(g, 46, -44, 11, 36, 3, '#8a5a3c'); for (const [a, b, r] of [[34, -56, 21], [66, -56, 21], [51, -76, 25]]) dot(g, a, b, r, r, '#5aa84c'); dot(g, 44, -82, 8, 6, 'rgba(255,255,255,.3)'); g.restore(); };
const kite = (g, x, y, z, a) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); path(g, [[-104, 0], [0, -34], [104, 0], [0, 12]], '#f4f0ea'); path(g, [[-104, 0], [0, -34], [0, 12]], '#e8604c'); path(g, [[-66, -9], [-40, -19], [-44, 5], [-64, 3]], '#fff'); path(g, [[66, -9], [40, -19], [44, 5], [64, 3]], '#e8604c'); line(g, [[-30, 4], [0, 40], [30, 4]], '#8a5a3c', 4); g.restore(); };
const brolly = (g, x, y, z, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); line(g, [[0, -46], [0, 6]], '#8a5a3c', 4); g.beginPath(); g.arc(0, -40, 46, Math.PI, 0); for (let i = 0; i < 4; i++) g.arc(34.5 - i * 23, -40, 11.5, 0, Math.PI, true); g.fillStyle = '#e8604c'; g.fill(); path(g, [[0, -86], [-14, -42], [14, -42]], '#ff8a70'); dot(g, 0, -87, 4, 4, '#ffd23f'); g.restore(); };
/** The friend: very large, very soft, says little. */
const friend = (g, x, y, z, t, happy) => { g.save(); g.translate(x, y); g.scale(z, z); for (const d of [-46, -18, 20, 48]) rr(g, d - 9, -30, 18, 30, 6, '#6a5a6e'); const wool = [[-70, -58, 34], [70, -58, 34], [-44, -30, 32], [0, -24, 36], [44, -30, 32], [-80, -96, 32], [80, -96, 32], [-58, -134, 36], [58, -134, 36], [-22, -160, 34], [24, -160, 34]]; for (const [a, b, r] of wool) dot(g, a, b + 6, r, r, '#f0cfd8'); for (const [a, b, r] of wool) dot(g, a, b, r, r * 0.97, '#fff4f2'); dot(g, 0, -92, 82, 72, '#fff4f2'); for (const [a, b] of [[-62, -70], [60, -74], [-36, -40], [34, -38]]) { g.beginPath(); g.arc(a, b, 11, 0.4, 3.4); g.strokeStyle = '#f0cfd8'; g.lineWidth = 4; g.stroke(); } for (const d of [-1, 1]) dot(g, d * 60, -112 + Math.sin(t * 3) * 2, 23, 11, '#d9a894', d * 0.45); dot(g, 0, -100, 47, 44, '#eec0a8'); for (const [a, b, r] of [[-26, -142, 17], [0, -150, 20], [26, -142, 17]]) dot(g, a, b, r, r, '#fff4f2'); for (const d of [-1, 1]) { if (happy) { g.beginPath(); g.arc(d * 20, -104, 8, Math.PI, 0); g.strokeStyle = '#3a2430'; g.lineWidth = 4.5; g.stroke(); } else { dot(g, d * 20, -106, 6.5, 8, '#3a2430'); dot(g, d * 20 + 2, -109, 2.2, 2.6, '#fff'); } dot(g, d * 34, -90, 9, 5.5, 'rgba(255,110,120,.4)'); } dot(g, 0, -90, 8, 5, '#a8685c'); g.beginPath(); g.arc(0, -84, happy ? 13 : 8, 0.2, Math.PI - 0.2); g.strokeStyle = '#a8685c'; g.lineWidth = 3.6; g.stroke(); g.restore(); };
const bowl = () => { P('M-24-16H24Q22 14 0 14T-24-16Z', '#4a90b0'); E(0, -16, 24, 7, '#8fc06a'); E(-6, -17, 7, 3, '#fff6da'); Ln('M-8-28q6-7 0-14M8-28q6-7 0-14', 'rgba(255,255,255,.7)', 3.5); };

export const FILM = (n) => {
	const v = n ? 0.95 : 1, m = M[n];
	const sky = (g, W, H, t, sec) => { keep(g, `glides${n}${Math.round(W)}`, W, H, (c) => meadow(c, W, H, m, 0.78)); for (let i = 0; i < 4; i++) cloud(g, ((i * 190 - sec * (40 + i * 24)) % (W + 260) + W + 260) % (W + 260) - 130, 50 + i * 47, 0.7 + (i % 2) * 0.35, m); };
	const film = frame({
		n, key: 'glide' + n, STAR,
		CLOSE: {
			wind: { back: (c, W, H) => meadow(c, W, H, m), arms: [0.2, 0.2], under: (g, W, H, { t }) => streaks(g, W, t, 60, 'rgba(255,255,255,.8)', 6, 40, 170) },
			cloud: { back: (c, W, H) => { c.fillStyle = lin(c, 0, 0, 0, H, ...m.sky); c.fillRect(0, 0, W, H); cloud(c, W * 0.2, 80, 1.6, m); cloud(c, W * 0.82, 190, 1.9, m); }, turn: -14, arms: [0.3, 0.2], mood: 'happy', under: (g, W, H, { t, sec }) => cloud(g, W * 0.8 - sec * 8, 74, 1.1, m) },
			soup: { back: (c, W, H) => { c.fillStyle = lin(c, 0, 0, 0, H, '#b98452', '#7a4e34'); c.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 34) c.fillStyle = 'rgba(50,20,10,.14)', c.fillRect(x, 0, 3, H); rr(c, W * 0.1, 44, 104, 100, 8, '#5a3420'); rr(c, W * 0.1 + 8, 52, 88, 84, 5, lin(c, 0, 52, 0, 136, m.sky[0], m.sky[2])); rr(c, W * 0.74, 66, 96, 8, 2, '#5a3420'); for (let i = 0; i < 3; i++) rr(c, W * 0.74 + 8 + i * 30, 42, 22, 24, 5, ['#e8604c', '#ffd23f', '#6fa8b8'][i]); }, arms: [1.15, 0.9], mood: 'happy', prop: bowl },
			friend: { back: (c, W, H) => meadow(c, W, H, m, 0.6), turn: 16, arms: [2.4, 0.2], mood: 'happy', under: (g, W, H, { t }) => friend(g, W * 0.87, H + 30, 1.15, t, false) },
			end: { back: (c, W, H) => { meadow(c, W, H, m); castle(c, W * 0.2, 96, 0.62); }, arms: [0.2, 0.2], mood: 'happy' },
		},
		GREAT: {
			fly(g, W, H, { who, m: c, sec, t, evs }) { const ok = evs.kite.done >= 0, a = Math.sin(sec * 1.7) * 0.16, y = 104 + Math.sin(sec * 2.1) * 18; sky(g, W, H, t, sec * 1.6); g.save(); g.translate(c, y); g.rotate(a); if (ok) kite(g, 0, 0, 1.35, 0); figure(g, who, 0, 128, 0.86, { arms: ok ? [2.9, 2.9] : [1.9 + Math.sin(t * 16) * 0.4, -1.9 - Math.sin(t * 16) * 0.4], legs: [0.5 + Math.sin(sec * 4) * 0.25, 0.2], lean: -0.1, mood: ok ? 'happy' : 'shout', t, ground: false }); g.restore(); if (!ok) note(g, c + 116, 50, 'با دست پرواز می‌کند؟', 16); },
			castle(g, W, H, { who, m: c, sec, u, t, evs }) { const ok = evs.balloon.done >= 0, b = Math.sin(sec * 2) * 5, k = ease((u - 0.12) / 0.5); sky(g, W, H, t, sec); if (ok) castle(g, c + 74, 170 + b, 1.12); const x = lerp(c - 150, c + 26, k), y = lerp(150, 160, k) - Math.sin(k * Math.PI) * 38; if (k < 1 || ok) figure(g, who, x, y + (k >= 1 ? b : 0), 0.82, { arms: k < 1 ? [2.6, -2.4] : [2.8, 0.3], legs: k < 1 ? [0.8, -0.7] : [0, 0], mood: k < 1 ? 'shout' : 'happy', t, ground: k >= 1 }); else figure(g, who, x, y + (u - 0.62) * 420, 0.82, { arms: [2.8, 2.8], legs: [0.5, -0.5], mood: 'shout', t, ground: false }); if (!ok) note(g, c + 90, 56, 'قلعه جابه‌جا شده؟', 16); },
			drop(g, W, H, { who, m: c, sec, u, t, evs }) { const ok = evs.brolly.done >= 0, a = Math.sin(sec * 2) * 0.2; sky(g, W, H, t, sec * 0.7); for (let i = 0; i < 9; i++) { const q = ((i * 61 + sec * -46) % 262 + 262) % 262, x = ((i * 113) % 100) / 100 * W + Math.sin(sec * 2 + i) * 12; line(g, [[x, q], [x, q + 11]], 'rgba(255,255,255,.8)', 1.6); for (let j = -2; j <= 2; j++) line(g, [[x, q], [x + j * 4, q - 7 + Math.abs(j)]], '#fff', 1.5); } g.save(); g.translate(c + Math.sin(sec * 2) * 34, lerp(20, 60, u) + (ok ? 0 : u * 50)); g.rotate(a); if (ok) brolly(g, 10, 84, 1.25); figure(g, who, 0, 146, 0.88, { arms: ok ? [2.9, 0.4] : [2.6 + Math.sin(t * 17) * 0.4, -2.4], legs: [0.3 + Math.sin(sec * 3) * 0.2, -0.2], mood: ok ? 'happy' : 'shout', t, ground: false }); g.restore(); if (!ok) note(g, c + 120, 52, 'چترش را جا گذاشت!', 16); },
			ride(g, W, H, { who, m: c, sec, t }) { keep(g, `glider${n}${Math.round(W)}`, W, H, (q) => meadow(q, W, H, m, 0.7)); const b = Math.abs(Math.sin(sec * 3.4)); friend(g, c, 264 - b * 22, 0.74, t, true); figure(g, who, c + 4, 134 - b * 30, 0.7, { arms: [2.7 + Math.sin(t * 11) * 0.2, 2.6], legs: [1.2, 1.1], mood: 'happy', t, ground: false }); for (let i = 0; i < 6; i++) dot(g, c - 100 + i * 40, 250 - (1 - b) * 9, 13 * (1 - b), 6, 'rgba(255,255,255,.7)'); },
		},
		wall(g, w, h) { keep(g, `glidew${n}${Math.round(h)}`, w, h, (c) => meadow(c, w, h, m)); },
		props(g, L, { id, evs, past, t, sec }) {
			const rod = (x, y) => { line(g, [[L.cx + 160, L.F - 100], [x + 4, y - 40]], '#8a5a3c', 4); line(g, [[x + 4, y - 40], [x, y]], '#fff', 1.6); }, b = Math.sin(t * 2) * 5;
			if (!past.fly && id !== 'fly') { const y = L.F - (evs.kite.done >= 0 ? 128 : 70) + b; rod(L.cx + 86, y - 14); kite(g, L.cx + 86, y, 0.42, evs.kite.done >= 0 ? 0 : 0.3); }
			if (past.fly && !past.castle && id !== 'castle') { const up = evs.balloon.done >= 0, y = L.F - (up ? 60 : 34) + (up ? b : 0); for (let i = 0; i < 3; i++) { const x = L.cx + 70 + i * 18; line(g, [[L.cx + 88, y - 36], [x, y - (up ? 92 : 58)]], '#fff', 1.4); dot(g, x, y - (up ? 102 : 66), up ? 12 : 7, up ? 15 : 8, ['#e8604c', '#ffd23f', '#6fa8b8'][i]); } castle(g, L.cx + 88, y, 0.36); label(g, L.cx + 88, y + 18, 'جعبهٔ کیک', 0, 8); }
			if (past.castle && !past.drop && id !== 'drop') { if (evs.brolly.done >= 0) brolly(g, L.cx + 88, L.F - 40, 0.7); else { line(g, [[L.cx + 76, L.F - 8], [L.cx + 100, L.F - 78]], '#e8604c', 11); line(g, [[L.cx + 100, L.F - 78], [L.cx + 103, L.F - 88]], '#ffd23f', 4); } }
			for (let i = 0; i < 3; i++) { const x = L.bx + 26 + i * 96, y = L.by + 34 + Math.sin(t * 1.3 + i) * 4; line(g, [[x, 12], [x, y]], '#fff', 1.4); cloud(g, x, y, 0.32, M[0]); }
		},
		RING: { kite: (L) => [L.cx + 88, L.F - 72], balloon: (L) => [L.cx + 88, L.F - 74], brolly: (L) => [L.cx + 88, L.F - 46] },
		TRICK: {
			fly(g, who, x, L, { sec, t, evs }) { const ok = evs.kite.done >= 0, a = Math.sin(sec * 1.7) * 0.12, y = Math.sin(sec * 2.1) * 7; g.save(); g.translate(x, L.F - 134 + y); g.rotate(a); if (ok) { line(g, [[-24, -10], [-24, -90]], '#fff', 1.6); line(g, [[24, -10], [24, -90]], '#fff', 1.6); kite(g, 0, 0, 0.62, 0); } figure(g, who, 0, 120, 0.86, { arms: ok ? [2.9, 2.9] : [1.9 + Math.sin(t * 16) * 0.4, -1.9 - Math.sin(t * 16) * 0.4], legs: [0.5 + Math.sin(sec * 4) * 0.25, 0.2], mood: ok ? 'happy' : 'shout', t, ground: false }); g.restore(); fan(g, L.cx - 84, L.F, t); },
			castle(g, who, x, L, { sec, u, t, evs }) { const ok = evs.balloon.done >= 0, k = ease((u - 0.12) / 0.5); if (ok) { castle(g, x + 30, L.F - 32, 0.5); label(g, x + 30, L.F - 14, 'جعبهٔ کیک', 0, 8); } figure(g, who, lerp(x - 40, x + 10, k), (ok ? L.F - lerp(0, 36, k) : L.F) - Math.sin(k * Math.PI) * 44, 0.84, { arms: k < 1 ? [2.6, -2.4] : ok ? [2.8, 0.3] : [0.6, 0.6], legs: k < 1 && k > 0 ? [0.8, -0.7] : k >= 1 && !ok ? [1.4, 1.2] : [0, 0], mood: k < 1 ? 'shout' : ok ? 'happy' : 'dizzy', t, ground: k <= 0 || k >= 1 }); },
			drop(g, who, x, L, { sec, t, evs }) { const ok = evs.brolly.done >= 0, a = Math.sin(sec * 2) * 0.14; g.save(); g.translate(x, 10); g.rotate(a * 0.5); line(g, [[0, 0], [0, L.F - 130]], '#e8d9b0', 3); g.translate(0, L.F - 16); if (ok) brolly(g, 8, -56, 0.9); figure(g, who, 0, 0, 0.86, { arms: ok ? [2.9, 0.4] : [2.6 + Math.sin(t * 17) * 0.4, -2.4], legs: [0.3 + Math.sin(sec * 3) * 0.2, -0.2], mood: ok ? 'happy' : 'shout', t, ground: false }); g.restore(); fan(g, L.cx - 84, L.F, t); },
			ride(g, who, x, L, { sec, t }) { const b = Math.abs(Math.sin(sec * 3.4)); for (const d of [-26, 24]) { rr(g, x + d - 8, L.F - 24 - b * 5, 16, 20, 3, '#3b3f5c'); rr(g, x + d - 9, L.F - 7 - (d > 0 ? b * 5 : 0), 20, 7, 3, '#1c1a26'); } friend(g, x, L.F - 14 - b * 6, 0.44, t, true); label(g, x, L.F - 30 - b * 6, 'لحافِ خاله', 0, 9); figure(g, who, x + 2, L.F - 82 - b * 12, 0.7, { arms: [2.7 + Math.sin(t * 11) * 0.2, 2.6], legs: [1.2, 1.1], mood: 'happy', t, ground: false }); },
		},
	});
	const shots = [
		['wind', 0, 3.9 * v, 'صبر کن… باد هنوز بیدار نشده.', ['kite', 0.4, 0]],
		['fly', 1, 3.4 * v, 'باد آمد. بدل. آرام، مورچه‌ها خواب‌اند.'],
		['cloud', 0, 3.8 * v, 'خودش. ابر را نگاه کن. ابر هم تو را نگاه می‌کند.', n ? [['balloon', 0.4, 0], ['cat', 0.9, 2]] : ['balloon', 0.4, 0]],
		['castle', 1, 3.4 * v, 'قلعه. بدل. در نزن، فقط بپر.'],
		['soup', 0, 3.8 * v, 'خودش. آش بخور. آش از داستان مهم‌تر است.', ['brolly', 0.4, 0]],
		['drop', 1, 3.3 * v, 'چتر. بدل. مثل قاصدک بیا پایین.'],
		['friend', 0, 3.4 * v, 'گوسفندِ ابری. خودش. دست تکان بده.', ['cat', 0.4, 1.9]],
		['ride', 1, 3 * v, 'سوارش شو. بدل. گاز نمی‌گیرد. فکر کنم.'],
		['end', 0, 3.3 * v, 'باد خوابید. خودش. … کات. یواش، بیدار نشود.', ['mic', 0.4, 1.8]],
	];
	return { ...film, boss: 'miya', star: 'emma', shots, lag: n ? 0.7 : 0.8, ease: 0.24, GOOD: ['fly', 'castle', 'ride'], OUCH: [], HEY: { cat: 'mew' },
		how: 'باد آن‌ها را آرام می‌آورد: کمی زودتر، روی خط سبز، انگشت بگذار و بردار.',
		PREP: { kite: 'nokite', balloon: 'nocastle', brolly: 'nobrolly' },
		TAG: { kite: 'بادبادک را بفرست', balloon: 'بادکنک‌ها را باد کن', brolly: 'چتر را باز کن', cat: 'گربه!', mic: 'میکروفون!' },
		DONE: { kite: 'بادبادک رفت بالا!', balloon: 'قلعه بلند شد!', brolly: 'چتر باز شد!', cat: 'پیشته!', mic: 'میکروفون بالا!' },
		HALL: { stache: ['دخترک سبیل درآورد!', 'یک لحظه پیش سبیل نداشت!'], nokite: ['با دست بال می‌زد!', 'پرنده بود؟ نه، بدل بود!'], nocastle: ['قلعه کو؟ اجاره نداده بودند؟', 'پرید روی هیچی!'], nobrolly: ['چترش را توی اتوبوس جا گذاشته!', 'قاصدک این‌قدر سنگین نیست!'] },
		SCOLD: { stache: ['سبیل؟ باد این را هم آورد؟'], star: ['ستاره آن بالا؟ باد گریه‌اش گرفت.'], nokite: ['بی‌بادبادک؟ باد دلش شکست.'], nocastle: ['قلعه نیامد. قلعه خجالتی است.'], nobrolly: ['چتر… عیبی ندارد. من عیبش را می‌بینم.'] } };
};
function fan(g, x, y, t) { line(g, [[x, y], [x, y - 40]], '#8a8f9e', 5); rr(g, x - 16, y - 5, 32, 6, 3, '#6a6f7e'); dot(g, x, y - 58, 24, 24, 'rgba(255,255,255,.2)'); for (let i = 0; i < 3; i++) { const a = t * 20 + i * 2.1; dot(g, x + Math.cos(a) * 11, y - 58 + Math.sin(a) * 11, 12, 6, '#8fe3ff', a); } g.beginPath(); g.arc(x, y - 58, 24, 0, 7); g.strokeStyle = '#6a6f7e'; g.lineWidth = 3; g.stroke(); dot(g, x, y - 58, 5, 5, '#6a6f7e'); }
