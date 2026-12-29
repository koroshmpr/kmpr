/**
 * «تیرک‌های رقصان» — the film of the director who never stands still, played by the rule of swap.js. On the screen: a chase through the
 * desert, men on swinging poles, a storm of sand, a guitar that spits fire.
 * The temper of this director: NOTHING STANDS STILL. His tricks hang on ropes and roll on wheels: the rings run about, the finger has to meet them.
 * Behind the scenes: the trucks are cartons on shopping trolleys, the pole is a mop, the storm a sack of flour and a leaf blower.
 */
import { lerp, clamp, lin, rad, rr, dot, path, line, dice } from '../art.js';
import { ACTORS } from '../people.js';
import { figure, ease, streaks } from './kit.js';
import { label, keep, note, text, crew } from './studio.js';
import { frame } from './film-base.js';

const STAR = ACTORS.vin, BAND = { ...crew('#d8302c', ['#d8302c', '#8f1a22']), mouth: ['grin', 186, '#7c2f2c', 24] };
const C = [{ sky: ['#ff8a3c', '#ffc06a', '#ffe3a8'], far: '#d9743c', near: '#b8552c', ground: ['#f0a050', '#b8602c'] }, { sky: ['#3a2a5c', '#8a4a6a', '#e8885a'], far: '#6a3a5c', near: '#4a2848', ground: ['#a8604c', '#5c2f3a'] }];
const wheel = (g, x, y, r, a) => { dot(g, x, y, r, r, '#221a20'); dot(g, x, y, r * 0.55, r * 0.55, '#8a7a70'); for (let i = 0; i < 3; i++) { const q = a + (i * Math.PI) / 3; line(g, [[x - Math.cos(q) * r * 0.5, y - Math.sin(q) * r * 0.5], [x + Math.cos(q) * r * 0.5, y + Math.sin(q) * r * 0.5]], '#4a3e3c', 3); } };
/** A truck of the chase, nose to the right, its wheels at y. */
const truck = (g, x, y, z, a, c = ['#a8482c', '#6a2a20']) => { g.save(); g.translate(x, y); g.scale(z, z); rr(g, -96, -62, 128, 40, 5, lin(g, 0, -62, 0, -22, '#6a5a54', '#3c302e')); rr(g, 24, -84, 52, 62, 7, lin(g, 0, -84, 0, -22, ...c)); rr(g, 72, -58, 34, 36, 6, lin(g, 0, -58, 0, -22, ...c)); rr(g, 36, -76, 32, 24, 4, '#ffe0a0'); for (const q of [-78, -52, -26, 0]) path(g, [[q - 9, -62], [q, -78], [q + 9, -62]], '#8a7a70'); line(g, [[30, -84], [30, -112]], '#4a3e3c', 7); line(g, [[42, -84], [42, -106]], '#4a3e3c', 7); rr(g, 104, -40, 12, 20, 3, '#c9ced8'); dot(g, 104, -48, 5, 6, '#fff3a8'); for (const q of [-70, -36, 62]) wheel(g, q, -14, 19, a); g.restore(); };
const guitar = (g, x, y, z, a, t, fire) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); if (fire) for (let i = 0; i < 6; i++) { const q = (t * 2.2 + i / 6) % 1; dot(g, 62 + q * 74, Math.sin(t * 20 + i * 2) * 8 * q, 13 - q * 9 + (i % 2) * 3, 10 - q * 6, ['#ffe169', '#ff9a2e', '#ff5a2e'][Math.floor(q * 3)]); } rr(g, 4, -5, 58, 10, 3, '#3a2a28'); dot(g, -14, 0, 24, 19, '#d8302c'); dot(g, 6, 0, 15, 14, '#d8302c'); dot(g, -8, 0, 7, 7, '#2a1a20'); for (const d of [-2, 2]) line(g, [[-20, d], [58, d]], '#f4e8d8', 1.2); g.restore(); };
const desert = (c, W, H, n) => { const m = C[n], r = dice(6); c.fillStyle = lin(c, 0, 0, 0, 180, ...m.sky); c.fillRect(0, 0, W, H); dot(c, W * 0.7, 74, 150, 150, rad(c, W * 0.7, 74, 150, 'rgba(255,250,215,.95)', 'rgba(255,226,150,.35)', 'rgba(255,214,140,0)')); dot(c, W * 0.7, 74, 24, 24, '#fffbe4'); for (const [y, h, q] of [[172, 62, m.far], [186, 34, m.near]]) { const p = [[0, 262], [0, y]]; for (let x = 0; x < W + 60; x += 34) p.push([x, y - r() * h], [x + 22, y - r() * h]); p.push([W + 60, 262]); path(c, p, q); } c.fillStyle = lin(c, 0, 184, 0, 262, ...m.ground); c.fillRect(0, 184, W, 80); };
const rush = (g, W, sec, c = 'rgba(90,40,20,.3)') => { for (let i = 0; i < 12; i++) { const y = 194 + ((i * 29) % 66), v = 500 + y * 4, x = ((i * 173 - sec * v) % (W + 220) + W + 220) % (W + 220) - 110; line(g, [[x, y], [x + 50 + (y - 190), y]], c, 2 + (y - 190) / 16); } };
const puff = (g, x, y, sec, k = 6, w = 120) => { for (let i = 0; i < k; i++) { const q = (sec * 1.6 + i / k) % 1; dot(g, x - q * w, y - q * 26, 7 + q * 17, 6 + q * 12, `rgba(255,226,176,${0.75 * (1 - q)})`); } };
const cab = (c, W, H, n) => { desert(c, W, H, n); c.fillStyle = '#4a2a28'; c.fillRect(0, 0, W, 34); c.fillRect(0, 196, W, 70); for (const x of [0, W / 2 - 158, W / 2 + 132, W - 26]) rr(c, x, 0, 26, H, 0, '#4a2a28'); rr(c, 0, 190, W, 10, 0, '#7a4434'); };

