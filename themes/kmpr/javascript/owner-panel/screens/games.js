/**
 * بازی‌ها — one row per game with its on/off switch (off = page stays with a «کار فنی» notice). The sheet has the
 * numbers, featured, tagline, difficulty, genre, order, guide, sponsor (logo upload + Jalali dates) and record reset.
 */
import { debounce, h, fill, icon, num, pct, sw, toast, ago, sheet, field, confirmBox, skeleton, errorBox, empty, chips, picker, seg, select, ymdToJalali, jalaliToYmd, latin } from '../ui.js';
import { api } from '../api.js';

const STATUS = { publish: 'منتشر شده', draft: 'پیش‌نویس', pending: 'در انتظار', private: 'خصوصی', future: 'زمان‌بندی' };

export default {
	first: () => [['games'], ['secrets']], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		if (!ctx.soft) el.append(skeleton(8, 'is-list'));
		let data;
		try {
			data = await api('games');
		} catch (e) {
			fill(el, errorBox(e, () => ctx.navigate('games/', { replace: true })));
			return;
		}
		const list = h('div', { class: 'op-list', role: 'list' });
		const view = { q: '', show: 'all', sort: 'menu' };
		const SHOW = { all: () => true, on: (g) => g.on, off: (g) => !g.on, online: (g) => g.online, featured: (g) => g.featured };
		const SORT = { plays7: (a, b) => b.plays7 - a.plays7, plays: (a, b) => b.plays - a.plays, players: (a, b) => b.players - a.players, title: (a, b) => a.title.localeCompare(b.title, 'fa') };
		const draw = () => {
			const items = data.items.filter((g) => SHOW[view.show](g) && (!view.q || (g.title + ' ' + g.engine).toLowerCase().includes(view.q)));
			if (SORT[view.sort]) items.sort(SORT[view.sort]);
			fill(list, ...(items.length ? items.map(card) : [empty(data.items.length ? 'بازی‌ای با این فیلتر نیست.' : 'هنوز بازی‌ای ساخته نشده است.')]));
		};
		const q = h('input', { type: 'search', class: 'op-input op-search__input', placeholder: 'جستجوی بازی…', 'aria-label': 'جستجوی بازی', autocomplete: 'off' });
		q.addEventListener('input', debounce(() => {
			view.q = q.value.trim().toLowerCase();
			draw();
		}, 150));
		const n = (k) => data.items.filter(SHOW[k]).length;

		/** Optimistic single-field update with undo. */
		async function patch(g, body, undoBody, okMsg, revert) {
			try {
				const fresh = await api('games/' + g.id, { method: 'POST', body });
				Object.assign(g, fresh);
				toast(okMsg, {
					undo: undoBody
						? async () => {
								try {
									Object.assign(g, await api('games/' + g.id, { method: 'POST', body: undoBody }));
									draw();
									toast('برگردانده شد');
								} catch (e) {
									toast(e.message, { tone: 'err' });
								}
							}
						: null,
				});
				draw();
			} catch (e) {
				revert && revert();
				toast(e.message, { tone: 'err' });
			}
		}

		const played = (g) => (g.plays ? `${num(g.plays)} دست · ${num(g.players)} بازیکن` : 'هنوز بازی نشده');
		const flip = (g) => (v, set) => patch(g, { on: v }, g.status === 'publish' ? { on: !v } : null, v ? 'بازی روشن شد' : 'بازی بسته شد؛ صفحه‌اش پیام کار فنی نشان می‌دهد', () => set(!v));

		/** One quiet row: tap = everything about the game, switch = open / closed. */
		function card(g) {
			const pub = g.status === 'publish';
			const state = !pub ? STATUS[g.status] || g.status : g.on ? '' : 'بسته برای کار فنی';
			return h(
				'div',
				{ class: 'op-row' + (g.on ? '' : ' is-dim'), role: 'listitem' },
				h(
					'button',
					{ type: 'button', class: 'op-row__main', 'aria-haspopup': 'dialog', onClick: () => edit(g) },
					g.thumb ? h('img', { class: 'op-row__pic', src: g.thumb, alt: '', width: '44', height: '44', loading: 'lazy' }) : h('span', { class: 'op-row__pic is-empty', 'aria-hidden': 'true' }, icon('games', 20)),
					h('span', { class: 'op-row__text' }, h('strong', null, g.title, g.featured ? h('i', { class: 'op-star', title: 'بازی ویژه' }, '★') : null), h('small', null, state || played(g), g.sponsor.active ? ' · حامی: ' + g.sponsor.name : '')),
				),
				sw(g.on, 'روشن بودن ' + g.title, flip(g)),
			);
		}

		function stat(label, value) {
			return h('div', null, h('dt', null, label), h('dd', null, value));
		}

		function edit(g) {
			let diff = g.difficulty;
			let guide = null; // loaded after the sheet opens
			const guideBox = h('div', { class: 'op-form' }, h('p', { class: 'op-muted' }, 'در حال خواندن…'));
			const orderBox = h('div', { class: 'op-row2' });
			const gi = {};
			api('games/' + g.id + '/guide').then((r) => {
				guide = r;
				for (const k of ['how', 'desktop', 'mobile']) gi[k] = h('textarea', { class: 'op-input', rows: k === 'how' ? '5' : '3' }, r[k]);
				gi.order = h('input', { type: 'text', inputmode: 'numeric', class: 'op-input', dir: 'ltr', value: String(r.order) });
				fill(guideBox, field('چطور بازی کنم؟', gi.how, 'هر خط یک مرحله'), field('کنترل در کامپیوتر', gi.desktop, 'هر خط: کلید | کار'), field('کنترل در موبایل', gi.mobile, 'هر خط یک مورد'));
				// Several genres are kept as they are unless the owner picks another one here.
				fill(orderBox, select('ژانر', [{ value: '', label: 'بدون ژانر' }, ...r.genres], r.genre[0] ?? '', (v) => (gi.genre = v ? [Number(v)] : [])), field('جایگاه در فهرست', gi.order, 'برای خانه و نصب برنامه؛ گیم‌سنتر هر بار ترتیب تازه دارد'));
			}).catch((e) => fill(guideBox, errorBox(e)));
			const tagline = h('input', { type: 'text', maxlength: '90', value: g.tagline, class: 'op-input', autocomplete: 'off' });
			const spName = h('input', { type: 'text', maxlength: '80', value: g.sponsor.name, class: 'op-input', placeholder: 'خالی = بدون اسپانسر' });
			const spUrl = h('input', { type: 'url', dir: 'ltr', value: g.sponsor.url, class: 'op-input', placeholder: 'https://', inputmode: 'url' });
			const spLogoUrl = h('input', { type: 'url', dir: 'ltr', value: g.sponsor.logoUrl, class: 'op-input', placeholder: 'https://… (یا فایل آپلود کنید)', inputmode: 'url' });
			const spFrom = h('input', { type: 'text', value: ymdToJalali(g.sponsor.from), class: 'op-input', placeholder: '۱۴۰۵/۰۸/۱۷', inputmode: 'numeric', dir: 'ltr' });
			const spTo = h('input', { type: 'text', value: ymdToJalali(g.sponsor.to), class: 'op-input', placeholder: 'خالی = بدون پایان', inputmode: 'numeric', dir: 'ltr' });
			const preview = h('div', { class: 'op-logo' }, g.sponsor.logoUrl ? h('img', { src: g.sponsor.logoUrl, alt: 'لوگوی ' + (g.sponsor.name || 'حامی'), width: '120', height: '48' }) : h('span', { class: 'op-muted' }, 'بدون لوگو'));
			const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', class: 'op-visually-hidden', id: 'op-logo-file-' + g.id });
			let logoId = g.sponsor.logo;
			let logoChanged = false;
			file.addEventListener('change', async () => {
				if (!file.files[0]) return;
				const fd = new FormData();
				fd.append('file', file.files[0]);
				fill(preview, h('span', { class: 'op-spinner' }));
				try {
					const r = await api('games/' + g.id + '/logo', { method: 'POST', form: fd });
					logoId = r.logo;
					logoChanged = false;
					spLogoUrl.value = r.logoUrl;
					g.sponsor.logo = r.logo;
					g.sponsor.logoUrl = r.logoUrl;
					fill(preview, h('img', { src: r.logoUrl, alt: 'لوگوی حامی', width: '120', height: '48' }));
					toast('لوگو آپلود شد');
				} catch (e) {
					fill(preview, h('span', { class: 'op-muted' }, 'آپلود ناموفق'));
					toast(e.message, { tone: 'err' });
				}
			});
			spLogoUrl.addEventListener('input', () => (logoChanged = true));
			const save = h('button', { type: 'submit', class: 'op-btn is-primary' }, 'ذخیره');
			const form = h(
				'form',
				{ class: 'op-form', novalidate: true },
				h('dl', { class: 'op-nums is-4' }, stat('دست', num(g.plays)), stat('۷ روز', num(g.plays7)), stat('بازیکن', num(g.players)), stat('رکورد', g.best ? num(g.best) : '—')),
				g.champion ? h('p', { class: 'op-muted op-center' }, 'صدرنشین: ', g.champion) : null,
				h(
					'div',
					{ class: 'op-toggles' },
					h('label', { class: 'op-toggle' }, h('span', null, 'روشن', h('small', null, 'خاموش: صفحه می‌ماند و پیام کار فنی نشان می‌دهد')), sw(g.on, 'روشن بودن ' + g.title, flip(g))),
					h('label', { class: 'op-toggle' }, h('span', null, 'بازی ویژه', h('small', null, 'یک جای ثابت در هیروی گیم‌سنتر')), sw(g.featured, 'بازی ویژه ' + g.title, (v, set) => patch(g, { featured: v }, { featured: !v }, v ? 'بازی ویژه شد' : 'از حالت ویژه خارج شد', () => set(!v)))),
				),
				field('شعار کوتاه', tagline, 'حداکثر ۹۰ حرف، زیر عنوان بازی'),
				h('div', { class: 'op-field' }, h('span', { class: 'op-field__label' }, 'سختی'), seg(Object.entries(data.difficulties).map(([value, label]) => ({ value, label })), diff, (v) => (diff = v), 'سختی بازی')),
				orderBox,
				h('details', { class: 'op-fold' }, h('summary', null, 'راهنمای بازی'), guideBox),
				h(
					'details',
					{ class: 'op-fold' },
					h('summary', null, 'حامی بازی', g.sponsor.name ? h('small', { class: 'op-muted' }, g.sponsor.name) : null),
					h(
						'div',
						{ class: 'op-form' },
						data.sponsorOn ? null : h('p', { class: 'op-muted' }, 'نمایش حامی‌ها فعلاً خاموش است (صفحه درآمد).'),
						field('نام حامی', spName),
						field('لینک حامی', spUrl),
						h('div', { class: 'op-field' }, h('span', { class: 'op-field__label' }, 'لوگو'), h('div', { class: 'op-logo-row' }, preview, h('label', { for: file.id, class: 'op-btn is-sm is-ghost' }, icon('upload', 16), 'آپلود از گوشی'), file, logoId ? h('button', { type: 'button', class: 'op-btn is-sm is-ghost is-danger-text', onClick: () => { logoId = 0; logoChanged = false; spLogoUrl.value = ''; fill(preview, h('span', { class: 'op-muted' }, 'بدون لوگو')); } }, 'حذف لوگو') : null)),
						field('یا لینک لوگو', spLogoUrl, 'لینک رسانه سایت یا یک تصویر بیرونی'),
						h('div', { class: 'op-row2' }, field('شروع نمایش (شمسی)', spFrom), field('پایان نمایش (شمسی)', spTo)),
						g.sponsor.i ? h('p', { class: 'op-muted' }, '۳۰ روز اخیر: ', num(g.sponsor.i), ' نمایش · ', num(g.sponsor.c), ' کلیک · نرخ کلیک ', pct(g.sponsor.c, g.sponsor.i)) : null,
					),
				),
				h(
					'details',
					{ class: 'op-fold' },
					h('summary', null, 'کارهای دیگر'),
					h(
						'div',
						{ class: 'op-toggles' },
						h('a', { class: 'op-link-row', href: g.url, target: '_blank', rel: 'noopener' }, h('span', null, 'دیدن صفحه بازی'), icon('external', 18)),
						h('a', { class: 'op-link-row', href: g.edit }, h('span', null, 'ویرایشگر کامل در وردپرس'), icon('chevron', 18)),
						h('button', {
							type: 'button',
							class: 'op-link-row is-danger-text',
							onClick: async () => {
								if (!(await confirmBox('صفر کردن رکوردها', `رکورد همه بازیکنان «${g.title}» پاک شود؟ تعداد دست‌ها و XP می‌ماند. این کار برنمی‌گردد.`, { ok: 'پاک کن', danger: true }))) return;
								try {
									const r = await api('games/' + g.id + '/reset', { method: 'POST' });
									g.best = 0;
									g.champion = '';
									draw();
									toast(num(r.reset) + ' رکورد پاک شد');
								} catch (e) {
									toast(e.message, { tone: 'err' });
								}
							},
						}, h('span', null, 'صفر کردن رکوردها'), icon('trash', 18)),
					),
				),
				h('div', { class: 'op-actions is-stick' }, save),
			);
			const s = sheet(g.title, form);
			form.addEventListener('submit', async (e) => {
				e.preventDefault();
				const from = jalaliToYmd(spFrom.value);
				const to = jalaliToYmd(spTo.value);
				if (from === null || to === null) {
					toast('تاریخ را به شکل ۱۴۰۵/۰۸/۱۷ وارد کنید.', { tone: 'err' });
					(from === null ? spFrom : spTo).focus();
					return;
				}
				const sponsor = { name: spName.value, url: spUrl.value.trim(), from, to };
				if (logoChanged) sponsor.logoUrl = spLogoUrl.value.trim();
				else sponsor.logo = logoId;
				const extra = guide ? { how: gi.how.value, desktop: gi.desktop.value, mobile: gi.mobile.value, order: parseInt(latin(gi.order.value), 10) || 0, ...(gi.genre ? { genre: gi.genre } : {}) } : {};
				save.disabled = true;
				save.textContent = 'در حال ذخیره…';
				try {
					Object.assign(g, await api('games/' + g.id, { method: 'POST', body: { tagline: tagline.value, difficulty: diff, sponsor, ...extra } }));
					draw();
					s.close();
					toast('ذخیره شد');
				} catch (err) {
					toast(err.message, { tone: 'err' });
					save.disabled = false;
					save.textContent = 'ذخیره';
				}
			});
		}

		/** Secret games: one row each; tap = who found it, who played, how far. */
		const secretBox = h('div', { class: 'op-list', role: 'list', hidden: true });
		api('secrets').then((r) => {
			secretBox.hidden = !r.items.length;
			fill(secretBox, r.people ? h('div', { class: 'op-row', role: 'listitem' }, h(
				'button',
				{ type: 'button', class: 'op-row__main', 'aria-haspopup': 'dialog', onClick: people },
				h('span', { class: 'op-row__pic is-empty', 'aria-hidden': 'true' }, icon('players', 20)),
				h('span', { class: 'op-row__text' }, h('strong', null, 'چه کسی تا کجا رفته؟'), h('small', null, `بازی‌های مخفی بیبو · ${num(r.people)} نفر دست‌کم یکی را باز کرده‌اند`)),
			)) : null, ...r.items.map((s) => h(
				'div',
				{ class: 'op-row', role: 'listitem' },
				h(
					'button',
					{ type: 'button', class: 'op-row__main', 'aria-haspopup': 'dialog', onClick: () => secret(s) },
					h('span', { class: 'op-row__pic is-empty', 'aria-hidden': 'true' }, icon('games', 20)),
					h('span', { class: 'op-row__text' }, h('strong', null, s.title), h('small', null, 'بازی مخفی · ', s.opened ? `${num(s.opened)} نفر پیدایش کرده‌اند` : 'هنوز کسی پیدایش نکرده')),
				),
			)));
		}).catch(() => {}); // the list of games works without it

		/** One line per player: how many of his games are open, which one is the furthest. */
		function people() {
			const list = h('div', { class: 'op-list', role: 'list' });
			const more = h('button', { type: 'button', class: 'op-btn is-ghost', hidden: true }, 'بیشتر');
			const box = sheet('بازی‌های مخفی بیبو', h('div', { class: 'op-form' }, list, more));
			const load = async (offset) => {
				more.disabled = true;
				try {
					const r = await api(`secrets/people?offset=${offset}`);
					list.append(...r.items.map((p) => {
						const kids = [
							h('span', { class: 'op-row__text' }, h('strong', null, p.name), h('small', null, 'تا ', p.at), h('span', { class: 'op-pips', 'aria-hidden': 'true' }, p.list.map((g) => h('i', { class: g.on ? 'is-on' : '', title: g.title })))),
							h('span', { class: 'op-row__end' }, h('b', null, `${num(p.n)} از ${num(p.of)}`), h('small', null, ago(p.seen.ts))),
						];
						return h('div', { class: 'op-row', role: 'listitem' }, p.pid ? h('button', { type: 'button', class: 'op-row__main', onClick: () => { box.close(); ctx.navigate('players/' + p.pid + '/', { detail: true }); } }, ...kids) : h('div', { class: 'op-row__main' }, ...kids));
					}));
					more.hidden = r.next === null;
					more.onclick = () => load(r.next);
				} catch (e) {
					list.append(errorBox(e));
				}
				more.disabled = false;
			};
			load(0);
		}

		function secret(s) {
			const list = h('div', { class: 'op-list', role: 'list' });
			const more = h('button', { type: 'button', class: 'op-btn is-ghost', hidden: true }, 'بیشتر');
			const body = h(
				'div',
				{ class: 'op-form' },
				h('dl', { class: 'op-nums is-4' }, stat('پیدا کرده', num(s.opened)), stat('۷ روز', num(s.week)), stat('بازی کرده', num(s.played)), stat('رکورد', s.best ? num(s.best) : '—')),
				s.played ? h('div', { class: 'op-reach' }, h('p', { class: 'op-field__label' }, 'تا کجا رفته‌اند'), ...s.stages.map((b) => h('div', { class: 'op-reach__row' }, h('span', null, b.label), h('i', { 'aria-hidden': 'true' }, h('b', { style: `width:${s.played ? Math.min(100, (b.n / s.played) * 100) : 0}%` })), h('span', null, num(b.n))))) : null,
				h('p', { class: 'op-field__label' }, 'بازیکن‌ها'),
				list,
				more,
			);
			const box = sheet(s.title, body);
			const load = async (offset) => {
				more.disabled = true;
				try {
					const r = await api(`secrets/${s.id}?offset=${offset}`);
					if (!offset && !r.items.length) list.append(empty('هنوز کسی این بازی را پیدا نکرده است.'));
					list.append(...r.items.map((p) => {
						const kids = [
							h('span', { class: 'op-row__text' }, h('strong', null, p.name), h('small', null, 'پیدا کرد: ', p.opened.fa, ' · آخرین بار ', ago(p.seen.ts))),
							h('span', { class: 'op-row__end' }, h('b', null, p.best ? num(p.best) : '—'), h('small', null, p.plays ? `${p.stage ? p.stage + ' · ' : ''}${num(p.plays)} بار` : 'بازی نکرده')),
						];
						return h('div', { class: 'op-row', role: 'listitem' }, p.pid ? h('button', { type: 'button', class: 'op-row__main', onClick: () => { box.close(); ctx.navigate('players/' + p.pid + '/', { detail: true }); } }, ...kids) : h('div', { class: 'op-row__main' }, ...kids));
					}));
					more.hidden = r.next === null;
					more.onclick = () => load(r.next);
				} catch (e) {
					list.append(errorBox(e));
				}
				more.disabled = false;
			};
			load(0);
		}

		draw();
		fill(el, 
			h('div', { class: 'op-toolbar' }, h('label', { class: 'op-search' }, icon('search', 18), q)),
			h(
				'div',
				{ class: 'op-toolbar is-split' },
				picker('نمایش', [{ value: 'all', label: 'همه بازی‌ها', n: data.items.length }, { value: 'on', label: 'روشن', n: n('on') }, { value: 'off', label: 'بسته', n: n('off') }, { value: 'online', label: 'آنلاین', n: n('online') }, { value: 'featured', label: 'ویژه', n: n('featured') }], view.show, (v) => { view.show = v; draw(); }),
				picker('مرتب‌سازی', [{ value: 'menu', label: 'ترتیب سایت' }, { value: 'plays7', label: 'پربازی ۷ روز' }, { value: 'plays', label: 'پربازی کل' }, { value: 'players', label: 'بیشترین بازیکن' }, { value: 'title', label: 'الفبا' }], view.sort, (v) => { view.sort = v; draw(); }),
			),
			data.mode === 'local' ? h('p', { class: 'op-lead' }, 'رکوردها فعلاً فقط در مرورگر بازیکن می‌مانند (تنظیمات گیم‌سنتر).') : null,
			secretBox,
			list,
		);
	},
};
