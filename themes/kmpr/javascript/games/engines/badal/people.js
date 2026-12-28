/**
 * «بدلکار» — faces and clothes of the cast. Friendly caricatures «in the manner of» well known film people, under joke names of our
 * own; no photo, no quote, no real name. One head for everybody: a soft face, big shiny eyes, rosy cheeks; hair, brows, beard,
 * glasses and hat make the person. Drawn around (0,0) looking to the right, about 50 px high.
 *
 *   ACTORS / DIRECTORS: id → { name, line, … look } · head(g, person, { mood, t, wet })
 *   mood: cool | fly | happy | dizzy | cross | shout
 */
const TAU = Math.PI * 2;
const lin = (g, x0, y0, x1, y1, ...c) => { const q = g.createLinearGradient(x0, y0, x1, y1); c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v)); return q; };
const rad = (g, x, y, r, ...c) => { const q = g.createRadialGradient(x, y, 0, x, y, r); c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v)); return q; };
const dot = (g, x, y, rx, ry, fill, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fillStyle = fill; g.fill(); };
const P = {};
const shape = (g, d, fill) => { g.fillStyle = fill; g.fill((P[d] ||= new Path2D(d))); };
const curve = (g, d, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke((P[d] ||= new Path2D(d))); };
const INK = '#3f2030';

/* ---------- faces ---------- */
const FACE = {
	soft: 'M-19-3C-19-20-8-25 3-25 17-25 24-15 24-2 24 13 16 22 5 22-9 22-19 12-19-3Z',
	long: 'M-18-4C-18-20-8-26 3-26 17-26 23-16 23-3 23 11 20 19 14 25 9 28 1 27-4 24-13 18-18 10-18-4Z', // strong long chin
	sharp: 'M-18-4C-18-20-8-25 3-25 17-25 23-15 23-3 23 7 19 13 13 20 9 24 4 24 0 21-10 15-18 8-18-4Z', // high cheekbones
	square: 'M-19-4C-19-20-8-25 3-25 17-25 24-15 24-3L23.500 12C22 21 15 24 6 24-6 24-15 20-17 12Z',
	full: 'M-20-4C-20-20-8-26 3-26 17-26 24-16 24.500-3 28 6 27 16 20 22 11 29-7 29-15 21-22 14-21 4-20-4Z', // round cheeks, double chin
};
const SKIN = { fair: ['#ffe3cc', '#f0b390'], warm: ['#ffd9b4', '#e8a578'], tan: ['#eebc8e', '#c98a5c'], brown: ['#cf9466', '#a0663f'] };

