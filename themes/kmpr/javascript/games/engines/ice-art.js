/** «کاروان یخ» artwork: every vehicle, prop and face is drawn here with canvas paths (seen from above, nose up). */
const INK = '#16120f';
export const rr = (g, x, y, w, h, r, fill, line = 0) => {
	g.beginPath();
	g.roundRect(x, y, w, h, r);
	if (fill) { g.fillStyle = fill; g.fill(); }
	if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); }
};
export const oval = (g, x, y, rx, ry, fill, line = 0) => {
	g.beginPath();
	g.ellipse(x, y, rx, ry, 0, 0, 7);
	if (fill) { g.fillStyle = fill; g.fill(); }
	if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); }
};
export const poly = (g, p, fill, line = 0) => {
	g.beginPath();
	for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
	g.closePath();
	if (fill) { g.fillStyle = fill; g.fill(); }
	if (line) { g.strokeStyle = INK; g.lineWidth = line; g.lineJoin = 'round'; g.stroke(); }
};
const stroke = (g, col, w, fn) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); fn(g); g.stroke(); };
const wheels = (g, x, ys, w = 7, h = 15) => ys.forEach((y) => [-1, 1].forEach((s) => rr(g, s * x - w / 2, y - h / 2, w, h, 3, '#23262f')));
const flower = (g, x, y, r, a, b) => {
	for (let i = 0; i < 6; i++) oval(g, x + Math.cos(i * 1.047) * r, y + Math.sin(i * 1.047) * r, r * 0.62, r * 0.62, a);
	oval(g, x, y, r * 0.6, r * 0.6, b);
};
const ice = (g, x, y, s) => {
	rr(g, x, y, s, s, 3, '#bff0ff', 1.4);
	poly(g, [x + 2, y + 2, x + s - 4, y + 2, x + 2, y + s - 4], '#eefcff');
};
const lights = (g, x, y, c = '#fff3b0') => [-1, 1].forEach((s) => rr(g, s * x - 4, y, 8, 5, 2, c, 1.2));

