/**
 * «بیبو» on the road: the same figure, walk, dance (lib/gapo-dance.js) and reactions (lib/gapo-acts.js) as on the hub, as an
 * element between the two canvases. He stands still on the screen and the world moves under him. He is in a very good mood:
 * he walks, hums and dances to his music, and only a tap makes him cross, for a few beats.
 */
import { acts } from '../lib/gapo-acts.js';
import { BEAT, dancer, deck, music } from '../lib/gapo-dance.js';
import { letter, PHRASE } from '../lib/gapo-tongue.js';
import { FACE, svg } from './sprites.js';

const any = (a) => a[Math.floor(Math.random() * a.length)];
const anim = Element.prototype.animate;
/** What he does when touched, and how long it takes by itself (ms); it is played fast enough for three or four beats. */
const ACTS = { chain: 3160, sword: 2740, gun: 3160, dodge: 680, cry: 2200, punch: 2080, charge: 2200, ghost: 2220, bow: 2000, mega: 2200, glare: 1700, bite: 2240, faint: 2040, bribe: 1600, spin: 1460 };
/** Whole beats he stands still for it, so the walk stays on the music. */
const beats = (name) => (ACTS[name] > 2100 ? 4 : 3);
export const HUM = [['glad', 'ti ri ti'], ['glad', 'pa pa ri'], ['glad', 'ru ti ru'], ['calm', 'mi ta mi'], ['glad', 'bi bo bi']];

