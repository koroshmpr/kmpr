/**
 * «گشنه‌سواران» — the pictures: what flies, and the food that falls out of it. Every one is painted once into a small canvas (a few phases for wings,
 * rotors, tails) and only copied while the game runs: twenty targets cost about as much as two did before.
 * A drawing stands around 0,0, about 30 units in radius (the last ones of a chapter too: `R` scales them), light from above
 * left; hard shadows and ink lines like an animated film. p = [light, main, dark, accent] of the target; in a game for two p is the blue or the red of a player.
 */
const TAU = Math.PI * 2;
export const TEAM = [['#cfe6ff', '#3f8cff', '#1b4fbb', '#ffffff'], ['#ffd0d3', '#ff4d61', '#b01a3a', '#ffffff']];

export const PAL = {
	duck: ['#f3e3c6', '#a9835a', '#6b4b34', '#1f8f63'], quail: ['#f0d9bd', '#b98f74', '#7c5546', '#e8543f'], goose: ['#ffffff', '#e6eaf4', '#a3aec9', '#ff9d3c'],
	balloon: ['#ffc2d4', '#ff6f9c', '#c13a72', '#ffffff'], star: ['#fff0b0', '#ffc93f', '#d98e14', '#ffffff'], hotair: ['#ffe2b0', '#ff8f4d', '#c9482f', '#fff3df'],
	plane: ['#ffffff', '#dfe7f6', '#9db0d6', '#5aa2ff'], drone: ['#f4f7ff', '#bcc9e4', '#61719a', '#ff6b6b'], cargo: ['#ffe9a8', '#f5bd3a', '#a8761a', '#ff6b4a'],
	kite: ['#8be9e4', '#2fb7bd', '#177a8c', '#ffc94d'], koi: ['#ffd1c0', '#ff7a59', '#c43d34', '#fff5ea'], dragon: ['#c9f29a', '#5fc06a', '#23785a', '#ffcf4d'],
	crow: ['#8a8fb5', '#474b70', '#24263f', '#ffc14d'], parrot: ['#b9f07a', '#3fbf62', '#167a54', '#ff5a52'], magpie: ['#ffffff', '#3c4a7a', '#1d2443', '#58c6d8'],
	ufo: ['#dcd6ff', '#8d7cf0', '#4a3aa0', '#7df0d0'], rock: ['#ffd9a8', '#a9775c', '#5b3a44', '#ff9d3c'], sat: ['#f5f7ff', '#c3cbe2', '#6d7899', '#4aa3ff'],
	gold: ['#fffbe0', '#fcd34d', '#c98712', '#ff9d3c'], bird: ['#e8c9a0', '#b98452', '#6f4a2a', '#ff6b7d'], stork: ['#ffffff', '#eef1f8', '#aeb8d0', '#ff5d4a'],
	// food
	chicken: ['#ffcf8a', '#d98a3a', '#8f4a1a', '#fff6ea'], burger: ['#ffd08a', '#e2964a', '#9a5322', '#6cc04a'], donut: ['#ffc2dc', '#ff7fb0', '#c98a4b', '#fff3b0'],
	melon: ['#a6e07a', '#4cae54', '#1f6b3c', '#ff5d6c'], pizza: ['#ffe08a', '#f6b23c', '#b8692a', '#e5483d'], cola: ['#ff8f86', '#e23b3f', '#8f1626', '#ffffff'],
	bread: ['#ffe3a8', '#eeb258', '#b56f26', '#fff4d6'], banana: ['#fff2a8', '#ffd93b', '#cf9410', '#7a5a1c'], orange: ['#ffd58a', '#ff9f2e', '#d9650f', '#6fbf4b'],
	cheese: ['#fff1a6', '#ffd24a', '#e09a1c', '#c97f10'], kebab: ['#c98a5c', '#8a4a28', '#55290f', '#ef4b3f'],
};
/** Colours of the pieces after a hit. */
export const bits = (kind, team) => { const p = team >= 0 && team < 2 ? TEAM[team] : PAL[kind] || PAL.duck; return [p[0], p[1], p[3]]; };

