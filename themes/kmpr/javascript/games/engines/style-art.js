/**
 * «استایل روز» — the doll and every garment as flat SVG, viewBox 0 0 240 440 (centre x = 120, feet at y ≈ 414).
 * About four and a half heads high: near enough to life to read the clothes, soft enough to be sweet. One pose, one skeleton
 * (ARM1, ARM2, LEGS); pieces only differ in widths and lengths, so any top fits any skirt. Nothing is under the clothes: skin
 * exists only for the face, neck, hands and ankles. Loose cuts on purpose; no waist, no curves.
 *
 *   figure(look, { zoom?: slot, cls?, mood? }) → svg string.   mood: 0 calm · 1 laughing · 2 not convinced · 3 surprised · 4 smiling   scene(theme) → backdrop string (style-places.js).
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
/** A piece from its left outline (neck → hem); the right side mirrors it. neck: ['v' | 'u', depth]. hem: sag in units. */
const torso = (left, neck = ['u', 8], hem = 3) => {
	const right = left.map(([x, y]) => [240 - x, y]).reverse();
	const [x0, y0] = left[0], e = left[left.length - 1];
	const nk = neck[0] === 'v' ? `L120 ${y0 + neck[1]}Z` : `Q${240 - x0 - 1} ${y0 + neck[1]} 120 ${y0 + neck[1]}Q${x0 + 1} ${y0 + neck[1]} ${x0} ${y0}Z`;
	return `${M(left[0])}${curve(left)}Q120 ${e[1] + hem * 2} ${240 - e[0]} ${e[1]}${curve(right)}${nk}`;
};

/* ---------- colours ---------- */
const PLUM = '#54365c'; // every line and shadow leans to it: nothing in this world is black
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
const hex = (c) => D.colors[c][1];
const line = (c) => mix(c, PLUM, rgb(c).reduce((a, b) => a + b) > 330 ? 0.5 : 0.62);
const dark = (c, t = 0.16) => mix(c, PLUM, t);
const pale = (c, t = 0.3) => mix(c, '#ffffff', t);
const fold = (d, c, w = 1.3) => `<path d="${d}" fill="none" stroke="${line(c)}" stroke-width="${r1(w * 1.15)}" stroke-linecap="round" stroke-linejoin="round" opacity=".34"/>`;
const shine = (d, o = 0.35, w = 3) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="${w > 3 ? r1(o * 4) / 10 : o}"/>`;

/**
 * The material of this whole world: corners melt round, light falls from the top left, shade gathers at the bottom right.
 * Shade and light are the thing's OWN colour, deeper and brighter: a veil of violet or white over everything looked like fog.
 * r = how round, d = how deep the light reaches, a = strength of the shade, hi = of the light, drop = of the shadow behind.
 */
export const clay = (id, r, d, a = 0.8, hi = 0.6, drop = 0.3) => {
	const tone = (m, k) => `<feColorMatrix in="g" type="matrix" values="${m.map(([q, w]) => q.map((v) => `${v} `).join('') + `0 ${w} `).join('')}0 0 0 ${k} 0"/>`;
	return `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${r}"/><feComponentTransfer result="m"><feFuncA type="linear" slope="9" intercept="-3.900"/></feComponentTransfer><feComposite in="SourceGraphic" in2="m" operator="in" result="g"/><feGaussianBlur in="m" stdDeviation="${d}" result="b"/>`
		+ `<feOffset in="b" dx="${-d * 0.9}" dy="${-d * 0.9}" result="b1"/>${tone([[[0.86, 0, 0], -0.05], [[0, 0.72, 0], -0.04], [[0, 0, 0.82], -0.01]], a)}<feComposite in2="b1" operator="out" result="shade"/>`
		+ `<feOffset in="b" dx="${d * 0.7}" dy="${d * 0.8}" result="b2"/>${tone([[[0.6, 0, 0], 0.42], [[0, 0.6, 0], 0.41], [[0, 0, 0.6], 0.38]], hi)}<feComposite in2="b2" operator="out" result="light"/>`
		+ `<feOffset in="b" dx="${d * 0.25}" dy="${d * 0.6}" result="b3"/><feFlood flood-color="#5a2f62" flood-opacity="${drop}"/><feComposite in2="b3" operator="in" result="fall"/><feMerge><feMergeNode in="fall"/><feMergeNode in="g"/><feMergeNode in="shade"/><feMergeNode in="light"/></feMerge></filter>`;
};

/* ---------- fabrics ---------- */
let uid = 0;
let SH = ''; // id of the soft light of the figure being drawn
/** [fill value, <pattern> definition] for a colour and a pattern number. */
function fabric(c, p) {
	const base = hex(c);
	if (!p) return [base, ''];
	const light = D.colors[c][3] >= 2;
	const two = light ? mix(base, '#7a4f86', 0.45) : mix(base, '#fffaf0', 0.78);
	const id = `stf${++uid}`;
	const def = (w, h, body) => `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"><path d="M0 0h${w}v${h}H0z" fill="${base}"/>${body}</pattern>`;
	const petal = light ? (D.colors[c][2] === 0 ? '#fff' : '#f58ba0') : '#ffd3dc';
	const body = [
		'',
		() => def(11, 11, `<path d="M2.500 0v11" stroke="${two}" stroke-width="2.200" opacity=".85"/>`),
		() => def(22, 22, `<path d="M0 0h9v22H0zM0 0h22v9H0z" fill="${two}" opacity=".32"/><path d="M15.500 0v22M0 15.500h22" stroke="${light ? '#fff' : '#ffd3dc'}" stroke-width="1.200" opacity=".8"/>`),
		() => {
			const f = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><g fill="${petal}"><circle cy="-3.200" r="2.700"/><circle cx="3" cy="-1" r="2.700"/><circle cx="1.900" cy="2.600" r="2.700"/><circle cx="-1.900" cy="2.600" r="2.700"/><circle cx="-3" cy="-1" r="2.700"/></g><circle r="1.900" fill="#f9cf6b"/></g>`;
			return def(30, 30, f(8, 8, 1) + f(22, 23, 1) + `<circle cx="23" cy="7" r="1.500" fill="${two}"/><circle cx="7" cy="23" r="1.500" fill="${two}"/>`);
		},
		() => {
			const b = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 7C-6 7-6-1-1-4 2-6 4-9 1.500-11 7-9 6-3 5 1 4 5 3 7 0 7z" fill="${two}"/><circle cy="2" r="2" fill="${light ? '#f9cf6b' : '#f58ba0'}"/></g>`;
			return def(28, 32, b(7, 14, 1) + b(21, 30, 1) + b(21, -2, 1));
		},
		() => def(16, 16, `<circle cx="4" cy="4" r="2.500" fill="${two}"/><circle cx="12" cy="12" r="2.500" fill="${two}"/>`),
	][p]();
	return [`url(#${id})`, body];
}

/* ---------- skeleton ---------- */
const ARM1 = [[92, 137], [80, 160], [70, 187], [70, 212]];
const ARM2 = ARM1.map(([x, y]) => [240 - x, y]);
const arm = (a, w, cut = 0) => tube(a.slice(0, a.length - cut).map((p, i) => [p[0], p[1], w[i]]));
/** Trousers: half widths at hip, knee and hem; y1 = length. Both legs in one path. */
const legs = (hip, knee, hem, y1 = 392, cx = 101) => {
	const side = (m) => {
		const f = ([x, y]) => [m ? 240 - x : x, y];
		const o = [[90, 202], [103 - hip, 236], [cx - knee, 310], [cx - hem, y1]].map(f);
		const i = [[Math.min(cx + hem, 119), y1], [Math.min(cx + knee, 119), 310], [120, 248]].map(f);
		return `${M(o[0])}${curve(o)}Q${f([cx, 0])[0]} ${y1 + 4} ${r1(i[0][0])} ${y1}${curve(i)}L120 202Z`;
	};
	return side(0) + side(1);
};
const EASY = [[106, 122], [95, 126], [82, 137], [83, 165], [84, 195], [83, 220]];
const BOXY = [[105, 121], [94, 128], [82, 140], [77, 170], [77, 205], [79, 232]];

/* ---------- garments: (fill, colour) => { back?, body, sleeves?, top? } ---------- */
const line2 = (c) => ` stroke="${line(c)}" stroke-opacity=".34" stroke-width="1.100" stroke-linejoin="round"`;
const P = (d, f, c, extra = '') => `<path d="${d}" fill="${f}"${line2(c)}${extra}/>`;
/** A big piece: with the soft light over it. */
const B = (d, f, c) => P(d, f, c) + `<path d="${d}" fill="url(#${SH})"/>`;
const hexOf = (f, c) => (f[0] === '#' ? f : c);
const sl = (f, c, w, cut = 0) => B(arm(ARM1, w, cut), f, c) + B(arm(ARM2, w, cut), f, c);
const cuff = (c, w, t = 0.12) => { const k = dark(c, t); return P(tube([[70, 204, w], [69, 214, w - 0.800]]), k, c) + P(tube([[170, 204, w], [171, 214, w - 0.800]]), k, c); };
const buttons = (x, ys, c) => ys.map((y) => `<circle cx="${x}" cy="${y}" r="2" fill="${pale(c, 0.55)}" stroke="${line(c)}" stroke-width="1"/>`).join('');
const ribs = (x0, x1, y0, y1, n, c) => fold(Array.from({ length: n }, (_, i) => `M${r1(x0 + ((x1 - x0) * (i + 0.500)) / n)} ${y0}V${y1}`).join(''), c, 1);
const heart = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 5C-9-1-5-8 0-4 5-8 9-1 0 5z" fill="${c}"/>`;
const star = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-6Q1-1 6 0 1 1 0 6-1 1-6 0-1-1 0-6z" fill="${c}"/>`;
const collar = (c, y = 142) => P(`M106 118L120 ${y - 9}L111 ${y + 3}L99 126Q101 120 106 118ZM134 118L120 ${y - 9}L129 ${y + 3}L141 126Q139 120 134 118Z`, pale(c, 0.35), c);

