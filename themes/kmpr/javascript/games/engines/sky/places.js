/**
 * «گشنه‌سواران» — six evenings, painted like the backgrounds of an animated film: a burning sky, towers of cloud with a lit side, hard far
 * shapes. `back` is painted once per level into a canvas that is never touched again; `front` is the ground the two riders stand on
 * (what flies comes up from behind it). base = the line of the ground, W × 540 = the world.
 */
import { INK, dot, line, path } from './art.js';
import { rng } from './rules.js';

const H = 540, TAU = Math.PI * 2;
/** sky from top to horizon, sun [x, y, r, core, glow], cloud [lit, body, shade], far, mid, ground [top, main, dark] */
export const PLACES = {
	lake: { sky: ['#1f2a63', '#6a3f86', '#e0607a', '#ff9d5c', '#ffd98a'], sun: [0.66, 0.6, 46, '#fff3c4', '255,190,110'], cloud: ['#ffd9b0', '#e88a86', '#8a4f8c'], far: '#7c4a86', mid: '#4b3270', ground: ['#5c7a4a', '#37553f', '#1f3436'], stars: 0.3 },
	fair: { sky: ['#2a1f5e', '#7a3a92', '#ec5c94', '#ff9a86', '#ffd7a0'], sun: [0.3, 0.55, 40, '#fff0d0', '255,160,140'], cloud: ['#ffd6d9', '#f08cae', '#9a4f9c'], far: '#84438f', mid: '#54307a', ground: ['#8a6a4a', '#5d4142', '#33263a'], stars: 0.4 },
	town: { sky: ['#152352', '#2f4f8c', '#8a6fa8', '#ff9a72', '#ffd58a'], sun: [0.74, 0.62, 38, '#fff0bd', '255,180,110'], cloud: ['#ffd8b4', '#d98a92', '#5f5590'], far: '#5a5590', mid: '#33356a', ground: ['#8b7a7a', '#574c5e', '#2d2a42'], stars: 0.4 },
	wind: { sky: ['#1f4a8a', '#4f8fc0', '#f0b48a', '#ffce7a', '#fff0b4'], sun: [0.24, 0.6, 50, '#fffbe0', '255,226,140'], cloud: ['#fff6df', '#f3c6a0', '#a07fa0'], far: '#8a7aa6', mid: '#7a5f7a', ground: ['#e0b04a', '#a8743a', '#5c3f3a'], stars: 0 },
	ruin: { sky: ['#2a1238', '#7a1f45', '#d8433f', '#ff8a3c', '#ffc45c'], sun: [0.5, 0.52, 70, '#ffe9a8', '255,110,60'], cloud: ['#ffb27a', '#c94a4a', '#5a1f45'], far: '#7a2a4a', mid: '#4a1c3c', ground: ['#8f5a3c', '#5a3236', '#2d1a2c'], stars: 0.15 },
	desert: { sky: ['#070b26', '#141d52', '#3a2f86', '#8a4a96', '#f08a7a'], sun: [0.74, 0.24, 34, '#fffdf0', '180,200,255'], cloud: ['#a99ad8', '#5a4f9c', '#2c2a66'], far: '#4a3a7c', mid: '#2c2658', ground: ['#a86a5a', '#6b3f56', '#2f2140'], stars: 1 },
};

