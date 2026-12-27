/**
 * «پروفایل من» (/games/me/, template-parts/games/me.php · inc/games-me.php): every tab has its own address
 * (/games/me/ranks/ …), changed here without a reload; one answer of POST games/me fills them all.
 * The leaderboards are another page (ranks.js). The header, the daily challenge and the sound button of ⋮ belong to hub.js,
 * which runs here too.
 */
import { store } from './lib/store.js';
import { online } from './lib/api.js';
import { CATALOG } from './catalog.js';
import { avatarSvg } from './lib/avatar.js';
import { fa, esc, shuffle, reducedMotion } from './lib/util.js';
import { playDays } from './lib/streak.js';
import { medals, has, LIST } from './lib/secrets.js';
import { reactionsOn, setReactions } from './lib/reactions.js';
import { profileEditor } from './lib/profile-editor.js';
import { boardUrl, passText } from './lib/ranks.js';
import { unfinished } from './lib/snap.js';
import { favs, isFav, favButton, HEART } from './lib/fav.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ic = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><use href="#kc-i-${n}"/></svg>`;
const bibo = (k, s = 72) => `<svg class="me-bibo" width="${s}" height="${s}" viewBox="0 0 10 10" aria-hidden="true"><use href="#kc-gapo-${k}"/></svg>`;
const face = (p, s) => avatarSvg(p.player || '', p.avatar || {}, s);
const home = () => new URL($('[data-me-tab=""]').href).pathname;
const CACHE = 'kmpr_me'; // last answer, for this tab only: coming back paints at once

let games = [];
let data = null;
let state = 'load'; // load | ok | error
let fresh = []; // never played, the same three until the page is left
const game = (e) => games.find((g) => g.engine === e);
const pic = (g) => `<img src="${esc(g.shot || g.cover)}" width="800" height="500" alt="" loading="lazy" decoding="async">`;
const card = (g, extra = '') => `<a class="me-pick" href="${esc(g.url)}">${pic(g)}<b>${esc(g.title)}</b>${extra}</a>`;

/* ---------- player bar ---------- */
function bar() {
	const p = store.player;
	const me = (data && data.profile) || {};
	const av = p.avatar || me.avatar || {};
	$('[data-profile="avatar"]').innerHTML = avatarSvg(p.hash || p.id, av, 88);
	$('[data-profile="name"]').textContent = p.nickname || me.nickname || 'بازیکن مهمان';
	const lv = me.level || 1, from = me.level_floor || 0, to = me.level_next || 0, xp = me.xp || 0;
	$('[data-me-level]').textContent = `سطح ${fa(lv)}`;
	$('[data-me-next]').textContent = state === 'load' && !data ? '' : xp && to > xp ? `${fa(to - xp)} XP تا سطح ${fa(lv + 1)}` : 'با هر بازی XP می‌گیری و بالا می‌روی';
	const pct = to > from ? Math.max(0, Math.min(100, Math.round(((xp - from) / (to - from)) * 100))) : 0;
	const x = $('[data-me-xp]');
	x.setAttribute('aria-valuenow', pct);
	x.firstElementChild.style.width = `${pct}%`;
}

/* ---------- words ---------- */
const place = (r) => (r.of > 1 ? `بین ${fa(r.of)} نفر` : 'تنها کسی که رکورد دارد');
const ranked = () => ((data && data.rows) || []).filter((r) => r.rank && game(r.engine));
const played = () => Object.entries(store.player.games || {}).filter(([e, g]) => game(e) && g && (g.plays || g.best || g.ow));
const failed = () => `<div class="me-card me-empty">${bibo('m')}<div><h3>جدول‌ها نیامدند</h3><p>به سرور وصل نشدم. اینترنتت را نگاه کن و دوباره بزن؛ رکوردهای خودت همین‌جا هستند.</p><button type="button" class="kc-btn kc-btn--g kc-btn--sm" data-me-retry>دوباره</button></div></div>`;
const wait = '<p class="me-wait" role="status"><i></i><i></i><i></i><span class="sr-only">در حال بارگذاری</span></p>';
const picks = () => {
	if (!fresh.length) fresh = shuffle(games.filter((g) => !played().some(([e]) => e === g.engine))).slice(0, 3);
	return fresh;
};

/** Writes a card only when it changes: focus and pressed hearts stay. */
const put = (el, html) => {
	if (el._html !== html) el.innerHTML = el._html = html;
};

