/**
 * Shop (product pages + request dialog). Lazy-loaded by app.js only when a [data-shop] element exists.
 *
 * Shop markup is rendered inside [data-shop] roots with x-ignore, so Alpine.start() skips it; once this
 * chunk has registered its components we lift x-ignore and initialise each root (initShop()).
 *
 * - store 'shop'     selected plan, open request dialog (product id), price labels, chosen add-ons (per product id;
 *                    page toggles in template-parts/shop/addons.php and the dialog checkboxes share this state)
 * - shopGallery      main image + thumbs + <dialog> lightbox (arrows RTL-aware, swipe, Esc)
 * - shopNav          sticky section nav, active section via IntersectionObserver
 * - shopDemo         device widths, iframe only after click, copy credentials
 * - shopTour         chat / checklist scene sequencing (typing indicator, replay, reduced motion)
 * - shopBar          mobile sticky buy bar visibility
 * - shopRequest      request dialog (./request.js)
 */
import shopRequest from './request';
import { reduced, isRtl, fa, lockScroll, copyText } from './utils';


function register(Alpine) {
	const root = document.querySelector('[data-shop-plan]');
	let prices = {};
	try { prices = JSON.parse(root?.dataset.shopPrices || '{}'); } catch (e) { /* noop */ }
	const firstBoot = document.querySelector('[data-shop-boot]');

	Alpine.store('shop', {
		plan: root?.dataset.shopPlan || '',
		open: 0, // product id of the open request dialog (0 = closed)
		pid: firstBoot ? Number(firstBoot.dataset.shopBoot) : 0,
		explicit: false,
		opener: null,
		prices,
		request(plan = null, pid = null) {
			this.explicit = typeof plan === 'string';
			if (this.explicit) this.plan = plan;
			this.opener = document.activeElement;
			this.open = Number(pid || this.pid);
		},
		price() {
			return this.prices[this.plan] || this.prices[''] || '';
		},
		fa,
		addons: {}, // { [productId]: ['addon-key', …] }
		addonList(pid = null) {
			return this.addons[Number(pid || this.pid)] || [];
		},
		hasAddon(key, pid = null) {
			return this.addonList(pid).includes(key);
		},
		toggleAddon(key, pid = null) {
			const id = Number(pid || this.pid);
			const cur = this.addonList(id);
			this.addons = { ...this.addons, [id]: cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key] };
		},
	});

	Alpine.data('shopGallery', (items = []) => ({
		items,
		i: 0,
		tab: 'images',
		lb: false,
		video: false,
		_x: null,
		fa,
		go(n) {
			const len = this.items.length || 1;
			this.i = (n + len) % len;
		},
		open(n) {
			this.go(n);
			this.lb = true;
			this.$refs.lb?.showModal();
			lockScroll(true);
		},
		close() {
			this.$refs.lb?.close();
		},
		onClose() {
			if (!this.lb) return;
			this.lb = false;
			lockScroll(false);
		},
		key(e) {
			if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
			const forward = (e.key === 'ArrowLeft') === isRtl(this.$root);
			this.go(this.i + (forward ? 1 : -1));
			e.preventDefault();
		},
		tStart(e) {
			this._x = e.changedTouches[0].clientX;
		},
		tEnd(e) {
			if (this._x === null) return;
			const dx = e.changedTouches[0].clientX - this._x;
			this._x = null;
			if (Math.abs(dx) < 40) return;
			// RTL: swiping right reveals the next image
			this.go(this.i + ((dx > 0) === isRtl(this.$root) ? 1 : -1));
		},
	}));

	Alpine.data('shopNav', () => ({
		active: '',
		init() {
			const ids = [...this.$root.querySelectorAll('[data-nav]')].map((a) => a.dataset.nav);
			const secs = ids.map((id) => document.getElementById(id)).filter(Boolean);
			if (!secs.length || !('IntersectionObserver' in window)) return;
			const seen = new Set();
			const io = new IntersectionObserver((entries) => {
				entries.forEach((en) => (en.isIntersecting ? seen.add(en.target.id) : seen.delete(en.target.id)));
				const first = ids.find((id) => seen.has(id));
				if (first) this.active = first;
				else if (secs[0].getBoundingClientRect().top > window.innerHeight * 0.4) this.active = '';
			}, { rootMargin: '-40% 0px -55% 0px' });
			secs.forEach((s) => io.observe(s));
			this.$watch('active', (id) => {
				const a = id && this.$root.querySelector(`[data-nav="${id}"]`);
				const t = this.$refs.track;
				if (!a || !t || t.scrollWidth <= t.clientWidth) return;
				const ar = a.getBoundingClientRect();
				const tr = t.getBoundingClientRect();
				t.scrollBy({ left: ar.left + ar.width / 2 - (tr.left + tr.width / 2), behavior: reduced() ? 'auto' : 'smooth' });
			});
		},
	}));

	Alpine.data('shopDemo', (url = '') => ({
		url,
		device: 'desktop',
		loaded: false,
		ready: false,
		copied: '',
		_t: null,
		load() {
			if (!this.url) return;
			this.loaded = true;
			setTimeout(() => (this.ready = true), 8000); // never leave the spinner up if the site blocks framing
		},
		async copy(text, label) {
			if (await copyText(text)) {
				this.copied = label;
				clearTimeout(this._t);
				this._t = setTimeout(() => (this.copied = ''), 1800);
			}
		},
	}));

	Alpine.data('shopTour', (scenes = []) => ({
		scenes,
		tab: 0,
		shown: scenes[0]?.n || 0, // everything visible until the tour scrolls into view
		typing: false,
		_timers: [],
		_started: false,
		start() {
			this._started = true;
			if (!reduced()) this.play();
		},
		select(n, focus = false) {
			this.tab = (n + this.scenes.length) % this.scenes.length;
			if (focus) this.$nextTick(() => this.$root.querySelector(`#st-tab-${this.tab}`)?.focus());
			this.play();
		},
		onKey(e) {
			const rtl = isRtl(this.$root);
			const map = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 };
			if (e.key in map) this.select(this.tab + map[e.key], true);
			else if (e.key === 'Home') this.select(0, true);
			else if (e.key === 'End') this.select(this.scenes.length - 1, true);
			else return;
			e.preventDefault();
		},
		stop() {
			this._timers.forEach(clearTimeout);
			this._timers = [];
			this.typing = false;
		},
		later(fn, ms) {
			this._timers.push(setTimeout(fn, ms));
		},
		scroll() {
			this.$nextTick(() => {
				const box = this.$root.querySelector(`[data-chat="${this.tab}"]`);
				if (box) box.scrollTo({ top: box.scrollHeight, behavior: reduced() ? 'auto' : 'smooth' });
			});
		},
		play() {
			this.stop();
			const sc = this.scenes[this.tab] || {};
			const n = sc.n || 0;
			if (reduced() || !n) {
				this.shown = n;
				return;
			}
			this.shown = 0;
			if (sc.kind === 'list') {
				for (let k = 1; k <= n; k++) this.later(() => (this.shown = k), 250 + k * 320);
				return;
			}
			// chat: user bubbles appear after a short pause, bot bubbles after a typing indicator
			let t = 400;
			(sc.sides || []).forEach((side, k) => {
				if (side === 'bot') {
					this.later(() => { this.typing = true; this.scroll(); }, t);
					t += 900 + Math.min(900, k * 60);
					this.later(() => { this.typing = false; this.shown = k + 1; this.scroll(); }, t);
				} else {
					t += 650;
					this.later(() => { this.shown = k + 1; this.scroll(); }, t);
				}
				t += 250;
			});
		},
		destroy() {
			this.stop();
		},
	}));

	Alpine.data('shopBar', () => ({
		past: false,
		nearEnd: false,
		tabbar: !!document.querySelector('.kmpr-tabbar'),
		get show() {
			return this.past && !this.nearEnd && !this.$store.shop.open;
		},
		init() {
			if (!('IntersectionObserver' in window)) return;
			const buy = document.getElementById('shop-buy');
			const foot = document.querySelector('body > footer, footer');
			if (buy) {
				new IntersectionObserver(([en]) => {
					this.past = !en.isIntersecting && en.boundingClientRect.top < 0;
				}).observe(buy);
			}
			if (foot) {
				new IntersectionObserver(([en]) => (this.nearEnd = en.isIntersecting), { rootMargin: '0px 0px 120px 0px' }).observe(foot);
			}
		},
	}));

	Alpine.data('shopRequest', shopRequest);
}

/** Register components, then initialise every [data-shop] root that Alpine skipped (x-ignore). */
export default function initShop(Alpine) {
	register(Alpine);
	const roots = [...document.querySelectorAll('[data-shop]')];
	roots.forEach((el) => {
		delete el._x_ignore;
		el.removeAttribute('x-ignore');
	});
	roots.filter((el) => !el.parentElement?.closest('[data-shop]')).forEach((el) => Alpine.initTree(el));
}
