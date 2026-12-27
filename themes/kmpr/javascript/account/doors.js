/**
 * «دوست شویم» wherever players meet. A page only leaves a place for it: slot(publicId, opts) → HTML that is empty until the
 * server says (POST friends/who) that this player is a member and how I stand with them. Games use it through
 * javascript/games/lib/friend-button.js; with the friends switch off nothing of this is on the page.
 *
 * Here too: who asked me and who said yes (they come with the presence heartbeat: friendReqs, friendAsks, friendNews),
 * the badge on the profile button, and the request of a guest that goes out after signing in.
 */
import { C, call } from './sync.js';
import { esc, fa, openAuth } from './ui.js';
import { toast } from './toast.js';
import { offerPush } from './push.js';
import { playing, inLobby } from './invites.js';

const on = !!(C.rest && C.friends);
const WORD = { add: 'دوست شویم', sent: 'فرستاده شد', asked: 'قبول دوستی', friends: 'دوست هستید' };
/** With the name in it, for a table where several people sit. */
const WITH = { add: (n) => `با ${n} دوست شویم`, sent: (n) => `برای ${n} فرستاده شد`, asked: (n) => `قبول دوستی ${n}`, friends: (n) => `با ${n} دوست هستید` };
const svg = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const MAN = '<circle cx="9.500" cy="8" r="4"/><path d="M2.500 20.500a7 7 0 0 1 13-3.500"/>';
const PLUS = svg(`${MAN}<path d="M19 13.500v7M15.500 17h7"/>`);
const CHECK = svg(`${MAN}<path d="m15.500 17.500 2.500 2.500 4.500-5"/>`);
const ICON = { add: PLUS, asked: PLUS, sent: CHECK, friends: CHECK };
const PLAY = svg('<rect x="2.500" y="7" width="19" height="11" rx="2"/><path d="M7 10.500v4M5 12.500h4M15.500 12.500h.01M18 11h.01"/>');

const known = new Map(); // public id → state, '' = no button
const mine = new Set(); // changed by my own tap on this page: «دوست هستید» stays to be seen, also in short places
const asking = new Set();
let timer = 0;

/**
 * `mini`: an icon only (rows, the bar of a match), nothing for friends · `named`: the name on the button · `member`: not for guests ·
 * `play`: friends get «دعوت به بازی» · `again`: game id, friends get «یک دست دیگر» (a new room with an invitation, invites.js).
 */
export function slot(id, { name = '', mini = false, named = false, member = false, play = false, again = 0 } = {}) {
	if (!on || !/^[0-9a-f]{10}$/.test(id || '') || (member && !C.user)) return '';
	clearTimeout(timer);
	timer = setTimeout(scan, 0); // the caller puts the HTML on the page first
	const kind = mini ? 'mini' : named ? 'named' : '';
	return `<span class="ka-fs" data-friend="${id}" data-name="${esc(name)}" data-kind="${kind}"${again ? ` data-again="${Number(again)}"` : play ? ' data-play' : ''}>${inner(id, name, kind, again ? 'again' : play ? 'play' : '')}</span>`;
}

function inner(id, name, kind, play) {
	const s = known.get(id);
	if (s === 'friends' && play) {
		const word = play === 'play' ? 'دعوت' : `یک دست دیگر${name ? ` با <bdi>${esc(name)}</bdi>` : ''}`;
		return `<button type="button" class="ka-fb is-play" data-friend-play aria-label="${play === 'play' ? `دعوت ${esc(name)} به بازی` : `یک دست دیگر با ${esc(name)}`}">${PLAY}<span>${word}</span></button>`;
	}
	if (!s || (kind === 'mini' && s === 'friends' && !mine.has(id))) return '';
	const done = s === 'sent' || s === 'friends';
	const label = name ? WITH[s](name) : WORD[s];
	const word = kind === 'named' && name ? WITH[s](`<bdi>${esc(name)}</bdi>`) : WORD[s];
	return `<button type="button" class="ka-fb is-${s}" data-friend-go${done ? ' aria-disabled="true"' : ''} aria-label="${esc(label)}"${kind === 'mini' ? ` title="${WORD[s]}"` : ''}>${ICON[s]}<span>${word}</span></button>`;
}

const slots = () => [...document.querySelectorAll('[data-friend]')];
function paint() {
	slots().forEach((el) => {
		const html = inner(el.dataset.friend, el.dataset.name, el.dataset.kind, el.dataset.again ? 'again' : 'play' in el.dataset ? 'play' : '');
		if (el._html === html || (el._html === undefined && el.innerHTML === html)) return;
		const had = el.contains(document.activeElement);
		el.innerHTML = el._html = html;
		if (had) el.querySelector('button')?.focus({ preventScroll: true });
	});
}

