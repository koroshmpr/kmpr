/**
 * تنظیمات — news on this device, sign-in length + trusted devices, Telegram test, llms.txt regeneration, links to wp-admin.
 * (Everything about the games is in screens/arcade.js.)
 */
import { h, fill, icon, num, bytes, ago, toast, confirmBox, skeleton, errorBox, chips, linkBtn } from '../ui.js';
import { api } from '../api.js';
import { newsCard } from './news-card.js';

export default {
	first: () => [['settings'], ['auth']], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		if (!ctx.soft) el.append(skeleton(4, 'is-cards'));
		let d;
		const authAsk = api('auth').catch(() => null); // together with the settings, not after them
		try {
			d = await api('settings');
		} catch (e) {
			fill(el, errorBox(e, () => ctx.navigate('settings/', { replace: true })));
			return;
		}

		const llmsBox = h('div');

		function drawLlms() {
			const l = d.llms;
			fill(llmsBox, 
				h('p', null, l.generated ? ['آخرین ساخت: ', l.generated.fa, h('span', { class: 'op-muted' }, ' (', ago(l.generated.ts), ')')] : 'هنوز ساخته نشده است.'),
				h('p', { class: 'op-muted' }, 'llms.txt: ', bytes(l.bytes), ' · llms-full.txt: ', bytes(l.fullBytes)),
				l.error ? h('p', { class: 'op-notice' }, icon('alert', 18), l.error) : null,
			);
		}
		drawLlms();

		// Sign-in: session length + trusted devices (inc/owner-panel/auth.php). Degrades to a note if unavailable.
		const authBox = h('div');
		let auth = await authAsk;
		function drawAuth() {
			if (!auth) {
				fill(authBox, h('p', { class: 'op-muted' }, 'اطلاعات ورود در دسترس نیست.'));
				return;
			}
			const days = chips(
				[0, 14, 30, 45, 60, 90].map((v) => ({ value: v, label: v ? num(v) + ' روز' : 'خاموش' })),
				auth.days,
				async (v) => {
					try {
						auth = await api('auth', { method: 'POST', body: { days: v } });
						toast(v ? 'ماندگاری ورود: ' + num(v) + ' روز' : 'ورود ماندگار خاموش شد');
					} catch (e) {
						toast(e.message, { tone: 'err' });
					}
					drawAuth();
				},
				'مدت ماندگاری ورود',
			);
			const revoke = (dv) => {
				const b = h('button', { type: 'button', class: 'op-iconbtn is-quiet', 'aria-label': 'باطل کردن ' + dv.label }, icon('trash', 18));
				b.addEventListener('click', async () => {
					const txt = dv.current ? 'این همین دستگاه است؛ بعد از باطل کردن، از پنل خارج می‌شوید.' : 'این دستگاه دیگر به‌صورت خودکار وارد پنل نمی‌شود و نشست آن بسته می‌شود.';
					if (!(await confirmBox('باطل کردن دستگاه', txt, { ok: 'باطل کن', danger: true }))) return;
					try {
						auth = await api('auth/devices/' + dv.id, { method: 'DELETE' });
						if (dv.current) {
							location.href = ctx.boot.logout;
							return;
						}
						toast('دستگاه باطل شد');
						drawAuth();
					} catch (e) {
						toast(e.message, { tone: 'err' });
					}
				});
				return b;
			};
			fill(
				authBox,
				h('div', { class: 'op-field' }, h('span', { class: 'op-field__label' }, 'ماندن در حساب روی هر دستگاه'), days, h('p', { class: 'op-field__hint' }, 'از آخرین باز کردن پنل حساب می‌شود (لغزان). فقط برای مدیر؛ کاربران سایت را تغییر نمی‌دهد.')),
				auth.devices.length
					? h(
							'ul',
							{ class: 'op-mini' },
							auth.devices.map((dv) =>
								h(
									'li',
									null,
									h('span', { class: 'op-mini__t' }, dv.label, dv.current ? h('span', { class: 'op-tag is-good' }, ' همین دستگاه') : null),
									h('span', { class: 'op-mini__v op-muted' }, ago(dv.used.ts), dv.ip ? ' · ' : '', dv.ip ? h('bdi', { dir: 'ltr' }, dv.ip) : null),
									revoke(dv),
								),
							),
						)
					: h('p', { class: 'op-muted' }, 'هنوز دستگاهی ثبت نشده است.'),
			);
		}
		drawAuth();

		const action = (label, ic, fn, cls = 'op-btn is-ghost') => {
			const b = h('button', { type: 'button', class: cls }, icon(ic, 18), label);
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
		};

		const L = d.links;
		fill(el, 
			h(
				'div',
				{ class: 'op-grid2' },
				newsCard(),
				h(
					'section',
					{ class: 'op-card' },
					h('h2', { class: 'op-card__title' }, 'ورود و دستگاه‌ها'),
					authBox,
					h('div', { class: 'op-actions' }, action('خروج از همه دستگاه‌های دیگر', 'logout', async () => {
						if (!(await confirmBox('خروج از دستگاه‌های دیگر', 'همه دستگاه‌ها و نشست‌های دیگر باطل می‌شوند؛ این دستگاه وارد می‌ماند.', { ok: 'خروج بده', danger: true }))) return;
						auth = await api('auth/devices/others', { method: 'POST' });
						drawAuth();
						toast('دستگاه‌های دیگر خارج شدند');
					})),
				),
				h(
					'section',
					{ class: 'op-card' },
					h('h2', { class: 'op-card__title' }, 'اتصال تلگرام'),
					h('p', null, d.telegram ? h('span', { class: 'op-tag is-good' }, 'تنظیم شده') : h('span', { class: 'op-tag is-amber' }, 'تنظیم نشده'), ' خبرهای پنل، اگر «تلگرام هم بیاید» روشن باشد، از این راه هم می‌رسند.'),
					h(
						'div',
						{ class: 'op-actions' },
						action('ارسال پیام آزمایشی', 'send', async () => {
							await api('settings/telegram-test', { method: 'POST' });
							toast('پیام آزمایشی ارسال شد');
						}),
						linkBtn(L.telegram, 'توکن و شناسه چت', 'wp', 'op-btn is-ghost', false),
					),
				),
				h(
					'section',
					{ class: 'op-card' },
					h('h2', { class: 'op-card__title' }, 'llms.txt (هوش مصنوعی)'),
					llmsBox,
					h(
						'div',
						{ class: 'op-actions' },
						action('بازسازی الان', 'refresh', async () => {
							d = await api('settings/llms', { method: 'POST' });
							drawLlms();
							toast(d.llms.error ? 'بازسازی با خطا' : 'llms.txt بازسازی شد', { tone: d.llms.error ? 'warn' : 'ok' });
						}),
						linkBtn(L.llms, 'تنظیمات کامل', 'wp', 'op-btn is-ghost', false),
					),
				),
			),
			h(
				'section',
				{ class: 'op-card op-toggles' },
				h('h2', { class: 'op-card__title' }, 'وردپرس'),
				[[L.admin, 'پیشخوان'], [L.games, 'همه بازی‌ها'], [L.gamesOpts, 'تنظیمات کامل بازی‌ها'], [L.requests, 'درخواست‌ها'], [L.comments, 'دیدگاه‌ها'], [ctx.boot.logout, 'خروج از حساب']].map(([href, label]) => h('a', { class: 'op-link-row', href }, h('span', null, label), icon('chevron', 18))),
			),
		);
	},
};
