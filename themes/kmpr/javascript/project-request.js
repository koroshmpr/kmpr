/**
 * Project Request wizard (Alpine component).
 * Posts to /wp-json/kmpr/v1/project-request — server stores the lead and notifies Telegram.
 */
import { saveTrackLink } from './request-saved';

const DRAFT_KEY = 'kmpr_request_draft_v1'; // the project itself, 14 days
const CONTACT_KEY = 'kmpr_request_contact_v1'; // name, phone, …: only while this tab is open (shared computers)
const CONTACT_FIELDS = ['name', 'phone', 'email', 'telegram', 'channel'];
const DRAFT_DAYS = 14;
const SEND_TIMEOUT = 30000;

const newId = () =>
	window.crypto && window.crypto.randomUUID
		? window.crypto.randomUUID()
		: Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10).padEnd(8, '0')).join('-');

const readStore = (name, key) => {
	try {
		const value = JSON.parse(window[name].getItem(key) || 'null');
		return value && typeof value === 'object' ? value : null;
	} catch (e) {
		return null; // storage unavailable
	}
};
const writeStore = (name, key, value) => {
	try {
		if (value) window[name].setItem(key, JSON.stringify(value));
		else window[name].removeItem(key);
	} catch (e) {
		/* storage unavailable */
	}
};

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const toLatinDigits = (value) =>
	String(value || '')
		.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
		.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

