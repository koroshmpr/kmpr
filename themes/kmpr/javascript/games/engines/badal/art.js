/**
 * «بدلکار» — everything one sees. Soft light, no outlines: every shape has its own light side, shade and a shadow on what is
 * behind it. The still parts of a scene are painted once into three layers (sky, city, set); a frame only copies them.
 */
import { U, SKINS, JOINT, headIn, chestIn, backIn, propIn, legIn, armIn } from './brick.js';

export const TAU = Math.PI * 2;
// Safari 15 has no roundRect
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) {
	const m = Math.min(Math.abs(w), Math.abs(h)) / 2, [a, b, c, d] = (Array.isArray(r) ? (r.length === 4 ? r : [r[0], r[1] ?? r[0], r[0], r[1] ?? r[0]]) : [r, r, r, r]).map((q) => Math.min(q, m));
	this.moveTo(x + a, y); this.arcTo(x + w, y, x + w, y + h, b); this.arcTo(x + w, y + h, x, y + h, c); this.arcTo(x, y + h, x, y, d); this.arcTo(x, y, x + w, y, a); this.closePath();
};
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** The same «chance» for the same place, so a scene looks alike every time. */
export const dice = (seed) => { let n = Math.abs(Math.floor(seed)) % 2147483646 + 1; return () => (n = (n * 16807) % 2147483647) / 2147483647; };

/* ---------- tools ---------- */
export const lin = (g, x0, y0, x1, y1, ...c) => { const q = g.createLinearGradient(x0, y0, x1, y1); c.forEach((v, i) => (Array.isArray(v) ? q.addColorStop(v[0], v[1]) : q.addColorStop(i / (c.length - 1), v))); return q; };
export const rad = (g, x, y, r, ...c) => { const q = g.createRadialGradient(x, y, 0, x, y, r); c.forEach((v, i) => (Array.isArray(v) ? q.addColorStop(v[0], v[1]) : q.addColorStop(i / (c.length - 1), v))); return q; };
export const rr = (g, x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } };
export const dot = (g, x, y, rx, ry, fill, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fillStyle = fill; g.fill(); };
export const path = (g, p, fill) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
export const line = (g, p, c, w) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
/** Shadows only in the painted layers: blurred shadows in every frame are too much for a phone. */
export const quick = { on: false };
export const shade = (g, blur, dy, c = 'rgba(58,24,48,.34)') => { if (quick.on) return; g.shadowColor = c; g.shadowBlur = blur; g.shadowOffsetY = dy; };
export const flat = (g) => { g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0; };
export const layer = (w, h, res, paint) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * res); c.height = Math.ceil(h * res); const g = c.getContext('2d'); g.scale(res, res); paint(g); return { c, w, h }; };

