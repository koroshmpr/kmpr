/**
 * Game shell — wraps any engine module ({ mount(stage, api) → { start, pause, resume, destroy } }).
 * Owns: HUD, overlay screens (start / pause / game over), fullscreen, sound toggle,
 * pause on tab switch or scroll-away, nickname prompt, score submission,
 * live leaderboard panel and personal stats (localStorage + /player sync).
 */
import { store } from './lib/store.js';
import { api as rest, online } from './lib/api.js';
import { avatarSvg } from './lib/avatar.js';
import { achIcon, ACH_LOCK } from './lib/ach-icons.js';
import { createSound } from './lib/sound.js';
import { fa, esc, h, reducedMotion, isTouch } from './lib/util.js';
import { claimName, freeNamesHtml } from './lib/identity.js';
import { endStars, endVote, openFeedback } from './lib/feedback.js';
import { sendLink, sent } from './lib/share.js';
import { snapRead, snapWrite, unfinished } from './lib/snap.js';
import { CATALOG, ENGINE_LOADERS } from './catalog.js';

const LOCAL_ONLY = (window.kmprGames || {}).storage === 'local';

unfinished(); // drops the expired ones of every game

const ICONS = {
	pause: '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
	play: '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 7 5.5Z"/></svg>',
	soundOn: '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
	soundOff: '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
	expand: '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
	shrink: '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
	share: '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.8 7.2-4.4M8.4 13.2l7.2 4.4"/></svg>',
	trophy: '<svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.35A5 5 0 0 1 13 14.9V18h3v3H8v-3h3v-3.1A5 5 0 0 1 8.35 12H8a4 4 0 0 1-4-4V5h3V3Zm0 4H6v1a2 2 0 0 0 1 1.73V7Zm10 0v2.73A2 2 0 0 0 18 8V7h-1Z"/></svg>',
};

/* ------------------------------------------------------------------ *
 * Leaderboard panel
 * ------------------------------------------------------------------ */
const leaderboards = new Map();

function bindLeaderboard(el) {
	const gameId = Number(el.dataset.gameId);
	const list = el.querySelector('[data-lb-list]');
	const tabs = [...el.querySelectorAll('[data-period]')];
	let period = 'all';

	const render = (rows) => {
		const me = store.player.hash;
		if (!rows || !rows.length) {
			list.innerHTML = `<li class="game-lb__empty">هنوز کسی رکورد نزده؛ اولین نفر باش!</li>`;
			return;
		}
		list.innerHTML = rows
			.map((r, i) => {
				const mine = me && r.player === me;
				return `<li class="game-lb__row${mine ? ' is-me' : ''}">
					<span class="game-lb__rank" data-r="${i + 1}">${fa(i + 1)}</span>
					<span class="game-lb__name">${esc(r.nickname)}${(r.badges || []).map((b) => ` <span class="game-badge">${esc(b)}</span>`).join('')}${mine ? ' <em>(تو)</em>' : ''}</span>
					<span class="game-lb__score">${fa(r.score)}</span>
				</li>`;
			})
			.join('');
	};

	const load = async (p = period) => {
		period = p;
		tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.period === p)));
		el.setAttribute('aria-busy', 'true');
		try {
			const res = await rest.leaderboard(gameId, p);
			if (res && res.ok) render(res.rows);
		} catch (e) {
			/* keep the server-rendered list */
		}
		el.removeAttribute('aria-busy');
	};

	tabs.forEach((t) => t.addEventListener('click', () => load(t.dataset.period)));
	const ctrl = {
		load,
		set(rows) {
			if (period === 'all') render(rows);
			else load('week');
		},
	};
	leaderboards.set(gameId, ctrl);
	// Re-render with "you" highlighting once hydrated.
	load('all');
	return ctrl;
}

/* ------------------------------------------------------------------ *
 * Personal stats panel
 * ------------------------------------------------------------------ */
function renderStats(engine, achievements) {
	document.querySelectorAll(`[data-player-stats][data-engine="${engine}"]`).forEach((el) => {
		const g = store.game(engine);
		const p = store.player;
		const got = achievements.filter((a) => g.ach.includes(a.id)).length;
		const mins = Math.round(g.time / 60);
		el.innerHTML = `
			<div class="game-stats__head">
				<span class="game-stats__avatar" aria-hidden="true">${avatarSvg(p.hash || p.id, p.avatar || {}, 44)}</span>
				<div class="min-w-0">
					<p class="game-stats__name">${p.nickname ? esc(p.nickname) : 'بازیکن مهمان'}</p>
					<p class="game-stats__sub">${p.nickname ? 'پروفایلت روی همین مرورگر ذخیره شده' : 'با اولین رکورد، یک نام مستعار انتخاب می‌کنی'}</p>
				</div>
			</div>
			<dl class="game-stats__grid">
				<div><dt>بهترین امتیاز</dt><dd>${fa(g.best)}</dd></div>
				<div><dt>دفعات بازی</dt><dd>${fa(g.plays)}</dd></div>
				<div><dt>زمان بازی</dt><dd>${mins ? fa(mins) + ' دقیقه' : fa(g.time) + ' ثانیه'}</dd></div>
				<div><dt>دستاوردها</dt><dd>${fa(got)} از ${fa(achievements.length)}</dd></div>
			</dl>
			<ul class="game-ach" aria-label="دستاوردها">
				${achievements
					.map((a) => {
						const on = g.ach.includes(a.id);
						return `<li class="game-ach__item${on ? ' is-on' : ''}" title="${esc(a.desc)}">
							<span class="game-ach__icon" aria-hidden="true">${on ? achIcon(a.icon) : ACH_LOCK}</span>
							<span class="min-w-0"><b>${esc(a.title)}</b><small>${esc(a.desc)}</small></span>
							<span class="sr-only">${on ? 'باز شده' : 'قفل'}</span>
						</li>`;
					})
					.join('')}
			</ul>`;
	});
}

/* ------------------------------------------------------------------ *
 * Shell
 * ------------------------------------------------------------------ */
