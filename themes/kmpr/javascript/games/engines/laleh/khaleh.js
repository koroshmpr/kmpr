/**
 * «خاله ریزبین»: the detective of «معماهای خاله ریزبین», our own character. A small, very precise old lady of old Tehran: white bun
 * with two knitting needles in it, round golden glasses, a teal shawl with tassels, magnifier, tea, a small handbag. She leads
 * the game (cover, lessons, hints, rule cards, newspaper) and never says anything a player has not heard yet.
 * Box 100×112 (bust) · 100×160 (`whole`, feet at y 156). mood: think | look | glad | no.
 */
import { box, disc, poly, seg, INK } from '../cine-kit.js';

const sh = (g, fill, w, f) => { g.beginPath(); f(g); if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(); } };
const SKIN = '#f0c4a0', WHITE = '#f1ede6', SHAWL = '#1f8a83', GOLD = '#e0a63a';
const hand = (g, p) => { seg(g, p, INK, 14); seg(g, p, '#5a3a6e', 8.5); disc(g, p[p.length - 2], p[p.length - 1], 5.4, 5.4, SKIN, 2.4); };
const line = (g, c, w, f) => { g.beginPath(); f(g); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.stroke(); };

function yarn(g, x, y, r) { disc(g, x, y, r, r, '#e2517a', 2.6); line(g, 'rgba(120,20,50,.6)', 1.6, (c) => { c.arc(x - r * 0.4, y, r * 0.75, -1, 1); c.moveTo(x + r * 0.7, y - r * 0.5); c.arc(x + r * 0.2, y - r * 0.4, r * 0.5, 0, 2.4); }); }
function cup(g, x, y) { disc(g, x, y + 14, 11, 3, '#fbf4e4', 2.2); sh(g, 'rgba(255,255,255,.55)', 2.2, (c) => { c.moveTo(x - 6, y - 6); c.quadraticCurveTo(x - 2, y + 2, x - 5, y + 12); c.lineTo(x + 5, y + 12); c.quadraticCurveTo(x + 2, y + 2, x + 6, y - 6); c.closePath(); }); sh(g, '#c4501c', 0, (c) => { c.moveTo(x - 4.4, y - 2); c.quadraticCurveTo(x - 1, y + 3, x - 3.6, y + 10.6); c.lineTo(x + 3.6, y + 10.6); c.quadraticCurveTo(x + 1, y + 3, x + 4.4, y - 2); c.closePath(); }); line(g, 'rgba(255,255,255,.7)', 1.8, (c) => { c.moveTo(x - 2, y - 10); c.quadraticCurveTo(x + 2, y - 14, x - 1, y - 18); }); }

