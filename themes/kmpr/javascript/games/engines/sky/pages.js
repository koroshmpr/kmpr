/** «گشنه‌سواران» — everything that is written over the picture: menu, map of the levels, «آسمان من», the talk before a level, the card after it. */
import { LEVELS, PACKS, PER, SKY, THINGS, TWISTS, opensAt } from './rules.js';
import { LINES } from './story.js';
import { sprite } from './art.js';
import { bust, gear, HUNTERS } from './hunters.js';
import { ARMS, ARM_IDS } from './arms.js';
import { fa, h } from '../../lib/util.js';

const svg = (body, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const ICON = {
	play: svg('<path d="M8 5l11 7-11 7z" fill="currentColor"/>'), map: svg('<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>'), free: svg('<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="6"/>'),
	duo: svg('<circle cx="8" cy="8" r="3.500"/><circle cx="17" cy="9" r="2.800"/><path d="M2 20c0-4 3-6.500 6-6.500s6 2.500 6 6.500M15 14.500c3.500-.5 7 1.500 7 5.500"/>'), sky: svg('<path d="M3 11c3-4 6-4 9 0 3-4 6-4 9 0M8 18c1.500-2 2.500-2 4 0 1.500-2 2.500-2 4 0"/>'),
	back: svg('<path d="M9 5l7 7-7 7"/>'), lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 18), menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'), check: svg('<path d="m5 12.500 4.500 4.500L19 7.500"/>', 16),
	star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.600 7.200.8-5.400 4.800 1.500 7.100L12 17.700l-6.300 3.600 1.500-7.100L1.800 9.400 9 8.600z"/></svg>',
	swap: svg('<path d="M4 9h13l-4-4M20 15H7l4 4"/>', 16), aim: svg('<path d="M6 3l6 7 6-7M12 10v11M6 3l6 3 6-3"/>'),
	fork: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V11M7 2v6c0 2.500 2 4 5 4s5-1.500 5-4V2M12 2v9"/></svg>',
};
const stars = (n) => `<span class="sk-st" role="img" aria-label="${fa(n)} ستاره از ۳">${[0, 1, 2].map((i) => `<i${i < n ? ' class="is-on"' : ''}>${ICON.star}</i>`).join('')}</span>`;

