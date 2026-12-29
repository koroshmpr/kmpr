/**
 * Karcade app layer: service worker (scope /games/), update toast, install encouragement
 * (one line with one button for phones, `offer()`; beforeinstallprompt + iOS sheet), app-bar back button, standalone tweaks, hover/touch prefetch.
 */
import { esc, reducedMotion } from './lib/util.js';
import { step, watchGoing } from './lib/going.js';
import { reloadOnce } from '../fresh.js';
import { store } from './lib/store.js';
import { online } from './lib/api.js';
import { avatarSvg, AVATARS, AVATAR_HUES } from './lib/avatar.js';
import { waitingBadge } from './lib/waiting.js';
import { suggestNicknames } from './lib/nicknames.js';
import { howBibo } from './lib/how-bibo.js';
import { ready as myCode } from './lib/share.js';
import { claimName, freeNamesHtml, nameNews } from './lib/identity.js';
import { gentle } from './lib/windows.js';

const BASE = (() => {
	const m = location.pathname.match(/^(.*?\/games\/)/);
	return m ? m[1] : '/games/';
})();
const REST = ((window.kmprGames || {}).rest || '/wp-json/kmpr/v1/games').replace(/\/$/, '');
const KEY = 'kmpr_pwa';
const DAY = 86400000;
const GAP = [0, 3, 7, 14, 30]; // days until the next offer, after so many times «بعداً»
const html = document.documentElement;