const TOPS = {
	shirt: (f, c) => ({ body: B(torso([[106, 120], [94, 127], [82, 140], [76, 175], [76, 212], [79, 243]], ['v', 12], 5), f, c) + fold('M120 134V246', c) + buttons(120, [150, 170, 190, 210, 230], c) + P('M130 158h18v13q-9 7-18 0z', f, c), sleeves: sl(f, c, [12, 15, 14, 11]) + cuff(c, 11, 0.08), top: collar(c) }),
	blouse: (f, c) => ({ body: B(torso([[104, 122], [94, 127], [84, 138], [85, 165], [87, 192], [80, 220]], ['u', 13], 4), f, c) + fold('M88 193Q120 200 152 193M104 200l-4 18M120 201v20M136 200l4 18M110 140v14M130 140v14', c), sleeves: sl(f, c, [12, 21, 20, 8]) + cuff(c, 8.500, 0.05) + fold('M70 152q-8 18-2 40M170 152q8 18 2 40M80 156q-3 16-4 36M160 156q3 16 4 36', c), top: P('M104 122q3 13 16 13t16-13l5 4q-3 15-21 15T99 126z', pale(c, 0.45), c) }),
	tee: (f, c) => ({ body: B(torso(BOXY.map(([x, y], i) => [x, i === 5 ? 226 : y]), ['u', 12], 3), f, c) + star(120, 172, 2.200, pale(c, 0.75)) + star(134, 158, 0.900, pale(c, 0.75)), sleeves: sl('#fffaf4', '#fffaf4', [8, 9.500, 9, 8]) + fold('M71 178l14 3M69 190l14 2M169 178l-14 3M171 190l-14 2', '#fffaf4') + B(arm(ARM1, [13, 16, 0], 2), f, c) + B(arm(ARM2, [13, 16, 0], 2), f, c), top: `<path d="M105 121q2 13 15 13t15-13" fill="none" stroke="${dark(c, 0.3)}" stroke-width="3.500" opacity=".6"/>` }),
	knit: (f, c) => ({ body: B(torso(EASY, ['u', 4]), f, c) + ribs(88, 152, 150, 214, 7, c), sleeves: sl(f, c, [11, 12.500, 11, 9]) + cuff(c, 9.500), top: P('M106 109q14 6 28 0l3 16q-17 9-34 0z', f, c) + ribs(108, 132, 113, 126, 5, c) }),
	hoodie: (f, c) => ({ back: P('M92 128Q84 104 104 104H136Q156 104 148 128Q120 142 92 128Z', dark(c, 0.22), c), body: B(torso([[105, 121], [94, 128], [80, 141], [73, 172], [73, 206], [78, 232]], ['u', 14], 4), f, c) + P('M78 226Q120 238 162 226V238Q120 250 78 238Z', dark(c), c) + P('M98 192h44l8 30q-30 7-60 0z', dark(c, 0.07), c) + heart(120, 166, 1.400, pale(c, 0.6)), sleeves: sl(f, c, [14, 18, 17, 12]) + cuff(c, 10.500, 0.16), top: P('M105 117Q90 122 88 133Q104 147 120 146Q136 147 152 133Q150 122 135 117Q134 134 120 135Q106 134 105 117Z', dark(c, 0.07), c) + `<path d="M111 143v22M129 143v18" stroke="${pale(c, 0.75)}" stroke-width="2.400" stroke-linecap="round"/>` }),
	over: (f, c) => ({ body: B(torso([[105, 121], [94, 128], [81, 141], [74, 172], [74, 204], [79, 226]], ['u', 11], 4), f, c) + P('M79 221Q120 232 161 221V232Q120 243 79 232Z', dark(c), c) + `<circle cx="120" cy="172" r="15" fill="${pale(c, 0.65)}"/><path d="M112 172q8 9 16 0" fill="none" stroke="${line(c)}" stroke-width="2" stroke-linecap="round"/><circle cx="114.500" cy="167" r="1.800" fill="${line(c)}"/><circle cx="125.500" cy="167" r="1.800" fill="${line(c)}"/>`, sleeves: sl(f, c, [14, 17, 16, 11]) + cuff(c, 10, 0.16), top: `<path d="M105 121q2 12 15 12t15-12" fill="none" stroke="${dark(c, 0.2)}" stroke-width="5"/><path d="M103 121q2 15 17 15t17-15" fill="none" stroke="${line(c)}" stroke-width="1.300"/>` }),
	satin: (f, c) => ({ body: B(torso([[105, 121], [94, 126], [82, 138], [82, 168], [84, 198], [81, 224]], ['v', 10], 5), f, c) + shine('M94 150q8 26 2 58M146 146q-8 22 0 46') + fold('M108 176q8 16 4 40M134 180q-8 14-4 36', c), sleeves: sl(f, c, [11, 15, 17, 8]) + cuff(c, 8.500, 0.06) + shine('M76 156q-6 18-5 34M164 156q6 18 5 34'), top: P('M105 118q15 14 30 0l3 7q-18 17-36 0z', f, c) + P('M119 134Q100 124 98 138Q102 150 119 140ZM121 134Q140 124 142 138Q138 150 121 140Z', pale(c, 0.16), c) + P('M118 140q-10 18-7 36l8 1 3-36zM122 140q9 14 7 30l-7 1z', pale(c, 0.1), c) }),
	pull: (f, c) => ({ body: B(torso([[104, 120], [93, 128], [79, 142], [73, 172], [74, 206], [79, 230]], ['u', 9], 4), f, c) + P('M79 224Q120 235 161 224V236Q120 247 79 236Z', dark(c, 0.1), c) + ribs(82, 158, 227, 238, 12, c) + fold('M98 146q8 8 0 16t0 16 0 16 0 16M98 146q-8 8 0 16t0 16 0 16 0 16M142 146q8 8 0 16t0 16 0 16 0 16M142 146q-8 8 0 16t0 16 0 16 0 16M120 148v66M112 148v66M128 148v66', c, 1.500), sleeves: sl(f, c, [14, 17, 16, 12]) + cuff(c, 11, 0.12), top: P('M103 112q17 9 34 0l4 15q-21 13-42 0z', pale(c, 0.1), c) + ribs(104, 136, 116, 130, 7, c) }),
	jersey: (f, c) => ({ body: B(torso(BOXY.map(([x, y], i) => [x, i === 5 ? 234 : y]), ['v', 14], 3), f, c) + `<path d="M100 150V228M140 150V228" stroke="${pale(c, 0.7)}" stroke-width="4" opacity=".7"/><text x="120" y="198" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="34" fill="${pale(c, 0.85)}" stroke="${line(c)}" stroke-width="1.200">10</text>`, sleeves: sl('#fffaf4', '#fffaf4', [8, 9.500, 9, 8]) + B(arm(ARM1, [13, 17, 0], 2), f, c) + B(arm(ARM2, [13, 17, 0], 2), f, c) + `<path d="M63 155l27 9M177 155l-27 9" stroke="${pale(c, 0.8)}" stroke-width="4"/>`, top: P('M105 118l15 17 15-17 6 7-21 21-21-21z', pale(c, 0.75), c) }),
};

