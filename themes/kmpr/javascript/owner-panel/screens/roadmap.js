/**
 * نقشه راه — per-product change inbox fed by the GitHub roadmap hook (inc/shop-roadmap.php).
 * Product chips (version, inbox count, price-review due) · tabs صندوق / بک‌لاگ / منتشرشده / نادیده ·
 * decisions per item (add to product, paid add-on with an inline price form, backlog, ignore, move open items) ·
 * «+ ایده تازه» sheet. Decisions are optimistic: the card leaves at once and comes back if the server refuses.
 *
 * REST: GET panel/roadmap?status=&product= → {products, items} · POST panel/roadmap/<id> {status, price?, percent?, period?}
 *       → {ok, item, product} · POST panel/roadmap/new · POST panel/roadmap/product/<id>/price-reviewed → {ok, product}
 */
import { h, fill, icon, num, fa, latin, sheet, toast, skeleton, errorBox, empty, chips, field } from '../ui.js';
import { api } from '../api.js';

const TABS = [
	{ value: 'inbox', label: 'صندوق', statuses: ['inbox'] },
	{ value: 'open', label: 'بک‌لاگ', statuses: ['backlog', 'planned', 'in_progress'] },
	{ value: 'published', label: 'منتشرشده', statuses: ['accepted', 'addon'] },
	{ value: 'ignored', label: 'نادیده', statuses: ['ignored'] },
];
const STATUS = {
	inbox: 'صندوق',
	accepted: 'اضافه شد به محصول',
	addon: 'افزودنی پولی',
	backlog: 'بک‌لاگ',
	planned: 'برنامه‌ریزی‌شده',
	in_progress: 'در حال انجام',
	ignored: 'نادیده',
};
const KIND_COLOR = {
	feature: 'var(--sky)',
	improvement: 'var(--good)',
	fix: 'var(--amber)',
	security: 'var(--bad)',
	addon: 'var(--fuchsia)',
	idea: '#a78bfa',
	internal: '#94a3b8',
};
const KIND_LABEL = { feature: 'قابلیت تازه', improvement: 'بهبود', fix: 'رفع مشکل', security: 'امنیت', addon: 'افزودنی', idea: 'ایده', internal: 'داخلی' };
const IMPORTANCE = [
	{ value: 1, label: 'کم' },
	{ value: 2, label: 'متوسط' },
	{ value: 3, label: 'مهم' },
];
const tabOf = (status) => TABS.find((t) => t.statuses.includes(status))?.value || 'inbox';
const statusLabel = (it) => it.status_label || STATUS[it.status] || it.status;

