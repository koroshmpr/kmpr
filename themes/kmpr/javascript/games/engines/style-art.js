/**
 * «استایل روز» — the fashion figure and every garment as flat SVG, viewBox 0 0 240 600 (centre x = 120).
 * One pose, one skeleton: arms, legs and torso are the same centre lines for every piece (ARM1, ARM2, LEG), pieces only
 * differ in widths and lengths, so any top fits any skirt. There is no bare body underneath: skin exists only for the
 * face, neck, hands and ankles.
 *
 *   figure(look, { zoom?: slot, cls? }) → svg string.   scene(kind, palette) → backdrop string.
 */
import { DATA as D } from './style-data.js';

const r1 = (n) => Math.round(n * 10) / 10;
/** Smooth curve through points (Catmull-Rom as béziers), without the leading M. */
const curve = (p, k = 6) => {
	let out = '';
	for (let i = 0; i < p.length - 1; i++) {
		const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
		out += `C${r1(b[0] + (c[0] - a[0]) / k)} ${r1(b[1] + (c[1] - a[1]) / k)} ${r1(c[0] - (d[0] - b[0]) / k)} ${r1(c[1] - (d[1] - b[1]) / k)} ${r1(c[0])} ${r1(c[1])}`;
	}
	return out;
};
const M = (p) => `M${r1(p[0])} ${r1(p[1])}`;
const L = (p) => `L${r1(p[0])} ${r1(p[1])}`;
/** A limb or sleeve: centre line with a half width at every point. */
const tube = (pts) => {
	const side = (s) => pts.map((p, i) => {
		const a = pts[i - 1] || p, b = pts[i + 1] || p, n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
		return [p[0] - (s * (b[1] - a[1]) * p[2]) / n, p[1] + (s * (b[0] - a[0]) * p[2]) / n];
	});
	const l = side(1), r = side(-1).reverse();
	return `${M(l[0])}${curve(l)}${L(r[0])}${curve(r)}Z`;
};
/** Torso piece from the left outline (neck → hem); the right side mirrors it. neck: ['v' | 'u', depth]. hem: sag in px. */
const torso = (left, neck = ['u', 8], hem = 3) => {
	const right = left.map(([x, y]) => [240 - x, y]).reverse();
	const [x0, y0] = left[0], e = left[left.length - 1];
	const nk = neck[0] === 'v' ? `L120 ${y0 + neck[1]}Z` : `Q${240 - x0 - 1} ${y0 + neck[1]} 120 ${y0 + neck[1]}Q${x0 + 1} ${y0 + neck[1]} ${x0} ${y0}Z`;
	return `${M(left[0])}${curve(left)}Q120 ${e[1] + hem * 2} ${240 - e[0]} ${e[1]}${curve(right)}${nk}`;
};

/* ---------- colours ---------- */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
const hex = (c) => D.colors[c][1];
const line = (c) => mix(c, '#1b1416', rgb(c).reduce((a, b) => a + b) > 240 ? 0.48 : 0.75);
const fold = (d, c, w = 1.1) => `<path d="${d}" fill="none" stroke="${line(c)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>`;

/* ---------- fabrics ---------- */
let uid = 0;
/** [fill value, <pattern> definition] for a colour and a pattern number. */
function fabric(c, p) {
	const base = hex(c);
	if (!p) return [base, ''];
	const light = D.colors[c][3] >= 3;
	const two = light ? mix(base, '#2b2a33', 0.72) : mix(base, '#fff6e4', 0.82);
	const mid = mix(base, two, 0.35);
	const id = `stf${++uid}`;
	const def = (w, h, body, tf = '') => `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"${tf ? ` patternTransform="${tf}"` : ''}><path d="M0 0h${w}v${h}H0z" fill="${base}"/>${body}</pattern>`;
	const leaf = light ? '#5f7a52' : '#b9c79c';
	const petal = light ? mix(base, '#b23a35', 0.8) : '#f3c9ae';
	const body = [
		'',
		() => def(9, 9, `<path d="M2 0v9" stroke="${two}" stroke-width="1.5"/>`),
		() => def(18, 18, `<path d="M0 0h7v18H0zM0 0h18v7H0z" fill="${two}" opacity=".3"/><path d="M0 0h7v7H0z" fill="${two}" opacity=".45"/><path d="M12.5 0v18M0 12.500h18" stroke="${two}" stroke-width=".8" opacity=".85"/>`),
		() => {
			const f = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M3 2q5-1 6 4q-5 1-6-4M-3-2q-5 1-6-4q5-1 6 4" fill="${leaf}"/><g fill="${petal}"><circle cy="-2.700" r="2.200"/><circle cx="2.600" cy="-.8" r="2.200"/><circle cx="1.600" cy="2.200" r="2.200"/><circle cx="-1.600" cy="2.200" r="2.200"/><circle cx="-2.600" cy="-.8" r="2.200"/></g><circle r="1.400" fill="${light ? '#e2b04a' : '#8a3a24'}"/></g>`;
			return def(28, 28, f(7, 7, 1) + f(21, 20, 0.85) + `<circle cx="21" cy="6" r="1.100" fill="${petal}"/><circle cx="6" cy="21" r="1.100" fill="${petal}"/>`);
		},
		() => {
			const b = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 7C-6 7-6-1-1-4 2-6 4-9 1.500-11 7-9 6-3 5 1 4 5 3 7 0 7z" fill="${two}"/><path d="M0 4.800c-3 0-3.200-4-.4-5.600C1-1.800 2.500-3 2.600-5 3.800-2 2.600 4.800 0 4.800z" fill="${c === 8 || c === 9 ? '#d59f31' : '#a8322f'}"/><circle cx="0" cy="2.200" r="1.100" fill="${base}"/></g>`;
			return def(26, 30, b(7, 13, 0.95) + b(20, 28, 0.95) + b(20, -2, 0.95) + `<path d="M18 9l1.500 1.500L18 12l-1.500-1.500zM6 24l1.500 1.500L6 27l-1.500-1.500z" fill="${two}"/>`);
		},
		() => def(12, 12, `<circle cx="3" cy="3" r="1.700" fill="${two}"/><circle cx="9" cy="9" r="1.700" fill="${two}"/>`),
	][p]();
	return [`url(#${id})`, body, mid];
}

/* ---------- skeleton ---------- */
const ARM1 = [[93, 127], [81, 152], [74, 204], [69, 246], [66, 284]];
const ARM2 = [[147, 127], [161, 150], [178, 190], [172, 222], [155, 243]];
const arm = (a, w, cut = 0) => tube(a.slice(0, a.length - cut).map((p, i) => [p[0], p[1], w[i]]));
const legX = [(y) => 105 - Math.max(0, y - 260) * 0.004, (y) => 135 + Math.max(0, y - 260) * 0.046];
const legs = (hip, knee, hem, y1, rise = 203) => {
	const x = (k, y, w) => (k ? Math.max(legX[1](y) - w, 121) : Math.min(legX[0](y) + w, 119));
	const a = [[97.5, rise], [105 - hip, 248], [legX[0](390) - knee, 390], [legX[0](y1) - hem, y1]];
	const b = [[x(0, y1, hem), y1 + 1], [x(0, 390, knee), 390], [119.500, 276]];
	const c = [[120.500, 276], [x(1, 390, knee), 390], [x(1, y1, hem), y1 + 1]];
	const d = [[legX[1](y1) + hem, y1 - 2], [legX[1](390) + knee, 390], [135 + hip, 248], [142.500, rise]];
	return `${M(a[0])}${curve(a)}${L(b[0])}${curve(b)}${L(c[0])}${curve(c)}${L(d[0])}${curve(d)}Z`;
};
const FIT = [[106, 110], [94, 119], [88, 132], [91, 158], [98, 203], [91, 236]];
const BOXY = [[105, 110], [92, 119], [85, 134], [85, 170], [86, 210], [85, 252]];

