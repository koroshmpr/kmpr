/**
 * خانه — four figures for the picked period, what waits for the owner, top games, 14-day trend, who came, pending comments.
 */
import { h, fill, icon, num, ago, skeleton, svg, toast, errorBox, linkBtn, seg } from '../ui.js';
import { newsOffer } from './news-card.js';
import { api } from '../api.js';
import { setPlayerFilter } from './players.js';

const RANGES = [
	{ value: 1, label: 'امروز' },
	{ value: 7, label: '۷ روز' },
	{ value: 30, label: '۳۰ روز' },
];
let days = 7; // kept while the panel is open

function delta(cur, prev) {
	if (!prev && !cur) return null;
	if (!prev) return h('span', { class: 'op-delta is-up' }, 'جدید');
	const d = Math.round(((cur - prev) / prev) * 100);
	if (d === 0) return h('span', { class: 'op-delta' }, '±۰٪');
	return h('span', { class: 'op-delta ' + (d > 0 ? 'is-up' : 'is-down'), title: 'نسبت به دوره قبل' }, (d > 0 ? '▲ ' : '▼ ') + num(Math.abs(d)) + '٪');
}

/** Horizontal bars (one series → one colour, value labels at the bar end, native tooltip on hover). */
function topBars(rows) {
	if (!rows.length) return h('p', { class: 'op-muted' }, 'در این دوره هنوز بازی‌ای ثبت نشده است.');
	// One unit for the whole chart: rounds, or players when no round was counted yet.
	const key = rows.some((r) => r.plays) ? 'plays' : 'players';
	rows = rows.filter((r) => r[key] > 0).sort((a, b) => b[key] - a[key]);
	const max = Math.max(1, ...rows.map((r) => r[key]));
	return h(
		'ol',
		{ class: 'op-bars' },
		rows.map((r) => {
			const v = r[key];
			const w = Math.max(2, (v / max) * 100);
			const tip = `${r.title}: ${num(r.plays)} دست بازی · ${num(r.players)} بازیکن فعال`;
			return h(
				'li',
				{ class: 'op-bars__row', title: tip },
				h('span', { class: 'op-bars__label' }, r.title),
				svg('svg', { class: 'op-bars__svg', width: '100%', height: '12', role: 'img', 'aria-label': tip, preserveAspectRatio: 'none' }, svg('rect', { x: (100 - w) + '%', y: '0', width: w + '%', height: '12', rx: '4', class: 'op-bars__bar' }, svg('title', null, tip))),
				h('span', { class: 'op-bars__val' }, num(v)),
			);
		}),
	);
}

/** 14 daily columns; newest at the left (RTL reading order puts the oldest first on the right). */
function trend(points) {
	const W = 14 * 20;
	const H = 72;
	const max = Math.max(1, ...points.map((p) => p.n));
	const bars = points.map((p, i) => {
		const bh = Math.max(p.n ? 3 : 1, (p.n / max) * (H - 4));
		const x = W - (i + 1) * 20 + 3;
		return svg('rect', { x, y: H - bh, width: 14, height: bh, rx: 3, class: 'op-trend__bar' + (i === points.length - 1 ? ' is-today' : '') }, svg('title', null, `${p.d}: ${num(p.n)} دست`));
	});
	const total = points.reduce((a, p) => a + p.n, 0);
	return h(
		'figure',
		{ class: 'op-trend' },
		svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img', 'aria-label': `دست‌های بازی در ۱۴ روز اخیر، مجموع ${num(total)}` }, svg('line', { x1: 0, x2: W, y1: H - 0.5, y2: H - 0.5, class: 'op-trend__base' }), bars),
		h('figcaption', { class: 'op-trend__axis' }, h('span', null, points[0]?.d), h('span', null, 'امروز')),
	);
}

function commentRow(c, onDone) {
	const act = async (action, label) => {
		row.classList.add('is-busy');
		try {
			const r = await api('comments/' + c.id, { method: 'POST', body: { action } });
			row.remove();
			onDone(r.badges);
			toast(label);
		} catch (e) {
			row.classList.remove('is-busy');
			toast(e.message, { tone: 'err' });
		}
	};
	const row = h(
		'li',
		{ class: 'op-comment' },
		h('div', { class: 'op-comment__head' }, h('strong', null, c.author || 'ناشناس'), h('span', { class: 'op-muted' }, ' · ', ago(c.date.ts))),
		h('p', { class: 'op-comment__text' }, c.text),
		h('a', { class: 'op-comment__post', href: c.url, target: '_blank', rel: 'noopener' }, 'در: ', c.post),
		h(
			'div',
			{ class: 'op-actions is-tight' },
			h('button', { type: 'button', class: 'op-btn is-sm is-primary', onClick: () => act('approve', 'دیدگاه تأیید شد') }, icon('check', 16), 'تأیید'),
			h('button', { type: 'button', class: 'op-btn is-sm is-ghost', onClick: () => act('spam', 'به اسپم منتقل شد') }, 'اسپم'),
			h('button', { type: 'button', class: 'op-btn is-sm is-ghost is-danger-text', 'aria-label': 'حذف دیدگاه', onClick: () => act('trash', 'به زباله‌دان رفت') }, icon('trash', 16)),
		),
	);
	return row;
}