export const bricks = (g, x, y, w, h, c, seed) => {
	const r = dice(seed + w);
	rr(g, x, y, w, h, 4, lin(g, x, y, x + w * 0.3, y + h, c[0], c[1]));
	g.save();
	g.clip();
	for (let row = 0, by = y + 4; by < y + h; by += 11, row++) for (let bx = x - 12 + (row % 2) * 13; bx < x + w; bx += 26) {
		const k = r();
		if (k < 0.62) rr(g, bx + 1, by + 1, 24, 9, 2, k < 0.24 ? 'rgba(255,240,214,.20)' : k < 0.42 ? 'rgba(98,32,34,.13)' : 'rgba(255,214,170,.10)');
	}
	g.restore();
};
export const glass = (g, x, y, w, h, m, lit) => {
	// arched window, coloured panes on top, a sill with a flower tin
	shade(g, 7, 3);
	g.beginPath();
	g.moveTo(x - 6, y + h + 4); g.lineTo(x - 6, y + w * 0.36); g.quadraticCurveTo(x + w / 2, y - w * 0.42, x + w + 6, y + w * 0.36); g.lineTo(x + w + 6, y + h + 4); g.closePath();
	g.fillStyle = '#fff3dd'; g.fill();
	flat(g);
	g.beginPath();
	g.moveTo(x, y + h); g.lineTo(x, y + w * 0.4); g.quadraticCurveTo(x + w / 2, y - w * 0.28, x + w, y + w * 0.4); g.lineTo(x + w, y + h); g.closePath();
	g.fillStyle = lit ? lin(g, x, y, x, y + h, '#ffe9a8', '#ffbd6b') : lin(g, x, y, x + w, y + h, '#7fb4d6', '#4a6f9f'); g.fill();
	g.save();
	g.clip();
	const cs = ['#e4576b', '#3fa7a0', '#f3b63f', '#4c78c8'];
	for (let i = 0; i < 4; i++) { g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x + w / 2, y + w * 0.42); g.arc(x + w / 2, y + w * 0.42, w * 0.72, Math.PI + (i * Math.PI) / 4, Math.PI + ((i + 1) * Math.PI) / 4); g.closePath(); g.fillStyle = cs[i]; g.fill(); }
	g.globalAlpha = 1;
	if (!lit) path(g, [[x + w * 0.1, y + h], [x + w * 0.5, y + w * 0.4], [x + w * 0.78, y + w * 0.4], [x + w * 0.38, y + h]], 'rgba(255,255,255,.20)');
	line(g, [[x + w / 2, y + w * 0.42], [x + w / 2, y + h]], '#fff3dd', 3.4);
	line(g, [[x, y + w * 0.42], [x + w, y + w * 0.42]], '#fff3dd', 3.4);
	line(g, [[x, y + h * 0.72], [x + w, y + h * 0.72]], '#fff3dd', 2.6);
	g.restore();
	shade(g, 6, 4);
	rr(g, x - 10, y + h, w + 20, 8, 3, '#f7e4c8');
	flat(g);
};
/** Geranium in an old tin: the flower of every sill here. */
export const pot = (g, x, y, z = 1, tin = '#e4b23c') => {
	g.save();
	g.translate(x, y);
	g.scale(z, z);
	const r = dice(x * 3 + y);
	for (let i = 0; i < 9; i++) dot(g, (r() - 0.5) * 34, -24 - r() * 14, 8, 6, lin(g, 0, -44, 0, -14, '#8fd077', '#3c8a57'), r() * 3);
	for (let i = 0; i < 6; i++) { const fx = (r() - 0.5) * 34, fy = -32 - r() * 14; dot(g, fx, fy, 5.4, 5, '#e8384f'); dot(g, fx - 1.4, fy - 1.6, 2.4, 2, '#ff8a94'); }
	shade(g, 5, 3);
	rr(g, -11, -19, 22, 19, 3, lin(g, -11, 0, 11, 0, '#fff0b8', tin, '#a8662c'));
	flat(g);
	rr(g, -11, -13, 22, 6, 0, 'rgba(255,255,255,.35)');
	g.restore();
};
export const cooler = (g, x, y, z = 1) => {
	g.save(); g.translate(x, y); g.scale(z, z);
	shade(g, 9, 4);
	for (const lx of [-24, 20]) rr(g, lx, -12, 5, 12, 1, '#7f8ba0');
	rr(g, -30, -60, 60, 50, 5, lin(g, -30, -60, 30, -10, '#dff1f4', '#93bccb', '#6b94ab'));
	flat(g);
	for (let i = 0; i < 6; i++) rr(g, -23, -52 + i * 6.4, 46, 3, 1.5, 'rgba(38,78,104,.38)');
	rr(g, -30, -60, 60, 4, 2, 'rgba(255,255,255,.7)');
	g.restore();
};
export const tank = (g, x, y) => { shade(g, 9, 4); rr(g, x - 27, y - 8, 54, 8, 2, '#8a6a63'); rr(g, x - 25, y - 56, 50, 50, 12, lin(g, x - 25, 0, x + 25, 0, '#fdfbf4', '#cfdbe4', '#8ea3b9')); flat(g); for (const k of [-42, -26]) rr(g, x - 25, y + k, 50, 2.6, 1, 'rgba(70,90,120,.25)'); };
export const antenna = (g, x, y) => { line(g, [[x, y], [x, y - 74]], '#6d5a70', 3); for (const [k, w] of [[-72, 20], [-62, 15], [-52, 10]]) line(g, [[x - w, y + k], [x + w, y + k]], '#6d5a70', 2.4); };
export const door = (g, x, y, c = ['#4f9ea0', '#276270']) => {
	shade(g, 8, 3); rr(g, x - 7, y - 133, 84, 133, [40, 40, 0, 0], '#f3dcbc'); flat(g);
	rr(g, x, y - 126, 70, 126, [34, 34, 0, 0], lin(g, x, y - 126, x + 70, y, ...c));
	line(g, [[x + 35, y - 124], [x + 35, y]], 'rgba(20,40,60,.45)', 2.5);
	for (const dx of [8, 42]) for (const dy of [-88, -42]) { rr(g, x + dx, y + dy, 20, 34, 3, 'rgba(255,255,255,.13)'); rr(g, x + dx, y + dy + 31, 20, 3, 1, 'rgba(10,30,50,.25)'); }
	dot(g, x + 28, y - 52, 3.4, 3.4, '#ffd97a'); dot(g, x + 42, y - 52, 3.4, 3.4, '#ffd97a');
};
export const ivy = (g, x, y, w, h, m, seed) => { const r = dice(seed); for (let i = 0; i < (w * h) / 90; i++) { const k = r(), px = x + r() * w, py = y + k * k * h; dot(g, px, py, 7, 5, r() > 0.5 ? m.leaf[0] : m.leaf[1], r() * 3); } };

export const hoz = (g, p) => {
	const { x, y, w } = p;
	shade(g, 14, 7);
	rr(g, x - 16, y - 12, w + 32, 56, 10, lin(g, 0, y - 12, 0, y + 44, '#fff6e2', '#cfae96'));
	flat(g);
	for (let i = 0; i * 22 < w + 6; i++) { const tx = x - 4 + i * 22; path(g, [[tx + 10, y + 8], [tx + 19, y + 20], [tx + 10, y + 32], [tx + 1, y + 20]], i % 2 ? '#2f8fc4' : '#35b3ad'); dot(g, tx + 10, y + 20, 2.6, 2.6, '#fff3d0'); }
	rr(g, x, y - 6, w, 12, 4, '#1f7fae');
};
export const mat = (g, p) => {
	const { x, y, w } = p;
	shade(g, 14, 8);
	for (let i = 0; i < 2; i++) rr(g, x + i * 4, y + 24 + i * 24, w - i * 8, 26, 9, lin(g, 0, y + 24 + i * 24, 0, y + 50 + i * 24, i ? '#7b6be0' : '#5fc6d8', i ? '#4a3aa0' : '#2b87ab'));
	rr(g, x - 6, y - 4, w + 12, 32, 14, lin(g, 0, y - 4, 0, y + 28, '#ff9b7d', '#d8413f'));
	flat(g);
	rr(g, x + 6, y - 1, w - 12, 6, 3, 'rgba(255,255,255,.45)');
};