/* ---------- garments: (fill, colour) => { back?, body, sleeves?, top? } ---------- */
const P = (d, f, c, w = 1.15, extra = '') => `<path d="${d}" fill="${f}" stroke="${line(c)}" stroke-width="${w}" stroke-linejoin="round"${extra}/>`;
const sl = (f, c, w1, w2 = w1, cut = 0) => P(arm(ARM1, w1, cut), f, c) + P(arm(ARM2, w2, cut), f, c);
const cuff = (c, w, a = 0.18) => {
	const col = mix(c, '#1b1416', a);
	return P(tube([[67.3, 272, w], [66, 285, w - 0.4]]), col, c) + P(tube([[163, 235, w], [153, 244, w - 0.4]]), col, c);
};
const buttons = (x, ys, c) => ys.map((y) => `<circle cx="${x}" cy="${y}" r="1.300" fill="${line(c)}"/>`).join('');

const TOPS = {
	shirt: (f, c) => ({
		body: P(torso(FIT, ['v', 20]), f, c) + fold('M120 130V236', c) + buttons(120, [140, 156, 172, 188], c),
		sleeves: sl(f, c, [7, 11, 9.5, 8.5, 7]) + cuff(c, 7.2, 0.08) + fold('M74 206l8-6M177 192l-10 1', c),
		top: P('M106 108l14 22-14 5-6-19zM134 108l-14 22 14 5 6-19z', mix(hexOf(f, c), '#ffffff', 0.12), c),
	}),
	blouse: (f, c) => ({
		body: P(torso(FIT, ['u', 14]), f, c) + fold('M112 126q2 16-2 30M128 126q-2 16 2 30M104 196l4-14M136 196l-4-14', c),
		sleeves: P(arm(ARM1, [8, 15, 16, 15, 6]), f, c) + P(arm(ARM2, [8, 15, 16, 14, 6]), f, c) + cuff(c, 6.5) + fold('M72 170q-4 40 0 78M80 180q2 34-6 70M172 168q12 18 2 48M160 172q12 16 8 44', c),
		top: '',
	}),
	tee: (f, c) => ({
		body: P(torso(BOXY.map(([x, y], i) => [i === 5 ? 87 : x + 1, i === 5 ? 244 : y]), ['u', 15]), f, c) + fold('M104 236q-4-12 0-26', c),
		sleeves: sl(f, c, [7, 11.5, 10, 8, 6.4]),
		top: `<path d="M106 111q2 16 14 16t14-16" fill="none" stroke="${line(c)}" stroke-width="3" opacity=".5"/>`,
	}),
	knit: (f, c) => ({
		body: P(torso(FIT, ['u', 3]), f, c) + fold('M104 150v50M112 140v62M128 140v62M136 150v50', c, 0.9),
		sleeves: sl(f, c, [7, 11.5, 9.500, 8.5, 7]) + cuff(c, 7.4, 0.12),
		top: P('M107 98q13 6 26 0l1.500 15q-14.500 8-29 0z', f, c) + fold('M112 101l-.5 14M120 102v15M128 101l.5 14', c, 0.8),
	}),
	hoodie: (f, c) => ({
		body: P(torso(BOXY, ['u', 14]), f, c) + P('M103 208h34l6 28h-46z', mix(hexOf(f, c), '#1b1416', 0.08), c) + P('M85 246q35 8 70 0v9q-35 8-70 0z', mix(hexOf(f, c), '#1b1416', 0.16), c),
		sleeves: sl(f, c, [8, 14, 13, 11.500, 8.5]) + cuff(c, 7.6),
		top: P('M104 104q-13 5-15 16 14 14 27 14l4-7 4 7q13 0 27-14-2-11-15-16-2 16-16 20-14-4-16-20z', mix(hexOf(f, c), '#1b1416', 0.1), c) + `<path d="M113 128v24M127 128v20" stroke="${mix(hexOf(f, c), '#ffffff', 0.6)}" stroke-width="1.600" stroke-linecap="round"/>`,
	}),
	over: (f, c) => ({
		body: P(torso([[105, 109], [90, 119], [81, 136], [82, 180], [81, 226], [84, 276]], ['v', 24], 6), f, c) + fold('M120 134V286M100 276q-4-20-1-46', c) + buttons(120, [150, 172, 194, 216, 238, 260], c) + P('M129 156h17v17l-8.500 4-8.500-4z', f, c, 0.9),
		sleeves: sl(f, c, [9, 15, 13.500, 12, 9]) + cuff(c, 8.6, 0.1),
		top: P('M105 107l15 26-15 6-8-21zM135 107l-15 26 15 6 8-21z', mix(hexOf(f, c), '#ffffff', 0.1), c),
	}),
	satin: (f, c) => ({
		body: P(torso(FIT, ['v', 22]), f, c) + `<path d="M98 140q10 30 6 60l5 2q6-34-3-62zM140 160q-8 20-6 40l4-2q0-18 6-34z" fill="#fff" opacity=".28"/>`,
		sleeves: P(arm(ARM1, [7, 12, 12, 14, 6]), f, c) + P(arm(ARM2, [7, 12, 12, 13, 6]), f, c) + cuff(c, 6.6, 0.1) + `<path d="M74 168q-4 36-4 70l4 1q0-36 5-70zM166 158q12 20 8 46l-4 0q2-24-8-42z" fill="#fff" opacity=".28"/>`,
		top: P('M106 108q-4 14 14 25l-3 9q-20-14-19-26zM134 108q4 14-14 25l3 9q20-14 19-26z', f, c) + P('M118 134q-10 24-7 50l8 3 3-50zM121 134q9 20 6 40l-7 2z', f, c),
	}),
};
/** Plain colour for collars when the fill is a pattern. */
function hexOf(f, c) {
	return f[0] === '#' ? f : c;
}

const BOTTOMS = {
	straight: (f, c) => ({ body: P(legs(15.500, 14, 12.500, 538), f, c) + fold('M104 270v262M137 270q8 130 11 262M100 214q2 12-6 20M140 214q-2 12 6 20', c) }),
	jean: (f, c) => ({
		body: P(legs(15.500, 12.500, 10.500, 520), f, c) + fold('M120 214v52M100 212q0 12-9 14M140 212q0 12 9 14M112 262q8 4 16 0', c) + P(`M${r1(legX[0](520) - 11.500)} 511h23v10h-23zM${r1(legX[1](520) - 11.500)} 509h23v10h-23z`, mix(hexOf(f, c), '#ffffff', 0.35), c),
	}),
	wide: (f, c) => ({ body: P(legs(16.500, 21, 27, 556), f, c) + fold('M103 230q-6 160-12 316M110 262q-4 130-2 282M137 230q12 150 24 314M130 262q8 130 10 282', c) }),
	jogger: (f, c) => ({
		body: P(legs(17, 16, 9, 522), f, c) + P(`M${r1(legX[0](520) - 8)} 514h16v14h-16zM${r1(legX[1](520) - 8)} 512h16v14h-16z`, mix(hexOf(f, c), '#1b1416', 0.2), c) + `<path d="M116 210q-3 14-5 22M124 210q3 12 4 24" fill="none" stroke="${mix(hexOf(f, c), '#ffffff', 0.7)}" stroke-width="1.500" stroke-linecap="round"/>`,
	}),
	pleat: (f, c) => {
		const top = [98, 142], bot = [66, 178], n = 9;
		let d = '';
		for (let i = 1; i < n; i++) d += `M${r1(top[0] + ((top[1] - top[0]) * i) / n)} 210L${r1(bot[0] + ((bot[1] - bot[0]) * i) / n)} 522`;
		let hem = '';
		for (let i = n; i >= 0; i--) hem += `L${r1(bot[0] + ((bot[1] - bot[0]) * i) / n)} ${i % 2 ? 530 : 522}`;
		return { body: P(`M98 203Q120 207 142 203Q149 230 153 260L178 522${hem}L87 260Q91 230 98 203Z`, f, c) + fold(d, c, 1.2) };
	},
	skirt: (f, c) => ({ body: P('M98 203Q120 207 142 203C150 236 160 330 186 508Q170 526 150 517Q134 508 118 519Q98 530 82 517Q66 510 54 508C80 330 90 236 98 203Z', f, c) + fold('M104 220q-6 130-24 296M116 220q2 150 2 298M136 220q8 140 16 296', c) }),
};
const band = (c, f) => P('M97.500 200q22.500 5 45 0l.6 9q-23 5-46.200 0z', mix(hexOf(f, c), '#1b1416', 0.14), c);