export const INK = '#1f1024';
/** Colours meet in a hard edge, as on the cels of an animated film: light, main, shadow. */
const bands = (q, c, at) => { c.forEach((s, i) => { q.addColorStop(i ? at[i - 1] : 0, s); q.addColorStop(i < c.length - 1 ? at[i] : 1, s); }); return q; };
const AT = { 1: [], 2: [0.56], 3: [0.3, 0.68], 4: [0.25, 0.5, 0.75] };
export const lin = (g, x0, y0, x1, y1, ...c) => bands(g.createLinearGradient(x0, y0, x1, y1), c, AT[c.length] || c.map((_, i) => (i + 1) / c.length));
export const rad = (g, x, y, r, ...c) => bands(g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r * 1.12), c, { 2: [0.72], 3: [0.32, 0.74] }[c.length] || c.map((_, i) => (i + 1) / c.length));
/** What has a light and a shadow is a body and gets an ink line; small flat things do not. */
const inked = (g, fill, p) => { if (typeof fill === 'string') return; g.strokeStyle = INK; g.lineWidth = 1.5; g.lineJoin = 'round'; p ? g.stroke(p) : g.stroke(); };
export const poly = (g, fill, ...p) => { g.fillStyle = fill; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); inked(g, fill); };
export const path = (g, fill, d) => { const p = new Path2D(d); g.fillStyle = fill; g.fill(p); inked(g, fill, p); };
export const dot = (g, fill, x, y, rx, ry = rx, a = 0) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); inked(g, fill); };
export const box = (g, fill, x, y, w, h, r = 4) => { g.fillStyle = fill; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); inked(g, fill); };
export const line = (g, c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
export const shine = (g, x, y, rx, ry, a = -0.6, k = 0.55) => dot(g, `rgba(255,255,255,${k})`, x, y, rx, ry, a);


/** A wing at x, y: phase f 0..1, size z; c = light, main, tip. */
const wing = (g, x, y, f, z, a, b, c = b) => {
	const up = Math.cos(f * TAU), t = -34 * up * z;
	g.save(); g.translate(x, y); g.scale(z, 1);
	path(g, lin(g, 0, 4, -8, t, b, a), `M12 0Q6 ${t * 0.7} -8 ${t}Q-13 ${t * 0.55} -20 ${t * 0.72}Q-20 ${t * 0.3} -25 ${t * 0.36}Q-20 2 -12 5Q2 8 12 0Z`);
	path(g, c, `M-8 ${t}Q-13 ${t * 0.55} -20 ${t * 0.72}Q-20 ${t * 0.3} -25 ${t * 0.36}Q-22 ${t * 0.14 + 1} -18 ${t * 0.1 + 3}Q-12 ${t * 0.5} -8 ${t}Z`);
	g.restore();
};
const eye = (g, x, y, r, w = '#ffffff') => { dot(g, w, x, y, r); dot(g, '#1d1620', x + r * 0.25, y, r * 0.55); dot(g, '#fff', x + r * 0.45, y - r * 0.3, r * 0.2); };
const rotor = (g, p, f, x, y) => { for (const s of [-1, 1]) { dot(g, 'rgba(240,246,255,.75)', s * x, y, 6 + Math.abs(Math.cos(f * Math.PI)) * 8, 2.4); box(g, p[2], s * x - 2.2, y, 4.4, 7, 2); } };
const tail = (g, p, f, y0) => {
	let d = `M0 ${y0}`;
	const at = (k) => [Math.sin(f * TAU - k * 0.7) * (2 + k * 0.9), y0 + k * 3.4];
	for (let k = 1; k <= 8; k++) d += `L${at(k)}`;
	line(g, p[3], 2.2, d);
	for (const k of [3, 6]) { const [x, y] = at(k); poly(g, p[1], x, y, x - 7, y - 4.5, x - 7, y + 4.5); poly(g, p[0], x, y, x + 7, y - 4.5, x + 7, y + 4.5); }
};
const goose = (g, p, f, hurt) => {
	wing(g, 0, -3, f, 0.95, p[2], p[2]);
	poly(g, p[1], -18, 3, -36, -4, -33, 9);
	path(g, lin(g, 0, -12, 0, 16, p[0], p[1], p[2]), 'M-25 3C-18 -11 4 -12 18 -5C23 5 12 16 -2 16C-14 16 -23 12 -25 3Z');
	line(g, p[1], 10, 'M14 0Q27 0 30 -16'); line(g, p[0], 7, 'M13 -1Q26 -2 29 -16');
	dot(g, rad(g, 32, -21, 9, p[0], p[0], p[1]), 32, -21, 9.6, 8.8);
	path(g, p[3], 'M39 -25Q50 -24 53 -19Q46 -15 38 -17Z'); line(g, '#c9621a', 1.3, 'M40 -20L51 -19.6');
	eye(g, 34, -23, 3.3); line(g, '#55506b', 2, 'M29 -29L38 -26.4');
	wing(g, -4, -2, f, 1.1, p[0], p[1], p[2]);
	if (hurt) { box(g, '#ffd9b8', 5, 0, 12, 6, 3); line(g, '#d98f6a', 1.2, 'M9 1v4M13 1v4'); }
};

/** name → [phases, draw(g, p, phase 0..1, hurt)] */
const ART = {
	duck: [8, (g, p, f) => {
		wing(g, 2, -5, f, 0.85, p[2], p[2]);
		poly(g, p[2], -18, 2, -38, -7, -34, 7);
		path(g, lin(g, 0, -14, 0, 16, p[1], p[1], p[0]), 'M-24 1C-18 -13 6 -15 20 -7C24 4 14 15 -2 15C-14 15 -22 10 -24 1Z');
		line(g, p[3], 11, 'M17 -3Q25 -8 28 -13'); line(g, '#fff', 3, 'M17 -9L24 -1');
		dot(g, rad(g, 31, -16, 10, '#6fd6a8', p[3], '#0f5a40'), 31, -16, 10.5, 9.5);
		path(g, '#ffb43c', 'M39 -18Q48 -17 51 -13Q45 -10 38 -12Z');
		eye(g, 33, -18, 3.4);
		wing(g, -2, -4, f, 1, p[0], p[1], p[2]);
	}],
	quail: [6, (g, p, f) => {
		wing(g, -2, -6, f, 0.6, p[2], p[2]);
		poly(g, p[2], -17, 4, -31, 0, -27, 12);
		dot(g, rad(g, 0, 2, 22, p[0], p[1], p[2]), 0, 2, 22, 19);
		for (let i = 0; i < 4; i++) line(g, 'rgba(90,40,40,.55)', 2.4, `M${-4 + i * 5} 8q3 5 1 10`);
		dot(g, rad(g, 16, -14, 11, p[0], p[1], p[2]), 16, -14, 11.5);
		dot(g, '#fff6ea', 18, -9, 7, 5); line(g, '#3a2430', 2, 'M10 -12Q15 -19 25 -17');
		poly(g, p[3], 26, -15, 35, -11, 26, -8); eye(g, 19, -15, 3.3);
		line(g, p[2], 2.6, 'M12 -24q-3 -7 2 -10');
		wing(g, -5, -2, f, 0.62, p[0], p[1], p[2]);
		line(g, p[3], 2.4, 'M-3 20v7M6 20v7');
	}],
	goose: [8, (g, p, f, hurt) => goose(g, p, f, hurt)],
	gold: [8, (g, p, f) => {
		goose(g, p, f);
		for (let i = 0; i < 4; i++) { const a = f * TAU + i * 1.57, x = Math.cos(a) * 37, y = Math.sin(a) * 28, s = 3 + 2 * Math.sin(a * 2); path(g, '#fffbe6', `M${x} ${y - s * 1.6}L${x + s * 0.5} ${y - s * 0.4}L${x + s * 1.6} ${y}L${x + s * 0.5} ${y + s * 0.4}L${x} ${y + s * 1.6}L${x - s * 0.5} ${y + s * 0.4}L${x - s * 1.6} ${y}L${x - s * 0.5} ${y - s * 0.4}Z`); }
	}],
	stork: [8, (g, p, f) => {
		wing(g, 0, -4, f, 1, p[2], '#3a4260');
		line(g, p[3], 2.6, 'M-14 6L-40 12M-14 9L-39 17');
		path(g, lin(g, 0, -10, 0, 12, p[0], p[1], p[2]), 'M-22 2C-14 -10 8 -10 18 -4C20 6 6 13 -4 12C-14 12 -20 8 -22 2Z');
		line(g, p[0], 8, 'M15 -2Q26 -4 29 -15'); dot(g, p[0], 30, -17, 7.6, 7);
		poly(g, p[3], 35, -20, 60, -10, 34, -13); eye(g, 31, -18, 2.8);
		wing(g, -3, -4, f, 1.08, p[0], p[1], '#3a4260');
		line(g, '#fff', 2, 'M52 -12V-1'); path(g, lin(g, 0, -2, 0, 22, '#ffffff', '#ffd1dc'), 'M52 -2C40 4 39 21 52 22C65 21 64 4 52 -2Z');
		dot(g, '#ffd9b8', 52, 8, 5.6); dot(g, '#3a2430', 50, 8, 0.9); dot(g, '#3a2430', 54, 8, 0.9); line(g, '#d9786a', 1.2, 'M50.5 10.6q1.5 1.3 3 0');
	}],
	crow: [8, (g, p, f, hurt) => {
		wing(g, 2, -5, f, 0.95, p[2], p[2]);
		poly(g, p[2], -17, 0, -41, -8, -43, 2, -36, 10);
		path(g, rad(g, 0, 0, 26, p[0], p[1], p[2]), 'M-24 1C-18 -14 6 -16 20 -9C25 3 14 15 -2 15C-14 15 -22 10 -24 1Z');
		dot(g, rad(g, 25, -12, 13, p[0], p[1], p[2]), 25, -12, 13, 12);
		path(g, '#33354f', 'M34 -18Q48 -18 53 -9Q44 -10 35 -6Z'); path(g, '#4a4d70', 'M35 -8Q44 -8 48 -4Q41 -3 34 -4Z');
		path(g, p[3], 'M43 -8L60 -12L61 -1L47 2Z'); dot(g, '#e79f22', 53, -5, 2);
		eye(g, 28, -14, 4.2, '#fff3b0'); line(g, p[2], 2.6, 'M22 -21L33 -17');
		wing(g, -3, -4, f, 1.08, p[0], p[1], p[2]);
		if (hurt) { line(g, '#fff', 2.4, 'M12 -16l6 5M18 -16l-6 5'); }
	}],
	magpie: [8, (g, p, f) => {
		wing(g, 2, -5, f, 0.9, p[2], p[2]);
		poly(g, p[3], -14, 3, -48, -10, -50, -2, -16, 9); poly(g, p[2], -14, 5, -44, 4, -44, 10, -16, 10);
		path(g, lin(g, 0, -14, 0, 15, p[1], p[1], p[2]), 'M-22 2C-16 -13 6 -15 18 -8C22 3 12 14 -2 14C-13 14 -20 9 -22 2Z');
		path(g, '#ffffff', 'M-10 13C-4 2 10 0 19 1C16 10 8 14 -2 14Z');
		dot(g, rad(g, 24, -12, 11, '#6b7cb8', p[1], p[2]), 24, -12, 11.5, 10.5);
		path(g, '#262a44', 'M32 -16Q44 -15 47 -9Q39 -7 32 -8Z'); eye(g, 27, -14, 3.6);
		path(g, '#ffd24a', 'M40 -8L55 -11L56 -1L43 1Z');
		wing(g, -3, -4, f, 1, '#ffffff', p[1], p[3]);
	}],
	parrot: [8, (g, p, f) => {
		wing(g, 2, -5, f, 0.85, p[2], '#2a6fd0');
		poly(g, p[3], -14, 1, -47, 4, -45, 10, -14, 10); poly(g, '#3f8cff', -14, 5, -42, 13, -38, 17, -12, 12);
		path(g, rad(g, 0, 0, 24, p[0], p[1], p[2]), 'M-22 2C-16 -14 6 -16 18 -9C23 4 12 15 -2 15C-13 15 -20 10 -22 2Z');
		dot(g, rad(g, 23, -13, 13, p[0], p[1], p[2]), 23, -13, 13.5, 12.5);
		path(g, p[3], 'M14 -23Q24 -31 32 -22Q26 -17 16 -18Z');
		dot(g, '#fff', 27, -13, 6.4, 6); eye(g, 28, -13, 3.2);
		path(g, '#ffcf5a', 'M33 -19Q46 -19 43 -4Q38 -6 33 -8Z');
		wing(g, -3, -4, f, 1, p[0], p[1], '#ffd23f');
	}],
	balloon: [1, (g, p) => {
		line(g, 'rgba(255,255,255,.75)', 1.4, 'M0 27L-6 37M0 27L6 37');
		path(g, lin(g, -8, 0, 8, 0, '#e8b871', '#a86f34'), 'M-9 36H9L7 47H-7Z'); path(g, '#e2964a', 'M-7 36Q0 28 7 36Z'); line(g, '#6cc04a', 2, 'M-7 36H7');
		poly(g, p[2], 0, 20, -4, 28, 4, 28);
		path(g, rad(g, 0, -8, 27, p[0], p[1], p[2]), 'M0 23C-13 16 -24 5 -24 -9A24 24 0 0 1 24 -9C24 5 13 16 0 23Z');
		shine(g, -10, -19, 4.6, 8.4, 0.5);
	}],
	star: [1, (g, p) => {
		line(g, 'rgba(255,255,255,.7)', 1.4, 'M0 22C5 29 -5 35 1 44');
		const d = (r) => Array.from({ length: 10 }, (_, i) => { const a = (i * TAU) / 10 - Math.PI / 2, q = i % 2 ? r * 0.62 : r; return `${i ? 'L' : 'M'}${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q - 2).toFixed(1)}`; }).join('') + 'Z';
		g.lineJoin = 'round'; g.strokeStyle = p[2]; g.lineWidth = 9; g.stroke(new Path2D(d(27)));
		g.strokeStyle = p[1]; g.lineWidth = 6; g.stroke(new Path2D(d(27))); path(g, rad(g, 0, -2, 28, p[0], p[1], p[1]), d(28));
		dot(g, '#4b2f2a', -6, -4, 2.2, 3); dot(g, '#4b2f2a', 6, -4, 2.2, 3); line(g, '#4b2f2a', 2, 'M-4 4Q0 8 4 4'); shine(g, -10, -13, 5, 2.6);
	}],
	hotair: [1, (g, p, f, hurt) => {
		line(g, 'rgba(70,40,40,.75)', 1.5, 'M-15 13L-7 30M15 13L7 30M0 18V30');
		path(g, rad(g, 0, -14, 32, p[0], p[1], p[2]), 'M-13 17C-24 6 -31 -3 -31 -15A31 29 0 0 1 31 -15C31 -3 24 6 13 17Z');
		path(g, p[3], 'M-6 17C-13 4 -14 -20 0 -44C14 -20 13 4 6 17Z'); path(g, p[3], 'M-12 16C-27 0 -30 -20 -19 -37Q-27 -30 -31 -15C-31 -3 -24 6 -13 17Z'); path(g, p[3], 'M12 16C27 0 30 -20 19 -37Q27 -30 31 -15C31 -3 24 6 13 17Z');
		path(g, 'rgba(120,30,40,.18)', 'M31 -15C31 -3 24 6 13 17H4C18 0 24 -16 17 -38Q30 -30 31 -15Z');
		box(g, p[2], -13, 14, 26, 5, 2.5);
		path(g, lin(g, -9, 0, 9, 0, '#eec07d', '#a86f34'), 'M-10 29H10L8 43H-8Z'); for (const y of [33, 37.5]) line(g, 'rgba(90,50,20,.4)', 1.3, `M-9 ${y}H9`);
		dot(g, '#e2964a', -3, 28, 4, 3); dot(g, '#ff5d6c', 4, 28, 3.6, 3);
		if (hurt) { box(g, '#8fd3ff', -16, -22, 12, 12, 2); line(g, '#fff', 1.4, 'M-15 -19l3 -2M-8 -11l3 -2'); box(g, '#b9f07a', 7, -8, 11, 11, 2); }
		shine(g, -17, -26, 4, 8, 0.6);
	}],
	plane: [1, (g, p) => {
		poly(g, p[2], -27, -8, 38, -4, -14, 16, -12, 3);
		poly(g, lin(g, -27, -20, 38, 0, p[0], p[1]), -30, -19, 38, -4, -11, 3);
		poly(g, lin(g, -20, 0, 20, 14, p[1], p[2]), -11, 3, 38, -4, -5, 16);
		poly(g, p[3], -30, -19, -21, -17, -7, 3, -11, 3); line(g, 'rgba(60,80,130,.35)', 1, 'M38 -4L-11 3');
	}],
	drone: [4, (g, p, f) => {
		rotor(g, p, f, 25, -15);
		line(g, p[2], 4.6, 'M-25 -12L-10 -4H10L25 -12'); dot(g, rad(g, 0, -5, 17, p[0], p[1], p[2]), 0, -5, 17, 10);
		dot(g, '#141c3a', -5, -4, 4.4); dot(g, '#141c3a', 5, -4, 4.4); dot(g, f < 0.5 ? '#7df0d0' : '#fff', -5, -4, 2); dot(g, f < 0.5 ? '#7df0d0' : '#fff', 5, -4, 2);
		line(g, p[2], 2, 'M-10 4L-13 12M10 4L13 12');
		box(g, lin(g, 0, 11, 0, 24, '#f4d5a4', '#c98f4f'), -19, 11, 38, 11, 2); box(g, '#e23b3f', -19, 14.5, 38, 4, 0); dot(g, '#fff', 0, 16.5, 4.4); path(g, '#e23b3f', 'M-2.6 15H2.6L0 19.6Z');
	}],
	cargo: [4, (g, p, f, hurt) => {
		rotor(g, p, f, 31, -21); rotor(g, p, 1 - f, 17, -27);
		line(g, p[2], 5.4, 'M-31 -18L-14 -10H14L31 -18M-17 -24L-10 -12M17 -24L10 -12');
		dot(g, rad(g, 0, -9, 22, p[0], p[1], p[2]), 0, -9, 23, 11);
		for (const s of [-1, 1]) { dot(g, '#3b2a12', s * 7, -9, 5); dot(g, p[3], s * 7, -9, 2.4); } line(g, p[2], 2.6, 'M-13 -17L-3 -13M13 -17L3 -13');
		box(g, lin(g, -19, 0, 19, 0, '#ffffff', '#dbe5f2', '#a9b8d0'), -19, 3, 38, 33, 5); line(g, '#8fa0bd', 1.8, 'M-19 15H19'); line(g, '#6f81a3', 3, 'M12 7v5M12 19v8');
		dot(g, '#ff5a5f', -11, 23, 3); dot(g, '#ffd23f', -4, 27, 2.6);
		if (hurt) { path(g, '#33405f', 'M-19 17H8V36H-14Q-19 36 -19 31Z'); dot(g, '#e2964a', -11, 30, 5, 4); box(g, '#e23b3f', -4, 23, 6, 12, 2); line(g, p[2], 2.4, 'M-6 -19l5 6l-4 4'); }
	}],
	kite: [8, (g, p, f) => {
		tail(g, p, f, 31);
		poly(g, lin(g, 0, -33, 24, -4, p[0], p[1]), 0, -33, 24, -4, 0, -4);
		poly(g, p[1], 0, -33, -24, -4, 0, -4);
		poly(g, lin(g, 0, -4, 0, 33, p[1], p[2]), 0, 33, 24, -4, 0, -4);
		poly(g, p[3], 0, 33, -24, -4, 0, -4);
		line(g, 'rgba(20,24,52,.28)', 1.3, 'M0 -33V33M-24 -4H24');
	}],
	koi: [6, (g, p, f) => {
		const w = Math.sin(f * TAU) * 5;
		path(g, lin(g, 0, -16, 0, 16, p[0], p[1], p[2]), `M32 -14Q4 ${-20 + w} -22 ${-9 - w}L-40 ${-18 - w}Q-33 ${-w} -40 ${17 - w}L-22 ${8 - w}Q4 ${20 + w} 32 14Z`);
		for (let i = 0; i < 3; i++) line(g, p[3], 2.4, `M${14 - i * 13} ${-13 + w * 0.3 * i}q-8 6 0 13q-8 6 0 12`);
		dot(g, p[2], 32, 0, 4, 14); dot(g, '#fff', 22, -5, 5.4); dot(g, '#241a22', 23, -5, 2.8);
		line(g, 'rgba(255,255,255,.7)', 1.3, 'M32 -13L46 -2M32 13L46 -2');
		path(g, p[3], `M4 ${12 + w * 0.5}q-6 12 -14 12q2 -8 4 -14Z`);
	}],
	dragon: [8, (g, p, f, hurt) => {
		for (let i = 7; i > 0; i--) { const x = 8 - i * 7.6, y = 2 + Math.sin(f * TAU - i * 0.8) * (3 + i * 1.1); poly(g, p[3], x, y - 13 + i, x - 6, y - 19 + i, x - 8, y - 11 + i); dot(g, i % 2 ? p[1] : p[2], x, y, 12.5 - i * 1.1); dot(g, p[0], x, y + 4, 6 - i * 0.6, 3); }
		path(g, rad(g, 14, -3, 22, p[0], p[1], p[2]), 'M0 -17Q14 -26 26 -15Q42 -13 43 0Q42 11 28 10Q16 19 2 11Q-8 -3 0 -17Z');
		path(g, '#ffffff', 'M24 9l3 6l3 -6l3 5l3 -6l2 4l2 -5Z'); poly(g, p[3], 4, -18, 0, -32, 11, -21); poly(g, p[3], 14, -21, 15, -34, 21, -20);
		dot(g, '#fff', 21, -10, 6.4); dot(g, '#241a22', 23, -9, 3.2); line(g, p[2], 2.8, 'M13 -17L27 -14'); dot(g, p[2], 38, -6, 1.8);
		line(g, p[3], 2, `M36 3Q48 ${2 + Math.sin(f * TAU) * 5} 50 ${10 + Math.sin(f * TAU) * 5}`);
		if (hurt) { box(g, '#ff8fb0', -4, -6, 12, 9, 2); line(g, '#fff', 1.4, 'M-2 -4l3 2M4 0l3 2'); }
	}],
	rock: [4, (g, p, f) => {
		for (let i = 5; i > 0; i--) dot(g, `rgba(255,${120 + i * 12},50,${0.5 - i * 0.07})`, -i * 9, -i * 7.4 + Math.sin(f * TAU + i) * 2, 24 - i * 3.2);
		path(g, rad(g, 0, 0, 27, p[0], p[1], p[2]), 'M-8 -25Q8 -29 16 -20Q28 -14 26 0Q28 14 16 20Q6 28 -8 23Q-23 22 -25 8Q-30 -6 -20 -15Q-17 -24 -8 -25Z');
		for (const [x, y, r] of [[-8, -6, 6], [10, 6, 7.4], [-6, 13, 4], [11, -11, 3.4]]) { dot(g, p[2], x, y, r, r * 0.85); dot(g, p[1], x + 1, y + 1.5, r * 0.75, r * 0.6); }
		path(g, 'rgba(255,190,90,.75)', 'M27 -2Q28 16 14 23Q26 24 31 10Q32 2 27 -2Z');
	}],
	ufo: [4, (g, p, f, hurt) => {
		path(g, 'rgba(180,255,235,.2)', 'M-12 10L-20 36H20L12 10Z');
		g.save(); g.translate(0, 26 + Math.sin(f * TAU) * 1.5); g.scale(0.36, 0.36); ART.chicken[1](g, PAL.chicken, 0.1); g.restore();
		dot(g, 'rgba(210,246,255,.85)', 0, -9, 17, 18);
		dot(g, '#7df0b0', 0, -6, 8, 9); dot(g, '#12203a', -3.2, -7, 2.2, 3.2, 0.3); dot(g, '#12203a', 3.2, -7, 2.2, 3.2, -0.3); line(g, '#12203a', 1.2, 'M-2 -1Q0 1 2 -1'); line(g, '#7df0b0', 1.6, 'M0 -14V-20'); dot(g, '#ffd23f', 0, -21, 2);
		dot(g, lin(g, 0, -8, 0, 18, p[0], p[1], p[2]), 0, 4, 35, 12); dot(g, p[2], 0, 11, 17, 4.5);
		for (let i = 0; i < 5; i++) dot(g, (i + Math.floor(f * 4)) % 2 ? '#fff3b0' : p[3], (i - 2) * 12.5, 5 + (2 - Math.abs(i - 2)) * 1.5, 2.9);
		if (hurt) { line(g, '#fff', 1.8, 'M6 -24l-4 7l6 3l-3 6'); dot(g, '#241a40', -20, 3, 6, 3.4); line(g, 'rgba(255,255,255,.6)', 3, 'M-20 -1q-5 -7 1 -12'); }
		shine(g, -8, -18, 3.4, 5.5, 0.5, 0.7);
	}],
	sat: [1, (g, p) => {
		line(g, p[2], 4, 'M-34 0H34');
		for (const s of [-1, 1]) { box(g, lin(g, s * 14, -11, s * 38, 11, p[3], '#1e4f9e'), s > 0 ? 15 : -39, -12, 24, 24, 3); line(g, 'rgba(255,255,255,.5)', 1.2, `M${s * 23} -12V12M${s * 31} -12V12M${s * 15} 0H${s * 39}`); }
		box(g, lin(g, -11, -16, 11, 16, p[0], p[1], p[2]), -11, -16, 22, 32, 6);
		path(g, p[0], 'M-10 -17Q0 -30 10 -17Z'); line(g, p[2], 2, 'M0 -24V-32'); dot(g, '#ff6b6b', 0, -33, 2.6);
		dot(g, '#1c2647', 0, 2, 5.4); dot(g, p[3], 0, 2, 2.8);
	}],
	cheese: [1, (g, p) => {
		path(g, lin(g, -30, 10, 30, 24, p[1], p[2]), 'M-31 2L31 2V22Q31 26 27 26H-27Q-31 26 -31 22Z'); path(g, lin(g, 0, -24, 0, 4, p[0], p[1]), 'M-31 3L14 -24Q30 -18 31 3Z');
		for (const [x, y, r] of [[-17, 14, 5], [2, 17, 6.4], [20, 12, 4.6], [10, -8, 4.6]]) { dot(g, p[3], x, y, r, r * 0.86); dot(g, p[2], x + 0.8, y + 1.2, r * 0.76, r * 0.62); }
	}],
	bread: [6, (g, p, f) => {
		const w = Math.sin(f * TAU) * 6, d = `M-37 ${-4 + w}Q-38 ${-17 + w} -26 ${-16 + w * 0.6}Q0 ${-15 - w} 26 ${-16 + w * 0.6}Q38 ${-17 + w} 37 ${-4 + w}Q38 ${15 + w} 26 ${15 + w * 0.6}Q0 ${16 - w} -26 ${15 + w * 0.6}Q-38 ${15 + w} -37 ${-4 + w}Z`;
		g.save(); g.translate(0, 3.4); path(g, p[2], d); g.restore();
		path(g, lin(g, 0, -17, 0, 17, p[0], p[1]), d);
		for (const y of [-7, 0, 7]) line(g, 'rgba(150,84,22,.5)', 3, `M-28 ${y + w * 0.6}Q0 ${y - w} 28 ${y + w * 0.6}`);
		for (let i = 0; i < 16; i++) dot(g, p[3], -29 + ((i * 23) % 59), -11 + ((i * 17) % 23) + w * 0.2, 1.7, 1, i);
	}],
	pizza: [1, (g, p) => {
		path(g, lin(g, 0, -32, 0, -14, p[1], p[2]), 'M-31 -16Q0 -42 31 -16L27 -8H-27Z');
		path(g, lin(g, 0, -20, 0, 34, p[0], p[1]), 'M-28 -13Q0 -32 28 -13L5 32Q0 38 -5 32Z');
		path(g, p[0], 'M-13 14q1 9 4 1ZM8 18q-1 12 -5 6Z');
		for (const [x, y, r] of [[-11, -9, 7], [10, -11, 7], [0, 8, 6.4]]) { dot(g, p[2], x, y + 1, r); dot(g, rad(g, x, y, r, '#ff8a72', p[3], '#b32c2c'), x, y, r); }
		dot(g, '#3f8f4a', -1, -19, 5, 2.4, 0.5); dot(g, '#3f8f4a', 9, 3, 4, 2, -0.8); dot(g, '#2d2a35', -9, 4, 2.6); dot(g, p[0], -9, 4, 1.1);
	}],
	burger: [1, (g, p, f, hurt) => {
		path(g, lin(g, 0, 10, 0, 29, p[1], p[2]), 'M-27 11H27Q28 28 14 28H-14Q-28 28 -27 11Z');
		box(g, '#5e2f1b', -29, 4, 58, 9, 4.5);
		path(g, p[3], 'M-31 1Q-26 -5 -20 0T-8 0T4 0T16 0T31 1Q30 8 24 5T12 6T0 5T-12 6T-24 5Q-30 8 -31 1Z');
		path(g, '#ffd23f', 'M-26 3H26L12 7L6 13L-1 6Z');
		path(g, rad(g, 0, -10, 32, p[0], p[1], p[2]), 'M-28 -2Q-30 -28 0 -28Q30 -28 28 -2Z');
		for (const [x, y] of [[-15, -14], [-6, -21], [4, -15], [13, -20], [18, -10]]) dot(g, '#fff4d8', x, y, 2.4, 1.4, x);
		if (hurt) { path(g, 'rgba(40,20,40,.0)', 'M0 0'); g.save(); g.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of [[26, -20, 9], [31, -8, 9], [30, 5, 8]]) dot(g, '#000', x, y, r); g.restore(); }
	}],
	cola: [3, (g, p, f) => {
		for (let i = 0; i < 6; i++) dot(g, `rgba(255,244,226,${0.9 - i * 0.12})`, Math.sin(f * TAU + i * 2) * (3 + i * 1.4), 28 + i * 4, 6 - i * 0.4);
		path(g, lin(g, -15, 0, 15, 0, p[0], p[1], p[2]), 'M-14 -23Q-15 -28 -10 -30H10Q15 -28 14 -23V20Q15 26 10 28H-10Q-15 26 -14 20Z');
		dot(g, lin(g, -12, 0, 12, 0, '#ffffff', '#9aa6bf'), 0, -29.5, 11, 3.2); dot(g, '#5f6b86', 0, -29.5, 5, 1.4);
		path(g, p[3], 'M-14 4Q-4 -10 14 -8V0Q-2 -2 -14 12Z');
		box(g, 'rgba(255,255,255,.4)', -10, -23, 4, 42, 2);
	}],
	donut: [1, (g, p) => {
		dot(g, rad(g, 0, 2, 30, '#f2c078', p[2], '#8a5426'), 0, 2, 30);
		path(g, rad(g, 0, -2, 29, p[0], p[1], p[1]), 'M-28 -2A28 27 0 0 1 28 -2Q29 10 22 10Q17 8 14 16Q8 24 3 18Q-3 14 -8 21Q-15 24 -17 13Q-24 14 -28 -2Z');
		dot(g, '#7a4522', 0, 1, 10.5, 10); g.save(); g.globalCompositeOperation = 'destination-out'; dot(g, '#000', 0, 2, 8.8, 8.4); g.restore();
		['#fff3b0', '#7cd6ff', '#ffffff', '#8be08f', '#ffd76a', '#ffffff', '#7cd6ff'].forEach((c, i) => { const a = i * 0.92 + 2.7; g.save(); g.translate(Math.cos(a) * 19, Math.sin(a) * 18 - 2); g.rotate(i * 1.3); box(g, i % 7 ? c : p[3], -3.6, -1.3, 7.2, 2.6, 1.3); g.restore(); });
		shine(g, -14, -17, 6, 3);
	}],
	chicken: [1, (g, p, f, hurt) => {
		path(g, rad(g, -2, 4, 29, p[0], p[1], p[2]), 'M-33 0C-30 -17 -12 -20 2 -17C20 -15 27 -4 25 8C22 23 4 27 -10 24C-25 22 -34 14 -33 0Z');
		path(g, lin(g, 6, 0, 30, 14, p[0], p[2]), 'M4 9C4 -2 18 -5 25 2C30 7 34 4 37 7C40 9 40 12 37 13C37 17 33 18 31 15C28 13 27 17 22 20C12 25 4 19 4 9Z');
		dot(g, p[3], 38, 9, 4, 3.4); dot(g, p[3], 36, 15, 4, 3.4);
		line(g, 'rgba(120,58,18,.45)', 2.4, 'M-24 -5Q-14 -11 -4 -10M-27 4Q-16 -1 -6 0');
		if (hurt) { path(g, '#fff0dc', 'M-22 -8Q-12 -16 -4 -8Q2 0 -6 6Q-18 10 -24 2Z'); line(g, '#e2c8a8', 2, 'M-18 -4Q-12 -8 -8 -3M-16 3Q-11 0 -7 3'); }
		shine(g, -14, -10, 8, 3, -0.2, 0.5);
	}],
	kebab: [1, (g, p) => {
		line(g, '#e8edf7', 3, 'M-40 0H42'); poly(g, '#e8edf7', 41, -3.4, 48, 0, 41, 3.4); dot(g, '#c58a4a', -41, 0, 5, 3.4);
		for (let i = 0; i < 4; i++) { const x = -21 + i * 13; dot(g, lin(g, 0, -13, 0, 13, p[0], p[1], p[2]), x, 0, 8.6, 12.6, 0.16); shine(g, x - 2, -6.5, 3.4, 1.8, 0.2, 0.35); }
		dot(g, rad(g, 30, 0, 9, '#ff9a86', p[3], '#a3222a'), 30, 0, 9); dot(g, rad(g, -32, 0, 7, '#ff9a86', p[3], '#a3222a'), -32, 0, 6.4, 8);
		line(g, 'rgba(255,255,255,.55)', 2.4, 'M-12 -19q-5 -5 0 -10t0 -9M10 -19q-5 -5 0 -10t0 -9');
	}],
	orange: [1, (g, p) => {
		dot(g, rad(g, 0, 2, 26, p[0], p[1], p[2]), 0, 2, 26);
		for (let i = 0; i < 9; i++) dot(g, 'rgba(160,70,0,.18)', Math.cos(i * 2.4) * (6 + i * 1.7), 4 + Math.sin(i * 2.4) * (6 + i * 1.7), 1.1);
		line(g, '#6b4a22', 3, 'M0 -23V-29');
		path(g, lin(g, 0, -30, 18, -18, '#9fe070', p[3]), 'M1 -25C6 -36 18 -35 22 -28C16 -21 8 -20 1 -25Z');
		shine(g, -10, -9, 7, 4.5);
	}],
	banana: [1, (g, p) => {
		path(g, lin(g, 0, -12, 0, 22, p[0], p[1], p[2]), 'M-32 -8C-22 14 14 20 31 -14L27 -19C12 2 -12 2 -25 -14Z');
		path(g, 'rgba(255,255,255,.4)', 'M-25 -10C-12 6 12 5 26 -14C13 9 -13 11 -25 -10Z');
		poly(g, p[3], 26, -20, 32, -14, 35, -22, 30, -25);
		poly(g, p[3], -34, -9, -28, -7, -27, -14, -32, -15);
	}],
	melon: [1, (g, p, f, hurt) => {
		dot(g, rad(g, 0, 0, 33, p[0], p[1], p[2]), 0, 0, 33, 30);
		g.save(); g.beginPath(); g.ellipse(0, 0, 33, 30, 0, 0, TAU); g.clip();
		for (const x of [-22, -8, 8, 22]) line(g, p[2], 4.5, `M${x * 0.3} -32Q${x * 1.5 - 5} -14 ${x * 1.5} 0T${x * 0.3} 32`);
		g.restore();
		line(g, '#6b4a22', 3.4, 'M0 -29Q2 -36 9 -36');
		if (hurt) path(g, p[3], 'M-6 -31L4 -14L-7 -4L7 8L-3 20L16 10L10 -2L19 -14L8 -20L12 -29Z');
		shine(g, -13, -14, 8, 5);
	}],
	bird: [6, (g, p, f) => {
		const w = Math.sin(f * TAU) * 13;
		poly(g, p[2], -16, 0, -34, -5, -32, 6);
		dot(g, rad(g, 0, 0, 20, p[0], p[1], p[2]), 0, 0, 20, 17);
		dot(g, '#fff3e0', 4, 7, 12, 9);
		dot(g, rad(g, 14, -10, 11, p[0], p[1], p[2]), 14, -10, 11);
		path(g, p[2], 'M4 -13Q12 -26 24 -14Q14 -17 4 -13Z');
		poly(g, '#ffb13d', 24, -11, 33, -7, 23, -5);
		dot(g, '#241a22', 17, -11, 2.6); dot(g, '#fff', 17.9, -12, 0.9);
		path(g, lin(g, 0, -w - 12, 0, 6, p[2], p[1]), `M-9 -3Q-16 ${-14 - w} -4 ${-22 - w}Q10 ${-10 - w * 0.4} 7 1Q0 6 -9 -3Z`);
		path(g, p[3], 'M0 36C-13 27 -7 19 0 25C7 19 13 27 0 36Z');
	}],
};

