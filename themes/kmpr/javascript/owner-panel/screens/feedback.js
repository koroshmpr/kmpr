/**
 * بازخوردها — messages of players (criticism, suggestion, bug, thanks, new-game requests) and star ratings.
 * Detail sheet at /panel/feedback/<id>/ (the button in the Telegram / Bale message opens it). Opening = «دیده‌شده».
 * Server: inc/games-feedback-panel.php.
 */
import { h, fill, icon, num, fa, ago, sheet, toast, skeleton, errorBox, empty, chips, picker, seg, copyText, confirmBox } from '../ui.js';
import { api } from '../api.js';

const TONE = { idea: 'is-sky', crit: 'is-amber', bug: 'is-bad', love: 'is-good', game: 'is-arcade' };
const starsText = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

export default {
	first: () => [['feedback', { status: 'all', kind: 'all', offset: 0 }]], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		const st = { tab: 'messages', status: 'all', kind: 'all', next: 0, seq: 0, items: new Map(), statuses: [], kinds: [], nets: [], settings: '' };
		const body = h('div', { class: 'op-fb' });
		let detail = null;
		let disposed = false;
		const status = (k) => st.statuses.find((s) => s.key === k) || { label: k, color: '#64748b' };
		const subject = (it) => (it.kind === 'game' ? it.want : it.game?.title || 'بازی حذف‌شده');

		/* ---------- messages ---------- */
		const list = h('ul', { class: 'op-list' });
		const filters = h('div', { class: 'op-toolbar is-split' });
		const notice = h('div');
		const more = h('button', { type: 'button', class: 'op-btn is-ghost', hidden: true, onClick: () => load() }, 'بیشتر');

		async function load(reset = false) {
			if (reset) {
				st.next = 0;
				more.hidden = true;
				fill(list, skeleton(4, 'is-list'));
			}
			if (st.next === null) return;
			const seq = ++st.seq; // a slow answer of the previous filter must not land in this list
			try {
				const r = await api('feedback', { query: { status: st.status, kind: st.kind, offset: st.next } });
				if (seq !== st.seq) return;
				Object.assign(st, { statuses: r.statuses, kinds: r.kinds, nets: r.nets, settings: r.settings });
				if (st.next === 0) {
					fill(list);
					drawFilters(r.total);
					drawNotice();
				}
				for (const it of r.items) {
					st.items.set(it.id, it);
					list.append(row(it));
				}
				if (!list.children.length) list.append(h('li', null, empty(r.total ? 'پیامی در این بخش نیست.' : 'هنوز پیامی نیامده است.', r.total ? '' : 'انتقادها و پیشنهادهای صفحه بازی‌ها و درخواست بازی تازه اینجا می‌آید.')));
				st.next = r.next;
				more.hidden = r.next === null;
			} catch (e) {
				if (seq === st.seq) fill(list, errorBox(e, () => load(true)));
			}
		}

		function drawFilters(total) {
			fill(filters,
				picker('وضعیت', [{ value: 'all', label: 'همه وضعیت‌ها', n: total }, ...st.statuses.map((s) => ({ value: s.key, label: s.label, n: s.count }))], st.status, (v) => {
					st.status = v;
					load(true);
				}),
				picker('نوع پیام', [{ value: 'all', label: 'همه نوع‌ها' }, ...st.kinds.map((k) => ({ value: k.key, label: k.label, n: k.count }))], st.kind, (v) => {
					st.kind = v;
					load(true);
				}),
			);
		}

		function drawNotice() {
			const off = st.nets.filter((n) => !n.ready);
			if (!off.length) return fill(notice);
			fill(notice, h('p', { class: 'op-notice' }, icon('alert', 18), h('span', null, 'اعلان ' + off.map((n) => n.label).join(' و ') + ' هنوز تنظیم نشده است. ', h('a', { href: st.settings }, 'تنظیم اعلان'))));
		}

		function row(it) {
			return h('li', { 'data-id': it.id },
				h('a', {
					href: ctx.boot.base + 'feedback/' + it.id + '/',
					class: 'op-req' + (it.status === 'new' ? ' is-unseen' : ''),
					onClick: (e) => {
						e.preventDefault();
						ctx.navigate('feedback/' + it.id + '/', { detail: true });
					},
				},
				h('span', { class: 'op-req__dot', style: { background: status(it.status).color }, 'aria-hidden': 'true' }),
				h('span', { class: 'op-req__main' },
					h('strong', null, subject(it)),
					h('span', { class: 'op-req__sub' }, it.text || (it.mode ? 'حالت: ' + it.mode : 'بدون توضیح'))),
				h('span', { class: 'op-req__side' }, h('span', { class: 'op-tag ' + TONE[it.kind] }, it.label), h('small', null, ago(it.date.ts)))));
		}
		const redraw = (it) => {
			st.items.set(it.id, it);
			list.querySelector(`li[data-id="${it.id}"]`)?.replaceWith(row(it));
		};

		async function openDetail(id) {
			id = Number(id);
			if (!detail) {
				detail = sheet('بازخورد', h('div'), {
					wide: true,
					onClose: () => {
						detail = null;
						if (!disposed) ctx.closeDetail('feedback/');
					},
				});
			}
			const s = detail;
			let it = st.items.get(id);
			if (!it || it.status === 'new') {
				fill(s.body, skeleton(4));
				try {
					it = await api('feedback/' + id, { method: 'POST', body: { seen: true } });
					ctx.setBadges(it.badges);
					redraw(it);
				} catch (e) {
					fill(s.body, errorBox(e));
					return;
				}
			}
			if (detail !== s) return; // closed while loading
			const save = async (b, msg) => {
				try {
					it = await api('feedback/' + id, { method: 'POST', body: b });
					ctx.setBadges(it.badges);
					redraw(it);
					toast(msg);
					return true;
				} catch (e) {
					toast(e.message, { tone: 'err' });
					return false;
				}
			};
			s.setTitle(it.label + ': ' + subject(it));
			const note = h('textarea', { class: 'op-input', rows: '3', 'aria-label': 'یادداشت', placeholder: 'یادداشت برای خودم…' }, it.note);
			const info = [
				['بازی', it.game && h('a', { href: it.game.url, target: '_blank', rel: 'noopener' }, it.game.title)],
				['حالت', it.mode],
				['امتیازش به بازی', it.stars > 0 && h('span', { class: 'op-stars', 'aria-label': fa(it.stars) + ' از ۵' }, starsText(it.stars))],
				['بازیکن', it.nick],
				['دستگاه', it.env && h('bdi', { dir: 'ltr' }, it.env)],
				['تاریخ', it.date.fa],
				['جواب', it.reply && (it.reply.seen ? 'بازیکن دید' : 'رفت، هنوز ندیده')],
			].filter(([, v]) => v);
			const reply = h('textarea', { class: 'op-input', rows: '3', maxlength: '1200', 'aria-label': 'جواب به بازیکن', placeholder: 'جواب؛ بازیکن آن را داخل گیم‌سنتر می‌بیند' }, it.reply?.text || '');
			const undelivered = st.nets.filter((n) => it.sent[n.key] && !it.sent[n.key].ok);
			fill(s.body,
				it.text ? h('blockquote', { class: 'op-quote' }, it.text) : null,
				it.contact ? h('div', { class: 'op-contact' }, h('button', { type: 'button', class: 'op-btn is-primary', onClick: () => copyText(it.contact) }, icon('copy', 18), h('bdi', { dir: 'ltr' }, it.contact))) : null,
				h('div', { class: 'op-field' }, h('span', { class: 'op-field__label' }, 'وضعیت'), chips(st.statuses.filter((x) => x.key !== 'new').map((x) => ({ value: x.key, label: x.label })), it.status, (v) => save({ status: v }, 'وضعیت: ' + status(v).label), 'وضعیت')),
				it.known ? h('div', { class: 'op-field' }, h('span', { class: 'op-field__label' }, 'جواب به بازیکن'), reply, h('div', { class: 'op-actions' }, h('button', { type: 'button', class: 'op-btn is-primary is-sm', onClick: async () => reply.value.trim() && (await save({ reply: reply.value }, 'جواب رفت')) && openDetail(id) }, icon('send', 16), it.reply ? 'فرستادن جواب تازه' : 'فرستادن جواب'))) : null,
				h('dl', { class: 'op-dl' }, info.map(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
				h('div', { class: 'op-field' }, h('span', { class: 'op-field__label' }, 'یادداشت'), note),
				h('div', { class: 'op-actions' },
					h('button', { type: 'button', class: 'op-btn is-primary is-sm', onClick: () => save({ note: note.value }, 'یادداشت ذخیره شد') }, 'ذخیره یادداشت'),
					undelivered.length ? h('button', { type: 'button', class: 'op-btn is-ghost is-sm', onClick: async () => (await save({ resend: true }, 'دوباره فرستاده شد')) && openDetail(id) }, 'به ' + undelivered.map((n) => n.label).join(' و ') + ' نرسید؛ دوباره بفرست') : null,
					h('button', {
						type: 'button',
						class: 'op-btn is-ghost is-sm',
						onClick: async () => {
							if (!(await confirmBox('حذف پیام', 'این پیام به زباله‌دان می‌رود.', { ok: 'حذف', danger: true }))) return;
							try {
								const r = await api('feedback/' + id, { method: 'DELETE' });
								ctx.setBadges(r.badges);
								s.close();
								load(true);
							} catch (e) {
								toast(e.message, { tone: 'err' });
							}
						},
					}, icon('trash', 16), 'حذف')),
			);
		}

		/* ---------- ratings ---------- */
		async function ratings(host) {
			fill(host, skeleton(5));
			try {
				const r = await api('feedback/ratings');
				if (!r.n) return fill(host, empty(r.on ? 'هنوز کسی به بازی‌ها امتیاز نداده است.' : 'امتیازدهی خاموش است.', 'ستاره‌ها در صفحه هر بازی و بعد از پایان بازی دیده می‌شوند.'));
				fill(host,
					h('section', { class: 'op-card op-fb__sum' },
						h('p', null, h('b', null, fa(r.avg.toFixed(1)).replace('.', '٫')), h('span', null, 'میانگین از ', num(r.n), ' امتیاز')),
						h('div', null, r.split.map((s) => h('div', { class: 'op-fb__bar' }, h('span', null, num(s.stars), ' ★'), h('i', null, h('u', { style: { width: (s.n / r.n) * 100 + '%' } })), h('span', null, num(s.n)))))),
					h('ul', { class: 'op-list' }, r.games.map((g) => h('li', null, h('a', { class: 'op-req', href: g.url, target: '_blank', rel: 'noopener' }, h('span', { class: 'op-req__main' }, h('strong', null, g.title), h('span', { class: 'op-req__sub' }, num(g.n), ' امتیاز')), h('span', { class: 'op-fb__avg' }, fa(g.avg.toFixed(1)).replace('.', '٫'), ' ★'))))),
				);
			} catch (e) {
				fill(host, errorBox(e, () => ratings(host)));
			}
		}

		async function draw() {
			if (st.tab === 'ratings') return ratings(body);
			fill(body, notice, filters, list, more, h('p', { class: 'op-fb__set' }, h('button', {
				type: 'button',
				class: 'op-btn is-ghost is-sm',
				onClick: async (e) => {
					const b = e.currentTarget;
					b.disabled = true;
					try {
						const r = await api('feedback/test', { method: 'POST' });
						r.results.forEach((x) => toast(x.label + ': ' + x.msg, { tone: x.ok ? 'ok' : 'err' }));
						if (!r.results.length) toast('اعلان هر دو پیام‌رسان خاموش است.', { tone: 'err' });
					} catch (err) {
						toast(err.message, { tone: 'err' });
					} finally {
						b.disabled = false;
					}
				},
			}, icon('send', 16), 'آزمایش اعلان تلگرام و بله')));
			await load(true);
		}

		fill(el, seg([{ value: 'messages', label: 'پیام‌ها' }, { value: 'ratings', label: 'امتیاز بازی‌ها' }], st.tab, (v) => {
			st.tab = v;
			draw();
		}, 'بخش'), body);
		await draw();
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
