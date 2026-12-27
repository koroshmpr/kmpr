/**
 * «معماهای خاله ریزبین»: the witnesses of the street: figure (100×160 box, feet at y 156) and voice. `%` in a line = the clue.
 * hi = when asked what they know, say = a sure clue, may = «یا … یا …», mix = one half of it is wrong.
 */
import { box, disc, poly, seg, INK } from '../cine-kit.js';

export const CAST = {
	constable: { n: 'پاسبان', hi: 'بفرمایید! گزارشم آماده است.', say: ['گزارش می‌کنم: %. تمام!', 'با همین دو چشم دیدم. %.', 'توی دفترم نوشته‌ام: %.'], may: 'سوت زدم، دوید! %.', mix: 'دفترم خیس شده! %.' },
	coach: { n: 'درشکه‌چی', hi: 'هش! وایسا حیوان... جانم؟', say: ['اسبم رم کرد، ولی دیدم: %.', 'از جلوی درشکه‌ام رد شد. %.', 'کرایه هم نداد! %.'], may: 'پشت یال اسب بود، درست ندیدم. %.', mix: 'بین این همه مسافر قاتی کرده‌ام. %.' },
	cafe: { n: 'کافه‌چی', hi: 'اول یک چای بریزم؟', say: ['چایش را نخورده رفت! %.', 'سینی از دستم افتاد وقتی دیدمش. %.', 'سر میز کنار پنجره بود. %.'], may: 'بخار سماور جلوی چشمم بود. %.', mix: 'سفارش‌ها را هم قاتی می‌کنم، چه برسد به این! %.' },
	ticket: { n: 'بلیت‌فروش', hi: 'بلیت می‌خواهی یا خبر؟', say: ['از پشت گیشه همه را می‌بینم. %.', 'بلیت نخرید، فقط سرک کشید. %.', 'پول خرد هم نداشت! %.'], may: 'از سوراخ گیشه همین‌قدر پیدا بود: %.', mix: 'صف شلوغ بود، حواسم پرت شد. %.' },
	photo: { n: 'عکاس', hi: 'تکان نخور... خب، بپرس.', say: ['توی کادرم افتاده بود: %.', 'فلاش زدم و دیدم: %.', 'چشمم از دوربین دقیق‌تر است. %.'], may: 'عکسش تار شد. %.', mix: 'دو تا عکس روی هم افتاده! %.' },
	flower: { n: 'گل‌فروش', hi: 'یک شاخه مریم ببر، بعد بپرس.', say: ['سطل گلم را انداخت و رفت! %.', 'گل که نخرید، ولی دیدم: %.', 'یادم نمی‌رود. %.'], may: 'سرم توی دسته‌گل بود، مادر. %.', mix: 'پیری است و هزار خیال! %.' },
	shoe: { n: 'واکسی', hi: 'واکس بزنم آقا؟ نه؟ خب بپرس.', say: ['من اول کفش را می‌بینم، بعد بالا را. %.', 'کفشش گلی بود! %.', 'به جان این فرچه راست می‌گویم: %.'], may: 'از این پایین همین را دیدم: %.', mix: 'دو نفر با هم رد شدند، قاتی شد. %.' },
	singer: { n: 'خواننده', hi: 'وسط تمرین آوازم هستم، عزیزم!', say: ['صدایم گرفت وقتی دیدمش. %.', 'از پنجره اتاق گریم دیدم. %.', 'چه بی‌ذوق هم بود! %.'], may: 'نور صحنه توی چشمم بود. %.', mix: 'شعر را هم گاهی جابه‌جا می‌خوانم! %.' },
	news: { n: 'روزنامه‌فروش', hi: 'فوق‌العاده! فوق‌العاده! چی؟', say: ['تیتر اول فردا: %!', 'خبر داغ دارم: %.', 'یک روزنامه هم نخرید! %.'], may: 'هنوز خبرش تأیید نشده: %.', mix: 'چاپخانه غلط زده! %.' },
	sweeper: { n: 'رفتگر', hi: 'پایت را بردار، جارو کنم... بگو.', say: ['خیابان خلوت بود، خوب دیدم. %.', 'ردش را جارو نکردم! %.', 'از کنار جوی رد شد. %.'], may: 'گرد و خاک بود، بابا جان. %.', mix: 'خوابم می‌آید، یکی‌اش یادم رفته. %.' },
};

