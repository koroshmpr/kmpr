/**
 * «گشنه‌سواران» — the two hungry riders, drawn like a Japanese animated western: thin ink, flat colours with one hard violet shadow,
 * and the light of the sunset along their edges.
 * 0 = «بیلی نونی» (blue: long and lean, a duster coat in the wind, dark hair over cold blue eyes, an ear of wheat between the teeth),
 * 1 = «جو کبابی» (red: a mountain with a straw-coloured mane and moustache, always angry with hunger).
 * Both look to the right; the page turns them round. Their bellies grow with the meal (0..4). Feet at 0,0.
 */
import { held } from './arms.js';
import { TEAM, INK, dot, line, path, rim } from './art.js';

export const HUNTERS = [{ name: 'بیلی نونی', neck: [3, -153], arm: [17, -138], h: 224, head: 0.47 }, { name: 'جو کبابی', neck: [6, -131], arm: [35, -112], h: 214, head: 0.56 }];
const WHITE = '#fdf3e4', STEEL = '#eef3fc';
const COAT = ['#cda066', '#8d6257'], LEATHER = ['#85502f', '#4f2d2e'], JEANS = ['#5367a6', '#343a6e'];
/** A shape with its hard shadow (sd, cut to the shape) and an ink line round it. */
const P = (g, base, d, shade, sd, w = 1.5) => {
	const p = new Path2D(d);
	g.fillStyle = base; g.fill(p);
	if (shade) { g.save(); g.clip(p); path(g, shade, sd); g.restore(); }
	if (w) { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(p); }
};
/** A star with five points. */
const star = (g, fill, x, y, r, q) => { g.fillStyle = fill; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 5) * Math.PI - Math.PI / 2, k = i % 2 ? q : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.closePath(); g.fill(); };
const ink = (g, d, w = 1.1) => line(g, INK, w, d);
const boot = (g, x, k = 1) => {
	g.save(); g.translate(x, 0); g.scale(k, 1);
	P(g, LEATHER[0], 'M1 -36Q9 -31 18 -36L17 -13Q29 -11 33 -1.4H13L10 -4V0H1L2 -14Z', LEATHER[1], 'M-2 -40H9L10 -9H40V4H-2Z');
	ink(g, 'M6 -24Q10 -20 15 -24M6 -18Q10 -15 15 -17'); line(g, '#ffd98a', 1.6, 'M1 -10L-5 -11'); star(g, '#ffd98a', -7, -11, 4.2, 1.7);
	g.restore();
};
const FORK = 'M0 6V-16M-4 -27V-21Q-4 -16 0 -16Q4 -16 4 -21V-27M0 -16V-27';
const fork = (g, x, y, r) => { g.save(); g.translate(x, y); g.rotate(r); line(g, INK, 3.4, FORK); line(g, STEEL, 1.6, FORK); g.restore(); };

