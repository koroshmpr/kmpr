/**
 * «درخواست بازی» to anybody who is in the game center now (server: inc/games-asks.php). No friendship, no account needed.
 *  - askButton(u): «بازی» beside a person of the lobby → which game? → the request goes out with the room that opens then.
 *    A friend gets a real invitation instead (javascript/account/invites.js: with notification, also when not here).
 *  - Receiving: the heartbeat brings `asks`. In the lobby they stand in the box «درخواست‌های بازی» together with the invitations of
 *    friends and whoever wants to be friends; on every other page a message at the bottom. Nothing during a game.
 *  - Who asked: askSlot(view) in the waiting room (lib/match.js), kept up to date by the poll of the room (lib/api.js, ?ask=1).
 */
import { online } from './api.js';
import { store } from './store.js';
import { avatarSvg } from './avatar.js';
import { leave } from './going.js';
import { tokenOf } from './rooms.js';
import { esc, h } from './util.js';
import { gentle } from './windows.js';

const friends = () => window.kmprFriends || {};
const isFriend = (id) => friends().state?.(id) === 'friends';
const lobbyOpen = () => !!document.querySelector('[data-pane="lobby"]:not([hidden]) [data-lb-req]');
const NO = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/* ---------- asking ---------- */
export const askButton = (u) => `<button type="button" class="lb-btn lb-play" data-ask-play data-id="${esc(u.id)}" data-name="${esc(u.nick || u.name)}" data-av="${esc(JSON.stringify(u.avatar || {}))}" data-where="${esc(u.where || '')}" aria-label="درخواست بازی به ${esc(u.nick || u.name)}">بازی</button>`;

function choose({ id, name, av, where }) {
	const friend = isFriend(id);
	const games = [...document.querySelectorAll('.lb-start .lb-game')].filter((l) => friend || !('friends' in l.querySelector('input').dataset));
	if (!games.length) return;
	const now = document.querySelector('.lb-start input[name="lb-game"]:checked')?.value;
	const first = (games.find((l) => l.querySelector('input').value === where) || games.find((l) => l.querySelector('input').value === now) || games[0]).querySelector('input').value;
	const d = h(`<dialog class="gc-hello lb-ask" aria-labelledby="lb-ask-t"><form method="dialog" class="gc-hello__card">
		<div class="lb-ask__h">${avatarSvg(id, av, 52)}<h2 id="lb-ask-t" class="gc-hello__t" tabindex="-1" autofocus>با <bdi>${esc(name)}</bdi> چه بازی می‌کنی؟</h2></div>
		<div class="lb-games" role="radiogroup" aria-labelledby="lb-ask-t"></div>
		<p class="lb-err" role="alert"></p>
		<button type="submit" class="lb-btn lb-btn--main" value="go">درخواست بده</button>
		<button type="button" class="lb-btn" data-x>بعداً</button>
	</form></dialog>`);
	const list = d.querySelector('.lb-games');
	games.forEach((l) => {
		const c = l.cloneNode(true), i = c.querySelector('input');
		c.querySelector('[data-lb-wait]')?.remove();
		i.name = 'ask-game';
		i.checked = i.value === first;
		list.append(c);
	});
	document.body.append(d);
	const err = d.querySelector('.lb-err'), go = d.querySelector('[value="go"]');
	d.addEventListener('click', (e) => (e.target === d || e.target.closest('[data-x]')) && d.close());
	d.addEventListener('close', () => d.remove());
	d.querySelector('form').addEventListener('submit', async (e) => {
		e.preventDefault();
		if (go.disabled) return;
		const game = Number(list.querySelector(':checked').dataset.id);
		err.textContent = '';
		go.disabled = true;
		if (friend) {
			await friends().start(id, game); // leaves the page, or says itself why not
			go.disabled = false;
			return;
		}
		const r = await online.ask({ player_id: store.player.id, to: id, game }).catch(() => null);
		if (r && r.ok) return void leave(go, r.url);
		go.disabled = false;
		err.textContent = (r && r.message) || 'فرستاده نشد. اینترنتت را نگاه کن و دوباره بزن.';
	});
	gentle(d).showModal();
	list.querySelector(':checked').closest('.lb-game').scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
}

