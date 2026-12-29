/** «بدلکار» — the temple of «سنگ غلتان»: wall, stone, golden man, bowls of fire. Only drawings; the play is in swap.js. */
import { TAU, dice, lin, rad, rr, dot, path, line, layer, studs } from '../art.js';
import { use, p as P, l as Lp, e as E, R as Rc } from '../brick.js';

export const FLOOR = 640, HIGH = 1000, BIG = 150; // height of the ground in the painted strip, height of the strip, radius of the stone
const WALL = 2400;
export const LOOK = [
	{ wall: ['#2f6f69', '#2a645f', '#367a71'], gap: '#1d4a49', dark: '#0d2526', face: ['#5fa08c', '#2f6a60'], eye: '#ffcf5a', ground: ['#e0b268', '#a8743c', '#5c3a24'], edge: '#ffd993', glow: '255,166,64', leaf: ['#6fae3c', '#3f7a34'], fire: ['#ff8a2c', '#ffe58a'], sky: ['#fff3b8', '#c9efb0'] },
	{ wall: ['#474a86', '#3f4279', '#525695'], gap: '#2b2d5c', dark: '#14142e', face: ['#8288c8', '#484c8c'], eye: '#7fe6ff', ground: ['#8fa6dc', '#5a6cae', '#2e3464'], edge: '#c9dcff', glow: '96,190,255', leaf: ['#3f9a8c', '#2a6a70'], fire: ['#59c4ff', '#e8fbff'], sky: ['#e6fbff', '#a8dcff'] },
];
/** The golden man: a brick man like everybody here, only of gold and in a very bad mood. Drawn on the sheet, his feet at (0, 0). */
export const gold = () => {
	Rc(-26, -12, 52, 14, 4, '#b87a14'); Rc(-22, -34, 20, 24, 3, '#e6a92e'); Rc(2, -34, 20, 24, 3, '#c98d1e');
	P('M-20-66H20L26-30H-26Z', ['#ffdf78', '#d5962a', -66, -30]); Rc(-34, -62, 12, 30, 5, '#f2bf3a'); Rc(22, -62, 12, 30, 5, '#c98d1e');
	Rc(-28, -112, 56, 50, 13, ['#ffe998', '#e0a22c', -112, -62]); Rc(-12, -122, 24, 12, 4, '#f2c244'); Rc(14, -108, 12, 42, 7, 'rgba(120,60,0,.22)');
	Lp('M-19-94L-5-89M19-94L5-89', '#7a4a0c', 5); E(-11, -83, 3.6, 4.6, '#7a4a0c'); E(11, -83, 3.6, 4.6, '#7a4a0c'); Lp('M-9-69Q0-75 9-69', '#7a4a0c', 4); Lp('M-21-102v24', 'rgba(255,255,255,.75)', 5);
};
export const idol = () => { E(0, -28, 74, 74, 'rgba(255,214,90,.16)'); gold(); };

/** A great carved head: the temple looks at whoever comes in. The eyes are drawn in every frame. */
const carved = (g, x, y, z, c) => {
	g.save(); g.translate(x, y); g.scale(z, z);
	rr(g, -118, -150, 236, 290, 40, c.gap); rr(g, -104, -138, 208, 266, 34, lin(g, -104, 0, 104, 0, c.face[0], c.face[0], c.face[1]));
	for (let i = -2; i <= 2; i++) rr(g, i * 40 - 17, -186 + Math.abs(i) * 9, 34, 60, 8, i % 2 ? c.face[1] : c.face[0]);
	rr(g, -118, -140, 236, 30, 8, c.face[0]); rr(g, -118, -116, 236, 7, 2, 'rgba(0,0,0,.2)');
	for (const s of [-1, 1]) { path(g, [[s * 14, -72], [s * 88, -94], [s * 88, -70], [s * 14, -46]], c.face[1]); rr(g, s * 50 - 32, -52, 64, 34, 12, c.dark); rr(g, s * 122 - 16, -60, 32, 96, 10, c.face[1]); dot(g, s * 122, 48, 15, 15, '#d9a43a'); dot(g, s * 122, 48, 7, 7, c.gap); }
	path(g, [[-17, -52], [17, -52], [27, 24], [-27, 24]], c.face[1]); rr(g, -25, -52, 13, 72, 5, 'rgba(255,255,255,.14)');
	rr(g, -66, 44, 132, 58, 14, c.dark); for (let k = 0; k < 6; k++) { rr(g, -60 + k * 20.5, 44, 17, 18, 3, '#f3e6bf'); rr(g, -60 + k * 20.5, 86, 17, 16, 3, '#d8c99c'); }
	g.restore();
};
/** A drawing in the units of the sheet, wherever the canvas stands now. */
export const gfx = (g, f) => { use(g); f(); };
const EYES = [[420, 300, 1.16], [1990, 330, 0.92]]; // where the heads are on the strip