/** The picture of a thing on a canvas of the page. */
const paint = (cv, kind, dim) => { const d = Math.min(2, window.devicePixelRatio || 1), s = cv.clientWidth || 64, x = cv.getContext('2d'), T = THINGS[kind], id = T.art || kind; cv.width = cv.height = s * d; const p = sprite(id, 0.12, (s * d) / (T.move === 'boss' || T.r > 35 ? 126 : 104)); x.drawImage(p.c, (cv.width - p.c.width) / 2, (cv.height - p.c.height) / 2); if (dim) { x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgb(190 160 205 / 0.42)'; x.fillRect(0, 0, cv.width, cv.height); } };
const face = (cv, who, mood = 0) => { const d = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, hh = cv.clientHeight, x = cv.getContext('2d'); if (!w) return; cv.width = w * d; cv.height = hh * d; x.scale(d, d); bust(x, who, w * (who ? 0.45 : 0.55), hh * 0.8, hh / (who ? 212 : 204), mood, who ? -1 : 1); };
const tool = (cv) => { const d = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, hh = cv.clientHeight, x = cv.getContext('2d'); if (!w) return; cv.width = w * d; cv.height = hh * d; x.scale(d, d); gear(x, cv.dataset.gear, w, hh); if (cv.dataset.dim) { x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgb(190 160 205 / 0.42)'; x.fillRect(0, 0, w, hh); } };
const faces = (root) => root.querySelectorAll('canvas[data-face]').forEach((c) => face(c, +c.dataset.face, +c.dataset.mood || 0));

export function createPages(el, api, save, act) {
	const page = h('<div class="sk-page" hidden></div>'), talk = h('<div class="sk-talk" hidden></div>'), cut = h('<div class="sk-cut" hidden aria-hidden="true"></div>'), hud = h('<div class="sk-hud" hidden></div>');
	el.append(hud, cut, talk, page);
	let name = '';
	const show = (id, html, cls = '') => { name = id; page.className = `sk-page is-${id} ${cls}`; page.innerHTML = html; page.hidden = false; page.scrollTop = 0; faces(page); page.querySelectorAll('canvas[data-kind]').forEach((c) => paint(c, c.dataset.kind, c.dataset.dim)); page.querySelectorAll('canvas[data-gear]').forEach(tool); const f = page.querySelector('[data-main]'); if (f && !api.touch) f.focus({ preventScroll: true }); };
	const hide = () => { name = ''; page.hidden = true; page.innerHTML = ''; };
	const click = (e) => { const b = e.target.closest('[data-sk]'); if (!b || b.disabled || (b.dataset.sk === 'swap' && e.detail)) return; api.sfx('click'); const [a, n] = b.dataset.sk.split(':'); act(a, n, b); };
	page.addEventListener('click', click); hud.addEventListener('click', click);
	// the magazine answers the finger at once, not when it is lifted (a click of the mouse or a finger comes later: detail > 0)
	hud.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-sk]'); if (!b) return; e.stopPropagation(); if (b.dataset.sk === 'swap') act('swap'); });
	const head = (title, sub) => `<header class="sk-head"><button type="button" class="sk-back" data-sk="menu">${ICON.back}<span>منو</span></button><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div></header>`;
	const nameOf = (n) => `${PACKS[Math.floor(n / PER)].name}، ${fa((n % PER) + 1)}`;

	return {
		page, talk, hud, hide, get name() { return name; }, nameOf, stars,
		menu() {
			const n = save.next, done = save.stars > 0;
			show('menu', `<div class="sk-logo"><small>دو کابوی، یک شکم گرسنه</small><h2>گشنه‌سواران</h2></div>
			<nav class="sk-menu">
				<button type="button" class="sk-go" data-sk="level:${n}" data-main>${ICON.play}<span><b>${done ? 'ادامهٔ شکار' : 'شروع شکار'}</b><small>${nameOf(n)}</small></span></button>
				<button type="button" class="sk-two" data-sk="duel">${ICON.duo}<span><b>دونفره</b><small>آنلاین با دوستت، یا با ربات</small></span></button>
				<button type="button" data-sk="map">${ICON.map}<span><b>مرحله‌ها</b><small>${fa(save.stars)} از ${fa(LEVELS * 3)} ستاره</small></span></button>
				<button type="button" data-sk="free">${ICON.free}<span><b>شکار آزاد</b><small>${save.best ? `رکورد ${fa(save.best)}` : 'تا جایی که جان داری'}</small></span></button>
				<button type="button" data-sk="arms">${ICON.aim}<span><b>اسلحه‌ها</b><small>${ARMS[save.arm].name}</small></span></button>
				<button type="button" data-sk="sky">${ICON.sky}<span><b>آسمان من</b><small>${fa(save.opened.length)} از ${fa(SKY.length)} باز شده</small></span></button>
			</nav>`);
		},
		map() {
			show('map', `${head('مرحله‌ها', `${fa(save.stars)} از ${fa(LEVELS * 3)} ستاره`)}<div class="sk-maps">${PACKS.map((p, c) => {
				const from = c * PER, open = save.can(from);
				return `<section class="sk-ch is-${p.id}${open ? '' : ' is-shut'}"><h4>${p.name}</h4><canvas data-kind="${p.boss}"${open ? '' : ' data-dim="1"'} aria-hidden="true"></canvas><div>${Array.from({ length: PER }, (_, i) => { const n = from + i, can = save.can(n); return `<button type="button" data-sk="level:${n}"${can ? '' : ' disabled'}${n === save.next ? ' class="is-now" data-main' : ''} aria-label="${p.name}، مرحلهٔ ${fa(i + 1)}${can ? '' : '، بسته'}"><b>${can ? fa(i + 1) : ICON.lock}</b>${can ? stars(save.st[n]) : ''}</button>`; }).join('')}</div></section>`;
			}).join('')}</div>`);
			page.querySelector('.is-now')?.scrollIntoView({ block: 'center' });
		},
		sky() {
			const on = save.sky;
			show('sky', `${head('آسمان من', `${fa(save.opened.length)} از ${fa(SKY.length)} باز شده`)}<p class="sk-note">هرچه روشن باشد در «شکار آزاد» و «دونفره» پرواز می‌کند. دست‌کم دو تا را روشن بگذار.</p><div class="sk-grid">${SKY.map((k) => { const can = save.open(k); return `<button type="button" class="${can ? (on.includes(k) ? 'is-on' : '') : 'is-shut'}" ${can ? `data-sk="pick:${k}" aria-pressed="${on.includes(k)}"` : 'disabled'}><canvas data-kind="${k}"${can ? '' : ' data-dim="1"'} aria-hidden="true"></canvas><b>${can ? THINGS[k].name : '؟'}</b><small>${can ? `${fa(THINGS[k].pts)} امتیاز` : `بعد از ${nameOf(opensAt(k))}`}</small><i>${ICON.check}</i></button>`; }).join('')}</div>
			<footer class="sk-foot"><button type="button" class="sk-go" data-sk="free" data-main>${ICON.play}<span><b>شکار آزاد با همین آسمان</b></span></button></footer>`);
		},
		arms() {
			show('arms', `${head('اسلحه‌ها', `${fa(save.arms.length)} از ${fa(ARM_IDS.length)} باز شده`)}<p class="sk-note">یکی را انتخاب کن. وسط شکار هم با یک ضربه روی خشاب پایین صفحه عوض می‌شود. در «دونفره» همه باز هستند.</p><div class="sk-gears">${ARM_IDS.map((a) => { const can = save.has(a), G = ARMS[a]; return `<button type="button" class="${can ? (a === save.arm ? 'is-on' : '') : 'is-shut'}" ${can ? `data-sk="arm:${a}" aria-pressed="${a === save.arm}"` : 'disabled'}><canvas data-gear="${a}"${can ? '' : ' data-dim="1"'} aria-hidden="true"></canvas><span><b>${G.name}</b><small>${can ? G.hint : `با تمام کردن فصل «${PACKS[Math.floor(G.at / PER)].name}» باز می‌شود`}</small></span><i>${can ? ICON.check : ICON.lock}</i></button>`; }).join('')}</div>`);
		},
		/** L = level; res = { stars, hits, score, fresh, end, line } */
		card(L, res) {
			const won = res.stars > 0, last = L.n === LEVELS - 1;
			show('card', `<div class="sk-card${won ? ' is-won' : ''}"><canvas data-face="${res.who}" data-mood="${won ? 4 : 3}" aria-hidden="true"></canvas>
				<small>${nameOf(L.n)}</small><h3>${won ? (L.boss ? 'فصل تمام شد!' : 'سیر شدیم!') : 'هنوز گشنه‌ایم'}</h3>
				<div class="sk-3">${stars(res.stars)}</div>
				<p class="sk-say">«${res.line}»</p>
				<p>${won ? `${fa(res.hits)} شکار از ${fa(L.good)}، ${fa(res.score)} امتیاز` : `${fa(res.hits)} شکار؛ برای سیر شدن ${fa(L.need)} تا لازم بود`}</p>
				${res.fresh.length ? `<p class="sk-new"><canvas data-kind="${res.fresh[0]}" aria-hidden="true"></canvas><span><b>${THINGS[res.fresh[0]].name}</b> به «آسمان من» اضافه شد</span></p>` : ''}
				${res.arm ? `<p class="sk-new"><canvas data-gear="${res.arm}" aria-hidden="true"></canvas><span><b>${ARMS[res.arm].name}</b> باز شد و همین حالا دستتان است! ${ARMS[res.arm].hint}</span></p>` : ''}
				<div class="sk-acts">${won && !last ? `<button type="button" class="sk-go" data-sk="level:${L.n + 1}" data-main>${ICON.play}<span><b>مرحلهٔ بعد</b></span></button>` : ''}<button type="button"${won && !last ? '' : ' class="sk-go" data-main'} data-sk="level:${L.n}"><span><b>${won ? 'دوباره' : 'یک بار دیگر'}</b></span></button><button type="button" data-sk="map"><span><b>مرحله‌ها</b></span></button></div></div>`);
		},
		/** The two talk; returns how long it takes to read (seconds). */
		speak(L) {
			const lines = LINES[L.n], tip = L.news && L.l === 2 ? TWISTS[L.news] : null;
			talk.innerHTML = `<div class="sk-talk__in"><p class="sk-talk__no">${nameOf(L.n)}</p>${lines.map(([who, t], i) => `<div class="sk-line is-${who}" style="--i:${i}"><canvas data-face="${who}" data-mood="${i ? 1 : 0}" aria-hidden="true"></canvas><p><b>${HUNTERS[who].name}</b>${t}</p></div>`).join('')}${tip ? `<p class="sk-tip"><b>${tip[0]}</b> ${tip[1]}</p>` : ''}</div>`;
			talk.hidden = false; faces(talk);
			return Math.min(4.2, 1.15 + lines.reduce((n, l) => n + l[1].length, 0) * 0.036 + (tip ? 1.2 : 0));
		},
		hush() { talk.hidden = true; talk.innerHTML = ''; },
		/** The big one arrives: a strip of ink across the picture. */
		cutIn(T, kind) {
			cut.innerHTML = `<div><canvas data-kind="${kind}"></canvas><b>${T.name}</b></div>`;
			cut.hidden = false; cut.querySelectorAll('canvas').forEach((c) => paint(c, kind));
			clearTimeout(cut.t); cut.t = setTimeout(() => (cut.hidden = true), 1250);
		},
		hudOff() { hud.hidden = true; hud.innerHTML = ''; },
		/** Built once per run; afterwards only what has changed is touched. */
		hudOn(kind) {
			hud.className = `sk-hud is-${kind}`;
			hud.innerHTML = `<div class="sk-bar"><button type="button" class="sk-x" data-sk="menu" aria-label="منوی بازی">${ICON.menu}</button>${kind === 'level' ? `<div class="sk-belly"><span><i data-h="fill"></i>${[1, 2, 3].map((i) => `<em data-h="m${i}">${ICON.star}</em>`).join('')}</span><b data-h="count"></b></div>` : kind === 'free' ? '<div class="sk-free"><b data-h="count"></b><span data-h="combo"></span></div>' : '<div class="sk-vs" data-h="vs"></div>'}</div><button type="button" class="sk-forks" data-h="forks" data-sk="swap"></button>`;
			hud.hidden = false;
			const at = {}, old = {};
			hud.querySelectorAll('[data-h]').forEach((n) => (at[n.dataset.h] = n));
			const put = (k, v, fn) => { if (old[k] !== v) { old[k] = v; fn(at[k], v); } };
			return {
				at,
				text: (k, v) => put(k, v, (n) => (n.textContent = v)), html: (k, v) => put(k, v, (n) => (n.innerHTML = v)),
				forks: (n, wait, id) => { put('gear', id, () => { const G = ARMS[id]; at.forks.innerHTML = `<canvas data-gear="${id}" aria-hidden="true"></canvas><span class="is-${id}">${(id === 'sling' || id === 'bow' ? ICON.fork : '<i></i>').repeat(G.shots)}</span>${ICON.swap}`; tool(at.forks.firstChild); }); put('forks', `${id}${n}${wait ? 'r' : ''}`, (x) => { x.classList.toggle('is-wait', wait); x.setAttribute('aria-label', `${ARMS[id].name}، ${fa(n)} تیر؛ عوض کردن`); [...x.children[1].children].forEach((c, i) => c.classList.toggle('is-gone', i >= n)); }); },
				fill: (v) => put('fill', v.toFixed(3), (n) => (n.style.transform = `scaleX(${v})`)), mark: (i, left, on) => put(`m${i}`, `${left}${on}`, (n) => { n.style.insetInlineStart = `${left}%`; n.classList.toggle('is-on', on); }),
				cls: (k, c, on) => put(`${k}.${c}`, on, () => at[k].classList.toggle(c, on)),
			};
		},
		destroy() { clearTimeout(cut.t); },
	};
}
