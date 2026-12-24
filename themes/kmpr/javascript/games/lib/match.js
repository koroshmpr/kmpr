/**
 * Match UI kit for duel games (AI / local 2-player / online rooms).
 * Renders inside the engine stage: players bar, board slot, status line and
 * an in-stage layer for the mode menu, online waiting room + share, and results.
 *
 * const ui = createMatchUI(stage, api, {
 *   ai: [{ id, label }],               // AI levels (omit → no AI mode)
 *   local: true, online: true,
 *   options: [{ key, label, choices: [[value, label]], value }],   // e.g. best_of
 *   onStart(mode)        // { type:'ai', level, options } | { type:'local', options } | { type:'online', room, view }
 *   onRoomState(view)    // every online state change (view.state = engine state, view.seat = my seat)
 *   resultText(view)     // optional → { title, text } for an online result
 *   onMenu()             // back to menu (engine should reset its board)
 *   face: true | 'sides' | 'plain'   // local 2-player on a touch device: each player gets a strip on their own edge, turned
 *                        // towards them (see «face to face» below). 'sides' = the board's players sit left / right in portrait
 *                        // (backgammon); 'plain' = class only, the engine turns its own pieces (mench).
 *   faceActs: [[selector, shared?]]  // the engine's own buttons to mirror into both strips (engine code stays the same)
 * });
 */
import { Room } from './rooms.js';
import { store } from './store.js';
import { online, api as rest } from './api.js';
import { avatarSvg } from './avatar.js';
import { esc, fa, h } from './util.js';

const BTN = 'inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2.5 rounded font-black text-sm whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const BTN_PRIMARY = `${BTN} bg-secondary hover:bg-amber-500 text-slate-950`;
export const BTN_GHOST = `${BTN} bg-white/[0.07] hover:bg-white/[0.12] text-slate-100`;

export function playerAvatar(seedOrPlayer, size = 36) {
	const p = store.player;
	if (!seedOrPlayer || seedOrPlayer === 'me') return avatarSvg(p.hash || p.id, p.avatar || {}, size);
	return avatarSvg(seedOrPlayer.player || seedOrPlayer.seed || 'x', seedOrPlayer.avatar || {}, size);
}

