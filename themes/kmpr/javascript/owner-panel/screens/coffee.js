/**
 * قهوه‌ها — who tapped «یک قهوه مهمان کن», when, from where, and whether they came back to the site (inc/arcade-coffee.php).
 */
import { h, fill, icon, num, pct, ago, sw, toast, skeleton, errorBox, empty, seg } from '../ui.js';
import { api } from '../api.js';

const keep = { range: 30, show: 'all' }; // kept while the panel is open

/** 45 → «۴۵ ثانیه», 200 → «۳ دقیقه». */
export function time(sec) {
	if (sec < 60) return num(sec) + ' ثانیه';
	const m = Math.round(sec / 60);
	return m < 60 ? num(m) + ' دقیقه' : num(Math.floor(m / 60)) + ' ساعت' + (m % 60 ? ' و ' + num(m % 60) + ' دقیقه' : '');
}

export default {
	first: () => [['coffee', { range: keep.range, show: keep.show, offset: 0 }]], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		let gen = 0, next = 0;
		const top = h('div');
		const list = h('ul', { class: 'op-list', 'aria-label': 'کلیک‌های قهوه' });
		const more = h('button', { type: 'button', class: 'op-btn is-ghost op-more-btn', hidden: true, onClick: () => load(false) }, 'بیشتر');

		async function load(first = true) {
			const my = first ? ++gen : gen;
			if (first) {
				next = 0;
				if (!list.children.length && !ctx.soft) list.append(h('li', null, skeleton(6, 'is-list')));
			}
			more.disabled = true;
			try {
				const r = await api('coffee', { query: { range: keep.range, show: keep.show, offset: next } });
				if (my !== gen) return;
				if (first) {
					fill(list);
					fill(top, numbers(r));
				}
				list.append(...r.items.map(row));
				if (!list.children.length) list.append(h('li', null, empty('در این بازه کلیکی نیست.', 'هر کس روی «یک قهوه مهمان کن» بزند، همین‌جا می‌آید.')));
				next = r.next;
				more.hidden = r.next === null;
			} catch (e) {
				if (my !== gen) return;
				if (first) fill(list, h('li', null, errorBox(e, load)));
				else toast(e.message, { tone: 'err' });
			} finally {
				more.disabled = false;
			}
		}

		const kpi = (label, value, sub) => h('div', { class: 'op-kpi' }, h('span', { class: 'op-kpi__label' }, label), h('strong', { class: 'op-kpi__value' }, value), h('span', { class: 'op-kpi__sub' }, sub));

		function numbers({ sum: s, on, support, paid }) {
			return [
				on ? null : h('p', { class: 'op-lead' }, support ? 'صفحه بیبو خاموش است و کلیک تازه‌ای ثبت نمی‌شود؛ در بخش «درآمد» روشنش کن.' : 'حمایت خاموش است یا لینک آن خالی است.'),
				h(
					'section',
					{ class: 'op-kpis' },
					kpi('کلیک', num(s.clicks), 'رفتن به صفحه حمایت'),
					kpi('بازیکن', num(s.people), s.nobody ? 'و ' + num(s.nobody) + ' کلیک بی‌نام' : 'نفر جدا'),
					kpi('برگشته', num(s.back), s.clicks ? pct(s.back, s.clicks) + ' از کلیک‌ها' : 'به سایت'),
					kpi('بیشتر از ۱ دقیقه', num(s.stayed), s.median === null ? 'بیرون ماندند' : 'میانه ' + time(s.median)),
				),
				paidCard(paid),
				s.by.length
					? h(
							'section',
							{ class: 'op-card' },
							h('h2', { class: 'op-card__title' }, 'از کجا زده‌اند؟'),
							h('ul', { class: 'op-mini' }, s.by.map((b) => h('li', null, h('span', { class: 'op-mini__t' }, b.label), h('span', { class: 'op-mini__v' }, num(b.n), ' کلیک'), h('span', { class: 'op-mini__v' }, num(b.back), ' برگشت')))),
						)
					: null,
			];
		}

		function paidCard(p) {
			if (!p.on && !p.items.length) return null;
			const check = h('button', { type: 'button', class: 'op-btn is-ghost is-sm', onClick: async () => {
				check.disabled = true;
				try {
					box.replaceWith(paidCard(await api('coffee/check', { method: 'POST' })));
					toast('فهرست کافی بده خوانده شد');
				} catch (e) {
					toast(e.message, { tone: 'err' });
					check.disabled = false;
				}
			} }, icon('refresh', 16), 'الان بررسی کن');
			const item = (it) => h('li', { class: 'op-row' }, h('div', { class: 'op-row__main' },
				h('span', { class: 'op-row__text' }, h('strong', null, h('bdi', null, it.name)), h('small', null, num(it.sum), ' تومان · ', it.at ? it.at.fa : 'از قبل', it.who.length ? ' · احتمالاً ' + it.who.join('، ') : '')),
				h('span', { class: 'op-row__end' }, h('small', null, 'در صفحه حامی‌ها')),
				sw(!it.hide, 'نمایش ' + it.name + ' در صفحه حامی‌ها', async (v, set) => {
					try {
						await api('coffee/paid/' + it.id, { method: 'POST', body: { hide: !v } });
					} catch (e) {
						set(!v);
						toast(e.message, { tone: 'err' });
					}
				})));
			const box = h(
				'section',
				{ class: 'op-card' },
				h('div', { class: 'op-card__head' }, h('h2', { class: 'op-card__title' }, 'پرداخت‌ها در کافی بده'), h('strong', null, num(p.total), ' تومان')),
				p.error ? h('p', { class: 'op-lead' }, p.error) : null,
				p.items.length ? h('ul', { class: 'op-list' }, p.items.map(item)) : h('p', { class: 'op-muted' }, 'هنوز پرداختی دیده نشده است.'),
				h('p', { class: 'op-card__note' }, 'کافی بده نمی‌گوید کدام بازیکن پرداخت کرده؛ «احتمالاً» یعنی در همان فاصله روی قهوه زده است.', p.checked ? ' آخرین بررسی: ' + p.checked.fa : ''),
				p.on ? check : null,
			);
			return box;
		}

		function row(r) {
			const main = [
				h('span', { class: 'op-row__pic is-empty', 'aria-hidden': 'true' }, icon('coffee', 20)),
				h('span', { class: 'op-row__text' }, h('strong', null, h('bdi', null, r.name), r.own ? ' (خودت، شمرده نمی‌شود)' : ''), h('small', null, r.at.fa, ' · ', r.src, r.game ? '، ' + r.game : '')),
				h('span', { class: 'op-row__end' }, h('b', null, r.away === null ? 'برنگشته' : 'برگشت'), h('small', null, r.away === null ? ago(r.at.ts) : 'بعد از ' + time(r.away))),
			];
			return h('li', { class: 'op-row' }, r.pid ? h('a', { class: 'op-row__main', href: ctx.boot.base + 'players/' + r.pid + '/', 'data-nav': '' }, main) : h('div', { class: 'op-row__main' }, main));
		}

		fill(
			el,
			h('div', { class: 'op-toolbar' }, seg([[7, '۷ روز'], [30, '۳۰ روز'], [90, '۹۰ روز'], [365, 'یک سال']].map(([value, label]) => ({ value, label })), keep.range, (v) => {
				keep.range = Number(v);
				load();
			}, 'بازه زمانی')),
			top,
			h('div', { class: 'op-toolbar' }, seg([{ value: 'all', label: 'همه' }, { value: 'back', label: 'برگشته‌ها' }, { value: 'away', label: 'برنگشته‌ها' }], keep.show, (v) => {
				keep.show = v;
				load();
			}, 'کدام کلیک‌ها')),
			list,
			more,
			h('p', { class: 'op-card__note' }, '«برنگشته» یعنی تا دو ساعت بعد در همان مرورگر به سایت سر نزده است.'),
		);
		await load();
		return null;
	},
};