const waist = (f, c) => P('M88 200Q120 207 152 200L153 210Q120 217 87 210Z', dark(hexOf(f, c), 0.1), c);
const skirt = (w, y, f, c, wave = 5) => {
	const n = 6, x0 = 120 - w, st = (w * 2) / n;
	let d = `M89 203Q120 209 151 203C156 236 ${120 + w - 8} ${y - 70} ${120 + w} ${y}`;
	for (let i = n - 1; i >= 0; i--) d += `Q${r1(x0 + st * (i + 0.500))} ${y + (i % 2 ? wave * 2.200 : wave * 0.600)} ${r1(x0 + st * i)} ${y + (i ? (i % 2 ? 1 : 3) : 0)}`;
	return B(`${d}C${120 - w + 8} ${y - 70} 84 236 89 203Z`, f, c);
};
const BOTTOMS = {
	straight: (f, c) => ({ body: B(legs(19, 17, 15, 392), f, c) + fold('M101 232V386M139 232V386M91 214q6 12-2 20M149 214q-6 12 2 20', c) + waist(f, c) }),
	jean: (f, c) => ({ body: B(legs(23, 22, 22, 398, 98), f, c) + fold('M120 214v32M92 212q2 14-10 18M148 212q-2 14 10 18M112 252q8 5 16 0M80 372q12 6 26 1M82 384q14 6 30 0M160 372q-12 6-26 1M158 384q-14 6-30 0M78 300q8 4 14 2M162 300q-8 4-14 2', c) + shine('M94 262q-6 44-2 86M146 262q6 44 2 86', 0.28, 7) + waist(f, c) }),
	wide: (f, c) => ({ body: B(legs(21, 24, 28, 398, 95), f, c) + fold('M99 226q-4 80-8 168M108 254q0 70-2 140M141 226q4 80 8 168M132 254q0 70 2 140', c) + waist(f, c) }),
	jogger: (f, c) => ({ body: B(legs(22, 21, 14, 380, 100), f, c) + P('M88 374h25v13q-12 4-25 0zM127 374h25v13q-13 4-25 0z', dark(c, 0.16), c) + fold('M88 362q10 6 22 2M152 362q-10 6-22 2M90 214q4 12-6 22M150 214q-4 12 6 22', c) + waist(f, c) + `<path d="M115 210q-4 14-7 22M124 210q4 12 6 20" fill="none" stroke="${pale(c, 0.8)}" stroke-width="2.200" stroke-linecap="round"/>` }),
	pleat: (f, c) => { let d = ''; for (let i = 1; i < 10; i++) d += `M${r1(90 + i * 6)} 209L${r1(66 + i * 10.800)} 356`; return { body: skirt(56, 354, f, c, 3) + fold(d, c, 1.500) + waist(f, c) }; },
	skirt: (f, c) => ({ body: skirt(60, 380, f, c, 6) + fold('M104 218q-10 80-20 162M116 220q-2 80-4 164M130 220q6 80 12 162M142 218q10 70 18 160', c) + waist(f, c) }),
	cargo: (f, c) => ({ body: B(legs(23, 22, 19, 394, 98), f, c) + P('M72 280h20v30q-10 4-21 0zM168 280h-20v30q10 4 21 0z', dark(c, 0.06), c) + P('M71 276h22v9H71zM169 276h-22v9h22z', dark(c, 0.14), c) + fold('M120 214v32M92 212q2 14-10 18M148 212q-2 14 10 18M80 340q12 6 30 2M160 340q-12 6-30 2M82 378q12 6 28 1M158 378q-12 6-28 1', c) + waist(f, c) }),
	denimskirt: (f, c) => ({ body: B('M89 203Q120 209 151 203C156 236 160 300 162 362Q120 372 78 362C80 300 84 236 89 203Z', f, c) + fold('M120 210V300M92 212q2 14-9 18M148 212q-2 14 9 18M82 354Q120 364 158 354', c) + P('M120 300L126 366 114 366Z', dark(c, 0.3), c) + shine('M100 250q-6 50-6 90M140 250q6 50 6 90', 0.28, 6) + waist(f, c) }),
};

/** Front-open pieces: two panels. x0 = inner edge at the chest, x1 = inner edge at the hem. */
const panels = (f, c, { sh = 77, w = 76, hem = 340, out = 72, x0 = 106, x1 = 98 }) => {
	const l = [[104, 120], [93, 127], [sh + 4, 141], [w, 175], [w - 1, 210], [(w + out) / 2, 262]].filter((p) => p[1] < hem - 14);
	l.push([out, hem]);
	const inn = [[x1, hem + 4], ...(hem > 260 ? [[(x0 + x1) / 2, 230]] : []), [x0, 165], [104, 120]];
	const side = (m) => { const g = ([x, y]) => [m ? 240 - x : x, y], a = l.map(g), b = inn.map(g); return B(`${M(a[0])}${curve(a)}Q${r1((a[a.length - 1][0] + b[0][0]) / 2)} ${hem + 7} ${r1(b[0][0])} ${b[0][1]}${curve(b)}Z`, f, c); };
	return side(0) + side(1);
};
const lapel = (f, c, y = 178, w = 0) => P(`M104 117L107 ${y}L${93 - w} ${y - 30}L${97 - w} ${y - 37}L${89 - w} ${y - 42}Q92 122 104 117ZM136 117L133 ${y}L${147 + w} ${y - 30}L${143 + w} ${y - 37}L${151 + w} ${y - 42}Q148 122 136 117Z`, pale(hexOf(f, c), 0.14), c);
const lining = (c, hem, out) => `<path d="M90 206L${out + 6} ${hem - 4}H${234 - out}L150 206z" fill="${dark(c, 0.42)}"/>`;
const pockets = (y, c, f, x = 80) => P(`M${x} ${y}h18v15q-9 4-18 0zM${222 - x} ${y}h18v15q-9 4-18 0z`, f, c) + P(`M${x - 1} ${y - 3}h20v6h-20zM${221 - x} ${y - 3}h20v6h-20z`, dark(hexOf(f, c), 0.1), c);

const COATS = {
	blazer: (f, c) => ({ body: panels(f, c, { sh: 75, w: 73, hem: 262, out: 72, x0: 108, x1: 103 }) + P('M78 224h20v6H78zM162 224h-20v6h20z', dark(hexOf(f, c), 0.1), c) + buttons(103, [194, 212], c), sleeves: sl(f, c, [14, 17, 15, 12.500]) + buttons(63, [204], c) + buttons(177, [204], c), top: lapel(f, c, 184) }),
	coat: (f, c) => ({ back: lining(c, 344, 64), body: panels(f, c, { sh: 74, w: 71, hem: 342, out: 62, x0: 107, x1: 98 }) + pockets(236, c, f, 74) + buttons(101, [192, 216, 240], c), sleeves: sl(f, c, [15, 18, 17, 14]) + cuff(c, 13.500, 0.1), top: lapel(f, c, 180, 4) }),
	denim: (f, c) => ({ body: panels(f, c, { sh: 76, w: 75, hem: 212, out: 79, x0: 109, x1: 107 }) + fold('M79 158l28 2M161 158l-28 2M92 162l-3 40M148 162l3 40', c) + P('M84 164h16v12l-8 4-8-4zM140 164h16v12l-8 4-8-4z', f, c) + P('M79 206q14 5 28 5v10q-15 0-29-5zM161 206q-14 5-28 5v10q15 0 29-5z', dark(hexOf(f, c), 0.12), c) + buttons(105, [172, 190], c), sleeves: sl(f, c, [14, 17, 15, 12]) + cuff(c, 11.500, 0.1), top: collar(hexOf(f, c), 146) }),
	trench: (f, c) => ({ back: lining(c, 330, 62), body: panels(f, c, { sh: 75, w: 74, hem: 328, out: 60, x0: 106, x1: 97 }) + fold('M78 162q16 8 28 4M162 162q-16 8-28 4', c) + buttons(98, [176, 196, 232], c) + P('M75 206l28 4v10l-29-4zM165 206l-28 4v10l29-4z', dark(hexOf(f, c), 0.14), c) + P('M100 214l-5 38-9-2 6-37z', dark(hexOf(f, c), 0.14), c), sleeves: sl(f, c, [15, 17, 16, 13]) + P(tube([[71, 196, 15.500], [70.500, 202, 15]]) + tube([[169, 196, 15.500], [169.500, 202, 15]]), dark(hexOf(f, c), 0.16), c), top: lapel(f, c, 172, 5) }),
	cardigan: (f, c) => ({ body: panels(f, c, { sh: 75, w: 73, hem: 236, out: 74, x0: 106, x1: 102 }) + P('M74 230q15 6 28 6v11q-15 0-28-6zM166 230q-15 6-28 6v11q15 0 28-6z', dark(hexOf(f, c), 0.1), c) + ribs(78, 98, 150, 226, 4, c) + ribs(142, 162, 150, 226, 4, c) + pockets(200, c, f, 80), sleeves: sl(f, c, [15, 18, 17, 12]) + cuff(c, 11.500, 0.12), top: `<path d="M104 120q4 50 0 124M136 120q-4 50 0 124" fill="none" stroke="${line(c)}" stroke-width="9"/><path d="M104 120q4 50 0 124M136 120q-4 50 0 124" fill="none" stroke="${pale(hexOf(f, c), 0.22)}" stroke-width="6"/>` + buttons(103, [176, 198, 220], c) }),
	puffer: (f, c) => {
		const h = (m) => { const g = (x) => (m ? 240 - x : x); return `M${g(105)} 116Q${g(84)} 120 ${g(73)} 137Q${g(64)} 146 ${g(68)} 158Q${g(60)} 168 ${g(66)} 180Q${g(59)} 190 ${g(66)} 202Q${g(62)} 214 ${g(72)} 226Q${g(90)} 234 ${g(108)} 230L${g(111)} 160Z`; };
		return { body: B(h(0), f, c) + B(h(1), f, c) + fold('M69 158q20 8 41 4M67 180q21 8 43 4M67 203q20 8 42 4M171 158q-20 8-41 4M173 180q-21 8-43 4M173 203q-20 8-42 4', c, 1.900) + shine('M80 146q8 4 16 4M78 170q8 4 16 4M78 192q8 4 16 4M78 215q8 4 16 4M160 146q-8 4-16 4', 0.5, 4), sleeves: sl(f, c, [18, 23, 22, 14]) + fold('M57 158q14 8 32 6M51 178q16 8 35 6M52 197q14 6 32 4M183 158q-14 8-32 6M189 178q-16 8-35 6M188 197q-14 6-32 4', c, 1.900) + cuff(c, 11, 0.2) + shine('M66 148q8 5 14 5M60 170q8 5 14 5M174 148q-8 5-14 5M180 170q-8 5-14 5', 0.5, 4), top: P('M102 108Q90 114 90 130Q100 140 111 142L111 116ZM138 108Q150 114 150 130Q140 140 129 142L129 116Z', pale(hexOf(f, c), 0.12), c) };
	},
	bomber: (f, c) => ({ body: panels(f, c, { sh: 74, w: 71, hem: 212, out: 76, x0: 110, x1: 109 }) + P('M75 206q16 6 34 6v12q-18 0-34-6zM165 206q-16 6-34 6v12q18 0 34-6z', dark(hexOf(f, c), 0.2), c) + ribs(78, 107, 212, 221, 6, c) + ribs(133, 162, 212, 221, 6, c) + shine('M84 148q-4 24 0 46M156 148q4 24 0 46', 0.4, 4) + `<path d="M110 146L109 212M130 146L131 212" stroke="#f9dfa0" stroke-width="2.200"/>`, sleeves: sl(f, c, [15, 19, 18, 12]) + cuff(c, 10.500, 0.22) + shine('M70 154q-6 16-6 32M170 154q6 16 6 32', 0.4, 4), top: P('M104 113Q95 118 93 130Q102 142 111 148L112 130ZM136 113Q145 118 147 130Q138 142 129 148L128 130Z', dark(hexOf(f, c), 0.2), c) }),
	shacket: (f, c) => ({ body: panels(f, c, { sh: 74, w: 72, hem: 252, out: 71, x0: 107, x1: 103 }) + pockets(158, c, f, 82) + pockets(216, c, f, 78) + buttons(103, [168, 190, 212, 234], c), sleeves: sl(f, c, [15, 18, 17, 13]) + cuff(c, 12.500, 0.1), top: collar(hexOf(f, c), 148) }),
};

