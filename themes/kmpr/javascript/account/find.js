/**
 * Search for a player by nickname or @handle: every `[data-friend-find]` (lobby, friends tab) becomes a field with its results.
 * Server: POST friends/find (members who may be found, and guests who are here now). The buttons are those of doors.js;
 * in the lobby also «بازی» (javascript/games/lib/ask.js) for whoever is here.
 */
import { C, call } from './sync.js';
import { esc } from './ui.js';
import { slot, learn } from './doors.js';

let n = 0;
/** The face from the game center when its bundle is on the page, else the first letters. */
export const face = (f, size = 40) => (window.kmprAvatar && f.avatar && f.avatar.style ? `<span class="ka-face${f.online ? ' is-on' : ''}" aria-hidden="true">${window.kmprAvatar(f.id, f.avatar, size)}</span>` : `<span class="ka-av ka-av--s${f.online ? ' is-on' : ''}" aria-hidden="true">${esc(f.initials)}</span>`);

function row(f) {
	const lobby = window.kmprAsk?.button({ id: f.id, name: f.name, avatar: f.avatar, where: f.where });
	const play = lobby && (f.online || f.state === 'friends') ? lobby : '';
	const sub = f.online ? f.status : f.handle ? `<span dir="ltr">@${esc(f.handle)}</span>` : '';
	return `<li data-found="${esc(f.id)}">${face(f, 44)}<span class="ka-find__n"><b>${esc(f.name)}</b><small${f.online ? ' class="is-on"' : ''}>${f.online ? esc(sub) : sub}</small></span>${slot(f.id, { name: f.name, mini: !!play, play: !lobby })}${play}</li>`;
}

function mount(root) {
	const id = `ka-find-${++n}`;
	root.innerHTML = `<form class="ka-find__f" role="search"><label class="sr-only" for="${id}">پیدا کردن بازیکن با اسم یا شناسه</label>
		<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
		<input id="${id}" name="q" type="search" class="ka-in" placeholder="اسم یا شناسه بازیکن" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></form>
		<p class="ka-find__s" role="status"></p><ul class="ka-find" hidden></ul>`;
	const form = root.querySelector('form'), input = form.elements.q, say = root.querySelector('[role="status"]'), list = root.querySelector('ul');
	let t = 0, turn = 0, was = '';
	const found = () => root.closest('.lb-who')?.classList.toggle('is-found', !list.hidden); // the lobby list below would show the same people twice
	const go = async () => {
		clearTimeout(t);
		const q = input.value.trim();
		if (q === was) return;
		was = q;
		const mine = ++turn;
		if (q.replace(/^@/, '').length < 2) {
			list.hidden = true;
			list.innerHTML = '';
			say.textContent = '';
			found();
			return;
		}
		const slow = setTimeout(() => mine === turn && (say.textContent = 'می‌گردم…'), 350);
		const r = await call('/friends/find', { q });
		clearTimeout(slow);
		if (mine !== turn) return; // typed on meanwhile
		if (!r.ok) {
			was = '';
			say.textContent = r.message || 'نشد؛ دوباره بنویس.';
			return;
		}
		say.textContent = r.list.length ? '' : 'کسی با این اسم پیدا نشد. فقط بازیکن‌هایی پیدا می‌شوند که حساب دارند یا همین حالا اینجا هستند.';
		r.list.forEach((f) => learn(f.id, f.state));
		list.innerHTML = r.list.map(row).join('');
		list.hidden = !r.list.length;
		found();
	};
	input.addEventListener('input', () => {
		clearTimeout(t);
		t = setTimeout(go, 300);
	});
	form.addEventListener('submit', (e) => {
		e.preventDefault();
		go();
	});
}

export function initFind() {
	if (!C.rest || !C.friends) return;
	document.querySelectorAll('[data-friend-find]').forEach((el) => el.childElementCount || mount(el));
}