/* ---------- what became of it: room code → { name, avatar, s } ---------- */
const KEY = 'kmpr_ask';
let sent = new Map();
try {
	sent = new Map(JSON.parse(sessionStorage.getItem(KEY)) || []);
} catch (e) {
	/* private window: only for this page */
}
let last = 0;
const SAY = { sent: 'درخواستت رفت؛ منتظر جواب…', got: 'درخواستت رسید؛ منتظر جواب…', coming: 'قبول کرد، دارد می‌آید', no: 'الان نمی‌تواند', all: 'درخواستت حالا در لابی است؛ هر کسی می‌تواند قبول کند.' };
const words = (a) => (a.all ? SAY.all : SAY[a.s] || SAY.sent);
const inner = (a) => `${avatarSvg(a.player, a.avatar || {}, 44)}<p role="status"><b>${esc(a.name)}</b><span>${words(a)}</span></p>${a.all || a.s === 'coming' ? '' : `<button type="button" class="mxm-small" data-ask-all${a.s === 'no' ? '' : ' hidden'}>هر کسی بیاید</button>`}`;
export const askOf = (code) => sent.get(code) || null;
export const askSlot = (view) => (sent.has(view.code) ? `<div class="mxm-ask is-${sent.get(view.code).s}" data-ask-of="${esc(view.code)}">${inner(sent.get(view.code))}</div>` : '');
function paintSent(code) {
	const a = sent.get(code);
	document.querySelectorAll(`[data-ask-of="${code}"]`).forEach((el) => {
		el.className = `mxm-ask is-${a.s}`;
		el.innerHTML = inner(a);
	});
}
function openForAll(b) {
	const el = b.closest('[data-ask-of]'), code = el.dataset.askOf;
	b.disabled = true;
	online.askOpen(code, tokenOf(code)).then((r) => {
		if (!r.ok) return void ((b.disabled = false), friends().toast?.(esc(r.message), [], 4000));
		sent.get(code).all = true;
		paintSent(code);
	}, () => (b.disabled = false));
}

/* ---------- for me ---------- */
const answer = (id, s) => online.askAnswer({ player_id: store.player.id, id, s }).catch(() => ({ ok: false }));
const said = new Map(); // id → its message
const gone = new Set(); // answered here: not again while the next heartbeat is on its way
let data = {}, soft = null;

async function accept(a, b) {
	const r = await answer(a.id, 'coming');
	if (r.ok) return b ? leave(b, r.url) : void (window.location.href = r.url);
	gone.add(a.id);
	friends().toast?.(esc(r.message || 'نشد؛ دوباره بزن.'), [], 4500);
	paintBox();
}

const line = (k, u, text, yes, no) => `<li class="lb-row is-wait is-mine" data-k="${esc(k)}">${avatarSvg(u.id, u.avatar || {}, 44)}<span><b>${esc(u.name)}</b><small>${text}</small></span>${yes}<button type="button" class="lb-x" data-req-no="${esc(k)}" aria-label="نه، ${esc(u.name)}">${no}</button></li>`;
function paintBox() {
	const box = document.querySelector('[data-lb-req]');
	if (!box) return;
	const faces = new Map((data.online || []).map((u) => [u.id, u.avatar]));
	const yes = (k, name, word = 'قبول') => `<button type="button" class="lb-btn lb-btn--main" data-req-yes="${esc(k)}" aria-label="${word}: ${esc(name)}">${word}</button>`;
	const face = (id, av) => ({ id, avatar: av || faces.get(id) || {} });
	const play = [
		...(data.asks || []).filter((a) => !gone.has(a.id)).map((a) => line(`a:${a.id}`, { ...face(a.player, a.avatar), name: a.name }, `می‌خواهد با تو «${esc(a.title)}» بازی کند`, yes(`a:${a.id}`, a.name), NO)),
		...(data.invites || []).filter((i) => !gone.has(i.id)).map((i) => line(`i:${i.id}`, { ...face(i.from), name: i.name }, `دوستت دعوتت کرده به «${esc(i.title)}»`, yes(`i:${i.id}`, i.name), NO)),
	].join('');
	const people = [...(data.friendAsks || []), ...(data.guestAsks || []).filter((p) => !friends().refused?.(p))].filter((p) => !gone.has(p.player + p.t));
	const mine = box.querySelector('[data-req-mine]'), fr = box.querySelector('[data-req-friends]');
	soft(mine, play);
	mine.hidden = !play;
	soft(fr, people.map((p) => line(`f:${p.player}:${p.t}`, { ...face(p.player), name: p.name }, 'می‌خواهد با تو دوست شود', yes(`f:${p.player}:${p.t}`, p.name), NO)).join(''));
	fr.hidden = !people.length;
	box.querySelector('[data-req-none]').hidden = !!play || !!people.length || !box.querySelector('[data-lobby]').hidden;
}