/** name: [width, height, painter] — origin in the middle. `n` = ice blocks left (0–6). */
const truck = (n) => (g) => {
	wheels(g, 21, [-32, 12, 33], 8, 17);
	// cargo bed with painted sides
	rr(g, -21, -16, 42, 62, 5, '#0fa3a3', 2);
	rr(g, -17, -12, 34, 54, 3, '#0b6f78', 1.2);
	for (let i = 0; i < 6; i++) if (i < n) ice(g, i % 2 ? 1 : -15, -10 + Math.floor(i / 2) * 17, 14.5);
	for (let i = 0; i < 5; i++) { oval(g, -19, -10 + i * 12.5, 1.7, 1.7, '#ffd23f'); oval(g, 19, -10 + i * 12.5, 1.7, 1.7, '#ff7aa2'); }
	// cab
	rr(g, -19, -47, 38, 31, [10, 10, 5, 5], '#17c3b2', 2);
	rr(g, -14, -38, 28, 9, 3, '#123a4a', 1.2);
	poly(g, [-12, -37, -3, -37, -8, -30, -12, -30], '#8fe3ef');
	rr(g, -15, -27, 30, 9, 3, '#ffd23f', 1.2);
	flower(g, 0, -22.5, 3, '#ff5d8f', '#fff');
	lights(g, 13, -49);
	stroke(g, '#ff5d8f', 1.6, (c) => { c.moveTo(-19, -52); c.quadraticCurveTo(0, -47, 19, -52); });
	[-14, -5, 5, 14].forEach((x, i) => oval(g, x, -50 + (i % 3 ? 1 : 0), 2, 2.6, ['#ffd23f', '#ff7aa2', '#7ce0ff', '#ffd23f'][i]));
};
const trike = (n) => (g) => {
	wheels(g, 15, [16], 7, 15);
	rr(g, -3.5, -33, 7, 15, 3, '#23262f');
	rr(g, -14, 2, 28, 28, 5, '#ffc02e', 2);
	rr(g, -11, 5, 22, 22, 3, '#c9820b', 1.2);
	for (let i = 0; i < 4; i++) if (i < Math.ceil(n * 0.67)) ice(g, i % 2 ? 0.5 : -10, 6 + Math.floor(i / 2) * 10, 9.5);
	rr(g, -5, -24, 10, 28, 4, '#e9512b', 1.6);
	stroke(g, INK, 4.6, (c) => { c.moveTo(-13, -19); c.lineTo(13, -19); });
	stroke(g, '#dfe7ee', 2.4, (c) => { c.moveTo(-13, -19); c.lineTo(13, -19); });
	rr(g, -9, -14, 18, 13, 6, '#4f46b8', 1.6);
	oval(g, 0, -10, 7.5, 7.5, '#2a1a14', 1.4);
	poly(g, [-6, -4, 6, -4, 10, 9, 3, 6, -2, 10, -4, 4], '#ffdf57', 1.2);
	oval(g, 0, -34, 3.4, 2.4, '#fff3b0', 1);
};
const van = (g) => { // a rival's ice-cream van
	wheels(g, 17, [-20, 20]);
	rr(g, -18, -34, 36, 68, 8, '#ff8fb1', 2);
	rr(g, -14, -25, 28, 9, 3, '#3b2140', 1.2);
	for (let i = 0; i < 4; i++) rr(g, -14 + i * 7, -11, 7, 40, 0, i % 2 ? '#fff6ec' : '#ff6f91');
	rr(g, -14, -11, 28, 40, 2, null, 1.2);
	poly(g, [-5, 12, 5, 12, 0, 25], '#e6a25a', 1.2);
	oval(g, 0, 8, 7, 7, '#fffaf0', 1.4);
	oval(g, 1, 2, 2.6, 2.6, '#e63956', 1);
	lights(g, 12, -36);
};
const scooter = (g) => {
	rr(g, -3, -21, 6, 12, 3, '#23262f');
	rr(g, -3, 9, 6, 12, 3, '#23262f');
	rr(g, -5, -12, 10, 26, 4, '#7ad957', 1.5);
	stroke(g, INK, 3.6, (c) => { c.moveTo(-9, -11); c.lineTo(9, -11); });
	rr(g, -8, -6, 16, 11, 5, '#ff7a3d', 1.4);
	oval(g, 0, -3, 6, 6, '#fff6ec', 1.4);
	rr(g, -4.5, -8, 9, 3, 1.5, '#ff7a3d');
	rr(g, -7, 7, 14, 11, 2, '#fff6ec', 1.4);
};
const samovar = (g) => { // rival tea truck that spills hot tea
	wheels(g, 17, [-19, 19]);
	rr(g, -18, -31, 36, 62, 7, '#8a5cf0', 2);
	rr(g, -13, -23, 26, 8, 3, '#2a1c52', 1.2);
	oval(g, 0, 8, 14, 14, '#e7a93b', 2);
	oval(g, 0, 8, 9, 9, '#ffd676', 1.2);
	oval(g, 0, 8, 4, 4, '#fff', 1);
	rr(g, -2.5, 20, 5, 9, 2, '#e7a93b', 1.2);
	lights(g, 12, -33);
};
const khanCar = (g) => { // Khan-Salar's long white parade car, parasol up
	wheels(g, 18, [-28, 28]);
	rr(g, -19, -45, 38, 90, [16, 16, 9, 9], '#fdfaf3', 2);
	rr(g, -14, -26, 28, 9, 3, '#33405e', 1.2);
	rr(g, -13, -13, 26, 30, 5, '#b4304f', 1.4);
	stroke(g, '#d9b45a', 2, (c) => { c.moveTo(-15, 34); c.lineTo(15, 34); c.moveTo(-15, 39); c.lineTo(15, 39); });
	for (let i = 0; i < 8; i++) {
		g.beginPath();
		g.moveTo(0, 3);
		g.arc(0, 3, 17, i * 0.785, (i + 1) * 0.785);
		g.closePath();
		g.fillStyle = i % 2 ? '#fff6e0' : '#f0b429';
		g.fill();
	}
	oval(g, 0, 3, 17, 17, null, 1.6);
	oval(g, 0, 3, 2, 2, INK);
	lights(g, 12, -47);
};
/** Bosses: floats of the rival's street parade. */
const float = (body, trim, top) => (g) => {
	wheels(g, 38, [-36, 0, 36], 9, 19);
	rr(g, -38, -52, 76, 104, 12, body, 2.4);
	rr(g, -32, -46, 64, 92, 8, null, 1.4);
	for (let i = 0; i < 7; i++) { oval(g, -35, -42 + i * 14, 3, 3, trim, 1); oval(g, 35, -42 + i * 14, 3, 3, trim, 1); }
	top(g);
};
const FACE = (g, y, sad) => {
	[-9, 9].forEach((x) => { oval(g, x, y, 4, 5, '#fff', 1.4); oval(g, x, y + 1, 1.8, 2.2, INK); });
	stroke(g, INK, 2.4, (c) => { c.moveTo(-14, y - 9); c.lineTo(-5, y - 6); c.moveTo(14, y - 9); c.lineTo(5, y - 6); });
	stroke(g, INK, 2.4, (c) => { c.moveTo(-7, y + (sad ? 13 : 10)); c.quadraticCurveTo(0, y + (sad ? 8 : 15), 7, y + (sad ? 13 : 10)); });
};
export const ART = {
	van: [48, 82, van], scooter: [28, 50, scooter], samovar: [46, 74, samovar], khan: [48, 104, khanCar],
	cone: [98, 126, float('#ff9fbf', '#fff3b0', (g) => { // giant ice-cream
		poly(g, [-17, 12, 17, 12, 0, 46], '#e6a25a', 2);
		oval(g, 0, 0, 25, 23, '#fff6ec', 2); oval(g, -13, -19, 14, 13, '#ff6f91', 2); oval(g, 13, -19, 14, 13, '#8fe3c4', 2);
		FACE(g, -2);
	})],
	pot: [98, 126, float('#8a5cf0', '#ffd23f', (g) => { // giant teapot
		stroke(g, INK, 10, (c) => { c.moveTo(24, 6); c.quadraticCurveTo(38, 0, 28, -18); });
		stroke(g, '#ffd676', 6, (c) => { c.moveTo(24, 6); c.quadraticCurveTo(38, 0, 28, -18); });
		oval(g, -2, 6, 28, 28, '#ffd676', 2.2); oval(g, -2, -20, 12, 6, '#e7a93b', 1.8); oval(g, -2, -27, 4, 4, '#e63956', 1.4);
		g.save(); g.translate(-2, 0); FACE(g, 4); g.restore();
	})],
	sun: [98, 126, float('#1f7fbf', '#ffb347', (g) => { // cardboard sun
		for (let i = 0; i < 12; i++) { const a = i * 0.5236; poly(g, [Math.cos(a - 0.2) * 20, Math.sin(a - 0.2) * 20, Math.cos(a) * 34, Math.sin(a) * 34, Math.cos(a + 0.2) * 20, Math.sin(a + 0.2) * 20], i % 2 ? '#ff8a2b' : '#ffd23f', 1.4); }
		oval(g, 0, 0, 22, 22, '#ffd23f', 2.2); FACE(g, -2);
	})],
	stand: [98, 126, float('#fdfaf3', '#d9b45a', (g) => { // the Khan's own stand
		for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 30, i * 0.6283, (i + 1) * 0.6283); g.closePath(); g.fillStyle = i % 2 ? '#b4304f' : '#fff6e0'; g.fill(); }
		oval(g, 0, 0, 30, 30, null, 2.2); oval(g, 0, 0, 5, 5, '#f0b429', 1.6);
		stroke(g, '#f0b429', 3, (c) => { c.moveTo(-26, 42); c.lineTo(26, 42); });
	})],
	rock: [58, 50, (g) => { poly(g, [-24, 10, -20, -10, -6, -20, 12, -18, 24, -2, 20, 15, 2, 20, -16, 18], '#b98a63', 2); poly(g, [-20, -10, -6, -20, 12, -18, 4, -6, -10, -2], '#dcb389'); }],
	crate: [44, 44, (g) => { rr(g, -18, -18, 36, 36, 4, '#d79a55', 2); stroke(g, '#8f5a26', 4, (c) => { c.moveTo(-12, -12); c.lineTo(12, 12); c.moveTo(12, -12); c.lineTo(-12, 12); }); rr(g, -18, -18, 36, 36, 4, null, 2); }],
	camel: [56, 76, (g) => { [[-9, -14], [9, -14], [-9, 16], [9, 16]].forEach(([x, y]) => oval(g, x, y, 4, 6, '#a86d3a', 1.2)); oval(g, 0, 2, 14, 24, '#d39a5c', 2); oval(g, 0, 2, 9, 11, '#e8432f', 1.4); [-5, 0, 5].forEach((y) => oval(g, 0, 2 + y, 1.6, 1.6, '#ffd23f')); rr(g, -4, -32, 8, 14, 4, '#d39a5c', 1.6); oval(g, 0, -32, 6, 7, '#e0ab70', 1.6); }],
	fuel: [44, 48, (g) => { rr(g, -13, -13, 26, 30, 4, '#2fbf71', 2); rr(g, -7, -20, 12, 8, 2, '#1c8b50', 1.6); rr(g, -2.5, -5, 5, 15, 1.5, '#fff'); rr(g, -7.5, 0, 15, 5, 1.5, '#fff'); }],
	scrap: [32, 32, (g) => { for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * 0.785); rr(g, -2.6, -12, 5.2, 7, 1, '#f0b429', 1.2); g.restore(); } oval(g, 0, 0, 8.5, 8.5, '#f0b429', 1.4); oval(g, 0, 0, 3.4, 3.4, '#8a5a0a', 1); }],
	turbo: [36, 40, (g) => { rr(g, -9, -15, 18, 32, 8, '#ff5a3c', 2); poly(g, [2, -10, -6, 3, -1, 3, -3, 12, 6, -2, 1, -2], '#ffe066', 1.2); }],
	block: [36, 36, (g) => ice(g, -13, -13, 26)],
	shrub: [44, 40, (g) => { [[-9, 4], [8, 5], [0, -6]].forEach(([x, y]) => oval(g, x, y, 11, 9, '#7d9a4f', 1.4)); [[-6, 1], [7, 2], [1, -8]].forEach(([x, y]) => oval(g, x, y, 3, 2.4, '#a9c56d')); }],
	palm: [84, 84, (g) => { for (let i = 0; i < 9; i++) { g.save(); g.rotate(i * 0.698); poly(g, [0, 0, 9, -16, 4, -37, -3, -20], i % 2 ? '#3f8f4f' : '#58ad5d', 1.4); g.restore(); } oval(g, 0, 0, 5, 5, '#8a5a2b', 1.4); }],
	house: [112, 100, (g) => { // mud-brick house with a dome and a wind tower
		rr(g, -48, -34, 96, 76, 5, '#dcae7a', 2); rr(g, -42, -28, 84, 64, 3, '#e9c394', 1.2); oval(g, -14, 6, 22, 22, '#d39f69', 1.8); oval(g, -18, 1, 9, 8, '#ecc99b');
		rr(g, 16, -24, 22, 22, 2, '#b9804c', 1.8); [0, 1, 2].forEach((i) => rr(g, 19.5 + i * 5.6, -20, 3.4, 14, 1, '#5d3b20'));
	}],
	kalut: [120, 150, (g) => { poly(g, [-40, 62, -52, 10, -36, -52, -4, -68, 34, -50, 50, 4, 38, 58, 0, 70], '#a8663f', 2.2); poly(g, [-36, -52, -4, -68, 34, -50, 22, -8, -8, 6, -34, -8], '#d18f5c'); stroke(g, '#8a4f2e', 2.4, (c) => { c.moveTo(-40, 24); c.quadraticCurveTo(0, 40, 42, 20); c.moveTo(-34, 46); c.quadraticCurveTo(0, 58, 36, 42); }); }],
	tent: [90, 80, (g) => { poly(g, [-36, -28, 36, -28, 36, 28, -36, 28], '#2c2433', 2); for (let i = 0; i < 6; i++) rr(g, -36 + i * 12, -28, 6, 56, 0, '#e8432f'); poly(g, [-36, -28, 36, -28, 36, 28, -36, 28], null, 2); stroke(g, '#ffd23f', 2, (c) => { c.moveTo(-36, 0); c.lineTo(36, 0); }); }],
};
for (let n = 0; n <= 6; n++) {
	ART['truck' + n] = [60, 112, truck(n)];
	ART['trike' + n] = [44, 78, trike(n)];
}

