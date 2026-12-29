/**
 * «بدلکار» — the painted worlds of three films (played by the rule of swap.js): the square of the little town, the desert, the corridor of the hotel.
 * Each is painted once on a layer and only moved afterwards.
 */
import { TAU, dice, lin, rad, rr, dot, path, line, layer, studs } from '../art.js';
import { word } from './kit.js';

let set = null;
/** The square of the little town: church, sun, dust. 1100 × 600, its middle is the middle of the picture. */
export const town = () => set ||= layer(1100, 600, 1.5, (g) => {
	g.fillStyle = lin(g, 0, 0, 0, 400, '#2f86b4', '#8fc6cc', '#ffe3a0', '#ffbf6a'); g.fillRect(0, 0, 1100, 600);
	dot(g, 550, 210, 190, 190, rad(g, 550, 210, 190, 'rgba(255,252,220,1)', 'rgba(255,240,170,.75)', 'rgba(255,220,130,0)')); dot(g, 550, 210, 62, 62, '#fffbe4');
	const mesa = (x, w, h, a, b) => { path(g, [[x, 400], [x + 22, 400 - h], [x + w * 0.3, 392 - h], [x + w * 0.62, 400 - h], [x + w - 26, 396 - h], [x + w, 400]], lin(g, 0, 400 - h, 0, 400, a, b)); for (let i = 1; i < 6; i++) line(g, [[x + (w * i) / 6, 404 - h], [x + (w * i) / 6 - 6, 396]], 'rgba(90,30,20,.16)', 5); };
	mesa(-40, 260, 130, '#d98458', '#f4b272'); mesa(820, 330, 170, '#cf7850', '#f0aa6c'); mesa(300, 130, 66, '#e39a68', '#f8c084'); mesa(690, 120, 90, '#dc9060', '#f4b87c');
	const wall = (x, y, w, h, a, b) => { g.fillStyle = lin(g, x, 0, x + w, 0, a, b); g.fillRect(x, y, w, h); for (let q = y + 8, k = 0; q < y + h; q += 12, k++) for (let o = x + (k % 2) * 13; o < x + w - 3; o += 26) { g.fillStyle = 'rgba(90,40,20,.13)'; g.fillRect(o, q, 1.6, 12); if (o < x + 14 + (k % 2) * 13) g.fillRect(x, q, w, 1.6); } g.fillStyle = 'rgba(255,248,220,.35)'; g.fillRect(x, y, w, 5); };
	// church with the bell
	wall(486, 176, 128, 236, '#fff0d0', '#d8ac7a'); path(g, [[470, 180], [550, 122], [630, 180]], '#b8583a'); wall(520, 74, 60, 62, '#fff4da', '#dcb482'); path(g, [[510, 78], [550, 38], [590, 78]], '#b8583a'); line(g, [[550, 40], [550, 14]], '#6b4a34', 4); rr(g, 533, 88, 34, 44, 17, '#5a3626'); rr(g, 524, 316, 52, 96, 26, '#7a4a30'); dot(g, 550, 230, 19, 19, '#8a5a3c'); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; line(g, [[550, 230], [550 + Math.cos(a) * 18, 230 + Math.sin(a) * 18]], '#ffe3a8', 2.4); }
	// houses of the street, getting nearer
	const house = (x, w, h, sign, c, d) => { const y = 414 - h; wall(x, y, w, h, c, d); g.fillStyle = 'rgba(60,24,20,.24)'; for (let i = 1; i < h / 16; i++) g.fillRect(x, y + i * 16, w, 2); rr(g, x - 9, y - 12, w + 18, 14, 3, '#7a4a30'); const near = x < 550 ? x + w : x; path(g, [[x - 14, y + h * 0.46], [x + w + 14, y + h * 0.46], [x + w + 26, y + h * 0.56], [x - 26, y + h * 0.56]], '#8f3f2c'); for (const k of [0.1, 0.9]) line(g, [[x + w * k, y + h * 0.56], [x + w * k, 414]], '#5e3826', 6); rr(g, x + w * 0.38, y + h * 0.66, w * 0.24, h * 0.34, 3, '#4a2a20'); for (const k of [0.16, 0.68]) { rr(g, x + w * k, y + h * 0.14, w * 0.17, h * 0.2, 3, '#5a3a34'); rr(g, x + w * k + 4, y + h * 0.14 + 4, w * 0.17 - 8, h * 0.2 - 8, 2, '#ffd98a'); } if (sign) { rr(g, x + w * 0.2, y + h * 0.37, w * 0.6, 26, 4, '#f4e2b8'); word(g, sign, x + w / 2, y + h * 0.37 + 14, 17, '#7a3020', 'rgba(0,0,0,0)'); } return near; };
	house(350, 112, 128, '', '#e8b27c', '#b87a4c'); house(638, 112, 120, '', '#d49a68', '#a0643e'); house(190, 170, 190, 'آب‌لیمو', '#cf8f5c', '#96583a'); house(742, 170, 184, 'تابوت‌سازی', '#c88654', '#8a4e34'); house(-30, 220, 270, 'کافه لیمو', '#b87448', '#74402c'); house(912, 220, 262, 'کلانتری', '#b06c42', '#6c3a28');
	// ground: hot, with a round place in the middle
	g.fillStyle = lin(g, 0, 404, 0, 600, '#ffd28a', '#eba860', '#b8703c'); g.fillRect(0, 404, 1100, 200);
	g.save(); g.translate(550, 512); g.scale(1, 0.2); for (const [r, c] of [[420, 'rgba(255,244,206,.26)'], [330, 'rgba(160,84,44,.14)'], [240, 'rgba(255,244,206,.22)']]) dot(g, 0, 0, r, r, c); g.restore();
	studs(g, 0, 1100, 405, '#ffdc9c', '#c98a4c', 0.7); for (let i = 0; i < 8; i++) { const y = 424 + i * 11 + i * i * 2.1, z = 0.8 + i * 0.13; studs(g, -10, 1110, y, 'rgba(255,226,166,.75)', 'rgba(150,80,40,.38)', z); }
	const r = dice(9); for (let i = 0; i < 30; i++) dot(g, r() * 1100, 420 + r() * 180, 2 + r() * 5, 1 + r() * 2, r() > 0.5 ? 'rgba(120,60,34,.28)' : 'rgba(255,244,210,.4)');
});

