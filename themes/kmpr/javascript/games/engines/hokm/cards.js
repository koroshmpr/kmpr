/**
 * «حکم»: how a card, a suit and the pictures of the first question look (SVG strings, no logic).
 */
import { rankOf, suitOf } from './rules.js';

export const SUITS = [
	{ name: 'پیک', d: 'M12 2C8.5 6.6 3.5 9.5 3.5 14a4.3 4.3 0 0 0 7.3 3.1C10.6 19.3 9.8 20.9 8.3 22h7.4c-1.5-1.1-2.3-2.7-2.5-4.9A4.3 4.3 0 0 0 20.5 14C20.5 9.5 15.5 6.6 12 2Z' },
	{ name: 'دل', d: 'M12 21.5C7 17 2.5 13.3 2.5 8.6A5 5 0 0 1 12 6.3a5 5 0 0 1 9.5 2.3c0 4.7-4.5 8.4-9.5 12.9Z' },
	{ name: 'گشنیز', d: 'M12 2.5a4.5 4.5 0 0 0-3.9 6.75A4.5 4.5 0 1 0 10.9 16.2C10.7 18.9 9.9 20.8 8.3 22h7.4c-1.6-1.2-2.4-3.1-2.6-5.8A4.5 4.5 0 1 0 15.9 9.25 4.5 4.5 0 0 0 12 2.5Z' },
	{ name: 'خشت', d: 'M12 1.8C14 5.6 16.8 9 20 12c-3.2 3-6 6.4-8 10.2C10 18.4 7.2 15 4 12c3.2-3 6-6.4 8-10.2Z' },
];
export const SHOW = [1, 0, 3, 2]; // suit order on screen: red and black alternate
const RANK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_FA = ['دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه', 'ده', 'سرباز', 'بی‌بی', 'شاه', 'آس'];
const CROWN = 'M3 7.5l4.6 3.8L12 4.5l4.4 6.8L21 7.5 19.3 18.5H4.7Z';
const EMBLEM = { 9: 'M12 3l7 2.6v5.2c0 4.7-2.8 8-7 10.2-4.2-2.2-7-5.5-7-10.2V5.6Z', 10: 'M12 3c1.8 2 2.6 4 2.3 6.2C16.3 8 18.6 7.7 21 8.6c-.6 2.7-2.2 4.6-4.8 5.5 1.4 1.6 1.9 3.5 1.5 5.7-2.5-.1-4.4-1.2-5.7-3.2-1.3 2-3.2 3.1-5.7 3.2-.4-2.2.1-4.1 1.5-5.7C5.2 13.2 3.6 11.3 3 8.6c2.4-.9 4.7-.6 6.7.6C9.4 7 10.2 5 12 3Z', 11: CROWN };
export const sprite = `<svg class="hk-defs" width="0" height="0" aria-hidden="true">${SUITS.map((s, i) => `<symbol id="hk-s${i}" viewBox="0 0 24 24"><path d="${s.d}"/></symbol>`).join('')}${[9, 10, 11].map((r) => `<symbol id="hk-e${r}" viewBox="0 0 24 24"><path d="${EMBLEM[r]}"/></symbol>`).join('')}<symbol id="hk-star" viewBox="0 0 48 48"><rect x="10" y="10" width="28" height="28"/><rect x="10" y="10" width="28" height="28" transform="rotate(45 24 24)"/></symbol></svg>`;
export const use = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#hk-${id}"/></svg>`;
export const suitIcon = (s, cls = 'hk-suit') => `<svg class="${cls} hk-x${s}" aria-hidden="true"><use href="#hk-s${s}"/></svg>`;
export const cardName = (c) => `${RANK_FA[rankOf(c)]} ${SUITS[suitOf(c)].name}`;
export function cardFace(c) {
	const s = suitOf(c);
	const r = rankOf(c);
	const mid = r === 12 ? use('star', 'hk-card__star') + use('s' + s, 'hk-card__pip') : r > 8 ? use('star', 'hk-card__star') + use('e' + r, 'hk-card__pip') : use('s' + s, 'hk-card__pip hk-card__pip--big');
	return `<span class="hk-card__ix"><b>${RANK[r]}</b>${use('s' + s)}</span><span class="hk-card__mid">${mid}</span>`;
}
export const cardClass = (c) => `hk-card hk-x${suitOf(c)}`;

/** Pictures of the first question: two people face to face, three or four around a table (viewBox 10 0 100 72). */
const back = (x, y, r, c) => `<rect x="${x - 5}" y="${y - 7}" width="10" height="14" rx="1.5" fill="${c}" stroke="#0b1526" stroke-width="1.5" transform="rotate(${r} ${x} ${y})"/>`;
const head = (x, y, skin, hair, shirt) => `<path d="M${x - 11} ${y + 21}c0-8 4-12 11-12s11 4 11 12z" fill="${shirt}"/><circle cx="${x}" cy="${y}" r="8.5" fill="${skin}"/><path d="M${x - 9} ${y}c-1-9 3-12 9-12s10 3 9 12c-2-4-4-5-9-5s-7 1-9 5z" fill="${hair}"/>`;
export const PIC2 = `<rect x="40" y="38" width="40" height="22" rx="3" fill="#0f5f4c"/>${head(25, 32, '#e9b48c', '#2b1d18', '#ffd166')}${head(95, 32, '#c98d62', '#5b2f1c', '#e8f1fb')}${back(50, 49, -10, '#fffdf8')}${back(55, 49, 6, '#fffdf8')}${back(66, 49, -6, '#c81e3a')}${back(71, 49, 10, '#c81e3a')}`;
export const PIC3 = `<rect x="36" y="32" width="48" height="25" rx="3" fill="#0f5f4c"/>${head(30, 20, '#c98d62', '#1d1a26', '#9fb4d8')}${head(90, 20, '#e9b48c', '#5b2f1c', '#f09aa8')}${back(49, 42, 28, '#fffdf8')}${back(71, 42, -28, '#c81e3a')}${back(60, 48, 0, '#fffdf8')}<path d="M44 72c0-9 6-13 16-13s16 4 16 13z" fill="#ffd166"/>`;
export const PIC4 = `${head(60, 13, '#f0c29c', '#7a3b1d', '#ffd166')}<rect x="38" y="33" width="44" height="22" rx="3" fill="#0f5f4c"/>${head(23, 36, '#c98d62', '#1d1a26', '#93a4bf')}${head(97, 36, '#e9b48c', '#5b2f1c', '#93a4bf')}${back(60, 39, 90, '#c81e3a')}${back(47, 44, 0, '#fffdf8')}${back(73, 44, 0, '#fffdf8')}${back(60, 50, 90, '#c81e3a')}<path d="M44 72c0-9 6-13 16-13s16 4 16 13z" fill="#ffd166"/>`;
