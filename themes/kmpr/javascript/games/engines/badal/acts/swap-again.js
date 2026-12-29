/**
 * «باشگاه پنچری» — the film of the director who takes everything ninety-nine times, played by the rule of swap.js. On the screen: a
 * basement at night, a ride inside a tyre, a fall down the stairs into the suds.
 * The temper of this director: AGAIN. The same four shots, three times; from the second time on his storyboard is covered (q.memo): it is
 * exactly as it was, one only has to remember it.
 * Behind the scenes: the tyre runs on two rolling pins, the stairs are a mattress, and the double grows a little more tired every time.
 */
import { lerp, clamp, lin, rad, rr, dot, path, line, dice } from '../art.js';
import { p as P, l as Ln } from '../brick.js';
import { fa } from '../../../lib/util.js';
import { ACTORS } from '../people.js';
import { figure, ease, streaks } from './kit.js';
import { label, keep, note, text, crew } from './studio.js';
import { frame } from './film-base.js';

const STAR = ACTORS.brad, HELP = crew('#d8302c'), TAKE = [1, 47, 99];
const C = [{ wall: ['#3f5a4c', '#22332e'], floor: ['#4a4a3c', '#26281f'], lamp: '#ffe6a0', night: ['#16282c', '#3a5a54'] }, { wall: ['#4a4a66', '#262840'], floor: ['#443c48', '#221e2a'], lamp: '#ffc4a0', night: ['#1a1a34', '#4a3a5e'] }];
const wheel = (g, x, y, r, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.arc(0, 0, r * 0.88, 0, 7); g.strokeStyle = '#1a161e'; g.lineWidth = r * 0.24; g.stroke(); for (let i = 0; i < 20; i++) { g.rotate(0.31416); rr(g, r * 0.94, -r * 0.05, r * 0.08, r * 0.1, 1, '#3a3440'); } g.beginPath(); g.arc(0, 0, r * 0.8, 0, 7); g.strokeStyle = '#5a525e'; g.lineWidth = r * 0.03; g.stroke(); g.restore(); };
const suds = (g, x, y, z, k = 12) => { for (let i = 0; i < k; i++) { const a = (i * 2.4) % 6.28, d = (18 + ((i * 17) % 40)) * z; dot(g, x + Math.cos(a) * d * 1.3, y - Math.abs(Math.sin(a)) * d * 0.55, (9 + (i % 4) * 3) * z, (8 + (i % 4) * 3) * z, i % 3 ? '#ffffff' : '#ffd9e6'); } };
const cellar = (c, W, H, n) => { const m = C[n], r = dice(31); c.fillStyle = lin(c, 0, 0, 0, 210, ...m.wall); c.fillRect(0, 0, W, H); for (let y = 0; y < 210; y += 18) for (let x = ((y / 18) % 2) * 22 - 22; x < W; x += 44) if (r() > 0.55) rr(c, x + 2, y + 2, 40, 14, 1.5, 'rgba(255,255,255,.045)'); for (const [y, h] of [[24, 9], [40, 6]]) rr(c, 0, y, W, h, 3, '#7a6a5a'); for (let i = 0; i < 4; i++) rr(c, W * (0.14 + i * 0.26), 20, 9, 30, 2, '#9a8a76'); for (let i = 0; i < 3; i++) { wheel(c, W * 0.1, 206 - i * 21, 24, i); wheel(c, W * 0.92, 206 - i * 21, 24, i + 1); } c.fillStyle = lin(c, 0, 208, 0, 262, ...m.floor); c.fillRect(0, 208, W, 60); for (let i = 0; i < 5; i++) dot(c, r() * W, 224 + r() * 34, 26 + r() * 30, 4, 'rgba(160,220,200,.16)'); };
const lampLight = (g, W, x, t, c) => { const a = Math.sin(t * 1.5) * 0.12; g.save(); g.translate(x, 0); g.rotate(a); line(g, [[0, 0], [0, 40]], '#15120f', 3); path(g, [[-30, 54], [-12, 38], [12, 38], [30, 54]], '#2a2a2a'); dot(g, 0, 55, 9, 7, c); g.globalCompositeOperation = 'lighter'; path(g, [[-28, 54], [28, 54], [128, 290], [-128, 290]], 'rgba(255,226,150,.12)'); g.restore(); };
const road = (g, W, n, sec) => { const w = 460; for (let i = 0; i < Math.ceil(W / w) + 1; i++) { g.save(); g.translate(Math.floor(-((sec * 330) % w)) + i * w, 0); keep(g, 'againr' + n, w, 262, (c) => { const m = C[n], r = dice(7); c.fillStyle = lin(c, 0, 0, 0, 214, ...m.night); c.fillRect(0, 0, w, 262); for (let x = 0; x < w; x += 58) { const h = 90 + ((x * 7) % 78); rr(c, x, 214 - h, 58, h, 0, x % 116 ? '#1c2a2e' : '#22353a'); for (let a = 0; a < 2; a++) for (let b = 0; b < 4; b++) if (r() > 0.55) rr(c, x + 11 + a * 22, 226 - h + b * 24, 13, 14, 1, r() > 0.4 ? m.lamp : '#4a6a64'); } rr(c, 214, 88, 104, 34, 5, '#15120f'); text(c, 'پنچری ۲۴ ساعته', 266, 106, 12.5, '#ff7a8a'); c.fillStyle = '#1a1c20'; c.fillRect(0, 214, w, 50); for (let k = 0; k < 6; k++) rr(c, k * 77 + 10, 236, 40, 4, 2, '#8a8a6a'); }); g.restore(); } };
const soap = () => { P('M-26-30H24Q32-28 30-18L26 2Q24 10 16 10H-18Q-28 10-28 0L-30-20Q-32-30-26-30Z', '#ff9ab8'); P('M-22-26H18L16-20H-22Z', '#ffc4d6'); Ln('M-12-8H12', '#d8607e', 4); };