export default {
	first: () => [['roadmap', { status: 'inbox' }]], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		const st = { tab: 'inbox', product: 0, products: [], items: [], seq: 0 };
		const prodRow = h('div', { class: 'op-chips op-rm__prods', role: 'radiogroup', 'aria-label': 'فیلتر محصول' });
		const reviews = h('div', { class: 'op-rm__reviews' });
		const tabsHost = h('div', { class: 'op-rm__tabs' });
		const list = h('ul', { class: 'op-list op-rm__list', 'aria-live': 'polite' });
		const addBtn = h('button', { type: 'button', class: 'op-btn is-sm is-ghost op-rm__add', onClick: () => newIdea() }, icon('plus', 18), h('span', null, 'ایده تازه'));
		let disposed = false;
		let ideaSheet = null;

		/* ---------------- data ---------------- */
		const prodById = (id) => st.products.find((p) => Number(p.id) === Number(id));
		const scoped = () => (st.product ? st.products.filter((p) => Number(p.id) === st.product) : st.products);
		const sumCount = (keys, list = scoped()) => list.reduce((n, p) => n + keys.reduce((m, k) => m + Number(p.counts?.[k] || 0), 0), 0);

		function syncBadge() {
			ctx.setBadges({ roadmap: sumCount(['inbox'], st.products) });
		}

		function putProduct(p) {
			if (!p || !p.id) return;
			const i = st.products.findIndex((x) => Number(x.id) === Number(p.id));
			if (i >= 0) st.products[i] = p;
			else st.products.push(p);
		}

		async function load({ quiet = false } = {}) {
			const seq = ++st.seq;
			if (!quiet) fill(list, h('li', null, skeleton(4, 'is-list')));
			const query = { product: st.product || null };
			try {
				let products;
				let items;
				if (st.tab === 'published') {
					// The API filters one status at a time: merge accepted + addon, newest decision first.
					const [a, b] = await Promise.all([api('roadmap', { query: { ...query, status: 'accepted' } }), api('roadmap', { query: { ...query, status: 'addon' } })]);
					products = a.products || b.products;
					items = [...(a.items || []), ...(b.items || [])].sort((x, y) => Number(y.decided_at || 0) - Number(x.decided_at || 0));
				} else {
					const r = await api('roadmap', { query: { ...query, status: st.tab === 'open' ? 'open' : st.tab } });
					products = r.products;
					items = r.items || [];
				}
				if (seq !== st.seq || disposed) return;
				st.products = Array.isArray(products) ? products : [];
				st.items = items;
				syncBadge();
				drawHead();
				drawList();
			} catch (e) {
				if (seq !== st.seq || disposed) return;
				fill(list, h('li', null, errorBox(e, () => load())));
			}
		}

		/* ---------------- header: products, price reviews, tabs ---------------- */
		function drawHead() {
			fill(prodRow);
			if (st.products.length > 1) prodRow.append(prodChip(null));
			st.products.forEach((p) => prodRow.append(prodChip(p)));
			prodRow.hidden = !st.products.length;

			fill(reviews, scoped().filter((p) => p.price_review_due).map(reviewNotice));

			const counts = {
				inbox: sumCount(['inbox']),
				open: sumCount(['backlog', 'planned', 'in_progress']),
				published: sumCount(['accepted', 'addon']),
			};
			fill(tabsHost, chips(TABS.map((t) => ({ value: t.value, label: t.label, count: counts[t.value] })), st.tab, (v) => {
				st.tab = v;
				load();
			}, 'وضعیت تغییرات'));
		}

		function prodChip(p) {
			const id = p ? Number(p.id) : 0;
			const on = st.product === id || (!!p && st.products.length === 1);
			const inbox = p ? Number(p.counts?.inbox || 0) : sumCount(['inbox'], st.products);
			return h(
				'button',
				{
					type: 'button',
					role: 'radio',
					class: 'op-chip op-rm__pchip' + (on ? ' is-on' : ''),
					'aria-checked': on ? 'true' : 'false',
					onClick: () => {
						if (st.product === id) return;
						st.product = id;
						load();
					},
				},
				p && p.price_review_due ? h('span', { 'aria-label': 'وقت بازبینی قیمت', role: 'img' }, icon('clock', 16)) : null,
				h('span', { class: 'op-rm__pname' }, p ? p.title : 'همه محصولات'),
				p && p.version ? h('bdi', { class: 'op-chip__n', dir: 'ltr' }, 'v' + fa(p.version)) : null,
				inbox ? h('span', { class: 'op-badge is-roadmap', 'aria-label': num(inbox) + ' تغییر در صندوق' }, num(inbox)) : null,
			);
		}

		function reviewNotice(p) {
			const btn = h('button', { type: 'button', class: 'op-btn is-sm is-primary' }, icon('check', 18), 'بازبینی شد');
			btn.addEventListener('click', async () => {
				btn.disabled = true;
				try {
					const r = await api('roadmap/product/' + p.id + '/price-reviewed', { method: 'POST' });
					putProduct(r.product || { ...p, price_review_due: false, accepted_since_review: 0 });
					drawHead();
					toast('بازبینی قیمت «' + p.title + '» ثبت شد');
				} catch (e) {
					btn.disabled = false;
					toast(e.message, { tone: 'err' });
				}
			});
			const n = Number(p.accepted_since_review || 0);
			return h(
				'div',
				{ class: 'op-notice op-rm__review' },
				icon('clock', 18),
				h('span', { class: 'op-rm__review-text' }, h('strong', null, p.title), n ? ' — ' + num(n) + ' تغییر از آخرین بازبینی منتشر شده؛ وقت بازبینی قیمت است.' : ' — وقت بازبینی قیمت است.'),
				btn,
			);
		}

		/* ---------------- list ---------------- */
		const EMPTY = {
			inbox: ['صندوق خالی است', 'تغییرات تازه‌ی مخزن‌ها بعد از هر push این‌جا می‌آیند.'],
			open: ['بک‌لاگ خالی است.', 'با «ایده تازه» یک ایده اضافه کنید یا از صندوق به این‌جا بفرستید.'],
			published: ['هنوز چیزی منتشر نشده.', 'مواردی که به محصول یا افزودنی‌ها اضافه کنید این‌جا می‌مانند.'],
			ignored: ['موردی نادیده گرفته نشده.', ''],
		};

		function drawList() {
			fill(list);
			if (!st.products.length && st.tab === 'inbox' && !st.items.length) {
				list.append(h('li', null, empty('هنوز محصولی به مخزن گیت‌هاب وصل نشده.', 'در وردپرس، تب «نقشه راه» محصول را پر کنید و workflow را در مخزن بگذارید.')));
				return;
			}
			if (!st.items.length) {
				const [a, b] = EMPTY[st.tab];
				list.append(h('li', null, empty(a, b)));
				return;
			}
			st.items.forEach((it) => list.append(card(it)));
		}

		function card(it) {
			const li = h('li', { class: 'op-rm__item', 'data-id': it.id });
			drawCard(li, it);
			return li;
		}

		function drawCard(li, it, { form = false } = {}) {
			const imp = Math.max(1, Math.min(3, Number(it.importance) || 1));
			const kind = it.kind || 'idea';
			const desc = String(it.desc || '').trim();
			const long = desc.length > 160 || desc.split('\n').length > 3;
			const descEl = desc ? h('p', { class: 'op-rm__desc' + (long ? ' is-clamped' : '') }, desc) : null;
			const moreBtn = long
				? h('button', {
						type: 'button',
						class: 'op-linkish op-rm__more',
						'aria-expanded': 'false',
						onClick: (e) => {
							const open = descEl.classList.toggle('is-clamped') === false;
							e.currentTarget.setAttribute('aria-expanded', open ? 'true' : 'false');
							e.currentTarget.textContent = open ? 'کمتر' : 'بیشتر';
						},
					}, 'بیشتر')
				: null;
			const product = !st.product || st.products.length > 1 ? it.product_title || prodById(it.product_id)?.title : '';
			const shas = Array.isArray(it.shas) ? it.shas.length : 0;

			fill(
				li,
				h(
					'div',
					{ class: 'op-rm__meta' },
					h('span', { class: 'op-tag', style: { '--tag': KIND_COLOR[kind] || 'var(--muted)' } }, it.kind_label || KIND_LABEL[kind] || kind),
					h('span', { class: 'op-rm__stars', role: 'img', 'aria-label': 'اهمیت ' + num(imp) + ' از ۳' }, '★'.repeat(imp), h('span', { class: 'is-off' }, '★'.repeat(3 - imp))),
					st.tab !== 'inbox' ? h('span', { class: 'op-tag is-muted' }, statusLabel(it), it.status === 'accepted' && it.version ? h('bdi', { dir: 'ltr' }, ' v' + fa(it.version)) : null) : null,
					it.source === 'manual' ? h('span', { class: 'op-tag is-sky' }, 'دستی') : null,
					product ? h('span', { class: 'op-rm__prod' }, product) : null,
					it.date ? h('span', { class: 'op-rm__date' }, fa(it.date)) : null,
				),
				h('h3', { class: 'op-rm__title' }, it.title),
				descEl,
				moreBtn,
				it.plan_hint ? h('p', { class: 'op-rm__hint' }, 'پلن پیشنهادی: ', it.plan_hint) : null,
				it.commit_url
					? h('a', { class: 'op-linkish op-rm__commit', href: it.commit_url, target: '_blank', rel: 'noopener noreferrer' }, icon('external', 16), shas > 1 ? num(shas) + ' کامیت' : 'مشاهده کامیت')
					: null,
				form === 'publish' ? publishForm(li, it) : form ? addonForm(li, it) : actions(li, it),
			);
		}

		function act(label, cls, onClick, aria = null) {
			return h('button', { type: 'button', class: 'op-btn is-sm ' + cls, 'aria-label': aria, onClick }, label);
		}

		function actions(li, it) {
			const s = it.status;
			const row = h('div', { class: 'op-rm__acts' });
			if (s === 'inbox') {
				row.append(
					act('افزودن به محصول', 'is-good', () => drawCard(li, it, { form: 'publish' })),
					act('افزودنی پولی', 'is-primary', () => drawCard(li, it, { form: true })),
					act('بک‌لاگ', 'is-ghost', () => decide(li, it, 'backlog')),
					act(icon('close', 18), 'is-ghost op-rm__x', () => decide(li, it, 'ignored'), 'نادیده گرفتن'),
				);
			} else if (['backlog', 'planned', 'in_progress'].includes(s)) {
				if (s !== 'backlog') row.append(act('بک‌لاگ', 'is-ghost', () => decide(li, it, 'backlog')));
				if (s !== 'planned') row.append(act('برنامه‌ریزی', 'is-ghost', () => decide(li, it, 'planned')));
				if (s !== 'in_progress') row.append(act('🛠 در حال انجام', 'is-sky', () => decide(li, it, 'in_progress')));
				row.append(
					act('افزودن به محصول', 'is-good', () => drawCard(li, it, { form: 'publish' })),
					act('افزودنی', 'is-ghost', () => drawCard(li, it, { form: true })),
					act(icon('close', 18), 'is-ghost op-rm__x', () => decide(li, it, 'ignored'), 'نادیده گرفتن'),
				);
			} else if (s === 'ignored') {
				row.append(act('🗂 برگرداندن به بک‌لاگ', 'is-ghost', () => decide(li, it, 'backlog')));
			} else {
				return null; // published: nothing to decide
			}
			return row;
		}

		/** Inline publish form: the title becomes a public changelog line, so it can be rewritten (in Persian) first. */
		function publishForm(li, it) {
			const latinOnly = !/[\u0600-\u06FF]/.test(it.title || '');
			const input = h('textarea', { class: 'op-input', rows: '2', maxlength: '160', required: true }, it.title || '');
			const err = h('p', { class: 'op-rm__err', role: 'alert', hidden: true });
			const form = h(
				'form',
				{ class: 'op-rm__form', novalidate: true },
				h('p', { class: 'op-rm__form-title' }, '✅ متن عمومی در «تاریخچه نسخه‌ها»'),
				input,
				h('p', { class: 'op-field__hint' }, latinOnly ? 'این متن از پیام کامیت آمده؛ قبل از انتشار به زبان ساده و فارسی برای مشتری بنویسید.' : 'همین جمله در صفحه محصول دیده می‌شود.'),
				err,
				h('div', { class: 'op-rm__acts' },
					h('button', { type: 'submit', class: 'op-btn is-sm is-good' }, 'انتشار در محصول'),
					h('button', { type: 'button', class: 'op-btn is-sm is-ghost', onClick: () => drawCard(li, it) }, 'انصراف'),
				),
			);
			form.addEventListener('submit', (e) => {
				e.preventDefault();
				const t = input.value.trim();
				if (t.length < 3) {
					err.textContent = 'متن را بنویسید.';
					err.hidden = false;
					input.focus();
					return;
				}
				it.title = t;
				decide(li, it, 'accepted', { title: t });
			});
			setTimeout(() => input.focus({ preventScroll: true }), 30);
			return form;
		}

		/** Inline add-on mini form: fixed price (toman) or % of the chosen plan, once / yearly. */
		function addonForm(li, it) {
			const f = { mode: 'price', period: 'once' };
			const name = h('input', { class: 'op-input', type: 'text', maxlength: '160', value: it.title || '', 'aria-label': 'نام افزودنی (در صفحه محصول دیده می‌شود)' });
			const input = h('input', { class: 'op-input', type: 'text', inputmode: 'numeric', dir: 'ltr', autocomplete: 'off', placeholder: 'مثلاً ۲۰۰۰۰۰۰' });
			const unit = h('span', { class: 'op-rm__unit' }, 'تومان');
			const err = h('p', { class: 'op-rm__err', role: 'alert', hidden: true });
			const submit = h('button', { type: 'submit', class: 'op-btn is-sm is-primary' }, 'ثبت افزودنی');
			const cancel = h('button', { type: 'button', class: 'op-btn is-sm is-ghost', onClick: () => drawCard(li, it) }, 'انصراف');
			const form = h(
				'form',
				{ class: 'op-rm__form', novalidate: true },
				h('p', { class: 'op-rm__form-title' }, '💰 ساخت افزودنی پولی'),
				name,
				chips([{ value: 'price', label: 'مبلغ ثابت' }, { value: 'percent', label: 'درصد از پلن' }], f.mode, (v) => {
					f.mode = v;
					unit.textContent = v === 'price' ? 'تومان' : '٪ قیمت پلن';
					input.placeholder = v === 'price' ? 'مثلاً ۲۰۰۰۰۰۰' : 'مثلاً ۲۰';
					input.focus();
				}, 'نوع قیمت'),
				h('div', { class: 'op-rm__amount' }, input, unit),
				chips([{ value: 'once', label: 'یک‌بار' }, { value: 'yearly', label: 'سالانه' }], f.period, (v) => (f.period = v), 'دوره پرداخت'),
				h('p', { class: 'op-field__hint' }, 'خالی بگذارید تا افزودنی غیرفعال ساخته شود و بعداً در وردپرس قیمت بگذارید.'),
				err,
				h('div', { class: 'op-rm__acts' }, submit, cancel),
			);
			input.addEventListener('input', () => {
				const v = latin(input.value).replace(/[^\d]/g, '');
				input.value = v ? fa(f.mode === 'price' ? Number(v).toLocaleString('en-US') : v) : '';
			});
			form.addEventListener('submit', (e) => {
				e.preventDefault();
				const v = Number(latin(input.value).replace(/[^\d]/g, '')) || 0;
				if (f.mode === 'percent' && v > 100) {
					err.textContent = 'درصد باید بین ۱ تا ۱۰۰ باشد.';
					err.hidden = false;
					input.focus();
					return;
				}
				decide(li, it, 'addon', { price: f.mode === 'price' ? v : 0, percent: f.mode === 'percent' ? v : 0, period: f.period, title: name.value.trim() });
			});
			setTimeout(() => input.focus({ preventScroll: true }), 30);
			return form;
		}

		/* ---------------- decisions (optimistic) ---------------- */
		const DONE = {
			accepted: (r) => 'به محصول اضافه شد' + (r?.version ? ' · نسخه ' + fa(r.version) : ''),
			addon: () => 'افزودنی ساخته شد',
			backlog: () => 'به بک‌لاگ رفت',
			planned: () => 'برنامه‌ریزی شد',
			in_progress: () => 'در حال انجام',
			ignored: () => 'نادیده گرفته شد',
		};

		async function decide(li, it, status, extra = {}) {
			const leaves = tabOf(status) !== st.tab;
			const idx = st.items.findIndex((x) => x.id === it.id);
			const prevProducts = st.products.map((p) => ({ ...p, counts: { ...(p.counts || {}) } }));
			// Local count update so chips / tabs / badge react before the server answers.
			const p = prodById(it.product_id);
			if (p) {
				p.counts = { ...(p.counts || {}) };
				p.counts[it.status] = Math.max(0, Number(p.counts[it.status] || 0) - 1);
				p.counts[status] = Number(p.counts[status] || 0) + 1;
			}
			const anchor = li.nextSibling;
			if (leaves) {
				st.items = st.items.filter((x) => x.id !== it.id);
				li.classList.add('is-out');
				setTimeout(() => {
					if (st.items.some((x) => x.id === it.id)) return; // rolled back meanwhile
					li.remove();
					if (!st.items.length && !disposed) drawList();
				}, 200);
			} else {
				li.classList.add('is-busy');
				li.querySelectorAll('button').forEach((b) => (b.disabled = true));
			}
			drawHead();
			syncBadge();
			try {
				const r = await api('roadmap/' + it.id, { method: 'POST', body: { status, ...extra } });
				const item = r.item || { ...it, status };
				if (r.product) putProduct(r.product);
				if (!leaves && idx >= 0) {
					st.items[st.items.findIndex((x) => x.id === it.id)] = item;
					li.classList.remove('is-busy');
					drawCard(li, item);
				}
				drawHead();
				syncBadge();
				toast((DONE[status] || (() => statusLabel(item)))(item));
			} catch (e) {
				// Roll back: restore counts and put the card back where it was.
				st.products = prevProducts;
				if (leaves) {
					st.items.splice(Math.min(idx < 0 ? 0 : idx, st.items.length), 0, it);
					li.classList.remove('is-out');
					if (!li.isConnected) {
						if (list.querySelector('.op-empty')) fill(list);
						anchor && anchor.parentNode === list ? list.insertBefore(li, anchor) : list.append(li);
					}
				}
				li.classList.remove('is-busy');
				drawCard(li, it);
				drawHead();
				syncBadge();
				toast(e.message, { tone: 'err' });
			}
		}

		/* ---------------- new idea ---------------- */
		function newIdea() {
			if (ideaSheet) return;
			if (!st.products.length) {
				toast('اول یک محصول را در وردپرس به نقشه راه وصل کنید.', { tone: 'warn' });
				return;
			}
			const f = { importance: 2 };
			const sel = h('select', { class: 'op-input', required: true }, st.products.map((p) => h('option', { value: p.id, selected: Number(p.id) === st.product }, p.title)));
			const title = h('input', { class: 'op-input', type: 'text', maxlength: '160', required: true, autocomplete: 'off', enterkeyhint: 'next', placeholder: 'مثلاً: خروجی اکسل از سفارش‌ها' });
			const desc = h('textarea', { class: 'op-input', rows: '4', maxlength: '2000', placeholder: 'توضیح کوتاه (اختیاری)…' });
			const err = h('p', { class: 'op-rm__err', role: 'alert', hidden: true });
			const save = h('button', { type: 'submit', class: 'op-btn is-primary' }, 'ثبت در بک‌لاگ');
			const form = h(
				'form',
				{ class: 'op-rm__idea', novalidate: true },
				st.products.length > 1 ? field('محصول', sel) : null,
				field('عنوان ایده', title),
				field('توضیحات', desc),
				h('div', { class: 'op-field' }, h('span', { class: 'op-field__label' }, 'اهمیت'), chips(IMPORTANCE, f.importance, (v) => (f.importance = v), 'اهمیت')),
				err,
				h('div', { class: 'op-actions' }, save),
			);
			ideaSheet = sheet('ایده تازه', form, { onClose: () => (ideaSheet = null) });
			setTimeout(() => title.focus(), 40);
			form.addEventListener('submit', async (e) => {
				e.preventDefault();
				const t = title.value.trim();
				if (t.length < 3) {
					err.textContent = 'عنوان ایده را بنویسید.';
					err.hidden = false;
					title.focus();
					return;
				}
				err.hidden = true;
				save.disabled = true;
				const pid = Number(st.products.length > 1 ? sel.value : st.products[0].id);
				try {
					const r = await api('roadmap/new', { method: 'POST', body: { product_id: pid, title: t, desc: desc.value.trim(), kind: 'idea', status: 'backlog', importance: f.importance } });
					if (r?.product) putProduct(r.product);
					ideaSheet?.close();
					toast('ایده به بک‌لاگ اضافه شد');
					if (st.tab === 'open') load({ quiet: true });
					else {
						const p = prodById(pid);
						if (p && !r?.product) p.counts = { ...(p.counts || {}), backlog: Number(p.counts?.backlog || 0) + 1 };
						drawHead();
					}
				} catch (e2) {
					save.disabled = false;
					err.textContent = e2.message;
					err.hidden = false;
				}
			});
		}

		fill(el, h('div', { class: 'op-rm' }, prodRow, reviews, h('div', { class: 'op-rm__bar' }, tabsHost, addBtn), list));
		await load();
		return {
			params: () => {},
			dispose: () => {
				disposed = true;
				ideaSheet?.close();
			},
		};
	},
};