const tint = (c, color) => { const t = document.createElement('canvas'), h = t.getContext('2d'); t.width = c.width; t.height = c.height; h.drawImage(c, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = color; h.fillRect(0, 0, t.width, t.height); return t; };
const plain = (c, fn) => { const g = c.getContext('2d'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); fn(g); g.restore(); };
/** The low sun behind them: a thin warm edge along the right side of what has been painted. d = its width in pixels. */
export const rim = (c, d) => {
	const t = tint(c, '#ffd59a');
	plain(t, (h) => { h.globalCompositeOperation = 'destination-out'; h.drawImage(c, -d, d * 0.35); });
	plain(c, (g) => g.drawImage(t, 0, 0));
};
/** A line round the whole picture, d pixels wide. */
export const outline = (c, d, color = INK) => { const t = tint(c, color); plain(c, (g) => { g.globalCompositeOperation = 'destination-over'; for (let i = 0; i < 12; i++) g.drawImage(t, Math.cos((i / 6) * Math.PI) * d, Math.sin((i / 6) * Math.PI) * d); }); };

const FOOD = new Set(['chicken', 'burger', 'donut', 'melon', 'pizza', 'cola', 'bread', 'banana', 'orange', 'cheese', 'kebab']);
const SAME = { bird: 1, stork: 1 };
const bank = new Map();
/** The picture of a thing: { c, half } — half = half its side in world units at size 1 (r = 30 units of drawing). px = pixels per world unit. */
export function sprite(kind, phase, px, { team = -1, hurt = false } = {}) {
	const [n, draw] = ART[kind], f = n > 1 ? Math.floor((((phase % 1) + 1) % 1) * n) : 0, key = `${kind}|${f}|${team}|${hurt ? 1 : 0}|${px.toFixed(2)}`;
	let s = bank.get(key);
	if (s) return s;
	const half = 62, k = px, c = document.createElement('canvas');
	c.width = c.height = Math.max(8, Math.ceil(half * 2 * k));
	const g = c.getContext('2d');
	g.scale(c.width / (half * 2), c.width / (half * 2));
	g.translate(half, half);
	draw(g, team >= 0 && team < 2 && kind !== 'gold' && !SAME[kind] ? TEAM[team] : PAL[kind], f / n, hurt);
	if (!FOOD.has(kind)) rim(c, Math.max(1, 1.8 * k));
	outline(c, Math.max(1, 1.7 * k));
	if (!FOOD.has(kind)) outline(c, Math.max(1.2, 2.3 * k), '#fffaf0'); // light round the ink: what can be hit stands out from every sky
	s = { c, half };
	bank.set(key, s);
	return s;
}
/** Paint what a level needs before it begins, so that the first shot is as smooth as the last. */
export function* warm(kinds, px, teams = [-1]) {
	for (const kind of kinds) for (const team of teams) for (let i = 0; i < ART[kind][0]; i++) { yield sprite(kind, i / ART[kind][0] + 0.001, px, { team }); if (ART[kind][1].length > 3 && !i) yield sprite(kind, 0, px, { team, hurt: true }); }
}
export const forget = () => bank.clear();
export const has = (kind) => !!ART[kind];

/** A word with a soft dark edge, painted once: [canvas, width, height] in world units. */
const words = new Map();
export function word(s, size, color, px, font) {
	const key = `${s}|${Math.round(size)}|${color}|${px.toFixed(2)}`;
	let w = words.get(key);
	if (w) return w;
	if (words.size > 160) words.clear();
	const c = document.createElement('canvas'), g = c.getContext('2d'), f = `900 ${size}px ${font}`;
	g.font = f;
	const W = g.measureText(s).width + size * 0.6, H = size * 1.7;
	c.width = Math.ceil(W * px); c.height = Math.ceil(H * px);
	g.scale(px, px);
	g.font = f; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
	g.strokeStyle = 'rgba(10,12,34,.62)'; g.lineWidth = size * 0.2; g.strokeText(s, W / 2, H / 2);
	g.fillStyle = color; g.fillText(s, W / 2, H / 2);
	w = [c, W, H];
	words.set(key, w);
	return w;
}
