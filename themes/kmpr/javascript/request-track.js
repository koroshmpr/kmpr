/**
 * /track/ — follow a request and write back (Alpine component). Markup: template-parts/services/track.php, server: inc/request-thread.php.
 * New answers are looked for when the page comes back to the front and once a minute while it is visible (half an hour at most).
 */
import { savedRequests, saveRequest, forgetRequest } from './request-saved';

const EVERY = 60000;
const LONGEST = 30;
const CURRENT = 'kmpr_track_now'; // the open conversation survives a reload of this tab
const latin = (v) => String(v || '').replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const day = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long' });
const hour = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' });
const session = (v) => {
	try {
		if (v === undefined) return JSON.parse(sessionStorage.getItem(CURRENT) || 'null');
		if (v) sessionStorage.setItem(CURRENT, JSON.stringify(v));
		else sessionStorage.removeItem(CURRENT);
	} catch (e) {
		/* storage unavailable */
	}
	return null;
};

export default function requestTrack(config = {}) {
	return {
		req: null,
		saved: [],
		code: '',
		phone: '',
		text: '',
		error: '',
		news: '',
		busy: false,
		sending: false,
		asks: 0,

		get steps() {
			return ['رسید', 'گفت‌وگو', this.req?.code.startsWith('SH') ? 'پیش‌فاکتور' : 'پیشنهاد', this.req?.code.startsWith('SH') ? 'خرید' : 'شروع کار'];
		},

		init() {
			this.saved = savedRequests();
			const start = window.kmprTrack || session();
			window.kmprTrack = null;
			if (start) this.open(start);
			// A private link pasted into this open tab.
			addEventListener('hashchange', () => {
				const m = /^#([A-Z]{2}-\d{6}-[A-Z0-9]{4})\.([0-9a-f]{32})$/.exec(location.hash);
				if (!m) return;
				history.replaceState(history.state, '', location.pathname + location.search);
				this.open({ code: m[1], key: m[2] });
			});
			addEventListener('popstate', () => {
				if (this.req && !history.state?.track) this.close();
			});
			document.addEventListener('visibilitychange', () => {
				if (document.hidden) return;
				this.asks = 0;
				this.refresh();
			});
			setInterval(() => {
				if (!document.hidden && this.asks < LONGEST) this.refresh();
			}, EVERY);
			const vv = window.visualViewport;
			const fit = () => {
				if (!this.req) return;
				const kb = window.innerHeight - vv.height > 120 && vv.scale < 1.05;
				const { app, log } = this.$refs;
				app.style.height = kb ? `${vv.height}px` : '';
				app.style.top = kb ? `${vv.offsetTop}px` : '';
				app.classList.toggle('is-typing', kb);
				if (kb) log.scrollTop = log.scrollHeight;
			};
			if (vv) ['resize', 'scroll'].forEach((e) => vv.addEventListener(e, fit));
		},

		async ask(path, body) {
			const abort = new AbortController();
			const timer = setTimeout(() => abort.abort(), 25000);
			try {
				const res = await fetch(config.endpoint + path, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					credentials: 'omit',
					signal: abort.signal,
					body: JSON.stringify(body),
				});
				const data = await res.json().catch(() => ({}));
				return res.ok && data.ok ? data : { ok: false, status: res.status, message: data.message || 'سایت جواب نداد. کمی بعد دوباره بزنید.' };
			} catch (e) {
				return { ok: false, status: 0, message: 'اتصال برقرار نشد. اینترنت را ببینید و دوباره بزنید.' };
			} finally {
				clearTimeout(timer);
			}
		},

		find() {
			const code = latin(this.code).trim().toUpperCase();
			const phone = latin(this.phone).trim();
			if (!/^[A-Z]{2}-\d{6}-[A-Z0-9]{4}$/.test(code)) {
				this.error = 'کد پیگیری این شکلی است: KM-260101-ABCD';
				return this.$refs.code.focus();
			}
			if (phone.replace(/\D/g, '').length < 10) {
				this.error = 'شماره موبایل را کامل بنویسید.';
				return this.$refs.phone.focus();
			}
			return this.open({ code, phone });
		},

		openSaved(s) {
			return this.open({ code: s.code, key: s.key });
		},

		async open(who) {
			if (this.busy) return;
			this.busy = true;
			this.error = '';
			const d = await this.ask('', who);
			this.busy = false;
			if (!d.ok) {
				this.error = d.message;
				if (d.status === 404) {
					session(null);
					if (who.key) {
						forgetRequest(who.code);
						this.saved = savedRequests();
						this.error = 'این لینک دیگر باز نمی‌شود. کد پیگیری و شماره موبایل را بنویسید.';
					}
				}
				return;
			}
			this.phone = '';
			this.req = d;
			this.asks = 0;
			saveRequest(d.code, d.key, d.title);
			session({ code: d.code, key: d.key });
			this.saved = savedRequests();
			if (!history.state?.track) history.pushState({ track: 1 }, '');
			document.documentElement.classList.add('tr-open');
			this.$nextTick(() => {
				this.$refs.title.focus({ preventScroll: true });
				this.down();
			});
		},

		async refresh(byHand = false) {
			const r = this.req;
			if (!r || this.busy || this.sending) return;
			this.asks += 1;
			this.busy = byHand;
			const d = await this.ask('', { code: r.code, key: r.key });
			this.busy = false;
			if (!d.ok) {
				if (byHand) this.error = d.message;
				return;
			}
			if (this.req !== r) return; // closed, or another one opened meanwhile
			this.error = '';
			const more = d.items.length > r.items.length;
			this.news = more ? 'جواب تازه رسید.' : byHand ? 'خبر تازه‌ای نیست.' : '';
			this.req = d;
			if (more) this.$nextTick(() => this.down(true));
		},

		async send() {
			const text = this.text.trim();
			if (!text || this.sending) return;
			const r = this.req;
			this.sending = true;
			this.error = '';
			const d = await this.ask('/message', { code: r.code, key: r.key, text });
			this.sending = false;
			if (!d.ok) {
				this.error = d.message; // what was written stays in the box
				return;
			}
			this.text = '';
			this.req = d;
			this.asks = 0;
			this.news = 'پیام شما رسید.';
			this.$nextTick(() => {
				this.grow();
				this.down(true);
			});
		},

		leave() {
			if (history.state?.track) history.back(); // popstate closes it
			else this.close();
		},

		close() {
			this.req = null;
			this.error = '';
			this.news = '';
			this.text = '';
			session(null);
			this.saved = savedRequests();
			document.documentElement.classList.remove('tr-open');
			this.$nextTick(() => this.$refs.code.focus({ preventScroll: true }));
		},

		forget() {
			forgetRequest(this.req.code);
			this.leave();
		},

		down(smooth = false) {
			const { log } = this.$refs;
			const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
			log.scrollTo({ top: log.scrollHeight, behavior: smooth && !calm ? 'smooth' : 'auto' });
		},

		grow() {
			const t = this.$refs.text;
			t.style.height = 'auto';
			t.style.height = `${Math.min(t.scrollHeight + 2, 160)}px`;
		},

		when(t) {
			if (!t) return '';
			const d = new Date(t * 1000);
			return `${day.format(d)}، ${hour.format(d)}`;
		},

		// Addresses in an answer can be tapped; the customer's own text stays text.
		parts(m) {
			if (m.me) return [{ text: m.text }];
			return m.text.split(/(https?:\/\/[^\s<>"'«»]+[^\s<>"'«».,،؛:!؟?)])/).filter(Boolean).map((s) => (/^https?:\/\//.test(s) ? { url: s } : { text: s }));
		},
	};
}
