/**
 * «معماهای خاله ریزبین»: a suspect as the clues describe them, in a 100×100 box. Every name is one person with a face of their
 * own (`FACE`), always the same; what a clue may ask about comes on top of it and must be readable at 56 px: hats, scarf
 * (dots and a knot), glasses (nothing on the hair may look like a pair of them), moustache (never a beard), coat, and the
 * thing in the hand, the same picture as in the notebook. `edge` = x of the right side of the photo in box units.
 */
import { disc, poly, seg, box, INK } from '../cine-kit.js';
import { icon } from './props.js';

const sh = (g, fill, w, f) => { g.beginPath(); f(g); if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(); } };
/* natural colours only */
const HAIR = { black: '#241c22', brown: '#5b3420', dark: '#3b241b', red: '#8c3f22', grey: '#9a9aa3', white: '#d9d7d4', sand: '#a8763c' };

/**
 * w: half width at the cheeks, j: half width of the jaw, c: chin (y), s: skin, h: hair, cut: hair style, b: [thickness, tilt] of
 * the brows (tilt > 0 = worried, < 0 = stern), n: nose, e: size of the eyes, lid: how far the lids are down, g: where the
 * eyes go, m: mouth (smile, half a smile, straight, doubtful), old: lines, neck: what stands in the coat.
 */
const FACE = {
	فرخ: { lid: 0.35, m: 1, g: 1.2, w: 20, j: 13, c: 69, s: '#e0a273', h: 'black', cut: 'side', b: [3.6, -1.5], n: 'hook', e: 1, neck: 'tie', tie: '#7a2036' },
	جهانگیر: { lid: 0.2, m: 0, w: 23, j: 18, c: 67, s: '#eab98c', h: 'grey', cut: 'bald', b: [4, 0.5], n: 'round', e: 0.95, old: 2, neck: 'bow', tie: '#2f4a86' },
	ایرج: { m: 0, g: -1, w: 18, j: 10, c: 70, s: '#f3c79c', h: 'red', cut: 'mop', b: [2.6, 2], n: 'small', e: 1.12, dots: 1, neck: 'open' },
	منوچهر: { lid: 0.45, m: 1, g: -1.2, w: 21, j: 15, c: 70, s: '#c98e60', h: 'dark', cut: 'quiff', b: [3.4, -2], n: 'long', e: 1, neck: 'tie', tie: '#d99a22' },
	هوشنگ: { lid: 0.15, m: 2, w: 22, j: 17, c: 67, s: '#d99a6a', h: 'black', cut: 'curly', b: [4.4, 0], n: 'round', e: 1, neck: 'knit', tie: '#efe2c2' },
	خسرو: { lid: 0.4, m: 3, w: 19, j: 14, c: 71, s: '#efbd8d', h: 'brown', cut: 'middle', b: [3, 1], n: 'long', e: 0.92, old: 1, neck: 'bow', tie: '#7a2036' },
	بهمن: { lid: 0.3, m: 2, g: 1, w: 21, j: 16, c: 68, s: '#e3a877', h: 'white', cut: 'back', b: [4.2, 1.5], n: 'hook', e: 0.9, old: 2, neck: 'tie', tie: '#4a3a5e' },
	سیروس: { lid: 0.1, m: 1, w: 20, j: 12, c: 69, s: '#b97a4e', h: 'black', cut: 'short', b: [3.4, -1], n: 'small', e: 1.05, neck: 'open' },
	کیومرث: { m: 3, g: -0.8, w: 23, j: 19, c: 69, s: '#f0c090', h: 'sand', cut: 'thin', b: [3, 1.5], n: 'big', e: 0.95, old: 1, neck: 'tie', tie: '#2f6b5a' },
	داریوش: { m: 0, g: 1, w: 19, j: 14, c: 68, s: '#d59a68', h: 'dark', cut: 'fringe', b: [3, 0.5], n: 'small', e: 1.15, neck: 'knit', tie: '#c98f4e' },
	مهین: { m: 0, g: 0.8, w: 19, j: 12, c: 67, s: '#f5cda6', h: 'brown', cut: 'waves', b: [2.2, 0.5], n: 'small', e: 1.12, lip: '#c8323f', neck: 'pearls' },
	توران: { lid: 0.4, m: 2, g: -1, w: 20, j: 13, c: 68, s: '#e3a877', h: 'black', cut: 'long', b: [2.8, -1], n: 'long', e: 1.05, lip: '#a8283c', neck: 'pin', ear: '#f4c34a' },
	پروین: { m: 0, w: 21, j: 15, c: 66, s: '#f0c090', h: 'red', cut: 'puff', b: [2.2, 1.5], n: 'round', e: 1.1, lip: '#d8574a', dots: 1, neck: 'lace' },
	اختر: { lid: 0.3, m: 3, w: 20, j: 14, c: 68, s: '#d99a6a', h: 'grey', cut: 'low', b: [2.8, 1], n: 'hook', e: 0.95, lip: '#a85048', old: 2, neck: 'pin' },
	شهلا: { lid: 0.25, m: 1, g: 1, w: 19, j: 11, c: 69, s: '#f3c79c', h: 'black', cut: 'bob', b: [2.4, -2], n: 'small', e: 1.18, lip: '#d2343f', mole: 1, neck: 'pearls', ear: '#fff' },
	نیره: { lid: 0.15, m: 0, g: -1, w: 22, j: 16, c: 67, s: '#c98e60', h: 'dark', cut: 'braid', b: [3, 0.5], n: 'round', e: 1.05, lip: '#a33b35', neck: 'lace' },
	فروغ: { lid: 0.2, m: 3, g: 1, w: 18, j: 11, c: 69, s: '#efbd8d', h: 'dark', cut: 'part', b: [2.4, 2], n: 'long', e: 1.1, lip: '#b84a4a', neck: 'open' },
	ملیحه: { m: 0, w: 21, j: 15, c: 67, s: '#e9b78e', h: 'white', cut: 'waves', b: [2.4, 1.5], n: 'round', e: 1, lip: '#c85a5a', old: 2, neck: 'pearls', ear: '#f4c34a' },
	عفت: { lid: 0.35, m: 2, w: 22, j: 17, c: 68, s: '#eab98c', h: 'brown', cut: 'top', b: [3, -1.5], n: 'big', e: 0.95, lip: '#8a3430', old: 1, neck: 'pin' },
	زری: { m: 1, g: -1, w: 19, j: 12, c: 68, s: '#d59a68', h: 'sand', cut: 'tails', b: [2.4, 0.5], n: 'small', e: 1.18, lip: '#d8574a', dots: 1, neck: 'lace', ear: '#e2517a' },
};

