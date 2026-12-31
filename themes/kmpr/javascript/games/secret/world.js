/**
 * The five places «بیبو» walks through, painted once on tiles (canvas, no images); view.js scrolls them at different speeds:
 * dusk street → bazaar roofs → rainy park → night bridge → the shore at dawn.
 */
const TW = 480; // width of a tile that repeats
const GW = 160; // width of a ground tile
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

function tile(w, h, seed, paint) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const x = c.getContext('2d'), r = rng(seed);
	/** a box that wraps around the edge of the tile */
	const box = (a, y, bw, bh, col) => {
		x.fillStyle = col;
		a = ((Math.round(a) % w) + w) % w;
		y = Math.round(y);
		x.fillRect(a, y, Math.round(bw), Math.round(bh));
		if (a + bw > w) x.fillRect(a - w, y, Math.round(bw), Math.round(bh));
	};
	/** half disc standing on y, in steps of 2 */
	const dome = (cx, y, rad, col, squash = 1) => { for (let j = 0; j < rad * squash; j += 2) { const u = j / (rad * squash), half = Math.round(Math.sqrt(1 - u * u) * rad); box(cx - half, y - j - 2, half * 2, 2, col); } };
	const blob = (cx, cy, rad, col) => { for (let j = -rad; j < rad; j += 2) { const half = Math.round(Math.sqrt(rad * rad - j * j) / 2) * 2; box(cx - half, cy + j, half * 2, 2, col); } };
	paint({ box, dome, blob, r, w, h, ri: (a, b) => Math.floor(a + r() * (b - a + 1)) });
	return c;
}
/** Bands of colour from top to horizon, dithered where two meet. */
function bands(p, cols, h) {
	const b = h / cols.length;
	cols.forEach((c, i) => p.box(0, i * b, p.w, b + 1, c));
	cols.forEach((c, i) => {
		if (i) for (let j = 0; j < 4; j++) for (let a = 0; a < p.w; a += j < 1 || j > 2 ? 8 : 4) p.box(a + (j % 2) * 2, i * b - 4 + j * 2, 2, 2, j < 2 ? c : cols[i - 1]);
	});
}
const stars = (p, n, h, col) => { for (let i = 0; i < n; i++) p.box(p.ri(0, p.w / 2) * 2, p.ri(0, h / 2) * 2, i % 9 ? 1 : 2, i % 9 ? 1 : 2, col[i % col.length]); };

