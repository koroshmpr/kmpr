/**
 * تنظیمات گیم‌سنتر — Karcade switches, hub texts, score storage and clean-up, install counters.
 */
import { h, fill, icon, num, bytes, sw, toast, confirmBox, sheet, skeleton, errorBox, seg, field, latin } from '../ui.js';
import { api } from '../api.js';

export default {
	first: () => [['arcade']], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		if (!ctx.soft) el.append(skeleton(4, 'is-list'));
		let d;
		try {
			d = await api('arcade');
		} catch (e) {
			fill(el, errorBox(e, () => ctx.navigate('arcade/', { replace: true })));
			return;
		}
		const usageBox = h('div');
		const pwaBox = h('div');

		function drawUsage() {
			const max = Math.max(1, ...d.usage.tables.map((t) => t.bytes));
			fill(usageBox, 
								h(
					'ul',
					{ class: 'op-mini' },
					d.usage.tables.map((t) =>
						h('li', null, h('span', { class: 'op-mini__t' }, { scores: 'رکوردها', players: 'بازیکنان', rooms: 'اتاق‌ها' }[t.name] || t.name), h('span', { class: 'op-mini__v' }, num(t.rows), ' ردیف'), h('span', { class: 'op-meter', 'aria-hidden': 'true' }, h('i', { style: { width: Math.max(3, (t.bytes / max) * 100) + '%' } })), h('span', { class: 'op-mini__v' }, bytes(t.bytes))),
					),
				),
			);
		}
		function drawPwa() {
			const p = d.pwa;
			fill(pwaBox, 
				h('dl', { class: 'op-stats is-5' }, [
					['پیشنهاد دیده‌شده', p.offer],
					['مرورگر آماده‌ی نصب', p.prompt],
					['پذیرفته', p.accepted],
					['رد شده', p.dismissed],
					['نصب‌شده', p.installed],
					['راهنمای iOS', p.ios_sheet],
				].map(([k, v]) => h('div', { class: 'op-stat' }, h('dt', null, k), h('dd', null, num(v))))),
			);
		}
		drawUsage();
		drawPwa();

		// Storage form.
		let mode = d.storage.mode;
		const keep = h('input', { type: 'number', min: '10', max: '5000', step: '10', class: 'op-input', value: d.storage.keep, inputmode: 'numeric', dir: 'ltr' });
		const snap = h('input', { type: 'number', min: '0', max: '720', class: 'op-input', value: d.storage.snap, inputmode: 'numeric', dir: 'ltr' });
		const saveBtn = h('button', { type: 'submit', class: 'op-btn is-primary' }, 'ذخیره تنظیمات');
		const form = h(
			'form',
			{ class: 'op-form', novalidate: true },
			h('div', { class: 'op-field' }, h('span', { class: 'op-field__label' }, 'حالت ذخیره‌سازی'), seg([
				{ value: 'light', label: 'روی سرور' },
				{ value: 'local', label: 'فقط مرورگر' },
			], mode, (v) => (mode = v), 'حالت ذخیره‌سازی'), h('p', { class: 'op-field__hint' }, 'در حالت «فقط مرورگر» هیچ امتیازی روی سرور ذخیره نمی‌شود؛ اتاق‌های آنلاین در هر دو حالت کار می‌کنند.')),
			h('div', { class: 'op-row2' }, field('حداکثر رکورد برای هر بازی', keep, '۱۰ تا ۵۰۰۰'), field('نگهداری بازی نیمه‌تمام (ساعت)', snap, '۰ = همیشه')),
			h('div', { class: 'op-actions' }, saveBtn),
		);
		form.addEventListener('submit', async (e) => {
			e.preventDefault();
			saveBtn.disabled = true;
			try {
				d = { ...d, ...(await api('settings', { method: 'POST', body: { mode, keep: parseInt(latin(keep.value), 10) || 200, snap: parseInt(latin(snap.value), 10) || 0 } })) };
				keep.value = d.storage.keep;
				snap.value = d.storage.snap;
				toast('تنظیمات ذخیره‌سازی ذخیره شد');
			} catch (err) {
				toast(err.message, { tone: 'err' });
			} finally {
				saveBtn.disabled = false;
			}
		});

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

		const toggle = (label, hint, on, save) =>
			h('label', { class: 'op-toggle' }, h('span', null, label, h('small', null, hint)), sw(on, label, async (v, set) => {
				try {
					await save(v);
					toast(label + (v ? ' روشن شد' : ' خاموش شد'));
				} catch (e) {
					set(!v);
					toast(e.message, { tone: 'err' });
				}
			}));

		function texts() {
			const inputs = d.texts.map((t) => ({ t, el: t.rows ? h('textarea', { class: 'op-input', rows: t.rows }, t.value) : h('input', { type: 'text', class: 'op-input', value: t.value }) }));
			const go = h('button', { type: 'submit', class: 'op-btn is-primary' }, 'ذخیره');
			const f = h('form', { class: 'op-form', novalidate: true }, inputs.map((x) => field(x.t.label, x.el)), h('div', { class: 'op-actions' }, go));
			const s = sheet('متن‌های صفحه گیم‌سنتر', f);
			f.addEventListener('submit', async (e) => {
				e.preventDefault();
				go.disabled = true;
				try {
					d = await api('arcade', { method: 'POST', body: { texts: Object.fromEntries(inputs.map((x) => [x.t.key, x.el.value])) } });
					s.close();
					toast('متن‌ها ذخیره شد');
				} catch (err) {
					toast(err.message, { tone: 'err' });
					go.disabled = false;
				}
			});
		}

		const sec = (title, ...kids) => h('section', { class: 'op-sec' }, h('h2', { class: 'op-sec__title' }, title), kids);
		fill(
			el,
			sec(
				'امکانات',
				h(
					'div',
					{ class: 'op-card op-toggles' },
					d.switches.map((s) => toggle(s.label, s.hint, s.on, (v) => api('arcade', { method: 'POST', body: { on: { [s.key]: v } } }))),
					toggle('بنر «وقت استراحت»', 'پیشنهاد بازی بعد از مقاله‌ها و در صفحه ۴۰۴', d.nudge, (v) => api('settings', { method: 'POST', body: { nudge: v } })),
				),
			),
			sec('صفحه گیم‌سنتر', h('div', { class: 'op-card op-toggles' }, h('button', { type: 'button', class: 'op-link-row', onClick: texts }, h('span', null, 'متن‌ها و تیترها'), icon('chevron', 18)), h('a', { class: 'op-link-row', href: ctx.boot.base + 'games/', 'data-nav': '' }, h('span', null, 'ترتیب، ژانر و راهنمای هر بازی'), icon('chevron', 18)))),
			sec('نصب روی گوشی', h('div', { class: 'op-card' }, pwaBox, h('div', { class: 'op-actions' }, action('صفر کردن شمارنده‌ها', 'refresh', async () => {
				if (!(await confirmBox('صفر کردن شمارنده‌ها', 'شمارنده‌های نصب گیم‌سنتر صفر شوند؟', { ok: 'صفر کن', danger: true }))) return;
				d = { ...d, ...(await api('settings/pwa-reset', { method: 'POST' })) };
				drawPwa();
				toast('شمارنده‌ها صفر شد');
			})))),
			sec('ذخیره امتیازها', h('div', { class: 'op-card' }, form)),
			sec('فضای اشغال‌شده', h('div', { class: 'op-card' }, usageBox, h('div', { class: 'op-actions' }, action('پاکسازی الان', 'broom', async () => {
				if (!(await confirmBox('پاکسازی جداول', 'رکوردهای پایین‌تر از سقف (بازیکنان غیرفعال ۳۰+ روز)، بازیکنان کم‌فعالیت ۱۸۰+ روز و اتاق‌های تمام‌شده حذف می‌شوند.', { ok: 'پاکسازی', danger: true }))) return;
				d = { ...d, ...(await api('settings/cleanup', { method: 'POST' })) };
				drawUsage();
				const r = d.cleanup.rows;
				toast(`حذف شد: ${num(r.scores)} رکورد، ${num(r.players)} بازیکن، ${num(r.rooms)} اتاق`, { ms: 7000 });
			})))),
		);
		return null;
	},
};
