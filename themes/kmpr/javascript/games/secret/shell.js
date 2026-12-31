/** What the secret games share around the picture: stylesheets on demand, a locked page, the icons, one switch for the sound. */
import { gentle } from '../lib/windows.js';
export const MUTE = 'kmpr_gapo_mute';
const V = { 'gapo-guard': 5, 'gapo-dream': 1, 'gapo-versus': 1, 'gapo-maestro': 1, 'gapo-dance': 1 }; // raise when the stylesheet changes
export const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
export const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
/** Sound is on unless it was muted here, or, before that was ever touched, in the hub. */
export const loud = () => { const m = read(MUTE); return m === null ? read('kmpr_hub_music') !== '0' : m !== '1'; };

/** Address of the theme's public folder. */
export const base = () => { const css = document.querySelector('link[href*="/css/games.css"]'), js = document.querySelector('script[src*="/js/games/"]'); return css ? css.href.replace(/\/css\/games\.css.*$/, '') : js ? js.src.replace(/\/js\/games\/.*$/, '') : ''; };
/** Stylesheets of the secret games, fetched only when somebody plays. gapo-guard.css also holds what all of them use (.gg). */
export const styles = (...names) => Promise.all(names.map((n) => {
	if (!base() || document.querySelector(`link[data-gg="${n}"]`)) return null;
	const l = document.createElement('link');
	l.rel = 'stylesheet';
	l.dataset.gg = n;
	l.href = `${base()}/css/games/${n}.css?gg=${V[n] || 1}`;
	return new Promise((ok) => { l.onload = l.onerror = ok; setTimeout(ok, 4000); document.head.append(l); });
}));
/** Shows the dialog over the whole page; returns what takes it away and gives focus and scroll back. */
export function page(d) {
	const before = document.activeElement, root = document.documentElement, old = [root.style.overflow, root.style.paddingRight], bar = innerWidth - root.clientWidth;
	document.body.append(d);
	root.style.overflow = 'hidden';
	if (bar > 0) root.style.paddingRight = bar + 'px';
	gentle(d, { esc: false }).showModal();
	return () => {
		d.addEventListener('close', () => {
			d.remove();
			[root.style.overflow, root.style.paddingRight] = old;
			if (before && before.isConnected && before.focus) before.focus({ preventScroll: true });
		});
		setTimeout(() => d.close(), 40); // the page behind is drawn again first, then the window fades over it
	};
}
export const ICON = {
	x: '<svg viewBox="0 0 7 7" width="21" height="21" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M0 0h2v1h1v1h1V1h1V0h2v2H6v1H5v1h1v1h1v2H5V6H4V5H3v1H2v1H0V5h1V4h1V3H1V2H0z"/></svg>',
	snd: '<svg viewBox="0 0 11 9" width="27" height="22" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M0 3h2v3H0zM2 2h1v5H2zM3 1h1v7H3zM4 0h1v9H4z"/><path class="is-on" fill="currentColor" d="M6 3h1v3H6zM8 2h1v5H8zM10 1h1v7h-1z"/><path class="is-off" fill="currentColor" d="M6 2h1v1H6zM7 3h1v1H7zM8 4h1v1H8zM9 5h1v1H9zM10 6h1v1h-1zM10 2h1v1h-1zM9 3h1v1H9zM7 5h1v1H7zM6 6h1v1H6z"/></svg>',
	lock: '<svg viewBox="0 0 7 8" width="17" height="20" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M2 0h3v1h1v2h1v5H0V3h1V1h1zM2 1v2h3V1zM3 5v2h1V5z" fill-rule="evenodd"/></svg>',
};