/** Front-open long pieces: two panels. x0 = inner edge at the chest, x1 = inner edge at the hem. */
const panels = (f, c, { sh = 86, w = 84, hem = 440, out = 78, x0 = 108, x1 = 98, ny = 109 }) => {
	const l = [[105, ny], [92, 118], [sh, 133], [w + 1, 170], [w, 210], [w - 2, 260]].filter((p) => p[1] < hem - 8);
	l.push([out, hem]);
	const inn = [[x1, hem + 4], ...(hem > 280 ? [[x0 - 3, 260]] : []), [x0, 170], [105, ny]];
	const side = (m) => {
		const a = l.map(([x, y]) => [m ? 240 - x : x, y]), b = inn.map(([x, y]) => [m ? 240 - x : x, y]);
		return P(`${M(a[0])}${curve(a)}${L(b[0])}${curve(b)}Z`, f, c);
	};
	return side(0) + side(1);
};
const lapel = (f, c, y = 172, w = 0) => P(`M105 107L${108} ${y}L${98 - w} ${y - 26}L${101 - w} ${y - 32}L${94 - w} ${y - 36}Q95 118 105 107ZM135 107L132 ${y}L${142 + w} ${y - 26}L${139 + w} ${y - 32}L${146 + w} ${y - 36}Q145 118 135 107Z`, mix(hexOf(f, c), '#ffffff', 0.09), c);
/** The inside of an open coat, seen behind the legs. */
const lining = (c, hem, out) => `<path d="M94 210L${out + 4} ${hem - 6}H${236 - out}L146 210z" fill="${mix(c, '#1b1416', 0.42)}"/>`;

const COATS = {
	blazer: (f, c) => ({
		body: panels(f, c, { sh: 83, w: 85, hem: 268, out: 82, x0: 109, x1: 103 }) + fold('M86 232h15M139 232h15M94 160q4 30 0 60M146 160q-4 30 0 60', c) + buttons(107, [196, 214], c),
		sleeves: sl(f, c, [9, 13, 11, 9.500, 8.2]) + fold('M62 276l9 1M158 247l-6-9', c), top: lapel(f, c, 190),
	}),
	coat: (f, c) => ({
		back: lining(c, 452, 72),
		body: panels(f, c, { sh: 81, w: 81, hem: 452, out: 70, x0: 108, x1: 97 }) + fold('M80 262l16 3M160 262l-16 3M92 290q-4 80-8 158M148 290q4 80 8 158', c) + buttons(104, [206, 232], c),
		sleeves: sl(f, c, [10, 15, 13, 11.500, 10]) + cuff(c, 9.6, 0.12), top: lapel(f, c, 186, 4),
	}),
	denim: (f, c) => ({
		body: panels(f, c, { sh: 84, w: 86, hem: 226, out: 87, x0: 110, x1: 107 }) + fold('M87 150l21 2M153 150l-21 2M96 152l-2 70M144 152l2 70', c) + P('M91 156h12v10l-6 3-6-3zM137 156h12v10l-6 3-6-3z', f, c, 0.9) + P('M87 220q10 4 20 4v8q-12 0-21-4zM153 220q-10 4-20 4v8q12 0 21-4z', mix(hexOf(f, c), '#1b1416', 0.12), c) + buttons(108, [170, 188, 206], c),
		sleeves: sl(f, c, [9, 13, 11, 9.500, 8]) + cuff(c, 8, 0.12), top: P('M105 106l5 24-14 6-7-17zM135 106l-5 24 14 6 7-17z', mix(hexOf(f, c), '#ffffff', 0.12), c),
	}),
	trench: (f, c) => ({
		back: lining(c, 420, 70),
		body: panels(f, c, { sh: 82, w: 86, hem: 420, out: 68, x0: 107, x1: 96 }) + fold('M84 152q14 8 24 4M156 152q-14 8-24 4M88 262q-6 80-10 152M152 262q6 80 10 152', c) + buttons(101, [168, 186, 236, 262], c) + P('M85.500 206l22 3v8l-22-3zM154.500 206l-22 3v8l22-3z', mix(hexOf(f, c), '#1b1416', 0.16), c) + P('M106 212l-4 40-7-1 4-39z', mix(hexOf(f, c), '#1b1416', 0.16), c),
		sleeves: sl(f, c, [10, 14, 12, 10.500, 9]) + P(tube([[68.300, 262, 9.800], [67.600, 268, 9.600]]), mix(hexOf(f, c), '#1b1416', 0.2), c) + P(tube([[168, 229, 10], [164, 234, 9.800]]), mix(hexOf(f, c), '#1b1416', 0.2), c), top: lapel(f, c, 170, 5),
	}),
	cardigan: (f, c) => ({
		body: panels(f, c, { sh: 83, w: 82, hem: 300, out: 80, x0: 107, x1: 102 }) + fold('M88 150v144M95 142v152M152 150v144M145 142v152', c, 0.8) + P('M81 290q11 5 21 4v10q-12 0-22-4zM159 290q-11 5-21 4v10q12 0 22-4z', mix(hexOf(f, c), '#1b1416', 0.14), c) + buttons(104, [200, 222, 244, 266], c),
		sleeves: sl(f, c, [10, 14.500, 13.500, 13, 9]) + cuff(c, 8.6, 0.14), top: `<path d="M105 109q3 50 1 188M135 109q-3 50-1 188" fill="none" stroke="${mix(hexOf(f, c), '#1b1416', 0.22)}" stroke-width="4.500"/>`,
	}),
};

