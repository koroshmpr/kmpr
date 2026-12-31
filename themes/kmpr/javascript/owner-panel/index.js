/**
 * Owner panel SPA — shell, history router, nav badges, pull-to-refresh, PWA registration.
 */
import { h, icon, clear, sheet, toast, num, errorBox } from './ui.js';
import { api, boot, changed, forget, fromMemory, warm } from './api.js';
import { keepNews, newsState } from './notices.js';
import home from './screens/home.js';
import games from './screens/games.js';
import players from './screens/players.js';
import online from './screens/online.js';
import revenue from './screens/revenue.js';
import requests from './screens/requests.js';
import feedback from './screens/feedback.js';
import roadmap from './screens/roadmap.js';
import channels from './screens/channels.js';
import settings from './screens/settings.js';
import records from './screens/records.js';
import subs from './screens/subs.js';
import arcade from './screens/arcade.js';
import coffee from './screens/coffee.js';

const SCREENS = { home, games, players, online, revenue, requests, feedback, roadmap, channels, settings, records, subs, arcade, coffee };
const NAV = [
	{ key: 'home', path: '', label: 'خانه', icon: 'home' },
	{ key: 'games', path: 'games/', label: 'بازی‌ها', icon: 'games' },
	{ key: 'players', path: 'players/', label: 'بازیکنان', icon: 'players' },
	{ key: 'online', path: 'online/', label: 'آنلاین', icon: 'online', badge: 'live' },
	{ key: 'records', path: 'records/', label: 'رکوردها', icon: 'trophy', group: 'گیم‌سنتر' },
	{ key: 'feedback', path: 'feedback/', label: 'بازخوردها', icon: 'chat', badge: 'feedback', group: 'گیم‌سنتر' },
	{ key: 'subs', path: 'subs/', label: 'اشتراک‌ها', icon: 'pass', badge: 'subs', group: 'گیم‌سنتر' },
	{ key: 'revenue', path: 'revenue/', label: 'درآمد', icon: 'revenue', group: 'گیم‌سنتر' },
	{ key: 'coffee', path: 'coffee/', label: 'قهوه‌ها', icon: 'coffee', group: 'گیم‌سنتر' },
	{ key: 'arcade', path: 'arcade/', label: 'تنظیمات گیم‌سنتر', icon: 'sliders', group: 'گیم‌سنتر' },
	{ key: 'requests', path: 'requests/', label: 'درخواست‌ها', icon: 'requests', badge: 'requests', group: 'سایت' },
	{ key: 'channels', path: 'channels/', label: 'کانال‌ها', icon: 'megaphone', badge: 'channels', group: 'سایت' },
	{ key: 'roadmap', path: 'roadmap/', label: 'نقشه راه', icon: 'roadmap', badge: 'roadmap', group: 'سایت' },
	{ key: 'settings', path: 'settings/', label: 'تنظیمات پنل', icon: 'settings', group: 'سایت' },
];
const GROUPS = ['گیم‌سنتر', 'سایت'];
const TABS = ['home', 'games', 'players', 'online'];
const MORE = NAV.filter((n) => n.group).map((n) => n.key);

const state = { badges: boot.badges || {}, current: null, instance: null, key: null, pushedDetail: false, installEvt: null };
const app = document.getElementById('op-app');

/* ---------------- shell ---------------- */
const newView = () => h('main', { id: 'op-view', class: 'op-view', tabindex: '-1' });
let view = newView(); // every screen gets its own: a late answer of the last one cannot land in the next
const title = h('h1', { class: 'op-top__title' }, '');
const refreshBtn = h('button', { type: 'button', class: 'op-iconbtn', 'aria-label': 'به‌روزرسانی', onClick: () => refresh() }, icon('refresh', 20));
const ptr = h('div', { class: 'op-ptr', 'aria-hidden': 'true' }, icon('refresh', 20));
const badgeEls = {};

function badge(key) {
	const el = h('span', { class: 'op-badge is-' + key, hidden: true });
	(badgeEls[key] ||= []).push(el);
	return el;
}