/** A tower of cloud: puffs over a flat foot; the lit side looks to the sun (dir = 1 | -1). */
const cloud = (g, R, x, y, w, C, dir) => {
	const p = [new Path2D(), new Path2D(), new Path2D()], n = 9 + Math.floor(w / 26);
	const top = 0.32 + R() * 0.3, peak = 0.3 + R() * 0.4;
	for (let i = 0; i < n; i++) {
		const u = i / (n - 1), hill = Math.max(0.16, 1 - Math.abs(u - peak) / (u < peak ? peak + 0.1 : 1.1 - peak)), r = w * (0.07 + 0.11 * hill) * (0.8 + R() * 0.5);
		for (let h = 0; h <= hill * w * top; h += r * 0.85) {
			const cx = x + (u - 0.5) * w * (1 - (h / (w * top)) * 0.35) + (R() - 0.5) * r * 0.7, cy = y - r * 0.55 - h;
			[[0, 0, 1], [dir * r * 0.26, -r * 0.24, 0.8], [dir * r * 0.5, -r * 0.46, 0.44]].forEach(([dx, dy, k], j) => { p[j].moveTo(cx + dx + r * k, cy + dy); p[j].arc(cx + dx, cy + dy, r * k, 0, TAU); });
		}
	}
	g.save(); g.beginPath(); g.rect(x - w, 0, w * 2, y); g.clip();
	[C[2], C[1], C[0]].forEach((c, j) => { g.fillStyle = c; g.fill(p[j]); });
	g.restore();
	for (let i = 0; i < 3; i++) { const l = w * (0.3 + R() * 0.5), sx = x - w * 0.6 + R() * w * 0.7, sy = y + 2 + i * 5; path(g, i ? C[1] : C[2], `M${sx} ${sy}Q${sx + l / 2} ${sy - 4} ${sx + l} ${sy}Q${sx + l / 2} ${sy + 3} ${sx} ${sy}Z`); }
};
const ridge = (g, color, W, y, step, high, R, flat) => {
	let d = `M-10 ${H}V${y}`, x = -10;
	while (x < W + 40) { const w = step * (0.6 + R() * 0.8), h = high * (0.4 + R() * 0.6); d += flat ? `L${x + w * 0.2} ${y - h}L${x + w * 0.5} ${y - h + 3}L${x + w * 0.66} ${y - h * 0.4}L${x + w} ${y}` : `L${x + w * 0.42} ${y - h}L${x + w * 0.55} ${y - h * 0.72}L${x + w} ${y - high * 0.12}`; x += w; }
	path(g, color, `${d}V${H}Z`);
	return d;
};
const tree = (g, c, x, y, h) => { let d = `M${x} ${y - h}`; for (let i = 1; i <= 4; i++) d += `L${x + h * 0.075 * i} ${y - h + (h * i) / 4.4}L${x + h * 0.03 * i} ${y - h + (h * i) / 4.4 - 2}`; for (let i = 4; i >= 1; i--) d += `L${x - h * 0.03 * i} ${y - h + (h * i) / 4.4 - 2}L${x - h * 0.075 * i} ${y - h + (h * i) / 4.4}`; path(g, c, `${d}Z`); path(g, c, `M${x - 2} ${y - 8}h4v10h-4Z`); };
const mesa = (g, c, lit, x, y, w, h) => { path(g, c, `M${x - w * 0.72} ${y}L${x - w * 0.52} ${y - h * 0.5}L${x - w * 0.42} ${y - h}L${x - w * 0.1} ${y - h - 3}L${x + w * 0.4} ${y - h + 2}L${x + w * 0.5} ${y - h * 0.5}L${x + w * 0.74} ${y}Z`); path(g, lit, `M${x + w * 0.16} ${y - h - 1}L${x + w * 0.4} ${y - h + 2}L${x + w * 0.5} ${y - h * 0.5}L${x + w * 0.74} ${y}H${x + w * 0.4}L${x + w * 0.27} ${y - h * 0.52}Z`); };
const cactus = (g, c, lit, x, y, h) => { line(g, c, h * 0.16, `M${x} ${y}V${y - h}M${x} ${y - h * 0.4}H${x - h * 0.26}V${y - h * 0.72}M${x} ${y - h * 0.3}H${x + h * 0.25}V${y - h * 0.62}`); line(g, lit, h * 0.035, `M${x + h * 0.05} ${y - 2}V${y - h}M${x + h * 0.3} ${y - h * 0.32}V${y - h * 0.62}`); };

