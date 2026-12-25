/**
 * «داری می‌روی به بازی»: whoever taps a game (card, button, modal «بازی‌ها») sees it at once on the card itself, until the next page is there.
 * Everything here is loaded beforehand and drawn within the tap: once the browser is on its way it may start no download any more.
 * Safari draws nothing more of a page once it is leaving it, so the loader is drawn first and only then the browser goes (`leave`).
 * Watching starts in <head> (javascript/going-entry.js, printed by inc/assets.php): a tap before the bundles have arrived counts too.
 * Used on every page and by the buttons that leave by script (hub.js, search in app.js) or load a hidden game (secrets.js).
 * Styles: tailwind/custom/going.css (part of style.css). Slow pages that are no game keep the full page loader of pwa.js.
 */
const NOT = /\/games\/(genre|me|ranks|page)(\/|$)/;
export const isGame = (u) => u.origin === location.origin && /\/games\/[^/]+\/?$/.test(u.pathname) && !NOT.test(u.pathname) && u.pathname.replace(/\/$/, '') !== location.pathname.replace(/\/$/, '');

/** Puts the loader over `el`; returns the function that takes it away again. */
export function going(el, text = 'می‌رویم به بازی…') {
	const at = el.querySelector('.kc-card__im') || (el.closest('article') && el.closest('.group, .gp-card')) || el;
	if (at.querySelector(':scope > .gk-go')) return () => {};
	const s = document.createElement('span');
	s.className = 'gk-go';
	s.setAttribute('role', 'status');
	s.innerHTML = `<span class="gk-go__in"><span class="gk-go__b" aria-hidden="true"><i></i><i></i><i></i></span><span class="gk-go__t">${text}</span></span>`;
	if (getComputedStyle(at).position === 'static') at.style.position = 'relative';
	at.classList.add('gk-is-going');
	at.appendChild(s);
	const stop = () => {
		clearTimeout(t);
		s.remove();
		at.classList.remove('gk-is-going');
	};
	const t = setTimeout(stop, 15000); // the visitor stopped the page: the card works again
	return stop;
}

/** A line at the top of the window that runs until the game is there; inside an open modal, because that covers the page. */
function line(el) {
	document.querySelectorAll('.gk-bar').forEach((x) => x.remove());
	const b = document.createElement('span');
	b.className = 'gk-bar';
	b.setAttribute('aria-hidden', 'true');
	(el.closest('dialog[open]') || document.body).appendChild(b);
	setTimeout(() => b.remove(), 15000);
}

/** Shows the loader, waits until it is really on the screen, then goes to `url`. */
export function leave(el, url, text) {
	going(el, text);
	line(el);
	const t0 = Date.now();
	let gone = false;
	const go = () => {
		if (gone) return;
		gone = true;
		location.href = url;
	};
	setTimeout(go, 400); // no frames (tab in the background)
	const frame = (n) => requestAnimationFrame(() => (n ? frame(n - 1) : setTimeout(go, Math.max(0, 160 - (Date.now() - t0)))));
	frame(2);
}

export function watchGoing() {
	if (window.kmprGoing) return;
	window.kmprGoing = true;
	window.addEventListener('click', (e) => {
		const a = e.target.closest && e.target.closest('a[href]');
		if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
		if (!isGame(new URL(a.href, location.href))) return;
		e.preventDefault();
		leave(a, a.href);
	});
	// back from the game (page kept in memory): nothing is on its way
	window.addEventListener('pageshow', () => {
		document.querySelectorAll('.gk-go').forEach((s) => (s.parentNode.classList.remove('gk-is-going'), s.remove()));
		document.querySelectorAll('.gk-bar').forEach((x) => x.remove());
	});
}
