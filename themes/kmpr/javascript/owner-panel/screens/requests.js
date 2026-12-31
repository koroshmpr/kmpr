/**
 * درخواست‌ها — project-request inbox: status filter, detail sheet (/panel/requests/<id>/),
 * status change, internal note, call / Telegram / WhatsApp / email buttons. Opening marks it as seen.
 * Conversation with the customer: what is answered here is read on /track/ (inc/request-thread.php).
 * Shop purchase requests (kind 'shop') get a badge, product + plan (+ chosen add-ons), and a «فروشگاه» filter chip.
 */
import { h, fill, icon, num, ago, sheet, toast, skeleton, errorBox, empty, chips, picker, copyText, linkBtn } from '../ui.js';
import { api } from '../api.js';

export default {
	first: () => [['requests', { status: 'all', kind: 'all', offset: 0 }]], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		const st = { status: 'all', kind: 'all', next: 0, items: new Map(), statuses: [], tg: true, shop: { on: false, count: 0, statuses: [] } };
		const list = h('ul', { class: 'op-list' });
		const filters = h('div', { class: 'op-toolbar is-split' }); // kind chips (when the shop exists) + status chips
		const warn = h('div');
		const more = h('button', { type: 'button', class: 'op-btn is-ghost', hidden: true, onClick: () => load() }, 'بیشتر');
		let detail = null;
		let disposed = false;

		const color = (k) => st.statuses.find((s) => s.key === k)?.color || '#64748b';
		const label = (k) => st.statuses.find((s) => s.key === k)?.label || k;

		async function load(reset = false) {
			if (reset) {
				st.next = 0;
				fill(list, skeleton(4, 'is-list'));
			}
			if (st.next === null) return;
			try {
				const r = await api('requests', { query: { status: st.status, kind: st.kind, offset: st.next } });
				st.statuses = r.statuses;
				st.tg = r.tg;
				if (r.shop) st.shop = r.shop;
				if (st.next === 0) {
					fill(list);
					drawFilters(r.total);
				}
				for (const it of r.items) {
					st.items.set(it.id, it);
					list.append(row(it));
				}
				if (!list.children.length) list.append(h('li', null, empty('درخواستی در این وضعیت نیست.')));
				st.next = r.next;
				more.hidden = r.next === null;
				fill(warn, st.tg ? '' : h('p', { class: 'op-notice' }, icon('alert', 18), 'اعلان تلگرام تنظیم نشده؛ درخواست‌های جدید فقط اینجا و در ایمیل دیده می‌شوند. ', h('a', { href: ctx.boot.base + 'settings/', 'data-nav': '' }, 'تنظیمات')));
			} catch (e) {
				fill(list, errorBox(e, () => load(true)));
			}
		}

		function drawFilters(total) {
			// Kind filter only once the shop exists (switched on or has requests).
			const kinds = st.shop.on || st.shop.count
				? picker('نوع درخواست', [
						{ value: 'all', label: 'همه نوع‌ها' },
						{ value: 'project', label: 'پروژه' },
						{ value: 'shop', label: 'فروشگاه', n: st.shop.count },
					], st.kind, (v) => {
						st.kind = v;
						load(true);
					})
				: null;
			fill(filters,
				kinds,
				picker('وضعیت', [{ value: 'all', label: 'همه وضعیت‌ها', n: total }, ...st.statuses.map((s) => ({ value: s.key, label: s.label, n: s.count }))], st.status, (v) => {
					st.status = v;
					load(true);
				}),
			);
		}

		const isShop = (it) => it.kind === 'shop';
		const addonsOf = (it) => (isShop(it) && Array.isArray(it.addons) ? it.addons.filter(Boolean) : []);
		// Status chips that fit the request: shop → purchase statuses, project → project statuses.
		const statusesFor = (it) => (isShop(it) && st.shop.statuses.length ? st.statuses.filter((x) => st.shop.statuses.includes(x.key)) : st.statuses.filter((x) => !x.shopOnly));

		function row(it) {
			const li = h(
				'li',
				{ 'data-id': it.id },
				h(
					'a',
					{
						href: ctx.boot.base + 'requests/' + it.id + '/',
						class: 'op-req' + (it.seen ? '' : ' is-unseen'),
						onClick: (e) => {
							e.preventDefault();
							ctx.navigate('requests/' + it.id + '/', { detail: true });
						},
					},
					h('span', { class: 'op-req__dot', style: { background: color(it.status) }, 'aria-hidden': 'true' }),
					h(
						'span',
						{ class: 'op-req__main' },
						h('strong', null, it.name, it.business ? h('span', { class: 'op-muted' }, ' · ', it.business) : null),
						isShop(it)
							? h('span', { class: 'op-req__sub' }, h('span', { class: 'op-tag is-amber', title: 'درخواست خرید از فروشگاه' }, 'خرید'), ' ', it.product?.title || it.service, it.plan ? ' · ' + it.plan : '', addonsOf(it).length ? ' · + ' + num(addonsOf(it).length) + ' افزودنی' : '')
							: h('span', { class: 'op-req__sub' }, it.type, it.budget ? ' · ' + it.budget : ''),
					),
					h('span', { class: 'op-req__side' }, it.thread.length && it.waits ? h('span', { class: 'op-tag is-amber' }, 'پیام تازه') : null, h('span', { class: 'op-tag', style: { '--tag': color(it.status) } }, label(it.status)), h('small', null, ago(it.date.ts))),
				),
			);
			return li;
		}

		function redrawRow(it) {
			list.querySelector(`li[data-id="${it.id}"]`)?.replaceWith(row(it));
		}

		async function openDetail(id) {
			id = Number(id);
			let it = st.items.get(id);
			if (!detail) {
				detail = sheet('درخواست', h('div'), {
					onClose: () => {
						detail = null;
						if (!disposed) ctx.closeDetail('requests/');
					},
					wide: true,
				});
			}
			const s = detail;
			if (!it || !it.seen) {
				fill(s.body, skeleton(5));
				try {
					it = await api('requests/' + id, { method: 'POST', body: { seen: true } });
					ctx.setBadges(it.badges);
					st.items.set(id, it);
					redrawRow(it);
				} catch (e) {
					fill(s.body, errorBox(e));
					return;
				}
			}
			s.setTitle(it.name);
			const note = h('textarea', { class: 'op-input', rows: '4', 'aria-label': 'یادداشت داخلی', placeholder: 'یادداشت داخلی (فقط برای شما)…' }, it.note);
			const saveNote = h('button', { type: 'button', class: 'op-btn is-sm is-primary' }, 'ذخیره یادداشت');
			saveNote.addEventListener('click', async () => {
				saveNote.disabled = true;
				try {
					const r = await api('requests/' + id, { method: 'POST', body: { note: note.value } });
					st.items.set(id, r);
					toast('یادداشت ذخیره شد');
				} catch (e) {
					toast(e.message, { tone: 'err' });
				} finally {
					saveNote.disabled = false;
				}
			});
			const reply = h('textarea', { class: 'op-input', rows: '3', maxlength: '2000', 'aria-label': 'جواب به مشتری', placeholder: 'جواب؛ مشتری آن را در صفحهٔ پیگیری می‌بیند' });
			const sendReply = h('button', { type: 'button', class: 'op-btn is-sm is-primary' }, icon('send', 16), 'فرستادن جواب');
			sendReply.addEventListener('click', async () => {
				if (!reply.value.trim()) return reply.focus();
				sendReply.disabled = true;
				try {
					const r = await api('requests/' + id, { method: 'POST', body: { reply: reply.value } });
					st.items.set(id, r);
					ctx.setBadges(r.badges);
					redrawRow(r);
					toast('جواب ثبت شد');
					if (detail) openDetail(id);
				} catch (e) {
					toast(e.message, { tone: 'err' });
					sendReply.disabled = false;
				}
			});
			const L = it.links;
			const info = [
				['کد پیگیری', it.code && h('bdi', { dir: 'ltr' }, it.code)],
				['نوع', it.type],
				['محصول', isShop(it) && it.product && (it.product.url ? h('a', { href: it.product.url, target: '_blank', rel: 'noopener' }, it.product.title) : it.product.title)],
				['پلن', isShop(it) && it.plan],
				['افزودنی‌ها', addonsOf(it).length > 0 && h('ul', { class: 'op-tags' }, addonsOf(it).map((n) => h('li', { class: 'op-tag is-amber' }, '🧩 ', n)))],
				['قیمت', isShop(it) && it.price],
				['بودجه', it.budget],
				['زمان‌بندی', it.timeline],
				['ترجیح ارتباط', it.channel],
				['امکانات', it.features.join('، ')],
				['صفحه خدمت', !isShop(it) && it.service],
				['ثبت از صفحه', it.source && h('bdi', { dir: 'ltr' }, it.source)],
				['تاریخ', it.date.fa],
			].filter(([, v]) => v);
			fill(s.body, 
				h(
					'div',
					{ class: 'op-contact' },
					L.tel ? h('a', { class: 'op-btn is-primary', href: L.tel }, icon('phone', 18), 'تماس') : null,
					L.tg ? h('a', { class: 'op-btn is-sky', href: L.tg, target: '_blank', rel: 'noopener' }, icon('send', 18), 'تلگرام') : null,
					L.wa ? h('a', { class: 'op-btn is-good', href: L.wa, target: '_blank', rel: 'noopener' }, icon('chat', 18), 'واتساپ') : null,
					L.mail ? h('a', { class: 'op-btn is-ghost', href: L.mail }, icon('mail', 18), 'ایمیل') : null,
					it.phone ? h('button', { type: 'button', class: 'op-btn is-ghost', onClick: () => copyText(it.phone) }, icon('copy', 18), h('span', { dir: 'ltr' }, it.phone)) : null,
				),
				h('div', { class: 'op-field' }, h('span', { class: 'op-field__label' }, 'وضعیت پیگیری'), chips(statusesFor(it).map((x) => ({ value: x.key, label: x.label })), it.status, async (v) => {
					const prev = it.status;
					try {
						const r = await api('requests/' + id, { method: 'POST', body: { status: v } });
						st.items.set(id, r);
						it = r;
						ctx.setBadges(r.badges);
						redrawRow(r);
						toast('وضعیت: ' + label(v), {
							undo: async () => {
								const u = await api('requests/' + id, { method: 'POST', body: { status: prev } }).catch(() => null);
								if (u) {
									st.items.set(id, u);
									redrawRow(u);
									ctx.setBadges(u.badges);
									if (detail) openDetail(id);
								}
							},
						});
					} catch (e) {
						toast(e.message, { tone: 'err' });
					}
				}, 'وضعیت')),
				it.message ? h('blockquote', { class: 'op-quote' }, it.message) : null,
				h('dl', { class: 'op-dl' }, info.map(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
				it.reference ? h('p', null, 'سایت مرجع: ', h('a', { href: it.reference, target: '_blank', rel: 'noopener noreferrer', dir: 'ltr' }, it.reference)) : null,
				h('div', { class: 'op-field' },
					h('span', { class: 'op-field__label' }, 'گفت‌وگو با مشتری'),
					it.thread.map((m) => h('blockquote', { class: 'op-quote' }, h('small', { class: 'op-muted' }, (m.own ? 'شما' : 'مشتری') + ' · ' + m.date.fa), h('br'), m.text)),
					it.thread.at(-1)?.own ? h('small', { class: 'op-muted' }, it.read ? 'مشتری جواب را دید.' : 'مشتری هنوز جواب را ندیده؛ با دکمهٔ زیر خبرش کنید.') : null,
					reply,
					h('div', { class: 'op-actions is-tight' }, sendReply,
						it.thread.at(-1)?.own && it.hint.wa ? h('a', { class: 'op-btn is-ghost is-sm', href: it.hint.wa, target: '_blank', rel: 'noopener' }, 'خبر در واتساپ') : null,
						it.thread.at(-1)?.own && it.hint.tg ? h('a', { class: 'op-btn is-ghost is-sm', href: it.hint.tg, target: '_blank', rel: 'noopener' }, 'خبر در تلگرام') : null,
						h('button', { type: 'button', class: 'op-btn is-ghost is-sm', onClick: () => copyText(it.track) }, icon('copy', 16), 'لینک مشتری'))),
				h('div', { class: 'op-field' }, h('span', { class: 'op-field__label' }, 'یادداشت داخلی'), note, h('div', { class: 'op-actions is-tight' }, saveNote)),
				h('div', { class: 'op-actions' }, linkBtn(it.edit, 'باز کردن در وردپرس', 'wp', 'op-btn is-ghost is-sm', false), it.tgSent ? null : h('span', { class: 'op-tag is-muted' }, 'اعلان تلگرام ارسال نشد')),
			);
		}

		fill(el, warn, filters, list, more);
		await load(true);
		if (ctx.id) openDetail(ctx.id);
		return {
			params: ({ id }) => {
				if (id) openDetail(id);
				else if (detail) {
					const d = detail;
					detail = null;
					d.close();
				}
			},
			dispose: () => {
				disposed = true;
				if (detail) detail.close();
			},
		};
	},
};