export function khaleh(g, { mood = 'think', whole = false, talk = 0 } = {}) {
	const look = mood === 'look', glad = mood === 'glad', no = mood === 'no', think = mood === 'think';
	g.save();
	if (whole) {
		sh(g, '#4a3a5e', 3, (c) => { c.moveTo(33, 100); c.bezierCurveTo(28, 124, 24, 138, 23, 148); c.lineTo(77, 148); c.bezierCurveTo(76, 138, 72, 124, 67, 100); c.closePath(); });
		seg(g, [24, 142, 76, 142], '#c9a4dc', 2);
		disc(g, 39, 153, 10, 4.6, '#1c1512', 2.4); disc(g, 61, 153, 10, 4.6, '#1c1512', 2.4);
	}
	// dress and the crocheted shawl
	sh(g, '#5a3a6e', 3, (c) => { c.moveTo(40, 68); c.bezierCurveTo(22, 74, 20, 96, 19, 116); c.lineTo(81, 116); c.bezierCurveTo(80, 96, 78, 74, 60, 68); c.closePath(); });
	sh(g, SHAWL, 3, (c) => { c.moveTo(38, 66); c.bezierCurveTo(18, 70, 14, 86, 13, 98); c.quadraticCurveTo(32, 100, 50, 112); c.quadraticCurveTo(68, 100, 87, 98); c.bezierCurveTo(86, 86, 82, 70, 62, 66); c.lineTo(50, 82); c.closePath(); });
	line(g, 'rgba(255,240,200,.55)', 1.8, (c) => { c.moveTo(19, 90); c.quadraticCurveTo(36, 92, 50, 102); c.quadraticCurveTo(64, 92, 81, 90); });
	[17, 26, 35, 65, 74, 83].forEach((x) => seg(g, [x, 99 + Math.max(0, 14 - Math.abs(50 - x) * 0.45) * 0.4, x, 105 + Math.max(0, 14 - Math.abs(50 - x) * 0.45) * 0.4], '#bff5ea', 2.2));
	disc(g, 50, 84, 4.4, 4.4, GOLD, 2); disc(g, 50, 84, 1.6, 1.6, '#c33c3c', 0);
	// the white bun with her needles: nobody else in the street has them
	seg(g, [28, 1, 66, 22], INK, 5); seg(g, [28, 1, 66, 22], '#c98f4e', 2.4); disc(g, 27, 1, 3.4, 3.4, '#e2517a', 2);
	seg(g, [72, 0, 38, 22], INK, 5); seg(g, [72, 0, 38, 22], '#c98f4e', 2.4); disc(g, 73, 0, 3.4, 3.4, '#ffd23f', 2);
	disc(g, 50, 11, 14, 10.4, WHITE); line(g, 'rgba(120,110,110,.55)', 1.8, (c) => { c.moveTo(40, 12); c.quadraticCurveTo(50, 3, 60, 11); c.moveTo(44, 16); c.quadraticCurveTo(51, 9, 56, 15); });
	// head: small, wide cheeks, short chin
	g.save();
	if (no) { g.translate(50, 60); g.rotate(-0.09); g.translate(-50, -60); } else if (glad) { g.translate(50, 60); g.rotate(0.05); g.translate(-50, -60); }
	box(g, 44, 58, 12, 14, 5, SKIN);
	disc(g, 26.6, 44, 4, 5, SKIN, 2.4); disc(g, 73.4, 44, 4, 5, SKIN, 2.4); disc(g, 26, 51, 2.2, 2.6, '#ff8a8a', 1.5); disc(g, 74, 51, 2.2, 2.6, '#ff8a8a', 1.5);
	sh(g, SKIN, 3, (c) => { c.moveTo(27, 38); c.bezierCurveTo(27, 14, 73, 14, 73, 38); c.bezierCurveTo(75, 54, 64, 65, 50, 65); c.bezierCurveTo(36, 65, 25, 54, 27, 38); });
	sh(g, 'rgba(255,214,130,.26)', 0, (c) => { c.moveTo(64, 22); c.bezierCurveTo(76, 30, 74, 52, 58, 62); c.bezierCurveTo(67, 50, 69, 36, 64, 22); });
	sh(g, WHITE, 2.8, (c) => { c.moveTo(26, 44); c.bezierCurveTo(20, 22, 38, 14, 50, 14); c.bezierCurveTo(62, 14, 80, 22, 74, 44); c.bezierCurveTo(72, 32, 62, 27, 50, 21); c.bezierCurveTo(38, 27, 28, 32, 26, 44); });
	line(g, 'rgba(120,110,110,.5)', 1.6, (c) => { c.moveTo(47, 19); c.quadraticCurveTo(36, 22, 31, 30); c.moveTo(53, 19); c.quadraticCurveTo(64, 22, 69, 30); });
	disc(g, 32, 52, 5, 3.2, 'rgba(235,85,85,.42)', 0); disc(g, 68, 52, 5, 3.2, 'rgba(235,85,85,.42)', 0);
	[[29.4, 47, 33, 48.4], [70.6, 47, 67, 48.4], [41, 57.4, 39.4, 61], [59, 57.4, 60.6, 61]].forEach((q) => seg(g, q, 'rgba(120,60,40,.5)', 1.5));
	const eye = (x, r) => {
		if (glad) line(g, INK, 2.6, (c) => { c.moveTo(x - 4.6, 43); c.quadraticCurveTo(x, 36.6, x + 4.6, 43); });
		else {
			disc(g, x, 41, 4.4 * r, 4.7 * r, '#fff', 1.6);
			const dx = think ? 1.4 : no ? 0 : 0.6, dy = think ? -1.6 : 0.6;
			disc(g, x + dx * r, 41 + dy * r, 2.4 * r, 2.8 * r, look && r > 1.3 ? '#5a3a22' : INK, 0); if (r > 1.3) disc(g, x + dx * r, 41 + dy * r, 1.3 * r, 1.6 * r, INK, 0);
			disc(g, x + dx * r + 0.9 * r, 41 + dy * r - 1.1 * r, 0.8 * r, 0.8 * r, '#fff', 0);
			if (no) sh(g, SKIN, 1.7, (c) => { c.ellipse(x, 41, 4.4, 4.7, 0, Math.PI + 0.12, -0.12); c.closePath(); });
		}
		disc(g, x, 41, 7.8, 7.6, 'rgba(230,245,255,.25)', 0); g.beginPath(); g.ellipse(x, 41, 7.8, 7.6, 0, 0, 7); g.strokeStyle = INK; g.lineWidth = 3.8; g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 1.7; g.stroke();
	};
	line(g, WHITE, 3, (c) => { c.moveTo(36, think ? 28.6 : no ? 30.5 : 29.5); c.quadraticCurveTo(41, think ? 25.4 : 28, 46, no ? 32 : 30.4); c.moveTo(64, no ? 30.5 : 29.5); c.quadraticCurveTo(59, 28, 54, no ? 32 : 30.4); });
	eye(41, 1); if (!look) eye(59, 1);
	seg(g, [48.6, 41, 51.4, 41], INK, 3);
	sh(g, SKIN, 0, (c) => c.ellipse(50, 48.6, 4, 3.2, 0, 0, 7)); line(g, 'rgba(120,56,34,.75)', 2, (c) => c.arc(50, 48, 4, 0.25, 2.9));
	if (talk > 0.1) sh(g, '#6d1f22', 2, (c) => c.ellipse(50, 56.4, 4.4, 1.2 + talk * 2.6, 0, 0, 7));
	else line(g, '#c04a4a', 2.8, (c) => { if (glad) { c.moveTo(43, 54); c.quadraticCurveTo(50, 61, 57, 54); } else if (no) { c.moveTo(45, 57.6); c.quadraticCurveTo(50, 54.6, 55, 57.6); } else { c.moveTo(45.4, 56); c.quadraticCurveTo(50, 58.4, 55, 55.4); } });
	g.restore();
	// what she holds
	if (look) {
		seg(g, [70, 58, 79, 77], INK, 8); seg(g, [70, 58, 79, 77], '#8a4f2a', 4.4);
		hand(g, [80, 98, 88, 90, 79, 78]);
		disc(g, 62, 42, 16.5, 16.5, SKIN, 0); disc(g, 62, 42, 16.5, 16.5, 'rgba(220,242,255,.5)', 0);
		disc(g, 62, 42, 10.6, 11.4, '#fff', 2.2); disc(g, 60.6, 43, 6, 7, '#6b4326', 0); disc(g, 60.6, 43, 3.4, 4.2, INK, 0); disc(g, 63.6, 39.4, 2.1, 2.1, '#fff', 0);
		line(g, INK, 2.2, (c) => { c.moveTo(51, 36); c.quadraticCurveTo(62, 25, 73, 36); });
		g.beginPath(); g.arc(62, 42, 16.5, 0, 7); g.strokeStyle = INK; g.lineWidth = 6.4; g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke();
		line(g, 'rgba(255,255,255,.85)', 2.4, (c) => c.arc(62, 42, 12.6, 3.5, 4.3));
	} else if (glad) { hand(g, [22, 96, 14, 88, 22, 78]); cup(g, 22, 62); } else if (no) { hand(g, [78, 96, 90, 86, 84, 70]); seg(g, [84, 68, 84, 57], INK, 6.4); seg(g, [84, 67, 84, 57], SKIN, 3); } else {
		// thinks and knits
		seg(g, [30, 92, 62, 108], INK, 5); seg(g, [30, 92, 62, 108], '#f4c34a', 2.4); seg(g, [70, 92, 38, 108], INK, 5); seg(g, [70, 92, 38, 108], '#f4c34a', 2.4);
		sh(g, '#e2517a', 2.6, (c) => { c.moveTo(38, 100); c.lineTo(62, 100); c.lineTo(60, 122); c.lineTo(40, 122); c.closePath(); }); [105, 111, 117].forEach((y) => seg(g, [41, y, 59, y], 'rgba(120,20,50,.45)', 1.6));
		disc(g, 31, 97, 5.4, 5.4, SKIN, 2.4); disc(g, 69, 97, 5.4, 5.4, SKIN, 2.4);
	}
	if (whole) { // the handbag on her arm, the ball of wool at her feet
		line(g, INK, 3, (c) => { if (no) c.arc(20, 112, 8, Math.PI, 0); else c.ellipse(20, 112, 7, 13, 0, Math.PI, 0); }); box(g, 9, 112, 23, 18, 3, '#7a2036', 2.8); box(g, 17, 111, 7, 5, 1, GOLD, 1.8);
		if (no) hand(g, [21, 92, 14, 102, 20, 106]); // otherwise it hangs from her elbow under the shawl: both hands are busy
		line(g, '#e2517a', 2, (c) => { c.moveTo(60, 120); c.bezierCurveTo(74, 132, 70, 146, 84, 150); }); yarn(g, 87, 148, 7.5);
	}
	g.restore();
}

