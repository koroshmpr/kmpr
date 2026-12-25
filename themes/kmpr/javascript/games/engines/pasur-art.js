/** «پاسور»: cards (own court figures with two heads: سرباز، بی‌بی، شاه), the carpet drawn to its real size, the tea. */
import { fa } from '../lib/util.js';
import { A, J, K, Q, rankOf, suitOf } from './pasur-rules.js';

const SUITS = [
	{ name: 'پیک', d: 'M12 2C8.5 6.6 3.5 9.5 3.5 14a4.3 4.3 0 0 0 7.3 3.1C10.6 19.3 9.8 20.9 8.3 22h7.4c-1.5-1.1-2.3-2.7-2.5-4.9A4.3 4.3 0 0 0 20.5 14C20.5 9.5 15.5 6.6 12 2Z' },
	{ name: 'دل', d: 'M12 21.5C7 17 2.5 13.3 2.5 8.6A5 5 0 0 1 12 6.3a5 5 0 0 1 9.5 2.3c0 4.7-4.5 8.4-9.5 12.9Z' },
	{ name: 'خاج', d: 'M12 2.5a4.5 4.5 0 0 0-3.9 6.75A4.5 4.5 0 1 0 10.9 16.2C10.7 18.9 9.9 20.8 8.3 22h7.4c-1.6-1.2-2.4-3.1-2.6-5.8A4.5 4.5 0 1 0 15.9 9.25 4.5 4.5 0 0 0 12 2.5Z' },
	{ name: 'خشت', d: 'M12 1.8C14 5.6 16.8 9 20 12c-3.2 3-6 6.4-8 10.2C10 18.4 7.2 15 4 12c3.2-3 6-6.4 8-10.2Z' },
];
const RANK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_FA = { [J]: 'سرباز', [Q]: 'بی‌بی', [K]: 'شاه', [A]: 'آس' };
export const cardName = (c) => `${RANK_FA[rankOf(c)] || fa(rankOf(c) + 2)} ${SUITS[suitOf(c)].name}`;

const SKIN = '#efc79c';
const SHADE = '#d9a673';
const HAIR = '#231715';
const GOLD = '#d29a30';
const LIGHT = '#f4d283';
const CREAMY = '#fff6e0';
/*
 * Court cards like a real pack: a framed portrait with two heads, calm faces, the index in both corners.
 * One half is drawn in 100 × 71 (the card is 100 × 142) and turned round for the other. `--cloth` and `--cloth2` = the
 * colours of the suit. The frame leaves the two index corners free.
 */
const FRAME = 'M39 6H94V79H61V136H6V63H39Z';
/** Eyes that look at you, a straight nose, a closed mouth: nobody smiles. */
const face = (lips, brow = 1.5) => `<path d="M53 27c0-8 22-8 22 0v8c0 7-5 13-11 13s-11-6-11-13z" fill="${SKIN}"/><path d="M71 24c4 2 4 6 4 11 0 6-4 11-8.5 12.6C71 43 72 34 71 24z" fill="${SHADE}" opacity=".55"/>
	<path d="M54.5 29.2c2.5-2 5.5-2 8 .1M65.5 29.3c2.5-2.1 5.5-2.1 8-.1" fill="none" stroke="${HAIR}" stroke-width="${brow}" stroke-linecap="round"/>
	<path d="M55.5 33.2c1.7-2 4.6-2 6.2.1-1.7 1.3-4.6 1.3-6.2-.1zM66.3 33.3c1.6-2.1 4.5-2.1 6.2-.1-1.6 1.4-4.5 1.4-6.2.1z" fill="#fff"/><circle cx="58.7" cy="33" r="1.25" fill="${HAIR}"/><circle cx="69.3" cy="33" r="1.25" fill="${HAIR}"/><path d="M55 33.2c1.8-2.4 5.2-2.5 7 0M66 33.2c1.8-2.5 5.2-2.4 7 0" fill="none" stroke="${HAIR}" stroke-width="1.05" stroke-linecap="round"/>
	<path d="M64.3 31.5v6.3l-1.7.6" fill="none" stroke="#b77f4f" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>${lips}`;