const LONG = {
	open: (f, c) => ({
		back: lining(c, 446, 70),
		body: panels(f, c, { sh: 83, w: 83, hem: 446, out: 66, x0: 107, x1: 92 }) + fold('M92 230q-6 110-14 210M148 230q6 110 14 210M99 180q0 130-10 262M141 180q0 130 10 262', c),
		sleeves: sl(f, c, [9, 13, 12, 12, 10.500]), top: `<path d="M105 109q3 60 0 130q-4 100-12 210M135 109q-3 60 0 130q4 100 12 210" fill="none" stroke="${mix(hexOf(f, c), '#1b1416', 0.2)}" stroke-width="3"/>`,
	}),
	belted: (f, c) => ({
		body: P('M105 109C96 114 86 120 85 134C86 160 94 180 97 205C92 240 78 340 66 432Q120 448 174 432C162 340 148 240 143 205C146 180 154 160 155 134C154 120 144 114 135 109L120 134Z', f, c) + fold('M120 134C124 200 128 320 130 440M104 226q-8 100-20 206M138 226q10 100 20 206M100 180l8 18M140 180l-8 18', c) + buttons(126, [152, 172], c),
		sleeves: sl(f, c, [9, 13, 11, 9.500, 8.500]) + cuff(c, 8.4, 0.1),
		top: P('M105 107l15 27-10 8-15-24zM135 107l-15 27 10 8 15-24z', mix(hexOf(f, c), '#ffffff', 0.1), c) + P('M95.500 199q24.500 6 49 0l.8 10q-25 6-50.600 0z', mix(hexOf(f, c), '#1b1416', 0.28), c) + P('M126 205l10 44-7 2-9-44z', mix(hexOf(f, c), '#1b1416', 0.28), c),
	}),
	suzani: (f, c) => {
		const lt = rgb(c).reduce((a, b) => a + b) > 480, g = lt ? '#8e2f33' : '#e9bf5c', g2 = lt ? '#1f6453' : '#f2e2c4';
		const rosette = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="6" fill="${g}"/><circle r="3.800" fill="${g2}"/><circle r="1.800" fill="${g}"/><path d="M0-9v3M0 6v3M-9 0h3M6 0h3M-6.300-6.300l2 2M4.300 4.300l2 2M-6.300 6.300l2-2M4.300-4.300l2-2" stroke="${g}" stroke-width="1.300" stroke-linecap="round"/></g>`;
		return {
			back: lining(c, 440, 62),
			body: panels(f, c, { sh: 83, w: 82, hem: 440, out: 58, x0: 107, x1: 91 }) + [[80, 408, 1.1], [76, 372, 0.8], [160, 408, 1.1], [164, 372, 0.8], [93, 158, 0.75], [147, 158, 0.75]].map((a) => rosette(...a)).join('') + `<path d="M60 428q16 6 31 6M180 428q-16 6-31 6" stroke="${g}" stroke-width="3" fill="none"/>`,
			sleeves: P(arm(ARM1, [9, 14, 14, 16, 16]), f, c) + P(arm(ARM2, [9, 14, 14, 15, 14]), f, c) + `<path d="M52 279l28 4M166 253l-20-20" stroke="${g}" stroke-width="3.500"/><path d="M53 274l28 4M170 249l-20-20" stroke="${g2}" stroke-width="1.200"/>`,
			top: `<path d="M105 109q3 60 0 130q-4 100-12 204M135 109q-3 60 0 130q4 100 12 204" fill="none" stroke="${g}" stroke-width="5"/><path d="M105 109q3 60 0 130q-4 100-12 204M135 109q-3 60 0 130q4 100 12 204" fill="none" stroke="${g2}" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"/>`,
		};
	},
	maxi: (f, c) => ({
		body: P('M106 109C96 114 87 120 87 134C88 160 95 180 98 204C94 250 74 420 58 526Q90 542 120 532Q150 544 182 526C166 420 146 250 142 204C145 180 152 160 153 134C153 120 144 114 134 109Q120 126 106 109Z', f, c) + fold('M106 216q-8 160-24 312M118 216q2 160 0 316M134 216q10 160 26 312M58 440q60 20 124 0', c) + fold('M98 204q22 6 44 0', c, 1.600),
		sleeves: P(arm(ARM1, [8, 13, 12, 13, 7]), f, c) + P(arm(ARM2, [8, 13, 12, 12, 7]), f, c) + cuff(c, 7, 0.1),
		top: P('M105 105q15 13 30 0l2 9q-17 13-34 0z', mix(hexOf(f, c), '#ffffff', 0.12), c),
	}),
	evening: (f, c) => ({
		body: P('M106 109C96 114 88 120 88 134C89 160 96 180 98 204C93 240 90 300 88 360C84 440 66 510 48 548Q90 560 130 548Q170 560 190 544C164 500 156 430 152 360C150 300 147 240 142 204C144 180 151 160 152 134C152 120 144 114 134 109Q120 124 106 109Z', f, c)
			+ `<path d="M100 150q-2 30 4 56-10 120-22 330l8 2q14-190 20-330-8-30-4-58z" fill="#fff" opacity=".2"/>` + fold('M142 204q-26 14-46 8M142 206q-22 24-50 26M142 208q-14 40-52 48M142 210q10 180 24 336M130 250q4 160 0 298', c),
		sleeves: P(arm(ARM1, [7, 11, 9.500, 8, 6.600]), f, c) + P(arm(ARM2, [7, 11, 9.500, 8, 6.600]), f, c),
		top: P('M106 106C92 112 80 120 74 142C68 170 64 200 60 226Q84 232 100 206Q112 180 120 150Q128 180 140 206Q160 226 186 214C184 180 172 150 164 138C158 120 148 112 134 106Q120 124 106 106Z', mix(hexOf(f, c), '#ffffff', 0.14), c, 1, ' fill-opacity=".62"') + `<path d="M120 148l3.500 6-3.500 6-3.500-6z" fill="#e9cf8a" stroke="#8a6a2a" stroke-width=".8"/>`,
	}),
	pinafore: (f, c) => ({
		body: P('M99 116L104 150Q120 158 136 150L141 116L148 118C149 140 147 175 145 204C150 260 166 410 175 522Q120 540 65 522C74 410 90 260 95 204C93 175 91 140 92 118Z', f, c) + fold('M104 270q-8 130-18 254M136 270q8 130 18 254M95 204q25 7 50 0', c) + P('M104 236h32v28q-16 9-32 0z', f, c, 0.9) + `<circle cx="102" cy="144" r="2.200" fill="#e2c06a" stroke="#7a5a20" stroke-width=".7"/><circle cx="138" cy="144" r="2.200" fill="#e2c06a" stroke="#7a5a20" stroke-width=".7"/>`,
	}),
};

/* ---------- shoes: drawn at the origin (ankle), toe down; the right one is mirrored ---------- */
const SHOES = {
	sneaker: (c) => P('M-8-4Q0-1 8-4L9 10Q14 26 9 34Q0 39-9 34Q-14 26-9 10Z', hex(c), hex(c)) + `<path d="M-10.500 27Q-10 38 0 38T10.500 27Q0 33-10.500 27Z" fill="#f7f4ee" stroke="#4b4e54" stroke-width=".9"/><path d="M-4.500 5L4.500 8M4.500 5L-4.500 8M-5 12l10 3M5 12l-10 3M-5 19l10 2" stroke="${D.colors[c][3] >= 3 ? '#4b4e54' : '#f7f4ee'}" stroke-width="1.300" stroke-linecap="round"/>`,
	boot: (c) => P('M-10-30Q0-26 10-30L10 6Q14 24 8 36Q0 40-8 36Q-14 24-10 6Z', hex(c), hex(c)) + `<path d="M-10.500 32Q0 40 10.500 32L9 39Q0 43-9 39Z" fill="${mix(hex(c), '#1b1416', 0.5)}"/>` + fold('M-6-20l1 20M6-20l-1 20M-8 14Q0 18 8 14', hex(c)),
	loafer: (c) => P('M-8 2Q-9 14-10 22Q-9 36 0 38Q9 36 10 22Q9 14 8 2Q6 12 0 13Q-6 12-8 2Z', hex(c), hex(c)) + P('M-9 16Q0 11 9 16L8.500 22Q0 17-8.500 22Z', mix(hex(c), '#ffffff', 0.18), hex(c), 0.9) + `<path d="M-3 17.500h6" stroke="#e2c06a" stroke-width="1.800" stroke-linecap="round"/>`,
	heel: (c) => `<path d="M5 6L11 36L8.500 36.500L3 12Z" fill="${mix(hex(c), '#1b1416', 0.35)}"/>` + P('M-7.500 6Q-7 24-3 38Q0 43 3 38Q7 24 7.500 6Q5 20 0 21Q-5 20-7.500 6Z', hex(c), hex(c)) + `<path d="M-6.500 2Q0 6 6.500 2" fill="none" stroke="${hex(c)}" stroke-width="2"/>`,
	flat: (c) => P('M-8 7Q-10 20-9 27Q-7 37 0 38Q7 37 9 27Q10 20 8 7Q7 21 0 22Q-7 21-8 7Z', hex(c), hex(c)) + `<path d="M0 25l-5-3v6zM0 25l5-3v6z" fill="${mix(hex(c), '#1b1416', 0.3)}"/>`,
	sandal: (c) => `<path d="M-9 28Q-8 40 0 40T9 28Q9 20 7 10H-7Q-9 20-9 28Z" fill="${mix(hex(c), '#1b1416', 0.5)}"/>` + `<path d="M-7 4Q-8.500 24-7 31Q0 38 7 31Q8.500 24 7 4Z" fill="var(--sk)"/>` + P('M-9 24Q0 17 9 24L8.600 30Q0 23-8.600 30Z', hex(c), hex(c), 0.9) + P('M-8 4Q0 9 8 4L8 8.500Q0 13-8 8.500Z', hex(c), hex(c), 0.9),
};