const LONG = {
	open: (f, c) => ({ back: lining(c, 336, 60), body: panels(f, c, { sh: 75, w: 73, hem: 336, out: 57, x0: 106, x1: 92 }) + fold('M86 220q-6 60-12 112M154 220q6 60 12 112', c), sleeves: sl(f, c, [14, 18, 19, 17]), top: `<path d="M104 120q4 50 0 100-4 60-10 116M136 120q-4 50 0 100 4 60 10 116" fill="none" stroke="${pale(hexOf(f, c), 0.35)}" stroke-width="4"/>` }),
	belted: (f, c) => ({ body: B(torso([[104, 120], [93, 127], [79, 141], [74, 175], [75, 215], [68, 262], [63, 304]], ['v', 34], 5), f, c) + fold('M124 158V306M80 250q-4 26-8 50M160 250q4 26 8 50', c) + pockets(232, c, f, 78) + buttons(113, [176, 198], c) + buttons(135, [176, 198], c), sleeves: sl(f, c, [14, 17, 15, 12.500]) + buttons(63, [204], c) + buttons(177, [204], c), top: '<path d="M106 120L120 152 134 120Q120 128 106 120Z" fill="#fffaf4"/>' + P('M104 117L122 160L95 146L100 139L91 134Q94 122 104 117ZM136 117L122 160L145 146L140 139L149 134Q146 122 136 117Z', pale(hexOf(f, c), 0.14), c) }),
	suzani: (f, c) => {
		const lt = rgb(c).reduce((a, b) => a + b) > 480, g = lt ? '#f2787f' : '#ffd3dc', g2 = lt ? '#77d2cd' : '#fff1a8';
		const ro = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${Array.from({ length: 8 }, (_, i) => `<circle cx="${r1(Math.cos(i * 0.785) * 8)}" cy="${r1(Math.sin(i * 0.785) * 8)}" r="3" fill="${g}"/>`).join('')}<circle r="6" fill="${g2}"/><circle r="2.800" fill="${g}"/></g>`;
		const edge = 'M104 120q4 50 0 100-4 60-12 112M136 120q-4 50 0 100 4 60 12 112';
		return { back: lining(c, 332, 58), body: panels(f, c, { sh: 75, w: 73, hem: 332, out: 54, x0: 106, x1: 91 }) + ro(74, 300, 1.200) + ro(166, 300, 1.200) + ro(80, 262, 0.800) + ro(160, 262, 0.800) + ro(90, 158, 0.800) + ro(150, 158, 0.800) + `<path d="M56 320q18 8 34 7M184 320q-18 8-34 7" stroke="${g}" stroke-width="4" fill="none"/>`, sleeves: sl(f, c, [14, 19, 21, 21]) + `<path d="M49 203l40 5M191 203l-40 5" stroke="${g}" stroke-width="5"/><path d="M49 203l40 5M191 203l-40 5" stroke="${g2}" stroke-width="2" stroke-dasharray=".1 5" stroke-linecap="round"/>`, top: `<path d="${edge}" fill="none" stroke="${g}" stroke-width="7"/><path d="${edge}" fill="none" stroke="${g2}" stroke-width="2.600" stroke-dasharray=".1 6" stroke-linecap="round"/>` };
	},
	maxi: (f, c) => ({ body: B(torso([[104, 122], [94, 127], [83, 138], [82, 165], [80, 196], [68, 262]], ['u', 12], 5), f, c) + B('M70 252Q120 268 170 252C178 284 184 330 188 372Q174 384 154 376Q137 386 120 377Q103 386 86 376Q66 384 52 372C56 330 62 284 70 252Z', f, c) + fold('M83 190Q120 200 157 190M70 254Q120 270 170 254M60 312Q120 330 180 312M96 268l-8 40M120 272v42M144 268l8 40M80 326l-6 46M106 332l-3 44M134 332l3 44M160 326l6 46', c, 1.500), sleeves: sl(f, c, [12, 20, 19, 8]) + cuff(c, 8.500, 0.05), top: P('M103 118q17 17 34 0l4 7q-21 20-42 0z', pale(hexOf(f, c), 0.4), c) }),
	evening: (f, c) => ({ body: B(torso([[104, 122], [94, 127], [83, 138], [82, 170], [79, 205], [68, 290], [48, 388]], ['u', 9], 7), f, c) + shine('M96 210q-10 80-22 162M142 220q8 70 18 150', 0.4, 5) + fold('M108 214q-6 90-16 174M126 214q2 90 8 176M140 210q10 90 22 174', c) + star(92, 330, 1, '#fff') + star(148, 300, 0.800, '#fff') + star(120, 356, 1.100, '#fff') + star(70, 372, 0.700, '#fff') + star(170, 350, 0.800, '#fff'), sleeves: sl(f, c, [11, 13, 12, 9]), top: P('M104 117C88 122 72 134 62 158C56 178 54 196 54 212Q76 222 92 206Q106 190 120 158Q134 190 148 206Q164 222 186 212C186 196 184 178 178 158C168 134 152 122 136 117Q120 132 104 117Z', pale(hexOf(f, c), 0.4), c, ' fill-opacity=".72"') + star(120, 152, 1.500, '#f9cf6b') }),
	pinafore: (f, c) => ({ body: B('M97 128L101 162Q120 168 139 162L143 128L153 130C155 160 156 185 157 206C164 250 170 310 174 358Q120 372 66 358C70 310 76 250 83 206C84 185 85 160 87 130Z', f, c) + fold('M83 206Q120 214 157 206M100 226q-8 70-14 134M140 226q8 70 14 134M72 348Q120 360 168 348', c) + P('M104 172h32v22q-16 8-32 0z', f, c) + pockets(228, c, f, 86) + '<circle cx="99" cy="156" r="3.400" fill="#f9cf6b" stroke="#a87a3a" stroke-width="1.200"/><circle cx="141" cy="156" r="3.400" fill="#f9cf6b" stroke="#a87a3a" stroke-width="1.200"/>' }),
	shirtdress: (f, c) => ({ body: B(torso([[105, 120], [94, 127], [80, 141], [73, 175], [72, 215], [68, 262], [68, 296]], ['v', 12], 9), f, c) + fold('M120 134V304M72 286q-3-20 3-34M168 286q3-20-3-34', c) + buttons(120, [152, 176, 200, 224, 248, 272], c) + P('M130 160h19v14q-10 7-19 0z', f, c), sleeves: sl(f, c, [14, 17, 16, 12]) + cuff(c, 11.500, 0.08), top: collar(c) }),
};

/* ---------- shoes: drawn at the origin (ankle), seen from the front, a little from above; the right one is mirrored ---------- */
const foot = (c, y0 = 6) => P(`M-9 ${y0}Q-14 14-15 21Q-14 28 0 28T15 21Q14 14 9 ${y0}Q0 ${y0 + 4}-9 ${y0}Z`, c, c);
const sole = (c = '#fffaf4') => `<path d="M-16 20Q-17 30 0 30T16 20Q14 26 0 26T-16 20Z" fill="${c}" stroke="${line(c)}" stroke-width="1.500" stroke-linejoin="round"/>`;
const SHOES = {
	sneaker: (c) => foot(hex(c), -2) + P('M-7-6Q0-2 7-6L8 8Q0 12-8 8Z', pale(hex(c), 0.4), hex(c)) + `<path d="M-6 0h12M-7 5h14M-7 10h14" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/><path d="M-13 18q13-8 26 0" fill="none" stroke="${line(hex(c))}" stroke-width="1.200" opacity=".6"/>` + sole(),
	boot: (c) => P('M-12-22Q0-17 12-22L12 6Q16 14 15 22Q14 29 0 29T-15 22Q-16 14-12 6Z', hex(c), hex(c)) + shine('M-7-14V4', 0.35, 3) + sole(dark(hex(c), 0.45)) + fold('M-11 6Q0 11 11 6', hex(c)),
	loafer: (c) => foot(hex(c), 6) + P('M-11 13Q0 7 11 13L10 19Q0 14-10 19Z', pale(hex(c), 0.22), hex(c)) + '<path d="M-3.500 13.500h7" stroke="#f9cf6b" stroke-width="2.600" stroke-linecap="round"/>' + sole(dark(hex(c), 0.45)),
	heel: (c) => P('M-8 5Q-11 16-9 24Q-5 31 0 31T9 24Q11 16 8 5Q6 17 0 18T-8 5Z', hex(c), hex(c)) + shine('M-4 25q3 2 6 0', 0.6, 2) + `<path d="M-8 1Q0 6 8 1" fill="none" stroke="${hex(c)}" stroke-width="3"/>`,
	flat: (c) => P('M-10 8Q-14 16-14 22Q-13 29 0 29T14 22Q14 16 10 8Q8 18 0 19T-10 8Z', hex(c), hex(c)) + `<path d="M-10 9Q0 14 10 9" fill="none" stroke="${line(hex(c))}" stroke-width="4.500"/><path d="M-10 9Q0 14 10 9" fill="none" stroke="${hex(c)}" stroke-width="2.600"/>` + shine('M-7 25q5 2 9 1', 0.5, 2),
	sandal: (c) => `<path d="M-14 20Q-14 31 0 31T14 20Q13 10 8 4H-8Q-13 10-14 20Z" fill="#dfc3a4" stroke="${line('#dfc3a4')}" stroke-width="1.500"/><path d="M-9 2Q-12 16-9 23Q0 29 9 23Q12 16 9 2Z" fill="var(--sk)"/>` + P('M-13 17Q0 9 13 17L13 23Q0 16-13 23Z', hex(c), hex(c)) + P('M-9 1Q0 6 9 1L9 6Q0 11-9 6Z', hex(c), hex(c)),
	high: (c) => P('M-11-20Q0-16 11-20L11 6Q15 14 14 21Q13 27 0 27T-14 21Q-15 14-11 6Z', hex(c), hex(c)) + '<path d="M-6-13h12M-6-7h12M-7-1h14M-7 5h14M-7 11h14" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/><path d="M-12 18Q0 11 12 18Q13 27 0 27T-12 18Z" fill="#fffaf4" stroke="#8f7a94" stroke-width="1.300"/>' + sole(),
};

/* ---------- bags; `hand` ones hang from ARM1's hand (68, 226) ---------- */
const GOLD = '#f9cf6b';
const clasp = (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="${GOLD}" stroke="#a87a3a" stroke-width="1.100"/>`;
const BAGS = {
	hand: (c) => ({ front: `<path d="M56 250Q56 226 68 226T80 250" fill="none" stroke="${line(hex(c))}" stroke-width="5"/><path d="M56 250Q56 226 68 226T80 250" fill="none" stroke="${pale(hex(c), 0.2)}" stroke-width="2.600"/>` + B('M46 249Q68 244 90 249L94 276Q68 285 42 276Z', hex(c), hex(c)) + P('M46 249Q68 244 90 249L88 260Q68 268 48 260Z', pale(hex(c), 0.16), hex(c)) + clasp(68, 263) + heart(50, 284, 1.100, '#f58ba0') }),
	tote: (c) => ({ front: `<path d="M53 250Q55 224 68 224T83 250" fill="none" stroke="${line(hex(c))}" stroke-width="4"/>` + B('M42 249h52l-3 50q-23 6-46 0z', hex(c), hex(c)) + `<g fill="none" stroke="${line(hex(c))}" stroke-width="2" stroke-linecap="round"><circle cx="68" cy="272" r="11"/><path d="M63 274q5 5 10 0"/></g><circle cx="64" cy="269" r="1.600" fill="${line(hex(c))}"/><circle cx="72" cy="269" r="1.600" fill="${line(hex(c))}"/>` }),
	shoulder: (c) => ({ over: 1, front: `<path d="M94 125Q72 150 66 186" fill="none" stroke="${line(hex(c))}" stroke-width="4.500"/>` + B('M42 186Q66 178 92 187Q96 206 86 211Q66 217 47 209Q38 202 42 186Z', hex(c), hex(c)) + P('M42 186Q66 178 92 187Q88 200 68 201Q48 199 42 186Z', pale(hex(c), 0.16), hex(c)) + clasp(68, 200) + shine('M50 206q8 4 16 4', 0.4, 2.500) }),
	cross: (c) => ({ front: `<path d="M145 124Q124 170 100 222" fill="none" stroke="${line(hex(c))}" stroke-width="4"/>` + B('M76 220h40q3 24-3 31-17 5-34 0-6-7-3-31z', hex(c), hex(c)) + P('M76 220h40q0 9-2 14-18 6-36 0-2-5-2-14z', pale(hex(c), 0.16), hex(c)) + clasp(96, 236) }),
	clutch: (c) => ({ front: B('M44 220L94 225L91 250L41 245Z', hex(c), hex(c)) + P('M44 220L94 225L67 239Z', pale(hex(c), 0.2), hex(c)) + clasp(67.500, 239) + star(84, 243, 0.700, '#fff') }),
	back: (c) => ({ back: B('M76 134Q120 112 164 134Q176 176 168 222Q120 238 72 222Q64 176 76 134Z', hex(c), hex(c)), front: P('M96 124Q86 158 87 196L95 197Q95 158 105 122ZM144 124Q154 158 153 196L145 197Q145 158 135 122Z', pale(hex(c), 0.1), hex(c)) + heart(91, 172, 0.900, '#fff') }),
	messenger: (c) => ({ front: `<path d="M147 124Q122 170 92 226" fill="none" stroke="${line(hex(c))}" stroke-width="8"/><path d="M147 124Q122 170 92 226" fill="none" stroke="${dark(hex(c), 0.12)}" stroke-width="5"/>` + B('M58 224h54q4 34-3 42-24 5-48 0-7-8-3-42z', hex(c), hex(c)) + P('M57 222h56q1 20-2 26-26 6-52 0-3-6-2-26z', pale(hex(c), 0.14), hex(c)) + P('M70 242h8v13h-8zM92 242h8v13h-8z', dark(hex(c), 0.25), hex(c)) + star(85, 234, 1, '#fff') }),
};

/* ---------- head: round cheeks, small chin, big calm eyes ---------- */
const FACE = 'M85 72C84 88 89 99 100 108Q111 117 120 117T140 108C151 99 156 88 155 72C154 48 141 36 120 36S86 48 85 72Z';
/** [skin (gets the soft light), features] */
const face = (sk, hc, mood = 0) => {
	const s2 = mix(sk, '#b8475f', 0.42), ink = '#4b3340', brow = mix(hc, '#5b3a4a', 0.25), iris = mix(hc, '#8a5238', 0.6), id = `stb${++uid}`;
	const eye = (x, m) => {
		// brow: outer end, middle, inner end; doubt lifts only one of them
		const b = [[68.500, 63.800, 66.300], [67.500, 62.500, 65.500], m ? [67, 60.500, 63.500] : [68, 66.800, 70], [64.500, 58.500, 62], [67.500, 62.300, 65.300]][mood];
		const g = (v) => (m ? 240 - v : v), c = m ? 240 - x : x; // drawn for the left eye, mirrored for the right
		return (mood === 1
			? `<path d="M${g(c - 7.500)} 83.500Q${g(c)} 75 ${g(c + 7)} 83.500" fill="none" stroke="${ink}" stroke-width="2.400" stroke-linecap="round"/><path d="M${g(c - 7.500)} 83.500l${m ? 2.600 : -2.600}-1.400" stroke="${ink}" stroke-width="1.700" stroke-linecap="round"/>`
			: `<path d="M${g(c - 8)} 83.500Q${g(c - 5)} 75.500 ${g(c + 1)} 75.500T${g(c + 7)} 83Q${g(c + 4)} 89.500 ${g(c - 1)} 89.500T${g(c - 8)} 83.500Z" fill="#fffaf6"/><circle cx="${g(c)}" cy="82.300" r="5.900" fill="${iris}"/><path d="M${g(c - 4)} 84.500a4.600 4.600 0 0 0 8 0" fill="none" stroke="${mix(iris, '#ffcf9a', 0.55)}" stroke-width="1.900" stroke-linecap="round" opacity=".75"/><circle cx="${g(c)}" cy="82" r="3" fill="${ink}"/><circle cx="${x + 2}" cy="79.600" r="1.900" fill="#fff"/><circle cx="${x - 2.200}" cy="84.800" r=".9" fill="#fff" opacity=".9"/><path d="M${g(c - 9.500)} 81.500Q${g(c - 5.500)} 74.400 ${g(c + 1)} 74.600T${g(c + 7.400)} 81.500" fill="none" stroke="${ink}" stroke-width="2.100" stroke-linecap="round"/><path d="M${g(c - 8.500)} 80.600l${m ? 3 : -3}-2.400M${g(c - 6)} 77.700l${m ? 2 : -2}-2.700" stroke="${ink}" stroke-width="1.300" stroke-linecap="round"/><path d="M${g(c - 5.500)} 72.200Q${g(c)} 69.900 ${g(c + 5)} 72" fill="none" stroke="${s2}" stroke-width="1.100" stroke-linecap="round" opacity=".5"/>`)
			+ `<path d="M${g(c - 8)} ${b[0]}Q${g(c - 3)} ${b[1]} ${g(c + 6)} ${b[2]}" fill="none" stroke="${brow}" stroke-width="2.700" stroke-linecap="round" opacity=".85"/>`;
	};
	const lip = mix(sk, '#d2405f', 0.62);
	const mouth = mood === 2
		? `<path d="M113.500 104.800Q118 100.600 126.500 102.200" fill="none" stroke="${mix(lip, '#6b2440', 0.35)}" stroke-width="2.300" stroke-linecap="round"/><path d="M117 107.200q3.500 1 6.500-.4" fill="none" stroke="${s2}" stroke-width="1.200" stroke-linecap="round" opacity=".6"/>`
		: mood === 3 ? `<ellipse cx="120" cy="104" rx="4" ry="5" fill="#9c3f56" stroke="${lip}" stroke-width="1.700"/><path d="M117.500 106.800q2.500-1.800 5 0-1 1.700-2.500 1.700t-2.500-1.700z" fill="#f2909f"/>`
		: mood === 4 ? `<path d="M112.500 100.800Q120 109.500 127.500 100.800" fill="none" stroke="${mix(lip, '#6b2440', 0.25)}" stroke-width="2.300" stroke-linecap="round"/><path d="M111.300 100.200q1-.6 1.900.6M128.700 100.200q-1-.6-1.900.6" fill="none" stroke="${s2}" stroke-width="1.200" stroke-linecap="round"/>`
		: mood
		? `<path d="M111.500 99.500Q120 102 128.500 99.500Q126 109.500 120 109.500T111.500 99.500Z" fill="#9c3f56"/><path d="M113.500 100.300Q120 102.300 126.500 100.300L125.800 102.600Q120 104 114.200 102.600Z" fill="#fff"/><path d="M116 107q4-2.600 8 0-1.600 2.300-4 2.300T116 107Z" fill="#f2909f"/><path d="M111.500 99.500Q120 102 128.500 99.500" fill="none" stroke="${lip}" stroke-width="1.700" stroke-linecap="round"/>`
		: `<path d="M113.500 101.700Q117.500 99.300 120 100.500 122.500 99.300 126.500 101.700 123.500 106.200 120 106.200T113.500 101.700Z" fill="${lip}"/><path d="M112.700 101.300Q117 103 120 102.500T127.300 101.300" fill="none" stroke="${mix(lip, '#6b2440', 0.45)}" stroke-width="1.100" stroke-linecap="round"/><path d="M118 104.400q2 .7 4 0" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".55" fill="none"/>`;
	return [
		`<path d="M88 78q-7-2-7 6t8 9zM152 78q7-2 7 6t-8 9z" fill="${sk}"/><path d="${FACE}" fill="${sk}"/>`,
		`<radialGradient id="${id}"><stop stop-color="#ff6f86" stop-opacity=".5"/><stop offset="1" stop-color="#ff6f86" stop-opacity="0"/></radialGradient><ellipse cx="97" cy="95" rx="12" ry="8.500" fill="url(#${id})"/><ellipse cx="143" cy="95" rx="12" ry="8.500" fill="url(#${id})"/><path d="M117.300 92.800q2.700 2.300 5.400 0" fill="none" stroke="${s2}" stroke-width="1.600" stroke-linecap="round" opacity=".75"/><ellipse cx="119.500" cy="88.800" rx="1.700" ry="2.200" fill="#fff" opacity=".35"/>${eye(104, 0)}${eye(136, 1)}${mouth}`,
	];
};
/** Hair: back = behind the shoulders, front = around the face, over = lies on the clothes, up = above every hat's edge (left out under a hat). */
const cap0 = 'M80 84C72 44 92 22 120 22S168 44 160 84';
const gloss = (l) => `<path d="M94 45Q106 33 124 34" fill="none" stroke="${l}" stroke-width="5" stroke-linecap="round" opacity=".55"/><path d="M133 36.500q4 1.500 7 4" fill="none" stroke="${l}" stroke-width="4" stroke-linecap="round" opacity=".45"/>`;
const HAIR = [
	(c, l) => ({ back: P('M82 60C68 92 72 130 74 172Q88 182 102 174L108 100H132L138 174Q152 182 166 172C168 130 172 92 158 60Z', c, c) + fold('M84 110q-3 30-1 60M156 110q3 30 1 60', l), front: P(`${cap0}Q160 90 157 94C156 74 146 58 122 48C104 56 86 72 83 94Q80 90 80 84Z`, c, c) + gloss(l) }),
	(c, l) => ({ back: P('M82 60C70 88 72 112 74 146Q88 156 102 148L108 100H132L138 148Q152 156 166 146C168 112 170 88 158 60Z', c, c), front: P(`${cap0}Q160 94 157 98L153 72Q146 76 140 70Q133 77 126 71Q120 77 113 71Q106 77 100 70Q94 76 87 72L83 98Q80 94 80 84Z`, c, c) + fold('M100 48q-2 12 0 22M113 44q-1 14 0 26M127 44q1 14 0 26M140 48q2 12 0 22', l) + gloss(l) }),
	(c, l) => ({ back: P('M84 56C62 72 70 96 64 112C58 130 70 142 64 158Q62 180 80 184Q96 186 104 174L108 100H132L136 174Q144 186 160 184Q178 180 176 158C170 142 182 130 176 112C170 96 178 72 156 56Z', c, c) + fold('M76 104q8 14 0 28t2 34M164 104q-8 14 0 28t-2 34', l), front: P(`${cap0}Q162 92 158 98C156 78 150 64 132 46C118 62 94 60 84 98Q78 92 80 84Z`, c, c) + fold('M132 46q-10 16-30 22', l) + gloss(l) }),
	(c, l) => {
		const br = (m) => Array.from({ length: 6 }, (_, i) => { const x = m ? 159 + (i % 2) * 2 : 81 - (i % 2) * 2, y = 112 + i * 11; return `<ellipse cx="${x}" cy="${y}" rx="${10 - i * 0.700}" ry="7.500" transform="rotate(${(i % 2 ? 24 : -24)} ${x} ${y})" fill="${i % 2 ? c : mix(c, l, 0.12)}"${line2(c)}/>`; }).join('') + P(m ? 'M154 176q6 3 12 0 3 12-6 18-9-6-6-18z' : 'M74 176q6 3 12 0 3 12-6 18-9-6-6-18z', c, c) + `<path d="M${m ? 153 : 73} 175h14" stroke="#f58ba0" stroke-width="4.500" stroke-linecap="round"/>`;
		return { back: P('M80 66C74 88 78 104 84 112H156C162 104 166 88 160 66Z', c, c), over: br(0) + br(1), front: P(`${cap0}Q160 92 157 98C156 76 146 60 120 46C94 60 84 76 83 98Q80 92 80 84Z`, c, c) + fold('M120 24v22', l) + gloss(l) };
	},
	(c, l) => ({ back: P('M82 56C66 80 68 106 74 122Q90 132 104 122V90H136V122Q150 132 166 122C172 106 174 80 158 56Z', c, c), front: P(`${cap0}Q166 104 158 116Q152 118 150 112C156 86 150 62 106 46C96 60 92 84 91 112Q88 118 82 116Q74 104 80 84Z`, c, c) + fold('M106 46q28 8 42 34', l) + gloss(l) }),
	(c, l) => {
		const curls = (a, o = '') => a.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"${o}/>`).join('');
		const bk = [[82, 62, 16], [72, 82, 17], [68, 104, 18], [74, 126, 17], [88, 140, 14], [158, 62, 16], [168, 82, 17], [172, 104, 18], [166, 126, 17], [152, 140, 14]], fr = [[86, 52, 12], [97, 40, 13], [111, 33, 13], [126, 33, 13], [141, 39, 13], [153, 51, 12], [88, 66, 9], [152, 66, 9], [101, 52, 10], [115, 47, 10], [130, 48, 10], [143, 55, 9]];
		return { back: `<g fill="${line(c)}">${curls(bk.map(([x, y, r]) => [x, y, r + 1.500]))}</g><g fill="${c}">${curls(bk)}</g>`, front: `<g fill="${line(c)}">${curls(fr.map(([x, y, r]) => [x, y, r + 1.400]))}</g><g fill="${c}">${curls(fr)}</g><g fill="none" stroke="${l}" stroke-width="2" stroke-linecap="round" opacity=".6"><path d="M92 42q6-6 12-1M112 32q6-5 12 0M136 39q7-3 11 4M70 80q-4 8 2 14M170 80q4 8-2 14M66 106q0 9 7 12M174 106q0 9-7 12"/></g>` };
	},
	(c, l) => ({ back: P('M80 66C74 88 78 104 84 110H156C162 104 166 88 160 66Z', c, c) + P('M150 40C186 30 200 62 190 100C186 124 194 140 180 156Q168 150 168 128C164 100 170 76 146 58Z', c, c) + fold('M160 48q22 10 18 48t2 40', l), front: P(`${cap0}Q160 92 157 98C156 78 150 62 134 50Q104 48 92 66C86 76 84 86 83 98Q80 92 80 84Z`, c, c) + fold('M134 26q8 10 14 16M104 28q14-2 34 16', l) + gloss(l) + '<path d="M150 38q8 5 8 15" stroke="#f58ba0" stroke-width="5" fill="none" stroke-linecap="round"/>' }),
	(c, l) => ({ back: P('M80 66C74 88 78 104 84 110H156C162 104 166 88 160 66Z', c, c), up: P('M120 26C98 26 94 6 106-2 114-10 130-10 136-2 146 8 140 26 120 26Z', c, c) + fold('M106 12q14-14 28 0M112 20q10-8 18 0', l) + '<path d="M104 24q16 7 32 0" fill="none" stroke="#f58ba0" stroke-width="5" stroke-linecap="round"/>', front: P(`${cap0}Q160 92 157 98C156 76 146 60 120 48C94 60 84 76 83 98Q80 92 80 84Z`, c, c) + P('M85 84q-6 16-1 32 5-14 5-28zM155 84q6 16 1 32-5-14-5-28z', c, c) + gloss(l) }),
];

const HEADS = {
	drape: (f, c) => ({ loop: 1, over: B('M90 116C78 122 72 134 76 146Q98 164 120 164T164 146C168 134 162 122 150 116Q152 134 120 137T90 116Z', f, c) + fold('M84 132q18 18 60 16M88 144q20 12 50 10', c) + B('M94 150Q88 186 92 222Q102 228 113 222Q116 186 114 158Z', f, c) + fold('M103 164q-2 28 0 54', c) + `<path d="M94 224v6M99 225v6M104 225v6M109 224v6" stroke="${line(c)}" stroke-width="1.800" stroke-linecap="round"/>` }),
	kerchief: (f, c) => ({ back: P('M152 62q26 0 32 14-14 10-34 2zM152 66q16 12 14 28-14 0-20-22z', dark(c, 0.1), c), over: B('M82 72C76 36 96 19 120 19S164 36 158 72C152 56 142 46 120 45S88 56 82 72Z', f, c) + fold('M90 54q10-20 30-24M150 54q-10-20-30-24', c) }),
	band: (f, c) => ({ over: B('M79 72C74 40 94 23 120 23S166 40 161 72L152 70C152 48 140 37 120 37S88 48 88 70Z', f, c) + fold('M96 34l6 8M144 34l-6 8', c) + P('M120 30Q104 14 98 26Q100 40 120 33ZM120 30Q136 14 142 26Q140 40 120 33Z', pale(c, 0.15), c) + `<circle cx="120" cy="31" r="5" fill="${pale(c, 0.3)}"${line2(c)}/>` }),
	beanie: (f, c) => ({ hat: 1, over: `<circle cx="120" cy="4" r="12" fill="${pale(hexOf(f, c), 0.5)}"${line2(c)}/>` + B('M80 58C76 24 96 11 120 11S164 24 160 58Z', f, c) + ribs(88, 152, 22, 46, 7, c) + P('M76 48Q120 36 164 48L163 65Q120 53 77 65Z', dark(hexOf(f, c), 0.1), c) + ribs(82, 158, 46, 58, 12, c) }),
	beret: (f, c) => ({ hat: 1, over: B('M80 54C56 48 60 18 92 12C126 2 170 12 170 34C170 48 162 54 156 56Q118 36 80 54Z', f, c) + fold('M72 40q36-22 84-8', c) + `<path d="M118 8l2-9" stroke="${line(c)}" stroke-width="5" stroke-linecap="round"/>` + shine('M84 24q12-7 26-8', 0.4, 4) }),
	bucket: (f, c) => ({ hat: 1, over: B('M88 44C90 16 100 10 120 10S150 16 152 44Z', f, c) + fold('M90 40Q120 30 150 40', c) + B('M88 38Q120 26 152 38C160 48 170 58 174 68Q120 40 66 68C70 58 80 48 88 38Z', pale(hexOf(f, c), 0.08) === hexOf(f, c) ? f : f, c) + fold('M76 60Q120 36 164 60M82 52Q120 32 158 52', c, 1.100) + heart(120, 26, 1.200, '#fff') }),
	cap: (f, c) => ({ hat: 1, over: B('M80 56C78 22 98 12 120 12S162 22 160 56Q120 40 80 56Z', f, c) + fold('M120 13v32M100 17q-8 14-8 32M140 17q8 14 8 32', c) + `<circle cx="120" cy="12" r="3.600" fill="${dark(c, 0.2)}"/>` + B('M80 54Q120 34 160 54Q172 64 168 70Q120 48 72 70Q68 64 80 54Z', dark(hexOf(f, c), 0.12), c) + star(120, 31, 1.300, '#fff') }),
	phones: (f, c) => ({ over: `<path d="M78 84C70 34 94 14 120 14S170 34 162 84" fill="none" stroke="${line(c)}" stroke-width="10"/><path d="M78 84C70 34 94 14 120 14S170 34 162 84" fill="none" stroke="${hexOf(f, c)}" stroke-width="6.600"/>` + B('M84 68Q66 66 66 86T84 104Q90 86 84 68ZM156 68Q174 66 174 86T156 104Q150 86 156 68Z', f, c) + `<ellipse cx="73" cy="86" rx="4" ry="9" fill="${pale(c, 0.5)}"/><ellipse cx="167" cy="86" rx="4" ry="9" fill="${pale(c, 0.5)}"/>` }),
	clip: (f, c) => ({ over: `<g transform="rotate(-24 92 52)">${P('M80 46h24q5 0 5 5t-5 5H80q-5 0-5-5t5-5z', f, c)}${heart(86, 51, 0.700, '#fff')}${heart(98, 51, 0.700, '#fff')}</g><g transform="rotate(-30 88 65)">${P('M80 61h15q4 0 4 4t-4 4H80q-4 0-4-4t4-4z', pale(hexOf(f, c), 0.35), c)}</g>` + `<g transform="translate(150 50)">${P('M0 0C-14-14-20 0-13 6-16 14-4 16 0 6 4 16 16 14 13 6 20 0 14-14 0 0Z', f, c)}<circle cy="3" r="3.200" fill="${GOLD}"/></g>` }),
	shawl: (f, c) => ({ scarf: 1, back: P('M78 60Q66 104 72 140Q120 160 168 140Q174 104 162 60Z', dark(hexOf(f, c), 0.26), c), over: B('M120 15C90 14 70 34 72 68C73 94 68 112 66 134Q70 150 92 152Q82 128 84 106C78 92 78 78 84 62C92 44 106 38 120 38S148 44 156 62C162 78 162 92 156 106Q158 128 148 152Q170 150 174 134C172 112 167 94 168 68C170 34 150 14 120 15Z', f, c) + fold('M82 46q10-20 34-24M158 46q-10-20-34-24M76 100q-2 26 2 44M164 100q2 26-2 44', c) + B('M76 138C92 156 134 162 168 146Q172 160 160 168C130 178 92 170 74 154Q70 146 76 138Z', f, c) + fold('M88 156q36 14 72 4', c) }),
};

/* ---------- accessories ---------- */
const ACC = {
	sun: (c) => ({ face: `<path d="M84 76h34q0 21-16 21T84 76zM122 76h34q-2 21-18 21t-16-21z" fill="${mix(hex(c), PLUM, 0.35)}" stroke="${line(hex(c))}" stroke-width="2.200" stroke-linejoin="round"/><path d="M118 79q2-2 4 0" fill="none" stroke="${line(hex(c))}" stroke-width="3"/><path d="M90 80h10l-8 11zM128 80h10l-8 11z" fill="#fff" opacity=".4"/>` }),
	glasses: (c) => ({ face: `<g fill="#fff" fill-opacity=".18" stroke="${mix(hex(c), PLUM, 0.28)}" stroke-width="2.600"><circle cx="103" cy="84" r="13.500"/><circle cx="137" cy="84" r="13.500"/><path d="M116.500 82q3.500-3 7 0M89.500 82l-6-2M150.500 82l6-2" fill="none"/></g>` }),
	ear: (c) => ({ face: [82, 158].map((x) => star(x, 97, 0.600, GOLD) + `<circle cx="${x}" cy="106" r="5.500" fill="${pale(hex(c), 0.1)}" stroke="${line(hex(c))}" stroke-width="1.400"/><circle cx="${x - 1.500}" cy="104.500" r="1.500" fill="#fff"/>`).join('') }),
	neck: (c) => ({ chest: `<path d="M104 124Q108 152 120 158T136 124" fill="none" stroke="${line(GOLD)}" stroke-width="3.400"/><path d="M104 124Q108 152 120 158T136 124" fill="none" stroke="${GOLD}" stroke-width="2"/><g stroke="${line(hex(c))}" stroke-width="1">${heart(120, 164, 1.500, hex(c))}</g>` }),
	watch: (c) => ({ wrist: P(tube([[70, 210, 9], [69.500, 217, 8.500]]), hex(c), hex(c)) + '<circle cx="68" cy="213" r="6" fill="#fffaf4" stroke="#8f7a94" stroke-width="1.600"/><path d="M68 210v3.400l2.200 1.300" stroke="#54365c" stroke-width="1.300" fill="none" stroke-linecap="round"/>' }),
	belt: (c) => ({ waist: P('M84 199Q120 207 156 199L157 210Q120 218 83 210Z', hex(c), hex(c)) + `<rect x="112" y="201" width="16" height="13" rx="3" fill="none" stroke="${line(GOLD)}" stroke-width="4.500"/><rect x="112" y="201" width="16" height="13" rx="3" fill="none" stroke="${GOLD}" stroke-width="2.600"/>` }),
	gloves: () => ({}),
	pin: (c) => ({ pin: `<g transform="translate(96 158)"><g fill="${hex(c)}" stroke="${line(hex(c))}" stroke-width="1.100"><circle cy="-6" r="5"/><circle cx="6" cy="-2" r="5"/><circle cx="4" cy="5" r="5"/><circle cx="-4" cy="5" r="5"/><circle cx="-6" cy="-2" r="5"/></g><circle r="3.800" fill="${GOLD}"/></g>` }),
};
const hand = (m, f, c) => { const g = (x) => (m ? 240 - x : x); return P(`M${g(62)} 210Q${g(58)} 222 ${g(61)} 230Q${g(66)} 237 ${g(72)} 233Q${g(78)} 228 ${g(77)} 212ZM${g(74)} 214Q${g(82)} 218 ${g(80)} 226Q${g(77)} 228 ${g(74)} 222Z`, f, c); };

const FEET = [[100, 388], [140, 388]];
export const BOX = { all: '18 -16 204 440', T: '46 104 148 142', O: '34 104 172 244', B: '54 194 132 212', D: '40 104 160 290', H: '58 -10 124 126', S: '78 362 84 60', G: '34 218 70 88', face: '56 -14 128 144', skin: '78 30 84 92' };
const ZOOM_H = ['66 108 108 128', '70 10 120 74', '70 8 100 70', '64 -12 112 84', '54 -12 124 76', '60 2 120 72', '62 2 116 74', '58 6 124 104', '66 28 108 50', '58 6 124 174'];
const ZOOM_O = [0, 0, '46 104 148 126', 0, '46 104 148 148', '42 100 156 138', '46 104 148 128', '46 104 148 160'];
const ZOOM_G = ['34 218 68 74', '34 218 68 90', '34 118 68 102', '66 118 88 142', '34 212 68 46', '60 108 120 132', '50 116 104 156'];
const ZOOM_A = ['78 66 84 40', '78 62 84 44', '66 86 108 32', '94 116 52 60', '50 196 38 36', '78 190 84 36', '52 194 40 48', '76 138 40 40'];

/** Layers of a look, back to front. Missing slots are simply not drawn (used for the tray pictures).
 *  Every piece lies in <g class="g-SLOT">, each foot in <g class="ft">, the head in <g class="hd">, so the engine can move them. */
function layers(l, mood = 0) {
	const defs = [];
	SH = `sts${++uid}`;
	const C1 = `stm${++uid}`, C2 = `stn${uid}`;
	defs.push(clay(C1, 1.200, 4.500, 0.95, 0.5, 0.34) + clay(C2, 0.9, 4, 0.7, 0.4, 0.2) + `<linearGradient id="${SH}"><stop stop-color="#fff" stop-opacity=".12"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#7a3056" stop-opacity="0"/><stop offset="1" stop-color="#7a3056" stop-opacity=".07"/></linearGradient>`);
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
	const sk = person ? D.skins[l.skin] : '#f0d5c4';
	const skl = mix(sk, '#c2566a', 0.36);
	const hc = person ? D.hairColors[l.hc] : '#77728a';
	const hair = person ? HAIR[l.hair](hc, mix(hc, '#ffe9d6', 0.45)) : {};
	const tucked = l.T && ['blouse', 'knit', 'satin'].includes(row('T'));
	const o = [];
	// a person is a little slimmer and has a smaller head than the pieces in the tray
	const bt = person ? ' transform="matrix(.88 0 0 1 14.400 0)"' : '', ht = person ? ' transform="matrix(.84 0 0 .86 19.200 16.600)"' : '';
	const mat = (d, f = C1) => `<g filter="url(#${f})">${d}</g>`;
	const put = (slot, d) => d && o.push(`<g${bt}><g class="g-${slot}">${mat(d)}</g></g>`);
	const head = (slot, d, plain) => d && o.push(`<g class="hd"><g${ht}><g class="g-${slot}">${plain ? d : mat(d)}</g></g></g>`);
	if (G) put('G', G.back);
	if (H) head('H', H.back);
	if (person) head('F', hair.back);
	if (O) put('O', O.back);
	if (openLong) put('D', Dr.back);
	if (T) put('T', T.back);
	if (person || l.S) o.push(`<g${bt}>` + FEET.map(([x, y], k) => `<g class="ft ft${k}" filter="url(#${C1})">${person ? `<path d="${tube([[x, 330, 8.500], [x, y, 7.500], [x, y + 14, 8]])}" fill="${sk}"/>` : ''}${l.S ? `<g class="g-S"><g transform="translate(${x} ${y})${k ? ' scale(-1 1)' : ''} rotate(4)">${SHOES[row('S')](l.S.c)}</g></g>` : ''}</g>`).join('') + '</g>');
	if (person) o.push(`<path d="M110 104Q111 120 104 126L120 138L136 126Q129 120 130 104Z" fill="${sk}"/><path d="M110.500 113Q120 122 129.500 113L130 118Q120 127 110 118Z" fill="${skl}" opacity=".5"/>`);
	const bottom = () => {
		if (!l.B) return;
		put('B', make(BOTTOMS, row('B'), l.B).body);
	};
	if (tucked) put('T', T.body);
	bottom();
	if (T) put('T', (tucked ? '' : T.body) + T.top);
	const armed = (l.D && Dr.sleeves) || O; // something with its own sleeves covers the ones below
	if (Dr && !openLong) put('D', Dr.body + (Dr.sleeves ? Dr.top : ''));
	put('A', (acc.waist || '') + (acc.chest || ''));
	if (openLong) put('D', Dr.body + Dr.top);
	if (O) put('O', O.body + O.top);
	if (G && G.front && ['cross', 'messenger'].includes(row('G'))) put('G', G.front);
	const gc = glove ? hex(glove.c) : sk;
	const gl = glove ? gc : skl;
	const under = G && G.front && !['cross', 'messenger', 'back'].includes(row('G')) && !G.over;
	if (person || glove) o.push(`<g${bt}>${mat(hand(1, gc, gl), C2)}</g>`);
	if (under) put('G', G.front);
	if (person || glove) o.push(`<g${bt}>${mat(hand(0, gc, gl), C2)}</g>`);
	if (O) put('O', O.sleeves);
	else if (Dr && Dr.sleeves) put('D', Dr.sleeves);
	else if (T && !armed) put('T', T.sleeves);
	if (glove) put('A', P(tube([[70, 200, 11], [69, 214, 10]]) + tube([[170, 200, 11], [171, 214, 10]]), gc, gc));
	put('A', acc.wrist);
	if (G && G.front && (row('G') === 'back' || G.over)) put('G', G.front);
	if (H && H.loop) put('H', H.over);
	if (person) {
		if (hair.up && !(H && (H.hat || H.scarf))) head('F', hair.up);
		const [skin, look] = face(sk, hc, mood);
		head('F', mat(skin, C2) + look + mat(hair.front), 1);
		if (hair.over) head('F', hair.over);
	}
	head('A', acc.face);
	if (H && !H.loop) head('H', H.over);
	put('A', acc.pin);
	return { defs: defs.join(''), body: o.join(''), sk };
}

export function figure(l, { zoom = 'all', cls = '', shadow = zoom === 'all', back = '', mood = 0 } = {}) {
	const y = layers(l, mood);
	const own = { H: l.skin === undefined && l.H && ZOOM_H[l.H.i], G: l.G && ZOOM_G[l.G.i], O: l.O && ZOOM_O[l.O.i], A: l.A && l.A[0] && ZOOM_A[l.A[0].i] }[zoom];
	return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" viewBox="${own || BOX[zoom]}"${zoom === 'all' ? ' preserveAspectRatio="xMidYMax meet"' : ''} style="--sk:${y.sk}" aria-hidden="true" focusable="false"><defs>${y.defs}</defs>${back}${shadow ? '<ellipse cx="120" cy="413" rx="50" ry="7" fill="#6d4684" opacity=".22"/>' : ''}${y.body}</svg>`;
}

/** A square of fabric for the pattern and colour buttons. */
export function swatch(c, p = 0) {
	const [f, d] = fabric(c, p);
	return `<svg viewBox="0 0 36 36" aria-hidden="true" focusable="false">${d ? `<defs>${d}</defs>` : ''}<path d="M0 0h36v36H0z" fill="${f}"/></svg>`;
}

