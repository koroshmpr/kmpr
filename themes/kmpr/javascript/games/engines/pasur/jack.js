/**
 * «پاسور»: the jack comes out of his card and clears the table himself. Four ways, all his own drawing:
 * the broom, the lance, the cap, the bundle (بقچه). Which one: by the number of the move, so everybody at the table sees the same.
 * He only moves the cards and himself; the pile, the points and the last flight are the engine's (sweep()).
 */
import { CREAMY, GOLD, HAIR, LIGHT, SKIN, face, neck } from '../pasur-art.js';

const BOOT = '#3a2114';
const calmMouth = `<path d="M64 40.2c-2.4-1-5.2-.6-7 1.1 2.4.7 4.9.6 7-.2 2.1.8 4.6.9 7 .2-1.8-1.7-4.6-2.1-7-1.1z" fill="${HAIR}"/><path d="M61.7 43.3h4.6" stroke="#a5483f" stroke-width="1.3" stroke-linecap="round"/>`;
const CAP = `<path d="M51 26c-1-13 5-17 14-17 8 0 13 5 12 17-7-3-19-3-26 0z" fill="var(--cloth2)"/><path d="M50.5 26.5c7-3.5 20-3.5 27 0v-5c-7-3.5-20-3.5-27 0z" fill="${GOLD}"/><path d="M55 22.6h.1M59.5 21.7h.1M64 21.4h.1M68.5 21.7h.1M73 22.6h.1" stroke="var(--cloth)" stroke-width="2.2" stroke-linecap="round"/><path d="M57 18C49 16 45 11 46 6c5 0 11 4 13 11z" fill="${CREAMY}" stroke="${GOLD}" stroke-width=".9"/>`;
/** An arm that hangs from the shoulder (x, 57); `tool` is held in the hand and turns with it. */
const arm = (cls, x, tool = '') => `<g class="ps-jk__arm ${cls}" style="transform-origin:${x}px 57px">${tool}<path d="M${x} 57V88" stroke="var(--cloth)" stroke-width="13" stroke-linecap="round"/><path d="M${x} 57V88" stroke="#000" stroke-opacity=".12" stroke-width="13" stroke-linecap="round"/><path d="M${x - 6.5} 90h13" stroke="${GOLD}" stroke-width="4"/><circle cx="${x}" cy="97" r="6" fill="${SKIN}"/><path d="M${x - 3} 96.500h6M${x - 3} 99h6" stroke="#b77f4f" stroke-width=".8"/></g>`;
const BROOM = `<path d="M88 50V150" stroke="#8a5a2b" stroke-width="3.6" stroke-linecap="round"/><path d="M82 148h12l12 34c-11 5-25 5-36 0z" fill="#d9ab55"/><path d="M80 154h16" stroke="var(--cloth2)" stroke-width="3.4"/><path d="M80 181l4-22M88 184v-25M96 181l-4-22M74 180l6-20M102 180l-6-20" stroke="#a87a2c" stroke-width="1.2"/>`;
const LANCE = `<path d="M88 178V-6" stroke="#7a4a21" stroke-width="3.2" stroke-linecap="round"/><path d="M88-30l6.500 13L88-6l-6.500-11z" fill="#dfe5ee" stroke="#5b6478" stroke-width="1"/><path d="M83-4h10" stroke="var(--cloth2)" stroke-width="4"/>`;
const TOOLS = [BROOM, LANCE, '', ''];
/** 128 × 200, feet at (64, 196). */
const figure = (way) => `<svg viewBox="0 0 128 200" aria-hidden="true">
	<ellipse cx="64" cy="195" rx="34" ry="5" fill="#000" opacity=".3"/>
	<g fill="var(--cloth2)"><path d="M46 122h17l-2 54H48z"/><path d="M65 122h17l-2 54H67z"/></g>
	<g fill="${BOOT}"><path d="M47 164h15v28H42c-7 0-10-5-9-10 5 3 13 1 14-6z"/><path d="M66 164h15c1 7 9 9 14 6 1 5-2 10-9 10v12H66z" transform="translate(0 0)"/></g>
	<g class="ps-jk__top">
	<path d="M47 52c5-5 29-5 34 0l11 72c-13 7-43 7-56 0z" fill="var(--cloth)"/>
	<path d="M53 48h22L68 74v52h-8V74z" fill="var(--cloth2)"/><path d="M53 48l7 26v52M75 48l-7 26v52" fill="none" stroke="${GOLD}" stroke-width="2.4"/>
	<path d="M37 119c13 7 41 7 54 0" fill="none" stroke="${GOLD}" stroke-width="2.4" stroke-dasharray="3.500 2.500"/>
	<path d="M42 88h44l1.500 8H40.500z" fill="${GOLD}"/><rect x="59" y="86.500" width="10" height="11" rx="1.500" fill="${LIGHT}" stroke="#8a5f14" stroke-width="1"/>
	${arm('is-l', 42)}
	<g class="ps-jk__head"><path d="M50 26c-2 9-2 15 1 19h26c3-4 3-10 1-19z" fill="${HAIR}"/>${neck}${face(calmMouth, 1.8)}<path d="M51 29c-2-13 5-18 13-18s15 5 13 18c-3-6-7-8-13-8s-10 2-13 8z" fill="${HAIR}"/><g class="ps-jk__cap">${CAP}</g></g>
	${arm('is-r', 88, TOOLS[way])}
	</g></svg>`;
