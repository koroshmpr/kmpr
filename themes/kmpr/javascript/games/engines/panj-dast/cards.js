/** «پوکر پنج‌دست»: cards that can be read when only a strip of them shows, their back, the table with its four iwans, the fire. */
import { cardName, SPRITE as PASUR, SUITS } from '../pasur-art.js';
import { rankOf, suitOf } from './rules.js';

export { cardName };
const RANK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const use = (id, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#ps-s${id}"/></svg>`;
export const SPRITE = PASUR.replace('class="ps-defs"', 'class="pd-defs"');

/** Index in a strip along the top (or along the left side), under it one large suit or the portrait of a court card. */
export function cardFace(c) {
	const s = suitOf(c);
	const r = rankOf(c);
	const court = r > 8 && r < 12;
	return `<span class="pd-f pd-x${s}"><span class="pd-ix"><b${r === 8 ? ' class="is-ten"' : ''}>${RANK[r]}</b>${use(s)}</span><span class="pd-mid${court ? ' is-court' : r === 12 ? ' is-ace' : ''}">${court ? `<svg viewBox="40 5 54 66" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><use href="#ps-h${r}" width="100" height="142"/></svg>` : use(s)}</span></span>`;
}
/** The same card on a canvas, for the fire (c < 0 = its back). */
export function paintCard(x, w, h, c) {
	x.fillStyle = '#fdf8ec';
	x.fillRect(0, 0, w, h);
	if (c < 0) {
		x.fillStyle = '#0f5a61';
		x.fillRect(w * 0.06, w * 0.06, w * 0.88, h - w * 0.12);
		x.strokeStyle = '#d9b46c';
		x.lineWidth = w * 0.018;
		x.strokeRect(w * 0.11, w * 0.11, w * 0.78, h - w * 0.22);
		const q = w * 0.195;
		for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
			const [a, b, r] = [w * 0.207 + i * q, h / 2 + (j - 2.5) * q * 1.08, q * 0.3];
			x.strokeRect(a - r, b - r, r * 2, r * 2);
			x.save();
			x.translate(a, b);
			x.rotate(Math.PI / 4);
			x.strokeRect(-r, -r, r * 2, r * 2);
			x.restore();
		}
		return;
	}
	const s = suitOf(c);
	x.fillStyle = INK[s];
	const p = new Path2D(SUITS[s].d);
	const at = (a, b, k) => {
		x.save();
		x.translate(a, b);
		x.scale(k, k);
		x.fill(p);
		x.restore();
	};
	x.font = `900 ${w * 0.32}px sans-serif`;
	x.textBaseline = 'top';
	x.fillText(RANK[rankOf(c)], w * 0.08, w * 0.07);
	at(w * 0.58, w * 0.09, w / 95);
	at(w * 0.24, h * 0.42, w / 46);
}
export const INK = ['#1b2536', '#c3243b', '#17704f', '#c9620f'];

