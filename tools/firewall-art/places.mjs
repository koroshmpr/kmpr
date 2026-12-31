/**
 * «فایروال»: the five places of the city. Each is a street of 1920 × 1080 that repeats: `far` (moves slowly, no see-through), `near` (transparent
 * where the far picture shows) and what lies in front of somebody. Where people come out is written in javascript/games/engines/firewall/rules.js (PLACES):
 * a roof, a crate or a door that moves here has to move there too.
 */
import { R, pick, P, poly, rect, g, skyline, building, fireEscape, neon, lamp, wet, taxi, sow } from './art.mjs';
const W = 1920, K = 742;
const moon = (x, y = 235) => `<circle cx="${x}" cy="${y}" r="92" fill="url(#moon)"/><circle cx="${x}" cy="${y}" r="132" fill="#ffdc9a" opacity=".12"/>`;
const sky = () => rect(0, 0, W, 1080, 'url(#sky)');
const word = (x, y, t, size, fill, more = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Futura,sans-serif" font-weight="700" font-size="${size}" fill="${fill}" ${more}>${t}</text>`;
const column = (letters, x, y, step, col, size) => letters.split('').map((c, i) => neon(x, y + i * step, c, col, size, 'text-anchor="middle"')).join('');
const lines = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

/* ---------- 1: the street of the arcade (the picture that was approved) ---------- */
const tank = (x, y) => g(poly('-58,0 58,0 50,-104 -50,-104', '#6b3f3a') + poly('10,0 58,0 50,-104 14,-104', '#93573f') + poly('-60,-104 60,-104 0,-150', '#3b2436') + rect(-58, -34, 116, 6, '#3b2436') + rect(-54, -76, 108, 6, '#3b2436') + `<path d="M-46,0 L-52,64 M46,0 L52,64 M-46,0 L52,64 M46,0 L-52,64" stroke="#1a1a34" stroke-width="7"/>`, `translate(${x},${y})`);
const front = (x, w, c, glass = '#ffd98f') => rect(x, K - 170, w, 170, c) + rect(x + 18, K - 128, w - 36, 104, glass) + poly(`${x + 40},${K - 24} ${x + 96},${K - 128} ${x + 126},${K - 128} ${x + 70},${K - 24}`, '#fff', 'opacity=".32"') + rect(x, K - 24, w, 24, '#1a1a34');
const awning = (x, w, a, b) => { let q = ''; const n = Math.round(w / 34), d = w / n; for (let i = 0; i < n; i++) q += P(`M${x + i * d},${K - 172} l${d},0 l0,44 q${-d / 2},18 ${-d},0 z`, i % 2 ? a : b); return q; };
const road = (marks = true) => { let q = rect(0, K, W, 44, '#575a86') + rect(0, K, W, 5, '#8d8cb8') + rect(0, K + 44, W, 14, '#22264a') + rect(0, K + 58, W, 300, 'url(#road)'); for (let x = 60; x < W; x += 150) q += rect(x, K + 5, 3, 39, '#3e4170'); if (marks) for (let x = -40; x < W; x += 260) q += poly(`${x},${K + 178} ${x + 130},${K + 178} ${x + 118},${K + 190} ${x - 14},${K + 190}`, '#f0d9a4', 'opacity=".55"'); return q; };
function street() {
	sow(11); skyline(W, K, '#51446f', 260, 520, 92, '#ffcf73'); skyline(W, K, '#2f2f57', 180, 400, 118, '#f8b54a'); // the dice fall as in the approved picture
	let s = building({ x: -40, w: 420, top: 96, base: K, wall: '#7c3b3e', dark: '#54283a', light: '#b5614a', cols: 4 }) + fireEscape(196, 338, 170, 3) + building({ x: 380, w: 330, top: 262, base: K, wall: '#46406e', dark: '#2e2a52', light: '#75689a', cols: 3 });
	s += rect(738, 300, 90, K - 300, 'url(#alley)') + poly(`700,262 742,330 742,${K} 700,${K}`, '#2e2a52') + poly(`870,372 824,410 824,${K} 870,${K}`, '#5b3040') + rect(742, 520, 82, 6, '#54283a') + '<path d="M742,430 Q783,456 824,430" stroke="#54283a" stroke-width="3" fill="none"/>' + poly('752,436 766,440 762,470 750,466', '#e9f0f7') + poly('780,444 796,443 798,476 780,476', '#c8322b');
	s += building({ x: 860, w: 470, top: 372, base: K, wall: '#8f4a3c', dark: '#632f38', light: '#d07a4c', cols: 5 }) + building({ x: 1330, w: 640, top: 226, base: K, wall: '#3a4774', dark: '#263055', light: '#6679ad', cols: 6 }) + tank(1400, 150);
	s += front(-20, 380, '#3b2436') + awning(-20, 380, '#c8322b', '#f3ead9') + front(400, 296, '#241f45', '#8fd6e8') + awning(400, 296, '#1f7f86', '#e9f0f7') + front(1360, 250, '#1c2547') + awning(1360, 250, '#f5a524', '#7a3f1c') + rect(1650, K - 168, 230, 168, '#1c2547') + lines(10, (i) => rect(1662, K - 158 + i * 16, 206, 10, i % 2 ? '#2f3c6b' : '#35447a'));
	s += rect(890, K - 168, 410, 168, '#3b1f2c') + rect(1010, K - 128, 170, 128, '#ffcf73') + rect(1090, K - 128, 8, 128, '#3b1f2c') + rect(912, K - 126, 76, 100, '#1f7f86') + rect(1202, K - 126, 76, 100, '#c8322b') + `<circle cx="950" cy="${K - 84}" r="22" fill="#ffe0a0"/><path d="M1216,${K - 40} l24,-70 l24,70 z" fill="#ffe0a0"/>`;
	s += poly(`864,${K - 236} 1326,${K - 236} 1346,${K - 160} 844,${K - 160}`, '#1a1a34') + poly(`884,${K - 226} 1306,${K - 226} 1318,${K - 174} 872,${K - 174}`, '#a58f6c') + word(1095, K - 186, 'TONIGHT  ERROR 404', 33, '#1a1a34', 'letter-spacing="1"') + lines(26, (i) => `<circle cx="${852 + i * 19.6}" cy="${K - 154}" r="5" fill="${i % 3 ? '#ffcf73' : '#fff'}"/>`);
	s += rect(1070, 316, 58, 182, '#1a1a34') + column('ARCADE', 1099, 345, 28, '#e879f9', 25) + rect(552, 236, 64, 236, '#14142c') + column('HOTEL', 584, 282, 44, '#fb7185', 38) + neon(1486, K - 190, 'BYTE BAR', '#38bdf8', 36, 'text-anchor="middle"') + rect(1318, 204, 664, 24, '#6679ad') + rect(1318, 224, 664, 8, '#263055');
	s += road() + wet(150, 330, K + 66, 220, 'wet') + wet(556, 230, K + 66, 200, 'wetp') + wet(784, 110, K + 66, 260, 'wet') + wet(1096, 400, K + 66, 230, 'wet') + wet(1486, 230, K + 66, 220, 'wetc');
	return s + lamp(640, K + 38, 330) + lamp(1348, K + 38, 330);
}

/* ---------- 2: over the roofs ---------- */
const bricks = (x, y, w, h, wall, dark, n) => rect(x, y, w, h, wall) + rect(x, y, 14, h, dark) + lines(n, () => rect(x + R(w - 40, 18), y + R(h - 16, 10), R(34, 16), 5, dark, 'opacity=".55"'));
const cap = (x, y, w, light, dark) => rect(x - 10, y, w + 20, 20, light) + rect(x - 10, y + 20, w + 20, 7, dark);
const pipe = (x, y, h, c, l) => rect(x, y, 26, h, c) + rect(x + 16, y, 6, h, l) + rect(x - 7, y - 12, 40, 14, l);
function roofs() {
	sow(23);
	let s = building({ x: 1660, w: 250, top: 352, base: 700, wall: '#46406e', dark: '#2e2a52', light: '#75689a', cols: 3, shop: 20 }) + pipe(1890, 250, 80, '#3a3560', '#75689a');
	s += rect(0, 690, W, 60, '#6b4a5e') + rect(0, 676, W, 18, '#9a7488') + rect(0, 692, W, 6, '#3d2a44') + lines(70, (i) => rect(((i * 83) % W), 704 + (i % 3) * 14, 40, 5, '#4d3448', 'opacity=".7"'));
	// the floor: tar, seams, puddles
	s += rect(0, 744, W, 336, '#2c3154') + rect(0, 744, W, 10, '#1c2040') + lines(7, (i) => rect(0, 790 + i * i * 7 + i * 14, W, 3, '#1f2444')) + lines(13, (i) => poly(`${i * 160 + 40},744 ${i * 160 + 44},744 ${(i * 160 + 40 - 960) * 1.35 + 966},1080 ${(i * 160 + 40 - 960) * 1.35 + 958},1080`, '#1f2444'));
	s += lines(6, (i) => `<ellipse cx="${[210, 640, 1010, 1330, 1580, 1830][i]}" cy="${[850, 890, 960, 868, 940, 880][i]}" rx="${[120, 90, 160, 110, 130, 80][i]}" ry="${[12, 9, 16, 11, 13, 8][i]}" fill="${['#4d5a92', '#6a4a7a', '#4d5a92', '#7a5a6a', '#4d5a92', '#4d5a92'][i]}" opacity=".5"/>`);
	// the hut with the stairs, a lit door
	s += bricks(60, 424, 350, 366, '#7c4a4e', '#54303e', 34) + rect(400, 424, 10, 366, '#b5715a') + cap(60, 424, 350, '#a87a6c', '#54303e') + rect(176, 566, 124, 224, '#3b2436') + rect(188, 578, 100, 212, '#ffcf73') + poly('188,790 288,790 330,820 150,820', '#ffcf73', 'opacity=".35"') + rect(180, 540, 116, 12, '#54303e') + word(238, 532, 'STAIRS', 24, '#ffe0a0') + rect(330, 500, 40, 30, '#141c36') + pipe(96, 344, 80, '#4a3350', '#8d6a86');
	// chimney
	s += bricks(590, 470, 146, 320, '#8f4a3c', '#632f38', 18) + rect(726, 470, 10, 320, '#d07a4c') + cap(590, 470, 146, '#c07a5c', '#632f38') + rect(612, 440, 34, 30, '#54283a') + rect(676, 440, 34, 30, '#54283a');
	// the tank on its platform
	s += rect(780, 430, 330, 18, '#8d8cb8') + rect(780, 446, 330, 8, '#3e4170') + '<path d="M806,452 L790,790 M1084,452 L1100,790 M806,452 L1100,790 M1084,452 L790,790 M800,610 H1090" stroke="#3a3560" stroke-width="11" fill="none"/>' + poly('950,430 1100,430 1090,236 960,236', '#6b3f3a') + poly('1040,430 1100,430 1090,236 1046,236', '#93573f') + poly('946,236 1104,236 1025,176', '#3b2436') + rect(950, 382, 150, 7, '#3b2436') + rect(953, 300, 144, 7, '#3b2436');
	s += rect(830, 660, 110, 152, '#59648e') + rect(926, 660, 14, 152, '#8e9cc9') + rect(822, 650, 126, 14, '#8e9cc9') + `<circle cx="876" cy="728" r="38" fill="#2b3358"/><circle cx="876" cy="728" r="12" fill="#59648e"/><path d="M876,692 v72 M840,728 h72" stroke="#59648e" stroke-width="7"/>`; // the fan; he comes out behind its right edge
	// billboard
	s += '<path d="M1180,596 V790 M1310,596 V790 M1430,596 V790 M1540,596 V790 M1180,790 L1310,596 M1430,596 L1540,790" stroke="#2a2a50" stroke-width="13" fill="none"/>' + rect(1140, 312, 430, 292, '#14142c') + rect(1154, 326, 402, 264, '#273266') + poly('1154,590 1330,326 1420,326 1244,590', '#34427e') + neon(1355, 436, 'NULL', '#38bdf8', 92, 'text-anchor="middle"') + neon(1355, 540, 'COLA', '#fb7185', 92, 'text-anchor="middle"') + rect(1126, 300, 458, 14, '#8d8cb8') + rect(1126, 312, 458, 6, '#3e4170');
	// the box of the air machine
	s += rect(1520, 716, 176, 104, '#4d5a86') + rect(1682, 716, 14, 104, '#8e9cc9') + rect(1510, 704, 196, 16, '#8e9cc9') + lines(5, (i) => rect(1536, 736 + i * 15, 130, 7, '#2b3358'));
	s += rect(1770, 560, 132, 230, '#241f45') + rect(1782, 574, 108, 216, '#8fd6e8') + rect(1832, 574, 8, 216, '#241f45');
	// washing on a line, aerials
	s += '<path d="M410,520 Q500,560 590,520" stroke="#9a7488" stroke-width="3" fill="none"/>' + poly('440,534 478,544 474,606 438,598', '#e9f0f7') + poly('496,548 536,546 540,612 498,612', '#c8322b') + poly('552,540 576,532 580,584 554,588', '#8fd6e8') + '<path d="M130,344 V236 M100,260 H160 M108,282 H152 M1730,330 V206 M1700,230 H1760 M1708,252 H1752" stroke="#3a3560" stroke-width="6" fill="none"/>';
	return s;
}

/* ---------- 3: the station ---------- */
function metro() {
	sow(37);
	let s = rect(0, 0, W, 330, '#2a3056') + rect(0, 0, W, 60, '#1a1f3e') + lines(24, (i) => rect(i * 80, 60, 3, 190, '#1f2546')) + lines(4, (i) => rect(0, 60 + i * 46, W, 3, '#1f2546'));
	// the way over the platform: lit from behind, a solid balustrade
	s += lines(6, (i) => rect(40 + i * 320, 84, 220, 124, '#141a34') + rect(48 + i * 320, 92, 204, 108, i % 3 === 1 ? '#c9812e' : '#33406e') + rect(146 + i * 320, 84, 8, 124, '#141a34'));
	s += rect(0, 248, W, 62, '#4d5a86') + rect(0, 238, W, 14, '#97a5d0') + rect(0, 304, W, 14, '#232a4c') + lines(16, (i) => rect(20 + i * 120, 262, 90, 34, '#3f4b76'));
	s += word(430, 291, 'LINE 404', 34, '#ffcf73', 'letter-spacing="4"') + word(1180, 291, 'EXIT 0', 34, '#ffcf73', 'letter-spacing="4"') + word(1640, 291, 'PLATFORM 4', 30, '#8fd6e8', 'letter-spacing="3"');
	// the train
	s += rect(0, 318, W, 424, '#151a34') + rect(0, 352, W, 372, '#6d7fae') + rect(0, 352, W, 16, '#aebce2') + rect(0, 590, W, 26, '#e0913a') + rect(0, 616, W, 8, '#8a4f2c') + rect(0, 700, W, 42, '#2b3358');
	for (const x of [40, 620, 1200, 1780]) s += lines(2, (i) => rect(x + 26 + i * 122 - (x > 1700 ? 0 : 0), 408, 104, 130, '#2b3358') + rect(x + 34 + i * 122, 416, 88, 114, pick(['#ffcf73', '#f8b54a', '#ffe0a0'])) + poly(`${x + 44 + i * 122},530 ${x + 74 + i * 122},416 ${x + 92 + i * 122},416 ${x + 62 + i * 122},530`, '#fff', 'opacity=".25"'));
	for (const x of [318, 898, 1478]) s += rect(x - 8, 384, 156, 358, '#2b3358') + rect(x, 392, 140, 350, '#141a34') + rect(x + 8, 400, 124, 342, '#e8b04c') + rect(x + 8, 400, 124, 40, '#f8d48a') + rect(x + 66, 400, 8, 342, '#8a5a24') + rect(x - 34, 392, 28, 332, '#8e9cc9') + rect(x + 146, 392, 28, 332, '#8e9cc9');
	// platform
	s += rect(0, K, W, 338, '#3a4068') + rect(0, K, W, 8, '#8d8cb8') + rect(0, K + 8, W, 22, '#d99a3a') + lines(64, (i) => `<circle cx="${15 + i * 30}" cy="${K + 19}" r="5" fill="#8a5a24"/>`) + lines(6, (i) => rect(0, 800 + i * i * 6 + i * 22, W, 3, '#2a2f54')) + lines(17, (i) => poly(`${i * 130},772 ${i * 130 + 4},772 ${(i * 130 - 960) * 1.45 + 966},1080 ${(i * 130 - 960) * 1.45 + 958},1080`, '#2a2f54')) + lines(3, (i) => poly(`${[330, 910, 1490][i]},772 ${[450, 1030, 1610][i]},772 ${[500, 1080, 1660][i]},880 ${[290, 870, 1450][i]},880`, '#ffcf73', 'opacity=".22"'));
	// columns: the edges at 690 and 1230 are used in rules.js
	for (const x of [600, 1230]) s += rect(x, 318, 90, 506, '#4a5688') + rect(x, 318, 18, 506, '#323c68') + rect(x + 74, 318, 16, 506, '#8e9cc9') + lines(11, (i) => rect(x, 350 + i * 44, 90, 3, '#323c68')) + rect(x - 12, 806, 114, 22, '#323c68') + rect(x - 12, 318, 114, 22, '#8e9cc9') + rect(x + 14, 470, 62, 92, '#14142c') + word(x + 45, 532, '4', 52, '#ffcf73');
	// newspaper stand and ticket machines
	s += rect(84, 700, 236, 150, '#7c3b3e') + rect(306, 700, 14, 150, '#c07a5c') + rect(72, 686, 260, 18, '#c07a5c') + word(202, 752, 'NEWS', 40, '#ffe0a0', 'letter-spacing="4"') + lines(4, (i) => rect(104 + i * 50, 772, 38, 54, ['#e9f0f7', '#ffcf73', '#8fd6e8', '#e9f0f7'][i])) + rect(84, 846, 236, 10, '#1a1f3e');
	s += rect(1312, 700, 216, 150, '#2f6f78') + rect(1514, 700, 14, 150, '#7fc6cc') + rect(1302, 686, 236, 18, '#7fc6cc') + lines(3, (i) => rect(1330 + i * 62, 724, 46, 40, '#10253a') + rect(1336 + i * 62, 730, 34, 24, '#8ff5cd') + rect(1334 + i * 62, 780, 38, 8, '#10253a') + rect(1334 + i * 62, 800, 38, 26, '#1d4a54')) + rect(1312, 846, 216, 10, '#1a1f3e');
	s += lines(5, (i) => rect(140 + i * 400, 330, 190, 12, '#fff2cf') + poly(`${140 + i * 400},342 ${330 + i * 400},342 ${400 + i * 400},700 ${70 + i * 400},700`, 'url(#cone)', 'opacity=".55"'));
	return s;
}

/* ---------- 4: the harbour ---------- */
const box = (x, y, w, h, c, d, l, t = '') => rect(x, y, w, h, c) + lines(Math.floor(w / 24), (i) => rect(x + 8 + i * 24, y + 14, 10, h - 28, d)) + rect(x, y, w, 12, l) + rect(x, y + h - 10, w, 10, d) + rect(x + w - 12, y, 12, h, l) + (t ? rect(x + w / 2 - t.length * 17, y + h / 2 - 28, t.length * 34, 56, c) + word(x + w / 2, y + h / 2 + 15, t, 42, l) : '');
const dark = (x, y, w, h) => rect(x - 8, y - 8, w + 16, h + 8, '#4a5268') + rect(x, y, w, h, '#0c1020') + poly(`${x},${y + h} ${x + w},${y + h} ${x + w - 20},${y + 40} ${x + 20},${y + 40}`, '#c9812e', 'opacity=".55"') + rect(x - 46, y - 8, 38, h + 8, '#6d7690') + rect(x + w + 8, y - 8, 38, h + 8, '#6d7690');
function harbour() {
	sow(53);
	let s = '<path d="M944,742 L980,190 M1262,742 L1226,190 M960,520 H1246 M968,520 L1240,360 M1240,520 L968,360" stroke="#8a5a3a" stroke-width="20" fill="none"/>' + rect(700, 176, 900, 26, '#c07a3c') + rect(700, 200, 900, 8, '#6b3f3a') + lines(22, (i) => `<path d="M${706 + i * 41},202 l20,-24 l20,24" stroke="#6b3f3a" stroke-width="4" fill="none"/>`) + '<path d="M760,204 V340 M790,204 V340" stroke="#3a3560" stroke-width="5"/>' + rect(738, 340, 74, 20, '#c07a3c');
	s += rect(1000, 312, 200, 62, '#c98a3c') + rect(1188, 312, 12, 62, '#ffd58c') + rect(990, 300, 220, 14, '#ffd58c') + rect(1000, 366, 200, 10, '#6b3f3a') + word(1100, 356, 'CRANE 7', 30, '#54283a');
	s += box(0, 612, 440, 130, '#8f3f3c', '#6b2c34', '#c9695a') + box(0, 482, 440, 130, '#2f6f78', '#22525c', '#6fb3b8', 'BYTE LINE') + dark(150, 628, 116, 114);
	s += box(470, 612, 346, 130, '#b27a34', '#8a5a26', '#e6b35c', 'ROOT') + rect(816, 560, 84, 182, 'url(#alley)', 'opacity=".55"');
	s += box(1390, 612, 290, 130, '#46508a', '#333b6c', '#7f8cc9') + box(1390, 482, 290, 130, '#8f3f3c', '#6b2c34', '#c9695a', 'NULL') + box(1390, 352, 290, 130, '#2f6f78', '#22525c', '#6fb3b8') + box(1680, 612, 240, 130, '#2f6f78', '#22525c', '#6fb3b8') + box(1680, 482, 240, 130, '#b27a34', '#8a5a26', '#e6b35c', 'PORT 80') + dark(1562, 628, 116, 114);
	s += road(false) + lines(8, (i) => poly(`${i * 250 + 20},${K + 150} ${i * 250 + 120},${K + 150} ${i * 250 + 90},${K + 166} ${i * 250 - 10},${K + 166}`, '#f5a524', 'opacity=".5"'));
	s += wet(210, 200, K + 66, 220, 'wet') + wet(858, 110, K + 66, 240, 'wet') + wet(1100, 240, K + 66, 220, 'wetc') + wet(1330, 180, K + 66, 230, 'wet') + wet(1620, 200, K + 66, 220, 'wet');
	// crates in front
	const crate = (x, y, w, h) => rect(x, y, w, h, '#8a5f3a') + rect(x + w - 12, y, 12, h, '#c4925c') + rect(x, y, w, 12, '#c4925c') + rect(x, y + h - 10, w, 10, '#5c3b28') + `<path d="M${x + 10},${y + 16} L${x + w - 16},${y + h - 14}" stroke="#5c3b28" stroke-width="10"/>` + rect(x, y + 12, 10, h - 20, '#5c3b28');
	s += crate(972, 694, 96, 140) + crate(1072, 694, 90, 140) + `<ellipse cx="1066" cy="836" rx="120" ry="9" fill="#050812" opacity=".55"/>`;
	return s + lamp(1330, K + 38, 330) + lamp(462, K + 38, 330);
}

/* ---------- 5: the tower with the server ---------- */
const rack = (x) => { let q = rect(x, 318, 128, 424, '#39436c') + rect(x + 116, 318, 12, 424, '#7683b4') + rect(x + 10, 332, 98, 396, '#161c36'); for (let i = 0; i < 16; i++) { q += rect(x + 16, 340 + i * 24, 86, 17, '#262f54'); for (let j = 0; j < 5; j++) q += rect(x + 22 + j * 15, 345 + i * 24, 8, 7, pick(['#34d399', '#34d399', '#12805b', '#f5a524', '#8ff5cd', '#2f3a66'])); } return q; };
function tower() {
	sow(71);
	let s = rect(0, 0, 640, 318, '#2a3056') + rect(1280, 0, 640, 318, '#2a3056') + rect(0, 0, W, 48, '#1a1f3e') + lines(9, (i) => rect(632 + i * 82, 48, 12, 270, '#3f4b76')) + rect(632, 150, 668, 10, '#3f4b76');
	s += lines(4, (i) => rect([60, 330, 1330, 1610][i], 80, 210, 130, '#141a34') + rect([68, 338, 1338, 1618][i], 88, 194, 114, '#1d3a44') + `<path d="M${[80, 350, 1350, 1630][i]},180 l30,-34 l26,18 l34,-52 l30,30 l40,-26" stroke="#34d399" stroke-width="6" fill="none"/>`);
	// gallery with a solid balustrade
	s += rect(0, 252, W, 62, '#4d5a86') + rect(0, 242, W, 14, '#97a5d0') + rect(0, 308, W, 14, '#232a4c') + lines(16, (i) => rect(20 + i * 120, 266, 90, 34, '#3f4b76')) + word(960, 294, 'ROOT ACCESS ONLY', 32, '#8ff5cd', 'letter-spacing="6"');
	s += rect(0, 322, W, 420, '#1d2344');
	for (const x of [-76, 72, 352, 1440, 1712, 1844]) s += rack(x);
	s += rect(204, 420, 144, 322, '#0c1020') + poly('204,742 348,742 326,470 226,470', '#34d399', 'opacity=".4"') + rect(200, 404, 152, 18, '#7683b4') + rect(1572, 420, 144, 322, '#0c1020') + poly('1572,742 1716,742 1694,470 1594,470', '#34d399', 'opacity=".4"') + rect(1568, 404, 152, 18, '#7683b4');
	// columns whose edges are used in rules.js: 498 and 1422
	for (const x of [408, 1422]) s += rect(x, 322, 90, 494, '#5a679c') + rect(x, 322, 18, 494, '#38426e') + rect(x + 74, 322, 16, 494, '#a3b1dc') + rect(x - 12, 798, 114, 22, '#38426e');
	// the core, and the steps to it
	s += rect(812, 330, 296, 300, '#141a34') + rect(828, 346, 264, 284, '#0d2b2a') + lines(11, (i) => lines(7, (j) => rect(840 + j * 36, 356 + i * 25, 26, 14, pick(['#34d399', '#1c8f68', '#12604a', '#8ff5cd', '#12604a'])))) + rect(800, 322, 320, 16, '#a3b1dc') + rect(796, 330, 18, 300, '#5a679c') + rect(1106, 330, 18, 300, '#a3b1dc');
	s += lines(5, (i) => rect(790 - i * 26, 628 + i * 23, 340 + i * 52, 23, i % 2 ? '#465288' : '#53609a') + rect(790 - i * 26, 628 + i * 23, 340 + i * 52, 5, '#a3b1dc'));
	// polished floor
	s += rect(0, K, W, 338, '#262d52') + rect(0, K, W, 8, '#7683b4') + lines(6, (i) => rect(0, 790 + i * i * 6 + i * 22, W, 3, '#1b2142')) + lines(15, (i) => poly(`${i * 140},750 ${i * 140 + 4},750 ${(i * 140 - 960) * 1.45 + 966},1080 ${(i * 140 - 960) * 1.45 + 958},1080`, '#1b2142')) + wet(960, 330, K + 14, 250, 'wetg') + wet(276, 130, K + 14, 220, 'wetg') + wet(1644, 130, K + 14, 220, 'wetg');
	// two desks
	for (const x of [610, 1090]) s += rect(x, 694, 220, 148, '#59648e') + rect(x + 206, 694, 14, 148, '#a3b1dc') + rect(x - 10, 680, 240, 18, '#a3b1dc') + rect(x + 18, 716, 170, 96, '#3b4670') + word(x + 104, 780, 'ADMIN', 36, '#8ff5cd', 'letter-spacing="3"') + rect(x, 838, 220, 10, '#141a34');
	return s;
}

const far = {
	street: () => { sow(11); return sky() + moon(1180) + skyline(W, K, '#51446f', 260, 520, 92, '#ffcf73') + skyline(W, K, '#2f2f57', 180, 400, 118, '#f8b54a'); },
	roofs: () => { sow(19); return sky() + moon(520, 200) + skyline(W, 760, '#51446f', 300, 600, 100, '#ffcf73') + skyline(W, 760, '#2f2f57', 160, 430, 130, '#f8b54a'); },
	metro: () => rect(0, 0, W, 1080, '#151a34'),
	harbour: () => { sow(29); return sky() + moon(620, 210) + skyline(W, 640, '#51446f', 60, 200, 80, '#ffcf73') + rect(0, 640, W, 440, '#2c3a66') + lines(30, (i) => rect((i * 197) % W, 652 + (i % 9) * 10, 90, 4, '#6d7fae', 'opacity=".5"')) + P('M560,640 L620,560 L1240,560 L1300,500 L1360,500 L1330,640 Z', '#3a2f52') + rect(1130, 430, 120, 132, '#59507c') + rect(1150, 450, 80, 22, '#ffcf73') + rect(1176, 380, 44, 52, '#c8322b') + lines(9, (i) => rect(660 + i * 48, 530, 42, 30, ['#6b3a44', '#3a5a6c', '#7a5a34'][i % 3])); },
	tower: () => { sow(41); return sky() + moon(860, 150) + skyline(W, 330, '#51446f', 60, 190, 70, '#ffcf73') + skyline(W, 330, '#2f2f57', 30, 120, 90, '#f8b54a') + rect(0, 330, W, 750, '#1d2344'); },
};
export const PLACES = { street, roofs, metro, harbour, tower };
export const FAR = far;
/** What lies in front of somebody: [drawing, x, y, w, h] in the place. */
export const OVER = { taxi: { place: 'street', x: 1130 - 40 * 0.86, y: K + 112 - 270 * 0.86, w: 620 * 0.86, h: 300 * 0.86, bake: 1, svg: taxi, box: '-40 -270 620 300' }, rail: { place: 'street', x: 190, y: 290, w: 190, h: 60, svg: () => fireEscape(196, 338, 170, 1, '#1a2340'), box: '190 290 190 60' } };