/* ---------- hair: [behind the face, over the forehead] ---------- */
const HAIR = {
	helmet: ['M-16 2Q-24 10-19 17-15 15-14 11-13 17-8 19-9 10-8 4Z', 'M-7-7C-4-17 6-21 21-18 27-16 27-11 24-9 23-13 19-13 15-13 18-11 17-8 15-6.500 13-11 8-13 4-13 5-10 3-7 0-5.500 0-9-2-10-4-10-4-8-5-7-7-7Z'],
	swept: ['M-16-16C-28-10-26 8-20 16-14 18-10 12-11 4Z', 'M-19 4C-26-12-20-33 0-34 16-38 31-29 27-15 25-10 24-10 22-14 14-15 6-18 2-22-1-14-9-10-11-3-12 2-13 6-19 4Z'], // full, combed back
	horns: ['M-17-10C-24-4-22 8-18 12L-12 6Z', 'M-19 4C-23-4-27-12-31-25-22-24-17-26-12-30-4-32 6-31 13-29 19-31 26-34 34-33 30-24 28-18 25-11 23-15 17-17 10-16 3-15-7-14-11-6-12 0-13 6-19 4Z'],
	short: ['M-16-10C-23-4-22 7-18 11L-12 4Z', 'M-19 3C-25-12-19-31 0-32 17-34 28-25 25-11 23-15 19-16 14-15 6-14-4-17-9-10-12-5-12 6-19 3Z'],
	spiky: ['M-16-10C-23-4-22 7-18 11L-12 4Z', 'M-19 3C-25-12-19-29-6-31L-4-35 2-32 8-37 11-32 18-34 19-29C26-25 27-17 25-11 23-15 20-14 17-13L14-17 10-12 6-17 1-12-2-15C-8-12-12-4-12 4Z'],
	long: ['M-15-18C-30-8-27 16-26 32-19 36-8 34-5 28L0 6Z', 'M-19 6C-27-12-20-33 1-33 19-34 29-22 27-4 27 8 27 18 24 26 21 18 22 4 20-6 15-14 9-19 5-22-1-14-10-10-12 0-13 6-15 10-19 6Z'],
	side: ['M-16-10C-23-4-22 7-18 11L-12 4Z', 'M-19 4C-25-12-20-32 0-33 17-35 29-26 26-11 25-13 24-15 22-17 12-15-2-18-8-23-6-16-11-10-12-4-13 4-14 6-19 4Z'],
	bowl: ['M-17-12C-28-2-26 10-21 15-16 15-12 10-12 4Z', 'M-20 5C-28-14-19-33 2-33 21-33 30-20 27-6 25-6 24-7 23-9 21-7 18-7 16-9 13-7 10-7 8-9 5-7 2-7 0-9-3-7-6-7-8-8-10-3-12 5-20 5Z'],
	wave: ['M-14-20C-33-12-27 6-32 18-34 28-24 36-12 32-4 30-2 20-2 8ZM18-14C30-8 27 6 29 14 31 24 27 30 21 28L17 10Z', 'M-19 4C-28-12-20-34 2-34 20-34 30-22 27-4 24-12 14-14 6-24 1-14-10-12-13 0-14 5-16 6-19 4Z'],
	locks: ['M-15-14C-29-4-25 14-28 30-24 34-22 33-20 29-19 34-15 35-13 30-11 33-7 32-6 27L-4 4Z', 'M22-12C28-6 26 6 27 16 25 19 22 18 21 14Z'],
	bald: ['', ''],
	bob: ['M-14-20C-31-12-28 8-26 20-20 25-10 24-6 18L-2 0Z', 'M-19 8C-28-12-20-34 2-33 20-34 30-20 27-2 27 6 26 13 23 17 21 8 22 0 20-6 14-10 8-16 5-23 0-14-9-10-12-1-12 8-13 14-19 8Z'],
	white: ['M-15-14C-27-9-26 6-20 13-14 14-11 8-12 2Z', 'M-19 4C-26-10-22-31-2-33 14-37 30-30 27-17 25-13 23-16 20-19 12-21 3-20-2-24-4-15-11-11-12-4-13 5-16 6-19 4Z'],
	high: ['M-16-10C-23-4-22 7-18 11L-12 4Z', 'M-19 4C-26-10-20-32-3-33 10-36 24-32 24-23 17-26 9-25 3-24-3-22-10-16-12-6-13 4-15 6-19 4Z'], // tall forehead
	wild: ['M-12-18C-36-22-34-4-30 4-38 8-32 20-24 20-20 26-12 24-9 18L-4 0Z', 'M-19 6C-32 0-30-14-26-18-32-30-18-38-12-34-10-44 6-44 9-36 18-44 31-36 27-27 36-24 34-10 27-5 26-11 22-12 20-16 16-10 13-14 11-18 8-12 4-14 3-19-3-15-9-10-12-3-12 4-14 8-19 6Z'],
	flat: ['M-16-10C-23-4-22 7-18 11L-12 4Z', 'M-19 3C-22-10-21-24-17-35L-6-37 8-38 22-36C27-28 27-18 25-11 23-15 19-16 14-15 6-14-4-17-9-10-12-5-12 6-19 3Z'],
	curly: ['M-14-18C-30-16-30-2-27 6-31 14-24 20-18 17-14 20-10 14-10 8Z', 'M-19 5C-29 0-28-12-24-16-28-28-14-36-7-32-2-40 11-39 14-34 26-37 32-25 28-19 33-10 27-4 24-7 21-5 18-9 19-13 14-8 9-10 9-15 4-9-1-11 0-16-5-12-9-10-11-5-12 2-14 7-19 5Z'],
	thin: ['M-15-14C-29-6-26 12-23 20-17 22-12 18-10 12L-10 0Z', 'M-19 4C-26-10-21-32-3-33 12-36 25-30 26-20 18-25 10-25 4-24-2-23-8-18-11-8-13 2-15 6-19 4Z'],
	wisps: ['M-17-6C-24-4-22 9-17 12L-11 5Z', 'M-16-2C-20-8-19-14-16-17-13-12-12-6-12 0Z'],
};
const BEARD = {
	stubble: (g, c, f) => { g.save(); g.clip(P[f] ||= new Path2D(f)); g.globalAlpha = 0.3; shape(g, 'M-13 8Q-2 12 0 9 8 6 17 8 22 8 23 5 22 16 14 23 6 24-6 24-13 15-13 8Z', c[1]); g.restore(); },
	goatee: (g, c) => { shape(g, 'M2 19Q9 17 15 18.500 15 25 9 27 3 26 2 19Z', c[1]); shape(g, 'M9.500 10Q4 9.500 1 13.500 5 13.500 9.500 12 14 13.500 18.500 12.500 15 9.500 9.500 10Z', c[1]); },
	chops: (g, c) => { shape(g, 'M-15-2C-17 10-12 20-2 23 3 24 2 18 0 14-5 13-9 6-10-1Z', c[0]); shape(g, 'M23 2C25 11 21 20 15 22 13 18 17 13 20 9Z', c[1]); },
	full: (g, c) => { shape(g, 'M-15 0C-16 14-11 26 4 27 18 27 24 16 23.500 2 21 9 17 9.500 9.500 9.500 2 9-6 13-10 5-12 2-13 1-15 0Z', lin(g, 0, 4, 0, 27, ...c)); },
	soft: (g, c) => { shape(g, 'M-16 1C-19 16-12 29 5 30 20 30 26 17 24 2 21 10 16 9.500 9.500 9.500 2 9-7 13-11 5-13 2-14 2-16 1Z', lin(g, 0, 4, 0, 30, ...c)); curve(g, 'M-9 19Q-5 25 1 25M8 26Q13 26 16 22', 'rgba(120,100,140,.25)', 1.7); },
	pirate: (g, c) => { shape(g, 'M9.500 9.500C3 7-2 11-5 15 1 15 6 14 9.500 12 13 14 18 14.500 23 13 20 9 15 7.500 9.500 9.500Z', c[1]); for (const x of [6, 12]) { curve(g, `M${x} 21L${x - 0.6} 33`, c[1], 3.2); dot(g, x - 0.6, 33, 2.1, 2.1, '#e94f5f'); } },
	brush: (g, c) => shape(g, 'M5.500 13.500Q6 9.500 9.500 9.500T14 13Q9.500 14 5.500 13.500Z', c[1]),
	tash: (g, c) => { shape(g, 'M9.500 10C3 8-1 11-4 14 1 15.500 6 14.500 9.500 12.500 13 14.500 18 14.500 22 12.500 19 9.500 15 8 9.500 10Z', c[1]); },
};
const felt = (g, crown, brim, a, b, band) => { shape(g, crown, lin(g, -10, -44, 12, -14, a, b)); if (band) shape(g, 'M-17-20C-6-25 14-27 23-22L23-17C12-21-6-20-17-14Z', band); shape(g, brim, lin(g, 0, -20, 0, -8, a, b)); };
const HAT = {
	bowler: (g) => felt(g, 'M-17-15C-20-34-8-42 4-42 17-42 25-33 24-18 12-22-6-21-17-15Z', 'M-25-12C-20-20-8-22 4-22.500 18-23 28-22 33-16 26-18 16-18 5-17-7-16-18-14-25-12Z', '#4c4658', '#1e1a28', '#2e2838'),
	cowboy: (g) => felt(g, 'M-17-15C-20-32-14-44-6-42-2-41 1-39 4-39 8-41 13-46 18-43 25-38 25-28 24-18 12-22-6-21-17-15Z', 'M-34-22C-26-12-14-18 3-20 20-22 34-24 42-34 42-20 30-13 16-14-2-14-24-4-34-22Z', '#c99a62', '#7e5230', '#5a3422'),
	panama: (g) => felt(g, 'M-17-15C-20-34-10-41 0-39 4-37 8-38 12-41 20-42 25-32 24-18 12-22-6-21-17-15Z', 'M-29-10C-22-20-8-22 4-22.500 20-23 32-22 39-14 28-17 16-17 5-16-8-15-20-11-29-10Z', '#fff2d8', '#d2b48c', '#4a3a3a'),
	bucket: (g) => { shape(g, 'M-17-17C-18-34-8-38 4-38 18-38 24-32 24-18 12-22-6-21-17-17Z', lin(g, 0, -38, 0, -16, '#f6f1e6', '#c9bda8')); shape(g, 'M-17-20C-6-25 14-25 24-20L33-9C18-17-8-17-27-7Z', lin(g, 0, -22, 0, -8, '#fffaf0', '#b9ac98')); },
	headband: (g) => { shape(g, 'M-20-9C-8-19 14-20 26-13L26-7C14-13-6-12-20-2Z', lin(g, -20, 0, 26, 0, '#c8263f', '#ff5a5a')); shape(g, 'M-19-7C-28-6-34 0-40 0-36 6-28 4-22 1-28 8-30 14-36 17-26 18-19 9-16-1Z', '#b8213a'); },
	capRed: (g) => { shape(g, 'M-21-7C-26-22-14-36 4-36 20-36 28-26 27-14 12-19-6-16-21-7Z', lin(g, -10, -36, 10, -8, '#ff6a5e', '#b8213a')); shape(g, 'M2-17C16-23 34-20 42-11 32-11 18-13 5-10Z', '#8c1a30'); },
	dark: (g) => { shape(g, 'M-21-7C-26-22-14-36 4-36 20-36 28-26 27-14 12-19-6-16-21-7Z', lin(g, -10, -36, 10, -8, '#5a566a', '#2a2736')); shape(g, 'M2-17C16-23 34-20 42-11 32-11 18-13 5-10Z', '#1f1c2a'); },
	helmet: (g, p, t) => {
		shape(g, 'M-20 11C-31-12-19-33 4-33 18-33 26-25 26-15 15-21 1-19-5-10-9-4-8 4-11 11-14 15-18 15-20 11Z', lin(g, -18, -30, 6, 12, '#ffe27a', '#f2a51d'));
		shape(g, 'M-12-28.500Q3-36 18-27L15-21.500Q2-28-9-22Z', '#fff4e2');
		dot(g, -15, -14, 3.6, 7, 'rgba(255,255,255,.55)', 0.5);
		dot(g, -13, 5, 4.8, 4.8, '#e88f1a'); dot(g, -13.6, 4.2, 2.8, 2.8, '#ffe9a6');
	},
	peaky: (g) => {
		shape(g, 'M-23-9C-29-22-15-34 5-34 22-34 32-24 30-15 20-20 8-20-3-16-10-13-16-10-23-9Z', lin(g, -10, -34, 10, -10, '#8b8796', '#4c4a5c'));
		curve(g, 'M4-34Q0-26-6-15M4-34Q14-28 18-19M4-34Q-12-30-20-14', 'rgba(255,255,255,.16)', 1.4);
		shape(g, 'M-4-16C8-21 24-20 34-11 24-12 10-13-1-9Z', '#383646'); dot(g, 4, -34.5, 2.2, 1.6, '#8b8796');
	},
	bandana: (g) => {
		shape(g, 'M-20-2C-26-18-14-33 4-33 20-33 27-24 26-11 14-17-4-14-20-2Z', lin(g, -10, -33, 8, -6, '#f0606c', '#a92140'));
		shape(g, 'M-18-4C-28-4-34 2-38 9-31 10-25 8-20 4-24 12-23 18-20 23-15 16-13 6-15-3Z', '#b8284a');
		for (const [x, y] of [[-8, -20], [6, -25], [17, -20], [-1, -14]]) dot(g, x, y, 1.5, 1.5, '#ffd8c8');
		dot(g, -14, 14, 2.4, 2.4, '#ffd35c'); dot(g, -14, 19, 1.8, 1.8, '#6fd0c4');
	},
	cap: (g) => {
		shape(g, 'M-21-7C-26-22-14-36 4-36 20-36 28-26 27-14 12-19-6-16-21-7Z', lin(g, -10, -36, 10, -8, '#5d8fd0', '#2d4f92'));
		shape(g, 'M2-17C16-23 34-20 42-11 32-11 18-13 5-10Z', '#24407c'); dot(g, 12, -26, 5.5, 5.5, '#fff6e4'); shape(g, 'M9-25l2.500-4 1.200 3 3-1-2 3.500 1.500 2.500h-5z', '#f08a3a');
	},
};
const GLASSES = {
	round: (g, c = '#4b3560', tint) => { for (const [x, r] of [[1.5, 8.8], [16.5, 7.6]]) { if (tint) dot(g, x, 1, r, r, tint); g.beginPath(); g.arc(x, 1, r, 0, TAU); g.strokeStyle = c; g.lineWidth = 2; g.stroke(); g.beginPath(); g.arc(x, 1, r - 2.2, Math.PI * 1.1, Math.PI * 1.42); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.4; g.stroke(); } curve(g, 'M-7.500 0L-15-2', c, 2); },
	thick: (g) => { const c = '#241a2c'; g.strokeStyle = c; g.lineWidth = 3.4; g.lineJoin = 'round'; for (const [x, w] of [[-8, 18.5], [12, 14.5]]) { g.beginPath(); g.roundRect(x, -7.5, w, 16, 5); g.stroke(); } curve(g, 'M-8-2L-16-4', c, 3.2); curve(g, 'M-4.500-4L-1-4.500M15-4L17.500-4.500', 'rgba(255,255,255,.7)', 1.5); },
	aviator: (g, mood) => {
		if (mood === 'fly' || mood === 'dizzy') g.translate(0, mood === 'fly' ? 7 : 0); // they slip down when he is frightened
		for (const d of ['M-8-6.500H9.500Q10 9 1.500 9.500-7.500 9-8-6.500Z', 'M12-6.500H25Q25.500 8 18.500 8.500 12.500 8 12-6.500Z']) { shape(g, d, lin(g, 0, -7, 0, 9, '#3a3550', '#c07a4a')); curve(g, d, '#ffd97a', 1.7); }
		curve(g, 'M9.500-5H12M-8-5L-16-4', '#ffd97a', 1.8); curve(g, 'M-4-3L0 3M15-3L18 2', 'rgba(255,255,255,.55)', 2);
	},
};

