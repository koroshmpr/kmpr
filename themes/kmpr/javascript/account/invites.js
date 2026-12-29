/**
 * «دعوت به بازی» in the browser (server: inc/accounts-invites.php).
 *  - Sending: box(opts) = my friends beside the link of a room that waits, with what became of each invitation; sheet(game, code) =
 *    all of them in a dialog; choose(friend) = which game?, then a new room there.
 *  - The states («دعوت رسید», «دارد می‌آید», «الان نمی‌تواند») come with the poll of that room (javascript/games/lib/api.js asks
 *    `asks(code)`), as event kmpr:invite-state { code, list }.
 *  - Receiving: show(list) from the heartbeat, or at once from the service worker when the page is open (type kmpr-invite).
 */
import { C, call } from './sync.js';
import { esc, openAuth } from './ui.js';
import { toast } from './toast.js';
import { offerPush, question, answer } from './push.js';
import { gentle } from '../games/lib/windows.js';

const on = () => !!(C.rest && C.friends && C.user);
const GAP = 180000; // the server lets one friend be asked again after this time
const SHOW = 3; // friends in the box; the others are one tap away

/** A game is running and nothing lies over it. */
export const playing = () => {
	const s = document.querySelector('[data-game-shell]');
	return !!s && !['idle', 'over', 'loading', 'error'].includes(s.dataset.state) && !document.querySelector('.mx-layer:not([hidden])');
};

/* ---------- my friends, as the heartbeat knows them ---------- */
let mine = null; // null = not known yet
const friends = () => mine || window.kmprPresence?.friends || [];
const learnFriends = (list) => {
	if (Array.isArray(list)) mine = [...list].sort((a, b) => !!b.online - !!a.online);
};

/* ---------- what became of my invitations: room code → friend → { s, t } ---------- */
const sent = new Map();
const room = (code) => sent.get(code) || sent.set(code, new Map()).get(code);
const SAY = { busy: 'می‌فرستم…', sent: 'فرستاده شد', got: 'دعوت رسید', coming: 'دارد می‌آید', no: 'الان نمی‌تواند' };
let lastAsk = 0;
/** Should this poll of the room ask for them too? At most every three seconds, only while somebody is invited. */
export function asks(code) {
	const r = sent.get(code);
	if (!r || Date.now() - lastAsk < 2800 || ![...r.values()].some((x) => Date.now() - x.t < 9e5)) return false;
	lastAsk = Date.now();
	return true;
}
window.addEventListener('kmpr:invite-state', (e) => {
	const { code, list } = e.detail;
	const r = room(code);
	list.forEach((x) => {
		const was = r.get(x.id);
		if (was && was.s === x.s) return;
		r.set(x.id, { s: x.s, t: was ? was.t : Date.now() });
		if (!was) offerPush(); // went out with the new room (start)
	});
	paint();
});

async function invite(id, game, code) {
	const r = room(code);
	r.set(id, { s: 'busy', t: Date.now() });
	paint();
	const res = await call('/friends/invite', { to: [id], game, code });
	if (res.ok) {
		const me = (res.inv || []).find((x) => x.id === id);
		r.set(id, { s: me ? me.s : 'sent', t: Date.now() });
		offerPush();
	} else {
		r.delete(id);
		toast(esc(res.message || 'نشد؛ دوباره بزن.'), [], 5000);
	}
	paint();
}

/* ---------- a friend = one line ---------- */
function line(f, code) {
	const x = room(code).get(f.id);
	const again = x && x.s !== 'busy' && x.s !== 'coming' && Date.now() - x.t > GAP;
	const right = !x || again ? `<button type="button" class="ka-iv__b" data-iv-to="${f.id}" aria-label="دعوت ${esc(f.name)} به این بازی">${again ? 'دوباره' : 'دعوت'}</button>` : `<span class="ka-iv__s is-${x.s}">${SAY[x.s]}</span>`;
	return `<li><span class="ka-av ka-av--s${f.online ? ' is-on' : ''}" aria-hidden="true">${esc(f.initials)}</span><span class="ka-iv__n"><b>${esc(f.name)}</b>${x && x.s === 'coming' ? '' : `<small${f.online ? ' class="is-on"' : ''}>${f.online ? esc(f.status) : 'الان اینجا نیست'}</small>`}</span>${right}</li>`;
}
const hint = (code) => ([...room(code).values()].some((x) => x.s === 'sent' || x.s === 'got') ? '<p class="ka-iv__h">اگر ندید، لینک را هم برایش بفرست.</p>' : '');