const BODY = [
	(g, b) => {
		const w = b * 5.4, T = TEAM[0];
		// the coat behind him, blue inside, caught by the wind
		P(g, T[2], 'M-18 -146Q-30 -90 -62 -40L-46 -44L-50 -26L-30 -38L-22 -24L-6 -40L14 -40L26 -26L36 -40L48 -32L24 -146Z', '#142f78', 'M-20 -150L-34 -60L-30 -20H60L30 -90Z');
		boot(g, 6, 0.94); boot(g, -25, 0.94);
		P(g, JEANS[0], 'M-1 -102H17Q23 -66 24 -31H9Q8 -66 -1 -102Z', JEANS[1], 'M-3 -104H8Q15 -66 15 -28H3Z'); P(g, JEANS[0], 'M-15 -102H5Q0 -66 -6 -31H-23Q-22 -66 -15 -102Z', JEANS[1], 'M-20 -104H-8Q-14 -66 -14 -28H-32Z');
		ink(g, 'M-15 -62Q-11 -60 -8 -63M11 -62Q15 -60 19 -63');
		P(g, WHITE, `M-12 -152H17C${18 + w} -134 ${22 + w * 1.35} -108 ${14 + w * 0.75} -97H-13Z`, '#c9aeb4', 'M-16 -156H-2Q2 -124 -3 -92H-18Z');
		ink(g, `M6 -148Q${8 + w * 0.5} -124 ${5 + w * 0.3} -98`); for (const y of [-126, -116, -106]) dot(g, INK, 9 + w * 0.5 * (1 - Math.abs(y + 116) / 34), y, 1);
		if (b > 2) ink(g, `M${10 + w} -104Q${7 + w} -101 ${3 + w * 0.8} -103`);
		P(g, LEATHER[0], `M-15 -103Q2 -97 ${16 + w * 0.78} -103L${15 + w * 0.5} -94Q2 -88 -15 -94Z`, LEATHER[1], 'M-18 -97H60V-86H-18Z'); P(g, '#ffd98a', 'M-3 -102.500H9Q11.500 -97 9 -91H-3Q-5.500 -97 -3 -102.500Z', '#c98a3a', 'M-6 -96H14V-88H-6Z', 1.2);
		// the coat in front
		P(g, COAT[0], 'M-20 -149Q-13 -155 -7 -153L-12 -98L-20 -32L-31 -46L-52 -32Q-30 -90 -20 -149Z', COAT[1], 'M-28 -156L-13 -152Q-22 -92 -31 -30H-60Z');
		P(g, COAT[0], `M12 -153Q24 -154 26 -147Q34 -100 62 -36L44 -46L32 -28L${15 + w * 0.95} -96Q${17 + w * 1.05} -126 12 -153Z`, COAT[1], 'M24 -150Q36 -96 70 -28L46 -36L36 -72Z');
		ink(g, 'M-22 -84L-32 -56M-19 -70L-24 -50M36 -84L48 -56M31 -74L38 -54');
		P(g, '#e4bd84', 'M-7 -155L-21 -148L-16 -132L-20 -127L-8 -108Q-3 -132 -3 -148Z', COAT[1], 'M-8 -156L-3 -150Q-4 -128 -9 -106L-13 -118Z'); P(g, '#e4bd84', `M13 -155L27 -148L22 -132L26 -127L${13 + w * 0.8} -108Q10 -132 9 -148Z`);
		fork(g, -27, -82, -0.3); fork(g, -22, -84, -0.08); fork(g, -17, -82, 0.14);
		P(g, LEATHER[0], 'M-33 -84L-11 -82L-15 -56Q-21 -50 -27 -56Z', LEATHER[1], 'M-36 -86H-25L-21 -46H-34Z');
		P(g, '#e8a883', 'M-8 -164H12L13 -148Q3 -140 -8 -150Z', '#9c5358', 'M-10 -166H20V-154Q4 -146 -10 -152Z');
		P(g, T[1], 'M-15 -157Q2 -148 19 -158Q20 -147 11 -144L5 -131L-4 -143Q-15 -147 -15 -157Z', T[2], 'M-18 -152Q0 -142 6 -141L6 -126H-18Z');
		P(g, T[1], 'M-12 -155Q-26 -166 -44 -160Q-37 -156 -48 -148Q-30 -146 -12 -150Z', T[2], 'M-50 -152Q-28 -154 -12 -152V-144H-50Z');
	},
	(g, b) => {
		const w = b * 5.4, T = TEAM[1];
		P(g, T[2], 'M-18 -132Q-38 -150 -66 -142Q-56 -136 -70 -126Q-46 -122 -18 -122Z'); P(g, T[1], 'M-20 -128Q-44 -130 -62 -114Q-51 -112 -58 -100Q-38 -106 -18 -118Z', T[2], 'M-66 -106Q-42 -114 -18 -122V-96H-66Z');
		boot(g, 9, 1.2); boot(g, -36, 1.2);
		P(g, JEANS[0], 'M2 -74H33Q40 -50 37 -31H12Q12 -52 2 -74Z', JEANS[1], 'M0 -76H16Q23 -50 21 -28H6Z'); P(g, JEANS[0], 'M-29 -74H9Q2 -50 -6 -31H-34Q-37 -52 -29 -74Z', JEANS[1], 'M-40 -76H-18Q-24 -50 -20 -28H-42Z');
		ink(g, 'M-26 -46Q-20 -43 -14 -46M20 -46Q26 -43 32 -47');
		const torso = `M-31 -128Q4 -138 40 -128C${50 + w * 0.6} -112 ${44 + w * 1.2} -74 ${30 + w * 0.8} -67H-25C${-36 - w * 0.2} -76 -50 -108 -31 -128Z`;
		P(g, '#d84b4b', torso, '#8c2a48', 'M-10 -140H8Q-2 -104 8 -62H-14Z', 0);
		g.save(); g.clip(new Path2D(torso));
		ink(g, `M8 -132Q${12 + w * 0.6} -100 ${8 + w * 0.5} -66`); for (const y of [-100, -90, -80]) dot(g, INK, 13 + w * 0.6, y, 1.2);
		P(g, LEATHER[0], 'M-70 -142H-13Q-2 -104 -9 -60H-70Z', LEATHER[1], 'M-70 -142H-30Q-23 -100 -28 -60H-70Z'); P(g, LEATHER[0], `M27 -142Q${36 + w * 0.9} -104 ${26 + w * 0.8} -60H100V-142Z`, LEATHER[1], `M${43 + w * 0.7} -142H100V-60H${37 + w}Z`);
		ink(g, 'M-24 -92L-13 -91M-24 -92L-23 -78');
		g.restore(); g.strokeStyle = INK; g.lineWidth = 1.7; g.stroke(new Path2D(torso));
		star(g, INK, -19, -106, 8.4, 3.8); star(g, '#ffd98a', -19, -106, 6.2, 2.7);
		P(g, LEATHER[1], `M${-31 - w * 0.15} -80Q4 -70 ${34 + w} -80L${31 + w * 0.7} -68Q4 -58 -30 -68Z`); P(g, '#ffd98a', 'M-3 -79H17Q20 -71 17 -63H-3Q-6 -71 -3 -79Z', '#c98a3a', 'M-8 -70H24V-58H-8Z'); ink(g, 'M3 -75v3q0 3 4 3t4 -3v-3M7 -75v9', 1.2);
		P(g, '#e59d76', 'M-14 -146H22L26 -126Q6 -112 -16 -126Z', '#94494f', 'M-18 -148H30V-134Q6 -122 -18 -130Z');
	},
];

/**
 * The heads in face units (chin at y = 46, eyes at −6), seen three quarters from the front.
 * mood: 0 on the hunt · 1 mouth wide open · 2 chewing · 3 sad · 4 laughing
 */