/* ---------- bags; `hand` ones hang from ARM1's hand (66, 306) ---------- */
const BAGS = {
	hand: (c) => ({ front: `<path d="M54 342Q54 304 66 304T78 342" fill="none" stroke="${line(hex(c))}" stroke-width="3.400"/>` + P('M42 340h48l5 40q-29 5-58 0z', hex(c), hex(c)) + P('M42 340h48l1 10q-25 12-50 0z', mix(hex(c), '#1b1416', 0.16), hex(c)) + '<path d="M62 354h8v7h-8z" fill="#e2c06a" stroke="#7a5a20" stroke-width=".8"/>' }),
	tote: (c) => ({ front: `<path d="M52 334Q55 303 66 303T80 334" fill="none" stroke="${mix(hex(c), '#1b1416', 0.25)}" stroke-width="3.600"/>` + P('M38 332h56l-3 66q-25 5-50 0z', hex(c), hex(c)) + `<path d="M66 352c-7 2-9 10-5 16 4-2 7-8 5-16zM66 352c7 2 9 10 5 16-4-2-7-8-5-16zM66 360v24" fill="none" stroke="${line(hex(c))}" stroke-width="1.500"/>` }),
	shoulder: (c) => ({ front: `<path d="M94 119Q70 180 62 236" fill="none" stroke="${mix(hex(c), '#1b1416', 0.3)}" stroke-width="2.800"/>` + P('M44 236Q66 228 90 238Q92 264 82 272Q64 278 48 270Q40 258 44 236Z', hex(c), hex(c)) + P('M44 236Q66 228 90 238Q86 256 67 257Q48 254 44 236Z', mix(hex(c), '#1b1416', 0.14), hex(c)) + '<circle cx="67" cy="255" r="2.600" fill="#e2c06a" stroke="#7a5a20" stroke-width=".8"/>', over: 1 }),
	cross: (c) => ({ front: `<path d="M97 118Q124 180 150 254" fill="none" stroke="${mix(hex(c), '#1b1416', 0.3)}" stroke-width="2.600"/>` + P('M134 256h36q2 24-3 32-15 5-30 0-5-8-3-32z', hex(c), hex(c)) + P('M134 256h36q0 10-2 15-16 6-32 0-2-5-2-15z', mix(hex(c), '#1b1416', 0.14), hex(c)) + '<path d="M149 268h6v6h-6z" fill="#e2c06a" stroke="#7a5a20" stroke-width=".8"/>' }),
	clutch: (c) => ({ front: P('M40 292L92 298L89 324L37 318Z', hex(c), hex(c)) + P('M40 292L92 298L64 313Z', mix(hex(c), '#ffffff', 0.14), hex(c)) + '<circle cx="64.500" cy="312" r="2.600" fill="#e2c06a" stroke="#7a5a20" stroke-width=".8"/>' }),
	back: (c) => ({ back: P('M80 128Q120 108 160 128Q172 170 164 226Q120 240 76 226Q68 170 80 128Z', hex(c), hex(c)), front: P('M98 114Q89 150 90 192L96 193Q96 150 105 113ZM142 114Q151 150 150 192L144 193Q144 150 135 113Z', hex(c), hex(c), 1) }),
};

/* ---------- head ---------- */
const FACE = 'M102 62C101.500 80 108 92 114.500 96.500Q120 100 125.500 96.500C132 92 138.500 80 138 62C137 46 130 40 120 40S103 46 102 62Z';
const face = (sk, hc) => {
	const s2 = mix(sk, '#7a3b2a', 0.32), ink = '#2a1c1c', brow = mix(hc, '#2a1c1c', 0.7);
	const eye = (m) => `<g transform="${m ? 'matrix(-1 0 0 1 240 0)' : ''}"><path d="M106.800 69.300Q110.500 65.600 115.600 69Q111.500 72 106.800 69.300Z" fill="#fff"/><circle cx="111.400" cy="68.900" r="2" fill="${ink}"/><path d="M105.300 68.600Q110.500 64.500 116 69" fill="none" stroke="${ink}" stroke-width="1.500" stroke-linecap="round"/><path d="M105.600 68.700l-2.200-1.500" stroke="${ink}" stroke-width="1.200" stroke-linecap="round"/><path d="M105.400 62.600Q110 59.600 115.800 61.900" fill="none" stroke="${brow}" stroke-width="1.700" stroke-linecap="round"/></g>`;
	return `<path d="${FACE}" fill="${sk}"/><path d="M104 78q4 13 11 18.500Q120 100 125.500 96.500" fill="none" stroke="${s2}" stroke-width="1" opacity=".7"/>${eye(0)}${eye(1)}<path d="M121 71.500q2.200 6-.8 7.200" fill="none" stroke="${s2}" stroke-width="1.200" stroke-linecap="round"/><ellipse cx="107.500" cy="78" rx="3.600" ry="2.200" fill="#c9503f" opacity=".16"/><ellipse cx="132.500" cy="78" rx="3.600" ry="2.200" fill="#c9503f" opacity=".16"/><path d="M114.800 86.200Q118 84 120 85.100Q122 84 125.200 86.200Q120 91.200 114.800 86.200Z" fill="${mix(sk, '#a52f35', 0.62)}"/><path d="M114.800 86.200Q120 87.600 125.200 86.200" fill="none" stroke="${mix(sk, '#5c1a20', 0.75)}" stroke-width=".8"/>`;
};
/** Hair: back = behind the shoulders, front = around the face, over = lies on the clothes. Hidden lengths stay under a scarf. */
const HAIR = [
	(c, l) => ({ back: P('M99 60Q94 110 92 168Q100 174 108 170V60ZM141 60Q146 110 148 168Q140 174 132 170V60Z', c, c, 0.9), front: P('M120 39C104 36 97 48 99.500 74C102 62 110 52 120 45C130 52 138 62 140.500 74C143 48 136 36 120 39Z', c, c, 0.9) + fold('M120 40q-12 6-18 22M120 40q12 6 18 22', l, 0.8) }),
	(c, l) => ({ back: P('M99 60Q95 100 94 142Q101 147 108 143V60ZM141 60Q145 100 146 142Q139 147 132 143V60Z', c, c, 0.9), front: P('M120 36C103 35 97 48 99.500 76Q103 70 104 61Q120 66 136 61Q137 70 140.500 76C143 48 137 35 120 36Z', c, c, 0.9) + fold('M110 42q-2 10-1 20M116 41v23M124 41v23M130 42q2 10 1 20', l, 0.8) }),
	(c, l) => ({ back: P('M99 58Q84 84 92 106Q80 126 90 146Q82 164 94 184Q104 182 108 170V58ZM141 58Q156 84 148 106Q160 126 150 146Q158 164 146 184Q136 182 132 170V58Z', c, c, 0.9), front: P('M126 38C106 34 95 46 98.500 78Q105 74 105 62Q117 60 126 47Q133 52 136 62Q136 72 141.500 78C145 48 138 36 126 38Z', c, c, 0.9) + fold('M126 40q-12 12-24 16', l, 0.8), long: 1 }),
	(c, l) => ({ back: '', over: `<g>${Array.from({ length: 11 }, (_, i) => { const m = i % 2 ? 1 : -1, w = 9.5 - i * 0.28, y = 104 + i * 8; return P(`M${148 - m * 3} ${y}C${148 + m * w} ${y - 1} ${148 + m * (w + 1)} ${y + 9} ${148 + m * w * 0.5} ${y + 13}C${148} ${y + 18} ${148 - m * 5} ${y + 18} ${148 - m * 5} ${y + 13}C${148 - m * 1} ${y + 9} ${148 - m * 1} ${y + 5} ${148 - m * 3} ${y}Z`, i % 2 ? c : mix(c, '#ffffff', 0.06), c, 0.8); }).join('')}${P('M143 198q5 3 9 0q4 10-3 20q-8-8-6-20z', c, c, 0.9)}<path d="M142.500 198h10" stroke="#e2c06a" stroke-width="2.600"/></g>`, front: P('M113 39C100 38 97 52 99.500 76C102 64 107 54 113 46C124 50 134 58 140.500 76C143 50 134 36 113 39Z', c, c, 0.9) + fold('M113 40q14 4 24 20', l, 0.8) }),
	(c, l) => ({ back: P('M98 56Q90 84 95 106Q104 112 110 104V56ZM142 56Q150 84 145 106Q136 112 130 104V56Z', c, c, 0.9), front: P('M112 38C99 38 95 54 97.500 92Q104 92 104 78Q103 60 112 47Q126 52 135 64Q136 80 136 92Q142 92 142.500 90C146 52 138 34 112 38Z', c, c, 0.9) + fold('M112 40q14 4 24 20', l, 0.8) }),
	(c, l) => ({ back: `<g fill="${c}">${[[96, 62, 9], [92, 76, 10], [91, 92, 11], [93, 108, 10], [144, 62, 9], [148, 76, 10], [149, 92, 11], [147, 108, 10], [98, 118, 8], [142, 118, 8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`, front: `<g fill="${c}">${[[101, 54, 6], [107, 47, 6.500], [114, 43, 6.500], [121, 42, 6.500], [128, 44, 6.500], [134, 49, 6], [139, 56, 5.500], [100, 63, 4.500], [140, 64, 4.500], [104, 58, 4.500], [136, 58, 4.500], [112, 50, 5], [120, 49, 4.500], [128, 50, 4.500]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>` + fold('M104 50q4-4 8 0t8-2 8 2 8 4M98 72q-6 4-2 10M142 72q6 4 2 10', l, 0.8) }),
];