/* ---------- summary: go on, my games ---------- */
let top = []; // games of the first card: «آخرین بازی‌ها» does not repeat them
function goOn() {
	const el = $('[data-me-go]');
	const when = {};
	played().forEach(([e, g]) => (when[e] = g.at || 0));
	(store.player.recent || []).forEach((r) => r && game(r.e) && (when[r.e] = Math.max(when[r.e] || 0, r.t || 0)));
	const open = unfinished().filter((r) => game(r.engine)).slice(0, 3);
	const late = Object.keys(when).filter((e) => when[e]).sort((a, b) => when[b] - when[a])[0];
	top = open.length ? open.map((r) => r.engine) : late ? [late] : [];
	el.hidden = !top.length;
	if (!top.length) return void put(el, '');
	const g = game(top[0]), mine = (store.player.games || {})[top[0]] || {}, run = open[0];
	const line = run
		? run.online ? 'آنلاین بازی می‌کردی. اگر اتاق هنوز باز باشد، برمی‌گردی سر همان بازی.' : 'نیمه‌کاره مانده، از همان‌جا ادامه بده.'
		: mine.best > 0 ? `رکوردت ${fa(mine.best)} است، یک دست دیگر بزن.` : mine.ow ? `${fa(mine.ow)} بار آنلاین برده‌ای، یک دست دیگر بزن.` : 'آخرین بار این را بازی کردی، یک دست دیگر بزن.';
	put(el, `<div class="me-cap"><h3>${run ? 'ادامهٔ بازی' : 'یک دست دیگر'}</h3>${favButton(g.engine, g.title)}</div>
		<div class="me-now"><a href="${esc(g.url)}">${pic(g)}<span><b>${esc(g.title)}</b><small>${line}</small><span class="kc-btn kc-btn--p">${ic('play', 20)}${run ? 'ادامه بده' : 'بازی کن'}</span></span></a>
		${open.length > 1 ? `<div class="me-last"><h4>این‌ها هم نیمه‌کاره‌اند</h4><ul>${open.slice(1).map((r) => {
			const x = game(r.engine);
			return `<li><a href="${esc(x.url)}">${pic(x)}<b>${esc(x.title)}</b><span>ادامه بده</span></a></li>`;
		}).join('')}</ul></div>` : ''}</div>`);
}

let kept = []; // a game that is taken out keeps its place, dimmed, until the page is left: one more tap brings it back
let offer = [];
function mine() {
	const now = favs().filter(game);
	if (!kept.length && !now.length) offer = played().filter(([e]) => e !== top[0]).sort((a, b) => (b[1].plays || 0) - (a[1].plays || 0)).slice(0, 3).map(([e]) => e);
	kept = [...now.filter((e) => !kept.includes(e)), ...kept];
	const rest = offer.filter((e) => !kept.includes(e));
	const el = $('[data-me-mine]'), key = `${kept}|${rest}`;
	if (el.dataset.key === key) return;
	el.dataset.key = key;
	el.innerHTML = `<div class="me-cap"><h3>بازی‌های من</h3><p data-fav-said role="status"></p></div>
		${kept.length ? `<ul class="me-favs">${kept.map((e) => `<li>${card(game(e))}${favButton(e, game(e).title)}</li>`).join('')}</ul>` : `<p class="me-favs__no">هر بازی را که دوست داری این‌جا نگه دار. کافی است در صفحهٔ بازی ${HEART} را بزنی.</p>`}
		${rest.length ? `<ul class="me-offer">${rest.map((e) => `<li>${pic(game(e))}<b>${esc(game(e).title)}</b><button type="button" class="kc-btn kc-btn--g kc-btn--sm" data-fav="${esc(e)}" data-fav-of="${esc(game(e).title)}" aria-pressed="false" aria-label="${esc(game(e).title)}، به بازی‌های من">${HEART}<span>اضافه کن</span></button></li>`).join('')}</ul>` : ''}`;
}
let hit = null; // the heart under the finger
function favChanged() {
	const y = hit && hit.getBoundingClientRect().top, own = hit && !!hit.closest('[data-me-mine]');
	mine();
	const said = $('[data-fav-said]');
	said.textContent = own && !isFav(hit.dataset.fav) ? 'برداشته شد. باز بزنی، برمی‌گردد.' : '';
	if (!hit) return;
	if (hit.isConnected) window.scrollBy({ top: hit.getBoundingClientRect().top - y, behavior: 'instant' }); // a card grew above: the row stays under the finger
	else $(`.me-favs [data-fav="${CSS.escape(hit.dataset.fav)}"]`)?.focus({ preventScroll: true });
	hit = null;
}