const eyes = (g, mood, iris, k) => {
	if (mood === 4) return ink(g, 'M-14 -3Q-3 -15 9 -4M18 -4Q26 -15 33 -4', 2.8);
	const open = mood === 1 ? 6 : mood === 3 ? 2 : 0;
	const one = (x0, x1, cx, r) => {
		const d = `M${x0} ${-6 - open * 0.3}Q${cx - 3} ${-14 - open} ${x1} ${-9 - open * 0.6}Q${x1 + 1} -1 ${cx} 1Q${x0 + 3} 1 ${x0} ${-6 - open * 0.3}Z`, p = new Path2D(d), y = -6 - open * 0.3;
		g.fillStyle = '#fff'; g.fill(p);
		g.save(); g.clip(p);
		dot(g, iris[1], cx + 1, y, r, r * 1.25); dot(g, iris[0], cx + 1, y + 2.4, r * 0.72, r * 0.8); dot(g, INK, cx + 1, y, r * 0.42, r * 0.55);
		path(g, 'rgba(60,30,80,.34)', `M${x0 - 2} ${-22 - open}H${x1 + 4}V${-8.500 - open * 0.8}L${x0 - 2} ${-6 - open * 0.5}Z`); dot(g, '#fff', cx + 2.6, y - 2.2, 1.5, 1.8);
		g.restore();
		ink(g, `M${x0 - 1.5} ${-4.500 - open * 0.3}Q${cx - 3} ${-15 - open} ${x1 + 1} ${-9 - open * 0.6}`, 2.9 * k); ink(g, `M${x0 + 5} 2Q${cx} 3.500 ${x1 - 2} 1`, 1);
	};
	one(-13, 10, -1, 5.2); one(18, 32, 25, 4);
};
const BROW = {
	0: 'M-19 -20L-4 -24L13 -13L12 -9L-5 -17ZM17 -13L32 -23L35 -20L18 -9Z', 1: 'M-17 -29L-3 -34L11 -29L11 -25L-4 -28ZM18 -29L30 -33L35 -27L18 -25Z',
	3: 'M-18 -14L8 -28L12 -25L-14 -10ZM17 -25L20 -28L36 -15L33 -12Z',
};
const HEAD = [
	(g, mood) => {
		const S = ['#f6bd93', '#b96e63'], H = ['#5b3a4a', '#33203a'], T = TEAM[0], o = mood === 1 ? 9 : 0, hunt = mood === 0 || mood === 2;
		P(g, H[0], 'M-26 -58L-54 -22L-44 -22L-58 6L-44 0L-48 24L-34 10L-28 30L-14 4V-58Z', H[1], 'M-60 -30L-36 -34L-46 -8L-32 -10L-36 14L-24 8L-20 34H-64Z', 2.4);
		P(g, S[0], `M-31 -60V-2L-26 ${16 + o * 0.6}L5 ${43 + o}Q13 ${48 + o} 21 ${42 + o}L30 ${23 + o * 0.7}L35 6L32 -8L36 -22L35 -60Z`, S[1], `M-34 -62H40V-24L30 -18L12 -23L-2 -17L-12 -25Q-22 -6 -12 ${22 + o}L6 ${50 + o}H-34Z`, 2.4);
		P(g, S[0], 'M-25 -18Q-37 -24 -38 -9Q-36 10 -25 6Z', S[1], 'M-42 -8H-20V14H-42Z', 2.2); ink(g, 'M-32 -13Q-28 -12 -30 -1', 1.6);
		eyes(g, mood, ['#7fd0ff', '#1f5fd8'], 1);
		path(g, H[1], hunt ? BROW[0] : mood === 3 ? BROW[3] : BROW[1]);
		// the nose: one line and its shadow
		path(g, S[1], 'M17 2L25 13L16 15Z'); ink(g, 'M19 -4L26 12Q23 15 17 15', 1.9);
		if (mood === 1) { P(g, '#6d1b33', `M2 24L30 21Q30 ${40 + o} 15 ${42 + o}Q4 ${41 + o} 2 24Z`, '#f0717a', `M0 ${36 + o * 0.7}Q14 ${28 + o * 0.7} 34 ${36 + o * 0.7}V60H0Z`, 2.2); path(g, '#fff', 'M4 24.500L28.500 22V27L5 29Z'); }
		else if (mood === 4) { P(g, '#fff', 'M-2 23Q14 28 31 19Q29 37 15 38Q2 37 -2 23Z', null, '', 2.2); ink(g, 'M1 29Q15 34 30 26', 1.1); }
		else if (mood === 3) { ink(g, 'M6 29Q10 24 14 28T24 26', 2.2); P(g, '#bfe4ff', 'M-22 -22Q-29 -10 -22 -7Q-15 -10 -22 -22Z', null, '', 1.6); }
		else ink(g, mood === 2 ? 'M8 28Q15 30 21 26' : 'M4 28Q14 29 25 23M23 21L27 22', 2.2);
		if (mood === 2) { path(g, '#ffd2ad', 'M-18 14Q-20 32 -4 32Q8 30 4 18Q-6 8 -18 14Z'); ink(g, 'M-17 22Q-14 34 0 31', 1.8); }
		ink(g, `M12 ${35 + o}Q15 ${36 + o} 18 ${34 + o}`, 1.4);
		if (hunt || mood === 3) { ink(g, 'M20 26L56 32', 3); line(g, '#f3cf78', 1.7, 'M20 26L56 32'); for (const [x, y] of [[46, 28], [51, 27], [49, 34], [55, 35], [57, 30]]) { dot(g, INK, x, y, 4.2, 2.8, 0.3); dot(g, '#f3cf78', x, y, 3.2, 1.9, 0.3); } }
		// hair over the forehead
		P(g, H[0], 'M-35 -62L-34 -10L-27 -26L-24 -8L-15 -30L-8 -19L0 -34L7 -21L14 -36L22 -22L27 -34L36 -16L38 -62Z', H[1], 'M-40 -64H42V-40L24 -30L12 -44L-2 -40L-14 -36L-26 -16L-40 -6Z', 2);
		line(g, '#93677a', 1.8, 'M-30 -40L-28 -30M-14 -42L-12 -34M4 -44L6 -36M24 -44L26 -38');
		g.save(); g.translate(0, 2);
		P(g, '#3f2530', 'M-84 -66Q-44 -36 2 -37Q54 -37 90 -70Q62 -54 2 -54Q-52 -54 -84 -66Z', null, '', 2);
		P(g, '#a06a48', 'M-39 -50C-44 -80 -40 -106 -25 -111C-12 -114 0 -107 6 -101C13 -110 29 -114 38 -105C49 -92 46 -68 43 -50Q2 -40 -39 -50Z', '#64393d', 'M-52 -118H-18Q-30 -80 -14 -40H-52ZM-14 -112Q3 -98 6 -76Q12 -98 26 -112L6 -102Z', 2.4);
		P(g, T[1], 'M-41 -65Q2 -54 45 -65L43 -50Q2 -40 -39 -50Z', T[2], 'M-46 -70H-20Q-24 -52 -16 -40H-46Z', 2);
		P(g, '#b87c54', 'M-94 -76Q-68 -51 -40 -50.500Q2 -41 44 -50.500Q72 -53 99 -80Q94 -50 50 -41Q2 -31 -46 -41Q-88 -48 -94 -76Z', '#744444', 'M-100 -82Q-70 -52 -44 -46Q2 -36 48 -46Q60 -48 70 -54L74 -20H-100Z', 2.4);
		g.restore();
	},
	(g, mood) => {
		const S = ['#f3a67d', '#a9565a'], H = ['#f7d489', '#b57a4e'], T = TEAM[1], o = mood === 1 ? 9 : 0, hunt = mood === 0 || mood === 2;
		P(g, H[0], 'M-28 -60L-64 -32L-52 -32L-72 -6L-55 -9L-66 18L-48 10L-54 40L-36 22L-30 46L-12 20V-60Z', H[1], 'M-76 -30L-46 -38L-58 -14L-42 -16L-50 10L-34 6L-38 28L-24 20L-24 54H-80Z', 2.2);
		P(g, S[0], `M-35 -60V2L-32 ${24 + o * 0.6}L-10 ${46 + o}H22L34 ${28 + o * 0.7}L38 8L35 -7L39 -20L38 -60Z`, S[1], `M-38 -62H44V-24L32 -17L12 -22L-4 -16L-14 -24Q-26 0 -12 ${30 + o}L4 ${54 + o}H-38Z`, 2.2);
		P(g, S[0], 'M-28 -20Q-41 -26 -42 -9Q-40 12 -28 7Z', S[1], 'M-46 -8H-22V16H-46Z', 2); ink(g, 'M-36 -14Q-31 -12 -33 -1', 1.5);
		eyes(g, mood, ['#ffb65c', '#8c3b1c'], 1.1);
		g.save(); g.translate(0, hunt ? 1 : 0); g.lineWidth = 3; g.strokeStyle = H[0]; g.lineJoin = 'round'; const br = new Path2D(hunt ? BROW[0] : mood === 3 ? BROW[3] : BROW[1]); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(br); g.strokeStyle = H[0]; g.lineWidth = 3; g.stroke(br); g.fillStyle = H[0]; g.fill(br); g.restore();
		if (hunt) ink(g, 'M12 -22L14 -14M18 -22L17 -14', 1.6);
		// an old scar over the cheek
		line(g, '#ffd3b8', 2, 'M-20 4L-8 14'); ink(g, 'M-20 8L-15 4M-15 12L-10 8', 1);
		P(g, S[0], 'M13 -4Q11 6 9 9Q9 17 18 17Q29 18 30 11Q28 4 22 -4', S[1], 'M6 11Q18 15 34 9V24H6Z', 1.9);
		if (mood === 1) { P(g, '#6d1b33', `M-4 22L34 20Q35 ${44 + o} 15 ${46 + o}Q-3 ${45 + o} -4 22Z`, '#f0717a', `M-6 ${38 + o * 0.7}Q14 ${29 + o * 0.7} 38 ${38 + o * 0.7}V64H-6Z`, 2.1); path(g, '#fff', 'M-2 23L32 21V29L0 30Z'); }
		else if (mood === 4) { P(g, '#fff', 'M-5 24Q15 28 34 22Q32 42 15 43Q-3 42 -5 24Z', null, '', 2); ink(g, 'M-3 32Q15 37 33 30', 1.1); }
		else if (mood === 3) { ink(g, 'M4 38Q14 31 25 37', 2.2); P(g, '#bfe4ff', 'M-25 -22Q-33 -8 -25 -5Q-17 -8 -25 -22Z', null, '', 1.5); }
		else if (mood === 2) { path(g, '#ffc09a', 'M-20 14Q-24 36 -6 36Q8 34 4 20Q-6 8 -20 14Z'); ink(g, 'M-20 24Q-16 38 -2 35M10 36Q16 38 22 35', 1.7); }
		else { P(g, '#fff', 'M-2 25Q15 22 31 24L28 37Q14 41 1 38Z', null, '', 2); ink(g, 'M0 31.500Q15 32 30 30M8 24V39M16 23.500V39.500M23 23.500V38.500', 1.1); }
		const m = mood === 1 ? -5 : mood === 4 ? -2 : 0;
		g.save(); g.translate(0, m);
		P(g, H[0], 'M19 15Q4 9 -11 20Q-22 32 -27 62L-20 56L-19 68Q-6 56 0 42Q6 29 19 28Z', H[1], 'M-32 70L-18 32Q-4 22 19 23V28L8 32Q-2 58 -20 74Z', 2.1); P(g, H[0], 'M19 15Q31 9 38 19Q45 32 52 56L45 53L45 63Q35 54 32 42Q28 29 19 28Z', H[1], 'M19 23Q32 20 40 32L56 64H42Q34 56 31 40L19 32Z', 2.1);
		ink(g, 'M8 18Q-5 22 -12 40M13 22Q3 26 -3 38M29 18Q36 24 41 38M25 22Q30 27 33 36', 1.4);
		g.restore();
		P(g, H[0], 'M-39 -62L-38 -6L-31 -20L-28 -4L-19 -30L-10 -22L-3 -36L7 -24L16 -38L25 -24L30 -36L39 -18L41 -62Z', H[1], 'M-44 -64H46V-42L26 -31L14 -46L-2 -42L-16 -36L-30 -12L-44 -2Z', 1.9);
		g.save(); g.translate(1, 1);
		P(g, '#4a1f22', 'M-90 -62Q-48 -34 2 -35Q58 -35 96 -66Q66 -52 2 -52Q-56 -52 -90 -62Z', null, '', 2);
		P(g, '#cf6f3c', 'M-42 -48C-46 -74 -45 -96 -29 -101C-14 -105 0 -99 6 -94C14 -103 33 -105 42 -96C53 -84 50 -64 47 -48Q2 -38 -42 -48Z', '#873a3a', 'M-56 -108H-20Q-33 -76 -16 -36H-56ZM-16 -103Q3 -90 6 -70Q13 -90 30 -104L6 -95Z', 2.2);
		P(g, T[1], 'M-44 -62Q2 -52 49 -62L47 -48Q2 -38 -42 -48Z', T[2], 'M-50 -66H-22Q-26 -50 -18 -38H-50Z', 1.9);
		P(g, '#e08a50', 'M-100 -70Q-74 -49 -43 -48.500Q2 -39 48 -48.500Q78 -51 106 -74Q100 -46 54 -39Q2 -29 -49 -39Q-94 -44 -100 -70Z', '#93453d', 'M-106 -76Q-76 -50 -47 -44Q2 -34 52 -44Q66 -46 78 -52L80 -18H-106Z', 2.2);
		g.restore();
	},
];
/** Over the collar, under the chin: the big red neckerchief of Joe. */
const NECK = [null, (g) => { P(g, TEAM[1][1], 'M-29 -136Q-34 -120 -14 -114Q0 -109 9 -96Q18 -110 32 -115Q43 -121 39 -136Q6 -122 -29 -136Z', TEAM[1][2], 'M-40 -128Q-12 -114 8 -109L10 -88H-40Z'); ink(g, 'M-20 -129Q-6 -120 5 -115M29 -127Q20 -121 15 -115'); }];
/**
 * What they shoot with (arms.js), pointing to the right, held at x = 54. pull 0..1 = ready to shoot again.
 * Each returns where the hand at the back is, or null (the sling just after a shot).
 */