const hand = (x, y) => `<path d="M${x - 5} ${y - 4}h9a2.5 2.5 0 0 1 2.5 2.5v5A3.5 3.5 0 0 1 ${x + 3} ${y + 7}h-8z" fill="${SKIN}"/><path d="M${x - 4} ${y}h8M${x - 4} ${y + 3.3}h8" stroke="#b77f4f" stroke-width=".8"/>`;
/* robe: shoulders, a lined opening, a gold hem; `in` = what is seen under it */
const robe = (inner) => `<path d="M0 71C4 56 24 51 48 47h32c10 2 18 9 20 24z" fill="var(--cloth)"/><path d="M50 46h28L68 71H58z" fill="${inner}"/><path d="M50 46l8 25M78 46 68 71" stroke="${GOLD}" stroke-width="3"/><path d="M6 66C14 58 28 55 44 52M84 52c5 2 9 6 11 11" fill="none" stroke="${GOLD}" stroke-width="1.6" stroke-dasharray="3 2.4"/>`;
const neck = `<path d="M58 42h12v8l-6 5-6-5z" fill="${SHADE}"/>`;
const SOLDIER = `<path d="M87 71V20" stroke="#7a4a21" stroke-width="2.6"/><path d="M87 7l4.5 9.5L87 23l-4.5-6.5z" fill="#cfd6e2" stroke="#5b6478" stroke-width=".9"/><path d="M83 24.5h8" stroke="var(--cloth)" stroke-width="3"/>
	<path d="M50 26c-2 9-2 15 1 19h26c3-4 3-10 1-19z" fill="${HAIR}"/>${robe('var(--cloth2)')}<path d="M55 57h18M56.5 62h15M58 67h12" stroke="${LIGHT}" stroke-width="1.7"/>${neck}
	${face(`<path d="M64 40.2c-2.4-1-5.2-.6-7 1.1 2.4.7 4.9.6 7-.2 2.1.8 4.6.9 7 .2-1.8-1.7-4.6-2.1-7-1.1z" fill="${HAIR}"/><path d="M61.7 43.3h4.6" stroke="#a5483f" stroke-width="1.3" stroke-linecap="round"/>`, 1.8)}
	<path d="M51 26c-1-13 5-17 14-17 8 0 13 5 12 17-7-3-19-3-26 0z" fill="var(--cloth2)"/><path d="M50.5 26.5c7-3.5 20-3.5 27 0v-5c-7-3.5-20-3.5-27 0z" fill="${GOLD}"/><path d="M55 22.6h.1M59.5 21.7h.1M64 21.4h.1M68.5 21.7h.1M73 22.6h.1" stroke="var(--cloth)" stroke-width="2.2" stroke-linecap="round"/><path d="M57 18C49 16 45 11 46 6c5 0 11 4 13 11z" fill="${CREAMY}" stroke="${GOLD}" stroke-width=".9"/>${hand(87, 57)}`;
const LADY = `<path d="M46 60c-3-18-1-42 18-42s21 24 18 42z" fill="${HAIR}"/>${robe(CREAMY)}${neck}<path d="M56 51c4 5 12 5 16 0" fill="none" stroke="${GOLD}" stroke-width="2" stroke-dasharray=".1 2.7" stroke-linecap="round"/><path d="M64 57.5l2.6 4-2.6 4-2.6-4z" fill="var(--cloth)"/>
	${face(`<path d="M60.8 42.2c1.2-1 2.3-1.2 3.2-.6.9-.6 2-.4 3.2.6-1 1.3-2 1.7-3.2 1.7s-2.2-.4-3.2-1.7z" fill="#b5273a"/><path d="M60.8 42.2h6.4" stroke="#7d1526" stroke-width=".7"/>`, 1.3)}<path d="M61 28.5c2-.9 4-.9 6 0" stroke="${HAIR}" stroke-width="1" fill="none"/>
	<path d="M52.5 33C52 22 58 21 64 23.5 70 21 76 22 75.5 33c3-11-1-16-11.5-16S49.5 22 52.5 33z" fill="${HAIR}"/><path d="M52 34l-1 7M76 34l1 7" stroke="${GOLD}" stroke-width="1.8" stroke-dasharray=".1 2.5" stroke-linecap="round"/>
	<path d="M49 21 47 8l7 5 4-7 6 6 6-6 4 7 7-5-2 13c-8-4-22-4-30 0z" fill="${GOLD}"/><path d="M49 21c8-4 22-4 30 0v3c-8-4-22-4-30 0z" fill="${LIGHT}"/><circle cx="64" cy="14.5" r="2.1" fill="var(--cloth2)"/><circle cx="55.5" cy="16" r="1.4" fill="var(--cloth)"/><circle cx="72.5" cy="16" r="1.4" fill="var(--cloth)"/>
	<path d="M87 62c1-6-1-9 0-15" stroke="#3b6f47" stroke-width="2" fill="none"/><path d="M87 54c3-1 5-3 5.5-5.5-3 0-5 2-5.5 5.5z" fill="#3b6f47"/><circle cx="87" cy="42" r="6" fill="var(--cloth2)"/><path d="M83.5 41c0-4.5 7-4.5 7 0 0 3-4.5 3.5-4.5.8" fill="none" stroke="${CREAMY}" stroke-width="1.2" stroke-linecap="round"/>${hand(87, 60)}`;
