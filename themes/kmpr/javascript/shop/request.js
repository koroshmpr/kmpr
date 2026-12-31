/**
 * Shop purchase request dialog — Alpine.data('shopRequest', productId) (template-parts/shop/request.php).
 * Boot JSON: <script type="application/json" data-shop-boot="ID"> from kmpr_shop_request_boot().
 * POST {rest} with X-WP-Nonce → 201 {ok, code, track, message} | 4xx {ok:false, message, field}.
 * First step 'plan' = plan radios and/or add-on checkboxes (boot.product.addons); add-on picks live in $store.shop.addons
 * so toggles made on the page (template-parts/shop/addons.php) are already ticked here. Sends `addons: [keys]`.
 */
import { latin, fa, lockScroll, copyText } from './utils';
import { saveTrackLink } from '../request-saved';

/** 09xxxxxxxxx from «۰۹۱۲ ۳۴۵ ۶۷۸۹», «+98 912…», «0098…», «912…». '' when it can't be a mobile number. */
export function normalizePhone(raw) {
	let v = latin(raw).replace(/[\s\-().+]/g, '');
	if (v.startsWith('0098')) v = '0' + v.slice(4);
	else if (v.startsWith('98') && v.length === 12) v = '0' + v.slice(2);
	else if (v.startsWith('9') && v.length === 10) v = '0' + v;
	return /^09\d{9}$/.test(v) ? v : '';
}

const EMPTY_ERRORS = () => ({ plan: '', name: '', phone: '', email: '', telegram: '', channel: '', message: '' });

