/**
 * «فایروال»: the drawing kit of the approved look (flat, two tones per surface, light from the right as a sharp edge), as SVG strings.
 * People are 300 high with their feet at 0,0. places.mjs builds the five places from it, make.mjs turns everything into webp files.
 */
let seed = 7; const R = (a = 1, b = 0) => { seed = (seed * 16807) % 2147483647; return b + (a - b) * (seed / 2147483647); };
const pick = (a) => a[Math.floor(R(a.length))];
const P = (pts, fill, more = '') => `<path d="${pts}" fill="${fill}" ${more}/>`;
const poly = (pts, fill, more = '') => `<polygon points="${pts}" fill="${fill}" ${more}/>`;
const rect = (x, y, w, h, fill, more = '') => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" ${more}/>`;
const g = (inner, t = '', more = '') => `<g transform="${t}" ${more}>${inner}</g>`;

/* ---------- people: 300 high, feet at 0,0, light from the right ---------- */
const skin = ['#e8b48c', '#b9805c'];
const GANG = { coat: '#d9b27c', dark: '#a87c4c', deep: '#7c5836', rim: '#ffe2ab', shirt: '#f3ead9', tie: '#c8322b', leg: '#4a3a3a', legD: '#332a30', hat: '#c49a63', hatD: '#8d653c', band: '#c8322b' };
const AGENT = { coat: '#9db2d6', dark: '#6b80a8', deep: '#3b4a6b', rim: '#d9f3ff', shirt: '#f7fbff', tie: '#12936a', leg: '#7387ad', legD: '#4f6188' };


/** One part of an arm or leg: from joint to joint, w1 to w2 thick, round at both ends. */
const limb = (x1, y1, x2, y2, w1, w2, fill) => { const l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = (y1 - y2) / l, ny = (x2 - x1) / l, q = (x, y, w, k) => `${(x + nx * w * k).toFixed(1)},${(y + ny * w * k).toFixed(1)}`;
	return `<path d="M${q(x1, y1, w1 / 2, 1)} L${q(x2, y2, w2 / 2, 1)} A${w2 / 2},${w2 / 2} 0 0 0 ${q(x2, y2, w2 / 2, -1)} L${q(x1, y1, w1 / 2, -1)} A${w1 / 2},${w1 / 2} 0 0 0 ${q(x1, y1, w1 / 2, 1)} Z" fill="${fill}"/>`; };
/* Guns in profile, the muzzle to the left, the grip at 0,0. */
const tommy = poly('8,-20 78,-10 80,16 60,16 10,-2', '#7a4a2a') + poly('8,-20 78,-10 78,-5 8,-14', '#a86b3e') + poly('-70,-24 12,-24 14,-2 -66,-2', '#2b303d') + poly('-70,-24 12,-24 12,-18 -70,-18', '#8791a8') + rect(-128, -20, 60, 8, '#4a5268') + rect(-132, -23, 10, 14, '#2b303d') + rect(-112, -12, 38, 12, '#7a4a2a', 'rx="5"') + `<circle cx="-40" cy="10" r="21" fill="#171a23"/><circle cx="-40" cy="10" r="15" fill="#343a4a"/><circle cx="-40" cy="10" r="4" fill="#8791a8"/>` + poly('-8,-4 10,-4 14,24 -2,26', '#5c361e');
const pistol = poly('-66,-22 14,-22 16,-6 -64,-6', '#343a4a') + poly('-66,-22 14,-22 14,-17 -66,-17', '#aab3c6') + rect(-62, -8, 40, 4, '#171a23') + poly('-10,-8 14,-8 20,22 2,24', '#20242f') + `<path d="M-14,-6 q-4,14 10,12" stroke="#20242f" stroke-width="4" fill="none"/>`;
const revolver = poly('-72,-20 -8,-20 -8,-10 -72,-10', '#4a5268') + poly('-72,-20 -8,-20 -8,-17 -72,-17', '#c7cfde') + rect(-18, -23, 24, 19, '#343a4a', 'rx="5"') + poly('4,-20 16,-14 24,20 6,22 0,-4', '#7a4a2a');

const legs = {
	stand: { b: [[-16, -100], [-26, -54], [-30, -12]], f: [[16, -100], [24, -54], [26, -12]] },
	wide: { b: [[-16, -100], [-44, -56], [-64, -12]], f: [[16, -100], [42, -58], [54, -12]] },
	run: { b: [[-10, -100], [10, -58], [58, -34]], f: [[10, -100], [-38, -72], [-46, -14]] },
	kneel: { b: [[-10, -64], [36, -26], [74, -8]], f: [[8, -64], [-36, -58], [-40, -12]] },
};
function lower(c, pose) { const { b, f } = legs[pose]; const leg = (j, col) => limb(...j[0], ...j[1], 40, 30, col) + limb(...j[1], ...j[2], 29, 21, col); const shoe = ([x, y], col, d = 1) => P(`M${x - 34 * d},${y + 12} q${2 * d},-15 ${20 * d},-18 l${22 * d},0 l${2 * d},18 z`, col);
	return shoe(b[2], '#100e16') + leg(b, c.legD) + shoe(f[2], '#1d1922', pose === 'run' || pose === 'kneel' ? 1 : -1) + leg(f, c.leg); }
