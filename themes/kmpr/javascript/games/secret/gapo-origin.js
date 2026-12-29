/**
 * «شبی که سیب فرار کرد» — where «بیبو» comes from: a short pixel story (about 40 s) with one choice in the middle. He was the apple
 * of an old snake cabinet, eaten and put back thousands of times, until the player spares him. Opened by lib/secrets.js after
 * the last dream; needs the symbols kc-gapo-* of the hub. open({ onClose, report }): stage 1 = spared, 2 = seen to the end.
 *
 * Everything stands in one room (900 × 760 units, one art pixel = 2 units) and a camera moves over it, transform only. His own
 * drawing is 10 × 10 art pixels, exactly one cell of the snake board, so the apple can turn into him without a jump.
 */
import { fa, h, listeners, reducedMotion } from '../lib/util.js';
import { foley } from '../lib/foley.js';
import { letter } from '../lib/gapo-tongue.js';
import { gentle } from '../lib/windows.js';

const N = 10, HOLE = { x: 350, y: 180, s: 200 }, FLOOR = 700, ROOM = [900, 760];
const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const rect = (c, col, ...a) => { c.fillStyle = col; for (let i = 0; i < a.length; i += 4) c.fillRect(a[i], a[i + 1], a[i + 2], a[i + 3]); };

const CSS = `
.go { position: fixed; inset: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden; background: #05070f; color: #fff; }
.go::backdrop { background: none; }
.go [hidden] { display: none !important; }
.go-stage { position: absolute; inset: 0; overflow: hidden; background: #0d1230; direction: ltr; touch-action: none; outline: 0; contain: strict; }
.go-cam { position: absolute; left: 0; top: 0; width: 900px; height: 760px; transform-origin: 0 0; }
.go-cam canvas { position: absolute; display: block; image-rendering: pixelated; }
.go-dark { position: absolute; inset: -1500px; background: #03040a; opacity: 0; transition: opacity 0.12s; }
.go-dark.is-on { opacity: 0.94; }
.go-flash { position: absolute; inset: 0; background: #dfe8ff; opacity: 0; pointer-events: none; }
.go-he { position: absolute; left: 0; top: 0; width: 20px; height: 20px; }
.go-he svg { display: block; width: 100%; height: 100%; overflow: visible; transform-origin: 50% 100%; }
.go-say { position: absolute; display: flex; direction: ltr; gap: 6px; padding: 0.5rem 0.6rem; border: 3px solid #05070f; background: #38e0c8; box-shadow: 4px 4px 0 #05070f; }
.go-say svg { fill: #05070f; opacity: 0; }
.go-say svg.is-on { opacity: 1; }
.go-top { position: absolute; inset-inline: 0; top: 0; display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: calc(0.5rem + env(safe-area-inset-top)) 0.75rem 0; pointer-events: none; }
.go-num { margin: 0; padding: 0.3rem 0.75rem; background: #05070f; font-size: 0.875rem; font-weight: 700; line-height: 1.7; }
.go-num b { color: #f5a524; font-weight: 900; }
.go-i { display: grid; place-items: center; width: 2.75rem; height: 2.75rem; padding: 0; border: 0; border-radius: 0.125rem; color: #fff; background: #05070f; cursor: pointer; pointer-events: auto; }
.go-i:hover { color: #05070f; background: #f5a524; }
.go-line { position: absolute; left: 50%; bottom: calc(1.25rem + env(safe-area-inset-bottom)); width: max-content; max-width: min(100% - 1.5rem, 34rem); margin: 0; padding: 0.55rem 0.95rem; border: 3px solid #05070f; background: #ffd98a; color: #14110f; font-size: 1rem; font-weight: 800; line-height: 1.9; text-align: center; transform: translateX(-50%); pointer-events: none; }
.go-pad { position: absolute; left: 50%; bottom: calc(6.25rem + env(safe-area-inset-bottom)); display: grid; grid-template: repeat(2, 3.25rem) / repeat(3, 3.75rem); gap: 0.375rem; direction: ltr; transform: translateX(-50%); }
.go-pad button { border: 0; border-radius: 0.125rem; color: #fff; background: #1c2747; font-size: 1.25rem; touch-action: none; cursor: pointer; }
.go-pad button:active { color: #05070f; background: #f5a524; }
.go-pad button:first-child { grid-column: 2; }
.go-pad button:not(:first-child) { grid-row: 2; }
.go-end { position: absolute; left: 50%; top: 14%; display: grid; justify-items: center; gap: 0.9rem; width: min(100% - 2rem, 28rem); text-align: center; transform: translateX(-50%); }
.go-end h2 { margin: 0; font-size: clamp(1.7rem, 7vw, 2.75rem); font-weight: 900; line-height: 1.45; text-shadow: 3px 3px 0 #b3202f, 5px 5px 0 #05070f; }
.go-end p { margin: 0; padding: 0.35rem 0.8rem; background: #05070f; font-size: 1rem; font-weight: 700; line-height: 1.9; }
.go-end div { display: flex; gap: 0.6rem; }
.go-b { min-height: 3rem; padding: 0.4rem 1.4rem; border: 3px solid #05070f; border-radius: 0.125rem; color: #14110f; background: #f5a524; font: inherit; font-weight: 900; cursor: pointer; }
.go-b.is-2 { background: #fff; }
.go :focus-visible { outline: 3px solid #38e0c8; outline-offset: 3px; }
@media (min-width: 640px) and (min-height: 520px) { .go-pad { display: none; } }
@media (max-height: 519.98px) { .go-line { bottom: 0.6rem; font-size: 0.9rem; } .go-pad { left: auto; right: 0.75rem; bottom: 4rem; grid-template: repeat(2, 2.75rem) / repeat(3, 2.75rem); transform: none; } .go-end { top: 10%; } }
`;
const X = '<svg viewBox="0 0 7 7" width="21" height="21" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M0 0h2v1h1v1h1V1h1V0h2v2H6v1H5v1h1v1h1v2H5V6H4V5H3v1H2v1H0V5h1V4h1V3H1V2H0z"/></svg>';
const SND = '<svg viewBox="0 0 11 9" width="27" height="22" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M0 3h2v3H0zM2 2h1v5H2zM3 1h1v7H3zM4 0h1v9H4z"/><path data-on fill="currentColor" d="M6 3h1v3H6zM8 2h1v5H8zM10 1h1v7h-1z"/></svg>';

