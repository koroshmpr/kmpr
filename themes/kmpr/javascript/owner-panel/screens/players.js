/**
 * بازیکنان — searchable infinite list, detail sheet (/panel/players/<id>/), rename / reset / delete,
 * bulk delete of inactive players (dry-run count first), filters, clean-up of test players.
 */
import { h, fill, icon, num, ago, avatar, sheet, select, toast, confirmBox, skeleton, errorBox, empty, chips, debounce, field, copyText } from '../ui.js';
import { api } from '../api.js';

const ORDERS = [
	{ value: 'last_seen', label: 'آخرین فعالیت' },
	{ value: 'new', label: 'جدیدترین' },
	{ value: 'xp', label: 'بیشترین XP' },
	{ value: 'plays', label: 'بیشترین بازی' },
];

const KINDS = [
	{ value: '', label: 'بازیکن‌ها و عضوها' },
	{ value: 'all', label: 'همه، حتی مهمان‌هایی که بازی نکرده‌اند' },
	{ value: 'new', label: 'تازه‌وارد' },
	{ value: 'played', label: 'بازی کرده' },
	{ value: 'idle', label: 'فقط سر زده، بدون بازی' },
	{ value: 'members', label: 'عضو سایت' },
	{ value: 'guests', label: 'مهمان' },
	{ value: 'app', label: 'اپ را نصب کرده' },
	{ value: 'secret', label: 'بازی مخفی بیبو را باز کرده' },
];
const PERIODS = [
	{ value: '', label: 'هر زمان' },
	{ value: '1', label: 'امروز' },
	{ value: '7', label: '۷ روز اخیر' },
	{ value: '30', label: '۳۰ روز اخیر' },
	{ value: '90', label: '۹۰ روز اخیر' },
];
const SYSTEMS = [
	{ value: '', label: 'همه' },
	{ value: 'android', label: 'اندروید' },
	{ value: 'ios', label: 'آیفون و آیپد' },
	{ value: 'desktop', label: 'کامپیوتر' },
];
const NONE = { kind: '', period: '', os: '', region: '', game: '', src: '' };
/** Kept while the panel is open; the home screen sets it before opening this one. */
let filter = { ...NONE };
export const setPlayerFilter = (f) => (filter = { ...NONE, ...f });