const HEADS = {
	shawl: (f, c) => ({
		scarf: 1,
		back: P('M98 60Q86 100 78 132Q120 150 162 132Q154 100 142 60Z', mix(hexOf(f, c), '#1b1416', 0.3), c),
		over: P('M120 30C100 29 91 44 91.500 66C92 90 86 106 76 124C70 140 74 150 84 154C98 158 108 150 113 138C117 128 112 116 106 106C100 94 98 80 99 66C100 50 108 43 120 43S140 50 141 66C142 80 140 94 134 106C130 114 128 124 132 134C140 146 156 150 162 140C166 130 156 112 151 98C148 88 148.500 78 148.500 66C149 44 140 29 120 30Z', f, c)
			+ P('M112 112C120 130 146 134 163 136C170 146 160 156 146 156C128 156 108 148 100 134C98 124 104 116 112 112Z', f, c) + P('M138 152C146 176 148 210 144 262Q134 268 123 262C127 220 124 184 116 150Z', f, c)
			+ fold('M97 58q3-16 14-22M143 58q-3-16-14-22M106 130q18 16 46 16M134 162q4 40 0 98', c) + `<path d="M124 263v6M128 264v6M132 265v6M136 265v6M140 264v6M143 262v6" stroke="${line(c)}" stroke-width="1.100"/>`,
	}),
	knot: (f, c) => ({
		scarf: 1,
		back: P('M98 60Q88 96 82 124Q120 140 158 124Q152 96 142 60Z', mix(hexOf(f, c), '#1b1416', 0.3), c),
		over: P('M120 30C100 29 91 44 92 66C92.500 86 98 98 108 106L97 112C86 122 82 132 82 142L120 172L158 142C158 132 154 122 143 112L132 106C142 98 147.500 86 148 66C149 44 140 29 120 30ZM120 43C132 43 140 50 141 66C141.500 82 134 96 120 103C106 96 98.500 82 99 66C100 50 108 43 120 43Z', f, c, 1.15, ' fill-rule="evenodd"')
			+ fold('M97 58q3-16 14-22M143 58q-3-16-14-22M92 134q16-4 24-16M148 134q-16-4-24-16', c) + P('M114 106q6-5 12 0l3 8q-9 7-18 0z', f, c) + P('M113 113Q100 128 98 152L108 156Q114 134 120 117ZM127 113Q140 128 143 148L133 154Q126 134 120 117Z', f, c),
	}),
	turban: (f, c) => ({ over: P('M97.500 64C92 46 98 26 120 25S148 46 142.500 64C138 54 130 49 120 49S102 54 97.500 64Z', f, c) + fold('M99 56C104 40 116 34 128 48M141 56C136 40 124 34 112 48M103 34q16-8 34 0', c, 1.3) + P('M113 33q7-6 14 0l-1.500 17q-5.500 4-11 0z', mix(hexOf(f, c), '#ffffff', 0.12), c) + '<circle cx="120" cy="41" r="2.500" fill="#e9cf8a" stroke="#8a6a2a" stroke-width=".8"/>' }),
	beanie: (f, c) => ({ over: `<circle cx="120" cy="17" r="8" fill="${mix(hexOf(f, c), '#ffffff', 0.35)}" stroke="${line(c)}" stroke-width="1"/>` + P('M98 54C96 32 106 21 120 21S144 32 142 54Z', f, c) + P('M96.500 45Q120 38 143.500 45L143 58Q120 50 97 58Z', mix(hexOf(f, c), '#1b1416', 0.13), c) + fold('M103 45v10M110 43v10M117 42v10M124 42v10M131 43v10M138 45v10', c, 0.9) }),
	beret: (f, c) => ({ over: P('M99 53C84 50 82 34 100 27C122 18 150 24 150 38C150 47 145 51 141 52Q120 42 99 53Z', f, c) + fold('M92 42q24-14 52-6', c) + `<path d="M121 22l1.500-6" stroke="${line(c)}" stroke-width="2.400" stroke-linecap="round"/>` }),
	brim: (f, c) => ({ over: P('M104 47C102 28 106 18 113 18Q120 22 127 18C134 18 138 28 136 47Z', f, c) + P('M104 40Q120 46 136 40L136.500 48Q120 54 103.500 48Z', mix(hexOf(f, c), '#1b1416', 0.55), c, 0.8) + P('M74 49C90 42 104 46 120 47S150 42 166 49C156 59 138 56 120 56S84 59 74 49Z', f, c) }),
	cap: (f, c) => ({ over: P('M99 54C97 32 108 23 120 23S143 32 141 54Z', f, c) + fold('M120 24v24M110 26q-5 10-5 24M130 26q5 10 5 24', c) + `<circle cx="120" cy="23" r="1.900" fill="${line(c)}"/>` + P('M97 53Q120 40 143 53Q150 60 147 64Q120 52 93 64Q90 60 97 53Z', mix(hexOf(f, c), '#1b1416', 0.16), c) }),
};

/* ---------- accessories ---------- */
const gold = (c) => [mix(hex(c), '#ffffff', 0.1), line(hex(c))];
const ACC = {
	sun: (c) => ({ face: `<path d="M104 65.500h13.500l-1 7q-1.500 4.500-6 4.500t-6-4.500zM122.500 65.500H136l-.5 7q-1.500 4.500-6 4.500t-6-4.500z" fill="${mix(hex(c), '#1b1416', 0.45)}" stroke="${line(hex(c))}" stroke-width="1.300" stroke-linejoin="round"/><path d="M117 67.500q3-2 6 0M104 66.500l-4-1M136 66.500l4-1" fill="none" stroke="${line(hex(c))}" stroke-width="1.600"/><path d="M107 67.500l5 0-3.500 6zM125.500 67.500l5 0-3.500 6z" fill="#fff" opacity=".25"/>` }),
	glasses: (c) => ({ face: `<g fill="#ffffff" fill-opacity=".22" stroke="${mix(hex(c), '#1b1416', 0.25)}" stroke-width="1.600"><circle cx="110.800" cy="69.500" r="6.600"/><circle cx="129.200" cy="69.500" r="6.600"/><path d="M117.300 68.500q2.700-1.800 5.400 0M104.200 68.500l-3.400-1.200M135.800 68.500l3.400-1.200" fill="none"/></g>` }),
	ear: (c) => ({ face: [101, 139].map((x) => `<g fill="${gold(c)[0]}" stroke="${gold(c)[1]}" stroke-width=".9"><circle cx="${x}" cy="82" r="1.900"/><path d="M${x} 84q4.500 7 0 11q-4.500-4 0-11z"/></g>`).join('') }),
	neck: (c) => ({ chest: `<path d="M106 112Q108 152 120 176Q132 152 134 112" fill="none" stroke="${gold(c)[1]}" stroke-width="2.400" stroke-dasharray=".1 3.600" stroke-linecap="round"/><path d="M120 175l6 8-6 10-6-10z" fill="${gold(c)[0]}" stroke="${gold(c)[1]}" stroke-width="1"/>` }),
	watch: (c) => ({ wrist: P(tube([[66.400, 281, 6.800], [65.800, 287, 6.600]]), hex(c), hex(c), 0.9) + '<circle cx="64" cy="284" r="4.200" fill="#fdf8ec" stroke="#4b4e54" stroke-width="1.300"/><path d="M64 281.600v2.600l1.600 1" stroke="#25252a" stroke-width=".8" fill="none"/>' }),
	belt: (c) => ({ waist: P('M96.500 199q23.500 6 47 0l.6 9.500q-24 6-48.200 0z', hex(c), hex(c)) + '<path d="M114 201.500h12v9h-12z" fill="none" stroke="#e2c06a" stroke-width="2.200"/>' }),
	gloves: () => ({}),
	pin: (c) => ({ pin: `<g transform="translate(101 146)" stroke="${line(hex(c))}" stroke-width=".7"><path d="M0 4q-1 8-4 12M0 6q3 2 5 6" fill="none" stroke="#4c6b46" stroke-width="1.500"/><g fill="${hex(c)}"><circle cy="-4" r="3.600"/><circle cx="4" cy="-1" r="3.600"/><circle cx="2.500" cy="3.500" r="3.600"/><circle cx="-2.500" cy="3.500" r="3.600"/><circle cx="-4" cy="-1" r="3.600"/></g><circle r="2.200" fill="#e9cf8a"/></g>` }),
};
const hand1 = (f, c) => P('M61.500 283Q60 292 61 299Q62 309 65.500 312Q70 309 71 299Q72.500 292 70.500 283Z', f, c, 0.9) + fold('M65 300v8M68 299v7', c, 0.8);
const hand2 = (f, c) => P('M160 236Q150 238 143 246Q136 254 139 257Q146 258 152 252Q159 248 163 243Z', f, c, 0.9) + fold('M141 253l7-6M145 255l7-6', c, 0.8);

