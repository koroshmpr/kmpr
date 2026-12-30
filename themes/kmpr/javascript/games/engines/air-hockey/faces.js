/**
 * «ایرهاکی» — faces on the mallets, as SVG (64×64, cut round by whoever shows them): the looks a player can win and the rivals of the league.
 * The same drawing is used in the page (table, showcase) and, turned into a picture, on the canvas (art.js).
 */
const K = '#1d1626';
const c = (x, y, r, f, o) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${o ? ` opacity="${o}"` : ''}/>`;
const e = (x, y, a, b, f, t) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"${t ? ` transform="rotate(${t} ${x} ${y})"` : ''}/>`;
const p = (d, f, w = 0) => `<path d="${d}" fill="${f}"${w ? ` stroke="${K}" stroke-width="${w}" stroke-linejoin="round"` : ''}/>`;
const s = (d, k = K, w = 2.6) => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const two = (f) => f(-1) + f(1);
const X = (k, d) => 32 + k * d;

/* eyes, y = their height, d = distance from the middle */
const E = {
	dot: (y = 32, d = 9, r = 3.6) => two((k) => c(X(k, d), y, r, K) + c(X(k, d) + 1.2, y - 1.3, r * 0.36, '#fff')),
	big: (y = 32, d = 9.5) => two((k) => c(X(k, d), y, 6.6, '#fff') + c(X(k, d) + 0.8, y + 0.6, 3.4, K) + c(X(k, d) + 2, y - 0.8, 1.1, '#fff')),
	sleepy: (y = 33, d = 9.5) => two((k) => s(`M${X(k, d) - 5} ${y}q5 4.500 10 0`, K, 3)),
	happy: (y = 32, d = 9.5) => two((k) => s(`M${X(k, d) - 4.5} ${y + 2}q4.500-7 9 0`, K, 3)),
	angry: (y = 33, d = 9.5) => two((k) => c(X(k, d), y, 5.6, '#fff') + c(X(k, d) - k, y + 0.6, 3, K) + s(`M${X(k, d + 6)} ${y - 9}L${X(k, d - 6)} ${y - 4.5}`, K, 3.6)),
	half: (y = 32, d = 9.5) => two((k) => c(X(k, d), y, 6, '#fff') + c(X(k, d), y + 1.6, 3, K) + p(`M${X(k, d) - 6.6} ${y}a6.600 6.600 0 0 1 13.200 0z`, 'rgb(0 0 0 / .45)')),
	dizzy: (y = 32, d = 9.5) => two((k) => s(`M${X(k, d)} ${y}q2.500-2.500 3 1t-4 3-4.500-4 5.500-5.500 7 4`, K, 2)),
	shades: (y = 32, f = '#14161f') => p(`M9 ${y - 6}h46v3l-2 1q-1 10-9.500 10T34 ${y - 1}h-4q-1 9-9.500 9T11 ${y - 2}l-2-1z`, f) + s(`M16 ${y - 2}l5 6M40 ${y - 2}l5 6`, 'rgb(255 255 255 / .5)', 2),
};
const M = {
	smile: (y = 43, w = 7) => s(`M${32 - w} ${y}q${w} ${w} ${w * 2} 0`, K, 3),
	grin: (y = 42, w = 9) => p(`M${32 - w} ${y}h${w * 2}q-1 ${w + 1}-${w} ${w + 1}t-${w}-${w + 1}z`, '#7a1f33') + p(`M${32 - w} ${y}h${w * 2}l-.8 3.200h-${w * 2 - 1.6}z`, '#fff'),
	flat: (y = 45, w = 6) => s(`M${32 - w} ${y}h${w * 2}`, K, 3),
	o: (y = 46, r = 4) => e(32, y, r, r * 1.2, '#7a1f33'),
	side: (y = 44) => s(`M26 ${y}q7 4 13-3`, K, 3),
	sad: (y = 47, w = 6) => s(`M${32 - w} ${y}q${w}-${w} ${w * 2} 0`, K, 3),
	teeth: (y = 42) => p(`M21 ${y}h22v7q-11 4-22 0z`, '#fff', 2) + s(`M26.500 ${y}v8M32 ${y}v9M37.500 ${y}v8`, K, 1.4),
};
const blush = (y = 41, d = 16, f = '#ff5f7e') => two((k) => c(X(k, d), y, 3.6, f, 0.45));
const stache = (f = K, y = 41, w = 17) => p(`M32 ${y - 1}q-5-5-11-1-4 3-${w - 11}-1 1 8 9 8 6 0 8-3 2 3 8 3 8 0 9-8-2 4-${w - 11} 1-6-4-11 1z`, f);
const skin = (f, y = 36, r = 25) => c(32, y, r, f);
const bg = (f) => `<path fill="${f}" d="M0 0h64v64H0z"/>`;
const spark = (x, y, r, f) => p(`M${x} ${y - r}q${r * 0.2} ${r * 0.8} ${r} ${r}-${r * 0.8} ${r * 0.2}-${r} ${r}-${r * 0.2}-${r * 0.8}-${r}-${r} ${r * 0.8}-${r * 0.2} ${r}-${r}z`, f);