const GEAR = {
	sling(g, pull) {
		const x = 54, wood = `M${x} 13V-3Q${x} -9 ${x + 8} -22M${x} -3Q${x} -9 ${x - 8} -22`;
		line(g, INK, 7.4, wood); line(g, '#a4633a', 4.4, wood); line(g, '#e0a066', 1.2, `M${x + 1} 10V-3Q${x + 1.4} -9 ${x + 8.6} -21`);
		const bx = x - 5 - pull * 34, by = -21 + pull * 13, band = `M${x - 8} -20L${bx} ${by}L${x + 8} -20`;
		line(g, INK, 3.4, band); line(g, '#ffb06b', 1.7, band);
		if (!pull) return null;
		g.save(); g.translate(bx, by); g.rotate(1.5); const d = 'M0 6V-30M-5 -45V-37Q-5 -30 0 -30Q5 -30 5 -37V-45M0 -30V-45'; line(g, INK, 4, d); line(g, STEEL, 1.9, d); g.restore();
		return [bx, by];
	},
	bow(g, pull) {
		const x = 42 - pull * 28, wood = 'M40 -48Q62 -36 57 0Q62 36 40 48';
		line(g, INK, 3, `M40 -47L${x} 0L40 47`); line(g, '#fff0cf', 1.3, `M40 -47L${x} 0L40 47`);
		if (pull) { const d = `M${x} 0H78M96 -6H86Q79 -6 79 0Q79 6 86 6H96M79 0H97`; line(g, INK, 4.4, d); line(g, STEEL, 2.1, d); }
		line(g, INK, 8, wood); line(g, '#a4633a', 5, wood); line(g, '#e0a066', 1.4, 'M43 -45Q62 -33 58.500 -6M58.500 8Q62 34 43 46'); line(g, '#ff4d61', 4, 'M52 -28L58 -26M58 26L52 28');
		return [x, 0];
	},
	cork(g, pull) {
		if (pull > 0.5) P(g, '#e8b878', 'M100 -7.500H111Q113 -1 111 5.500H100Z', '#a86f43', 'M98 0H116V8H98Z');
		P(g, '#7f93b8', 'M34 -8H90V6H34Z', '#46557f', 'M30 0H94V10H30Z'); P(g, '#ffd98a', 'M86 -9L103 -16V14L86 7Z', '#c98a3a', 'M84 1H108V18H84Z'); P(g, '#ffd98a', 'M66 -9.500H72V7.500H66Z', '#c98a3a', 'M64 1H76V10H64Z', 1.2);
		P(g, '#a4633a', 'M-4 4Q12 -9 40 -9V7Q24 8 14 13L2 22Q-6 16 -4 4Z', '#6b3b2c', 'M-8 14Q16 0 44 1V26H-8Z'); ink(g, 'M4 8Q16 0 32 -3M28 8Q27 15 35 14Q38 12 37 7', 1.2);
		return [72, 6];
	},
	snipe(g, pull) {
		const S = pull > 0.5;
		if (S) { line(g, INK, 4, 'M124 -4H150'); line(g, STEEL, 1.9, 'M124 -4H149'); for (const [x, c] of [[133, '#c9543f'], [140, '#ffb03b']]) { dot(g, INK, x, -4, 4.6); dot(g, c, x, -4, 3.3); } }
		P(g, '#7f93b8', 'M40 -8H128V0H40Z', '#46557f', 'M36 -3H132V4H36Z'); P(g, '#ffd98a', 'M122 -10.500H131V2.500H122Z', '#c98a3a', 'M120 -3H134V6H120Z', 1.2); P(g, '#ffd98a', 'M96 -9.500H101V1.500H96Z', '#c98a3a', 'M94 -3H104V5H94Z', 1.1);
		// the spyglass on top of it
		line(g, INK, 4.4, 'M50 -9V-15M74 -9V-15'); line(g, '#c98a3a', 2.2, 'M50 -9V-15M74 -9V-15');
		P(g, '#ffd98a', 'M36 -24H60V-13H36Z', '#c98a3a', 'M34 -18H62V-10H34Z', 1.4); P(g, '#e8b05a', 'M60 -25.500H86L90 -28V-9L86 -11.500H60Z', '#a86f2f', 'M58 -18H92V-6H58Z', 1.4); dot(g, INK, 90, -18.5, 3.4, 9.6); dot(g, '#9fe6ff', 90.5, -18.5, 2, 7.6); line(g, '#fff', 1.2, 'M90 -23V-19');
		P(g, '#a4633a', 'M-8 2Q8 -10 38 -10L82 -8V3L42 6Q26 7 14 13L-2 22Q-10 14 -8 2Z', '#6b3b2c', 'M-12 14Q14 0 86 -1V26H-12Z'); ink(g, 'M2 7Q16 -2 34 -4M28 7Q27 14 35 13Q38 11 37 6', 1.2);
		line(g, INK, 4.4, S ? 'M46 -3L42 4' : 'M36 -3L30 3'); line(g, STEEL, 2, S ? 'M46 -3L42 4' : 'M36 -3L30 3');
		return [70, 5];
	},
	laser(g, pull) {
		const hot = pull < 0.9;
		line(g, INK, 5, 'M24 -12Q18 -24 26 -30'); line(g, STEEL, 2.2, 'M24 -12Q18 -24 26 -30'); dot(g, INK, 27, -31, 5); dot(g, hot ? '#ffffff' : '#ff5d7a', 27, -31, 3.5);
		P(g, '#e9f0fb', 'M12 -8Q18 -17 42 -16Q66 -15 74 -7V7Q64 13 40 12Q18 12 12 6Z', '#9fb0d0', 'M8 2Q40 8 78 1V18H8Z');
		P(g, '#7d5cff', 'M30 -16Q34 -27 48 -27Q58 -26 60 -15Q46 -18 30 -16Z', '#4b33b8', 'M28 -19H62V-12H28Z', 1.4);
		P(g, hot ? '#d8ffff' : '#4fe0ff', 'M28 -8H56Q60 -2 56 4H28Q24 -2 28 -8Z', hot ? '#8ff2ff' : '#1f9fd0', 'M24 -1H62V8H24Z', 1.3); line(g, '#fff', 1.5, 'M31 -5H44');
		for (const [x, r] of [[78, 12], [86, 9.5], [93, 7]]) { P(g, '#ff6a8a', `M${x - 2.6} ${-1 - r}H${x + 2.6}V${-1 + r}H${x - 2.6}Z`, '#b83262', `M${x - 5} 1H${x + 5}V${r + 2}H${x - 5}Z`, 1.3); }
		line(g, INK, 6, 'M96 -1H102'); line(g, STEEL, 3, 'M96 -1H102'); dot(g, INK, 104, -1, 5.4); dot(g, hot ? '#ffffff' : '#8ff7ff', 104, -1, 3.9);
		P(g, '#5a4a7c', 'M36 11H48L44 26H33Z', '#392d57', 'M30 18H50V28H30Z', 1.3);
		return [66, 7];
	},
	/** open 0..1 = how far it is broken: the barrels hang down and the two shells come out. */
	double(g, pull, open = 0) {
		g.save(); g.translate(62, 2); g.rotate(open * 0.62); g.translate(-62, -2);
		P(g, '#8a97b5', 'M58 -10H122V-3H58Z', '#4d5a80', 'M56 -6H126V0H56Z'); P(g, '#7484a8', 'M58 -4H122V3H58Z', '#3f4a70', 'M56 0H126V6H56Z'); dot(g, INK, 122, -6.5, 2, 3.2); dot(g, INK, 122, -0.5, 2, 3.2); dot(g, '#ffd98a', 118, -11, 2);
		P(g, '#a4633a', 'M66 2H96Q99 6 95 10H70Q64 8 66 2Z', '#6b3b2c', 'M62 6H102V14H62Z', 1.3);
		if (open > 0.3) { dot(g, INK, 59, -6, 3.6); dot(g, INK, 59, 0, 3.6); }
		g.restore();
		P(g, '#c9cfe0', 'M44 -9H62L64 6L46 8Z', '#7f88a8', 'M42 0H66V12H42Z', 1.4); line(g, INK, 4, 'M46 -9L41 -15'); line(g, STEEL, 1.8, 'M46 -9L41 -15');
		P(g, '#8f4a2c', 'M-6 5Q12 -9 46 -9V7Q30 9 18 14L4 24Q-8 18 -6 5Z', '#5c2c22', 'M-10 15Q18 1 50 2V28H-10Z'); ink(g, 'M4 9Q18 0 36 -4M34 8Q33 15 41 14Q44 12 43 7', 1.2);
		return [82 - open * 6, 7 + open * 13];
	},
	winch(g) {
		P(g, '#7f93b8', 'M58 -9H132V-3.500H58Z', '#46557f', 'M56 -6H136V0H56Z', 1.4); P(g, '#5f7198', 'M58 -3.500H124V2H58Z', '#364468', 'M56 -1H128V5H56Z', 1.3); line(g, INK, 3, 'M127 -9V-13');
		P(g, '#a4633a', 'M68 -4.500H102V5.500H68Z', '#6b3b2c', 'M66 1H106V9H66Z', 1.3); P(g, '#ffd98a', 'M101 -10H106V6.500H101Z', '#c98a3a', 'M99 -1H108V9H99Z', 1.1);
		P(g, '#ffd98a', 'M40 -10H69V6H40Z', '#c98a3a', 'M38 -1H72V9H38Z', 1.5); dot(g, '#a86f2f', 56, -3, 2);
		P(g, '#a4633a', 'M-8 6Q8 -7 41 -9V6Q26 6 16 12L2 21Q-10 17 -8 6Z', '#6b3b2c', 'M-12 14Q14 0 46 -1V25H-12Z'); ink(g, 'M4 8Q18 -1 33 -4', 1.2);
		// the big loop of its lever: his whole fist fits
		const d = 'M62 6Q64 18 52 19Q40 20 38 7'; line(g, INK, 6, d); line(g, '#ffd98a', 3, d);
		return null;
	},
};
/** The two arms with it. Shoulder at 0,0. */
const ARM = (g, who, pull, arm, open) => {
	const f = who ? 1.2 : 0.86, at = arm ? GEAR[arm](g, pull, open) : null, S = who ? ['#f3a67d', '#a9565a'] : LEATHER, C = who ? ['#d84b4b', '#8c2a48'] : COAT;
	if (at) {
		const [bx, by] = at;
		P(g, C[0], `M${Math.min(bx - 38, 4)} ${by + 7}L${bx - 9} ${by - 5 * f}L${bx - 6} ${by + 5 * f}L${Math.min(bx - 32, 10)} ${by + 20}Z`, C[1], `M${Math.min(bx - 40, 2)} ${by + 14}L${bx - 5} ${by + 1}V${by + 24}H${Math.min(bx - 40, 2)}Z`);
		P(g, S[0], `M${bx - 9} ${by - 5 * f}Q${bx + 5} ${by - 8 * f} ${bx + 6} ${by}Q${bx + 4} ${by + 7 * f} ${bx - 7} ${by + 6 * f}Z`, S[1], `M${bx - 12} ${by + 1.500}H${bx + 10}V${by + 14}H${bx - 12}Z`); ink(g, `M${bx + 1} ${by - 1}h4M${bx} ${by + 2.500}h4.500`, 0.9);
	}
	if (who) { P(g, S[0], 'M18 -9Q31 -13 46 -7V7Q31 14 18 11Z', S[1], 'M10 2Q30 8 50 1V18H10Z'); ink(g, 'M28 -4Q35 -5 42 -3', 0.9); P(g, C[0], 'M-9 -14Q10 -18 24 -13L26 14Q8 19 -8 15Q-16 0 -9 -14Z', C[1], 'M-16 3Q8 8 28 2V20H-16Z'); ink(g, 'M19 -13L21 14M2 -8L10 -3'); }
	else { P(g, C[0], 'M-8 -8Q12 -11 33 -6L36 8Q12 11 -7 9Q-14 0 -8 -8Z', C[1], 'M-14 2Q12 6 38 1V14H-14Z'); ink(g, 'M4 -6L12 -1M20 -5L25 0'); P(g, '#e4bd84', 'M31 -8L40 -7L41 8L32 9.500Z', COAT[1], 'M28 2H44V12H28Z'); }
	P(g, S[0], `M${who ? 43 : 40} ${-6 * f}Q50 ${-9 * f} 60 ${-6.500 * f}Q64 ${-1 * f} 62 ${5 * f}Q58 ${10 * f} 49 ${8.500 * f}L${who ? 43 : 40} ${6 * f}Z`, S[1], `M38 ${2 * f}H68V${14 * f}H38Z`);
	ink(g, `M54 ${-2.4 * f}H62M53.500 ${2 * f}H62.500M54 ${6 * f}H59`, 1);
};
/** Only the thing itself, in the middle of w × h, for the list and the magazine. */
export const gear = (g, arm, w, h) => { const [x, y, z] = { sling: [-46, 6, 1.35], bow: [-56, 0, 1], cork: [-54, 0, 1], snipe: [-68, 6, 0.86], west: [-60, 0, 0.92], laser: [-60, 4, 1.15] }[arm], k = Math.min(w / 126, h / 104) * z; g.save(); g.translate(w / 2, h / 2); g.rotate(-0.35); g.scale(k, k); g.translate(x, y); if (arm === 'west') { g.translate(0, -17); GEAR.double(g, 1); g.translate(0, 34); GEAR.winch(g); } else GEAR[arm](g, 1); g.restore(); };
/** Where the shot leaves it, seen from the shoulder with the arm level. */
const MUZZLE = { sling: [54, -21], bow: [97, 0], cork: [113, -1], snipe: [134, -4], double: [124, -3], winch: [134, -6], laser: [108, -1] };
const TURN = Math.PI * 2;
const lift = (a) => Math.max(0, Math.min(1, (-a - 0.5) / 0.7)) * 8;
/** That point in the units of the hunter, from the feet, for an arm at this angle. */
export const muzzle = (who, arm, a) => { const [x, y] = MUZZLE[held(arm, who)], [sx, sy] = HUNTERS[who].arm, c = Math.cos(a), s = Math.sin(a); return [sx + lift(a) + x * c - y * s, sy + x * s + y * c]; };
/** The angle at which the barrel (not the shoulder) looks exactly at x, y. */
export function aimAt(who, arm, x, y) {
	const [sx, sy] = HUNTERS[who].arm, off = MUZZLE[held(arm, who)][1];
	let a = -0.8;
	for (let i = 0; i < 4; i++) { const dx = x - sx - lift(a), dy = y - sy; a = Math.atan2(dy, dx) - Math.asin(Math.max(-0.6, Math.min(0.6, off / Math.max(1, Math.hypot(dx, dy))))); if (a > 1.6) a -= Math.PI * 2; }
	return Math.max(-2.3, Math.min(0.2, a));
}
const bank = new Map();
const paint = (key, w, h, ox, oy, px, fn) => {
	const k = `${key}|${px.toFixed(2)}`;
	let s = bank.get(k);
	if (!s) {
		const c = document.createElement('canvas'), g = c.getContext('2d');
		c.width = Math.ceil(w * px); c.height = Math.ceil(h * px);
		g.scale(px, px); g.translate(ox, oy);
		fn(g);
		rim(c, Math.max(1, 1.7 * px));
		bank.set(k, (s = { c, w, h, ox, oy }));
	}
	return s;
};
const put = (g, s) => g.drawImage(s.c, -s.ox, -s.oy, s.w, s.h);