const O = (g, w = 3) => { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(); };
const path = (g, fill, w, f) => { g.beginPath(); f(g); if (fill) { g.fillStyle = fill; g.fill(); } if (w) O(g, w); };
const arm = (g, p, c, hand) => { seg(g, p, INK, 14); seg(g, p, c, 8.5); disc(g, p[p.length - 2], p[p.length - 1], 5, 5, hand, 2.4); };

/** o: { kid, skin, coat, trim, legs, skirt, hair, eyes…}; talk 0…1 = open mouth, look −1…1 = where the eyes go. */
function body(g, o) {
	const top = 66, hip = o.kid ? 112 : 116;
	if (o.skirt) path(g, o.skirt, 3, (c) => { c.moveTo(38, 98); c.bezierCurveTo(34, 124, 26, 138, 24, 150); c.lineTo(76, 150); c.bezierCurveTo(74, 138, 66, 124, 62, 98); c.closePath(); });
	else {
		box(g, 34, hip - 8, 14, 40, 3, o.legs || '#2c3040');
		box(g, 52, hip - 8, 14, 40, 3, o.legs || '#2c3040');
	}
	path(g, '#1c1512', 2.5, (c) => { c.ellipse(39, 153, 11, 5, 0, 0, 7); });
	path(g, '#1c1512', 2.5, (c) => { c.ellipse(62, 153, 11, 5, 0, 0, 7); });
	const long = o.long ? 134 : hip;
	path(g, o.coat, 3, (c) => { c.moveTo(39, top); c.quadraticCurveTo(28, top + 2, 27, top + 14); c.lineTo(o.long ? 26 : 30, long); c.lineTo(o.long ? 74 : 70, long); c.lineTo(73, top + 14); c.quadraticCurveTo(72, top + 2, 61, top); c.closePath(); });
	// light of the lamp on one side
	path(g, 'rgba(255,214,130,.2)', 0, (c) => { c.moveTo(62, top + 2); c.quadraticCurveTo(70, top + 4, 71, top + 14); c.lineTo(o.long ? 72 : 68, long - 2); c.lineTo(61, long - 2); c.closePath(); });
}
function head(g, o, { talk = 0, look = 0, up = 0 }) {
	const y = 40, ex = look * 3.2;
	if (o.back) o.back(g);
	box(g, 43, 54, 14, 15, 5, o.skin);
	if (!o.noEars) { disc(g, 30, y + 2, 4, 5, o.skin, 2.5); disc(g, 70, y + 2, 4, 5, o.skin, 2.5); }
	path(g, o.skin, 3, (c) => { c.moveTo(30, 34); c.bezierCurveTo(30, 12, 70, 12, 70, 34); c.bezierCurveTo(71, 52, 62, 63, 50, 63); c.bezierCurveTo(38, 63, 29, 52, 30, 34); });
	path(g, 'rgba(255,214,130,.28)', 0, (c) => { c.moveTo(62, 21); c.bezierCurveTo(71, 27, 71, 50, 58, 60); c.bezierCurveTo(65, 48, 66, 34, 62, 21); });
	if (o.hairF) o.hairF(g);
	for (const x of [41, 59]) {
		disc(g, x + ex, y, 5, 5.6, '#fff', 1.8);
		disc(g, x + ex * 1.7, y + 0.6, 2.6, 3.2, INK, 0);
		disc(g, x + ex * 1.7 + 0.9, y - 0.6, 0.9, 0.9, '#fff', 0);
		if (o.lid) path(g, o.skin, 1.8, (c) => { const a = Math.asin(1 - o.lid); c.ellipse(x + ex, y, 5, 5.6, 0, Math.PI + a, -a); c.closePath(); });
		if (o.lash) seg(g, [x + ex - 6, y - 3, x + ex, y - 6.2, x + ex + 6, y - 3], INK, 2.4);
		seg(g, [x - 5 + ex * 0.4, y - 9 - up + (x < 50 ? -1 : 1), x + 5 + ex * 0.4, y - 9 - up + (x < 50 ? 1 : -1)], o.brow || o.hair || INK, 3);
	}
	disc(g, 33, 49, 4, 2.6, 'rgba(230,90,80,.35)', 0);
	disc(g, 67, 49, 4, 2.6, 'rgba(230,90,80,.35)', 0);
	path(g, o.nose || 'rgba(190,100,70,.55)', 1.8, (c) => c.ellipse(50 + ex, 47, o.kid ? 3 : 4, 3.4, 0, 0, 7));
	if (talk > 0.1) path(g, '#6d1f22', 2.2, (c) => c.ellipse(50 + ex * 0.6, 56, 5.5, 1.4 + talk * 3.6, 0, 0, 7));
	else seg(g, [45 + ex * 0.6, 55, 50 + ex * 0.6, 56.6, 55 + ex * 0.6, 55], o.lips || '#8a3430', o.lips ? 3.4 : 2.6);
	if (o.face) o.face(g, ex);
	if (o.hat) o.hat(g);
}
const curly = (c, x = 50) => (g) => path(g, c, 1.8, (p) => { p.moveTo(x, 50); p.bezierCurveTo(x - 6, 47, x - 15, 50, x - 18, 45); p.bezierCurveTo(x - 17, 55, x - 6, 55, x, 52); p.bezierCurveTo(x + 6, 55, x + 17, 55, x + 18, 45); p.bezierCurveTo(x + 15, 50, x + 6, 47, x, 50); });
const cap = (c, band) => (g) => { path(g, c, 3, (p) => { p.moveTo(28, 28); p.bezierCurveTo(22, 14, 34, 7, 50, 7); p.bezierCurveTo(66, 7, 78, 14, 72, 28); p.closePath(); }); if (band) box(g, 29, 23, 42, 8, 2, band, 2.4); path(g, '#1a1716', 2.4, (p) => { p.moveTo(30, 31); p.quadraticCurveTo(50, 26, 70, 31); p.quadraticCurveTo(50, 40, 30, 31); }); };
const flat = (c) => (g) => { path(g, c, 3, (p) => { p.moveTo(27, 30); p.bezierCurveTo(24, 10, 52, 5, 70, 15); p.bezierCurveTo(78, 20, 76, 28, 72, 30); p.closePath(); }); path(g, c, 3, (p) => { p.moveTo(27, 29); p.quadraticCurveTo(14, 30, 15, 35); p.quadraticCurveTo(32, 38, 48, 30); p.closePath(); }); };

