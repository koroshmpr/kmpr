/**
 * «قوی سیاهِ پشت‌بام» — the film of the director for whom nothing is perfect, played by the rule of swap.js. On the screen: a dancer before
 * the glass, turns, feathers, the leap at the end, wings.
 * The temper of this director: THE MIRROR. Some shots are seen in the glass (q.mirror), and there everything is the other way round: hold for
 * the star, let go for the double. Sometimes the right thing is to do nothing at all.
 * Behind the scenes: she turns on a cake stand, the feathers come out of a pillow, she lands on a mattress.
 */
import { lerp, clamp, lin, rad, rr, dot, path, line, dice } from '../art.js';
import { ACTORS } from '../people.js';
import { figure, ease, streaks } from './kit.js';
import { label, keep, note, crew } from './studio.js';
import { frame } from './film-base.js';

const STAR = ACTORS.natalie, HELP = crew('#d8302c');
const C = [{ cloth: ['#c84a68', '#7a2444', '#4a1630'], floor: ['#c8a088', '#7a5450'], glow: '#ffe4d0' }, { cloth: ['#5a6ab8', '#323c7c', '#1c2250'], floor: ['#8a94c0', '#4a5080'], glow: '#dce8ff' }];
const curtain = (c, W, H, m, x0 = 0, x1 = W) => { for (let x = x0; x < x1; x += 26) rr(c, x, 0, 27, 218, 0, lin(c, x, 0, x + 26, 0, m.cloth[1], m.cloth[0], m.cloth[1], m.cloth[2])); };
const stage = (c, W, H, n) => { const m = C[n]; curtain(c, W, H, m); c.save(); c.globalCompositeOperation = 'lighter'; dot(c, W / 2, 120, W * 0.52, 150, rad(c, W / 2, 120, Math.max(150, W * 0.5), 'rgba(255,220,220,.32)', 'rgba(255,200,210,0)')); c.restore(); for (let i = 0; i < Math.ceil(W / 70) + 1; i++) { c.beginPath(); c.ellipse(i * 70, 0, 38, 30, 0, 0, Math.PI); c.fillStyle = i % 2 ? m.cloth[0] : m.cloth[1]; c.fill(); dot(c, i * 70 + 35, 6, 6, 9, '#f0c04a'); } c.fillStyle = lin(c, 0, 210, 0, 262, ...m.floor); c.fillRect(0, 210, W, 60); dot(c, W / 2, 238, W * 0.36, 19, 'rgba(255,250,235,.32)'); for (let i = 0; i < 9; i++) { rr(c, W * (0.04 + i * 0.115) - 8, 252, 16, 10, [8, 8, 0, 0], '#f0c04a'); } };
const room = (c, W, H, n) => { const m = C[n]; c.fillStyle = lin(c, 0, 0, 0, 210, n ? '#cdd6f0' : '#f6dcd4', n ? '#98a4cc' : '#dcaaa4'); c.fillRect(0, 0, W, H); for (let i = 0; i < 4; i++) { const x = W * (0.02 + i * 0.26); rr(c, x, 24, W * 0.2, 150, [W * 0.1, W * 0.1, 0, 0], 'rgba(255,255,255,.5)'); rr(c, x + W * 0.095, 24, 4, 150, 0, 'rgba(255,255,255,.8)'); } line(c, [[-5, 168], [W + 5, 168]], '#8a5a44', 8); for (let i = 0; i < 6; i++) rr(c, W * i * 0.2, 168, 6, 48, 0, '#8a5a44'); c.fillStyle = lin(c, 0, 210, 0, 262, ...m.floor); c.fillRect(0, 210, W, 60); };
/** The frame of the glass round the whole picture: everybody has to see that this is the mirror. */
const glass = (g, W, H) => { g.save(); g.globalCompositeOperation = 'lighter'; for (const [x, w] of [[W * 0.16, 34], [W * 0.27, 12], [W * 0.8, 24]]) path(g, [[x, 0], [x + w, 0], [x + w - 90, H], [x - 90, H]], 'rgba(170,215,255,.13)'); g.restore(); const e = 15; for (const [x, y, w, h] of [[0, 14, W, e], [0, 233, W, e + 14], [0, 14, e, H], [W - e, 14, e, H]]) rr(g, x, y, w, h, 0, '#e8b84a'); g.strokeStyle = '#fff0b8'; g.lineWidth = 2.5; g.strokeRect(e - 3, 14 + e - 3, W - e * 2 + 6, 222 - e); for (const [x, y] of [[e, 29], [W - e, 29], [e, 233], [W - e, 233]]) { dot(g, x, y, 13, 13, '#e8b84a'); dot(g, x, y, 7, 7, '#fff0b8'); } };
const plume = (g, x, y, z, a, c = '#fff') => { g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); path(g, [[-13, 0], [-4, -5], [9, -3], [14, 0], [9, 3], [-4, 4]], c); line(g, [[-17, 0], [10, 0]], 'rgba(120,110,130,.5)', 1.2); g.restore(); };
const plumes = (g, W, t, k, c = '#fff', x0 = 0, y1 = 262) => { for (let i = 0; i < k; i++) { const q = (t * (0.16 + (i % 4) * 0.03) + i / k) % 1; plume(g, x0 + ((i * 71) % 100) / 100 * W + Math.sin(t * 2 + i) * 16, -10 + q * (y1 + 10), 0.8 + (i % 3) * 0.2, Math.sin(t * 2.4 + i) * 0.9, c); } };
const wing = (g, d, w, c, z = 1) => { for (let i = 0; i < 6; i++) { const a = -0.35 - i * 0.26 - w * 0.3, l = (118 - i * 9) * z; g.save(); g.scale(d, 1); g.rotate(a); g.beginPath(); g.ellipse(l * 0.55, 0, l * 0.52, 12 * z, 0, 0, 7); g.fillStyle = i % 2 ? c[0] : c[1]; g.fill(); g.restore(); } };
/** The bird on the wall: only a shadow, but a large one. */
const shadow = (g, x, y, z, t) => { g.save(); g.translate(x, y); g.scale(z, z); g.fillStyle = 'rgba(28,12,34,.62)'; const w = Math.sin(t * 4) * 10; g.beginPath(); g.moveTo(-90, 80); g.quadraticCurveTo(-140, -10 - w, -96, -56 - w * 2); g.quadraticCurveTo(-60, -10, -22, 8); g.quadraticCurveTo(-26, -58, 16, -76); g.quadraticCurveTo(46, -84, 50, -62); g.lineTo(82, -50); g.lineTo(46, -46); g.quadraticCurveTo(14, -44, 24, 8); g.quadraticCurveTo(74, -4, 112, -48 - w * 2); g.quadraticCurveTo(142, 6 - w, 92, 80); g.closePath(); g.fill(); dot(g, 34, -64, 4, 4, '#ff8a9a'); g.restore(); };
const tilt = (g, W, f) => { g.save(); g.translate(W, 0); g.scale(-1, 1); f(); g.restore(); };