/* ---------- things that move ---------- */
const CLOTHES = [['shirt', '#fdfdfb', '#c9d5ea'], ['pants', '#4f79c4', '#2d4a8c'], ['sock', '#f2b632', '#c77f1d'], ['sheet', '#ffb3b8', '#e2737f'], ['shirt', '#7ccfb0', '#37967c'], ['pants', '#a77bd1', '#6b459d']];
export const cloth = (g, kind, a, b, sway) => {
	const f = lin(g, -20, 0, 24, 60, a, b);
	g.save();
	g.transform(1, 0, sway, 1, 0, 0);
	g.fillStyle = f;
	g.beginPath();
	if (kind === 'shirt') { g.moveTo(-13, 0); g.quadraticCurveTo(0, 9, 13, 0); g.lineTo(28, 14); g.lineTo(20, 26); g.lineTo(14, 21); g.quadraticCurveTo(16, 40, 15, 54); g.quadraticCurveTo(0, 58, -15, 54); g.quadraticCurveTo(-16, 40, -14, 21); g.lineTo(-20, 26); g.lineTo(-28, 14); }
	if (kind === 'pants') { g.moveTo(-15, 0); g.lineTo(15, 0); g.lineTo(18, 60); g.lineTo(5, 61); g.lineTo(0, 22); g.lineTo(-5, 61); g.lineTo(-18, 60); }
	if (kind === 'sock') { g.moveTo(-6, 0); g.lineTo(6, 0); g.lineTo(6, 18); g.quadraticCurveTo(18, 22, 16, 29); g.lineTo(-2, 29); g.quadraticCurveTo(-7, 25, -6, 0); }
	if (kind === 'sheet') { g.moveTo(-32, 0); g.lineTo(32, 0); g.quadraticCurveTo(29, 32, 33, 66); g.quadraticCurveTo(16, 60, 0, 67); g.quadraticCurveTo(-16, 72, -32, 65); g.quadraticCurveTo(-29, 30, -32, 0); }
	g.closePath();
	g.fill();
	if (kind === 'sheet') for (const k of [-14, 6]) line(g, [[k, 6], [k + 3, 58]], 'rgba(255,255,255,.35)', 5);
	g.restore();
	rr(g, -7, -5, 4, 10, 1.5, '#e8b466'); rr(g, 4, -5, 4, 10, 1.5, '#e8b466');
};
/** The old light pole that carries the far end of the washing line: part of the set, behind the basin. */
export const pole = (g, p, ground) => {
	const R = [p.x + 172, p.y - 40];
	g.fillStyle = lin(g, R[0] - 7, 0, R[0] + 9, 0, '#b98a63', '#7a4f41');
	g.fillRect(R[0] - 6, R[1] - 44, 13, ground - R[1] + 44);
	rr(g, R[0] - 34, R[1] - 32, 70, 8, 3, '#8d6048');
	for (const k of [-28, 24]) rr(g, R[0] + k, R[1] - 41, 7, 10, 2, '#e9f3f4');
};
export const BAR = {
	/** A clothes line over the lane; the wooden handle in the middle is what he can hold. */
	laundry(g, p, t, x, dip) {
		const L = p.l || [x - 300, p.y - 34], R = p.r || [x + 172, p.y - 40], sag = dip * 20;
		line(g, [[L[0], L[1] + 30], [L[0], L[1] - 16]], '#8d6048', 7);
		const at = (k) => [lerp(L[0], R[0], k), lerp(L[1], R[1], k) + Math.sin(k * Math.PI) * (30 + sag)];
		const kx = clamp((x - L[0]) / (R[0] - L[0]), 0.1, 0.9);
		g.beginPath();
		g.moveTo(...L);
		g.quadraticCurveTo(lerp(L[0], x, 0.6), p.y - 8 + sag * 0.6, x, p.y - 2 + sag * 0.3);
		g.quadraticCurveTo(lerp(x, R[0], 0.4), p.y - 8 + sag * 0.6, ...R);
		g.strokeStyle = '#fff2dc';
		g.lineWidth = 3;
		g.stroke();
		[0.14, 0.3, 0.44, 0.8, 0.92].forEach((k, i) => {
			if (Math.abs(k - kx) < 0.09) return;
			const [cx, cy] = at(k), c = CLOTHES[(i + (p.i || 0)) % CLOTHES.length];
			g.save();
			g.translate(cx, cy - 12);
			cloth(g, ...c, Math.sin(t * 1.7 + i * 1.3) * 0.1 + dip * Math.sin(t * 13 + i) * 0.4);
			g.restore();
		});
	},
};
/** The grip: always the same yellow, so one knows at a glance what can be held. */
export const grip = (g, x, y, t, near) => {
	const k = near ? 1 : 0.5 + 0.5 * Math.sin(t * 3);
	dot(g, x, y, 30 + k * 6, 30 + k * 6, rad(g, x, y, 34, 'rgba(255,221,96,.55)', 'rgba(255,221,96,0)'));
	shade(g, 6, 3);
	rr(g, x - 17, y - 5, 34, 10, 5, lin(g, 0, y - 5, 0, y + 5, '#fff0a6', '#f2ad1e'));
	flat(g);
	if (near) { g.beginPath(); g.arc(x, y, 26, 0, TAU); g.strokeStyle = '#fff6cf'; g.lineWidth = 3; g.stroke(); }
};
export const reel = (g, x, y, t, a = 1) => {
	g.save();
	g.globalAlpha = a;
	g.translate(x, y + Math.sin(t * 2.4 + x) * 4);
	dot(g, 0, 0, 38, 38, rad(g, 0, 0, 38, 'rgba(255,244,200,.75)', 'rgba(255,244,200,0)'));
	g.scale(0.72 + 0.28 * Math.abs(Math.cos(t * 1.6 + x)), 1);
	shade(g, 7, 4);
	dot(g, 0, 0, 20, 20, rad(g, -6, -8, 32, '#fff6cc', '#ffc53a', '#d97b12'));
	flat(g);
	for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU + t; dot(g, Math.cos(q) * 11.5, Math.sin(q) * 11.5, 4.4, 4.4, '#8a4a10'); }
	dot(g, 0, 0, 3.4, 3.4, '#8a4a10');
	g.restore();
};
export const water = (g, p, t, calm) => {
	const { x, y, w } = p;
	g.save();
	rr(g, x, y - 6, w, 14, 4);
	g.clip();
	g.fillStyle = lin(g, 0, y - 6, 0, y + 8, '#8be0ee', '#2a93bd');
	g.fillRect(x, y - 6, w, 14);
	for (let i = 0; i < 5; i++) { const k = ((t * 14 + i * (w / 5)) % (w + 40)) - 20; dot(g, x + k, y - 3 + (i % 3) * 3, 16, 1.6, 'rgba(255,255,255,.6)'); }
	const f = calm ? 0.3 : (Math.sin(t * 0.5) + 1) / 2;
	dot(g, x + 24 + f * (w - 48), y + 2, 9, 3, '#ff7a3d');
	path(g, [[x + 24 + f * (w - 48) - 8, y + 2], [x + 24 + f * (w - 48) - 16, y - 2], [x + 24 + f * (w - 48) - 16, y + 6]], '#ff9b5c');
	g.restore();
};

