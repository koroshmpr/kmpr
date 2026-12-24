/**
 * Secret game of the hub: «بادیگارد بیبو». He puts his headphones on and strolls through the city with his head in the clouds;
 * the player is his bodyguard, with one hand, and he takes it for teasing. At the end of a level he turns round, sees what was
 * done for him and is a friend, until the next morning. Five levels and an endless walk. Opened by lib/secrets.js.
 * Rules: run.js · levels and lines: story.js · places: world.js · layers: view.js · he himself: bibo.js · sound: sound.js.
 */
import { fa, h, listeners, reducedMotion } from '../lib/util.js';
import { createLoop } from '../lib/canvas.js';
import { bibo, SAYS } from './bibo.js';
import { run } from './run.js';
import { sound } from './sound.js';
import { svg } from './sprites.js';
import { ENDLESS, NAMES } from './story.js';
import { view } from './view.js';

const BEST = 'kmpr_gapo_guard'; // one number: the best score of all modes (the hub shows it)
const STORY = 'kmpr_gapo_story'; // { open: levels unlocked, done, seen: hazards met, far: longest endless walk, walked: endless tried }
const MUTE = 'kmpr_gapo_mute';
const V = 2; // raise when gapo-guard.css changes
const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
const best = (n) => { if (n !== undefined) write(BEST, n); return Number(read(BEST)) || 0; };
const story = () => { let o = {}; try { o = JSON.parse(read(STORY)) || {}; } catch (e) { /* starts anew */ } return { open: Math.min(5, Math.max(1, Number(o.open) || 1)), done: !!o.done, seen: Array.isArray(o.seen) ? o.seen : [], far: Number(o.far) || 0, walked: !!o.walked }; };

const files = () => { const css = document.querySelector('link[href*="/css/games.css"]'), js = document.querySelector('script[src*="/js/games/"]'), at = css ? css.href.replace(/\/css\/games\.css.*$/, '') : js ? js.src.replace(/\/js\/games\/.*$/, '') : ''; return at; };
/** The game's own stylesheet, fetched only when somebody finds the game. */
function style() {
	if (document.querySelector('link[data-gg]')) return Promise.resolve();
	const at = files();
	if (!at) return Promise.resolve();
	const l = document.createElement('link');
	l.rel = 'stylesheet';
	l.dataset.gg = '';
	l.href = `${at}/css/games/gapo-guard.css?gg=${V}`;
	return new Promise((ok) => { l.onload = l.onerror = ok; setTimeout(ok, 4000); document.head.append(l); });
}
const ICON = {
	x: '<svg viewBox="0 0 7 7" width="21" height="21" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M0 0h2v1h1v1h1V1h1V0h2v2H6v1H5v1h1v1h1v2H5V6H4V5H3v1H2v1H0V5h1V4h1V3H1V2H0z"/></svg>',
	snd: '<svg viewBox="0 0 11 9" width="27" height="22" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M0 3h2v3H0zM2 2h1v5H2zM3 1h1v7H3zM4 0h1v9H4z"/><path class="is-on" fill="currentColor" d="M6 3h1v3H6zM8 2h1v5H8zM10 1h1v7h-1z"/><path class="is-off" fill="currentColor" d="M6 2h1v1H6zM7 3h1v1H7zM8 4h1v1H8zM9 5h1v1H9zM10 6h1v1h-1zM10 2h1v1h-1zM9 3h1v1H9zM7 5h1v1H7zM6 6h1v1H6z"/></svg>',
	lock: '<svg viewBox="0 0 7 8" width="17" height="20" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M2 0h3v1h1v2h1v5H0V3h1V1h1zM2 1v2h3V1zM3 5v2h1V5z" fill-rule="evenodd"/></svg>',
};