/** The arm that shoots stretches to the left and `aim` degrees down; the other one holds the gun with it, or hangs. */
function arms(c, { gun, aim = 0, two = true }) { const a = (aim * Math.PI) / 180, sx = -40, sy = -218, reach = two ? 74 : 104, hx = sx - Math.cos(a) * reach + (two ? 26 : 0), hy = sy + Math.sin(a) * reach + (two ? 26 : 0), ex = sx - Math.cos(a) * reach * 0.42 - 6, ey = sy + Math.sin(a) * reach * 0.42 + (two ? 32 : 14);
	const grip = two ? [hx + 34, hy + 20] : [hx, hy]; const front = limb(46, -218, 62, -172, 42, 36, c.coat) + limb(62, -172, grip[0] + 20, grip[1], 34, 25, c.coat) + `<path d="M56,-233 Q76,-200 76,-170" stroke="${c.rim}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
	const back = limb(sx, sy, ex, ey, 42, 34, c.dark) + limb(ex, ey, hx + 12, hy + 2, 33, 24, c.dark);
	const weapon = g(gun, `translate(${two ? grip[0] : hx},${two ? grip[1] : hy}) rotate(${-aim})`);
	return two ? { under: back, over: weapon + `<circle cx="${hx - 26}" cy="${hy + 4}" r="12" fill="${skin[1]}"/>` + front + rect(grip[0] + 6, grip[1] - 11, 10, 23, c.shirt) + `<circle cx="${grip[0]}" cy="${grip[1]}" r="13" fill="${skin[0]}"/>` }
		: { under: '', over: limb(46, -218, 66, -176, 42, 34, c.coat) + limb(66, -176, 60, -128, 33, 24, c.coat) + `<circle cx="59" cy="-116" r="12" fill="${skin[0]}"/><path d="M58,-233 Q78,-204 78,-176 L69,-130" stroke="${c.rim}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` + weapon + back + `<circle cx="${hx}" cy="${hy}" r="13" fill="${skin[1]}"/>` }; }

/** The gun points at the player: seen from the front and foreshortened. `to` = from the grip to the muzzle, in the picture. */
function armsAtUs(c, { long = false, to = [-12, 22] }) {
	const G = [4, -200], M = [G[0] + to[0], G[1] + to[1]], at = (t) => [G[0] + to[0] * t, G[1] + to[1] * t], S = long ? at(0.62) : [G[0] - 9, G[1] + 11];
	const arm = (sx, ex, h, col) => limb(sx, -220, ex, -166, 42, 37, col) + limb(ex, -166, h[0], h[1] + 5, 36, 25, col);
	const barrel = long ? `<circle cx="${at(0.4)[0]}" cy="${at(0.4)[1] + 25}" r="27" fill="#171a23"/><circle cx="${at(0.4)[0]}" cy="${at(0.4)[1] + 25}" r="20" fill="#414960"/><circle cx="${at(0.4)[0]}" cy="${at(0.4)[1] + 25}" r="6" fill="#aab3c6"/>` + limb(...G, ...M, 20, 25, '#2b303d') : limb(...G, ...M, 20, 28, '#2b303d');
	const hole = !long ? rect(M[0] - 14, M[1] - 17, 28, 31, '#dfe6f0', 'rx="5"') + rect(M[0] - 11, M[1] - 14, 22, 25, '#59647c', 'rx="3"') + `<circle cx="${M[0]}" cy="${M[1] - 3}" r="8.5" fill="#05070d"/>` : `<circle cx="${M[0]}" cy="${M[1]}" r="15" fill="#e4e9f2"/><circle cx="${M[0]}" cy="${M[1]}" r="10.5" fill="#05070d"/>`;
	return { under: '', over: arm(46, 68, G, c.coat) + `<path d="M56,-234 Q78,-204 84,-168" stroke="${c.rim}" stroke-width="7" fill="none" stroke-linecap="round"/>` + arm(-42, -64, S, c.dark) + `<circle cx="${G[0] + 7}" cy="${G[1] + 6}" r="15" fill="${skin[0]}"/>` + barrel + `<circle cx="${S[0]}" cy="${S[1] + (long ? 6 : 2)}" r="14" fill="${skin[1]}"/>` + hole, M };
}
/* Guns seen three-quarter, coming at us to the lower left: grip at 0,0, the near end larger, so the whole gun is seen and not only its hole. */
const mouth = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r * 0.72}" ry="${r}" fill="#dfe6f0"/><ellipse cx="${x - 1}" cy="${y}" rx="${r * 0.44}" ry="${r * 0.62}" fill="#05070d"/>`;
const GUNS = {
	pistol: { tip: [-101, -27], art: P('M-14,-6 L14,-10 L24,32 Q14,40 -2,37 Z', '#171b25') + poly('4,-8 14,-10 24,32 17,36', '#343b4c') + `<path d="M-16,-2 Q-42,26 -44,-4" stroke="#262c39" stroke-width="6" fill="none"/><path d="M-24,-4 q-4,8 2,14" stroke="#aab3c6" stroke-width="4" fill="none"/>`
		+ poly('20,-31 20,-8 -88,-5 -90,-45', '#39415a') + poly('20,-31 20,-24 -90,-30 -90,-45', '#c3ccdb') + poly('20,-13 20,-8 -88,-5 -88,-14', '#1b202c') + `<path d="M12,-29 v14 M5,-29 v14 M-2,-29 v14" stroke="#1b202c" stroke-width="3"/>` + rect(-52, -30, 24, 9, '#1b202c') + poly('-88,-47 -108,-44 -106,-3 -88,-5', '#59647c') + mouth(-99, -26, 14) + rect(-92, -54, 7, 10, '#1b202c') + rect(8, -37, 9, 8, '#1b202c') },
	revolver: { tip: [-111, -25], art: P('M-12,-8 L16,-14 Q32,14 36,38 Q22,48 6,42 Q0,16 -12,-8 Z', '#8a4f2c') + P('M4,-12 L16,-14 Q32,14 36,38 L26,42 Q22,14 4,-12 Z', '#b9744a') + `<path d="M-14,-4 Q-38,24 -42,-4" stroke="#7d879b" stroke-width="6" fill="none"/>`
		+ poly('14,-32 -34,-34 -34,-6 12,-8', '#8994a9') + poly('-34,-33 -106,-40 -104,-11 -34,-12', '#a9b4c8') + poly('-34,-33 -106,-40 -106,-31 -34,-26', '#eef3fa') + poly('-34,-16 -104,-17 -102,-7 -34,-8', '#5d677d') + rect(-32, -42, 34, 38, '#5d677d', 'rx="8"') + `<path d="M-30,-31 h30 M-30,-20 h30" stroke="#39415a" stroke-width="4"/>` + rect(-30, -42, 30, 8, '#c3ccdb', 'rx="4"') + P('M12,-32 L24,-46 L28,-38 L18,-24 Z', '#5d677d') + mouth(-108, -25, 15) + rect(-102, -48, 7, 9, '#5d677d') },
	tommy: { tip: [-153, -14], fore: [-88, 16], art: poly('14,-24 74,-30 86,8 72,14 14,0', '#7a4a2a') + poly('14,-24 74,-30 77,-20 14,-15', '#b0703f') + P('M-6,0 L14,-2 L24,34 Q12,40 2,36 Z', '#5c361e') + `<path d="M-8,2 Q-26,26 -32,2" stroke="#262c39" stroke-width="5" fill="none"/>` + poly('18,-28 16,2 -62,6 -64,-34', '#39415a') + poly('18,-28 18,-20 -64,-23 -64,-34', '#aab3c6') + rect(-34, -42, 14, 11, '#1b202c')
		+ `<ellipse cx="-44" cy="33" rx="27" ry="33" fill="#12151e"/><ellipse cx="-49" cy="33" rx="22" ry="29" fill="#454e66"/><path d="M-49,8 v50 M-68,33 h38" stroke="#2b3142" stroke-width="4"/><ellipse cx="-49" cy="33" rx="6" ry="8" fill="#aab3c6"/>` + poly('-62,-26 -140,-29 -140,2 -62,0', '#59647c') + poly('-62,-26 -140,-29 -140,-20 -62,-19', '#c3ccdb') + `<path d="M-74,-26 v25 M-84,-27 v26 M-94,-27 v27 M-104,-28 v28" stroke="#2b3142" stroke-width="4"/>` + rect(-140, -36, 20, 44, '#39415a', 'rx="4"') + mouth(-148, -14, 18) + rect(-134, -46, 7, 12, '#1b202c') + poly('-72,4 -104,6 -106,24 -72,22', '#8a5230') },
};
/**
 * The real way to shoot: a handgun with one arm stretched out, a long gun at the shoulder with both hands.
 * `down` = degrees below the level line; arm and gun turn together, so the barrel lies on the line to whoever is aimed at.
 */