/** Her lines, only what everybody may know. {n} = name of the wrongly arrested one. */
export const SAYS = {
	wrong: ['عجله نکن جانم، این بنده خدا فقط قیافه‌اش مشکوک است.', 'ای وای، برایش یک چای بریز، ترسید!', 'اشتباه بود. دانه بافتنی هم در برود، از سر می‌بافند.', 'من هم جوان بودم زود می‌گرفتم؛ همه‌شان هم بی‌گناه بودند.', 'این نبود جانم. یک بار دیگر، سرنخ به سرنخ.', 'مادرش را می‌شناسم، از این کارها بلد نیست!', 'عینکت را پاک کن، دوباره نگاه کن.'],
	won: ['خوب دیدی. حالا چایت را بخور.', 'دیدی؟ همه‌چیز توی جزئیات است.', 'آفرین! از این تمیزتر نمی‌شد بافت.', 'من که از اول می‌دانستم، نگفتم خودت پیدا کنی.', 'چشمت دارد راه می‌افتد جانم.', 'یک دانه هم در نرفت!', 'این را باید برای همسایه‌ها تعریف کنم.', 'دستت درد نکند، قندان را بیاور جشن بگیریم.'],
	late: ['وقت گذشت جانم. چای هم سرد شد.', 'تا تو فکر کنی من یک جوراب بافتم!', 'ساعت از دستمان در رفت.'],
	over: ['فردا شب دوباره می‌آییم؛ من بافتنی‌ام را می‌آورم.', 'غصه نخور، این خیابان هر شب پرونده دارد.', 'خسته نباشی. چای آماده است.'],
};
