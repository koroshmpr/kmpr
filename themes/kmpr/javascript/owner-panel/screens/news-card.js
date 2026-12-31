/**
 * «اعلان‌های پنل»: the card of the settings, and the short offer on «خانه» while this device is not switched on.
 */
import { h, fill, icon, num, sw, toast, skeleton } from '../ui.js';
import { api } from '../api.js';
import { newsState, newsOn, newsOff } from '../notices.js';

const WHY = {
	ios: 'آیفون فقط به برنامه‌ای که روی صفحهٔ اصلی باشد اعلان می‌دهد. در سافاری دکمهٔ اشتراک‌گذاری را بزنید، «Add to Home Screen» را انتخاب کنید و پنل را از همان آیکون باز کنید.',
	denied: 'اعلان این سایت در مرورگر بسته است. از قفل کنار نشانی سایت (یا تنظیمات برنامه در گوشی) اجازهٔ اعلان بدهید و دوباره بیایید.',
	none: 'این مرورگر اعلان ندارد. پنل را در کروم، فایرفاکس یا سافاری تازه باز کنید.',
};

/** A button that waits for its work and says when it fails. */
function button(label, ic, cls, fn) {
	const b = h('button', { type: 'button', class: 'op-btn ' + cls }, icon(ic, 18), label);
	b.addEventListener('click', async () => {
		b.disabled = true;
		b.classList.add('is-busy');
		try {
			await fn();
		} catch (e) {
			toast(e.message, { tone: 'err' });
		} finally {
			b.disabled = false;
			b.classList.remove('is-busy');
		}
	});
	return b;
}
const turnOn = (after) => button('روشن کردن اعلان', 'bell', 'is-primary', async () => {
	const d = await newsOn();
	toast('اعلان روی این دستگاه روشن شد');
	after(d);
});

export function newsCard() {
	const box = h('div', { class: 'op-toggles' }, skeleton(3));
	let d = null;

	const save = (key, label) => async (on, set) => {
		try {
			d = await api('notices', { method: 'POST', body: { set: { [key]: on } } });
			toast(label + (on ? ' روشن شد' : ' خاموش شد'));
		} catch (e) {
			set(!on);
			toast(e.message, { tone: 'err' });
		}
	};
	const row = (label, hint, on, change) => h('label', { class: 'op-toggle' }, h('span', null, label, h('small', null, hint)), sw(on, label, change));

	function draw() {
		const now = newsState();
		const top =
			now === 'on'
				? [
						h('p', null, h('span', { class: 'op-tag is-good' }, 'روی این دستگاه روشن است'), d.devices > 1 ? h('span', { class: 'op-muted' }, ' و روی ', num(d.devices - 1), ' دستگاه دیگر') : null),
						h('div', { class: 'op-actions' },
							button('اعلان آزمایشی', 'send', 'is-ghost', async () => {
								await api('notices/test', { method: 'POST' });
								toast('فرستاده شد؛ باید همین الان برسد');
							}),
							button('خاموش کردن روی این دستگاه', 'close', 'is-ghost', async () => {
								d = await newsOff();
								draw();
							})),
					]
				: now === 'off'
					? [h('p', null, 'خبرها روی همین دستگاه می‌آیند، حتی وقتی پنل بسته است. روی هر گوشی یا کامپیوتر جدا روشن می‌شود.'), h('div', { class: 'op-actions' }, turnOn((x) => ((d = x), draw())))]
					: [h('p', { class: 'op-notice' }, icon('alert', 18), h('span', null, WHY[now]))];
		fill(
			box,
			h('div', { class: 'op-news-top' }, top),
			d.kinds.map((k) => row(k.label, k.hint, k.on, save(k.key, k.label))),
			row('تلگرام هم بیاید', 'خاموش که باشد، خبرها فقط اینجا می‌آیند. اگر هیچ دستگاهی اعلان نگیرد، تلگرام خودش ادامه می‌دهد.', d.tg, save('tg', 'تلگرام')),
		);
	}
	const load = () =>
		api('notices').then((x) => ((d = x), draw()), (e) => fill(box, h('p', { class: 'op-muted' }, e.message), button('دوباره', 'refresh', 'is-ghost', load)));
	load();
	return h('section', { class: 'op-card', id: 'op-news' }, h('h2', { class: 'op-card__title' }, 'اعلان‌های پنل'), box);
}

const LATER = 'op_news_later';

/** On «خانه»; null when there is nothing to offer. «بعداً» rests for a week. */
export function newsOffer() {
	const now = newsState();
	if (!['off', 'ios'].includes(now)) return null;
	try {
		if (Date.now() - Number(localStorage.getItem(LATER) || 0) < 7 * 864e5) return null;
	} catch {
		return null;
	}
	const card = h(
		'section',
		{ class: 'op-card op-offer' },
		h('h2', { class: 'op-card__title' }, 'خبرها را روی همین دستگاه بگیرید'),
		h('p', { class: 'op-muted' }, now === 'ios' ? WHY.ios : 'درخواست مشتری، بازخورد، دیدگاه و مشکل سایت همان لحظه می‌رسد؛ دیگر لازم نیست بات را نگاه کنید.'),
		h('div', { class: 'op-actions' },
			now === 'off' ? turnOn(() => card.remove()) : null,
			h('button', {
				type: 'button',
				class: 'op-btn is-ghost',
				onClick: () => {
					localStorage.setItem(LATER, Date.now());
					card.remove();
				},
			}, 'بعداً')),
	);
	return card;
}