/** The cloth of the bundle, open and tied. */
const CLOTH = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M2 2h96v96H2z" fill="#1f6f72"/><path d="M7 7h86v86H7z" fill="none" stroke="#f0dcae" stroke-width="2" stroke-dasharray="5 3"/><path d="M50 22 78 50 50 78 22 50z" fill="none" stroke="#f0dcae" stroke-opacity=".8" stroke-width="2.500"/><g fill="#f0b94a"><circle cx="50" cy="50" r="7"/><circle cx="20" cy="20" r="4"/><circle cx="80" cy="20" r="4"/><circle cx="20" cy="80" r="4"/><circle cx="80" cy="80" r="4"/></g></svg>`;
const KNOT = `<svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="93" rx="36" ry="5" fill="#000" opacity=".3"/><path d="M50 34c22 0 42 20 40 40-1 14-14 20-40 20S11 88 10 74c-2-20 18-40 40-40z" fill="#1f6f72"/><path d="M50 36c-14 14-22 34-24 56M50 36c14 14 22 34 24 56M50 38v56" fill="none" stroke="#15504f" stroke-width="2.400"/><path d="M14 66c20 10 52 10 72 0" fill="none" stroke="#f0dcae" stroke-width="2.400" stroke-dasharray="5 4"/><path d="M48 36C34 34 24 24 26 10c12 2 22 12 24 26zM52 36c14-2 24-12 22-26-12 2-22 12-24 26z" fill="#2a8a8c" stroke="#15504f" stroke-width="1.600"/><ellipse cx="50" cy="36" rx="9" ry="7" fill="#f0b94a"/></svg>`;
export const WAYS = ['broom', 'lance', 'cap', 'bundle'];

/**
 * layer = where the cards lie · at(el, x, y, scale, turn, ms) moves a card · wait(ms) · sfx(name | tones)
 * play({ jack, suit, cards: [{ el, x, y }], field, tw, way }) → resolves when all cards are with him
 */