export const FILM = (n) => {
	const v = n ? 0.93 : 1, m = C[n], bg = (g, W, H) => keep(g, `againg${n}${Math.round(W)}`, W, H, (c) => cellar(c, W, H, n)), round = (i) => Math.min(2, Math.floor(i / 4));
	/** The number of the take stands in the corner of the picture. */
	const count = (g, i) => { const k = `برداشت ${fa(TAKE[round(i)])}`; rr(g, 12, 28, 94, 24, 5, 'rgba(12,16,14,.72)'); text(g, k, 59, 41, 14, round(i) ? '#ffb0a0' : '#dfe8d8'); };
	const film = frame({
		n, key: 'again' + n, STAR,
		CLOSE: {
			rule: { back: (c, W, H) => cellar(c, W, H, n), arms: ({ t }) => [1.9 + Math.sin(t * 3) * 0.1, 0.2], under: (g, W, H, { t }) => lampLight(g, W, W * 0.72, t, m.lamp), over: (g, W, H, { i }) => count(g, i) },
			soap: { back: (c, W, H) => cellar(c, W, H, n), turn: 16, arms: [2, 0.2], mood: 'happy', prop: soap, under: (g, W, H, { t }) => lampLight(g, W, W * 0.2, t, m.lamp), over: (g, W, H, { i, t }) => { count(g, i); for (let k = 0; k < 6; k++) { const q = (t * 0.4 + k / 6) % 1; g.beginPath(); g.arc(W * (0.66 + (k % 3) * 0.11) + Math.sin(t * 2 + k) * 6, 230 - q * 200, 6 + (k % 3) * 4, 0, 7); g.strokeStyle = `rgba(255,255,255,${0.8 * (1 - q)})`; g.lineWidth = 2; g.stroke(); } } },
			end: { back: (c, W, H) => cellar(c, W, H, n), arms: [2.5, 0.2], mood: 'happy', under: (g, W, H, { t }) => lampLight(g, W, W * 0.72, t, m.lamp) },
		},
		GREAT: {
			tyre(g, W, H, { who, m: c, sec, t, i, evs }) { const ok = evs.pump.done >= 0, a = sec * 4.6, b = Math.abs(Math.sin(sec * 8)) * 6; road(g, W, n, sec); if (ok) { g.save(); g.translate(c, 158 - b); g.rotate(a); figure(g, who, 0, 58, 0.86, { arms: [2.2, -2.2], legs: [0.55, -0.55], mood: round(i) ? 'dizzy' : 'shout', t, ground: false }); g.restore(); wheel(g, c, 158 - b, 96, a); for (let k = 0; k < 6; k++) { const q = (sec * 2 + k / 6) % 1; dot(g, c - 60 - q * 110, 250 - q * 24, 8 + q * 12, 6 + q * 9, `rgba(210,220,210,${0.4 * (1 - q)})`); } } else { figure(g, who, c, 236, 0.95, { arms: [2.6, -2.4], legs: [0.6 * Math.sin(sec * 9), -0.5], mood: 'shout', t }); g.save(); g.translate(c + 6, 244); g.scale(1, 0.32); wheel(g, 0, 0, 86, 0); g.restore(); note(g, c, 66, 'لاستیک پنچر است!', 16); } count(g, i); },
			stairs(g, W, H, { who, m: c, sec, u, t, i, evs }) { const ok = evs.foam.done >= 0; bg(g, W, H); lampLight(g, W, c + 90, t, m.lamp); for (let k = 0; k < 7; k++) rr(g, c - 210 + k * 46, 82 + k * 24, 400, 200, 0, k % 2 ? '#5a5548' : '#6a6454'); for (let k = 0; k < 7; k++) rr(g, c - 210 + k * 46, 82 + k * 24, 46, 5, 0, '#9a927e'); const k = clamp(u / 0.72, 0, 1), x = lerp(c - 150, c + 96, k), y = lerp(66, 214, k) - Math.abs(Math.sin(k * Math.PI * 4)) * 22; if (ok) { suds(g, c + 116, 256, 1.6, 20); } if (k < 1) { g.save(); g.translate(x, y); g.rotate(k * 12.6); figure(g, who, 0, 46, 0.86, { arms: [2.6, -2.2], legs: [1, -0.6], mood: 'shout', t, ground: false }); g.restore(); } else { figure(g, who, c + 104, 252, 0.86, { arms: ok ? [2.7, 2.6] : [0.6, 0.6], legs: [1.4, 1.2], mood: ok && round(i) < 2 ? 'happy' : 'dizzy', t }); if (ok) suds(g, c + 112, 262, 1.3, 13); else note(g, c + 90, 60, 'کفِ بی‌کف! آخ!', 16); } if (ok) for (let q = 0; q < 9; q++) { const e = clamp((u - 0.7) * 3, 0, 1); if (e) dot(g, c + 110 + Math.cos(q * 0.7 - 3.1) * e * 90, 236 - Math.abs(Math.sin(q * 0.7)) * e * 100, 9, 9, `rgba(255,255,255,${1 - e})`); } count(g, i); },
		},
		wall(g, w, h) { keep(g, `againw${n}${Math.round(h)}`, w, h, (c) => { c.scale(h / 262, h / 262); cellar(c, (w * 262) / h, 262, n); }); },
		props(g, L, { id, evs, t }) {
			const X = L.cx + 88, on = evs.pump.done >= 0; lampLight(g, 0, L.cx - 30, t, m.lamp);
			if (id === 'rule') { if (on) wheel(g, X, L.F - 32, 32, 0); else { g.save(); g.translate(X - 4, L.F - 10); g.scale(1, 0.34); wheel(g, 0, 0, 34, 0); g.restore(); } line(g, [[X + 30, L.F], [X + 30, L.F - 36]], '#8a8f9e', 6); line(g, [[X + 18, L.F - 40 - (evs.pump.wait ? Math.abs(Math.sin(t * 6)) * 6 : 0)], [X + 42, L.F - 40 - (evs.pump.wait ? Math.abs(Math.sin(t * 6)) * 6 : 0)]], '#d8302c', 5); }
			if (id === 'soap') { rr(g, X - 26, L.F - 28, 52, 28, 6, '#4a90b0'); if (evs.foam.done >= 0) suds(g, X, L.F - 26, 0.62, 14); else dot(g, X, L.F - 28, 25, 5, '#8fd8f4'); }
		},
		RING: { pump: (L) => [L.cx + 88, L.F - 32], foam: (L) => [L.cx + 88, L.F - 30] },
		TRICK: {
			tyre(g, who, x, L, { sec, t, i, evs }) { const ok = evs.pump.done >= 0, a = ok ? sec * 4.6 : 0; if (!ok) { g.save(); g.translate(x, L.F - 6); g.scale(1, 0.3); wheel(g, 0, 0, 56, 0); g.restore(); return figure(g, who, x, L.F - 4, 0.84, { arms: [2.6, -2.4], mood: 'shout', t }); } for (const d of [-30, 30]) { dot(g, x + d, L.F - 8, 9, 9, '#c98a54'); line(g, [[x + d - 5, L.F - 8], [x + d + 5, L.F - 8]], '#8a5a3c', 3); } g.save(); g.translate(x, L.F - 76); g.rotate(a); figure(g, who, 0, 44, 0.66, { arms: [2.2, -2.2], legs: [0.55, -0.55], mood: round(i) ? 'dizzy' : 'shout', t, ground: false }); g.restore(); wheel(g, x, L.F - 76, 66, a); label(g, x, L.F - 2, 'وردنه', 0, 8); return figure(g, HELP, x - 96, L.F, 0.6, { arms: [1.4 + Math.sin(sec * 9) * 0.4, 1.3], mood: 'happy', t }); },
			stairs(g, who, x, L, { u, t, i, evs }) { const ok = evs.foam.done >= 0, k = clamp(u / 0.72, 0, 1); for (let q = 0; q < 4; q++) rr(g, x - 76 + q * 26, L.F - 68 + q * 17, 26, 68 - q * 17, 3, q % 2 ? '#8fb0d8' : '#a8c4e4'); for (let q = 0; q < 4; q++) for (let r = 0; r < 2; r++) dot(g, x - 69 + q * 26 + r * 12, L.F - 60 + q * 17, 1.6, 1.6, '#5a7aa8'); label(g, x - 48, L.F - 16, 'تشک', 0, 9); if (ok) suds(g, x + 44, L.F, 0.8, 12); if (k < 1) { g.save(); g.translate(lerp(x - 56, x + 36, k), lerp(L.F - 104, L.F - 34, k) - Math.abs(Math.sin(k * Math.PI * 4)) * 10); g.rotate(k * 12.6); figure(g, who, 0, 36, 0.7, { arms: [2.6, -2.2], legs: [1, -0.6], mood: 'shout', t, ground: false }); g.restore(); } else { figure(g, who, x + 40, L.F, 0.8, { arms: ok ? [2.7, 2.6] : [0.6, 0.6], legs: [1.4, 1.2], mood: round(i) < 2 && ok ? 'happy' : 'dizzy', t }); if (ok) suds(g, x + 44, L.F + 3, 0.6, 8); } },
		},
	});
	const S = n ? [2.9, 2.5, 3.3, 2.7] : [3.5, 2.8, 2.9, 3.1], SAY = [
		['قانون اول: نورش پنچر است. خودش. باد بزن.', 'لاستیک. بدل. بچرخ.', 'صابون. خودش. کف بزن.', 'پله‌ها. بدل. تا پایین. یادت بماند.'],
		['خوب بود. دوباره. همان چهار نما.', 'دوباره. لاستیک. نیم درجه چپ‌تر.', 'دوباره. صابون. کمتر خوشحال.', 'دوباره. پله‌ها. پلهٔ سوم خوب نبود.'],
		['خیلی خوب بود. برداشت نودونه.', 'لاستیک. همان. دقیقاً همان.', 'صابون. دیگر چیزی از آن نمانده. خودش.', 'پله‌ها. آخرین بار. … شاید.'],
	];
	const shots = [0, 1, 2].flatMap((r) => [
		['rule', 0, S[0] * v, SAY[r][0], ['pump', 0.35, 0], { memo: r > 0 }],
		['tyre', 1, S[1] * v, SAY[r][1], 0, { memo: r > 0 }],
		['soap', 0, S[2] * v, SAY[r][2], ['foam', 0.35, 0], { memo: r > 0 }],
		['stairs', 1, S[3] * v, SAY[r][3], 0, { memo: r > 0 }],
	]);
	shots.push(['end', 0, 2.6 * v, 'خودش. کات. همان برداشت اول را چاپ کنید.', 0, { memo: true }]);
	return { ...film, boss: 'fincher', star: 'brad', shots, ease: n ? 0.16 : 0.24, GOOD: ['tyre', 'stairs'], OUCH: [], HEY: {},
		how: 'چهار نما، سه بار، دقیقاً همان! نوار فقط بار اول پیداست؛ به خاطر بسپار.',
		MEMO: 'از حفظ! همان چهار نما، با همان زمان',
		PREP: { pump: 'flat', foam: 'nofoam' },
		TAG: { pump: 'باد بزن', foam: 'کف درست کن' },
		DONE: { pump: 'باد شد!', foam: 'کف کرد!' },
		HALL: { flat: ['لاستیکش پنچر بود!', 'حلقه بازی با لاستیکِ خالی!'], nofoam: ['کف نبود! خورد به کف!', 'آخ! آن یکی کف!'], star: ['خودش از پله افتاد؟ توی قرارداد نبود!', 'ستاره چرخید؟ شامش هم چرخید!'] },
		SCOLD: { flat: ['پنچر. اسم فیلم است، نه دستور صحنه. دوباره.'], nofoam: ['کف نبود. نود و هشت بار بود، این بار نبود.'], stache: ['سبیل. در برداشت قبلی نبود. دوباره.'], star: ['ستاره را از پله انداختی. دوباره. نه، ننداز. دوباره.'] } };
};