let strips = {};
/** Wall of the temple, three rooms wide: once painted, then copied side by side. */
export const strip = (n) => strips[n] ||= layer(WALL, HIGH, 1, (g) => {
	const r = dice(5 + n), c = LOOK[n];
	g.fillStyle = c.gap; g.fillRect(0, 0, WALL, HIGH);
	for (let y = 0, k = 0; y < FLOOR; y += 40, k++) for (let x = -(k % 2) * 40; x < WALL; x += 80) { const v = r(); rr(g, x + 1.5, y + 1.5, 77, 37, 4, c.wall[v < 0.16 ? 2 : v < 0.36 ? 1 : 0]); }
	// first room: the great head, between two pillars
	const pillar = (x, w = 92) => { rr(g, x - w / 2 + 12, 0, w, FLOOR, 0, 'rgba(0,0,0,.2)'); rr(g, x - w / 2, 0, w, FLOOR, 4, lin(g, x - w / 2, 0, x + w / 2, 0, c.face[1], c.face[0], c.face[0], c.face[1])); for (let y = 34; y < FLOOR; y += 78) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - w / 2, y, w, 5); } for (const y of [0, FLOOR - 46]) rr(g, x - w / 2 - 16, y, w + 32, 46, 7, lin(g, 0, y, 0, y + 46, c.face[0], c.face[1])); studs(g, x - w / 2 - 16, x + w / 2 + 16, FLOOR - 45, c.face[0], c.face[1], 1.1); };
	pillar(150); pillar(690);
	for (const [x, y, z] of EYES) carved(g, x, y, z, c);
	// second room: the wall has a hole, and outside is the jungle
	const hole = [[960, 470], [930, 330], [1000, 210], [1120, 140], [1270, 170], [1350, 290], [1330, 430], [1240, 500], [1090, 516]];
	path(g, hole.map(([x, y]) => [x + (x < 1140 ? -16 : 16), y + (y < 330 ? -16 : 14)]), c.dark); g.save(); path(g, hole, c.sky[0]); g.clip();
	g.fillStyle = lin(g, 0, 140, 0, 520, ...c.sky); g.fillRect(900, 120, 480, 420); dot(g, 1210, 250, 46, 46, '#fffbe0');
	for (let i = 0; i < 12; i++) dot(g, 930 + i * 38, 440 - (i % 4) * 26, 58, 50, i % 2 ? c.leaf[0] : c.leaf[1]);
	for (let i = 0; i < 4; i++) { const x = 1010 + i * 90; line(g, [[x, 520], [x + 12, 330 - (i % 2) * 40]], '#5a4026', 12); for (let k = 0; k < 6; k++) { const a = Math.PI + (k / 5) * Math.PI; line(g, [[x + 12, 330 - (i % 2) * 40], [x + 12 + Math.cos(a) * 62, 330 - (i % 2) * 40 + Math.sin(a) * 34 + 16]], k % 2 ? c.leaf[0] : c.leaf[1], 11); } }
	g.restore();
	pillar(1480); pillar(1700, 76);
	// a sun of gold on the wall, and what is left of the last visitor
	rr(g, 1546, 236, 88, 118, 8, c.gap); dot(g, 1590, 295, 30, 30, '#d9a43a'); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; line(g, [[1590 + Math.cos(a) * 37, 295 + Math.sin(a) * 37], [1590 + Math.cos(a) * 47, 295 + Math.sin(a) * 47]], '#d9a43a', 6); }
	pillar(2290);
	// moss and hanging plants
	for (let i = 0; i < 30; i++) { const x = r() * WALL, h = 70 + r() * 190, s = (r() - 0.5) * 40; g.beginPath(); g.moveTo(x, -5); g.quadraticCurveTo(x + s, h * 0.5, x + s * 0.4, h); g.strokeStyle = c.leaf[1]; g.lineWidth = 4; g.lineCap = 'round'; g.stroke(); for (let y = 40; y < h; y += 26) { const q = y / h; dot(g, x + s * q + 8, y, 10, 6, c.leaf[i % 2], 0.5); dot(g, x + s * q - 8, y + 11, 10, 6, c.leaf[(i + 1) % 2], -0.5); } }
	g.fillStyle = lin(g, 0, 0, 0, 230, c.dark, 'rgba(8,20,24,0)'); g.fillRect(0, 0, WALL, 230);
	g.fillStyle = lin(g, 0, FLOOR - 120, 0, FLOOR, 'rgba(8,16,24,0)', 'rgba(8,16,24,.4)'); g.fillRect(0, FLOOR - 120, WALL, 120);
});

