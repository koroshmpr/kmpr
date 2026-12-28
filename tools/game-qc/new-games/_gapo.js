/**
 * Helpers of the tests of «بیبو» on the running board (gapo-whole, gapo-gobi, gapo-hours): opens /games/ with the board in the
 * middle of the screen. speed: his animations and timers run so many times faster (same poses, same places, less waiting).
 */
const { BASE, OUT, sleep } = require('./_lib');
const SIZE = { 320: [320, 640, true], 360: [360, 740, true], 390: [390, 844, true], 480: [480, 900, true], 1280: [1280, 800, false] };

async function hub(b, w, { store = {}, speed = 1, dsf = 2, music = '0', reduced = false, keep = false } = {}) {
	const [W, H, touch] = SIZE[w], p = await b.newPage(), errs = [];
	p.on('pageerror', (e) => errs.push(e.message));
	await p.setViewport({ width: W, height: H, isMobile: touch, hasTouch: touch, deviceScaleFactor: dsf });
	if (reduced) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
	await p.evaluateOnNewDocument((store, speed, music, keep) => {
		if (!keep || !sessionStorage.qc) { sessionStorage.qc = 1; localStorage.clear(); Object.assign(localStorage, { kmpr_arcade_v1: JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000e1', nickname: 'QC بیبو', sound: false, games: {}, avatar: { style: 'bibo', hue: 200 } }), ...(music === null ? {} : { kmpr_hub_music: music }) }, store); }
		if (speed !== 1) {
			const an = Element.prototype.animate, st = window.setTimeout;
			Element.prototype.animate = function (f, o) { return an.call(this, f, typeof o === 'object' ? { ...o, duration: o.duration / speed, delay: (o.delay || 0) / speed } : (o || 0) / speed); };
			window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / speed, ...a);
		}
	}, store, speed, music, keep);
	await p.setBypassServiceWorker(true).catch(() => {}); // no reload in the middle when somebody builds a new version meanwhile
	await p.setRequestInterception(true);
	p.on('request', (r) => (r.method() === 'POST' ? r.abort() : r.continue()));
	await p.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForFunction(() => document.querySelector('[data-gapo] .kc-arm'), { timeout: 60000 });
	await center(p);
	return { p, errs, W, H, touch };
}
const center = async (p) => { await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelector('.kc-parade').scrollIntoView({ block: 'center', behavior: 'instant' }); }); await sleep(300); };
const fire = (p, name, detail) => p.evaluate((n, d) => document.querySelector('[data-parade]').dispatchEvent(new CustomEvent(n, { detail: d })), name, detail);
/** Presses the music button on the board (a real touch: it opens the sound). */
const press = async (p) => { const z = await (await p.$('.kc-board [data-kc-music]')).boundingBox(); await p.mouse.click(z.x + z.width / 2, z.y + z.height / 2); };
/** The stretch around the board, full width. */
const strip = async (p, up = 120, down = 40, o = {}) => { const r = await p.$eval('[data-parade]', (e) => { const z = e.getBoundingClientRect(); return [z.bottom + scrollY, document.documentElement.clientWidth]; }); return p.screenshot({ encoding: 'base64', captureBeyondViewport: false, clip: { x: 0, y: r[0] - up, width: r[1], height: up + down }, ...o }); };
/** Pictures under each other in columns → one file. rows: [label, base64]. */
async function sheet(b, file, shots, w, h, cols = 1) {
	const s = await b.newPage();
	await s.setViewport({ width: cols * (w + 8), height: Math.ceil(shots.length / cols) * (h + 22), deviceScaleFactor: 1.5 });
	await s.setContent(`<body style="margin:0;background:#555;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:0 8px">${shots.map(([t, x]) => `<div style="height:${h + 22}px"><div style="height:18px">${t}</div><img width=${w} height=${h} src="data:image/png;base64,${x}"></div>`).join('')}`);
	await s.screenshot({ path: file });
	await s.close();
}
/**
 * In the page: watches every frame what is drawn of him, his things, his bubble and his guests.
 * __eye.end() → { l, r } how far anything went past the left / right edge of the visible page (px, 0 = inside), low = below the yellow strip's upper edge, what = who did it.
 */
const eye = (p) => p.evaluate(() => {
	window.__eye && window.__eye.end();
	const root = document.querySelector('[data-parade]'), board = document.querySelector('.kc-board'), W = document.documentElement.clientWidth, o = { l: 0, r: 0, low: 0, what: '' }, tilt = -(W / 2) * 0.01047 + 3;
	let on = true, last = 0;
	const seen = (e) => { for (let n = e; n && n !== root; n = n.parentElement) { const s = getComputedStyle(n); if (s.opacity < 0.05 || s.display === 'none') return false; } return getComputedStyle(e).visibility !== 'hidden'; };
	const f = () => {
		if (!on) return;
		last = 0;
		const line = root.getBoundingClientRect().bottom - 3;
		for (const e of root.querySelectorAll('svg path, svg use, [data-gapo-say]:not([hidden])')) {
			if (e.closest('[hidden], .kc-gobi, .kc-nino') || !seen(e)) continue; // a guest comes in over the edge
			const z = e.getBoundingClientRect(); if (!z.width) continue;
			const lag = e.matches('[data-gapo-say]') ? 14 : 0, l = -z.left - lag, r = z.right - W - lag; // the bubble follows him a frame later: with speed 4 that is some px, in life 3
			if (l > o.l) { o.l = Math.round(l); o.what = (e.closest('svg') || e).getAttribute('class'); }
			if (r > o.r) { o.r = Math.round(r); o.what = (e.closest('svg') || e).getAttribute('class'); }
			// the strip slopes by 0.6 degrees: its edge right there
			const over = z.bottom - (line - (z.left + z.width / 2 - W / 2) * 0.01047 + tilt);
			last = Math.max(last, over); if (over > o.low) o.low = Math.round(over);
		}
		requestAnimationFrame(f);
	};
	requestAnimationFrame(f);
	window.__eye = { low: () => last, end: () => { on = false; return o; } };
});
const eyeEnd = (p) => p.evaluate(() => window.__eye.end());
module.exports = { hub, center, fire, press, strip, sheet, eye, eyeEnd, SIZE, OUT };