let opened = null;
/** report({ stage, score }): called once for a finished level and once for a run that ended; stage 0…5 levels, 6 once the endless walk was tried. */
export async function open({ onClose, report } = {}) {
	if (opened) return opened;
	const before = document.activeElement, root = document.documentElement;
	const d = h(`<dialog class="gg is-menu" dir="rtl" aria-label="بادیگارد بیبو">
		<div class="gg-stage" role="img" aria-label="بیبو با هدفونش راه می‌رود و تو مراقبش هستی" tabindex="0"><div class="gg-bibo"></div></div>
		<div class="gg-top"><div class="gg-hearts" role="img"></div><p class="gg-num"></p><div class="gg-btns"><button type="button" class="gg-i gg-mute" aria-pressed="false">${ICON.snd}</button><button type="button" class="gg-i gg-x" aria-label="بستن">${ICON.x}</button></div></div>
		<p class="gg-line" aria-live="polite" hidden></p>
		<section class="gg-menu"><h2>بادیگارد بیبو</h2><p>بیبو با هدفونش راه می‌رود و حواسش به هیچ‌چیز نیست. تو مراقبش باش.</p><div class="gg-levels" role="group" aria-label="مرحله‌ها"></div><div class="gg-row"><button type="button" class="gg-b is-main" data-story></button><button type="button" class="gg-b" data-endless><span>بی‌پایان</span><small></small></button></div></section>
		<button type="button" class="gg-wait" hidden>ادامه</button>
		<section class="gg-end" hidden><h2></h2><p class="gg-sum"></p><p class="gg-best"></p><div class="gg-row"><button type="button" class="gg-b is-main" data-again></button><button type="button" class="gg-b" data-leave></button></div></section>
	</dialog>`);
	const $ = (q) => d.querySelector(q), stage = $('.gg-stage');
	const fine = matchMedia('(hover: hover) and (pointer: fine)').matches, calm = reducedMotion(), ev = listeners();
	const mute = read(MUTE), snd = sound(mute === null ? read('kmpr_hub_music') !== '0' : mute !== '1', `${files()}/audio/bibo/`);
	opened = d;
	await style();
	if (opened !== d) return null;
	document.body.append(d);
	const old = [root.style.overflow, root.style.paddingRight], bar = innerWidth - root.clientWidth;
	root.style.overflow = 'hidden';
	if (bar > 0) root.style.paddingRight = bar + 'px';
	d.showModal();
	const him = bibo($('.gg-bibo'), { snd, calm }), scene = view(stage);
	him.cone(true);

	let game = null, level = 0, shown = '', menuX = 0, menuB = 0, lastB = 0, idle = 0, told = false, was = 0, top = false;
	const anchor = () => Math.round(scene.w * (game || scene.w < 260 ? (scene.w < 260 ? 0.23 : 0.25) : 0.25));
	const hearts = (n, max = 3) => { const el = $('.gg-hearts'); el.innerHTML = Array.from({ length: max }, (_, i) => `<span class="${i < n ? '' : 'is-off'}">${svg('heart', 24)}</span>`).join(''); el.setAttribute('aria-label', `${fa(n)} قلب`); };
	const score = () => {
		const r = game.result(), t = level === ENDLESS ? r.m + '|' + r.saved : Math.floor(game.progress() * 100) + '';
		if (t === shown) return;
		shown = t;
		if (level === ENDLESS) { $('[data-m]').textContent = fa(r.m); $('[data-s]').textContent = fa(r.saved); } else $('.gg-num span').style.transform = `scaleX(${t / 100})`;
	};
	const place = () => (game ? game.s.place % 5 : Math.min(4, story().open - 1));
	const fit = () => {
		const w = d.clientWidth, H = d.clientHeight;
		if (!w || !H) return;
		scene.size(w, H, Math.min(devicePixelRatio || 1, 3));
		scene.need(place());
		him.size(scene.k, scene.g);
		if (game) { game.size(anchor(), Math.max(8, 20 / scene.k)); game.draw(); } else drawMenu();
	};
	const drawMenu = () => { him.place(anchor()); scene.clear(); scene.move(menuX, place(), place(), 1, 0); };

	const menu = () => {
		const p = story();
		game = null;
		d.kmprDebug = null;
		snd.music(-1);
		snd.rain(0);
		scene.dark.classList.remove('is-on');
		d.classList.add('is-menu');
		d.classList.remove('is-over');
		$('.gg-end').hidden = $('.gg-line').hidden = $('.gg-wait').hidden = true;
		$('.gg-menu').hidden = false;
		$('.gg-levels').innerHTML = NAMES.map((n, i) => { const ok = i < p.open; return `<button type="button" data-level="${i}" class="${i < p.open - (p.done ? 0 : 1) ? 'is-done' : ''}"${ok ? '' : ' disabled'} aria-label="مرحله ${fa(i + 1)}: ${ok ? n : 'قفل'}">${ok ? fa(i + 1) : ICON.lock}</button>`; }).join('');
		$('[data-story]').textContent = p.done ? 'از اول' : p.open > 1 ? `مرحله ${fa(p.open)}` : 'شروع';
		$('[data-endless] small').textContent = p.far ? `رکورد ${fa(p.far)} متر` : 'با یک قلب';
		him.quiet(); him.blink(false); him.shiftY(0); him.slide(0); him.cone(true); him.tempo(110); him.walk(); him.happy();
		menuB = 0; lastB = 0;
		fit();
		$('[data-story]').focus({ preventScroll: true });
	};
	const begin = (i) => {
		level = i;
		told = top = false;
		was = best();
		const p = story();
		if (i === ENDLESS && !p.walked) { p.walked = true; write(STORY, JSON.stringify(p)); }
		him.quiet(); him.blink(false); him.shiftY(0); him.slide(0);
		snd.music(-1);
		snd.rain(0);
		snd.load(i);
		scene.dark.classList.remove('is-on');
		d.classList.remove('is-menu', 'is-over', 'is-end');
		$('.gg-menu').hidden = $('.gg-end').hidden = $('.gg-line').hidden = $('.gg-wait').hidden = true;
		$('.gg-num').innerHTML = i === ENDLESS ? '<b data-m>۰</b> متر<i></i><b data-s>۰</b> نجات' : `مرحله <b>${fa(i + 1)}</b><em><span></span></em>`;
		shown = '';
		game = run({ level: i, view: scene, him, snd, calm, fine, seen: p.seen, on: {
			hearts: (n) => hearts(n, i === ENDLESS ? 1 : 3), score,
			line(t) { const el = $('.gg-line'); el.hidden = !t; el.textContent = t; },
			end(how) { if (how === 'soon') { d.classList.add('is-end'); keep(true); if (i < 4) snd.load(i + 1); } else finish(how); },
		} });
		d.kmprDebug = game;
		hearts(game.s.hearts, game.s.max);
		score();
		fit();
		stage.focus({ preventScroll: true });
		if (!loop.running) loop.start();
	};
	/** Progress is written as soon as the level is won, not when its last scene is over. */
	const keep = (won) => {
		const p = story(), r = game.result();
		p.seen = [...new Set([...p.seen, ...game.seen()])];
		if (won) { p.open = Math.max(p.open, Math.min(5, level + 2)); if (level === 4) p.done = true; }
		if (level === ENDLESS) p.far = Math.max(p.far, r.m);
		write(STORY, JSON.stringify(p));
		top = r.score > was;
		if (top) best(r.score);
		if (told) return;
		told = true;
		try { Promise.resolve(report && report({ stage: p.walked ? 6 : p.done ? 5 : p.open - 1, score: best() })).catch(() => {}); } catch (e) { /* the game does not care */ }
	};
	const finish = (how) => {
		const r = game.result(), E = level === ENDLESS, won = how === 'won', far = story().far;
		if (!won) keep(false);
		$('.gg-end h2').textContent = won ? (level === 4 ? 'رفیق تا فردا صبح' : 'حالا رفیقید') : E ? 'بیبو برگشت خانه' : 'بیبو قهر کرد';
		$('.gg-sum').innerHTML = won ? `<b>${fa(r.saved)}</b> بار نجاتش دادی. امتیاز: <b>${fa(r.score)}</b>` : `<b>${fa(r.m)}</b> متر راه رفت و <b>${fa(r.saved)}</b> بار نجاتش دادی.`;
		$('.gg-best').textContent = E ? (r.m > far ? 'رکورد تازه! بیبو می‌گوید کار خودش بوده.' : `دورترین راه: ${fa(far)} متر`) : top ? 'بهترین امتیازت تا حالا!' : `بهترین امتیاز: ${fa(was)}`;
		$('[data-again]').textContent = won ? (level === 4 ? 'بی‌پایان' : 'مرحله بعد') : 'یک بار دیگر';
		$('[data-again]').dataset.go = won ? (level === 4 ? ENDLESS : level + 1) : level;
		$('[data-leave]').textContent = 'صفحه اول';
		$('.gg-end').classList.toggle('is-won', won);
		d.classList.add('is-over');
		$('.gg-end').hidden = false;
		$('[data-again]').focus({ preventScroll: true });
	};

	// frames come at uneven moments, the picture is shown at even ones: every step is a whole number of screen refreshes
	const gaps = [];
	let ref = 1 / 60, carry = 0;
	const even = (dt) => {
		if (dt > 0.003 && dt < 0.04) { gaps.push(dt); if (gaps.length > 40) gaps.shift(); if (gaps.length > 12 && gaps.length % 4 === 0) ref = [...gaps].sort((a, b) => a - b)[gaps.length >> 1]; }
		const n = Math.max(1, Math.round(dt / ref));
		carry += dt - n * ref;
		const fix = Math.max(-0.05, Math.min(0.05, carry / ref)) * ref;
		carry = Math.max(-0.1, Math.min(0.1, carry - fix));
		return Math.min(0.05, n * ref + fix);
	};
	const loop = createLoop((raw) => {
		const dt = even(raw);
		if (game) { game.step(dt); if (game) game.draw(); return; }
		// the start screen: he walks and dances behind it
		menuB += (dt * 110) / 60;
		if (!calm) menuX += dt * 34;
		if (Math.floor(menuB) !== lastB) him.beat((lastB = Math.floor(menuB)));
		drawMenu();
	});
	const pause = () => { if (!loop.running) return; loop.stop(); snd.hush(); d.classList.add('is-still'); if (game) { game.release(); if (!game.s.cards) $('.gg-wait').hidden = false; } };
	const resume = () => { if (loop.running || document.hidden) return; $('.gg-wait').hidden = true; d.classList.remove('is-still'); snd.wake(); loop.start(); if (game && !game.s.cards) stage.focus({ preventScroll: true }); };
	const close = () => {
		if (opened !== d) return;
		opened = null;
		if (game && !told && game.result().score > 0) keep(false);
		clearTimeout(idle);
		loop.stop();
		scene.stop();
		snd.end();
		him.end();
		ev.off();
		ro.disconnect();
		d.close();
		d.remove();
		[root.style.overflow, root.style.paddingRight] = old;
		if (before && before.isConnected && before.focus) before.focus({ preventScroll: true });
		if (onClose) onClose();
	};
	const label = () => { const b = $('.gg-mute'); b.setAttribute('aria-pressed', String(!snd.on)); b.setAttribute('aria-label', snd.on ? 'بی‌صدا کردن بازی' : 'روشن کردن صدا'); };

	const at = (e) => [e.pointerId, e.clientX / scene.k, e.clientY / scene.k, e.pointerType === 'mouse'];
	ev.on(stage, 'pointerdown', (e) => { if (e.button) return; e.preventDefault(); if (!loop.running) return resume(); if (!game) return; stage.focus({ preventScroll: true }); try { stage.setPointerCapture(e.pointerId); } catch (x) { /* gone already */ } game.down(...at(e)); });
	ev.on(stage, 'pointermove', (e) => game && game.move(...at(e)));
	ev.on(stage, 'pointerup', (e) => game && game.up(e.pointerId));
	ev.on(stage, 'pointercancel', (e) => game && game.up(e.pointerId));
	ev.on(stage, 'pointerleave', () => game && game.leave());
	ev.on(stage, 'contextmenu', (e) => e.preventDefault());
	const KEY = { Digit1: 1, Numpad1: 1, Digit2: 2, Numpad2: 2, Digit3: 3, Numpad3: 3 };
	ev.on(d, 'keydown', (e) => { if (!game) return; if ((e.code === 'Enter' || e.code === 'Space') && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat) game.hurry(); return; } if (!(e.code in KEY)) return; e.preventDefault(); if (e.repeat) return; if (!loop.running) return resume(); game.key(KEY[e.code], true); });
	ev.on(d, 'keyup', (e) => { if (game && KEY[e.code] === 2) game.key(2, false); });
	ev.on(d, 'cancel', (e) => { e.preventDefault(); close(); });
	ev.on($('.gg-x'), 'click', close);
	ev.on($('.gg-mute'), 'click', () => { snd.set(!snd.on); write(MUTE, snd.on ? '0' : '1'); label(); if (game) stage.focus({ preventScroll: true }); });
	ev.on($('.gg-levels'), 'click', (e) => { const b = e.target.closest('[data-level]'); if (b && !b.disabled) begin(Number(b.dataset.level)); });
	ev.on($('[data-story]'), 'click', () => { const p = story(); begin(p.done ? 0 : p.open - 1); });
	ev.on($('[data-endless]'), 'click', () => begin(ENDLESS));
	ev.on($('[data-leave]'), 'click', menu);
	ev.on($('[data-again]'), 'click', () => begin(Number($('[data-again]').dataset.go)));
	ev.on($('.gg-wait'), 'click', resume);
	ev.on(document, 'visibilitychange', () => { if (document.hidden) pause(); else if (!game || game.s.cards) resume(); });
	const ro = new ResizeObserver(fit);
	d.kmprSound = snd;
	d.kmprBibo = him;
	label();
	menu();
	ro.observe(d);
	loop.start();
	// his voice and the noises, made in small pieces while the start screen is up
	idle = setTimeout(() => snd.warm(SAYS, ['flip', 'body', 'wood', 'squish', 'splash', 'hit', 'growl', 'n_wood', 'n_glass', 'coin', 'level']), 500);
	return d;
}
