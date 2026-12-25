/** Four looks of «پنجه آتشین», all our own drawings: a night alley of sleepwalkers, neon scrap robots, doodles of a school notebook, a deep-sea town. */
import { box, disc, poly, seg, text, INK, TAU } from '../cine-kit.js';

export const STYLES = {
	alley: { label: 'کوچه شب', foe: 'خواب‌گردها', sky: ['#1b1f4b', '#5a3d7c', '#e08a6a'], ground: ['#4a3f63', '#2b2547'], line: '#6d5f8c', tag: '#fff8ea', ink: '#1b1530', done: '#e2562f', shot: '#ffd23f', accent: '#ffb547' },
	neon: { label: 'نئون', foe: 'ربات‌های اوراقی', sky: ['#070314', '#1c0b45', '#ff3d8b'], ground: ['#13063a', '#05020f'], line: '#28e0ff', tag: '#0a0620', ink: '#e8fbff', done: '#28e0ff', shot: '#ff5fa8', accent: '#28e0ff' },
	paper: { label: 'دفتر مشق', foe: 'خط‌خطی‌ها', sky: ['#fdfaf0', '#fdfaf0', '#fdfaf0'], ground: ['#fbf5e4', '#f5edd6'], line: '#b9d3ee', tag: '#ffffff', ink: '#23304f', done: '#d6336c', shot: '#2b59c3', accent: '#d6336c' },
	sea: { label: 'ته دریا', foe: 'ماهی‌های شکمو', sky: ['#7fe3e0', '#1c93b8', '#0d4f86'], ground: ['#e3c98a', '#b48f56'], line: '#caa968', tag: '#f2fffd', ink: '#0b3350', done: '#e8590c', shot: '#ffffff', accent: '#ff8f5a' },
};
const HOR = 226;