const PIVOT = { pistol: [-40, -222, 60], revolver: [-40, -222, 60], tommy: [54, -234, 66] }, DOWN = 17;
const holds = (gun, down) => { const [px, py, l] = PIVOT[gun], a = (down * Math.PI) / 180, k = (gun === 'tommy' ? 0.86 : 0.8) - Math.max(0, down - 20) * 0.003, b = gun === 'tommy' ? a - 0.12 : a; const x = px - Math.cos(b) * l, y = py + Math.sin(b) * l; return { x, y, k, at: (u, v) => [x + u * k * Math.cos(a) + v * Math.sin(a), y - u * k * Math.sin(a) + v * Math.cos(a)] }; };
const GUN_OF = { agent: 'pistol', system: 'pistol', gangster: 'tommy', cowboy: 'revolver' };
const muzzleAt = (kind, down = DOWN) => holds(GUN_OF[kind], down).at(...GUNS[GUN_OF[kind]].tip);
/** Which way somebody at x, y (feet, `s` large) turns, and how far down the arm goes, to hit tx, ty. */
const aimFrom = (kind, x, y, s, tx, ty, lift = 0) => { const d = tx < x ? 1 : -1; let down = DOWN; for (let i = 0; i < 4; i++) { const h = holds(GUN_OF[kind], down), [u, v] = h.at(0, -20); down = Math.max(-12, Math.min(72, (Math.atan2(ty - y - (v - lift) * s, Math.abs(tx - x) + u * s) * 180) / Math.PI)); } return { d, down }; };
function takesAim(c, gun, rest = 'hang', down = DOWN) {
	const { x, y, k, at } = holds(gun, down), held = () => g(GUNS[gun].art, `translate(${x},${y}) rotate(${-down}) scale(${k},1)`), rim = (d) => `<path d="${d}" stroke="${c.rim}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
	const fingers = (a, b, col) => g(`<circle r="17" fill="${col}"/><path d="M-15,-5 h17 M-16,4 h17 M-13,12 h14" stroke="#8f5d40" stroke-width="3.5" stroke-linecap="round"/>`, `translate(${a},${b}) rotate(${-down + 10})`);
	const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
	if (gun === 'tommy') { const G = at(4, 18), F = at(GUNS.tommy.fore[0], GUNS.tommy.fore[1] + 6), R = [82, Math.max(-178, G[1] - 6)], L = [-66 + Math.max(0, down - 30) * 0.5, -164];
		return { under: '', over: limb(-42, -220, ...L, 44, 42, c.dark) + limb(...L, ...F, 42, 34, c.dark) + held() + limb(46, -220, ...R, 42, 38, c.coat) + limb(...R, ...mix(G, R, 0.18), 38, 30, c.coat) + rim(`M56,-236 Q88,-214 ${R[0] + 16},${R[1] - 2}`) + limb(...mix(G, R, 0.26), ...mix(G, R, 0.12), 31, 31, c.shirt) + fingers(...G, skin[0]) + limb(...mix(F, L, 0.3), ...mix(F, L, 0.12), 33, 32, c.shirt) + fingers(...F, skin[1]) }; }
	const other = rest === 'rein' ? limb(46, -218, 64, -172, 42, 36, c.coat) + limb(64, -172, 26, -140, 34, 26, c.coat) + `<circle cx="20" cy="-136" r="14" fill="${skin[0]}"/>` + rim('M56,-234 Q80,-204 80,-172') : limb(46, -218, 66, -170, 42, 35, c.coat) + limb(66, -170, 58, -122, 34, 25, c.coat) + `<circle cx="57" cy="-110" r="14" fill="${skin[0]}"/>` + rim('M56,-234 Q80,-202 80,-170 L70,-126');
	const S = [-40, -222], H = [x, y], edge = at(14, -17), a = (down * Math.PI) / 180;
	return { under: '', over: other + held() + limb(...S, ...mix(S, H, 0.55), 44, 45, c.dark) + limb(...mix(S, H, 0.5), ...mix(S, H, 0.8), 45, 37, c.dark) + `<path d="M${S[0] - 20 * Math.sin(a)},${S[1] - 20 * Math.cos(a)} L${edge}" stroke="${c.coat}" stroke-width="6" stroke-linecap="round"/>` + limb(...mix(S, H, 0.68), ...mix(S, H, 0.84), 38, 36, c.shirt) + fingers(...at(2, 3), skin[1]) };
}

function gangster(c = GANG, { pose = 'wide', aim = 8, gun = tommy, two = true, to, down, arms: own } = {}) {
	const A = own || (to === 'us' ? takesAim(c, 'tommy', '', down) : to ? armsAtUs(c, { long: true, to }) : arms(c, { gun, aim, two })), low = pose === 'kneel' ? 36 : 0;
	return lower(c, pose) + g([A.under,
		P('M-52,-236 Q-28,-252 0,-252 Q30,-252 54,-234 L56,-176 L42,-152 L66,-62 Q0,-44 -62,-62 L-40,-152 L-54,-176 Z', c.dark),
		P('M4,-252 Q32,-252 54,-234 L56,-176 L42,-152 L66,-62 Q34,-51 6,-51 Z', c.coat), poly('42,-152 66,-62 57,-59 34,-150', c.rim),
		poly('-17,-252 19,-252 4,-186', c.shirt), poly('-3,-246 7,-246 10,-206 3,-192 -4,-206', c.tie),
		poly('-18,-256 4,-182 -34,-212 -28,-244', c.deep), poly('22,-256 4,-182 40,-210 34,-244', c.dark), poly('22,-256 34,-244 40,-210 34,-215 28,-240', c.rim),
		poly('-42,-160 44,-160 46,-143 -44,-143', c.deep), rect(-8, -162, 21, 21, 'none', `stroke="${c.rim}" stroke-width="4.5"`), poly('2,-140 7,-140 10,-54 4,-54', c.deep),
		poly('18,-128 46,-132 49,-119 20,-115', c.dark), poly('-44,-132 -18,-128 -20,-115 -47,-119', c.deep),
		poly('-12,-266 14,-266 12,-246 -10,-246', skin[1]),
		P('M-24,-300 L26,-300 L26,-272 L14,-254 L-11,-254 L-23,-272 Z', skin[0]), poly('-24,-300 -4,-300 -8,-254 -11,-254 -23,-272', skin[1]),
		P('M-24,-302 L26,-302 L26,-282 Q0,-274 -24,-282 Z', '#2c1a26', 'opacity=".86"'), `<path d="M-17,-286 l13,3.5 M19,-286 l-13,3.5" stroke="#fff" stroke-width="4"/>`, poly('-10,-266 12,-268 10,-263 -8,-262', '#6b3a2c'),
		P('M-52,-298 Q0,-321 54,-298 Q58,-289 46,-289 Q0,-303 -44,-288 Q-58,-289 -52,-298 Z', c.hatD), P('M-28,-306 Q-32,-346 -12,-346 Q0,-337 14,-347 Q34,-346 30,-306 Q0,-317 -28,-306 Z', c.hat), P('M-28,-306 Q-32,-346 -12,-346 Q-8,-342 -4,-341 L-6,-311 Q-18,-310 -28,-306 Z', c.hatD), P('M-29,-317 Q0,-328 31,-317 L30,-305 Q0,-316 -28,-305 Z', c.band), P('M6,-306 Q32,-303 54,-296 Q53,-290 46,-290 Q26,-299 6,-300 Z', c.rim),
		A.over].join(''), `translate(0,${low})`);
}
function agent(c = AGENT, { pose = 'stand', aim = 0, gun = pistol, two = false, to, down, arms: own } = {}) {
	const A = own || (to === 'us' ? takesAim(c, 'pistol', 'hang', down) : to ? armsAtUs(c, { to }) : arms(c, { gun, aim, two })), low = pose === 'kneel' ? 36 : 0;
	return lower(c, pose) + g([A.under,
		P('M-46,-240 Q-24,-254 0,-254 Q26,-254 48,-238 L46,-180 L36,-156 L42,-100 Q0,-92 -42,-100 L-34,-156 L-46,-180 Z', c.dark), P('M4,-254 Q28,-254 48,-238 L46,-180 L36,-156 L42,-100 Q22,-95 5,-95 Z', c.coat), poly('36,-156 42,-100 35,-99 29,-154', c.rim),
		poly('-13,-256 16,-256 3,-172', c.shirt), poly('-2,-250 6,-250 9,-204 3,-184 -4,-204', c.tie), poly('-14,-260 3,-168 -26,-216 -22,-250', c.deep), poly('18,-260 3,-168 32,-214 26,-250', c.dark), `<circle cx="5" cy="-142" r="3.4" fill="${c.deep}"/>`, poly('16,-206 32,-210 33,-205 17,-201', c.shirt),
		poly('-10,-272 12,-272 11,-250 -8,-250', skin[1]),
		P('M-20,-314 L22,-314 L21,-284 L11,-264 L-8,-264 L-19,-284 Z', skin[0]), poly('-20,-314 -4,-314 -6,-264 -8,-264 -19,-284', skin[1]),
		P('M-23,-296 Q-28,-330 -4,-333 L14,-333 Q29,-326 25,-296 L20,-316 L-16,-318 Z', '#11151f'), P('M8,-333 Q29,-328 25,-296 L20,-314 Q20,-326 6,-329 Z', c.rim),
		poly('-20,-304 1,-304 -1,-291 -17,-291', '#05070d'), poly('4,-304 25,-304 22,-291 6,-291', '#05070d'), rect(-20, -305, 45, 3.5, '#05070d'), poly('9,-302 16,-302 11,-293 8,-293', c.rim), poly('-13,-302 -7,-302 -12,-293 -15,-293', c.rim),
		poly('-5,-275 10,-276 9,-272 -4,-271', '#7a4635'), c.wire ? `<path d="M24,-290 q9,4 4,11 q-6,6 1,12 q5,6 -3,14" stroke="#e9f0f7" stroke-width="3" fill="none"/>` : '', A.over].join(''), `translate(0,${low})`);
}
const glyphs = 'アイウエカキサシスセ01<>{}/;=+ノハヒ'.split('');
/* ---------- the town ---------- */
const defs = `<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1226"/><stop offset=".45" stop-color="#27305c"/><stop offset=".72" stop-color="#7b4a66"/><stop offset=".9" stop-color="#e08a45"/><stop offset="1" stop-color="#f7b45c"/></linearGradient>
<linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3150"/><stop offset="1" stop-color="#0c1122"/></linearGradient>
<linearGradient id="wet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5a524" stop-opacity=".55"/><stop offset="1" stop-color="#f5a524" stop-opacity="0"/></linearGradient>
<linearGradient id="wetc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38bdf8" stop-opacity=".45"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></linearGradient>
<linearGradient id="wetp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fb7185" stop-opacity=".5"/><stop offset="1" stop-color="#fb7185" stop-opacity="0"/></linearGradient>
<linearGradient id="wetg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34d399" stop-opacity=".4"/><stop offset="1" stop-color="#34d399" stop-opacity="0"/></linearGradient>
<linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98f" stop-opacity=".5"/><stop offset="1" stop-color="#ffd98f" stop-opacity="0"/></linearGradient>
<linearGradient id="alley" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e08a45" stop-opacity="0"/><stop offset=".5" stop-color="#e08a45"/><stop offset="1" stop-color="#ffd58c"/></linearGradient>
<radialGradient id="flash"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffe08a"/><stop offset="1" stop-color="#f5a524" stop-opacity="0"/></radialGradient>
<radialGradient id="moon"><stop offset="0" stop-color="#fff3d6"/><stop offset="1" stop-color="#ffdc9a"/></radialGradient>
${['cold:#9fe3ff', 'warm:#ffe9bd', 'green:#a9ffd6'].map((x) => { const [n, c] = x.split(':'); return `<filter id="${n}" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.8" result="o"/><feFlood flood-color="${c}"/><feComposite in2="o" operator="in"/><feComponentTransfer result="l"><feFuncA type="linear" slope=".9"/></feComponentTransfer><feMerge><feMergeNode in="l"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`; }).join('')}
</defs>`;
function skyline(W, base, col, lo, hi, step, lit) {
	let s = '', x = -20;
	while (x < W + 40) { const w = R(step * 1.4, step * 0.6), h = R(hi, lo); s += rect(x, base - h, w + 1, h, col); if (R() > 0.55) s += rect(x + w * 0.2, base - h - 26, w * 0.32, 27, col); if (R() > 0.7) s += rect(x + w * 0.5, base - h - 60, 4, 60, col);
		if (lit) for (let i = 0; i < w * h / 1500; i++) s += rect(x + 6 + Math.floor(R((w - 16) / 13)) * 13, base - h + 10 + Math.floor(R((h - 20) / 17)) * 17, 6, 8, lit, `opacity="${R(0.9, 0.3).toFixed(2)}"`);
		x += w; } return s; }
function building({ x, w, top, base, wall, dark, light, cols, floor = 118, shop = 176, cornice = true }) {
	let s = rect(x, top, w, base - top, wall) + rect(x, top, 18, base - top, dark) + rect(x + w - 10, top, 10, base - top, light, 'opacity=".5"');
	for (let i = 0; i < (w * (base - top)) / 16000; i++) s += rect(x + R(w - 40, 22), top + 30 + R(base - top - shop - 40), R(34, 14), 5, dark, 'opacity=".5"'); // single bricks
	if (cornice) s += rect(x - 12, top - 22, w + 24, 24, light) + rect(x - 12, top - 4, w + 24, 8, dark) + rect(x - 6, top - 34, w + 12, 13, wall);
	const gap = (w - 40) / cols, ww = Math.min(62, gap * 0.56);
	for (let y = top + 40; y < base - shop - floor * 0.75; y += floor) for (let i = 0; i < cols; i++) { const wx = x + 26 + gap * i + (gap - ww) / 2, on = R() > 0.72; const f = on ? pick(['#ffcf73', '#f8b54a', '#ffe0a0']) : '#141c36';
		s += rect(wx - 6, y - 6, ww + 12, 88, dark) + rect(wx, y, ww, 74, f) + (on ? (R() > 0.4 ? rect(wx, y, ww, R(34, 14), '#c9812e') : '') : poly(`${wx + 6},${y + 74} ${wx + 26},${y} ${wx + 38},${y} ${wx + 18},${y + 74}`, '#2b3868')) + rect(wx + ww / 2 - 2, y, 4, 74, dark) + rect(wx, y + 34, ww, 4, dark) + rect(wx - 10, y + 80, ww + 20, 8, light); }
	return s; }
function fireEscape(x, y, w, n, col = '#0f1528') { let s = ''; for (let i = 0; i < n; i++) { const yy = y + i * 118; s += rect(x, yy, w, 7, col) + rect(x, yy - 42, w, 4, col) + rect(x, yy - 22, w, 3, col); for (let k = 0; k <= w; k += 15) s += rect(x + k, yy - 42, 3, 42, col); if (i < n - 1) { const a = i % 2 ? x + w - 18 : x + 12, b = i % 2 ? x + 30 : x + w - 40; s += `<path d="M${a},${yy + 6} L${b},${yy + 118} M${a + 20},${yy + 6} L${b + 20},${yy + 118}" stroke="${col}" stroke-width="5"/>`; for (let k = 1; k < 8; k++) s += rect(a + ((b - a) * k) / 8, yy + (118 * k) / 8, 22, 3, col); } } return s; }
const neon = (x, y, t, col, size, more = '') => `<text x="${x}" y="${y}" fill="none" stroke="${col}" stroke-width="9" opacity=".28" font-family="Futura, Avenir Next, sans-serif" font-weight="700" font-size="${size}" ${more}>${t}</text><text x="${x}" y="${y}" fill="#fff" stroke="${col}" stroke-width="2.4" font-family="Futura, Avenir Next, sans-serif" font-weight="700" font-size="${size}" ${more}>${t}</text>`;
const lamp = (x, y, h) => poly(`${x - 26},${y - h + 24} ${x + 26},${y - h + 24} ${x + 150},${y + 8} ${x - 150},${y + 8}`, 'url(#cone)') + rect(x - 5, y - h, 10, h, '#0b1020') + rect(x - 13, y - 34, 26, 34, '#0b1020') + rect(x + 1, y - h, 4, h - 34, '#8a6a3c') + P(`M${x - 30},${y - h + 24} L${x - 16},${y - h - 14} L${x + 16},${y - h - 14} L${x + 30},${y - h + 24} Z`, '#0b1020') + `<ellipse cx="${x}" cy="${y - h + 24}" rx="27" ry="8" fill="#fff2cf"/>`;
function car(body, dark, light, taxi) { // 520 wide, wheels on y=0
	const wheel = (x) => `<circle cx="${x}" cy="-42" r="46" fill="#0a0d18"/><circle cx="${x}" cy="-42" r="27" fill="#aab3c6"/><circle cx="${x}" cy="-42" r="19" fill="#5a647c"/><circle cx="${x}" cy="-42" r="7" fill="#e4e9f2"/>`;
	return `<ellipse cx="260" cy="2" rx="290" ry="14" fill="#060912" opacity=".6"/>` + P('M96,-128 Q120,-216 176,-220 L316,-220 Q360,-216 400,-128 Z', dark) + P('M120,-130 Q138,-200 180,-204 L236,-204 L236,-130 Z', '#c9e6f2') + P('M250,-130 L250,-204 L312,-204 Q344,-200 374,-130 Z', '#9cc7dc') + poly('150,-130 190,-204 210,-204 170,-130', '#fff', 'opacity=".5"') + poly('290,-130 316,-204 326,-203 304,-130', '#fff', 'opacity=".45"')
		+ P('M6,-52 Q0,-112 40,-122 L110,-134 L400,-134 L486,-120 Q522,-112 518,-52 Q514,-34 490,-34 L30,-34 Q8,-34 6,-52 Z', body) + P('M6,-52 Q4,-70 8,-84 L517,-84 Q520,-70 518,-52 Q514,-34 490,-34 L30,-34 Q8,-34 6,-52 Z', dark) + P('M40,-122 L110,-134 L400,-134 L486,-120 L484,-114 L400,-126 L110,-126 L42,-114 Z', light) + rect(238, -130, 5, 92, dark) + rect(256, -106, 28, 6, '#e4e9f2') + rect(130, -106, 28, 6, '#e4e9f2')
		+ (taxi ? Array.from({ length: 22 }, (_, i) => rect(44 + i * 20, -84 + (i % 2) * 9, 20, 9, '#141a2a')).join('') + P('M218,-220 l8,-30 l64,0 l8,30 z', '#fff2cf') + `<text x="258" y="-229" text-anchor="middle" font-family="Futura,sans-serif" font-weight="700" font-size="19" fill="#141a2a">TAXI</text>` : '')
		+ `<ellipse cx="506" cy="-94" rx="13" ry="17" fill="#fff2cf"/><rect x="4" y="-102" width="15" height="20" rx="4" fill="#e23b36"/>` + rect(-6, -48, 40, 13, '#c7cfde', 'rx="6"') + rect(490, -48, 40, 13, '#c7cfde', 'rx="6"') + wheel(112) + wheel(412); }
const flash = (x, y, r) => { let d = ''; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, q = i % 2 ? r * 0.36 : r * (0.8 + R(0.3)); d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)},${(y + Math.sin(a) * q).toFixed(1)}`; } return `<circle cx="${x}" cy="${y}" r="${r * 1.5}" fill="url(#flash)" opacity=".55"/><path d="${d}Z" fill="#ffd15c"/><circle cx="${x}" cy="${y}" r="${r * 0.32}" fill="#fff"/>`; };