export default function shopRequest(pid = 0) {
	let boot = {};
	try {
		boot = JSON.parse(document.querySelector(`[data-shop-boot="${pid}"]`)?.textContent || '{}');
	} catch (e) { /* keep defaults */ }
	const user = boot.user || {};
	const plans = (boot.product && boot.product.plans) || [];
	const addons = (boot.product && Array.isArray(boot.product.addons) && boot.product.addons) || [];
	const hasFirst = plans.length > 0 || addons.length > 0;

	return {
		pid: Number(pid),
		boot,
		step: 'contact',
		sending: false,
		error: '',
		errors: EMPTY_ERRORS(),
		code: '',
		track: '/track/',
		doneMessage: '',
		sentAddons: [], // names of the add-ons sent with the request (success screen)
		copied: false,
		_locked: false,
		startedAt: Date.now(),
		form: {
			name: user.name || '',
			phone: user.phone || '',
			email: user.email || '',
			telegram: '',
			channel: 'call',
			message: '',
			website_url_confirm: '', // honeypot
		},

		init() {
			this.$watch('$store.shop.open', (id) => {
				if (id === this.pid) this.show();
				else if (this.$refs.dlg?.open) this.$refs.dlg.close();
			});
			// «…#request» links (product cards, other pages) open the dialog on arrival
			const fromHash = () => {
				if (location.hash === '#request' && this.pid === this.$store.shop.pid) {
					this.$store.shop.request();
					history.replaceState(null, '', location.pathname + location.search);
				}
			};
			window.addEventListener('hashchange', fromHash);
			setTimeout(fromHash, 150);
		},

		fa,

		/** Chosen add-on keys that this product really offers. */
		pickedAddons() {
			const keys = this.$store.shop.addonList(this.pid);
			return addons.filter((a) => keys.includes(a.key)).map((a) => a.key);
		},

		addonCount() {
			return this.pickedAddons().length;
		},

		planName() {
			const p = plans.find((x) => x.key === this.$store.shop.plan);
			return plans.length && p ? p.name : '';
		},

		show() {
			const dlg = this.$refs.dlg;
			if (!dlg || dlg.open) return;
			if (this.step !== 'done') {
				// Add-ons always get their chance on the first step; a plan CTA alone skips it.
				this.step = (plans.length && !this.$store.shop.explicit) || addons.length ? 'plan' : 'contact';
				if (plans.length && !plans.some((x) => x.key === this.$store.shop.plan)) this.step = 'plan';
				if (!hasFirst) this.step = 'contact';
			}
			dlg.showModal();
			if (!this._locked) lockScroll((this._locked = true));
			this.focusStep();
		},

		close() {
			if (this.sending) return;
			this.$refs.dlg?.close();
		},

		onClose() {
			if (this._locked) lockScroll((this._locked = false));
			if (this.$store.shop.open === this.pid) this.$store.shop.open = 0;
			const back = this.$store.shop.opener;
			if (back && typeof back.focus === 'function' && document.contains(back)) back.focus();
		},

		focusStep() {
			this.$nextTick(() => {
				const dlg = this.$refs.dlg;
				if (!dlg) return;
				let el = null;
				if (this.step === 'plan') el = dlg.querySelector('input[type=radio]:checked') || dlg.querySelector('input[type=radio], input[type=checkbox]');
				else if (this.step === 'contact') el = [...dlg.querySelectorAll('.kmpr-input')].find((i) => !i.value) || dlg.querySelector('.kmpr-input');
				else el = dlg.querySelector('h2');
				// Don't pop the keyboard on phones just for opening the dialog
				if (this.step === 'contact' && window.matchMedia('(pointer: coarse)').matches) el = dlg.querySelector('h2');
				el?.focus({ preventScroll: false });
				if (this.$refs.body) this.$refs.body.scrollTop = 0;
			});
		},

		toContact() {
			if (plans.length && !plans.some((x) => x.key === this.$store.shop.plan)) {
				this.errors.plan = 'لطفاً یکی از پلن‌ها را انتخاب کنید.';
				return;
			}
			this.errors.plan = '';
			this.step = 'contact';
			this.focusStep();
		},

		validate() {
			const e = EMPTY_ERRORS();
			const name = this.form.name.trim();
			if (name.length < 2) e.name = 'نام خود را وارد کنید.';
			if (!this.form.phone.trim()) e.phone = 'شماره موبایل را وارد کنید.';
			else if (!normalizePhone(this.form.phone)) e.phone = 'شماره موبایل معتبر نیست (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).';
			if (this.form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(latin(this.form.email))) e.email = 'ایمیل معتبر نیست.';
			if (this.form.telegram && !/^@?[A-Za-z0-9_]{4,32}$/.test(latin(this.form.telegram))) e.telegram = 'آیدی تلگرام فقط حروف انگلیسی، عدد و _ است.';
			if (this.form.message.length > 2000) e.message = 'توضیحات حداکثر ۲۰۰۰ کاراکتر باشد.';
			this.errors = e;
			const bad = Object.keys(e).find((k) => e[k]);
			if (bad) this.focusField(bad);
			return !bad;
		},

		focusField(field) {
			this.$nextTick(() => {
				const map = { name: 'name', phone: 'phone', email: 'email', telegram: 'tg', message: 'msg' };
				const el = this.$refs.dlg?.querySelector(`#rq${this.pid}-${map[field] || field}`);
				el?.focus();
			});
		},

		fail(message, field = '') {
			this.sending = false;
			if (field && field in this.errors) {
				this.errors[field] = message;
				if (field === 'plan' && hasFirst) {
					this.step = 'plan';
					this.focusStep();
				} else this.focusField(field);
			} else {
				this.error = message;
				this.$nextTick(() => this.$refs.body && (this.$refs.body.scrollTop = 0));
			}
		},

		async submit() {
			if (this.sending || this.step !== 'contact') return;
			this.error = '';
			if (!this.validate()) return;
			if (!boot.rest) return this.fail('فرم در دسترس نیست؛ لطفاً تماس بگیرید یا در پیام‌رسان پیام بدهید.');
			this.sending = true;
			try {
				const res = await fetch(boot.rest, {
					method: 'POST',
					credentials: 'same-origin',
					headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-WP-Nonce': boot.nonce || '' },
					body: JSON.stringify({
						product_id: this.pid,
						plan: plans.length ? this.$store.shop.plan : '',
						addons: this.pickedAddons(),
						name: this.form.name.trim(),
						phone: normalizePhone(this.form.phone),
						email: latin(this.form.email).trim(),
						telegram: latin(this.form.telegram).trim(),
						channel: this.form.channel,
						message: this.form.message.trim(),
						source: location.href,
						website_url_confirm: this.form.website_url_confirm,
						started_at: this.startedAt,
					}),
				});
				let data = {};
				try { data = await res.json(); } catch (e) { /* non-JSON error page */ }
				if (!res.ok || !data.ok) {
					const msg = data.message || (res.status === 429 ? 'تعداد درخواست‌ها زیاد بود؛ چند دقیقه دیگر دوباره تلاش کنید.' : 'ارسال ناموفق بود. لطفاً دوباره تلاش کنید.');
					return this.fail(msg, data.field || '');
				}
				const sent = this.pickedAddons();
				this.sentAddons = addons.filter((a) => sent.includes(a.key)).map((a) => a.name);
				this.code = data.code || '';
				this.track = data.track || '/track/';
				saveTrackLink(this.track, `خرید ${document.querySelector('h1')?.textContent.trim() || ''}`);
				this.doneMessage = data.message || 'درخواست شما رسید. به‌زودی از راهی که انتخاب کردید با شما تماس می‌گیرم.';
				this.sending = false;
				this.step = 'done';
				this.focusStep();
			} catch (e) {
				this.fail('اتصال برقرار نشد. اینترنت را بررسی کنید و دوباره تلاش کنید.');
			}
		},

		async copyCode() {
			if (!this.code) return;
			if (await copyText(this.code)) {
				this.copied = true;
				setTimeout(() => (this.copied = false), 1800);
			}
		},
	};
}