/* ---------- the stuntman ---------- */
const POSE = {
	stand: [[2, -39], [0, -22], [-1, 11], [11, -7], [15, 8], [-10, -7], [-13, 8], [5, 28], [5, 45], [-6, 28], [-8, 45]],
	aim: [[13, -27], [5, -12], [-10, 17], [-9, -8], [-27, -5], [-6, -4], [-23, 4], [9, 26], [2, 45], [0, 30], [-15, 45]],
	fly: [[13, -35], [5, -20], [-5, 10], [22, -11], [41, -17], [-4, -36], [-6, -55], [-6, 31], [-26, 37], [9, 27], [-5, 45]],
	fall: [[4, -37], [0, -21], [0, 11], [16, -30], [30, -40], [-16, -29], [-31, -38], [13, 24], [20, 42], [-12, 25], [-22, 41]],
	tuck: [[10, -21], [-3, -13], [-10, 13], [8, 2], [20, 7], [4, 5], [17, 13], [14, 0], [3, 18], [11, 5], [-1, 21]],
	cheer: [[1, -39], [0, -22], [0, 11], [15, -34], [19, -53], [-15, -34], [-19, -53], [6, 28], [8, 45], [-6, 28], [-8, 45]],
};
/** How each of them stands, and what he does after a landing: the joints that differ from «stand» and «cheer». */
const J0 = (base, o) => base.map((q, i) => o[i] || q);
const S = (o) => J0(POSE.stand, o), C = (o) => J0(POSE.cheer, o);
const STAND = {
	hero: S({ 3: [18, -10], 4: [9, 5], 5: [-17, -10], 6: [-9, 5], 7: [8, 28], 8: [12, 45], 9: [-9, 28], 10: [-13, 45] }),
	slouch: S({ 0: [8, -36], 1: [2, -21], 2: [3, 12], 3: [12, -5], 4: [8, 9], 5: [-9, -5], 6: [-4, 9], 7: [9, 28], 8: [12, 45], 9: [0, 29], 10: [-10, 45] }),
	claws: S({ 0: [6, -36], 1: [2, -20], 3: [20, -13], 4: [31, 3], 5: [-18, -13], 6: [-29, 3], 7: [11, 27], 8: [15, 45], 9: [-11, 27], 10: [-16, 45] }),
	cheeky: S({ 0: [5, -38], 2: [-5, 12], 3: [18, -29], 4: [10, -45], 5: [-17, -8], 6: [-9, 6], 7: [7, 27], 8: [13, 45], 9: [-7, 29], 10: [-7, 45] }),
	dizzy: S({ 0: [-3, -38], 3: [19, -16], 4: [31, -8], 5: [-18, -18], 6: [-31, -12], 7: [8, 28], 8: [13, 45], 9: [-8, 28], 10: [-13, 45] }),
	knock: S({ 0: [7, -37], 1: [2, -22], 3: [13, -7], 4: [19, -18], 5: [-9, -7], 6: [6, -14], 7: [2, 28], 8: [9, 45], 9: [-1, 28], 10: [-8, 45] }),
	ready: S({ 0: [4, -36], 1: [-1, -19], 2: [-3, 14], 3: [15, -12], 4: [27, -20], 5: [-14, -9], 6: [2, -8], 7: [13, 26], 8: [17, 45], 9: [-14, 27], 10: [-20, 45] }),
	smug: S({ 0: [0, -39], 3: [16, -11], 4: [29, -19], 5: [-11, -5], 6: [-5, 9], 7: [7, 28], 8: [10, 45], 9: [-6, 28], 10: [-9, 45] }),
	calm: S({ 0: [2, -38], 3: [12, -5], 4: [4, 7], 5: [-9, -5], 6: [3, 8], 7: [6, 28], 8: [9, 45], 9: [-6, 28], 10: [-9, 45] }),
	hips: S({ 0: [3, -39], 2: [-3, 11], 3: [18, -9], 4: [7, 6], 5: [-17, -9], 6: [-9, 6], 7: [6, 28], 8: [14, 45], 9: [-5, 29], 10: [-6, 45] }),
	sway: S({ 0: [-5, -37], 1: [-4, -21], 2: [3, 11], 3: [13, -20], 4: [24, -33], 5: [-18, -22], 6: [-29, -31], 7: [8, 28], 8: [5, 45], 9: [-2, 29], 10: [-10, 45] }),
	box: S({ 0: [7, -36], 1: [2, -20], 3: [14, -5], 4: [20, -24], 5: [-3, -4], 6: [11, -20], 7: [10, 27], 8: [13, 45], 9: [-9, 27], 10: [-15, 45] }),
	brood: S({ 0: [5, -37], 3: [11, -6], 4: [10, 10], 5: [-9, -6], 6: [-10, 10], 7: [4, 28], 8: [6, 45], 9: [-4, 28], 10: [-6, 45] }),
	robot: S({ 0: [1, -39], 3: [19, -8], 4: [20, 10], 5: [-18, -8], 6: [-20, 10], 7: [10, 28], 8: [12, 45], 9: [-10, 28], 10: [-12, 45] }),
	pocket: S({ 0: [3, -38], 3: [14, -7], 4: [7, -14], 5: [-11, -5], 6: [-5, 9], 7: [6, 28], 8: [11, 45], 9: [-6, 28], 10: [-8, 45] }),
	folded: S({ 0: [1, -39], 3: [17, -9], 4: [-5, -8], 5: [-16, -9], 6: [9, -5], 7: [10, 28], 8: [13, 45], 9: [-10, 28], 10: [-13, 45] }),
	kungfu: S({ 0: [4, -33], 1: [-1, -17], 2: [-4, 15], 3: [16, -18], 4: [32, -25], 5: [-15, -8], 6: [-3, -3], 7: [15, 25], 8: [18, 45], 9: [-17, 27], 10: [-24, 45] }),
	drunk: S({ 0: [-7, -34], 1: [-6, -18], 2: [2, 13], 3: [11, -23], 4: [24, -20], 5: [-19, -12], 6: [-11, -27], 7: [13, 22], 8: [22, 37], 9: [-2, 29], 10: [-6, 45] }),
	books: S({ 0: [4, -38], 3: [14, -20], 4: [17, -37], 5: [-10, -5], 6: [5, -5], 7: [3, 28], 8: [6, 45], 9: [-3, 28], 10: [-4, 45] }),
	swagger: S({ 0: [-3, -39], 1: [-3, -22], 2: [4, 11], 3: [17, -10], 4: [30, -13], 5: [-19, -10], 6: [-31, -14], 7: [13, 26], 8: [15, 45], 9: [-5, 29], 10: [-11, 45] }),
	ballet: S({ 0: [0, -41], 1: [0, -24], 2: [0, 8], 3: [17, -34], 4: [8, -56], 5: [-17, -34], 6: [-7, -57], 7: [4, 26], 8: [-3, 45], 9: [-3, 26], 10: [4, 45] }),
	west: S({ 0: [2, -38], 3: [15, -6], 4: [13, 9], 5: [-14, -6], 6: [-13, 9], 7: [10, 28], 8: [15, 45], 9: [-9, 28], 10: [-14, 45] }),
	mirror: S({ 0: [-3, -38], 3: [16, -7], 4: [3, -13], 5: [-15, -12], 6: [-26, -4], 7: [6, 28], 8: [9, 45], 9: [-7, 28], 10: [-10, 45] }),
	jog: S({}),
};
const CHEER = {
	shrug: C({ 0: [4, -38], 3: [17, -9], 4: [28, -21], 5: [-17, -9], 6: [-28, -21] }), wings: C({ 0: [2, -41], 3: [19, -22], 4: [39, -25], 5: [-19, -22], 6: [-39, -25] }),
	point: C({ 3: [18, -24], 4: [34, -33], 5: [-16, -9], 6: [-8, 5] }), crane: C({ 0: [1, -41], 3: [18, -32], 4: [29, -46], 5: [-18, -32], 6: [-29, -46], 7: [15, 9], 8: [14, 27], 9: [-2, 28], 10: [-2, 45] }),
	roar: C({ 0: [4, -36], 1: [2, -20], 3: [22, -19], 4: [34, -34], 5: [-20, -19], 6: [-32, -34], 7: [12, 26], 8: [16, 45], 9: [-12, 26], 10: [-17, 45] }), splits: C({ 3: [18, -33], 4: [30, -49], 5: [-18, -33], 6: [-30, -49], 7: [18, 22], 8: [34, 32], 9: [-18, 22], 10: [-34, 32] }),
	wind: C({ 0: [-6, -38], 1: [-3, -22], 3: [9, -5], 4: [16, 9], 5: [-15, -8], 6: [-24, 4] }), silly: C({ 0: [6, -38], 3: [19, -28], 4: [13, -46], 5: [-18, -10], 6: [-24, 7], 7: [13, 22], 8: [4, 36] }),
	bow: C({ 0: [21, -24], 1: [11, -12], 2: [-4, 13], 3: [18, 4], 4: [2, 4], 5: [-6, -2], 6: [-18, 10] }), palms: C({ 3: [17, -8], 4: [28, 6], 5: [-17, -8], 6: [-28, 6] }), nod: S({ 0: [6, -36], 3: [13, -6], 4: [7, -14], 5: [-11, -5], 6: [-5, 9] }),
	fist: C({ 3: [13, -36], 4: [16, -56], 5: [-17, -9], 6: [-9, 6] }), sway2: C({ 0: [-5, -37], 1: [-4, -21], 2: [4, 11], 3: [15, -33], 4: [26, -44], 5: [-19, -16], 6: [-31, -25] }), arms: C({ 0: [1, -41], 3: [21, -34], 4: [23, -55], 5: [-21, -34], 6: [-23, -55], 7: [10, 28], 8: [13, 45], 9: [-10, 28], 10: [-13, 45] }),
	sandwalk: C({ 0: [7, -37], 3: [16, -12], 4: [24, 3], 5: [-13, -14], 6: [-22, -2], 7: [15, 23], 8: [20, 41], 9: [-12, 26], 10: [-24, 45] }), kneel: C({ 0: [14, -17], 1: [6, -5], 2: [-8, 20], 3: [18, 14], 4: [22, 38], 5: [-13, -16], 6: [-29, -28], 7: [12, 24], 8: [10, 45], 9: [-16, 43], 10: [-34, 45] }),
	world: C({ 0: [0, -42], 3: [20, -30], 4: [36, -43], 5: [-20, -30], 6: [-36, -43], 7: [8, 28], 8: [12, 45] }), thumb: C({ 0: [1, -39], 3: [19, -19], 4: [22, -39], 5: [-18, -8], 6: [-20, 10], 7: [9, 28], 8: [11, 45] }), drive: C({ 0: [0, -37], 3: [16, -12], 4: [27, -20], 5: [-7, -9], 6: [20, -12] }),
	kick: C({ 0: [-14, -33], 1: [-9, -18], 2: [-2, 12], 3: [6, -22], 4: [15, -34], 5: [-20, -8], 6: [-9, -10], 7: [18, 3], 8: [38, -12], 9: [-4, 29], 10: [-5, 45] }), pant: C({ 0: [21, -21], 1: [11, -9], 2: [-7, 13], 3: [15, 6], 4: [12, 23], 5: [4, 8], 6: [1, 23], 7: [9, 27], 8: [8, 45], 9: [-3, 28], 10: [-9, 45] }),
	handup: C({ 0: [0, -40], 3: [9, -38], 4: [12, -61], 5: [-10, -5], 6: [4, -5] }), hatoff: C({ 0: [3, -38], 3: [20, -27], 4: [16, -47], 5: [-17, -9], 6: [-9, 6] }), open: C({ 3: [17, -9], 4: [30, -5], 5: [-17, -9], 6: [-30, -5] }), pirouette: C({ 0: [0, -42], 1: [0, -25], 2: [0, 7], 3: [16, -36], 4: [6, -58], 5: [-16, -36], 6: [-6, -58], 7: [16, 18], 8: [1, 29], 9: [0, 26], 10: [0, 45] }),
	dance: C({ 0: [5, -38], 2: [-4, 11], 3: [18, -30], 4: [29, -45], 5: [-17, -10], 6: [-26, 3], 7: [13, 24], 8: [19, 41], 9: [-7, 29], 10: [-6, 45] }), faint: C({ 0: [-8, -36], 1: [-5, -21], 2: [3, 12], 3: [14, -34], 4: [0, -45], 5: [-17, -9], 6: [-23, 8] }),
};
const mixPose = (a, b, k) => a.map(([x, y], i) => [lerp(x, b[i][0], k), lerp(y, b[i][1], k)]);
/** Joints around the centre for the state of the take; `st` keeps the last pose so that nothing jumps. who = the actor, for his own pose. */
export function posture(s, st, dt, t, pull = 0, who = null) {
	if (s.rag && (!s.ok || s.lucky)) return s.rag.map((q) => [q.x, q.y]); // a rag doll moves by itself
	let want = POSE.stand;
	if (s.mode === 'done' && s.ok) { const own = who && CHEER[who.cheer], quiet = who && /^(nod|kneel|bow|thumb|crane|kick|pirouette|wings|open)$/.test(who.cheer); want = (own || POSE.cheer).map(([x, y], i) => [x, y + (i > 2 && i < 7 ? Math.sin(t * 13 + i) * (quiet ? 0.8 : own ? 2.4 : 4) : 0)]); }
	else if (s.mode === 'aim') {
		const k = who && who.stand, own = (k && STAND[k]) || POSE.stand, sway = k === 'sway' || k === 'drunk' || k === 'dizzy' ? Math.sin(t * 1.9) * 3.4 : 0, beat = k === 'box' ? Math.abs(Math.sin(t * 6)) * 2 : 0;
		want = mixPose(k === 'jog' ? jog(t * 9) : own, POSE.aim, clamp(pull * 1.4, 0, 1)).map(([x, y], i) => [x + (i < 7 ? sway * (1 - (y + 45) / 100) : 0), y + (i < 7 ? Math.sin(t * 2.6) * 0.9 - beat : 0)]);
	}
	else if (s.mode === 'fly') want = s.hold ? POSE.tuck : s.vy > 260 ? POSE.fall.map(([x, y], i) => (i > 2 ? [x + Math.sin(t * 17 + i) * 3, y + Math.cos(t * 15 + i) * 3] : [x, y])) : POSE.fly;
	else if (s.mode === 'swing') {
		const L = s.len, lag = clamp(-s.w * 3.4 * s.dir, -20, 20) * s.dir;
		want = [[4, -L + 28], [0, -L + 43], [lag * 0.2, 13], [9, -L + 22], [5, -L + 1], [-9, -L + 22], [-5, -L + 1], [lag * 0.7 + 4, 32], [lag * 1.5 + 2, 50], [lag * 0.6 - 4, 33], [lag * 1.2 - 5, 51]];
	} else if (s.mode === 'run' && s.rolling > 0) want = POSE.tuck;
	else if (s.mode === 'run') want = jog(s.x * 0.05);
	const k = 1 - Math.exp(-dt * (s.mode === 'run' ? 30 : 19));
	st.pose = st.pose ? mixPose(st.pose, want, k) : want.map((q) => [...q]);
	const dir = s.dir || 1, sin = Math.sin(s.a), cos = Math.cos(s.a);
	return st.pose.map(([x, y]) => [s.x + x * dir * cos - y * sin, s.y + x * dir * sin + y * cos]);
}
const jog = (f) => {
		const leg = (q) => { const c = Math.cos(q), n = Math.sin(q); return [[c * 11 + 5, 27 - Math.max(0, n) * 6], [c * 19 - Math.max(0, n) * 9, 45 - Math.max(0, n) * 19]]; }, A = leg(f), B = leg(f + Math.PI), b = Math.abs(Math.sin(f)) * 3;
		return [[9, -39 - b], [5, -22 - b], [-2, 10 - b], [12 - Math.cos(f) * 14, -10 - b], [22 - Math.cos(f) * 22, -6 - b], [0 + Math.cos(f) * 14, -10 - b], [8 + Math.cos(f) * 22, -4 - b], A[0], A[1], B[0], B[1]];
};
/**
 * J: eleven joints in the world, p = one of ACTORS or DIRECTORS. mood: cool | fly | dizzy | happy | shout | cross
 * He is made of stiff pieces like a little man of bricks: the joints only say how far head, arms and legs are turned; nothing bends.
 * back: seen from behind. hang: the hands hold the grip and stay exactly where they are; prop: what he has in his hand is drawn too.
 */