/* ---------- summary ---------- */
function best() {
	const el = $('[data-me-best]');
	const rows = ranked().slice(0, 3);
	if (rows.length) {
		el.className = 'me-card me-home__best';
		const [a, ...rest] = rows;
		const ga = game(a.engine);
		el.innerHTML = `<h3>بهترین جای تو</h3>
			<a class="me-peak${a.rank === 1 ? ' is-first' : ''}${a.engine === top[0] ? ' is-seen' : ''}" href="${esc(boardUrl(ga))}">
				${pic(ga)}
				<span><strong>${a.rank === 1 ? ic('crown', 30) : ''}${a.rank === 1 ? 'نفر اول' : `رتبهٔ ${fa(a.rank)}`}</strong><b>${esc(ga.title)}</b><small>${place(a)}</small></span>
			</a>
			${rest.length ? `<ul class="me-next">${rest.map((r) => `<li><a href="${esc(boardUrl(game(r.engine)))}"><b>${esc(game(r.engine).title)}</b><span>${r.rank === 1 ? 'نفر اول' : `رتبهٔ ${fa(r.rank)}`}</span></a></li>`).join('')}</ul>` : ''}`;
		return;
	}
	if (state === 'load') return;
	el.className = 'me-card me-home__best is-start';
	const any = played().length;
	el.innerHTML = `<div class="me-hi">${bibo(any ? 'c' : 'i', 84)}<div><h3>${any ? 'هنوز روی جدولی نیستی' : 'هنوز بازی نکرده‌ای'}</h3><p>${any ? 'اولین امتیازی که ثبت کنی، جایت بین بقیه همین‌جا می‌آید.' : 'یکی را بزن؛ رتبه و رکوردت همین‌جا می‌نشیند.'}</p></div></div><div class="me-picks">${picks().map((g) => card(g)).join('')}</div>`;
}

function week() {
	const { day, has, today, n } = playDays();
	const names = ['یک', 'دو', 'سه', 'چهار', 'پنج', 'جمعه', 'شنبه'];
	const days = [6, 5, 4, 3, 2, 1, 0].map((i) => {
		const x = new Date();
		x.setDate(x.getDate() - i);
		return `<li class="${has.has(day(x)) ? 'is-on' : ''}${i ? '' : ' is-now'}"><i></i><span>${i ? names[x.getDay()] : 'امروز'}</span></li>`;
	});
	const me = (data && data.profile) || {};
	const w = me.wins || 0, l = me.losses || 0, d = me.draws || 0;
	$('[data-me-week]').innerHTML = `<h3>${n > 1 ? `${fa(n)} روز پشت‌سرهم` : 'این هفته'}</h3>
		<ul class="me-days" aria-hidden="true">${days.join('')}</ul>
		<p>${has.has(today) ? 'امروز بازی کردی؛ فردا هم سر بزن.' : n ? 'امروز یک دست بزن تا قطع نشود.' : 'هر روز که بازی کنی، یک خانه روشن می‌شود.'}</p>
		${w + l + d ? `<p class="me-duel">در بازی آنلاین <b class="is-win">${fa(w)} برد</b> و <b>${fa(l)} باخت</b>${d ? ` و ${fa(d)} مساوی` : ''} داری.</p>` : ''}`;
}

const ago = (t) => {
	const m = Math.round((Date.now() - t) / 60000);
	if (m < 2) return 'همین حالا';
	if (m < 60) return `${fa(m)} دقیقه پیش`;
	if (m < 1440) return `${fa(m / 60)} ساعت پیش`;
	const d = Math.round(m / 1440);
	return d === 1 ? 'دیروز' : `${fa(d)} روز پیش`;
};
function last() {
	const el = $('[data-me-last]');
	const list = (store.player.recent || []).filter((r, i, all) => r && game(r.e) && !top.includes(r.e) && all.findIndex((x) => x && x.e === r.e) === i).slice(0, 4); // one row per game
	el.hidden = !list.length;
	const said = (r) => (r.type === 'match' ? `<span class="${r.r === 'win' ? 'is-win' : ''}">${r.r === 'win' ? 'بردی' : r.r === 'draw' ? 'مساوی' : 'باختی'}</span>` : `<span>${fa(r.s)} امتیاز</span>`);
	put(el, `<h3>آخرین بازی‌ها</h3><ul>${list.map((r) => {
		const g = game(r.e);
		return `<li><a href="${esc(g.url)}">${pic(g)}<span><b>${esc(g.title)}</b><small>${r.o ? `با ${esc(r.o)}، ` : ''}${ago(r.t)}</small></span>${said(r)}</a>${favButton(g.engine, g.title)}</li>`;
	}).join('')}</ul>`);
}

