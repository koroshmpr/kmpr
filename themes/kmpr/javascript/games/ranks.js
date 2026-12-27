/**
 * «رتبه‌ها» (/games/ranks/ and /games/ranks/{game}/, template-parts/games/ranks.php · inc/games-ranks.php).
 * The boards are in the page already; here come the pictures, the visitor's own place and the list of games.
 */
import { store } from './lib/store.js';
import { online } from './lib/api.js';
import { avatarSvg } from './lib/avatar.js';
import { fa, esc } from './lib/util.js';
import { passText } from './lib/ranks.js';
import { watchKeyboard } from './lib/keyboard.js';
import { friendSlot } from './lib/friend-button.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ic = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><use href="#kc-i-${n}"/></svg>`;
const mine = (s) => avatarSvg(store.player.hash || store.player.id, store.player.avatar || {}, s);
const nick = () => store.player.nickname || 'بازیکن مهمان';

function faces(root) {
	$$('[data-av]', root).forEach((el) => {
		const [style, hue] = el.dataset.av.split(':');
		el.innerHTML = avatarSvg(el.dataset.p, { style, hue: +hue }, parseInt(el.style.getPropertyValue('--s'), 10) || 36);
	});
}

/** «دوست شویم» beside the members of the board; my own row and my friends have none. */
function friends(root) {
	$$('[data-rk-board] li[data-p]', root).forEach((li) => {
		if ($('[data-friend]', li)) return;
		const name = $('b', li).firstChild.textContent.trim(), html = friendSlot(li.dataset.p, { name, mini: true });
		if (!html) return;
		const step = li.closest('.me-pod') && $('i', li); // the step of the podium stays under everything
		if (step) step.insertAdjacentHTML('beforebegin', html);
		else li.insertAdjacentHTML('beforeend', html);
	});
}

/** Rows that belong to the visitor. */
function mark(root, hash) {
	$$('[data-p]', root).filter((el) => el.tagName === 'LI' && el.dataset.p === hash).forEach((li) => {
		li.classList.add('is-me');
		li.setAttribute('aria-current', 'true');
		if (!$('[data-rk-my]', li)) $('b', li).insertAdjacentHTML('beforeend', ' (تو)');
	});
}

const card = (big, small, face, text, more = '') => `<div class="rk-mine__n${big === 1 ? ' is-first' : ''}">${mine(52)}<span><small>جای تو</small><strong>${big === 1 ? `${ic('crown', 24)}نفر اول` : `رتبهٔ ${fa(big)}`}</strong><small>${small}</small></span>${more}</div><div class="rk-mine__up">${face}<p>${text}</p></div>`;
const none = (text) => `<div class="rk-mine__n">${mine(52)}<p>${text}</p></div>`;
const face = (p) => (p ? avatarSvg(p.player, p.avatar, 40) : '');

/** One game: my row is always there, also when I stand far below the twenty on the page. */
function onBoard(res, week) {
	const box = $('[data-rk-me]'), list = $('[data-rk-board]'), r = res.row;
	if (!r || !r.rank) {
		box.innerHTML = none(week && r && r.best ? `رکوردت ${fa(r.best)} است، ولی مال این هفته نیست. رکورد تازه بزن تا اینجا هم بیایی.` : 'هنوز روی این جدول نیستی. یک دست بازی کن تا جایت معلوم شود.');
		return;
	}
	box.innerHTML = card(r.rank, `${r.of > 1 ? `بین ${fa(r.of)} نفر، ` : ''}با رکورد ${fa(r.best)}`, face(r.above), passText(r));
	mark(list, res.player);
	if ($('.is-me', list)) return;
	const have = list.children.length;
	const more = (r.around || []).filter((p) => p.rank > have);
	if (more.length && more[0].rank > have + 1) list.insertAdjacentHTML('beforeend', '<li class="me-skip" aria-hidden="true"></li>');
	more.forEach((p) => list.insertAdjacentHTML('beforeend', `<li${p.me ? ' class="is-me" aria-current="true"' : ` data-p="${esc(p.player)}"`}><i>${fa(p.rank)}</i><span class="rk-av" style="--s:36px" aria-hidden="true">${p.me ? mine(36) : avatarSvg(p.player, p.avatar, 36)}</span><b>${p.me ? `${esc(nick())} (تو)` : esc(p.nick)}</b><span>${fa(p.score)}</span></li>`));
}