const KING = `<path d="M87 71V26" stroke="${GOLD}" stroke-width="3"/><circle cx="87" cy="20" r="5.5" fill="${GOLD}"/><circle cx="87" cy="20" r="2.5" fill="var(--cloth)"/><path d="M87 14.5V9M84.5 11.5h5" stroke="${GOLD}" stroke-width="2"/>
	<path d="M50 25c-2 8-2 14 0 20h28c2-6 2-12 0-20z" fill="${HAIR}"/>${robe('var(--cloth2)')}<path d="M43 49c8 7 34 7 42 0l3 6c-10 9-38 9-48 0z" fill="${CREAMY}"/><path d="M46 54.5h.1M53 57.3h.1M60.5 58.6h.1M68 58.6h.1M75.5 57.3h.1M82 54.5h.1" stroke="${HAIR}" stroke-width="2.1" stroke-linecap="round"/>
	${face('', 2)}<path d="M52.7 33c.8 5 3 6.5 6 6 2-.4 3.7-1 5.3-1s3.3.6 5.3 1c3 .5 5.2-1 6-6 1.2 10-1 23-11.3 28C53.7 56 51.5 43 52.7 33z" fill="${HAIR}"/><path d="M61.3 42.7h5.4" stroke="#a5483f" stroke-width="1.6" stroke-linecap="round"/><path d="M58 47c1 4 3 7 6 9.5M70 47c-1 4-3 7-6 9.5M64 47v8" stroke="#5a4037" stroke-width=".8" fill="none"/>
	<path d="M50 24 47.5 10l7 4L58 5.5l6 5.5 6-5.5 3.5 8.5 7-4L78 24z" fill="${GOLD}"/><path d="M49.5 25.5c8-3.5 21-3.5 29 0V21c-8-3.5-21-3.5-29 0z" fill="var(--cloth)"/><path d="M53 22.8h.1M57.5 21.9h.1M70.5 21.9h.1M75 22.8h.1" stroke="${LIGHT}" stroke-width="1.9" stroke-linecap="round"/><path d="M64 15.5l3 4.5-3 4.5-3-4.5z" fill="${CREAMY}" stroke="${GOLD}" stroke-width=".8"/>${hand(87, 58)}`;
const half = `transform="rotate(180 50 71)"`;
const court = (r, d) => `<clipPath id="ps-cu${r}"><path d="M39 6H94V71H6V63H39Z"/></clipPath><symbol id="ps-h${r}" viewBox="0 0 100 142" overflow="visible"><g clip-path="url(#ps-cu${r})">${d}<path d="M0 71h100" stroke="${GOLD}" stroke-width="3.6"/></g></symbol><symbol id="ps-c${r}" viewBox="0 0 100 142"><path d="${FRAME}" fill="var(--ground)"/><use href="#ps-h${r}" width="100" height="142"/><g ${half}><use href="#ps-h${r}" width="100" height="142"/></g><path d="${FRAME}" fill="none" stroke="var(--ink)" stroke-width="1.3"/></symbol>`;
export const SPRITE = `<svg class="ps-defs" width="0" height="0" aria-hidden="true">${SUITS.map((s, i) => `<symbol id="ps-s${i}" viewBox="0 0 24 24"><path d="${s.d}"/></symbol>`).join('')}${[[J, SOLDIER], [Q, LADY], [K, KING]].map(([r, d]) => court(r, d)).join('')}<symbol id="ps-star" viewBox="0 0 48 48"><rect x="10" y="10" width="28" height="28"/><rect x="10" y="10" width="28" height="28" transform="rotate(45 24 24)"/></symbol></svg>`;
const use = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#ps-${id}"/></svg>`;
export const suitIcon = (s) => `<svg class="ps-ic ps-x${s}" aria-hidden="true"><use href="#ps-s${s}"/></svg>`;
export function cardFace(c) {
	const s = suitOf(c);
	const r = rankOf(c);
	const mid = r === A ? use('star', 'ps-f__star') + use('s' + s, 'ps-f__pip') : RANK_FA[r] ? use('c' + r, 'ps-f__court') : use('s' + s, 'ps-f__pip is-big');
	const pic = r >= J && r < A;
	const ix = (end = '') => `<span class="ps-f__ix${end}"><b${r === 8 ? ' class="is-ten"' : ''}>${RANK[r]}</b>${use('s' + s)}</span>`;
	return `${ix()}<span class="ps-f__mid${pic ? ' is-court' : ''}">${mid}</span>${pic ? ix(' is-end') : ''}`;
}