/** The hero from behind, 620 high, standing in the picture's lower edge: long coat, arm towards the sight. */
const NAVY = { coat: '#141b30', light: '#1f2947', sleeve: '#26325a', rim: '#f5a524', deep: '#0c1122' };
const hero = (c = NAVY, on = '') => [
	P('M-190,40 Q-196,-210 -150,-296 Q-110,-342 -30,-352 L36,-352 Q110,-340 146,-292 Q188,-206 196,40 Z', c.coat),
	P('M20,-352 L36,-352 Q110,-340 146,-292 Q188,-206 196,40 L60,40 Q70,-200 20,-352 Z', c.light),
	P('M112,-326 Q140,-308 150,-290 Q190,-206 198,40 L184,40 Q176,-196 138,-284 Q128,-306 108,-320 Z', c.rim),
	P('M-10,-350 Q-4,-160 -14,40 L2,40 Q10,-160 6,-350 Z', c.deep), P('M-150,-296 Q-110,-268 -40,-262 L-40,-254 Q-116,-258 -156,-284 Z', c.deep),
	// collar, neck, head
	P('M-66,-342 Q-60,-392 -34,-398 L44,-398 Q68,-388 74,-338 Q8,-312 -66,-342 Z', c.deep), P('M44,-398 Q68,-388 74,-338 L60,-334 Q58,-380 40,-392 Z', c.rim),
	P('M-34,-412 L42,-412 L40,-384 Q4,-374 -32,-384 Z', '#b9805c'),
	P('M-56,-470 Q-66,-540 -10,-556 Q64,-560 68,-486 Q70,-436 46,-404 Q4,-392 -36,-406 Q-52,-430 -56,-470 Z', '#1c1a24'), P('M30,-552 Q68,-540 68,-486 Q70,-436 46,-404 L36,-404 Q58,-440 56,-486 Q54,-532 22,-551 Z', '#a86b26'),
	P('M66,-478 q18,-6 16,14 q-2,20 -18,20 z', '#e8b48c'), P('M-58,-476 q-14,-2 -12,16 q2,16 16,16 z', '#b9805c'),
	`<path d="M-44,-520 Q0,-500 40,-530 M-50,-490 Q0,-464 56,-496 M-46,-456 Q4,-434 54,-462" stroke="#2f2b3a" stroke-width="6" fill="none"/>`,
	on,
].join('');
const heroArm = (deg, c = NAVY, tool = '') => { // from the right shoulder at 0,0; `deg` up
	const a = (-deg * Math.PI) / 180, [ex, ey] = [Math.cos(a) * 118, Math.sin(a) * 118 + 26], [hx, hy] = [Math.cos(a) * 262, Math.sin(a) * 262 + 6], t = (Math.atan2(hy - ey, hx - ex) * 180) / Math.PI;
	return limb(-26, 26, ex, ey, 116, 82, c.light) + limb(ex, ey, hx, hy, 80, 56, c.sleeve) + `<path d="M-40,-28 Q${ex * 0.5},${ey - 62} ${ex},${ey - 39} L${hx},${hy - 26}" stroke="${c.rim}" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
		+ g(rect(-6, -26, 18, 52, '#e9f0f7', 'rx="4"') + (tool || g(poly('-16,-46 128,-46 128,-14 24,-12 14,44 -24,40', '#2b303d') + poly('-16,-46 128,-46 128,-37 -16,-37', '#aab3c6') + rect(116, -53, 9, 8, '#2b303d') + rect(30, -32, 78, 5, '#171a23') + poly('-22,-6 8,-6 4,42 -22,38', '#7a4a2a'), 'translate(36,-8)')) + P('M10,-20 q28,-12 50,-2 q12,16 -2,36 q-22,16 -46,8 z', '#e8b48c') + P('M46,-24 l34,-4 q8,8 0,14 l-32,6 z', '#c98f6a') + `<path d="M30,2 l30,-4 M30,14 l26,-3" stroke="#b9805c" stroke-width="4"/>`, `translate(${hx},${hy}) rotate(${t})`); };
/** What the hero ducks behind: the roof of a parked car, dark, at the lower edge. */
const cover = (x, y) => g(P('M-470,120 L-430,20 Q-400,-34 -320,-42 L290,-42 Q370,-34 410,20 L460,120 Z', '#0a0f1e') + P('M-430,20 Q-400,-34 -320,-42 L290,-42 Q370,-34 410,20 L396,20 Q356,-26 290,-32 L-320,-32 Q-392,-26 -416,20 Z', '#f5a524', 'opacity=".85"') + P('M-392,30 Q-366,-10 -310,-14 L280,-14 Q336,-10 368,30 L400,120 L-424,120 Z', '#1a2342'), `translate(${x},${y})`);

const wet = (x, w, y, h, id) => { let s = ''; for (const [q, o] of [[1, 0.28], [0.84, 0.3], [0.62, 0.34], [0.36, 0.4]]) s += rect(x - (w * q) / 2, y, w * q, h * (0.7 + q * 0.3), `url(#${id})`, `opacity="${o}"`); for (let i = 0; i < h / 7; i++) { const q = R(w * 0.75, w * 0.2); s += rect(x - w / 2 + R(w) - q * 0.3, y + 8 + i * 7 + R(3), q, 2 + (i / (h / 7)) * 3.6, '#1a2040', 'opacity=".55"'); } return s; };

const VEIL = 0.66;
/** A thin line of light around whoever can be hit, cold for agents and warm for gangsters. */
const lit = (who, side, t) => g(g(who, t), '', `filter="url(#${side})"`);
const hat = (c, d, band) => P('M-118,-486 Q4,-520 128,-486 Q132,-466 100,-464 Q4,-484 -90,-464 Q-122,-466 -118,-486 Z', d) + P('M-64,-484 Q-70,-588 -24,-586 Q6,-570 36,-588 Q80,-584 74,-484 Q4,-502 -64,-484 Z', c) + P('M-66,-510 Q4,-528 75,-510 L74,-482 Q4,-500 -64,-482 Z', band);
const CLOTHES = [
	{ id: 'hoodie', c: NAVY, on: '' },
	{ id: 'coat', c: { coat: '#c58a1c', light: '#f2b632', sleeve: '#f8c64d', rim: '#fff0b8', deep: '#8a5c10' }, on: hat('#f2b632', '#b57d17', '#15171f') + rect(-176, -84, 366, 24, '#8a5c10') },
];

/* ---------- more people of the same kind ---------- */
legs.run2 = { b: [[-10, -100], [-30, -62], [2, -22]], f: [[10, -100], [26, -54], [-6, -12]] };
/** The boss: the same coat in dark red, larger shoulders, a gold band. */
const RED = { ...GANG, coat: '#b5473f', dark: '#7f2f35', deep: '#4a1d26', rim: '#ffc9a3', shirt: '#f3ead9', tie: '#f5a524', leg: '#3a2f38', legD: '#28222b', hat: '#a03c38', hatD: '#6b2830', band: '#f5a524' };
/** Whoever throws: a green-grey coat, so he is known at once. */
const MOSS = { ...GANG, coat: '#8fa072', dark: '#64754e', deep: '#434f34', rim: '#e9f7c4', hat: '#7c8d60', hatD: '#556342', band: '#f5a524', tie: '#f5a524' };
/** The courier carries a case and no gun: light coat, amber case. */
const CREAM = { ...AGENT, coat: '#f0e6d2', dark: '#c3b497', deep: '#8b7d63', rim: '#ffffff', tie: '#c8322b', leg: '#c9bb9f', legD: '#9b8d72' };
const charge = (x, y) => `<circle cx="${x}" cy="${y}" r="24" fill="#1b202c"/><path d="M${x + 6},${y - 23} a24,24 0 0 1 0,46 a34,34 0 0 0 0,-46z" fill="#59647c"/>` + rect(x - 6, y - 33, 13, 12, '#8791a8') + `<path d="M${x},${y - 33} q4,-14 16,-12" stroke="#d9b27c" stroke-width="4" fill="none"/><circle cx="${x + 18}" cy="${y - 46}" r="7" fill="#ffd15c"/><circle cx="${x + 18}" cy="${y - 46}" r="3" fill="#fff"/>` + rect(x - 14, y - 5, 20, 10, '#e23b36', 'rx="2"');
/** bomb in the raised hand (up), or the arm after the throw */
const bomber = (up) => { const c = MOSS; return gangster(c, { pose: up ? 'stand' : 'wide', gun: '', to: null, two: false, aim: 0, arms: { under: '', over: limb(46, -218, 66, -170, 42, 35, c.coat) + limb(66, -170, 56, -122, 34, 25, c.coat) + `<circle cx="55" cy="-110" r="14" fill="${skin[0]}"/><path d="M56,-234 Q80,-202 80,-170 L70,-126" stroke="${c.rim}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
	+ (up ? limb(-42, -218, -84, -262, 42, 36, c.dark) + limb(-84, -262, -58, -330, 34, 26, c.dark) + charge(-52, -366) + `<circle cx="-56" cy="-342" r="14" fill="${skin[1]}"/>` : limb(-42, -218, -96, -196, 42, 36, c.dark) + limb(-96, -196, -152, -206, 34, 26, c.dark) + `<circle cx="-164" cy="-208" r="14" fill="${skin[1]}"/>`) } }); };
const courier = (pose) => agent(CREAM, { pose, arms: { under: limb(46, -218, 70, -176, 40, 32, CREAM.coat) + limb(70, -176, 40, -138, 32, 24, CREAM.coat), over: limb(-42, -218, -56, -166, 42, 34, CREAM.dark) + limb(-56, -166, -62, -118, 33, 24, CREAM.dark) + rect(-112, -102, 92, 62, '#f5a524', 'rx="7"') + rect(-112, -76, 92, 7, '#a8650c') + rect(-78, -80, 22, 15, '#ffe2ab', 'rx="3"') + `<path d="M-82,-102 v-12 h30 v12" stroke="#a8650c" stroke-width="7" fill="none"/><circle cx="-66" cy="-112" r="13" fill="${skin[1]}"/>` } });
/** A steel plate with a slit, held in front of the body: 150 × 250, its middle at 0,0. */
const plate = () => P('M-72,-112 Q-72,-126 -58,-126 L58,-126 Q72,-126 72,-112 L72,96 Q72,108 60,113 L6,128 Q0,130 -6,128 L-60,113 Q-72,108 -72,96 Z', '#5d6f8f') + P('M8,-126 L58,-126 Q72,-126 72,-112 L72,96 Q72,108 60,113 L8,128 Z', '#8fa3c4') + P('M58,-126 Q72,-126 72,-112 L72,96 Q72,108 60,113 L60,-126 Z', '#d9f3ff') + rect(-48, -92, 96, 26, '#10182c', 'rx="6"') + poly('-20,-92 0,-92 -14,-66 -34,-66', '#3a4f7c') + `<g fill="#3b4a6b">${[[-56, -108], [50, -108], [-56, 84], [50, 84]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('')}</g>` + poly('-50,-34 44,-34 44,-22 -50,-22', '#3b4a6b') + `<path d="M0,-8 l30,12 v20 q0,26 -30,40 q-30,-14 -30,-40 v-20 z" fill="none" stroke="#3b4a6b" stroke-width="7"/>`;
/** A long black car seen from the side, for whoever rides past. */
const sedan = () => car('#39425c', '#232a40', '#8b9abd', false).replaceAll('#c9e6f2', '#54698a').replaceAll('#9cc7dc', '#465a7a').replaceAll('opacity=".5"', 'opacity=".16"').replaceAll('opacity=".45"', 'opacity=".14"');
const taxi = () => car('#80622d', '#57421f', '#9c8052', true).replaceAll('#c9e6f2', '#4c6078').replaceAll('#9cc7dc', '#40536b').replaceAll('opacity=".5"', 'opacity=".14"').replaceAll('opacity=".45"', 'opacity=".12"').replaceAll('#fff2cf', '#c9b384');
/** The low wall the hero ducks behind where no car stands. */
const wall = () => { let s = P('M-470,130 L-470,-30 L460,-30 L460,130 Z', '#0a0f1e') + rect(-470, -42, 930, 12, '#f5a524', 'opacity=".85"') + rect(-470, -30, 930, 14, '#1f2a4e'); for (let r = 0; r < 4; r++) for (let i = -1; i < 11; i++) { const x = -470 + i * 92 + (r % 2) * 46, x0 = Math.max(-470, x), x1 = Math.min(460, x + 86); if (x1 > x0) s += rect(x0, -8 + r * 34, x1 - x0, 28, r % 2 === i % 2 ? '#18203f' : '#141b36'); } return s; };
/** The arm that shoots, the gun in line with it. */
const shade = (x, y, w) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="9" fill="#050812" opacity=".55"/>`;

const HS = 0.78;
const svg = (W, H, inner, box = `0 0 ${W} ${H}`) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${W}" height="${H}">${defs}${inner}</svg>`;
const sow = (n) => { seed = n; };
export { R, pick, P, poly, rect, g, limb, skyline, building, fireEscape, neon, lamp, car, flash, wet, taxi, sedan, cover, wall, shade, plate, charge, bomber, courier, agent, gangster, hero, heroArm, muzzleAt, lit, svg, sow, glyphs, AGENT, GANG, RED, CLOTHES, VEIL, HS };
