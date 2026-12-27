/**
 * «خبر دعوت» = Web Push for invitations of friends (server: inc/accounts-invites.php, inc/accounts-push.php; the notification itself:
 * public/js/arcade-sw.js). The browser is asked only after an own line of explanation. That line comes after the first friend or
 * invitation, else from the second day on; whoever leaves it off is asked again after 7, 14 and then every 30 days (`remind()`),
 * never on arrival, during a game or over another window. Settings: /games/me/settings/ ([data-inv-set], printed by the server).
 */
import { C, call } from './sync.js';
import { esc, fa } from './ui.js';
import { toast } from './toast.js';

const DAY = 864e5, GAP = [0, 7, 14, 30]; // days until the next question, after so many times «بعداً»
const KEY = 'ka_push'; // { u: member who switched it on here, n: nonce of the last visit, asked: time of the last answer, no: times «بعداً», shown: time, since: first visit }
const mem = {};
const read = () => {
	try {
		return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
	} catch (e) {
		return mem;
	}
};
const write = (v) => {
	Object.assign(mem, v);
	try {
		localStorage.setItem(KEY, JSON.stringify({ ...read(), ...v }));
	} catch (e) {
		/* only for this page then */
	}
};
const BASE = C.games ? new URL(C.games, window.location.href).pathname : '/games/';
const iPhone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const able = () => window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** on | off | denied | ios (needs the app on the home screen) | none */
export function pushState() {
	if (!able()) return iPhone && !installed() ? 'ios' : 'none';
	if (Notification.permission === 'denied') return 'denied';
	return Notification.permission === 'granted' && read().u === C.user?.id ? 'on' : 'off';
}

/** The worker of the game center, also from a page outside of it. */
async function worker() {
	const reg = (await navigator.serviceWorker.getRegistration(BASE)) || (await navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE }));
	for (let i = 0; i < 60 && !reg.active; i++) await new Promise((r) => setTimeout(r, 250));
	return reg;
}
const bytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function subscribe(key) {
	const reg = await worker();
	const want = bytes(key);
	let sub = await reg.pushManager.getSubscription();
	if (sub && sub.options && sub.options.applicationServerKey && String(new Uint8Array(sub.options.applicationServerKey)) !== String(want)) {
		await sub.unsubscribe();
		sub = null;
	}
	// a browser that cannot reach its push service may never answer
	const late = new Promise((_, no) => setTimeout(() => no(new Error('late')), 20000));
	return sub || Promise.race([reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want }), late]);
}

/** Called from a tap. @returns 'on' | 'denied' | 'off' (closed without an answer) | 'error' */
async function enable() {
	const p = await Notification.requestPermission();
	if (p !== 'granted') return p === 'denied' ? 'denied' : 'off';
	try {
		const r = await call('/friends/push', null, { method: 'GET' });
		const sub = r.ok && r.key && (await subscribe(r.key));
		if (!sub || !(await call('/friends/push/device', { sub: sub.toJSON() })).ok) return 'error';
	} catch (e) {
		return 'error';
	}
	write({ u: C.user.id, n: C.nonce });
	return 'on';
}

async function disable() {
	write({ u: 0, no: GAP.length - 1 }); // switched off by hand: the longest pause
	const reg = await navigator.serviceWorker.getRegistration(BASE).catch(() => null);
	const sub = reg && (await reg.pushManager.getSubscription());
	if (!sub) return;
	await call('/friends/push/forget', { endpoint: sub.endpoint });
	await sub.unsubscribe().catch(() => {});
}

/** On a visit: the address may have changed, and after signing in again the server knows nothing of this device. */
export async function keepPush() {
	if (!C.user || pushState() !== 'on' || read().n === C.nonce) return;
	try {
		const r = await call('/friends/push', null, { method: 'GET' });
		const sub = r.ok && r.key && (await subscribe(r.key));
		if (sub && (await call('/friends/push/device', { sub: sub.toJSON() })).ok) write({ n: C.nonce });
	} catch (e) {
		/* next visit */
	}
}

