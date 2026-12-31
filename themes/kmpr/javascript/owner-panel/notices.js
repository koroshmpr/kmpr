/**
 * News on this device (server: inc/owner-panel/notices.php, the notice itself: sw.js). Every device is switched on by itself.
 */
import { boot, api } from './api.js';

const iPhone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const able = () => window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!boot.pushKey;
const bytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const worker = () => navigator.serviceWorker.getRegistration(boot.base);
let here = !!boot.news; // the server knows this device

/** on | off | denied | ios (needs the panel on the home screen) | none */
export function newsState() {
	if (!able()) return iPhone && !installed() ? 'ios' : 'none';
	if (Notification.permission === 'denied') return 'denied';
	return Notification.permission === 'granted' && here ? 'on' : 'off';
}

async function subscribe() {
	const reg = await navigator.serviceWorker.ready;
	const want = bytes(boot.pushKey);
	let sub = await reg.pushManager.getSubscription();
	if (sub?.options?.applicationServerKey && String(new Uint8Array(sub.options.applicationServerKey)) !== String(want)) {
		await sub.unsubscribe();
		sub = null;
	}
	// a browser that cannot reach its push service may never answer
	const late = new Promise((_, no) => setTimeout(() => no(new Error('مرورگر به سرویس اعلان نرسید. اینترنت یا VPN را عوض کنید و دوباره بزنید.')), 20000));
	return sub || Promise.race([reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want }), late]);
}

/** Called from a tap. Throws a sentence for the owner when it does not work. */
export async function newsOn() {
	const p = await Notification.requestPermission();
	if (p !== 'granted') throw new Error(p === 'denied' ? 'اعلان این سایت در مرورگر بسته است؛ از تنظیمات مرورگر بازش کنید.' : 'اجازهٔ اعلان داده نشد.');
	const sub = await subscribe();
	const d = await api('notices/device', { method: 'POST', body: { sub: sub.toJSON() } });
	here = d.here;
	if (!here) throw new Error('سرور این دستگاه را نگه نداشت. صفحه را تازه کنید و دوباره بزنید.');
	return d;
}

export async function newsOff() {
	const sub = await (await worker())?.pushManager.getSubscription();
	here = false;
	const d = await api('notices/forget', { method: 'POST', body: { endpoint: sub?.endpoint || '' } });
	await sub?.unsubscribe().catch(() => null);
	return d;
}

/** On a visit: the address of this device may have changed, or it signed in again and the server does not know it any more. */
export async function keepNews() {
	if (!able() || Notification.permission !== 'granted') return;
	try {
		const sub = await (await worker())?.pushManager.getSubscription();
		const known = localStorage.getItem('op_news');
		if (!sub || (here && known === sub.endpoint)) return;
		const d = await api('notices/device', { method: 'POST', body: { sub: sub.toJSON() } });
		here = d.here;
		if (here) localStorage.setItem('op_news', sub.endpoint);
	} catch {
		/* the next visit */
	}
}
