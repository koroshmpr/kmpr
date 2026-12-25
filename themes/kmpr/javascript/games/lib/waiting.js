/**
 * Somebody waits for an opponent: seen on every Game Center page, not only in the lobby.
 * The rooms come with the presence heartbeat (pwa.js). A number on «لابی», a dot on the way back from a game, and for a
 * room that was not shown before one card with «بازی کن». Never during a game, in the lobby itself, or to someone who waits too.
 */
import { esc, fa } from './util.js';
import { avatarSvg } from './avatar.js';

const KEY = 'kmpr_wait_seen';
let seen = [];
try {
	seen = JSON.parse(sessionStorage.getItem(KEY)) || [];
} catch (e) {
	/* private window */
}

export function waitingBadge({ busy, inLobby }) {
	let card = null, room = '', gone = 0;
	const drop = () => {
		clearTimeout(gone);
		if (!card) return;
		const c = card;
		card = null;
		c.classList.add('is-out');
		setTimeout(() => c.remove(), 240);
	};
	const show = (r) => {
		drop();
		room = r.code;
		seen = [...seen, r.code].slice(-30);
		try {
			sessionStorage.setItem(KEY, JSON.stringify(seen));
		} catch (e) {
			/* private window */
		}
		card = document.createElement('aside');
		card.className = 'kw';
		card.setAttribute('role', 'status');
		card.innerHTML = `${avatarSvg(r.player, r.avatar, 44)}<span><b>${esc(r.host)} منتظر حریف است</b><small>${esc(r.title)}</small></span><a href="${esc(r.url)}" rel="nofollow">بازی کن</a><button type="button" aria-label="بستن"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>`;
		card.querySelector('button').addEventListener('click', drop);
		document.body.appendChild(card);
		gone = setTimeout(drop, 14000);
	};
	const paint = (d) => {
		const list = d.waiting || [], n = list.length;
		document.querySelectorAll('[data-wait-count]').forEach((el) => {
			el.hidden = !n;
			el.textContent = n ? fa(n) : '';
			el.setAttribute('aria-label', n ? `${fa(n)} نفر منتظر بازی` : '');
			el.parentElement.classList.toggle('has-wait', !!n);
		});
		document.querySelectorAll('[data-wait-dot]').forEach((el) => (el.hidden = !n));
		if (card && !list.some((r) => r.code === room)) drop(); // found somebody, or left
		if (card || d.hosting || busy() || inLobby() || document.querySelector('dialog[open]')) return;
		const r = list.find((x) => !seen.includes(x.code) && !location.search.includes(x.code));
		if (r) show(r);
	};
	window.addEventListener('kmpr:presence', (e) => paint(e.detail || {}));
	if (window.kmprPresence) paint(window.kmprPresence);
}