export const SAND = [
	{ sky: ['#8f5a3c', '#d08a52', '#ffcf8c', '#ffe7bd'], far: '#d99a62', a: ['#f0b878', '#a8683c'], b: ['#ffcf90', '#b87444'], c: ['#ffd9a0', '#c98350'], sun: '#fffbe8', line: 'rgba(120,60,30,.2)' },
	{ sky: ['#10142e', '#28305c', '#5c5a8c', '#a88aa0'], far: '#4a4a78', a: ['#5c5a88', '#26284a'], b: ['#75709c', '#2e2f56'], c: ['#8a82ac', '#3a3a64'], sun: '#fff4dc', line: 'rgba(16,14,40,.3)' },
];
const sets = {};
const dune = (g, y, h, seed, w, [a, b], ridge) => { // a dune: one side in the light, the other in shade
	const r = dice(seed); let x = -200 - r() * 200;
	g.fillStyle = lin(g, 0, y - h * 0.4, 0, y + h, a, b); g.fillRect(0, y, w, 700);
	while (x < w + 200) { const s = 260 + r() * 420, t = h * (0.5 + r() * 0.6); g.beginPath(); g.moveTo(x, y + 4); g.quadraticCurveTo(x + s * 0.34, y - t * 0.2, x + s * 0.55, y - t); g.quadraticCurveTo(x + s * 0.8, y - t * 0.24, x + s, y + 4); g.closePath(); g.fillStyle = lin(g, 0, y - t, 0, y + 10, a, b); g.fill(); g.beginPath(); g.moveTo(x + s * 0.55, y - t); g.quadraticCurveTo(x + s * 0.46, y - t * 0.3, x + s * 0.62, y + 6); g.lineTo(x + s, y + 6); g.quadraticCurveTo(x + s * 0.8, y - t * 0.24, x + s * 0.55, y - t); g.fillStyle = ridge; g.fill(); x += s * (0.55 + r() * 0.3); }
};
/** [sky 1400 × 600, far dunes 1800 × 420, near dunes 1800 × 420] by day (0) and by night (1). */
export const desert = (n) => sets[n] ||= (() => { const m = SAND[n]; return [
	layer(1400, 600, 1.2, (g) => {
		g.fillStyle = lin(g, 0, 0, 0, 430, ...m.sky); g.fillRect(0, 0, 1400, 600);
		if (n) { const r = dice(4); for (let i = 0; i < 90; i++) { g.globalAlpha = 0.3 + r() * 0.6; dot(g, r() * 1400, r() * 250, 1 + r(), 1 + r(), '#fff'); } g.globalAlpha = 1; for (const [x, y, q, c] of [[720, 150, 58, ['#fff8e8', '#d9c0b0', '#8a7a94']], [850, 96, 28, ['#ffe0c0', '#d99a80', '#7a5a78']]]) { dot(g, x, y, q * 2.6, q * 2.6, rad(g, x, y, q * 2.6, 'rgba(255,240,220,.28)', 'rgba(255,240,220,0)')); dot(g, x, y, q, q, rad(g, x - q * 0.4, y - q * 0.4, q * 1.7, ...c)); for (const [a, b, k] of [[0.3, 0.1, 0.2], [-0.2, 0.4, 0.14], [0.1, -0.45, 0.12]]) dot(g, x + a * q, y + b * q, q * k, q * k, 'rgba(110,90,120,.22)'); } } else { dot(g, 760, 170, 330, 330, rad(g, 760, 170, 330, 'rgba(255,250,226,.95)', 'rgba(255,226,170,.42)', 'rgba(255,214,150,0)')); dot(g, 760, 170, 40, 40, m.sun); }
		// ships of rock at the horizon
		g.fillStyle = m.far; for (const [x, w, h] of [[80, 220, 66], [1010, 300, 92], [440, 130, 34]]) path(g, [[x, 420], [x + w * 0.1, 420 - h * 0.7], [x + w * 0.3, 420 - h], [x + w * 0.6, 420 - h * 0.8], [x + w * 0.86, 420 - h * 0.94], [x + w, 420]], m.far);
		dune(g, 400, 60, 3 + n, 1400, [m.a[0], m.a[0]], 'rgba(90,40,30,.14)');
	}),
	layer(1800, 420, 1, (g) => dune(g, 110, 96, 11 + n, 1800, m.a, n ? 'rgba(14,14,44,.36)' : 'rgba(110,50,30,.26)')),
	layer(1800, 420, 1, (g) => { dune(g, 100, 70, 23 + n, 1800, m.b, n ? 'rgba(14,14,44,.4)' : 'rgba(110,50,30,.28)'); }),
]; })();
/** A layer repeated along x. */
export const band = (g, L, x, y, W) => { const w = L.w; for (let i = Math.floor(x / w); i * w < x + W; i++) g.drawImage(L.c, i * w - x, y, w + 1, L.h); };