/* Hair in two layers: what falls behind the head and what lies on it. Uneven outlines, one soft light at most: never a cap, never glasses. */
const curls = (g, c, list) => { list.forEach(([x, y, r]) => disc(g, x, y, r, r, c, 5.4)); list.forEach(([x, y, r]) => disc(g, x, y, r, r, c, 0)); };
const BACK = {
	waves: (g, c) => sh(g, c, 3, (p) => { p.moveTo(28, 34); p.bezierCurveTo(18, 42, 27, 48, 21, 56); p.bezierCurveTo(17, 66, 26, 74, 35, 70); p.lineTo(65, 70); p.bezierCurveTo(74, 74, 83, 66, 79, 56); p.bezierCurveTo(73, 48, 82, 42, 72, 34); p.closePath(); }),
	long: (g, c) => sh(g, c, 3, (p) => { p.moveTo(28, 34); p.bezierCurveTo(22, 56, 24, 74, 19, 88); p.lineTo(81, 88); p.bezierCurveTo(76, 74, 78, 56, 72, 34); p.closePath(); }),
	puff: (g, c) => curls(g, c, [[25, 40, 8], [22, 52, 8.5], [27, 63, 7.5], [75, 40, 8], [78, 52, 8.5], [73, 63, 7.5]]),
	braid: (g, c) => { sh(g, c, 3, (p) => { p.moveTo(28, 34); p.bezierCurveTo(23, 48, 26, 60, 32, 64); p.lineTo(68, 64); p.bezierCurveTo(74, 60, 77, 48, 72, 34); p.closePath(); }); [[26, 62, 6.4], [23.5, 71, 6], [23, 80, 5.4]].forEach(([x, y, r]) => disc(g, x, y, r, r * 0.86, c, 2.6)); poly(g, [19, 85, 27, 85, 25, 95, 20, 95], c, 2.4); seg(g, [19, 86, 27, 86], '#e2517a', 4); },
	part: (g, c) => sh(g, c, 3, (p) => { p.moveTo(29, 34); p.bezierCurveTo(23, 50, 27, 66, 21, 80); p.quadraticCurveTo(30, 80, 37, 72); p.lineTo(63, 72); p.quadraticCurveTo(70, 80, 79, 80); p.bezierCurveTo(73, 66, 77, 50, 71, 34); p.closePath(); }),
	low: (g, c) => { disc(g, 73, 62, 9.4, 8.6, c); g.beginPath(); g.arc(73, 62, 4.4, 0.4, 4.6); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.8; g.stroke(); },
	tails: (g, c) => { for (const m of [-1, 1]) { sh(g, c, 3, (p) => { p.moveTo(50 + m * 20, 50); p.bezierCurveTo(50 + m * 34, 50, 50 + m * 35, 70, 50 + m * 27, 80); p.bezierCurveTo(50 + m * 22, 74, 50 + m * 20, 64, 50 + m * 17, 60); p.closePath(); }); seg(g, [50 + m * 21, 52, 50 + m * 22, 58], '#e2517a', 4.4); } },
};
const FRONT = {
	side: (g, c) => { sh(g, c, 3, (p) => { p.moveTo(28, 43); p.bezierCurveTo(24, 20, 40, 15, 52, 16); p.bezierCurveTo(68, 16, 76, 25, 72, 43); p.lineTo(68, 36); p.bezierCurveTo(58, 35, 46, 34, 38, 25); p.bezierCurveTo(37, 31, 34, 35, 32, 36); p.closePath(); }); seg(g, [38, 25, 41, 19], 'rgba(0,0,0,.45)', 2); },
	bald: (g, c) => { for (const m of [-1, 1]) sh(g, c, 2.6, (p) => { p.moveTo(50 + m * 22, 50); p.bezierCurveTo(50 + m * 30, 44, 50 + m * 28, 32, 50 + m * 20, 30); p.bezierCurveTo(50 + m * 21, 36, 50 + m * 20, 42, 50 + m * 22, 50); }); },
	mop: (g, c) => { sh(g, c, 3, (p) => { p.moveTo(28, 44); p.lineTo(24, 36); p.lineTo(29, 34); p.lineTo(25, 24); p.lineTo(35, 24); p.lineTo(36, 13); p.lineTo(46, 19); p.lineTo(55, 10); p.lineTo(59, 19); p.lineTo(70, 16); p.lineTo(69, 25); p.lineTo(77, 29); p.lineTo(71, 35); p.lineTo(73, 44); p.lineTo(66, 34); p.lineTo(60, 38); p.lineTo(54, 31); p.lineTo(46, 38); p.lineTo(41, 31); p.lineTo(33, 37); p.closePath(); }); },
	quiff: (g, c) => { sh(g, c, 3, (p) => { p.moveTo(28, 45); p.bezierCurveTo(25, 32, 30, 28, 34, 27); p.bezierCurveTo(28, 12, 52, 6, 70, 13); p.bezierCurveTo(78, 18, 72, 28, 71, 30); p.lineTo(72, 45); p.lineTo(68, 35); p.bezierCurveTo(56, 30, 44, 34, 33, 36); p.closePath(); }); seg(g, [42, 25, 54, 18, 66, 19], 'rgba(255,255,255,.16)', 3); },
	curly: (g, c) => curls(g, c, [[30, 34, 6], [31, 25, 6.5], [39, 18, 7], [50, 15, 7.5], [61, 18, 7], [69, 25, 6.5], [70, 34, 6], [42, 27, 6], [56, 26, 6.5]]),
	middle: (g, c) => { sh(g, c, 3, (p) => { p.moveTo(50, 22); p.bezierCurveTo(44, 10, 24, 16, 27, 46); p.bezierCurveTo(33, 40, 35, 32, 50, 22); }); sh(g, c, 3, (p) => { p.moveTo(50, 22); p.bezierCurveTo(56, 10, 76, 16, 73, 46); p.bezierCurveTo(67, 40, 65, 32, 50, 22); }); },
	back: (g, c) => { sh(g, c, 3, (p) => { p.moveTo(28, 46); p.bezierCurveTo(21, 26, 34, 15, 50, 15); p.bezierCurveTo(66, 15, 79, 26, 72, 46); p.lineTo(69, 33); p.bezierCurveTo(62, 25, 56, 27, 50, 30); p.bezierCurveTo(44, 27, 38, 25, 31, 33); p.closePath(); }); seg(g, [50, 28, 50, 20], 'rgba(0,0,0,.2)', 1.8); seg(g, [43, 25, 41, 19], 'rgba(0,0,0,.2)', 1.8); seg(g, [57, 25, 59, 19], 'rgba(0,0,0,.2)', 1.8); },
	short: (g, c) => sh(g, c, 3, (p) => { p.moveTo(29, 42); p.lineTo(28, 30); p.bezierCurveTo(30, 17, 42, 16, 50, 16); p.bezierCurveTo(58, 16, 70, 17, 72, 30); p.lineTo(71, 42); p.lineTo(68, 33); p.lineTo(64, 28); p.lineTo(36, 28); p.lineTo(32, 33); p.closePath(); }),
	thin: (g, c) => { for (const m of [-1, 1]) sh(g, c, 2.6, (p) => { p.moveTo(50 + m * 22, 47); p.bezierCurveTo(50 + m * 27, 40, 50 + m * 26, 30, 50 + m * 19, 28); p.bezierCurveTo(50 + m * 20, 36, 50 + m * 20, 40, 50 + m * 22, 47); }); [[36, 25, 48, 17, 62, 21], [37, 28, 49, 21, 63, 25]].forEach((q) => { g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[2], q[3], q[4], q[5]); g.lineWidth = 2.6; g.lineCap = 'round'; g.strokeStyle = c; g.stroke(); }); },
	fringe: (g, c) => sh(g, c, 3, (p) => { p.moveTo(28, 46); p.bezierCurveTo(22, 22, 36, 14, 50, 14); p.bezierCurveTo(64, 14, 78, 22, 72, 46); p.lineTo(68, 37); p.lineTo(62, 32); p.lineTo(58, 36); p.lineTo(51, 31); p.lineTo(46, 36); p.lineTo(40, 32); p.lineTo(34, 37); p.closePath(); }),
	waves: (g, c) => { sh(g, c, 3, (p) => { p.moveTo(27, 48); p.bezierCurveTo(20, 34, 28, 18, 44, 17); p.bezierCurveTo(60, 12, 78, 22, 73, 48); p.bezierCurveTo(70, 44, 72, 38, 66, 36); p.bezierCurveTo(62, 28, 52, 32, 42, 24); p.bezierCurveTo(40, 34, 30, 36, 31, 44); p.closePath(); }); },
	long: (g, c) => { sh(g, c, 3, (p) => { p.moveTo(27, 52); p.bezierCurveTo(20, 22, 38, 14, 50, 14); p.bezierCurveTo(62, 14, 80, 22, 73, 52); p.lineTo(69, 35); p.lineTo(31, 35); p.closePath(); }); [40, 50, 60].forEach((x) => seg(g, [x, 33, x + (50 - x) * 0.16, 22], 'rgba(255,255,255,.14)', 2)); },
	puff: (g, c) => curls(g, c, [[29, 33, 6.4], [32, 24, 7], [41, 17, 7.6], [53, 15, 8], [64, 20, 7.4], [70, 30, 6.8], [44, 26, 6], [57, 26, 6]]),
	low: (g, c) => { sh(g, c, 3, (p) => { p.moveTo(28, 44); p.bezierCurveTo(24, 24, 38, 17, 50, 17); p.bezierCurveTo(62, 17, 76, 24, 72, 44); p.bezierCurveTo(68, 32, 60, 27, 50, 25); p.bezierCurveTo(40, 27, 32, 32, 28, 44); }); [[42, 25, 35, 32], [58, 25, 65, 32]].forEach((q) => seg(g, q, 'rgba(0,0,0,.25)', 1.8)); },
	bob: (g, c) => { sh(g, c, 3, (p) => { p.moveTo(33, 66); p.bezierCurveTo(24, 68, 20, 58, 23, 40); p.bezierCurveTo(24, 20, 38, 13, 51, 14); p.bezierCurveTo(68, 13, 78, 24, 78, 42); p.bezierCurveTo(80, 58, 76, 68, 67, 66); p.bezierCurveTo(72, 58, 72, 46, 69, 38); p.bezierCurveTo(60, 38, 48, 34, 40, 25); p.bezierCurveTo(37, 32, 32, 36, 30, 44); p.bezierCurveTo(29, 52, 30, 60, 33, 66); p.closePath(); }); seg(g, [40, 25, 43, 17], 'rgba(255,255,255,.3)', 1.8); [[60, 20, 72, 34, 74, 50], [50, 20, 62, 27, 70, 35]].forEach((q) => { g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[2], q[3], q[4], q[5]); g.strokeStyle = 'rgba(255,255,255,.17)'; g.lineWidth = 2; g.stroke(); }); },
	braid: (g, c) => sh(g, c, 3, (p) => { p.moveTo(27, 50); p.bezierCurveTo(22, 24, 36, 15, 52, 15); p.bezierCurveTo(70, 15, 77, 28, 73, 48); p.bezierCurveTo(70, 36, 64, 28, 58, 24); p.bezierCurveTo(48, 34, 36, 36, 27, 50); }),
	part: (g, c) => { sh(g, c, 3, (p) => { p.moveTo(56, 20); p.bezierCurveTo(42, 8, 22, 20, 27, 58); p.bezierCurveTo(31, 46, 34, 36, 56, 20); }); sh(g, c, 3, (p) => { p.moveTo(56, 20); p.bezierCurveTo(66, 12, 78, 24, 73, 56); p.bezierCurveTo(70, 44, 70, 32, 56, 20); }); },
	top: (g, c) => { curls(g, c, [[40, 13, 6.6], [50, 9, 7.4], [60, 13, 6.6]]); sh(g, c, 3, (p) => { p.moveTo(27, 45); p.bezierCurveTo(22, 24, 38, 16, 50, 16); p.bezierCurveTo(62, 16, 78, 24, 73, 45); p.bezierCurveTo(71, 34, 62, 29, 50, 29); p.bezierCurveTo(38, 29, 29, 34, 27, 45); }); },
	tails: (g, c) => sh(g, c, 3, (p) => { p.moveTo(28, 48); p.bezierCurveTo(22, 24, 36, 15, 50, 15); p.bezierCurveTo(64, 15, 78, 24, 72, 48); p.lineTo(67, 35); p.bezierCurveTo(60, 38, 54, 34, 50, 27); p.bezierCurveTo(46, 34, 40, 38, 33, 35); p.closePath(); }),
};