/* ---------- ranks ---------- */
function overall() {
	const x = data && data.xp;
	if (!x || !x.rank) return '';
	const a = x.above;
	return `<div class="me-card me-all">
		<div class="me-all__n${x.rank === 1 ? ' is-first' : ''}"><small>در کل گیم‌سنتر</small><strong>${x.rank === 1 ? `${ic('crown', 26)}نفر اول` : `رتبهٔ ${fa(x.rank)}`}</strong><small>${x.of > 1 ? `بین ${fa(x.of)} بازیکن` : ''}</small></div>
		<div class="me-all__up">${a ? `${face(a, 44)}<p><b>${esc(a.nick)}</b> درست بالای توست.<br>با <b>${fa(a.gap)} XP</b> بیشتر از او رد می‌شوی.</p>` : '<p>هیچ‌کس بیشتر از تو XP ندارد. حالا بقیه دنبال تو هستند.</p>'}</div>
	</div>`;
}

function ranks() {
	const el = $('[data-me-ranks]');
	const rows = ranked();
	const on = new Set(rows.map((r) => r.engine));
	const rest = played().filter(([e]) => !on.has(e)).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
	const never = picks();
	let html = '';
	if (state === 'error' && !data) html += failed();
	else if (state === 'load' && !data) html += wait;
	else html += overall();
	if (rows.length) {
		html += `<ul class="me-list">${rows.map((r) => {
			const g = game(r.engine);
			return `<li class="me-g${r.rank === 1 ? ' is-first' : ''}"><a href="${esc(boardUrl(g))}">${pic(g)}<span class="me-g__t"><b>${esc(g.title)}</b><small>رکورد تو ${fa(r.best)}</small></span>
				<span class="me-g__r"><strong>${r.rank === 1 ? `${ic('crown', 18)}اول` : `رتبهٔ ${fa(r.rank)}`}</strong><small>${r.of > 1 ? `بین ${fa(r.of)} نفر` : 'تنها رکورد'}</small></span>
				<span class="me-g__up">${r.above ? face(r.above, 28) : ''}<span>${passText(r)}</span></span>${ic('chev', 20)}</a></li>`;
		}).join('')}</ul>`;
	} else if (state === 'ok' && !rest.length) {
		html += `<div class="me-card me-empty">${bibo('i')}<div><h3>هنوز رتبه‌ای نداری</h3><p>در هر بازی که امتیاز بگیری، اینجا می‌بینی چندم شده‌ای و چه کسی بالاتر از توست.</p></div></div>`;
	}
	if (rest.length) {
		html += `<h3 class="me-sub">بازی‌هایی که رتبه ندارند</h3><ul class="me-card me-more">${rest.map(([e, g]) => {
			const n = game(e);
			return `<li><a href="${esc(n.url)}">${pic(n)}<b>${esc(n.title)}</b><span>${g.ow ? `${fa(g.ow)} برد آنلاین` : g.best > 0 ? `رکورد ${fa(g.best)}` : `${fa(g.plays)} بار بازی`}</span></a></li>`;
		}).join('')}</ul>`;
	}
	if (never.length && (state !== 'load' || data)) html += `<h3 class="me-sub">این‌ها را هنوز امتحان نکرده‌ای</h3><div class="me-picks">${never.map((g) => card(g)).join('')}</div>`;
	el.innerHTML = html;
}

