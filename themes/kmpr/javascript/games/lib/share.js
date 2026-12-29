/**
 * «فرستادن بازی برای دوست». Any `<button data-send="engine|karcade" data-send-url data-send-title data-send-text data-send-from="page|menu">`
 * works by itself: the phone's own share window, elsewhere a small window with Telegram, WhatsApp and «کپی لینک».
 * Every link says who sent which game: utm_source=friend, utm_medium=<where>, utm_campaign=<engine>, utm_content=<public id of the player>
 * (the id of the leaderboards; store.player.id itself is a key and must never be in a link). Counted in inc/games-sends.php.
 */
import { store } from './store.js';
import { gentle } from './windows.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let of = '', code = '';
/** Public id = first ten hex digits of sha256(id), as kmpr_acct_public_id(). Ready long before a finger is; '' on http and old browsers. */
async function learn() {
	const id = store.player.id;
	if (id === of) return code;
	try {
		const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id)));
		code = [...b.slice(0, 5)].map((v) => v.toString(16).padStart(2, '0')).join('');
		of = id;
	} catch (e) {
		code = '';
	}
	return code;
}
export let ready = learn();
window.addEventListener('kmpr:profile-reload', () => (ready = learn()));

export function sendLink(url, game, from = 'page') {
	const u = new URL(url, location.origin);
	Object.entries({ utm_source: 'friend', utm_medium: from, utm_campaign: game, utm_content: of === store.player.id ? code : '' }).forEach(([k, v]) => v && u.searchParams.set(k, v));
	return u.toString();
}

/** The link went out (or was copied). */
export function sent(game) {
	if (!code) return;
	const rest = ((window.kmprGames || {}).rest || '/wp-json/kmpr/v1/games').replace(/\/$/, '');
	fetch(`${rest}/pwa-stat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'send', game, by: code }), keepalive: true }).catch(() => {});
}

async function copy(text, host) {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch (e) {
		const t = document.createElement('textarea'); // inside the window: what lies behind it cannot be selected
		t.value = text;
		t.style.cssText = 'position:absolute;top:0;opacity:0';
		host.append(t);
		t.select();
		let ok = false;
		try {
			ok = document.execCommand('copy');
		} catch (err) {
			/* blocked */
		}
		t.remove();
		return ok;
	}
}

const I = {
	tg: '<path d="M21.9 4.6 18.7 19.7c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 9-8.1c.4-.3-.1-.5-.6-.2L6.5 13.5 1.8 12c-1-.3-1-1 .2-1.500L20.5 3.400c.9-.3 1.6.2 1.400 1.200Z" fill="currentColor"/>',
	wa: '<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.300A10 10 0 1 0 12 2Zm5.300 14.100c-.2.6-1.300 1.200-1.800 1.200-.5.1-1 .2-3.300-.7-2.800-1.100-4.500-3.900-4.700-4.100-.1-.2-1.100-1.500-1.100-2.900s.7-2 1-2.300c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.200 1.600 1.900 1.100 1 2 1.300 2.300 1.400.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.900.9c.3.1.5.2.5.3.1.2.1.7-.1 1.300Z" fill="currentColor"/>',
	copy: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4V4h11v1"/></g>',
	ok: '<path d="m5 12.500 4.500 4.500L19 7.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
};
const ic = (k) => `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

function sheet({ game, url, title, text }) {
	const u = encodeURIComponent(url), t = encodeURIComponent(text);
	const d = document.createElement('dialog');
	d.className = 'gc-hello snd';
	d.setAttribute('aria-labelledby', 'snd-t');
	d.innerHTML = `<div class="gc-hello__card">
		<h2 id="snd-t" class="gc-hello__t" tabindex="-1" autofocus>${esc(title)} را برای کی بفرستیم؟</h2>
		<div class="snd__to">
			<a href="https://t.me/share/url?url=${u}&amp;text=${t}" target="_blank" rel="noopener" data-external data-snd>${ic('tg')}<span>تلگرام</span></a>
			<a href="https://wa.me/?text=${t}%0A${u}" target="_blank" rel="noopener" data-external data-snd>${ic('wa')}<span>واتساپ</span></a>
			<button type="button" data-snd="copy"><i>${ic('copy')}</i><span aria-live="polite">کپی لینک</span></button>
		</div>
		<button type="button" class="snd__x" data-snd-x>بستن</button>
	</div>`;
	const shut = () => d.close();
	d.addEventListener('close', () => d.remove());
	d.addEventListener('click', async (e) => {
		if (e.target === d || e.target.closest('[data-snd-x]')) return shut();
		const b = e.target.closest('[data-snd]');
		if (!b) return;
		if (b.dataset.snd !== 'copy') {
			sent(game);
			return void setTimeout(shut, 300);
		}
		const ok = await copy(`${text}\n${url}`, d), say = b.querySelector('span');
		say.textContent = ok ? 'کپی شد' : 'کپی نشد';
		if (!ok) return;
		b.querySelector('i').innerHTML = ic('ok');
		b.classList.add('is-ok');
		if (!b.dataset.done) sent(game);
		b.dataset.done = '1';
	});
	document.body.append(d);
	gentle(d).showModal();
}

document.addEventListener('click', async (e) => {
	const b = e.target.closest('[data-send]');
	if (!b) return;
	const { send: game, sendUrl, sendTitle: title, sendText: text, sendFrom } = b.dataset;
	const m = { game, title, text, url: sendLink(sendUrl, game, sendFrom) };
	if (!navigator.share || !window.matchMedia('(pointer: coarse)').matches) return sheet(m);
	try {
		await navigator.share({ title, text, url: m.url });
		sent(game);
	} catch (err) {
		if (err.name !== 'AbortError' && err.name !== 'InvalidStateError') sheet(m); // some in-app browsers have the function but refuse it
	}
});
