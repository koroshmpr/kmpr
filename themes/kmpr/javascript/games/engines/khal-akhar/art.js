/**
 * «خال آخر»: pictures. The dealer is «ارزن», a lovebird that pulls cards out of a wooden box, like the birds of the
 * fortune tellers in the streets of Iran. Groups with a class (.cb-…) are moved by tailwind/custom/games/khal-akhar.css.
 */
import { SPRITE as PASUR, cardFace } from '../pasur-art.js';
import { fa } from '../../lib/util.js';
import { rankOf, suitOf } from './rules.js';

export const SUIT_FA = ['پیک', 'دل', 'گشنیز', 'خشت'];
export const rankFa = (c) => ['سرباز', 'بی‌بی', 'شاه', 'آس'][rankOf(c) - 9] || fa(rankOf(c) + 2);
export const cardFa = (c) => `${rankFa(c)} ${SUIT_FA[suitOf(c)]}`;
export const SPRITE = PASUR.replace('class="ps-defs"', 'class="ch-defs"');
export const suit = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ps-s${s}"/></svg>`;
export const face = (c) => `<span class="ch-f ps-x${suitOf(c)}">${cardFace(c)}</span>`;

const INK = '#16120f';
/** Back of the cards: a boteh in a frame. */
const boteh = 'M0-15C9-13 14-4 11 5 8 13-3 15-9 9-14 3-11-6-4-6 1-6 3 0 0 3-3 5-6 2-5-1';
export const BACK = `<svg class="ch-b" viewBox="0 0 100 142" aria-hidden="true"><rect width="100" height="142" fill="#fff8e8"/><rect x="6" y="6" width="88" height="130" fill="#1f7f7a"/><rect x="11" y="11" width="78" height="120" fill="none" stroke="#ffd98a" stroke-width="1.6"/><g fill="none" stroke="#ffd98a" stroke-width="2.6" stroke-linecap="round"><path d="${boteh}" transform="translate(50 45) scale(1.35)"/><path d="${boteh}" transform="translate(50 97) rotate(180) scale(1.35)"/></g><g fill="#f08a4b">${[[22, 22], [78, 22], [22, 120], [78, 120], [50, 71], [22, 71], [78, 71]].map(([x, y]) => `<path d="M${x} ${y - 5}l5 5-5 5-5-5z"/>`).join('')}</g></svg>`;

const o = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const BIRD = `<g class="cb-bird">
	<path class="cb-tail" d="M146 74l33 25-4 8-12 1-30-20z" fill="#1f7f7a" ${o}/>
	<g class="cb-body"><path d="M101 55c-6 24 3 48 25 50 20 2 31-13 27-31-4-16-17-27-32-29z" fill="#86c543" ${o}/>
	<path d="M103 70c-1 17 7 31 21 34-5-9-8-20-6-33z" fill="#b9df6d"/>
	<path d="M120 105v8m-5 1h9M134 105v8m-5 1h9" fill="none" ${o}/></g>
	<g class="cb-wing"><path d="M124 62c16-4 34 9 36 31-16 1-33-6-38-18-2-5-1-10 2-13z" fill="#4c9a3f" ${o}/><path d="M131 74c4 5 10 9 17 11M137 69c4 5 9 8 16 11" fill="none" stroke="#2f6b2c" stroke-width="2.4" stroke-linecap="round"/></g>
	<g class="cb-head"><path class="cb-tuft" d="M112 18c-4-7-1-13 5-14-1 4 1 6 4 7 1-4 4-6 8-5-1 4-1 8-4 12z" fill="#f29b38" ${o}/>
		<path d="M92 41c-1-16 10-25 24-25s25 10 24 25c-1 14-11 21-23 21-13 0-24-7-25-21z" fill="#ffd440" ${o}/>
		<path d="M98 57c9 6 27 7 38-1l3 7c-12 9-32 9-43 1z" fill="#d6394a" ${o}/><path d="M131 62l12 4-4 10-10-9z" fill="#d6394a" ${o}/>
		<g class="cb-beak"><path d="M94 35c-9 0-14 7-11 16 6 0 12-3 14-8z" fill="#f08a4b" ${o}/><path d="M84 47c2 5 7 6 11 3l1-5z" class="cb-jaw" fill="#c95f2a" ${o}/></g>
		<ellipse cx="119" cy="49" rx="6" ry="4" fill="#f29b38" opacity=".8"/>
		<circle cx="107" cy="35" r="6.6" fill="#fff" ${o} stroke-width="2.4"/><circle class="cb-eye" cx="105.500" cy="35.500" r="3.200" fill="${INK}"/><path class="cb-lid" d="M100 35a7 7 0 0 1 14 0z" fill="#f2b92b" ${o} stroke-width="2.400"/>
	</g></g>`;
/** Khatam: a row of little stars in the wood. */
const khatam = Array.from({ length: 9 }, (_, i) => `<path d="M${37 + i * 16} 135l5 5-5 5-5-5z" fill="${i % 2 ? '#1f7f7a' : '#f6e3b8'}"/>`).join('');
/** The box with its cards and the bird on its edge; `.cb-out` is the card that is pulled, `[data-slot]` lies on it (see CSS). */
export const STAND = `<svg class="ch-stand__svg" viewBox="0 0 200 180" aria-hidden="true">
	<ellipse cx="101" cy="173" rx="86" ry="6" fill="#000" opacity=".3"/>
	<path d="M22 100h160v16H22z" fill="#4a2411" ${o}/>
	<g class="cb-pack">${[4, 3, 2, 1, 0].map((i) => `<g data-e="${i}"><rect x="${34 + i * 5}" y="${84 + i * 2.5}" width="46" height="60" fill="#fff8e8" ${o} stroke-width="2"/><path d="M${38 + i * 5} ${88 + i * 2.5}h38v20h-38z" fill="#1f7f7a"/></g>`).join('')}</g>
	<g class="cb-out"><rect x="30" y="80" width="46" height="65" fill="#fff8e8" ${o} stroke-width="2"/><rect x="33.500" y="83.500" width="39" height="58" fill="#1f7f7a"/><path d="${boteh}" transform="translate(53 104) scale(.9)" fill="none" stroke="#ffd98a" stroke-width="2.600" stroke-linecap="round"/></g>
	<path d="M16 112h172l-6 60H22z" fill="#b8702e" ${o}/><path d="M16 112h172l-1 10H17z" fill="#dc9a48"/><path d="M25 131h154v18H25z" fill="#7b3f19"/>${khatam}<path d="M30 159h144" stroke="#8d4f1f" stroke-width="2"/>
	${BIRD}</svg>`;

