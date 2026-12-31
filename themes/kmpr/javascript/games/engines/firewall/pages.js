/** «فایروال» — everything that is written over the picture: menu, map of the stages, sight and clothes, the lines before a stage, the card after it, the buttons. */
import { CATALOG } from '../../catalog.js';
import { PLACES, ROUNDS, STAGES } from './rules.js';
import { COLOURS, SIZES, drawSight, picture } from './scene.js';
import { SHAPES, WEAR } from './save.js';
import { fa, h } from '../../lib/util.js';

/** The name of the game stands in catalog.js and in inc/games.php; here it is only read. */
const TITLE = CATALOG.firewall.title;
const svg = (body, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICON = {
	play: svg('<path d="M8 5l11 7-11 7z" fill="currentColor"/>'), map: svg('<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>'), night: svg('<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/>'), aim: svg('<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>'),
	back: svg('<path d="M9 5l7 7-7 7"/>'), lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 18), menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'), left: svg('<path d="M15 5l-7 7 7 7"/>', 26), right: svg('<path d="M9 5l7 7-7 7"/>', 26), down: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', 22),
	star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.600 7.200.8-5.400 4.800 1.500 7.100L12 17.700l-6.300 3.600 1.500-7.100L1.800 9.400 9 8.600z"/></svg>',
};
const GOALS = ['مرحله را تمام کن', 'تیر نخور', 'از هر ۱۰ تیر، ۷ تا به هدف'];
/** What is new in a stage: [who is drawn, text]. */
export const NEWS = {
	agent: ['agent_aim2', 'نقطه‌چین یعنی تو را نشانه گرفته. حلقه که بسته شد شلیک می‌کند؛ زودتر بزنش.'],
	gangster: ['gangster_aim2', 'گانگسترها سه تیر پشت سر هم می‌زنند. پناه بگیر، یا زودتر از آن‌ها بزن.'],
	courier: ['courier_run0', 'این یکی کیف کمک‌ها را دزدیده و فقط می‌دود. بزنش تا یک جان پس بگیری؛ جانت پر باشد، امتیاز می‌گیری.'],
	bomber: ['bomber_up', 'بمب از بالای پناهت رد می‌شود. توی هوا بزنش، یا جاخالی بده.'],
	shield: ['agent_aim2', 'سپرش را فقط وقتی پایین می‌آورد که تو را نشانه می‌گیرد. همان لحظه بزن.'],
	rider: ['gangster_aim1', 'از روی ماشین تیر می‌زنند و رد می‌شوند. تا دور نشده‌اند بزن.'],
	boss: ['boss_aim2', 'رئیس سه جور حمله می‌کند. رگبار: جاخالی بده. «پناه بگیر!»: بنشین. بمب: توی هوا بزنش.'],
};
const stars = (m, cls = '') => `<span class="fw-st ${cls}" role="img" aria-label="${fa([1, 2, 4].filter((b) => m & b).length)} ستاره از ۳">${[1, 2, 4].map((b) => `<i${m & b ? ' class="is-on"' : ''}>${ICON.star}</i>`).join('')}</span>`;