/** All the cast. jacket/trousers: [light, dark]; shirt: what shows at the neck; from = stars that open him. */
export const ACTORS = {
	stunt: { name: 'خودِ بدلکار', line: 'اول ما می‌افتیم، بعد آن‌ها جایزه می‌گیرند.', from: 0, face: 'soft', skin: 'fair', hair: 'helmet', hc: ['#8a5030', '#43231a'], hat: 'helmet', plaster: 1, scarf: ['#7fe0d4', '#2c9aa6'], jacket: ['#ff6a5e', '#c8263f'], trousers: ['#ff6a5e', '#c8263f'], stripe: '#fff4e2', boots: ['#5b6b9d', '#262c56'] },
	brad: { name: 'دره پیت', line: 'قانون اول: دربارهٔ افتادن توی دره حرف نمی‌زنیم.', z: [1, 1.04], top: 'sign', from: 4, face: 'square', skin: 'warm', hair: 'swept', hc: ['#f6cf7a', '#b97b34'], beard: 'goatee', bc: ['#d9a75a', '#b07a38'], iris: ['#5fa3c8', '#28587e'], jacket: ['#e2503f', '#8f1d2a'], trousers: ['#c9a878', '#8a6846'], shirt: '#ffe9a8', boots: ['#6a4a3a', '#38241f'] },
	tom: { name: 'تام کروکی', line: 'بدل نمی‌خواهم. فقط افسر بیاید کروکی بکشد.', top: 'wings', from: 9, face: 'soft', skin: 'warm', hair: 'spiky', hc: ['#6a4430', '#33201b'], glasses: 'aviator', grin: 1, jacket: ['#9a7a4c', '#5d4630'], trousers: ['#6f86b8', '#3d4f80'], shirt: '#fffaf0', stripe: '#d8483f', boots: ['#6a4a3a', '#38241f'] },
	jackie: { name: 'جکی خان', line: 'نردبان دارید؟ صندلی چطور؟', z: [1.05, 0.98], top: 'ladder', from: 14, face: 'full', skin: 'warm', hair: 'bowl', hc: ['#3f3a4c', '#1d1826'], grin: 1, jacket: ['#ffb43a', '#d9701c'], trousers: ['#4a4560', '#262238'], shirt: '#fffaf0', stripe: '#7c1f35', boots: ['#4a4560', '#1d1826'] },
	hugh: { name: 'هیو جیغ‌من', line: 'پنجه‌ام گیر کرد به بند رخت.', z: [1.06, 1], from: 20, face: 'square', skin: 'warm', hair: 'horns', hc: ['#54382c', '#2a1a18'], beard: 'chops', brow: 3.6, jacket: ['#a86a3c', '#5e3322'], trousers: ['#5f7db4', '#33497c'], shirt: '#ffffff', boots: ['#4a3a3a', '#241a1e'], claws: 1 },
	margot: { name: 'مارگو رب‌انار', line: 'صورتی، حتی وقتی می‌افتم.', top: 'anar', from: 26, face: 'sharp', skin: 'fair', hair: 'wave', hc: ['#ffe08c', '#d49a3e'], lash: 1, iris: ['#5fb0d8', '#2a6594'], jacket: ['#ff8fc0', '#d9417f'], trousers: ['#ff8fc0', '#c93a78'], shirt: '#ffffff', stripe: '#ffffff', boots: ['#ffffff', '#d9b8cc'], scarf: ['#fff6fb', '#ff9ac6'] },
	nic: { name: 'نیکلاس گیج', line: 'من الان بالا هستم یا پایین؟', top: 'stars', z: [0.96, 1.08], from: 32, face: 'long', skin: 'warm', hair: 'thin', hc: ['#8a5a3c', '#4e2f22'], beard: 'stubble', bc: ['#6a4430', '#4e2f22'], brow: 3.2, wide: 1, jacket: ['#c9a45a', '#8a6a34'], trousers: ['#4f6ea8', '#2c4274'], shirt: '#ff8a6a', boots: ['#8a5a3c', '#4e2f22'] },
	leo: { name: 'لئوناردو دی‌کاپوچینو', line: 'این یکی دیگر اسکار دارد، نه؟', top: 'foam', from: 38, face: 'soft', skin: 'fair', hair: 'side', hc: ['#dca860', '#94622e'], beard: 'stubble', bc: ['#c08a48', '#94622e'], iris: ['#6fb0d0', '#2e6288'], jacket: ['#454158', '#1f1c30'], trousers: ['#454158', '#1f1c30'], shirt: '#ffffff', bow: '#1f1c30', boots: ['#3a3548', '#15121e'] },
	bean: { name: 'مستر لوبیا', line: 'مممم… لوبیا.', top: 'sprout', z: [0.94, 1.08], from: 44, face: 'long', skin: 'fair', hair: 'short', hc: ['#4a3a34', '#251a1a'], brow: 4, wide: 1, jacket: ['#a8865c', '#6a4e34'], trousers: ['#5a5668', '#312e3e'], shirt: '#ffffff', tie: '#c8263f', boots: ['#4a3a3a', '#241a1e'] },
	uma: { name: 'اوما ترمز', line: 'پنج نفر در فهرستم هستند. اولی: جاذبه.', top: 'lamp', from: 50, face: 'long', skin: 'fair', hair: 'wave', hc: ['#f8dc8c', '#c8963e'], lash: 1, iris: ['#7ab0c8', '#36637e'], jacket: ['#ffd93a', '#e0a010'], trousers: ['#ffd93a', '#e0a010'], stripe: '#26202e', boots: ['#ffe26a', '#26202e'] },
	robert: { name: 'رابرت داغونی جونیور', line: 'زره‌ام خشک‌شویی است.', top: 'crack', from: 56, face: 'sharp', skin: 'warm', hair: 'spiky', hc: ['#54403a', '#2a1c1c'], beard: 'goatee', glasses: 'round', tint: 'rgba(255,150,60,.35)', jacket: ['#e0433f', '#8c1626'], trousers: ['#e0433f', '#8c1626'], stripe: '#ffcf4a', boots: ['#ffcf4a', '#b87a1c'] },
	kianu: { name: 'کیانو ریزه', small: 0.78, line: 'ریزم، ولی سقوطم درشت است.', top: 'pebble', z: [0.95, 1.06], from: 62, face: 'long', skin: 'warm', hair: 'long', hc: ['#3c3140', '#1a141e'], beard: 'full', bc: ['#4a3a40', '#241a22'], jacket: ['#3c3a4c', '#17151f'], trousers: ['#3c3a4c', '#17151f'], shirt: '#ffffff', tie: '#17151f', boots: ['#3a3548', '#15121e'] },
	angelina: { name: 'آنجلینا ژولیده', line: 'موهایم؟ همین الان از پشت‌بام آمدم.', top: 'twigs', from: 68, face: 'sharp', skin: 'warm', hair: 'wave', hc: ['#5a3a30', '#2a1a1a'], lash: 1, iris: ['#7ab8a0', '#2f6e5c'], jacket: ['#4fa8a0', '#256a68'], trousers: ['#8a7458', '#544432'], shirt: '#ffe9c8', boots: ['#5a4030', '#2e1e18'] },
	johnny: { name: 'جانی دبه', line: 'روزی می‌گویند تقریباً گرفتمش.', top: 'jug', from: 74, face: 'sharp', skin: 'tan', hair: 'locks', hc: ['#5a3a2a', '#2e1c18'], hat: 'bandana', beard: 'pirate', bc: ['#4a2e22', '#2e1c18'], lash: 1, jacket: ['#5a7a9c', '#2c4260'], trousers: ['#8a6a4c', '#553c2c'], shirt: '#fff4dc', boots: ['#6a4430', '#33201b'] },
	sly: { name: 'سیلوستر استخونه', line: 'آدریان! یک تشک بیاور!', top: 'bone', z: [1.08, 1], from: 80, face: 'square', skin: 'tan', hair: 'curly', hc: ['#3e3038', '#1c141a'], hat: 'headband', calm: 1, brow: 3.4, big: 1, jacket: ['#7a8a5a', '#465432'], trousers: ['#6a7a4e', '#3c482c'], shirt: '#eebc8e', boots: ['#4a3a3a', '#241a1e'] },
	timothee: { name: 'تیموتی شال‌مه', line: 'شالم از خودم زودتر می‌رسد.', from: 86, face: 'sharp', skin: 'fair', hair: 'curly', hc: ['#5e4234', '#2c1c1a'], bone: 1, iris: ['#6faed0', '#2c5e86'], jacket: ['#8a8478', '#4c483f'], trousers: ['#6a655a', '#3a372f'], scarf: ['#f0d9a8', '#c79a5c'], boots: ['#5a4a3c', '#2e251e'] },
	scarlett: { name: 'اسکارلت جون‌سالم', line: 'همیشه همین‌جوری فرود می‌آیم.', top: 'halo', from: 92, face: 'soft', skin: 'fair', hair: 'bob', hc: ['#f0704a', '#a83222'], lash: 1, iris: ['#7ac09a', '#2f7a58'], jacket: ['#44425a', '#1c1a2a'], trousers: ['#44425a', '#1c1a2a'], stripe: '#c8263f', boots: ['#3a3548', '#15121e'] },
	al: { name: 'آل کله‌پاچینو', line: 'اول صبح، قبل از پرش، حتماً با نان سنگک.', top: 'soup', from: 98, face: 'long', skin: 'tan', hair: 'swept', hc: ['#3e343c', '#1a1418'], brow: 3.4, tired: 1, jacket: ['#fff8ee', '#c9bcae'], trousers: ['#fff8ee', '#c9bcae'], shirt: '#c8263f', boots: ['#4a3a3a', '#241a1e'] },
	arnold: { name: 'آرنولد شوارتزنگوله', line: 'بازخواهم گشت… از همان بالا.', top: 'bell', z: [1.1, 0.98], from: 104, face: 'square', skin: 'warm', hair: 'flat', hc: ['#7a5238', '#42291e'], glasses: 'aviator', big: 1, jacket: ['#454255', '#1a1824'], trousers: ['#454255', '#1a1824'], shirt: '#8a8a98', boots: ['#3a3548', '#15121e'] },
	cillian: { name: 'کیلین مورچی', line: 'به دستور مورچی‌ها.', top: 'ant', from: 112, face: 'sharp', skin: 'fair', hair: 'short', hc: ['#4a3630', '#241a1c'], hat: 'peaky', iris: ['#8fdcff', '#3a96d0'], bone: 1, jacket: ['#6b6878', '#393646'], trousers: ['#5c5968', '#302d3c'], shirt: '#ffffff', tie: '#7c1f35', boots: ['#3a3548', '#15121e'] },
	rock: { name: 'دواین جان‌سخت', line: 'زمین باید از من بترسد.', z: [1.14, 1.02], top: 'shine', from: 120, face: 'square', skin: 'brown', hair: 'bald', hc: ['#2e2028', '#1a141e'], beard: 'goatee', brow: 3.4, raise: 1, big: 1, jacket: ['#4a4858', '#22202e'], trousers: ['#c0a070', '#7c6240'], shirt: '#cf9466', boots: ['#5a4030', '#2e1e18'] },
	vin: { name: 'وین گازوئیل', top: 'fuel', line: 'خانواده، و یک گالن گازوئیل.', from: 2, z: [1.08, 1], face: 'square', skin: 'tan', hair: 'bald', hc: ['#3a2a28', '#1e1414'], calm: 1, big: 1, jacket: ['#8a94a8', '#4c566c'], trousers: ['#5a6a94', '#323e62'], shirt: '#ffffff', boots: ['#4a3a3a', '#241a1e'] },
	bruce: { name: 'بروس لیز', top: 'soap', line: 'مثل آب باش، دوست من. لیزِ لیز.', from: 7, face: 'sharp', skin: 'warm', hair: 'bowl', hc: ['#38344a', '#161222'], brow: 3.4, bone: 1, jacket: ['#ffffff', '#c3bccb'], trousers: ['#38344a', '#161222'], shirt: '#ffffff', boots: ['#38344a', '#161222'] },
	hanks: { name: 'تام هن‌هن', top: 'sweat', line: 'بدو… هن… بدو… هن…', from: 11, face: 'soft', skin: 'warm', hair: 'curly', hc: ['#8a5a3a', '#4e3022'], hat: 'capRed', beard: 'full', bc: ['#9a6a44', '#5e3c28'], grin: 1, jacket: ['#ffe27a', '#d9a02c'], trousers: ['#d8483f', '#8c1d2c'], shirt: '#ffffff', boots: ['#ffffff', '#b9b2c4'] },
	emma: { name: 'اما واتس‌اپ', top: 'ticks', line: 'دیدی، ولی جواب ندادی.', from: 17, face: 'sharp', skin: 'fair', hair: 'wave', hc: ['#a8703e', '#5e3820'], lash: 1, iris: ['#9a6a3e', '#54341e'], jacket: ['#3fc47a', '#1d7a4a'], trousers: ['#5a5470', '#2e2a42'], shirt: '#ffffff', scarf: ['#d8483f', '#ffcf4a'], boots: ['#6a4a3a', '#38241f'] },
	ford: { name: 'هریسون پراید', top: 'plate', line: 'سنگ غلتان؟ من با پراید آمده‌ام.', from: 23, face: 'square', skin: 'warm', hair: 'short', hc: ['#8a6a50', '#4e3828'], hat: 'cowboy', beard: 'stubble', bc: ['#7a5a40', '#4e3828'], brow: 3.2, jacket: ['#a8703e', '#5e3820'], trousers: ['#c9b080', '#8a7248'], shirt: '#f4e4c0', boots: ['#6a4430', '#33201b'] },
	morgan: { name: 'مورگان فریزر', top: 'ice', line: 'و آن روز، او یخ زد. از بالا.', from: 29, face: 'long', skin: 'brown', hair: 'short', hc: ['#d9d4de', '#8e8698'], beard: 'soft', bc: ['#f0ecf4', '#a8a0b2'], calm: 1, jacket: ['#7ac0e0', '#3a7aa8'], trousers: ['#5c5968', '#302d3c'], shirt: '#ffffff', tie: '#2c4274', boots: ['#3a3548', '#15121e'] },
	carrey: { name: 'جیم کُری‌خون', top: 'tongue', line: 'از این بالاتر نداشتید؟', from: 35, z: [0.94, 1.1], face: 'long', skin: 'warm', hair: 'swept', hc: ['#6a4836', '#33201b'], grin: 1, wide: 1, jacket: ['#ff9a3c', '#d9601c'], trousers: ['#ff9a3c', '#d9601c'], shirt: '#ffffff', bow: '#1f1c30', boots: ['#ffffff', '#b9b2c4'] },
	natalie: { name: 'ناتالی پرتقالمن', top: 'orange', line: 'ویتامین C جلوی کبودی را می‌گیرد.', from: 41, face: 'sharp', skin: 'fair', hair: 'side', hc: ['#5a3a2e', '#2c1a18'], lash: 1, jacket: ['#ffb05a', '#dd6f1e'], trousers: ['#6b6878', '#393646'], shirt: '#ffffff', boots: ['#ffffff', '#b9b2c4'] },
	will: { name: 'ویل سیمیت', top: 'simit', line: 'داغ است، بخور تا نیفتاده‌ام.', from: 47, face: 'soft', skin: 'brown', hair: 'flat', hc: ['#33262c', '#171016'], beard: 'tash', bc: ['#33262c', '#1e141a'], grin: 1, jacket: ['#454158', '#1f1c30'], trousers: ['#454158', '#1f1c30'], shirt: '#ffffff', tie: '#1f1c30', boots: ['#3a3548', '#15121e'] },
	meryl: { name: 'مریل استرس', top: 'pencils', line: 'وای. وای وای. وای وای وای.', from: 53, face: 'long', skin: 'fair', hair: 'white', hc: ['#f6f0f2', '#c0b6c4'], lash: 1, glasses: 'round', wide: 1, jacket: ['#8a6ac8', '#54388a'], trousers: ['#4a4560', '#262238'], shirt: '#fff4dc', boots: ['#c8263f', '#7c1626'] },
	clint: { name: 'کلینت ایست‌نکن', top: 'straw', line: 'خوب، بد، سقوط.', from: 65, z: [0.94, 1.08], face: 'sharp', skin: 'tan', hair: 'short', hc: ['#a08468', '#5e4836'], hat: 'cowboy', beard: 'stubble', bc: ['#7a5a40', '#5e4836'], calm: 1, bone: 1, jacket: ['#a8b07a', '#5e6640'], trousers: ['#8a7458', '#544432'], shirt: '#eebc8e', boots: ['#6a4430', '#33201b'] },
	deniro: { name: 'رابرت دنده‌نرو', top: 'mole', line: 'با من حرف می‌زنی؟ با من؟ دنده خلاص بود.', from: 77, face: 'square', skin: 'warm', hair: 'side', hc: ['#8e8690', '#4e4650'], brow: 3, calm: 1, jacket: ['#7a8a5a', '#465432'], trousers: ['#5c5968', '#302d3c'], shirt: '#c8263f', boots: ['#4a3a3a', '#241a1e'] },
};
/** level 1–5 = how hard he is to please. */
export const DIRECTORS = {
	spiel: { name: 'استیون اسپیل‌برف', level: 1, face: 'soft', skin: 'fair', hair: 'white', hc: ['#dcd6e0', '#9c94a8'], hat: 'cap', beard: 'soft', bc: ['#f3eff6', '#b9b0c4'], glasses: 'round', iris: ['#6f9fbe', '#305a7e'], coat: ['#c8a878', '#8a6a48'], shirt: '#8fb4d8' },
	chaplin: { name: 'چارلی چای‌پلین', top: 'tea', level: 1, face: 'soft', skin: 'fair', hair: 'curly', hc: ['#4a4250', '#1e1a24'], hat: 'bowler', beard: 'brush', bc: ['#2e2830', '#1a141e'], brow: 3.4, coat: ['#4c4858', '#201d2a'], shirt: '#ffffff', tie: '#1f1c28' },
	wes: { name: 'وسط اندرسون', top: 'level', z: [0.94, 1.08], level: 1, face: 'long', skin: 'fair', hair: 'bob', hc: ['#c88a4e', '#7e4c26'], iris: ['#7a9a6a', '#3e5a3a'], coat: ['#f0b84a', '#c07a26'], shirt: '#ffe3ea', bow: '#d9417f' },
	lucas: { name: 'جورج لوکس', top: 'lantern', level: 2, face: 'full', skin: 'fair', hair: 'swept', hc: ['#e4dfe8', '#a59cae'], beard: 'soft', bc: ['#efeaf2', '#aaa0b4'], glasses: 'round', coat: ['#5f7db4', '#33497c'], shirt: '#e9d3b4' },
	leone: { name: 'سرجیو لیمونه', top: 'lemon', level: 2, face: 'full', skin: 'warm', hair: 'short', hc: ['#8a7f88', '#4e4650'], hat: 'cowboy', beard: 'soft', bc: ['#a59aa0', '#5e545e'], glasses: 'round', coat: ['#b4753f', '#6e3f22'], shirt: '#ffe08a' },
	scorse: { name: 'مارتین اسکورسبزی', top: 'sabzi', z: [0.92, 1], level: 2, face: 'long', skin: 'warm', hair: 'white', hc: ['#f4f0f6', '#b5acbe'], brow: 5.4, browC: '#241a22', glasses: 'thick', coat: ['#4a4860', '#23213a'], shirt: '#ffffff', tie: '#a3283c' },
	miller: { name: 'جورج میله', top: 'goggles', level: 2, face: 'soft', skin: 'tan', hair: 'curly', hc: ['#eee9f0', '#aaa1b0'], glasses: 'round', coat: ['#5a4a44', '#2c221f'], shirt: '#f08a3a' },
	copp: { name: 'فرانسیس فورد کاپوتولا', top: 'radiator', z: [1.08, 1], level: 3, face: 'full', skin: 'warm', hair: 'curly', hc: ['#5e5058', '#2c222a'], hat: 'panama', beard: 'soft', bc: ['#6a5a60', '#34282e'], glasses: 'thick', coat: ['#8a3a44', '#4a1a26'], shirt: '#ffe9c8' },
	cameron: { name: 'جیمز کامیون', top: 'dive', z: [0.94, 1.08], level: 3, face: 'long', skin: 'warm', hair: 'swept', hc: ['#d9d6de', '#8e8a98'], beard: 'goatee', bc: ['#c9c4ce', '#8e8a98'], iris: ['#6fc0e0', '#2a6a96'], coat: ['#2f7fa8', '#164a70'], shirt: '#8fe0f0' },
	burton: { name: 'تیم برتن‌ماهی', top: 'tuna', level: 3, face: 'sharp', skin: 'fair', hair: 'wild', hc: ['#4a4358', '#1f1a2a'], beard: 'goatee', bc: ['#3a3244', '#241e30'], glasses: 'round', tint: 'rgba(110,150,230,.4)', bone: 1, coat: ['#4c4660', '#211d30'], shirt: '#ffffff' },
	taran: { name: 'کوئنتین تارانتولا', top: 'spider', z: [0.94, 1.12], level: 3, face: 'long', skin: 'fair', hair: 'high', hc: ['#5a4238', '#2e2020'], grin: 1, coat: ['#3c3a4c', '#17151f'], shirt: '#ffffff', tie: '#17151f' },
	kuro: { name: 'آکیرا کوروساوه', top: 'anar', z: [0.94, 1.08], level: 3, face: 'long', skin: 'warm', hair: 'short', hc: ['#b0a8b0', '#625a66'], hat: 'bucket', glasses: 'aviator', calm: 1, coat: ['#6a7a94', '#36425c'], shirt: '#ffffff' },
	fincher: { name: 'دیوید پنچر', top: 'nail', level: 4, face: 'square', skin: 'fair', hair: 'short', hc: ['#a59aa0', '#5e545e'], hat: 'dark', beard: 'stubble', bc: ['#8a8088', '#5e545e'], calm: 1, coat: ['#4a5a54', '#22302c'], shirt: '#8a9a90' },
	kubrick: { name: 'استنلی کوبیده', top: 'kebab', level: 4, face: 'full', skin: 'fair', hair: 'thin', hc: ['#4c404a', '#221a22'], beard: 'full', bc: ['#544650', '#2a2028'], brow: 4.4, tired: 1, coat: ['#4a5a48', '#252f26'], shirt: '#e0e6da' },
	greta: { name: 'گرتا گرونی', level: 1, top: 'tag', face: 'sharp', skin: 'fair', hair: 'bob', hc: ['#f2cf86', '#b98a3e'], lash: 1, iris: ['#7ab0c8', '#36637e'], coat: ['#ff9ac6', '#d9417f'], shirt: '#ffffff' },
	miya: { name: 'هایائو میازار', level: 2, top: 'antline', face: 'full', skin: 'warm', hair: 'swept', hc: ['#ffffff', '#c3bccb'], beard: 'soft', bc: ['#ffffff', '#c9c1d2'], glasses: 'thick', brow: 4, coat: ['#8fc48a', '#4a7f56'], shirt: '#fff4dc' },
	jack: { name: 'پیتر جک‌سه‌تن', level: 3, top: 'jackl', z: [1.08, 1], face: 'full', skin: 'warm', hair: 'curly', hc: ['#6a5048', '#33241f'], beard: 'soft', bc: ['#7a5e52', '#40302a'], glasses: 'round', coat: ['#6a8a5a', '#3a5434'], shirt: '#e8d8b0' },
	bay: { name: 'مایکل بی‌اعصاب', level: 3, top: 'smoke', face: 'square', skin: 'tan', hair: 'spiky', hc: ['#d9b878', '#8e6a38'], beard: 'stubble', bc: ['#a8804a', '#6e4e2a'], shout: 1, brow: 3.6, coat: ['#5a6a8c', '#2b3654'], shirt: '#ffffff' },
	denis: { name: 'دنی ویلای‌نو', level: 4, top: 'villa', z: [0.96, 1.05], face: 'sharp', skin: 'warm', hair: 'short', hc: ['#a59890', '#5e524c'], beard: 'full', bc: ['#b0a49c', '#6a5e58'], calm: 1, coat: ['#c9a878', '#8a6846'], shirt: '#4a4858' },
	hitch: { name: 'آلفرد هیچ‌کار', top: 'crow', z: [1.16, 1], level: 4, face: 'full', skin: 'fair', hair: 'wisps', hc: ['#6a5a60', '#3a2e36'], big: 1, coat: ['#4a4a60', '#1f1f30'], shirt: '#ffffff', tie: '#1f1f30', calm: 1 },
	nolan: { name: 'کریستوفر نالان', top: 'spin', level: 5, face: 'square', skin: 'fair', hair: 'side', hc: ['#e2c088', '#9c7844'], iris: ['#6fb0d8', '#2c6494'], calm: 1, coat: ['#5a6a8c', '#2b3654'], shirt: '#cfe2f6' },
	aron: { name: 'دارن آرنج‌اوفسکی', top: 'feather', level: 5, face: 'sharp', skin: 'warm', hair: 'short', hc: ['#544248', '#2a1e26'], beard: 'tash', bc: ['#4a363a', '#2a1e26'], tired: 1, coat: ['#5c5a68', '#2c2a38'], scarf: ['#a8a4b8', '#6a667c'] },
};


