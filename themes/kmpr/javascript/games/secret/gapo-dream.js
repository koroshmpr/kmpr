/**
 * Second secret game: «خواب بیبو». You are in his dream. He walks in his sleep and the player turns the whole world by quarter
 * turns, so a wall becomes the floor, until he drops onto his pillow without waking. Twelve levels and one a day.
 * Rules and solver: dream/rules.js · levels: dream/levels.js · level of the day: dream/make.js · picture: dream/view.js ·
 * he himself, sound and the frame around it are those of the first game (bibo.js, sound.js, shell.js). Opened by lib/secrets.js.
 */
import { fa, h, listeners, reducedMotion } from '../lib/util.js';
import { PHRASE } from '../lib/gapo-tongue.js';
import { createLoop } from '../lib/canvas.js';
import { bibo } from './bibo.js';
import { DREAM } from './playlist.js';
import { base, ICON, loud, MUTE, page, read, styles, write } from './shell.js';
import { sound } from './sound.js';
import { daily, today } from './dream/make.js';
import { LEVELS, WORLDS } from './dream/levels.js';
import { load, snake, turn } from './dream/rules.js';
import { board, film, icon, OLD, sky } from './dream/view.js';

const BEST = 'kmpr_gapo_dream'; // one number: stars of all levels, 0…36 (the hub shows it)
const SAVE = 'kmpr_gapo_dream_p'; // { stars: one number per level, day: last solved day, run: days in a row, met: hint seen }
const DAY = 'day';
const saved = () => { let o = {}; try { o = JSON.parse(read(SAVE)) || {}; } catch (e) { /* starts anew */ } return { stars: LEVELS.map((_, i) => Math.max(0, Math.min(3, Number(Array.isArray(o.stars) && o.stars[i]) || 0))), day: Number(o.day) || 0, run: Number(o.run) || 0, met: !!o.met }; };
const keep = (o) => { write(SAVE, JSON.stringify(o)); write(BEST, o.stars.reduce((a, b) => a + b, 0)); };
const MUMBLE = [['calm', 'mumu'], ['calm', 'moma mumu'], ['ask', 'mumu ma'], ['calm', 'hapo mumu'], ['glad', 'moma lila']];
const CROSS = [['angry', 'raku mumu'], ['angry', 'pe mumu ma'], ...PHRASE.glare];
const WOKE = { alarm: 'ساعت بیدارش کرد!', snake: 'مار خورد به بیبو!', chess: 'مهره او را دید!' };
const ARROW = icon('...KKKKK....|..KKKKKKK...|.KKK...KKK..|.KK.....KK..|.KK...KKKKKK|.......KKKK.|........KK..', 48);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