export async function createShell(root) {
	const gameId = Number(root.dataset.gameId);
	const engine = root.dataset.engine;
	if (!ENGINE_LOADERS[engine] || root.dataset.shellReady) return null;
	root.dataset.shellReady = '1';
	root.dataset.state = 'loading';
	let mod;
	try {
		mod = await ENGINE_LOADERS[engine]();
	} catch (e) {
		root.dataset.state = 'error';
		root.querySelectorAll('.kl').forEach((n) => n.remove());
		const o = root.querySelector('[data-overlay]');
		if (o) o.insertAdjacentHTML('beforeend', '<p class="game-screen__status" data-tone="warn">بارگذاری بازی ناموفق بود؛ صفحه را دوباره باز کنید.</p>');
		return null;
	}
	root.dataset.state = 'idle';
	root.classList.toggle('is-match', !!(CATALOG[engine] && CATALOG[engine].kind === 'match'));
	root.querySelectorAll('.kl').forEach((n) => n.remove());

	const $ = (s) => root.querySelector(s);
	const frame = $('[data-frame]');
	const stage = $('[data-stage]');
	const overlay = $('[data-overlay]');
	const toasts = $('[data-toasts]');
	const btn = (a) => root.querySelector(`.game-shell__bar [data-act="${a}"]`);
	/** Bottom-bar button: swap the icon, keep the small caption. */
	const setIcon = (b, svg) => (b.querySelector('[data-ic]') || b).replaceChildren(h(svg));
	const hudEl = (k) => root.querySelector(`[data-hud="${k}"]`);
	const achievements = (CATALOG[engine] && CATALOG[engine].achievements) || mod.achievements || [];
	const sound = createSound(!!store.player.sound, engine);
	const reduced = reducedMotion();
	const accent = getComputedStyle(root).getPropertyValue('--accent').trim() || '#f59e0b';
	const startScreen = overlay.innerHTML;
	const poster = root.querySelector('.game-shell__poster');

	let state = 'idle';
	let score = 0;
	let activeMs = 0;
	let resumedAt = 0;
	let tokenP = null;
	let runAch = [];
	let inst = null;

	/* --- HUD --- */
	const setText = (k, v) => {
		const el = hudEl(k);
		if (el) el.textContent = v;
	};
	const showWrap = (k, on) => {
		const w = root.querySelector(`[data-hud-wrap="${k}"]`);
		if (w) w.hidden = !on;
	};
	const updateBest = () => setText('best', fa(Math.max(store.game(engine).best, score)));

	// One toast at a time: several achievements in a row must not pile up over the play area.
	let toastQ = [];
	let toastOn = 0; // timer of the visible toast
	const nextToast = () => {
		clearTimeout(toastOn);
		toastOn = 0;
		toasts.innerHTML = '';
		const n = toastQ.shift();
		if (!n) return;
		const t = h(`<div class="game-toast game-toast--${n[1]}" role="status">${n[0]}</div>`);
		toasts.appendChild(t);
		const ms = toastQ.length ? 1300 : 2400;
		toastOn = setTimeout(() => {
			t.classList.add('is-out');
			toastOn = setTimeout(nextToast, 400);
		}, ms);
	};
	const toast = (html, tone = 'accent') => {
		toastQ.push([html, tone]);
		if (!toastOn) nextToast();
	};
	const clearToasts = () => {
		toastQ = [];
		nextToast();
	};

	const api = {
		stage,
		accent,
		reducedMotion: reduced,
		touch: isTouch(),
		sfx: (n) => sound.play(n),
		/** The game has recordings of its own (lib/sound.js `load`). */
		sounds: (url, map) => sound.load(url, map),
		warm: (names) => sound.warm(names), // compute sounds before they are needed
		get soundOn() {
			return sound.on;
		},
		toast,
		gameId,
		engine,
		gameUrl: root.dataset.url || window.location.href.split('?')[0].split('#')[0],
		/** Address for a result that goes to a friend (it says who sent it); call `sent()` after it went out. */
		get sendUrl() {
			return sendLink(api.gameUrl, engine, 'score');
		},
		sent: () => sent(engine),
		get player() {
			return store.player;
		},
		/** Match engines report the active mode ({type:'ai'|'local'|'online', level?, code?}) for resume. */
		setMode(m) {
			currentMode = m || null;
			setModeBtn();
			setPauseBtn();
			saveSnap(true);
		},
		/** Engines may call this after a meaningful state change (move, level) to autosave sooner. */
		save() {
			saveSnap();
		},
		/** Stage aspect ratio, e.g. setRatio('16/10', '3/4') — desktop / mobile. */
		setRatio(desktop, mobile = desktop) {
			frame.style.setProperty('--game-ratio', desktop);
			frame.style.setProperty('--game-ratio-m', mobile);
		},
		/** Tell the shell a run (or match) has begun — used by match engines after their own menu.
		 *  begin({ online: true }) → token only; online matches are counted server-side when they finish. */
		begin(opts = {}) {
			if (state !== 'running') return;
			activeMs = 0;
			resumedAt = performance.now();
			tokenP = startRun(!!opts.online);
		},
		get running() {
			return state === 'running';
		},
		get best() {
			return store.game(engine).best;
		},
		setScore(n) {
			score = Math.max(0, Math.floor(n));
			setText('score', fa(score));
			updateBest();
		},
		hud({ level, lives, levelLabel, extra, extraLabel } = {}) {
			if (level !== undefined) {
				showWrap('level', true);
				setText('level', typeof level === 'number' ? fa(level) : level);
			}
			if (levelLabel) setText('level-label', levelLabel);
			// null takes a counter off again (games with several modes)
			if (lives === null) showWrap('lives', false);
			else if (lives !== undefined) {
				showWrap('lives', true);
				const el = hudEl('lives');
				if (el) {
					el.innerHTML = lives > 5 ? `♥ ${fa(lives)}` : '<span class="text-rose-400">' + '♥'.repeat(Math.max(0, lives)) + '</span><span class="text-slate-600">' + '♥'.repeat(Math.max(0, 3 - lives)) + '</span>';
					el.setAttribute('aria-label', `${fa(lives)} جان`);
				}
			}
			if (extra === null) showWrap('extra', false);
			else if (extra !== undefined) {
				showWrap('extra', true);
				setText('extra', extra);
			}
			if (extraLabel) setText('extra-label', extraLabel);
		},
		unlock(id) {
			const a = achievements.find((x) => x.id === id);
			if (!a || !store.unlock(engine, id)) return;
			runAch.push(id);
			syncAch(`${engine}:${id}`);
			sound.play('ach');
			toast(`<span class="game-toast__icon" aria-hidden="true">${achIcon(a.icon, 18)}</span><span><b>دستاورد جدید</b> ${esc(a.title)}</span>`);
			renderStats(engine, achievements);
		},
		over(result) {
			finish(result || {});
		},
		/** A part of a long game is over (a film): its score counts like a whole run, but the player goes on without an end screen.
		 *  With a nickname it goes to the table quietly; then a new run begins at zero. */
		round({ score: final = score, meta = {} } = {}) {
			if (state !== 'running') return null;
			activeMs += performance.now() - resumedAt;
			final = Math.max(0, Math.floor(final));
			const ms = Math.round(activeMs), run = tokenP, p = store.player, r = tally(final);
			if (final > 0 && p.nickname && !LOCAL_ONLY && run) run.then((k) => k && k.ok && rest.submit({ game: gameId, engine, player_id: p.id, nickname: p.nickname, score: final, duration_ms: ms, meta: { ...meta, summary: undefined, achievements: runAch }, token: k.token })).then((res) => {
				const lb = res && res.ok && res.rows && leaderboards.get(gameId);
				lb && lb.set(res.rows);
				if (res && res.ok && res.best) store.merge(engine, { best: res.best });
			}).catch(() => { /* the record stays on this device */ });
			runAch = [];
			activeMs = 0;
			resumedAt = performance.now();
			runToken = null;
			tokenP = startRun();
			api.setScore(0);
			return r;
		},
	};

	// Achievements live only in localStorage; the server only receives the total count (admin stats).
	let achTimer = 0;
	const syncAch = () => {
		clearTimeout(achTimer);
		achTimer = setTimeout(() => {
			const total = Object.values(store.player.games).reduce((n, g) => n + (g.ach ? g.ach.length : 0), 0);
			online.profile({ player_id: store.player.id, ach_count: total }).catch(() => {});
		}, 2000);
	};
	// Start a run: token for score submission + play counter (both storage modes).
	const startRun = (isOnline = false) =>
		rest
			.start(gameId, { player_id: store.player.id, nickname: store.player.nickname || '', online: isOnline ? 1 : 0 })
			.then((r) => {
				runToken = r && r.ok ? r : null;
				return r;
			})
			.catch(() => null);


	/* --- Screens --- */
	/** The overlay comes softly over the game, and what covered the game goes softly off it (it runs already). */
	const dim = () => overlay.hidden && !reduced && overlay.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
	const unveil = () => {
		if (overlay.hidden || reduced) return;
		const v = h('<div class="game-shell__veil" aria-hidden="true"></div>');
		if (poster && poster.isConnected) {
			const p = poster.cloneNode();
			p.className = 'game-shell__veil-p';
			v.append(p);
		}
		overlay.after(v);
		v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => v.remove());
	};
	const screen = (html) => {
		dim();
		overlay.classList.remove('game-shell__overlay--start');
		overlay.innerHTML = html;
		overlay.hidden = false;
		root.dataset.state = state;
		const focusable = overlay.querySelector('[data-autofocus]') || overlay.querySelector('button');
		if (focusable && !api.touch) focusable.focus({ preventScroll: true });
	};
	const hideOverlay = () => {
		unveil();
		overlay.hidden = true;
		overlay.innerHTML = '';
		poster && poster.remove();
		root.dataset.state = state;
	};

	const pauseScreen = () =>
		screen(`<div class="game-screen">
			<p class="game-screen__title">بازی متوقف شد</p>
			<p class="game-screen__text">هر وقت آماده بودی ادامه بده.</p>
			<div class="game-screen__actions">
				<button type="button" class="game-btn game-btn--primary" data-act="resume" data-autofocus>${ICONS.play} ادامه</button>
				<button type="button" class="game-btn" data-act="play">شروع دوباره</button>
			</div>
			${root.dataset.fb ? '<button type="button" class="gx-say" data-feedback="bug">مشکل یا پیشنهادی داری؟ بنویس</button>' : ''}
		</div>`);

	const askRestart = () =>
		screen(`<div class="game-screen">
			<p class="game-screen__title">از نو شروع کنیم؟</p>
			<p class="game-screen__text">این بازی پاک می‌شود.</p>
			<div class="game-screen__actions">
				<button type="button" class="game-btn game-btn--primary" data-act="again">بله، از نو</button>
				<button type="button" class="game-btn" data-act="resume" data-autofocus>نه، ادامه می‌دهم</button>
			</div>
		</div>`);

	/* --- Start page: where «خروج», the back button and Esc lead. A game in progress waits there behind «ادامه بازی». --- */
	// Games with a chooser that knows its own state (lib/match.js, naqqash); «دور» only has a sheet of its own.
	const matchKit = () => (api._matchUI && api._matchUI.ended ? api._matchUI : null);
	const inRound = () => {
		if (state !== 'running' && state !== 'paused') return false;
		const kit = matchKit();
		if (kit) return !!currentMode && !kit.ended();
		if (inst && inst.noAutoPause) return !!(inst.serialize && inst.serialize());
		let data = null;
		try {
			data = inst && inst.serialize && inst.serialize();
		} catch (e) {
			/* counts as nothing to keep */
		}
		if (data || score > 0) return true;
		return !(inst && inst.serialize) && activeMs + (state === 'running' ? performance.now() - resumedAt : 0) > 4000;
	};
	const startPage = (going) => {
		if (going) state = 'paused';
		else {
			snapWrite(engine, null);
			matchKit() && matchKit().quit();
			leftRoom = true;
			currentMode = null;
			state = 'idle';
		}
		overlay.classList.add('game-shell__overlay--start');
		overlay.innerHTML = startScreen;
		dim();
		overlay.hidden = false;
		overlay.scrollTop = 0;
		if (poster && !poster.isConnected) overlay.before(poster);
		root.dataset.state = state;
		if (going) {
			const text = overlay.querySelector('.game-screen__text') || overlay.querySelector('.game-screen__title');
			const line = currentMode && currentMode.type === 'online' ? 'بازی آنلاینت هنوز باز است؛ زود برگرد.' : !api._matchUI && score > 0 ? `تا اینجا ${fa(score)} امتیاز گرفته‌ای.` : 'بازی‌ات نیمه‌تمام مانده؛ از همان‌جا ادامه بده.';
			if (text.matches('.game-screen__text')) text.textContent = line;
			else text.insertAdjacentHTML('afterend', `<p class="game-screen__text">${line}</p>`);
			const go = overlay.querySelector('[data-act="play"]');
			go.dataset.act = 'resume';
			go.lastChild.textContent = ' ادامه بازی ';
			go.insertAdjacentHTML('afterend', `<button type="button" class="game-btn gst__new" data-act="fresh">${api._matchUI ? 'بازی تازه' : 'شروع از اول'}</button>`);
		}
		if (!api.touch) overlay.querySelector('.gst__go')?.focus({ preventScroll: true });
		setPauseBtn();
		setModeBtn();
	};

	/* --- Lifecycle --- */
	const ensureInst = () => {
		if (!inst) inst = mod.mount(stage, api);
		return inst;
	};

	const play = (opts = {}) => {
		ensureInst();
		if (!opts.restoring) {
			snapWrite(engine, null);
			if (!opts.mode) currentMode = null;
		}
		if (!opts.page) enterFocus(!opts.restoring); // `page`: an unfinished game waits on its start page
		store.game(engine).at = Date.now();
		store.save();
		state = 'running';
		score = 0;
		activeMs = 0;
		runAch = [];
		resumedAt = performance.now();
		api.setScore(0);
		// Match engines request their token in api.begin() once a mode is chosen.
		tokenP = inst.noAutoPause ? null : startRun();
		hideOverlay();
		setPauseBtn();
		stage.focus({ preventScroll: true });
		inst.start(opts);
		setModeBtn();
		emit('kmpr:game-start', { slug: engine, mode: modeName() });
	};

	/* --- Public events for add-on modules (window CustomEvents) --- */
	const emit = (name, detail) => {
		try {
			window.dispatchEvent(new CustomEvent(name, { detail }));
		} catch (e) {
			/* ignore */
		}
	};
	const modeName = () => (currentMode && currentMode.type) || (CATALOG[engine] && CATALOG[engine].kind === 'match' ? 'menu' : 'arcade');
	api.emit = emit;

	/* --- Focus (immersive) mode --- */
	// Wide games on a portrait phone: try a real orientation lock; where that is impossible (iOS, no fullscreen)
	// rotate the frame with CSS (html.game-rotate) — canvas.toWorld() maps the pointer back.
	const LANDSCAPE = !!(CATALOG[engine] && CATALOG[engine].landscape);
	const syncRotate = () => {
		const on = LANDSCAPE && focused && api.touch && !fsElement() && window.innerHeight > window.innerWidth * 1.1;
		document.documentElement.classList.toggle('game-rotate', on);
	};
	if (LANDSCAPE) {
		window.addEventListener('resize', () => setTimeout(syncRotate, 60));
		window.addEventListener('orientationchange', () => setTimeout(syncRotate, 250));
		document.addEventListener('fullscreenchange', () => setTimeout(syncRotate, 60));
		document.addEventListener('webkitfullscreenchange', () => setTimeout(syncRotate, 60));
	}
	let focused = false;
	let leftRoom = false;
	let pushed = false;
	// No zoom while playing: phones zoom on quick repeated taps / two-finger touches (2P games). The viewport
	// is pinned only while a game is focused and restored on exit, so the rest of the page stays zoomable.
	const vpMeta = document.querySelector('meta[name="viewport"]');
	const vpOrig = vpMeta ? vpMeta.getAttribute('content') || '' : '';
	const noGesture = (e) => e.cancelable && e.preventDefault();
	const noMultiTouch = (e) => e.touches && e.touches.length > 1 && e.cancelable && e.preventDefault();
	const lockZoom = (on) => {
		if (vpMeta) vpMeta.setAttribute('content', on ? vpOrig.replace(/\s*,?\s*(user-scalable|maximum-scale|minimum-scale)=[^,]*/g, '') + ', maximum-scale=1, user-scalable=no' : vpOrig);
		const fn = on ? 'addEventListener' : 'removeEventListener';
		// iOS ignores user-scalable=no: cancel its pinch gesture events and multi-finger moves instead.
		['gesturestart', 'gesturechange'].forEach((t) => document[fn](t, noGesture, { passive: false }));
		document[fn]('touchmove', noMultiTouch, { passive: false });
	};
	frame.addEventListener('dblclick', (e) => e.target.closest('input, textarea') || e.preventDefault());
	const enterFocus = (gesture = true) => {
		if (!focused) {
			focused = true;
			lockZoom(true);
			document.documentElement.classList.add('game-focus');
			root.classList.add('is-focus');
			if (history.state && history.state.kmprFocus) pushed = true; // reloaded while playing: the entry is there already
			if (!pushed) {
				try {
					history.pushState({ kmprFocus: engine }, '');
					pushed = true;
				} catch (e) {
					/* ignore */
				}
			}
			window.scrollTo(0, 0);
			emit('kmpr:focus-change', { active: true });
		}
		syncRotate();
		// Phones: real fullscreen + optional orientation lock (needs a user gesture; ignored when unsupported).
		if (gesture && api.touch && !fsElement() && (frame.requestFullscreen || frame.webkitRequestFullscreen)) {
			Promise.resolve((frame.requestFullscreen || frame.webkitRequestFullscreen).call(frame, { navigationUI: 'hide' }))
				.then(() => {
					const o = (inst && inst.orientation) || (LANDSCAPE && 'landscape');
					if (!o) return;
					const so = window.screen.orientation; // `screen` is the overlay helper in this scope
					const lock = so && so.lock ? so.lock(o) : Promise.reject();
					// A fullscreen element ignores CSS transforms: if the lock is refused, drop fullscreen and rotate with CSS.
					return lock.catch(() => {
						if (LANDSCAPE && window.innerHeight > window.innerWidth && fsElement()) (document.exitFullscreen || document.webkitExitFullscreen).call(document).catch?.(() => {});
					});
				})
				.catch(() => {});
		}
		setFsBtn();
	};
	const exitFocus = () => {
		if (!focused) return;
		focused = false;
		lockZoom(false);
		const going = inRound();
		if (state === 'running') {
			activeMs += performance.now() - resumedAt;
			inst && inst.pause();
			state = 'paused';
		}
		saveSnap(true);
		startPage(going);
		document.documentElement.classList.remove('game-focus');
		root.classList.remove('is-focus');
		syncRotate();
		emit('kmpr:focus-change', { active: false });
		if (fsElement()) (document.exitFullscreen || document.webkitExitFullscreen).call(document).catch?.(() => {});
		setFsBtn();
		window.scrollTo(0, 0);
	};
	const leaveFocus = () => {
		// Prefer history.back() so the browser history stays clean; popstate does the work.
		if (pushed && history.state && history.state.kmprFocus) history.back();
		else exitFocus();
	};
	window.addEventListener('popstate', () => {
		pushed = false;
		if (focused) exitFocus();
		if (leftRoom && state === 'idle' && /[?&]room=/.test(window.location.search)) history.replaceState(history.state, '', window.location.pathname); // that room is over
	});

	/* --- Snapshots (autosave / resume) --- */
	let currentMode = null;
	let runToken = null;
	let lastSave = 0;
	const saveSnap = (force = false) => {
		if (!inst || (state !== 'running' && state !== 'paused')) return;
		if (!force && Date.now() - lastSave < 1500) return;
		lastSave = Date.now();
		let data = null;
		try {
			data = inst.serialize ? inst.serialize() : null;
		} catch (e) {
			data = null;
		}
		if (!data && !currentMode && !CATALOG[engine]) return;
		const ms = activeMs + (state === 'running' ? performance.now() - resumedAt : 0);
		snapWrite(engine, { t: Date.now(), mode: currentMode, data, score, ms: Math.round(ms), run: runToken });
	};
	setInterval(() => state === 'running' && saveSnap(), 3000);
	document.addEventListener('visibilitychange', () => document.hidden && saveSnap(true));
	window.addEventListener('pagehide', () => saveSnap(true));

	const restoreSnap = (snap) => {
		ensureInst();
		currentMode = snap.mode || null;
		if (currentMode && currentMode.type === 'online') {
			// Re-join the same room (server re-seats the same player id); no pause overlay.
			play({ restoring: true, join: currentMode.code });
			return;
		}
		// Reloaded in the middle of a round: straight back to the table. Opened anew: the start page offers «ادامه بازی».
		const straight = inst.noAutoPause && !!(history.state && history.state.kmprFocus);
		play({ restoring: true, mode: currentMode || undefined, page: !straight });
		if (snap.data && inst.restore) {
			try {
				inst.restore(snap.data);
				score = snap.score || 0;
				api.setScore(score);
				if (snap.run) {
					// Keep the original signed run token so the total duration still validates.
					runToken = snap.run;
					tokenP = Promise.resolve(snap.run);
					activeMs = snap.ms || 0;
				}
			} catch (e) {
				snapWrite(engine, null);
			}
		}
		if (straight) return;
		activeMs += performance.now() - resumedAt;
		inst.pause();
		state = 'paused';
		startPage(!!(snap.data || currentMode));
		if (history.state && history.state.kmprFocus) history.back(); // the entry of the round that was left: one «back» must lead out
	};

	const setModeBtn = () => {
		const b = btn('mode');
		root.classList.toggle('has-mode', !!(inst && inst.noAutoPause));
		if (matchKit()) root.classList.toggle('is-choosing', !currentMode); // nothing to change or restart yet («دور» marks it itself)
		if (b) b.hidden = !(inst && inst.noAutoPause);
	};

	const pause = () => {
		if (state !== 'running') return;
		state = 'paused';
		activeMs += performance.now() - resumedAt;
		inst && inst.pause();
		setPauseBtn();
		pauseScreen();
	};

	const resume = () => {
		if (state !== 'paused') return;
		if (!focused) enterFocus(); // the controls are there only while playing
		state = 'running';
		resumedAt = performance.now();
		hideOverlay();
		setPauseBtn();
		stage.focus({ preventScroll: true });
		inst && inst.resume();
	};

	/* --- Game-over quick actions: same mode again, next AI level, change mode, share, other games --- */
	const lastShare = { score: 0 };
	const overActions = (needsNick) => {
		const af = needsNick ? '' : ' data-autofocus';
		const same = currentMode && currentMode.type !== 'online';
		const levels = (api._matchUI && api._matchUI.levels) || [];
		const li = same && currentMode.type === 'ai' ? levels.findIndex((l) => l.id === currentMode.level) : -1;
		const next = li >= 0 && levels[li + 1];
		const cur = li >= 0 ? levels[li] : null;
		const out = [
			same
				? `<button type="button" class="game-btn game-btn--primary" data-act="again"${af}>${ICONS.play} دوباره${cur ? ` (${esc(cur.label)})` : ' با همین حالت'}</button>`
				: `<button type="button" class="game-btn game-btn--primary" data-act="play"${af}>${ICONS.play} دوباره بازی کن</button>`,
		];
		if (next) out.push(`<button type="button" class="game-btn" data-act="harder" data-level="${esc(next.id)}">سخت‌تر: ${esc(next.label)}</button>`);
		if (api._matchUI) out.push(`<button type="button" class="game-btn" data-act="mode">تغییر حالت</button>`);
		if (lastShare.score > 0) out.push(`<button type="button" class="game-btn" data-act="share">${ICONS.share} دوستت را به مبارزه دعوت کن</button>`);
		return out.join('');
	};
	// «بازی بعدی»: same genre (server list in data-next), a game not played on this device first.
	const nextGame = () => {
		let list = [];
		try {
			list = JSON.parse(root.dataset.next || '[]');
		} catch (e) {
			return null;
		}
		const played = (g) => store.player.games && store.player.games[g.engine] && store.player.games[g.engine].plays;
		return list.find((g) => !played(g)) || list[0] || null;
	};
	// After the first finished game: one quiet offer to save progress in an account (guests), or to add an
	// e-mail (old accounts without one). «بعداً» hides it for 7 days; otherwise at most once a day.
	const acctNudge = (best = false) => {
		const A = window.kmprAccount;
		if (!A || !A.rest) return '';
		const K = 'kmpr_acct_nudge';
		let n = {};
		try {
			n = JSON.parse(localStorage.getItem(K) || '{}');
		} catch (e) {
			/* ignore */
		}
		const now = Date.now();
		const day = new Date().toLocaleDateString('en-CA');
		if ((n.later && now - n.later < 7 * 864e5) || n.day === day || (!best && !n.day && !A.user)) return ''; // the first time: with a record or a medal in hand
		let html = '';
		if (!A.user) {
			html = `<p><b>${best ? 'این رکورد فقط روی همین دستگاه است.' : 'امتیازت فقط روی همین دستگاه است.'}</b> حساب بساز تا گم نشود و روی هر گوشی و کامپیوتری با تو بیاید؛ رایگان است.</p>
				<div><button type="button" class="game-btn game-btn--primary" data-acct-open="register">ساخت حساب</button><button type="button" class="game-btn" data-acct-later>بعداً</button></div>`;
		} else if (!A.user.hasEmail) {
			html = `<p><b>حسابت ایمیل ندارد.</b> ایمیلت را اضافه کن تا اگر دستگاهت عوض شد، حسابت را از دست ندهی.</p>
				<div><a class="game-btn game-btn--primary" href="${esc(A.page)}">تکمیل حساب</a><button type="button" class="game-btn" data-acct-later>بعداً</button></div>`;
		}
		if (!html) return '';
		n.day = day;
		try {
			localStorage.setItem(K, JSON.stringify(n));
		} catch (e) {
			/* ignore */
		}
		return `<div class="game-acct">${html}</div>`;
	};
	/* «بازی بعدی» card + stars: shared by the arcade end screen and lib/match.js results. */
	const endExtras = () => {
		const nx = nextGame();
		const next = nx
			? `<a class="gx-next" href="${esc(nx.url)}">${nx.shot ? `<img src="${esc(nx.shot)}" width="96" height="60" alt="" decoding="async">` : ''}<span><small>بازی بعدی</small><b>${esc(nx.title)}</b></span>${ICONS.play}</a>`
			: '';
		return next + (root.dataset.rate ? endStars(engine, gameId) : '');
	};
	api.endExtras = endExtras;
	const feedback = (kind) => openFeedback({ game: gameId, title: root.dataset.title || document.title, kind, host: focused || fsElement() ? frame : document.body, context: `${engine} ${lastShare.score || 0}` });
	document.addEventListener('click', (e) => {
		const m = e.target.closest('[data-rate-end] [data-star]');
		if (m && root.contains(m)) return void endVote(m, gameId, !!root.dataset.fb);
		const f = e.target.closest('[data-feedback]');
		if (f && root.contains(f)) feedback(f.dataset.feedback);
	});

	/* Challenge links: ?beat=SCORE&by=NAME → «can you beat it?» on the start screen and on the end screen. */
	const q = new URLSearchParams(window.location.search);
	const challenge = Number(q.get('beat')) > 0 && CATALOG[engine] && CATALOG[engine].kind === 'arcade' ? { score: Math.min(9999999, Math.floor(Number(q.get('beat')))), by: (q.get('by') || '').replace(/[<>"'&]/g, '').slice(0, 24) } : null;
	const chBox = overlay.querySelector('[data-challenge]');
	if (challenge && chBox) chBox.innerHTML = `<p class="gx-ch">${challenge.by ? `<b><bdi>${esc(challenge.by)}</bdi></b>` : 'دوستت'} ${fa(challenge.score)} امتیاز گرفته؛ می‌توانی بزنی؟</p>`;

	const shareScore = async () => {
		const title = root.dataset.title || (CATALOG[engine] && CATALOG[engine].title) || document.title;
		const text = `من در «${title}» ${fa(lastShare.score)} امتیاز گرفتم. می‌توانی بزنی؟`;
		const u = new URL(api.gameUrl, window.location.origin);
		if (CATALOG[engine] && CATALOG[engine].kind === 'arcade') {
			u.searchParams.set('beat', lastShare.score);
			if (store.player.nickname) u.searchParams.set('by', store.player.nickname);
		}
		const url = sendLink(u, engine, 'score');
		try {
			if (navigator.share) {
				const data = { title, text: `${text}\n${url}` };
				try {
					const { scoreCard } = await import('./lib/score-card.js');
					const blob = await scoreCard({ title, score: lastShare.score, isBest: lastShare.isBest, nickname: store.player.nickname, accent, shot: root.dataset.shot, host: window.location.host + '/games' });
					const file = blob && new File([blob], `karcade-${engine}.png`, { type: 'image/png' });
					if (file && navigator.canShare && navigator.canShare({ files: [file] })) data.files = [file];
				} catch (e) {
					/* the text + link still work without the picture */
				}
				await navigator.share(data);
			} else {
				await navigator.clipboard.writeText(`${text} ${url}`);
				toast('<span>متن و لینک کپی شد؛ برای دوستت بفرست</span>');
			}
			sent(engine);
		} catch (e) {
			/* cancelled */
		}
	};
	const countUp = (el, to) => {
		if (!el || reduced || to < 5) return;
		const t0 = performance.now();
		const step = (t) => {
			const k = Math.min(1, Math.max(0, (t - t0) / 700));
			el.textContent = fa(to * (1 - Math.pow(1 - k, 3)));
			if (k < 1 && el.isConnected) requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	};

	/** The books of this device: best score, last games, score of today. */
	const tally = (final) => {
		const before = store.game(engine).best, { best, isBest } = store.record(engine, final, activeMs);
		if (final > 0) store.pushRecent({ type: 'run', e: engine, s: final });
		const today = new Date().toLocaleDateString('en-CA');
		const daily = store.player.daily && store.player.daily.date === today ? store.player.daily : { date: today };
		daily[engine] = Math.max(daily[engine] || 0, final);
		store.set('daily', daily);
		renderStats(engine, achievements);
		updateBest();
		return { best, isBest, before };
	};

	const finish = async ({ score: final = score, meta = {} }) => {
		clearToasts(); // the end screen lists the new achievements itself
		if (state !== 'running' && state !== 'paused') return;
		if (state === 'running') activeMs += performance.now() - resumedAt;
		state = 'over';
		snapWrite(engine, null);
		inst && inst.pause();
		setPauseBtn();
		final = Math.max(0, Math.floor(final));
		lastShare.score = final;
		api.setScore(final);
		const { best, isBest, before } = tally(final);
		lastShare.isBest = isBest;
		emit('kmpr:game-over', { slug: engine, mode: modeName(), score: final, won: meta.result ? meta.result === 'win' : final > 0, durationMs: Math.round(activeMs) });
		sound.play(isBest && final > 0 ? 'level' : 'over');

		const p = store.player;
		const canSubmit = final > 0;
		const needsNick = canSubmit && !p.nickname;
		const achHtml = runAch.length
			? `<ul class="game-screen__ach">${runAch
					.map((id) => achievements.find((a) => a.id === id))
					.filter(Boolean)
					.map((a) => `<li>${achIcon(a.icon, 14)} ${esc(a.title)}</li>`)
					.join('')}</ul>`
			: '';
		const secs = Math.round(activeMs / 1000);
		const time = secs >= 60 ? `${fa(Math.floor(secs / 60))} دقیقه${secs % 60 ? ` و ${fa(secs % 60)} ثانیه` : ''}` : `${fa(secs)} ثانیه`;
		const near = !isBest && best > 0 ? `<div class="gx-bar" role="img" aria-label="${fa(final)} از رکورد ${fa(best)}"><i style="--p:${Math.min(1, final / best).toFixed(3)}"></i></div><p class="game-screen__gap">${final === best ? 'درست هم‌اندازه رکوردت!' : `${fa(best - final)} امتیاز تا رکوردت`}</p>` : '';
		const chHtml = challenge ? `<p class="gx-ch${final > challenge.score ? ' is-won' : ''}">${final > challenge.score ? `از ${challenge.by ? esc(challenge.by) : 'دوستت'} جلو زدی!` : `${fa(challenge.score - final + 1)} امتیاز دیگر تا جلو زدن از ${challenge.by ? esc(challenge.by) : 'دوستت'}`}</p>` : '';

		screen(`<div class="game-screen gx${isBest && final > 0 ? ' is-best' : ''}">
			<p class="game-screen__kicker">${isBest && final > 0 ? (before > 0 ? 'رکورد تازه!' : 'اولین رکورد تو') : 'پایان بازی'}</p>
			<p class="game-screen__score" data-count>${fa(final)}</p>
			${near}
			${chHtml}
			${meta.summary ? `<p class="game-screen__text">${esc(meta.summary)}</p>` : ''}
			<dl class="gx-stats"><div><dt>رکورد تو</dt><dd>${fa(best)}</dd></div><div data-rank hidden><dt>رتبه</dt><dd></dd></div><div><dt>زمان</dt><dd>${time}</dd></div></dl>
			${achHtml}
			${
				needsNick
					? `<form class="game-nick" data-nick-form novalidate>
						<label for="game-nick-${gameId}" class="game-nick__label">اسمت در جدول برترین‌ها چه باشد؟</label>
						<div class="game-nick__row">
							<input id="game-nick-${gameId}" name="nickname" maxlength="24" autocomplete="nickname" required value="${esc(rest.userName)}" placeholder="مثلاً: کدنویس شب" class="game-nick__input" data-autofocus>
							<input type="text" name="website" tabindex="-1" autocomplete="off" class="game-hp" aria-hidden="true">
							<button type="submit" class="game-btn game-btn--primary">ثبت امتیاز</button>
						</div>
					</form>`
					: ''
			}
			<div class="game-screen__actions">${overActions(needsNick)}</div>
			<p class="game-screen__status" data-submit-status aria-live="polite"></p>
			${endExtras()}
			${acctNudge((isBest && before > 0) || runAch.length > 0)}
			<div data-kmpr-slot="game-over"></div>
			<p class="game-screen__keys" aria-hidden="true">Enter = دوباره${api._matchUI ? ' · M = تغییر حالت' : ''}</p>
		</div>`);
		overlay.scrollTop = 0;
		countUp(overlay.querySelector('[data-count]'), final);

		if (!canSubmit) return;
		const payload = {
			game: gameId,
			engine,
			player_id: p.id,
			score: final,
			duration_ms: Math.round(activeMs),
			meta: { ...meta, summary: undefined, achievements: runAch },
		};
		if (needsNick) {
			const form = overlay.querySelector('[data-nick-form]');
			form.addEventListener('submit', (e) => {
				e.preventDefault();
				const nick = form.nickname.value.trim().slice(0, 24);
				if (!nick) {
					form.nickname.focus();
					return;
				}
				const go = form.querySelector('[type=submit]');
				go.disabled = true;
				claimName(nick).then((r) => {
					go.disabled = false;
					if (!r.ok) {
						let box = form.querySelector('.game-nick__free');
						if (!box) form.append((box = Object.assign(document.createElement('div'), { className: 'game-nick__free' })));
						box.innerHTML = `<p role="alert">${esc(r.message)}</p>${freeNamesHtml(r.suggest)}`;
						return;
					}
					renderStats(engine, achievements);
					form.remove();
					submit({ ...payload, nickname: store.player.nickname, website: form.website.value });
				});
			});
			form.addEventListener('click', (e) => {
				const b = e.target.closest('[data-nick]');
				if (!b) return;
				form.nickname.value = b.dataset.nick;
				form.requestSubmit();
			});
		} else {
			submit({ ...payload, nickname: p.nickname });
		}
	};

	const submit = async (payload) => {
		const status = () => overlay.querySelector('[data-submit-status]');
		const say = (t, tone = '') => {
			const s = status();
			if (s) {
				s.textContent = t;
				s.dataset.tone = tone;
			}
		};
		if (LOCAL_ONLY) {
			say('رکوردت روی همین دستگاه ذخیره شد.', 'ok');
			return;
		}
		say('در حال ثبت امتیاز…');
		const run = await tokenP;
		if (!run || !run.ok) {
			say(`${run && run.code === 'rate' ? 'بازی‌های زیادی پشت‌سرهم شروع شد' : 'ارتباط با سرور برقرار نشد'}؛ امتیاز فقط روی همین دستگاه ذخیره شد.`, 'warn');
			return;
		}
		try {
			const res = await rest.submit({ ...payload, token: run.token });
			if (res && res.ok) {
				if (res.stored === false) {
					if (res.local) say('رکوردت روی همین دستگاه ذخیره شد.', 'ok');
					return;
				}
				say('امتیازت در جدول ثبت شد.', 'ok');
				const rk = res.rank && overlay.querySelector('[data-rank]');
				if (rk) {
					rk.hidden = false;
					rk.querySelector('dd').textContent = fa(res.rank);
				}
				const lb = leaderboards.get(gameId);
				lb && lb.set(res.rows);
				if (res.best) store.merge(engine, { best: res.best });
				sync();
			} else {
				say((res && res.message) || 'ثبت امتیاز ناموفق بود.', 'warn');
			}
		} catch (e) {
			say('ارتباط با سرور برقرار نشد.', 'warn');
		}
	};

	/* --- Server sync of personal stats --- */
	const sync = async () => {
		try {
			const res = await rest.player(store.player.id);
			if (!res || !res.ok) return;
			if (res.player) store.set('hash', res.player);
			if (!store.player.nickname && res.nickname) store.set('nickname', res.nickname);
			if (res.profile) {
				if (!store.player.avatar && res.profile.avatar) store.set('avatar', res.profile.avatar);
				store.set('xp', res.profile.xp);
				store.set('level', res.profile.level);
			}
			(res.games || []).forEach((g) => g.engine && store.merge(g.engine, g));
			renderStats(engine, achievements);
			updateBest();
		} catch (e) {
			/* offline is fine */
		}
	};

	/* --- Controls --- */
	const setPauseBtn = () => {
		const b = btn('pause');
		if (!b) return;
		const running = state === 'running';
		// Hidden until a game is running (a dead ▶ before «شروع» reads as a second start button).
		b.hidden = !!(inst && inst.noAutoPause) || !(state === 'running' || state === 'paused');
		b.disabled = b.hidden;
		setIcon(b, running ? ICONS.pause : ICONS.play);
		const cap = b.querySelector('.gnav__t');
		if (cap) cap.textContent = running ? 'توقف' : 'ادامه';
		b.setAttribute('aria-label', running ? 'توقف بازی' : 'ادامه بازی');
	};
	const setSoundBtn = () => {
		const b = btn('sound');
		if (!b) return;
		setIcon(b, sound.on ? ICONS.soundOn : ICONS.soundOff);
		b.setAttribute('aria-pressed', String(sound.on));
		b.setAttribute('aria-label', sound.on ? 'قطع صدا' : 'روشن کردن صدا');
	};

	const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
	const isFs = () => fsElement() === frame || frame.classList.contains('is-pseudo-fs');
	const setFsBtn = () => {
		const b = btn('fullscreen');
		const x = btn('exit');
		if (x) x.hidden = !document.documentElement.classList.contains('game-focus');
		if (!b) return;
		setIcon(b, isFs() ? ICONS.shrink : ICONS.expand);
		b.setAttribute('aria-label', isFs() ? 'خروج از تمام صفحه' : 'تمام صفحه');
		root.classList.toggle('is-fullscreen', isFs());
	};
	const toggleFs = async () => {
		if (isFs()) {
			if (fsElement()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
			frame.classList.remove('is-pseudo-fs');
			document.documentElement.classList.remove('game-lock');
		} else if (frame.requestFullscreen || frame.webkitRequestFullscreen) {
			try {
				await (frame.requestFullscreen || frame.webkitRequestFullscreen).call(frame, { navigationUI: 'hide' });
			} catch (e) {
				frame.classList.add('is-pseudo-fs');
				document.documentElement.classList.add('game-lock');
			}
		} else {
			frame.classList.add('is-pseudo-fs');
			document.documentElement.classList.add('game-lock');
		}
		setFsBtn();
	};

	root.addEventListener('click', (e) => {
		const later = e.target.closest('[data-acct-later]');
		if (later) {
			try {
				localStorage.setItem('kmpr_acct_nudge', JSON.stringify({ later: Date.now(), day: new Date().toLocaleDateString('en-CA') }));
			} catch (err) {
				/* ignore */
			}
			later.closest('.game-acct')?.remove();
			return;
		}
		const b = e.target.closest('[data-act]');
		if (!b || !root.contains(b)) return;
		const act = b.dataset.act;
		if (act === 'play') play();
		else if (act === 'again') {
			snapWrite(engine, null);
			if (currentMode && currentMode.type !== 'online') play({ mode: currentMode });
			else play();
		} else if (act === 'harder') {
			snapWrite(engine, null);
			play({ mode: { ...(currentMode || { type: 'ai' }), level: b.dataset.level } });
		} else if (act === 'share') shareScore();
		else if (act === 'menu') state === 'over' ? play() : null;
		else if (act === 'resume') resume();
		else if (act === 'fresh') {
			// «بازی تازه» beside «ادامه بازی»: a match asks in its own chooser before it replaces the running one
			if (!api._matchUI) return void play();
			resume();
			api._matchUI.open();
		}
		else if (act === 'pause') state === 'running' ? pause() : resume();
		else if (act === 'restart') {
			// Fresh game in the same mode. A match in progress asks first; an online one goes through its chooser, which asks too.
			if (matchKit() && inRound()) {
				if (currentMode.type === 'online') return void matchKit().open();
				if (state === 'running') pause();
				return void askRestart();
			}
			snapWrite(engine, null);
			if (inst && inst.noAutoPause && currentMode && currentMode.type !== 'online') play({ mode: currentMode });
			else play();
		} else if (act === 'mode') {
			// Match engines: open the chooser over the running game (it asks before replacing it).
			if (state === 'over' && api._matchUI) {
				backToMenu();
				return;
			}
			if (api._matchUI) {
				api._matchUI.open();
				return;
			}
			snapWrite(engine, null);
			currentMode = null;
			play();
		} else if (act === 'exit') leaveFocus(); else if (act === 'sound') {
			sound.set(!sound.on);
			store.set('sound', sound.on);
			setSoundBtn();
			sound.play('click');
			window.dispatchEvent(new CustomEvent('kmpr:sound-changed'));
		} else if (act === 'fullscreen') toggleFs();
	});

	// End screen → mode menu. The menu lives in the stage, under the overlay, so start a fresh (menu) run.
	function backToMenu() {
		snapWrite(engine, null);
		currentMode = null;
		play();
	}

	document.addEventListener('keydown', (e) => {
		if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]') && e.key !== 'Escape') return;
		if (!root.contains(document.activeElement) && document.activeElement !== document.body) return;
		if (e.key === 'Escape' && focused && !document.querySelector('dialog[open]')) {
			e.preventDefault();
			leaveFocus();
			return;
		}
		if (state === 'over' && (e.key === 'm' || e.key === 'M' || e.key === 'ن') && api._matchUI) {
			e.preventDefault();
			backToMenu();
			return;
		}
		if (inst && inst.noAutoPause) return;
		if (e.key === 'Escape' || e.key === 'p' || e.key === 'P' || e.key === 'پ') {
			if (state === 'running') {
				e.preventDefault();
				pause();
			} else if (state === 'paused' && e.key !== 'Escape') resume();
			else if (e.key === 'Escape' && frame.classList.contains('is-pseudo-fs')) toggleFs();
		}
	});

	document.addEventListener('fullscreenchange', setFsBtn);
	document.addEventListener('webkitfullscreenchange', setFsBtn);
	// Auto-pause (turn-based/online engines opt out with inst.noAutoPause).
	const autoPause = () => !(inst && inst.noAutoPause) && pause();
	document.addEventListener('visibilitychange', () => document.hidden && autoPause());
	window.addEventListener('blur', autoPause);
	if ('IntersectionObserver' in window) {
		new IntersectionObserver(
			(entries) => entries.forEach((en) => !en.isIntersecting && !isFs() && autoPause()),
			{ threshold: 0.25 }
		).observe(frame);
	}

	// Game picker / guide open on top of the game: hold an arcade run meanwhile.
	document.addEventListener('click', (e) => e.target.closest('[data-gh-switch], [data-gh-how]') && autoPause());

	// Global sound toggle in the Game Center header.
	window.addEventListener('kmpr:sound', (e) => {
		sound.set(!!e.detail);
		setSoundBtn();
	});

	// Initial UI
	setPauseBtn();
	setSoundBtn();
	setFsBtn();
	updateBest();
	renderStats(engine, achievements);
	document.querySelectorAll(`[data-leaderboard][data-game-id="${gameId}"]`).forEach(bindLeaderboard);
	sync();
	// Engines may draw an attract-mode frame behind the start screen.
	ensureInst();
	const kitOf = () => api._matchUI || api._duel; // `_duel`: a game whose duel is only one of its parts («بدلکار»)
	// Invite links: ?room=CODE → jump straight into the online room.
	const roomCode = new URLSearchParams(window.location.search).get('room');
	const snap = snapRead(engine);
	if (roomCode && CATALOG[engine] && CATALOG[engine].online) {
		play({ join: roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) });
	} else if (new URLSearchParams(window.location.search).get('create') && CATALOG[engine] && CATALOG[engine].online) {
		// From the hub lobby «ساخت اتاق»: open the game and create a private room right away.
		history.replaceState(history.state, '', window.location.pathname); // before play(): it adds the entry «back» returns from
		play();
		setTimeout(() => kitOf() && kitOf().create && kitOf().create(), 60);
	} else if (new URLSearchParams(window.location.search).get('find') && CATALOG[engine] && CATALOG[engine].online) {
		// Lobby «حریف پیدا کن»: open the game and look for an opponent right away.
		history.replaceState(history.state, '', window.location.pathname); // before play(): it adds the entry «back» returns from
		play();
		setTimeout(() => kitOf() && (kitOf().quick || kitOf().open)(), 60);
	} else if (snap && (snap.data || snap.mode)) {
		restoreSnap(snap);
	}

	return {
		play,
		pause,
		resume,
		get state() {
			return state;
		},
		destroy() {
			inst && inst.destroy();
			if (mod.destroy) mod.destroy();
		},
		_startScreen: startScreen,
	};
}