/* ---------- the box in the waiting room ---------- */
const rows = new Map(); // code → the friends shown there: a tap must not make the lines jump
function inner(code, here) {
	const list = friends().filter((f) => !here.includes(f.id));
	if (!on() || !list.length) return '';
	const asked = room(code);
	const old = asked.size ? (rows.get(code) || []).filter((id) => list.some((f) => f.id === id)) : [];
	const ids = [...new Set([...old, ...[...asked.keys()].filter((id) => list.some((f) => f.id === id)), ...list.map((f) => f.id)])].slice(0, Math.max(SHOW, asked.size));
	rows.set(code, ids);
	const q = question();
	return `<p class="ka-iv__t">دوستانت</p>
		<ul>${ids.map((id) => line(list.find((f) => f.id === id), code)).join('')}</ul>
		${hint(code)}
		${q ? `<div class="ka-iv__q" data-iv-ask><p>${q.text}</p><div><button type="button" class="ka-iv__b" data-iv-q="1">${q.yes}</button><button type="button" class="ka-iv__b is-ghost" data-iv-q="0">${q.no}</button></div></div>` : ''}
		${list.length > ids.length ? '<button type="button" class="ka-iv__all" data-iv-all>همهٔ دوستان</button>' : ''}`;
}
/** `here` = public ids of those who sit in the room already. HTML; empty for a guest or somebody without friends. */
export const box = ({ game, code, here = [] }) => (on() ? `<div class="ka-iv" data-iv="${esc(code)}" data-iv-game="${esc(game)}" data-iv-here="${here.join()}">${inner(code, here)}</div>` : '');

let open = null; // the dialog with all friends: { d, code, paint }
function paint() {
	document.querySelectorAll('[data-iv]').forEach((el) => {
		const html = inner(el.dataset.iv, el.dataset.ivHere.split(','));
		if (el._html === html) return;
		const act = el.contains(document.activeElement) ? document.activeElement : null;
		el.innerHTML = el._html = html;
		if (act) (act.dataset.ivTo && el.querySelector(`[data-iv-to="${act.dataset.ivTo}"]`))?.focus({ preventScroll: true });
	});
	if (open) open.paint();
}

document.addEventListener('click', (e) => {
	const b = e.target.closest && e.target.closest('[data-iv-to], [data-iv-all], [data-iv-q]');
	if (!b) return;
	const at = b.closest('[data-iv], [data-iv-dlg]');
	const code = at.dataset.iv || at.dataset.ivDlg, game = at.dataset.ivGame;
	if (b.dataset.ivTo) invite(b.dataset.ivTo, game, code);
	else if (b.dataset.ivQ) answer(b.dataset.ivQ === '1');
	else sheet(game, code);
});
window.addEventListener('kmpr:push-ask', paint);
window.addEventListener('kmpr:push-asked', paint);

