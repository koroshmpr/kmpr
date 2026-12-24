/**
 * How «بیبو» dances while the hub's music plays: one move at a time, each starting on the beat (event kmpr:hub-music of
 * lib/hub-music.js). Used on the running board (gapo.js) and on the card of the suggestion box (ask-stage.js).
 */
export const BEAT = 60000 / 102; // BPM of lib/hub-music.js
export const music = { on: false, at: 0 };
addEventListener('kmpr:hub-music', (e) => { music.on = e.detail.on; music.at = e.detail.at; });

/** Draws from a shuffled deck: nothing comes back before everything has been seen. key: goes on at the next visit. */
export function deck(key) {
	let left = [], last = '';
	try { left = (key && JSON.parse(localStorage.getItem(key))) || []; } catch (e) { /* private mode */ }
	return {
		next(all) {
			left = left.filter((k) => all.includes(k));
			if (!left.length) { left = all.map((k) => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map((a) => a[1]); if (left.length > 1 && left[0] === last) left.push(left.shift()); }
			last = left.shift();
			try { if (key) localStorage.setItem(key, JSON.stringify(left)); } catch (e) { /* private mode */ }
			return last;
		},
	};
}

/** el: who moves (left = 0, transform only) · px: his body · face(name) · get/set: his x · room(): largest x */
export function dancer({ el, px, face, get, set, room }) {
	let live = [], go = 0, last = '';
	const bag = deck();
	let joy = false;
	const show = (f) => { face(f); px.toggleAttribute('data-joy', joy && f !== 'open'); };
	// from the side and from the front, feet (and shoulders) as parts of their own
	px.insertAdjacentHTML('beforeend', '<svg class="is-f" viewBox="0 0 10 10"><use class="is-teeth" href="#kc-gapo-f"/><use class="is-lips" href="#kc-gapo-h"/><use class="is-joy" href="#kc-gapo-j"/><use class="is-huff" href="#kc-gapo-k"/><path d="M1 9h2v1H1z"/><path d="M6 9h2v1H6z"/></svg><svg class="is-g" viewBox="0 0 10 10"><path d="M-2 4h2v3h-2z"/><path d="M10 4h2v3h-2z"/><use class="is-open-eyes" href="#kc-gapo-g"/><use class="is-joy" href="#kc-gapo-i"/><use class="is-wow" href="#kc-gapo-l"/><path d="M1 9h2v1H1z"/><path d="M7 9h2v1H7z"/></svg>');
	const [s1, s2] = px.querySelectorAll('.is-f path'), [armL, armR, footL, footR] = px.querySelectorAll('.is-g path');
	/** Moves a part through [x, y] steps (his own pixels), one cycle in so many beats. */
	const part = (node, steps, beats, times, late = 0, soft = true) => run(node, steps.map(([a, b]) => ({ transform: `translate(${a}px,${b}px)`, easing: soft ? 'cubic-bezier(.3,0,.2,1)' : 'steps(1)' })), { duration: BEAT * beats, iterations: times, iterationStart: late });
	const body = (frames, beats, times = 1, soft = true) => run(px, frames.map((t) => ({ transform: t, easing: soft ? 'ease-in-out' : 'steps(1)' })), { duration: BEAT * beats, iterations: times });
	const front = () => { px.style.transform = 'none'; show('bop'); };
	const run = (node, frames, o) => { const a = node.animate(frames, o); live.push(a); return a.finished.then(() => true, () => false); };
	const tx = (v) => `translate(${v}px,0)`;
	const travel = async (to, beats, step) => {
		const from = get(), n = step ? beats : 1;
		set(to);
		return run(el, Array.from({ length: n + 1 }, (_, i) => ({ transform: tx(from + ((to - from) * i) / n), easing: step ? 'cubic-bezier(.3,0,.2,1)' : 'linear' })), { duration: BEAT * beats });
	};
	/** A free stretch of d px, to the side that has the room; prefers the way he looks. */
	const aim = (d, side) => { const x = get(), R = room(); if (x + d * side > R || x + d * side < 0) side = -side; return [Math.max(0, Math.min(R, x + d * side)), side]; };
	let way = 1;
	const MOVE = {
		/** struts along, bouncing (the bounce is CSS) */
		async strut() { const [to, s] = aim(150, way); way = s; px.style.transform = `scaleX(${s})`; show('walk'); await travel(to, 4); },
		/** glides backwards: looks one way, slides the other, one push a beat */
		async slide() {
			const [to, s] = aim(130, -way);
			way = -s;
			px.style.transform = `scaleX(${way})`;
			show('slide');
			// one foot flat and pulled back, the other up on its toes coming forward, then they change
			const foot = [[1.6, 0], [-1.6, 0], [-1.2, -0.9], [0.9, -0.9], [1.6, 0]];
			part(s1, foot, 2, 2);
			part(s2, foot, 2, 2, 0.5);
			run(px, [{ transform: `scaleX(${way}) rotate(0)` }, { transform: `scaleX(${way}) rotate(-9deg)`, offset: 0.12 }, { transform: `scaleX(${way}) rotate(-9deg)`, offset: 0.9 }, { transform: `scaleX(${way})` }], { duration: BEAT * 4 });
			await travel(to, 4, true);
		},
		/** two to the side and two back */
		async step() {
			front();
			part(footL, [[0, 0], [-1, -1], [0, 0]], 1, 4);
			part(footR, [[0, 0], [1, -1], [0, 0]], 1, 4, 0.5);
			part(armL, [[0, 0], [0, -1.5], [0, 0]], 1, 4);
			part(armR, [[0, 0], [0, -1.5], [0, 0]], 1, 4, 0.5);
			const x = get(), [to] = aim(28, way);
			run(px, [{ transform: 'none' }, { transform: 'scale(1.12,.82)' }, { transform: 'none' }], { duration: BEAT, iterations: 4 });
			run(el, [x, to, x, to, x].map((v) => ({ transform: tx(v), easing: 'cubic-bezier(.2,0,.1,1)' })), { duration: BEAT * 4 });
			return live[live.length - 1].finished.catch(() => {});
		},
		/** shoulders up and down: together, together, then one after the other */
		async shoulders() {
			front();
			const up = [[0, 0], [0, -2.4], [0, 0]];
			part(armL, up, 1, 2);
			part(armR, up, 1, 2);
			body(['none', 'scale(1.03,.95)', 'none'], 1, 2);
			if (!(await run(el, [{ opacity: 1 }, { opacity: 1 }], { duration: BEAT * 2 }))) return;
			part(armL, up, 1, 2);
			part(armR, up, 1, 2, 0.5);
			await body(['none', 'rotate(6deg)', 'none', 'rotate(-6deg)', 'none'], 1, 2);
		},
		/** shoulders to the front and back, the chest follows */
		async roll() {
			front();
			part(armL, [[0, 0], [1.4, 0.4], [0, 0], [-1, -0.6], [0, 0]], 1, 4);
			part(armR, [[0, 0], [1, -0.6], [0, 0], [-1.4, 0.4], [0, 0]], 1, 4);
			await body(['none', 'scale(1.1,1.06) skewX(-5deg)', 'none', 'scale(.93,.97) skewX(5deg)', 'none'], 1, 4);
		},
		/** a robot: stiff, from one pose to the next */
		async robot() {
			front();
			part(armL, [[0, 0], [0, -3], [0, -3], [0, 2], [0, 0]], 4, 1, 0, false);
			part(armR, [[0, 0], [0, 2], [0, -3], [0, -3], [0, 0]], 4, 1, 0, false);
			await body(['none', 'rotate(10deg)', 'none', 'rotate(-10deg)', 'none'], 4, 1, false);
		},
		/** kicks left and right with a hop */
		async kick() {
			front();
			part(footL, [[0, 0], [-2.4, -1.6], [0, 0], [0, 0], [0, 0]], 2, 2);
			part(footR, [[0, 0], [0, 0], [0, 0], [2.4, -1.6], [0, 0]], 2, 2);
			part(armL, [[0, 0], [-0.8, -2], [0, 0]], 1, 4);
			part(armR, [[0, 0], [0.8, -2], [0, 0]], 1, 4);
			await body(['none', 'translateY(-7px) rotate(5deg)', 'none', 'translateY(-7px) rotate(-5deg)', 'none'], 2, 2);
		},
		/** a wave through the whole of him, ending in both arms up */
		async wave() {
			front();
			part(armL, [[0, 0], [0, -3], [0, 0], [0, 1.5], [0, 0]], 2, 2);
			part(armR, [[0, 0], [0, 1.5], [0, 0], [0, -3], [0, 0]], 2, 2);
			await body(['none', 'skewX(12deg) scaleY(1.06)', 'scale(1.1,.86)', 'skewX(-12deg) scaleY(1.06)', 'none'], 2, 2);
		},
		/** spins and freezes in a leaning pose */
		async spin() {
			px.style.transform = 'none';
			show('front');
			if (!(await run(px, [1, -1, 1, -1, 1].map((v) => ({ transform: `scaleX(${v})` })), { duration: BEAT }))) return;
			show('open');
			await run(px, [{ transform: 'none' }, { transform: `scaleX(${way}) rotate(-12deg)`, offset: 0.12 }, { transform: `scaleX(${way}) rotate(-12deg)`, offset: 0.85 }, { transform: 'none' }], { duration: BEAT * 3 });
		},
	};
	return {
		names: Object.keys(MOVE),
		part, parts: { armL, armR, footL, footR },
		/** One move; resolves when it is over or cut short by stop(). */
		async move(name) {
			const me = ++go, off = (((performance.now() - music.at) % BEAT) + BEAT) % BEAT;
			joy = Math.random() < 0.5; // eyes closed with pleasure
			px.toggleAttribute('data-lips', joy || Math.random() < 0.4);
			await run(el, [{ opacity: 1 }, { opacity: 1 }], { duration: BEAT - off }); // up to the next beat
			if (me !== go) return;
			const names = Object.keys(MOVE);
			last = MOVE[name] ? name : bag.next(names);
			el.dataset.move = last;
			await MOVE[last]();
			live = [];
		},
		/** Stops where he is. */
		stop() {
			go++;
			if (!live.length) return;
			const x = new DOMMatrixReadOnly(getComputedStyle(el).transform).m41;
			live.forEach((a) => a.cancel());
			live = [];
			set(x);
		},
	};
}