async function scan() {
	const ids = [...new Set(slots().map((el) => el.dataset.friend))].filter((id) => !known.has(id) && !asking.has(id)).slice(0, 60);
	if (ids.length) {
		ids.forEach((id) => asking.add(id));
		const r = await call('/friends/who', { players: ids });
		if (r.ok) ids.forEach((id) => known.has(id) || known.set(id, (r.who || {})[id] || ''));
		setTimeout(() => ids.forEach((id) => asking.delete(id)), r.ok ? 0 : 20000); // later, with the next change of the page
	}
	paint();
}

/** How I stand with somebody, as far as this page knows. */
export const stateOf = (id) => known.get(id) || '';

/** What another part of the page learned about somebody (friends.js, the heartbeat). */
export function learn(id, state) {
	if (known.get(id) === state) return;
	known.set(id, state);
	paint();
}

/* ---------- my tap ---------- */
const WANT = 'ka_want_friend';
const keep = (v) => {
	try {
		v ? sessionStorage.setItem(WANT, JSON.stringify(v)) : sessionStorage.removeItem(WANT);
	} catch (e) {
		/* private mode: the button is there again after signing in */
	}
};

async function ask(id) {
	const r = await call('/friends/request', { player: id });
	if (r.ok) {
		mine.add(id);
		learn(id, r.state);
		paint();
		offerPush();
		if (r.state === 'friends') changed();
	} else if (r.code === 'not_found' || r.code === 'my_block') learn(id, '');
	return r;
}

document.addEventListener('click', async (e) => {
	const b = e.target.closest && e.target.closest('[data-friend-go]');
	if (!b || !on) return;
	const box = b.closest('[data-friend]'), id = box.dataset.friend, name = box.dataset.name || 'این بازیکن';
	if (b.getAttribute('aria-disabled') === 'true') return;
	if (!C.user) {
		keep({ id, name, t: Date.now() });
		openAuth('register', `برای دوست شدن با ${name} حساب بساز یا وارد شو؛ درخواستت بعد از آن خودش فرستاده می‌شود.`)?.addEventListener('close', () => keep(null));
		return;
	}
	b.setAttribute('aria-disabled', 'true');
	b.classList.add('is-busy');
	const r = await ask(id);
	b.setAttribute('aria-disabled', 'false');
	b.classList.remove('is-busy');
	if (!r.ok) toast(esc(r.message || 'نشد؛ اینترنتت را نگاه کن و دوباره بزن.'), [], 6000);
	else if (box.dataset.kind === 'mini' || !box.isConnected) toast(r.state === 'friends' ? `حالا با <b>${esc(name)}</b> دوستی.` : r.guest ? `درخواستت برای <b>${esc(name)}</b> رفت. هنوز حساب ندارد؛ وقتی بسازد و قبول کند، دوست می‌شوید.` : `درخواست دوستی برای <b>${esc(name)}</b> فرستاده شد.`, [], r.guest ? 6000 : 3500);
	paint();
});

/* a guest said no: this device remembers it, the server knows guests by their device only */
const NOT = 'ka_no';
const no = () => {
	try {
		return JSON.parse(localStorage.getItem(NOT) || '[]');
	} catch (e) {
		return [];
	}
};
export const refused = (a) => no().includes(key(a));

/** Yes or no to somebody who asked me ({ player, name }) → done? A guest makes an account first; the yes goes out after that. */
export async function answer(a, yes) {
	if (!C.user) {
		if (yes) {
			keep({ id: a.player, name: a.name, t: Date.now() });
			openAuth('register', `${a.name} می‌خواهد با تو دوست شود. حساب بساز یا وارد شو؛ بعد از آن خودش دوست می‌شوید.`)?.addEventListener('close', () => keep(null));
		} else {
			seen.add([key(a)]);
			try {
				localStorage.setItem(NOT, JSON.stringify([...no(), key(a)].slice(-30)));
			} catch (e) {
				/* only for this page then */
			}
		}
		return !yes;
	}
	const r = await call('/friends/respond', { player: a.player, accept: yes });
	if (r.ok) {
		learn(a.player, yes ? 'friends' : 'add');
		badge((r.incoming || []).length);
		changed();
		if (yes) offerPush();
	}
	if (yes || !r.ok) toast(r.ok ? `حالا با <b>${esc(a.name)}</b> دوستی.` : esc(r.message), [], 5000);
	return r.ok;
}

/** Guests: somebody wants to be friends. Once per person on this device; in the lobby it stands in the list. */
function tellGuest(d) {
	const a = (d.guestAsks || []).find((x) => !seen.read().includes(key(x)) && !refused(x));
	if (!a || playing() || inLobby() || document.hidden || (open && open.isConnected) || document.querySelector('dialog[open]')) return;
	seen.add([key(a)]);
	open = toast(`<b>${esc(a.name)}</b> می‌خواهد با تو دوست شود. با ساختن حساب، دوست می‌شوید و می‌توانید همدیگر را به بازی دعوت کنید.`, [{ label: 'حساب می‌سازم', run: () => answer(a, true) }, { label: 'بعداً', ghost: true }], 20000);
	open.dataset.ask = a.player;
}

