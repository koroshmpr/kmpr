/**
 * Hand signs of «سنگ کاغذ قیچی ۱۵»: every sign is built at run time from a few parts (tapered tubes for fingers, one palm
 * blob, a sleeve), so all 15 drawings share proportions, line weight and light.
 * Poses follow the published RPS-15 chart (umop.com/rps15.htm); the art is our own.
 *
 * Canonical drawing: 200×200, the arm comes from the LEFT. The player's own hand is the mirrored one (.is-me in CSS):
 * that is how you see your own right hand.
 * Colours are CSS variables: --sk skin, --sd shade, --sl line, --nl nail, --sv / --sv2 sleeve.
 */
const n1 = (v) => Math.round(v * 10) / 10;
const lerp = (a, b, t) => a + (b - a) * t;

/** Catmull-Rom samples through points of any dimension. */
const spline = (p, per = 6) => {
	const out = [];
	for (let i = 0; i < p.length - 1; i++) {
		const [a, b, c, d] = [p[i - 1] || p[i], p[i], p[i + 1], p[i + 2] || p[i + 1]];
		for (let k = 0; k < per; k++) {
			const t = k / per;
			out.push(b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t * t * t)));
		}
	}
	out.push(p[p.length - 1]);
	return out;
};
const line = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${n1(p[0])} ${n1(p[1])}`).join('');

/** Outline of a tapered tube [[x, y, r], …] with a round tip; `k` shrinks the radius, `o` moves it (light side). */
const tube = (pts, k = 1, o = 0, from = 0, round = 0) => {
	const c = spline(pts);
	const L = [];
	const R = [];
	c.forEach((p, i) => {
		if (i < from) return;
		const a = c[Math.max(0, i - 1)];
		const b = c[Math.min(c.length - 1, i + 1)];
		const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
		const nx = -(b[1] - a[1]) / len;
		const ny = (b[0] - a[0]) / len;
		const kk = round ? k : lerp(1, k, Math.min(1, i / 5)); // the root has no shade → no seam on the palm
		const r = p[2] * kk;
		const s = o * p[2] * (round ? 1 : Math.min(1, i / 5));
		const x = p[0] - s * 0.6;
		const y = p[1] - s * 0.8;
		L.push([x + nx * r, y + ny * r]);
		R.push([x - nx * r, y - ny * r]);
		const a0 = Math.atan2(ny, nx);
		const cap = (list, dir) => {
			for (let q = 1; q < 8; q++) list.push([x + Math.cos(a0 + (dir * q * Math.PI) / 8) * r, y + Math.sin(a0 + (dir * q * Math.PI) / 8) * r]);
		};
		if (i === c.length - 1) cap(L, -1);
		else if (!i && round) {
			// walk from the right side to the left side around the root
			const keep = R.pop();
			const arc = [];
			cap(arc, 1);
			R.push(...arc, keep);
		}
	});
	return line([...L, ...R.reverse()]);
};
/** Closed smooth shape through points. */
const blob = (pts) => line(spline([...pts, pts[0]], 6)) + 'Z';

const fill = (d, c) => `<path d="${d}" fill="var(--${c})"/>`;
/** The ink is drawn below the fill: only its outer half shows. */
const ink = (d) => `<path class="h-ink" d="${d}"/>`;
const thin = (pts) => `<path class="h-fine" d="${line(spline(pts))}"/>`;

/** A finger: outline (open at the root), shade, light. */
const finger = (pts, { open = 0, nail = 0, round = 0 } = {}) => {
	let s = ink(tube(pts, 1, 0, open, round) + (round ? 'Z' : '')) + fill(tube(pts, 1, 0, 0, round) + 'Z', 'sd') + fill(tube(pts, 0.8, 0.18, 0, round) + 'Z', 'sk');
	if (nail) {
		const c = spline(pts);
		const e = c[c.length - 1];
		const a = c[c.length - 4];
		const deg = n1((Math.atan2(e[1] - a[1], e[0] - a[0]) * 180) / Math.PI);
		s += `<rect class="h-nail" x="${n1(-e[2] * 0.75)}" y="${n1(-e[2] * 0.56)}" width="${n1(e[2] * 1.35)}" height="${n1(e[2] * 1.12)}" rx="${n1(e[2] * 0.5)}" transform="translate(${n1(e[0])} ${n1(e[1])}) rotate(${deg})"/>`;
	}
	return s;
};

/** Several tubes / blobs melted into one body. */
const body = (...l) => l.map((p) => ink(p[0].length > 3 ? blob(p) : tube(p, 1, 0, 0, 1) + 'Z')).join('')
	+ l.map((p) => fill(p[0].length > 3 ? blob(p) : tube(p, 1, 0, 0, 1) + 'Z', 'sd')).join('')
	+ l.map((p) => fill(tube(p, 0.86, 0.12, 0, 1) + 'Z', 'sk')).join('');

/** Forearm from the wrist (x, y) toward the elbow (ex, ey), with a sleeve. */
const arm = (x, y, ex, ey, r = 19) => {
	const len = Math.hypot(ex - x, ey - y);
	const at = (d, rr) => [x + ((ex - x) * d) / len, y + ((ey - y) * d) / len, rr];
	const skin = [at(6, r - 1), at(20, r), at(40, r + 3)];
	const far = 420; // long enough to reach the edge of the arena while the fists meet in the middle
	const slv = [at(22, r + 7), at(far, r + 40)];
	const cuff = [at(21, r + 9), at(26, r + 9.5), at(31, r + 9.5)];
	const flat = (p) => {
		const c = spline(p);
		const d = [(ex - x) / len, (ey - y) / len];
		const side = (m) => c.map((q) => [q[0] - d[1] * q[2] * m, q[1] + d[0] * q[2] * m]);
		return line([...side(1), ...side(-1).reverse()]) + 'Z';
	};
	const w = (k, o) => tube(skin, k, o, 0, 1) + 'Z';
	return ink(w(1, 0)) + fill(w(1, 0), 'sd') + fill(w(0.86, 0.12), 'sk')
		+ ink(flat(slv)) + fill(flat(slv), 'sv2') + fill(flat(slv.map((p) => [p[0] - 2, p[1] - 3, p[2] - 5])), 'sv')
		+ ink(flat(cuff)) + fill(flat(cuff), 'cf');
};

/** Skin over the outline where the palm meets the wrist: only two short creases stay. */
const wrist = (x, y, ex, ey, r = 19) => {
	const len = Math.hypot(ex - x, ey - y);
	const at = (d) => [x + ((ex - x) * d) / len - 1, y + ((ey - y) * d) / len - 1.5, r * 0.72];
	return fill(tube([at(-r), at(17 - r * 0.72)], 1, 0, 0, 1) + 'Z', 'sk'); // ends before the cuff
};

/* ---------- the open/closed hand, fingers up, thumb on the left ---------- */
const BASE = [[-25, -62], [-8, -67], [9, -65], [25, -57]]; // index … pinky
const LEN = [62, 71, 65, 50];
const RAD = [10, 10.4, 10, 8.8];
const PALM = [[-17, 4], [-30, -14], [-35, -38], [-35, -60], [-22, -72], [0, -76], [20, -73], [34, -61], [35, -38], [28, -14], [17, 4], [0, 8]];
const THUMB = {
	up: [[-12, -18, 15], [-34, -30, 13], [-60, -38, 10.5], [-88, -38, 8.6]],
	side: [[-14, -14, 15], [-32, -32, 13], [-43, -54, 10.5], [-46, -78, 8.8]],
	cross: [[-14, -14, 14], [-27, -31, 11.5], [-17, -43, 10.4], [7, -45, 9.4]],
	fold: [[-14, -14, 14], [-25, -30, 11.5], [-9, -42, 10.2], [18, -42, 9.2]],
};
/**
 * f: per finger an angle in degrees (straight), null (curled) or a list of points; th: thumb pose or points;
 * r: rotation, at: wrist position, s: scale, m: mirrored (thumb on the other side), e: elbow, back: back of the hand.
 */
const hand = ({ f, th, r = 0, at, s = 1, m = 1, e, back = 0, creases = 0 }) => {
	const a = (r * Math.PI) / 180;
	const T = (p) => {
		const x = p[0] * s * m;
		const y = p[1] * s;
		return [at[0] + x * Math.cos(a) - y * Math.sin(a), at[1] + x * Math.sin(a) + y * Math.cos(a), (p[2] || 0) * s];
	};
	const TT = (l) => l.map(T);
	const shape = PALM.map((p) => (back ? [p[0], p[1] > -40 ? p[1] : p[1] * 0.88] : p));
	let far = '';
	let near = '';
	f.forEach((v, i) => {
		const x = BASE[i][0];
		const y = BASE[i][1] * (back ? 0.9 : 1);
		const len = LEN[i] * (back ? 1.1 : 1);
		const R = RAD[i];
		if (v && v.claw !== undefined) {
			const q = (v.claw * Math.PI) / 180;
			const up = (d, rr, k = 1) => [x + Math.sin(q) * d * k, y + 6 - Math.cos(q) * d, rr];
			far += finger(TT([up(0, R), up(20, R), up(34, R)]));
			near += finger(TT([up(36, R + 0.4), up(22, R + 0.8), up(8, R)]), { nail: 1, round: 1 });
		} else if (Array.isArray(v)) far += finger(TT(v), { nail: back });
		else if (v === null) {
			if (back) far = finger(TT([[x, y + 8, R], [x, y - 8, R + 0.6], [x, y - 17, R]])) + far;
			else near += finger(TT([[x, y - 9, R], [x, y + 8, R], [x * 0.94, y + 25, R - 0.8]]), { nail: 1, round: 1 });
		} else {
			const q = (v * Math.PI) / 180;
			const pt = (d, rr) => [x + Math.sin(q) * d, y + 6 - Math.cos(q) * d, rr];
			far += finger(TT([pt(0, R), pt(len * 0.45, R), pt(len * 0.8, R - 0.6), pt(len, R - 1.8)]), { nail: back });
			if (!back) [0.4, 0.72].forEach((k) => (far += thin(TT([pt(len * k, 0), pt(len * k, 0)].map((p, j) => [p[0] + (j ? 5 : -5), p[1]])))));
		}
	});
	const palm = blob(TT(shape));
	const lit = blob(TT(shape).map((p) => [lerp(p[0], at[0] - Math.sin(-a) * 36, 0.09) - 1.2, lerp(p[1], at[1] - Math.cos(a) * 36, 0.09) - 1.6]));
	const thumb = Array.isArray(th) ? th : THUMB[th];
	const outer = th === 'up' || th === 'side' || Array.isArray(th);
	const t = thumb ? finger(TT(thumb), { open: outer ? 0 : 7, nail: back || !outer }) : '';
	return arm(at[0], at[1], e[0], e[1], 19 * s) + ink(palm) + (outer ? t : '') + far + fill(palm, 'sd') + fill(lit, 'sk')
		+ (outer && thumb ? fill(tube(TT(thumb.slice(0, 2)), 0.8, 0.1) + 'Z', 'sk') : '')
		+ wrist(at[0], at[1], e[0], e[1], 19 * s) + (creases ? creases.map((c) => thin(TT(c))).join('') : '') + near + (outer ? '' : t);
};
const LINES = [[[-6, -14], [-12, -30], [-22, -42]]];
const KNUCK = [-25, -8, 9, 25].map((x, i) => [-4, 0, 4].map((d) => [x + d, [-54, -59, -57, -50][i] - (d ? 0 : 3)]));

const SIGNS = [
	/* rock */ () => hand({ f: [null, null, null, null], th: 'cross', r: 90, at: [56, 100], s: 1.36, e: [-60, 104] }),
	/* fire */ () => hand({ f: [-7, 0, 7, null], th: 'fold', r: 4, at: [92, 164], e: [20, 260], s: 1.12 }),
	/* scissors */ () => hand({ f: [-14, 14, null, null], th: 'fold', r: 90, at: [48, 104], e: [-60, 112], s: 1.08 }),
	/* snake */ () => {
		const back = [[58, 151, 19], [56, 122, 23], [64, 88, 22], [88, 66, 15]];
		return arm(58, 164, 8, 252, 19) + body(back) + wrist(58, 164, 8, 252)
			+ finger([[74, 72, 14], [100, 52, 11.5], [134, 44, 10.4], [168, 60, 8.4]])
			+ finger([[70, 78, 15], [98, 61, 12], [134, 55, 10.8], [165, 70, 8.6]], { open: 11 })
			+ finger([[64, 124, 17], [84, 112, 12.5], [116, 102, 10.6], [150, 96, 9]], { open: 6, nail: 0 })
			+ thin([[98, 56], [101, 64], [100, 72]]) + thin([[134, 48], [136, 56], [134, 64]]) + thin([[112, 95], [115, 103], [114, 110]]);
	},
	/* human */ () => hand({ back: 1, f: [[[-24, -48, 10.4], [-33, -80, 10.2], [-30, -110, 9.8], [-38, -136, 8.4]], [[-6, -52, 10.6], [6, -84, 10.4], [22, -106, 9.8], [30, -134, 8.4]], null, null], th: [[-14, -14, 15], [-34, -26, 12], [-45, -40, 10], [-46, -54, 9]], r: 176, at: [84, 34], e: [-20, -40], s: 1.12, creases: KNUCK }),
	/* tree */ () => hand({ f: [null, null, null, null], th: 'up', m: -1, r: 90, at: [54, 82], e: [-60, 76], s: 1.18 }),
	/* wolf */ () => arm(52, 150, -30, 222)
		+ finger([[66, 118, 12], [54, 78, 11], [50, 30, 7.8]])
		+ finger([[80, 104, 12], [84, 66, 11.5], [106, 46, 11], [122, 66, 10], [116, 96, 9]], { round: 1 })
		+ finger([[88, 112, 12], [94, 76, 11.5], [114, 60, 11], [130, 80, 10], [124, 106, 9]], { round: 1 })
		+ body([[60, 141, 18], [70, 130, 25], [88, 122, 22]], [[62, 140, 20], [96, 156, 13.5], [126, 152, 10.5], [156, 158, 8.8]], [[84, 118, 18], [120, 112, 11.5], [150, 106, 10], [182, 100, 8.4]]) + wrist(52, 150, -30, 222),
	/* sponge */ () => hand({ f: [0, 1, 2, 3].map((i) => ({ claw: [-20, -7, 7, 21][i] })), th: [[-14, -14, 15], [-40, -26, 13], [-62, -42, 10.8], [-54, -62, 10]], r: 78, at: [46, 118], e: [-50, 150], s: 1.16 }),
	/* paper */ () => hand({ back: 1, f: [2, 0, -2, -4], th: 'side', r: 90, at: [36, 104], e: [-60, 112], s: 1.08, creases: KNUCK }),
	/* air */ () => arm(50, 150, -30, 220)
		+ finger([[62, 86, 15], [92, 40, 11], [138, 34, 10.4], [170, 66, 9], [168, 92, 8]], { round: 1 })
		+ finger([[62, 92, 15], [90, 50, 11.5], [132, 44, 10.8], [162, 72, 9.6], [160, 98, 8.6]], { round: 1 })
		+ body([[57, 140, 19], [57, 120, 25], [62, 98, 20], [84, 66, 13], [122, 56, 11.4], [150, 78, 10.4], [150, 108, 9]], [[56, 138, 20], [84, 146, 14], [118, 142, 11.5], [146, 118, 9.4]]) + wrist(50, 150, -30, 220) + thin([[139, 106], [149, 112], [160, 110]]),
	/* water */ () => hand({ back: 1, f: [-7, -2, 3, 9], th: 'side', r: 178, at: [90, 34], e: [-10, -40], s: 1.12, creases: KNUCK }),
	/* dragon */ () => hand({ f: [[[-27, -52, 10.4], [-44, -78, 10.2], [-42, -104, 9.8], [-26, -106, 9.4], [-19, -84, 9]], -2, 19, 21], th: 'up', creases: LINES, r: 90, at: [44, 112], e: [-60, 150], s: 1.05 }),
	/* devil */ () => hand({ f: [-8, null, null, 10], th: 'cross', r: 3, at: [92, 164], e: [20, 260], s: 1.12 }),
	/* lightning */ () => hand({ f: [null, null, null, 6], th: 'cross', r: 90, at: [50, 94], e: [-60, 104], s: 1.12 }),
	/* gun */ () => hand({ f: [0, null, null, null], th: 'up', r: 90, at: [46, 116], e: [-60, 124], s: 1.08 }),
];

const cache = [];
/** Inner SVG markup of sign i. */
export const signMarkup = (i) => (cache[i] ||= SIGNS[i]());
export const signSvg = (i, cls = '') => `<svg class="rps-sign ${cls}" width="100%" height="100%" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${signMarkup(i)}</svg>`;
