/**
 * «داری می‌روی به بازی»: whoever taps a game (card, button, modal «بازی‌ها») sees it at once on the card itself, until the next page is there.
 * Everything here is loaded beforehand and drawn within the tap: once the browser is on its way it may start no download any more.
 * Safari draws nothing more of a page once it is leaving it, so the loader is drawn first and only then the browser goes (`leave`).
 * Watching starts in <head> (javascript/going-entry.js, printed by inc/assets.php): a tap before the bundles have arrived counts too.
 * Used on every page and by the buttons that leave by script (hub.js, search in app.js) or load a hidden game (secrets.js).
 * Inside the game center every other link answers too (`step`): the tapped tab is the open one at once, the line runs, and when the
 * page takes longer a loader comes over the old one. Most of the time nobody sees it: the tabs are kept on the device (arcade-sw.js).
 * Styles: tailwind/custom/going.css (part of style.css).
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

const DOTS = '<span class="gk-go__b" aria-hidden="true"><i></i><i></i><i></i></span>';
const TABS = '.gdock [data-gh-tab], .gh__nav [data-gh-tab]';
let undo = [];
const clear = () => undo.splice(0).forEach((f) => f());

/** On the way to a page that is no game: what was tapped shows it. */
export function step(el) {
	clear();
	line(el);
	const tab = el.closest(TABS);
	if (tab) {
		// the bar shows the new place already, like in an app
		const old = [...document.querySelectorAll(TABS)].filter((a) => a.hasAttribute('aria-current'));
		old.forEach((a) => a.removeAttribute('aria-current'));
		const now = [...document.querySelectorAll(TABS)].filter((a) => a.dataset.ghTab === tab.dataset.ghTab);
		now.forEach((a) => a.setAttribute('aria-current', 'page'));
		const inks = [...document.querySelectorAll('[data-gdock-ink], [data-gh-ink]')].map((i) => [i, i.style.cssText]);
		inks.forEach(([i]) => {
			const t = i.parentElement.querySelector(`[data-gh-tab="${tab.dataset.ghTab}"]`);
			if (t && t.offsetWidth) i.style.cssText = `width:${t.offsetWidth}px;transform:translateX(${t.getBoundingClientRect().left - i.parentElement.getBoundingClientRect().left - i.parentElement.clientLeft}px)`;
		});
		undo.push(() => (now.forEach((a) => a.removeAttribute('aria-current')), old.forEach((a) => a.setAttribute('aria-current', 'page')), inks.forEach(([i, c]) => (i.style.cssText = c))));
	}
	el.classList.add('gk-tapped');
	const wait = document.createElement('div');
	wait.className = 'gk-wait'; // stands there from the start and is seen only after a moment: Safari draws nothing new on the way
	wait.setAttribute('role', 'status');
	wait.setAttribute('aria-label', 'در حال باز شدن');
	wait.innerHTML = DOTS;
	document.body.appendChild(wait);
	const t = setTimeout(clear, 15000);
	undo.push(() => (clearTimeout(t), el.classList.remove('gk-tapped'), wait.remove(), document.querySelectorAll('.gk-bar').forEach((x) => x.remove())));
}

/** A button that waits for the server: `const done = busy(btn)`, later `done()`. */
export function busy(btn) {
	btn.classList.add('gk-busy');
	btn.setAttribute('aria-busy', 'true');
	btn.insertAdjacentHTML('beforeend', DOTS);
	const dots = btn.lastElementChild;
	return () => (dots.remove(), btn.classList.remove('gk-busy'), btn.removeAttribute('aria-busy'));
}

/** Shows the loader, waits until it is really on the screen, then goes to `url`. */
export function leave(el, url, text) {
	const game = isGame(new URL(url, location.href));
	if (game) {
		going(el, text);
		line(el);
	} else step(el);
	const t0 = Date.now(), least = game ? 160 : 40;
	let gone = false;
	const go = () => {
		if (gone) return;
		gone = true;
		// from inside a round: the new page takes the place of the round's own history entry, so «back» never needs a second press
		if (document.documentElement.classList.contains('game-focus') && history.state && history.state.kmprFocus) location.replace(url);
		else location.href = url;
	};
	setTimeout(go, 400); // no frames (tab in the background)
	const frame = (n) => requestAnimationFrame(() => (n ? frame(n - 1) : setTimeout(go, Math.max(0, least - (Date.now() - t0)))));
	frame(2);
}

export function watchGoing() {
	if (window.kmprGoing) return;
	window.kmprGoing = true;
	window.addEventListener('click', (e) => {
		const a = e.target.closest && e.target.closest('a[href]');
		if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
		const u = new URL(a.href, location.href);
		if (!isGame(u)) {
			// other links: only inside the game center, and only to a page of this site
			if (!document.querySelector('[data-gh]') || u.origin !== location.origin || /^\/wp-|\.[a-z0-9]{2,5}$/i.test(u.pathname) || (u.pathname === location.pathname && u.search === location.search && (u.hash || a.getAttribute('href').startsWith('#')))) return;
		}
		e.preventDefault();
		leave(a, a.href);
	});
	// back from the game (page kept in memory): nothing is on its way
	window.addEventListener('pageshow', () => {
		clear();
		document.querySelectorAll('.gk-go').forEach((s) => (s.parentNode.classList.remove('gk-is-going'), s.remove()));
		document.querySelectorAll('.gk-bar').forEach((x) => x.remove());
	});
}