/** Shirt, tie, pearls…: small, light, never as big as a clue. */
function neck(g, f) {
	const t = f.tie;
	if (f.neck === 'tie' || f.neck === 'bow' || f.neck === 'open') {
		poly(g, [38, 74, 50, 96, 62, 74], '#f8f1e4', 2.4);
		if (f.neck === 'tie') { poly(g, [47, 80, 53, 80, 55, 104, 45, 104], t, 2); poly(g, [46, 76, 54, 76, 52.6, 82, 47.4, 82], t, 2); }
		if (f.neck === 'bow') poly(g, [50, 80, 41, 75, 41, 86, 50, 82, 59, 86, 59, 75], t, 2.2);
	} else if (f.neck === 'knit') { sh(g, t, 2.6, (c) => { c.moveTo(37, 75); c.quadraticCurveTo(50, 90, 63, 75); c.lineTo(63, 69); c.quadraticCurveTo(50, 80, 37, 69); c.closePath(); }); [43, 50, 57].forEach((x) => seg(g, [x, 76 + (x === 50 ? 3 : 0.6), x, 80 + (x === 50 ? 2 : 0)], 'rgba(22,18,15,.35)', 1.6)); } else if (f.neck === 'pearls') { sh(g, '#f8f1e4', 2.4, (c) => { c.moveTo(39, 75); c.quadraticCurveTo(50, 94, 61, 75); }); [[40, 77], [44, 81.4], [50, 83.4], [56, 81.4], [60, 77]].forEach(([x, y]) => disc(g, x, y, 2.5, 2.5, '#fff', 1.5)); } else if (f.neck === 'lace') { [[39, 78], [45, 83], [50, 85], [55, 83], [61, 78]].forEach(([x, y]) => disc(g, x, y, 4.2, 4, '#fbf4e4', 2)); poly(g, [40, 73, 50, 82, 60, 73], '#fbf4e4', 0); } else { poly(g, [40, 74, 50, 90, 60, 74], '#f8f1e4', 2.4); disc(g, 50, 84, 3.4, 3.4, '#f4c34a', 1.8); disc(g, 50, 84, 1.2, 1.2, '#c33c3c', 0); }
}
const NOSE = {
	small: (g) => seg(g, [49, 53.4, 51.4, 53.6], 'rgba(120,56,34,.75)', 2.2),
	round: (g, s) => { disc(g, 50, 52, 3.8, 3, s, 0); g.beginPath(); g.arc(50, 51.6, 3.8, 0.2, 2.95); g.strokeStyle = 'rgba(120,56,34,.75)'; g.lineWidth = 2; g.stroke(); },
	long: (g) => seg(g, [50.6, 45, 48, 54, 51.6, 54.6], 'rgba(120,56,34,.75)', 2),
	hook: (g) => { g.beginPath(); g.moveTo(51, 43); g.bezierCurveTo(54, 48, 47, 50, 47.4, 54); g.quadraticCurveTo(50, 56, 53, 54); g.strokeStyle = 'rgba(120,56,34,.75)'; g.lineWidth = 2; g.lineCap = 'round'; g.stroke(); },
	big: (g, s) => { disc(g, 50, 51.4, 5.2, 4, s, 0); g.beginPath(); g.ellipse(50, 51, 5.2, 4, 0, 0, Math.PI); g.strokeStyle = 'rgba(120,56,34,.75)'; g.lineWidth = 2.2; g.stroke(); },
};