/** The arcade at night: wall, window, two sleeping cabinets and the one that matters (the hole is the screen). */
function room(c) {
	const fl = FLOOR / 2;
	rect(c, '#141a3a', 0, 0, 450, fl);
	for (let y = 0; y < fl; y += 12) for (let x = (y / 12) % 2 ? 0 : 14; x < 450; x += 28) rect(c, '#1a2148', x, y, 26, 10);
	rect(c, '#05070f', 50, 90, 70, 80);
	rect(c, '#24306a', 54, 94, 30, 34, 86, 94, 30, 34, 54, 132, 30, 34, 86, 132, 30, 34); // window, rain on it
	rect(c, '#8fb4ff', 60, 98, 1, 6, 74, 108, 1, 6, 94, 100, 1, 6, 108, 114, 1, 6, 66, 138, 1, 6, 100, 144, 1, 6);
	rect(c, '#0b0f26', 0, fl, 450, 40);
	for (let x = 0; x < 450; x += 30) rect(c, '#121838', x, fl + 2, 28, 12, x + 14, fl + 16, 28, 12);
	for (const x of [8, 352]) { // the others are switched off
		rect(c, '#05070f', x, 130, 90, fl - 130);
		rect(c, x === 8 ? '#3a2470' : '#1c4a5c', x + 3, 133, 84, 20, x + 3, 232, 84, fl - 235);
		rect(c, '#0f1430', x + 10, 160, 70, 60);
	}
	rect(c, '#05070f', 158, 48, 134, fl - 48);
	rect(c, '#b3202f', 162, 52, 126, 26, 162, 226, 126, fl - 230);
	rect(c, '#ff4d5a', 162, 52, 126, 3, 162, 226, 126, 3);
	rect(c, '#05070f', 172, 84, 106, 110);
	rect(c, '#24306a', 162, 198, 126, 24);
	rect(c, '#05070f', 184, 200, 4, 12, 180, 210, 12, 4);
	rect(c, '#ff4d5a', 182, 196, 8, 7);
	rect(c, '#38e0c8', 226, 206, 8, 6, 252, 206, 8, 6);
	rect(c, '#f5a524', 240, 206, 6, 6);
	rect(c, '#05070f', 208, 256, 34, 44);
	rect(c, '#f5a524', 214, 266, 3, 12, 232, 266, 3, 12);
	// a snake on the sign, and what it is after
	rect(c, '#58d66a', 178, 64, 40, 7, 211, 58, 7, 13);
	rect(c, '#fff', 214, 60, 2, 2);
	apple(c, 232, 59);
}
function apple(c, x, y) {
	rect(c, '#38e0c8', x + 4, y, 2, 2);
	rect(c, '#ff4d5a', x, y + 2, 10, 6);
	rect(c, '#b3202f', x, y + 8, 10, 1);
}