export default function projectRequest(config = {}) {
	return {
		options: config.options || {},
		endpoint: config.endpoint || '/wp-json/kmpr/v1/project-request',
		service: config.service || '',
		directTelegram: config.telegram || '',
		step: 1,
		dir: 1, // 1 = forward, -1 = back (drives slide direction)
		totalSteps: 5,
		stepLabels: config.steps || [],
		kb: false, // on-screen keyboard open (phones)
		launched: false,
		status: 'idle', // idle | sending | done | error
		errorMessage: '', // general errors, shown above the action bar
		offerTelegram: false,
		errors: {}, // field → message, shown under the field
		trackUrl: '',
		trackingCode: '',
		copied: false,
		more: false, // more content below the fold of this step
		kbHeight: 0, // height of the form while the keyboard is open: down to the keyboard, so the button sits right above it
		trail: [1], // steps behind the browser's back button
		requestId: newId(),
		startedAt: performance.now(),
		form: {
			type: config.defaultType || '',
			features: [],
			budget: '',
			timeline: '',
			business: '',
			reference: '',
			message: '',
			name: '',
			phone: '',
			email: '',
			telegram: '',
			channel: 'telegram',
			website_url_confirm: '', // honeypot
		},

		init() {
			const saved = readStore('localStorage', DRAFT_KEY);
			if (saved && (!saved.at || Date.now() - saved.at < DRAFT_DAYS * 864e5)) this.restore(saved);
			this.restore(readStore('sessionStorage', CONTACT_KEY), CONTACT_FIELDS);
			if (config.defaultType) this.form.type = config.defaultType;
			const preset = new URLSearchParams(window.location.search).get('project');
			if (preset && this.options.types && this.options.types[preset]) {
				this.form.type = preset;
			}
			this.initViewport();
			this.saveDraft(); // also takes contact data out of drafts written by older versions
			this.$watch('form', () => this.saveDraft(), { deep: true });
			this.initHistory();
			this.initScrollHint();
		},

		// Take over only known fields with valid values.
		restore(saved, only) {
			if (!saved) return;
			const groups = { type: 'types', budget: 'budgets', timeline: 'timelines', channel: 'channels' };
			for (const key of only || Object.keys(this.form)) {
				const value = saved[key];
				if (key === 'website_url_confirm' || value === undefined) continue;
				if (key === 'features') {
					if (Array.isArray(value)) this.form.features = value.filter((f) => this.label('features', f));
				} else if (typeof value === 'string' && (!groups[key] || !value || this.label(groups[key], value))) {
					this.form[key] = value;
				}
			}
		},

		saveDraft() {
			const project = { at: Date.now() };
			const contact = {};
			for (const [key, value] of Object.entries(this.form)) {
				if (key === 'website_url_confirm') continue;
				(CONTACT_FIELDS.includes(key) ? contact : project)[key] = value;
			}
			writeStore('localStorage', DRAFT_KEY, project);
			writeStore('sessionStorage', CONTACT_KEY, contact);
		},

		// The phone's back button goes one step back instead of leaving a half-filled form.
		initHistory() {
			const state = window.history.state && window.history.state.rq;
			if (state && Array.isArray(state) && this.form.type) {
				this.trail = state;
				this.step = Math.min(Math.max(state[state.length - 1] || 1, 1), this.totalSteps);
				if (this.step > 1) requestAnimationFrame(() => (this.isCompact() ? this.$refs.hold : this.$root).scrollIntoView({ behavior: 'instant', block: 'start' }));
			}
			window.addEventListener('popstate', (e) => {
				const trail = e.state && e.state.rq;
				if (!Array.isArray(trail) || this.status === 'done') return;
				this.trail = trail;
				if (trail.length === 1) window.history.scrollRestoration = 'auto';
				this.show(trail[trail.length - 1]);
			});
		},

		remember(trail, replace = false) {
			this.trail = trail;
			window.history.scrollRestoration = 'manual'; // moving between steps never moves the page
			const state = { ...(window.history.state || {}), rq: [...trail] };
			window.history[replace ? 'replaceState' : 'pushState'](state, '');
		},

		initScrollHint() {
			const vp = this.$refs.viewport;
			if (!vp || !('ResizeObserver' in window)) return;
			const watch = new ResizeObserver(() => this.measure());
			watch.observe(vp);
			for (const step of vp.children) watch.observe(step);
		},

		measure() {
			const vp = this.$refs.viewport;
			if (vp) this.more = vp.scrollHeight - vp.clientHeight - vp.scrollTop > 12;
		},

		isCompact() {
			return window.matchMedia('(max-width: 1023.98px)').matches;
		},

		// Phones: links to #smart-configurator land on the form's own screen, not on the intro above it.
		// Keyboard: the form ends at the keyboard's edge, and the progress header collapses while typing.
		initViewport() {
			const toCard = (smooth) => {
				if (!this.isCompact()) return;
				this.toScreen(smooth);
			};
			if (window.location.hash === '#smart-configurator') {
				requestAnimationFrame(() => toCard(false));
			}
			document.addEventListener('click', (e) => {
				const a = e.target.closest && e.target.closest('a[href$="#smart-configurator"]');
				if (!a || !this.isCompact()) return;
				const url = new URL(a.href, window.location.href);
				if (url.pathname !== window.location.pathname) return;
				e.preventDefault();
				history.replaceState(history.state, '', '#smart-configurator');
				toCard(true);
			});
			if ('IntersectionObserver' in window && this.$refs.card) {
				// The form has (nearly) the whole screen: the site's header and tab bar step aside, and come back a bit later than they left.
				const root = document.documentElement;
				new IntersectionObserver(([entry]) => {
					const seen = entry.intersectionRatio;
					if (seen > 0.9) root.classList.add('rq-focus');
					else if (seen < 0.8) root.classList.remove('rq-focus');
				}, { threshold: [0, 0.5, 0.8, 0.9, 0.95] }).observe(this.$refs.card);
				const typing = (on) => root.classList.toggle('rq-typing', on);
				this.$refs.card.addEventListener('focusin', (e) => typing(e.target.matches('input:not([type=radio]), textarea')));
				this.$refs.card.addEventListener('focusout', () => typing(false));
			}
			const vv = window.visualViewport;
			if (vv) {
				const onResize = () => {
					this.kb = this.isCompact() && vv.height < window.innerHeight * 0.78;
					this.kbHeight = this.kb && this.$refs.card ? Math.round(vv.offsetTop + vv.height - Math.max(0, this.$refs.card.getBoundingClientRect().top)) : 0;
					if (this.kb && document.activeElement) this.$nextTick(() => this.revealField(document.activeElement));
				};
				vv.addEventListener('resize', onResize, { passive: true });
				vv.addEventListener('scroll', () => this.kb && onResize(), { passive: true });
			}
		},

		// Phones: the page stops where the form fills the screen.
		toScreen(smooth = true) {
			this.$refs.hold.scrollIntoView({ behavior: smooth && !reduceMotion() ? 'smooth' : 'instant', block: 'start' });
		},

		// Keep the focused field visible above the keyboard by scrolling only the card's own step area
		// (scrollIntoView would also move the page and push the action bar off-screen).
		focusField(e) {
			const el = e.target;
			if (!el || !el.matches('input:not([type=radio]), textarea') || !this.isCompact()) return;
			setTimeout(() => this.revealField(el), 320);
		},

		revealField(el) {
			const vp = this.$refs.viewport;
			if (!vp || !vp.contains(el)) return;
			const v = vp.getBoundingClientRect();
			const vv = window.visualViewport;
			const bottom = Math.min(v.bottom, vv ? vv.offsetTop + vv.height : v.bottom);
			const r = el.getBoundingClientRect();
			const label = el.id ? vp.querySelector(`label[for="${el.id}"]`) : null;
			const top = label ? Math.min(label.getBoundingClientRect().top, r.top) : r.top;
			if (top < v.top + 8) vp.scrollTop -= v.top + 8 - top;
			else if (r.bottom > bottom - 16) vp.scrollTop += Math.min(r.bottom - (bottom - 16), top - v.top - 8);
		},

		// How "built" the live preview is (0–100), weighted by what the user has filled.
		get completion() {
			const f = this.form;
			if (this.ready) return 100; // everything else is optional
			let c = 0;
			if (f.type) c += 25;
			c += Math.min(f.features.length, 4) * 5;
			if (f.budget) c += 8;
			if (f.timeline) c += 7;
			if (f.business.trim()) c += 8;
			if (f.reference.trim()) c += 4;
			if (f.message.trim().length > 10) c += 8;
			if (f.name.trim().length > 1) c += 8;
			if (this.phoneNumber()) c += 12;
			return Math.min(95, c);
		},

		get ready() {
			return !!this.form.type && this.form.name.trim().length > 1 && !!this.phoneNumber();
		},

		// Choices so far, for the last step.
		get picks() {
			const f = this.form;
			const n = f.features.length;
			return [
				{ step: 1, text: this.label('types', f.type) },
				{ step: 2, text: n ? `${n.toLocaleString('fa-IR')} امکان` : '' },
				{ step: 3, text: f.budget && f.budget !== 'unknown' ? this.label('budgets', f.budget).replace(' تومان', '') : '' },
				{ step: 3, text: this.label('timelines', f.timeline).replace(/\s*\(.*\)/, '') },
			].filter((item) => item.text);
		},

		// 09xxxxxxxxx, or '' when it is not an Iranian mobile number.
		phoneNumber() {
			const digits = toLatinDigits(this.form.phone).replace(/\D+/g, '');
			const m = digits.match(/^(?:0098|98|0)?0?(9\d{9})$/);
			return m ? `0${m[1]}` : '';
		},

		has(feature) {
			return this.form.features.includes(feature);
		},

		get brandName() {
			return this.form.business.trim() || 'برند شما';
		},

		get previewUrl() {
			const ref = this.form.reference.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
			if (ref) return ref;
			const slug = this.form.business.trim() ? 'your-brand' : 'your-site';
			return `${slug}.ir`;
		},

		label(group, key) {
			return (this.options[group] && this.options[group][key]) || '';
		},

		pickType(id) {
			this.form.type = id;
			this.errorMessage = '';
			clearTimeout(this.pickTimer); // a second tap within the pause: the last choice counts, one step only
			this.pickTimer = setTimeout(() => this.step === 1 && this.go(2), 180);
		},

		toggleFeature(id) {
			const i = this.form.features.indexOf(id);
			if (i > -1) this.form.features.splice(i, 1);
			else this.form.features.push(id);
		},

		canLeave(step) {
			if (step === 1 && !this.form.type) {
				this.fail('ابتدا نوع پروژه را انتخاب کنید.');
				return false;
			}
			return true;
		},

		go(target) {
			if (this.status === 'sending') return;
			if (target > this.step) {
				for (let s = this.step; s < target; s++) {
					if (!this.canLeave(s)) return;
				}
			}
			const next = Math.min(Math.max(target, 1), this.totalSteps);
			if (next === this.step) return;
			const trail = this.trail;
			const at = trail.lastIndexOf(next);
			this.show(next);
			if (at > -1 && at < trail.length - 1) window.history.go(at - (trail.length - 1));
			else if (next > trail[trail.length - 1]) {
				if (trail.length === 1) this.remember(trail, true);
				this.remember([...trail, next]);
			} else this.remember([...trail.slice(0, -1), next], true);
		},

		show(next) {
			this.errorMessage = '';
			this.offerTelegram = false;
			if (next === this.step) return;
			this.dir = next >= this.step ? 1 : -1;
			// The card has a fixed height and steps cross-fade in the same grid cell: the page never changes height.
			this.step = next;
			const vp = this.$refs.viewport;
			if (vp) vp.scrollTop = 0;
			this.$nextTick(() => {
				const card = this.$refs.card;
				if (!card) return;
				const r = card.getBoundingClientRect();
				if (this.isCompact()) {
					// Phones: the card is one screen — make sure all of it (incl. the action bar) is visible.
					if (Math.abs(r.top) > 4) this.toScreen();
				} else if (r.top < -40) {
					// Desktop: only nudge when the card's top is genuinely out of sight (never jump).
					window.scrollBy({ top: r.top - 96, behavior: 'smooth' });
				}
				// Move focus to the new step's title for keyboard / screen-reader users (no scroll jump).
				const stepEl = card.querySelectorAll('.rq-step')[this.step - 1];
				const title = stepEl && stepEl.querySelector('.rq-title');
				if (title && (card.contains(document.activeElement) || document.activeElement === document.body)) title.focus({ preventScroll: true });
			});
		},

		fail(message, offerTelegram = false) {
			this.errorMessage = message;
			this.offerTelegram = offerTelegram && !!this.directTelegram;
		},

		// Errors of fields sit under the field; the first one gets the focus.
		failFields(errors) {
			this.errors = errors;
			const first = ['name', 'phone', 'email'].find((f) => errors[f]);
			if (!first) return;
			if (this.step !== this.totalSteps) this.go(this.totalSteps);
			this.$nextTick(() => {
				const el = document.getElementById(`rq-${first}`);
				if (!el) return;
				el.focus({ preventScroll: true });
				this.revealField(el);
			});
		},

		clearError(field) {
			if (this.errors[field]) this.errors = { ...this.errors, [field]: '' };
		},

		checkPhone() {
			if (!this.form.phone.trim() || this.phoneNumber()) return;
			this.errors = { ...this.errors, phone: 'شماره کامل نیست؛ نمونه درست: ۰۹۱۲۱۲۳۴۵۶۷' };
		},

		// Enter / «بعدی» on the keyboard: next field first, next step only after the last one.
		enterKey(e) {
			const el = e.target;
			if (e.isComposing || !el.matches('input:not([type=radio])')) return;
			const fields = [...this.$refs.viewport.querySelectorAll('input:not([type=radio]), textarea')].filter((f) => f.offsetParent);
			const next = fields[fields.indexOf(el) + 1];
			if (!next) return;
			e.preventDefault();
			next.focus();
		},

		validateContact() {
			const errors = {};
			const email = this.form.email.trim();
			if (this.form.name.trim().length < 2) errors.name = 'نامتان را بنویسید.';
			if (!this.phoneNumber()) errors.phone = this.form.phone.trim() ? 'شماره کامل نیست؛ نمونه درست: ۰۹۱۲۱۲۳۴۵۶۷' : 'شماره موبایل را بنویسید.';
			if (this.form.channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
				errors.email = email ? 'ایمیل کامل نیست؛ نمونه درست: name@example.com' : 'برای جواب با ایمیل، آدرس ایمیل را بنویسید.';
			}
			this.failFields(errors);
			if (Object.keys(errors).length) return false;
			this.form.phone = this.phoneNumber();
			return true;
		},

		async submit() {
			if (this.status === 'sending') return;
			this.errorMessage = '';
			this.offerTelegram = false;
			if (!this.form.type) {
				this.go(1);
				return this.fail('ابتدا نوع پروژه را انتخاب کنید.');
			}
			if (!this.validateContact()) return;

			this.status = 'sending';
			const abort = new AbortController();
			const timer = setTimeout(() => abort.abort(), SEND_TIMEOUT);
			const { channel } = this.form;
			try {
				// The server takes anything under two seconds for a robot; a restored draft can be sent faster than that.
				const early = 2100 - (performance.now() - this.startedAt);
				if (early > 0) await new Promise((r) => setTimeout(r, early));
				const response = await fetch(this.endpoint, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					credentials: 'omit',
					signal: abort.signal,
					body: JSON.stringify({
						...this.form,
						// Only what the chosen channel shows on screen.
						email: channel === 'email' ? this.form.email.trim() : '',
						telegram: channel === 'telegram' ? this.form.telegram.trim() : '',
						reference: this.normalizedReference(),
						service: this.service,
						source: window.location.href,
						rid: this.requestId, // the server answers a repeated send with the same code
						elapsed: Math.round(performance.now() - this.startedAt),
					}),
				});
				const data = await response.json().catch(() => ({}));
				if (!response.ok || !data.ok) {
					this.status = 'error';
					if (data.field === 'type') {
						this.go(1);
						return this.fail(data.message);
					}
					if (['name', 'phone', 'email'].includes(data.field)) return this.failFields({ [data.field]: data.message });
					return this.fail(data.message || 'سایت نتوانست درخواست را ثبت کند. نوشته‌هایتان همین‌جا مانده؛ دوباره بزنید.', true);
				}
				await this.finish(data.code, data.track);
			} catch (e) {
				this.status = 'error';
				this.fail(
					e && e.name === 'AbortError'
						? 'پاسخ دیر رسید. دوباره بزنید؛ درخواستتان دو بار ثبت نمی‌شود.'
						: 'اتصال برقرار نشد. نوشته‌هایتان همین‌جا مانده؛ اینترنت را ببینید و دوباره بزنید.',
					true
				);
			} finally {
				clearTimeout(timer);
			}
		},

		async finish(code, track = '') {
			this.trackingCode = code;
			this.trackUrl = track;
			saveTrackLink(track, this.label('types', this.form.type)); // /track/ opens it on this device without the code
			writeStore('localStorage', DRAFT_KEY, null);
			if (typeof window.gtag === 'function') window.gtag('event', 'generate_lead', { project_type: this.form.type });
			if (!this.isCompact() && !reduceMotion()) {
				this.launched = true; // the preview beside the form plays its launch (phones have no preview: no waiting)
				await new Promise((r) => setTimeout(r, 1400));
			}
			this.status = 'done';
			// Back now leaves the page instead of walking through the steps of a sent request.
			const behind = this.trail.length - 1;
			this.trail = [1];
			if (behind) window.history.go(-behind);
			setTimeout(() => {
				const { card, doneTitle } = this.$refs;
				if (doneTitle) doneTitle.focus({ preventScroll: true });
				if (card && this.isCompact() && Math.abs(card.getBoundingClientRect().top) > 4) this.toScreen();
			}, 80);
		},

		normalizedReference() {
			const ref = this.form.reference.trim();
			if (!ref) return '';
			return /^https?:\/\//i.test(ref) ? ref : `https://${ref}`;
		},

		summaryText() {
			const features = this.form.features.map((f) => this.label('features', f)).join('، ');
			return [
				this.trackingCode ? `سلام کوروش، درخواست پروژه ${this.trackingCode} را ثبت کردم.` : 'سلام کوروش، برای یک پروژه پیام می‌دهم.',
				`نوع پروژه: ${this.label('types', this.form.type)}`,
				features ? `امکانات: ${features}` : '',
				this.form.budget ? `بودجه: ${this.label('budgets', this.form.budget)}` : '',
				this.form.timeline ? `زمان: ${this.label('timelines', this.form.timeline)}` : '',
				!this.trackingCode && this.form.message.trim() ? this.form.message.trim().slice(0, 600) : '',
			]
				.filter(Boolean)
				.join('\n');
		},

		// Telegram opens with the request already written in the message box.
		get telegramLink() {
			const url = this.directTelegram;
			return /^https:\/\/t\.me\/\w+$/.test(url) ? `${url}?text=${encodeURIComponent(this.summaryText())}` : url;
		},

		async copyCode() {
			try {
				await navigator.clipboard.writeText(this.trackingCode);
				this.copied = true;
				setTimeout(() => (this.copied = false), 2000);
			} catch (e) {
				// No clipboard access: select the code so it can be copied by hand.
				const code = this.$refs.card.querySelector('code');
				if (code) window.getSelection().selectAllChildren(code);
			}
		},

		reset() {
			this.form = { ...this.form, type: '', features: [], budget: '', timeline: '', business: '', reference: '', message: '' };
			this.status = 'idle';
			this.launched = false;
			this.trackingCode = '';
			this.trackUrl = '';
			this.errors = {};
			this.errorMessage = '';
			this.requestId = newId();
			this.startedAt = performance.now();
			this.dir = -1;
			this.step = 1;
			this.$nextTick(() => {
				const title = this.$refs.card.querySelector('.rq-step .rq-title');
				if (title) title.focus({ preventScroll: true });
			});
		},
	};
}
