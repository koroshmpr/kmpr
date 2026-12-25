/** Drawings of «منو می‌شناسی؟»: two cups (one per person), ring marks on the napkin, pack pictures, the result card. */
import { FONT, fa } from '../lib/util.js';

export const INK = '#22313b';
export const TINT = ['#d65a31', '#1f6f78'];
const LIGHT = ['#ea8259', '#3f949b'];
const DARK = ['#a53f1d', '#13505a'];

const line = (d, w = 3) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r = 3.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
/** Faces around (56, 78): a few strokes, no cheeks, no lashes. */
const FACE = {
	calm: dot(42, 74) + dot(70, 74) + line('M50 86q6 4 12 0'),
	look: dot(46, 75) + dot(74, 75) + line('M36 65q6-3 11 0') + line('M53 87h9'),
	shut: line('M37 75q5 4 10 0') + line('M65 75q5 4 10 0') + line('M51 87q5 2 10 0'),
	joy: line('M37 76q5-7 10 0') + line('M65 76q5-7 10 0') + `<path d="M46 83h20c0 9-4 12-10 12s-10-3-10-12z" fill="#fff6e6" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
	huh: dot(42, 75, 4) + dot(70, 75, 4) + line('M35 63q7-5 13-1') + line('M64 66h12') + `<ellipse cx="57" cy="89" rx="4" ry="5" fill="${INK}"/>`,
};
/** One cup, box 120 × 130. x = 0 the mug, 1 the round cup; flip = handle on the left. The face stays unmirrored. */
export function cup(x, mood = 'calm', flip = false) {
	const body = x
		? `<ellipse cx="56" cy="119" rx="46" ry="6.500" fill="#fff6e6" stroke="${INK}" stroke-width="3"/><path d="M92 58c22-6 24 28-6 30" fill="none" stroke="${INK}" stroke-width="13"/><path d="M92 58c22-6 24 28-6 30" fill="none" stroke="${TINT[1]}" stroke-width="7"/><path d="M12 46H100C100 88 84 116 56 116S12 88 12 46Z" fill="${TINT[1]}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M85 48h13.500C98 82 86 106 68 113 82 98 86 76 85 48Z" fill="${DARK[1]}" opacity=".55"/><path d="M20 54c1 15 4 26 9 35" fill="none" stroke="${LIGHT[1]}" stroke-width="5" stroke-linecap="round"/>`
		: `<path d="M90 60h9q12 0 12 13v8q0 13-12 13h-9" fill="none" stroke="${INK}" stroke-width="13"/><path d="M90 60h9q12 0 12 13v8q0 13-12 13h-9" fill="none" stroke="${TINT[0]}" stroke-width="7"/><path d="M18 40H94V106Q94 122 78 122H34Q18 122 18 106Z" fill="${TINT[0]}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M80 42h12.500v64q0 14.500-14 14.500H66Q80 118 80 102Z" fill="${DARK[0]}" opacity=".5"/><path d="M27 52v40" fill="none" stroke="${LIGHT[0]}" stroke-width="5" stroke-linecap="round"/>`;
	const [cy, rx] = x ? [46, 44] : [40, 38];
	return `<g${flip ? ' transform="translate(112 0) scale(-1 1)"' : ''}>${body}<ellipse cx="56" cy="${cy}" rx="${rx}" ry="8" fill="#fff6e6" stroke="${INK}" stroke-width="3"/><ellipse cx="56" cy="${cy + 1.5}" rx="${rx - 6}" ry="4.500" fill="#6d3f22"/></g><g data-face="">${FACE[mood]}</g>`;
}
export const face = (mood) => FACE[mood];
const STEAM = '<g class="rf-steam" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M44 28q-7-7 0-14t0-13"/><path d="M66 28q7-7 0-14t0-13"/></g>';
export const cupSvg = (x, mood, flip, cls = '') => `<svg class="rf-cup ${cls}" data-cup="${x}" viewBox="0 0 120 130" aria-hidden="true">${STEAM}${cup(x, mood, flip)}</svg>`;

/** Mark of one round: two rings, crossing = guessed, apart = not. box 40 × 26 */
export const rings = (hit) => (hit ? `<circle cx="15" cy="13" r="9" stroke="${TINT[0]}"/><circle cx="25" cy="13" r="9" stroke="${TINT[1]}"/>` : `<circle cx="9.500" cy="13" r="6.500" stroke="${TINT[0]}"/><circle cx="30.500" cy="13" r="6.500" stroke="${TINT[1]}"/>`);
export const ringSvg = (state) => `<svg viewBox="0 0 40 26" fill="none" stroke-width="3" aria-hidden="true">${state === '1' || state === '0' ? rings(state === '1') : `<circle cx="20" cy="13" r="${state === 'now' ? 6 : 3}" stroke="${INK}" stroke-width="2.500" ${state === 'now' ? '' : 'opacity=".35"'}/>`}</svg>`;

const S = `stroke="${INK}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"`;
/** Pack pictures, box 64 × 64: alarm clock, suitcase, letter with a knot, duck with a paper hat, all mixed. */
export const PICS = [
	`<path d="M18 54l-5 6M46 54l5 6" ${S}/><circle cx="17" cy="15" r="8" fill="#e8b23d" ${S}/><circle cx="47" cy="15" r="8" fill="#e8b23d" ${S}/><circle cx="32" cy="36" r="22" fill="#fff6e6" ${S}/><path d="M32 23v13l9 6" fill="none" ${S}/><circle cx="32" cy="36" r="2.400" fill="${INK}"/>`,
	`<path d="M24 18v-7h16v7" fill="none" ${S}/><rect x="6" y="18" width="52" height="36" rx="3" fill="#d65a31" ${S}/><path d="M17 18v36M47 18v36" ${S}/><path d="M24 29l15-3 3 13-15 3z" fill="#fff6e6" ${S}/><path d="M15 54v5M49 54v5" ${S}/>`,
	`<rect x="5" y="14" width="54" height="38" rx="2" fill="#fff6e6" ${S}/><path d="M5 16l27 21 27-21" fill="none" ${S}/><path d="M32 45C22 38 24 29 30 31q2 1 2 3 0-2 2-3c6-2 8 7-2 14z" fill="#d65a31" ${S}/>`,
	`<path d="M12 40c0 13 9 18 22 18s22-8 22-21c-7 5-12 3-16-1 5-4 6-9 4-14-3-7-16-8-20 0-2 4-1 8 1 11-8 1-13 3-13 7z" fill="#e8b23d" ${S}/><path d="M25 25l-13 1 11 7z" fill="#d65a31" ${S}/><circle cx="34" cy="25" r="2.400" fill="${INK}"/><path d="M26 16L37 3l8 14q-10-4-19-1z" fill="#1f6f78" ${S}/><path d="M34 45q8 4 13-3" fill="none" ${S}/>`,
	`<path d="M9 22h10c14 0 14 22 28 22h8M9 44h10c5 0 8-3 11-7M36 27c3-3 6-5 11-5h8" fill="none" ${S}/><path d="M50 15l8 7-8 7M50 37l8 7-8 7" fill="none" ${S}/><circle cx="9" cy="22" r="4.500" fill="#d65a31" ${S}/><circle cx="9" cy="44" r="4.500" fill="#1f6f78" ${S}/>`,
];
export const picSvg = (i) => `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">${PICS[i]}</svg>`;

/** Headline of the end, by the number of right guesses of both. */
export const VERDICT = [
	[2, 'تازه سلام کردید', 'کلی حرف نزده مونده. یه چای دم کنید.'],
	[4, 'یه قهوه به هم بدهکارید', 'هنوز کلی چیز بامزه هست که از هم نمی‌دونید.'],
	[6, 'نصف رازها لو رفته', 'نصف دیگه‌ش بمونه برای سفر بعدی.'],
	[8, 'با یه نگاه می‌فهمید', 'خیلی وقت‌ها لازم نیست چیزی بگید.'],
	[9, 'فقط یه راز مونده', 'اون یکی رو هم زود پیدا می‌کنید.'],
	[10, 'دو تا فنجون از یه قوری', 'هیچ سؤالی نتونست گولتون بزنه.'],
];
export const verdict = (n) => VERDICT.find((v) => n <= v[0]);

const image = (svg) =>
	new Promise((ok) => {
		const i = new Image();
		i.onload = () => ok(i);
		i.onerror = () => ok(null);
		i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
	});
/** The card people send to each other, 1080 × 1350. Names and counts only, never an answer. */
export async function drawCard(cv, { names, score, h }) {
	const W = 1080, H = 1350, n = [...h].filter((c) => c === '1').length, [, title, sub] = verdict(n), mood = n > 6 ? 'joy' : n > 2 ? 'calm' : 'huh';
	cv.width = W;
	cv.height = H;
	const c = cv.getContext('2d');
	const wrap = (x, f) => `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="520" viewBox="0 0 120 130">${cup(x, mood, f)}</svg>`;
	const [a, b] = await Promise.all([image(wrap(0, false)), image(wrap(1, true))]);
	// tablecloth
	c.fillStyle = '#e9efe6';
	c.fillRect(0, 0, W, H);
	c.fillStyle = 'rgba(31,111,120,.16)';
	for (let i = 0; i < W; i += 120) c.fillRect(i, 0, 60, H);
	for (let i = 0; i < H; i += 120) c.fillRect(0, i, W, 60);
	// paper
	c.save();
	c.shadowColor = 'rgba(34,49,59,.3)';
	c.shadowBlur = 40;
	c.shadowOffsetY = 14;
	c.fillStyle = '#fffaf0';
	c.fillRect(70, 70, W - 140, H - 140);
	c.restore();
	const text = (t, y, size, color = INK, weight = 900, max = W - 220) => {
		c.fillStyle = color;
		c.textAlign = 'center';
		c.direction = 'rtl';
		let s = size;
		do c.font = `${weight} ${s}px ${FONT}`;
		while (c.measureText(t).width > max && (s -= 2) > 20);
		c.fillText(t, W / 2, y);
	};
	text('منو می‌شناسی؟', 170, 44, TINT[0], 800);
	// the cups lean together the more they know
	const lean = 0.02 + n * 0.011, gap = 210 - n * 9;
	[[a, 1], [b, -1]].forEach(([img, s]) => {
		if (!img) return;
		c.save();
		c.translate(W / 2 + s * gap, 400);
		c.rotate(-s * lean);
		c.drawImage(img, s > 0 ? -165 : -183, -200, 348, 377);
		c.restore();
	});
	c.textBaseline = 'alphabetic';
	const name = (t, x, color) => {
		c.fillStyle = color;
		let s = 46;
		do c.font = `900 ${s}px ${FONT}`;
		while (c.measureText(t).width > 380 && (s -= 2) > 20);
		c.textAlign = 'center';
		c.fillText(t, x, 665);
	};
	name(names[0], W / 2 + 215, TINT[0]);
	name(names[1], W / 2 - 215, TINT[1]);
	text('و', 662, 36, INK, 700);
	text(title, 795, 82);
	text(sub, 868, 42, '#5a6871', 700);
	// ten marks on the napkin, first one on the right
	c.lineWidth = 9;
	[...h].forEach((k, i) => {
		const x = W / 2 + 300 - (i % 5) * 150, y = 962 + Math.floor(i / 5) * 82, hit = k === '1';
		[[hit ? 16 : 32, 0], [hit ? -16 : -32, 1]].forEach(([dx, z]) => {
			c.strokeStyle = TINT[z];
			c.beginPath();
			c.arc(x + dx, y, hit ? 28 : 20, 0, 7);
			c.stroke();
		});
	});
	const per = Math.ceil(h.length / 2);
	[0, 1].forEach((x) => text(`${names[x]} درباره ${names[1 - x]}: ${fa(score[x])} حدس درست از ${fa(per)}`, 1140 + x * 60, 40, TINT[x], 800));
	text('kmpr.ir', 1266, 30, '#7b878e', 700);
	return cv;
}