const Q = Math.PI / 2;
export const A = 140; // half the side of the corridor
const rooms = {};
/** The corridor: three frames one behind the other, flat colours. */
export const corridor = () => rooms.a ||= layer(A * 2 + 40, A * 2 + 40, 2, (g) => {
	g.translate(A + 20, A + 20);
	rr(g, -A - 9, -A - 9, A * 2 + 18, A * 2 + 18, 4, '#5c3426');
	[[1, '#d99a55', '#f0ddb8', '#b3323a', '#8a4a30'], [0.7, '#c4853f', '#e2cb9f', '#982a33', '#773e29'], [0.47, '#ad7236', '#cfb588', '#80222c', '#643322']].forEach(([z, wall, top, carpet, wood], i) => {
		const a = A * z, b = A * [0.7, 0.47, 0.3][i];
		const side = (pts, c) => path(g, pts, c);
		side([[-a, -a], [a, -a], [b, -b], [-b, -b]], top); side([[-a, a], [a, a], [b, b], [-b, b]], carpet); side([[-a, -a], [-a, a], [-b, b], [-b, -b]], wall); side([[a, -a], [a, a], [b, b], [b, -b]], wall);
		side([[-a, a * 0.36], [-a, a], [-b, b], [-b, b * 0.36]], wood); side([[a, a * 0.36], [a, a], [b, b], [b, b * 0.36]], wood);
		side([[-a * 0.5, a], [a * 0.5, a], [b * 0.5, b], [-b * 0.5, b]], ['#cc4a48', '#b03c3e', '#963236'][i]);
		side([[-a * 0.3, -a], [a * 0.3, -a], [b * 0.3, -b], [-b * 0.3, -b]], '#fff6da');
		const m = (a + b) / 2, d = (a - b) / 2; // a door on each side
		for (const s of [-1, 1]) { side([[s * (m + d * 0.62), -m * 0.45], [s * (m - d * 0.5), -m * 0.45 + d * 0.4], [s * (m - d * 0.5), m - d * 0.42], [s * (m + d * 0.62), m + d * 0.62]], ['#5e3020', '#502818', '#442114'][i]); dot(g, s * (m - d * 0.2), m * 0.3, 3 * z, 3 * z, '#ffd98a'); }
	});
	for (let k = 0; k < 4; k++) { g.save(); g.rotate(k * Q); studs(g, -A - 4, A + 4, -A - 8, '#7d4836', '#4a2a22', 0.95); g.restore(); }
	const c = A * 0.3; g.fillStyle = '#ffe9b0'; g.fillRect(-c, -c, c * 2, c * 2); // far away: the light of the lift
	g.strokeStyle = '#6b3a28'; g.lineWidth = 7; g.strokeRect(-A - 3, -A - 3, A * 2 + 6, A * 2 + 6);
});
/** What stands (or hangs) on a wall, 40 high, its foot at (0, 0). */
export const THING = {
	lamp(g) { rr(g, -3, -14, 6, 14, 2, '#c98f24'); line(g, [[-19, -20], [-10, -12], [10, -12], [19, -20]], '#e8b93c', 5); for (const x of [-19, 0, 19]) { path(g, [[x - 7, -20], [x + 7, -20], [x + 4.500, -34], [x - 4.500, -34]], '#fff0b4'); } },
	cart(g) { rr(g, -22, -24, 44, 17, 3, '#f4f0ea'); rr(g, -22, -24, 44, 4, 2, '#d8303a'); dot(g, -14, -4, 4.500, 4.500, '#3a2a2a'); dot(g, 14, -4, 4.500, 4.500, '#3a2a2a'); g.beginPath(); g.arc(-4, -24, 13, Math.PI, 0); g.closePath(); g.fillStyle = '#c3cbd8'; g.fill(); dot(g, -4, -38, 2.6, 2.6, '#e8b93c'); },
	case(g) { rr(g, -21, -28, 42, 28, 5, '#3f6f90'); rr(g, -21, -18, 42, 5, 0, '#ffd98a'); line(g, [[-7, -28], [-5, -34], [5, -34], [7, -28]], '#2c1a1a', 3.500); },
	vase(g) { path(g, [[-7, -26], [7, -26], [13, -12], [7, 0], [-7, 0], [-13, -12]], '#3aa39a'); rr(g, -9, -29, 18, 5, 2, '#2c827b'); for (const [x, y, c] of [[-8, -37, '#ff7a9a'], [0, -42, '#ffd23f'], [8, -37, '#ff7a9a']]) { line(g, [[x * 0.4, -28], [x, y]], '#3f8a4a', 2.500); dot(g, x, y, 5, 5, c); } },
};
export const spintop = (g, t) => { const w = 12, q = Math.sin(t * 15) * 8; dot(g, 0, 0, 20, 20, 'rgba(255,226,110,.32)'); g.save(); g.rotate(Math.sin(t * 3) * 0.16); line(g, [[0, -14], [0, -6]], '#c98a24', 3.500); path(g, [[-w, -6], [w, -6], [3, 7], [0, 14], [-3, 7]], '#ffcf4a'); dot(g, 0, -6, w, 3, '#ffe99a'); dot(g, q, -6, 2, 1.6, '#fff'); g.restore(); };