/** All my friends for one room. Resolves when it is closed. */
export async function sheet(game, code) {
	if (!C.user) {
		openAuth('login', 'برای دوست شدن و دعوت دوستان وارد شو.');
		return { ok: false, reason: 'login' };
	}
	if (!on()) return { ok: false, reason: 'off' };
	if (!mine) {
		const r = await call('/friends', null, { method: 'GET' });
		if (!r.ok) return r;
		learnFriends(r.friends);
	}
	return new Promise((resolve) => {
		const d = document.createElement('dialog');
		d.className = 'ka-dlg';
		d.innerHTML = `<div class="ka-sheet ka-sheet--sq" data-iv-dlg="${esc(code)}" data-iv-game="${esc(game)}">
			<div class="ka-sheet__hd"><p class="ka-sheet__t" tabindex="-1" autofocus>دعوت دوستان</p></div>
			${mine.length ? '<ul class="ka-iv ka-iv--all" data-iv-list></ul><div data-iv-hint></div>' : `<p class="ka-note">هنوز دوستی نداری. در <a href="${esc(C.friendsPage || C.page + '#friends')}">بخش دوستان</a> سه راهش را نوشته‌ایم.</p>`}
			<button type="button" class="ka-btn ka-btn--ghost" data-close>بستن</button>
		</div>`;
		document.body.appendChild(d);
		const list = d.querySelector('[data-iv-list]');
		const draw = () => {
			if (!list) return;
			const act = list.contains(document.activeElement) && document.activeElement.dataset.ivTo;
			list.innerHTML = friends().map((f) => line(f, code)).join('');
			d.querySelector('[data-iv-hint]').innerHTML = hint(code);
			if (act) list.querySelector(`[data-iv-to="${act}"]`)?.focus({ preventScroll: true });
		};
		open = { d, code, paint: draw };
		draw();
		d.addEventListener('click', (e) => (e.target === d || e.target.closest('[data-close]')) && d.close());
		d.addEventListener('close', () => {
			open = null;
			d.remove();
			const n = room(code).size;
			resolve(n ? { ok: true, sent: n } : { ok: false, reason: 'cancel' });
		});
		gentle(d).showModal();
	});
}

/* ---------- a friend first, the game after that ---------- */
/** A new room of this game with an invitation for this friend: here when the game is open, else on its page. */
export async function start(id, game) {
	const res = await call('/friends/invite', { to: [id], game });
	if (!res.ok || !res.url) return void toast(esc(res.message || 'نشد؛ دوباره بزن.'), [], 5000);
	const here = !window.dispatchEvent(new CustomEvent('kmpr:room-wanted', { cancelable: true, detail: { game } }));
	if (!here) window.location.href = res.url;
}
export function choose(f, games) {
	const d = document.createElement('dialog');
	d.className = 'ka-dlg';
	let last = '';
	try {
		last = localStorage.getItem('kmpr_lb_game') || '';
	} catch (e) {
		/* the first of the list then */
	}
	d.innerHTML = `<form method="dialog" class="ka-sheet ka-sheet--sq"><div class="ka-sheet__hd"><p class="ka-sheet__t">دعوت ${esc(f.name)} به بازی</p></div>
		<label class="ka-f"><span class="ka-f__l">کدام بازی؟</span><select class="ka-in" name="game">${games.map((g) => `<option value="${g.id}"${last && (last === g.engine || last === String(g.id)) ? ' selected' : ''}>${esc(g.title)}</option>`).join('')}</select></label>
		<p class="ka-fine">اتاق همان بازی باز می‌شود و دعوت به ${esc(f.name)} می‌رسد.</p>
		<div class="ka-row"><button class="ka-btn" value="go">دعوتش کن</button><button class="ka-btn ka-btn--ghost" value="no">نه</button></div></form>`;
	document.body.appendChild(d);
	d.addEventListener('close', () => {
		const game = Number(d.querySelector('select').value);
		const go = d.returnValue === 'go';
		d.remove();
		if (go) start(f.id, game);
	});
	gentle(d).showModal();
}
/** Buttons of doors.js for somebody who is my friend: «دعوت به بازی» in a list, «یک دست دیگر» at the end of a match. */
document.addEventListener('click', async (e) => {
	const b = e.target.closest && e.target.closest('[data-friend-play]');
	if (!b || !on() || b.classList.contains('is-busy')) return;
	const at = b.closest('[data-friend]'), f = { id: at.dataset.friend, name: at.dataset.name };
	b.classList.add('is-busy');
	if (at.dataset.again) await start(f.id, Number(at.dataset.again));
	else {
		const r = await call('/friends', null, { method: 'GET' });
		if (r.ok && r.games.length) choose(f, r.games);
		else toast(esc(r.message || 'الان بازی آنلاینی باز نیست.'), [], 4000);
	}
	b.classList.remove('is-busy');
});

