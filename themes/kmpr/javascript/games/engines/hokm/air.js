/**
 * «حکم»: cards in the air. A flight is a stand-in with two faces that moves from one place to another (transform only) and
 * turns over on the way if asked; the real card waits hidden at the target until it lands. Everything in the air can be
 * finished at once (settle), so a tap, a reload or the next move never waits for a picture.
 */
import { cardClass, cardFace, use } from './cards.js';

export function createAir(root, { calm, speed }) {
	const air = new Set();
	/** Centre, width and tilt of a card on the table. */
	const spot = (el, r = Number(el.dataset.r) || 0) => {
		const a = root.getBoundingClientRect();
		const b = el.getBoundingClientRect();
		return { x: b.left + b.width / 2 - a.left, y: b.top + b.height / 2 - a.top, w: el.offsetWidth * (Number(el.dataset.z) || 1), r };
	};
	const job = (ms, fn) => {
		const t = { at: performance.now() + ms, id: 0 };
		t.finish = () => {
			if (!air.delete(t)) return;
			clearTimeout(t.id);
			fn();
		};
		t.id = setTimeout(t.finish, ms);
		air.add(t);
		return t;
	};
	/** fn after ms (shorter in the quick mode); settle() runs it at once. */
	const later = (ms, fn) => job(calm ? 0 : ms * speed(), fn);
	/**
	 * from, to = spots · c = card (-1: only its back is known) · up = [face up at the start, at the end] · el = the real card
	 * at the target (hidden meanwhile) · lift = how much it grows on the way · done() when it has landed.
	 */
	const fly = ({ from, to, el, c = -1, up = [0, 0], ms = 300, delay = 0, lift = 0.06, spin = 0, ease = 'cubic-bezier(.3,.05,.25,1)', fade = false, done }) => {
		if (el) el.classList.add('is-air');
		const land = () => {
			if (el) el.classList.remove('is-air');
			if (done) done();
		};
		if (calm || !root.animate) {
			if (el && el.animate) el.animate({ opacity: [0, 1] }, { duration: 160 });
			return void land();
		}
		const k = speed();
		const W = Math.max(from.w, to.w); // drawn at its largest size, so it stays sharp
		const g = document.createElement('div');
		g.className = 'hk-fx';
		g.style.cssText = `--fw:${W}px;width:${W}px;height:${W * 1.42}px;left:${to.x - W / 2}px;top:${to.y - W * 0.71}px`;
		// only a card that turns over needs two faces (3D); the others are one flat picture
		const [a, b] = c < 0 ? [0, 0] : up;
		const face = c >= 0 ? `<span class="${cardClass(c)}" style="--cw:${W}px;--ch:${W * 1.42}px">${cardFace(c)}</span>` : '';
		g.innerHTML = a === b ? (a ? face : '<span class="hk-bk"></span>') : `<span class="hk-fx__in">${face}<span class="hk-bk"></span></span>`;
		root.appendChild(g);
		const s = from.w / W;
		const e = to.w / W;
		const at = (p) => `translate(${((from.x - to.x) * (1 - p)).toFixed(1)}px,${((from.y - to.y) * (1 - p)).toFixed(1)}px) rotate(${(from.r + (to.r - from.r) * p + spin * Math.sin(Math.PI * p)).toFixed(1)}deg) scale(${(s + (e - s) * p + lift * Math.sin(Math.PI * p) * 2).toFixed(3)})`;
		const o = { duration: ms * k, delay: delay * k, easing: ease, fill: 'both' };
		g.animate({ transform: [at(0), at(0.5), at(1)], opacity: fade ? [1, 1, 0] : [1, 1, 1] }, o);
		if (a !== b) g.firstChild.animate({ transform: [`rotateY(${a ? 0 : 180}deg)`, `rotateY(${b ? 0 : 180}deg)`] }, { ...o, easing: 'ease-in-out' });
		return job((ms + delay) * k, () => {
			g.remove();
			land();
		});
	};
	/** Something short that only decorates: no timer waits for it. */
	const flash = (cls, css, html, frames, opts) => {
		const el = document.createElement('span');
		el.className = cls;
		el.style.cssText = css;
		el.innerHTML = html;
		root.appendChild(el);
		el.animate(frames, { fill: 'both', ...opts }).onfinish = () => el.remove();
		setTimeout(() => el.remove(), (opts.duration + (opts.delay || 0)) * 1.5 + 200);
	};
	/** A cut: a slash of light along the way of the trump and a few small suits where it lands. `hard` = over a trump. */
	const cutFx = (from, to, suit, at, hard, few) => {
		if (calm || !root.animate) return;
		const dx = to.x - from.x;
		const dy = to.y - from.y;
		const len = Math.min(Math.hypot(dx, dy) * 0.9, to.w * (hard ? 4.2 : 3.2));
		const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
		const over = to.w * 0.55; // it runs on a little behind the card
		flash(`hk-slash hk-g${suit}`, `width:${len}px;left:${to.x - len}px;top:${to.y - 3}px;transform-origin:100% 50%`, '', { transform: [`rotate(${deg}deg) translateX(${-len * 0.35}px) scaleX(.15)`, `rotate(${deg}deg) translateX(${over * 0.4}px) scaleX(1)`, `rotate(${deg}deg) translateX(${over}px) scaleX(.1)`], opacity: [0, 1, 0] }, { duration: 260, delay: at - 130, easing: 'ease-out' });
		const n = few ? 3 : hard ? 7 : 5;
		for (let i = 0; i < n; i++) {
			const a = ((deg + 180 + (i - (n - 1) / 2) * (190 / n) + (i % 2 ? 9 : -9)) * Math.PI) / 180;
			const d = to.w * (0.95 + (i % 3) * 0.22) * (hard ? 1.2 : 1);
			const s = to.w * (0.2 + (i % 2) * 0.07);
			flash(`hk-spark hk-g${suit}`, `width:${s}px;height:${s}px;left:${to.x - s / 2}px;top:${to.y - s / 2}px`, use('s' + suit), { transform: ['translate(0,0) scale(.4)', `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(${(i % 2 ? 1 : -1) * 80}deg) scale(1)`], opacity: [1, 1, 0] }, { duration: 380, delay: at, easing: 'cubic-bezier(.1,.7,.3,1)' });
		}
	};
	/** A riffle over the pack: two halves, the cards fall into each other, two taps to square it up (about a second). */
	const riffle = (at, ms) => {
		const N = 14;
		const box = document.createElement('div');
		box.className = 'hk-riffle';
		box.style.cssText = `--fw:${at.w}px;left:${at.x - at.w / 2}px;top:${at.y - at.w * 0.71}px;width:${at.w}px;height:${at.w * 1.42}px`;
		for (let i = 0; i < N; i++) {
			const el = document.createElement('span');
			const side = i % 2 ? 1 : -1;
			const h = (i >> 1) * -0.9; // height inside its half
			const drop = 0.3 + (i / N) * 0.34;
			el.className = 'hk-bk';
			box.appendChild(el);
			const half = `translate(${side * 60}%, ${h}px) rotate(${side * -7}deg)`;
			const bent = `translate(${side * 56}%, ${h - 5}px) rotate(${side * -12}deg)`;
			const done = `translate(0, ${-i * 0.35}px) rotate(${side * 1.6}deg)`;
			el.animate([{ transform: `translate(0, ${-i * 0.35}px)`, offset: 0 }, { transform: half, offset: 0.17 }, { transform: bent, offset: drop }, { transform: done, offset: drop + 0.12 }, { transform: done, offset: 0.8 }, { transform: `translate(0, ${-i * 0.35}px)`, offset: 0.88 }, { transform: `translate(0, ${-i * 0.35}px)`, offset: 1 }], { duration: ms, easing: 'ease-in-out', fill: 'both' });
		}
		box.animate([{ transform: 'none', offset: 0.78 }, { transform: 'scale(1.03, .97)', offset: 0.85 }, { transform: 'none', offset: 0.91 }, { transform: 'scale(.985, 1.02)', offset: 0.96 }, { transform: 'none', offset: 1 }], { duration: ms });
		root.appendChild(box);
		return job(ms, () => box.remove());
	};
	return {
		spot,
		fly,
		later,
		cutFx,
		riffle,
		get busy() {
			return air.size;
		},
		/** Land everything now (only what is overdue: a hidden tab does not run its timers on time). */
		settle(overdue = false) {
			const now = performance.now() - 60;
			for (let i = 0; i < 400; i++) {
				const t = [...air].filter((x) => !overdue || x.at < now).sort((a, b) => a.at - b.at)[0];
				if (!t) return;
				t.finish();
			}
		},
		/** Throw away what is in the air without its consequences. */
		drop() {
			for (const t of air) clearTimeout(t.id);
			air.clear();
			root.querySelectorAll('.hk-fx, .hk-riffle').forEach((x) => x.remove());
		},
	};
}