/** The stone: a ball built of bricks, with studs all round. Painted once, then only turned. */
const balls = {};
export const stone = (n) => balls[n] ||= layer(BIG * 2 + 28, BIG * 2 + 28, 1.5, (g) => {
	const c = n ? ['#b9c4e6', '#a3b0d8', '#8f9dc9', '#66739f'] : ['#d9cdb4', '#c8ba9d', '#b5a586', '#85765c'], r = dice(17);
	g.translate(BIG + 14, BIG + 14);
	for (let i = 0; i < 36; i++) { g.save(); g.rotate((i / 36) * TAU); rr(g, -7, -BIG - 8, 14, 13, 3, c[i % 2 ? 3 : 2]); g.restore(); }
	dot(g, 0, 0, BIG, BIG, c[3]); g.save(); g.beginPath(); g.arc(0, 0, BIG - 1, 0, TAU); g.clip();
	for (let y = -BIG, k = 0; y < BIG; y += 34, k++) for (let x = -BIG - (k % 2) * 34; x < BIG; x += 68) { rr(g, x + 1.5, y + 1.5, 65, 31, 4, c[Math.floor(r() * 3)]); rr(g, x + 5, y + 4, 57, 4, 2, 'rgba(255,255,255,.26)'); }
	for (const [x, y, q] of [[-70, -50, 24], [40, 30, 30], [-20, 90, 20], [70, -70, 18]]) { dot(g, x, y, q, q * 0.8, 'rgba(60,45,40,.2)'); dot(g, x + 3, y + 3, q * 0.8, q * 0.6, c[2]); }
	g.restore();
});

/** The stone with its light, which does not roll with it. */
export const boulder = (g, n, x, y, a, z) => { const b = stone(n); g.save(); g.translate(x, y); g.scale(z, z); g.save(); g.rotate(a); g.drawImage(b.c, -BIG - 14, -BIG - 14, b.w, b.h); g.restore(); dot(g, 0, 0, BIG, BIG, rad(g, 40, -60, BIG * 1.7, 'rgba(255,250,225,.34)', 'rgba(255,250,225,0)', 'rgba(30,12,40,.42)', 'rgba(30,12,40,.6)')); g.restore(); };
/** A bowl of fire at x, standing on the ground. */
export const bowl = (g, n, x, t) => {
	const c = LOOK[n], f = Math.sin(t * 11 + x) * 5;
	g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = rad(g, x, 470, 280, `rgba(${c.glow},.42)`, `rgba(${c.glow},0)`); g.fillRect(x - 280, 190, 560, 560); g.restore();
	rr(g, x - 7, 520, 14, FLOOR - 520, 3, '#6b4426'); path(g, [[x - 36, 500], [x + 36, 500], [x + 20, 526], [x - 20, 526]], '#c98d1e'); rr(g, x - 40, 494, 80, 10, 4, '#f2bf3a');
	for (const [w, h, i] of [[26, 72, 0], [14, 44, 1]]) { g.beginPath(); g.moveTo(x - w, 496); g.quadraticCurveTo(x - w - 4, 496 - h * 0.5, x + f, 496 - h); g.quadraticCurveTo(x + w + 6, 496 - h * 0.45, x + w, 496); g.fillStyle = c.fire[i]; g.fill(); }
};
/** The ground between a and b, down to `low`. */
export const ground = (g, n, a, b, low, c = LOOK[n]) => {
	g.fillStyle = lin(g, 0, FLOOR, 0, FLOOR + 220, ...c.ground); g.fillRect(a, FLOOR, b - a, low - FLOOR);
	g.fillStyle = 'rgba(40,16,20,.2)'; for (let y = FLOOR + 44, k = 0; y < low + 40; y += 40, k++) { g.fillRect(a, y, b - a, 4); for (let q = Math.ceil((a - (k % 2) * 60) / 120) * 120 + (k % 2) * 60; q < b; q += 120) g.fillRect(q, y - 36, 4, 36); }
	studs(g, a, b, FLOOR + 1, c.edge, c.ground[1], 1.5); g.fillStyle = c.edge; g.fillRect(a, FLOOR, b - a, 7);
};