export function createPages(el, api, scene, save, act) {
	const page = h('<div class="fw-page" hidden></div>'), talk = h('<div class="fw-talk" hidden></div>'), hud = h('<div class="fw-hud" hidden></div>'), tip = h('<p class="fw-tip" role="status" hidden></p>');
	el.append(hud, tip, talk, page);
	let name = '', tipT = 0;
	const paint = (root) => root.querySelectorAll('canvas[data-pic]').forEach((c) => scene.show(c, c.dataset.pic, +c.dataset.zoom || 1));
	const show = (id, html) => { name = id; page.className = `fw-page is-${id}`; page.innerHTML = html; page.hidden = false; page.scrollTop = 0; paint(page); const f = page.querySelector('[data-main]'); if (f && !api.touch) f.focus({ preventScroll: true }); };
	const click = (e) => { const b = e.target.closest('[data-fw]'); if (!b || b.disabled) return; api.sfx('click'); const [a, n] = b.dataset.fw.split(':'); act(a, n); };
	page.addEventListener('click', click); hud.addEventListener('click', click);
	const head = (title, sub) => `<header class="fw-head"><button type="button" class="fw-back" data-fw="menu">${ICON.back}<span>منو</span></button><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div></header>`;
	const sight = () => { const c = page.querySelector('.fw-look canvas[data-sight]'); if (!c || !c.clientWidth) return; const d = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, hh = c.clientHeight, x = c.getContext('2d'); c.width = w * d; c.height = hh * d; x.scale(d, d); x.fillStyle = '#1a2340'; x.fillRect(0, 0, w, hh); x.fillStyle = '#d9b27c'; x.fillRect(w / 2, 0, w / 2, hh); drawSight(x, w / 2, hh / 2, Math.min(34, hh / 4), save.mine); };

	return {
		page, hud, talk, get name() { return name; }, hide() { name = ''; page.hidden = true; page.innerHTML = ''; }, nameOf: (n) => STAGES[n].name,
		menu() {
			const n = save.next, S = STAGES[n], on = !save.fresh;
			show('menu', `<div class="fw-logo"><h2>${TITLE}</h2><p>شهر، شب، و کوچه‌ای که خالی نیست</p></div>
			<nav class="fw-menu">
				<button type="button" class="fw-go" data-fw="stage:${n}" data-main>${ICON.play}<span><b>${save.done ? 'یک بار دیگر، رئیس' : on ? 'ادامه' : 'شروع'}</b><small>مرحلهٔ ${fa(n + 1)}، ${S.name}</small></span></button>
				<button type="button" data-fw="free">${ICON.night}<span><b>شب بی‌پایان</b><small>${save.best ? `رکورد ${fa(save.best)}` : 'هر موج سخت‌تر از قبلی'}</small></span></button>
				<button type="button" data-fw="map">${ICON.map}<span><b>مرحله‌ها</b><small>${fa(save.stars)} از ${fa(STAGES.length * 3)} ستاره</small></span></button>
				<button type="button" data-fw="look">${ICON.aim}<span><b>نشانه و لباس</b><small>${WEAR[save.mine.wear].name}</small></span></button>
			</nav>`);
		},
		map() {
			show('map', `${head('مرحله‌ها', `${fa(save.stars)} از ${fa(STAGES.length * 3)} ستاره`)}<div class="fw-map">${Object.keys(PLACES).map((p) => { const own = STAGES.map((S, n) => [S, n]).filter(([S]) => S.place === p), open = save.can(own[0][1]); return `<section class="${open ? '' : 'is-shut'}"><i style="background-image:url('${picture(`map-${p}`)}')"></i><h4>${PLACES[p].name}</h4><div>${own.map(([S, n]) => { const can = save.can(n); return `<button type="button" data-fw="stage:${n}"${can ? '' : ' disabled'}${n === save.next ? ' class="is-now" data-main' : ''} aria-label="مرحلهٔ ${fa(n + 1)}، ${S.name}${can ? '' : '، بسته'}"><b>${can ? fa(n + 1) : ICON.lock}</b><span>${S.name}</span>${can ? stars(save.st[n]) : ''}</button>`; }).join('')}</div></section>`; }).join('')}</div>`);
			page.querySelector('.is-now')?.scrollIntoView({ block: 'center' });
		},
		look() {
			const m = save.mine, top = page.scrollTop, was = name === 'look', row = (label, k, list) => `<fieldset><legend>${label}</legend><div class="is-${k}">${list}</div></fieldset>`, b = (k, i, inner, can = true, label = '') => `<button type="button" data-fw="${k}:${i}" aria-pressed="${String(m[k]) === String(i)}"${can ? '' : ' disabled'}${label ? ` aria-label="${label}"` : ''}>${inner}</button>`;
			show('look', `${head('نشانه و لباس')}<div class="fw-look"><div class="fw-look__see"><canvas data-sight aria-hidden="true"></canvas></div><div class="fw-look__pick">
				${row('رنگ نشانه', 'colour', COLOURS.map(([c, n], i) => b('colour', i, `<i style="background:${c}"></i>`, true, n)).join(''))}
				${row('اندازه', 'size', SIZES.map(([, n], i) => b('size', i, n)).join(''))}
				${row('شکل', 'shape', SHAPES.map((s, i) => { const can = save.shape(i); return b('shape', i, can ? s.name : `${ICON.lock}<span>${s.name}<small>${s.how}</small></span>`, can); }).join(''))}
				${row('لباس', 'wear', Object.entries(WEAR).map(([k, w]) => { const can = save.has(k); return b('wear', k, `<canvas data-pic="body_${k}" data-zoom="1.6" aria-hidden="true"></canvas><span>${w.name}${can ? '' : `<small>${w.how}</small>`}</span>`, can); }).join(''))}
				</div></div>`);
			sight(); if (was) page.scrollTop = top;
		},
		sight,
		/** Before a stage. → how long it takes to read (seconds) */
		speak(n) {
			const S = STAGES[n], N = NEWS[S.news];
			talk.innerHTML = `<div class="fw-talk__in"><p class="fw-talk__no">مرحلهٔ ${fa(n + 1)}</p><h3>${S.name}</h3><p class="fw-talk__at">${PLACES[S.place].name}</p>${N ? `<div class="fw-new"><canvas data-pic="${N[0]}" data-zoom="1.9" aria-hidden="true"></canvas><p>${N[1]}</p></div>` : ''}${n === 0 ? `<p class="fw-how">${api.touch ? 'روی دشمن بزن تا شلیک کنی. «پناه» خشاب را هم پر می‌کند. با فلش‌ها جاخالی بده.' : 'کلیک: شلیک. کلیک راست یا <kbd>S</kbd>: پناه و پر کردن خشاب. <kbd>A</kbd> و <kbd>D</kbd>: جاخالی.'}</p>` : ''}<p class="fw-skip">${api.touch ? 'برای شروع بزن' : 'برای شروع کلیک کن'}</p></div>`;
			talk.hidden = false; paint(talk); talk.classList.remove('is-wait');
			return N ? 6.5 : 2.6;
		},
		wait(on) { talk.classList.toggle('is-wait', on); }, hush() { talk.hidden = true; talk.innerHTML = ''; },
		/** Advice while playing: one line low on the picture, where nobody stands. */
		tip(t) { clearTimeout(tipT); tip.textContent = t; tip.hidden = false; tipT = setTimeout(() => (tip.hidden = true), 4200); }, tipOff() { clearTimeout(tipT); tip.hidden = true; },
		/** r = { won, goals, score, acc, killed, dodged, more, news } */
		card(n, r) {
			const S = STAGES[n], last = n === STAGES.length - 1, end = r.won && last;
			show('card', `<div class="fw-card${r.won ? ' is-won' : ''}${end ? ' is-end' : ''}">${end ? `<div class="fw-dawn" style="--pic:url('${picture('map-tower')}')"><canvas data-pic="body_coat" aria-hidden="true"></canvas></div>` : ''}
				<small>مرحلهٔ ${fa(n + 1)}، ${S.name}</small><h3>${end ? 'شهر آزاد شد' : r.won ? 'راه باز شد' : 'این بار آن‌ها بردند'}</h3>
				${end ? '<p class="fw-say">رئیس هم به چند خط کد تبدیل شد. چراغ‌ها دوباره روشن می‌شوند و باران بند می‌آید.</p>' : ''}
				${r.won ? `<ul class="fw-goals">${GOALS.map((g, i) => `<li class="${r.goals[i] ? 'is-on' : ''}"><i>${ICON.star}</i>${g}</li>`).join('')}</ul>` : `<p class="fw-say">${r.why}</p>`}
				<p class="fw-sum"><b>${fa(r.score)}</b> امتیاز${r.won && r.more ? '، بهترین تو' : ''}<span>دقت ${fa(r.acc * 100)}٪</span>${r.dodged ? `<span>${fa(r.dodged)} جاخالی</span>` : ''}</p>
				${r.news.map((x) => `<p class="fw-got">${x.kind === 'wear' ? '<canvas data-pic="body_coat" data-zoom="1.6" aria-hidden="true"></canvas>' : ICON.aim}<span><b>${x.name}</b> باز شد. از «نشانه و لباس» بردارش.</span></p>`).join('')}
				<div class="fw-acts">${end ? `<button type="button" class="fw-go" data-fw="free" data-main>${ICON.night}<b>شب بی‌پایان</b></button>` : r.won ? `<button type="button" class="fw-go" data-fw="stage:${n + 1}" data-main>${ICON.play}<b>مرحلهٔ بعد</b></button>` : ''}<button type="button" data-fw="stage:${n}"${r.won ? '' : ' class="fw-go" data-main'}><b>${r.won ? 'دوباره' : 'یک بار دیگر'}</b></button><button type="button" data-fw="map"><b>مرحله‌ها</b></button></div></div>`);
		},
		hudOff() { hud.hidden = true; hud.innerHTML = ''; this.tipOff(); },
		/** Built once per run; afterwards only what has changed is touched. */
		hudOn(kind, parts) {
			hud.className = `fw-hud is-${kind}${api.touch ? ' is-touch' : ''}`;
			hud.innerHTML = `<div class="fw-bar"><button type="button" class="fw-x" data-fw="menu" aria-label="منوی بازی">${ICON.menu}</button><div class="fw-way" data-h="way">${'<i><u></u></i>'.repeat(parts)}</div><b class="fw-combo" data-h="combo"></b></div>
				<div class="fw-side" role="group" aria-label="جاخالی"><button type="button" data-do="left" aria-label="جاخالی به چپ">${ICON.left}</button><button type="button" data-do="right" aria-label="جاخالی به راست">${ICON.right}</button></div>
				<button type="button" class="fw-duck" data-do="duck" data-h="duck"><span>${ICON.down}<b>پناه</b></span><span class="fw-ammo">${'<i></i>'.repeat(ROUNDS)}</span></button>`;
			hud.hidden = false;
			const at = {}, old = {}; hud.querySelectorAll('[data-h]').forEach((n) => (at[n.dataset.h] = n)); const fills = [...at.way.querySelectorAll('u')], shells = [...at.duck.querySelectorAll('.fw-ammo i')];
			const put = (k, v, fn) => { if (old[k] !== v) { old[k] = v; fn(v); } };
			return {
				way(i, k) { fills.forEach((u, j) => put(`w${j}`, j < i ? 1 : j > i ? 0 : +k.toFixed(3), (v) => (u.style.transform = `scaleX(${v})`))); },
				ammo(n) { put('ammo', n, () => { shells.forEach((s, i) => s.classList.toggle('is-gone', i >= n)); at.duck.classList.toggle('is-low', n <= 2); at.duck.setAttribute('aria-label', `پناه گرفتن و پر کردن خشاب، ${fa(n)} تیر مانده`); }); },
				down(v) { put('down', v, () => at.duck.classList.toggle('is-down', v)); }, combo(m) { put('combo', m, () => (at.combo.textContent = m >= 1.3 ? `×${m.toLocaleString('fa-IR')}` : '')); },
				call() { at.duck.classList.remove('is-call'); void at.duck.offsetWidth; at.duck.classList.add('is-call'); },
			};
		},
		destroy() { clearTimeout(tipT); },
	};
}