export const FILM = (n) => {
	const v = n ? 0.92 : 1, w = n ? 3.3 : 2.5;
	/** Where the tricks are just now: they swing and roll. */
	const at = { pole: (L, a) => [L.cx + 34 + Math.sin(a * w) * 84, L.F - 74 - Math.abs(Math.sin(a * w)) * 26], sack: (L, a) => [L.cx + 26 + Math.sin(a * w * 0.9 + 1) * 92, L.F - 118 + Math.cos(a * w * 1.8) * 18], guitar: (L, a) => [L.cx + 30 + Math.cos(a * w * 0.8) * 96, L.F - 42] };
	const film = frame({
		n, key: 'poles' + n, STAR,
		CLOSE: {
			drive: { back: (c, W, H) => cab(c, W, H, n), arms: ({ t }) => [1.25 + Math.sin(t * 5) * 0.12, 0.2], lean: ({ t }) => Math.sin(t * 9) * 0.02, under: (g, W, H, q) => rush(g, W, q.sec, 'rgba(255,220,160,.35)'), over: (g, W, H, { t }) => { g.save(); g.translate(W / 2 + 92, 236); g.rotate(Math.sin(t * 5) * 0.2); g.beginPath(); g.arc(0, 0, 46, 0, 7); g.strokeStyle = '#221a20'; g.lineWidth = 12; g.stroke(); line(g, [[-40, 0], [40, 0]], '#221a20', 9); g.restore(); } },
			dust: { back: (c, W, H) => { desert(c, W, H, n); c.fillStyle = 'rgba(230,150,80,.45)'; c.fillRect(0, 0, W, H); }, arms: [0.2, 0.2], over: (g, W, H, { t }) => streaks(g, W, t, 700, 'rgba(255,230,180,.6)', 16, 20, 240) },
			grin: { back: (c, W, H) => cab(c, W, H, n), arms: [2.5, 0.2], mood: 'happy', lean: ({ t }) => Math.sin(t * 10) * 0.03, under: (g, W, H, q) => rush(g, W, q.sec, 'rgba(255,220,160,.35)') },
			look: { back: (c, W, H) => desert(c, W, H, n), turn: 18, arms: [0.2, 0.2], under: (g, W, H, q) => { truck(g, W - 60, 214, 0.9, q.sec * 14, ['#4a3e4c', '#2a2230']); rush(g, W, q.sec); } },
			end: { back: (c, W, H) => desert(c, W, H, n), arms: [1.2, 0.2], mood: 'happy', under: (g, W, H, { t }) => puff(g, W * 0.9, 210, t * 0.3, 7, W) },
		},
		GREAT: {
			swing(g, W, H, { who, m, sec, t, evs }) {
				const ok = evs.pole.done >= 0, a = Math.sin(sec * 2.3) * 0.62; keep(g, `polesd${n}${Math.round(W)}`, W, H, (c) => desert(c, W, H, n)); rush(g, W, sec); truck(g, m - 150, 246 + Math.sin(sec * 17) * 2, 1, sec * 16); truck(g, m + 150, 248 + Math.sin(sec * 15 + 1) * 2, 1, sec * 16, ['#4a7a8a', '#264a58']); puff(g, m - 230, 238, sec);
				if (ok) { g.save(); g.translate(m, 236); g.rotate(a); line(g, [[0, 0], [0, -176]], '#3a2e30', 9); line(g, [[-2, -10], [-2, -170]], 'rgba(255,255,255,.25)', 2.5); figure(g, who, 22, -84, 0.82, { arms: [2.2, 2.6], legs: [0.9 + Math.sin(sec * 5) * 0.3, 0.5], lean: 0.2, mood: 'shout', t, ground: false }); g.restore(); } else { figure(g, who, m, 180 + Math.sin(sec * 6) * 9, 0.82, { arms: [2.8, 2.7], legs: [0.6, -0.6], mood: 'shout', t, ground: false }); note(g, m, 46, 'به چی آویزان است؟', 16); }
			},
			storm(g, W, H, { who, m, sec, t, evs }) {
				const ok = evs.sack.done >= 0; keep(g, `polesd${n}${Math.round(W)}`, W, H, (c) => desert(c, W, H, n)); if (ok) { g.fillStyle = 'rgba(190,96,48,.62)'; g.fillRect(0, 0, W, H); for (let j = 0; j < 3; j++) { const X = ((j * 210 + sec * 90) % (W + 200)) - 100; for (let i = 0; i < 9; i++) { const y = 236 - i * 25; g.beginPath(); g.ellipse(X + Math.sin(sec * 6 + i * 0.7) * 12, y, 15 + i * 8, 7 + i, 0, 0, 7); g.strokeStyle = `rgba(255,214,150,${0.75 - i * 0.05})`; g.lineWidth = 7; g.stroke(); } } }
				rush(g, W, sec); truck(g, m + 14, 248 + Math.sin(sec * 17) * 3, 1.15, sec * 16); figure(g, who, m - 38, 178 + Math.sin(sec * 17) * 3, 0.9, { lean: ok ? -0.5 : 0, legs: ok ? [0.7, -0.2] : [0, 0], arms: ok ? [2.3 + Math.sin(t * 17) * 0.25, 2.6] : [0.7, 0.7], mood: ok ? 'shout' : 'cool', t }); if (ok) streaks(g, W, t, 1300, 'rgba(255,236,190,.7)', 22, 16, 250); else note(g, m, 48, 'طوفان؟ کدام طوفان؟', 16);
			},
			roof(g, W, H, { who, m, sec, t }) {
				const a = Math.sin(sec * 3) * 0.13; keep(g, `polesd${n}${Math.round(W)}`, W, H, (c) => desert(c, W, H, n)); rush(g, W, sec); g.save(); g.translate(m, 250); g.rotate(a); truck(g, 0, 0, 1.35, sec * 18); g.save(); g.translate(56, -120); g.rotate(-1.25 + a); figure(g, who, 0, 52, 0.9, { arms: [2.9, 2.7], legs: [0.3 + Math.sin(sec * 9) * 0.3, -0.2], mood: 'shout', t, ground: false }); g.restore(); g.restore(); puff(g, m - 130, 240, sec, 8, 170);
			},
			fire(g, W, H, { who, m, sec, t, evs }) {
				const ok = evs.guitar.done >= 0, b = Math.abs(Math.sin(sec * 9)) * 10; keep(g, `polesd${n}${Math.round(W)}`, W, H, (c) => { desert(c, W, H, n); c.fillStyle = 'rgba(40,14,40,.45)'; c.fillRect(0, 0, W, H); }); rush(g, W, sec); truck(g, m, 250, 1.4, sec * 16, ['#4a3e4c', '#2a2230']); for (let i = 0; i < 6; i++) { const q = 13 + (i % 2) * 6 + Math.sin(sec * 18 + i) * (ok ? 3 : 0); dot(g, m - 118 + i * 24, 180 - (i % 2) * 30, q, q, '#1c161c'); dot(g, m - 118 + i * 24, 180 - (i % 2) * 30, q * 0.5, q * 0.5, '#6a5a60'); }
				figure(g, who, m + 18, 146 - b, 0.95, { arms: [1 + Math.sin(sec * 22) * 0.3, 0.9], legs: [0.35, -0.35], lean: -0.14, mood: 'shout', t }); if (ok) guitar(g, m + 32, 108 - b, 1.1, -0.28, t, true); else note(g, m - 112, 52, 'دارد هوا می‌نوازد!', 15);
			},
		},
		wall(g, bw, bh) { keep(g, `polesw${n}${Math.round(bh)}`, bw, bh, (c) => { c.scale(bh / 262, bh / 262); desert(c, (bw * 262) / bh, 262, n); }); },
		props(g, L, { id, evs, past, sec }) {
			const a = sec; if (evs.pole.wait || evs.sack.wait) { const k = evs.pole.wait ? 'pole' : 'sack', [x, y] = at[k](L, evs[k].age); line(g, [[L.cx + 30, 10], [x, y - 20]], '#e8d9b0', 3); if (k === 'pole') { g.save(); g.translate(x, y); g.rotate((L.cx + 34 - x) * 0.006); line(g, [[0, -26], [0, 34]], '#c98a54', 6); for (let i = -3; i <= 3; i++) line(g, [[0, 32], [i * 6, 50]], '#f4f0ea', 5); g.restore(); } else { rr(g, x - 20, y - 20, 40, 46, 12, '#f4ead6'); label(g, x, y + 4, 'آرد', 0, 11); } }
			if (evs.guitar.wait) { const [x, y] = at.guitar(L, evs.guitar.age); rr(g, x - 26, L.F - 10, 52, 6, 3, '#5a4a8a'); for (const d of [-17, 17]) dot(g, x + d, L.F - 3, 4, 4, '#15111f'); figure(g, BAND, x, L.F - 10, 0.5, { arms: [1, 0.8], mood: 'happy', t: a }); guitar(g, x + 8, y + 4, 0.55, -0.3, a, false); }
			if (past.fire || id === 'fire') label(g, L.cx + 92, L.F - 8, 'روبانِ نارنجی', 0, 8);
		},
		RING: { pole: (L, e) => at.pole(L, e.age), sack: (L, e) => at.sack(L, e.age), guitar: (L, e) => at.guitar(L, e.age) },
		TRICK: {
			swing(g, who, x, L, { sec, t, evs }) { const ok = evs.pole.done >= 0, a = Math.sin(sec * 2.3) * 0.4; if (!ok) return figure(g, who, x, L.F, 0.9, { arms: [2.8, 2.7], lean: Math.sin(t * 9) * 0.05, mood: 'shout', t }); for (const d of [-36, 36]) trolley(g, x + d * 1.5, L.F, 0.7, d > 0 ? '#4a7a8a' : '#a8482c'); g.save(); g.translate(x, L.F - 16); g.rotate(a); line(g, [[0, 0], [0, -134]], '#c98a54', 6); for (let i = -3; i <= 3; i++) line(g, [[0, -132], [i * 6, -148]], '#f4f0ea', 5); figure(g, who, 16, -34, 0.72, { arms: [2.2, 2.6], legs: [0.9 + Math.sin(sec * 5) * 0.3, 0.5], lean: 0.2, mood: 'shout', t, ground: false }); g.restore(); return label(g, x + 4, L.F - 6, 'تِی', 0, 9); },
			storm(g, who, x, L, { sec, t, evs }) { const ok = evs.sack.done >= 0; trolley(g, x, L.F, 0.9, '#a8482c'); if (ok) { g.fillStyle = 'rgba(255,240,214,.4)'; for (let i = 0; i < 16; i++) { const q = (sec * 1.3 + i / 16) % 1; dot(g, lerp(L.cx + 130, x - 90, q), L.F - 60 - ((i * 31) % 90) + Math.sin(q * 9 + i) * 8, 6 + (i % 3) * 3, 5 + (i % 3) * 2, `rgba(255,244,224,${0.8 * (1 - q)})`); } rr(g, L.cx + 108, L.F - 82, 42, 20, 8, '#e0482e'); path(g, [[L.cx + 110, L.F - 80], [L.cx + 74, L.F - 88], [L.cx + 74, L.F - 58], [L.cx + 110, L.F - 64]], '#2a2438'); label(g, L.cx + 128, L.F - 52, 'سشوار', 0, 8); } figure(g, who, x, L.F - 38, 0.82, { lean: ok ? -0.45 : 0, legs: ok ? [0.6, -0.2] : [0, 0], arms: ok ? [2.3 + Math.sin(t * 17) * 0.25, 2.6] : [0.7, 0.7], mood: ok ? 'shout' : 'cool', t }); },
			roof(g, who, x, L, { sec, t }) { const a = Math.sin(sec * 3) * 0.1; g.save(); g.translate(x, L.F); g.rotate(a); trolley(g, 0, 0, 1.15, '#a8482c'); g.translate(6, -74); g.rotate(-1.35); figure(g, who, 0, 50, 0.82, { arms: [2.9, 2.7], legs: [0.3 + Math.sin(sec * 9) * 0.3, -0.2], mood: 'shout', t, ground: false }); g.restore(); figure(g, BAND, x - 74, L.F, 0.6, { arms: [1.5 + Math.sin(sec * 3) * 0.2, 1.4], mood: 'happy', t }); },
			fire(g, who, x, L, { sec, t, evs }) { const ok = evs.guitar.done >= 0, b = Math.abs(Math.sin(sec * 9)) * 7; figure(g, who, x, L.F - b, 0.9, { arms: [1 + Math.sin(sec * 22) * 0.3, 0.9], legs: [0.35, -0.35], lean: -0.14, mood: 'shout', t }); if (!ok) return; guitar(g, x + 14, L.F - 40 - b, 0.95, -0.28, t, false); for (let i = 0; i < 5; i++) line(g, [[x + 66, L.F - 58 - b], [x + 88, L.F - 70 + i * 6 + Math.sin(t * 20 + i) * 5], [x + 110, L.F - 78 + i * 9 + Math.cos(t * 18 + i) * 7]], ['#ff9a2e', '#ffe169', '#ff5a2e'][i % 3], 4); },
		},
	});
	const shots = [
		['drive', 0, 3.4 * v, 'گاز! گاز! خودش! هیچ‌چیز نایستد!', ['pole', 0.4, 0]],
		['swing', 1, 3.1 * v, 'تیرک! بدل! از این ماشین به آن ماشین!'],
		['dust', 0, 3.3 * v, 'خاک! خودش! پلک نزن، پلک یعنی ترمز!', n ? [['sack', 0.4, 0], ['cat', 1.2, 1.9]] : ['sack', 0.4, 0]],
		['storm', 1, 3.1 * v, 'طوفان! بدل! چه روزِ قشنگی!'],
		['grin', 0, 2.8 * v, 'خودش! بخند! دندان! شن! دندان!', ['mic', 0.3, 1.9]],
		['roof', 1, 2.7 * v, 'روی سقف! بدل! پیچیدیم!'],
		['look', 0, 3.3 * v, 'خودش! نگاه کن کی دارد گیتار می‌زند!', ['guitar', 0.4, 0]],
		['fire', 1, 3 * v, 'گیتار آتشین! بدل! بلندتر!'],
		['end', 0, 3 * v, 'رسیدیم؟ خب، حالا دور بزن! برمی‌گردیم!', ['cat', 0.3, 1.8]],
	];
	return { ...film, boss: 'miller', star: 'vin', shots, GOOD: ['swing', 'storm', 'fire'], OUCH: [], HEY: { cat: 'mew' },
		how: 'اینجا هیچ‌چیز نمی‌ایستد: دایره‌ها می‌دوند، دنبالشان بزن!',
		PREP: { pole: 'nopole', sack: 'nosand', guitar: 'noguitar' },
		TAG: { pole: 'تیرک را بگیر', sack: 'کیسه را باز کن', guitar: 'گیتار را بگیر', cat: 'گربه!', mic: 'میکروفون!' },
		DONE: { pole: 'تیرک گرفتیم!', sack: 'طوفان آماده!', guitar: 'گیتار کوک شد!', cat: 'پیشته!', mic: 'میکروفون بالا!' },
		HALL: { nopole: ['به چی آویزان بود؟ به امید؟', 'توی هوا دست‌وپا می‌زند!'], nosand: ['طوفان که آفتابی بود!', 'هوا هم با فیلم قهر کرده!'], noguitar: ['گیتارش نامرئی بود!', 'این که فقط شکمش را خاراند!'] },
		SCOLD: { nopole: ['تیرک رفت! دنبالش بدو! بدو!'], nosand: ['طوفان کو؟! آسمانِ صاف به چه درد من می‌خورد؟!'], noguitar: ['گیتار از کنارت رد شد! مثل زندگی!'] } };
};
/** The truck of the crew: a painted carton on a shopping trolley. */
function trolley(g, x, y, z, c) { g.save(); g.translate(x, y); g.scale(z, z); for (const d of [-26, 26]) dot(g, d, -5, 5.5, 5.5, '#2a2438'); line(g, [[-34, -12], [34, -12]], '#9fa8b4', 4); rr(g, -38, -46, 76, 34, 3, '#c98a54'); rr(g, -32, -40, 64, 22, 2, c); text(g, 'ماشین', 0, -28, 11, '#ffe9c0'); g.restore(); }
