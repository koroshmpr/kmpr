/**
 * How «بیبو» dances while the hub's music plays: one move at a time, each starting on the beat (event kmpr:hub-music of
 * lib/hub-music.js). Used on the running board (gapo.js) and on the card of the suggestion box (ask-stage.js).
 */
import { worn } from './gapo-acts.js';
import { moves } from './gapo-moves.js';
import { lasts, TIRED } from './gapo-clock.js';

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

/** el: who moves (left = 0, transform only) · px: his body · face(name) · get/set: his x · low(), room(): smallest and largest x */
export function dancer({ el, px, face, get, set, room, low = () => 0 }) {
	let live = [], go = 0, last = '';
	const bag = deck();
	let joy = false;
	/** Nothing starts or ends with a jump: whatever a part shows at this moment is carried over into the next thing and fades there. */
	const top = new Map(), rest = new Map(), now = (n) => new DOMMatrix(getComputedStyle(n).transform.replace('none', ''));
	const join = (node, was, ms = 170, easing = 'ease-out') => {
		rest.get(node)?.cancel();
		rest.delete(node);
		const d = now(node).inverse().multiply(was);
		if (![d.a, d.d, d.e, d.f].every(Number.isFinite) || Math.abs(d.a - 1) + Math.abs(d.b) + Math.abs(d.c) + Math.abs(d.d - 1) + (Math.abs(d.e) + Math.abs(d.f)) / 20 < 0.02) return;
		const a = node.animate([{ transform: d.toString() }, { transform: 'matrix(1,0,0,1,0,0)' }], { duration: ms, easing, composite: 'add' });
		rest.set(node, a);
		a.finished.then(() => rest.get(node) === a && rest.delete(node), () => {});
	};
	const HOME = [260, 'cubic-bezier(.3,1.45,.5,1)']; // back on his feet, with a little give
	/** Where he stands and looks without any animation; a change of side is a turn. */
	const pose = (t) => { const was = now(px); px.style.transform = t; join(px, was); };
	const SIDE = ['', 'walk', 'open', 'slide'];
	const show = (f) => {
		const turned = SIDE.includes(px.dataset.face || '') !== SIDE.includes(f), was = turned && now(px).scale(0.3, 1);
		face(f);
		px.toggleAttribute('data-joy', joy && f !== 'open');
		if (turned) join(px, was); // narrow for a moment: he turns to us, or away
	};
	// from the side and from the front, feet (and shoulders) as parts of their own
	px.insertAdjacentHTML('beforeend', '<svg class="is-f" viewBox="0 0 10 10"><use class="is-teeth" href="#kc-gapo-f"/><use class="is-lips" href="#kc-gapo-h"/><use class="is-joy" href="#kc-gapo-j"/><use class="is-huff" href="#kc-gapo-k"/><path d="M1 9h2v1H1z"/><path d="M6 9h2v1H6z"/></svg><svg class="is-g" viewBox="0 0 10 10"><path d="M-2 4h2v3h-2z"/><path d="M10 4h2v3h-2z"/><use class="is-open-eyes" href="#kc-gapo-g"/><use class="is-joy" href="#kc-gapo-i"/><use class="is-wow" href="#kc-gapo-l"/><use class="is-blue" href="#kc-gapo-m"/><path d="M1 9h2v1H1z"/><path d="M7 9h2v1H7z"/></svg>');
	const [s1, s2] = px.querySelectorAll('.is-f path'), [armL, armR, footL, footR] = px.querySelectorAll('.is-g path');
	const SNAP = 'cubic-bezier(.95,0,.05,1)'; // a machine: holds, then goes in one quick move
	/** Moves a part through [x, y] steps (his own pixels), one cycle in so many beats. */
	const part = (node, steps, beats, times, late = 0, soft = true) => run(node, steps.map(([a, b]) => ({ transform: `translate(${a}px,${b}px)`, easing: soft ? 'cubic-bezier(.3,0,.2,1)' : SNAP })), { duration: BEAT * beats, iterations: times, iterationStart: late });
	const body = (frames, beats, times = 1, soft = true) => run(px, frames.map((t) => ({ transform: t, easing: soft ? 'ease-in-out' : SNAP })), { duration: BEAT * beats, iterations: times });
	const front = (happy = false) => { pose('none'); if (happy) joy = true; show('bop'); px.toggleAttribute('data-lips', joy); };
	/** Something he dances with: sits on his body until the move is over. */
	const prop = (rows, x, y) => { px.insertAdjacentHTML('beforeend', `<span class="kc-prop">${worn(rows, 'is-prop', x, y)}</span>`); const g = px.lastElementChild.firstElementChild; g.style.width = `${rows[0].length * 4}px`; g.style.height = `${rows.length * 4}px`; g.parentNode.animate([{ transform: 'translateY(14px) scale(.2)' }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.3,1.5,.5,1)' }); return g; };
	/** Puts it away again. */
	const drop = (...only) => Promise.all((only.length ? only.map((g) => g.parentNode) : [...px.querySelectorAll('.kc-prop:not(.is-out)')]).filter(Boolean).map((e) => {
		e.classList.add('is-out');
		return e.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(16px) scale(.2)', opacity: 0 }], { duration: 200, easing: 'ease-in' }).finished.catch(() => {}).then(() => e.remove());
	}));
	const run = (node, frames, o) => {
		if (node === el || !frames[0].transform) { const a = node.animate(frames, o); live.push(a); return a.finished.then(() => true, () => false); }
		// it keeps its last pose only until the next line of code decides what follows: something new, or home
		const was = now(node), a = node.animate(frames, { ...o, fill: 'forwards' });
		live.push(a);
		top.set(node, a);
		join(node, was);
		return a.finished.then(() => {
			const mine = top.get(node) === a, end = mine && now(node);
			a.cancel();
			if (mine) { top.delete(node); join(node, end, ...HOME); }
			return true;
		}, () => false);
	};
	/** Lets go of everything at once and comes back to his feet from wherever he is. */
	const ease = (...how) => {
		const was = [...new Set([...top.keys(), ...rest.keys()])].map((n) => [n, now(n)]);
		live.forEach((a) => a.cancel());
		live = [];
		top.clear();
		was.forEach(([n, m]) => join(n, m, ...how));
	};
	const tx = (v) => `translate(${v}px,0)`;
	const travel = async (to, beats, step) => {
		const from = get(), n = step ? beats : 1;
		set(to);
		return run(el, Array.from({ length: n + 1 }, (_, i) => ({ transform: tx(from + ((to - from) * i) / n), easing: step ? 'cubic-bezier(.3,0,.2,1)' : 'linear' })), { duration: BEAT * beats });
	};
	/** A free stretch of d px, to the side that has the room; prefers the way he looks. */
	const aim = (d, side) => { const x = get(), R = room(), L = low(); if (x + d * side > R || x + d * side < L) side = (R - x > x - L) ? 1 : -1; return [Math.max(L, Math.min(R, x + d * side)), side]; };
	let way = 1;
	const MOVE = {
		/** struts along, bouncing (the bounce is CSS) */
		async strut() { const [to, s] = aim(150, way); way = s; pose(`scaleX(${s})`); show('walk'); await travel(to, 4); },
		/** glides backwards: looks one way, slides the other, one push a beat */
		async slide() {
			const [to, s] = aim(130, -way);
			way = -s;
			pose(`scaleX(${way})`);
			show('slide');
			// one foot flat and pulled back, the other up on its toes coming forward, then they change
			const foot = [[1.6, 0], [-1.6, 0], [-1.2, -0.9], [0.9, -0.9], [1.6, 0]];
			part(s1, foot, 2, 2);
			part(s2, foot, 2, 2, 0.5);
			run(px, [{ transform: `scaleX(${way}) rotate(0)` }, { transform: `scaleX(${way}) rotate(-9deg)`, offset: 0.12 }, { transform: `scaleX(${way}) rotate(-9deg)`, offset: 0.9 }, { transform: `scaleX(${way})` }], { duration: BEAT * 4 });
			await travel(to, 4, true);
		},
		/** two to the side and two back: the foot on that side goes first, the other one closes up */
		async step() {
			front();
			const x = get(), [to, s] = aim(52, way), mid = (x + to) / 2;
			const lead = [[0, 0], [1.6, -1.1], [0.4, 0], [0, 0], [0, 0]], close = [[0, 0], [-0.8, 0], [-1.6, 0], [-0.4, -1.1], [0, 0]], back = (l) => l.map(([a, b]) => [-a, b]);
			const [first, second] = s > 0 ? [footR, footL] : [footL, footR], out = (l) => (s > 0 ? l : back(l));
			part(first, out(lead), 1, 2).then((on) => on && part(first, back(out(close)), 1, 2));
			part(second, out(close), 1, 2).then((on) => on && part(second, back(out(lead)), 1, 2));
			part(armL, [[0, 0], [0, -1.5], [0, 0]], 1, 4);
			part(armR, [[0, 0], [0, -1.5], [0, 0]], 1, 4, 0.5);
			run(px, [{ transform: 'none' }, { transform: `rotate(${s * 4}deg) translateY(-3px)` }, { transform: 'scale(1.08,.88)' }, { transform: 'none' }], { duration: BEAT, iterations: 2 })
				.then((on) => on && run(px, [{ transform: 'none' }, { transform: `rotate(${s * -4}deg) translateY(-3px)` }, { transform: 'scale(1.08,.88)' }, { transform: 'none' }], { duration: BEAT, iterations: 2 }));
			run(el, [x, mid, to, mid, x].map((v) => ({ transform: tx(v), easing: 'cubic-bezier(.2,0,.1,1)' })), { duration: BEAT * 4 });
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
			pose('none');
			show('front');
			if (!(await body(['none', 'scale(1.1,.84)', 'none'], 0.5))) return;
			if (!(await run(px, [1, -1, 1, -1, 1].map((v) => ({ transform: `scaleX(${v})` })), { duration: BEAT }))) return;
			show('open');
			await run(px, [{ transform: 'none' }, { transform: `scaleX(${way}) rotate(-12deg)`, offset: 0.12 }, { transform: `scaleX(${way}) rotate(-12deg)`, offset: 0.85 }, { transform: 'none' }], { duration: BEAT * 2.5 });
		},
	};
	Object.assign(MOVE, moves({ run, part, body, front, show, travel, aim, px, prop, parts: { armL, armR, footL, footR }, way: (v) => { if (v) way = v; return way; } }));
	const still = (beats) => run(el, [{ opacity: 1 }, { opacity: 1 }], { duration: BEAT * beats });
	const pick = (a) => a[Math.floor(Math.random() * a.length)];
	/** Between two dances he is just somebody who likes the song: strolls to another place, looks around, nods. And he gets tired. */
	const BREAK = {
		async amble() {
			const R = room(), from = get(), n = 3 + Math.floor(Math.random() * 4);
			const [to, s] = aim(Math.min(n * 24, Math.max(from - low(), R - from)), Math.random() < 0.7 ? way : -way);
			way = s;
			pose(`scaleX(${s})`);
			show('walk');
			await travel(to, Math.max(2, Math.abs(to - from) / 24));
		},
		async look() {
			joy = false;
			front();
			if (!(await body(['none', 'rotate(-5deg) translateX(-2px)', 'rotate(-5deg) translateX(-2px)', 'rotate(5deg) translateX(2px)', 'rotate(5deg) translateX(2px)', 'none'], 3))) return;
			await still(0.5);
		},
		async nod() {
			front(Math.random() < 0.6);
			part(armL, [[0, 0], [0, 0.6], [0, 0]], 1, 4);
			part(armR, [[0, 0], [0, 0.6], [0, 0]], 1, 4);
			await body(['none', 'scale(1.03,.94)', 'none'], 1, 4);
		},
	};
	const PUFF = ['.ww', 'www', 'ww.'], SWEAT = ['.t', 'tt', 'ww'], LIDS = ['rrr..rrr', 'mmm..mmm'], GASP = ['rmmr', 'mppm', 'rmmr'];
	/** Heavy lids and an open mouth over the face he has. */
	const weary = () => { const l = prop(LIDS, -16, -10), g = prop(GASP, -8, 4); run(g, [{ transform: 'none' }, { transform: 'scaleY(.8)' }, { transform: 'none' }], { duration: BEAT, iterations: 12 }); return [l, g]; };
	const breath = (x, y, n, gap) => run(prop(PUFF, x, y), [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'translate(3px,-1px) scale(.7)', opacity: 0.9, offset: 0.3 }, { transform: 'translate(12px,-12px) scale(1)', opacity: 0, offset: 0.8 }, { transform: 'scale(.2)', opacity: 0 }], { duration: BEAT * gap, iterations: n });
	const TIRED = {
		/** hands on his knees, out of breath, a drop runs down */
		async pant() {
			joy = false;
			front();
			px.removeAttribute('data-lips');
			part(armL, [[1.2, 2.2], [1.2, 1.6], [1.2, 2.2]], 1, 7);
			part(armR, [[-1.2, 2.2], [-1.2, 1.6], [-1.2, 2.2]], 1, 7);
			weary();
			breath(20, 2, 7, 1);
			run(prop(SWEAT, -30, -16), [{ transform: 'none', opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.3 }, { transform: 'translateY(16px)', opacity: 0 }], { duration: BEAT * 3.5, iterations: 2 });
			await body(['translateY(1px) scale(1.07,.86)', 'scale(1.01,.95)', 'translateY(1px) scale(1.07,.86)'], 1, 7);
		},
		/** drops on his bottom, gets his breath back, and pushes himself up again */
		async sit() {
			joy = false;
			front();
			const down = 'translateY(4px) scale(1.05,.94)', feet = [-0.3, -1.4];
			const tired = weary();
			part(armL, [[0, 0], [-0.4, -1.6], [-0.5, 2]], 1, 1).then((on) => on && part(armL, [[-0.5, 2], [-0.5, 1.7], [-0.5, 2]], 2, 5));
			part(armR, [[0, 0], [0.4, -1.6], [0.5, 2]], 1, 1).then((on) => on && part(armR, [[0.5, 2], [0.5, 1.7], [0.5, 2]], 2, 5));
			part(footL, [[0, 0], [0, 0], feet], 1, 1).then((on) => on && part(footL, [feet, feet], 10, 1));
			part(footR, [[0, 0], [0, 0], [0.3, -1.4]], 1, 1).then((on) => on && part(footR, [[0.3, -1.4], [0.3, -1.4], [0.3, -1.4], [0.3, -1.4], [0.6, -2], [0.3, -1.4], [0.6, -2], [0.3, -1.4]], 10, 1)); // a foot goes on with the song
			if (!(await body(['none', 'scale(1.06,.86)', 'translateY(4px) scale(1.16,.78)', down], 1))) return;
			breath(20, 2, 3, 2);
			if (!(await body([down, 'translateY(4px) scale(1.01,.99)', down], 2, 4))) return;
			drop(...tired); // better
			if (!(await body([down, `${down} rotate(6deg)`, down], 2))) return;
			await body([down, 'translateY(4px) scale(1.12,.82)', 'translateY(-5px) scale(.95,1.08)', 'none'], 1);
		},
	};
	const HEAVY = ['headspin', 'worm', 'flip', 'cossack', 'guitar'];
	let power = null, plan = [];
	/** What comes next when nobody asks for a certain dance: one dance, then a breather; after a long while (TIRED in gapo-clock.js) he is out of breath. */
	const next = () => {
		if (!plan.length) {
			const m = bag.next(Object.keys(MOVE));
			power = (power ?? lasts('dances')) - (HEAVY.includes(m) ? 2 : 1);
			plan = [m];
			if (power > 0) plan.push(Math.random() < 0.6 ? 'amble' : pick(['look', 'nod']));
			else { plan.push(pick(['pant', 'sit']), pick(['look', 'amble'])); power = lasts('more') + Math.random() * TIRED.spread; }
		}
		return plan.shift();
	};
	return {
		names: Object.keys(MOVE),
		part, parts: { armL, armR, footL, footR },
		/** One move, or what he feels like (a dance, a stroll, a rest); resolves when it is over or cut short by stop(). */
		async move(name) {
			const me = ++go, off = (((performance.now() - music.at) % BEAT) + BEAT) % BEAT;
			joy = Math.random() < 0.5; // eyes closed with pleasure
			px.toggleAttribute('data-lips', joy || Math.random() < 0.4);
			await run(el, [{ opacity: 1 }, { opacity: 1 }], { duration: BEAT - off }); // up to the next beat
			if (me !== go) return;
			const all = { ...MOVE, ...BREAK, ...TIRED };
			last = all[name] ? name : next();
			el.dataset.move = last;
			await all[last]();
			if (me !== go) return;
			// the way out: things put away, weight on both feet, no walking on the spot
			ease(...HOME);
			if (px.dataset.face === 'walk' || px.dataset.face === 'slide') face('');
			await Promise.all([drop(), ...[...rest.values()].map((a) => a.finished.catch(() => {}))]);
		},
		/** Turns to us and stands. */
		stand(f = 'front', happy = true) { joy = happy; pose('none'); show(f); },
		/** Stops where he is, and comes back to his feet from there. */
		stop() {
			go++;
			drop();
			if (!live.length) return;
			const x = new DOMMatrixReadOnly(getComputedStyle(el).transform).m41;
			ease(200);
			set(x);
		},
	};
}