export function createJack(layer, { at, wait, sfx }) {
	let box = null;
	const anims = new Set();
	const run = (el, frames, ms, o = {}) => {
		if (!el || !el.animate) return;
		const a = el.animate(frames, { duration: ms, easing: 'cubic-bezier(.35,.05,.25,1)', fill: 'forwards', ...o });
		anims.add(a);
		return a;
	};
	const clear = () => {
		anims.forEach((a) => a.cancel());
		anims.clear();
		box && box.remove();
		box = null;
	};
	const turn = (g, list, ms, o) => run(g, list.map((d) => ({ transform: `rotate(${d}deg)` })), ms, o);

	const play = async ({ jack, suit, cards, field, tw, way }) => {
		clear();
		// as tall as the table allows, a little below the middle
		const H = Math.max(104, Math.min(field.h * 0.66, field.w * 1.05, 250));
		const W = H * 0.64;
		const x = field.cx;
		const feet = Math.min(field.y + field.h + 8, field.cy + H * 0.56);
		at(jack, x, feet - 6, Math.min(1, tw.k) * 0.9, 0, 260);
		await wait(230);
		box = document.createElement('div');
		box.className = `ps-jk ps-x${suit} is-${WAYS[way]}`;
		box.style.cssText = `left:${x - W / 2}px;top:${feet - H}px;width:${W}px;height:${H}px`;
		box.innerHTML = figure(way);
		layer.appendChild(box);
		const q = (s) => box.querySelector(s);
		const [r, l, cap, up] = [q('.is-r'), q('.is-l'), q('.ps-jk__cap'), q('.ps-jk__top')];
		turn(l, [14, 14], 1);
		turn(r, [-14, -14], 1);
		run(box, [{ transform: 'translateY(12%) scale(.2)', opacity: 0 }, { transform: 'translateY(-4%) scale(1.04)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], 320, { easing: 'ease-out' });
		sfx('card_turn');
		await wait(340);
		const n = cards.length;
		const near = (c) => Math.abs(c.x - x) + Math.abs(c.y - feet);
		if (way === 0) {
			// two strokes: what lies at the right, then what lies at the left
			const heap = { x: x - W * 0.1, y: feet - 4 };
			const right = cards.filter((c) => c.x >= x).sort((a, b) => near(a) - near(b));
			const left = cards.filter((c) => c.x < x).sort((a, b) => near(a) - near(b));
			const half = async (list, s) => {
				turn(up, [0, s * 7, s * -5], 420);
				turn(r, [-14, s * -64, s * 34], 420);
				await wait(170);
				sfx('card_gather');
				list.forEach((c, i) => at(c.el, heap.x + s * (6 - (i % 4) * 4), heap.y - (i % 5) * 3, tw.k * 0.72, s * 30 + i * 23, 300));
				await wait(290);
			};
			if (right.length) await half(right, 1);
			if (left.length) await half(left, -1);
			turn(up, [-5, 0], 160);
			await wait(120);
		} else if (way === 1) {
			// one card after the other goes onto the lance, then he lifts it
			const tip = { x: x + W * 0.19, y: feet - H * 1.02 };
			const low = { x: x + W * 0.19, y: feet - H * 0.62 };
			const gap = Math.max(48, Math.min(120, 620 / n));
			turn(r, [-14, 0], 160);
			for (let i = 0; i < n; i++) {
				const p = n > 1 ? i / (n - 1) : 0.4;
				const c = cards[i];
				c.el.style.zIndex = 8;
				at(c.el, low.x + (tip.x - low.x) * p, low.y + (tip.y - low.y) * p, tw.k * 0.5, (i % 2 ? 1 : -1) * (4 + (i % 3) * 3), 190);
				run(up, [{ transform: 'none' }, { transform: 'translateY(2.500px)' }, { transform: 'none' }], 130, { delay: 130 });
				sfx('card_lay');
				await wait(gap);
			}
			await wait(240);
		} else if (way === 2) {
			// the cap comes off, the cards jump in, and on it goes again
			const cx = x;
			const cy = feet - H * 0.46;
			run(cap, [{ transform: 'none' }, { transform: 'translate(-26px, 20px) rotate(-100deg)', offset: 0.55 }, { transform: 'translate(0, 112px) rotate(-180deg)' }], 300);
			turn(l, [14, -46], 260);
			turn(r, [-14, 46], 260);
			await wait(280);
			const gap = Math.max(46, Math.min(110, 560 / n));
			cards.slice().sort((a, b) => a.y - b.y).forEach((c, i) => {
				c.el.style.zIndex = 8;
				run(c.el, [{ translate: '0 0' }, { translate: `0 ${-tw.w * 0.5}px`, offset: 0.5 }, { translate: '0 0' }], 260, { delay: i * gap, fill: 'none', easing: 'ease-out' });
				c.el.style.transitionDelay = i * gap + 'ms';
				at(c.el, cx, cy, tw.k * 0.14, 160, 260);
			});
			for (let i = 0; i < n; i++) {
				if (i % 2 === 0) sfx('card_deal');
				await wait(gap);
			}
			await wait(230);
			cards.forEach((c) => ((c.el.style.transitionDelay = ''), (c.el.style.opacity = 0)));
			run(cap, [{ transform: 'translate(0, 112px) rotate(-180deg)' }, { transform: 'translate(-22px, 30px) rotate(-90deg)', offset: 0.5 }, { transform: 'none' }], 260);
			turn(l, [-46, 14], 260);
			turn(r, [46, -14], 260);
			await wait(300);
			cards.forEach((c) => (c.el.style.opacity = ''));
		} else {
			// the cloth goes over everything and comes back as a bundle
			const xs = cards.map((c) => c.x);
			const ys = cards.map((c) => c.y);
			const [a, b, t, d] = [Math.min(...xs) - tw.w * 0.6, Math.max(...xs) + tw.w * 0.6, Math.min(...ys) - tw.w * 0.85, Math.max(...ys) + tw.w * 0.85];
			const cl = document.createElement('div');
			cl.className = 'ps-jk__cloth';
			const L = x - W / 2;
			const T = feet - H;
			cl.style.cssText = `left:${a - L}px;top:${t - T}px;width:${b - a}px;height:${d - t}px`;
			cl.innerHTML = CLOTH;
			box.prepend(cl);
			const hx = x - (a + b) / 2;
			const hy = feet - H * 0.14 - (t + d) / 2;
			turn(l, [14, 120], 260);
			turn(r, [-14, -120], 260);
			run(cl, [{ transform: `translate(${hx}px, ${hy - H * 0.3}px) scale(.08)`, opacity: 1 }, { transform: 'none', opacity: 1 }], 340);
			sfx([['noise', 900, 300, 0.26, 0.12, 0]]);
			await wait(400);
			cards.forEach((c) => at(c.el, x, feet - H * 0.12, tw.k * 0.2, 0, 280));
			turn(l, [120, 20], 280);
			turn(r, [-120, -20], 280);
			run(cl, [{ transform: 'none', borderRadius: '0' }, { transform: `translate(${hx}px, ${hy}px) rotate(20deg) scale(${(W * 0.5) / (b - a)}, ${(W * 0.5) / (d - t)})`, borderRadius: '50%' }], 280, { easing: 'ease-in' });
			sfx('card_gather');
			await wait(290);
			cl.remove();
			const k = document.createElement('div');
			k.className = 'ps-jk__knot';
			k.innerHTML = KNOT;
			box.appendChild(k);
			run(k, [{ transform: 'scale(1.15, .8)' }, { transform: 'scale(.95, 1.08)', offset: 0.6 }, { transform: 'none' }], 220);
			cards.forEach((c) => (c.el.style.opacity = 0));
			await wait(330);
			cards.forEach((c) => (c.el.style.opacity = ''));
		}
		// back into his card
		run(box, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-5%) scale(1.03)', opacity: 1, offset: 0.3 }, { transform: 'translateY(14%) scale(.15)', opacity: 0 }], 260, { easing: 'ease-in' });
		await wait(200);
		cards.forEach((c) => (c.el.style.zIndex = ''));
		const old = box;
		box = null;
		setTimeout(() => old.remove(), 120);
	};
	return { play, clear, figure };
}