export function createMatchUI(stage, api, cfg) {
	stage.classList.add('mx-stage');
	const root = h(`<div class="mx relative flex flex-col h-full w-full text-slate-100 select-none">
		<div class="mx-bar flex items-center justify-between gap-2 px-3 sm:px-4 pt-3" data-bar></div>
		<div class="mx-board relative flex-1 min-h-0 flex items-center justify-center p-3 sm:p-4" data-board></div>
		<div class="mx-foot flex items-center justify-between gap-2 px-3 sm:px-4 pb-3">
			<p class="text-sm sm:text-base font-bold text-slate-200 min-h-6 truncate" data-status aria-live="polite"></p>
			<button type="button" class="${BTN_GHOST} !min-h-10 !px-4 !py-2 !text-xs shrink-0" data-mx="menu" hidden>منوی بازی</button>
		</div>
		<div class="mx-bg" data-bg hidden></div>
		<div class="mx-layer absolute inset-0 z-10 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-md overflow-y-auto" data-layer hidden></div>
	</div>`);
	stage.appendChild(root);
	const $ = (s) => root.querySelector(s);
	const bar = $('[data-bar]');
	const board = $('[data-board]');
	const statusEl = $('[data-status]');
	const layer = $('[data-layer]');
	const menuBtn = $('[data-mx="menu"]');
	const options = {};
	(cfg.options || []).forEach((o) => (options[o.key] = o.value));

	let room = null;
	let started = false;
	let lastOver = false;
	let mode = null;

	const showLayer = (html, size = '') => {
		layer.innerHTML = `<div class="w-full ${size === 'wide' ? 'max-w-5xl' : size === 'mid' ? 'max-w-3xl' : 'max-w-md'} my-auto">${html}</div>`;
		layer.hidden = false;
		layer.scrollTop = 0;
		// Mouse/keyboard: the next thing to press. Touch: the heading (screen readers), never a field — no surprise keyboard.
		const f = layer.querySelector(api.touch ? '.mxm-title' : '[data-autofocus]') || layer.querySelector('.mxm-title');
		if (f) f.focus({ preventScroll: true });
	};
	const hideLayer = () => {
		layer.hidden = true;
		layer.innerHTML = '';
	};

	const optionChips = (list) =>
		list
			.map(
				(o) => `<div class="flex items-center justify-between gap-3 flex-wrap">
				<span class="text-sm font-bold text-slate-300">${esc(o.label)}</span>
				<div class="flex gap-1.5" role="group" aria-label="${esc(o.label)}">
					${o.choices
						.map(
							([v, l]) =>
								`<button type="button" data-opt="${esc(o.key)}" data-val="${esc(v)}" aria-pressed="${String(options[o.key] == v)}" class="min-h-11 min-w-11 px-3 rounded border text-sm font-black transition-colors ${options[o.key] == v ? 'bg-secondary/20 border-secondary/60 text-amber-300' : 'bg-white/[0.04] border-white/10 text-slate-300 hover:border-white/30'}">${esc(l)}</button>`
						)
						.join('')}
				</div>
			</div>`
			)
			.join('');

	/* ---------------- mode sheet: ۱ حالت → ۲ حریف → ۳ بازی ---------------- */
	const svg = (body, s = 20) => `<svg width="${s}" height="${s}" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
	const ICONS = {
		play: '<svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 7 5.5Z"/></svg>',
		back: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'), // RTL: back points right
		check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 16),
		find: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>', 26),
		link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', 26),
		key: svg('<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M7 10v4M11 10v4M15 10v4"/>', 26),
	};
	// Flat pictures of the three modes (viewBox 120×72): a robot, two people at one screen, two people joined by a line.
	const man = (x, skin, hair, shirt) => `<path d="M${x - 15} 72c0-13 6-19 15-19s15 6 15 19z" fill="${shirt}"/><path d="M${x - 4} 46h8v9a4 4 0 0 1-8 0z" fill="${skin}"/><rect x="${x - 9.5}" y="26" width="19" height="23" rx="8.5" fill="${skin}"/><path d="M${x - 11} 37c-1-12 4-17 11-17s12 5 11 17c-2-5-4-7-11-7s-9 2-11 7z" fill="${hair}"/><path d="M${x - 4} 38v2M${x + 4} 38v2" stroke="#231815" stroke-width="2" stroke-linecap="round"/>`;
	const PICS = {
		ai: '<path d="M60 14V7" stroke="#0b2545" stroke-width="3"/><circle cx="60" cy="6" r="4" fill="#ffd166"/><rect x="36" y="14" width="48" height="35" rx="5" fill="#e8f1fb"/><rect x="42" y="21" width="36" height="17" rx="3" fill="#0b2545"/><circle cx="52" cy="29.500" r="4" fill="#5cd6ff"/><circle cx="68" cy="29.500" r="4" fill="#5cd6ff"/><path d="M52 43.500h16" stroke="#0b2545" stroke-width="2.500" stroke-linecap="round"/><path d="M31 25v13M89 25v13" stroke="#ffd166" stroke-width="5" stroke-linecap="round"/><path d="M42 72c0-12 5-19 18-19s18 7 18 19z" fill="#e8f1fb"/><path d="M52 62h16" stroke="#e4572e" stroke-width="4" stroke-linecap="round"/>',
		local: `${man(28, '#e9b48c', '#2b1d18', '#fff3dc')}${man(92, '#c98d62', '#5b2f1c', '#22335c')}<rect x="47" y="44" width="26" height="28" rx="3" fill="#10131f"/><rect x="50" y="48" width="20" height="20" fill="#ffd166"/><path d="M54 52l5 5m0-5-5 5" stroke="#10131f" stroke-width="2.200" stroke-linecap="round"/><circle cx="65" cy="62.500" r="3" fill="none" stroke="#10131f" stroke-width="2.200"/>`,
		online: `<path d="M30 14C46 2 74 2 90 14" fill="none" stroke="#d9ffe9" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/><circle cx="60" cy="5.500" r="5" fill="#ffd166"/>${man(24, '#c98d62', '#1d1a26', '#ffd166')}${man(96, '#f0c29c', '#7a3b1d', '#e8f1fb')}<path d="M60 24v40" stroke="#063d29" stroke-width="3" stroke-dasharray="5 5"/>`,
	};
	const pic = (id) => `<svg class="mxm-pic" viewBox="10 0 100 72" aria-hidden="true" focusable="false">${PICS[id]}</svg>`;
	const STEPS = ['حالت', 'حریف', 'بازی'];
	const steps = (now) => `<ol class="mxm-steps" aria-label="مرحله ${fa(now)} از ${fa(3)}">${STEPS.map((t, i) => `<li class="${i + 1 < now ? 'is-done' : i + 1 === now ? 'is-now' : ''}"${i + 1 === now ? ' aria-current="step"' : ''}><i>${i + 1 < now ? ICONS.check : fa(i + 1)}</i><span>${t}</span></li>`).join('')}</ol>`;
	const sheetTop = (now, back = '') => `<div class="mxm-top">${back ? `<button type="button" class="mxm-back" data-mx="${back}">${ICONS.back}<span>برگشت</span></button>` : ''}${steps(now)}</div>`;
	const heading = (title, sub = '') => `<div class="mxm-head"><h2 class="mxm-title" tabindex="-1">${title}</h2>${sub ? `<p class="mxm-sub">${sub}</p>` : ''}</div>`;
	// «گوشی» only makes sense on a phone.
	const dev = (t) => (api.touch ? t : t.replace(/گوشی/g, 'دستگاه'));
	const HINTS = { easy: 'برای گرم کردن', medium: 'چالشی ولی شکست‌پذیر', hard: 'تقریباً بی‌نقص', learn: 'الگوی تو را یاد می‌گیرد', slow: 'آرام و صبور', normal: 'سرعت معمولی', fast: 'خیلی سریع' };
	const LAST = `kmpr_mx_last_${api.engine}`;
	const lastRead = () => {
		try {
			return JSON.parse(localStorage.getItem(LAST) || '{}') || {};
		} catch (e) {
			return {};
		}
	};
	const lastWrite = (v) => {
		try {
			localStorage.setItem(LAST, JSON.stringify({ ...lastRead(), ...v }));
		} catch (e) {
			/* ignore */
		}
	};
	/* ---------------- face to face (local mode, touch): two strips, one per player ---------------- */
	// Strip buttons are clones of the engine's real (hidden) buttons: a tap is passed on, state is copied back.
	const seats = [0, 1].map((i) => {
		const el = h(`<div class="mx-seat" data-seat="${i}" hidden><div class="mx-seat__in"><div class="mx-seat__who"><b data-n></b><span data-s></span></div><p class="mx-seat__st" data-t aria-live="polite"></p><div class="mx-seat__act" data-a></div></div></div>`);
		root.insertBefore(el, layer);
		return el;
	});
	let turnSeat = null;
	let lastStatus = ['', ''];
	let sideList = [];
	let series2 = null;
	const facePref = () => lastRead().face !== 0;
	const acts = () => (cfg.faceActs || []).map(([sel, shared]) => [root.querySelector(sel), shared]).filter((x) => x[0]);
	const paintFace = () => {
		if (!root.classList.contains('is-face') || cfg.face === 'plain') return;
		seats.forEach((el, i) => {
			const p = sideList.find((x) => x.seat === i) || {};
			const mine = turnSeat === null || turnSeat === i;
			el.classList.toggle('is-turn', turnSeat === i);
			el.querySelector('[data-n]').textContent = p.name || '';
			el.querySelector('[data-s]').innerHTML = [p.sub, series2 ? `<i>${fa(series2[i] || 0)}</i> برد` : ''].filter(Boolean).join(' · ');
			const t = el.querySelector('[data-t]');
			t.textContent = mine ? lastStatus[0] : '';
			t.dataset.tone = lastStatus[1];
			const box = el.querySelector('[data-a]');
			const list = acts();
			if (box.childElementCount !== list.length) {
				box.replaceChildren(
					...list.map(([b], k) => {
						const c = b.cloneNode(true);
						[...c.attributes].forEach((a) => /^(data-|id$)/.test(a.name) && c.removeAttribute(a.name));
						c.dataset.face = k;
						return c;
					})
				);
			}
			list.forEach(([b, shared], k) => {
				const c = box.children[k];
				if (c.innerHTML !== b.innerHTML) c.innerHTML = b.innerHTML;
				if (c.className !== b.className) c.className = b.className;
				c.disabled = b.disabled || b.getAttribute('aria-disabled') === 'true' || !(mine || shared);
				c.removeAttribute('aria-disabled');
				if (c.disabled) c.classList.remove('is-ready');
				if (b.hasAttribute('aria-pressed')) c.setAttribute('aria-pressed', b.getAttribute('aria-pressed'));
			});
		});
	};
	const syncFace = () => {
		const { clientWidth: W, clientHeight: H } = root;
		const on = !!(cfg.face && mode && mode.type === 'local' && api.touch && facePref() && (cfg.face !== true || H > W * 1.02));
		const side = on && cfg.face === 'sides' && W < H;
		if (root.classList.contains('is-face') !== on || root.classList.contains('is-face--side') !== side) {
			root.classList.toggle('is-face', on);
			root.classList.toggle('is-face--side', side);
			seats.forEach((el) => (el.hidden = !on || cfg.face === 'plain'));
			cfg.onFace && cfg.onFace(on);
		}
		paintFace();
	};
	const faceObs = [];
	if (cfg.face) {
		const ro = new ResizeObserver(syncFace);
		ro.observe(root);
		faceObs.push(ro);
		seats.forEach((el, i) =>
			el.addEventListener('click', (e) => {
				const b = e.target.closest('[data-face]');
				if (!b || b.disabled) return;
				const [real] = acts()[Number(b.dataset.face)] || [];
				real && real.click();
			})
		);
		if (cfg.faceActs) {
			// Engines add their buttons after this call.
			queueMicrotask(() => {
				const mo = new MutationObserver(paintFace);
				acts().forEach(([b]) => mo.observe(b, { attributes: true, childList: true, characterData: true, subtree: true }));
				faceObs.push(mo);
			});
		}
	}
	const faceSeg = () =>
		cfg.face && api.touch
			? `<div class="mxm-seg" role="radiogroup" aria-label="جای نشستن">${[[1, 'روبه‌روی هم'], [0, 'کنار هم']].map(([v, l]) => `<button type="button" role="radio" class="mxm-seg__opt" data-mx-face="${v}" aria-checked="${String(facePref() === !!v)}">${l}</button>`).join('')}</div><p class="mxm-hint">روبه‌روی هم: دستگاه وسط، دکمه‌های هر نفر جلوی خودش</p>`
			: '';

	let pending = null; // action waiting for "replace current game?" confirmation

	const localTitle = dev(cfg.localTitle || 'دو نفره روی همین دستگاه');
	const modeLabel = (m) => (m.type === 'ai' ? 'با ربات' : m.type === 'local' ? localTitle : 'آنلاین');
	const hasCurrent = () => !!mode;
	const modes = [cfg.ai && 'ai', cfg.local && 'local', cfg.online && 'online'].filter(Boolean);
	const LOOK = {
		ai: ['با ربات', 'حریفت کامپیوتر است. سختی‌اش را خودت انتخاب می‌کنی.', 'انتخاب سختی', '#1b57a6'],
		local: [localTitle, dev(cfg.localDesc || 'نوبتی، با کسی که کنارت نشسته.'), 'دو نفره بازی می‌کنیم', '#a8480f'],
		online: ['آنلاین با آدم واقعی', 'حریف پیدا کن، یا دوستت را با لینک دعوت کن.', 'انتخاب حریف', '#0c6b49'],
	};
	const color = (id) => `style="--c:${LOOK[id][3]}"`;
	const confirmBox = () => `<div class="mxm-confirm" data-mx-confirm hidden role="alertdialog" aria-label="تأیید">
			<p data-mx-confirm-text></p>
			<div><button type="button" class="mxm-small" data-mx="confirm-no">نه، برگرد</button><button type="button" class="mxm-small mxm-small--primary" data-mx="confirm-yes">بله</button></div>
		</div>`;
	// Only settings that count for that mode: online rooms know `best_of`; `color` is the side against the robot.
	const rounds = (kind) => {
		const list = (cfg.options || []).filter((o) => (kind === 'online' ? o.key === 'best_of' : kind === 'ai' || o.key !== 'color'));
		return list.length ? `<div class="mxm-opts">${optionChips(list)}</div>` : '';
	};
	const nickField = () => `<div class="mxm-nick">
			<label class="mxm-label" for="mx-nick-${api.gameId}">اسم تو</label>
			<input id="mx-nick-${api.gameId}" data-mx-nick maxlength="24" value="${esc(store.player.nickname || rest.userName || '')}" placeholder="مثلاً: سارا" class="game-nick__input mxm-input" autocomplete="nickname"${store.player.nickname || rest.userName ? '' : ' data-autofocus'}>
		</div>`;
	const errLine = () => '<p class="mxm-err" data-mx-err role="alert"></p>';

	/* step 1: which mode */
	const homeView = () => {
		const cur = mode;
		const curSummary = cur ? [modeLabel(cur), cfg.summary ? cfg.summary() : (statusEl.textContent || '').trim()].filter(Boolean).join('، ') : '';
		const last = lastRead().card;
		const first = modes.includes(last) ? last : modes[0];
		showLayer(
			`<div class="mxm">
				${
					cur
						? `<div class="mxm-current">
						<button type="button" class="mxm-continue" data-mx="continue" data-autofocus>${ICONS.play}<span><b>ادامه همین بازی</b><small>${esc(curSummary)}</small></span></button>
						${cur.type === 'online' ? '<button type="button" class="mxm-small mxm-small--danger" data-mx="leave-room">خروج از بازی</button>' : ''}
					</div>`
						: sheetTop(1)
				}
				${heading(cur ? 'یا یک بازی تازه:' : 'با کی بازی می‌کنی؟')}
				<div class="mxm-cards" data-n="${modes.length}">
					${modes
						.map((id) => {
							const [title, desc, go] = LOOK[id];
							return `<button type="button" class="mxm-card" data-card="${id}" data-open="false" data-mx-card="${id}" aria-expanded="false" ${color(id)}${!cur && id === first ? ' data-autofocus' : ''}>
							${pic(id)}
							<span class="mxm-card__text"><b>${title}</b><span>${desc}</span>${id === 'online' ? liveLine() : ''}</span>
							<span class="mxm-card__go">${go}</span>
						</button>`;
						})
						.join('')}
				</div>
				${confirmBox()}
			</div>`,
			'wide'
		);
	};

	/* step 2 with the robot / on this device */
	const aiView = (back) => {
		const levels = cfg.ai;
		const last = lastRead().level;
		const lvl = levels.find((l) => l.id === last) ? last : levels[0].id;
		showLayer(`<div class="mxm mxm-card-open" data-card="ai" data-open="true" ${color('ai')}>
			${sheetTop(2, back)}
			${heading('ربات چقدر قوی باشد؟')}
			<div class="mxm-seg" role="radiogroup" aria-label="سختی ربات">
				${levels.map((l) => `<button type="button" role="radio" class="mxm-seg__opt" data-mx-level="${esc(l.id)}" aria-checked="${String(l.id === lvl)}">${esc(l.label)}</button>`).join('')}
			</div>
			<p class="mxm-hint" data-mx-hint aria-live="polite">${esc((levels.find((l) => l.id === lvl) || {}).hint || HINTS[lvl] || '')}</p>
			${rounds('ai')}
			<button type="button" class="mxm-go" data-mx="ai" data-level="${esc(lvl)}" data-autofocus>${ICONS.play}<span>شروع بازی</span></button>
			${confirmBox()}
		</div>`);
	};
	const localView = (back) => {
		const face = faceSeg();
		showLayer(`<div class="mxm mxm-card-open" data-card="local" data-open="true" ${color('local')}>
			${sheetTop(2, back)}
			${heading(localTitle, LOOK.local[1])}
			${face}
			${rounds('local')}
			<button type="button" class="mxm-go" data-mx="local" data-autofocus>${ICONS.play}<span>${cfg.localGo || 'شروع بازی'}</span></button>
			${confirmBox()}
		</div>`);
	};

	/* step 2 online: three ways to get an opponent */
	const liveLine = () => '<span class="mxm-live" data-mx-live><i></i><span data-mx-live-text>نگاه می‌کنم کی آنلاین است…</span></span>';
	let liveT = 0;
	const live = async () => {
		clearTimeout(liveT);
		if (!root.isConnected || !layer.querySelector('[data-mx-live-text]')) return;
		if (!document.hidden) {
			let text = 'نشد بفهمم کی آنلاین است؛ باز هم می‌توانی امتحان کنی.';
			let n = 0;
			try {
				const res = await online.lobby(api.gameId);
				if (res && res.ok) {
					n = (res.rooms || []).filter((r) => r.player !== store.player.hash).length;
					const pr = window.kmprPresence;
					const others = pr ? Math.max(0, (pr.count || 0) - ((pr.online || []).some((u) => u.me) ? 1 : 0)) : 0;
					text = n ? `${fa(n)} نفر همین حالا منتظر حریف است` : others ? `الان کسی منتظر این بازی نیست (${fa(others)} نفر دیگر آنلاین است)` : 'الان کسی منتظر این بازی نیست';
				}
			} catch (e) {
				/* the text above says it */
			}
			layer.querySelectorAll('[data-mx-live]').forEach((el) => {
				el.classList.toggle('is-on', n > 0);
				const t = el.querySelector('[data-mx-live-text]');
				if (t.textContent !== text) t.textContent = text;
			});
		}
		clearTimeout(liveT);
		liveT = setTimeout(live, 8000);
	};
	const onlineView = (back, code = '') => {
		const nick = store.player.nickname || rest.userName;
		showLayer(
			`<div class="mxm mxm-card-open" data-card="online" data-open="true" ${color('online')}>
			${sheetTop(2, back)}
			${heading(code ? 'به یک بازی دعوت شده‌ای' : 'حریفت کیست؟', code ? 'اسمت را بنویس و «برو تو» را بزن.' : '')}
			${nickField()}
			${errLine()}
			<div class="mxm-ways">
				${
					code
						? ''
						: `<section class="mxm-way">
					<h3>${ICONS.find}<span>همین حالا یک حریف پیدا کن</span></h3>
					<p>هر کسی که منتظر باشد حریفت می‌شود. اگر کسی نباشد، منتظر می‌مانی تا یکی برسد.</p>
					${liveLine()}
					<button type="button" class="mxm-go" data-mx="quick"${nick ? ' data-autofocus' : ''}>حریف پیدا کن</button>
				</section>
				<section class="mxm-way">
					<h3>${ICONS.link}<span>دوستم را دعوت می‌کنم</span></h3>
					<p>یک لینک می‌گیری و برایش می‌فرستی. وقتی بازش کند، بازی خودش شروع می‌شود.</p>
					${rounds('online')}
					<button type="button" class="mxm-go" data-mx="create">لینک دعوت بساز</button>
				</section>`
				}
				<section class="mxm-way">
					<h3>${ICONS.key}<span>کد دارم</span></h3>
					<p>کد ۶ حرفی‌ای را که دوستت فرستاده بنویس.</p>
					<form class="mxm-code__form" data-mx-joinform>
						<label class="sr-only" for="mx-code-${api.gameId}">کد دعوت</label>
						<input id="mx-code-${api.gameId}" name="code" dir="ltr" maxlength="6" value="${esc(code)}" placeholder="کد دعوت" autocomplete="off" autocapitalize="characters" spellcheck="false" class="game-nick__input mx-code">
						<button type="submit" class="mxm-go">برو تو</button>
					</form>
				</section>
			</div>
			${confirmBox()}
		</div>`,
			code ? '' : 'wide'
		);
	};

	let view = 'home';
	const show = (id, focusBack = false) => {
		view = id;
		const back = id !== 'home' && (modes.length > 1 || hasCurrent()) ? 'back' : '';
		if (id === 'ai') aiView(back);
		else if (id === 'local') localView(back);
		else if (id === 'online') onlineView(back);
		else homeView();
		if (focusBack && !api.touch) layer.querySelector(`[data-mx-card="${focusBack}"]`)?.focus({ preventScroll: true });
		live();
	};
	const chooser = () => {
		statusEl.dataset.keep = '1';
		// Only one way to play: nothing to choose, go to its own step.
		show(modes.length === 1 && !hasCurrent() ? modes[0] : 'home');
	};
	const openCard = (id) => {
		lastWrite({ card: id });
		show(id);
	};

	/** Run a mode-changing action, asking first when a game is in progress. */
	const guard = (fn, text = '') => {
		const c = layer.querySelector('[data-mx-confirm]');
		if (!hasCurrent() || !c) return fn();
		pending = fn;
		c.querySelector('[data-mx-confirm-text]').textContent = text || (mode.type === 'online' ? 'اگر الان بروی، این بازی را می‌بازی. بازی تازه شروع شود؟' : 'بازی فعلی تمام می‌شود. بازی تازه شروع شود؟');
		c.hidden = false;
		c.querySelector('[data-mx="confirm-yes"]').focus({ preventScroll: true });
		c.scrollIntoView({ block: 'nearest' });
	};
	const resetCurrent = () => {
		if (room) {
			room.leave();
			room.destroy();
			room = null;
		}
		started = false;
		lastOver = false;
		mode = null;
		if (cfg.face) syncFace();
		cfg.onMenu && cfg.onMenu();
		api.setMode && api.setMode(null);
	};

	/** Fresh menu: ends whatever was running (used at start, after a finished game, «ترک اتاق»). */
	const menu = () => {
		resetCurrent();
		menuBtn.hidden = true;
		chooser();
		statusEl.textContent = '';
	};

	const setErr = (t) => {
		const e = layer.querySelector('[data-mx-err]');
		if (e) {
			e.textContent = t || '';
			if (t) e.scrollIntoView({ block: 'nearest' });
		}
		else if (t) api.toast(esc(t), 'warn');
	};

	const saveNick = () => {
		const inp = layer.querySelector('[data-mx-nick]');
		const nick = inp ? inp.value.trim().slice(0, 24) : store.player.nickname;
		if (!nick) {
			setErr('اول اسمت را بنویس تا حریف بداند با کی بازی می‌کند.');
			inp && inp.focus();
			return false;
		}
		if (nick !== store.player.nickname) {
			store.set('nickname', nick);
			online.profile({ player_id: store.player.id, nickname: nick, avatar: store.player.avatar }).catch(() => {});
		}
		return true;
	};

	/* ---------------- online ---------------- */
	const CLOSED = 'اتاق بسته شد، چون مدتی از این صفحه دور بودی. دوباره یکی بساز.';
	const JOIN_ERR = {
		no_room: 'اتاقی با این کد پیدا نشد. کد را دوباره نگاه کن؛ شاید دوستت اتاقش را بسته باشد.',
		full: 'این اتاق پر است یا بازی‌اش تمام شده. از دوستت یک کد تازه بگیر.',
		closed: 'این اتاق بسته شده. از دوستت یک لینک تازه بگیر.',
	};
	/** Back to step 2 (online) with the reason in plain words. */
	const onlineAgain = (msg, code) => {
		resetCurrent();
		view = 'online';
		if (code) onlineView(modes.length > 1 ? 'back' : '', code);
		else show('online');
		statusEl.textContent = '';
		if (msg) setErr(msg);
	};
	const wire = (r) => {
		r.onState = onRoom;
		r.onPresence = (v) => renderOnlinePlayers(v);
		r.onError = (res) => {
			if (!res) return;
			if (res.code === 'no_room') onlineAgain(started ? 'ارتباط با این بازی قطع شد. یک حریف تازه پیدا کن.' : CLOSED);
			else if (res.message && res.code !== 'stale') statusEl.textContent = res.message;
		};
		return r;
	};
	const newRoom = () => {
		dropBg();
		if (room) room.destroy();
		room = wire(new Room({ gameId: api.gameId }));
		return room;
	};

	const shareUrl = (view) => view.share || `${api.gameUrl}?room=${view.code}`;

	/* waiting for an opponent */
	let waitAt = 0;
	let waitT = 0;
	const SLOW = 20; // seconds without anyone → say it and offer something else
	const tick = () => {
		clearTimeout(waitT);
		const el = layer.querySelector('[data-mx-secs]');
		if (!el || !root.isConnected) return;
		const s = Math.floor((Date.now() - waitAt) / 1000);
		el.textContent = s < 60 ? `${fa(s)} ثانیه` : `${fa(Math.floor(s / 60))} دقیقه و ${fa(s % 60)} ثانیه`;
		const slow = layer.querySelector('[data-mx-slow]');
		if (slow && s >= SLOW) slow.hidden = false;
		waitT = setTimeout(tick, 1000);
	};
	const waiting = (view) => {
		if (layer.querySelector(`[data-wait="${view.code}"]`)) return; // already on screen: keep focus, clock and scroll
		const url = shareUrl(view);
		const text = `بیا با هم «${document.title.split('|')[0].trim()}» بازی کنیم! کد اتاق: ${view.code}`;
		const invite = `<div class="mxm-invite">
				<p class="mxm-invite__code"><span>کد اتاق</span><b dir="ltr" data-code>${esc(view.code)}</b></p>
				<button type="button" class="mxm-go" data-mx="copy" data-url="${esc(url)}"${view.public ? '' : ' data-autofocus'}>کپی لینک دعوت</button>
				<div class="mxm-invite__more">
					${navigator.share ? `<button type="button" class="mxm-small" data-mx="share" data-url="${esc(url)}" data-text="${esc(text)}">فرستادن</button>` : ''}
					<a class="mxm-small" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}" target="_blank" rel="noopener">تلگرام</a>
					<a class="mxm-small" href="https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}" target="_blank" rel="noopener">واتس‌اپ</a>
				</div>
			</div>`;
		const mine = view.players.find((p) => p.seat === view.seat) || {};
		waitAt = Date.now();
		showLayer(`<div class="mxm mxm--wait" data-wait="${esc(view.code)}" ${color('online')}>
			${sheetTop(2, 'cancel')}
			${heading(view.public ? 'منتظر یک حریف…' : 'منتظر دوستت…', view.public ? 'همین‌جا بمان. تا کسی برسد، بازی خودش شروع می‌شود.' : 'لینک را برایش بفرست و همین‌جا بمان. وقتی بازش کند، بازی خودش شروع می‌شود.')}
			<div class="mxm-duel">
				<div>${playerAvatar('me', 52)}<b>${esc(mine.nick || store.player.nickname || '')}</b><small>تو</small></div>
				<span class="mxm-duel__vs"><span class="mx-dots" aria-hidden="true"><i></i><i></i><i></i></span><small data-mx-secs>${fa(0)} ثانیه</small></span>
				<div><span class="mxm-duel__empty" aria-hidden="true">؟</span><b>${view.public ? 'حریف' : 'دوستت'}</b><small>هنوز نیامده</small></div>
			</div>
			${view.public ? '<p class="mxm-slow" data-mx-slow role="status" hidden>هنوز کسی نیامده. می‌توانی منتظر بمانی، یا تا آن موقع با ربات بازی کنی.</p>' : invite}
			${cfg.ai ? `<button type="button" class="${view.public ? 'mxm-go' : 'mxm-small'}" data-mx="robot"${view.public ? ' data-autofocus' : ''}>تا بیاید با ربات بازی می‌کنم</button>` : ''}
			${view.public ? `<details class="mxm-more"><summary>دوستم را به همین اتاق دعوت می‌کنم</summary>${invite}</details>` : ''}
			<button type="button" class="mxm-small" data-mx="cancel">دیگر منتظر نمی‌مانم</button>
		</div>`, 'mid');
		statusEl.textContent = 'منتظر حریف…';
		tick();
	};

	/* «تا بیاید با ربات بازی می‌کنم»: the room stays open behind a robot game (its own variable, so engines never see it) */
	let bg = null;
	const bgEl = $('[data-bg]');
	const paintBg = () => {
		bgEl.hidden = !bg;
		root.classList.toggle('is-wait-bg', !!bg);
		bgEl.innerHTML = bg ? '<span class="mx-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>هنوز منتظر حریفیم</span><button type="button" data-mx="bg-cancel">لغو</button>' : '';
	};
	const dropBg = () => {
		if (!bg) return;
		const r = bg;
		bg = null;
		r.leave();
		r.destroy();
		paintBg();
	};
	const bgArrived = (r, view) => {
		if (bg !== r) return;
		// A paused or finished robot game has the shell's screen on top: close that first.
		if (!api.running) {
			const shell = root.closest('[data-game-shell]') || document;
			shell.querySelector('[data-overlay]:not([hidden]) :is([data-act="resume"], [data-act="again"])')?.click();
			setTimeout(() => bgArrived(r, r.view || view), 400);
			return;
		}
		bg = null;
		paintBg();
		resetCurrent();
		room = wire(r);
		onRoom(r.view || view);
	};
	const robotMeanwhile = () => {
		const r = room;
		if (!r) return;
		room = null;
		bg = r;
		let found = false;
		r.onPresence = () => {};
		r.onError = (res) => {
			if (bg !== r || !res || res.code !== 'no_room') return;
			dropBg();
			api.toast('دیگر منتظر حریف نیستیم: اتاق بسته شد.', 'warn');
		};
		r.onState = (v) => {
			if (bg !== r || v.status === 'waiting') return;
			if (v.status !== 'playing') return r.onError({ code: 'no_room' });
			if (found) return;
			found = true;
			bgArrived(r, v);
		};
		const last = lastRead().level;
		enter({ type: 'ai', level: (cfg.ai.find((l) => l.id === last) || cfg.ai[0]).id });
		paintBg();
	};

	const renderOnlinePlayers = (view) => {
		const me = view.seat;
		const ps = [0, 1].map((seat) => {
			const p = view.players.find((x) => x.seat === seat);
			if (!p) return { name: 'در انتظار…', avatar: '<span class="size-9 rounded-xl border border-dashed border-white/20 shrink-0"></span>', sub: '', online: false, seat };
			return { name: p.nick + (seat === me ? ' (تو)' : ''), avatar: avatarSvg(p.player, p.avatar, 36), online: p.online && !p.left, seat, sub: cfg.seatLabel ? cfg.seatLabel(seat) : '' };
		});
		players(ps, cfg.activeSeat ? cfg.activeSeat(view) : null, view.state && view.state.series);
		const rival = view.players.find((x) => x.seat !== me);
		const lost = !!(started && rival && !rival.online && !rival.left && view.state && !view.state.over);
		if (lost && !renderOnlinePlayers.lost) api.toast('<span>ارتباط حریف قطع شده. اگر تا کمی دیگر برنگردد، تو برنده می‌شوی.</span>', 'warn');
		renderOnlinePlayers.lost = lost;
	};

	const onRoom = (view) => {
		if (view.status === 'waiting') {
			waiting(view);
			renderOnlinePlayers(view);
			return;
		}
		if (view.status === 'expired' || view.status === 'closed') {
			onlineAgain(started ? 'این بازی بسته شد. یک حریف تازه پیدا کن.' : CLOSED);
			return;
		}
		if (!started) {
			started = true;
			mode = { type: 'online', room, view };
			hideLayer();
			menuBtn.hidden = false;
			api.begin({ online: true });
			api.setMode && api.setMode({ type: 'online', code: view.code });
			cfg.onStart({ type: 'online', room, view });
			const rival = view.players.find((p) => p.seat !== view.seat);
			if (rival && !(view.state && view.state.over)) api.toast(`<span><b>حریفت ${esc(rival.nick)} است.</b> بازی شروع شد${cfg.seatLabel ? `؛ تو ${cfg.seatLabel(view.seat)}` : ''}</span>`);
		}
		renderOnlinePlayers(view);
		const over = !!(view.state && view.state.over);
		if (!over && lastOver) hideLayer();
		cfg.onRoomState(view);
		if (over) onlineResult(view, !lastOver);
		lastOver = over;
	};

	const onlineResult = (view, fresh) => {
		const s = view.state;
		const me = view.seat;
		const opp = view.players.find((p) => p.seat !== me);
		const mine = view.players.find((p) => p.seat === me);
		const won = s.winner === me;
		const draw = s.winner === 'draw';
		if (fresh) store.pushRecent({ type: 'match', e: api.engine, r: draw ? 'draw' : won ? 'win' : 'loss', o: opp ? opp.nick : '' });
		if (fresh && api.emit) api.emit('kmpr:game-over', { slug: api.engine, mode: 'online', score: 0, won, durationMs: 0 });
		if (fresh && won) {
			const g = store.game(api.engine);
			g.ow = (g.ow || 0) + 1;
			store.save();
		}
		const custom = cfg.resultText ? cfg.resultText(view) : null;
		const title = custom?.title || (draw ? 'مساوی!' : won ? 'بردی!' : 'باختی');
		const text = custom?.text || (s.forfeit !== undefined && s.forfeit !== null ? (s.forfeit === me ? 'از بازی بیرون رفتی.' : 'حریف از بازی بیرون رفت.') : '');
		const series = s.series ? `<p class="text-sm text-slate-300">نتیجه کل: تو ${fa(s.series[me] || 0)} — ${fa(s.series[1 - me] || 0)} حریف${s.series[2] ? ` · مساوی ${fa(s.series[2])}` : ''}</p>` : '';
		const oppLeft = opp && (opp.left || !opp.online);
		const waitingRematch = mine && mine.rematch;
		const oppWants = opp && opp.rematch;
		// Optional engine hooks so the result screen never covers the final animation:
		//   cfg.resultDelay (ms) and/or cfg.onRoundResolved(view) → Promise (awaited, capped at 4s).
		const delay = fresh ? Math.min(4000, Math.max(900, Number(cfg.resultDelay) || 0)) : 0;
		const seq = (onlineResult.seq = (onlineResult.seq || 0) + 1);
		const hold = fresh && typeof cfg.onRoundResolved === 'function' ? Promise.race([Promise.resolve(cfg.onRoundResolved(view)).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]) : null;
		clearTimeout(onlineResult.t);
		const schedule = (fn) => {
			if (hold) hold.then(() => seq === onlineResult.seq && (onlineResult.t = setTimeout(fn, 250)));
			else onlineResult.t = setTimeout(fn, delay);
		};
		schedule(() => {
			if (!view.state.over || (room && room.view && !room.view.state.over)) return;
			if (fresh) {
				// with the result screen, not before: the last round may still be playing
				api.sfx(won ? 'level' : draw ? 'coin' : 'over');
				if (won) api.unlock('online_win');
				if (won && store.game(api.engine).ow >= 5) api.unlock('online5');
			}
			showLayer(`<div class="rounded bg-slate-900 border border-white/10 p-5 sm:p-6 flex flex-col gap-3 text-center shadow-2xl">
				<p class="text-xs font-black ${won ? 'text-emerald-400' : draw ? 'text-sky-300' : 'text-rose-400'}">پایان بازی آنلاین</p>
				<p class="text-3xl font-black text-white">${esc(title)}</p>
				${text ? `<p class="text-sm text-slate-300">${esc(text)}</p>` : ''}
				${series}
				${won ? '<p class="text-xs text-amber-300 font-bold">+۶۰ امتیاز تجربه (XP)</p>' : ''}
				${oppWants && !waitingRematch ? '<p class="text-sm font-bold text-emerald-300">حریف می‌خواهد دوباره بازی کند!</p>' : ''}
				<div class="grid grid-cols-2 gap-2 pt-2">
					${
						opp && opp.left
							? `<button type="button" class="${BTN_PRIMARY}" data-mx="quick" data-autofocus>حریف تازه پیدا کن</button>`
							: `<button type="button" class="${BTN_PRIMARY}" data-mx="rematch" ${waitingRematch ? 'disabled' : ''} data-autofocus>${waitingRematch ? 'منتظر جواب حریف…' : 'بازی دوباره با همین حریف'}</button>`
					}
					<button type="button" class="${BTN_GHOST}" data-mx="leave">خروج</button>
				</div>
				${oppLeft && !(opp.left && text) ? `<p class="text-sm text-slate-300">${opp.left ? 'حریف رفته است.' : 'ارتباط حریف قطع است؛ شاید جواب ندهد.'}</p>` : ''}
				${api.endExtras ? api.endExtras() : ''}
			</div>`);
		});
	};

	const startOnline = async (kind, code) => {
		if (!saveNick()) return;
		const buttons = [...layer.querySelectorAll('button')].filter((b) => !b.disabled);
		const pressed = layer.querySelector(kind === 'join' ? '[data-mx-joinform] button' : `[data-mx="${kind}"]`);
		const label = pressed && pressed.innerHTML;
		if (pressed) pressed.textContent = kind === 'create' ? 'دارم می‌سازم…' : 'دارم وصل می‌شوم…';
		buttons.forEach((b) => (b.disabled = true));
		setErr('');
		statusEl.textContent = 'در حال اتصال…';
		let r = null;
		let res;
		try {
			if (kind === 'join') {
				// Look first: the code may be wrong, closed, or belong to another game.
				res = await online.state(code);
				if (res && res.ok && res.engine && res.engine !== api.engine && res.share) {
					window.location.assign(res.share);
					return;
				}
				if (res && res.ok && (res.status === 'expired' || res.status === 'closed')) res = { ok: false, code: 'closed' };
			}
			if (!res || res.ok) {
				r = newRoom();
				res = await (kind === 'quick' ? r.quick() : kind === 'create' ? r.create(false, { ...options }) : r.join(code));
			}
		} catch (e) {
			res = { ok: false, message: 'به سرور وصل نشدم. اینترنتت را نگاه کن و دوباره بزن.' };
		}
		if (!root.isConnected || (r && r !== room)) return; // left meanwhile
		if (!res || !res.ok) {
			if (r) {
				r.destroy();
				room = null;
			}
			const msg = (res && res.code === 'rate' && 'پشت سر هم زیاد امتحان کردی. چند دقیقه صبر کن و دوباره بزن.') || (kind === 'join' && JOIN_ERR[res && res.code]) || (res && res.message) || 'وصل نشد. دوباره بزن.';
			if (layer.hidden || !layer.querySelector('[data-mx-err]')) return onlineAgain(msg);
			buttons.forEach((b) => (b.disabled = false));
			if (pressed) pressed.innerHTML = label;
			statusEl.textContent = '';
			setErr(msg);
		}
	};

	/* ---------------- players bar ---------------- */
	const players = (list, active = null, series = null) => {
		turnSeat = active;
		sideList = list;
		series2 = series;
		root.dataset.turn = active === null ? '' : active;
		if (cfg.face) paintFace();
		bar.innerHTML = list
			.map((p, i) => {
				const on = active === p.seat;
				return `<div class="mx-pl${i === 1 ? ' mx-pl--2' : ''}${on ? ' is-on' : ''}">
					<span class="relative shrink-0">${p.avatar}${p.online !== undefined ? `<span class="absolute -bottom-0.5 -end-0.5 size-2.5 rounded-full ring-2 ring-slate-950 ${p.online ? 'bg-emerald-400' : 'bg-slate-600'}"></span>` : ''}</span>
					<span class="min-w-0">
						<span class="block text-sm font-black text-white truncate">${esc(p.name)}</span>
						${p.sub ? `<span class="block text-xs text-slate-400 truncate">${p.sub}</span>` : ''}
					</span>
				</div>`;
			})
			.join(series ? `<span class="text-base sm:text-lg font-black text-slate-200 tabular-nums shrink-0">${fa(series[0] || 0)} <span class="text-slate-500">:</span> ${fa(series[1] || 0)}</span>` : '');
	};

	/* ---------------- result (AI / local) ---------------- */
	const result = ({ title, text = '', tone = 'accent', primary = 'بازی دوباره', onPrimary, secondary = 'تغییر حالت', onSecondary }) => {
		// Quick «same level» / «harder» without going back through the chooser.
		const levels = cfg.ai || [];
		const li = mode && mode.type === 'ai' ? levels.findIndex((l) => l.id === mode.level) : -1;
		const lvl = li >= 0 ? levels[li] : null;
		const next = li >= 0 ? levels[li + 1] : null;
		const color = tone === 'win' ? 'text-emerald-400' : tone === 'loss' ? 'text-rose-400' : 'text-sky-300';
		showLayer(`<div class="rounded bg-slate-900 border border-white/10 p-5 sm:p-6 flex flex-col gap-3 text-center shadow-2xl">
			<p class="text-xs font-black ${color}">پایان مسابقه</p>
			<p class="text-3xl font-black text-white">${esc(title)}</p>
			${text ? `<p class="text-sm text-slate-300">${esc(text)}</p>` : ''}
			<div class="grid grid-cols-2 gap-2 pt-2">
				<button type="button" class="${BTN_PRIMARY}" data-mx="r-primary" data-autofocus>${esc(primary)}${lvl ? ` (${esc(lvl.label)})` : ''}</button>
				<button type="button" class="${BTN_GHOST}" data-mx="r-secondary">${esc(secondary)}</button>
				${next ? `<button type="button" class="${BTN_GHOST} col-span-2" data-mx="r-harder" data-level="${esc(next.id)}">سخت‌تر: ${esc(next.label)}</button>` : ''}
			</div>
			${api.endExtras ? api.endExtras() : ''}
		</div>`);
		result.primary = onPrimary;
		result.secondary = onSecondary || menu;
	};

	/** Start a non-online mode directly (menu choice, restart or resume after refresh). */
	const enter = (m) => {
		if (room) {
			room.leave();
			room.destroy();
			room = null;
		}
		if (m.type !== 'ai') dropBg();
		hideLayer();
		menuBtn.hidden = false;
		mode = { type: m.type, level: m.level, options: { ...options, ...(m.options || {}) } };
		if (mode.type === 'ai') api.begin();
		api.setMode && api.setMode({ type: mode.type, level: mode.level, options: mode.options });
		if (cfg.face) syncFace();
		cfg.onStart(mode);
	};

	/* ---------------- events ---------------- */
	root.addEventListener('click', async (e) => {
		const opt = e.target.closest('[data-opt]');
		if (opt) {
			const o = (cfg.options || []).find((x) => x.key === opt.dataset.opt);
			const raw = opt.dataset.val;
			options[o.key] = typeof o.value === 'number' ? Number(raw) : raw;
			layer.querySelectorAll(`[data-opt="${o.key}"]`).forEach((b) => {
				const on = b.dataset.val === raw;
				b.setAttribute('aria-pressed', String(on));
				b.className = b.className.replace(/bg-secondary\/20 border-secondary\/60 text-amber-300|bg-white\/\[0\.04\] border-white\/10 text-slate-300 hover:border-white\/30/, on ? 'bg-secondary/20 border-secondary/60 text-amber-300' : 'bg-white/[0.04] border-white/10 text-slate-300 hover:border-white/30');
			});
			api.sfx('click');
			return;
		}
		const cardBtn = e.target.closest('[data-mx-card]');
		if (cardBtn) {
			api.sfx('click');
			openCard(cardBtn.dataset.mxCard);
			return;
		}
		const fc = e.target.closest('[data-mx-face]');
		if (fc) {
			api.sfx('click');
			lastWrite({ face: Number(fc.dataset.mxFace) });
			layer.querySelectorAll('[data-mx-face]').forEach((x) => x.setAttribute('aria-checked', String(x === fc)));
			syncFace();
			return;
		}
		const lv = e.target.closest('[data-mx-level]');
		if (lv) {
			api.sfx('click');
			const id = lv.dataset.mxLevel;
			layer.querySelectorAll('[data-mx-level]').forEach((x) => x.setAttribute('aria-checked', String(x === lv)));
			const l = (cfg.ai || []).find((x) => x.id === id) || {};
			const hint = layer.querySelector('[data-mx-hint]');
			if (hint) hint.textContent = l.hint || HINTS[id] || '';
			const go = layer.querySelector('[data-mx="ai"]');
			if (go) go.dataset.level = id;
			lastWrite({ level: id });
			return;
		}
		if (e.target === layer && hasCurrent() && layer.querySelector('.mxm')) {
			hideLayer(); // tap outside = continue the current game
			return;
		}
		const b = e.target.closest('[data-mx]');
		if (!b) return;
		const act = b.dataset.mx;
		api.sfx('click');
		if (act === 'ai') {
			const level = b.dataset.level;
			guard(() => {
				hideLayer();
				menuBtn.hidden = false;
				enter({ type: 'ai', level, options: { ...options } });
			});
		} else if (act === 'local') {
			guard(() => {
				hideLayer();
				menuBtn.hidden = false;
				api.unlock('local');
				enter({ type: 'local', options: { ...options } });
			});
		} else if (act === 'quick' || act === 'create') {
			if (!layer.querySelector('.mxm')) resetCurrent(); // «حریف تازه» on the result screen: that match is over
			if (!saveNick()) return;
			guard(() => startOnline(act));
		} else if (act === 'back') show('home', view);
		else if (act === 'robot') robotMeanwhile();
		else if (act === 'bg-cancel') dropBg();
		else if (act === 'continue') hideLayer();
		else if (act === 'confirm-yes') {
			const fn = pending;
			pending = null;
			const keepNick = layer.querySelector('[data-mx-nick]')?.value;
			resetCurrent();
			if (fn) fn(keepNick);
		} else if (act === 'confirm-no') {
			pending = null;
			const c = layer.querySelector('[data-mx-confirm]');
			if (c) c.hidden = true;
		} else if (act === 'leave-room') guard(() => menu(), 'اگر الان بروی، این بازی را می‌بازی. می‌روی؟');
		else if (act === 'menu') {
			// In-game «منوی بازی»: never destroys the running match.
			if (hasCurrent()) chooser();
			else menu();
		} else if (act === 'cancel') onlineAgain('');
		else if (act === 'leave') menu();
		else if (act === 'copy') {
			try {
				await navigator.clipboard.writeText(b.dataset.url);
				b.textContent = 'لینک کپی شد';
				setTimeout(() => (b.textContent = 'کپی لینک دعوت'), 2500);
			} catch (err) {
				window.prompt('لینک دعوت:', b.dataset.url);
			}
		} else if (act === 'share') {
			navigator.share({ title: document.title, text: b.dataset.text, url: b.dataset.url }).catch(() => {});
		} else if (act === 'rematch' && room) {
			b.disabled = true;
			b.textContent = 'منتظر جواب حریف…';
			await room.rematch();
		} else if (act === 'r-harder' && mode) {
			lastWrite({ level: b.dataset.level });
			enter({ type: 'ai', level: b.dataset.level, options: { ...mode.options } });
		} else if (act === 'r-primary') {
			hideLayer();
			result.primary && result.primary();
		} else if (act === 'r-secondary') {
			hideLayer();
			result.secondary && result.secondary();
		}
	});
	root.addEventListener('submit', (e) => {
		const f = e.target.closest('[data-mx-joinform]');
		if (!f) return;
		e.preventDefault();
		const code = f.code.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
		if (code.length !== 6) {
			setErr('کد دعوت ۶ حرف است؛ چیزی که نوشتی کامل نیست.');
			f.code.focus();
			return;
		}
		guard(() => startOnline('join', code));
	});
	// Esc on the sheet = one step back, then the current game (before the shell's focus-exit handler).
	const onEsc = (e) => {
		if (e.key !== 'Escape' || layer.hidden || !layer.querySelector('.mxm') || !root.isConnected) return;
		const back = layer.querySelector('.mxm-back'); // a later step → one step back; the first step → the running game
		if (!back && !hasCurrent()) return;
		e.preventDefault();
		e.stopImmediatePropagation();
		if (back) back.click();
		else hideLayer();
	};
	window.addEventListener('keydown', onEsc, true); // capture: runs before the shell's Esc = exit focus
	const onHide = () => {
		if (room && room.view && room.view.status === 'waiting') room.leave();
		if (bg) bg.leave();
	};
	window.addEventListener('pagehide', onHide);
	/** Lobby links (?create=1 / ?find=1): straight to that step; without a nickname the form asks for it first. */
	const fromHub = (kind) => {
		if (!cfg.online || hasCurrent()) return;
		show('online');
		startOnline(kind);
	};
	api._matchUI = { open: () => (hasCurrent() ? chooser() : menu()), create: () => fromHub('create'), quick: () => fromHub('quick'), levels: (cfg.ai || []).map((l) => ({ id: l.id, label: l.label })) };

	return {
		root,
		board,
		menu,
		result,
		hideLayer,
		players,
		get mode() {
			return mode;
		},
		get room() {
			return room;
		},
		get layerOpen() {
			return !layer.hidden;
		},
		/** True while the two-strip «face to face» layout is on. */
		get face() {
			return root.classList.contains('is-face');
		},
		status(text, tone = '') {
			lastStatus = [text, tone];
			if (cfg.face) paintFace();
			statusEl.textContent = text;
			statusEl.className = `text-sm sm:text-base font-bold min-h-6 truncate ${tone === 'win' ? 'text-emerald-300' : tone === 'loss' ? 'text-rose-300' : tone === 'turn' ? 'text-amber-300' : 'text-slate-200'}`;
		},
		enter,
		/** Engine start(opts) helper: { join } → room, { mode } → that mode directly, else the menu. */
		start(opts = {}) {
			if (opts.join) return this.join(opts.join);
			if (opts.mode && opts.mode.type && opts.mode.type !== 'online') {
				if (opts.mode.options) Object.assign(options, opts.mode.options);
				return enter(opts.mode);
			}
			return menu();
		},
		/** Join from an invite link. */
		join(code) {
			menuBtn.hidden = true;
			onlineAgain('', code);
			if (store.player.nickname) startOnline('join', code);
		},
		refreshPlayers() {
			if (room && room.view) renderOnlinePlayers(room.view);
		},
		destroy() {
			faceObs.forEach((o) => o.disconnect());
			window.removeEventListener('pagehide', onHide);
			window.removeEventListener('keydown', onEsc, true);
			clearTimeout(liveT);
			clearTimeout(waitT);
			dropBg();
			if (room) {
				room.leave();
				room.destroy();
			}
			root.remove();
		},
	};
}