let opened = null;
export async function open({ onClose, report, house } = {}) {
	if (opened) return opened;
	const before = document.activeElement, root = document.documentElement, calm = reducedMotion(), ev = listeners();
	const d = h(`<dialog class="go" dir="rtl" aria-label="شبی که سیب فرار کرد"><style>${CSS}</style>
		<div class="go-stage" tabindex="0" role="img" aria-label="یک بازی مار قدیمی"><div class="go-cam"><canvas width="450" height="380" style="left:0;top:0;width:900px;height:760px"></canvas><canvas width="100" height="100" style="left:${HOLE.x}px;top:${HOLE.y}px;width:200px;height:200px"></canvas><div class="go-dark"></div><div class="go-he" hidden><svg viewBox="0 0 10 10" aria-hidden="true"><use/></svg></div></div><div class="go-say" hidden></div><div class="go-flash"></div></div>
		<div class="go-top"><button type="button" class="go-i" data-x aria-label="بستن">${X}</button><p class="go-num"></p><button type="button" class="go-i" data-mute>${SND}</button></div>
		<div class="go-pad" hidden><button type="button" data-d="0,-1" aria-label="بالا">▲</button><button type="button" data-d="-1,0" aria-label="چپ">◀</button><button type="button" data-d="0,1" aria-label="پایین">▼</button><button type="button" data-d="1,0" aria-label="راست">▶</button></div>
		<p class="go-line" aria-live="polite" hidden></p>
		<section class="go-end" hidden><h2>شبی که سیب فرار کرد</h2><p>از آن شب، هیچ‌کس بیبو را نخورده است.</p><div><button type="button" class="go-b" data-x data-home>${house ? 'برو به خانه‌اش' : 'برگرد پیش بیبو'}</button><button type="button" class="go-b is-2" data-again>از اول</button></div></section>
	</dialog>`);
	opened = d;
	const $ = (q) => d.querySelector(q), stage = $('.go-stage'), cam = $('.go-cam'), he = $('.go-he'), use = he.querySelector('use'), px = he.firstChild, say = $('.go-say'), num = $('.go-num'), pad = $('.go-pad');
	const [bg, scr] = [...cam.querySelectorAll('canvas')].map((c) => c.getContext('2d'));
	room(bg);

	/* ---------- sound ---------- */
	let ac = null, fol = null, muted = read('kmpr_gapo_mute') === null ? read('kmpr_hub_music') === '0' : read('kmpr_gapo_mute') === '1';
	const voice = (fn) => {
		if (muted) return null;
		try {
			if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); fol = foley(ac, ac.destination); }
			if (ac.state !== 'running') ac.resume();
			return fn(fol);
		} catch (e) { return null; }
	};
	const sound = (n, vol = 0.3) => voice((f) => f.play(n, { vol }));
	const mute = () => { $('[data-mute]').setAttribute('aria-label', muted ? 'صدا را باز کن' : 'صدا را ببند'); $('[data-on]').style.display = muted ? 'none' : ''; };
	mute();

	/* ---------- time: stands still while the page is hidden; a new telling ends the old one ---------- */
	let telling = 0, raf = 0, last = 0, tasks = [];
	const tick = (now) => {
		raf = requestAnimationFrame(tick);
		const dt = Math.min(50, now - last);
		last = now;
		if (document.hidden) return;
		for (const t of tasks.slice()) if (t.me !== telling || t.run(dt)) tasks.splice(tasks.indexOf(t), 1);
	};
	/** Calls fn(progress 0…1) every frame; resolves at the end, never when the telling was cut off. */
	const over = (ms, fn = () => {}) => new Promise((ok) => { let t = 0; tasks.push({ me: telling, run: (dt) => { t += dt; fn(Math.min(1, t / ms)); if (t >= ms) ok(); return t >= ms; } }); });
	const wait = (ms) => over(ms);
	const line = (t) => { const l = $('.go-line'); l.hidden = !t; if (t) l.textContent = t; };

	/* ---------- camera: a shot is what must fit (w × h units around x, y) and where on the screen its middle is ---------- */
	const SHOT = {
		screen: () => [450, 280, 214, 214, !pad.hidden && getComputedStyle(pad).display !== 'none' && innerHeight > innerWidth ? 0.4 : 0.47],
		apple: () => [apx() + 10, apy() + 10, 78, 78, 0.47],
		room: () => [470, 450, 330, 520, 0.5],
		floor: () => [650, 655, 170, 230, 0.64],
	};
	let shot = 'screen', at = [0, 0, 1], apx = () => 0, apy = () => 0;
	const frame = (name) => { const [x, y, w, H, my] = SHOT[name](), W = stage.clientWidth, V = stage.clientHeight, top = 60, s = Math.min(W / w, (V - top - (name === 'screen' ? 70 : 0)) / H); return [W / 2 - x * s, (name === 'screen' && V < 520 ? (top + (V - top - 60) / 2) : V * my) - y * s, s]; };
	const look = (a) => { at = a; cam.style.transform = `translate(${a[0]}px,${a[1]}px) scale(${a[2]})`; };
	const to = (name, ms) => {
		shot = name;
		if (calm || !ms) return look(frame(name)), wait(1);
		const a = at;
		return over(ms, (p) => { const e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2, b = frame(name), s = a[2] * (b[2] / a[2]) ** e, k = Math.abs(b[2] - a[2]) < 0.01 ? e : (s - a[2]) / (b[2] - a[2]); look([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, s]); });
	};
	ev.on(window, 'resize', () => look(frame(shot)));

	/* ---------- the old game ---------- */
	const g = { body: [], dir: [1, 0], turn: [], apple: [7, 5], dead: false, only: false, shy: 0 };
	const free = () => { let p; do p = [1 + Math.floor(Math.random() * (N - 2)), 1 + Math.floor(Math.random() * (N - 2))]; while (g.body.some((b) => b[0] === p[0] && b[1] === p[1])); return p; };
	const paint = (blink) => {
		rect(scr, '#081410', 0, 0, 100, 100);
		for (let i = 0; i < 100; i++) if ((i + Math.floor(i / 10)) % 2) rect(scr, '#0b1c15', (i % 10) * 10, Math.floor(i / 10) * 10, 10, 10);
		if (!g.only) g.body.forEach(([x, y], i) => {
			rect(scr, g.dead ? (blink ? '#24452d' : '#3d5c44') : i ? (i % 2 ? '#44b858' : '#58d66a') : '#8cf59a', x * 10, y * 10, 10, 10);
			if (!i) { const [dx, dy] = g.dir, X0 = x * 10 + 4 + dx * 2, Y0 = y * 10 + 4 + dy * 2; rect(scr, '#05070f', X0 + dy * 3, Y0 + dx * 3, 2, 2, X0 - dy * 3, Y0 - dx * 3, 2, 2); }
		});
		if (g.apple) apple(scr, g.apple[0] * 10 + g.shy, g.apple[1] * 10);
	};
	/** One step; says what happened. */
	const step = () => {
		if (g.turn.length) { const n = g.turn.shift(); if (n[0] !== -g.dir[0] || n[1] !== -g.dir[1]) g.dir = n; }
		const [x, y] = g.body[0], p = [x + g.dir[0], y + g.dir[1]];
		if (p[0] < 0 || p[1] < 0 || p[0] >= N || p[1] >= N || g.body.slice(0, -1).some((b) => b[0] === p[0] && b[1] === p[1])) return 'wall';
		g.body.unshift(p);
		g.body.pop();
		const near = Math.abs(p[0] - g.apple[0]) + Math.abs(p[1] - g.apple[1]);
		g.near = near;
		return near ? '' : 'ate';
	};
	/** For the opening: straight at the apple, round himself if he must. */
	const auto = () => {
		const [x, y] = g.body[0], ok = ([a, b]) => x + a >= 0 && y + b >= 0 && x + a < N && y + b < N && !g.body.slice(0, -1).some((q) => q[0] === x + a && q[1] === y + b);
		const all = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter((v) => ok(v) && !(v[0] === -g.dir[0] && v[1] === -g.dir[1]));
		all.sort((a, b) => Math.abs(x + a[0] - g.apple[0]) + Math.abs(y + a[1] - g.apple[1]) - Math.abs(x + b[0] - g.apple[0]) - Math.abs(y + b[1] - g.apple[1]));
		if (all[0]) g.turn = [all[0]];
	};
	const steer = (v) => { if (mode !== 'you') return; const lastDir = g.turn[g.turn.length - 1] || g.dir; if (g.turn.length < 2 && (v[0] !== lastDir[0] || v[1] !== lastDir[1]) && (v[0] !== -lastDir[0] || v[1] !== -lastDir[1])) { g.turn.push(v); sound('type', 0.16); } };
	let mode = '';

	/* ---------- him ---------- */
	let hx = 0, hy = 0;
	const put = (x, y, dir = 1) => { hx = x; hy = y; he.style.transform = `translate(${x}px,${y}px)`; px.style.scale = `${dir} 1`; };
	const face = (f) => use.setAttribute('href', `#kc-gapo-${f}`);
	const hop = (x, y, up, ms) => { const a = hx, b = hy; return over(ms, (p) => put(a + (x - a) * p, b + (y - b) * p - Math.sin(Math.PI * p) * up)); };
	const speak = async (syl) => {
		const t = voice((f) => f.say(syl, { mood: 'glad', vol: 0.32 })) || syl.map((_, i) => i * 0.3);
		say.innerHTML = syl.map(letter).join('');
		say.hidden = false;
		const w = say.offsetWidth, W = stage.clientWidth;
		say.style.transform = `translate(${Math.max(8, Math.min(W - w - 14, at[0] + (hx + 10) * at[2] - w / 2))}px,${at[1] + hy * at[2] - say.offsetHeight - 14}px)`;
		await over(1700, (p) => t.forEach((s, i) => p * 1.7 >= s && say.children[i].classList.add('is-on')));
		say.hidden = true;
	};

	/* ---------- the story ---------- */
	const said = (stage_) => { try { report && report({ stage: stage_, score: 0 }); } catch (e) { /* the story does not depend on it */ } };
	const tell = async () => {
		telling++;
		tasks = [];
		Object.assign(g, { body: [[3, 5], [2, 5], [1, 5], [0, 5]], dir: [1, 0], turn: [], apple: [7, 5], dead: false, only: false, shy: 0 });
		he.hidden = say.hidden = pad.hidden = $('.go-end').hidden = true;
		$('.go-dark').classList.remove('is-on');
		mode = 'show';
		paint();
		to('screen');
		// 1. his whole life
		let eaten = 4211;
		const count = () => { num.innerHTML = `خورده شده: <b>${fa(eaten)}</b> بار`; };
		num.hidden = false;
		count();
		line('این سیب فقط یک کار داشت: خورده شدن.');
		for (let n = 0, ms = 125; n < 6;) {
			await wait(ms);
			auto();
			if (step() === 'ate') { n++; eaten++; ms = Math.max(62, ms - 13); g.apple = free(); count(); sound('coin', 0.1); if (n === 3) line('خورده می‌شد، برمی‌گشت و باز خورده می‌شد.'); }
			paint();
		}
		await wait(500);
		// 2. your turn
		for (let round = 0; ; round++) {
			Object.assign(g, { body: [[2, 5], [1, 5], [0, 5]], dir: [1, 0], turn: [], apple: round ? [6, 3] : [8, 5], shy: 0, near: 9 });
			num.innerHTML = 'تو <b>۹۹</b> · رکورد <b>۱۰۰</b>';
			pad.hidden = false;
			paint();
			if (shot === 'screen') look(frame('screen'));
			line(round ? 'این بار چه؟ می‌توانی مار را بزنی به دیوار.' : 'یک شب، تو بازی می‌کردی. فقط یک سیب تا رکورد مانده بود.');
			mode = 'you';
			await wait(round ? 1500 : 1900);
			let what = '', hint = 0;
			while (!what) {
				let n = 0;
				await over(330, () => { const s = g.near < 5 && !calm ? (Math.floor(n++ / 3) % 2 ? 1 : -1) : 0; if (s !== g.shy) { g.shy = s; paint(); } });
				what = step();
				if (!round && !hint && g.near < 5 && !what) { hint = 1; line('می‌لرزد. شاید این بار نخوری‌اش؟ مار را بزن به دیوار.'); }
				paint();
			}
			mode = 'show';
			if (what === 'wall') break;
			g.apple = null;
			paint();
			sound('coin', 0.2);
			line('خوردی‌اش. مثل همیشه.');
			await wait(1700);
		}
		// 3. spared, and the storm
		pad.hidden = true;
		num.hidden = true;
		g.dead = true;
		g.shy = 0;
		sound('hit', 0.35);
		said(1);
		line('رکورد نشد. ولی برای اولین بار، کسی او را نخورد.');
		for (let i = 0; i < 6; i++) { paint(i % 2); await wait(330); }
		await to('screen', 400);
		line('');
		sound('boom', 0.4);
		for (const o of calm ? [0.35] : [0.75, 0.5]) await over(260, (p) => { $('.go-flash').style.opacity = o * (1 - p); });
		$('.go-dark').classList.add('is-on');
		await wait(1500);
		g.only = true;
		paint();
		apx = () => HOLE.x + g.apple[0] * 20;
		apy = () => HOLE.y + g.apple[1] * 20;
		await to('apple', 1);
		$('.go-dark').classList.remove('is-on');
		sound('spark', 0.12);
		line('برق که برگشت، همه‌چیز پاک شده بود. جز او.');
		await wait(1900);
		// 4. he wakes: the drawing of the apple becomes him
		face('sleep');
		put(apx(), apy());
		he.hidden = false;
		const home = g.apple;
		g.apple = null;
		paint();
		sound('click', 0.2);
		await wait(900);
		for (const [f, ms] of [['c', 260], ['sleep', 160], ['c', 900]]) { face(f); await wait(ms); }
		for (const s of [-1, 1, -1]) { px.style.transform = calm ? '' : `rotate(${s * 7}deg)`; await wait(330); }
		px.style.transform = '';
		line('');
		// 5. out of the screen
		await to('room', 1500);
		await hop(HOLE.x + 160, HOLE.y + 176, 26 + home[1] * 4, 620);
		await wait(420);
		sound('jump', 0.3);
		await hop(610, FLOOR - 20, 70, 760);
		sound('hit', 0.18);
		if (!calm) await over(240, (p) => { px.style.transform = `scale(${1 + 0.25 * (1 - p)},${1 - 0.3 * (1 - p)})`; });
		px.style.transform = '';
		await to('floor', 1100);
		await wait(300);
		await speak(['bi', 'bo']);
		await wait(250);
		// 6. and away
		let f = 0;
		const from = hx, far = 660 + stage.clientWidth / at[2] / 2 + 30;
		await over((far - from) * 11, (p) => { put(from + (far - from) * p, FLOOR - 20); if (++f % 8 === 1) face(f % 16 < 8 ? 'a' : 'b'); });
		he.hidden = true;
		said(2);
		sound('ach', 0.2);
		$('.go-end').hidden = false;
		if (calm) { face('c'); put(far - 60, FLOOR - 20); he.hidden = false; }
		$('.go-end [data-x]').focus({ preventScroll: true });
		mode = 'end';
		// not quite gone: he looks back in from the edge now and then
		while (!calm) {
			await wait(1400);
			face('c');
			he.hidden = false;
			await over(260, (p) => put(far - 30 - 17 * p, FLOOR - 20));
			await wait(500);
			face('sleep');
			await wait(140);
			face('c');
			await wait(1100);
			await over(200, (p) => put(far - 47 + 30 * p, FLOOR - 20));
			he.hidden = true;
			await wait(2600);
		}
	};

	/* ---------- hands ---------- */
	const KEY = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
	ev.on(d, 'keydown', (e) => { if (KEY[e.code] && mode !== 'end') { e.preventDefault(); steer(KEY[e.code]); } });
	let p0 = null;
	ev.on(stage, 'pointerdown', (e) => { p0 = [e.clientX, e.clientY]; voice(() => {}); });
	ev.on(stage, 'pointermove', (e) => { if (!p0) return; const x = e.clientX - p0[0], y = e.clientY - p0[1]; if (Math.max(Math.abs(x), Math.abs(y)) < 22) return; steer(Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]); p0 = [e.clientX, e.clientY]; });
	for (const t of ['pointerup', 'pointercancel']) ev.on(stage, t, () => (p0 = null));
	ev.on(pad, 'pointerdown', (e) => { const b = e.target.closest('[data-d]'); if (b) { e.preventDefault(); steer(b.dataset.d.split(',').map(Number)); } });
	ev.on(pad, 'click', (e) => { const b = e.target.closest('[data-d]'); if (b && !e.detail) steer(b.dataset.d.split(',').map(Number)); }); // keyboard on the pad
	ev.on($('[data-mute]'), 'click', () => { muted = !muted; try { localStorage.setItem('kmpr_gapo_mute', muted ? '1' : '0'); } catch (e) { /* private mode */ } if (muted && ac) { ac.close(); ac = fol = null; } mute(); });
	ev.on($('[data-again]'), 'click', () => { tell(); stage.focus({ preventScroll: true }); });

	const overflow = [root.style.overflow, root.style.paddingRight], bar = innerWidth - root.clientWidth;
	let done;
	const closed = new Promise((ok) => (done = ok));
	const close = (e) => {
		if (opened !== d) return;
		const dest = house && e && e.currentTarget.dataset && 'home' in e.currentTarget.dataset ? 'house' : undefined;
		opened = null;
		telling++;
		tasks = [];
		cancelAnimationFrame(raf);
		ev.off();
		if (ac) ac.close();
		d.addEventListener('close', () => {
			d.remove();
			[root.style.overflow, root.style.paddingRight] = overflow;
			if (before && before.focus) before.focus({ preventScroll: true });
		});
		setTimeout(() => d.close(), 40); // the page behind is drawn again first
		onClose && onClose(dest);
		done();
	};
	d.querySelectorAll('[data-x]').forEach((b) => ev.on(b, 'click', close));
	ev.on(d, 'cancel', (e) => { e.preventDefault(); close(); });
	document.body.append(d);
	root.style.overflow = 'hidden';
	if (bar > 0) root.style.paddingRight = bar + 'px';
	gentle(d, { esc: false }).showModal();
	stage.focus({ preventScroll: true });
	last = performance.now();
	raf = requestAnimationFrame(tick);
	d.kmprDebug = { g, get mode() { return mode; }, get shot() { return shot; } };
	tell();
	return closed;
}