/** Tea seen from above: saucer, glass, a spoon and two lumps of sugar. */
export const TEA = `<svg class="ps-tea" viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="53" cy="56" rx="43" ry="42" fill="#000" opacity=".28"/><circle cx="50" cy="50" r="42" fill="#f7f1e4"/><circle cx="50" cy="50" r="38" fill="none" stroke="#2f7f8c" stroke-width="3" stroke-dasharray="7 4"/><circle cx="50" cy="50" r="33" fill="none" stroke="#c9a24b" stroke-width="1.5"/><circle cx="50" cy="50" r="24" fill="#e9dfca"/><circle cx="50" cy="49" r="21" fill="#fff" opacity=".7"/><circle cx="50" cy="49" r="18.5" fill="#a8380f"/><circle cx="50" cy="49" r="18.5" fill="none" stroke="#7a2208" stroke-width="2.5"/><path d="M38 44a13 13 0 0 1 12-8" stroke="#ffb66e" stroke-width="3" fill="none" stroke-linecap="round"/><g class="ps-steam" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M44 46c-4-5 4-8 0-14"/><path d="M55 47c-4-5 4-8 0-14"/></g><g transform="rotate(38 74 74)"><rect x="70" y="50" width="4" height="34" rx="2" fill="#c8ccd2"/><ellipse cx="72" cy="86" rx="5" ry="7" fill="#dfe3e8"/></g><rect x="15" y="60" width="11" height="11" rx="1.5" fill="#fff" stroke="#d9cfba" transform="rotate(-18 20 65)"/><rect x="24" y="70" width="10" height="10" rx="1.5" fill="#fff" stroke="#d9cfba" transform="rotate(14 29 75)"/></svg>`;