/* ---------- the table ---------- */
const n = (v) => v.toFixed(1);
const star = (x, y, r, fill, line) => `<g transform="translate(${n(x)} ${n(y)})" fill="${fill}" stroke="${line}" stroke-width="1.2"><path d="${Array.from({ length: 16 }, (_, i) => `${i ? 'L' : 'M'}${n(Math.cos((i * Math.PI) / 8) * r * (i % 2 ? 0.72 : 1))} ${n(Math.sin((i * Math.PI) / 8) * r * (i % 2 ? 0.72 : 1))}`).join('')}Z"/></g>`;
/** A pointed arch over a lane: up = 1 at the top end, -1 at the bottom end. */
const arch = (x, y, w, up) => {
	const h = Math.min(w * 0.34, 34) * up;
	return `M${n(x)} ${n(y + h * 1.25)}C${n(x)} ${n(y + h * 0.5)} ${n(x + w * 0.3)} ${n(y + h * 0.42)} ${n(x + w / 2)} ${n(y)}C${n(x + w * 0.7)} ${n(y + h * 0.42)} ${n(x + w)} ${n(y + h * 0.5)} ${n(x + w)} ${n(y + h * 1.25)}`;
};
/** Lanes = four pairs of niches that look at each other; the star between them says at the end who has won them. */
export function tableArt(g) {
	let out = '';
	const { lane, band } = g;
	for (let k = 0; k < 4; k++) {
		const x = lane.x + k * lane.w + 2.5;
		const w = lane.w - 5;
		const top = lane.y;
		const bottom = lane.y + lane.h;
		out += `<rect x="${n(x)}" y="${n(top)}" width="${n(w)}" height="${n(lane.h)}" fill="url(#pd-l)" stroke="#d9b46c" stroke-opacity=".34"/>`;
		for (const [y, up] of [[top, 1], [bottom, -1]]) {
			const a = arch(x + 4, y + up * 4, w - 8, up);
			out += `<path d="M${n(x)} ${n(y)}V${a.slice(1, a.indexOf('C')).split(' ')[1]}h4${a.slice(a.indexOf('C'))}h4V${n(y)}z" fill="#d9b46c" fill-opacity=".1"/><path d="${a}" fill="none" stroke="#d9b46c" stroke-opacity=".5" stroke-width="1.2"/><path d="${arch(x + 9, y + up * 11, w - 18, up)}" fill="none" stroke="#7fc4bf" stroke-opacity=".22"/>`;
		}
		out += `<path d="M${n(x)} ${n(band.y)}h${n(w)}M${n(x)} ${n(band.y + band.h)}h${n(w)}" stroke="#d9b46c" stroke-opacity=".28"/>`;
	}
	return `<svg width="${n(g.W)}" height="${n(g.H)}" viewBox="0 0 ${n(g.W)} ${n(g.H)}" aria-hidden="true"><defs><linearGradient id="pd-l" x2="0" y2="1"><stop stop-color="#0b3a41"/><stop offset=".5" stop-color="#0a2a31"/><stop offset="1" stop-color="#0e4349"/></linearGradient></defs>${out}</svg>`;
}
export const MARK = `<svg viewBox="-13 -13 26 26" aria-hidden="true">${star(0, 0, 11.5, 'var(--mf, #0a2a31)', 'var(--ml, #d9b46c)')}<path class="pd-ok" d="M-4.600 .4-1.300 3.600 5-3.300" fill="none" stroke="#0a2a31" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** The brazier: a brass bowl with glowing coals. Lit = one card may still go in. */
export const FIRE = `<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="58" rx="19" ry="3.500" fill="#000" opacity=".35"/>
	<g class="pd-flame"><path d="M32 6c3 8 12 12 12 22a12 12 0 0 1-24 0c0-6 4-8 5-14 2 2 3 4 4 6 2-4 3-8 3-14z" fill="#ff7a2e"/><path d="M33 17c1 5 6 8 6 14a7 7 0 0 1-14 0c0-4 3-5 4-9 1 1 1.500 2 2 3 1-2 2-5 2-8z" fill="#ffc64a"/></g>
	<path class="pd-smoke" d="M32 28c-4-4 4-7 0-11s3-6 0-10" fill="none" stroke="#a9b9ba" stroke-width="2.200" stroke-linecap="round"/>
	<path d="M10 34h44c0 11-9 18-22 18S10 45 10 34z" fill="#b98a3e"/><path d="M10 34h44c0 3-.6 5.500-1.700 7.800H11.700C10.600 39.500 10 37 10 34z" fill="#e0bb72"/>
	<ellipse cx="32" cy="34" rx="22" ry="5.500" fill="#2a1712"/><g class="pd-coal"><ellipse cx="24" cy="34" rx="5" ry="2.600"/><ellipse cx="34" cy="35.500" rx="6" ry="2.600"/><ellipse cx="42" cy="33.300" rx="4.500" ry="2.200"/><ellipse cx="32" cy="32" rx="4.500" ry="2"/></g>
	<path d="M20 51l-4 7M44 51l4 7M32 52v6" stroke="#8f6728" stroke-width="3.200" stroke-linecap="round"/></svg>`;
