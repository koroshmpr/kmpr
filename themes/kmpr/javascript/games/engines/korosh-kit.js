/**
 * «کوروش دیباگر» shared kit — small helpers used by the map, the comics, the mini-games and the platformer:
 *  - icons: one SVG path set, drawn as <svg> in the DOM (rich/put) and as Path2D on canvas (drawText).
 *    Story and game texts mark an icon with its emoji character; the emoji itself is never shown to the player.
 *  - gate: true while the shell is paused — onKey() handlers ignore the keyboard then.
 *  - shell/stageBox: canvas mini-game frame with an undistorted 320×180 scene and rotation-safe pointer mapping.
 */
export const OL = '#16120f';
export const fa = (v) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let FF = 'yekanBakh, Tahoma, sans-serif';
export const font = () => FF;
export const initFont = () => { if (typeof document !== 'undefined') FF = getComputedStyle(document.body).fontFamily || FF; };
export const esc = (s) => String(s).replace(/[<>&]/g, (m) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[m]));
export const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/* ------------------------------------------------------------------ icons (24×24 stroke paths) */
const P = {
	bolt: 'M13 2 5 14h6l-1 8 8-12h-6z', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', rocket: 'M12 3c4 3 5 7 4 12H8C7 10 8 6 12 3zM8 13l-3 4h3M16 13l3 4h-3M10 18l2 3 2-3M12 8v2',
	mail: 'M3 6h18v12H3zM3 7l9 7 9-7', heart: 'M12 20C5 15 3 12 3 8.5a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1C21 12 19 15 12 20z', spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',
	clock: 'M12 4a8.5 8.5 0 1 0 .01 0zM12 8v5l3 2', warn: 'M12 4 2.5 20h19zM12 10v4M12 17v.5', stop: 'M8 3h8l5 5v8l-5 5H8l-5-5V8zM8 12h8', star: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.6 3 1.3-6.2L3 9.5l6.3-.7z',
	laptop: 'M5 5h14v10H5zM2 19h20', glass: 'M6 3h12M6 21h12M7 3c0 5 10 13 10 18M17 3c0 5-10 13-10 18', doc: 'M6 3h8l4 4v14H6zM9 11h6M9 15h6', car: 'M3 16v-4l3-1 2-4h8l2 4 3 1v4zM7 16v2M17 16v2M7 11h10', bot: 'M5 9h14v10H5zM12 5v4M9 13v1M15 13v1M9 17h6',
	redo: 'M19 8a8 8 0 1 0 1 6M20 4v5h-5', folder: 'M3 6h6l2 2h10v11H3z', park: 'M4 4h16v16H4zM10 17V8h3a2.5 2.5 0 0 1 0 5h-3', pin: 'M12 21s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12zM12 7a2.2 2.2 0 1 0 .01 0z', screen: 'M3 4h18v12H3zM9 20h6M12 16v4',
	globe: 'M12 3a9 9 0 1 0 .01 0zM3 12h18M12 3c-5 6-5 12 0 18M12 3c5 6 5 12 0 18', find: 'M10.5 4a6.5 6.5 0 1 0 .01 0zM15.5 15.5 21 21', key: 'M8 9a4 4 0 1 0 .01 0zM12 13h9M18 13v4', cup: 'M7 4h10v6a5 5 0 0 1-10 0zM7 6H4c0 4 2 5 3 5M17 6h3c0 4-2 5-3 5M12 15v4M8 20h8',
	medal: 'M8 3l4 7 4-7M12 10a5.5 5.5 0 1 0 .01 0z', fuel: 'M4 21V4h9v17zM3 21h11M6 7h5v4H6zM13 9l5 3v6a1.5 1.5 0 0 0 3 0V9l-3-3', coffee: 'M5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10h2a2.5 2.5 0 0 1 0 5h-2M9 3v3M13 3v3', coin: 'M12 4a8 8 0 1 0 .01 0zM12 8v8M9.5 10h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4',
	users: 'M9 5a3 3 0 1 0 .01 0zM3 20c0-9 12-9 12 0M16 6a3 3 0 0 1 0 5M18 14c2 1 3 3 3 6', card: 'M3 5h18v14H3zM3 10h18M6 15h4', check: 'M4 13l5 5L20 6', cross: 'M6 6l12 12M18 6 6 18', ticket: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10',
	flag: 'M5 21V4h13l-3 4 3 4H5', link: 'M10 14l4-4M8 11l-3 3a3.5 3.5 0 0 0 5 5l3-3M16 13l3-3a3.5 3.5 0 0 0-5-5l-3 3', book: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14', bus: 'M4 5h16v12H4zM4 11h16M7 17v2M17 17v2', tie: 'M9 3h6l-1.5 4L16 17l-4 4-4-4 2.5-10z',
	flower: 'M12 5a3 3 0 1 1 0 6 3 3 0 1 1 0-6zM12 11v10M12 17c-4 0-5-2-5-4 3 0 5 1 5 4z', bag: 'M4 9h16l1 12H3zM8 9c0-7 8-7 8 0', target: 'M12 4a8 8 0 1 0 .01 0zM12 8.5a3.5 3.5 0 1 0 .01 0z', save: 'M4 4h13l3 3v13H4zM8 4v5h7V4M8 20v-6h8v6', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16',
	bug: 'M8 9h8v6a4 4 0 0 1-8 0zM9 9a3 3 0 0 1 6 0M4 8l4 3M20 8l-4 3M3 14h5M16 14h5M5 20l4-3M19 20l-4-3', brush: 'M14 4l6 6-8 8c-3 3-6 2-8 2 1-2 0-5 3-8zM11 7l6 6', phone: 'M7 2h10v20H7zM11 18h2', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', shield: 'M12 3l8 3c0 7-2 12-8 15-6-3-8-8-8-15z',
	cart: 'M2 4h3l3 11h10l3-8H6M9 19v1M17 19v1', bank: 'M3 9l9-6 9 6zM5 9v9M10 9v9M14 9v9M19 9v9M3 20h18', shop: 'M4 10v10h16V10M3 5h18l1 5H2zM9 20v-6h6v6', deal: 'M3 8l5-2 4 2 4-2 5 2v7l-3 1-5 4-5-3-5-2z', money: 'M2 6h20v12H2zM12 9.5a2.5 2.5 0 1 0 .01 0z', sun: 'M12 8a4 4 0 1 0 .01 0zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
	bulb: 'M9 18h6M10 21h4M9 15c-6-5-2-12 3-12s9 7 3 12z', torch: 'M7 3h10l-2 7v11H9V10zM7 6h10', list: 'M5 4h14v17H5zM9 2h6v4H9zM9 11h6M9 15h6', film: 'M3 5h18v14H3zM10 9l5 3-5 3z', chart: 'M4 4v16h16M8 16v-4M12 16V8M16 16v-6', up: 'M3 17l6-6 4 4 8-9M15 6h6v6', down: 'M3 7l6 6 4-4 8 9M15 18h6v-6',
	ban: 'M12 4a8 8 0 1 0 .01 0zM6.5 6.5l11 11', keys: 'M2 6h20v12H2zM6 10v.5M10 10v.5M14 10v.5M18 10v.5M8 14h8', home: 'M3 11l9-7 9 7M6 9v11h12V9M10 20v-6h4v6', broom: 'M20 3l-8 9M8 10l6 6-5 5H3c3-3 2-7 5-11z', moon: 'M19 15A8 8 0 1 1 10 4a7 7 0 0 0 9 11z', umbrella: 'M3 12a9 9 0 0 1 18 0zM12 12v6a2 2 0 0 0 4 0M12 2v1',
	call: 'M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c-9 3-20-8-16-16z', hand: 'M7 12V6a1.5 1.5 0 0 1 3 0V4a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 0v6c0 9-10 10-13 3l-2-4c0-2 2-2 3-1z', ask: 'M8.5 9a3.5 3.5 0 1 1 5 3c-1 .7-1.5 1-1.5 3M12 19v.5', eye: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9.5a2.5 2.5 0 1 0 .01 0z',
	wind: 'M3 9h12a3 3 0 1 0-3-3M3 14h16a3 3 0 1 1-3 3', live: 'M12 9a3 3 0 1 0 .01 0zM6 6a9 9 0 0 0 0 12M18 6a9 9 0 0 1 0 12', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', jump: 'M5 13l7-7 7 7M5 19l7-7 7 7', dn: 'M5 9l7 7 7-7', walk: 'M13 3a1.8 1.8 0 1 0 .01 0zM12 8l-4 4M12 8v6l4 7M12 14l-4 7M12 9l5 4', sat: 'M9 9l6 6M4 8l4-4 4 4-4 4zM12 16l4-4 4 4-4 4zM4 17a4 4 0 0 0 3 3',
	tether: 'M5 5h14v4h-5v11h-4V9H5zM4 13c3 2 13 2 16 0', building: 'M5 21V3h9v18M14 9h5v12M3 21h18M8 7h3M8 11h3M8 15h3', cone: 'M10 3h4l5 17H5zM8.5 9h7M7 15h10',
};
const E = { '⚡': 'bolt', '🔒': 'lock', '🔐': 'lock', '🚀': 'rocket', '📨': 'mail', '💗': 'heart', '❤': 'heart', '✨': 'spark', '🎉': 'spark', '⏰': 'clock', '⏱': 'clock', '⚠': 'warn', '🚨': 'warn', '💥': 'warn', '🛑': 'stop', '⭐': 'star', '💻': 'laptop', '⏳': 'glass', '📄': 'doc', '📝': 'doc', '🚗': 'car', '🚙': 'car', '🤖': 'bot', '🔁': 'redo', '↻': 'redo', '🗂': 'folder', '📂': 'folder', '📁': 'folder', '🅿': 'park', '📌': 'pin', '🖥': 'screen', '🌐': 'globe', '🔍': 'find', '🔑': 'key', '🏆': 'cup', '🎖': 'medal', '🥇': 'medal', '⛽': 'fuel', '☕': 'coffee', '🪙': 'coin', '🧍': 'users', '💳': 'card', '✅': 'check', '✓': 'check', '❌': 'cross', '✗': 'cross', '🎰': 'ticket', '🎫': 'ticket', '🏁': 'flag', '🔗': 'link', '📖': 'book', '📚': 'book', '📘': 'book', '🚌': 'bus', '👔': 'tie', '🌹': 'flower', '🎒': 'bag', '👜': 'bag', '🎯': 'target', '💾': 'save', '📠': 'scan', '🔤': 'scan', '🐞': 'bug', '👾': 'bug', '🎨': 'brush', '📱': 'phone', '🗺': 'map', '🛡': 'shield', '🛒': 'cart', '🏦': 'bank', '🏪': 'shop', '🤝': 'deal', '💰': 'money', '💵': 'money', '☀': 'sun', '💡': 'bulb', '🔦': 'torch', '📋': 'list', '🎬': 'film', '📊': 'chart', '📈': 'up', '📉': 'down', '🚫': 'ban', '⌨': 'keys', '🏠': 'home', '🧹': 'broom', '🌃': 'moon', '☔': 'umbrella', '📞': 'call', '✋': 'hand', '❓': 'ask', '👀': 'eye', '💨': 'wind', '🔴': 'live', '◀': 'left', '▶': 'right', '⤒': 'jump', '▼': 'dn', '🛰': 'sat', '₮': 'tether', '🏢': 'building', '🧪': 'spark', '👏': 'spark' };
const RE = new RegExp(`(${Object.keys(E).join('|')})\\uFE0F?`, 'gu');
const FILLED = new Set(['star', 'heart', 'bolt', 'spark']);
/** Inline SVG icon by name. */
export const svg = (n) => `<svg class="kr-i${FILLED.has(n) ? ' is-fill' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
/** Trusted HTML text → same text with its icon marks as inline SVG. */
export const rich = (html) => String(html).replace(RE, (m, e) => svg(E[e]));
/** Set an element's text (icon marks allowed); skips the DOM write when nothing changed. */
export const put = (el, html) => { if (el && el._k !== html) { el._k = html; el.innerHTML = rich(html); } };
const p2 = {}, cache = new Map();
const segs = (t) => {
	let r = cache.get(t);
	if (!r) { r = String(t).split(RE).map((x, i) => (i % 2 ? { i: E[x] } : { t: x.trim() })).filter((x) => x.i || x.t); if (cache.size > 400) cache.clear(); cache.set(t, r); }
	return r;
};
export const drawIcon = (c, n, x, y, size, color, stroke = 0) => {
	const p = (p2[n] ||= new Path2D(P[n])), k = size / 24;
	c.save(); c.translate(x - size / 2, y - size / 2); c.scale(k, k); c.lineJoin = c.lineCap = 'round';
	if (stroke) { c.lineWidth = 2.6 + (stroke * 2) / k; c.strokeStyle = OL; c.stroke(p); }
	c.lineWidth = 2.6; c.strokeStyle = color; c.stroke(p);
	if (FILLED.has(n)) { c.fillStyle = color; c.fill(p); }
	c.restore();
};
/** Width of a canvas text with icon marks (sets c.font). */
export const textW = (c, t, size, weight = 900) => {
	c.font = `${weight} ${size}px ${FF}`;
	const s = segs(t);
	return s.reduce((w, g) => w + (g.i ? size * 1.15 : c.measureText(g.t).width), (s.length - 1) * size * 0.35);
};
/** Canvas text (vertically centred on y) with icon marks laid out in reading order. outline 0 = none. */
export const drawText = (c, t, x, y, size, color, align = 'center', outline = 0) => {
	const s = segs(t); if (!s.length) return;
	const total = textW(c, t, size), rtl = /[\u0600-\u06ff]/.test(t) || !/[a-z]/i.test(t);
	let left = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
	c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round';
	for (const g of s.length > 1 && rtl ? s.slice().reverse() : s) {
		const w = g.i ? size * 1.15 : c.measureText(g.t).width;
		if (g.i) drawIcon(c, g.i, left + w / 2, y - size * 0.04, w, color, outline / 2);
		else { if (outline) { c.lineWidth = outline; c.strokeStyle = OL; c.strokeText(g.t, left, y); } c.fillStyle = color; c.fillText(g.t, left, y); }
		left += w + size * 0.35;
	}
	c.textBaseline = 'alphabetic';
};
export const txt = (c, t, x, y, size, color, align = 'center', stroke = true) => drawText(c, t, x, y, size, color, align, stroke ? size * 0.28 : 0);
export const rr = (c, x, y, w, h, r, fill, stroke = OL, lw = 1.5) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); } };
/** Calm navy HUD chip. */
export const chip = (c, x, y, w, h, line = 'rgba(148,163,184,.28)') => rr(c, x, y, w, h, Math.min(8, h / 2), 'rgba(11,18,32,.88)', line, 1);

/* ------------------------------------------------------------------ input + loop */
export const gate = { paused: false };
/** Capture-phase keydown that sleeps while the shell is paused; returns the remover. */
export const onKey = (fn) => {
	const f = (e) => { if (!gate.paused && !e.ctrlKey && !e.metaKey && !e.altKey) fn(e); };
	window.addEventListener('keydown', f, true);
	return () => window.removeEventListener('keydown', f, true);
};
export const digit = (e) => { const n = '123456789۱۲۳۴۵۶۷۸۹'.indexOf(e.key); return n < 0 || e.key.length !== 1 ? -1 : n % 9; };
/** Number keys press the n-th enabled button of `sel` inside el. */
export const numKeys = (el, sel) => onKey((e) => {
	const n = digit(e); if (n < 0) return;
	const b = [...el.querySelectorAll(sel)].filter((q) => !q.disabled && q.offsetParent)[n];
	if (b) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) b.click(); }
});
export const loop = (update, draw) => {
	let raf = 0, last = performance.now(), paused = gate.paused, closed = false, timers = [];
	const tick = (now) => { if (closed) return; const dt = clamp((now - last) / 1000, 0, 0.05); last = now; if (!paused) { const due = timers.filter((q) => (q.t -= dt) <= 0); if (due.length) { timers = timers.filter((q) => q.t > 0); due.forEach((q) => q.f()); } if (!closed) update(dt); if (!closed && draw) draw(dt); } raf = requestAnimationFrame(tick); };
	raf = requestAnimationFrame(tick);
	return { stop() { closed = true; cancelAnimationFrame(raf); }, pause() { paused = true; }, resume() { paused = false; last = performance.now(); }, /** setTimeout in game time (stops with pause and close) */ after(t, f) { timers.push({ t, f }); }, redraw() { if (!closed && draw) draw(0); } };
};
/** close() for a mini-game: stops the loop, runs the removers, drops the element. */
export const wire = (el, lp, ...off) => {
	const onResize = () => { if (el.__fit) { el.__fit(); lp.redraw(); } };
	window.addEventListener('resize', onResize);
	const ro = window.ResizeObserver && el.__fit ? new ResizeObserver(onResize) : null;
	if (ro) ro.observe(el);
	let done = false;
	const close = () => { if (done) return; done = true; lp.stop(); off.forEach((f) => f()); window.removeEventListener('resize', onResize); if (ro) ro.disconnect(); el.remove(); };
	close.pause = () => lp.pause(); close.resume = () => lp.resume();
	return close;
};
/** Canvas backing store = layout size (not the bounding box: the stage is CSS-rotated on portrait phones). */
export const fitCanvas = (cv) => {
	const d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d);
	if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; }
};
export function shell(host, cls, pads) {
	initFont();
	const el = document.createElement('div');
	el.className = `kr-mini ${cls}`;
	el.innerHTML = rich(`<canvas aria-hidden="true"></canvas>${pads ? `<div class="kr-mini__pads">${pads}</div>` : ''}<div class="kr-mini__end" hidden></div>`);
	host.appendChild(el);
	const cv = el.querySelector('canvas'), c = cv.getContext('2d');
	const fit = () => fitCanvas(cv);
	el.__fit = fit; fit();
	return { el, cv, c, fit };
}
/** Uniform-scale W×H scene centred on the canvas. begin(bg) clears and returns the bleed {ox, oy}; at(e) = pointer → scene. */
export const stageBox = (cv, c, W, H) => {
	const m = () => { const k = Math.min(cv.width / W, cv.height / H); return { k, ox: (cv.width / k - W) / 2, oy: (cv.height / k - H) / 2 }; };
	return {
		begin(bg) { const b = m(); c.setTransform(b.k, 0, 0, b.k, b.ox * b.k, b.oy * b.k); if (bg) { c.fillStyle = bg; c.fillRect(-b.ox, -b.oy, W + 2 * b.ox, H + 2 * b.oy); } return b; },
		at(e) {
			const r = cv.getBoundingClientRect(), b = m(), rot = document.documentElement.classList.contains('game-rotate');
			const u = rot ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width, v = rot ? (r.right - e.clientX) / r.width : (e.clientY - r.top) / r.height;
			return { x: (u * cv.width) / b.k - b.ox, y: (v * cv.height) / b.k - b.oy };
		},
	};
};
/** Result card of a mini-game. Win → «ادامه»; loss → retry or back to the map. */
export function endScreen(el, ok, title, lines, onRetry, onBack) {
	const box = el.querySelector('.kr-mini__end');
	box.hidden = false;
	box.innerHTML = rich(`<div class="kr-mini__card ${ok ? 'is-ok' : 'is-bad'}"><p class="kr-mini__h">${title}</p>${lines.map((l) => `<p>${l}</p>`).join('')}
		<div class="kr-mini__btns">${ok ? '<button type="button" data-m="go">ادامه</button>' : '<button type="button" data-m="retry">↻ دوباره</button><button type="button" data-m="back">نقشه</button>'}</div></div>`);
	box.querySelector('button').focus({ preventScroll: true });
	const off = (e) => {
		e.stopPropagation();
		const b = e.target.closest('[data-m]'); if (!b) return;
		box.removeEventListener('click', off); box.hidden = true;
		if (b.dataset.m === 'retry') onRetry(); else onBack();
	};
	box.addEventListener('click', off);
}