export function scene(g, W, t, id, calm, H = 600) {
	const S = STYLES[id], sky = g.createLinearGradient(0, 0, 0, id === 'sea' ? H : HOR + 20);
	S.sky.forEach((c, i) => sky.addColorStop(i / 2, c));
	g.fillStyle = sky;
	g.fillRect(0, 0, W, H);
	const cx = W / 2, m = calm ? 0 : t;
	if (id === 'alley') {
		for (let i = 0; i < 40; i++) { g.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(i * 5 + m)); g.fillStyle = '#fff'; g.fillRect((i * 97.3) % W, (i * 41.7) % 150, 2.2, 2.2); }
		g.globalAlpha = 1;
		disc(g, W * 0.76, 80, 34, 34, '#ffe9b8', 0);
		disc(g, W * 0.76 + 13, 72, 28, 28, '#2a2560', 0);
		for (const d of [-1, 1]) for (let i = 0; i < 6; i++) {
			const n = 1 - i / 6.5, x = cx + d * (70 + n * W * 0.5), w = 60 + n * 90, h = 70 + n * 150 + ((i * 37) % 30);
			box(g, d < 0 ? x - w : x, HOR + 26 + n * 60 - h, w, h + 60, 4, ['#3a2f5f', '#443566', '#33305c'][i % 3], 2.5);
			for (let q = 0; q < 3; q++) { const lit = (i * 3 + q + (d > 0 ? 1 : 0)) % 4 === 0; box(g, (d < 0 ? x - w : x) + w * 0.18 + (q % 2) * w * 0.38, HOR + 40 + n * 60 - h + Math.floor(q / 2) * h * 0.3, w * 0.22, h * 0.15, 3, lit ? '#ffcf6b' : '#241d45', 2); }
		}
	} else if (id === 'neon') {
		disc(g, cx, HOR - 30, 92, 92, '#ffb23e', 0);
		g.fillStyle = '#2a0d55';
		for (let i = 0; i < 6; i++) g.fillRect(cx - 100, HOR - 58 + i * 17, 200, 3 + i * 1.8);
		for (let i = 0; i < 14; i++) { const w = W / 13, h = 40 + ((i * 53) % 80); g.fillStyle = '#0d0528'; g.fillRect(i * w - 8, HOR + 8 - h, w * 0.86, h + 12); g.strokeStyle = i % 2 ? '#ff3d8b' : '#28e0ff'; g.lineWidth = 1.6; g.strokeRect(i * w - 8, HOR + 8 - h, w * 0.86, h + 12); }
	} else if (id === 'paper') {
		g.strokeStyle = '#cfe0f2';
		g.lineWidth = 1.5;
		for (let y = 34; y < H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
		seg(g, [W - 46, 0, W - 46, H], '#f3a6b6', 2);
		seg(g, [W * 0.1, 96, W * 0.13, 70, W * 0.17, 82, W * 0.21, 62, W * 0.25, 92, W * 0.1, 96], '#8fa3c7', 3);
		disc(g, W * 0.76, 84, 28, 28, null, 0);
		g.beginPath(); g.arc(W * 0.76, 84, 28, 0, TAU); g.strokeStyle = '#f0a93a'; g.lineWidth = 4; g.stroke();
		for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + m * 0.15; seg(g, [W * 0.76 + Math.cos(a) * 38, 84 + Math.sin(a) * 38, W * 0.76 + Math.cos(a) * 52, 84 + Math.sin(a) * 52], '#f0a93a', 4); }
		seg(g, [0, HOR + 10, W * 0.2, HOR - 40, W * 0.36, HOR + 4, W * 0.6, HOR - 60, W * 0.8, HOR, W, HOR - 34], '#9db4d8', 3.5);
	} else {
		for (let i = 0; i < 6; i++) { g.globalAlpha = 0.1; poly(g, [W * (i / 6) - 20, 0, W * (i / 6) + 50, 0, W * (i / 6) + 130 + Math.sin(m * 0.4 + i) * 20, H * 0.8, W * (i / 6) - 70, H * 0.8], '#fff', 0); }
		g.globalAlpha = 1;
		for (let i = 0; i < 7; i++) { const x = W * (i + 0.5) / 7, h = 60 + ((i * 47) % 70); g.beginPath(); g.moveTo(x - 60, HOR + 40); g.quadraticCurveTo(x, HOR + 30 - h * 1.7, x + 60, HOR + 40); g.fillStyle = i % 2 ? '#15648f' : '#1a739c'; g.fill(); }
		for (let i = 0; i < 16; i++) { const y = H - ((m * (18 + (i % 5) * 7) + i * 77) % H); g.beginPath(); g.arc((i * 131) % W + Math.sin(m + i) * 8, y, 3 + (i % 4) * 2, 0, TAU); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.stroke(); }
	}
}
export function ground(g, W, t, id, calm, H = 600) {
	const S = STYLES[id], cx = W / 2, gr = g.createLinearGradient(0, HOR, 0, H);
	gr.addColorStop(0, S.ground[0]);
	gr.addColorStop(1, S.ground[1]);
	g.fillStyle = gr;
	if (id !== 'paper') g.fillRect(0, HOR + 8, W, H);
	const lines = id === 'neon' ? 12 : 6;
	g.globalAlpha = id === 'neon' ? 0.55 : 0.5;
	for (let i = -lines; i <= lines; i++) seg(g, [cx + i * (W / lines) * 0.16, HOR + 10, cx + i * (W / lines) * 1.15, H], S.line, id === 'neon' ? 1.8 : 3);
	for (let i = 0; i < 7; i++) { const q = ((i + (calm ? 0 : id === 'neon' ? t * 0.7 : 0)) % 7) / 7, y = HOR + 10 + q * q * (H - HOR); seg(g, [0, y, W, y], S.line, id === 'neon' ? 1.8 : 2.5); }
	g.globalAlpha = 1;
	if (id === 'sea') for (let i = 0; i < 8; i++) { const x = (i % 2 ? W - 24 : 24) + (i % 2 ? -1 : 1) * ((i * 23) % 50), y = HOR + 70 + i * 38; for (let j = -1; j < 2; j++) { g.beginPath(); g.moveTo(x + j * 8, y); g.quadraticCurveTo(x + j * 16 + Math.sin(t * 1.3 + i) * 10, y - 34, x + j * 12 + Math.sin(t * 1.3 + i) * 18, y - 62 - i * 4); g.strokeStyle = ['#2f9e6e', '#e8637a'][i % 2]; g.lineWidth = 6; g.lineCap = 'round'; g.stroke(); } }
}

