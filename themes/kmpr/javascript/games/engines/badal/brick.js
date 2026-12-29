/**
 * «بدلکار» — how a figure is drawn: a little man of plastic bricks (our own shape; never call it by the name of a toy brand).
 * Everybody has the same body; hair, print of face and chest, and the thing in the hand tell who it is (people.js).
 *
 * People are drawn in the units of one sheet: head x 84–216, y 94–208, chest x 88–212, y 212–312; U brings that to the size of the game.
 * The small tools (p, l, e, R, T) draw on the sheet that use(g) has set, so that a person is a few short lines.
 */
import { FONT } from '../../lib/util.js';

export const U = 0.38, K = '#1b1520', DK = 'rgba(25,10,30,.2)', LT = 'rgba(255,255,255,.3)';
export const SKINS = { pale: ['#ffe6d3', '#efbb9a'], fair: ['#fdd3aa', '#e5a878'], tan: ['#f0b987', '#cf8c5a'], brown: ['#c58a5c', '#9a643f'], deep: ['#a06a47', '#774a2e'], grey: ['#f7ece0', '#d9c8b8'], green: ['#5cc44e', '#378c30'] };
let g = null;
const TAU = Math.PI * 2, PATHS = new Map();
const way = (d) => { let q = PATHS.get(d); if (!q) PATHS.set(d, (q = new Path2D(d))); return q; };
/** A colour, or [light, dark, y from, y to]. */
const ink = (c) => { if (typeof c === 'string') return c; const [a, b, y0 = 66, y1 = 210] = c, q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
export const use = (ctx) => (g = ctx);
export const p = (d, c) => { g.fillStyle = ink(c); g.fill(way(d)); };
export const l = (d, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(way(d)); };
export const e = (x, y, a, b, c, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, (r * Math.PI) / 180, 0, TAU); g.fillStyle = ink(c); g.fill(); };
export const R = (x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = ink(c); g.fill(); };
export const T = (x, y, s, t, c) => { g.font = `900 ${s}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.direction = 'rtl'; g.fillStyle = c; g.fillText(t, x, y); };
export const at = (x, y, r, z, f) => { g.save(); g.translate(x, y); g.rotate((r * Math.PI) / 180); g.scale(z, Math.abs(z)); f(); g.restore(); };
/** Both sides alike: f is drawn as it is and mirrored about the middle of the sheet. */
export const two = (f) => { f(); g.save(); g.translate(300, 0); g.scale(-1, 1); f(); g.restore(); };
const inside = (d, f) => { g.save(); g.clip(way(d)); f(); g.restore(); };

const HEAD = 'M84 122Q84 94 112 94H188Q216 94 216 122V180Q216 208 188 208H112Q84 208 84 180Z', CHEST = 'M108 212H192Q200 212 201 220L212 314H88L99 220Q100 212 108 212Z';

/* ---------- the print of the face ---------- */
const shut = (y, x) => { for (const q of [150 - x, 150 + x]) l(`M${q - 13} ${y + 4}Q${q} ${y - 11} ${q + 13} ${y + 4}`, K, 5.5); };
/** o: k dot | white, y, x (half the distance), w, h, c iris, r, lash, lid (0–1), look */
function eyes(o, m, t, skin) {
	const y = o.y || 152, x = o.x || 32;
	if (m === 'happy') return shut(y, x);
	if (m === 'dizzy') { for (const q of [150 - x, 150 + x]) l(`M${q - 9} ${y - 9}L${q + 9} ${y + 9}M${q + 9} ${y - 9}L${q - 9} ${y + 9}`, K, 5.5); return; }
	if ((t + 1.4) % 3.9 < 0.13) { for (const q of [150 - x, 150 + x]) l(`M${q - 11} ${y}H${q + 11}`, K, 5); return; }
	const z = m === 'shout' ? 1.2 : m === 'fly' ? 1.08 : 1;
	for (const s of [-1, 1]) {
		const q = 150 + s * x, look = o.look ?? 2;
		if (o.k === 'white') {
			const w = (o.w || 15) * z, h = (o.h || 14) * z;
			e(q, y, w, h, '#fff'); e(q + look, y + 1, (o.r || 7.5) * 1, (o.r || 7.5) * 1.1, o.c || K); if (o.c) e(q + look, y + 1, 4, 4.6, K); e(q + look + 2.6, y - 2.6, 2.4, 2.6, '#fff');
			if (o.lid && z < 1.2) { g.save(); g.beginPath(); g.rect(q - w - 2, y - h - 2, w * 2 + 4, 2 + h * 2 * o.lid); g.clip(); e(q, y, w + 1.5, h + 1.5, skin[0]); g.restore(); l(`M${q - w} ${y - h + h * 2 * o.lid}H${q + w}`, K, 3.6); }
			if (o.lash) { l(`M${q - w - 1} ${y - 1}Q${q} ${y - h * 1.7} ${q + w + 1} ${y - 1}`, K, 4.6); l(s < 0 ? `M${q - w} ${y - 2}l-9-7` : `M${q + w} ${y - 2}l9-7`, K, 4.6); }
		} else { e(q, y, (o.w || 8) * z, (o.h || 10) * z, o.c || K); e(q + 3, y - 4, 3, 3.4, '#fff'); if (o.lash) l(s < 0 ? `M${q - 7} ${y - 6}l-9-6M${q - 9} ${y}l-9-2` : `M${q + 7} ${y - 6}l9-6M${q + 9} ${y}l9-2`, K, 4); }
	}
}
/** [colour, thickness, angry, y, arch, right one higher] */
function brows([c, w = 6, a = 0, y = 128, r = 6, up = 0], m) {
	const an = a + (m === 'cross' ? 9 : m === 'shout' ? -5 : 0), yy = y - (m === 'shout' || m === 'fly' ? 5 : 0);
	l(`M100 ${yy}Q116 ${yy - r} 135 ${yy + an}`, c, w); l(`M200 ${yy - up}Q184 ${yy - r - up * 1.3} 165 ${yy + an - up * 0.4}`, c, w);
}
/** [kind, y, colour, half the width] */
function mouth([k = 'smile', y = 184, c = '#7c2f2c', w = 16], m) {
	if (m === 'shout') { e(150, y + 2, 15, 15, '#5b1220'); e(150, y + 10, 9, 5, '#e2606a'); return; }
	if (m === 'dizzy') return l(`M${150 - 18} ${y}q6-9 12 0t12 0 12 0`, c, 4.5);
	if (m === 'cross') return l(`M${150 - w} ${y + 5}Q150 ${y - 8} ${150 + w} ${y + 5}`, c, 5);
	if (m === 'happy' || k === 'grin') { const q = Math.max(w, 20); p(`M${150 - q} ${y - 5}Q150 ${y - 1} ${150 + q} ${y - 5} ${150 + q - 3} ${y + 15} 150 ${y + 16} ${150 - q + 3} ${y + 15} ${150 - q} ${y - 5}Z`, '#5b1220'); p(`M${150 - q + 3} ${y - 3}Q150 ${y + 1} ${150 + q - 3} ${y - 3}L${150 + q - 5} ${y + 4}Q150 ${y + 8} ${150 - q + 5} ${y + 4}Z`, '#fff'); return; }
	if (k === 'smile') l(`M${150 - w} ${y}Q150 ${y + w * 0.7} ${150 + w} ${y}`, c, 4.5);
	else if (k === 'smirk') l(`M${150 - w} ${y + 2}Q${154} ${y + 10} ${150 + w + 6} ${y - 6}`, c, 4.8);
	else if (k === 'line') l(`M${150 - w} ${y}H${150 + w}`, c, 4.8);
	else if (k === 'frown') l(`M${150 - w} ${y + 4}Q150 ${y - 7} ${150 + w} ${y + 4}`, c, 4.8);
	else if (k === 'droop') l(`M${150 - w} ${y - 2}Q150 ${y - 2} ${150 + w + 2} ${y + 9}`, c, 5.4);
	else if (k === 'lips') p(`M${150 - w} ${y}Q${150 - w * 0.4} ${y - 9} 150 ${y - 4} ${150 + w * 0.4} ${y - 9} ${150 + w} ${y} 150 ${y + 14} ${150 - w} ${y}Z`, c);
	else if (k === 'teeth') { p(`M${150 - w} ${y - 6}H${150 + w}Q${150 + w} ${y + 10} 150 ${y + 10} ${150 - w} ${y + 10} ${150 - w} ${y - 6}Z`, '#fff'); l(`M${150 - w} ${y - 6}H${150 + w}Q${150 + w} ${y + 10} 150 ${y + 10} ${150 - w} ${y + 10} ${150 - w} ${y - 6}ZM143 ${y - 5}v14M157 ${y - 5}v14`, c, 2.8); }
}

/* ---------- head and chest, in the units of the sheet ---------- */
export function headIn(ctx, o, { mood = 'cool', t = 0, wet = 0, back = false, turn = 0, lift = 0 } = {}) {
	use(ctx);
	const s = SKINS[o.skin];
	if (back) return nape(o, s, t);
	if (o.ears) { const z = o.ears; e(82, 156, 9 * z, 15 * z, s[0]); e(218, 156, 9 * z, 15 * z, s[1]); }
	if (o.bald) p('M84 128C84 92 108 78 150 78S216 92 216 128Z', s[0]);
	p(HEAD, s[0]);
	inside(HEAD, () => { p('M196 90H220V212H176Q200 190 200 150Z', DK); p('M84 192Q150 214 216 192V212H84Z', 'rgba(25,10,30,.1)'); if (o.face) o.face(mood); });
	R(94, 112, 8, 42, 4, LT);
	if (turn) { g.save(); g.translate(turn, 0); } // he looks to the side: the print of the face moves, the head stays
	if (o.beard) o.beard(mood);
	if (o.nose !== 0) { if (o.nose) { p(`M144 146C142 162 ${150 - o.nose * 1.5} 166 ${150 - o.nose} 174 146 180 154 180 ${150 + o.nose} 174 ${150 + o.nose * 1.5} 166 158 162 156 146Z`, s[1]); } else l('M144 168Q150 173 156 168', s[1], 4.5); }
	if (o.eye) eyes(o.eye, mood, t, s);
	if (o.brow) brows(o.brow, mood);
	if (o.mouth) mouth(o.mouth, mood);
	if (o.over) o.over(mood, t);
	if (turn) g.restore();
	if (o.hair) o.hair(t);
	if (o.hat) { if (lift) { g.save(); g.translate(0, -lift); o.hat(t); g.restore(); } else o.hat(t); }
	if (o.bald) l('M112 100Q124 88 142 86', 'rgba(255,255,255,.5)', 7);
	if (wet) for (let i = 0; i < 5; i++) e(92 + i * 28, 80 + ((t * 170 + i * 47) % 150), 6, 10, 'rgba(160,230,250,.9)');
}
/** The head from behind: hair down to the neck (o.nape = its colour; without it he is bald). */
function nape(o, s, t) {
	if (o.back) return void (p(HEAD, o.nape || s[0]), o.hat && o.hat(t));
	p(o.bald ? 'M84 128C84 92 108 78 150 78S216 92 216 128Z' : HEAD, s[0]);
	p(HEAD, s[0]);
	if (o.nape) { p('M80 140C74 92 100 62 150 62 200 62 226 92 220 140V176Q216 192 196 190L188 200H112L104 190Q84 192 80 176Z', o.nape); l('M118 84Q150 72 184 86', 'rgba(255,255,255,.18)', 6); }
	if (o.hat) o.hat(t);
}
export function chestIn(ctx, o, t, back) {
	use(ctx);
	R(128, 198, 44, 22, 5, SKINS[o.skin][1]);
	p(CHEST, [o.body[0], o.body[1], 212, 314]);
	inside(CHEST, () => { if (o.chest && !back) o.chest(); else if (back) l('M150 226V300', DK, 4); p('M186 206H216V318H200Z', DK); l('M108 222L99 300', LT, 6); });
	R(88, 304, 124, 18, 5, o.belt || o.legs[1]);
	if (o.mid && !back) o.mid();
}
export const backIn = (ctx, o, t) => { use(ctx); if (o.back) o.back(t); };
export const propIn = (ctx, o, t) => { use(ctx); if (o.prop) o.prop(t); };

/* ---------- arms and legs: one stiff piece each, turning in its joint ---------- */
export const JOINT = { leg: [[121, 322], [179, 322]], arm: [[106, 232], [194, 232]], hand: 79, sole: 394 };
/** A leg in its place (side 0 = far, 1 = near), turned by a. */
export function legIn(ctx, o, side, a) {
	use(ctx);
	const [x, y] = JOINT.leg[side], skin = SKINS[o.skin], L = Array.isArray(o.legs[0]) ? o.legs[side] : o.legs, bare = o.shorts || o.tutu, c = o.tutu ? o.legs[0] : bare ? skin[0] : o.legs[side === 0 && o.odd ? 1 : 0];
	g.save(); g.translate(x, y); g.rotate(a); g.translate(-x, -y);
	const l0 = x - 29;
	if (Math.abs(a) > 0.15) e(x, y, 29, 20, bare ? o.legs[0] : c); // the joint
	R(l0, 316, 58, 76, 6, c); R(l0 + 46, 316, 12, 76, 4, DK); R(l0 + 7, 328, 7, 42, 3.500, LT);
	if (o.shorts) { R(l0 - 1, 314, 60, 40, 5, o.legs[0]); R(l0 + 46, 314, 13, 40, 4, DK); }
	if (o.stripe) R(side ? l0 + 49 : l0, 322, 9, 56, 2, o.stripe);
	R(l0 - 4, 376, 64, 18, 6, o.shoe); R(l0 + 2, 379, 40, 4, 2, 'rgba(255,255,255,.16)');
	g.restore();
	return L;
}
/** An arm with its clip hand: a = 0 hangs down, + forwards; long stretches it to a grip. Gives the hand back on the sheet. */
export function armIn(ctx, o, side, a, long = 1, only = false) {
	use(ctx);
	const [x, y] = JOINT.arm[side], skin = SKINS[o.skin], hand = o.hand ? SKINS[o.hand] : skin, bare = o.arm === 'skin' || o.arm === 'tee', c = side === 0 && o.arm2 ? o.arm2 : bare ? skin : Array.isArray(o.arm) ? o.arm : o.body;
	g.save(); g.translate(x, y); g.rotate(-a); g.scale(1, long);
	const H = JOINT.hand;
	g.save(); g.translate(0, H); g.scale(1, 1 / long);
	if (o.claws) for (const k of [-11, 0, 11]) p(`M${k - 4} 8L${k * 1.4} 78 ${k + 5} 8Z`, '#c9d2e4');
	R(-9, -20, 18, 18, 4, hand[1]); p('M11-9a17 17 0 1 1-22 0Z', hand[0]); e(0, 6, 7.5, 9, 'rgba(25,10,30,.55)');
	g.restore();
	if (only) return void g.restore(); // the hand once more, over the head
	const sleeve = 'M-13-10C-8-19 10-19 15-8 21 14 20 40 16 60Q15 66 9 66H-9Q-15 66-16 60C-21 38-19 10-13-10Z';
	p(sleeve, c[0]); inside(sleeve, () => { p('M8-20H26V70H6Q14 30 8-20Z', DK); if (o.arm === 'tee') R(-24, -24, 50, 42, 0, o.body[0]); if (o.stripe) R(-4, -20, 8, 90, 0, o.stripe); });
	l('M-9 2Q-13 22-11 46', LT, 5);
	g.restore();
	return [x + Math.sin(a) * H * long, y + Math.cos(a) * H * long];
}

/* ---------- pieces many of them share ---------- */
/** Glasses: frame, lens, half the width and height of a lens, thickness, round corners. */
export const specs = (c, lens, w = 20, h = 15, k = 4.5, r = 9, y = 152) => { for (const x of [118, 182]) { g.beginPath(); g.roundRect(x - w, y - h, w * 2, h * 2, r); if (lens) { g.fillStyle = lens; g.fill(); } g.strokeStyle = c; g.lineWidth = k; g.stroke(); } l(`M${118 + w} ${y - 3}H${182 - w}M${118 - w} ${y - 4}L84 ${y - 7}M${182 + w} ${y - 4}L216 ${y - 7}`, c, k); if (lens) l(`M${110} ${y + 2}l9-9M${174} ${y + 2}l9-9`, 'rgba(255,255,255,.65)', 4.5); };
/** Full beard; long = how far it hangs under the chin. */
export const beard = (c, d, long = 0, tash = 1) => { p(`M84 146Q98 152 104 172 124 160 150 163 176 160 196 172 202 152 216 146V182Q214 ${212 + long * 0.7} ${182 - long * 0.2} ${212 + long}H${118 + long * 0.2}Q86 ${212 + long * 0.7} 84 182Z`, [c, d, 150, 214 + long]); if (tash) p('M150 170C136 164 122 168 112 180 126 184 142 182 150 177 158 182 174 184 188 180 178 168 164 164 150 170Z', d); };
export const tash = (c, w = 34, y = 172) => p(`M150 ${y - 3}C${150 - w * 0.35} ${y - 7} ${150 - w * 0.8} ${y - 3} ${150 - w} ${y + 8} ${150 - w * 0.5} ${y + 8} 154 ${y + 6} 150 ${y + 3} ${150 + w * 0.3} ${y + 8} ${150 + w * 0.6} ${y + 8} ${150 + w} ${y + 8} ${150 + w * 0.8} ${y - 3} ${150 + w * 0.35} ${y - 7} 150 ${y - 3}Z`, c);
export const stubble = (c = 'rgba(70,45,40,.28)') => p('M84 168Q104 184 128 172 150 164 172 172 196 184 216 168V212H84Z', c);
export const suit = (lapel, shirt = '#fff', tie, vest) => { p('M122 206H178L162 300H138Z', shirt); if (vest) p('M130 240L150 264 170 240 176 320H124Z', vest); if (tie) p('M143 212H157L162 262 150 276 138 262Z', tie); two(() => p('M126 206L102 226 142 302 150 268Z', lapel)); e(150, 300, 3.6, 3.6, DK); };
export const bowtie = (c) => { p('M150 226L128 213V239ZM150 226L172 213V239Z', c); e(150, 226, 6, 6, c); };
export const vee = (skin, c) => { p('M124 206H176L150 256Z', SKINS[skin][0]); if (c) two(() => p('M124 206L108 220 136 252 150 256Z', c)); };
export const tank = (skin) => { two(() => p('M86 206H122L114 320H80Z', SKINS[skin][0])); p('M120 206Q150 252 180 206Z', SKINS[skin][0]); };
export const zip = (c, w = 4) => l('M150 216V316', c, w);
export const puffs = (c, list) => list.forEach(([x, y, r]) => e(x, y, r, r, c));
export const shine = (d = 'M112 88Q146 74 186 86') => l(d, 'rgba(255,255,255,.2)', 6);
export const HAIR = {
	short: 'M80 140C74 96 100 70 150 70 200 70 226 96 220 140L209 138Q209 118 197 111 150 104 103 111 91 118 91 138Z',
	side: 'M80 150C68 94 100 62 154 62 206 62 230 94 220 150L209 146Q209 122 195 108 160 124 116 98 98 110 91 146Z',
	long: 'M88 100C58 140 58 226 70 264L92 256 208 256 230 264C242 226 242 140 212 100Z',
	bob: 'M88 96C62 120 62 190 74 214L100 206H200L226 214C238 190 238 120 212 96Z',
	part: 'M80 176C66 104 96 64 150 64 204 64 234 104 220 176L210 170Q206 126 150 92 94 126 90 170Z',
	swept: 'M80 142C70 100 84 54 150 54 214 54 232 96 220 142L209 140Q208 116 196 106 150 96 104 106 92 116 91 140Z',
	fringe: 'M80 178C64 100 98 64 150 64 202 64 236 100 220 178L208 176 204 134 194 141 180 133 166 141 150 133 134 141 120 133 106 141 96 134 92 176Z',
};