const B = 0.4; // sheet → world
export function hero(g, J, p, { dir = 1, mood = 'cool', t = 0, wet = 0, hang = false, prop = mood === 'cool' && !hang, back = false } = {}) {
	const [hd, neck, hip, , h1, , h2, , f1, , f2] = J, small = p.small || 1, fat = p.fat || 1;
	g.save();
	if (hang) { const x = (h1[0] + h2[0]) / 2, y = (h1[1] + h2[1]) / 2, q = Math.atan2(hip[1] - neck[1], hip[0] - neck[0]); g.translate(x + Math.cos(q) * 15, y + Math.sin(q) * 15); g.scale(0.88, 0.88); g.translate(-x, -y); } // a big head needs room under the bar
	if (small !== 1) { const ax = hang ? (h1[0] + h2[0]) / 2 : (f1[0] + f2[0]) / 2, ay = hang ? Math.min(h1[1], h2[1]) : Math.max(f1[1], f2[1]) + 5; g.translate(ax, ay); g.scale(small, small); g.translate(-ax, -ay); }
	const turn = Math.atan2(hip[1] - neck[1], hip[0] - neck[0]) - Math.PI / 2, co = Math.cos(turn), si = Math.sin(turn);
	const on = ([x, y]) => { const a = x - neck[0], b = y - neck[1]; return [150 + ((a * co + b * si) * dir) / B, 216 + (-a * si + b * co) / B]; };
	const leg = (q) => { const [x, y] = on(q), a = Math.atan2(x - 150, y - 290); return -Math.sign(a) * Math.max(0, Math.abs(a) - 0.24) * 1.35; };
	const arm = (side, q, only) => { let [x, y] = on(q); if (hang) { x = 150 + (side ? 34 : -34); y -= 42 / small; } const [jx, jy] = JOINT.arm[side], d = Math.hypot(x - jx, y - jy); return armIn(g, p, side, Math.atan2(x - jx, y - jy), hang ? Math.max(0.7, d / JOINT.hand) : 1, only); };
	g.translate(neck[0], neck[1]); g.rotate(turn); g.scale(B * dir * (0.5 + fat / 2), B); g.translate(-150, -216);
	if (!back) backIn(g, p, t);
	legIn(g, p, 0, leg(f2)); legIn(g, p, 1, leg(f1));
	if (p.tutu) for (let i = -4; i <= 4; i++) { g.save(); g.translate(150 + i * 15, 306); g.rotate(-i * 0.22); dot(g, 0, 18, 13, 31, i % 2 ? '#3a3648' : '#1c1926'); g.restore(); }
	chestIn(g, p, t, back);
	if (back) backIn(g, p, t); // cape and long hair lie over his back
	arm(0, h2);
	const hand = arm(1, h1);
	g.save(); g.translate(150, 208); const [hx, hy] = on(hd); g.rotate(clamp(Math.atan2(hx - 150, 216 - hy) * 0.6, -0.4, 0.4)); g.translate(-150, -208);
	headIn(g, p, { mood, t, wet, back });
	g.restore();
	if (hang) { arm(0, h2, true); arm(1, h1, true); }
	if (prop && p.prop) { g.save(); g.translate(hand[0], hand[1]); propIn(g, p, t); g.restore(); }
	g.restore();
	if (mood === 'dizzy') for (let i = 0; i < 4; i++) { const q = t * 4 + (i * TAU) / 4; star(g, hd[0] + Math.cos(q) * 40, hd[1] - 42 + Math.sin(q) * 8, 5.5, '#ffe169'); }
}
/** Studs of the bricks along the top of something, from x0 to x1 at height y (a number, or a function of x); c light, d dark, z size. One path for all: cheap. */
export function studs(g, x0, x1, y, c, d, z = 1) {
	const w = 22 * z, a = Math.ceil((x0 + 7 * z) / w), b = Math.floor((x1 - 7 * z) / w), at = typeof y === 'function' ? y : () => y;
	g.beginPath(); for (let i = a; i <= b; i++) g.rect(i * w - 6 * z, at(i * w) - 5 * z, 12 * z, 6 * z); g.fillStyle = d; g.fill();
	g.beginPath(); for (let i = a; i <= b; i++) { const Y = at(i * w) - 5 * z; g.moveTo(i * w + 6 * z, Y); g.ellipse(i * w, Y, 6 * z, 2.3 * z, 0, 0, TAU); } g.fillStyle = c; g.fill();
}
const SHOW = [[0, -39], [0, -22], [0, 11], [17, -9], [31, 4], [-14, -7], [-22, 12], [5, 28], [5, 45], [-5, 28], [-5, 45]];
/** Only the head, 74 wide round (0, 0). */
export function head(g, p, { mood = 'cool', t = 0 } = {}) { g.save(); g.scale(U, U); g.translate(-150, p.hi ? -130 : -146); headIn(g, p, { mood, t }); g.restore(); }
/** Poster: the figure to its knees with what it holds, in a box of 120 × 130 round (0, 0); full = from head to foot. */
export function bust(g, p, { mood = 'cool', t = 0, full = 0 } = {}) {
	const z = full ? (p.hi ? 0.98 : 1.04) : p.hi ? 1.02 : 1.12;
	g.save(); g.translate(p.prop ? -5 : 0, full ? (p.hi ? 13 : 11) : p.hi ? 31 : 26); g.scale(z, z); hero(g, SHOW, p, { mood, t, prop: true }); g.restore();
}
export const star = (g, x, y, r, c) => { g.beginPath(); for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU - Math.PI / 2, k = i % 2 ? r * 0.46 : r; g.lineTo(x + Math.cos(q) * k, y + Math.sin(q) * k); } g.closePath(); g.fillStyle = c; g.fill(); };