export function bibo(host, { snd, calm }) {
	host.innerHTML = `<div class="gg-him"><span class="kc-px" data-face="">${['a', 'b', 'c', 'd', 'e'].map((s) => `<svg class="is-${s}" viewBox="0 0 10 10"><use href="#kc-gapo-${s}"/></svg>`).join('')}${Object.entries(FACE).map(([n, g]) => svg(g, 0, 'is-x is-' + n)).join('')}<svg class="is-x is-sleep" viewBox="0 0 10 10"><use href="#kc-gapo-sleep"/></svg></span><span class="kc-arm" hidden></span><span class="kc-parade__say" aria-hidden="true" hidden></span><svg class="kc-parade__tok" width="18" height="18" viewBox="-9 -9 18 18" aria-hidden="true" hidden><circle r="8" fill="#f5a524" stroke="#05070f" stroke-width="2"/><path d="M-2-3.5V3.5M2.5-3.5-1.8 0 2.5 3.5" fill="none" stroke="#14110f" stroke-width="2"/></svg></div>`;
	const btn = host.firstElementChild, px = btn.querySelector('.kc-px'), arm = btn.querySelector('.kc-arm'), say = btn.querySelector('.kc-parade__say'), tok = btn.querySelector('.kc-parade__tok');
	const bag = deck('kmpr_gapo_acts_road');
	let bpm = 124, gen = 0, busy = false, mode = 'stand', x = 0, sayT = [], next = 0;
	const beatMs = () => 60000 / bpm;
	const face = (f, joy = false) => { px.dataset.face = f || ''; px.toggleAttribute('data-joy', joy); px.removeAttribute('data-huff'); px.removeAttribute('data-wow'); };
	const put = () => { btn.style.transform = `translateX(${x}px)`; };
	// his dance keeps the tempo of the hub; here it runs at the speed of the track, and he hardly leaves his place
	const near = (f) => { const n = f.length > 2 ? f : [f[0], f[1], f[0]], x = n.map((q) => parseFloat((q.transform.match(/translate\((-?[\d.]+)px/) || [0, 0])[1])), stay = f.length > 2 && x[0] === x[x.length - 1]; return n.map((q, i) => ({ ...q, transform: `translate(${x[i] * 0.12 * (stay || n !== f ? 1 : Math.sin((i / (n.length - 1)) * Math.PI))}px,0)` })); };
	const quick = (node, stays) => { node.animate = (f, o) => { const a = anim.call(node, stays && f[0].transform ? near(f) : f, o); a.playbackRate = BEAT / beatMs(); return a; }; };
	const dance = dancer({ el: btn, px, face, get: () => 0, set: () => {}, room: () => 1000 });
	quick(btn, true);
	[px, ...px.querySelectorAll('.is-f path, .is-g path')].forEach((n) => quick(n));
	// headphones ride on his body, whatever it does
	px.insertAdjacentHTML('beforeend', svg('coneSide', 0, 'gg-cone is-s') + svg('coneFront', 0, 'gg-cone is-front'));

	const settle = () => { gen++; busy = false; dance.stop(); [btn, ...btn.querySelectorAll('*')].forEach((n) => n.getAnimations().forEach((a) => a.animationName || a.cancel())); arm.hidden = true; arm.classList.remove('is-shot', 'is-cut'); tok.hidden = true; px.style.transform = px.style.transformOrigin = ''; px.style.opacity = ''; x = 0; put(); };
	const walk = () => { const from = x; settle(); if (Math.abs(from) > 2 && !calm) anim.call(btn, [{ transform: `translateX(${from}px)` }, { transform: 'none' }], { duration: 420, easing: 'ease-in-out' }); mode = 'walk'; face('walk', Math.random() < 0.4); px.toggleAttribute('data-lips', px.hasAttribute('data-joy') || Math.random() < 0.6); };
	const bubble = (mood, words, ms = 900) => {
		const syl = words.split(' '), at = snd.say(words, mood) || syl.map((_, i) => i * 0.13);
		sayT.forEach(clearTimeout);
		say.innerHTML = syl.map(letter).join('');
		say.dataset.mood = mood;
		say.hidden = false;
		// over his head, but never past the edge of the screen
		const r = host.getBoundingClientRect(), k = r.width / 40 || 1, w = say.offsetWidth, left = Math.max((6 - r.left) / k, Math.min((innerWidth - 10 - r.left) / k - w, 20 - w / 2));
		say.style.transform = `translateX(${left}px)`;
		say.style.setProperty('--tail', `${Math.max(12, Math.min(w - 16, 20 - left))}px`);
		sayT = [...at.map((t, i) => setTimeout(() => say.children[i] && say.children[i].classList.add('is-on'), t * 1000)), setTimeout(() => (say.hidden = true), at[at.length - 1] * 1000 + ms)];
	};
	const spot = { a: 0, y: 0, dx: 0, pan: 0 };
	let K = 2, at = '', blinks = false;
	const move = () => { const r = devicePixelRatio || 1, q = `translate3d(${Math.round((spot.a + spot.dx + spot.pan) * K * r) / r - 20}px,${Math.round(-spot.y * K * r) / r}px,0) scale(${K / 2})`; if (q !== at) host.style.transform = at = q; };
	const api = {
		el: host, btn, px,
		get busy() { return busy; },
		get mode() { return mode; },
		last: '',
		/** Where his feet are, in css pixels; k: css pixels of an art pixel (one of his own is two of them). */
		size(k, g) { K = k; host.style.top = `${(g + 1) * k - 40}px`; at = ''; move(); },
		place(a) { spot.a = a; move(); },
		shiftY(y, dx = 0) { if (spot.y !== y || spot.dx !== dx) { spot.y = y; spot.dx = dx; move(); } },
		slide(pan) { if (spot.pan !== pan) { spot.pan = pan; move(); } },
		blink(v) { if (v !== blinks) { blinks = v; host.classList.toggle('is-inv', v); } },
		/** Forgotten already. */
		happy() { px.setAttribute('data-joy', ''); px.setAttribute('data-lips', ''); },
		tempo(b) { bpm = b; host.style.setProperty('--beat', `${60 / b}s`); },
		bubble,
		walk,
		cone(v) { host.classList.toggle('has-cone', v); },
		/** A still pose; how: a transform of his body. */
		pose(f, { joy = false, wow = false, how = '', lips = false } = {}) { settle(); mode = 'pose'; face(f, joy); if (wow) px.setAttribute('data-wow', ''); px.toggleAttribute('data-lips', lips || joy); px.style.transform = how; },
		act: (frames, ms, easing = 'ease-out') => anim.call(px, frames.map((t) => ({ transform: t })), { duration: ms, easing }),
		shift: (from, to, ms, easing = 'ease-out') => { x = to; put(); return anim.call(btn, [{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration: ms, easing }); },
		/** On every beat of the walk: mostly he walks, every now and then one dance move. */
		beat(n, free = true) {
			if (busy || mode === 'pose') return;
			if (n < next) return;
			if (mode === 'dance') { walk(); next = n + 4 + Math.floor(Math.random() * 3) * 2; return; }
			if (calm || !free) { if (n % 8 === 0) walk(); return; }
			settle();
			mode = 'dance';
			next = n + 4;
			const was = music.at; // this very moment is a beat
			music.at = performance.now() + 1;
			dance.move();
			music.at = was;
		},
		dancing(on) { if (on) { mode = 'dance'; next = -1; } },
		/** Touched: he does what he does on the hub, and is cross. Returns the beats he needs, 0 while he is at it already. */
		tap() {
			if (busy) return 0;
			settle();
			busy = true;
			mode = 'act';
			const name = bag.next(Object.keys(ACTS)), my = gen, rate = Math.max(1, ACTS[name] / (beats(name) * beatMs() - 90)), alive = () => my === gen, never = new Promise(() => {});
			api.last = name;
			const [md, words] = any(PHRASE[name] || PHRASE.glare);
			bubble(md, words, 700);
			face('front');
			const then = (p) => p.then(() => (alive() ? undefined : never), () => never);
			const c = {
				btn, px, arm, tok, dance, face, put,
				look: () => { px.style.transform = 'none'; },
				play: (el, frames, ms, easing = 'ease-out') => { if (!alive()) return never; const a = anim.call(el, frames, { duration: ms / rate, easing }); return then(a.finished); },
				wait: (ms) => (alive() ? then(new Promise((r) => setTimeout(r, ms / rate))) : never),
				inside: (v) => Math.max(-4, Math.min(34, v)),
				sound: (n, o = {}) => snd.play(n, o.vol, { rate: o.rate || 1 }),
				get x() { return x; }, set x(v) { x = v; }, dir: 1, room() {}, side: () => 1,
			};
			px.style.transformOrigin = name === 'faint' ? '50% 50%' : ''; // lies on the road, not in it
			if (calm) face('angry');
			else acts(c).ACT[name]().catch(() => {});
			return beats(name);
		},
		/** Knocked: dizzy for a moment. */
		ouch() { settle(); busy = true; mode = 'act'; face('dizzy'); if (!calm) api.act(['none', 'rotate(-24deg) translateY(-6px)', 'rotate(18deg)', 'rotate(-10deg)', 'none'], beatMs() * 2); },
		quiet() { sayT.forEach(clearTimeout); say.hidden = true; },
		end() { settle(); sayT.forEach(clearTimeout); },
	};
	put();
	return api;
}
/** Everything he may say, to have his voice ready. */
export const SAYS = [...HUM, ...Object.keys(ACTS).flatMap((k) => PHRASE[k] || [])];
