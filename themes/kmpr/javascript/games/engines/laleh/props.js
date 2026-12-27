/** «معماهای خاله ریزبین»: the stolen things (100×100 box), what the paper writes about them, and the small clue pictures. */
import { box, disc, poly, seg, text, INK } from '../cine-kit.js';
import { fa } from '../../lib/util.js';
import { COATS } from '../cine-people.js';

const sh = (g, fill, w, f) => { g.beginPath(); f(g); if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(); } };

/** t: thing, head: headline of the paper, why: what the culprit says. */
export const LOOT = [
	{ t: 'گرامافون تئاتر', head: 'گرامافون دوباره خواند!', why: 'فقط می‌خواستم یک شب برای خودم بخواند.', d(g) { sh(g, '#e0a63a', 4, (c) => { c.moveTo(46, 58); c.bezierCurveTo(40, 44, 26, 40, 14, 14); c.bezierCurveTo(36, 2, 70, 2, 88, 22); c.bezierCurveTo(74, 34, 60, 42, 56, 60); c.closePath(); }); sh(g, '#a8701c', 3, (c) => c.ellipse(51, 17, 37, 11, 0.1, 0, 7)); box(g, 18, 66, 64, 24, 3, '#8a4f2a', 4); disc(g, 50, 64, 27, 6, '#1f1b22'); disc(g, 50, 63, 8, 2.4, '#c33c3c', 2); seg(g, [82, 78, 92, 78, 92, 70], INK, 4); } },
	{ t: 'تاج نمایش شاه‌پری', head: 'تاج به سر شاه‌پری برگشت', why: 'فکر کردم طلاست؛ مقوا بود!', d(g) { sh(g, '#f4c34a', 4, (c) => { c.moveTo(16, 80); c.lineTo(10, 32); c.lineTo(30, 52); c.lineTo(50, 18); c.lineTo(70, 52); c.lineTo(90, 32); c.lineTo(84, 80); c.closePath(); }); box(g, 14, 72, 72, 14, 2, '#d99a22', 4); disc(g, 50, 79, 5, 4.4, '#c33c3c', 2.4); disc(g, 30, 79, 4, 3.6, '#2f8fd0', 2); disc(g, 70, 79, 4, 3.6, '#2f9e6b', 2); [[10, 30], [50, 15], [90, 30]].forEach(([x, y]) => disc(g, x, y, 5, 5, '#fff', 3)); } },
	{ t: 'صندوق بلیت‌ها', head: 'صندوق بلیت‌ها سر جایش نشست', why: 'بلیت تمام شده بود، من هم فیلم را ندیده بودم.', d(g) { poly(g, [58, 10, 84, 20, 74, 46, 48, 36], '#f7d67a', 3.4); poly(g, [30, 14, 54, 10, 58, 36, 34, 40], '#f59ab0', 3.4); box(g, 12, 38, 76, 50, 3, '#a8283c', 4); box(g, 12, 38, 76, 14, 2, '#c83a50', 3.4); box(g, 42, 46, 16, 18, 2, '#f4c34a', 3.4); disc(g, 50, 53, 3, 3, INK, 0); seg(g, [50, 54, 50, 59], INK, 2.6); } },
	{ t: 'ساعت جیبی کارگردان', head: 'ساعت کارگردان راه افتاد', why: 'همیشه دیر می‌رسیدم، ساعت لازم داشتم.', d(g) { seg(g, [50, 20, 66, 8, 84, 14, 92, 34], INK, 6); seg(g, [50, 20, 66, 8, 84, 14, 92, 34], '#e0a63a', 3); box(g, 43, 14, 14, 13, 3, '#e0a63a', 3.4); disc(g, 50, 58, 34, 34, '#e0a63a', 4); disc(g, 50, 58, 25, 25, '#fdf6e3', 3); [0, 1, 2, 3].forEach((i) => seg(g, [50 + Math.cos(i * 1.571) * 18, 58 + Math.sin(i * 1.571) * 18, 50 + Math.cos(i * 1.571) * 21, 58 + Math.sin(i * 1.571) * 21], INK, 3)); seg(g, [50, 42, 50, 58, 62, 64], INK, 4); } },
	{ t: 'پرده مخمل سالن', head: 'پرده مخمل بالا رفت', why: 'برای عروسی خواهرم پرده می‌خواستم.', d(g) { box(g, 6, 10, 88, 9, 3, '#e0a63a', 4); sh(g, '#a8283c', 4, (c) => { c.moveTo(12, 19); c.lineTo(88, 19); c.lineTo(84, 86); c.quadraticCurveTo(74, 80, 66, 88); c.quadraticCurveTo(58, 80, 50, 88); c.quadraticCurveTo(42, 80, 34, 88); c.quadraticCurveTo(26, 80, 16, 86); c.closePath(); }); [28, 42, 58, 72].forEach((x) => seg(g, [x, 22, x + (x - 50) * -0.08, 80], '#76192a', 4)); seg(g, [14, 54, 50, 62, 86, 54], INK, 8); seg(g, [14, 54, 50, 62, 86, 54], '#f4c34a', 4); } },
	{ t: 'دست‌نویس نمایش', head: 'صفحه آخر نمایش پیدا شد', why: 'می‌خواستم بدانم آخرش چه می‌شود.', d(g) { g.save(); g.translate(50, 52); g.rotate(-0.1); box(g, -28, -38, 62, 76, 2, '#d8c9a4', 4); box(g, -34, -34, 62, 76, 2, '#fdf6e3', 4); [-22, -11, 0, 11, 22].forEach((y, i) => seg(g, [-24 + (i === 4 ? 22 : 0), y, 18, y], '#8b7a5c', 3)); seg(g, [-34, 30, 28, 30], '#c33c3c', 0.01); disc(g, -18, 28, 7, 7, '#c33c3c', 3); g.restore(); seg(g, [90, 14, 66, 60], INK, 8); seg(g, [90, 14, 68, 56], '#2f8fd0', 4); } },
	{ t: 'گردنبند خواننده', head: 'گردنبند به گردن خواننده برگشت', why: 'توی ویترین گریه می‌کرد، دلم سوخت.', d(g) { sh(g, null, 0, () => {}); g.beginPath(); g.arc(50, 34, 34, 0.1, Math.PI - 0.1); g.strokeStyle = INK; g.lineWidth = 7; g.stroke(); g.strokeStyle = '#f4c34a'; g.lineWidth = 3.4; g.stroke(); [0.5, 0.95, 2.2, 2.65].forEach((a) => disc(g, 50 + Math.cos(a) * 34, 34 + Math.sin(a) * 34, 6, 6, '#fff', 3)); poly(g, [50, 58, 66, 72, 50, 94, 34, 72], '#2f9ed0', 4); poly(g, [50, 58, 58, 72, 50, 94, 42, 72], '#8fdcf5', 2); } },
	{ t: 'تار استاد', head: 'تار استاد کوک شد', why: 'همسایه بالا بودم؛ یک شب خواب راحت می‌خواستم.', d(g) { g.save(); g.translate(50, 50); g.rotate(0.62); box(g, -4, -56, 8, 60, 1, '#5a3420', 3.4); box(g, -7, -60, 14, 14, 2, '#8a4f2a', 3.4); disc(g, 0, 10, 15, 13, '#c9853c', 4); disc(g, 0, 32, 20, 17, '#c9853c', 4); disc(g, 0, 10, 9, 7.6, '#f7ecd2', 2.4); disc(g, 0, 32, 13, 11, '#f7ecd2', 2.4); [-2, 0, 2].forEach((x) => seg(g, [x, -52, x, 40], '#6e5a4a', 0.9)); box(g, -7, 36, 14, 4, 1, INK, 0); g.restore(); } },
	{ t: 'عروسک خیمه‌شب‌بازی', head: 'عروسک از بند آزاد شد', why: 'خودش گفت مرا ببر. به خدا!', d(g) { seg(g, [50, 8, 30, 58], '#8b8580', 2); seg(g, [50, 8, 70, 58], '#8b8580', 2); seg(g, [50, 8, 50, 26], '#8b8580', 2); seg(g, [32, 8, 68, 8], INK, 8); seg(g, [32, 8, 68, 8], '#c98f4e', 4); seg(g, [44, 74, 40, 92], INK, 9); seg(g, [56, 74, 60, 92], INK, 9); seg(g, [42, 56, 28, 62], INK, 9); seg(g, [58, 56, 72, 62], INK, 9); poly(g, [40, 50, 60, 50, 68, 80, 32, 80], '#2f9e6b', 4); disc(g, 50, 38, 13, 13, '#f3c79c', 4); poly(g, [36, 34, 50, 14, 64, 34], '#c33c3c', 3.4); disc(g, 45, 39, 2, 2.4, INK, 0); disc(g, 55, 39, 2, 2.4, INK, 0); seg(g, [45, 45, 50, 47, 55, 45], '#a33b35', 2.4); } },
	{ t: 'کلید اتاق گریم', head: 'در اتاق گریم باز شد', why: 'خودم آن تو جا مانده بودم!', d(g) { g.save(); g.translate(50, 50); g.rotate(-0.75); disc(g, -26, 0, 18, 18, '#f4c34a', 4); disc(g, -26, 0, 8, 8, '#4a2c50', 3.4); box(g, -8, -5, 50, 10, 2, '#f4c34a', 4); box(g, 24, 4, 7, 14, 1, '#f4c34a', 3.4); box(g, 35, 4, 7, 11, 1, '#f4c34a', 3.4); g.restore(); poly(g, [60, 66, 84, 62, 90, 82, 66, 88], '#fdf6e3', 3); } },
];