const cat = (f, inn, stripe) => bg('#2f3b63') + two((k) => p(`M${X(k, 25)} 30L${X(k, 23)} 3 ${X(k, 6)} 14z`, f, 2) + p(`M${X(k, 21)} 21L${X(k, 20)} 9 ${X(k, 11)} 15z`, inn)) + e(32, 38, 26, 23, f) + s('M32 15v8M24 17l1.500 6M40 17l-1.500 6', stripe, 3.4) + two((k) => e(X(k, 10.5), 34, 6, 6.6, '#d8f36b') + e(X(k, 10.5), 34, 2, 5.4, K)) + p('M28.500 42h7l-3.500 4z', '#ff7f9c') + s('M32 46q-4 5-8 1M32 46q4 5 8 1', K, 2.4) + s('M4 40l12 2M4 48l12-2M60 40l-12 2M60 48l-12-2', 'rgb(255 255 255 / .75)', 1.6);
const ray = (n, r, w, f) => Array.from({ length: n }, (_, i) => `<path transform="rotate(${(360 / n) * i} 32 34)" d="M${32 - w} 34q-3-${r * 0.7} ${w}-${r} ${w + 3} ${r * 0.3} ${w} ${r}z" fill="${f}"/>`).join('');

/** Looks of the player's own mallet. 0 = their profile picture (null), 1 = the plain knob (''). The place in this list is what travels online. */
export const LOOKS = [
	{ id: 'me', name: 'عکس خودم', svg: null },
	{ id: 'plain', name: 'ساده', svg: '' },
	{ id: 'cat', name: 'گربه کوچه', cup: 1, svg: cat('#f59a3c', '#ffc4a8', '#b85f14') },
	{ id: 'melon', name: 'هندوانه', cup: 2, svg: bg('#1f7a3d') + c(32, 32, 28, '#c9f2b4') + c(32, 32, 25.5, '#ff4d5e') + [[17, 22], [27, 13], [40, 14], [49, 24], [14, 36], [51, 38], [22, 53], [43, 53]].map(([x, y]) => e(x, y, 1.9, 3, '#3a1220', (Math.atan2(y - 32, x - 32) * 180) / Math.PI + 90)).join('') + E.happy(32, 9) + M.grin(39, 8) + blush(39, 17, '#ffb3bd') },
	{ id: 'shades', name: 'عینک دودی', cup: 3, svg: bg('#fbbf24') + c(32, 32, 30, '#ffd84d') + E.shades(28) + M.side(46) },
	{ id: 'lion', name: 'شیر', cup: 4, svg: bg('#8a3f12') + ray(14, 33, 7, '#c8641c') + two((k) => c(X(k, 17), 17, 6.5, '#f2b04a') + c(X(k, 17), 17, 3.4, '#a85a1c')) + c(32, 36, 21, '#f7bd58') + E.angry(31, 9) + e(32, 45, 11, 8, '#ffe6b8') + p('M27 39h10l-5 6z', '#5b2413') + s('M32 45v3q-4 5-8 1M32 48q4 5 8 1', K, 2.4) },
	{ id: 'robot', name: 'آهنی', cup: 5, svg: bg('#33415f') + s('M32 12V4', '#dbe4f0', 3) + c(32, 4.5, 3.6, '#ff5a5f') + p('M10 16q22-8 44 0v32q-22 9-44 0z', '#c7d3e6', 2.4) + p('M15 23q17-5 34 0v13q-17 4-34 0z', '#0b2545') + two((k) => c(X(k, 8.5), 29.5, 4.6, '#5cf2ff') + c(X(k, 8.5), 29.5, 2, '#fff')) + p('M20 43h24v5q-12 3-24 0z', '#0b2545') + s('M26 43v6M32 43v6.500M38 43v6', '#c7d3e6', 1.8) + two((k) => c(X(k, 25), 32, 4, '#ffb020')) },
	{ id: 'crown', name: 'تاج‌دار', cup: 6, svg: bg('#4a1d8f') + [[9, 12], [54, 15], [8, 47], [56, 46]].map(([x, y]) => spark(x, y, 5, '#ffe27a')).join('') + c(32, 40, 21, '#ffcb94') + p('M10 26L8 5l12 9L32 1l12 13 12-9-2 21q-22-7-44 0z', '#ffcf3a', 2.2) + c(32, 15, 3.6, '#ff4d7d') + two((k) => c(X(k, 15), 18, 2.6, '#38d9ff')) + E.happy(38, 8.5) + M.grin(45, 7) + blush(46, 14) },
	{ id: 'flame', name: 'آتش‌پاره', cup: 'clean', svg: bg('#3b0d1f') + p('M32 1q4 11 14 16 14 9 12 25-2 21-26 21T6 42Q5 30 14 22q1 7 6 8 6-12 12-29z', '#ff6a1f') + p('M32 19q3 9 10 14 9 7 6 17-4 11-16 11T16 50q-2-8 4-14 2 4 5 4 5-9 7-21z', '#ffc53a') + E.angry(43, 7.5) + M.grin(50, 6) },
];