const FEET = [[104, 538, 5], [148, 535, -8]];
export const BOX = { all: '10 6 220 582', T: '44 92 152 206', O: '40 92 160 224', B: '46 192 148 364', D: '34 92 172 458', H: '66 8 108 164', S: '76 520 104 66', G: '26 284 80 122', face: '78 14 84 104', skin: '92 30 56 76' };
const ZOOM_H = [0, 0, '80 14 80 60', '80 6 80 60', '74 10 84 54', '70 12 100 56', '78 14 84 60'];
const ZOOM_G = [0, 0, '34 176 66 108', '88 110 90 186', '26 280 78 58', '64 100 112 146'];
const ZOOM_A = ['90 52 60 34', '90 52 60 34', '88 66 64 44', '92 104 56 94', '46 264 40 40', '86 188 68 34', '46 270 40 48', '82 130 38 40'];

/** Layers of a look, back to front. Missing slots are simply not drawn (used for the tray pictures). */
function layers(l) {
	const defs = [];
	const make = (lib, key, x) => {
		const [f, d] = fabric(x.c, x.p || 0);
		if (d) defs.push(d);
		return lib[key](f, hex(x.c));
	};
	const row = (s) => (l[s] ? D[s][l[s].i][0] : null);
	const T = l.T && make(TOPS, row('T'), l.T), O = l.O && make(COATS, row('O'), l.O), G = l.G && BAGS[row('G')](l.G.c), H = l.H && make(HEADS, row('H'), l.H), Dr = l.D && make(LONG, row('D'), l.D);
	const acc = Object.assign({}, ...(l.A || []).map((a) => ACC[D.A[a.i][0]](a.c)));
	const openLong = l.D && (row('D') === 'open' || row('D') === 'suzani');
	const glove = (l.A || []).find((a) => D.A[a.i][0] === 'gloves');
	const person = l.skin !== undefined;
	const sk = person ? D.skins[l.skin] : '#dcc7b2';
	const skl = mix(sk, '#5c2a1e', 0.55);
	const hc = person ? D.hairColors[l.hc] : '#444';
	const hair = person ? HAIR[l.hair](hc, mix(hc, '#ffffff', 0.35)) : {};
	const tucked = l.T && ![2, 4, 5].includes(l.T.i);
	const o = [];
	if (G && G.back) o.push(G.back);
	if (person && hair.back && !(H && H.scarf)) o.push(hair.back);
	if (H && H.back) o.push(H.back);
	if (O && O.back) o.push(O.back);
	if (openLong) o.push(Dr.back);
	if (person) o.push(FEET.map(([x, y]) => `<path d="${tube([[x, 490, 7], [x, y + 10, 5.500], [x, y + 24, 6]])}" fill="${sk}" stroke="${skl}" stroke-width=".8"/>`).join(''));
	if (l.S) o.push(FEET.map(([x, y, a], k) => `<g transform="translate(${x} ${y}) rotate(${a})${k ? ' scale(-1 1)' : ''}">${SHOES[row('S')](l.S.c)}</g>`).join(''));
	if (person) o.push(`<path d="M112 84Q113 102 108 112L120 142L132 112Q127 102 128 84Z" fill="${sk}"/><path d="M112.500 95Q120 103 127.500 95L127.200 99Q120 108 112.200 101Z" fill="${mix(sk, '#7a3b2a', 0.28)}"/>`);
	const bottom = () => {
		if (!l.B) return;
		const [f, d] = fabric(l.B.c, l.B.p || 0);
		if (d) defs.push(d);
		o.push(BOTTOMS[row('B')](f, hex(l.B.c)).body + band(hex(l.B.c), f));
	};
	if (tucked) o.push(T.body);
	bottom();
	if (T && !tucked) o.push(T.body);
	if (T) o.push(T.top);
	const armed = (l.D && Dr.sleeves) || O; // something with its own sleeves covers the ones below
	if (Dr && !openLong) {
		if (!Dr.sleeves) o.push(Dr.body);
		else o.push(Dr.body + Dr.top);
	}
	if (acc.waist) o.push(acc.waist);
	if (acc.chest) o.push(acc.chest);
	if (openLong) o.push(Dr.body + Dr.top);
	if (O) o.push(O.body + O.top);
	if (G && G.front && row('G') === 'cross') o.push(G.front);
	const gc = glove ? hex(glove.c) : sk;
	const gl = glove ? line(gc) : skl;
	if (person || glove) o.push(hand2(gc, glove ? gc : gl));
	if (G && G.front && row('G') !== 'cross' && row('G') !== 'back' && !G.over) o.push(G.front);
	if (person || glove) o.push(hand1(gc, glove ? gc : gl));
	if (O) o.push(O.sleeves);
	else if (Dr && Dr.sleeves) o.push(Dr.sleeves);
	else if (T && !armed) o.push(T.sleeves);
	if (glove) o.push(P(tube([[67.500, 270, 8.500], [66, 287, 7.800]]), gc, gc) + P(tube([[166, 231, 8.800], [153, 245, 7.800]]), gc, gc));
	if (acc.wrist) o.push(acc.wrist);
	if (G && G.front && (row('G') === 'back' || G.over)) o.push(G.front);
	if (person) {
		o.push(face(sk, hc) + hair.front);
		if (hair.over) o.push(H && H.scarf ? '' : hair.over);
	}
	if (acc.face && !(H && H.scarf)) o.push(acc.face);
	if (H) o.push(H.over);
	if (acc.face && H && H.scarf) o.push(acc.face);
	if (acc.pin) o.push(acc.pin);
	return { defs: defs.join(''), body: o.join(''), sk };
}

export function figure(l, { zoom = 'all', cls = '', shadow = zoom === 'all', back = '' } = {}) {
	const y = layers(l);
	const box = zoom === 'H' && l.skin === undefined && ZOOM_H[l.H.i] ? ZOOM_H[l.H.i] : zoom === 'G' ? ZOOM_G[l.G.i] || BOX.G : zoom === 'A' ? ZOOM_A[l.A[0].i] : BOX[zoom];
	return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" viewBox="${box}" style="--sk:${y.sk}" aria-hidden="true" focusable="false">${y.defs ? `<defs>${y.defs}</defs>` : ''}${back}${shadow ? '<ellipse cx="128" cy="574" rx="62" ry="7" fill="#1b1416" opacity=".16"/>' : ''}${y.body}</svg>`;
}

/** A square of fabric for the pattern and colour buttons. */
export function swatch(c, p = 0) {
	const [f, d] = fabric(c, p);
	return `<svg viewBox="0 0 36 36" aria-hidden="true" focusable="false">${d ? `<defs>${d}</defs>` : ''}<path d="M0 0h36v36H0z" fill="${f}"/></svg>`;
}