export function mug(g, p, { sad = false, edge = 100, item = true } = {}) {
	const f = FACE[p.name] || FACE['سیروس'], hair = HAIR[f.h], W = f.w, scarf = p.hat === 'scarf', bare = p.hat === 'none', ey = 45;
	g.save();
	g.lineJoin = g.lineCap = 'round';
	if (!scarf && BACK[f.cut]) BACK[f.cut](g, hair);
	// the coat with its lapels, lit from one side
	sh(g, p.coat, 3, (c) => { c.moveTo(6, 106); c.bezierCurveTo(8, 86, 18, 80, 38, 73); c.lineTo(62, 73); c.bezierCurveTo(82, 80, 92, 86, 94, 106); c.closePath(); });
	sh(g, 'rgba(255,214,130,.2)', 0, (c) => { c.moveTo(66, 76); c.bezierCurveTo(82, 81, 90, 86, 92, 104); c.lineTo(76, 104); c.bezierCurveTo(76, 92, 74, 84, 66, 76); });
	box(g, 42, 60, 16, 19, 6, f.s);
	sh(g, 'rgba(110,50,30,.28)', 0, (c) => c.ellipse(50, 68, 8, 5, 0, 0, Math.PI));
	neck(g, f);
	for (const m of [-1, 1]) sh(g, p.coat, 2.4, (c) => { c.moveTo(50 + m * 12, 72); c.lineTo(50 + m * 21, 79); c.lineTo(50 + m * 15, 88); c.lineTo(50 + m * 4, 100); c.lineTo(50 + m * 2, 97); c.closePath(); });
	// the head
	if (!scarf) for (const m of [-1, 1]) { disc(g, 50 + m * (W + 0.6), ey + 3, 3.8, 5, f.s, 2.4); if (f.ear && p.woman) disc(g, 50 + m * (W + 1.4), ey + 10, 2.3, 2.8, f.ear, 1.5); }
	sh(g, f.s, 3, (c) => { c.moveTo(50 - W, 40); c.bezierCurveTo(50 - W, 13, 50 + W, 13, 50 + W, 40); c.bezierCurveTo(50 + W, 54, 50 + f.j + 2, f.c, 50, f.c); c.bezierCurveTo(50 - f.j - 2, f.c, 50 - W, 54, 50 - W, 40); });
	sh(g, 'rgba(255,220,150,.3)', 0, (c) => { c.moveTo(50 + W * 0.62, 25); c.bezierCurveTo(50 + W + 1, 32, 50 + W, 54, 50 + f.j * 0.5, f.c - 3); c.bezierCurveTo(50 + W * 0.66, 52, 50 + W * 0.72, 38, 50 + W * 0.62, 25); });
	for (const m of [-1, 1]) disc(g, 50 + m * W * 0.68, 54, 4, 2.6, p.woman ? 'rgba(230,80,90,.36)' : 'rgba(220,90,70,.26)', 0);
	if (f.dots) [[36, 51], [39, 53], [61, 53], [64, 51]].forEach(([x, y]) => disc(g, x, y, 0.95, 0.95, 'rgba(120,60,34,.8)', 0));
	if (f.old) for (const m of [-1, 1]) { seg(g, [50 + m * 11, ey + 8, 50 + m * 7, ey + 9.4], 'rgba(110,56,34,.45)', 1.5); if (f.old > 1) { seg(g, [50 + m * 7.6, 55, 50 + m * 9.6, 60], 'rgba(110,56,34,.5)', 1.6); if (!bare || f.cut === 'bald') seg(g, [50 + m * 2, 32.6, 50 + m * 8, 31.8], 'rgba(110,56,34,.35)', 1.4); } }
	// eyes with whites, like the witnesses
	for (const m of [-1, 1]) {
		const x = 50 + m * 8.6, r = f.e;
		disc(g, x, ey, 4.7 * r, 4.9 * r, '#fff', 1.7);
		disc(g, x + (f.g || 0.3) * 1.2, ey + (sad ? 1.4 : 0.6), 2.5 * r, 3 * r, INK, 0);
		disc(g, x + (f.g || 0.3) * 1.2 + 0.9, ey - 0.5, 0.9, 0.9, '#fff', 0);
		const lid = sad ? 0.5 : f.lid || 0, a = Math.asin(1 - lid);
		if (lid) sh(g, f.s, 1.7, (c) => { c.ellipse(x, ey, 4.7 * r, 4.9 * r, 0, Math.PI + a, -a); c.closePath(); });
		if (p.woman) { g.beginPath(); g.moveTo(x - 5.6 * r, ey - 1.6); g.quadraticCurveTo(x, ey - 7.8 * r, x + 5.6 * r, ey - 1.6); g.strokeStyle = INK; g.lineWidth = 2.4; g.stroke(); seg(g, [x + m * 5 * r, ey - 2.4, x + m * 7.6 * r, ey - 4.4], INK, 2); }
		const tilt = sad ? 3 : f.b[1];
		seg(g, [x - m * 4.6, ey - 9.4 * r - tilt * 0.5, x + m * 5, ey - 9 * r + tilt * 0.5], hair === HAIR.white ? '#b9b6b2' : f.h === 'sand' ? '#80552a' : hair, f.b[0]);
	}
	NOSE[f.n](g, f.s);
	const my = Math.min(f.c - 6, 62), lip = p.woman ? f.lip : '#84392f', lw = p.woman ? 3.4 : 2.5;
	g.beginPath();
	if (sad) { g.moveTo(44.6, my + 1.6); g.quadraticCurveTo(50, my - 2.4, 55.4, my + 1.6); } else if (f.m === 1) { g.moveTo(45.4, my + 0.8); g.quadraticCurveTo(51, my + 2, 56, my - 2); } else if (f.m === 2) { g.moveTo(45.4, my); g.lineTo(54.8, my); } else if (f.m === 3) { g.moveTo(46.4, my + 0.8); g.quadraticCurveTo(50.6, my - 1.8, 54.6, my + 0.6); } else { g.moveTo(44.4, my - 1.2); g.quadraticCurveTo(50, my + 3.4, 55.8, my - 1.2); }
	g.strokeStyle = lip; g.lineWidth = lw; g.stroke();
	if (f.mole) disc(g, 59.6, 57.4, 1.1, 1.1, INK, 0);

	/* ---- what the clues ask about ---- */
	if (p.stache) {
		// short and curled up at the ends, mouth and chin stay free: never a beard; mid grey for old men, white looked like teeth
		const c = { grey: '#8d909c', white: '#a9abb5', sand: '#8a5a26', red: '#7a3218' }[f.h] || '#2d1a13', y = my - 6;
		sh(g, c, 1.9, (q) => { q.moveTo(50, y + 0.6); q.bezierCurveTo(46, y - 1.8, 41, y + 2.6, 35.6, y - 2.6); q.bezierCurveTo(35.8, y + 5, 45, y + 5.6, 50, y + 3.4); q.bezierCurveTo(55, y + 5.6, 64.2, y + 5, 64.4, y - 2.6); q.bezierCurveTo(59, y + 2.6, 54, y - 1.8, 50, y + 0.6); });
	}
	if (bare) FRONT[f.cut](g, hair);
	else if (!scarf && f.cut !== 'bald') for (const m of [-1, 1]) sh(g, hair, 2.2, (c) => { c.moveTo(50 + m * (W + 1.6), 33); c.lineTo(50 + m * (W + 1.4), p.woman ? 52 : 46); c.quadraticCurveTo(50 + m * (W - 3.4), 42, 50 + m * (W - 5), 33); c.closePath(); });
	else if (!scarf) for (const m of [-1, 1]) sh(g, hair, 2.2, (c) => { c.moveTo(50 + m * W, 48); c.quadraticCurveTo(50 + m * (W + 5), 40, 50 + m * (W + 0.6), 32); c.lineTo(50 + m * (W - 2), 34); c.closePath(); });
	if (p.glasses) {
		for (const m of [-1, 1]) { seg(g, [50 + m * 17, ey - 1, 50 + m * (W + 0.6), ey - 2.4], INK, 2.8); disc(g, 50 + m * 9, ey, 8.6, 8.2, 'rgba(210,238,255,.34)', 3.2); seg(g, [50 + m * 9 - 4.4, ey - 1.6, 50 + m * 9 - 1.6, ey - 5], 'rgba(255,255,255,.85)', 1.8); }
		seg(g, [48.8, ey - 1, 51.2, ey - 1], INK, 3);
	}
	if (p.hat === 'brim') {
		disc(g, 50, 30, 35, 6.6, p.hatC);
		sh(g, p.hatC, 3, (c) => { c.moveTo(31, 28); c.bezierCurveTo(29, 4, 40, 5, 50, 9); c.bezierCurveTo(60, 5, 71, 4, 69, 28); c.quadraticCurveTo(50, 33, 31, 28); });
		sh(g, 'rgba(255,220,150,.22)', 0, (c) => { c.moveTo(60, 8); c.bezierCurveTo(69, 6, 68, 20, 67, 26); c.lineTo(61, 27); c.closePath(); });
		sh(g, INK, 0, (c) => { c.moveTo(30.6, 22); c.quadraticCurveTo(50, 28, 69.4, 22); c.lineTo(69, 28); c.quadraticCurveTo(50, 33.4, 31, 28); c.closePath(); });
	}
	if (p.hat === 'cap') {
		sh(g, p.hatC, 3, (c) => { c.moveTo(27, 33); c.bezierCurveTo(24, 6, 76, 6, 73, 33); c.quadraticCurveTo(50, 27, 27, 33); });
		sh(g, 'rgba(255,220,150,.22)', 0, (c) => { c.moveTo(60, 13); c.bezierCurveTo(71, 17, 72, 25, 71, 30); c.quadraticCurveTo(66, 29, 62, 28.6); c.closePath(); });
		[[50, 13, 50, 28], [50, 13, 37, 29.4], [50, 13, 63, 29.4]].forEach((q) => seg(g, q, 'rgba(22,18,15,.4)', 1.8));
		disc(g, 50, 12.4, 3, 2, p.hatC, 2.2);
		sh(g, p.hatC, 3, (c) => { c.moveTo(56, 30); c.bezierCurveTo(40, 25, 16, 28, 13, 37); c.bezierCurveTo(26, 41, 44, 37, 56, 34); c.closePath(); });
	}
	if (scarf) {
		seg(g, [40, 27, 47, 25, 50, 27], hair, 5);
		sh(g, p.hatC, 3, (c) => { c.moveTo(50, 13); c.bezierCurveTo(82, 13, 82, 52, 68, 79); c.lineTo(55, 73); c.bezierCurveTo(74, 60, 75, 30, 50, 26); c.bezierCurveTo(25, 30, 26, 60, 45, 73); c.lineTo(32, 79); c.bezierCurveTo(18, 52, 18, 13, 50, 13); });
		sh(g, 'rgba(255,220,150,.2)', 0, (c) => { c.moveTo(62, 17); c.bezierCurveTo(79, 26, 78, 52, 68, 74); c.lineTo(64, 72); c.bezierCurveTo(74, 52, 74, 32, 62, 17); });
		for (const [x, y] of [[36, 21], [50, 18.5], [64, 21], [26, 34], [74, 34], [25, 50], [75, 50], [31, 65], [69, 65]]) disc(g, x, y, 2.3, 2.3, 'rgba(255,255,255,.88)', 0);
		poly(g, [50, 73, 37, 78, 40, 87, 50, 78, 60, 87, 63, 78], p.hatC, 2.6);
		disc(g, 50, 75.6, 3.4, 3, p.hatC, 2.2);
	}
	if (item && p.item !== 'none') {
		const z = p.item === 'flower' ? 1.05 : 1.15;
		g.save();
		g.translate(Math.min(edge, 122) - 40 * z - 1, 99 - 40 * z);
		g.scale(z, z);
		icon(g, p.item);
		g.restore();
	}
	g.restore();
}