/**
 * Draw one: x, y = feet, z = size, dir = 1 | -1 (looks right | left), angle = where the catapult points (radians, 0 = level, up is minus),
 * cock 0..1 = how far the reloading is that belongs to his own gun (Billy: broken open, Joe: once round the hand) ·
 * kick = how far the shot has thrown it back (0..2), pull 0..1, arm = what they shoot with, belly 0..4, mood, hop = jump in units, px = pixels per world unit.
 */
export function hunter(g, who, { x, y, z = 1, dir = 1, angle = -0.8, pull = 0, belly = 0, mood = 0, hop = 0, lean = 0, kick = 0, cock = 0, px = 1, arm = 'sling' }) {
	const H = HUNTERS[who], b = Math.max(0, Math.min(4, Math.round(belly))), q = Math.min(3, px * z), p = Math.round(pull * 3) / 3, k = H.head;
	g.save();
	g.translate(x, y - hop);
	g.scale(dir * z, z);
	g.rotate(lean - kick * (who ? 0.012 : 0.05)); // the thin one is thrown back, the other one only wobbles
	if (who && kick) g.scale(1 + kick * 0.022, 1 - kick * 0.022);
	put(g, paint(`b${who}${b}`, 180, 176, 82, 170, q, (c) => BODY[who](c, b)));
	const it = held(arm, who), open = it === 'double' ? Math.round(cock * 4) / 4 : 0;
	g.save(); g.translate(H.arm[0] + lift(angle), H.arm[1]); g.rotate(angle - kick * 0.11 - (it === 'winch' ? Math.sin(cock * Math.PI) * 0.2 : 0)); g.translate(-kick * 9, 0);
	if (it === 'winch') { // the rifle is a picture of its own: it goes once round the fist in its lever, the muzzle down first
		g.save(); g.translate(51, 8); g.rotate(cock * TURN); g.translate(-51, -8); put(g, paint('winch', 212, 116, 56, 58, q, (c) => GEAR.winch(c))); g.restore();
		put(g, paint(`a${who}one`, 212, 116, 56, 58, q, (c) => { c.translate(-2, 8); ARM(c, who, 1, ''); }));
	} else put(g, paint(`a${who}${p.toFixed(2)}${it}${open}`, 212, 116, 56, 58, q, (c) => ARM(c, who, p, it, open)));
	g.restore();
	if (NECK[who]) put(g, paint(`n${who}`, 90, 60, 44, 142, q, NECK[who]));
	g.save(); g.translate(...H.neck); g.rotate(Math.max(-0.4, Math.min(0.1, angle * 0.26)) + 0.06); put(g, paint(`h${who}${mood}`, 216 * k, 210 * k, 102 * k, 130 * k, q, (c) => { c.scale(k, k); c.translate(0, -10); HEAD[who](c, mood); })); g.restore();
	g.restore();
}
/** Head and shoulders at x, y (the chin), large: for the talk before a level, cards and the cover. */
export function bust(g, who, x, y, z, mood = 0, dir = 1) {
	const H = HUNTERS[who], k = H.head;
	g.save(); g.translate(x, y); g.scale((dir * z) / k, z / k); g.translate(-H.neck[0], -H.neck[1]);
	BODY[who](g, 0);
	NECK[who]?.(g);
	g.save(); g.translate(...H.neck); g.scale(k, k); g.translate(0, -10); HEAD[who](g, mood); g.restore();
	g.restore();
}
export const forget = () => bank.clear();