const mm = (q) => window.matchMedia && window.matchMedia(q).matches;
export const isStandalone = () => mm('(display-mode: standalone)') || mm('(display-mode: window-controls-overlay)') || mm('(display-mode: fullscreen)') || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const read = () => {
	try {
		return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
	} catch (e) {
		return {};
	}
};
const write = (d) => {
	try {
		localStorage.setItem(KEY, JSON.stringify(d));
	} catch (e) {
		/* ignore */
	}
};
const stat = (event, extra = {}) => {
	try {
		fetch(`${REST}/pwa-stat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event, ...extra }), keepalive: true }).catch(() => {});
	} catch (e) {
		/* ignore */
	}
};

const ICON = (window.kmprGames || {}).appIcon || '';
const SHARE_SVG = '<svg width="22" height="22" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/></svg>';
const PLUS_SVG = '<svg width="22" height="22" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';

let deferred = null;
let shownThisSession = false;

/* ---------------- in-app browsers (Instagram, Facebook, Threads, Telegram …): nothing can be installed from there ---------------- */
const UA = navigator.userAgent;
const isAndroid = () => /android/i.test(UA);
export const isInApp = () => !isStandalone() && (/Instagram|FBAN|FBAV|FB_IAB|Barcelona|Telegram-Android/i.test(UA) || (isAndroid() && /; wv\)/.test(UA)) || (isIOS() && !/safari/i.test(UA)));

/** This page's address without the share ids (utm_* stays: the source must survive the hand-over), with the flag that opens the install guide in the real browser. */
function installUrl() {
	const u = new URL(location.href);
	[...u.searchParams.keys()].forEach((k) => /^(fbclid|igsh|ig_)/i.test(k) && u.searchParams.delete(k));
	u.searchParams.set('install', '1');
	if (ticket) u.searchParams.set('carry', ticket);
	u.hash = '';
	return u;
}
/** The player comes along to the browser (or the app on an iPhone's home screen): javascript/account/link.js, inc/player-link.php. */
let ticket = '';
const packUp = async () => (ticket = window.kmprAccounts && window.kmprAccounts.carry ? await window.kmprAccounts.carry().catch(() => '') : '');

/** Hands the page to the phone's own browser. Resolves true when this page went to the background. */
function openOutside() {
	const u = installUrl();
	const rest = u.host + u.pathname + u.search;
	const scheme = u.protocol.replace(':', '');
	const a = document.createElement('a');
	a.href = isAndroid() ? `intent://${rest}#Intent;scheme=${scheme};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end` : `x-safari-${scheme}://${rest}`;
	a.dataset.outside = '';
	document.body.appendChild(a);
	return new Promise((resolve) => {
		let left = false;
		const gone = () => (left = left || document.hidden);
		document.addEventListener('visibilitychange', gone);
		window.addEventListener('pagehide', gone);
		a.click();
		a.remove();
		setTimeout(() => {
			document.removeEventListener('visibilitychange', gone);
			window.removeEventListener('pagehide', gone);
			resolve(left || document.hidden);
		}, 1600);
	});
}

async function copyText(text) {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch (e) {
		const t = document.createElement('textarea');
		t.value = text;
		t.style.cssText = 'position:fixed;top:0;opacity:0';
		document.body.appendChild(t);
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

/** Which link brought this visitor (utm_*, or Instagram itself): kept once, counted once a day (inc/games-source.php). */
function noteSource(d) {
	const q = new URLSearchParams(location.search);
	const part = (k) => (q.get('utm_' + k) || '').replace(/\//g, '-');
	let src = part('source') ? [part('source'), part('medium'), part('campaign')].join('/').replace(/\/+$/, '') : '';
	if (!src && (/Instagram|Barcelona/i.test(UA) || /(^|\.)instagram\.com$/.test(document.referrer ? new URL(document.referrer).hostname : ''))) src = 'instagram';
	if (!src) return;
	const by = part('source') === 'friend' && /^[0-9a-f]{10}$/.test(q.get('utm_content') || '') ? q.get('utm_content') : ''; // who sent the game (lib/share.js)
	const note = (x) => {
		if (!x.src) Object.assign(x, { src: src.slice(0, 100), by });
		const key = src + by + new Date().toDateString();
		if (x.srcDay === key) return;
		x.srcDay = key;
		stat(q.has('install') && !isInApp() ? 'src_browser' : 'src', by ? { src, by } : { src });
	};
	if (!by) return note(d);
	myCode.then((me) => { // the sender's own look at the link is no visit
		if (me === by) return;
		const x = read();
		note(x);
		write(x);
	});
}

/* ---------------- install sheet ---------------- */
const DOTS_SVG = '<svg width="22" height="22" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
const OUT_SVG = '<svg width="22" height="22" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/></svg>';
const OK_SVG = '<svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const steps = (list) => `<ol class="pwa-steps">${list.map(([text, icon], i) => `<li><span class="pwa-steps__n">${(i + 1).toLocaleString('fa-IR')}</span><span>${text}</span><span class="pwa-steps__i">${icon}</span></li>`).join('')}</ol>`;
const perksHTML = () => `<ul class="pwa-perks">${['آیکون Karcade کنار بقیه اپ‌ها', 'تمام‌صفحه، بدون نوار مرورگر', 'بازی‌های تک‌نفره بدون اینترنت هم باز می‌شوند'].map((p) => `<li><span aria-hidden="true">${OK_SVG}</span>${esc(p)}</li>`).join('')}</ul>`;

function iosSteps() {
	const v = Number((UA.match(/Version\/(\d+)/) || [])[1] || 0);
	const share = /crios|fxios|edgios/i.test(UA)
		? 'در نوار آدرس روی دکمه <b>اشتراک‌گذاری</b> بزنید'
		: v >= 26
			? 'در نوار پایین سافاری روی <b>•••</b> و بعد <b>Share</b> (اشتراک‌گذاری) بزنید'
			: 'در نوار سافاری روی دکمه <b>اشتراک‌گذاری</b> بزنید';
	return steps([
		[share, SHARE_SVG],
		['فهرست را پایین بکشید و <b>Add to Home Screen</b> (افزودن به صفحه اصلی) را بزنید', PLUS_SVG],
		['بالای صفحه روی <b>Add</b> بزنید؛ آیکون Karcade کنار بقیه اپ‌ها می‌نشیند', OK_SVG],
	]);
}

const inAppSteps = () =>
	steps([
		['بالای صفحه روی <b>سه نقطه</b> بزنید', DOTS_SVG],
		['گزینه <b>Open in external browser</b> (باز کردن در مرورگر) را انتخاب کنید', OUT_SVG],
	]);

const VIEWS = {
	inapp: () => ({
		sub: 'از داخل این برنامه نصب نمی‌شود؛ اول در مرورگر گوشی بازش کنید',
		body: `${isIOS() ? inAppSteps() : perksHTML()}
			<p class="pwa-text" data-pwa-msg aria-live="polite" hidden></p>
			<button type="button" class="pwa-btn" data-pwa="outside">${isIOS() ? 'باز کردن در سافاری' : 'باز کردن در مرورگر و نصب'}</button>
			<div class="pwa-actions pwa-actions--even"><button type="button" class="pwa-btn pwa-btn--ghost" data-pwa="copy">کپی آدرس</button><button type="button" class="pwa-btn pwa-btn--ghost" data-pwa="later">همین‌جا بازی می‌کنم</button></div>`,
	}),
	ios: () => ({
		sub: 'روی آیفون و آیپد در سه قدم',
		body: `${iosSteps()}<div class="pwa-actions"><button type="button" class="pwa-btn pwa-btn--ghost" data-pwa="have">نصبش کرده‌ام</button><button type="button" class="pwa-btn" data-pwa="close">باشه</button></div>`,
	}),
	manual: () => ({
		sub: 'با دو لمس از منوی مرورگر',
		body: `${
			isAndroid()
				? steps([
						[/samsungbrowser/i.test(UA) ? 'منوی مرورگر را از <b>پایین صفحه</b> باز کنید' : 'منوی <b>سه نقطه</b> مرورگر را باز کنید', DOTS_SVG],
						['گزینه <b>Install app</b> یا <b>Add to Home screen</b> (افزودن به صفحه اصلی) را بزنید', PLUS_SVG],
					])
				: '<p class="pwa-text">مرورگر شما دکمه نصب مستقیم ندارد؛ از منوی مرورگر گزینه «Install app» یا «Add to Home screen» را بزنید.</p>'
		}<div class="pwa-actions"><button type="button" class="pwa-btn" data-pwa="close">باشه</button></div>`,
	}),
	prompt: () => ({
		sub: 'رایگان و سبک؛ با یک لمس',
		body: `${perksHTML()}<div class="pwa-actions"><button type="button" class="pwa-btn pwa-btn--ghost" data-pwa="later">بعداً</button><button type="button" class="pwa-btn" data-pwa="install">نصب اپ</button></div>`,
	}),
};

let current = null; // the open sheet: { kind, view(kind) }

const snooze = (days) => {
	const d = read();
	d.snooze = Date.now() + days * DAY;
	write(d);
};
/** «بعداً»: 3 days, then 7, 14 and every 30. */
const refused = () => {
	const d = read();
	d.no = Math.min((d.no || 0) + 1, GAP.length - 1);
	write(d);
	snooze(GAP[d.no]);
};

/** The phone's own question. Called from a tap. */
async function systemPrompt() {
	const ev = deferred;
	deferred = null;
	ev.prompt();
	const choice = await ev.userChoice.catch(() => ({ outcome: 'dismissed' }));
	stat(choice.outcome === 'accepted' ? 'accepted' : 'dismissed');
	if (choice.outcome !== 'accepted') refused();
	syncButtons();
}

/** Opens a sheet; the promise resolves when it closes. */
function sheet(kind) {
	document.querySelector('[data-pwa-sheet]')?.remove();
	const el = document.createElement('div');
	el.className = 'pwa-sheet';
	el.innerHTML = `<div class="pwa-sheet__backdrop" data-pwa="later"></div>
		<div class="pwa-point" aria-hidden="true"><svg width="44" height="56" viewBox="0 0 44 56" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 52C8 32 16 16 33 7"/><path d="M20 5l14 1-2 14"/></svg></div>
		<section class="pwa-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="pwa-title" tabindex="-1">
			<span class="pwa-sheet__grip" aria-hidden="true"></span>
			<div class="pwa-head">
				${ICON ? `<img src="${esc(ICON)}" width="56" height="56" alt="" class="pwa-head__icon">` : ''}
				<div><p id="pwa-title" class="pwa-head__title">Karcade را مثل یک اپ نصب کنید</p><p class="pwa-head__sub" data-pwa-sub></p></div>
			</div>
			<div class="pwa-body" data-pwa-body></div>
		</section>`;
	const view = (k) => {
		const v = VIEWS[k]();
		if (current) current.kind = k;
		el.setAttribute('data-pwa-sheet', k);
		el.querySelector('[data-pwa-sub]').textContent = v.sub;
		el.querySelector('[data-pwa-body]').innerHTML = v.body;
		el.classList.toggle('is-pointing', k === 'inapp' && isIOS());
	};
	current = { kind, view };
	view(kind);
	document.body.appendChild(el);
	requestAnimationFrame(() => el.classList.add('is-open'));
	el.querySelector('.pwa-sheet__panel').focus({ preventScroll: true });
	if (kind === 'ios') {
		stat('ios_sheet');
		// an iPhone keeps the app's storage apart from Safari's: its first start brings the ticket (the start address of the manifest)
		packUp().then((t) => {
			const m = t && document.querySelector('link[rel="manifest"]');
			if (m) m.href = `${m.href.split('?')[0]}?carry=${t}`;
		});
	}
	if (kind === 'inapp') {
		stat('inapp');
		packUp().then((t) => t && new URLSearchParams(location.search).has('install') && history.replaceState(history.state, '', installUrl().href)); // the app's own «open in browser» takes the address
	}

	return new Promise((resolve) => {
		const close = () => {
			if (!current || current.view !== view) return;
			current = null;
			el.classList.remove('is-open');
			setTimeout(() => el.remove(), 300);
			resolve();
		};
		current.close = close;
		const later = () => {
			if (kind === 'inapp') snooze(1);
			else {
				refused();
				stat('dismissed');
			}
			close();
		};
		el.addEventListener('click', async (e) => {
			const b = e.target.closest('[data-pwa]');
			if (!b) return;
			const act = b.dataset.pwa;
			const msg = el.querySelector('[data-pwa-msg]');
			const say = (t) => {
				if (!msg) return;
				msg.hidden = false;
				msg.innerHTML = t;
			};
			if (act === 'later') later();
			else if (act === 'close') {
				if (kind === 'ios' || kind === 'manual') snooze(GAP[2]); // gone to the browser's menu: whether it is there now, nobody tells us
				close();
			} else if (act === 'have') {
				write({ ...read(), installed: true });
				close();
				syncButtons();
			} else if (act === 'copy') {
				say((await copyText(installUrl().href)) ? 'آدرس کپی شد؛ مرورگر گوشی را باز کنید و آن را در نوار آدرس بچسبانید.' : `این آدرس را در مرورگر گوشی باز کنید: <b dir="ltr">${esc(location.host)}/games</b>`);
			} else if (act === 'outside') {
				stat('inapp_open');
				if (await openOutside()) return;
				// The host app blocked the hand-over: point at its own menu.
				if (!isIOS() && !el.querySelector('.pwa-steps')) el.querySelector('.pwa-perks')?.insertAdjacentHTML('afterend', inAppSteps());
				el.querySelector('.pwa-perks')?.remove();
				el.classList.add('is-pointing', 'is-stuck');
				say('خودکار باز نشد؛ همین دو قدم بالا را بزنید.');
			} else if (act === 'install' && deferred) {
				await systemPrompt();
				close();
			}
		});
		el.addEventListener('keydown', (e) => e.key === 'Escape' && later());
	});
}

/**
 * First thing on the page, before the nickname question:
 * - inside Instagram & co.: offer to open the page in the phone's own browser;
 * - arrived there with ?install=1: offer the installation itself.
 */
async function firstSheet() {
	const q = new URLSearchParams(location.search);
	const arrived = q.has('install');
	const inApp = isInApp();
	// In the app's browser the flag stays in the address, so its own «open in browser» carries it along.
	if (arrived && !inApp) {
		q.delete('install');
		const s = q.toString();
		history.replaceState(history.state, '', location.pathname + (s ? `?${s}` : '') + location.hash);
	}
	if ((window.kmprGames || {}).installOffer === '0' || isStandalone()) return;
	// Invitations go straight to the game.
	if (q.has('room') || q.has('create')) return;
	if (inApp) {
		if ((read().snooze || 0) > Date.now()) return;
		history.replaceState(history.state, '', installUrl().href);
		await sheet('inapp');
		return;
	}
	if (!arrived || read().installed) return;
	stat('arrive');
	shownThisSession = true;
	if (isIOS()) return void (await sheet('ios'));
	for (let i = 0; i < 12 && !deferred; i++) await new Promise((r) => setTimeout(r, 100));
	// Chrome may allow the one-tap button only later; the open guide then turns into it by itself.
	await sheet(deferred ? 'prompt' : 'manual');
}

function installedToast() {
	const t = document.createElement('div');
	t.className = 'pwa-update pwa-update--ok';
	t.setAttribute('role', 'status');
	t.innerHTML = `${OK_SVG}<span>نصب شد؛ Karcade روی صفحه اصلی گوشی است</span>`;
	document.body.appendChild(t);
	setTimeout(() => t.remove(), 5000);
}

const installable = () => !isStandalone() && !read().installed && (deferred || isIOS() || isInApp());

function syncButtons() {
	const can = installable();
	document.querySelectorAll('[data-gh-install-menu]').forEach((b) => (b.hidden = !can));
}

function openInstall() {
	if (isInApp()) sheet('inapp');
	else if (deferred) sheet('prompt');
	else if (isIOS()) sheet('ios');
	else sheet('manual');
}

/* ---------------- the offer: one line at the bottom, one button ---------------- */
/** Firefox and others on Android have no install button of their own: they get the two steps. */
const byHand = () => isAndroid() && /firefox|fxios|opr\//i.test(UA) && !isInApp();
const phone = () => isIOS() || isAndroid();
/** Something else has the floor: a game, a dialog, another message, the name question. */
const taken = () => {
	const st = document.querySelector('[data-game-shell]')?.dataset.state, start = document.querySelector('.gst__go')?.getBoundingClientRect();
	if (start && start.top < innerHeight && start.bottom > innerHeight - 180) return true; // low screen: the line would lie on the start button
	return document.hidden || html.classList.contains('game-focus') || (st && st !== 'idle') || !store.player.nickname || current || document.querySelector('dialog[open], .ka-toast, .ka-iv, .pwa-update, .kc-parade__say:not([hidden]), :popover-open, [data-gh-more][open]');
};

let waiting = 0;
/** Visitors in a phone's browser: after some quiet seconds, once a visit, until it is installed. */
function maybeEncourage() {
	const q = new URLSearchParams(location.search);
	if (waiting || shownThisSession || (window.kmprGames || {}).installOffer === '0' || q.has('room') || q.has('create')) return;
	if (document.querySelector('[data-bibo-world], .ks')) return; // his house and the support page
	let calm = 0;
	const stop = () => {
		clearInterval(waiting);
		waiting = 0;
	};
	waiting = setInterval(() => {
		const d = read();
		if (shownThisSession || isStandalone() || d.installed || isInApp() || !phone() || sessionStorage.getItem('kmpr_pwa_offer') || (d.snooze || 0) > Date.now()) return stop();
		calm = taken() || !(deferred || isIOS() || byHand()) ? 0 : calm + 1;
		if (calm < 6) return;
		stop();
		offer();
	}, 1000);
}

function offer() {
	shownThisSession = true;
	sessionStorage.setItem('kmpr_pwa_offer', '1');
	stat('offer');
	const el = document.createElement('aside');
	el.className = 'pwa-offer';
	el.setAttribute('data-pwa-offer', '');
	el.setAttribute('aria-label', 'نصب اپ Karcade');
	el.innerHTML = `${ICON ? `<img src="${esc(ICON)}" width="48" height="48" alt="">` : ''}
		<p><b>مثل اپ داشته باشش</b><span>${isIOS() ? 'Karcade تمام‌صفحه، در سه قدم' : 'Karcade تمام‌صفحه و سبک'}</span></p>
		<button type="button" class="pwa-btn" data-yes>${deferred ? 'نصب' : 'چطور؟'}</button>
		<button type="button" class="pwa-offer__x" data-no aria-label="بعداً"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`;
	const gone = () => {
		el.classList.add('is-out');
		setTimeout(() => el.remove(), 260);
	};
	el.addEventListener('click', (e) => {
		if (e.target.closest('[data-yes]')) {
			if (deferred) systemPrompt(); // straight away: the phone only listens inside the tap
			else sheet(isIOS() ? 'ios' : 'manual');
			gone();
		} else if (e.target.closest('[data-no]')) {
			refused();
			stat('dismissed');
			gone();
		}
	});
	document.body.appendChild(el);
	// a game starts: out of the way, and it counts as seen for this visit only
	window.addEventListener('kmpr:focus-change', (e) => e.detail.active && gone());
	window.addEventListener('appinstalled', gone);
}

/* ---------------- service worker ---------------- */
const SEEN = 'kmpr_sw_note';
/** The worker that waits right now: after two releases in a row the one we first saw is already gone and would never answer. */
async function applyUpdate(reg) {
	window.__kmprReload = true;
	(reg.waiting || reg.installing)?.postMessage({ type: 'SKIP_WAITING' });
	setTimeout(() => window.__kmprReload && location.reload(), 2500); // never leave the button hanging
}
function updateToast(reg) {
	if (document.querySelector('[data-pwa-update]') || document.documentElement.classList.contains('game-focus')) return;
	try {
		if (Date.now() - Number(localStorage.getItem(SEEN) || 0) < 864e5) return; // at most once a day
		localStorage.setItem(SEEN, String(Date.now()));
	} catch (e) {
		/* private mode */
	}
	const t = document.createElement('div');
	t.className = 'pwa-update';
	t.setAttribute('data-pwa-update', '');
	t.setAttribute('role', 'status');
	t.innerHTML = '<i aria-hidden="true"></i><span>نسخه تازه رسید</span><button type="button" class="pwa-btn pwa-btn--sm" data-go>بروزرسانی</button><button type="button" class="pwa-update__x" aria-label="بعداً"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>';
	t.querySelector('[data-go]').addEventListener('click', (e) => {
		t.classList.add('is-busy');
		t.querySelector('span').textContent = 'در حال تازه کردن…';
		e.currentTarget.disabled = true;
		applyUpdate(reg);
	});
	t.querySelector('.pwa-update__x').addEventListener('click', () => {
		t.classList.add('is-out');
		setTimeout(() => t.remove(), 260);
	});
	document.body.appendChild(t);
}

/**
 * A page that has just loaded already has the new files (their URLs carry the version), so a waiting worker takes over
 * silently. The notice is only for a page that has been open for a while (the installed app), and never during a game.
 */
function registerSW() {
	if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
	const opened = Date.now();
	navigator.serviceWorker
		.register(`${BASE}sw.js`, { scope: BASE })
		.then((reg) => {
			const ready = () => {
				if (!reg.waiting || !navigator.serviceWorker.controller) return;
				if (Date.now() - opened < 6e5) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
				else updateToast(reg);
			};
			ready();
			reg.addEventListener('updatefound', () => {
				const w = reg.installing;
				w && w.addEventListener('statechange', () => w.state === 'installed' && setTimeout(ready, 50));
			});
		})
		.catch(() => {});
	navigator.serviceWorker.addEventListener('controllerchange', () => {
		if (window.__kmprReload) {
			window.__kmprReload = false;
			location.reload();
		}
	});
}

/* ---------------- app navigation ---------------- */
function appNav() {
	// In-app history depth (game-center pages only).
	let depth = 0;
	try {
		const ref = document.referrer ? new URL(document.referrer) : null;
		const inApp = ref && ref.origin === location.origin && ref.pathname.startsWith(BASE);
		depth = inApp ? Number(sessionStorage.getItem('kmpr_app_depth') || 0) + 1 : 0;
		if (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]?.type === 'back_forward') depth = Math.max(0, depth - 2);
		sessionStorage.setItem('kmpr_app_depth', String(depth));
	} catch (e) {
		/* ignore */
	}
	document.querySelectorAll('[data-gh-appback]').forEach((b) =>
		// A link to the game center. Coming from there: a real «back», which keeps its tab and scroll position.
		b.addEventListener('click', (e) => {
			let hub = false;
			try {
				const r = new URL(document.referrer);
				hub = r.origin === location.origin && r.pathname === new URL(b.href).pathname;
			} catch (err) {
				/* opened directly */
			}
			if (!hub || depth < 1 || e.metaKey || e.ctrlKey || e.shiftKey) return;
			e.preventDefault();
			step(b);
			history.go(-1 - ((history.state && history.state.me) || 0)); // past the sections opened on «پروفایل من»
			setTimeout(() => document.visibilityState === 'visible' && (location.href = b.href), 900); // the page only stepped back inside itself
		})
	);
	// Overflow menu: close on outside click / Esc.
	const more = document.querySelector('[data-gh-more]');
	let fold = () => {};
	if (more) {
		fold = () => {
			if (!more.open || more.classList.contains('is-closing')) return;
			more.classList.add('is-closing');
			setTimeout(() => {
				more.open = false;
				more.classList.remove('is-closing');
			}, reducedMotion() ? 0 : 130);
		};
		more.querySelector('summary').addEventListener('click', (e) => {
			if (!more.open) return;
			e.preventDefault();
			fold();
		});
		document.addEventListener('click', (e) => !more.contains(e.target) && fold());
		document.addEventListener('keydown', (e) => e.key === 'Escape' && fold());
		// Any choice closes the menu (sound stays open: it shows its new state).
		more.addEventListener('click', (e) => e.target.closest('.gh__menu a, .gh__menu button') && !e.target.closest('[data-keep]') && fold());
	}
	// Guide popover (single game page): opened from the dock, the ⋮ menu and the shell's bottom bar.
	const how = document.getElementById('gs-how');
	howBibo();
	document.querySelectorAll('[data-gh-how]').forEach((b) => {
		if (!how || !how.showPopover) b.hidden = true;
		else b.addEventListener('click', () => how.showPopover());
	});
	document.querySelectorAll('[data-gh-install-menu]').forEach((b) =>
		b.addEventListener('click', () => {
			fold();
			openInstall();
		})
	);
	window.addEventListener('kmpr:install-guide', openInstall); // an iPhone hears of invitations only as an installed app (account/push.js)
	// Installed app: links leaving the game center open in the browser instead of the app window.
	document.addEventListener('click', (e) => {
		if (!isStandalone() || e.defaultPrevented) return;
		const a = e.target.closest('a[href]');
		if (!a || a.target === '_blank') return;
		const u = new URL(a.href, location.href);
		if (u.origin === location.origin && u.pathname.startsWith(BASE)) return;
		if (!/^https?:$/.test(u.protocol)) return;
		e.preventDefault();
		window.open(u.href, '_blank', 'noopener');
	});
}

/* ---------------- prefetch ---------------- */
function prefetch() {
	const done = new Set([location.pathname]);
	const go = (e) => {
		const a = e.target.closest && e.target.closest('a[href]');
		if (!a) return;
		const u = new URL(a.href, location.href);
		if (u.origin !== location.origin || !u.pathname.startsWith(BASE) || done.has(u.pathname) || u.pathname.endsWith('.js')) return;
		done.add(u.pathname);
		const l = document.createElement('link');
		l.rel = 'prefetch';
		l.href = u.pathname;
		l.as = 'document';
		document.head.appendChild(l);
	};
	document.addEventListener('pointerover', go, { passive: true });
	document.addEventListener('touchstart', go, { passive: true });
}

/** Scripts and styles of this page: the service worker keeps them, so this game opens without a connection too. */
const ownFiles = () => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.startsWith(location.origin) && /\/public\/(js|css)\//.test(n));

/* ---------------- tabs kept on the device (public/js/arcade-sw.js) ---------------- */
function keptPages() {
	if (!('serviceWorker' in navigator)) return;
	const sw = navigator.serviceWorker, t0 = Date.now();
	let touched = false;
	['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((t) => window.addEventListener(t, () => (touched = true), { once: true, passive: true, capture: true }));
	sw.addEventListener('message', (e) => {
		const type = e.data && e.data.type;
		if (type === 'kc-other' && Date.now() - t0 < 12000 && !document.querySelector('[data-game-shell]')) location.reload(); // signed in or out meanwhile: this copy is somebody else's
		if (type === 'kc-newer') window.dispatchEvent(new Event('kmpr:page-newer'));
		// the copy shown is older than the last change on the site: take the new one, as long as nobody has started doing something here
		if (type === 'kc-changed' && !touched && Date.now() - t0 < 12000) reloadOnce(String(e.data.stamp || ''));
	});
	sw.startMessages && sw.startMessages();
	// the other tabs come to the device while nothing else happens
	const warm = () => sw.ready.then((reg) => reg.active && !(navigator.connection && navigator.connection.saveData) && reg.active.postMessage({ type: 'WARM', at: location.pathname, files: ownFiles() }));
	const later = () => setTimeout(() => (window.requestIdleCallback || setTimeout)(warm), 2500);
	if (document.readyState === 'complete') later();
	else window.addEventListener('load', later, { once: true });
}

/* ---------------- device player: ask a nickname once, then keep it on this device ---------------- */
async function devicePlayer() {
	const startPresence = () => {
		const shell = document.querySelector('[data-game-shell]');
		const where = shell ? shell.dataset.engine : 'hub';
		let t = 0;
		const busy = () => shell && !['idle', 'over', 'loading', 'error'].includes(shell.dataset.state);
		const inLobby = () => !shell && document.querySelector('[data-pane="lobby"]:not([hidden])');
		waitingBadge({ busy, inLobby });
		const beat = async () => {
			clearTimeout(t);
			if (document.hidden) return;
			const p = store.player;
			try {
				const res = await online.presence({ player_id: p.id, nickname: p.nickname, avatar: p.avatar || {}, where, env: envInfo() });
				if (res && res.ok) {
					if (p.id === store.player.id) nameNews(res.name, busy());
					window.kmprPresence = res;
					window.dispatchEvent(new CustomEvent('kmpr:presence', { detail: res }));
					document.querySelectorAll('.gh__nav [data-online-count], .gdock [data-online-count]').forEach((el) => {
						el.textContent = Number(res.count || 0).toLocaleString('fa-IR');
						el.hidden = false;
					});
					if (where !== 'hub') {
						const n = (res.online || []).filter((u) => u.where === where).length;
						document.querySelectorAll('[data-here]').forEach((el) => (el.textContent = n.toLocaleString('fa-IR')));
						document.querySelectorAll('[data-here-wrap]').forEach((el) => {
							el.hidden = n < 1;
							el.parentElement.classList.toggle('is-here', n > 0);
						});
					}
				}
			} catch (e) {
				/* offline: ignore */
			}
			clearTimeout(t); // a call that overlapped this one
			t = setTimeout(beat, inLobby() ? 5000 : busy() ? 25000 : 12000);
		};
		document.addEventListener('visibilitychange', () => !document.hidden && beat());
		window.addEventListener('kmpr:lobby-open', beat);
		window.addEventListener('pageshow', (e) => e.persisted && beat());
		window.addEventListener('pagehide', () => online.bye({ player_id: store.player.id, where, bye: 1 })); // gone from the list at once
		beat();
	};
	if (store.player.nickname) return startPresence();
	if (document.querySelector('.ks')) return; // support page: no name question over it
	// Safari forgets a page after seven days, the server does not: whoever played here before is not asked again
	const back = window.kmprAccounts && window.kmprAccounts.known ? await Promise.race([window.kmprAccounts.known().catch(() => false), new Promise((r) => setTimeout(r, 2500, false))]) : false;
	if (back) return store.player.nickname ? startPresence() : undefined;

	// Five faces to start with, not always the same ones; all 48 are in the profile.
	const mix = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
	const hues = mix(AVATAR_HUES), first = mix(AVATARS).slice(0, 5).map((x, i) => ({ ...x, hue: hues[i].h }));
	let av = { style: first[0].id, hue: first[0].hue };
	const d = document.createElement('dialog');
	d.className = 'gc-hello';
	d.setAttribute('aria-labelledby', 'gc-hello-t');
	const avatars = () => first.map((x) => `<button type="button" class="gc-hello__av" data-st="${x.id}" data-hue="${x.hue}" aria-pressed="${String(x.id === av.style)}" aria-label="${esc(x.label)}">${avatarSvg('', { style: x.id, hue: x.hue }, 48)}</button>`).join('');
	// Quick: one line, a few ready-made names (tap = done), avatar optional. Logged-in players never see this
	// (account.js has already set the account name before this module runs).
	const sug = suggestNicknames(3);
	d.innerHTML = `<form method="dialog" class="gc-hello__card">
		<h2 id="gc-hello-t" class="gc-hello__t" tabindex="-1" autofocus>اسمت توی بازی‌ها چی باشه؟</h2>
		<p class="gc-hello__x">در جدول امتیازها و لابی با همین اسم دیده می‌شوی.</p>
		<div class="gc-hello__row">
			<input class="gc-hello__in" name="nick" maxlength="24" required autocomplete="nickname" enterkeyhint="go" placeholder="اسم یا لقب" aria-labelledby="gc-hello-t">
			<button type="submit" class="gc-hello__go">بزن بریم</button>
		</div>
		<p class="gc-hello__err" data-err aria-live="polite"></p>
		<div class="gc-hello__sug" data-sug><span>یا یکی از این‌ها:</span>${sug.map((n) => `<button type="button" data-nick="${esc(n)}">${esc(n)}</button>`).join('')}</div>
		<div class="gc-hello__avs" data-avs role="group" aria-label="عکس پروفایل">${avatars()}</div>
		${window.kmprAccount && !window.kmprAccount.user ? '<p class="gc-hello__acct"><span>قبلاً بازی کرده‌ای؟</span> <button type="button" data-acct-link="enter">کد دارم</button> <button type="button" data-acct-open>ورود با ایمیل</button></p>' : ''}
	</form>`;
	document.body.appendChild(d);
	gentle(d, { esc: false }).addEventListener('close', () => d.remove());
	d.addEventListener('cancel', (e) => e.preventDefault()); // nickname is required once
	d.querySelector('[data-avs]').addEventListener('click', (e) => {
		const b = e.target.closest('[data-st]');
		if (!b) return;
		av = { style: b.dataset.st, hue: Number(b.dataset.hue) };
		d.querySelectorAll('[data-st]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
	});
	d.querySelector('[data-sug]').addEventListener('click', (e) => {
		const b = e.target.closest('[data-nick]');
		if (!b) return;
		d.querySelector('input').value = b.dataset.nick;
		d.querySelector('form').requestSubmit();
	});
	d.querySelector('form').addEventListener('submit', async (e) => {
		e.preventDefault();
		const go = d.querySelector('[type=submit]'), err = d.querySelector('[data-err]');
		const nick = d.querySelector('input').value.trim().replace(/\s+/g, ' ').slice(0, 24);
		if (nick.length < 2) return void (err.textContent = 'حداقل دو حرف بنویس.');
		if (go.disabled) return;
		go.disabled = true;
		const r = await claimName(nick, av);
		go.disabled = false;
		if (!r.ok) {
			err.textContent = r.message;
			d.querySelector('[data-sug]').innerHTML = freeNamesHtml(r.suggest);
			return;
		}
		d.close();
		startPresence();
	});
	d.showModal();
	if (mm('(pointer: fine)')) setTimeout(() => d.querySelector('input').focus(), 50); // phones: no keyboard before the player asks for it
}

/** Device hints for the owner's player stats (no questions asked): time zone, installed app, iPad-as-Mac. */
function envInfo() {
	let tz = '';
	try {
		tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
	} catch (e) {
		/* old browser */
	}
	return { tz, src: read().src || '', by: read().by || '', app: isStandalone() ? 1 : 0, touch: navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent) ? 1 : 0 };
}

export function initPwa() {
	if (html.dataset.pwaReady) return;
	html.dataset.pwaReady = '1';
	html.classList.toggle('is-standalone', isStandalone());
	// Refresh (installed app has no browser reload button): check for a new SW version, then reload.
	document.querySelectorAll('[data-gh-reload]').forEach((btn) => btn.addEventListener('click', async () => {
		btn.classList.add('is-spinning');
		btn.disabled = true;
		try {
			const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration('/games/') : null;
			if (reg) await Promise.race([reg.update(), new Promise((r) => setTimeout(r, 1500))]);
		} catch (e) { /* offline or no SW: just reload */ }
		location.reload();
	}));
	const d = read();
	if (isStandalone() && !d.installed) {
		d.installed = true;
	}
	noteSource(d);
	write(d);

	window.addEventListener('beforeinstallprompt', (e) => {
		e.preventDefault();
		deferred = e;
		const x = read();
		if (x.installed) write({ ...x, installed: false }); // the browser only offers what is not installed: it was removed
		if (!sessionStorage.getItem('kmpr_pwa_prompted')) {
			sessionStorage.setItem('kmpr_pwa_prompted', '1');
			stat('prompt');
		}
		syncButtons();
		if (current && current.kind === 'manual') current.view('prompt');
		maybeEncourage();
	});
	window.addEventListener('appinstalled', () => {
		const x = read();
		x.installed = true;
		write(x);
		deferred = null;
		stat('installed');
		syncButtons();
		current?.close();
		installedToast();
	});
	window.addEventListener('kmpr:focus-change', (e) => !e.detail.active && maybeEncourage());

	registerSW();
	appNav();
	prefetch();
	keptPages();
	watchGoing();
	// Not while speculatively prerendered: wait until the visitor actually sees the page.
	if (document.querySelector('[data-bibo-world]')) return; // his own house: nobody asks for a name at the door
	const start = () => Promise.resolve(window.kmprArriving).then(firstSheet).catch(() => {}).then(devicePlayer); // first whoever comes with a link of their own (account/link.js)
	if (document.prerendering) document.addEventListener('prerenderingchange', start, { once: true });
	else start();
	syncButtons();
	maybeEncourage();
	// Test hook (puppeteer): window.__kmprPwa.open('ios'|'prompt')
	window.__kmprPwa = { open: sheet, state: read, offer };
}