async function decide(k, ok, b) {
	const [kind, id, t] = k.split(':');
	b.disabled = true;
	if (kind === 'a') {
		const a = data.asks.find((x) => x.id === id);
		if (ok) await accept(a, b);
		else gone.add(id), answer(id, 'no');
	} else if (kind === 'i') {
		const i = data.invites.find((x) => x.id === id);
		if (ok) return friends().comeTo(i, () => leave(b, i.url));
		gone.add(id);
		friends().refuse(i);
	} else {
		const p = [...(data.friendAsks || []), ...(data.guestAsks || [])].find((x) => x.player === id);
		if (!(await friends().answer(p, ok))) return void (b.disabled = false);
		gone.add(id + t);
	}
	b.disabled = false;
	paintBox();
}

function tell() {
	const list = data.asks || [], f = friends();
	said.forEach((el, id) => !list.some((a) => a.id === id) && el.remove()); // the room is gone or somebody else came
	if (!f.toast || lobbyOpen() || f.playing() || document.querySelector('dialog[open]')) return;
	list.filter((a) => !said.has(a.id) && !gone.has(a.id) && !window.location.search.includes(a.code)).forEach((a) => {
		said.set(a.id, f.toast(`<b>${esc(a.name)}</b> می‌خواهد با تو «${esc(a.title)}» بازی کند.`, [
			{ label: 'قبول', run: () => accept(a) },
			{ label: 'الان نه', ghost: true, run: () => (gone.add(a.id), answer(a.id, 'no')) },
		]));
		said.get(a.id).dataset.play = a.id;
	});
}

export function initAsks(softly) {
	soft = softly;
	window.kmprAvatar = avatarSvg; // the lists of the account bundle show the same faces
	window.kmprAsk = {
		button: (u) => (document.querySelector('.lb-start') ? askButton(u) : ''),
		/** Should this poll of the room ask how my request stands? */
		asks: (code) => {
			const a = sent.get(code);
			if (!a || a.all || Date.now() - last < 2500) return false;
			last = Date.now();
			return true;
		},
	};
	window.addEventListener('kmpr:ask-state', (e) => {
		const { code, ask } = e.detail, was = sent.get(code);
		if (was && was.s === ask.s) return;
		sent.set(code, { ...was, ...ask });
		try {
			sessionStorage.setItem(KEY, JSON.stringify([...sent].slice(-5)));
		} catch (err) {
			/* private window */
		}
		paintSent(code);
	});
	window.addEventListener('kmpr:presence', (e) => {
		data = e.detail || {};
		paintBox();
		tell();
	});
	window.addEventListener('kmpr:game-over', () => setTimeout(tell, 2500));
	document.addEventListener('click', (e) => {
		const b = e.target.closest?.('[data-ask-play], [data-ask-all], [data-req-yes], [data-req-no]');
		if (!b) return;
		if ('askPlay' in b.dataset) choose({ id: b.dataset.id, name: b.dataset.name, av: JSON.parse(b.dataset.av), where: b.dataset.where });
		else if ('askAll' in b.dataset) openForAll(b);
		else decide(b.dataset.reqYes || b.dataset.reqNo, !!b.dataset.reqYes, b);
	});
}