/** What stands between the sky and the ground of every place. y = horizon */
const FAR = {
	lake(g, P, W, y, R) {
		ridge(g, P.far, W, y, 150, 120, R); ridge(g, P.mid, W, y + 6, 90, 44, R);
		const q = g.createLinearGradient(0, y, 0, H); q.addColorStop(0, '#ffb877'); q.addColorStop(0.4, '#b85c86'); q.addColorStop(1, '#3a3474'); g.fillStyle = q; g.fillRect(0, y, W, H - y);
		g.fillStyle = '#fff0c0'; for (let i = 0; i < 13; i++) { const w = 60 - i * 3 + R() * 26; g.globalAlpha = 0.85 - i * 0.05; g.fillRect(W * P.sun[0] - w / 2 + (R() - 0.5) * 16, y + 3 + i * 6, w, 2); }
		g.globalAlpha = 0.35; for (let i = 0; i < 26; i++) g.fillRect(R() * W, y + 4 + R() * 80, 12 + R() * 34, 1.4); g.globalAlpha = 1;
		for (let i = 0; i < 9; i++) { const x = i < 5 ? i * 16 - 6 : W - (i - 5) * 17 + 4; tree(g, '#2a2450', x, y + 6, 44 + R() * 46); }
	},
	fair(g, P, W, y, R) {
		ridge(g, P.far, W, y + 4, 130, 50, R);
		const cx = W * 0.76, cy = y - 78, r = 84;
		for (const [c, w] of [[P.mid, 5], ['#ffb38a', 1]]) { let d = `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0M${cx - r * 0.86} ${cy}a${r * 0.86} ${r * 0.86} 0 1 0 ${r * 1.72} 0a${r * 0.86} ${r * 0.86} 0 1 0 ${-r * 1.72} 0`; for (let i = 0; i < 12; i++) d += `M${cx} ${cy}L${cx + Math.cos((i / 12) * TAU) * r} ${cy + Math.sin((i / 12) * TAU) * r}`; line(g, c, w * (w > 2 ? 0.7 : 0.6), d); }
		line(g, P.mid, 8, `M${cx} ${cy}L${cx - 40} ${y + 24}M${cx} ${cy}L${cx + 40} ${y + 24}`);
		for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, x = cx + Math.cos(a) * r, yy = cy + Math.sin(a) * r; path(g, i % 2 ? '#ffce7a' : '#ff7a94', `M${x - 7} ${yy + 2}h14l-2.500 11h-9Z`); path(g, P.mid, `M${x - 8} ${yy + 3}Q${x} ${yy - 7} ${x + 8} ${yy + 3}Z`); dot(g, '#fff6cf', cx + Math.cos(a + 0.26) * r, cy + Math.sin(a + 0.26) * r, 1.8); }
		for (const [f, w, c] of [[0.12, 96, '#e0506e'], [0.36, 74, '#4a6fc4'], [0.53, 56, '#e0506e']]) {
			const x = W * f, h = w * 0.62; path(g, '#ffe6c4', `M${x} ${y - h - 12}L${x + w / 2} ${y - h * 0.4}V${y + 26}H${x - w / 2}V${y - h * 0.4}Z`);
			for (let i = 0; i < 3; i++) path(g, c, `M${x} ${y - h - 12}L${x - w / 2 + (i * w) / 3} ${y - h * 0.4}V${y + 26}h${w / 6}V${y - h * 0.4}Z`);
			path(g, 'rgba(60,20,80,.42)', `M${x} ${y - h - 12}L${x - w / 2} ${y - h * 0.4}V${y + 26}H${x - w * 0.1}Z`); line(g, P.mid, 2, `M${x} ${y - h - 12}V${y - h - 26}`); path(g, '#ffce5a', `M${x} ${y - h - 27}l14 4l-14 5Z`);
		}
		path(g, P.mid, `M-5 ${H}V${y + 16}Q${W * 0.3} ${y + 6} ${W * 0.6} ${y + 18}T${W + 5} ${y + 12}V${H}Z`);
	},
	town(g, P, W, y, R) {
		for (const [c, win, k, n] of [[P.far, '#ffcf8a', 1, 15], [P.mid, '#ffe08a', 0.72, 12]]) {
			let x = -20; const w0 = (W + 40) / n;
			while (x < W + 20) {
				const w = w0 * (0.7 + R() * 0.7), h = (50 + R() * 105) * k; path(g, c, `M${x} ${H}V${y - h}h${w}V${H}Z`);
				if (R() < 0.35) line(g, c, 2, `M${x + w / 2} ${y - h}v-22`);
				if (R() < 0.3) path(g, c, `M${x + w * 0.25} ${y - h}v-7h-3v-13h${w * 0.4 + 6}v13h-3v7Z`);
				g.fillStyle = win; for (let wx = x + 5; wx < x + w - 6; wx += 8) for (let wy = y - h + 8; wy < y + 10; wy += 11) if (R() < 0.42) { g.globalAlpha = 0.45 + R() * 0.55; g.fillRect(wx, wy, 3.6, 5.5); }
				g.globalAlpha = 1; x += w + 1;
			}
		}
	},
	wind(g, P, W, y, R) {
		ridge(g, P.far, W, y + 2, 170, 66, R); path(g, '#d99a4c', `M-5 ${H}V${y + 6}Q${W * 0.3} ${y - 14} ${W * 0.55} ${y + 8}T${W + 5} ${y - 4}V${H}Z`); path(g, '#b87a40', `M-5 ${H}V${y + 34}Q${W * 0.4} ${y + 12} ${W * 0.7} ${y + 30}T${W + 5} ${y + 20}V${H}Z`);
		const x = W * 0.8, t = y - 118; line(g, '#5a3f50', 4, `M${x - 20} ${y + 16}L${x - 4} ${t}M${x + 20} ${y + 16}L${x + 4} ${t}`); line(g, '#5a3f50', 2, `M${x - 17} ${y - 10}H${x + 17}L${x - 13} ${y - 40}H${x + 13}L${x - 9} ${y - 72}H${x + 9}`);
		for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; path(g, i % 2 ? '#fff2cf' : '#e8b98a', `M${x + Math.cos(a) * 6} ${t + Math.sin(a) * 6}L${x + Math.cos(a - 0.14) * 34} ${t + Math.sin(a - 0.14) * 34}L${x + Math.cos(a + 0.22) * 34} ${t + Math.sin(a + 0.22) * 34}Z`); }
		dot(g, '#5a3f50', x, t, 5); path(g, '#c9543f', `M${x + 6} ${t - 2}h34l8 -12v28l-8 -12h-34Z`);
		for (let i = 0; i < 4; i++) { const bx = W * (0.1 + i * 0.17), by = y + 24 + (i % 2) * 9; dot(g, '#8a5a3a', bx, by, 13, 10); dot(g, '#f0c060', bx + 1.5, by - 1.5, 11, 8.500); dot(g, '#a8743a', bx + 1.5, by - 1.5, 4, 3); }
	},
	ruin(g, P, W, y, R) {
		mesa(g, P.far, '#a63f4a', W * 0.12, y + 6, 130, 110); mesa(g, P.far, '#a63f4a', W * 0.92, y + 6, 150, 84);
		const w = W * 0.2, x = W * 0.62; path(g, P.mid, `M${x - w} ${H}V${y - 92}h12v-12h13v12h11v-8h12v40l16 -10l10 26V${y - 36}h${w * 0.5}V${y - 118}l9 -16l12 8l10 -12v44l12 10V${H}Z`);
		for (const [ax, ah] of [[x - w + 30, 46], [x + w * 0.06, 34]]) path(g, P.sky[3], `M${ax} ${y + 8}V${y - ah + 12}q11 -18 22 0V${y + 8}Z`);
		for (const [tx, h] of [[W * 0.33, 96], [W * 0.95, 80]]) line(g, '#2a1230', 5, `M${tx} ${y + 20}L${tx + 3} ${y - h * 0.4}L${tx - 7} ${y - h}M${tx + 3} ${y - h * 0.4}L${tx + 24} ${y - h * 0.8}M${tx + 14} ${y - h * 0.62}L${tx + 32} ${y - h * 0.6}M${tx - 1} ${y - h * 0.6}L${tx - 22} ${y - h * 0.86}`);
		path(g, P.mid, `M-5 ${H}V${y + 14}L${W * 0.3} ${y + 6}L${W * 0.5} ${y + 16}L${W + 5} ${y + 8}V${H}Z`);
	},
	desert(g, P, W, y, R) {
		mesa(g, P.far, '#7a5a9c', W * 0.2, y + 4, 190, 104); mesa(g, P.far, '#7a5a9c', W * 0.56, y + 4, 90, 128); mesa(g, P.far, '#7a5a9c', W * 0.94, y + 4, 170, 76);
		path(g, P.mid, `M-5 ${H}V${y + 6}Q${W * 0.25} ${y - 16} ${W * 0.5} ${y + 10}T${W + 5} ${y}V${H}Z`);
		for (const [f, h] of [[0.08, 58], [0.38, 40], [0.71, 66], [0.9, 38]]) cactus(g, '#1d1c44', '#8a6ab0', W * f, y + 22, h);
	},
};

