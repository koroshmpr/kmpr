/** The page around him: the little concert stage, the paper that fills with the song, and the big wooden piano. */
import { PODIUM, STAND } from './face.js';

export const NAMES = ['دو', 'ر', 'می', 'فا', 'سل', 'لا', 'سی', 'دو'];
export const COLOR = ['#e5484d', '#f28a30', '#f0bd2c', '#6fb544', '#1fa893', '#3f86e0', '#8a68e8', '#e5484d'];
const CODES = [['KeyA', 'Digit1'], ['KeyS', 'Digit2'], ['KeyD', 'Digit3'], ['KeyF', 'Digit4'], ['KeyG', 'Digit5'], ['KeyH', 'Digit6'], ['KeyJ', 'Digit7'], ['KeyK', 'Digit8']];
export const keyOf = (code) => CODES.findIndex((c) => c.includes(code));
const icon = (w, h, px, d) => `<svg viewBox="0 0 ${w} ${h}" width="${w * px}" height="${h * px}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
export const STAR = icon(9, 9, 2, 'M4 0h1v2h1v1h3v1H8v1H7v2h1v2H6V8H5V7H4v1H3v1H1V7h1V5H1V4H0V3h3V2h1z');
export const PLAY = icon(7, 9, 2, 'M0 0h2v1h2v1h1v1h1v1h1v1H6v1H5v1H4v1H2v1H0z');
export const AGAIN = icon(9, 9, 2.4, 'M3 0h3v1h1v1h1V0h1v4H5V3h1V2H3v1H2v3h1v1h3V6h2v1H7v1H6v1H3V8H2V7H1V6H0V3h1V2h1V1h1z');
export const SKIP = icon(9, 9, 2.2, 'M0 0h1v1h1v1h1v1h1v1h1V0h1v1h1v1h1v1h1v3H8v1H7v1H6v1H5V5H4v1H3v1H2v1H1v1H0z');

export const STAGE = `<div class="gm-wall"></div><div class="gm-floor"></div><div class="gm-cone"></div><div class="gm-lamp"><svg viewBox="0 0 14 9" width="42" height="27" shape-rendering="crispEdges"><path fill="#05070f" d="M6 0h2v2h2v1h2v2h2v2H0V5h2V3h2V2h2z"/><path fill="#c9473f" d="M5 3h4v1h2v2H3V4h2z"/><path fill="#ffe9a8" d="M3 7h8v2H3z"/></svg></div><div class="gm-curt is-l"></div><div class="gm-curt is-r"></div><div class="gm-valance"></div><div class="gm-scene">${PODIUM}${STAND}</div><div class="gm-dim"></div>`;

const X = (t) => 4 + t * 6.7, Y = (k) => 27 - k * 2;
const head = (n, cls = '') => `<g class="gm-n ${cls}"><path fill="#2a1b12" d="M${X(n.t) + 4} ${Y(n.k) - 9}h1v9h-1zM${X(n.t) - 1} ${Y(n.k) - 1}h6v3h-6zM${X(n.t)} ${Y(n.k) - 2}h4v5h-4z"/><path fill="${COLOR[n.k]}" d="M${X(n.t)} ${Y(n.k) - 1}h4v3h-4z"/>${n.k ? '' : `<path fill="#2a1b12" d="M${X(n.t) - 2.5} ${Y(0) + 0.2}h9v.7h-9z"/>`}</g>`;
const LINES = `<path fill="#b99c74" d="${[8, 12, 16, 20, 24].map((y) => `M1 ${y}h62v.6H1z`).join('')}M30 8h.6v16.6h-.6z"/>`;
/** Six cells, two bars each. */
export function paper(el) {
	const cell = (i) => el.children[i];
	return {
		/** kinds: 'free' cells wait for the player's own idea */
		reset(kinds) { el.innerHTML = kinds.map((free) => `<svg class="gm-cell${free ? ' is-free' : ''}" viewBox="0 0 64 42" shape-rendering="crispEdges">${LINES}<g class="gm-ink">${free ? '<path class="gm-doodle" fill="none" stroke="#c98144" stroke-width="1.4" stroke-dasharray="2 2" d="M7 20c4-9 8-9 11 0s7 8 10-1 8-8 11 1 7 7 10-1 5-6 8-3"/>' : ''}</g><g class="gm-pips"></g></svg>`).join(''); },
		/** The phrase we are at: one mark a note, to see the rhythm. back: it is read from right to left. */
		now(i, notes = [], back = false) {
			[...el.children].forEach((c, k) => { c.classList.toggle('is-now', k === i); if (k !== i) c.querySelector('.gm-pips').innerHTML = ''; });
			if (cell(i)) cell(i).querySelector('.gm-pips').innerHTML = notes.map((n) => `<path class="gm-pip${n.gap ? ' is-gap' : ''}" style="--c:${COLOR[n.k]}" d="${n.gap ? `M${X(n.t)} 31h4v3h-1v1h-1v1h-1v-2h2v-2h-3zM${X(n.t) + 1} 37h1.5v1.5h-1.5z` : `M${X(n.t)} 32h4v4h-4z`}"/>`).join('') + (back ? '<path class="gm-back" d="M6 39h52v1H6zM5 38.5h1v2H5zM7 37.5h1v4H7z"/>' : '');
		},
		pip(i, n, cls) { const p = cell(i) && cell(i).querySelectorAll('.gm-pip')[n]; if (p) p.classList.add(cls); },
		pips(i, cls) { if (cell(i)) cell(i).querySelectorAll('.gm-pip').forEach((p) => p.classList.remove(cls)); },
		write(i, notes, his = []) { const c = cell(i); if (!c) return; c.classList.add('is-done'); c.querySelector('.gm-pips').innerHTML = ''; c.querySelector('.gm-ink').innerHTML = his.map((n) => head(n, 'is-his')).join('') + notes.map((n) => head(n, 'is-mine')).join(''); },
		/** While the song plays. */
		play(i, n) {
			const c = cell(i);
			if (!c) return;
			if (!c.classList.contains('is-now')) [...el.children].forEach((q, k) => q.classList.toggle('is-now', k === i));
			const g = c.querySelectorAll('.is-mine')[n];
			if (g) { g.classList.remove('is-on'); void g.getBoundingClientRect(); g.classList.add('is-on'); }
		},
		none() { [...el.children].forEach((c) => { c.classList.remove('is-now'); c.querySelector('.gm-pips').innerHTML = ''; }); },
	};
}

export function piano(el, press) {
	let list = [];
	const timers = new Map(), at = (k) => list.indexOf(k), key = (k) => el.children[at(k)];
	const flash = (k, cls, ms) => { const b = key(k); if (!b) return; b.classList.remove(cls); void b.offsetWidth; b.classList.add(cls); clearTimeout(timers.get(k + cls)); timers.set(k + cls, setTimeout(() => b.classList.remove(cls), ms)); };
	return {
		get keys() { return list; },
		/** 0 … 1 across the piano */
		where: (k) => (list.length > 1 ? Math.max(0, at(k)) / (list.length - 1) : 0.5),
		set(keys, low) {
			el.classList.toggle('is-low', !!low);
			if (keys.join() === list.join()) return;
			list = [...keys];
			el.style.setProperty('--n', list.length);
			el.innerHTML = list.map((k, i) => `<button type="button" class="gm-key" data-k="${k}" style="--c:${COLOR[k]}" aria-label="${NAMES[k]}${k === 7 ? ' بالا' : ''}"><i></i><span>${NAMES[k]}</span><kbd aria-hidden="true">${CODES[i][0][3]}</kbd></button>`).join('');
			[...el.children].forEach((b, i) => {
				b.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); b.classList.add('is-down'); press(list[i]); });
				['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => b.addEventListener(n, () => b.classList.remove('is-down')));
				b.addEventListener('click', (e) => { if (e.detail === 0) press(list[i]); });
			});
		},
		down(k, on) { const b = key(k); if (b) b.classList.toggle('is-down', on); },
		lit: (k, ms) => flash(k, 'is-lit', ms),
		good: (k) => flash(k, 'is-good', 260),
		bad: (k) => flash(k, 'is-bad', 420),
		/** Light on these keys until the next call. cls: is-glow (all of them sound good) or is-help (this one) */
		glow(ks = [], cls = 'is-glow') { [...el.children].forEach((b) => ['is-glow', 'is-help'].forEach((c) => b.classList.toggle(c, c === cls && ks.includes(Number(b.dataset.k))))); },
	};
}