/* ---------- badges ---------- */
const frame = (pic1, on) => `<svg viewBox="0 0 48 58" width="44" height="53" aria-hidden="true" class="ab-medal"><path d="M12 2h9l5 16h-9zM36 2h-9l-5 16h9z" fill="${on ? '#8f7bff' : '#3b4663'}" stroke="#16120f" stroke-width="2" stroke-linejoin="round"/><circle cx="24" cy="36" r="19" fill="${on ? '#f5a524' : '#2a3550'}" stroke="#16120f" stroke-width="2.5"/><circle cx="24" cy="36" r="14.5" fill="${on ? '#2b1a55' : '#0b1120'}" stroke="#16120f" stroke-width="1.5"/>${pic1}</svg>`;
const inner = (svg) => (/<svg[^>]*>([\s\S]*)<\/svg>/.exec(svg || '') || [])[1] || '';
const TIERS = [['#d97706', '#fcd34d'], ['#94a3b8', '#f1f5f9'], ['#eab308', '#fef08a']]; // bronze, silver, gold by order
const medal = (g, i, on) => {
	const [ring, light] = TIERS[Math.min(2, Math.floor(i / 2))];
	return `<svg viewBox="0 0 48 58" width="44" height="53" aria-hidden="true" class="ab-medal"><path d="M12 2h9l5 16h-9zM36 2h-9l-5 16h9z" fill="${esc(g.accent || '#f59e0b')}" stroke="#16120f" stroke-width="2" stroke-linejoin="round"/><circle cx="24" cy="36" r="19" fill="${ring}" stroke="#16120f" stroke-width="2.5"/><circle cx="24" cy="36" r="14.5" fill="${light}" stroke="#16120f" stroke-width="1.5"/><g transform="translate(13.5 25.5) scale(.33)">${inner(g.icon)}</g><path d="M16 26a11 11 0 0 1 8-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>${on ? '' : '<g><circle cx="38" cy="48" r="7" fill="#1e293b" stroke="#16120f" stroke-width="1.5"/><path d="M35.5 47v-1.5a2.5 2.5 0 0 1 5 0V47" stroke="#94a3b8" stroke-width="1.5" fill="none"/><rect x="34.5" y="47" width="7" height="4.5" rx="1" fill="#94a3b8"/></g>'}</svg>`;
};
// a lock, not a keyhole: that one would give a way in away
const SECRET = `<small class="ab-tag">${ic('key', 16)}بازی مخفی</small>`;
const unfolded = new Set(); // games whose medals are open
let drawOpen = () => {};
function badges() {
	const el = $('[data-badges]');
	const was = $('.me-fold', el);
	const open = was && was.open;
	const mine = store.player.games || {};
	let got = 0;
	// a game that is switched off (or not published) takes its medals with it
	const list = Object.entries(CATALOG).filter(([e, c]) => game(e) && c.achievements.length).map(([e, c]) => {
		const ach = (mine[e] && mine[e].ach) || [];
		const n = c.achievements.filter((a) => ach.includes(a.id)).length;
		got += n;
		return { e, c, ach, n };
	});
	const title = ({ e, c, n }) => `${esc(game(e).title)} <span>${n ? `${fa(n)} از ${fa(c.achievements.length)}` : `${fa(c.achievements.length)} نشان`}</span>`;
	const drawn = ({ e, c, ach }) => c.achievements.map((a, i) => {
		const on = ach.includes(a.id);
		return `<li class="arcade-badge${on ? ' is-on' : ''}">${medal(game(e), i, on)}<span class="ab-name">${esc(a.title)}</span><span class="ab-desc">${esc(a.desc)}</span><span class="sr-only">${on ? '(باز شده)' : '(قفل)'}</span></li>`;
	}).join('');
	const row = (x) => `<li class="ab-game"><p class="ab-game__t">${title(x)}</p><ul class="ab-row">${drawn(x)}</ul></li>`;
	// one line that opens: sixty games with six medals each would be a page without an end
	const line = (x) => `<li class="ab-game ab-game--shut"><details data-of="${x.e}"${unfolded.has(x.e) ? ' open' : ''}><summary class="ab-game__t"><span class="ab-game__n">${title(x)}</span>${ic('down', 20)}</summary><ul class="ab-row"></ul></details></li>`;
	const draw = (d) => {
		const x = list.find((y) => y.e === d.dataset.of), ul = $('ul', d);
		if (d.open && !ul.firstChild) ul.innerHTML = drawn(x);
	};
	const have = list.filter((x) => x.n).sort((a, b) => b.n - a.n);
	const rest = list.filter((x) => !x.n);
	const found = LIST.some((g) => has(g.id)); // on this device, known before the first paint; until then his card waits at the very end
	$('[data-badges-count]').textContent = got ? `${fa(got)} نشان گرفته‌ای` : '';
	el.innerHTML = `${got ? '' : `<div class="me-card me-empty">${bibo('i')}<div><h3>اولین نشانت منتظر است</h3><p>هر بازی چند نشان دارد. وسط بازی کارش را که بکنی، خودش باز می‌شود.</p></div></div>`}
		<ul class="me-ab">${found ? medals(frame) : ''}${have.slice(0, 3).map(row).join('')}${have.slice(3).map(line).join('')}</ul>
		${rest.length ? `<details class="me-fold"><summary>نشان‌های بازی‌های دیگر${ic('down', 20)}</summary><ul class="me-ab" data-rest></ul></details>` : ''}
		${found ? '' : `<ul class="me-ab me-ab--end">${medals(frame)}</ul>`}`;
	$('.ab-game--secret .ab-game__t', el).insertAdjacentHTML('beforeend', SECRET);
	$$('[data-of]', el).forEach(draw);
	if (!el.dataset.ready) {
		el.dataset.ready = 1;
		el.addEventListener('toggle', (e) => { // does not bubble: caught on the way down
			const d = e.target.closest('[data-of]');
			if (!d) return;
			unfolded[d.open ? 'add' : 'delete'](d.dataset.of);
			drawOpen(d);
		}, true);
	}
	drawOpen = draw;
	const fold = $('.me-fold', el);
	if (!fold) return;
	const fill = () => {
		const ul = $('[data-rest]', fold);
		if (fold.open && !ul.firstChild) {
			ul.innerHTML = rest.map(line).join(''); // only when asked for
			$$('[data-of]', ul).forEach(draw);
		}
	};
	fold.addEventListener('toggle', fill);
	if (open) {
		fold.open = true;
		fill();
	}
}

