/**
 * «پوکر پنج‌دست»: how a card moves. A card on the table is one element for its whole life ({ el, c, up, x, y, r, s, z }); it never
 * jumps, it goes from where it is to where it belongs. Five ways of putting it down, chosen by the player and seen by the rival.
 */
import { cardFace, paintCard } from './cards.js';

/** Key (order = number sent to the server, KMPR_PD_WAYS), name. */
export const WAYS = [['calm', 'آرام'], ['slam', 'کوبیدن'], ['spin', 'چرخشی'], ['throw', 'پرتابی'], ['flip', 'ورق‌زنان']];

export function createAir(layer, { quick, later, sfx }) {
	const at = (p) => `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${(p.r || 0).toFixed(1)}deg) scale(${p.s.toFixed(3)})`;
	const make = (c, up, p) => {
		const el = document.createElement('div');
		el.className = 'pd-c';
		const card = { el, c: -1, up: false, x: 0, y: 0, r: 0, s: 1, z: 1, ...p };
		el.innerHTML = '<div class="pd-in"><i class="pd-b"></i></div>';
		show(card, c, up);
		el.style.transform = at(card);
		el.style.zIndex = card.z;
		layer.appendChild(el);
		return card;
	};
	/** Which card it is (-1 = only its back is known) and which side is up. */
	const show = (card, c, up) => {
		if (c !== card.c) {
			card.c = c;
			card.el.querySelector('.pd-f')?.remove();
			if (c >= 0) card.el.firstChild.insertAdjacentHTML('afterbegin', cardFace(c));
		}
		card.up = up && c >= 0;
		card.el.classList.toggle('is-up', card.up);
	};
	const still = (card) => card.el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
	const set = (card, p) => {
		still(card);
		Object.assign(card, p);
		card.el.style.transform = at(card);
		card.el.style.zIndex = card.z;
	};
	/** Turns over on the way: the sides change when the card is seen from its edge. from/to in ms. */
	const turn = (card, up, delay, ms) => {
		if (quick || !card.el.animate) return show(card, card.c, up);
		const inner = card.el.firstChild;
		const face = inner.querySelector('.pd-f');
		const back = inner.querySelector('.pd-b');
		const o = { duration: ms, delay, fill: 'both' };
		inner.animate({ transform: ['scaleX(1)', 'scaleX(0)', 'scaleX(1)'] }, { ...o, easing: 'ease-in-out' });
		const [on, off] = up ? [face, back] : [back, face];
		on?.animate({ opacity: [0, 0, 1, 1], offset: [0, 0.499, 0.5, 1] }, o);
		off?.animate({ opacity: [1, 1, 0, 0], offset: [0, 0.499, 0.5, 1] }, o);
	};
	/**
	 * Card to a place. o = { ms, delay, way (0–4) or none for a plain glide, up: side at the end, turnAt, done, lift }.
	 * → ms until it lies there
	 */
	const go = (card, p, o = {}) => {
		const from = { x: card.x, y: card.y, r: card.r, s: card.s };
		const to = { r: 0, z: 1, ...p };
		const up = o.up === undefined ? card.up : o.up;
		const over = up !== card.up;
		still(card);
		Object.assign(card, to);
		card.el.style.zIndex = card.z;
		card.el.style.transform = at(card);
		const end = () => {
			show(card, card.c, up);
			o.done && o.done();
		};
		if (quick || !card.el.animate) {
			end();
			card.el.animate?.({ opacity: [0.3, 1] }, { duration: 160 });
			return 0;
		}
		const delay = o.delay || 0;
		const mix = (t, more = {}) => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, r: from.r + (to.r - from.r) * t, s: from.s + (to.s - from.s) * t, ...more });
		const big = Math.max(from.s, to.s);
		let ms = o.ms || 420;
		let frames;
		let ease = 'cubic-bezier(.3,.05,.2,1)';
		const way = o.way === undefined ? '' : (WAYS[o.way] || WAYS[0])[0];
		if (way === 'calm') {
			ms = 620;
			frames = [[0, mix(0)], [0.5, mix(0.55, { s: big * 1.12 })], [1, mix(1)]];
			if (over) turn(card, up, delay + 60, 340);
		} else if (way === 'slam') {
			ms = 700;
			ease = 'linear';
			frames = [[0, mix(0)], [0.42, mix(0.92, { s: to.s * 1.75, r: -7, y: from.y + (to.y - from.y) * 0.92 - 18 })], [0.6, mix(1, { s: to.s * 1.82, r: -8, y: to.y - 22 })], [0.72, mix(1, { s: to.s * 0.93 })], [0.82, mix(1, { s: to.s * 1.03 })], [1, mix(1)]];
			if (over) turn(card, up, delay + 40, 260);
		} else if (way === 'spin') {
			ms = 760;
			ease = 'cubic-bezier(.35,.05,.25,1)';
			frames = [[0, mix(0)], [0.5, mix(0.6, { s: big * 1.25, r: from.r + 230 })], [1, mix(1, { r: to.r + 360 })]];
			if (over) turn(card, up, delay + 120, 320);
		} else if (way === 'throw') {
			ms = 560;
			ease = 'linear';
			const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
			const slip = 13 / d;
			frames = [[0, mix(0)], [0.12, mix(-0.06, { r: from.r + 26 })], [0.6, mix(1 + slip, { r: to.r - 9 })], [0.8, mix(1 - slip * 0.25, { r: to.r + 3 })], [1, mix(1)]];
			if (over) turn(card, up, delay, 200);
		} else if (way === 'flip') {
			ms = 820;
			frames = [[0, mix(0)], [0.5, mix(0.97, { s: to.s * 1.18 })], [0.72, mix(1, { s: to.s * 1.2 })], [1, mix(1)]];
			if (!over) {
				// my own card: it shows its back for the length of the way
				turn(card, !up, delay, 200);
				later(() => (still2(card), turn(card, up, 0, 300)), delay + 400);
			} else turn(card, up, delay + 400, 300);
		} else {
			frames = [[0, mix(0)], ...(o.lift ? [[0.5, mix(0.5, { s: big * (1 + o.lift), y: (from.y + to.y) / 2 - (o.arc || 0) })]] : []), [1, mix(1)]];
			if (over) turn(card, up, delay + ms * (o.turnAt || 0.15), ms * 0.62);
		}
		card.el.classList.add('is-fly');
		card.el.style.zIndex = 200 + to.z;
		card.el.animate(frames.map(([offset, q]) => ({ offset, transform: at(q) })), { duration: ms, delay, easing: ease, fill: 'backwards' });
		const mark = (card.go = {});
		later(() => {
			if (card.go !== mark) return;
			card.el.classList.remove('is-fly');
			card.el.style.zIndex = card.z;
			end();
			still(card);
		}, delay + ms);
		return delay + ms;
	};
	const still2 = (card) => card.el.firstChild.getAnimations({ subtree: true }).forEach((a) => a.cancel());
	/** Sound and shake that belong to a way of putting. */
	const land = (way, lane) => {
		const key = (WAYS[way] || WAYS[0])[0];
		const when = { calm: 520, slam: 480, spin: 690, throw: 310, flip: 640 }[key];
		if (key !== 'calm') sfx({ slam: 'flip', spin: 'card_turn', throw: 'card_deal', flip: 'card_turn' }[key]);
		later(() => {
			sfx(key === 'slam' ? 'card_ruff' : 'card_lay');
			if (key === 'slam' && !quick) lane.animate?.({ transform: ['none', 'translateY(4px)', 'translateY(-2px)', 'none'] }, { duration: 240 });
		}, quick ? 0 : when);
	};

	/* ---------- the fire ---------- */
	let noise = null;
	const field = (w, h) => {
		// soft noise + the way the fire runs: from the lower left corner upwards
		if (noise && noise.w === w && noise.h === h) return noise.d;
		const grid = (n) => Array.from({ length: (n + 2) * (n * 2 + 2) }, Math.random);
		const [a, b] = [grid(5), grid(13)];
		const read = (g, n, u, v) => {
			const [i, j] = [Math.floor(u * n), Math.floor(v * n * 1.42)];
			const [f, q] = [u * n - i, v * n * 1.42 - j].map((t) => t * t * (3 - 2 * t));
			const p = (x, y) => g[y * (n + 2) + x] || 0;
			return (p(i, j) * (1 - f) + p(i + 1, j) * f) * (1 - q) + (p(i, j + 1) * (1 - f) + p(i + 1, j + 1) * f) * q;
		};
		const d = new Float32Array(w * h);
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
			const [u, v] = [x / w, y / h];
			d[y * w + x] = (1 - v) * 0.52 + u * 0.12 + read(a, 5, u, v) * 0.26 + read(b, 13, u, v) * 0.1;
		}
		noise = { w, h, d };
		return d;
	};
	/** Burns a card that lies at p (centre, scale) with the size W × H px. */
	const burn = (host, p, W, H, c, ms) => {
		if (quick) return;
		const k = Math.min(2, window.devicePixelRatio || 1) * 0.9;
		const [w, h] = [Math.round(W * k), Math.round(H * k)];
		const pad = Math.round(w * 0.45);
		const cv = document.createElement('canvas');
		cv.className = 'pd-burn';
		[cv.width, cv.height] = [w + pad * 2, h + pad * 2];
		cv.style.cssText = `left:${p.x - W / 2 - pad / k}px;top:${p.y - H / 2 - pad / k}px;width:${W + (pad * 2) / k}px;height:${H + (pad * 2) / k}px`;
		const x = cv.getContext('2d', { willReadFrequently: true });
		const src = document.createElement('canvas');
		[src.width, src.height] = [w, h];
		const sx = src.getContext('2d', { willReadFrequently: true });
		paintCard(sx, w, h, c);
		const pic = sx.getImageData(0, 0, w, h);
		const now = sx.createImageData(w, h);
		const f = field(w, h);
		host.appendChild(cv);
		const sparks = [];
		const t0 = performance.now();
		let last = t0;
		const step = (t) => {
			if (!cv.isConnected) return;
			const u = Math.min(1, (t - t0) / ms);
			const dt = Math.min(0.05, (t - last) / 1000);
			last = t;
			const q = -0.08 + u * 1.2;
			const [a, o] = [pic.data, now.data];
			const edge = [];
			for (let i = 0, j = 0; i < f.length; i++, j += 4) {
				const e = f[i] - q;
				if (e < 0) { o[j + 3] = 0; continue; }
				o[j + 3] = 255;
				if (e < 0.016) { o[j] = 255; o[j + 1] = 236; o[j + 2] = 170; if (i % 37 === 0) edge.push(i); }
				else if (e < 0.04) { o[j] = 255; o[j + 1] = 138; o[j + 2] = 34; }
				else {
					const m = e < 0.14 ? 0.12 + ((e - 0.04) / 0.1) * 0.88 : 1; // charred
					o[j] = a[j] * m + (1 - m) * 26;
					o[j + 1] = a[j + 1] * m * (0.7 + 0.3 * m);
					o[j + 2] = a[j + 2] * m * (0.5 + 0.5 * m);
				}
			}
			sx.putImageData(now, 0, 0);
			x.clearRect(0, 0, cv.width, cv.height);
			x.drawImage(src, pad, pad);
			x.globalCompositeOperation = 'lighter';
			for (let i = 0; i < 9 && edge.length; i++) {
				const e = edge[Math.floor(Math.random() * edge.length)];
				const [ex, ey] = [pad + (e % w), pad + Math.floor(e / w)];
				sparks.push({ x: ex, y: ey, r: w * (0.07 + Math.random() * 0.09), vy: -h * (0.25 + Math.random() * 0.4), vx: (Math.random() - 0.5) * w * 0.35, a: 1, hot: Math.random() < 0.24 });
			}
			for (const s of sparks) {
				s.a -= dt * (s.hot ? 1.1 : 3.2);
				if (s.a <= 0) continue;
				s.x += (s.vx + Math.sin(t / 90 + s.r) * w * 0.12) * dt;
				s.y += s.vy * dt;
				if (s.hot) {
					x.fillStyle = `rgba(255,${150 + 90 * s.a},80,${s.a})`;
					x.fillRect(s.x, s.y, k * 1.7, k * 1.7);
					continue;
				}
				const g = x.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * s.a);
				g.addColorStop(0, `rgba(255,170,60,${0.42 * s.a})`);
				g.addColorStop(1, 'rgba(255,70,10,0)');
				x.fillStyle = g;
				x.beginPath();
				x.arc(s.x, s.y, s.r * s.a, 0, 7);
				x.fill();
			}
			x.globalCompositeOperation = 'source-over';
			if (u < 1 || sparks.some((s) => s.a > 0)) requestAnimationFrame(step);
			else cv.remove();
		};
		requestAnimationFrame(step);
	};
	return { make, show, set, go, land, burn, turn };
}
