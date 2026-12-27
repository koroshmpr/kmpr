/**
 * اشتراک‌ها — pass requests (approve / reject), members (extend / revoke), manual grant, switches and plan texts.
 */
import { h, fill, icon, num, ago, sw, toast, confirmBox, sheet, skeleton, errorBox, empty, field, picker, copyText, linkBtn } from '../ui.js';
import { api } from '../api.js';

const STATUS = { pending: ['منتظر تأیید', 'is-amber'], approved: ['فعال شد', 'is-good'], paid: ['پرداخت شد', 'is-good'], rejected: ['رد شد', 'is-muted'], started: ['پرداخت نیمه‌کاره', 'is-muted'], failed: ['پرداخت ناموفق', 'is-bad'], refunded: ['برگشت پول', 'is-muted'] };
const MONTHS = [1, 2, 3, 6, 12].map((n) => ({ value: n, label: num(n) + ' ماه' }));

export default {
	first: () => [['subs']], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		if (!ctx.soft) el.append(skeleton(3, 'is-list'));
		let d;
		const run = async (path, opt, msg) => {
			try {
				d = await api(path, opt);
				ctx.setBadges({ subs: d.pending });
				draw();
				if (msg) toast(msg);
				return true;
			} catch (e) {
				toast(e.message, { tone: 'err' });
				return false;
			}
		};
		try {
			d = await api('subs');
		} catch (e) {
			fill(el, errorBox(e, () => ctx.navigate('subs/', { replace: true })));
			return;
		}

		function request(r) {
			const [label, tone] = STATUS[r.status] || [r.status || 'نامشخص', 'is-muted'];
			const name = r.nick || r.contact || 'بی‌نام';
			const wait = r.status === 'pending';
			return h(
				'li',
				{ class: 'op-block' },
				h('div', { class: 'op-block__head' }, h('strong', null, name), h('span', { class: 'op-tag ' + tone }, label)),
				h('p', { class: 'op-muted' }, r.label || num(r.months) + ' ماهه', ' · ', num(r.price), ' تومان · ', h('bdi', { dir: 'ltr' }, r.code), ' · ', ago(r.date.ts)),
				r.contact ? h('button', { type: 'button', class: 'op-linkish', onClick: () => copyText(r.contact), 'aria-label': 'کپی راه تماس' }, h('bdi', { dir: 'ltr' }, r.contact), icon('copy', 14)) : null,
				wait
					? h(
							'div',
							{ class: 'op-actions is-tight' },
							h('button', {
								type: 'button',
								class: 'op-btn is-sm is-primary',
								onClick: async () => {
									if (await confirmBox('تأیید اشتراک', `اشتراک ${num(r.months)} ماهه برای «${name}» فعال شود؟`, { ok: 'فعال کن' })) run('subs/' + r.id, { method: 'POST', body: { action: 'approve' } }, 'اشتراک فعال شد');
								},
							}, 'تأیید'),
							h('button', {
								type: 'button',
								class: 'op-btn is-sm is-ghost',
								onClick: async () => {
									if (await confirmBox('رد درخواست', `درخواست «${name}» رد شود؟`, { ok: 'رد کن', danger: true })) run('subs/' + r.id, { method: 'POST', body: { action: 'reject' } }, 'درخواست رد شد');
								},
							}, 'رد'),
						)
					: null,
			);
		}

		function grant(pid = '', nick = '') {
			let months = 1;
			const id = h('input', { type: 'text', class: 'op-input', dir: 'ltr', value: pid, autocomplete: 'off', placeholder: 'xxxxxxxx-xxxx-…' });
			const name = h('input', { type: 'text', class: 'op-input', value: nick, maxlength: '32', autocomplete: 'off' });
			const go = h('button', { type: 'submit', class: 'op-btn is-primary' }, 'فعال کن');
			const form = h('form', { class: 'op-form', novalidate: true }, field('شناسه بازیکن', id, 'در صفحه «بازیکنان»، روی بازیکن بزنید و شناسه‌اش را کپی کنید.'), field('نام', name), picker('مدت', MONTHS, months, (v) => (months = Number(v))), h('div', { class: 'op-actions' }, go));
			const s = sheet(pid ? 'تمدید اشتراک' : 'اشتراک دستی', form);
			form.addEventListener('submit', async (e) => {
				e.preventDefault();
				const v = id.value.trim().toLowerCase();
				if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v)) return toast('شناسه بازیکن درست نیست.', { tone: 'err' });
				go.disabled = true;
				if (await run('subs/' + v, { method: 'POST', body: { months, nick: name.value } }, 'اشتراک فعال شد')) s.close();
				else go.disabled = false;
			});
		}

		function member(m) {
			const name = m.nick || m.pid.slice(0, 8);
			return h(
				'li',
				{ class: 'op-row' },
				h('div', { class: 'op-row__main' }, h('span', { class: 'op-row__text' }, h('strong', null, name), h('small', null, m.active ? num(m.days) + ' روز مانده · تا ' + m.until : 'تمام شده در ' + m.until))),
				h('button', { type: 'button', class: 'op-btn is-sm is-ghost', onClick: () => grant(m.pid, m.nick) }, 'تمدید'),
				h('button', {
					type: 'button',
					class: 'op-iconbtn is-quiet',
					'aria-label': 'لغو اشتراک ' + name,
					onClick: async () => {
						if (await confirmBox('لغو اشتراک', `اشتراک «${name}» همین حالا لغو و از فهرست حذف شود؟`, { ok: 'لغو کن', danger: true })) run('subs/' + m.pid, { method: 'DELETE' }, 'اشتراک لغو شد');
					},
				}, icon('trash', 18)),
			);
		}

		function settings() {
			const inputs = d.texts.map((t) => ({ t, el: t.rows ? h('textarea', { class: 'op-input', rows: t.rows }, t.value) : h('input', { type: 'text', class: 'op-input', value: t.value, dir: ['sub_tg', 'sub_wa', 'sub_card'].includes(t.key) ? 'ltr' : null }) }));
			const go = h('button', { type: 'submit', class: 'op-btn is-primary' }, 'ذخیره');
			const form = h('form', { class: 'op-form', novalidate: true }, inputs.map((x) => field(x.t.label, x.el, x.t.hint)), h('div', { class: 'op-actions' }, go, linkBtn(d.admin, 'درگاه پرداخت', 'wp', 'op-btn is-ghost', false)));
			const s = sheet('پلن‌ها و پرداخت', form);
			form.addEventListener('submit', async (e) => {
				e.preventDefault();
				go.disabled = true;
				if (await run('subs', { method: 'POST', body: { texts: Object.fromEntries(inputs.map((x) => [x.t.key, x.el.value])) } }, 'ذخیره شد')) s.close();
				else go.disabled = false;
			});
		}

		const toggle = (key, label, hint, on) => h('label', { class: 'op-toggle' }, h('span', null, label, h('small', null, hint)), sw(d[key], label, async (v, set) => (await run('subs', { method: 'POST', body: { [key]: v } }, label + (v ? ' روشن شد' : ' خاموش شد'))) || set(!v)));

		function draw() {
			const wait = d.requests.filter((r) => r.status === 'pending');
			const done = d.requests.filter((r) => r.status !== 'pending');
			fill(
				el,
				h('dl', { class: 'op-nums' }, [['منتظر تأیید', d.pending], ['مشترک فعال', d.active], ['همه درخواست‌ها', d.requests.length]].map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, num(v))))),
				h('section', { class: 'op-sec' }, h('h2', { class: 'op-sec__title' }, 'منتظر تأیید'), wait.length ? h('ul', { class: 'op-list' }, wait.map(request)) : empty('درخواستی منتظر نیست.')),
				h('section', { class: 'op-sec' }, h('div', { class: 'op-sec__head' }, h('h2', { class: 'op-sec__title' }, 'مشترک‌ها'), h('button', { type: 'button', class: 'op-btn is-sm is-ghost', onClick: () => grant() }, icon('plus', 16), 'اشتراک دستی')), d.members.length ? h('ul', { class: 'op-list' }, d.members.map(member)) : empty('هنوز مشترکی نیست.')),
				h('section', { class: 'op-sec' }, h('h2', { class: 'op-sec__title' }, 'تنظیمات'), h('div', { class: 'op-card op-toggles' }, toggle('on', 'فروش اشتراک', 'خاموش: همه بخش‌های اشتراک در سایت پنهان می‌شود'), toggle('manual', 'پرداخت دستی', 'درخواست می‌آید و شما تأیید می‌کنید'), h('button', { type: 'button', class: 'op-link-row', onClick: settings }, h('span', null, 'پلن‌ها، قیمت و شماره کارت'), icon('chevron', 18)))),
				done.length ? h('details', { class: 'op-card op-fold' }, h('summary', { class: 'op-card__title' }, 'درخواست‌های قبلی'), h('ul', { class: 'op-list' }, done.map(request))) : null,
			);
		}
		draw();
		return null;
	},
};