/* ---------- the carpet, w × h px ---------- */
const NAVY = '#1c2748';
const CREAM = '#efdcb4';
const RED = '#94202f';
const TEAL = '#2f7f8c';
const rose = (x, y, r, i, a = RED) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g class="ps-ros" style="--k:${i}">${[0, 45, 90, 135].map((d) => `<ellipse rx="${r.toFixed(1)}" ry="${(r * 0.4).toFixed(1)}" transform="rotate(${d})" fill="${CREAM}"/>`).join('')}<circle r="${(r * 0.6).toFixed(1)}" fill="${a}"/><circle r="${(r * 0.27).toFixed(1)}" fill="${GOLD}"/></g></g>`;
const leaf = (x, y, r, d) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${d}) scale(${(r / 10).toFixed(2)})"><path d="M-9 0C-5-7 5-7 9 0 5 7-5 7-9 0Z" fill="${TEAL}"/><path d="M-9 0h18" stroke="${CREAM}" stroke-width="1.3"/></g>`;
export function rugSvg(w, h) {
	const f = 7; // fringe
	const tall = h > w;
	const [X, Y, W, H] = tall ? [0, f, w, h - 2 * f] : [f, 0, w - 2 * f, h];
	const b = Math.max(17, Math.min(34, Math.min(W, H) * 0.068)); // navy border
	const e = Math.max(5, b * 0.24); // outer red edge
	const m = e + b / 2;
	const r = b * 0.34;
	let out = '';
	let i = 0;
	const run = (x0, y0, x1, y1) => {
		const len = Math.hypot(x1 - x0, y1 - y0);
		let n = Math.max(2, Math.round(len / (b * 1.15)));
		if (n % 2) n++;
		const d = x0 === x1 ? 90 : 0;
		for (let k = 1; k < n; k++) {
			const x = x0 + ((x1 - x0) * k) / n;
			const y = y0 + ((y1 - y0) * k) / n;
			out += k % 2 ? leaf(x, y, r * 0.95, d) : rose(x, y, r, i++, k % 4 ? TEAL : RED);
		}
	};
	const [l, t, R, B] = [X + m, Y + m, X + W - m, Y + H - m];
	run(l, t, R, t);
	run(R, t, R, B);
	run(R, B, l, B);
	run(l, B, l, t);
	const corners = [[l, t], [R, t], [R, B], [l, B]].map(([x, y], k) => rose(x, y, r * 1.2, k * 3)).join('');
	const g = e + b;
	const box = (o, fill, extra = '') => `<rect x="${(X + o).toFixed(1)}" y="${(Y + o).toFixed(1)}" width="${(W - 2 * o).toFixed(1)}" height="${(H - 2 * o).toFixed(1)}" fill="${fill}" ${extra}/>`;
	const F = { x: X + g + 6, y: Y + g + 6, w: W - 2 * g - 12, h: H - 2 * g - 12 };
	const cx = X + W / 2;
	const cy = Y + H / 2;
	const q = Math.min(F.w, F.h) * 0.2;
	const lach = [[F.x, F.y, 0], [F.x + F.w, F.y, 90], [F.x + F.w, F.y + F.h, 180], [F.x, F.y + F.h, 270]].map(([x, y, d]) => `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${d})" d="M0 0H${q}C${q * 0.86} ${q * 0.2} ${q * 0.66} ${q * 0.16} ${q * 0.6} ${q * 0.38}C${q * 0.56} ${q * 0.56} ${q * 0.4} ${q * 0.58} ${q * 0.36} ${q * 0.62}C${q * 0.18} ${q * 0.66} ${q * 0.2} ${q * 0.86} 0 ${q}Z" fill="${NAVY}" opacity=".55" stroke="${GOLD}" stroke-opacity=".5" stroke-width="1.5"/>`).join('');
	const tw = Math.min(F.w * 0.36, F.h * 0.36);
	const petal = Array.from({ length: 16 }, (_, k) => { const a = (k * Math.PI) / 8; const z = k % 2 ? 0.86 : 1; return `${(Math.cos(a) * tw * z * (tall ? 0.82 : 1)).toFixed(1)} ${(Math.sin(a) * tw * z * (tall ? 1 : 0.82)).toFixed(1)}`; });
	const toranj = `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})" opacity=".5"><path d="M${petal.join('L')}Z" fill="#7a1726" stroke="${GOLD}" stroke-opacity=".55" stroke-width="1.5" stroke-linejoin="round"/><path d="M${petal.join('L')}Z" transform="scale(.66)" fill="${NAVY}" fill-opacity=".5" stroke="${CREAM}" stroke-opacity=".35" stroke-width="1.5"/></g>`;
	const n = Math.floor((tall ? W : H) / 5);
	const fr = Array.from({ length: n }, (_, k) => { const p = 2.5 + k * 5; return tall ? `M${p} ${f + 1}V0M${p} ${h - f - 1}V${h}` : `M${f + 1} ${p}H0M${w - f - 1} ${p}H${w}`; }).join('');
	return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><pattern id="ps-boteh" width="46" height="52" patternUnits="userSpaceOnUse"><g fill="none" stroke="#c9505a" stroke-opacity=".38" stroke-width="1.4"><path id="ps-bt" d="M12 20C5 18 5 8 12 7c5-.6 8-3 7-5 5 5 3 17-7 18Z"/><circle cx="11.5" cy="13.5" r="2.2"/><path d="M35 46c-7-2-7-12 0-13 5-.6 8-3 7-5 5 5 3 17-7 18Z"/><circle cx="34.5" cy="39.5" r="2.2"/></g><g fill="#e0a24a" fill-opacity=".28"><circle cx="34" cy="13" r="1.5"/><circle cx="11" cy="39" r="1.5"/></g></pattern></defs>
		<path d="${fr}" stroke="${CREAM}" stroke-width="1.7" stroke-linecap="round" opacity=".85"/>
		${box(0, '#6d1522')}${box(e - 1.5, CREAM)}${box(e, NAVY)}${out}${corners}${box(g, CREAM)}${box(g + 1.5, '#b9812f')}${box(g + 3, 'none', `stroke="#6d1522" stroke-width="2" stroke-dasharray="4 4"`)}${box(g + 5, RED)}
		<rect x="${F.x}" y="${F.y}" width="${Math.max(0, F.w)}" height="${Math.max(0, F.h)}" fill="url(#ps-boteh)"/>${lach}${toranj}</svg>`;
}