/**
 * Behind the hunt: a plain sky, nothing but its colours, so that whatever flies is seen at once (the owner's rule, 2026-12-29).
 * The sun and the things of the place stay low, down at the ground.
 */
export function back(g, W, id, base) {
	const P = PLACES[id] || PLACES.lake, R = rng(id.length * 977 + id.charCodeAt(0)), y = base - 28, [sx, , sr, core, glow] = P.sun, X = W * sx, Y = y - 22, k = 0.5;
	const q = g.createLinearGradient(0, 0, 0, y); [P.sky[0], P.sky[1], P.sky[1], P.sky[2], P.sky[3]].forEach((c, i) => q.addColorStop([0, 0.42, 0.62, 0.86, 1][i], c)); g.fillStyle = q; g.fillRect(0, 0, W, H);
	if (P.stars > 0.5) { g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { g.globalAlpha = 0.16 + R() * 0.2; g.fillRect(R() * W, R() * 300, 1, 1); } g.globalAlpha = 1; }
	const m = g.createRadialGradient(X, Y, sr * 0.5, X, Y, sr * 3); m.addColorStop(0, `rgba(${glow},.6)`); m.addColorStop(1, `rgba(${glow},0)`); g.fillStyle = m; g.fillRect(0, 0, W, H);
	dot(g, core, X, Y, sr * 0.62);
	// the place itself at half its size, standing on the horizon
	g.save(); g.translate(0, y * (1 - k)); g.scale(k, k); FAR[id](g, P, W / k, y, R); g.restore();
	const f = g.createLinearGradient(0, y - 90, 0, base + 20); f.addColorStop(0, `${P.sky[2]}00`); f.addColorStop(1, `${P.sky[2]}80`); g.fillStyle = f; g.fillRect(0, y - 90, W, 140);
}