/* ---------- the joke of the name, worn on the head ---------- */
const star5 = (g, x, y, r, c) => { g.beginPath(); for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU - Math.PI / 2, k = i % 2 ? r * 0.46 : r; g.lineTo(x + Math.cos(q) * k, y + Math.sin(q) * k); } g.closePath(); g.fillStyle = c; g.fill(); };
const fruit = (g, x, y, r, a, b) => dot(g, x, y, r, r, rad(g, x - r * 0.4, y - r * 0.4, r * 1.5, a, b));
const box = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = c; g.fill(); };
const at = (g, x, y, a, f) => { g.save(); g.translate(x, y); g.rotate(a); f(); g.restore(); };
const antOf = (g, x, y, z, t) => at(g, x, y, 0, () => { g.scale(z, z); for (const k of [-2.5, 0, 2.5]) { const w = Math.sin(t * 14 + k) * 1; g.beginPath(); g.moveTo(k, 0); g.lineTo(k - 1.5 + w, 4); g.strokeStyle = '#3a1c22'; g.lineWidth = 0.9; g.stroke(); } dot(g, -4.5, -0.6, 3.2, 2.5, '#5a2a30'); dot(g, 0, 0, 2, 1.7, '#5a2a30'); dot(g, 3.8, -0.8, 2.5, 2.3, '#6e343a'); dot(g, 4.6, -1.3, 0.7, 0.8, '#fff'); curve(g, 'M4.500-2.500Q5.500-5.500 8-5.500', '#3a1c22', 0.8); });
const TOP = {
	sign: (g) => at(g, 2, -33, -0.12, () => { shape(g, 'M0-19L11-1Q11 1 9 1H-9Q-11 1-11-1Z', lin(g, 0, -19, 0, 1, '#ffd84a', '#f2a51d')); shape(g, 'M0-14.500L7-2.500H-7Z', '#fff4d0'); curve(g, 'M0-11V-7.500M0-4.900V-4.800', '#8c1a30', 2.2); }),
	wings: (g, t) => { for (const k of [-1, 1]) at(g, 3 + k * 5, -33, k * (0.2 + Math.sin(t * 9) * 0.22), () => { g.scale(k, 1); shape(g, 'M0 0C4-12 17-16 25-14 21-10 24-8 19-6 20-3 15-2 13-1 9 3 3 3 0 0Z', lin(g, 0, -14, 0, 3, '#ffffff', '#c3cfe6')); }); },
	ladder: (g) => at(g, -15, -15, -0.25, () => { curve(g, 'M-4 10V-26M4 10V-26M-4 4H4M-4-4H4M-4-12H4M-4-20H4', '#c98a4a', 2.4); }),
	anar: (g) => { fruit(g, -9, -30, 8, '#ff7a70', '#a8182e'); shape(g, 'M-14-38L-12-44-9-40-6-45-5-38Q-9-35-14-38Z', '#c42a3a'); dot(g, -12, -33, 2.4, 1.5, 'rgba(255,255,255,.6)'); shape(g, 'M-3-29Q6-35 11-29 4-25-3-29Z', '#59a865'); },
	stars: (g, t) => { for (let i = 0; i < 5; i++) { const q = t * 2.4 + (i * TAU) / 5; star5(g, 3 + Math.cos(q) * 27, -34 + Math.sin(q) * 6, 4.6, i % 2 ? '#ffd84a' : '#ff9a5a'); } },
	foam: (g) => { for (const [x, y, r] of [[2, 11.500, 3], [5.500, 10.600, 3.2], [9.500, 11.200, 3], [13.500, 10.400, 3], [17, 10.600, 2.4]]) dot(g, x, y, r, r * 0.8, '#fff6e8'); at(g, 5, -34, -0.1, () => { box(g, -9, -14, 18, 14, 5, lin(g, 0, -14, 0, 0, '#ffffff', '#d9cbd4')); curve(g, 'M9-10Q15-9 9-4', '#e6dae2', 2.4); dot(g, 0, -14, 9, 2.8, '#a8693a'); dot(g, 0, -14.300, 5, 1.6, '#ffe9cc'); }); },
	sprout: (g, t) => at(g, 3, -31, Math.sin(t * 3) * 0.1, () => { curve(g, 'M0 2Q-2-8 1-14', '#5ca84e', 2.6); shape(g, 'M1-13C-8-24-17-18-15-13-10-9-4-10 1-13Z', '#8fd46c'); shape(g, 'M1-13C6-25 17-22 17-16 13-10 7-10 1-13Z', '#6cbc56'); }),
	lamp: (g, t) => at(g, -3, -32, 0, () => { box(g, -12, -7, 24, 9, 4, '#3a2f3c'); const on = t % 1 < 0.6; dot(g, 0, -2.500, 9, 3, on ? '#ff4a4a' : '#a82a34'); if (on) dot(g, 0, -2.500, 19, 11, rad(g, 0, -2.5, 18, 'rgba(255,80,80,.5)', 'rgba(255,80,80,0)')); }),
	crack: (g) => { curve(g, 'M13-3L16 1 14.500 4 18 8M16 1L20 0', 'rgba(255,255,255,.95)', 1.2); at(g, -8, -22, -0.5, () => { box(g, -8, -2.500, 16, 5, 2.5, '#ffd9a8'); box(g, -8, -2.500, 16, 5, 2.5, 'rgba(0,0,0,0)'); at(g, 0, 0, 1.5, () => box(g, -8, -2.500, 16, 5, 2.5, '#ffcf96')); }); },
	pebble: (g) => { for (const [x, y, r] of [[2, -37, 9], [-9, -31, 5.500], [13, -31, 4.500]]) { dot(g, x, y, r * 1.15, r * 0.85, lin(g, x - r, y - r, x + r, y + r, '#c9c2cc', '#7a7484')); } dot(g, 27, -40, 2, 1.6, '#a59eac'); dot(g, -20, -44, 1.6, 1.3, '#a59eac'); },
	twigs: (g) => { curve(g, 'M-14-26L-23-37M-19-32L-26-31M14-29L21-42M18-36L25-37', '#8a5a34', 2); for (const [x, y, a] of [[-24, -39, -0.7], [22, -44, 0.8], [26, -36, 0.3], [-5, -34, 0.2]]) dot(g, x, y, 4.6, 2.4, '#7cc05c', a); },
	jug: (g, t) => at(g, -20, 20, Math.sin(t * 4) * 0.12, () => { box(g, -9, 0, 18, 19, 4, lin(g, -9, 0, 9, 19, '#5fb8e8', '#2a6fae')); box(g, -3.500, -5, 7, 6, 2, '#ffd35c'); curve(g, 'M4 0Q10-6 9 4', '#2a6fae', 2.4); }),
	bone: (g) => at(g, 4, -31, -0.28, () => { curve(g, 'M-11 0H11', '#fff6e4', 5.4); for (const [x, y] of [[-12, -3], [-12, 3], [12, -3], [12, 3]]) dot(g, x, y, 3.8, 3.6, '#fff6e4'); }),
	halo: (g, t) => { g.beginPath(); g.ellipse(3, -42 + Math.sin(t * 3) * 1.5, 16, 5, 0, 0, TAU); g.strokeStyle = '#ffd84a'; g.lineWidth = 3.4; g.stroke(); at(g, -11, -19, -0.6, () => { box(g, -7, -2.200, 14, 4.400, 2.2, '#ffe3bd'); at(g, 0, 0, Math.PI / 2, () => box(g, -7, -2.200, 14, 4.400, 2.2, '#ffe3bd')); }); },
	soup: (g, t) => at(g, 3, -33, 0.08, () => { shape(g, 'M-15-9H15Q14 3 0 3-14 3-15-9Z', lin(g, 0, -9, 0, 3, '#7fc4e8', '#3a78b0')); dot(g, 0, -9, 15, 3.6, '#ffe2a8'); curve(g, 'M-4-10Q-8-20-2-25', '#fff6e4', 4); for (const k of [-5, 6]) { const y = (t * 9 + k * 3) % 12; dot(g, k, -16 - y, 2, 3, `rgba(255,255,255,${0.5 - y * 0.035})`); } }),
	bell: (g, t) => at(g, 3, 25, Math.sin(t * 7) * 0.3, () => { shape(g, 'M-7 9C-6 0-5-3 0-3S6 0 7 9Z', lin(g, -7, 0, 7, 9, '#fff0a6', '#d98c1c')); box(g, -8.500, 8, 17, 3.500, 1.7, '#e09a24'); dot(g, 0, 13, 2.4, 2.4, '#a8620f'); }),
	ant: (g, t) => { antOf(g, 2 + Math.sin(t * 0.8) * 9, -37.500, 1.25, t); antOf(g, 30, -17, 0.85, t + 1); },
	antline: (g, t) => { for (let i = 0; i < 4; i++) { const k = ((t * 5 + i * 13) % 52) - 24; antOf(g, k + 3, -35 + Math.abs(k) * 0.16 + (Math.abs(k) > 16 ? (Math.abs(k) - 16) * 1.1 : 0), 0.85, t); } },
	shine: (g, t) => { const k = Math.max(0, Math.sin(t * 2)); star5(g, 10, -22, 7 * k, '#fff'); },
	tea: (g, t) => at(g, 4, -42, Math.sin(t * 2.6) * 0.08, () => { dot(g, 0, 0, 13, 3, '#ffffff'); dot(g, 0, 0.6, 9, 1.6, '#d9cbd4'); shape(g, 'M-6-15H6C5-11 3-9 5-5 6-2 3-1 0-1S-6-2-5-5C-3-9-5-11-6-15Z', 'rgba(255,255,255,.55)'); shape(g, 'M-5-11H5C4-9 3.500-8 4.500-5 5-2.500 3-2 0-2S-5-2.500-4.500-5C-3.500-8-4-9-5-11Z', '#c4501e'); const y = (t * 8) % 10; dot(g, 0, -19 - y, 2, 3, `rgba(255,255,255,${0.6 - y * 0.06})`); }),
	level: (g, t) => at(g, 3, -36, 0, () => { box(g, -20, -8, 40, 9, 2.5, lin(g, 0, -8, 0, 1, '#ffd35c', '#e0982a')); box(g, -8, -6.500, 16, 6, 3, '#d8f7a8'); dot(g, Math.sin(t * 2) * 2.4, -3.500, 3, 2.2, '#ffffff'); curve(g, 'M-4-6V-1M4-6V-1', '#4a6a2a', 1); }),
	lantern: (g, t) => at(g, 3, -34, 0, () => { dot(g, 0, -10, 24, 22, rad(g, 0, -10, 23, 'rgba(255,240,170,.75)', 'rgba(255,240,170,0)')); box(g, -7, -2, 14, 4, 1.500, '#4a9a8a'); box(g, -6, -16, 12, 14, 4, 'rgba(255,250,220,.9)'); dot(g, 0, -8, 3, 4.6 + Math.sin(t * 12) * 0.5, '#ffb52e'); box(g, -7, -19, 14, 4, 1.500, '#4a9a8a'); curve(g, 'M-5-19Q0-28 5-19', '#4a9a8a', 1.8); }),
	lemon: (g) => at(g, 18, -30, 0.3, () => { dot(g, 0, 0, 9, 9, '#ffd21f'); dot(g, 0, 0, 7.4, 7.4, '#fff8c8'); for (let i = 0; i < 6; i++) at(g, 0, 0, (i * TAU) / 6, () => shape(g, 'M0-1.200L2.400-5.800Q0-7.200-2.400-5.800Z', '#ffe45c')); }),
	sabzi: (g, t) => at(g, -14, -10, -0.55 + Math.sin(t * 2) * 0.06, () => { curve(g, 'M0 8V-16M0-4L-7-12M0-6L7-14', '#4f9a48', 2.2); for (const [x, y] of [[0, -20], [-8, -15], [8, -17], [-5, -21], [5, -23]]) dot(g, x, y, 5, 4.4, x ? '#8fd46c' : '#6cbc56'); }),
	goggles: (g) => { curve(g, 'M-20-15Q3-27 26-18', '#3a2c28', 4.4); for (const x of [-1, 15]) { dot(g, x, -22, 8, 6.6, '#b98a4a'); dot(g, x, -22, 5.8, 4.6, lin(g, x, -27, x, -17, '#ffcf8a', '#c8501e')); dot(g, x - 2, -24, 1.8, 1.2, 'rgba(255,255,255,.8)'); } },
	radiator: (g, t) => at(g, 6, -42, 0, () => { box(g, -4, -4, 8, 6, 2, '#c9c4d2'); for (let i = 0; i < 3; i++) { const y = (t * 14 + i * 7) % 21; dot(g, Math.sin(y * 0.5 + i) * 4, -7 - y, 3 + y * 0.22, 2.6 + y * 0.2, `rgba(255,255,255,${0.75 - y * 0.035})`); } }),
	dive: (g) => { curve(g, 'M-20-16Q3-28 26-19', '#22303c', 4); g.beginPath(); g.roundRect(-8, -30, 31, 15, 7); g.fillStyle = lin(g, 0, -30, 0, -15, '#c8f6ff', '#3fa8cc'); g.fill(); g.strokeStyle = '#ffb52e'; g.lineWidth = 3; g.stroke(); curve(g, 'M-3-26L1-19', 'rgba(255,255,255,.85)', 2.2); curve(g, 'M-22-12V-36Q-22-40-18-40', '#ff7a4a', 3.6); },
	bat: (g, t) => at(g, 4, -46 + Math.sin(t * 5) * 2, 0, () => { const f = 0.75 + 0.25 * Math.sin(t * 15); for (const k of [-1, 1]) { g.save(); g.scale(k * f, 1); shape(g, 'M2 0C8-10 18-9 23-3 19-3 17 0 16 3 13 0 10 1 8 4 6 2 4 2 2 3Z', '#4a3c62'); g.restore(); } dot(g, 0, 0, 5, 5, '#5c4c78'); shape(g, 'M-4-3L-4.500-9-1-5ZM4-3L4.500-9 1-5Z', '#5c4c78'); dot(g, -1.8, -0.500, 1.2, 1.3, '#ffe169'); dot(g, 1.8, -0.500, 1.2, 1.3, '#ffe169'); }),
	tuna: (g, t) => at(g, 4, -45, Math.sin(t * 2) * 0.06, () => { box(g, -15, -6, 30, 11, 3, lin(g, -15, 0, 15, 0, '#8fb8e8', '#e8f2ff', '#5a7ab8')); dot(g, 0, -6, 15, 4.200, '#dfe6f4'); dot(g, 0, -6, 12, 3, '#ffc9a0'); at(g, 12, -9, -0.9, () => { dot(g, 0, -6, 4.500, 11, lin(g, -4, 0, 4, 0, '#f6f8ff', '#9aa8c8')); }); shape(g, 'M-9-7C-10-16-4-18 0-15 4-17 3-10 1-7Z', '#6a86b8'); dot(g, -5, -13, 1.6, 1.6, '#fff'); dot(g, -5, -13, 0.8, 0.8, '#1a141e'); }),
	spider: (g, t) => { const y = -17 + Math.sin(t * 1.7) * 6; g.beginPath(); g.moveTo(24, -28); g.lineTo(27, y); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1; g.stroke(); at(g, 27, y + 5, 0, () => { for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(k * 7, -6 + i * 3, k * 9, -2 + i * 4); g.strokeStyle = '#2e1c2c'; g.lineWidth = 1.2; g.stroke(); } dot(g, 0, 0, 5.4, 5, '#4a2c40'); dot(g, -1.7, 0.500, 1.5, 1.7, '#fff'); dot(g, 1.7, 0.500, 1.5, 1.7, '#fff'); dot(g, -1.4, 0.900, 0.7, 0.8, '#2e1c2c'); dot(g, 2, 0.900, 0.7, 0.8, '#2e1c2c'); }); },
	nail: (g) => { at(g, 6, -33, 0.35, () => { box(g, -1.600, -16, 3.200, 18, 1, lin(g, -2, 0, 2, 0, '#f0eef6', '#8a8698')); box(g, -5, -18, 10, 3.500, 1.500, '#b9b4c6'); }); curve(g, 'M12-34Q18-38 24-36M13-30Q20-31 25-28', 'rgba(255,255,255,.75)', 1.8); },
	kebab: (g) => at(g, -13, -8, -0.75, () => { box(g, -1.500, -42, 3, 58, 1, '#c9c4d2'); box(g, -5, -36, 10, 34, 5, lin(g, -5, 0, 5, 0, '#c8743a', '#7a3a1c')); for (let i = 0; i < 5; i++) curve(g, 'M-4 0Q0 2 4 0'.replace(/0Q/, `${-31 + i * 6.5}Q`).replace('0 2', `0 ${-29 + i * 6.5}`).replace('4 0', `4 ${-31 + i * 6.5}`), 'rgba(60,20,10,.45)', 1.5); }),
	crow: (g, t) => at(g, 1, -27, Math.sin(t * 1.4) * 0.05, () => { shape(g, 'M-20-6C-14-16-4-20 4-18 6-26 16-26 17-19L24-16 17-14C16-4 6 0-4-1-10-1-14-3-20-6Z', lin(g, -10, -22, 8, 0, '#5a5274', '#241f36')); shape(g, 'M-14-7C-6-15 2-14 5-12 2-6-6-3-14-7Z', '#3a3350'); dot(g, 11.500, -19.500, 2.2, 2.2, '#fff'); dot(g, 12.200, -19.300, 1.1, 1.2, '#1a141e'); shape(g, 'M16-20L25-16 16-14.500Z', '#f2a51d'); curve(g, 'M-1 0V4M4-1V3', '#d98c1c', 1.8); }),
	spin: (g, t) => at(g, 4, -34, Math.sin(t * 2.2) * 0.16, () => { shape(g, 'M-11-13H11L2-1Q0 1-2-1Z', lin(g, -11, 0, 11, 0, '#f4f0fa', '#8e88a4')); dot(g, 0, -13, 11, 3, '#ffffff'); box(g, -1.400, -23, 2.800, 10, 1, '#a8a2ba'); curve(g, 'M-15-9Q-19-13-15-17M15-9Q19-13 15-17', 'rgba(255,255,255,.7)', 1.6); }),
	feather: (g, t) => at(g, -10, -26, -0.35 + Math.sin(t * 1.8) * 0.08, () => { shape(g, 'M0 6C-9-4-9-20 2-32 10-20 9-6 0 6Z', lin(g, -8, 0, 8, 0, '#5a5470', '#1f1a2a')); curve(g, 'M0 8Q-1-12 1.500-28', '#a8a2ba', 1.3); }),
	fuel: (g) => at(g, 4, -31, -0.1, () => { box(g, -11, -20, 21, 20, 3.5, lin(g, -11, -20, 10, 0, '#ff6a5e', '#b8213a')); curve(g, 'M-7-16L6-4M6-16L-7-4', 'rgba(255,255,255,.55)', 1.8); box(g, -6, -25, 11, 4, 2, '#8c1a30'); at(g, 11, -21, 0.7, () => box(g, -2, -7, 4.500, 8, 1.500, '#ffd35c')); }),
	soap: (g, t) => { at(g, 3, -34, 0.12, () => { box(g, -12, -10, 24, 12, 5, lin(g, 0, -10, 0, 2, '#c8f6e8', '#6cc8b4')); box(g, -7, -7, 14, 5, 2.5, 'rgba(255,255,255,.6)'); }); for (let i = 0; i < 4; i++) { const k = (t * 9 + i * 11) % 34; g.beginPath(); g.arc(-12 + i * 10 + Math.sin(k * 0.3 + i) * 3, -40 - k, 3.4, 0, TAU); g.fillStyle = `rgba(255,255,255,${0.35 - k * 0.008})`; g.fill(); g.strokeStyle = `rgba(150,220,240,${0.9 - k * 0.025})`; g.lineWidth = 1; g.stroke(); } },
	sweat: (g, t) => { for (let i = 0; i < 4; i++) { const k = (t * 22 + i * 7) % 26, d = i % 2 ? 1 : -1; dot(g, 2 + d * (20 + k * 0.7), -20 - k * 0.6 + k * k * 0.03, 2, 3, `rgba(120,205,240,${1 - k / 27})`, d * 0.6); } },
	ticks: (g) => { at(g, 20, -36, 0, () => { shape(g, 'M-15-13H13Q18-13 18-8V2Q18 7 13 7H-6L-14 13-12 7Q-20 7-20 2V-8Q-20-13-15-13Z', '#fff'); curve(g, 'M-10-3L-6 1 1-8M-2 0L-1 1 7-8', '#3aa8e8', 2.6); }); },
	plate: (g) => at(g, 6, -31, 0.05, () => { box(g, -17, -6, 34, 11, 2, '#fff'); box(g, -17, -6, 6, 11, 2, '#2a6fd0'); g.font = '900 8px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#26202e'; g.fillText('۱۱ د ۱۳۱', 3, 0); }),
	ice: (g, t) => { for (const [x, h] of [[-12, 7], [-5, 11], [3, 8], [11, 12], [18, 7]]) shape(g, `M${x - 3} ${-21}H${x + 3}L${x} ${-21 + h}Z`, 'rgba(190,240,255,.95)'); shape(g, 'M-20-18C-18-32-6-37 5-37 19-37 26-28 27-19 14-24-8-24-20-18Z', 'rgba(225,248,255,.9)'); for (let i = 0; i < 3; i++) { const k = (t * 8 + i * 12) % 36; dot(g, -18 + i * 20 + Math.sin(k * 0.3) * 4, -42 + k * 1.7, 1.7, 1.7, `rgba(255,255,255,${1 - k / 38})`); } },
	tongue: (g, t) => { shape(g, 'M6 18Q12 18.500 14 17.500L15 25Q14 31 10 30.500 6 30 6 25Z', '#ff7a8a'); curve(g, 'M10.200 19V26', '#d84a62', 1.3); at(g, 5, -35, Math.sin(t * 6) * 0.15, () => { box(g, -8, -9, 16, 10, 4, '#59c46c'); curve(g, 'M-4-4H4', '#fff', 1.8); }); },
	orange: (g) => { fruit(g, 1, -39, 9.500, '#ffc05a', '#e8681c'); dot(g, -2, -43, 2.6, 1.7, 'rgba(255,255,255,.6)'); shape(g, 'M2-48Q8-55 15-51 11-45 2-48Z', '#59a865'); },
	simit: (g) => at(g, 3, -34, 0.05, () => { g.beginPath(); g.ellipse(0, 0, 19, 6.500, 0, 0, TAU); g.strokeStyle = lin(g, 0, -8, 0, 8, '#e89a48', '#a85a20'); g.lineWidth = 7.500; g.stroke(); for (let i = 0; i < 14; i++) { const q = (i / 14) * TAU; dot(g, Math.cos(q) * 19, Math.sin(q) * 6.500 - 1.500, 1.3, 0.8, '#fff0c8', q); } }),
	pencils: (g) => { for (const [x, a, c] of [[-13, -0.8, '#ffcf4a'], [-7, -0.35, '#ff7a6a'], [0, 0.1, '#6cc0e8']]) at(g, x, -24, a, () => { box(g, -2, -22, 4, 20, 1, c); shape(g, 'M-2-22L0-28 2-22Z', '#ffe3bd'); dot(g, 0, -26.600, 0.8, 1.2, '#3a2c38'); }); curve(g, 'M22-26q3-3 0-6t0-6M28-22q3-3 0-6t0-6', '#c8263f', 1.7); },
	straw: (g) => at(g, 15, 15, 0.25, () => { curve(g, 'M0 0H17', '#d9a84a', 1.8); dot(g, 18, 0, 3.6, 1.8, '#f0c868'); }),
	mole: (g) => { dot(g, 18.500, 9.500, 1.3, 1.3, '#6a3a34'); at(g, 3, -36, 0, () => { box(g, -1.500, -12, 3, 14, 1, '#b9b4c6'); dot(g, 0, -14, 6, 6, lin(g, 0, -20, 0, -8, '#5a566a', '#23202e')); g.font = '900 7px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('R', 0, -13.500); }); },
	tag: (g, t) => at(g, -20, -20, Math.sin(t * 3) * 0.2, () => { curve(g, 'M0 0L-3 7', '#5a3a4a', 1.2); at(g, -4, 7, 0.1, () => { shape(g, 'M0 0L9 6V24H-9V6Z', '#ffe45c'); dot(g, 0, 5, 1.8, 1.8, '#5a3a4a'); g.font = '900 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#c8263f'; g.fillText('↑↑', 0, 15); }); }),
	jackl: (g) => at(g, 3, -33, 0, () => { box(g, -14, -2, 28, 4, 1.500, '#3a4a68'); curve(g, 'M-10-2L9-14M10-2L-9-14', '#e0483f', 3.4); box(g, -10, -18, 20, 4, 1.500, '#3a4a68'); fruit(g, 0, -25, 7, '#c9c2cc', '#7a7484'); }),
	smoke: (g, t) => { for (let i = 0; i < 6; i++) { const k = (t * 20 + i * 6) % 36, x = -8 + (i % 3) * 11; dot(g, x + Math.sin(k * 0.2 + i) * 4, -32 - k, 4 + k * 0.2, 4 + k * 0.18, `rgba(110,100,120,${0.7 - k * 0.018})`); } for (const x of [-9, 3, 14]) { const h = 9 + Math.sin(t * 17 + x) * 3; shape2(g, x, -29, h); } },
	villa: (g) => at(g, 4, -32, -0.05, () => { shape(g, 'M-22 2Q-8-8 6-5T24 2Z', '#e8b878'); box(g, -10, -16, 18, 12, 1.500, '#fff6e4'); shape(g, 'M-13-15L-1-25 11-15Z', '#d8543f'); box(g, -7, -12, 5, 5, 1, '#6cc0e8'); box(g, 1, -11, 4.500, 7, 1, '#8a5a34'); }),
};
const shape2 = (g, x, y, h) => { g.beginPath(); g.moveTo(x - 5, y); g.quadraticCurveTo(x - 6, y - h * 0.6, x, y - h * 1.5); g.quadraticCurveTo(x + 6, y - h * 0.6, x + 5, y); g.closePath(); g.fillStyle = lin(g, x, y - h * 1.5, x, y, '#ff7a2e', '#ffe169'); g.fill(); };

/* ---------- parts that move with the mood ---------- */
function eyes(g, p, mood, blink) {
	const iris = p.iris || ['#8f5230', '#4a2416'], calm = (p.calm || p.tired) && !p.wide;
	for (const [x, w] of [[1.5, 1], [15.5, 0.86]]) {
		if (mood === 'dizzy') { g.beginPath(); for (let a = 0; a < 13; a += 0.4) g.lineTo(x + Math.cos(a) * a * 0.4 * w, 1 + Math.sin(a) * a * 0.42); g.strokeStyle = INK; g.lineWidth = 1.7; g.lineCap = 'round'; g.stroke(); continue; }
		if (mood === 'happy' || blink) { g.beginPath(); g.moveTo(x - 5 * w, 3); g.quadraticCurveTo(x, blink ? 6 : -5.5, x + 5 * w, 3); g.strokeStyle = INK; g.lineWidth = 2.5; g.lineCap = 'round'; g.stroke(); continue; }
		const big = mood === 'fly' || p.wide ? 1.14 : calm ? 0.94 : 1, rx = 5.7 * w * big, ry = 7.3 * big;
		if (p.tired) dot(g, x, 7.6, 5.4 * w, 2.4, 'rgba(120,70,110,.32)');
		dot(g, x, 1, rx, ry, '#fffdfa');
		g.save();
		g.beginPath(); g.ellipse(x, 1, rx, ry, 0, 0, TAU); g.clip();
		const px = x + 1.1, k = mood === 'fly' ? 0.82 : 1;
		dot(g, px, 1.8, 4.7 * w * k, 6 * k, lin(g, 0, -4, 0, 8, iris[1], iris[0]));
		dot(g, px, 1.6, 2.5 * w * k, 3.4 * k, '#23101c');
		dot(g, px + 0.4, 5, 2.6 * w, 1.6, 'rgba(255,220,170,.45)');
		dot(g, px + 1.6, -1.1, 1.75 * w, 2, '#fff'); dot(g, px - 1.7, 4, 0.9, 1, 'rgba(255,255,255,.9)');
		const lid = mood === 'cross' ? 5.4 : mood === 'fly' || p.wide ? 0 : calm ? 4.8 : mood === 'cool' ? 2.4 : 1.5;
		if (lid) { g.fillStyle = SKIN[p.skin][1]; g.fillRect(x - 8, -9, 16, lid + 1); }
		g.restore();
		const top = mood === 'fly' || (p.wide && mood !== 'cross') ? -ry + 1 : -7.6 + lid;
		g.beginPath(); g.moveTo(x - rx, top + 3); g.quadraticCurveTo(x - 0.4, top - 2, x + rx, top + 2.4);
		if (p.lash) { g.moveTo(x - rx, top + 3); g.lineTo(x - rx - 2.6, top + 0.4); }
		g.strokeStyle = INK; g.lineWidth = 2.1; g.lineCap = 'round'; g.stroke();
	}
}
function brows(g, p, mood) {
	const w = p.brow || 2.8, c = p.browC || p.hc[1];
	if (mood === 'cross') return curve(g, 'M-5-12Q1-11 6-7.500M12-7.500Q16-11 20-11', c, w);
	if (mood === 'dizzy') return curve(g, 'M-6-8.500Q-1-13 6-12M12-12.500Q17-13 21-8.500', c, w);
	if (p.raise && mood !== 'fly') return curve(g, 'M-5-9Q0-10.500 6-8.500M11.500-13Q17-19 21.500-13', c, w); // one eyebrow
	const y = mood === 'fly' || mood === 'shout' ? 3 : mood === 'happy' ? 1.5 : 0;
	curve(g, p.tired || p.calm ? `M-5-${8.5 + y}Q0-${11.5 + y} 6-${11 + y}M12-${11 + y}Q17-${11.5 + y} 20.500-${8.5 + y}` : `M-5-${10 + y}Q0-${13.5 + y} 6-${11 + y}M12-${12 + y}Q16.500-${14.5 + y} 20.500-${11 + y}`, c, w);
}
function mouth(g, p, mood) {
	const lip = p.lash && !p.beard ? '#d93b64' : '#8f3040';
	if (mood === 'fly' || mood === 'shout') { dot(g, 9, 15.6, mood === 'shout' ? 5 : 3.9, 4.6, '#7c1f35'); dot(g, 9, 18, 2.9, 1.8, '#ff8b8b'); return; }
	if (mood === 'dizzy') return curve(g, 'M3 15.500q2-2.400 4 0t4 0 4 0', lip, 2);
	if (mood === 'cross') return curve(g, 'M5 16.500Q9 13.500 14 15.500', lip, 2.2);
	if (mood === 'happy' || p.grin) { shape(g, 'M1 12Q9 14 17 11.500 16.500 20 9 20.500 2 20 1 12Z', '#7c1f35'); shape(g, 'M1.700 12.500Q9 14.500 16.400 12L15.800 15.200Q9 17 2.600 15.500Z', '#fff'); if (mood === 'happy') dot(g, 9.5, 18.7, 3.2, 1.5, '#ff8b8b'); return; }
	if (p.calm || p.tired) return curve(g, 'M4.500 15.500Q9 16.500 14 14.800', lip, 2.2);
	shape(g, 'M3 13.600Q10 15 16.500 11 16 17.600 10.500 17.900 5.500 18 3 13.600Z', '#7c1f35');
	shape(g, 'M3.800 14Q10 15.200 16.200 11.600L15.700 14Q10 16.800 5 15.700Z', '#fff');
	if (lip === '#d93b64') curve(g, 'M3 13.600Q10 15 16.500 11 16 17.600 10.500 17.900 5.500 18 3 13.600Z', lip, 1.4);
}
const cheeksOf = (g) => { for (const [x, r] of [[-9, 5.5], [21, 4]]) dot(g, x, 9, r, r * 0.72, rad(g, x, 9, r, 'rgba(255,190,190,.8)', 'rgba(255,190,190,0)')); };
export function head(g, p, o = {}) { g.save(); paint(g, p, o); g.restore(); }
function paint(g, p, { mood = 'cool', t = 0, wet = 0 }) {
	if (p.shout && mood === 'cool') mood = 'shout';
	if (p.z) g.scale(...p.z);
	const wind = Math.sin(t * 11), w2 = Math.sin(t * 9 + 1), hc = lin(g, -14, -34, 10, 16, ...p.hc), [back, front] = HAIR[p.hair];
	if (p.scarf) {
		const [a, b] = p.scarf;
		g.beginPath(); g.moveTo(-6, 21); g.quadraticCurveTo(-24, 17 + wind * 3, -41, 21 + w2 * 6); g.lineTo(-37, 30 + w2 * 6); g.quadraticCurveTo(-22, 28 + wind * 2, -5, 29); g.closePath(); g.fillStyle = lin(g, -41, 0, 0, 0, b, a); g.fill();
		g.beginPath(); g.moveTo(-8, 23); g.quadraticCurveTo(-22, 26 - wind * 3, -32, 33 - w2 * 4); g.lineTo(-26, 39 - w2 * 4); g.quadraticCurveTo(-16, 33, -3, 30); g.closePath(); g.fillStyle = b; g.fill();
	}
	if (back) shape(g, back, hc);
	if (p.scarf) shape(g, 'M-12 18Q4 26 17 18 21 23 16 27 3 33-10 27-15 23-12 18Z', lin(g, 0, 18, 0, 31, ...p.scarf));
	const [s0, s1] = SKIN[p.skin];
	if (p.hair !== 'helmet' && p.hair !== 'long' && p.hair !== 'bob' && p.hair !== 'wave' && p.hair !== 'locks') { dot(g, -14, 4, 4.6, 6, s1); dot(g, -13.6, 4, 2.6, 3.8, s0); }
	shape(g, FACE[p.face], rad(g, 6, -5, 31, s0, s0, s1));
	if (p.face === 'full') curve(g, 'M-3 25Q7 27.500 16 22', 'rgba(160,80,70,.3)', 1.8);
	if (p.bone) { shape(g, 'M-14 6Q-6 9-1 15-9 15-14 6Z', 'rgba(170,90,80,.2)'); shape(g, 'M23 5Q20 9 18 14 22 11 23 5Z', 'rgba(170,90,80,.2)'); }
	if (p.beard) BEARD[p.beard](g, p.bc || p.hc, FACE[p.face]);
	for (const [x, r] of [[-6, 5.5], [20.5, 3.6]]) if (p.beard !== 'full') dot(g, x, 9, r, r * 0.72, rad(g, x, 9, r, 'rgba(255,96,92,.5)', 'rgba(255,96,92,0)'));
	mouth(g, p, mood);
	dot(g, 11, 7.6, 2.7, 2.1, s1); dot(g, 10.7, 7, 1.7, 1.3, s0); dot(g, 10.4, 6.4, 0.8, 0.6, 'rgba(255,255,255,.7)');
	brows(g, p, mood);
	const wears = p.glasses === 'aviator';
	if (!wears || mood === 'fly' || mood === 'dizzy') eyes(g, p, mood, mood === 'cool' && (t + p.name.length) % 3.7 < 0.12);
	g.save();
	if (wears) GLASSES.aviator(g, mood); else if (p.glasses) GLASSES[p.glasses](g, undefined, p.tint);
	g.restore();
	if (p.plaster) { g.save(); g.translate(-7, 12); g.rotate(-0.55); g.fillStyle = '#ffd9a8'; g.beginPath(); g.roundRect(-5.4, -2, 10.8, 4, 2); g.fill(); g.fillStyle = '#f0b57e'; g.fillRect(-1.7, -2, 3.4, 4); g.restore(); }
	if (p.hat && p.hat !== 'helmet') { if (front) shape(g, front, hc); HAT[p.hat](g, p, t); } else {
		if (p.hat) HAT.helmet(g, p, t);
		if (front) shape(g, front, hc);
		if (p.hair === 'bald') { dot(g, -2, -17, 7, 3.4, 'rgba(255,255,255,.35)', -0.5); } else if (p.hair !== 'wisps' && p.hair !== 'helmet') curve(g, 'M-12-20Q-6-28 6-29', 'rgba(255,255,255,.3)', 2.6);
	}
	if (p.top) TOP[p.top](g, t);
	if (wet) for (let i = 0; i < 4; i++) dot(g, -12 + i * 10, -16 + ((t * 44 + i * 13) % 38), 2, 3.2, 'rgba(150,225,245,.9)');
}