function navLink(item, cls) {
	return h('a', { href: boot.base + item.path, class: cls, 'data-nav': item.key, 'data-key': item.key }, icon(item.icon, 22), h('span', { class: cls + '__label' }, item.label), item.badge ? badge(item.badge) : null);
}

const side = h(
	'aside',
	{ class: 'op-side', 'aria-label': 'منوی پنل' },
	h('a', { href: boot.base, class: 'op-brand', 'data-nav': 'home' }, h('span', { class: 'op-brand__logo', 'aria-hidden': 'true' }, 'K'), h('span', null, h('strong', null, 'پنل مدیریت'), h('small', null, 'kmpr.ir'))),
	h('nav', { class: 'op-side__nav' }, NAV.filter((n) => !n.group).map((n) => navLink(n, 'op-side__link')), GROUPS.map((g) => [h('p', { class: 'op-side__group' }, g), NAV.filter((n) => n.group === g).map((n) => navLink(n, 'op-side__link'))])),
	h(
		'div',
		{ class: 'op-side__foot' },
		installButton('op-side__link'),
		h('a', { class: 'op-side__link', href: boot.site, target: '_blank', rel: 'noopener' }, icon('external', 20), h('span', { class: 'op-side__link__label' }, 'مشاهده سایت')),
		h('a', { class: 'op-side__link', href: boot.admin }, icon('wp', 20), h('span', { class: 'op-side__link__label' }, 'پیشخوان وردپرس')),
		h('a', { class: 'op-side__link', href: boot.logout }, icon('logout', 20), h('span', { class: 'op-side__link__label' }, 'خروج')),
	),
);

const moreItem = { key: 'more', label: 'بیشتر', icon: 'menu' };
const moreBtn = h('button', { type: 'button', class: 'op-tab', 'data-key': 'more', 'aria-haspopup': 'dialog', onClick: openMore }, icon('menu', 22), h('span', { class: 'op-tab__label' }, moreItem.label), badge('more'));
const tabs = h('nav', { class: 'op-tabs', 'aria-label': 'منوی اصلی' }, NAV.filter((n) => TABS.includes(n.key)).map((n) => navLink(n, 'op-tab')), moreBtn);

const top = h(
	'header',
	{ class: 'op-top' },
	h('a', { href: boot.base, class: 'op-top__brand', 'data-nav': 'home', 'aria-label': 'خانه پنل' }, h('span', { class: 'op-brand__logo', 'aria-hidden': 'true' }, 'K')),
	title,
	refreshBtn,
	h('img', { class: 'op-top__avatar', src: boot.avatar, alt: boot.user || 'مدیر', width: '32', height: '32' }),
);

clear(app);
app.removeAttribute('aria-busy');
app.append(h('a', { href: '#op-view', class: 'op-skip' }, 'رفتن به محتوا'), side, h('div', { class: 'op-main' }, top, ptr, view), tabs);

function installButton(cls) {
	const b = h('button', { type: 'button', class: cls + ' op-install', hidden: true, onClick: install }, icon('download', 20), h('span', { class: cls + '__label' }, 'نصب اپ پنل'));
	return b;
}
async function install() {
	if (!state.installEvt) return;
	state.installEvt.prompt();
	await state.installEvt.userChoice.catch(() => null);
	state.installEvt = null;
	document.querySelectorAll('.op-install').forEach((b) => (b.hidden = true));
}
window.addEventListener('beforeinstallprompt', (e) => {
	e.preventDefault();
	state.installEvt = e;
	document.querySelectorAll('.op-install').forEach((b) => (b.hidden = false));
});