const PJ = ['#6aa5ff', '#ff8fa6', '#8fd694', '#ffd166', '#c79bff'];
/** Feet at 0,0, about 120 high. o: { step, hit, boss, kind, seed, dead } */
export function foe(g, id, o) {
	const w = Math.sin(o.step * 6), c = PJ[o.seed % PJ.length], big = o.kind === 'heavy' || o.boss;
	g.save();
	if (o.hit > 0) g.translate(Math.sin(o.hit * 90) * 5, -o.hit * 18);
	if (id === 'alley') {
		// a sleepwalker: pyjamas, a night cap, arms out, eyes closed (they never bite, they only want your pillow)
		disc(g, 0, 0, 32, 7, 'rgba(0,0,0,.3)', 0);
		const f = big ? 1.25 : 1;
		seg(g, [-11 * f, -34, -13 * f, -6 + w * 5], INK, 19); seg(g, [11 * f, -34, 13 * f, -6 - w * 5], INK, 19);
		seg(g, [-11 * f, -34, -13 * f, -8 + w * 5], c, 13); seg(g, [11 * f, -34, 13 * f, -8 - w * 5], c, 13);
		disc(g, -15 * f, -4 + w * 5, 11, 6, '#f3f0ff', 2.5); disc(g, 15 * f, -4 - w * 5, 11, 6, '#f3f0ff', 2.5);
		box(g, -23 * f, -80, 46 * f, 52, 14, c);
		for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-20 * f + i * 15 * f, -76, 5, 44); }
		seg(g, [-20 * f, -70, -36 * f, -58 + w * 3, -34 * f, -44 + w * 4], INK, 16); seg(g, [20 * f, -70, 36 * f, -62 - w * 3, 34 * f, -48 - w * 4], INK, 16);
		seg(g, [-20 * f, -70, -36 * f, -58 + w * 3, -34 * f, -44 + w * 4], c, 10); seg(g, [20 * f, -70, 36 * f, -62 - w * 3, 34 * f, -48 - w * 4], c, 10);
		disc(g, -34 * f, -42 + w * 4, 7, 7, '#a9c9a0', 2.5); disc(g, 34 * f, -46 - w * 4, 7, 7, '#a9c9a0', 2.5);
		g.translate(0, w * 1.5); g.rotate(w * 0.05);
		disc(g, 0, -99, 23, 22, '#b9d8ae');
		seg(g, [-14, -100, -5, -99], INK, 3); seg(g, [5, -99, 14, -100], INK, 3);
		disc(g, -10, -94, 6, 2.5, 'rgba(90,70,120,.5)', 0); disc(g, 10, -94, 6, 2.5, 'rgba(90,70,120,.5)', 0);
		disc(g, 1, -86, 5, 4 + Math.abs(w) * 3, '#5b2b45', 2.5);
		poly(g, [-23, -106, 22, -108, 30, -130, 44 + w * 4, -118], big ? '#7c3aed' : '#f4f1ff'); disc(g, 45 + w * 4, -114, 6, 6, '#ff7a90', 2.5);
		box(g, -25, -112, 50, 10, 5, '#fff', 2.5);
		if (o.kind === 'fast') { disc(g, -9, -100, 7, 7, '#fff', 2.5); disc(g, 9, -100, 7, 7, '#fff', 2.5); disc(g, -8, -99, 2.5, 2.5, INK, 0); disc(g, 10, -99, 2.5, 2.5, INK, 0); }
	} else if (id === 'neon') {
		const n = ['#28e0ff', '#ff5fa8', '#b7ff4a', '#ffd23f', '#a78bfa'][o.seed % 5], line = (p, l = 3) => seg(g, p, n, l);
		disc(g, 0, 2, 34, 7, n + '44', 0);
		g.shadowColor = n; g.shadowBlur = 10;
		if (o.kind === 'fast') { box(g, -26, -20, 52, 12, 6, '#140a30', 0); line([-26, -14, 26, -14], 4); disc(g, -16, -6, 7, 7, '#140a30', 0); disc(g, 16, -6, 7, 7, '#140a30', 0); line([0, -20, 0, -34]); } else { line([-14, -34, -18, -12 + w * 5, -8, -2 + w * 4], 5); line([14, -34, 18, -12 - w * 5, 28, -2 - w * 4], 5); }
		g.shadowBlur = 0;
		const f = big ? 1.3 : 1;
		const frame = (x, y, a, b, r) => { box(g, x, y, a, b, r, '#170b3a', 0); g.beginPath(); g.roundRect(x, y, a, b, r); g.strokeStyle = n; g.lineWidth = 3; g.stroke(); };
		frame(-24 * f, -80, 48 * f, 46, 6);
		for (let i = 0; i < 3; i++) { g.fillStyle = (Math.floor(o.step * 5) + i) % 3 ? n + '55' : n; g.fillRect(-15 * f + i * 12 * f, -62, 7, 14); }
		line([-24 * f, -70, -42 * f, -60 + w * 6, -38 * f, -46 + w * 8], 4); line([24 * f, -70, 42 * f, -60 - w * 6, 38 * f, -46 - w * 8], 4);
		frame(-20 * f, -118, 40 * f, 32, 9);
		g.fillStyle = n; g.fillRect(-12 * f + w * 3, -106, 8, 8); g.fillRect(5 * f + w * 3, -106, 8, 8);
		line([0, -118, 0, -130]); disc(g, 0, -133, 4.5, 4.5, n, 0);
	} else if (id === 'paper') {
		const j = Math.floor(o.step * 6) % 3, z = (a) => Math.sin(a * 7 + j * 2.1 + o.seed) * 3, b = ['#2b59c3', '#d6336c', '#2f9e44', '#7048e8', '#e8590c'][o.seed % 5];
		const pts = [], n = o.kind === 'fast' ? 5 : 11, rx = big ? 48 : o.kind === 'fast' ? 28 : 36, ry = big ? 50 : 42;
		seg(g, [-14, -20, -20, w * 5], b, 4); seg(g, [14, -20, 20, -w * 5], b, 4); seg(g, [-20, w * 5, -30, w * 5], b, 4); seg(g, [20, -w * 5, 30, -w * 5], b, 4);
		for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, k = i % 2 ? 0.86 : 1.1; pts.push(Math.cos(a) * rx * k + z(i), -62 + Math.sin(a) * ry * k + z(i + 4)); }
		poly(g, pts, '#fffdf6', 0);
		g.save(); g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.clip();
		for (let i = -6; i < 7; i++) seg(g, [i * 13 - 24, -4, i * 13 + 24, -122], b + '66', 3);
		g.restore();
		seg(g, [...pts, pts[0], pts[1]], b, 4);
		disc(g, -13, -72, 11, 12, '#fff', 0); disc(g, 13, -70, 9, 10, '#fff', 0);
		seg(g, [-25, -73, -13, -84, -2, -72, -13, -60, -25, -73], '#23304f', 3); seg(g, [4, -70, 13, -80, 23, -70, 13, -60, 4, -70], '#23304f', 3);
		disc(g, -12 + w * 2, -70, 3.5, 3.5, '#23304f', 0); disc(g, 13 + w * 2, -69, 3, 3, '#23304f', 0);
		seg(g, [-20, -46, -12, -38, -5, -47, 2, -38, 9, -47, 17, -40], '#23304f', 3.5);
	} else {
		const f = big ? 1.3 : o.kind === 'fast' ? 0.85 : 1, col = ['#ff8f5a', '#ffd166', '#ef6fa0', '#8c7bff', '#41c98b'][o.seed % 5];
		g.translate(w * 4, -16 + Math.sin(o.step * 3) * 6); g.scale(f, f);
		disc(g, 0, 20, 30, 6, 'rgba(0,40,60,.25)', 0);
		poly(g, [-34, -54, -62, -72 + w * 6, -58, -34 + w * 4], col); poly(g, [34, -54, 62, -72 - w * 6, 58, -34 - w * 4], col);
		poly(g, [-12, -88, 0, -112, 16, -86], col);
		disc(g, 0, -52, 40, 40, col);
		disc(g, 0, -32, 27, 18, 'rgba(255,255,255,.45)', 0);
		disc(g, -15, -68, 12, 13, '#fff', 3); disc(g, 15, -68, 12, 13, '#fff', 3); disc(g, -13 + w * 2, -66, 5, 6, INK, 0); disc(g, 17 + w * 2, -66, 5, 6, INK, 0);
		disc(g, 0, -40, 20, 9 + Math.abs(w) * 5, '#5b1a33', 3);
		poly(g, [-15, -46, -9, -36, -4, -47, 2, -36, 7, -47, 12, -37, 16, -45], '#fff', 0);
		if (o.kind === 'fast') { seg(g, [0, -100, 10, -122, 26, -118], INK, 4); disc(g, 28, -116, 7, 7, '#fff6a8', 2.5); }
	}
	if (o.boss) { g.translate(0, id === 'sea' ? -112 : -136); poly(g, [-24, 6, -28, -18, -12, -6, 0, -24, 12, -6, 28, -18, 24, 6], '#ffd23f'); }
	g.restore();
}