export default {
	first: () => [['players', { ...filter, search: '', order: 'last_seen', offset: 0 }]], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		const st = { search: '', order: 'last_seen', next: 0, loading: false, total: null, gen: 0 };
		const list = h('ul', { class: 'op-list', 'aria-label': 'فهرست بازیکنان' });
		const count = h('p', { class: 'op-lead', 'aria-live': 'polite' });
		const sentinel = h('div', { class: 'op-sentinel', 'aria-hidden': 'true' });
		const searchInput = h('input', { type: 'search', class: 'op-input op-search__input', placeholder: 'جستجوی نام مستعار یا شناسه…', 'aria-label': 'جستجوی بازیکن', enterkeyhint: 'search', autocomplete: 'off' });
		let detail = null;
		let disposed = false;

		const reset = () => {
			st.next = 0;
			st.gen++;
			fill(list);
			load();
		};
		searchInput.addEventListener('input', debounce(() => {
			st.search = searchInput.value.trim();
			reset();
		}, 300));

		async function load() {
			if (st.loading || st.next === null) return;
			st.loading = true;
			const gen = st.gen;
			if (st.next === 0) fill(list, skeleton(6, 'is-list'));
			try {
				const r = await api('players', { query: { ...filter, search: st.search, order: st.order, offset: st.next } });
				if (gen !== st.gen) return;
				if (st.next === 0) {
					fill(list);
					st.total = r.total;
					srcRows = r.sources || [];
					facets = r.facets || facets;
					drawActive();
					count.textContent = active().length ? `${num(r.total)} بازیکن با این فیلتر` : st.search ? `${num(r.total)} نتیجه برای «${st.search}»` : `${num(r.total)} بازیکن ثبت شده`;
				}
				for (const p of r.items) list.append(row(p));
				if (!list.children.length) list.append(h('li', null, empty(st.search ? 'بازیکنی با این نام پیدا نشد.' : 'هنوز بازیکنی ثبت نشده است.')));
				st.next = r.next;
			} catch (e) {
				if (st.next === 0) fill(list, errorBox(e, reset));
				else toast(e.message, { tone: 'err' });
			} finally {
				if (gen === st.gen) st.loading = false;
			}
		}

		/* ---------- filters ---------- */
		let facets = { regions: [], games: [] };
		let srcRows = [];
		const labelOf = (list, v) => (list.find((o) => String(o.value) === String(v)) || {}).label || v;
		const active = () =>
			[
				['kind', () => labelOf(KINDS, filter.kind)],
				['period', () => labelOf(PERIODS, filter.period)],
				['os', () => labelOf(SYSTEMS, filter.os)],
				['region', () => (filter.region === '-' ? 'خارج از ایران' : filter.region)],
				['game', () => 'بازی: ' + labelOf(facets.games, filter.game)],
				['src', () => 'از ' + ((srcRows.find((s) => s.src === filter.src) || {}).label || filter.src)],
			].filter(([k]) => filter[k]);

		function drawActive() {
			const on = active();
			fill(filterBtn, icon('filter', 20), on.length ? h('span', { class: 'op-badge' }, num(on.length)) : null);
			filterBtn.setAttribute('aria-label', on.length ? `فیلتر و مرتب‌سازی، ${num(on.length)} فیلتر روشن` : 'فیلتر و مرتب‌سازی');
			activeBar.hidden = !on.length;
			fill(
				activeBar,
				on.map(([k, label]) =>
					h('button', { type: 'button', class: 'op-chip is-on', 'aria-label': 'برداشتن فیلتر ' + label(), onClick: () => { filter[k] = ''; reset(); } }, label(), icon('close', 14)),
				),
				h('button', { type: 'button', class: 'op-chip', onClick: () => { setPlayerFilter({}); reset(); } }, 'پاک کردن همه'),
			);
		}

		function openFilters() {
			const f = { ...filter, order: st.order };
			const s = sheet('فیلتر بازیکنان', h('div'));
			const pick = (k) => (v) => (f[k] = v);
			const draw = () =>
				fill(
					s.body,
					h(
						'div',
						{ class: 'op-filter' },
						select('مرتب‌سازی', ORDERS, f.order, pick('order')),
						select('چه کسانی', KINDS, f.kind, pick('kind')),
						select('زمان (آخرین فعالیت؛ برای تازه‌وارد: اولین بازدید)', PERIODS, f.period, pick('period')),
						select('دستگاه', SYSTEMS, f.os, pick('os')),
						select('استان', [{ value: '', label: 'همه' }, ...facets.regions, { value: '-', label: 'خارج از ایران' }], f.region, pick('region')),
						select('بازی', [{ value: '', label: 'همه' }, ...facets.games], f.game, pick('game')),
						select('از کجا آمده', [{ value: '', label: 'همه' }, ...srcRows.map((x) => ({ value: x.src, label: x.label, n: x.players }))], f.src, pick('src')),
					),
					h(
						'div',
						{ class: 'op-actions' },
						h('button', { type: 'button', class: 'op-btn is-primary', onClick: () => { const { order, ...rest } = f; st.order = order; filter = rest; s.close(); reset(); } }, 'نمایش'),
						h('button', { type: 'button', class: 'op-btn is-ghost', onClick: () => { Object.assign(f, NONE, { order: 'last_seen' }); draw(); } }, 'پاک کردن فیلترها'),
					),
				);
			draw();
		}

		function openTools() {
			const s = sheet('پاک‌سازی فهرست', h('div', { class: 'op-toggles' }, [
				['اسم‌های تکراری', 'هم‌اسم‌ها کنار هم؛ اگر یک نفرند یکی‌شان کنید', twins],
				['بازیکن‌های تست', 'اول فهرستشان را می‌بینید، بعد حذف', cleanTests],
				['بازیکن‌های غیرفعال', 'کسانی که مدت‌هاست نیامده‌اند', prune],
			].map(([t, hint, fn]) => h('button', { type: 'button', class: 'op-link-row', onClick: () => { s.close(); fn(); } }, h('span', null, t, h('small', null, hint)), icon('chevron', 18)))));
		}

		/* ---------- same names ---------- */
		async function twins() {
			const s = sheet('اسم‌های تکراری', skeleton(4));
			const load = async () => {
				let r;
				try {
					r = await api('players/twins');
				} catch (e) {
					return void fill(s.body, errorBox(e));
				}
				if (!r.groups.length) return void fill(s.body, empty('هیچ دو بازیکنی اسم یکسان ندارند.'));
				fill(
					s.body,
					h('p', { class: 'op-muted' }, 'هم‌اسم بودن یعنی «شاید» یک نفر. فقط وقتی مطمئنید تیک بزنید و یکی کنید: رکوردها جمع می‌شود و برنمی‌گردد.'),
					r.groups.map(group),
				);
			};
			const group = (g) => {
				const boxes = g.items.map((p) => ({ p, box: h('input', { type: 'checkbox' }) }));
				const go = h('button', { type: 'button', class: 'op-btn is-primary', disabled: true }, 'یکی کن');
				const picked = () => boxes.filter((x) => x.box.checked);
				boxes.forEach((x) => x.box.addEventListener('change', () => {
					go.disabled = picked().length < 2;
					go.textContent = picked().length < 2 ? 'یکی کن' : `یکی کردن ${num(picked().length)} بازیکن`;
				}));
				go.addEventListener('click', async () => {
					const names = picked().map((x) => x.p.nickname);
					if (!(await confirmBox('یکی کردن بازیکن‌ها', `${names.map((n) => `«${n}»`).join(' و ')} یک نفر شوند؟ از این به بعد هر دستگاهشان با همان یک بازیکن ادامه می‌دهد.`, { ok: 'بله، یک نفرند' }))) return;
					go.disabled = true;
					try {
						const d = await api('players/merge', { method: 'POST', body: { pids: picked().map((x) => x.p.pid) } });
						toast(`یکی شد: «${d.player.nickname}»، ${num(d.player.plays)} دست`);
						load();
						reset();
					} catch (e) {
						toast(e.message, { tone: 'err' });
						go.disabled = false;
					}
				});
				return h('section', { class: 'op-twin' }, h('h3', { class: 'op-form__sub' }, `«${g.name}»`), h('ul', { class: 'op-tests' }, boxes.map(({ p, box }) =>
					h('li', null, h('label', { class: 'op-check' }, box, h('span', null, h('strong', null, p.nickname), h('small', { class: 'op-muted' },
						[p.user ? (p.light ? 'چند دستگاه' : 'عضو سایت') : '', p.plays ? num(p.plays) + ' دست' : 'بدون بازی', p.env, 'آخرین بار ' + ago(p.lastSeen.ts), 'از ' + p.firstSeen.fa].filter(Boolean).join(' · ')))))),
				), h('div', { class: 'op-actions' }, go));
			};
			load();
		}

		/* ---------- test players ---------- */
		async function cleanTests() {
			const s = sheet('پاک کردن بازیکن‌های تست', skeleton(4));
			let r;
			try {
				r = await api('players/tests');
			} catch (e) {
				fill(s.body, errorBox(e));
				return;
			}
			if (!r.items.length) {
				fill(s.body, empty('بازیکن تستی پیدا نشد؛ فهرست تمیز است.'));
				return;
			}
			const boxes = r.items.map((p) => ({ p, box: h('input', { type: 'checkbox', checked: p.sure }) }));
			const go = h('button', { type: 'button', class: 'op-btn is-danger' });
			const picked = () => boxes.filter((x) => x.box.checked);
			const sync = () => {
				const n = picked().length;
				go.disabled = !n;
				go.textContent = n ? `حذف ${num(n)} بازیکن` : 'کسی انتخاب نشده';
			};
			boxes.forEach((x) => x.box.addEventListener('change', sync));
			go.addEventListener('click', async () => {
				go.disabled = true;
				go.textContent = 'در حال حذف…';
				try {
					const d = await api('players/delete', { method: 'POST', body: { pids: picked().map((x) => x.p.pid) } });
					s.close();
					toast(num(d.deleted) + ' بازیکن تست حذف شد' + (r.total > r.items.length ? '؛ هنوز هست، دوباره بزنید' : ''));
					reset();
				} catch (e) {
					toast(e.message, { tone: 'err' });
					sync();
				}
			});
			fill(
				s.body,
				h('p', { class: 'op-muted' }, 'این نام‌ها شبیه تست‌اند. اگر کسی واقعی است تیکش را بردارید. حذف با رکوردهایشان است و برنمی‌گردد.'),
				h('ul', { class: 'op-tests' }, boxes.map(({ p, box }) => h('li', null, h('label', { class: 'op-check' }, box, h('span', null, h('strong', null, p.nickname), h('small', { class: 'op-muted' }, num(p.plays), ' دست · ', ago(p.lastSeen.ts), p.member ? ' · عضو سایت' : '')))))),
				h('div', { class: 'op-actions op-tests__go' }, go),
			);
			sync();
		}

		const filterBtn = h('button', { type: 'button', class: 'op-iconbtn', onClick: openFilters });
		const toolsBtn = h('button', { type: 'button', class: 'op-iconbtn', 'aria-label': 'پاک‌سازی فهرست', onClick: openTools }, icon('broom', 20));
		const activeBar = h('div', { class: 'op-chips', hidden: true });

		function row(p) {
			const name = p.nickname || '(بدون نام)';
			const li = h(
				'li',
				null,
				h(
					'a',
					{
						href: ctx.boot.base + 'players/' + p.pid + '/',
						class: 'op-player',
						onClick: (e) => {
							e.preventDefault();
							ctx.navigate('players/' + p.pid + '/', { detail: true });
						},
					},
					avatar(p.avatar, name, 44),
					h(
						'span',
						{ class: 'op-player__main' },
						h('strong', { class: 'op-player__name' }, name),
						h('span', { class: 'op-player__sub' }, p.plays ? num(p.plays) + ' دست · سطح ' + num(p.level) : 'بدون بازی', p.env ? ' · ' + p.env : ''),
						p.src ? h('span', { class: 'op-player__sub' }, 'از ' + p.src) : null,
					),
					h('span', { class: 'op-player__side' }, ago(p.lastSeen.ts)),
				),
			);
			li.dataset.pid = p.pid;
			return li;
		}

		const io = new IntersectionObserver((ents) => ents.some((e) => e.isIntersecting) && load(), { rootMargin: '600px 0px' });
		io.observe(sentinel);

		async function openDetail(pid) {
			if (!detail) {
				detail = sheet('بازیکن', h('div'), {
					onClose: () => {
						detail = null;
						if (!disposed) ctx.closeDetail('players/');
					},
				});
			}
			const s = detail;
			const body = s.body;
			fill(body, skeleton(5));
			let p;
			try {
				p = await api('players/' + pid);
			} catch (e) {
				fill(body, errorBox(e));
				return;
			}
			const name = p.nickname || '(بدون نام)';
			s.setTitle(name);
			const pctLvl = p.next > p.floor ? Math.round(((p.xp - p.floor) / (p.next - p.floor)) * 100) : 0;
			fill(body, 
				h(
					'div',
					{ class: 'op-profile' },
					avatar(p.avatar, name, 64),
					h(
						'div',
						null,
						h('strong', { class: 'op-profile__name' }, name),
						h('button', { type: 'button', class: 'op-linkish', onClick: () => copyText(p.pid), 'aria-label': 'کپی شناسه کامل' }, h('code', { dir: 'ltr' }, p.short), icon('copy', 14)),
						h('div', { class: 'op-level' }, h('span', null, 'سطح ', num(p.level), ' · ', h('bdi', { dir: 'rtl' }, num(p.xp), ' XP')), h('span', { class: 'op-level__bar', role: 'progressbar', 'aria-valuenow': pctLvl, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': 'پیشرفت تا سطح بعد' }, h('i', { style: { width: pctLvl + '%' } }))),
					),
				),
				h(
					'dl',
					{ class: 'op-dl' },
					st2('کل دست‌ها', num(p.plays)),
					st2('آنلاین (ب/ب/م)', `${num(p.wins)} / ${num(p.losses)} / ${num(p.draws)}`),
					st2('دستاورد', num(p.ach)),
					st2('حساب', p.user ? (p.light ? 'چند دستگاه وصل، بدون ایمیل' : p.user) : 'مهمان'),
					p.src ? st2('از کجا آمده', p.sends && p.sends.by ? [p.src, '، فرستندهٔ لینک: ', who(p.sends.by)] : p.src) : null,
					p.sends && (p.sends.sent || p.sends.came) ? st2('بازی برای دوستان فرستاده', num(p.sends.sent) + ' بار', `${num(p.sends.came)} بازدید · ${p.sends.games.join('، ')}`) : null,
					p.sends && p.sends.fresh.length ? st2('بازیکن تازه آورده', p.sends.fresh.flatMap((x, i) => (i ? ['، ', who(x)] : [who(x)]))) : null,
					p.device && p.device !== '—' ? st2('دستگاه', p.device, p.place) : null,
					p.coffee ? st2('زدن روی قهوه', num(p.coffee.n) + ' بار', 'آخرین: ' + p.coffee.last.fa) : null,
					st2('آخرین فعالیت', ago(p.lastSeen.ts), p.lastSeen.fa),
					st2('اولین بازدید', ago(p.firstSeen.ts), p.firstSeen.fa),
				),
				h('h3', { class: 'op-form__sub' }, 'بازی‌ها'),
				p.games.length
					? h(
							'ul',
							{ class: 'op-mini' },
							p.games.map((g) =>
								h('li', null, h('span', { class: 'op-mini__t' }, g.title), h('span', { class: 'op-mini__v' }, num(g.plays), ' دست'), h('span', { class: 'op-mini__v' }, g.best ? 'رکورد ' + num(g.best) : 'بدون رکورد'), h('small', { class: 'op-muted' }, ago(g.last.ts))),
							),
						)
					: h('p', { class: 'op-muted' }, 'هنوز بازی‌ای ثبت نشده است.'),
				p.secrets ? h('h3', { class: 'op-form__sub' }, `بازی‌های مخفی بیبو: ${num(p.secrets.n)} از ${num(p.secrets.of)}`) : null,
				p.secrets
					? h('ul', { class: 'op-mini op-found' }, p.secrets.list.map((g) =>
							h('li', { class: g.on ? 'is-on' : '' }, h('span', { class: 'op-mini__t' }, g.title), g.on ? h('span', { class: 'op-mini__v' }, g.stage ? 'تا ' + g.stage : g.plays ? 'هنوز مرحله‌ای تمام نکرده' : 'باز کرده، بازی نکرده') : h('span', { class: 'op-muted' }, 'پیدا نکرده'), g.on ? h('small', { class: 'op-muted' }, g.plays ? num(g.plays) + ' بار · ' : '', 'باز شد ', g.opened.fa) : null)))
					: null,
				h(
					'div',
					{ class: 'op-actions' },
					h('button', { type: 'button', class: 'op-btn is-ghost', onClick: () => rename(p) }, icon('edit', 16), 'تغییر نام'),
					h('button', { type: 'button', class: 'op-btn is-ghost', onClick: () => resetScores(p) }, icon('trophy', 16), 'ریست امتیازها'),
					h('button', { type: 'button', class: 'op-btn is-ghost is-danger-text', onClick: () => remove(p) }, icon('trash', 16), 'حذف بازیکن'),
				),
				h('p', { class: 'op-card__note' }, 'تاریخچه کامل و دستاوردها فقط در مرورگر خود بازیکن نگه‌داری می‌شود.'),
			);
		}

		/** The name of another player, one tap away. */
		const who = (x) => h('button', { type: 'button', class: 'op-linkish', onClick: () => openDetail(x.pid) }, x.name || '(بدون نام)');

		function st2(label, value, sub = '') {
			return [h('dt', null, label), h('dd', null, value, sub ? h('small', { class: 'op-muted' }, ' · ', sub) : null)];
		}

		function patchRow(p) {
			const old = list.querySelector(`li[data-pid="${p.pid}"]`);
			if (old) old.replaceWith(row(p));
		}

		async function rename(p) {
			const input = h('input', { type: 'text', class: 'op-input', value: p.nickname, maxlength: '24', autocomplete: 'off' });
			const v = await confirmBox('تغییر نام مستعار', 'برای نام‌های نامناسب؛ لینک و تگ حذف می‌شود.', { ok: 'ذخیره نام', extra: field('نام جدید', input), collect: () => ({ name: input.value }) });
			if (!v) return;
			try {
				const fresh = await api('players/' + p.pid, { method: 'POST', body: { action: 'rename', nickname: v.name } });
				patchRow(fresh);
				toast('نام به «' + fresh.nickname + '» تغییر کرد');
				openDetail(p.pid);
			} catch (e) {
				toast(e.message, { tone: 'err' });
			}
		}

		async function resetScores(p) {
			const xp = h('input', { type: 'checkbox', id: 'op-reset-xp' });
			const v = await confirmBox('ریست امتیازها', `رکورد «${p.nickname || 'این بازیکن'}» در همه بازی‌ها صفر شود؟ تعداد دست‌ها باقی می‌ماند.`, {
				ok: 'ریست',
				danger: true,
				extra: h('label', { class: 'op-check', for: 'op-reset-xp' }, xp, h('span', null, 'XP و برد/باخت آنلاین هم صفر شود')),
				collect: () => ({ xp: xp.checked }),
			});
			if (!v) return;
			try {
				const fresh = await api('players/' + p.pid, { method: 'POST', body: { action: 'reset', xp: !!v.xp } });
				patchRow(fresh);
				toast('امتیازها ریست شد');
				openDetail(p.pid);
			} catch (e) {
				toast(e.message, { tone: 'err' });
			}
		}

		async function remove(p) {
			if (!(await confirmBox('حذف بازیکن', `«${p.nickname || 'این بازیکن'}» و همه رکوردهایش برای همیشه حذف شود؟`, { ok: 'حذف کن', danger: true }))) return;
			try {
				await api('players/' + p.pid, { method: 'DELETE' });
				list.querySelector(`li[data-pid="${p.pid}"]`)?.remove();
				if (detail) detail.close();
				toast('بازیکن حذف شد');
			} catch (e) {
				toast(e.message, { tone: 'err' });
			}
		}

		async function prune() {
			let days = 180;
			const info = h('p', { class: 'op-muted', 'aria-live': 'polite' }, '…');
			const go = h('button', { type: 'button', class: 'op-btn is-danger', disabled: true }, 'حذف');
			const count = async () => {
				info.textContent = 'در حال شمارش…';
				go.disabled = true;
				try {
					const r = await api('players/prune', { method: 'POST', body: { days, dry: true } });
					info.textContent = r.count ? `${num(r.count)} بازیکن بیش از ${num(days)} روز است فعالیتی نداشته‌اند.` : 'بازیکن غیرفعالی با این شرط وجود ندارد.';
					go.disabled = !r.count;
					go.textContent = r.count ? `حذف ${num(r.count)} بازیکن` : 'حذف';
				} catch (e) {
					info.textContent = e.message;
				}
			};
			const s = sheet('حذف گروهی بازیکنان غیرفعال', [
				h('p', null, 'بازیکنانی که از این مدت به بعد هیچ فعالیتی نداشته‌اند همراه رکوردهایشان حذف می‌شوند. کسانی که حساب دارند می‌مانند:'),
				chips([30, 60, 90, 180, 365].map((d) => ({ value: d, label: num(d) + ' روز' })), days, (v) => {
					days = v;
					count();
				}, 'مدت عدم فعالیت'),
				info,
				h('div', { class: 'op-actions' }, go),
			]);
			go.addEventListener('click', async () => {
				go.disabled = true;
				try {
					const r = await api('players/prune', { method: 'POST', body: { days, dry: false } });
					s.close();
					toast(num(r.deleted) + ' بازیکن حذف شد');
					reset();
				} catch (e) {
					toast(e.message, { tone: 'err' });
					go.disabled = false;
				}
			});
			count();
		}

		fill(el, 
			h('div', { class: 'op-toolbar is-line' }, h('label', { class: 'op-search' }, icon('search', 18), searchInput), filterBtn, toolsBtn),
			activeBar,
			count,
			list,
			sentinel,
		);
		drawActive();
		load();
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
				io.disconnect();
				if (detail) detail.close();
			},
		};
	},
};