/* ---------- the crew ---------- */
/** The director on his chair with a megaphone. mood: 'wait' | 'shout' | 'glad' | 'cross' */
export function director(g, x, y, t, mood, p) {
	g.save();
	g.translate(x, y);
	const up = mood === 'glad' ? Math.abs(Math.sin(t * 9)) * 8 : 0, lean = mood === 'shout' ? -4 : 0;
	dot(g, 0, 2, 38, 6, 'rgba(60,24,50,.28)');
	line(g, [[-20, 0], [18, -34]], '#a9714a', 5); line(g, [[20, 0], [-18, -34]], '#8d5638', 5);
	line(g, [[22, -38], [25, -84]], '#8d5638', 5); rr(g, 19, -84, 9, 28, 3, '#36a3ab');
	rr(g, -24, -40, 48, 9, 4, '#2f8f98');
	g.translate(lean, -up);
	// he sits: both legs straight out, one hand with the megaphone
	const h = mood === 'cross' ? [-14, -112] : mood === 'glad' ? [-26, -112] : [-34, -80];
	hero(g, [[0, -99], [2, -82], [2, -49], [0, 0], h, [0, 0], [16, -54], [0, 0], [-40, -50], [0, 0], [-40, -46]], p, { dir: -1, mood: mood === 'glad' ? 'happy' : mood === 'wait' ? 'cool' : mood, t, prop: false });
	if (mood !== 'cross') { g.save(); g.translate(h[0] + 2, h[1] + 2); g.rotate(mood === 'glad' ? 0.7 : 0.16); path(g, [[4, -5], [-24, -15], [-24, 13], [4, 5]], '#fffaf0'); rr(g, 1, -6, 8, 12, 3, '#e4576b'); rr(g, -27, -16, 5, 30, 2.500, '#e4576b'); g.restore(); }
	g.restore();
}
/** Film camera on a tripod, a lamp beside it. */
export function camera(g, x, y, t, look = 0) {
	dot(g, x, y + 2, 34, 5, 'rgba(60,24,50,.28)');
	for (const k of [-22, 2, 22]) line(g, [[x, y - 58], [x + k, y]], '#4a4468', 5);
	g.save();
	g.translate(x, y - 66);
	g.rotate(look);
	for (const [cx, r] of [[-9, 15], [17, 13]]) { dot(g, cx, -27, r, r, lin(g, 0, -42, 0, -12, '#6a6296', '#2f2a4e')); for (let i = 0; i < 3; i++) { const q = t * 3 + (i * TAU) / 3; dot(g, cx + Math.cos(q) * r * 0.5, -27 + Math.sin(q) * r * 0.5, 3, 3, '#b9b1e2'); } }
	rr(g, -24, -16, 50, 30, 6, lin(g, 0, -16, 0, 14, '#7a72a8', '#3a3460'));
	path(g, [[-24, -9], [-42, -15], [-42, 13], [-24, 7]], '#2f2a4e');
	dot(g, 17, -7, 3, 3, Math.floor(t * 2) % 2 ? '#ff4d5e' : '#8a2f3f');
	g.restore();
}