/* ---------- places: 600 × 600, floor from y = 520, three tints of the theme colours ---------- */
const PLACES = {
	rain: (a, b, c) => `<path d="M0 150h110v370H0zM130 90h120v430H130zM430 60h100v460H430zM540 170h60v350h-60z" fill="${a}"/><path d="M150 120h22v30h-22zM190 120h22v30h-22zM150 180h22v30h-22zM190 240h22v30h-22zM452 100h20v28h-20zM486 160h20v28h-20zM30 190h24v30H30zM452 230h20v28h-20z" fill="${c}"/><g stroke="${b}" stroke-width="3" stroke-linecap="round">${Array.from({ length: 34 }, (_, i) => `<path d="M${(i * 97) % 600} ${(i * 61) % 480}l-8 30"/>`).join('')}</g><ellipse cx="130" cy="566" rx="80" ry="9" fill="${b}"/><ellipse cx="470" cy="552" rx="60" ry="7" fill="${b}"/>`,
	snow: (a, b, c) => `<path d="M-20 520L130 190L230 380L360 140L520 400L560 330L640 520Z" fill="${a}"/><path d="M130 190l34 66-22 14-16-16-22 18zM360 140l46 76-26 20-20-22-26 26-12-32z" fill="#fbf8f1"/><g fill="${c}">${Array.from({ length: 46 }, (_, i) => `<circle cx="${(i * 131) % 600}" cy="${(i * 73) % 520}" r="${2 + (i % 4)}"/>`).join('')}</g><path d="M0 520q150-26 300-8t300-6v94H0z" fill="${c}"/>`,
	desert: (a, b, c) => `<circle cx="470" cy="130" r="62" fill="${b}"/><path d="M60 520V230l12-10V130h64v90l12 10v290z" fill="${a}"/><path d="M80 142h8v66h-8zM96 142h8v66h-8zM112 142h8v66h-8z" fill="${c}"/><path d="M148 520V360q60-70 120 0v160zM420 520V320h130v200z" fill="${a}"/><path d="M455 520v-90q30-44 60 0v90z" fill="${c}"/><path d="M0 520q160-40 330-14t270-12v106H0z" fill="${b}"/>`,
	work: (a, b, c) => `<path d="M40 60h180v300H40zM380 60h180v300H380z" fill="${c}"/><path d="M40 210h180M130 60v300M380 210h180M470 60v300" stroke="${a}" stroke-width="7"/><path d="M60 330h40v-70h34v70h30v-110h36v140H60zM400 330h30v-90h40v90h40v-50h36v80H400z" fill="${b}"/><path d="M470 440h110v12H470zM484 452h8v68h-8zM560 452h8v68h-8z" fill="${a}"/><path d="M30 520q-10-90 34-120-4 60-10 120zM60 520q0-70 46-90-10 50-30 90z" fill="${a}"/>`,
	art: (a, b, c) => `<path d="M40 90h150v190H40zM410 70h150v130H410zM430 240h110v130H430z" fill="${c}" stroke="${a}" stroke-width="8"/><circle cx="96" cy="170" r="34" fill="${b}"/><path d="M120 130h50v120h-50z" fill="${a}"/><path d="M420 180q40-90 80-30t50-40v80H420z" fill="${b}"/><path d="M485 262l36 86h-72z" fill="${a}"/><path d="M30 440h140v14H30zM44 454h10v66H44zM146 454h10v66h-10z" fill="${a}"/>`,
	park: (a, b, c) => `<circle cx="480" cy="100" r="46" fill="${c}"/><path d="M80 520V330h20v190zM500 520V350h20v170z" fill="${a}"/><circle cx="90" cy="250" r="92" fill="${b}"/><circle cx="40" cy="310" r="56" fill="${b}"/><path d="M510 130q90 60 74 150t-74 110q-90-20-74-110t74-150z" fill="${b}"/><path d="M0 520q140-46 300-22t300-14v116H0z" fill="${a}"/><path d="M190 506q4-20 10 0M206 504q4-24 12 0M400 506q4-20 10 0" stroke="${b}" stroke-width="4" fill="none"/>`,
	home: (a, b, c) => `<path d="M50 70h150v190H50z" fill="${c}"/><path d="M125 70v190M50 165h150" stroke="${a}" stroke-width="6"/><path d="M30 60q40 100 20 220H26zM220 60q-40 100-20 220h24z" fill="${b}"/><path d="M480 60v90M440 150h80l24 60H416z" fill="${b}" stroke="${a}" stroke-width="5"/><path d="M400 400q0-30 30-30h120q30 0 30 30v90H400z" fill="${b}"/><path d="M384 430h30v80h-30zM566 430h30v80h-30zM400 480h180v30H400z" fill="${a}"/><path d="M60 560L540 560L590 596H10Z" fill="${b}"/><path d="M90 570h420l24 16H66z" fill="${c}"/>`,
	cafe: (a, b, c) => `<path d="M0 60h600v26H0z" fill="${a}"/><path d="M0 86h60l-6 44H0zM120 86h60l-2 44h-62zM240 86h60v44h-60zM360 86h60l6 44h-62zM480 86h60l8 44h-62z" fill="${b}"/><path d="M60 86h60l-4 44H54zM180 86h60v44h-62zM300 86h60l4 44h-64zM420 86h60l6 44h-60zM540 86h60v44h-52z" fill="${c}"/><path d="M30 180h150v200H30zM420 180h150v200H420z" fill="${c}"/><path d="M60 350q40-90 90 0M450 210h90M450 240h60" stroke="${b}" stroke-width="6" fill="none"/><path d="M430 440h140v10H430zM494 450h12v64h-12zM470 512h60v8h-60zM480 420h26v20h-26z" fill="${a}"/><path d="M506 424q12 0 8 10l-8 2" stroke="${a}" stroke-width="4" fill="none"/>`,
	sea: (a, b, c) => `<circle cx="450" cy="150" r="58" fill="${c}"/><path d="M0 330h600v200H0z" fill="${b}"/><path d="M90 330V200l70 116H96zM60 330h130l-24 26H84z" fill="${a}"/><path d="M20 390q30-14 60 0t60 0M340 370q30-14 60 0t60 0 60 0M400 430q30-14 60 0t60 0M60 450q30-14 60 0t60 0" stroke="${c}" stroke-width="5" fill="none"/><path d="M0 520q150-40 300-14t300-20v114H0z" fill="${c}"/><path d="M430 90q14-14 26 0 12-14 26 0M350 130q10-10 18 0 8-10 18 0" stroke="${a}" stroke-width="4" fill="none"/>`,
	city: (a, b, c) => `<path d="M428 520L452 120h-6l-4-8V60h14V20h8v40h14v52l-4 8h-6l24 400z" fill="${b}"/><path d="M0 260h90v260H0zM100 170h90v350h-90zM500 250h100v270H500zM410 340h80v180h-80z" fill="${a}"/><path d="M14 290h20v24H14zM50 290h20v24H50zM14 340h20v24H14zM116 200h20v24h-20zM152 200h20v24h-20zM152 250h20v24h-20zM116 300h20v24h-20zM520 280h22v24h-22zM560 330h22v24h-22zM520 380h22v24h-22z" fill="${c}"/><path d="M210 520V420q0-20 20-20h4" stroke="${a}" stroke-width="6" fill="none"/><path d="M0 540h600" stroke="${c}" stroke-width="6" stroke-dasharray="40 26"/>`,
	party: (a, b, c) => `<path d="M0 60q150 90 300 30t300 10" stroke="${a}" stroke-width="4" fill="none"/>${[[60, 88], [130, 108], [200, 112], [270, 100], [340, 80], [410, 72], [480, 78], [550, 92]].map(([x, y], i) => `<path d="M${x - 16} ${y}h32l-16 34z" fill="${i % 2 ? b : c}"/>`).join('')}<circle cx="90" cy="300" r="40" fill="${b}"/><circle cx="150" cy="250" r="34" fill="${c}"/><path d="M90 340q8 90-10 180M150 284q-10 120-30 236" stroke="${a}" stroke-width="3" fill="none"/><path d="M420 420h160l-14 100H434z" fill="${b}"/><path d="M450 380h40v40h-40zM500 360h50v60h-50z" fill="${a}"/><path d="M412 412h176v14H412z" fill="${c}"/>`,
};
/** Backdrop svg of a theme. */
export function scene(themeNo, cls = '') {
	const t = D.themes[themeNo];
	const [x, y, z] = t[4].map(hex);
	const paper = '#ece5d8';
	const wall = mix(paper, x, 0.16), floor = mix(paper, x, 0.42);
	return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" viewBox="0 0 600 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><path d="M0 0h600v600H0z" fill="${wall}"/><path d="M0 520h600v80H0z" fill="${floor}"/>${PLACES[t[5]](mix(wall, mix(x, '#4b4030', 0.3), 0.42), mix(wall, y, 0.36), mix(paper, z, 0.24))}<path d="M0 0h600v600H0z" fill="${wall}" opacity=".22"/></svg>`;
}