export const FILM = (n) => {
	const v = n ? 0.95 : 1, m = C[n], bg = (g, W, H, r = 0) => keep(g, `mirrorg${n}${r}${Math.round(W)}`, W, H, (c) => (r ? room : stage)(c, W, H, n)), K = n ? ['#f4f0fa', '#cfc8de'] : ['#2a2436', '#443c54'];
	const film = frame({
		n, key: 'mirror' + n, STAR,
		CLOSE: {
			bar: { back: (c, W, H) => room(c, W, H, n), arms: [1.5, 0.2] },
			glass: { back: (c, W, H) => room(c, W, H, n), turn: -14, arms: [2.4, 0.2], over: (g, W, H) => glass(g, W, H) },
			brush: { back: (c, W, H) => stage(c, W, H, n), turn: 12, arms: [2.2, 0.2], over: (g, W, H, { t }) => plumes(g, W, t, 7) },
			mask: { back: (c, W, H) => stage(c, W, H, n), turn: 14, arms: [0.2, 0.2], mood: ({ sec }) => (Math.floor(sec * 1.5) % 2 ? 'happy' : 'cool'), over: (g, W, H) => glass(g, W, H) },
			bow: { back: (c, W, H) => stage(c, W, H, n), arms: [0.6, 0.6], mood: 'happy', lean: ({ t }) => Math.max(0, Math.sin(t * 1.6)) * 0.1, over: (g, W, H, { t }) => { for (let i = 0; i < 12; i++) { const q = (t * 0.6 + i / 12) % 1, x = ((i * 43) % 100) / 100 * W; for (let k = 0; k < 4; k++) dot(g, x + Math.cos(k * 1.57 + t) * 4, q * 270 + Math.sin(k * 1.57 + t) * 4, 4, 4, i % 2 ? '#ff7a94' : '#ffd2dc'); dot(g, x, q * 270, 2.6, 2.6, '#ffe169'); } } },
			end: { back: (c, W, H) => stage(c, W, H, n), arms: [0.2, 0.2], mood: 'happy', over: (g, W, H, { t }) => plumes(g, W, t, 9) },
		},
		GREAT: {
			spin(g, W, H, { who, m: c, sec, t, evs }) { const ok = evs.tray.done >= 0; bg(g, W, H); if (ok) { for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(c, 236 - i * 34, 74 - i * 8, 15 - i * 1.5, 0, sec * 9 + i, sec * 9 + i + 3.6); g.strokeStyle = `rgba(255,255,255,${0.5 - i * 0.07})`; g.lineWidth = 5; g.stroke(); } const q = Math.cos(sec * 11); g.save(); g.translate(c, 0); g.scale(Math.sign(q || 1) * Math.max(0.5, Math.abs(q)), 1); figure(g, who, 0, 244, 1.14, { arms: [2.75, -2.75], legs: [1.25, 0], turn: 0, mood: 'shout', t, ground: false }); g.restore(); } else { figure(g, who, c, 244, 1.14, { arms: [2.75, -2.75], legs: [0.9, 0], lean: Math.sin(sec * 7) * 0.12, mood: 'shout', t }); note(g, c - 104, 46, 'نمی‌چرخد! یخ زده!', 16); } },
			toss(g, W, H, { who, m: c, sec, u, t }) { tilt(g, W, () => { bg(g, W, H, 1); const k = clamp(u, 0, 1), y = 218 - Math.sin(k * Math.PI) * 118; for (const d of [-60, 60]) figure(g, { ...STAR, body: ['#f4f0fa', '#cfc8de'], over: 0, hat: 0 }, c + d, 252, 0.82, { arms: [2.6, 2.6], mood: 'cool', t, dir: d < 0 ? 1 : -1 }); g.save(); g.translate(c, y - 24); g.rotate(-0.4 + k * 6.7); figure(g, who, 0, 52, 1, { arms: [2.7, -2.7], legs: [1.3, -1.2], mood: 'shout', t, ground: false }); g.restore(); }); glass(g, W, H); },
			leap(g, W, H, { who, m: c, sec, u, t, evs }) { const ok = evs.mat.done >= 0, k = ease(clamp(u * 1.1, 0, 1)); bg(g, W, H); g.save(); for (let j = 1; j < 4; j++) { g.globalAlpha = 0.14; const q = Math.max(0, k - j * 0.05); figure(g, who, lerp(c - 140, c + 110, q), 216 - Math.sin(q * Math.PI) * 40, 1.08, { arms: [2.2, -2.4], legs: [1.45, -1.45], t, ground: false }); } g.restore(); const land = k > 0.96; figure(g, who, lerp(c - 140, c + 110, k), (land ? 248 : 216) - Math.sin(k * Math.PI) * 40, 1.08, land ? { arms: [2.4, -2.4], legs: ok ? [0.3, -0.3] : [1.4, 1.2], mood: ok ? 'happy' : 'dizzy', t } : { arms: [2.2, -2.4], legs: [1.45, -1.45], mood: 'shout', t, ground: false }); if (ok) for (let i = 0; i < 9; i++) plume(g, lerp(c - 140, c + 110, clamp(k - 0.05 - i * 0.05, 0, 1)), 190 - Math.sin(clamp(k - 0.05 - i * 0.05, 0, 1) * Math.PI) * 40 + i * 3, 0.9, i); else if (land) note(g, c - 60, 46, 'آخ! تشک کو؟', 17); },
			chase(g, W, H, { who, m: c, sec, t }) { tilt(g, W, () => { bg(g, W, H); shadow(g, c + 52 + Math.sin(sec * 1.4) * 12, 142, 1.12, sec); const q = Math.sin(sec * 13); figure(g, who, c - 70, 248 - Math.abs(q) * 7, 1.02, { arms: [2.6 + q * 0.2, 2.3 - q * 0.2], legs: [q * 0.8, -q * 0.8], lean: 0.2, mood: 'shout', t, dir: -1 }); }); glass(g, W, H); },
			wings(g, W, H, { who, m: c, sec, u, t, evs }) { const ok = evs.pillow.done >= 0, w = Math.sin(sec * 6), y = 214 - ease(u) * 46 + w * 7; bg(g, W, H); if (ok) { const k = ease(clamp(u * 3, 0, 1)); for (const d of [-1, 1]) { g.save(); g.translate(c + d * 14, y - 60); wing(g, d, w, K, 0.35 + k * 0.72); g.restore(); } } if (ok) plumes(g, W, sec + 4, 22, K[1]); figure(g, who, c, y + (ok ? 0 : 24), 1.08, { arms: [1.9 + w * 0.3, -1.9 - w * 0.3], legs: [0.3 + w * 0.1, 0.1], turn: 0, mood: ok ? 'happy' : 'shout', t, ground: !ok }); if (!ok) note(g, c - 104, 46, 'پرش ریخته؟ مرغ شد؟', 15); },
		},
		wall(g, w, h) { keep(g, `mirrorw${n}${Math.round(h)}`, w, h, (c) => { c.scale(h / 262, h / 262); stage(c, (w * 262) / h, 262, n); }); },
		props(g, L, { id, evs, past, t, mirror }) {
			const X = L.cx + 88; if (!past.spin && id !== 'spin') { const on = evs.tray.done >= 0; cake(g, X, L.F, 0.62, on ? t * 6 : 0); if (!on) { line(g, [[X + 26, L.F - 14], [X + 40, L.F - 26 + Math.sin(t * 5) * 4]], '#d8302c', 5); dot(g, X + 40, L.F - 28 + Math.sin(t * 5) * 4, 5, 5, '#ffd23f'); } }
			if (id === 'brush') mattress(g, X, L.F, 0.62, evs.mat.done >= 0);
			if (id === 'bow') { const on = evs.pillow.done >= 0; pillow(g, X, L.F, 0.8, on); if (on) for (let i = 0; i < 9; i++) { const q = (t * 0.7 + i / 9) % 1; plume(g, X + Math.sin(i * 2.3) * 40 * q, L.F - 34 - q * 70, 0.7, t * 2 + i); } }
			if (mirror) { const x = L.cx - 84, y = L.F - 188; rr(g, x - 25, y - 2, 50, 62, 25, '#e8b84a'); rr(g, x - 20, y + 3, 40, 52, 20, lin(g, x - 20, y, x + 20, y + 52, '#d8f0ff', '#8fb8d8')); path(g, [[x - 8, y + 6], [x + 2, y + 6], [x - 12, y + 46], [x - 18, y + 36]], 'rgba(255,255,255,.6)'); label(g, x + 4, y - 12, 'از توی آینه', 0, 10); }
		},
		RING: { tray: (L) => [L.cx + 88, L.F - 24], mat: (L) => [L.cx + 88, L.F - 32], pillow: (L) => [L.cx + 88, L.F - 28] },
		TRICK: {
			spin(g, who, x, L, { sec, t, evs }) { const ok = evs.tray.done >= 0, q = Math.cos(sec * 11); cake(g, x, L.F, 1, ok ? sec * 8 : 0); label(g, x + 58, L.F - 8, 'ظرفِ کیک', 0, 8); g.save(); g.translate(x, 0); if (ok) g.scale(Math.sign(q || 1) * Math.max(0.5, Math.abs(q)), 1); figure(g, who, 0, L.F - 25, 0.86, { arms: [2.75, -2.75], legs: [1.1, 0], turn: 0, mood: ok ? 'dizzy' : 'shout', t, ground: false }); g.restore(); if (ok) figure(g, HELP, x - 92, L.F, 0.6, { arms: [1.4 + Math.sin(sec * 14) * 0.5, 1.2], mood: 'happy', t }); },
			toss(g, who, x, L, { u, t }) { const k = clamp(u, 0, 1), y = L.F - 40 - Math.sin(k * Math.PI) * 58; for (const d of [-1, 1]) { line(g, [[x + d * 16, 0], [x + d * 6, y - 20]], '#e8d9b0', 2.5); figure(g, HELP, x + d * 58, L.F, 0.62, { arms: [2.5, 2.4], mood: 'happy', t, dir: -d }); } rr(g, x - 42, L.F - 14, 84, 6, 3, '#4a90d8'); g.save(); g.translate(x, y); g.rotate(-0.4 + k * 6.7); figure(g, who, 0, 38, 0.78, { arms: [2.7, -2.7], legs: [1.3, -1.2], mood: 'shout', t, ground: false }); g.restore(); },
			leap(g, who, x, L, { u, t, evs }) { const ok = evs.mat.done >= 0, k = ease(clamp(u * 1.1, 0, 1)), land = k > 0.96; if (ok) mattress(g, x + 34, L.F, 0.8, true); figure(g, who, lerp(x - 58, x + 34, k), (land ? L.F - (ok ? 16 : 0) : L.F - 14) - Math.sin(k * Math.PI) * 56, 0.86, land ? { arms: [2.6, 2.4], legs: [1.4, 1.2], mood: ok ? 'happy' : 'dizzy', t } : { arms: [2.2, -2.4], legs: [1.45, -1.45], mood: 'shout', t, ground: false }); },
			chase(g, who, x, L, { sec, t }) { const q = Math.sin(sec * 13); shadow(g, x + 18, L.F - 108, 0.62, sec); figure(g, who, x - 6, L.F - Math.abs(q) * 5, 0.88, { arms: [2.6 + q * 0.2, 2.3 - q * 0.2], legs: [q * 0.8, -q * 0.8], lean: 0.16, mood: 'shout', t }); figure(g, HELP, x + 82, L.F, 0.6, { arms: [2.2 + Math.sin(sec * 4) * 0.3, 2 - Math.sin(sec * 4) * 0.3], mood: 'happy', t, dir: -1 }); rr(g, x + 100, L.F - 22, 24, 14, 4, '#ffd23f'); path(g, [[x + 100, L.F - 20], [x + 100, L.F - 10], [x + 88, L.F - 4], [x + 88, L.F - 28]], '#fff6c8'); label(g, x + 112, L.F - 2, 'چراغ‌قوه', 0, 7); },
			wings(g, who, x, L, { sec, u, t, evs }) { const ok = evs.pillow.done >= 0, w = Math.sin(sec * 6), y = L.F - 14 - ease(u) * 16 + w * 4; for (const d of [-14, 14]) line(g, [[x + d, 0], [x + d, y - 76]], '#e8d9b0', 2.5); if (ok) for (const d of [-1, 1]) { g.save(); g.translate(x + d * 10, y - 46); wing(g, d, w, K, 0.62); g.restore(); } figure(g, who, x, y, 0.86, { arms: [1.9 + w * 0.3, -1.9 - w * 0.3], legs: [0.3, 0.1], turn: 0, mood: ok ? 'happy' : 'shout', t, ground: false }); if (ok) for (let i = 0; i < 9; i++) { const q = (sec * 0.6 + i / 9) % 1; plume(g, x - 60 + ((i * 41) % 122), lerp(30, L.F, q), 0.7, sec * 2 + i); } },
		},
	});
	const shots = [
		['bar', 0, 3.6 * v, 'خودش. تمرین. خوب بود. یعنی بد بود. دوباره.', ['tray', 0.4, 0]],
		['spin', 1, 3 * v, 'سی‌ودو دور. بدل. سی‌ویک قبول نیست.'],
		['glass', 0, 2.9 * v, 'آینه! حالا برعکس است: نگه داری، خودش می‌ماند!', 0, { mirror: 1 }],
		['toss', 1, 2.9 * v, 'هنوز آینه! ول کن: بدل پرت شود! با احساس!', 0, { mirror: 1 }],
		['brush', 0, 3.6 * v, 'بیرونِ آینه. خودش. پر را مرتب کن. کج است.', ['mat', 0.4, 0]],
		['leap', 1, 2.9 * v, 'پرش. بدل. فرود هم باید غمگین باشد.'],
		['mask', 0, 2.9 * v, 'آینه! نگه دار: خودش! لبخند… نه، آن یکی.', 0, { mirror: 1 }],
		['chase', 1, 2.9 * v, 'آینه! ول کن: بدل! سایه‌ات بهتر از تو می‌رقصد!', 0, { mirror: 1 }],
		['bow', 0, 3.6 * v, 'بیرون. خودش. تعظیم. بال‌ها را آماده کنید.', n ? [['pillow', 0.4, 0], ['mic', 1.2, 1.9]] : ['pillow', 0.4, 0]],
		['wings', 1, 3 * v, 'بال. بدل. یک نفس. صفر اشتباه.'],
		['end', 0, 3.2 * v, 'خودش. کات. بی‌نقص بود. … آرنج چپ. دوباره.', ['cat', 0.4, 1.8]],
	];
	return { ...film, boss: 'aron', star: 'natalie', shots, ease: n ? 0.12 : 0.18, GOOD: ['spin', 'leap', 'wings'], OUCH: [], HEY: { cat: 'mew' },
		how: 'قاب طلایی یعنی آینه، و آنجا همه‌چیز برعکس است: نگه داری ستاره می‌ماند، ول کنی بدل می‌آید.',
		PREP: { tray: 'notray', mat: 'nomat', pillow: 'nofeather' },
		TAG: { tray: 'ظرف را بچرخان', mat: 'تشک را بینداز', pillow: 'بالش را باز کن', cat: 'گربه!', mic: 'میکروفون!' },
		DONE: { tray: 'می‌چرخد!', mat: 'تشک آماده!', pillow: 'پر آمد!', cat: 'پیشته!', mic: 'میکروفون بالا!' },
		HALL: { notray: ['یخ زده بود، نه رقص!', 'سی‌ودو دورِ صفر!'], nomat: ['آخ! صدایش تا اینجا آمد!', 'فرودش خیلی واقعی بود!'], nofeather: ['قو بود یا مرغِ پرکنده؟', 'بالش کو؟ بالش!'] },
		SCOLD: { notray: ['نچرخید. زمین می‌چرخد، تو نمی‌چرخی.'], nomat: ['تشک نبود. درد بود. درد… بد نبود، ولی نه.'], nofeather: ['بی‌پر. بی‌بال. بی‌نقص؟ نه.'], star: ['ستاره پرید. آرنجش! آرنجش!'], stache: ['سبیل در آینه. دو بار دیدمش. دو بار!'] } };
};
function cake(g, x, y, z, a) { g.save(); g.translate(x, y); g.scale(z, z); rr(g, -18, -6, 36, 6, 3, '#c9ced8'); rr(g, -5, -20, 10, 16, 2, '#aab2c0'); dot(g, 0, -22, 44, 9, '#e8ecf4'); dot(g, 0, -24, 40, 7, '#fff'); for (let i = 0; i < 5; i++) dot(g, Math.cos(a + i * 1.257) * 31, -24 + Math.sin(a + i * 1.257) * 5, 4, 2.4, '#ff8aa0'); g.restore(); }
function mattress(g, x, y, z, down) { g.save(); g.translate(x, y); g.scale(z, z); if (!down) g.rotate(-1.35); rr(g, down ? -58 : -4, down ? -22 : -24, 116, 22, 8, '#8fb0d8'); for (let i = 0; i < 6; i++) rr(g, (down ? -52 : 2) + i * 19, down ? -22 : -24, 8, 22, 0, '#fff'); g.restore(); label(g, x, y - (down ? 11 : 34) * z, 'تشک', 0, 9); }
function pillow(g, x, y, z, open) { g.save(); g.translate(x, y); g.scale(z, z); path(g, [[-34, -34], [0, -29], [34, -34], [30, -16], [35, 0], [0, -4], [-35, 0], [-30, -16]], '#fff6ea'); if (open) path(g, [[-15, -33], [17, -33], [10, -20], [-8, -21]], '#e8d8d0'); g.restore(); label(g, x, y - 12, 'بالش', 0, 9); }
