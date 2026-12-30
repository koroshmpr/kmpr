/**
 * «لیگ» of «ایرهاکی»: its pages over the table (league, after a match, cup, showcase). Rules, rivals and what is saved: league.js.
 * play(league, rival, at) starts a match in the engine, which answers with done(goals, against). The looks chosen here count in every mode.
 */
import { store } from '../../lib/store.js';
import { playerAvatar } from '../../lib/match.js';
import { esc, fa } from '../../lib/util.js';
import { LOOKS, faceSvg, rivalFace } from './faces.js';
import { LEAGUES, PUCKS, TABLES, dayOf, how, load, open, report, save, standings } from './league.js';
import { COL, thumb } from './art.js';
import { geometry } from './rules.js';

const PLACE = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم'];
const LIST = { m: LOOKS, p: PUCKS, t: TABLES };
const KINDS = { m: ['قیافه مهره', 'قیافه تازه'], p: ['دیسک', 'دیسک تازه'], t: ['میز', 'میز تازه'] };
const cupSvg = (c, size) => `<svg class="ahl-cup" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><path d="M13 9H4c0 9 4 14 11 15M35 9h9c0 9-4 14-11 15" fill="none" stroke="${c}" stroke-width="4"/><path d="M12 4h24v14c0 9-5 14-12 14s-12-5-12-14z" fill="${c}"/><path d="M17 8v9c0 4 1 7 3 8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/><path d="M21 32h6v6h-6zM14 38h20v6H14z" fill="${c}"/><path d="M14 38h20v6H14z" fill="#000" fill-opacity=".18"/></svg>`;
const signed = (n) => `<bdi dir="ltr">${n > 0 ? '+' : n < 0 ? '−' : ''}${fa(Math.abs(n))}</bdi>`;