/* ---------- settings: every switch saves itself ---------- */
function settings() {
	const said = $('[data-me-saved]');
	let timer = 0;
	const ok = (t) => {
		said.textContent = t;
		clearTimeout(timer);
		timer = setTimeout(() => (said.textContent = ''), 2600);
	};
	const now = { sound: () => !!store.player.sound, reactions: reactionsOn };
	const put = {
		sound(on) {
			store.set('sound', on);
			window.dispatchEvent(new CustomEvent('kmpr:sound', { detail: on }));
			window.dispatchEvent(new CustomEvent('kmpr:sound-changed'));
		},
		reactions: setReactions,
	};
	const paint = () => $$('[data-me-switch]').forEach((b) => b.setAttribute('aria-checked', String(now[b.dataset.meSwitch]())));
	$$('[data-me-switch]').forEach((b) => b.addEventListener('click', () => {
		const k = b.dataset.meSwitch;
		put[k](!now[k]());
		paint();
		ok('ذخیره شد');
	}));
	window.addEventListener('kmpr:sound', paint);
	window.addEventListener('kmpr:sound-changed', paint);
	paint();
	const out = $('[data-me-logout]');
	if (out) out.addEventListener('click', async () => {
		if (!window.kmprAccounts || !window.kmprAccounts.logout) return void (location.href = $('a.me-opt').href);
		if (!window.kmprAccounts.sure()) return;
		out.disabled = true;
		ok('یک لحظه…');
		await window.kmprAccounts.logout(location.pathname);
	});
	return { paint, ok };
}

/* ---------- tabs and the address ---------- */
const at = () => {
	const k = location.pathname.slice(home().length).replace(/\/$/, '');
	return $(`[data-me-panel="${CSS.escape(k)}"]`) ? k : '';
};
let shown = null;
/** Narrow phones, large letters: the row of tabs moves sideways; the open one stands in its middle. */
function middle(t) {
	const list = t.parentElement, a = t.getBoundingClientRect(), b = list.getBoundingClientRect();
	list.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: shown === null || reducedMotion() ? 'instant' : 'smooth' });
}
function show(focus) {
	const tab = at();
	const moved = shown !== null && shown !== tab;
	shown = tab;
	$$('[data-me-tab]').forEach((t) => {
		const on = t.dataset.meTab === tab;
		t.setAttribute('aria-selected', String(on));
		t.tabIndex = on ? 0 : -1;
		if (on) {
			document.title = t.dataset.title;
			middle(t);
		}
		if (on && focus) t.focus({ preventScroll: true });
	});
	$$('[data-me-panel]').forEach((p) => (p.hidden = p.dataset.mePanel !== tab));
	if (!moved) return;
	// Down the page: the new tab starts right under the menu, not in its middle.
	const y = $('.me__grid').getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle($('[data-me-tabs]')).top) || 64);
	if (window.scrollY > y) window.scrollTo({ top: y, behavior: 'instant' });
	const p = $(`[data-me-panel="${CSS.escape(tab)}"]`);
	if (!reducedMotion() && p.animate) p.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
}