function openMore() {
	const list = h(
		'div',
		{ class: 'op-more' },
		GROUPS.map((g) => [
			h('p', { class: 'op-side__group' }, g),
			h(
				'div',
				{ class: 'op-more__grid' },
				NAV.filter((n) => n.group === g).map((n) =>
					h('a', { href: boot.base + n.path, class: 'op-more__tile', 'data-nav': n.key }, icon(n.icon, 22), h('span', null, n.label), n.badge && state.badges[n.badge] ? h('span', { class: 'op-badge' }, num(state.badges[n.badge])) : null),
				),
			),
		]),
		h('hr', { class: 'op-sep' }),
		state.installEvt ? h('button', { type: 'button', class: 'op-more__item', onClick: install }, icon('download', 22), h('span', null, 'نصب اپ پنل روی گوشی')) : null,
		h('a', { href: boot.site, class: 'op-more__item', target: '_blank', rel: 'noopener' }, icon('external', 22), h('span', null, 'مشاهده سایت')),
		h('a', { href: boot.admin, class: 'op-more__item' }, icon('wp', 22), h('span', null, 'پیشخوان کامل وردپرس')),
		h('a', { href: boot.logout, class: 'op-more__item' }, icon('logout', 22), h('span', null, 'خروج')),
	);
	const s = sheet('همه بخش‌ها', list);
	list.addEventListener('click', (e) => {
		if (e.target.closest('[data-nav]')) s.close();
	});
}

export function setBadges(b) {
	if (!b) return;
	state.badges = { ...state.badges, ...b };
	// «بیشتر» tab = everything waiting behind it (new requests + player feedback + roadmap inbox + channel failures in 24h).
	const all = { ...state.badges, more: ['requests', 'feedback', 'subs', 'roadmap', 'channels'].reduce((a, k) => a + Number(state.badges[k] || 0), 0) };
	for (const [k, els] of Object.entries(badgeEls)) {
		const n = Number(all[k] || 0);
		for (const el of els) {
			el.hidden = !n;
			el.textContent = n > 99 ? '+۹۹' : num(n);
			el.setAttribute('aria-label', num(n) + ' مورد');
		}
	}
	const reqs = Number(state.badges.requests || 0);
	document.title = (reqs ? '(' + num(reqs) + ') ' : '') + 'پنل مدیریت';
	const wait = ['requests', 'comments', 'subs', 'feedback'].reduce((a, k) => a + Number(state.badges[k] || 0), 0); // as kmpr_news_waiting()
	if (navigator.setAppBadge) (wait ? navigator.setAppBadge(wait) : navigator.clearAppBadge()).catch(() => null);
}

/* ---------------- router ---------------- */
function parse(pathname) {
	let rel = pathname.startsWith(boot.base) ? pathname.slice(boot.base.length) : '';
	const seg = rel.split('/').filter(Boolean);
	const key = SCREENS[seg[0]] ? seg[0] : 'home';
	return { key, id: seg[1] ? decodeURIComponent(seg[1]) : null };
}