export function createLeague({ root, api, calm, play, idle, picked }) {
	const el = document.createElement('div');
	el.className = 'ahl';
	el.hidden = true;
	el.dir = 'rtl';
	root.appendChild(el);
	let data = load(), film = false, at = 0, fresh = true, from = 0, back = null;
	const keep = () => { if (!film) save(data); };
	/** Face of a team: 0 = me. */
	const face = (l, t, size) => (t ? faceSvg(rivalFace(LEAGUES[l].rivals[t - 1].id), size, COL[1]) : myFace(size));
	const myFace = (size, x = LOOKS[data.pick.m]) => faceSvg(x.svg === null ? playerAvatar('me', 64) : x.svg || knob, size, COL[0]);
	const knob = `<path fill="#c27a10" d="M0 0h64v64H0z"/><circle cx="32" cy="32" r="17" fill="#ffd685"/><circle cx="28" cy="27" r="7" fill="#fff"/>`;
	const nameOf = (l, t) => (t ? LEAGUES[l].rivals[t - 1].name : 'تو');

	const show = (html, cls = '') => {
		el.className = `ahl ${cls}`;
		el.toggleAttribute('data-am-wait', cls === 'is-end'); // no coffee window over the cup
		el.innerHTML = `<div class="ahl__in">${html}</div>`;
		el.hidden = false;
		el.scrollTop = 0;
		const f = el.querySelector(api.touch ? '.ahl-title' : '[data-autofocus]') || el.querySelector('.ahl-title');
		if (f) f.focus({ preventScroll: true });
		el.querySelectorAll('[data-thumb]').forEach((x) => { const [k, i] = x.dataset.thumb.split(':'); x.replaceWith(thumb(k, LIST[k][i].id, geometry(false))); });
	};
	const top = (title, sub, b = '') => `<header class="ahl-top">${b ? `<button type="button" class="mxm-back" data-ahl="${b}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg><span>برگشت</span></button>` : '<button type="button" class="mxm-small" data-ahl="menu">منوی بازی</button>'}<div><h2 class="ahl-title" tabindex="-1">${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div></header>`;

	/** The table; `was` = the order before this day: the rows slide to their new places. */
	const tableHtml = (l, rows, was = null) => `<div class="ahl-table" role="table" aria-label="جدول ${LEAGUES[l].name}">
		<div class="ahl-row ahl-row--h" role="row"><span role="columnheader">رتبه</span><span role="columnheader">نام</span><span role="columnheader">بازی</span><span role="columnheader">برد</span><span role="columnheader">تفاضل</span><span role="columnheader">امتیاز</span></div>
		${rows.map((r, i) => {
			const old = was ? was.findIndex((x) => x.t === r.t) : i;
			return `<div class="ahl-row${r.t ? '' : ' is-me'}" role="row" style="--from:${old - i}"><span role="cell">${fa(i + 1)}${was && old !== i ? `<i class="${old > i ? 'is-up' : 'is-down'}" aria-label="${old > i ? 'بالا رفت' : 'پایین آمد'}"></i>` : ''}</span><span role="cell" class="ahl-name">${face(l, r.t, 30)}<b>${esc(nameOf(l, r.t))}</b></span><span role="cell">${fa(r.p)}</span><span role="cell">${fa(r.w)}</span><span role="cell">${signed(r.gd)}</span><span role="cell"><b>${fa(r.pts)}</b></span></div>`;
		}).join('')}
	</div>`;
	const cups = () => `<ol class="ahl-cups" aria-label="لیگ‌ها">${LEAGUES.map((x, i) => {
		const won = data.max > i, can = data.max >= i;
		return `<li><button type="button" data-ahl="cup" data-i="${i}" aria-pressed="${i === at}"${can ? '' : ' disabled'} class="${won ? 'is-won' : can ? 'is-open' : 'is-locked'}" aria-label="${x.name}${won ? '، برده‌ای' : can ? '' : '، قفل'}">${cupSvg(won ? '#ffd34d' : can ? '#8fa3c4' : '#3a4866', 30)}<span>${x.name.replace('لیگ ', '')}</span></button></li>`;
	}).join('')}</ol>`;

	/* ---------- pages ---------- */
	function home(pick = null) {
		if (pick === null) {
			if (!film) data = load();
			at = data.run ? data.run.l : Math.min(data.max, LEAGUES.length - 1);
		}
		idle();
		back = null;
		const G = LEAGUES[at], run = data.run && data.run.l === at ? data.run : null, day = dayOf(run), done = run && day === 5, rival = G.rivals[Math.min(4, day)], other = data.run && !run && data.run.res.length ? LEAGUES[data.run.l].name : '';
		show(`${top(G.name, run && !done ? `بازی ${fa(day + 1)} از ۵، تا ${fa(G.to)} گل` : `پنج حریف، هر بازی تا ${fa(G.to)} گل؛ اول شوی جام مال توست.`)}
			${cups()}
			<div class="ahl-cols">
				<section class="ahl-next" style="--c:${G.c}">
					<p class="ahl-kick">${day === 4 ? 'غول آخر' : day ? 'حریف بعدی' : 'اولین حریف'}</p>
					<div class="ahl-duel">${myFace(64)}<i aria-hidden="true"></i>${face(at, day + 1, 104)}</div>
					<h3>${esc(rival.name)}</h3>
					<p>${esc(rival.line)}</p>
					<button type="button" class="ahl-go" data-ahl="go" data-autofocus>${run && day ? 'بازی بعدی' : 'شروع لیگ'}</button>
					${other ? `<p class="ahl-note">${other} نیمه‌کاره است؛ با شروع این لیگ، آن یکی از اول شروع می‌شود.</p>` : ''}
				</section>
				<section class="ahl-side">
					${tableHtml(at, standings(run ? run.res : []))}
					<button type="button" class="mxm-small ahl-case" data-ahl="case">ویترین: ${fa(count())} از ${fa(total)} باز شده</button>
				</section>
			</div>`);
	}
	const total = LOOKS.length + PUCKS.length + TABLES.length;
	const count = () => Object.values(LIST).reduce((n, l) => n + l.filter((x) => open(data, x)).length, 0);

	/** After a match: my result, the others, the table. */
	function after(rep, a, b, best = '') {
		const l = rep.league, day = data.run.res.slice(rep.day * 3), was = standings(data.run.res.slice(0, rep.day * 3)), next = LEAGUES[l].rivals[rep.day + 1];
		const res = day.slice(1).map(([x, y, p, q]) => `<li><span class="${p > q ? 'is-w' : ''}">${esc(nameOf(l, x))}${face(l, x, 28)}</span><b>${fa(p)}</b><b>${fa(q)}</b><span class="${q > p ? 'is-w' : ''}">${face(l, y, 28)}${esc(nameOf(l, y))}</span></li>`).join('');
		show(`${top(rep.won ? `${fa(a)} بر ${fa(b)} بردی!` : `${fa(b)} بر ${fa(a)} باختی`, `${rep.won ? (b ? 'سه امتیاز دیگر.' : 'سه امتیاز، بدون گل خورده!') : 'هنوز تمام نشده؛ بازی بعدی را ببر.'}${best}`)}
			<div class="ahl-cols">
				<section class="ahl-next" style="--c:${LEAGUES[l].c}">
					<p class="ahl-kick">${rep.day === 3 ? 'غول آخر' : 'حریف بعدی'}</p>
					<div class="ahl-duel">${myFace(56)}<i aria-hidden="true"></i>${face(l, rep.day + 2, 88)}</div>
					<h3>${esc(next.name)}</h3>
					<p>${esc(next.line)}</p>
					<button type="button" class="ahl-go" data-ahl="go" data-autofocus>بازی بعدی</button>
				</section>
				<section class="ahl-side">
					${tableHtml(l, rep.table, was)}
					<p class="ahl-sub">بازی‌های دیگر امروز</p>
					<ul class="ahl-res">${res}</ul>
				</section>
			</div>`, 'is-after');
	}
	const prize = ([k, i]) => `<div class="ahl-prize">${k === 'm' ? `<span class="ahl-pic">${faceSvg(LOOKS[i].svg, 112, COL[0])}</span>` : `<span class="ahl-pic is-${k}"><span data-thumb="${k}:${i}"></span></span>`}<small>${KINDS[k][1]}</small><b>${LIST[k][i].name}</b><button type="button" class="mxm-small" data-ahl="wear" data-k="${k}" data-i="${i}" aria-pressed="${data.pick[k] === i}">${data.pick[k] === i ? 'انتخاب شد' : 'همین را می‌گذارم'}</button></div>`;
	/** End of a league: the cup and what it opens, or «again». */
	function end(rep) {
		const l = rep.league, G = LEAGUES[l];
		if (rep.champion) {
			const nextL = LEAGUES[l + 1];
			show(`${calm ? '' : `<div class="ahl-paper" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${((i * 53) % 90) / 100}s;--c:${['#ffd34d', '#38bdf8', '#ff5a7a', '#36c98f', '#fff'][i % 5]};--r:${(i * 71) % 360}deg"></i>`).join('')}</div>`}
				<div class="ahl-end" style="--c:${G.c}">
					${cupSvg('#ffd34d', 120)}
					<h2 class="ahl-title" tabindex="-1">قهرمان ${G.name} شدی!</h2>
					<p>${rep.table[0].l ? `${fa(rep.table[0].w)} برد از ۵ بازی و ${fa(rep.table[0].pts)} امتیاز.` : 'هر پنج بازی را بردی؛ بدون حتی یک باخت.'}</p>
					${rep.prizes.length ? `<div class="ahl-prizes">${rep.prizes.map(prize).join('')}</div>` : '<p>یک جام دیگر به ویترینت اضافه شد.</p>'}
					<div class="ahl-acts"><button type="button" class="ahl-go" data-ahl="home" data-autofocus>${nextL && data.max === l + 1 ? `بعدی: ${nextL.name}` : 'برگشت به لیگ‌ها'}</button><button type="button" class="mxm-small" data-ahl="case">ویترین</button></div>
				</div>`, 'is-end');
			return;
		}
		const gap = rep.table[0].pts - rep.table[rep.rank - 1].pts;
		show(`${top(`${PLACE[rep.rank - 1]} شدی`, `جام به ${esc(nameOf(l, rep.table[0].t))} رسید. ${gap ? `${fa(gap)} امتیاز کم داشتی.` : 'امتیازتان برابر بود؛ فقط تفاضل گل فرق داشت.'}`)}
			<div class="ahl-cols">
				<section class="ahl-next" style="--c:${G.c}">${face(l, rep.table[0].t, 96)}<h3>${esc(nameOf(l, rep.table[0].t))}</h3><p>این بار او قهرمان شد. هر چه باز کرده‌ای سر جایش است؛ فقط همین لیگ از اول شروع می‌شود.</p><button type="button" class="ahl-go" data-ahl="go" data-autofocus>دوباره از اول</button></section>
				<section class="ahl-side">${tableHtml(l, rep.table)}<button type="button" class="mxm-small ahl-case" data-ahl="home">لیگ‌ها</button></section>
			</div>`, 'is-after');
	}
	function showcase() {
		const item = (k) => (x, i) => {
			const ok = open(data, x), on = data.pick[k] === i, pic = k === 'm' ? myFace(76, x) : `<span data-thumb="${k}:${i}"></span>`;
			return `<li><button type="button" data-ahl="wear" data-k="${k}" data-i="${i}" aria-pressed="${on}"${ok ? '' : ' aria-disabled="true"'} class="ahl-item is-${k}${ok ? '' : ' is-locked'}"><span class="ahl-pic">${pic}${ok ? '' : '<svg class="ahl-lock" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#fff" stroke-width="2.600"/><rect x="4.500" y="10.500" width="15" height="10.500" rx="2" fill="#fff"/></svg>'}</span><b>${ok ? x.name : 'قفل'}</b><small>${on ? 'انتخاب شده' : ok ? (x.cup ? 'باز شد' : '') : how(x)}</small></button></li>`;
		};
		show(`${top('ویترین', 'هر چه انتخاب کنی، در همه بازی‌ها با توست؛ فقط ظاهر را عوض می‌کند.', back === 'menu' ? '' : 'home')}
			${['m', 'p', 't'].map((k) => `<section class="ahl-shelf"><h3>${KINDS[k][0]}</h3><ul>${LIST[k].map(item(k)).join('')}</ul></section>`).join('')}`, 'is-case');
	}

	/* ---------- what happens ---------- */
	const go = () => {
		const l = data.run && data.run.l === at && dayOf(data.run) < 5 ? null : at;
		if (l !== null) data.run = { l, res: [] };
		keep();
		match();
	};
	const match = (saved = null) => {
		el.hidden = true;
		at = data.run.l;
		if (fresh) fresh = false;
		else if (!film) api.begin(); // the first one was begun by the start window
		from = Date.now();
		play(data.run.l, dayOf(data.run), saved);
		api.save && api.save();
	};
	/** The match of the engine is over: my goals, theirs. */
	function done(a, b, s = {}) {
		if (!data.run) return;
		const name = nameOf(data.run.l, dayOf(data.run) + 1), rep = report(data, a, b);
		const run = data.run;
		if (rep.last) data.run = null;
		keep();
		if (!film) {
			store.pushRecent({ type: 'match', e: api.engine, r: rep.won ? 'win' : 'loss', o: name });
			if (api.emit) api.emit('kmpr:game-over', { slug: api.engine, mode: 'league', score: 0, won: rep.won, durationMs: Date.now() - from });
			if (rep.won) { api.unlock('first_win'); if (!b) api.unlock('clean'); }
			if (rep.champion) { api.unlock('cup'); if (data.max >= LEAGUES.length) api.unlock('crown'); }
			api.save && api.save();
		}
		idle();
		if (rep.last) { at = rep.champion ? Math.min(data.max, LEAGUES.length - 1) : rep.league; if (rep.champion) api.sfx('level'); return end(rep); }
		data.run = run;
		after(rep, a, b, s.top > 600 ? ` تندترین ضربه‌ات ${fa(s.top / 10)} کیلومتر بر ساعت بود.` : '');
	}
	el.addEventListener('click', (e) => {
		const b = e.target.closest('[data-ahl]');
		if (!b) return;
		const a = b.dataset.ahl;
		if (b.getAttribute('aria-disabled') === 'true') return void api.toast(`${LIST[b.dataset.k][b.dataset.i].name}: ${how(LIST[b.dataset.k][b.dataset.i])}.`);
		api.sfx('click');
		if (a === 'menu') return void root.querySelector('[data-mx="menu"]').click();
		if (a === 'go') return go();
		if (a === 'home') return home();
		if (a === 'cup') { at = Number(b.dataset.i); home(at); return void el.querySelector(`[data-i="${at}"]`).focus({ preventScroll: true }); }
		if (a === 'case') return showcase();
		if (a === 'wear') {
			const k = b.dataset.k, i = Number(b.dataset.i), y = el.scrollTop;
			data.pick[k] = i;
			keep();
			picked();
			if (el.classList.contains('is-case')) { showcase(); el.scrollTop = y; el.querySelector(`[data-k="${k}"][data-i="${i}"]`).focus({ preventScroll: true }); return; }
			el.querySelectorAll(`[data-k="${k}"]`).forEach((x) => { const on = x === b; x.setAttribute('aria-pressed', String(on)); x.textContent = on ? 'انتخاب شد' : 'همین را می‌گذارم'; });
		}
	});

	return {
		get data() { return data; },
		get open() { return !el.hidden; },
		home() { film = false; fresh = true; home(); },
		close() { el.hidden = true; if (film) { film = false; data = load(); } },
		done,
		/** A reload in the middle of a match: league and rival must still be the saved ones. */
		resume([l, i], at_) {
			if (!data.run || data.run.l !== l || dayOf(data.run) !== i) return;
			match(at_(LEAGUES[l].to));
		},
		/**
		 * For films, nothing is saved: { page: 'home' | 'after' | 'cup' | 'lost' | 'showcase', league: 1…6, results: [[3, 1], …] (my matches so far),
		 * max: leagues won before, seed, look: 0…8 }.
		 */
		film({ page = 'home', league = 1, results = [[3, 1], [3, 2]], max = league - 1, seed = 1, look = 0 } = {}) {
			let q = seed;
			const rnd = () => ((q = (Math.imul(q, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
			film = true;
			at = league - 1;
			data = { max, clean: 0, n: 0, cups: max, run: { l: at, res: [] }, pick: { m: look, p: 0, t: 0 } };
			if (page === 'cup') results = [[3, 0], [3, 1], [3, 2], [3, 1], [3, 1]].map(([, y]) => [LEAGUES[at].to, y]);
			if (page === 'lost') results = [0, 1, 2, 3, 4].map((x) => (x % 2 ? [LEAGUES[at].to, 1] : [1, LEAGUES[at].to]));
			let rep = null, last = null;
			for (const [a, b] of results.slice(0, 5)) { last = [a, b]; rep = report(data, a, b, rnd); }
			if (page === 'showcase') return showcase();
			if (page === 'home' || !rep) return home(at);
			idle();
			return rep.last ? end(rep) : after(rep, ...last);
		},
		destroy() { el.remove(); },
	};
}