function go(url, focus) {
	const u = new URL(url, location.href);
	if (u.pathname === location.pathname) return;
	const n = ((history.state && history.state.me) || 0) + 1; // how many tabs deep: «back» of the app bar leaves in one step (pwa.js)
	history.pushState({ me: n }, '', u.pathname);
	show(focus);
}

function menu() {
	const list = $('[data-me-tabs]');
	const wide = window.matchMedia('(min-width: 1024px)');
	const turn = () => list.setAttribute('aria-orientation', wide.matches ? 'vertical' : 'horizontal');
	wide.addEventListener('change', turn);
	turn();
	const edges = () => { // a soft edge where more tabs wait
		const x = Math.abs(list.scrollLeft), max = list.scrollWidth - list.clientWidth;
		list.classList.toggle('has-before', x > 4);
		list.classList.toggle('has-after', x < max - 4);
	};
	list.addEventListener('scroll', edges, { passive: true });
	new ResizeObserver(edges).observe(list);
	document.addEventListener('click', (e) => {
		if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return;
		const a = e.target.closest('a[href]');
		if (!a || a.target || a.origin !== location.origin || !a.pathname.startsWith(home()) || !$(`[data-me-panel="${CSS.escape(a.pathname.slice(home().length).replace(/\/$/, ''))}"]`)) return; // also the links of header, dock and footer
		e.preventDefault();
		go(a.href);
		if (!a.closest('.me')) window.scrollTo({ top: 0, behavior: reducedMotion() ? 'instant' : 'smooth' });
	}, true); // before the page loader of pwa.js sees the click
	list.addEventListener('keydown', (e) => {
		const all = $$('[data-me-tab]', list), i = all.indexOf(document.activeElement);
		const step = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[e.key];
		const to = step ? (i + step + all.length) % all.length : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : -1;
		if (i < 0 || to < 0) return;
		e.preventDefault();
		go(all[to].href, true);
	});
	window.addEventListener('popstate', () => show());
}

/* ---------- data ---------- */
function paintAll() {
	bar();
	goOn();
	mine();
	best();
	week();
	last();
	ranks();
	badges();
}

async function load() {
	if (!data) state = 'load';
	const res = await online.me(store.player.id).catch(() => null);
	if (res && res.ok) {
		data = res;
		state = 'ok';
		if (res.player) store.set('hash', res.player);
		(res.rows || []).forEach((r) => store.merge(r.engine, r));
		const p = res.profile;
		if (p && p.nickname && !store.player.nickname) store.set('nickname', p.nickname);
		if (p && p.avatar && !store.player.avatar) store.set('avatar', p.avatar);
		try {
			sessionStorage.setItem(CACHE, JSON.stringify(res));
		} catch (e) {
			/* private mode */
		}
		window.dispatchEvent(new CustomEvent('kmpr:profile-changed')); // the header takes the name and picture from the store
	} else state = 'error';
	paintAll();
}

export function initProfile() {
	const root = $('[data-me]');
	try {
		games = JSON.parse($('[data-arcade-games]', root).textContent);
	} catch (e) {
		games = [];
	}
	try {
		const c = JSON.parse(sessionStorage.getItem(CACHE) || 'null');
		if (c && c.player && c.player === store.player.hash) data = c;
	} catch (e) {
		/* private mode */
	}
	root.addEventListener('click', (e) => (hit = e.target.closest('[data-fav]')), true);
	window.addEventListener('kmpr:fav', favChanged);
	const { ok, paint } = settings();
	menu();
	show();
	paintAll();
	load();
	profileEditor((p) => {
		if (data && p.player) data.profile = p;
		paintAll();
		ok('ذخیره شد');
	});
	root.addEventListener('click', (e) => {
		if (e.target.closest('[data-me-retry]')) {
			state = 'load';
			paintAll();
			load();
		}
	});
	window.addEventListener('kmpr:secret-found', badges);
	window.addEventListener('kmpr:profile-changed', bar); // also the first-visit name dialog (pwa.js)
	window.addEventListener('kmpr:acct-synced', load);
	window.addEventListener('pageshow', (e) => {
		if (!e.persisted) return;
		paint();
		load();
	});
}