/** A guest tapped, signed in, and the page came back. */
async function afterSignIn() {
	let w = null;
	try {
		w = JSON.parse(sessionStorage.getItem(WANT) || 'null');
	} catch (e) {
		/* nothing kept */
	}
	keep(null);
	if (!w || Date.now() - w.t > 20 * 60000) return;
	const r = await ask(w.id);
	const name = `<b>${esc(w.name)}</b>`;
	toast(r.ok ? (r.state === 'friends' ? `تو و ${name} با هم دوستید.` : `درخواست دوستی برای ${name} فرستاده شد.`) : esc(r.message), [], 6000);
}

/* ---------- who asked me, who said yes ---------- */
let reqs = 0;
const changed = () => window.dispatchEvent(new CustomEvent('kmpr:friends-changed'));

/** The number on the profile button (header, bottom bar) and on the friends tab. */
export function badge(n) {
	reqs = n;
	const say = n ? `، ${fa(n)} درخواست دوستی` : '';
	document.querySelectorAll('[data-gh-player], [data-gh-tab="profile"], [data-me-tab="friends"]').forEach((a) => {
		let b = a.querySelector('.ka-freq');
		if (!b && !n) return;
		if (!b) a.append((b = Object.assign(document.createElement('b'), { className: 'kw-n ka-freq' })));
		a._label ??= a.getAttribute('aria-label') || a.textContent.replace(b.textContent, '').trim();
		b.hidden = !n;
		b.textContent = fa(n);
		a.setAttribute('aria-label', a.matches('[data-gh-player], [data-gh-tab]') ? `پروفایل من${say}` : a._label + say);
	});
}

/* one toast per request on this device */
const SEEN = 'ka_asked';
const seen = {
	read() {
		try {
			return JSON.parse(localStorage.getItem(SEEN) || '[]');
		} catch (e) {
			return seen.now || [];
		}
	},
	add(keys) {
		seen.now = [...new Set([...seen.read(), ...keys])].slice(-60);
		try {
			localStorage.setItem(SEEN, JSON.stringify(seen.now));
		} catch (e) {
			/* only for this page then */
		}
	},
};
const key = (a) => `${C.user ? C.user.id : 'g'}.${a.player}.${a.t}`;

/** «قبول دوستی» in words is in front of me already (the end of a match with them). */
const inSight = (id) => [...document.querySelectorAll(`[data-friend="${id}"]:not([data-kind="mini"]) .is-asked`)].some((e) => e.getClientRects().length);

let last = null, open = null, told = new Set();
function tell() {
	if (!last || playing() || inLobby() || document.hidden || (open && open.isConnected) || document.querySelector('dialog[open]')) return;
	const news = (last.friendNews || []).filter((p) => !told.has(p.player));
	if (news.length) {
		news.forEach((p) => told.add(p.player));
		call('/friends/seen', { players: news.map((p) => p.player) });
		open = toast(news.length === 1 ? `<b>${esc(news[0].name)}</b> حالا دوست توست.` : `${news.map((p) => `<b>${esc(p.name)}</b>`).join('، ')} حالا دوست تو هستند.`, [], 7000);
		return;
	}
	const old = seen.read();
	const asks = (last.friendAsks || []).filter((a) => !old.includes(key(a)) && !inSight(a.player));
	if (!asks.length) return;
	const panel = document.querySelector('[data-friends-root]');
	if (panel && panel.offsetParent) return seen.add(asks.map(key)); // they stand in the list in front of me
	const a = asks[asks.length - 1]; // the oldest first, one at a time
	seen.add([key(a)]);
	open = toast(`<b>${esc(a.name)}</b> می‌خواهد با تو دوست شود.`, [
		{ label: 'قبول', run: () => answer(a, true) },
		{ label: 'بعداً', ghost: true },
	], 20000);
	open.dataset.ask = a.player;
}

export function initDoors() {
	if (!on) return;
	scan();
	if (!C.user) {
		window.addEventListener('kmpr:presence', (e) => tellGuest(e.detail || {}));
		return;
	}
	badge(C.reqs || 0);
	afterSignIn();
	window.addEventListener('kmpr:presence', (e) => {
		const d = e.detail || {};
		if (d.friendReqs === undefined) return;
		const more = d.friendReqs !== reqs || (d.friendNews || []).some((p) => !told.has(p.player));
		last = d;
		badge(d.friendReqs);
		(d.friends || []).forEach((f) => learn(f.id, 'friends'));
		(d.friendAsks || []).forEach((a) => learn(a.player, 'asked'));
		if (more) changed();
		tell();
	});
	window.addEventListener('kmpr:game-over', () => setTimeout(tell, 2500));
}