/* ---------- small signs ---------- */
const sv = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
const mini = (s, x, y, k, fill) => `<use href="#ps-s${s}" x="${x}" y="${y}" width="${k}" height="${k}" fill="${fill}" stroke="none"/>`;
const bar = (x) => `<rect x="${x}" y="4" width="5" height="16" rx=".6" fill="currentColor" stroke="none"/>`;
export const ICON = {
	red: `<svg viewBox="0 0 40 24" aria-hidden="true">${mini(1, 0, 2, 19, 'currentColor')}${mini(3, 21, 2, 19, 'currentColor')}</svg>`,
	black: `<svg viewBox="0 0 40 24" aria-hidden="true">${mini(0, 0, 2, 19, 'currentColor')}${mini(2, 21, 2, 19, 'currentColor')}</svg>`,
	low: sv('<path d="M12 4v15M5.500 12.500 12 19l6.500-6.500"/>'),
	high: sv('<path d="M12 20V5M5.500 11.500 12 5l6.500 6.500"/>'),
	inside: `<svg viewBox="0 0 40 24" aria-hidden="true">${bar(4)}${bar(31)}<rect class="ch-dot" x="16" y="7" width="8" height="10" rx=".6"/></svg>`,
	outside: `<svg viewBox="0 0 40 24" aria-hidden="true">${bar(13)}${bar(22)}<rect class="ch-dot" x="1" y="7" width="8" height="10" rx=".6"/><rect class="ch-dot" x="31" y="7" width="8" height="10" rx=".6"/></svg>`,
	ok: sv('<path d="m5 12.500 4.500 4.500L19 7.500"/>', ' stroke-width="4"'),
	no: sv('<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>', ' stroke-width="4"'),
	eq: sv('<path d="M6 9.500h12M6 14.500h12"/>', ' stroke-width="4"'),
};
/** What an empty place asks for. */
export const ASK = [
	`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h9v14H3z" fill="#e0485a"/><path d="M12 5h9v14h-9z" fill="#17131f"/></svg>`,
	sv('<path d="M8 19V6M4.500 9.500 8 6l3.500 3.500M16 5v13M12.500 14.500 16 18l3.500-3.500"/>'),
	`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h4v14H3zM17 5h4v14h-4z" fill="currentColor"/><path d="M10 9h4v6h-4z" fill="#ffc64a"/></svg>`,
	`<svg viewBox="0 0 24 24" aria-hidden="true">${mini(1, 1, 1, 10, '#e0485a')}${mini(0, 13, 1, 10, 'currentColor')}${mini(2, 1, 13, 10, 'currentColor')}${mini(3, 13, 13, 10, '#e0485a')}</svg>`,
];

/** A stall in the evening: brick wall with a band of tiles (in px, whatever the size), a string of lamps under the awning. */
export const WALL = `<div class="ch-sky"><svg class="ch-wall" aria-hidden="true"><defs><pattern id="ch-br" width="56" height="30" patternUnits="userSpaceOnUse"><path d="M0 15h56M14 0v15M42 15v15" stroke="#fff" stroke-opacity=".05" stroke-width="2"/></pattern><pattern id="ch-ti" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M17 2l15 15-15 15L2 17z" fill="#1f7f7a" fill-opacity=".5"/><path d="M17 11l6 6-6 6-6-6z" fill="#ffd98a" fill-opacity=".32"/></pattern></defs><rect width="100%" height="100%" fill="url(#ch-br)"/><svg y="100%" height="34" overflow="visible"><g transform="translate(0 -42)"><rect width="100%" height="34" fill="url(#ch-ti)"/></g></svg></svg>
<svg class="ch-lamps" viewBox="0 0 600 90" aria-hidden="true"><defs><radialGradient id="ch-gl"><stop stop-color="#ffc56a" stop-opacity=".5"/><stop offset="1" stop-color="#ffc56a" stop-opacity="0"/></radialGradient></defs><path d="M-10 14Q130 66 300 14T610 14" fill="none" stroke="#120716" stroke-width="2"/>${[[22, 24], [84, 40], [146, 43], [208, 33], [300, 18], [384, 30], [466, 38], [548, 26]].map(([x, y], i) => `<circle cx="${x}" cy="${y + 8}" r="32" fill="url(#ch-gl)"/><path d="M${x - 2.5} ${y - 3}h5v5h-5z" fill="#120716"/><circle cx="${x}" cy="${y + 7}" r="5" fill="${i % 2 ? '#ffb347' : '#ffe2a0'}"/>`).join('')}</svg></div>`;

/** Card of the first sheet: the bird on its box. */
export const SOLO_PIC = `<svg class="mxm-pic" viewBox="10 -4 186 134" aria-hidden="true" focusable="false">${STAND.slice(STAND.indexOf('<path d="M22 100'), STAND.lastIndexOf('</svg>'))}</svg>`;
