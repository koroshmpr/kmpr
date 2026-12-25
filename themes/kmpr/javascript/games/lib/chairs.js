/**
 * The four chairs of an online table before the start: opposite = partner, colours = teams (server: inc/games-chairs.php,
 * `view.state.chairs`). «حکم» and «پاسور» for four use it; another table for four needs the same view, tailwind/custom/games/chairs.css
 * (loaded on every games page) and `chairMove()` in its click handler.
 */
import { playerAvatar } from './match.js';
import { esc } from './util.js';

const TELL = {
	moved: (n) => `${n} با دعوت آمد و کنار دوستش نشست؛ جای تو عوض شد.`,
	taken: (n) => `روبه‌روی ${n} پر بود. از کسی که آنجاست بخواه جایش را با تو عوض کند.`,
	came: (n) => `${n} با دعوت تو آمد، ولی روبه‌رویت پر بود.`,
	yes: (n) => `${n} قبول کرد؛ جایتان عوض شد.`,
	no: (n) => `${n} این بار جایش را عوض نکرد.`,
};

/** Chairs seen from my place; `mid` = html in the middle of the table. */
export const chairsHtml = (v, mid = '') => {
	const x = v.state.chairs || {};
	const on = (seat) => v.players.find((p) => p.seat === seat);
	const name = (seat) => (on(seat) ? esc(on(seat).nick) : 'ربات');
	const open = !!(x.ask || x.sent);
	const left = (end) => Math.max(0, end - v.now).toFixed(1);
	const chair = (slot) => {
		const seat = (v.seat + slot) & 3;
		const p = on(seat);
		const role = slot === 2 ? 'یار تو' : 'حریف';
		const cls = `hk-chair hk-chair--${slot} is-t${slot & 1}`;
		if (!p) return `<button type="button" class="${cls} is-free" data-tb="seat" data-c="${seat}"><i aria-hidden="true">+</i><b>${slot === 2 ? 'یار تو: ربات' : 'اینجا می‌نشینم'}</b><small>${slot === 2 ? 'اینجا می‌نشینم' : 'حریف: ربات'}</small></button>`;
		const in_ = `${playerAvatar(slot ? p : 'me', 44)}<b>${esc(p.nick)}</b><small>${slot ? role : 'تو'}</small>`;
		if (slot === 0 || slot === 2) return `<div class="${cls}">${in_}</div>`;
		const asked = x.sent && x.sent.seat === seat;
		return `<button type="button" class="${cls} is-other" data-tb="seat" data-c="${seat}"${open ? ' disabled' : ''}>${in_}<em>${asked ? 'منتظر جوابش…' : 'جایمان را عوض کنیم'}</em></button>`;
	};
	const line = x.ask
		? `<div class="hk-swap is-ask" role="alert"><p><b>${esc(x.ask.nick)}</b> می‌خواهد جایش را با تو عوض کند. آن وقت یارت ${name(x.ask.seat ^ 2)} می‌شود.</p><button type="button" data-tb="swap" data-c="${x.ask.i}" data-y="1">باشه</button><button type="button" data-tb="swap" data-c="${x.ask.i}" data-y="0">نه</button></div>`
		: x.tell && TELL[x.tell.k]
			? `<p class="hk-swap" role="status" style="--left:${left(x.tell.end)}s">${TELL[x.tell.k](esc(x.tell.nick))}</p>`
			: '';
	return `<div class="hk-chairs" data-n="4">${[2, 1, 3, 0].map(chair).join('')}<span class="hk-chairs__mid" aria-hidden="true">${mid}</span></div>${line}`;
};

/** Button of the host, or why there is none. */
export const mixHtml = (v) =>
	!v.host || v.players.length < 2
		? ''
		: (v.state.chairs || {}).mix
			? '<button type="button" class="mxm-small" data-tb="mix">عوض کردن یارها</button>'
			: '<p class="mxm-sub">کسانی که با دعوت یا توافق یار شده‌اند، جدا نمی‌شوند.</p>';

/** Move for a pressed [data-tb], or null when it is not about chairs. */
export const chairMove = (d) => (d.tb === 'seat' ? { a: 'seat', c: Number(d.c) } : d.tb === 'swap' ? { a: 'swap', c: Number(d.c), y: Number(d.y) } : d.tb === 'mix' ? { a: 'mix' } : null);