/** The big evening with towers of cloud: only for the cover, never behind the hunt. */
export function show(g, W, id, base) {
	const P = PLACES[id] || PLACES.lake, R = rng(id.length * 977 + id.charCodeAt(0)), y = base - 28, [sx, sy, sr, core, glow] = P.sun, X = W * sx, Y = H * sy;
	const q = g.createLinearGradient(0, 0, 0, y); P.sky.forEach((c, i) => q.addColorStop([0, 0.3, 0.6, 0.84, 1][i], c)); g.fillStyle = q; g.fillRect(0, 0, W, H);
	if (P.stars) { g.fillStyle = '#fff'; for (let i = 0; i < 150; i++) { const a = R(), b = R() ** 1.4 * 330, r = R() < 0.1 ? 1.5 : 0.8; g.globalAlpha = P.stars * (1 - b / 360) * (0.4 + R() * 0.6); g.fillRect(a * W, b, r, r); } g.globalAlpha = 1; }
	if (id === 'desert') for (let i = 0; i < 46; i++) { const u = i / 46, cx = W * (0.05 + u * 0.9) + (R() - 0.5) * 50, cy = 250 - u * 210 + (R() - 0.5) * 40, r = 24 + R() * 40, m = g.createRadialGradient(cx, cy, 0, cx, cy, r); m.addColorStop(0, i % 3 ? 'rgba(150,130,255,.13)' : 'rgba(255,170,220,.12)'); m.addColorStop(1, 'rgba(150,130,255,0)'); g.fillStyle = m; g.fillRect(cx - r, cy - r, r * 2, r * 2); }
	const m = g.createRadialGradient(X, Y, sr * 0.6, X, Y, sr * 6); m.addColorStop(0, `rgba(${glow},.8)`); m.addColorStop(0.3, `rgba(${glow},.3)`); m.addColorStop(1, `rgba(${glow},0)`); g.fillStyle = m; g.fillRect(0, 0, W, H);
	// rays, as an animator would draw them
	g.save(); g.globalAlpha = id === 'desert' ? 0 : 0.07; g.fillStyle = '#fff3cf'; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + 0.1, w = 0.05 + (i % 3) * 0.03; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a - w) * 1200, Y + Math.sin(a - w) * 1200); g.lineTo(X + Math.cos(a + w) * 1200, Y + Math.sin(a + w) * 1200); g.fill(); } g.restore();
	dot(g, core, X, Y, sr); if (id === 'desert') { dot(g, 'rgba(120,130,190,.3)', X - 9, Y + 5, 9, 7); dot(g, 'rgba(120,130,190,.26)', X + 11, Y - 9, 6, 5); }
	const dir = (x) => (x < X ? 1 : -1), many = id === 'desert' ? 2 : id === 'ruin' ? 3 : 4;
	for (let i = 0; i < many; i++) { const x = W * ((i + 0.3 + R() * 0.5) / many), w = Math.min(300, 130 + R() * 170, W * 0.5); if (id === 'desert' && x > W * 0.55) continue; cloud(g, R, x, y - 40 - R() * 60 - (i % 2) * 86, w, P.cloud, dir(x)); }
	FAR[id](g, P, W, y, R);
	// air between far and near
	const f = g.createLinearGradient(0, y - 60, 0, base + 20); f.addColorStop(0, `rgba(${glow},0)`); f.addColorStop(1, `rgba(${glow},.3)`); g.fillStyle = f; g.fillRect(0, y - 60, W, 100);
}