const FIG = {
	constable(g, m) {
		const o = { skin: '#e3a877', lid: 0.3, coat: '#2f4a86', legs: '#233461', hair: '#2a1b14', face: curly('#2a1b14') };
		body(g, o);
		arm(g, [31, 76, 22, 92, 27, 108], o.coat, '#f3f0e6');
		seg(g, [27, 104, 20, 134], INK, 8); seg(g, [27, 104, 20, 134], '#7a4b2a', 4);
		box(g, 29, 100, 42, 7, 1, '#1c1512', 2.4); box(g, 45, 99, 10, 9, 1, '#f4c34a', 2.2);
		[76, 84, 92].forEach((y) => disc(g, 50, y, 2.2, 2.2, '#f4c34a', 1.4));
		box(g, 27, 67, 12, 5, 1, '#f4c34a', 2); box(g, 61, 67, 12, 5, 1, '#f4c34a', 2);
		// one hand up: a white glove at the whistle when he talks
		arm(g, m.talk ? [69, 76, 82, 78, 74, 62] : [69, 76, 78, 92, 72, 106], o.coat, '#f3f0e6');
		head(g, { ...o, hat: (c) => { cap('#2f4a86', '#a92f3a')(c); disc(c, 50, 17, 5, 5, '#f4c34a', 2.2); } }, m);
	},
	coach(g, m) {
		const o = { skin: '#d59a68', lid: 0.45, coat: '#7b4a2c', legs: '#3d3029', long: true, hair: '#6e6a66' };
		body(g, o);
		poly(g, [43, 67, 50, 96, 57, 67], '#d8c08a', 2.4); poly(g, [40, 65, 50, 74, 60, 65, 56, 82, 48, 78], '#b03a34', 2.4);
		seg(g, [46, 104, 46, 130], 'rgba(22,18,15,.4)', 2);
		arm(g, [31, 76, 24, 94, 30, 108], o.coat, o.skin);
		path(g, null, 0, (c) => { c.moveTo(80, 104); c.lineTo(88, 34); c.quadraticCurveTo(92, 14, 80, 20); c.quadraticCurveTo(70, 26, 82, 40); }); O(g, 6); g.strokeStyle = '#c98f4e'; g.lineWidth = 2.6; g.stroke();
		arm(g, [69, 76, 80, 90, 82, 86], o.coat, o.skin);
		head(g, { ...o, face: (c) => { path(c, '#8b8580', 2.4, (p) => { p.moveTo(30, 42); p.bezierCurveTo(32, 52, 40, 50, 50, 50); p.bezierCurveTo(60, 50, 68, 52, 70, 42); p.bezierCurveTo(74, 66, 62, 76, 50, 76); p.bezierCurveTo(38, 76, 26, 66, 30, 42); }); if (m.talk > 0.1) path(c, '#6d1f22', 1.8, (p) => p.ellipse(50, 58, 5, 1.6 + m.talk * 3, 0, 0, 7)); else seg(c, [45, 57, 50, 58.5, 55, 57], INK, 2.4); }, hat: (c) => { disc(c, 50, 27, 31, 6, '#4a3323'); path(c, '#4a3323', 3, (p) => { p.moveTo(33, 26); p.bezierCurveTo(32, 6, 42, 4, 50, 8); p.bezierCurveTo(58, 4, 68, 6, 67, 26); p.closePath(); }); box(c, 33.5, 20, 33, 5, 0, '#b03a34', 0); } }, m);
	},
	cafe(g, m) {
		const o = { skin: '#efbd8d', lid: 0.12, coat: '#f2ead8', legs: '#3a3f55', hair: '#4a2c1a', face: curly('#4a2c1a') };
		body(g, o);
		poly(g, [38, 82, 62, 82, 68, 134, 32, 134], '#c33c3c'); seg(g, [38, 82, 40, 68], '#c33c3c', 4); seg(g, [62, 82, 60, 68], '#c33c3c', 4);
		box(g, 42, 104, 16, 14, 1, '#a92f3a', 2);
		poly(g, [50, 71, 41, 66, 41, 76], INK, 1); poly(g, [50, 71, 59, 66, 59, 76], INK, 1);
		arm(g, [31, 76, 22, 90, 32, 104], o.coat, o.skin);
		arm(g, [69, 76, 82, 86, 84, 72], o.coat, o.skin);
		disc(g, 84, 66, 15, 3.6, '#c9ced8', 2.4);
		path(g, '#e8913a', 2, (c) => { c.moveTo(77, 52); c.quadraticCurveTo(80, 58, 78, 64); c.lineTo(88, 64); c.quadraticCurveTo(86, 58, 89, 52); c.closePath(); });
		head(g, { ...o, hairF: (c) => { path(c, o.hair, 2.4, (p) => { p.moveTo(29, 40); p.quadraticCurveTo(26, 28, 34, 24); p.quadraticCurveTo(34, 32, 32, 40); p.closePath(); }); path(c, o.hair, 2.4, (p) => { p.moveTo(71, 40); p.quadraticCurveTo(74, 28, 66, 24); p.quadraticCurveTo(66, 32, 68, 40); p.closePath(); }); c.beginPath(); c.arc(50, 34, 15, 4.95, 5.6); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; c.stroke(); } }, m);
	},
	ticket(g, m) {
		const o = { skin: '#f3c79c', coat: '#a8283c', skirt: '#2c2436', hair: '#6b2f1c', lash: true, lips: '#d2343f', noEars: true, back: (c) => path(c, '#6b2f1c', 3, (p) => { p.moveTo(26, 34); p.bezierCurveTo(20, 60, 30, 66, 36, 62); p.lineTo(64, 62); p.bezierCurveTo(70, 66, 80, 60, 74, 34); p.bezierCurveTo(70, 10, 30, 10, 26, 34); }) };
		body(g, o);
		poly(g, [42, 67, 50, 80, 58, 67], '#fff', 2.2); [84, 92, 100, 108].forEach((y) => { disc(g, 44, y, 2, 2, '#f4c34a', 1.2); disc(g, 56, y, 2, 2, '#f4c34a', 1.2); });
		arm(g, [31, 76, 23, 92, 34, 102], o.coat, o.skin);
		arm(g, [69, 76, 80, 90, 78, 80], o.coat, o.skin);
		disc(g, 80, 74, 8, 8, '#f7d67a', 2.4); disc(g, 80, 74, 2.6, 2.6, INK, 0);
		path(g, '#f7d67a', 2.2, (c) => { c.moveTo(84, 81); c.quadraticCurveTo(94, 92, 86, 108); c.lineTo(79, 105); c.quadraticCurveTo(85, 94, 77, 83); c.closePath(); });
		head(g, { ...o, hairF: (c) => path(c, o.hair, 2.4, (p) => { p.moveTo(29, 38); p.bezierCurveTo(28, 14, 60, 12, 71, 36); p.bezierCurveTo(60, 32, 52, 24, 48, 22); p.bezierCurveTo(44, 30, 36, 34, 29, 38); }), hat: (c) => { box(c, 34, 6, 32, 13, 3, '#a8283c'); box(c, 34, 14, 32, 5, 1, '#f4c34a', 2); } }, m);
	},
	photo(g, m) {
		const o = { skin: '#eab685', coat: '#3d6b66', legs: '#4a4038', hair: '#1f1a1c' };
		body(g, o);
		poly(g, [42, 67, 50, 84, 58, 67], '#f5efe0', 2.2); seg(g, [41, 66, 46, 82], '#7b4a2c', 3); seg(g, [59, 66, 54, 82], '#7b4a2c', 3);
		arm(g, [31, 76, 23, 92, 38, 98], o.coat, o.skin);
		box(g, 37, 84, 27, 20, 2, '#2a2422'); box(g, 37, 84, 27, 6, 1, '#b9bec8', 2); disc(g, 50, 96, 7.5, 7.5, '#8d95a3', 2.4); disc(g, 50, 96, 4, 4, '#1d3a55', 1.6); disc(g, 48.6, 94.6, 1.3, 1.3, '#fff', 0);
		arm(g, [69, 76, 84, 82, 82, 60], o.coat, o.skin);
		seg(g, [82, 58, 82, 46], INK, 5); path(g, '#dfe5ee', 2.6, (c) => c.ellipse(82, 38, 10, 10, 0, 0, 7)); disc(g, 82, 38, 4, 4, m.talk ? '#fff7c9' : '#f4c34a', 1.6);
		head(g, { ...o, hairF: (c) => { path(c, o.hair, 0, (p) => { p.moveTo(29, 40); p.lineTo(30, 24); p.lineTo(38, 24); p.lineTo(34, 40); }); path(c, o.hair, 0, (p) => { p.moveTo(71, 40); p.lineTo(70, 24); p.lineTo(62, 24); p.lineTo(66, 40); }); }, face: (c) => { poly(c, [46, 61, 54, 61, 50, 70], o.hair, 1.6); disc(c, 41, 40, 8.4, 8.2, 'rgba(255,255,255,.12)', 2.6); disc(c, 59, 40, 8.4, 8.2, 'rgba(255,255,255,.12)', 2.6); seg(c, [49, 39, 51, 39], INK, 2.4); }, hat: (c) => { path(c, '#b03a34', 3, (p) => { p.moveTo(27, 26); p.bezierCurveTo(18, 12, 40, 4, 58, 7); p.bezierCurveTo(78, 9, 76, 24, 70, 26); p.closePath(); }); seg(c, [52, 7, 54, 2], INK, 4); } }, m);
	},
	flower(g, m) {
		const o = { skin: '#e9b78e', coat: '#6b4a86', skirt: '#7d5a99', hair: '#a7a2a0', noEars: true, brow: '#8b8580' };
		body(g, o);
		box(g, 36, 100, 28, 34, 2, '#efe2c2', 2.6);
		arm(g, [31, 76, 22, 94, 34, 104], '#6b4a86', o.skin);
		[[66, 88, '#ff6b8b'], [76, 82, '#fff'], [86, 88, '#ffd23f'], [71, 95, '#ffd23f'], [82, 96, '#ff6b8b']].forEach(([x, y, c]) => { seg(g, [x, y, 76, 108], '#2f8f4e', 3); disc(g, x, y, 6.4, 6.4, c, 2.2); disc(g, x, y, 2, 2, '#c4622d', 0); });
		path(g, '#b5793e', 2.8, (c) => { c.moveTo(60, 104); c.lineTo(94, 104); c.lineTo(88, 126); c.lineTo(66, 126); c.closePath(); }); seg(g, [63, 111, 91, 111], '#8a5527', 2.4); seg(g, [65, 118, 89, 118], '#8a5527', 2.4);
		arm(g, [69, 76, 78, 92, 66, 106], '#6b4a86', o.skin);
		head(g, { ...o, hat: (c) => { path(c, '#d9583f', 3, (p) => { p.moveTo(50, 10); p.bezierCurveTo(80, 10, 80, 46, 66, 66); p.lineTo(56, 68); p.bezierCurveTo(74, 56, 70, 26, 50, 25); p.bezierCurveTo(30, 26, 26, 56, 44, 68); p.lineTo(34, 66); p.bezierCurveTo(20, 46, 20, 10, 50, 10); }); poly(c, [50, 66, 40, 74, 46, 78, 50, 70, 54, 78, 60, 74], '#d9583f', 2.4); [[36, 20], [50, 16], [64, 20], [28, 36], [72, 36], [30, 52], [70, 52]].forEach(([x, y]) => disc(c, x, y, 2.2, 2.2, '#ffe2a8', 0)); } }, m);
		seg(g, [35, 46, 38, 47], 'rgba(90,50,30,.5)', 1.6); seg(g, [65, 46, 62, 47], 'rgba(90,50,30,.5)', 1.6);
	},
	shoe(g, m) {
		g.save(); g.translate(0, 14); g.translate(50, 142); g.scale(0.9, 0.9); g.translate(-50, -142);
		const o = { kid: true, skin: '#d99e6c', coat: '#c98a3a', legs: '#4b5a7a', hair: '#241815' };
		body(g, o);
		seg(g, [40, 68, 42, 112], '#5a3a26', 4); seg(g, [60, 68, 58, 112], '#5a3a26', 4); box(g, 52, 92, 12, 11, 1, '#8a5a2b', 2);
		arm(g, [31, 76, 20, 88, 24, 104], o.coat, o.skin); box(g, 14, 102, 20, 8, 2, '#8a5527', 2.4); box(g, 14, 109, 20, 4, 1, '#efe2c2', 1.8);
		arm(g, [69, 76, 80, 90, 80, 106], o.coat, o.skin);
		box(g, 66, 116, 32, 24, 1, '#a3672f'); box(g, 72, 108, 20, 8, 1, '#7d4a20', 2.4); disc(g, 75, 129, 4, 4, INK, 1); disc(g, 87, 129, 4, 4, '#b03a34', 1.6);
		head(g, { ...o, hairF: (c) => path(c, o.hair, 2.4, (p) => { p.moveTo(29, 36); p.lineTo(33, 26); p.lineTo(38, 34); p.lineTo(43, 25); p.lineTo(49, 33); p.lineTo(56, 25); p.lineTo(61, 33); p.lineTo(66, 26); p.lineTo(71, 36); p.bezierCurveTo(74, 8, 26, 8, 29, 36); }), face: (c, x) => { disc(c, 38, 52, 1, 1, '#8a4b2a', 0); disc(c, 41, 50, 1, 1, '#8a4b2a', 0); disc(c, 61, 52, 1, 1, '#8a4b2a', 0); if (m.talk > 0.1) box(c, 48 + x * 0.6, 53, 4, 2.4, 0, '#fff', 0); }, hat: flat('#5f6b45') }, m);
		g.restore();
	},
	singer(g, m) {
		const o = { skin: '#f5cda6', lid: 0.3, coat: '#1f8a83', skirt: '#1f8a83', hair: '#17131c', lash: true, lips: '#d2343f', noEars: true, back: (c) => path(c, '#17131c', 3, (p) => { p.moveTo(27, 32); p.bezierCurveTo(14, 44, 22, 64, 34, 62); p.lineTo(66, 62); p.bezierCurveTo(78, 64, 86, 44, 73, 32); p.bezierCurveTo(70, 6, 30, 6, 27, 32); }) };
		body(g, o);
		for (let i = 0; i < 16; i++) disc(g, 36 + ((i * 11) % 29), 82 + Math.floor(i / 3) * 12, 1.5, 1.5, i % 2 ? '#bff5ea' : '#ffe08a', 0);
		arm(g, [31, 78, 18, 88, 16, 74], o.skin, o.skin);
		path(g, '#f3e9ef', 2.8, (c) => { c.moveTo(24, 74); c.bezierCurveTo(30, 60, 42, 66, 50, 74); c.bezierCurveTo(58, 66, 70, 60, 76, 74); c.bezierCurveTo(82, 84, 66, 88, 50, 86); c.bezierCurveTo(34, 88, 18, 84, 24, 74); });
		arm(g, [69, 80, 85, 92, 86, 76], o.skin, o.skin);
		seg(g, [86, 74, 82, 60], INK, 6); disc(g, 81, 57, 5.6, 6, '#aeb6c4', 2.4); seg(g, [77.5, 56, 84.5, 56], 'rgba(22,18,15,.5)', 1.4);
		head(g, { ...o, hairF: (c) => path(c, o.hair, 2.4, (p) => { p.moveTo(29, 40); p.bezierCurveTo(24, 10, 74, 6, 71, 38); p.bezierCurveTo(64, 26, 52, 24, 44, 23); p.bezierCurveTo(40, 32, 34, 34, 29, 40); }), face: (c) => { disc(c, 29, 55, 2.6, 4, '#f4c34a', 1.6); disc(c, 71, 55, 2.6, 4, '#f4c34a', 1.6); disc(c, 62, 51, 1, 1, INK, 0); }, hat: (c) => { path(c, '#e2517a', 2.4, (p) => { p.moveTo(66, 20); p.bezierCurveTo(70, 2, 88, 0, 90, 6); p.bezierCurveTo(84, 8, 80, 18, 70, 24); p.closePath(); }); seg(c, [68, 20, 84, 7], INK, 1.6); disc(c, 68, 21, 4, 4, '#ffd23f', 2); } }, m);
	},
	news(g, m) {
		g.save(); g.translate(50, 156); g.scale(0.93, 0.93); g.translate(-50, -156);
		const o = { kid: true, skin: '#f0c090', coat: '#5b7fb5', legs: '#6b5138', hair: '#8a4a22' };
		body(g, o);
		poly(g, [38, 66, 50, 78, 62, 66, 50, 70], '#c33c3c', 2.2);
		seg(g, [36, 68, 66, 108], INK, 6); seg(g, [36, 68, 66, 108], '#8a5a2b', 3);
		box(g, 58, 98, 24, 24, 1, '#8a5a2b'); box(g, 62, 90, 17, 16, 1, '#efe8d6', 2.2); seg(g, [65, 95, 76, 95], INK, 1.6); seg(g, [65, 99, 76, 99], INK, 1.2);
		arm(g, [69, 76, 80, 90, 76, 102], o.coat, o.skin);
		arm(g, [31, 76, 16, 70, 18, 46], o.coat, o.skin);
		g.save(); g.translate(16, 32); g.rotate(-0.16); box(g, -15, -13, 30, 26, 0, '#f6f0df', 2.6); seg(g, [-11, -8, 11, -8], INK, 3.4); [-2, 3, 8].forEach((y) => { seg(g, [-11, y, -2, y], '#8b8580', 1.6); }); box(g, 2, -3, 9, 12, 0, '#a8a196', 1.4); g.restore();
		head(g, { ...o, hairF: (c) => path(c, o.hair, 2, (p) => { p.moveTo(29, 38); p.quadraticCurveTo(30, 28, 38, 25); p.lineTo(62, 25); p.quadraticCurveTo(70, 28, 71, 38); p.bezierCurveTo(74, 10, 26, 10, 29, 38); }), hat: flat('#7a4a3a') }, m);
		g.restore();
	},
	sweeper(g, m) {
		const o = { skin: '#c98e60', lid: 0.5, coat: '#d97a34', legs: '#3f4a3c', hair: '#d9d6cf', brow: '#d9d6cf', face: curly('#d9d6cf') };
		body(g, o);
		seg(g, [50, 68, 50, 114], 'rgba(22,18,15,.45)', 2); box(g, 30, 92, 40, 6, 0, '#f7d67a', 2);
		arm(g, [31, 76, 23, 92, 30, 106], o.coat, o.skin);
		seg(g, [84, 34, 80, 128], INK, 7); seg(g, [84, 34, 80, 128], '#c98f4e', 3.4);
		path(g, '#d8b05a', 2.8, (c) => { c.moveTo(74, 122); c.lineTo(87, 123); c.quadraticCurveTo(94, 140, 97, 154); c.lineTo(65, 154); c.quadraticCurveTo(70, 138, 74, 122); }); [72, 79, 86].forEach((x) => seg(g, [78 + (x - 79) * 0.5, 130, x, 150], '#a37a2c', 1.8)); seg(g, [73, 127, 89, 128], '#b03a34', 3);
		arm(g, [69, 76, 80, 84, 82, 78], o.coat, o.skin);
		head(g, { ...o, hat: (c) => { path(c, '#6e5a4a', 3, (p) => { p.moveTo(29, 27); p.bezierCurveTo(28, 6, 72, 6, 71, 27); p.closePath(); }); box(c, 28, 22, 44, 8, 3, '#8a7360', 2.6); } }, m);
	},
};
export const ROLE_KEYS = Object.keys(FIG);

/** Draws a witness with the feet at (x, y), `h` high; m: { talk, look, up }. */
export function witness(g, role, x, y, h, m = {}) {
	const z = h / 160;
	g.save();
	g.translate(x - 50 * z, y - 156 * z);
	g.scale(z, z);
	FIG[role](g, m);
	g.restore();
}