export default {
	first: () => [['dashboard', { days }]], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		if (!ctx.soft) el.append(skeleton(3, 'is-grid'), skeleton(5));
		let d;
		try {
			d = await api('dashboard', { query: { days } });
		} catch (e) {
			fill(el, errorBox(e, () => ctx.navigate('', { replace: true })));
			return;
		}
		ctx.setBadges(d.badges);
		const c = d.cards;
		const b = ctx.boot.base;

		const range = RANGES.find((r) => r.value === d.days).label;
		const goPlayers = (f) => {
			setPlayerFilter({ period: String(d.days), ...f });
			ctx.navigate('players/');
		};

		const figure = (label, value, extra, act) =>
			h(typeof act === 'string' ? 'a' : 'button', typeof act === 'string' ? { class: 'op-fig', href: b + act, 'data-nav': '' } : { type: 'button', class: 'op-fig', onClick: act }, h('span', null, label), h('strong', null, num(value), extra));

		/** What waits for the owner; hidden when nothing does. */
		const todo = [
			['subs', 'درخواست اشتراک', 'subs/'],
			['feedback', 'بازخورد تازه بازیکنان', 'feedback/'],
			['requests', 'درخواست پروژه', 'requests/'],
			['comments', 'دیدگاه در انتظار', ''],
			['channels', 'ارسال ناموفق کانال', 'channels/'],
			['roadmap', 'پیشنهاد نقشه راه', 'roadmap/'],
		].filter(([k]) => Number(d.badges[k]) > 0);
		const todoRow = ([k, label, path]) => {
			const body = [h('span', null, label), h('b', null, num(d.badges[k])), icon('chevron', 18)];
			return path
				? h('a', { class: 'op-link-row', href: b + path, 'data-nav': '' }, body)
				: h('button', { type: 'button', class: 'op-link-row', onClick: () => document.getElementById('op-pending')?.scrollIntoView({ behavior: 'smooth' }) }, body);
		};

		/** Who came: one breakdown at a time. Every row opens the matching players. */
		function audience() {
			const a = d.audience;
			const OS = { android: 'اندروید', ios: 'آیفون و آیپد', windows: 'ویندوز', mac: 'مک', linux: 'لینوکس', chromeos: 'ChromeOS', other: 'دیگر' };
			const row = (label, val, f) => h('li', null, h('button', { type: 'button', class: 'op-link-row', onClick: () => goPlayers(f) }, h('span', null, label), h('b', null, val)));
			const views = {
				src: d.sources.slice(0, 6).map((s) => row(s.label, num(s.visits) + ' بازدید · ' + num(s.players) + ' بازیکن', { period: '', src: s.src })),
				send: (d.senders || []).map((s) =>
					h('li', null, h('a', { class: 'op-link-row', href: b + 'players/' + s.pid + '/', 'data-nav': '' }, h('span', null, s.name || '(بدون نام)', h('small', { class: 'op-muted' }, ' ', s.games.length ? '(' + s.games.join('، ') + ')' : '')), h('b', null, `${num(s.sent)} ارسال · ${num(s.came)} بازدید · ${num(s.fresh)} بازیکن تازه`))),
				),
				os: [...(a.os || []).slice(0, 5).map((o) => row(OS[o.k] || o.k, num(o.n), { os: ['android', 'ios'].includes(o.k) ? o.k : 'desktop' })), a.app ? row('با اپ نصب‌شده', num(a.app), { kind: 'app' }) : null].filter(Boolean),
				region: (a.regions || []).slice(0, 6).map((o) => row(o.k, num(o.n), { region: o.k })),
			};
			const box = h('ul', { class: 'op-toggles' });
			const show = (k) => fill(box, views[k].length ? views[k] : h('li', { class: 'op-muted op-none' }, k === 'send' ? 'در این دوره کسی بازی‌ای برای دوستش نفرستاده است.' : 'در این دوره چیزی ثبت نشده است.'));
			const first = views.src.length ? 'src' : 'os';
			show(first);
			return h('section', { class: 'op-card' }, h('h2', { class: 'op-card__title' }, 'چه کسانی آمده‌اند'), seg([{ value: 'src', label: 'از کجا' }, { value: 'send', label: 'دوستان' }, { value: 'os', label: 'دستگاه' }, { value: 'region', label: 'استان' }], first, show, 'دسته‌بندی بازیکنان'), box);
		}

		fill(
			el,
			seg(RANGES, d.days, (v) => { days = v; ctx.navigate('', { replace: true }); }, 'دوره آمار'),
			h(
				'section',
				{ class: 'op-card op-figs', 'aria-label': 'خلاصه ' + range },
				figure('دست بازی', c.plays.cur, delta(c.plays.cur, c.plays.was), 'games/'),
				figure('بازیکن فعال', c.active.cur, null, () => goPlayers({})),
				figure('بازیکن جدید', c.players.cur, delta(c.players.cur, c.players.was), () => goPlayers({ kind: 'new' })),
				figure('مسابقه آنلاین', c.matches.cur, c.matches.live ? h('span', { class: 'op-delta is-up' }, num(c.matches.live) + ' زنده') : null, 'online/'),
			),
			newsOffer(),
			todo.length ? h('section', { class: 'op-card' }, h('h2', { class: 'op-card__title' }, 'منتظر شما'), h('div', { class: 'op-toggles' }, todo.map(todoRow))) : null,
			h(
				'div',
				{ class: 'op-grid2' },
				h('section', { class: 'op-card' }, h('h2', { class: 'op-card__title' }, 'پرطرفدارترین بازی‌ها'), topBars(d.top)),
				h('section', { class: 'op-card' }, h('h2', { class: 'op-card__title' }, 'دست‌های بازی، ۱۴ روز اخیر'), trend(d.trend)),
				audience(),
			),
			d.pending.length
				? h(
						'section',
						{ class: 'op-card', id: 'op-pending' },
						h('div', { class: 'op-card__head' }, h('h2', { class: 'op-card__title' }, 'دیدگاه‌های در انتظار تأیید'), linkBtn(d.links.comments, 'همه', 'external', 'op-btn is-sm is-ghost', false)),
						h('ul', { class: 'op-comments' }, d.pending.map((cm) => commentRow(cm, ctx.setBadges))),
					)
				: null,
		);
	},
};