/* ---------- faces for the talk strip, 100 × 100 ---------- */
export const FACES = {
	tara(g) {
		rr(g, 0, 0, 100, 100, 0, '#ffd36e');
		rr(g, 18, 78, 64, 40, 18, '#17a9a4', 2.5);
		poly(g, [40, 78, 60, 78, 50, 92], '#fff6ec', 1.6);
		oval(g, 50, 46, 31, 33, '#3a2218', 2.5);
		oval(g, 50, 52, 22, 25, '#f0bd92', 2.2);
		poly(g, [28, 45, 32, 26, 52, 20, 70, 28, 72, 44, 58, 33, 42, 36], '#3a2218');
		for (let i = 0; i < 4; i++) oval(g, 20 - i, 66 + i * 9, 7, 6, '#3a2218', 1.8); // long plait
		rr(g, 13, 99, 9, 6, 2, '#ff5d8f');
		rr(g, 27, 22, 46, 13, 6, '#23405a', 2); rr(g, 31, 25, 15, 7, 3, '#8fe3ef'); rr(g, 54, 25, 15, 7, 3, '#8fe3ef');
		[41, 59].forEach((x) => { oval(g, x, 51, 3, 4, INK); oval(g, x + 1, 49.6, 1, 1, '#fff'); });
		stroke(g, INK, 2.2, (c) => { c.moveTo(36, 44); c.lineTo(45, 43); c.moveTo(55, 43); c.lineTo(64, 44); c.moveTo(43, 64); c.quadraticCurveTo(51, 70, 60, 62); });
		oval(g, 34, 59, 3.6, 2.4, '#ec9b86'); oval(g, 66, 59, 3.6, 2.4, '#ec9b86');
	},
	yunus(g) {
		rr(g, 0, 0, 100, 100, 0, '#8ed0ff');
		rr(g, 18, 80, 64, 40, 18, '#4f46b8', 2.5);
		[[28, 34], [40, 24], [54, 21], [67, 27], [75, 39], [24, 47], [77, 51]].forEach(([x, y]) => oval(g, x, y, 11, 11, '#231713', 2));
		oval(g, 50, 51, 24, 26, '#d59a6b', 2.2);
		[[36, 33], [48, 29], [61, 32]].forEach(([x, y]) => oval(g, x, y, 9, 8, '#231713'));
		poly(g, [24, 76, 50, 84, 76, 75, 82, 88, 52, 98, 20, 90], '#ffdf57', 2.2);
		[41, 60].forEach((x) => { oval(g, x, 51, 3.4, 4.2, INK); oval(g, x + 1.2, 49.4, 1.2, 1.2, '#fff'); });
		stroke(g, INK, 2.6, (c) => { c.moveTo(35, 43); c.quadraticCurveTo(41, 39, 46, 43); c.moveTo(55, 42); c.quadraticCurveTo(61, 37, 66, 42); });
		g.beginPath(); g.moveTo(38, 61); g.quadraticCurveTo(51, 78, 64, 60); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
	},
	khan(g) {
		rr(g, 0, 0, 100, 100, 0, '#c4475f');
		for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(50, 30); g.arc(50, 30, 58, Math.PI + i * 0.5236, Math.PI + (i + 1) * 0.5236); g.closePath(); g.fillStyle = i % 2 ? '#fff6e0' : '#f0b429'; g.fill(); }
		rr(g, 22, 82, 56, 40, 14, '#fdfaf3', 2.5);
		poly(g, [44, 82, 56, 82, 50, 96], '#2f6f5e', 1.6);
		oval(g, 50, 54, 17, 29, '#e8b98d', 2.2);
		rr(g, 33, 22, 34, 11, 4, '#2f6f5e', 2); rr(g, 36, 12, 28, 13, 6, '#2f6f5e', 2);
		[43, 57].forEach((x) => { oval(g, x, 48, 2.6, 3, INK); });
		stroke(g, INK, 2.4, (c) => { c.moveTo(36, 41); c.lineTo(46, 44); c.moveTo(64, 41); c.lineTo(54, 44); });
		poly(g, [48, 50, 53, 60, 46, 60], '#d49b6f', 1.4);
		stroke(g, '#2b211d', 4, (c) => { c.moveTo(50, 64); c.quadraticCurveTo(36, 62, 29, 53); c.moveTo(50, 64); c.quadraticCurveTo(64, 62, 71, 53); });
		rr(g, 43, 69, 14, 6, 2, '#fff', 1.6); rr(g, 49, 69, 4.5, 6, 1, '#f0b429', 1);
	},
};
