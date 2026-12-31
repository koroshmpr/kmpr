/**
 * The picture of «بادیگارد بیبو». Every layer of a place is painted once and then only moved (transform), so the world glides in
 * steps of one screen pixel although its own pixels are big. Drawn anew each frame: two small canvases, `world` for things that
 * stand on the road (whole art pixels, moved along with the road) and `front` for what flies (finer steps).
 *
 *   .gg-stage > .gg-place × 2 (sky, far, mid, near) · .gg-haze · .gg-road × 2 (ground) · canvas world · .gg-bibo · canvas front
 */
import { HAZE, paint, STRIPS } from './world.js';

const PACE = { far: 0.12, mid: 0.35, near: 0.7, ground: 1 };
export const FINE = 3; // steps of `front` in one art pixel

export function view(stage) {
	const v = { w: 0, h: 0, g: 0, k: 1, dpr: 1, cam: 0, base: 0 }; // art pixels; k: css pixels of one of them
	const make = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };
	const sets = [], world = make('canvas', 'gg-w'), front = make('canvas', 'gg-f'), backs = make('div', 'gg-backs'), roads = make('div', 'gg-roads'), dark = make('div', 'gg-dark'), haze = make('div', 'gg-haze');
	stage.prepend(backs, haze, dark, roads, world);
	stage.append(front);
	const wx = world.getContext('2d'), fx = front.getContext('2d');
	const css = (c) => { c.style.width = c.width * v.k + 'px'; c.style.height = c.height * v.k + 'px'; };
	const set = (i) => (sets[i] ||= { back: backs.appendChild(make('div', 'gg-place')), road: roads.appendChild(make('div', 'gg-road')), strip: {} });
	const layer = (i, what) => {
		const s = set(i);
		if (s.strip[what]) return;
		const c = (s.strip[what] = paint(i, what, v.w, v.h, v.g, v.w));
		css(c);
		if (what === 'ground') { const in2 = make('div', ''); in2.append(c); s.road.append(in2); s.inner = in2; } else { c.style.zIndex = what === 'sky' ? 0 : STRIPS.indexOf(what) + 1; s.back.append(c); }
		s.back.style.display = s.road.style.display = 'none';
		s.shown = false;
	};
	const ALL = ['sky', ...STRIPS];
	const need = (i) => ALL.forEach((w) => layer(i, w));
	const show = (i, on) => { const s = sets[i]; if (s && s.shown !== on) { s.shown = on; s.back.style.display = s.road.style.display = on ? '' : 'none'; } };
	let jobs = [], timer = 0;
	const work = () => { timer = 0; const j = jobs.shift(); if (!j) return; layer(...j); timer = setTimeout(work, 30); };
	let jolt = 0, veil = -1;
	return Object.assign(v, {
		wx, fx, dark,
		jolt(n) { if (n !== jolt) { jolt = n; stage.style.translate = n ? `${n}px 0` : ''; } },
		size(w, h, dpr) {
			// one art pixel is a whole number of screen pixels, so nothing is uneven
			const tall = h > w, k = Math.max(1, Math.floor(Math.min(h / 188, w / 142) * dpr)) / dpr, W = Math.ceil(w / k), H = Math.ceil(h / k), g = Math.round(H * (tall ? 0.64 : 0.76));
			if (W === v.w && H === v.h && k === v.k) return false;
			Object.assign(v, { w: W, h: H, g, k, dpr });
			world.width = W + 2; world.height = H; css(world);
			front.width = W * FINE; front.height = H * FINE; front.style.width = W * k + 'px'; front.style.height = H * k + 'px';
			sets.splice(0).forEach((s) => { s.back.remove(); s.road.remove(); });
			jobs = [];
			return true;
		},
		need,
		/** Paints places ahead of time, one layer at a time. */
		soon(list) { for (const i of list) for (const w of ALL) if (!(sets[i] && sets[i].strip[w])) jobs.push([i, w]); if (!timer) timer = setTimeout(work, 30); },
		stop() { clearTimeout(timer); jobs = []; },
		/** Moves everything to camera x (art pixels). a → b: places, mix: how much of b is in the sky, edge: where its road begins. */
		move(x, a, b, mix, edge) {
			need(b);
			if (a !== b) need(a);
			const px = Math.round(x * v.k * v.dpr) / v.dpr;
			v.cam = px / v.k;
			v.base = Math.floor(v.cam + 1e-6);
			const now = mix < 0.5 ? a : b;
			if (now !== veil) { veil = now; haze.style.backgroundColor = HAZE[now][0]; haze.style.setProperty('--haze', HAZE[now][1]); }
			world.style.transform = `translate3d(${-(px - v.base * v.k)}px,0,0)`;
			sets.forEach((s, i) => {
				const on = i === b || (i === a && (mix < 1 || edge > 0));
				show(i, on);
				if (!on) return;
				for (const w of STRIPS) { const c = s.strip[w], t = c.tile * v.k, o = Math.round(px * PACE[w] * v.dpr) / v.dpr; c.style.transform = `translate3d(${-(((o % t) + t) % t)}px,0,0)`; }
				if (a !== b) { s.back.style.zIndex = i === b ? 1 : 0; s.back.style.opacity = i === b ? mix : 1; } else s.back.style.opacity = 1;
				// the new road is uncovered from its border on
				const from = i === b && a !== b ? Math.max(0, Math.round((edge * v.k - px) * v.dpr) / v.dpr) : 0;
				s.road.style.zIndex = i === b ? 1 : 0;
				s.road.style.transform = `translate3d(${from}px,0,0)`;
				s.inner.style.transform = `translate3d(${-from}px,0,0)`;
			});
		},
		clear() { wx.setTransform(1, 0, 0, 1, 0, 0); wx.clearRect(0, 0, world.width, world.height); fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, front.width, front.height); fx.setTransform(FINE, 0, 0, FINE, 0, 0); wx.imageSmoothingEnabled = fx.imageSmoothingEnabled = false; },
	});
}
