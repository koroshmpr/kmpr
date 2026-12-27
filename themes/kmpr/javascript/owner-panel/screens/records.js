/**
 * رکوردها — every leaderboard row, newest or highest first, per game; take a fake or wrong one off the board.
 */
import { h, fill, icon, num, ago, toast, confirmBox, skeleton, errorBox, empty, debounce, seg, picker } from '../ui.js';
import { api } from '../api.js';

let keep = { game: 0, order: 'new' }; // kept while the panel is open

export default {
	first: () => [['records', { game: keep.game, order: keep.order, search: '', offset: 0 }]], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		const st = { search: '', next: 0, loading: false, gen: 0, games: [] };
		const list = h('ul', { class: 'op-list', 'aria-label': 'فهرست رکوردها' });
		const lead = h('p', { class: 'op-lead', 'aria-live': 'polite' });
		const more = h('button', { type: 'button', class: 'op-btn is-ghost op-more-btn', hidden: true, onClick: () => load() }, 'بیشتر');
		const gameBox = h('div', { class: 'op-pick' });
		const q = h('input', { type: 'search', class: 'op-input op-search__input', placeholder: 'جستجوی نام بازیکن…', 'aria-label': 'جستجوی نام بازیکن', autocomplete: 'off' });
		const reset = () => {
			st.next = 0;
			st.gen++;
			st.loading = false;
			load();
		};
		q.addEventListener('input', debounce(() => {
			st.search = q.value.trim();
			reset();
		}, 300));

		async function load() {
			if (st.loading || st.next === null) return;
			st.loading = true;
			const gen = st.gen;
			const first = st.next === 0;
			if (first) fill(list, h('li', null, skeleton(6, 'is-list')));
			more.disabled = true;
			try {
				const r = await api('records', { query: { game: keep.game, order: keep.order, search: st.search, offset: st.next } });
				if (gen !== st.gen) return;
				if (first) {
					fill(list);
					st.games = r.games;
					fill(gameBox, picker('بازی', [{ value: 0, label: 'همه بازی‌ها' }, ...r.games], keep.game, (v) => {
						keep.game = Number(v);
						reset();
					}));
					lead.textContent = num(r.total) + ' رکورد';
				}
				list.append(...r.items.map(row));
				if (!list.children.length) list.append(h('li', null, empty('رکوردی پیدا نشد.')));
				st.next = r.next;
				more.hidden = r.next === null;
			} catch (e) {
				if (gen !== st.gen) return;
				if (first) fill(list, h('li', null, errorBox(e, reset)));
				else toast(e.message, { tone: 'err' });
			} finally {
				if (gen === st.gen) {
					st.loading = false;
					more.disabled = false;
				}
			}
		}

		function row(r) {
			const name = r.nick || '(بدون نام)';
			const li = h(
				'li',
				{ class: 'op-row' },
				h(
					'a',
					{ class: 'op-row__main', href: ctx.boot.base + 'players/' + r.pid + '/', 'data-nav': '' },
					r.thumb ? h('img', { class: 'op-row__pic', src: r.thumb, alt: '', width: '44', height: '44', loading: 'lazy' }) : h('span', { class: 'op-row__pic is-empty', 'aria-hidden': 'true' }, icon('trophy', 20)),
					h('span', { class: 'op-row__text' }, h('strong', null, name), h('small', null, r.game, ' · ', ago(r.date.ts))),
					h('span', { class: 'op-row__end' }, h('b', null, num(r.score)), r.sec ? h('small', null, num(r.sec), ' ثانیه') : null),
				),
				h('button', {
					type: 'button',
					class: 'op-iconbtn is-quiet',
					'aria-label': 'حذف رکورد ' + name,
					onClick: async () => {
						if (!(await confirmBox('حذف رکورد', `رکورد ${num(r.score)} از «${name}» در ${r.game} حذف شود؟ خود بازیکن می‌ماند. این کار برنمی‌گردد.`, { ok: 'حذف رکورد', danger: true }))) return;
						try {
							await api('records/' + r.id, { method: 'DELETE' });
							li.remove();
							toast('رکورد حذف شد');
						} catch (e) {
							toast(e.message, { tone: 'err' });
						}
					},
				}, icon('trash', 18)),
			);
			return li;
		}

		fill(
			el,
			h('div', { class: 'op-toolbar' }, h('label', { class: 'op-search' }, icon('search', 18), q)),
			h('div', { class: 'op-toolbar is-split' }, seg([{ value: 'new', label: 'تازه‌ترین' }, { value: 'top', label: 'بیشترین' }], keep.order, (v) => {
				keep.order = v;
				reset();
			}, 'ترتیب'), gameBox),
			lead,
			list,
			more,
		);
		load();
		return null;
	},
};