const PLACES = [
	{ // dusk street
		sky(p, g) {
			bands(p, ['#0b1230', '#151b46', '#2b2256', '#55295c', '#94395a', '#d9673f'], g);
			stars(p, 60, g * 0.45, ['#6f7fbd', '#ffd98a']);
			const cx = p.w * 0.62, y = g - 74;
			p.blob(cx, y, 24, '#ffb648');
			for (let j = 0; j < 4; j++) p.box(cx - 26, y + 2 + j * 6, 52, 1 + j, '#94395a');
		},
		far(p, g) { let y = 40; for (let a = 0; a < p.w; a += 4) { y += p.ri(-3, 3) + (a > p.w * 0.8 ? (40 - y) * 0.1 : 0); y = Math.max(22, Math.min(66, y)); p.box(a, g - y, 4, y, '#2c1f4d'); if (y > 56) p.box(a, g - y, 4, 4, '#6a4a7a'); } },
		mid(p, g, k) {
			for (let a = 0; a < p.w; ) {
				const w = p.ri(14, 26) * 2, h = p.ri(22, 48) * 2 * k, c = ['#191840', '#1f1b49', '#151538'][p.ri(0, 2)];
				if (a + w > p.w - 8) { p.box(a, g - 50, p.w - a, 50, '#151538'); break; }
				p.box(a, g - h, w, h, c);
				p.box(a, g - h, w, 2, '#37306b');
				if (p.r() > 0.5) { p.box(a + w / 2, g - h - 10, 2, 10, c); p.box(a + w / 2 - 6, g - h - 12, 8, 6, c); p.box(a + w / 2 - 8, g - h - 14, 4, 6, c); p.box(a + w / 2 - 2, g - h - 4, 6, 4, c); } /* a dish */ else p.box(a + 6, g - h - 8, 12, 8, c);
				for (let j = g - h + 8; j < g - 12; j += 10) for (let i = a + 6; i < a + w - 6; i += 8) p.box(i, j, 4, 5, p.r() < 0.6 ? '#0f1030' : p.r() > 0.3 ? '#b87a1e' : '#1d9c8d');
				a += w + p.ri(0, 3) * 2;
			}
		},
		near(p, g) {
			const cols = [['#b3202f', '#d9d3e6'], ['#1d9c8d', '#d9d3e6'], ['#c98418', '#6b3f1e']];
			for (let i = 0, a = 8; i < 4; i++, a += 120) {
				p.box(a, g - 58, 84, 58, '#0d0f2b');
				p.box(a, g - 60, 84, 3, '#2a2c5e');
				for (let j = 0; j < 4; j++) p.box(a + 6 + j * 20, g - 56, 12, 6, ['#1d9c8d', '#b3202f', '#c98418'][(i + j) % 3]); // sign
				const c = cols[i % 3];
				for (let j = 0; j < 14; j++) p.box(a + j * 6, g - 46, 6, 8 + (j % 2) * 2, c[j % 2]);
				p.box(a + 8, g - 34, 36, 24, '#8a5a1a');
				p.box(a + 8, g - 34, 36, 4, '#c98418');
				for (let j = 0; j < 4; j++) p.box(a + 12 + j * 8, g - 20, 5, 8, ['#5a3a12', '#7a1a28', '#4a2c18'][j % 3]);
				p.box(a + 54, g - 36, 18, 36, '#22245a');
				p.box(a + 57, g - 32, 12, 14, '#454a8a');
				p.box(a + 66, g - 14, 2, 4, '#ffd98a');
				// street lamp
				p.box(a + 100, g - 76, 2, 76, '#05070f');
				p.box(a + 94, g - 78, 14, 3, '#05070f');
				p.box(a + 95, g - 75, 6, 4, '#ffd98a');
				p.box(a + 98, g - 4, 6, 4, '#05070f');
			}
		},
		ground(p, h) {
			p.box(0, 0, p.w, h, '#151734');
			p.box(0, 0, p.w, 12, '#39406e');
			p.box(0, 0, p.w, 2, '#8a92c8');
			for (let a = 0; a < p.w; a += 20) p.box(a, 2, 1, 8, '#272c54');
			p.box(0, 10, p.w, 2, '#20244a');
			for (let i = 0; i < 24; i++) p.box(p.ri(0, 80) * 2, p.ri(9, h / 2) * 2, p.ri(1, 4) * 2, 2, ['#1c1f44', '#0f1129', '#211f4a'][i % 3]);
			p.box(0, 44, p.w, 8, '#242850'); p.box(0, 44, p.w, 2, '#343a6c'); p.box(60, 42, 8, 12, '#2c3160'); // pipe
			p.box(24, 70, 14, 3, '#4d5580'); for (const [a, y] of [[22, 68], [22, 72], [36, 68], [36, 72]]) p.box(a, y, 4, 3, '#4d5580'); // bone
			p.box(110, 84, 10, 10, '#3f2f2a'); p.box(112, 86, 6, 6, '#6d4f2a'); // a token someone lost
		},
	},
	{ // bazaar roofs
		sky(p, g) {
			bands(p, ['#070c24', '#0b1434', '#122048', '#1d2f60', '#2f4478'], g);
			stars(p, 90, g * 0.7, ['#aab6de', '#6f7fbd', '#ffd98a']);
			const cx = p.w * 0.68, y = g * 0.4;
			p.blob(cx, y, 24, '#ffd98a');
			p.blob(cx + 6, y - 4, 5, '#f0bd5c');
			p.blob(cx - 9, y + 8, 4, '#f0bd5c');
		},
		far(p, g, k) {
			for (let i = 0; i < 9; i++) {
				const a = i * 53 + p.ri(0, 12), h = p.ri(20, 34) * 2 * k;
				p.box(a, g - h, 12, h, '#15224f'); // wind catcher
				p.box(a - 2, g - h, 16, 3, '#243774');
				for (let j = 0; j < 3; j++) p.box(a + 1 + j * 4, g - h + 5, 2, 12, '#0b1434');
				p.box(a + 14, g - 26, 40, 26, '#122048');
				p.dome(a + 34, g - 26, 14, '#122048', 0.8);
			}
		},
		mid(p, g) {
			for (let i = 0; i < 6; i++) {
				const a = i * 80 + 40, r = p.ri(12, 16) * 2;
				p.box(a - 40, g - 22, 80, 22, '#3b2347');
				p.dome(a, g - 22, r, '#4a2b52', 0.8);
				for (let j = 0; j < r * 0.7; j += 6) { const half = Math.sqrt(1 - (j / (r * 0.8)) ** 2) * r; p.box(a - half + 4, g - 24 - j, half, 1, '#6d3f63'); }
				p.box(a - 3, g - 24 - r * 0.8, 6, 5, '#f5a524');
				p.box(a - 1, g - 30 - r * 0.8, 2, 6, '#6d3f63');
				p.box(a - 40, g - 24, 80, 2, '#6d3f63');
			}
		},
		near(p, g) {
			for (let a = 0; a < p.w; a += 160) {
				p.box(a, g - 66, 3, 66, '#0a0f28'); p.box(a + 80, g - 66, 3, 66, '#0a0f28');
				for (let s = 0; s < 2; s++) for (let i = 0; i <= 80; i += 2) {
					const y = g - 64 + Math.round(Math.sin((i / 80) * Math.PI) * 12);
					p.box(a + s * 80 + i, y, 2, 1, '#0a0f28');
					if (!s && i % 16 === 8) { p.box(a + i - 2, y + 1, 5, 5, ['#f5a524', '#ff4d5a', '#38e0c8'][((i / 16) | 0) % 3]); p.box(a + i - 1, y + 2, 2, 2, '#ffffff'); }
				}
				// a carpet and a shirt on the line
				p.box(a + 96, g - 57, 26, 30, '#8a1b30'); p.box(a + 99, g - 54, 20, 24, '#2a3560'); p.box(a + 104, g - 48, 10, 12, '#c98418'); p.box(a + 107, g - 45, 4, 6, '#8a1b30');
				for (let j = 0; j < 7; j++) p.box(a + 97 + j * 4, g - 27, 1, 3, '#ffd98a');
				p.box(a + 132, g - 55, 14, 16, '#8390bd'); p.box(a + 128, g - 55, 22, 6, '#8390bd');
				// parapet with holes
				p.box(a, g - 14, 160, 14, '#20193d'); p.box(a, g - 16, 160, 2, '#4a3568');
				for (let j = 4; j < 160; j += 16) { p.box(a + j, g - 10, 6, 6, '#0f0d24'); p.box(a + j + 2, g - 12, 2, 10, '#0f0d24'); }
			}
		},
		ground(p, h) {
			p.box(0, 0, p.w, h, '#46263f');
			for (let y = 12, i = 0; y < h; y += 8, i++) for (let a = (i % 2) * 10 - 10; a < p.w; a += 20) p.box(a + 1, y + 1, 18, 6, (a * 7 + i * 13) % 5 ? '#5a3049' : '#6d3a50');
			p.box(0, 0, p.w, 10, '#8c4a4a'); p.box(0, 0, p.w, 2, '#d98a5f'); p.box(0, 10, p.w, 2, '#30182d');
			for (let a = 6; a < p.w; a += 22) p.box(a, 4, 8, 2, '#a35a50');
			for (let a = 20; a < p.w; a += 80) { p.dome(a + 18, 46, 18, '#1d1028', 0.8); p.box(a, 44, 36, 60, '#1d1028'); p.dome(a + 18, 64, 14, '#c98418', 0.8); p.box(a + 4, 62, 28, 42, '#c98418'); p.box(a + 17, 50, 2, 54, '#1d1028'); p.box(a + 4, 78, 28, 2, '#1d1028'); }
		},
	},
	{ // rainy park
		sky(p, g) {
			bands(p, ['#07161f', '#0a222c', '#0f323c', '#17474e', '#256266'], g);
			for (let i = 0; i < 10; i++) { const a = p.ri(0, p.w), y = p.ri(4, g / 3), w = p.ri(20, 50) * 2; p.box(a, y, w, 6, '#0f323c'); p.box(a + 10, y - 4, w * 0.6, 4, '#0f323c'); p.box(a + 6, y + 6, w * 0.7, 2, '#17474e'); }
		},
		far(p, g, k) { for (let i = 0; i < 16; i++) { const a = i * 30 + p.ri(0, 8), h = p.ri(20, 40) * k; for (let j = 0; j < h; j += 4) p.box(a - (h - j) / 4, g - 12 - j, (h - j) / 2 + 2, 4, '#14424a'); } p.box(0, g - 14, p.w, 14, '#14424a'); },
		mid(p, g, k) {
			for (let i = 0; i < 7; i++) {
				const a = i * 68 + p.ri(0, 16), h = p.ri(44, 70) * k;
				p.box(a - 3, g - h, 6, h, '#0a262c');
				p.blob(a, g - h - 4, 24, '#0e3a40'); p.blob(a - 16, g - h + 10, 16, '#0e3a40'); p.blob(a + 16, g - h + 8, 18, '#0e3a40');
				p.blob(a - 6, g - h - 10, 10, '#165057');
			}
			p.box(0, g - 20, p.w, 3, '#1d5a5e'); // mist
		},
		near(p, g) {
			for (let a = 0; a < p.w; a += 160) {
				p.box(a + 20, g - 80, 2, 80, '#04100f'); p.box(a + 14, g - 84, 14, 4, '#04100f'); p.box(a + 16, g - 80, 10, 8, '#c9fff4'); p.box(a + 17, g - 92, 8, 8, '#04100f');
				p.box(a + 48, g - 18, 44, 3, '#4a2c18'); p.box(a + 48, g - 26, 44, 3, '#4a2c18'); p.box(a + 48, g - 32, 44, 3, '#6b4326'); p.box(a + 52, g - 32, 3, 32, '#04100f'); p.box(a + 85, g - 32, 3, 32, '#04100f');
				for (let i = 0; i < 5; i++) p.dome(a + 108 + i * 10, g, 8 + (i % 3) * 3, i % 2 ? '#0b2f2c' : '#0f3f39');
				for (let i = 0; i < 4; i++) p.box(a + 108 + i * 11, g - 8 - (i % 2) * 4, 2, 2, ['#ff4d5a', '#f5a524'][i % 2]);
			}
		},
		ground(p, h) {
			p.box(0, 0, p.w, h, '#10222b');
			p.box(0, 0, p.w, 8, '#1d7a66'); p.box(0, 0, p.w, 2, '#4fd6b0');
			for (let a = 0; a < p.w; a += 6) p.box(a, 8, 3, 2 + ((a * 7) % 5), '#1d7a66');
			for (let i = 0; i < 50; i++) p.box(p.ri(0, 80) * 2, p.ri(9, h / 2) * 2, p.ri(1, 3) * 2, 2, ['#1a3540', '#0b1a22', '#24454a'][i % 3]);
			for (const [a, l] of [[30, 30], [34, 44], [112, 36], [106, 22]]) for (let j = 0; j < l; j += 2) p.box(a + Math.round(Math.sin(j / 7) * 5), 10 + j, 3, 2, '#5a4030'); // roots
			for (let j = 0; j < 14; j += 2) p.box(68 + j, 66 + (j % 4), 2, 3, '#ff9aa2'); // worm
		},
	},
	{ // night bridge
		sky(p, g) {
			bands(p, ['#030617', '#060b22', '#0a1230', '#101b42', '#1a2a5a'], g);
			stars(p, 170, g * 0.85, ['#aab6de', '#6f7fbd', '#ffffff', '#ffd98a']);
			p.blob(p.w * 0.66, g * 0.3, 20, '#e8edf5'); p.blob(p.w * 0.66 + 9, g * 0.3 - 5, 17, '#060b22');
		},
		far(p, g, k) {
			for (let a = 0; a < p.w; a += 12) { const h = p.ri(6, 22) * 2 * k; p.box(a, g - h, 12, h, '#0c1536'); for (let j = 0; j < h / 7; j++) p.box(a + p.ri(1, 9), g - p.ri(3, h), 2, 2, ['#f5a524', '#ffd98a', '#38e0c8', '#a8650f'][j % 4]); }
			p.box(300, g - 100 * k, 4, 100 * k, '#0c1536'); p.box(294, g - 84 * k, 16, 10, '#16234f'); p.box(301, g - 110 * k, 2, 14, '#ff4d5a');
		},
		mid(p, g, k) {
			for (const c of [120, 360]) {
				const H = 120 * Math.min(1.25, k);
				p.box(c - 5, g - H, 10, H, '#24305f'); p.box(c - 5, g - H, 3, H, '#3b4a86'); p.box(c - 8, g - H, 16, 4, '#3b4a86'); p.box(c - 1, g - H - 6, 2, 4, '#ff4d5a');
				for (let i = 8; i <= 118; i += 2) { const y = H * (1 - i / 120); p.box(c + i, g - y, 2, 1, '#3b4a86'); p.box(c - i, g - y, 2, 1, '#3b4a86'); if (i % 14 === 0) { p.box(c + i, g - y, 1, y, '#1a2550'); p.box(c - i, g - y, 1, y, '#1a2550'); } }
			}
		},
		near(p, g) {
			p.box(0, g - 20, p.w, 2, '#5a68a6'); p.box(0, g - 4, p.w, 2, '#38437c');
			for (let a = 0; a < p.w; a += 10) p.box(a, g - 18, 2, 18, '#2a3568');
			for (let a = 40; a < p.w; a += 120) { p.box(a, g - 62, 3, 62, '#0a0f28'); p.box(a - 6, g - 66, 15, 4, '#0a0f28'); p.box(a - 4, g - 62, 11, 7, '#f5a524'); p.box(a - 2, g - 62, 7, 4, '#ffd98a'); }
		},
		ground(p, h) {
			p.box(0, 0, p.w, h, '#081030');
			for (let y = 34; y < h; y += 4) for (let i = 0; i < 5; i++) p.box(p.ri(0, 80) * 2, y, p.ri(3, 14) * 2, 1, ['#16255c', '#1d3175', '#0e1a47'][i % 3]);
			for (let j = 0; j < 9; j++) p.box(52 + p.ri(-6, 6), 40 + j * 9, p.ri(8, 18), 2, j % 2 ? '#a8650f' : '#f5a524'); // lamp on the water
			for (let j = 0; j < 7; j++) p.box(122 + p.ri(-4, 4), 46 + j * 10, p.ri(4, 10), 1, '#38e0c8');
			p.box(0, 0, p.w, 14, '#4a3a5e'); p.box(0, 0, p.w, 2, '#a48ac0');
			for (let a = 0; a < p.w; a += 16) { p.box(a, 2, 1, 10, '#2a2040'); p.box(a + 4, 5, 2, 2, '#2a2040'); }
			p.box(0, 14, p.w, 5, '#1c2754'); p.box(0, 14, p.w, 1, '#3b4a86');
			for (let a = 0; a < p.w; a += 20) for (let j = 0; j < 12; j += 2) { p.box(a + j * 0.8, 19 + j, 3, 2, '#1c2754'); p.box(a + 20 - j * 0.8, 19 + j, 3, 2, '#1c2754'); }
			p.box(0, 31, p.w, 2, '#1c2754');
		},
	},
	{ // shore at dawn
		sky(p, g) {
			bands(p, ['#18204c', '#352f66', '#6a4678', '#a85a76', '#e3846a', '#ffc27d'], g);
			stars(p, 34, g * 0.3, ['#aab6de', '#ffd98a']);
			const cx = p.w * 0.64, y = g - 40;
			p.dome(cx, y, 34, '#ffe2a0');
			p.dome(cx, y, 26, '#fff3cf');
			for (let i = 0; i < 6; i++) { const a = p.ri(0, p.w), q = p.ri(g * 0.2, g * 0.55), w = p.ri(16, 40) * 2; p.box(a, q, w, 4, i % 2 ? '#c9708a' : '#7d5488'); p.box(a + 8, q - 2, w * 0.5, 2, '#e79a94'); }
		},
		far(p, g) {
			p.box(0, g - 40, p.w, 40, '#4a5a92');
			p.box(0, g - 40, p.w, 1, '#ffd9a0');
			for (let i = 0; i < 70; i++) p.box(p.ri(0, 240) * 2, g - p.ri(3, 37), p.ri(3, 12) * 2, 1, ['#6f7fbd', '#ffb98a', '#38477c'][i % 3]);
			for (let j = 0; j < 14; j += 2) p.box(60 + j * 2, g - 42 - j / 2, 80 - j * 4, 3, '#3a3f74'); // an island
		},
		mid(p, g) {
			for (const [a, s] of [[90, 1], [250, 0.8], [400, 1.1]]) { // boats
				const y = g - 22;
				p.box(a, y, 34 * s, 3, '#5b2f3a'); p.box(a + 3, y + 3, 28 * s, 3, '#43222c'); p.box(a + 15 * s, y - 30 * s, 2, 30 * s, '#43222c');
				for (let j = 0; j < 26 * s; j += 2) p.box(a + 15 * s + 2, y - 4 - j, (26 * s - j) * 0.7, 2, j % 8 < 4 ? '#f7e3cf' : '#eac6b4');
			}
			p.box(0, g - 10, p.w, 3, '#8fa6d6'); p.box(0, g - 7, p.w, 7, '#c99a6b');
			for (let i = 0; i < 30; i++) p.box(p.ri(0, 240) * 2, g - 11, p.ri(3, 9) * 2, 1, '#ffffff');
		},
		near(p, g) {
			for (let a = 0; a < p.w; a += 160) {
				// a beach umbrella, reeds, a lamp
				p.box(a + 30, g - 46, 3, 46, '#4a2c2a'); for (let j = 0; j < 20; j += 2) p.box(a + 30 - j, g - 60 + j * 0.8, 3 + j * 2, 2, j % 4 ? '#8a1b30' : '#e8d7cf');
				for (let i = 0; i < 9; i++) { const h = p.ri(8, 20); p.box(a + 74 + i * 4, g - h, 1, h, '#5a5a3c'); p.box(a + 73 + i * 4, g - h, 2, 4, '#7a6a3c'); }
				p.box(a + 128, g - 70, 3, 70, '#4a2c2a'); p.box(a + 122, g - 72, 15, 3, '#4a2c2a'); p.box(a + 124, g - 69, 6, 6, '#ffe2a0');
			}
		},
		ground(p, h) {
			p.box(0, 0, p.w, h, '#a8744a');
			p.box(0, 0, p.w, 14, '#d3a064'); p.box(0, 0, p.w, 2, '#ffe0a3');
			for (let a = 0; a < p.w; a += 8) p.box(a, 13 + ((a * 5) % 3), 8, 2, '#c08d55');
			for (let i = 0; i < 60; i++) p.box(p.ri(0, 80) * 2, p.ri(2, h / 2) * 2, p.ri(1, 3) * 2, 1, ['#c08d55', '#8f5f3c', '#bd8a5a'][i % 3]);
			for (const [a, y] of [[24, 36], [96, 58], [130, 30]]) { p.box(a, y, 8, 2, '#f7e3cf'); p.box(a + 1, y - 2, 6, 2, '#f7e3cf'); p.box(a + 3, y - 4, 2, 2, '#f7e3cf'); } // shells
			p.box(56, 70, 16, 11, '#6b3f1e'); p.box(56, 70, 16, 3, '#a86b35'); p.box(63, 74, 3, 3, '#f5a524'); // a chest
		},
	},
];
/** What lies over a place while somebody plays, so that the road and what is on it stand out: its colour and how much of it. */
export const HAZE = [['#12163a', 0.62], ['#0b1434', 0.5], ['#0a222c', 0.4], ['#060b22', 0.45], ['#3a3462', 0.4]];
/** Colours of a hole in each place: inside, and its edge. */
export const HOLE = [['#05070f', '#20244a'], ['#120a1c', '#30182d'], ['#050d12', '#0b1a22'], ['#01030c', '#6a5a8c'], ['#3b2218', '#8f5f3c']];

export const STRIPS = ['far', 'mid', 'near', 'ground'];
/** One layer of a place, repeated until it covers `cover` pixels and one tile more. */
export function paint(i, what, W, H, G, cover) {
	const P = PLACES[i], k = Math.max(0.9, Math.min(1.35, G / 150));
	if (what === 'sky') return tile(Math.max(W, 200), G, 7 + i, (p) => P.sky(p, G));
	const one = what === 'ground' ? tile(GW, H - G, 3 + i, (p) => P.ground(p, H - G)) : tile(TW, G, { far: 21 + i, mid: 5 + i * 3, near: 11 + i }[what], (p) => P[what](p, G, k));
	const c = document.createElement('canvas'), n = Math.ceil(cover / one.width) + 1;
	c.width = one.width * n;
	c.height = one.height;
	const x = c.getContext('2d');
	for (let a = 0; a < n; a++) x.drawImage(one, a * one.width, 0);
	c.tile = one.width;
	return c;
}