/** Rivals of the league (league.js), by id. */
const F = {
	cream: () => bg('#f3b6c8') + c(32, 37, 25, '#d9954a') + p('M8 31q3-14 13-13 3-11 12-10 9-1 11 9 11 0 12 14-8 7-12 1-6 7-12 1-6 6-12 0-6 5-12-2z', '#fffaf0', 2) + c(33, 10, 5, '#e8334a') + E.sleepy(41) + M.smile(48, 5) + blush(47, 16),
	pesteh: () => bg('#c7e3a1') + p('M32 5q24 8 23 31T32 61Q10 59 9 36T32 5z', '#e8cf9b', 2) + p('M32 12q13 9 12 26T32 55Q21 54 20 38T32 12z', '#8fbf3f') + E.happy(33, 6.5) + M.grin(39, 6.5),
	slipper: () => bg('#2b6f77') + skin('#e3a06f') + p('M7 26Q10 5 32 5t25 21q-9-7-25-7T7 26z', '#2a1c17') + p('M38 1q11-1 13 6l3 12q0 6-6 6t-7-6z', '#ff5f9e', 2) + s('M42 12l10-3', '#fff', 3) + E.big(35) + M.side(47),
	ghand: () => bg('#6b4aa0') + p('M4 64Q2 6 32 6t28 58z', '#f2f0ff') + c(32, 37, 20, '#f3c29b') + p('M13 33q3-16 19-16t19 16q-10-9-19-9t-19 9z', '#b9bccb') + two((k) => `<circle cx="${X(k, 8.5)}" cy="36" r="6.500" fill="#fff" fill-opacity=".55" stroke="${K}" stroke-width="2"/>` + c(X(k, 8.5), 36, 2.6, K)) + s('M30 36h4', K, 2) + M.smile(46, 6) + blush(45, 14),
	sibil: () => bg('#7d2a2a') + skin('#dc9560') + p('M9 23Q14 4 32 4t23 19q-10-5-23-5T9 23z', '#201611', 2) + E.half(30) + p('M29 35h6l1 5h-8z', '#c67c48') + p('M32 41q-6-5-13-1-5 3-12-4 0 14 13 13 8-1 12-5 4 4 12 5 13 1 13-13-7 7-12 4-7-4-13 1z', '#201611'),
	tokhmeh: () => bg('#4b6b2f') + skin('#f0bf90') + p('M8 29Q9 6 33 7t23 22q-7-9-13-9 1 4-4 6-3-6-9-7-4 9-22 10z', '#5a3420') + E.dot(33) + M.flat(46, 5) + e(43, 46, 3.4, 6, '#23211f', 62) + s('M41 46l4-2', '#fff', 1.4) + e(12, 50, 3, 5.4, '#e9e2cf', 30) + e(53, 54, 3, 5.4, '#e9e2cf', -40),
	ferfereh: () => bg('#16324f') + ['#ff5a5f', '#ffc53a', '#36c98f', '#4aa3ff'].map((f, i) => `<path transform="rotate(${i * 90} 32 32)" d="M32 32Q34 6 58 8 58 26 32 32z" fill="${f}" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`).join('') + c(32, 33, 15, '#fff6df') + E.dizzy(31, 6.5) + M.o(40, 2.8),
	ghofl: () => bg('#31405e') + s('M18 30V20a14 13 0 0 1 28 0v10', '#dbe4f0', 7) + p('M8 27h48v32q-24 8-48 0z', '#f0b429', 2.4) + E.angry(41, 10) + c(32, 48, 3.6, K) + p('M30 49h4l2 9h-8z', K),
	tooti: () => bg('#ffd166') + p('M32 5q24 1 25 28T32 62Q8 60 7 33T32 5z', '#2fae5e') + p('M23 8q3-7 9-7-1 5 1 8 4-6 9-5-2 4-3 9z', '#ff5a5f') + E.big(27, 12) + p('M32 27q11 4 9 14-3 10-9 13-6-3-9-13-2-10 9-14z', '#ff9f43', 2.2) + s('M24 41q8 4 16 0', K, 2),
	torshi: () => bg('#8d4b1f') + skin('#e0a274', 37) + p('M6 27h52l-4-7H42Q42 5 32 5T22 20H10z', '#5d6b3a', 2) + E.half(33) + stache('#e9e6df', 45) + c(12, 46, 4, '#7fb23a') + s('M12 42q0-3 3-4', '#3f6b1f', 2),
	bipich: () => bg('#394867') + skin('#f2c094') + p('M7 26Q8 7 32 7t25 19z', '#ff7a2f', 2) + p('M3 27h42v-6H7z', '#c9561a') + E.dizzy(35) + M.grin(44, 7),
	charagh: () => bg('#19202f') + p('M13 3h38v58H13z', '#2b3446', 2.4) + c(32, 15, 9, '#ff3b3b') + c(32, 15, 14, '#ff3b3b', 0.25) + c(32, 34, 9, '#6b5520') + c(32, 52, 8, '#1f5a37') + two((k) => c(X(k, 4), 14, 1.9, K)) + s('M28 20q4-3 8 0', K, 2),
	peyk: () => bg('#4aa3ff') + skin('#e5a877', 38, 22) + p('M6 40Q3 5 32 5t26 35l-7 1Q52 22 32 22T13 41z', '#e8334a', 2.2) + p('M13 27q19-9 38 0v9q-19-6-38 0z', '#bfe9ff', 2) + s('M18 31l6-3', '#fff', 2.4) + E.dot(35, 8, 2.4) + M.grin(45, 7),
	kabutar: () => bg('#8fd3f4') + p('M32 6q21 0 22 26 1 27-22 29Q9 59 10 32 11 6 32 6z', '#9aa7bd') + p('M12 44q20 10 40 0-3 16-20 17-17-1-20-17z', '#5fb39a') + E.big(28, 11.5) + p('M26 33h12l-6 13z', '#f4a62a', 2),
	mohandes: () => bg('#ff8a1f') + skin('#edb585') + p('M6 27Q7 5 32 5t26 22z', '#ffd23a', 2.2) + p('M4 27h56v5H4z', '#e0a800') + s('M32 5v16', '#e0a800', 4) + E.angry(40, 9) + stache('#4a2d1a', 49, 15),
	sahra: () => bg('#e9c46a') + s('M4 14q14-9 26 0t28-2M2 56q14-8 28 0t30-3', '#fff3c9', 4) + c(32, 34, 21, '#d98f3a') + p('M9 31Q9 8 32 8t23 23q-23-7-46 0z', '#1f8a8a', 2) + p('M10 41q22 9 44 0l-3 16q-19 9-38 0z', '#1f8a8a', 2) + s('M14 23q18-7 36 0M15 50q17 7 34 0', '#6fd3c7', 2.4) + E.angry(35, 8.5),
	yooz: () => bg('#6a8f3a') + two((k) => c(X(k, 19), 13, 7, '#f1b64c') + c(X(k, 19), 13, 3.6, '#5b3a17')) + c(32, 36, 25, '#f1b64c') + [[15, 27], [22, 20], [32, 16], [42, 20], [49, 27], [12, 38], [52, 38]].map(([x, y]) => c(x, y, 2.5, '#5b3a17')).join('') + E.dot(33, 9.5, 3.8) + two((k) => s(`M${X(k, 7)} 37q${-k * 2} 6 ${k * 1} 11`, '#33200f', 2.8)) + e(32, 47, 9, 7, '#fff2d8') + p('M28 42h8l-4 5z', '#33200f') + s('M32 47v2q-3 3-6 1M32 49q3 3 6 1', K, 2),
	abshar: () => bg('#2e6b4f') + p('M10 0h44v64H10z', '#5cc7f2') + s('M18 0v22M28 0v14M38 0v18M47 0v24M17 52v12M46 54v10', '#d9f6ff', 4) + p('M2 56q8-9 15-3 7-8 15-1 8-7 15 1 8-6 15 3v8H2z', '#fff') + E.big(31, 9.5) + M.grin(42, 8),
	yakh: () => bg('#123b63') + p('M32 3l20 15 6 26-14 17H19L6 42l7-24z', '#bfeaff', 2.4) + p('M32 3l20 15-15 5zM13 18l19-15-4 19zM6 42l12-7 1 26z', '#eafaff') + E.half(35, 9) + M.flat(48, 6),
	panbeh: () => bg('#24508a') + two((k) => c(X(k, 21), 22, 12, '#fff') + c(X(k, 13), 11, 11, '#fff')) + c(32, 8, 9, '#fff') + c(32, 38, 21, '#e9a878') + E.dot(34, 8.5) + two((k) => s(`M${X(k, 14)} 28L${X(k, 5)} 29`, '#7a4a28', 3.4)) + stache('#7a4a28', 44, 16) + s('M27 52q5 3 10 0', K, 2.4),
	boomerang: () => bg('#1f8a8a') + p('M6 14q2-10 12-7l24 12q8 4 12 13l6 22q1 9-8 7-6-1-8-8-4-14-16-20L11 24q-6-4-5-10z', '#e8743b', 2.4) + s('M15 14l5 3M52 48l2 6', '#ffe1a8', 4) + two((k) => c(X(k, 5.5) + 5, 25 + k * 3, 4.6, '#fff') + c(X(k, 5.5) + 6, 26 + k * 3, 2.4, K)) + s('M29 34q6 1 9 7', K, 2.6),
	panda: () => bg('#7cc36a') + two((k) => c(X(k, 20), 13, 9, '#1d1626')) + c(32, 36, 25, '#fff') + two((k) => e(X(k, 10.5), 34, 7, 8.6, '#1d1626', k * 25)) + two((k) => s(`M${X(k, 10) - 3.5} 35q3.500 3 7 0`, '#fff', 2.4)) + e(32, 43, 3.6, 2.6, K) + s('M32 45v2q-3 3-6 1M32 47q3 3 6 1', K, 2.2) + `<text x="47" y="16" font-size="13" font-weight="900" font-family="Tahoma" fill="#fff">z</text>`,
	kaghaz: () => bg('#5aa9ff') + p('M4 34L60 6 44 58 31 44z', '#fff', 2.4) + p('M60 6L31 44l-3 14 8-9z', '#c9d9ee', 2) + p('M4 34L60 6 31 44z', '#f4f8ff', 2) + two((k) => c(33 + k * 5.5, 28 - k * 2.6, 3, K)) + s('M30 35q6 1 9-5', K, 2.4),
	ayeneh: () => bg('#5b3b8c') + c(32, 32, 28, '#d9a93a') + `<circle cx="32" cy="32" r="22.500" fill="#cfefff" stroke="${K}" stroke-width="2"/>` + s('M17 34l16-19M21 42l9-11', '#fff', 4) + E.dot(31, 8) + M.smile(40, 6.5),
	ghotb: () => bg('#0f2f57') + p('M32 2q30 0 29 34T32 63Q4 63 3 36T32 2z', '#f4f8ff') + c(32, 37, 19, '#e2a176') + p('M13 34q0-15 19-15t19 15q-19-7-38 0z', '#23508f', 2) + spark(32, 25, 5.5, '#ffd23a') + E.angry(38, 8) + M.teeth(45),
	gij: () => bg('#1a1240') + c(32, 33, 20, '#ff9a5a') + p('M14 25q18 7 36 0M12 38q20 8 40 0', 'none') + s('M15 24q17 7 34 0M13 40q19 8 38 0', '#e0703a', 3.4) + `<ellipse cx="32" cy="34" rx="31" ry="8" fill="none" stroke="#ffe0a3" stroke-width="4" transform="rotate(-16 32 34)"/>` + p('M13 28q19 9 38-5l1 6q-19 13-38 4z', '#ff9a5a') + E.dizzy(29, 7.5) + M.o(44, 3),
	donbaleh: () => bg('#0d1b3d') + p('M62 2Q34 8 16 26l22 22Q56 30 62 2z', '#4ad1ff') + p('M62 2Q40 14 26 30l10 10Q50 24 62 2z', '#d9f8ff') + c(25, 40, 19, '#ffd84d') + two((k) => c(25 + k * 7, 38, 3.2, K) + c(26 + k * 7, 36.800, 1.1, '#fff')) + p('M17 45h16q-1 8-8 8t-8-8z', '#7a1f33'),
	chaleh: () => bg('#090614') + `<ellipse cx="32" cy="33" rx="30" ry="19" fill="none" stroke="#ff8a3d" stroke-width="6"/><ellipse cx="32" cy="33" rx="26" ry="15" fill="none" stroke="#ffe08a" stroke-width="2.500"/>` + c(32, 33, 18, '#05030b') + two((k) => e(X(k, 7), 29, 3.4, 4.6, '#c9a2ff')) + e(32, 41, 6, 4, '#c9a2ff') + e(32, 41, 4, 2.4, '#05030b'),
	kosoof: () => bg('#141433') + c(32, 32, 27, '#ffcf5a') + ray(16, 31, 3, 'rgb(255 207 90 / .35)') + c(36, 33, 24, '#3a3f6b') + c(46, 22, 3.4, '#2c3057') + c(24, 50, 2.6, '#2c3057') + two((k) => e(X(k, 8.5) + 3, 31, 5, 4, '#ffcf5a') + e(X(k, 8.5) + 3, 31, 1.6, 3.8, K)) + s('M28 43q8 4 15-2', '#ffcf5a', 3),
	malakeh: () => bg('#2a0f5e') + p('M4 64Q-1 12 32 12t28 52z', '#1b0a3d') + c(32, 38, 19, '#f1c4a2') + p('M14 36q1-16 18-17 17 1 18 17-9-9-18-9t-18 9z', '#1b0a3d') + spark(14, 13, 9, '#ffe27a') + spark(32, 9, 11, '#fff') + spark(50, 13, 9, '#ffe27a') + two((k) => c(X(k, 8), 38, 3.4, K) + c(X(k, 8) + 1, 36.800, 1.2, '#fff') + s(`M${X(k, 11)} 36.500l${k * 4}-2.500`, K, 2)) + p('M26 47q3-2 6-.5 3-1.500 6 .5-3 4-6 4t-6-4z', '#e8335f') + two((k) => c(X(k, 19), 47, 2.6, '#38d9ff')),
};
export const rivalFace = (id) => (F[id] ? F[id]() : '');
/** A face in the page; `rim` = colour of the ring round it. */
export const faceSvg = (inner, size = 44, rim = '#dbe4f0') => `<svg class="ah-face" width="${size}" height="${size}" viewBox="-6 -6 76 76" aria-hidden="true"><circle cx="32" cy="32" r="37" fill="${rim}"/><circle cx="32" cy="32" r="33.500" fill="${K}"/><g style="clip-path:circle(32px at 32px 32px)">${inner}</g></svg>`;