export function navigate(path, { replace = false, detail = false } = {}) {
	const url = boot.base + path.replace(/^\//, '');
	if (url === location.pathname + location.search && !replace) return;
	history[replace ? 'replaceState' : 'pushState']({ detail }, '', url);
	state.pushedDetail = detail;
	route();
}

/** Close a detail sheet: go back if we pushed it, otherwise replace the URL. */
export function closeDetail(listPath) {
	if (state.pushedDetail && history.state?.detail) {
		state.pushedDetail = false;
		history.back();
	} else if (parse(location.pathname).id) {
		history.replaceState({}, '', boot.base + listPath);
	}
}

/* ---------------- moving between screens ---------------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 1024px)'); // side menu instead of tabs
const place = (key) => NAV.findIndex((n) => n.key === key);
const reach = {}; // how far each screen was scrolled, for «back»
let running = [];

/** Phones: like a pager, both screens move together. Wide screens: a short step. Transform only, nothing is waited for. */
function slide(old, box, now, from, to) {
	running.forEach((a) => a.finish());
	if (calm.matches || !now.animate || from === to) return;
	const dir = place(to) > place(from) ? -1 : 1; // right to left: the next one stands on the left
	const easing = 'cubic-bezier(0.32, 0.72, 0, 1)';
	if (wide.matches) {
		running = [now.animate([{ transform: `translateX(${dir * 28}px)`, opacity: 0.25 }, { transform: 'none', opacity: 1 }], { duration: 220, easing })];
		return;
	}
	const w = window.innerWidth;
	old.removeAttribute('id');
	old.inert = true;
	old.style.cssText = `position:fixed;top:${box.top}px;left:${box.left}px;width:${box.width}px;height:${window.innerHeight - box.top}px;margin:0;overflow:hidden;pointer-events:none`;
	now.after(old);
	const out = old.animate([{ transform: 'none' }, { transform: `translateX(${-dir * w}px)` }], { duration: 300, easing, fill: 'forwards' });
	const come = now.animate([{ transform: `translateX(${dir * w}px)` }, { transform: 'none' }], { duration: 300, easing });
	running = [out, come];
	const tidy = () => old.remove();
	out.finished.then(tidy, tidy);
}

let turn = 0;
let touched = 0; // the turn in which the owner already did something on the screen
for (const t of ['click', 'keydown', 'input']) document.addEventListener(t, (e) => view.contains(e.target) && (touched = turn), true);

/** Fetch the tabs ahead when the panel stands still, the other screens when a finger or the mouse goes to their link. */
const ahead = (key) => SCREENS[key]?.first && warm(SCREENS[key].first());
const early = (e) => {
	const a = e.target.closest?.('a[data-nav]');
	const key = a && parse(new URL(a.href).pathname).key;
	if (key && key !== state.key) ahead(key);
};
document.addEventListener('pointerover', early, { passive: true });
document.addEventListener('pointerdown', early, { passive: true });

async function route({ soft = false, back = false, memory = !soft } = {}) {
	const { key, id } = parse(location.pathname);
	const meta = NAV.find((n) => n.key === key);
	for (const a of document.querySelectorAll('[data-key]')) {
		const k = a.getAttribute('data-key');
		const on = k === key || (k === 'more' && MORE.includes(key));
		a.classList.toggle('is-active', on);
		if (a.tagName === 'A') on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
	}
	title.textContent = meta.label;
	document.documentElement.dataset.screen = key;

	// Same screen, new params (e.g. open/close a detail sheet) → let the screen handle it.
	if (!soft && state.key === key && state.instance?.params) {
		state.instance.params({ id });
		return;
	}
	const my = ++turn;
	if (state.instance?.dispose) state.instance.dispose();
	if (!soft) state.instance = null;
	const from = state.key;
	state.key = key;
	if (!soft) {
		const old = view;
		const box = old.getBoundingClientRect();
		if (from) reach[from] = window.scrollY;
		view = newView();
		old.replaceWith(view);
		// after the answers from memory (microtasks), before the next picture
		if (from) requestAnimationFrame(() => {
			if (my !== turn) return;
			window.scrollTo(0, back ? reach[key] || 0 : 0);
			slide(old, box, view, from, key);
		});
	}
	const mine = view;
	const ctx = { id, soft, setBadges, navigate, closeDetail, boot, api };
	try {
		const host = soft ? h('div') : mine;
		const draw = () => SCREENS[key].render(host, ctx);
		const { value, urls } = memory ? await fromMemory(draw) : { value: await draw(), urls: [] };
		if (my !== turn) {
			value?.dispose?.();
			return;
		}
		state.instance = value || null;
		if (soft) {
			clear(mine);
			while (host.firstChild) mine.append(host.firstChild);
		}
		// Shown from memory: ask the server; redraw when it says something else and the owner has not started working here.
		if (urls.length && (await changed(urls)) && my === turn && touched !== my && !document.querySelector('dialog[open]') && window.scrollY < window.innerHeight) {
			await route({ soft: true, memory: true });
		}
	} catch (e) {
		if (my === turn) clear(mine).append(errorBox(e, () => route()));
	}
}

async function refresh() {
	refreshBtn.classList.add('is-spinning');
	try {
		await route({ soft: true });
		pollBadges();
	} finally {
		refreshBtn.classList.remove('is-spinning');
	}
}

document.addEventListener('click', (e) => {
	const a = e.target.closest('a[data-nav]');
	if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
	e.preventDefault();
	navigate(a.getAttribute('href').slice(boot.base.length));
});
window.addEventListener('popstate', () => {
	state.pushedDetail = !!history.state?.detail;
	route({ back: true });
});

/* ---------------- badges polling ---------------- */
async function pollBadges() {
	if (document.hidden) return;
	try {
		setBadges(await api('badges'));
	} catch {
		/* offline: keep old */
	}
}
// With news on this device the server says when something happened; asking is only for what it does not tell (live tables).
let asked = Date.now();
setInterval(() => {
	if (Date.now() - asked < (newsState() === 'on' ? 300000 : 59000)) return;
	asked = Date.now();
	pollBadges();
}, 60000);
document.addEventListener('visibilitychange', () => !document.hidden && pollBadges());

/* ---------------- news from the server, by way of the worker ---------------- */
const SHOWS = { home: 1, requests: ['request'], subs: ['money'], revenue: ['money'], feedback: ['feedback'], channels: ['trouble'], roadmap: ['roadmap'], players: ['signup'] };
async function news({ kind, title: what, path }) {
	forget();
	pollBadges();
	const here = SHOWS[state.key];
	const calmNow = touched !== turn && !document.querySelector('dialog[open]') && window.scrollY < window.innerHeight;
	if ((here === 1 || here?.includes(kind)) && calmNow) await route({ soft: true });
	if (kind !== 'test') toast(what, { act: { label: 'ببین', run: () => navigate(path || '', { detail: /\d\/$/.test(path || '') }) } });
}
if ('serviceWorker' in navigator) {
	navigator.serviceWorker.addEventListener('message', ({ data }) => {
		if (data?.type === 'news') news(data);
		if (data?.type === 'open') {
			forget();
			const d = document.querySelector('dialog[open]');
			d?.close();
			setTimeout(() => navigate(data.path || ''), d ? 120 : 0); // a closing sheet still puts its own address back
		}
	});
}

/* ---------------- pull to refresh (touch) ---------------- */
(() => {
	let y0 = null;
	let dy = 0;
	window.addEventListener('touchstart', (e) => {
		if (window.scrollY > 0 || document.querySelector('dialog[open]') || e.touches.length > 1) return;
		y0 = e.touches[0].clientY;
		dy = 0;
	}, { passive: true });
	window.addEventListener('touchmove', (e) => {
		if (y0 === null) return;
		dy = e.touches[0].clientY - y0;
		if (dy <= 0 || window.scrollY > 0) {
			ptr.style.transform = '';
			return;
		}
		const d = Math.min(90, dy * 0.5);
		ptr.style.transform = `translate(-50%, ${d}px) rotate(${d * 4}deg)`;
		ptr.classList.toggle('is-ready', d >= 60);
	}, { passive: true });
	window.addEventListener('touchend', async () => {
		if (y0 === null) return;
		const go = Math.min(90, dy * 0.5) >= 60;
		y0 = null;
		ptr.classList.remove('is-ready');
		if (go) {
			ptr.classList.add('is-loading');
			await refresh();
			toast('به‌روز شد');
		}
		ptr.classList.remove('is-loading');
		ptr.style.transform = '';
	});
})();

/* ---------------- PWA ---------------- */
// The installed app starts at /panel/?k=<door key>; keep the key out of the address bar / history.
if (/[?&]k=/.test(location.search)) history.replaceState(history.state, '', location.pathname);

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
	navigator.serviceWorker.register(boot.sw, { scope: boot.base }).then(keepNews, () => null);
}
window.addEventListener('offline', () => toast('اتصال اینترنت قطع شد', { tone: 'warn' }));

setBadges(state.badges);
route().then(() => setTimeout(async () => {
	for (const k of TABS) if (k !== state.key && !document.hidden) await ahead(k);
}, 900));