const SAY = {
	on: 'خبرت می‌کنیم.',
	denied: 'مرورگر اجازه نداد. هر وقت خواستی از تنظیمات مرورگر، اعلان این سایت را باز کن.',
	off: 'باشد، خاموش ماند. در تنظیمات پروفایلت هم می‌شود روشنش کرد.',
	error: 'مرورگر به سرویس اعلانش وصل نشد. بعداً در تنظیمات پروفایلت دوباره بزن.',
};

/* ---------- the question ---------- */
let asking = false;
/** Text and buttons of the question, or null: not now, on already, cannot. */
export function question() {
	const s = pushState();
	if (!asking || !(s === 'off' || s === 'ios')) return null;
	return s === 'ios'
		? { text: 'می‌خواهی درخواست بازی دوستانت روی آیفون هم برسد؟ اول گیم‌سنتر را به صفحهٔ اصلی گوشی اضافه کن.', yes: 'نشانم بده', no: 'بعداً' }
		: { text: 'خبرها روی این دستگاه خاموش است. روشنش کن تا وقتی دوستی درخواست بازی داد، همان لحظه بفهمی؛ حتی اگر سایت بسته باشد. فقط برای بازی، بدون تبلیغ.', yes: 'روشن کن', no: 'بعداً' };
}
const done = (no) => {
	asking = false;
	write({ asked: Date.now(), no: no ? Math.min((read().no || 0) + 1, GAP.length - 1) : read().no || 1 });
	window.dispatchEvent(new CustomEvent('kmpr:push-asked'));
};
export async function answer(yes) {
	const ios = pushState() === 'ios';
	const result = yes && !ios ? enable() : null; // first thing in the tap: Safari forgets the finger otherwise
	done(!yes);
	if (!yes) return;
	if (ios) return void window.dispatchEvent(new CustomEvent('kmpr:install-guide'));
	toast(SAY[await result], [], 5000);
}
/** Is it time? `moment` = something with friends happened just now. An answer from before the counting stands for one «بعداً». */
function due(moment) {
	const r = read(), now = Date.now();
	if (r.asked) return now - r.asked > GAP[Math.max(1, r.no || 0)] * DAY;
	if (!r.since) write({ since: now });
	return moment || (now - (r.since || now) > DAY && now - (r.shown || 0) > DAY);
}
/** In the game center, when nothing else is going on: once a page, once a day at most until it is answered. */
export function remind(playing) {
	if (!C.user || C.invOff || !window.location.pathname.startsWith(BASE) || !due(false) || Date.now() - (read().shown || 0) < DAY) return;
	const offered = () => { try { return !!sessionStorage.getItem('kmpr_pwa_offer'); } catch (e) { return false; } }; // the offer to install (games/pwa.js) was the question of this visit
	let calm = 0;
	const t = setInterval(() => {
		calm = document.hidden || playing() || document.querySelector('dialog[open], .ka-toast, .ka-iv, .pwa-offer, [data-pwa-sheet], .gdock [aria-expanded="true"]') ? 0 : calm + 1;
		if (calm < 5) return; // ten quiet seconds
		clearInterval(t);
		if (offered()) return;
		ask();
	}, 2000);
}
/** After my first friend or invitation. An open box of friends (invites.js) shows the question itself, elsewhere a small message. */
export const offerPush = () => C.user && due(true) && ask();
function ask() {
	if (asking) return;
	asking = true;
	const q = question();
	if (!q) return void (asking = false);
	write({ shown: Date.now() });
	window.dispatchEvent(new CustomEvent('kmpr:push-ask'));
	setTimeout(() => {
		if (!asking || document.querySelector('[data-iv-ask]')) return;
		toast(esc(q.text), [{ label: q.yes, run: () => answer(true) }, { label: q.no, ghost: true, run: () => answer(false) }]);
	}, 900);
}