/** Pictures of the atoms, 40×40 box. */
const ART = {
	brim(g) { disc(g, 20, 27, 17, 4.6, '#8a4b6a', 2.6); box(g, 10.5, 9, 19, 18, 5, '#8a4b6a', 2.6); g.fillStyle = INK; g.fillRect(11.5, 20, 17, 3); },
	cap(g) { sh(g, '#c08a3e', 2.6, (c) => { c.arc(22, 25, 13, Math.PI, 0); c.closePath(); }); poly(g, [9, 25, 3, 30, 21, 29, 25, 25], '#c08a3e', 2.4); },
	scarf(g) { sh(g, '#5d7a4a', 2.6, (c) => { c.moveTo(20, 5); c.bezierCurveTo(38, 5, 36, 26, 31, 36); c.lineTo(9, 36); c.bezierCurveTo(4, 26, 2, 5, 20, 5); }); disc(g, 20, 20, 7.6, 9, '#f2c49b', 2.2); },
	glasses(g) { disc(g, 12, 21, 7.4, 7.2, '#dff3ff', 3); disc(g, 28, 21, 7.4, 7.2, '#dff3ff', 3); seg(g, [19, 20, 21, 20], INK, 3); seg(g, [4, 19, 2, 15], INK, 2.6); seg(g, [36, 19, 38, 15], INK, 2.6); },
	stache(g) { sh(g, '#4a2c1a', 2, (c) => { c.moveTo(20, 18); c.bezierCurveTo(14, 12, 8, 24, 2, 15); c.bezierCurveTo(2, 29, 15, 29, 20, 23); c.bezierCurveTo(25, 29, 38, 29, 38, 15); c.bezierCurveTo(32, 24, 26, 12, 20, 18); }); },
	flower(g) { seg(g, [20, 22, 20, 38], '#2f8f4e', 3.4); for (let i = 0; i < 5; i++) disc(g, 20 + Math.cos(i * 1.257 - 1.57) * 7.4, 15 + Math.sin(i * 1.257 - 1.57) * 7.4, 5, 5, '#ff6b8b', 2); disc(g, 20, 15, 4, 4, '#ffd23f', 1.8); },
	umbrella(g) { seg(g, [20, 20, 20, 33, 25, 35, 27, 31], INK, 3); sh(g, '#e24b4b', 2.6, (c) => { c.arc(20, 21, 16, Math.PI, 0); c.quadraticCurveTo(30, 16, 25.4, 21); c.quadraticCurveTo(20, 16, 14.6, 21); c.quadraticCurveTo(9, 16, 4, 21); }); },
	bag(g) { g.beginPath(); g.arc(20, 14, 6.5, Math.PI, 0); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); box(g, 5, 14, 30, 20, 3, '#b5713a', 2.6); seg(g, [6, 22, 34, 22], INK, 1.8); box(g, 17, 20, 6, 5, 1, '#f4c34a', 1.6); },
	cinema(g) { box(g, 4, 15, 32, 20, 2, '#3b4a78', 2.6); g.save(); g.translate(4, 14); g.rotate(-0.22); box(g, 0, -6, 32, 7, 1, '#f7f1e2', 2.4); [6, 14, 22].forEach((x) => seg(g, [x, -5, x + 4, 0], INK, 3)); g.restore(); },
	cafe(g) { box(g, 7, 14, 20, 17, 4, '#f7f1e2', 2.6); g.beginPath(); g.arc(28, 21, 5, -1.4, 1.5); g.strokeStyle = INK; g.lineWidth = 2.8; g.stroke(); disc(g, 17, 35, 14, 2.8, '#f7f1e2', 2.2); seg(g, [13, 10, 15, 7, 13, 4], '#8b7a5c', 2); seg(g, [20, 10, 22, 7, 20, 4], '#8b7a5c', 2); },
	stage(g) { sh(g, '#f4c34a', 2.6, (c) => { c.moveTo(6, 8); c.quadraticCurveTo(20, 13, 34, 8); c.quadraticCurveTo(36, 30, 20, 36); c.quadraticCurveTo(4, 30, 6, 8); }); disc(g, 14, 18, 2.6, 2, INK, 0); disc(g, 26, 18, 2.6, 2, INK, 0); sh(g, '#7a2036', 0, (c) => { c.moveTo(12, 24); c.quadraticCurveTo(20, 34, 28, 24); c.closePath(); }); },
	garage(g) { sh(g, '#4f8f7a', 2.6, (c) => { c.moveTo(3, 28); c.lineTo(4, 20); c.lineTo(11, 19); c.lineTo(15, 11); c.lineTo(27, 11); c.lineTo(31, 19); c.lineTo(37, 21); c.lineTo(37, 28); c.closePath(); }); box(g, 16, 14, 10, 6, 1, '#dff3ff', 1.8); disc(g, 11, 29, 4.6, 4.6, '#2a2422', 2.2); disc(g, 29, 29, 4.6, 4.6, '#2a2422', 2.2); },
	coat(g, c) { poly(g, [13, 5, 27, 5, 37, 13, 33, 22, 30, 19, 30, 36, 10, 36, 10, 19, 7, 22, 3, 13], c, 2.6); poly(g, [15, 5, 20, 14, 25, 5], '#f8f1e4', 2); seg(g, [20, 15, 20, 35], INK, 1.8); },
	clock(g, a, b) { disc(g, 20, 20, 16, 16, '#fdf6e3', 3); if (b) text(g, b, 20, 21, 17, INK); else seg(g, [20, 11, 20, 20, 27, 24], INK, 3); if (a) poly(g, a > 0 ? [40, 13, 40, 27, 32, 20] : [0, 13, 0, 27, 8, 20], '#c33c3c', 1.6); },
};
/** One clue picture in a 40×40 box; crossed when `yes` is false. */
export function icon(g, id, yes = true) {
	if (COATS[id]) ART.coat(g, COATS[id][0]);
	else if (/^after/.test(id)) ART.clock(g, -1, fa(+id.slice(5)));
	else if (/^before/.test(id)) ART.clock(g, 1, fa(+id.slice(6)));
	else if (id === 'late' || id === 'early') ART.clock(g, id === 'late' ? -1 : 1);
	else ART[id](g);
	if (!yes) { seg(g, [5, 35, 35, 5], '#fff', 7); seg(g, [5, 35, 35, 5], '#d11f3a', 4); }
}
/** The picture of a clue on a canvas that is `w`×`h` css px: one picture, or two side by side. */
export function cluePic(cv, pics) {
	const w = cv.clientWidth || 40, h = cv.clientHeight || 40, g = cv.getContext('2d');
	cv.width = w * 2; cv.height = h * 2;
	const n = pics.length, z = Math.min((w * 2) / (n * 42), (h * 2) / 42);
	g.setTransform(z, 0, 0, z, w - (n * 42 * z) / 2 + z, h - 20 * z);
	pics.forEach(([id, yes]) => { icon(g, id, yes); g.translate(42, 0); });
}
