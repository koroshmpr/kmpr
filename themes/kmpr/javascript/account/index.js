/**
 * Visitor accounts — entry (IIFE bundle public/js/account.js, loaded in <head> with defer when the
 * dashboard switch is on). Sync runs first, before the games module reads the arcade profile.
 */
import { C, bootSync } from './sync.js';
import { openAuth, renderPage, logout, sure, esc } from './ui.js';
import { initFriends } from './friends.js';
import { initShopRequests } from './shop.js';
import { initLink, show, enter, carry, known } from './link.js';
import { toast } from './toast.js';

if (C.rest) {
	window.addEventListener('kmpr:signed-out', (e) => toast(`از حسابت بیرون آمده‌ای${e.detail.name ? `، <bdi>${esc(e.detail.name)}</bdi>` : ''}. وارد شو تا رکوردهایت مثل قبل یکی بمانند.`, [{ label: 'ورود', run: () => openAuth('login') }, { label: 'بعداً', ghost: true }]));
	bootSync();
	document.addEventListener('click', (e) => {
		const t = e.target.closest('[data-acct-open]');
		if (!t || (C.user && !C.user.light)) return;
		e.preventDefault();
		openAuth(t.dataset.acctOpen === 'register' ? 'register' : 'login');
	});
	const ready = () => {
		const page = document.querySelector('[data-acct-page]');
		if (page) {
			renderPage(page);
			initShopRequests(page); // «درخواست‌های خرید من» (signed-in + shop on only)
		}
		initFriends();
		window.kmprAccounts = { open: openAuth, logout, sure, link: (what) => (what === 'show' ? show() : enter()), carry, known, toast, get user() { return C.user; } };
		initLink();
	};
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
	else ready();
}