/* ---------- invitations for me ---------- */
/** The lobby is in front of me: requests stand in its list (games/lib/ask.js), no message over it. */
export const inLobby = () => !!document.querySelector('[data-pane="lobby"]:not([hidden]) [data-lb-req]');
const ack = (id, s) => call('/friends/invite/ack', { inv: id, s });
const said = new Map(); // number → its toast, null once answered
const KEY = 'ka_inv_';
const before = (id) => {
	try {
		if (sessionStorage.getItem(KEY + id)) return true;
		sessionStorage.setItem(KEY + id, '1');
	} catch (e) {
		/* private mode: once per page */
	}
	return false;
};
let last = [];
const seenThere = new Set();
/** Answers from the list of the lobby. */
export const comeTo = (i, go) => (said.set(i.id, null), ack(i.id, 'coming').finally(go));
export const refuse = (i) => (said.set(i.id, null), ack(i.id, 'no'));
/** `all` = this is my whole list: what is no longer on it goes. */
export function show(list, all = false) {
	if (all) {
		last = list || [];
		said.forEach((t, id) => t && !last.some((i) => i.id === id) && t.remove());
	}
	(list || []).forEach((i) => {
		if (i.quiet || said.has(i.id) || window.location.search.includes(i.code)) return;
		if (inLobby()) return void (seenThere.has(i.id) || (seenThere.add(i.id), ack(i.id, 'got')));
		if (before(i.id)) return void said.set(i.id, null);
		tell(i);
	});
}
function tell(i) {
	const url = new URL(i.url, window.location.href);
	if (url.origin !== window.location.origin) return;
	const busy = playing();
	const t = toast(`<b>${esc(i.name)}</b> دعوتت کرد به «${esc(i.title)}».`, [
		{ label: 'بریم', run: () => (said.set(i.id, null), ack(i.id, 'coming').finally(() => (window.location.href = url.href))) },
		{ label: 'الان نمی‌توانم', ghost: true, run: () => (said.set(i.id, null), ack(i.id, 'no')) },
	], busy ? 10000 : 0);
	said.set(i.id, t);
	ack(i.id, 'got');
}
/** Shown for a moment during a game: once more when it is over. */
window.addEventListener('kmpr:game-over', () => setTimeout(() => last.forEach((i) => said.get(i.id) && !said.get(i.id).isConnected && !playing() && tell(i)), 2500));

/** I came by an invitation and the room is gone. → { id, name, url } (url = where the friend waits now) or null */
export async function missed(code) {
	const id = new URLSearchParams(window.location.search).get('inv');
	if (!on() || !id) return null;
	const r = await call(`/friends/invite/about?inv=${encodeURIComponent(id)}&code=${encodeURIComponent(code || '')}`, null, { method: 'GET' });
	return r.ok ? { ...r.from, url: r.url, game: r.game } : null;
}

export function initInvites() {
	if (!on()) return;
	learnFriends(window.kmprPresence?.friends);
	window.addEventListener('kmpr:presence', (e) => {
		const d = e.detail || {};
		learnFriends(d.friends);
		if (d.invites) show(d.invites, true);
		paint();
	});
	const q = new URLSearchParams(window.location.search);
	if (q.get('inv') && q.get('room')) ack(q.get('inv'), 'coming'); // opened from the notification or from another tab
	if (!('serviceWorker' in navigator)) return;
	navigator.serviceWorker.addEventListener('message', (e) => {
		const d = e.data || {}, port = e.ports && e.ports[0];
		if (!port) return;
		if (d.type === 'kmpr-free') port.postMessage(!playing() && !document.querySelector('[data-iv]'));
		else if (d.type === 'kmpr-invite') {
			const u = new URL(d.url), id = u.searchParams.get('inv');
			port.postMessage(true);
			show([{ id, code: u.searchParams.get('room'), name: d.name, title: d.title, url: d.url }]);
		}
	});
	navigator.serviceWorker.startMessages?.();
}