/* ---------- settings of the profile ---------- */
const hourName = (h) => `${fa(h % 12 || 12)} ${h < 1 ? 'شب' : h < 5 ? 'بامداد' : h < 12 ? 'صبح' : h < 13 ? 'ظهر' : h < 17 ? 'بعدازظهر' : h < 20 ? 'عصر' : 'شب'}`;
export function pushSettings() {
	const root = document.querySelector('[data-inv-set]');
	if (!root || !C.user) return;
	const $ = (s) => root.querySelector(s);
	const said = document.querySelector('[data-me-saved]');
	let set = JSON.parse(root.dataset.invSet);
	let t = 0;
	const say = (text) => {
		said.textContent = text;
		clearTimeout(t);
		t = setTimeout(() => (said.textContent = ''), 6000);
	};
	const HERE = {
		on: 'حتی وقتی سایت بسته است، درخواست بازی دوستت می‌رسد.',
		off: 'وقتی سایت بسته است هم درخواست بازی دوستت برسد.',
		denied: 'مرورگر اعلان این سایت را بسته. اول از تنظیمات مرورگر بازش کن.',
		ios: 'روی آیفون فقط با آیکون گیم‌سنتر روی صفحهٔ اصلی می‌شود. اول اضافه‌اش کن.',
		none: iPhone ? 'این نسخهٔ آیفون بلد نیست؛ iOS را به‌روز کن.' : 'این مرورگر بلد نیست. با کروم یا فایرفاکس امتحان کن.',
	};
	const paint = () => {
		const s = pushState(), [a, b] = set.quiet || [23, 8];
		$('[data-inv-sw="on"]').setAttribute('aria-checked', String(set.on));
		const here = $('[data-inv-sw="here"]');
		here.hidden = !set.on;
		here.setAttribute('aria-checked', String(s === 'on'));
		here.disabled = s === 'denied' || s === 'none';
		here.querySelector('small').textContent = HERE[s];
		$('[data-inv-sw="quiet"]').hidden = !set.on;
		$('[data-inv-sw="quiet"]').setAttribute('aria-checked', String(!!set.quiet));
		$('[data-inv-hours]').hidden = !set.on || !set.quiet;
		$('[name="from"]').value = a;
		$('[name="to"]').value = b;
		$('[data-inv-mute]').hidden = !set.on;
		$('[data-inv-mute] small').textContent = set.mute.length ? `بی‌صدا: ${set.mute.map((m) => m.name).join('، ')}` : 'کنار اسم هر دوست، در سه‌نقطه، می‌شود فقط دعوت او را بی‌صدا کرد.';
	};
	root.querySelectorAll('select').forEach((s) => (s.innerHTML = Array.from({ length: 24 }, (_, h) => `<option value="${h}">${hourName(h)}</option>`).join('')));
	const save = async (body) => {
		const r = await call('/friends/push/settings', body);
		if (r.ok) set = r.set;
		paint();
		say(r.ok ? 'ذخیره شد' : r.message);
	};
	const tz = () => {
		try {
			return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
		} catch (e) {
			return '';
		}
	};
	root.addEventListener('click', async (e) => {
		const b = e.target.closest('[data-inv-sw]');
		if (!b || b.disabled) return;
		const k = b.dataset.invSw;
		if (k === 'on') save({ on: !set.on });
		else if (k === 'quiet') save({ quiet: set.quiet ? null : [23, 8], tz: tz() });
		else if (pushState() === 'ios') window.dispatchEvent(new CustomEvent('kmpr:install-guide'));
		else {
			b.disabled = true;
			const was = pushState();
			const s = was === 'on' ? await disable() : await enable();
			write({ asked: Date.now() }); // knows about it now
			paint();
			say(was === 'on' ? 'روی این دستگاه خاموش شد' : SAY[s]);
		}
	});
	root.addEventListener('change', (e) => {
		if (e.target.matches('select')) save({ quiet: [Number($('[name="from"]').value), Number($('[name="to"]').value)], tz: tz() });
	});
	paint();
}