/** The player's desk: an old typewriter behind a wall of books. */
export function desk(g, W, id, press, hurt, H = 600) {
	const S = STYLES[id], cx = W / 2, dark = id === 'neon', c = dark ? '#170b3a' : id === 'paper' ? '#fffdf6' : id === 'sea' ? '#d96c4a' : '#b23a48';
	g.save();
	g.translate(cx + (hurt ? Math.sin(hurt * 80) * 6 : 0), H);
	g.scale(Math.min(1, Math.max(0.7, W / 520)), Math.min(1, Math.max(0.7, W / 520)));
	const B = ['#e4572e', '#17bebb', '#ffc914', '#76b041', '#8c5fbf', '#f25f8b'];
	for (let i = -7; i <= 7; i++) { if (Math.abs(i) < 2) continue; const h = 30 + ((i * i * 7) % 22); box(g, i * 34 - 15, -h, 30, h + 8, 4, dark ? '#170b3a' : B[(i + 7) % 6], 3); g.fillStyle = dark ? S.line : 'rgba(255,255,255,.65)'; g.fillRect(i * 34 - 10, -h + 9, 20, 4); }
	box(g, -40, -104 - press * 5, 80, 54, 4, '#fffdf6');
	for (let i = 0; i < 3; i++) { g.fillStyle = '#c9c2b2'; g.fillRect(-28, -94 - press * 5 + i * 10, 56 - i * 12, 4); }
	box(g, -62, -66, 124, 16, 8, dark ? '#28e0ff' : '#3a3550');
	poly(g, [-54, -56, 54, -56, 68, 6, -68, 6], c);
	for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const dn = press > 0.2 && (i * 3 + r + Math.floor(press * 9)) % 6 === 0 ? 3 : 0; disc(g, -39 + i * 13 + (r - 1) * 2, -40 + r * 15 + dn, 5.4, 4.4, dark ? '#ff5fa8' : '#fff6df', 2); }
	g.restore();
}
export function balloon(g, id, color, trap, sway) {
	seg(g, [0, 0, 5 + sway * 6, 26, -3, 54], 'rgba(40,30,60,.65)', 2.5);
	disc(g, 0, -38, 34, 40, color, 3.5);
	poly(g, [-7, 4, 7, 4, 0, -4], color, 3);
	disc(g, -12, -52, 7, 11, 'rgba(255,255,255,.55)', 0);
	if (trap) { seg(g, [-15, -48, -5, -44], INK, 4); seg(g, [15, -48, 5, -44], INK, 4); disc(g, -9, -37, 3.5, 3.5, INK, 0); disc(g, 9, -37, 3.5, 3.5, INK, 0); seg(g, [-9, -18, 0, -25, 9, -18], INK, 4); }
}
/** Race cars: a typewriter carriage, a pencil and a paper boat on wheels. */
export function racer(g, n, t, me) {
	const b = Math.sin(t * 18 + n * 2) * 1.5;
	g.save();
	g.translate(0, b);
	if (n === 0) { box(g, -44, -36, 84, 26, 8, '#e4572e'); box(g, -30, -58, 40, 26, 4, '#fffdf6'); box(g, -42, -42, 70, 9, 4, '#3a3550'); for (let i = 0; i < 5; i++) disc(g, -20 + i * 11, -23, 4, 4, '#fff6df', 2); }
	else if (n === 1) { poly(g, [-48, -34, 20, -34, 46, -22, 20, -10, -48, -10], '#ffc914'); poly(g, [20, -34, 46, -22, 20, -10], '#f6d7a7'); poly(g, [36, -27, 46, -22, 36, -17], INK, 0); box(g, -56, -35, 12, 26, 4, '#ff8fa6'); }
	else { poly(g, [-50, -28, 50, -28, 30, -8, -30, -8], '#dff1ff'); poly(g, [-26, -28, 0, -66, 26, -28], '#fff'); seg(g, [0, -66, 0, -28], INK, 2.5); }
	disc(g, n === 0 ? -12 : -8, n === 1 ? -46 : n === 0 ? -70 : -44, 12, 12, ['#f1c9a5', '#c98d63', '#8d5b3e'][n]);
	disc(g, n === 0 ? -14 : -10, n === 1 ? -54 : n === 0 ? -78 : -52, 12, 7, ['#38bdf8', '#7c3aed', '#22c55e'][n]);
	g.restore();
	for (const x of [-26, 26]) { disc(g, x, -6, 11, 11, '#2b2b33'); disc(g, x, -6, 4, 4, '#e5e7eb', 2); }
	if (me) poly(g, [-8, -104, 8, -104, 0, -92], '#fff', 3);
}
export { HOR, box, disc, seg, poly, text, INK, TAU };