let opened = null;
/** report({ stage, score }): called when a level is solved; stage = highest solved level, score = all stars. */
export async function open({ onClose, report } = {}) {
	if (opened) return opened;
	const d = h(`<dialog class="gg gd is-menu" dir="rtl" aria-label="خواب بیبو">
		<div class="gg-stage" role="img" aria-label="خواب بیبو: دنیا را بچرخان" tabindex="0"><canvas class="gd-sky"></canvas><div class="gd-clouds" aria-hidden="true"><i>${icon('cloud', 120)}</i><i>${icon('cloud', 84)}</i><i>${icon('cloud', 156)}</i></div><div class="gd-room"></div><div class="gd-bed" aria-hidden="true">${icon('pillow', 0)}</div><div class="gd-old" aria-hidden="true" hidden>${OLD}</div><div class="gd-hand" aria-hidden="true" hidden>${icon('hand', 60)}</div></div>
		<div class="gg-top"><div class="gg-btns"><button type="button" class="gg-i" data-undo aria-label="یک چرخش به عقب"><svg viewBox="0 0 9 8" width="27" height="24" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M3 0h1v1H3zM2 1h2v1H2zM1 2h6v1H1zM2 3h2v1H2zM3 4h1v1H3zM7 3h1v3H7zM3 6h4v1H3z"/></svg></button><button type="button" class="gg-i" data-restart aria-label="از اول مرحله"><svg viewBox="0 0 9 9" width="27" height="27" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M3 0h3v1H3zM1 1h2v1H1zM6 1h1v1H6zM0 3h1v3H0zM0 2h2v1H0zM7 0h2v4H5V3h2zM8 4h1v2H8zM1 6h1v1H1zM7 6h1v1H7zM2 7h5v1H2z"/></svg></button></div><p class="gg-num"></p><div class="gg-btns"><button type="button" class="gg-i gg-mute" aria-pressed="false">${ICON.snd}</button><button type="button" class="gg-i gg-x" aria-label="بستن">${ICON.x}</button></div></div>
		<button type="button" class="gd-turn is-l" data-turn="-1" aria-label="چرخاندن دنیا به چپ">${ARROW}</button><button type="button" class="gd-turn is-r" data-turn="1" aria-label="چرخاندن دنیا به راست">${ARROW}</button>
		<p class="gg-line" aria-live="polite" hidden></p>
		<section class="gg-menu"><h2>خواب بیبو</h2><p>توی خوابش راه می‌رود. دنیا را بچرخان تا به بالشش برسد و بیدار نشود.</p><div class="gg-levels" role="group" aria-label="مرحله‌ها"></div><div class="gg-row"><button type="button" class="gg-b is-main" data-go></button><button type="button" class="gg-b" data-day><span>خواب روز</span><small></small></button></div></section>
		<section class="gg-end is-won" hidden><h2></h2><div class="gd-stars" role="img"></div><p class="gg-sum"></p><p class="gg-best"></p><div class="gg-row"><button type="button" class="gg-b is-main" data-next></button><button type="button" class="gg-b" data-leave>صفحه اول</button></div></section>
	</dialog>`);
	const $ = (q) => d.querySelector(q), stage = $('.gg-stage'), room = $('.gd-room'), bed = $('.gd-bed'), line = $('.gg-line');
	const calm = reducedMotion(), ev = listeners(), snd = sound(loud(), `${base()}/audio/bibo/`);
	opened = d;
	await styles('gapo-guard', 'gapo-dream');
	if (opened !== d) return null;
	const leave = page(d);
	const me = h('<div class="gd-me"><div class="gd-up"><div class="gg-bibo"></div><b class="gd-z" aria-hidden="true"><i>z</i><i>z</i><i>z</i></b></div></div>'), up = me.firstElementChild;
	const him = bibo(me.querySelector('.gg-bibo'), { snd, calm });
	him.tempo(66);

	let L = null, B = null, s = null, no = 0, trail = [], angle = 0, reel = null, t = 0, next = 0, phase = 'menu', timers = [], nap = 0, look = '', w = 0, H = 0, wakes = 0;
	const later = (fn, ms) => { const id = setTimeout(() => { timers = timers.filter((q) => q !== id); fn(); }, ms); timers.push(id); };
	const hush = () => { timers.forEach(clearTimeout); timers = []; clearTimeout(nap); };
	const tell = (x, sec = 0) => { line.hidden = !x; line.textContent = x; clearTimeout(tell.t); if (sec) tell.t = setTimeout(() => (line.hidden = true), sec * 1000); };
	const flip = () => (s && s.f < 0 ? 'scaleX(-1)' : '');
	const sleep = (on, home = false) => { me.classList.toggle('is-asleep', on); me.classList.toggle('is-home', home); };
	/** Rests: stands with shut eyes, and after a while mumbles or nods off on his feet. */
	const rest = () => { him.pose('', { joy: true, how: flip() }); afraid(); clearTimeout(nap); nap = setTimeout(function again() { if (phase !== 'play' || reel) return; if (Math.random() < 0.5) { const [m, q] = pick(MUMBLE); him.bubble(m, q, 700); } else { him.pose('sleep'); sleep(true); } nap = setTimeout(again, 7000); }, 4500); };
	/** The snake is after him: with its head two squares away he shivers. */
	const afraid = () => { const n = L.n, a = L.long && !reel ? snake(L, s.t)[0] : -1; me.classList.toggle('is-afraid', a >= 0 && Math.abs((a % n) - (s.at % n)) + Math.abs(Math.floor(a / n) - Math.floor(s.at / n)) <= 2); };
	const count = () => { $('.gg-num').innerHTML = no === DAY ? `<b>خواب روز</b><small>${fa(trail.length)} چرخش، کمترین ${fa(L.def.par)}</small>` : `<b>مرحله ${fa(no + 1)}</b><small>${fa(trail.length)} چرخش، کمترین ${fa(L.def.par)}</small>`; $('[data-undo]').disabled = $('[data-restart]').disabled = !trail.length; };

	const fit = () => {
		if (d.clientWidth === w && d.clientHeight === H && !fit.force) return;
		w = d.clientWidth; H = d.clientHeight; fit.force = false;
		if (!w || !H) return;
		sky($('.gd-sky'), w, H, look || 'room');
		const wide = w > H, low = H < 480, top = 60, side = wide ? Math.min(H - top - (low ? 10 : 76), w - 200) : Math.min(w - 20, H - top - 190), c = B ? (B.size(Math.min(side, 640)), B.cell) : 0;
		if (B) { const S = c * L.n, y = wide ? top + (H - top - (low ? 10 : 76) - S) / 2 : top + Math.max(8, (H - top - 170 - S) / 2); room.style.transform = `translate(${Math.round((w - S) / 2)}px,${Math.round(y)}px)`; d.style.setProperty('--by', `${Math.round(y + S)}px`); d.style.setProperty('--bw', `${S}px`); }
		grow();
		if (B && s && !reel) B.move([s.at % L.n, Math.floor(s.at / L.n)]);
	};
	/** His size: a little less than a square, or big on his pillow. */
	const grow = () => { const c = me.parentElement === bed ? bed.clientWidth * 0.62 : B ? B.cell : 40; me.style.width = me.style.height = c + 'px'; const k = (c * 0.92) / 20; him.size(k, c / k - 1); him.place(c / 2 / k); };
	const paint = (world) => { if (look === world) return; look = world; d.dataset.world = world; fit.force = true; };
	const drop = () => { hush(); me.classList.remove('is-afraid'); $('.gd-old').hidden = true; him.quiet(); sleep(false); reel = null; next = 0; loop.stop(); if (B) { me.remove(); B.remove(); B = null; } $('.gg-end').hidden = true; d.classList.remove('is-over', 'is-end', 'is-up'); $('.gd-hand').hidden = true; tell(''); };
	const toBed = (face = 'sleep') => { bed.append(me); up.style.transform = ''; me.style.transform = ''; grow(); him.pose(face); sleep(face === 'sleep'); };

	const menu = () => {
		drop();
		phase = 'menu';
		const p = saved(), first = p.stars.indexOf(0), D = today();
		s = null;
		d.classList.add('is-menu');
		$('.gg-menu').hidden = false;
		$('.gg-levels').innerHTML = LEVELS.map((_, i) => { const ok = !i || p.stars[i - 1]; return `<button type="button" data-level="${i}" class="${p.stars[i] ? 'is-done' : ''}"${ok ? '' : ' disabled'} aria-label="مرحله ${fa(i + 1)}: ${ok ? `${WORLDS[LEVELS[i].world]}، ${fa(p.stars[i])} ستاره` : 'قفل'}">${ok ? `<span>${fa(i + 1)}</span><em>${[0, 1, 2].map((q) => `<i class="${q < p.stars[i] ? 'is-on' : ''}"></i>`).join('')}</em>` : ICON.lock}</button>`; }).join('');
		$('[data-go]').textContent = first === 0 ? 'شروع' : first < 0 ? 'از اول' : `مرحله ${fa(first + 1)}`;
		$('[data-go]').dataset.go = Math.max(0, first);
		$('[data-day] small').textContent = p.day === D ? `حل شد، زنجیره ${fa(p.run)} روز` : p.run && p.day === D - 1 ? `زنجیره ${fa(p.run)} روز` : 'هر روز یکی تازه';
		paint('room');
		fit();
		toBed();
		$('[data-go]').focus({ preventScroll: true });
	};
	const begin = (i) => {
		drop();
		no = i;
		let def = LEVELS[i], world = def && def.world;
		if (i === DAY) { def = daily(today()); world = def.kinds.find((k) => WORLDS[k]); }
		L = load(def);
		phase = 'play';
		wakes = 0;
		d.classList.remove('is-menu');
		$('.gg-menu').hidden = true;
		B = board(room, me, L, world, calm);
		paint(world);
		fit.force = true;
		s = L.first; trail = []; angle = 0;
		fit();
		B.set(s, 0);
		up.style.transform = '';
		rest();
		count();
		if (def.line) tell(def.line, i ? 6 : 0);
		if (i === DAY) tell('خواب امروز برای همه یکی است.', 4);
		hint();
		stage.focus({ preventScroll: true });
	};
	/** The first level is taught by a hand that swipes the way that helps. */
	const hint = () => { const el = $('.gd-hand'), on = no === 0 && !saved().stars[0] && trail.length < 2 && phase === 'play'; el.hidden = !on; el.dataset.dir = trail.length ? 1 : -1; };

	const go = (dir) => {
		if (phase !== 'play') return;
		if (reel) { next = dir; return; } // one is remembered
		hush();
		him.quiet();
		sleep(false);
		me.classList.remove('is-afraid');
		const path = [], from = s, [q, end] = turn(L, s, dir, path);
		trail.push({ s: from, angle });
		s = q;
		angle += dir * 90;
		count();
		hint();
		tell.t && no !== 0 && tell('');
		him.pose('', { joy: true, how: flip() });
		him.act([`${flip()} rotate(0)`, `${flip()} rotate(${-8 * dir * (flip() ? -1 : 1)}deg)`, `${flip()} rotate(0)`], 380);
		snd.play('flip', 0.12, { rate: 0.55 });
		snd.bend(dir);
		const my = (reel = { path: film(L, from.at, path), i: 0, end, ready: false });
		t = 0;
		if (L.long) later(() => B && reel === my && B.snakeTo(s), calm ? 60 : 190);
		B.turn(dir).then(() => { if (reel !== my) return; my.ready = true; loop.start(); if (path[0] && path[0].how === 'walk') stepping(); });
	};
	const stepping = () => { him.walk(); him.happy(); him.px.style.transform = flip(); };
	const loop = createLoop((dt) => {
		if (!reel || !reel.ready) return;
		t += dt * 1000 * (next ? 2.2 : 1); // somebody is waiting
		const { path: F } = reel;
		while (reel.i < F.seg.length && t >= F.seg[reel.i].t) happen(F.seg[reel.i++].q);
		B.move(F.at(t));
		if (t < F.ms) return;
		loop.stop();
		const { end } = reel;
		reel = null;
		me.classList.remove('is-riding');
		if (end === 'won') return won();
		if (end) return woke(end);
		rest();
		if (next) { const n = next; next = 0; go(n); }
	});
	const happen = (q) => {
		me.classList.toggle('is-riding', q.how === 'ride');
		if (q.how === 'walk') { if (him.mode !== 'walk') stepping(); } else if (q.how === 'fall') { if (him.px.dataset.face !== 'open') him.pose('open', { how: flip() }); } else if (q.how === 'land') { him.pose('', { joy: true, how: flip() }); him.act([`${flip()} scale(1.16,.78)`, `${flip()} scale(1)`], 170); snd.play('body', Math.min(0.16, 0.06 + q.n * 0.02), { rate: 0.8 }); } else if (q.how === 'break') { B.crack(q.k); snd.play('n_wood', 0.1, { rate: 0.7 }); } else if (q.how === 'take') { B.take(q.k); B.watch(s); snd.play('wood', 0.16); } else if (q.how === 'ride') snd.play('flip', 0.1, { rate: 0.4 });
		if (q.how === 'break') B.watch(s);
	};
	const woke = (why) => {
		phase = 'woke';
		wakes++;
		next = 0;
		him.pose('angry');
		if (!calm) him.act(['translateX(0)', 'translateX(-3px)', 'translateX(3px)', 'translateX(-2px)', 'none'], 320);
		snd.play(why === 'alarm' ? 'alarm' : 'body', why === 'alarm' ? 0.07 : 0.16, { rate: 0.8 });
		if (why === 'alarm') me.parentElement.querySelectorAll('.is-clock').forEach((e) => +e.dataset.i === s.at && e.classList.add('is-ringing'));
		const [m, q] = pick(CROSS);
		him.bubble(m, q, 500);
		tell(WOKE[why], 2.2);
		later(restart, 1500);
	};
	const show = (from) => { reel = null; next = 0; loop.stop(); hush(); him.quiet(); sleep(false); d.classList.remove('is-up'); me.classList.remove('is-riding'); room.querySelectorAll('.is-ringing').forEach((e) => e.classList.remove('is-ringing')); phase = 'play'; s = from.s; angle = from.angle; B.set(s, angle); up.style.transform = `rotate(${-angle}deg)`; rest(); count(); hint(); if (!calm) B.root.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 160 }); };
	const undo = () => { if ((phase !== 'play' && phase !== 'woke') || !trail.length) return; const q = trail.pop(); show(q); snd.play('flip', 0.08, { rate: 0.8 }); };
	const restart = () => { if ((phase !== 'play' && phase !== 'woke') || !B) return; trail = []; show({ s: L.first, angle: 0 }); };

	const won = () => {
		phase = 'won';
		const p = saved(), turns = trail.length, near = turns - L.def.par, stars = near <= 0 ? 3 : near <= 2 ? 2 : 1, last = no === LEVELS.length - 1;
		if (no === DAY) { const D = today(); if (p.day !== D) { p.run = p.day === D - 1 ? p.run + 1 : 1; p.day = D; } } else p.stars[no] = Math.max(p.stars[no], stars);
		keep(p);
		if (no !== DAY) try { Promise.resolve(report && report({ stage: p.stars.reduce((a, q, i) => (q ? i + 1 : a), 0), score: p.stars.reduce((a, b) => a + b, 0) })).catch(() => {}); } catch (e) { /* the game does not care */ }
		him.pose('sleep');
		if (!calm) him.act(['translateY(-6px)', 'scale(1.18,.72)', 'none'], 300);
		sleep(true, true);
		snd.play('body', 0.1, { rate: 0.6 });
		snd.play('level', 0.07, { rate: 0.75 });
		tell('');
		$('.gd-hand').hidden = true;
		later(() => (last ? wake(stars, p) : card(stars, p)), last ? 1500 : 1150);
	};
	/** The very end: he wakes up, knows nothing, and looks at us for much too long. */
	const wake = (stars, p) => {
		phase = 'end';
		d.classList.add('is-end');
		toBed('sleep');
		later(() => { $('.gd-old').hidden = false; }, 1200); // something he dreams, for a second
		later(() => { $('.gd-old').hidden = true; him.pose('front'); sleep(false); him.act(['scale(1.1,.85)', 'none'], 240); him.bubble('ask', 'mako lo', 600); tell('بیدار شد. هیچ‌چیز یادش نیست.'); }, 2250);
		later(() => { him.pose('hm'); tell('ولی چرا این‌طور نگاهت می‌کند؟'); }, 5100);
		later(() => him.act(['none', 'rotate(-7deg)', 'rotate(-7deg)', 'none'], 1700, 'ease-in-out'), 6500);
		later(() => card(stars, p), 9000);
		wake.skip = () => { hush(); $('.gd-old').hidden = true; him.quiet(); sleep(false); him.pose('hm'); card(stars, p); };
	};
	const card = (stars, p) => {
		phase = 'card';
		wake.skip = null;
		const day = no === DAY, last = no === LEVELS.length - 1, all = p.stars.reduce((a, b) => a + b, 0);
		tell('');
		$('.gg-end h2').textContent = day ? 'خواب امروز حل شد' : last ? 'صبح بخیر، بیبو' : 'خوابش نپرید';
		$('.gd-stars').innerHTML = [0, 1, 2].map((i) => `<span class="${i < stars ? 'is-on' : ''}" style="--d:${i * 0.12}s">${icon('star', 40)}</span>`).join('');
		$('.gd-stars').setAttribute('aria-label', `${fa(stars)} ستاره`);
		$('.gg-sum').innerHTML = `<b>${fa(trail.length)}</b> چرخش، کمترین <b>${fa(L.def.par)}</b>`;
		$('.gg-best').textContent = day ? `زنجیره: ${fa(p.run)} روز` : `${fa(all)} ستاره از ${fa(36)}`;
		$('[data-next]').textContent = day ? 'یک بار دیگر' : last ? 'خواب روز' : 'خواب بعدی';
		$('[data-next]').dataset.go = day || last ? DAY : no + 1;
		d.classList.add('is-over');
		$('.gg-end').hidden = false;
		$('[data-next]').focus({ preventScroll: true });
	};

	const close = () => {
		if (opened !== d) return;
		opened = null;
		hush();
		clearTimeout(tell.t);
		clearTimeout(warm);
		loop.stop();
		snd.end();
		him.end();
		ev.off();
		ro.disconnect();
		leave();
		if (onClose) onClose();
	};
	const label = () => { const b = $('.gg-mute'); b.setAttribute('aria-pressed', String(!snd.on)); b.setAttribute('aria-label', snd.on ? 'بی‌صدا کردن بازی' : 'روشن کردن صدا'); };
	const to = (b) => begin(b.dataset.go === DAY ? DAY : Number(b.dataset.go));
	let hold = null;
	ev.on(stage, 'pointerdown', (e) => { if (e.button) return; e.preventDefault(); if (wake.skip) return wake.skip(); hold = [e.pointerId, e.clientX, e.clientY]; try { stage.setPointerCapture(e.pointerId); } catch (x) { /* gone already */ } });
	ev.on(stage, 'pointermove', (e) => { if (!hold || hold[0] !== e.pointerId) return; const dx = e.clientX - hold[1], dy = e.clientY - hold[2]; if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.2) { hold = null; go(Math.sign(dx)); } });
	['pointerup', 'pointercancel'].forEach((n) => ev.on(stage, n, () => (hold = null)));
	ev.on(stage, 'contextmenu', (e) => e.preventDefault());
	d.querySelectorAll('[data-turn]').forEach((b) => ev.on(b, 'click', () => go(Number(b.dataset.turn))));
	ev.on($('[data-undo]'), 'click', undo);
	ev.on($('[data-restart]'), 'click', restart);
	ev.on(d, 'keydown', (e) => {
		if (phase === 'menu' || phase === 'card' || e.ctrlKey || e.metaKey || e.altKey) return;
		const f = { ArrowRight: () => go(1), ArrowLeft: () => go(-1), KeyZ: undo, Backspace: undo, KeyR: restart }[e.code];
		if (wake.skip && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); return wake.skip(); }
		if (!f) return;
		e.preventDefault();
		if (!e.repeat) f();
	});
	ev.on(d, 'cancel', (e) => { e.preventDefault(); close(); });
	ev.on($('.gg-x'), 'click', close);
	ev.on($('.gg-mute'), 'click', () => { snd.set(!snd.on); write(MUTE, snd.on ? '0' : '1'); label(); });
	ev.on($('.gg-levels'), 'click', (e) => { const b = e.target.closest('[data-level]'); if (b && !b.disabled) begin(Number(b.dataset.level)); });
	ev.on($('[data-go]'), 'click', (e) => to(e.currentTarget));
	ev.on($('[data-next]'), 'click', (e) => to(e.currentTarget));
	ev.on($('[data-day]'), 'click', () => begin(DAY));
	ev.on($('[data-leave]'), 'click', menu);
	ev.on(document, 'visibilitychange', () => { d.classList.toggle('is-still', document.hidden); if (document.hidden) { snd.hush(); loop.stop(); } else { snd.wake(); if (reel && reel.ready) loop.start(); } });
	const ro = new ResizeObserver(fit);
	d.kmprDebug = { get s() { return s; }, get L() { return L; }, get phase() { return phase; }, get busy() { return !!reel; }, get turns() { return trail.length; }, get wakes() { return wakes; }, get board() { return B; }, go };
	d.kmprSound = snd;
	d.kmprBibo = him;
	label();
	menu();
	ro.observe(d);
	snd.music(DREAM);
	const warm = setTimeout(() => snd.warm([...MUMBLE, ...CROSS, ['ask', 'mako lo']], ['flip', 'body', 'wood', 'n_wood', 'alarm', 'level']), 500);
	return d;
}