/** The whole game center by XP, and my place beside the champion of every game I played. */
function overall(res) {
	const x = res.xp, box = $('[data-rk-me]');
	if (box) {
		if (x && x.rank) {
			const a = x.above;
			box.innerHTML = card(x.rank, x.of > 1 ? `بین ${fa(x.of)} بازیکن` : '', a ? avatarSvg(a.player, a.avatar, 40) : '', a ? `با <b>${fa(a.gap)} XP</b> بیشتر از <b>${esc(a.nick)}</b> رد می‌شوی.` : 'هیچ‌کس بیشتر از تو XP ندارد.', `<a class="me-go" href="${esc($('[data-ranks]').dataset.mine)}" aria-label="رتبه‌ام در هر بازی">در هر بازی${ic('chev', 18)}</a>`);
		} else box.innerHTML = none('هنوز در این جدول نیستی. با هر بازی XP می‌گیری و بالا می‌آیی.');
		mark($('[data-rk-board]'), res.player);
	}
	const by = new Map((res.rows || []).filter((r) => r.rank).map((r) => [String(r.game), r]));
	$$('[data-rk-hold] > li').forEach((li) => {
		const r = by.get(li.dataset.id);
		if (!r) return;
		li.classList.toggle('is-me', r.rank === 1);
		$('[data-rk-my]', li).textContent = r.rank === 1 ? 'مال توست' : `تو رتبهٔ ${fa(r.rank)}`;
	});
}

async function place(root) {
	const id = +root.dataset.game, week = root.dataset.period === 'week', box = $('[data-rk-me]');
	if (!box && !$('[data-rk-hold]')) return;
	const pid = store.player.id;
	const res = await (id ? online.myPlace({ player_id: pid, game: id, period: root.dataset.period }) : online.me(pid)).catch(() => null);
	if (!res || !res.ok) {
		if (box) box.innerHTML = none('جای تو نیامد؛ به سرور وصل نشدم.');
		return;
	}
	if (res.player) store.set('hash', res.player);
	if (id) onBoard(res, week);
	else overall(res);
	friends(root); // the neighbours of my place are new rows
}

/** Computer: a list beside the page. Phone: one bar that opens it. */
function picker() {
	const nav = $('[data-rk-pick]'), btn = $('[data-rk-open]', nav), q = $('[data-rk-q]', nav);
	// the same as in the games dialog (header-bar.php); data-q = title and the other names of the game
	const norm = (t) => t.toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[آأإ]/g, 'ا').replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[\u200c\s]+/g, '');
	const items = $$('li:not([data-keep])', nav);
	items.forEach((li) => (li.dataset.q = norm(li.dataset.q)));
	const open = (on) => {
		if (nav.classList.contains('is-open') === on) return;
		nav.classList.toggle('is-open', on);
		btn.setAttribute('aria-expanded', String(on));
		if (on) seen();
	};
	/** The open game in the middle of the list, without moving the page. */
	const seen = () => {
		const ul = $('ul', nav), a = $('[aria-current]', ul);
		if (a) ul.scrollTop = a.offsetTop - ul.offsetTop - ul.clientHeight / 2 + 24;
	};
	btn.addEventListener('click', () => open(!nav.classList.contains('is-open')));
	document.addEventListener('click', (e) => !nav.contains(e.target) && open(false));
	nav.addEventListener('keydown', (e) => {
		if (e.key !== 'Escape' || !nav.classList.contains('is-open')) return;
		open(false);
		btn.focus({ preventScroll: true });
	});
	q.addEventListener('input', () => {
		const t = norm(q.value);
		let n = 0;
		items.forEach((li) => {
			li.hidden = !li.dataset.q.includes(t);
			if (!li.hidden) n++;
		});
		$('[data-keep]', nav).hidden = !!t;
		$('[data-rk-none]', nav).hidden = n > 0;
	});
	q.addEventListener('keydown', (e) => {
		if (e.key !== 'Enter' || !q.value) return;
		const seen = items.filter((li) => !li.hidden);
		const a = seen.find((li) => norm(li.textContent).includes(norm(q.value))) || seen[0]; // its own name before another name
		if (a) $('a', a).click();
	});
	seen();
	watchKeyboard();
}

/** The page came from the device (or from «back») and the boards may have moved on: only what is different is put in, in place. */
async function newer(kept) {
	const root = $('[data-ranks]'), nav = $('[data-rk-pick]', root);
	if (nav.classList.contains('is-open') || nav.contains(document.activeElement)) return;
	try {
		const res = kept ? await caches.match(location.href.split('#')[0]) : await fetch(location.href, { cache: 'no-store' });
		const doc = new DOMParser().parseFromString(await res.text(), 'text/html'), next = doc.querySelector('[data-ranks]');
		if (!next || next.innerHTML === raw) return;
		root.innerHTML = next.innerHTML;
		draw(root);
	} catch (e) {
		/* the shown boards stay */
	}
}

let raw = ''; // as the server sent it
export function initRanks() {
	const root = $('[data-ranks]');
	draw(root);
	window.addEventListener('kmpr:acct-synced', () => place(root));
	window.addEventListener('kmpr:page-newer', () => newer(true));
	window.addEventListener('pageshow', (e) => e.persisted && newer(false));
}

function draw(root) {
	raw = root.innerHTML;
	faces(root);
	friends(root);
	picker();
	place(root);
	const more = $('[data-rk-more]');
	if (more) {
		const hold = $('[data-rk-hold]');
		hold.classList.add('is-cut');
		more.hidden = false;
		more.addEventListener('click', () => {
			hold.classList.remove('is-cut');
			more.remove();
			$('[data-more] a', hold).focus({ preventScroll: true });
		});
	}
}