/** The ground, on its own canvas over the things that fly. */
export function front(g, W, id, base) {
	const P = PLACES[id] || PLACES.lake, [lit, main, dark] = P.ground, R = rng(77 + id.charCodeAt(1)), at = (x) => base + Math.sin(x * 0.021 + 1) * 6 + Math.sin(x * 0.047) * 3;
	let d = `M-6 ${H + 6}V${at(-6)}`; for (let x = 0; x <= W + 8; x += 8) d += `L${x} ${at(x).toFixed(1)}`; d += `V${H + 6}Z`;
	path(g, main, d); line(g, INK, 3, d);
	g.save(); g.clip(new Path2D(d));
	let e = `M-6 ${base - 20}H${W + 6}V${at(W) + 12}`; for (let x = W; x >= -10; x -= 14) e += `L${x} ${(at(x) + 9 + R() * 8).toFixed(1)}`; path(g, lit, `${e}Z`);
	path(g, dark, `M-6 ${H + 6}V${H - 20}Q${W * 0.25} ${H - 36} ${W * 0.5} ${H - 18}T${W + 6} ${H - 26}V${H + 6}Z`);
	for (let i = 0; i < W / 26; i++) { const x = R() * W, y = base + 24 + R() * (H - base - 30), l = 8 + R() * 22; line(g, R() < 0.5 ? dark : lit, 1.6, `M${x} ${y}q${l / 2} -3 ${l} 0`); }
	g.restore();
	if (id === 'town') { for (let x = 16; x < W; x += 62) { path(g, dark, `M${x} ${at(x) + 4}v-20h4v20Z`); line(g, INK, 1.2, `M${x} ${at(x) + 3}v-20h4v20`); } line(g, INK, 4, `M0 ${base - 12}H${W}`); line(g, lit, 1.8, `M0 ${base - 12.500}H${W}`); }
	const tuft = (x, h, c) => { const y = at(x) + 3; let q = `M${x - 7} ${y}`; for (let i = -2; i <= 2; i++) q += `L${x + i * 4.5} ${y - h * (1 - Math.abs(i) * 0.2)}L${x + i * 2.6 + 1.4} ${y - 2}`; path(g, c, `${q}Z`); line(g, INK, 1.3, q); };
	const n = Math.round(W / (id === 'wind' ? 15 : 46));
	for (let i = 0; i < n; i++) { const x = ((i + R() * 0.8) / n) * W; if (id === 'desert' && i % 3) continue; tuft(x, (id === 'wind' ? 20 : id === 'lake' ? 17 : 11) * (0.7 + R() * 0.6), R() < 0.5 ? lit : main); }
	if (id === 'lake') for (let i = 0; i < W / 70; i++) { const x = R() * W, y = at(x) + 4, h = 34 + R() * 18; line(g, INK, 3, `M${x} ${y}q2 ${-h / 2} 4 ${-h}`); line(g, '#7a9a55', 1.6, `M${x} ${y}q2 ${-h / 2} 4 ${-h}`); dot(g, INK, x + 4, y - h, 4, 9); dot(g, '#8a5230', x + 4, y - h, 2.8, 7.6); }
	for (let i = 0; i < W / 190; i++) { const x = W * 0.3 + R() * W * 0.4, y = base + 34 + R() * 14, r = 7 + R() * 9; path(g, INK, `M${x - r - 2} ${y + 2}l3 ${-r}l${r * 0.7} ${-r * 0.5}l${r} ${r * 0.3}l${r * 0.6} ${r * 1.25}Z`); path(g, lit, `M${x - r} ${y}l3 ${-r + 1}l${r * 0.6} ${-r * 0.4}l${r * 0.8} ${r * 0.3}l${r * 0.5} ${r}Z`); path(g, dark, `M${x - r} ${y}l3 ${-r + 1}l${r * 0.4} ${r * 0.4}l${-r * 0.1} ${r * 0.55}Z`); }
}
