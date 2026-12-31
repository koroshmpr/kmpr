/**
 * The two of them: «بیبو» and the cardboard partner he made himself, side by side, and both once more from behind in the mirror.
 * A step has two pictures: tell() on one beat (his body says what is coming), step() on the next. Everything longer is an act: MISS when
 * nobody answered, SLIP for a wrong step, JOY for a phrase without a fault. Lengths are in beats, so all of it ends in time with the music.
 * Space of the scene: 152 wide, he is 40 × 40. act() resolves true when it is over, false when something cut it short.
 * Nothing starts or stops with a jump: join() carries what a part shows at this moment over into whatever comes next. He bends his knees
 * before he leaves the floor and when he lands, every change of place is walked, a turn shows his back, and a step ends standing.
 */
import { BEAT, dancer, deck, music } from '../../lib/gapo-dance.js';
import { letter, PHRASE, syllables } from '../../lib/gapo-tongue.js';
import { hear, knows, MEAN } from '../../lib/gapo-words.js';
import { HAND, paint, pic, PROP } from '../maestro/face.js';
import { BACK, CARD, CARD_BACK, CARD_FEET, CHAIRS, DOOR, FEET, FINGER, OTHER, PAW, PLAN, PROPS, RIBBON, STANDER, TAPE, TRACKS, WINDOW } from './art.js';

export const WIDE = 152, HIM = 26, HER = 86, STEP = 12;
export const MISS = ['alone', 'tug', 'knock'], SLIP = ['toe', 'fall', 'bump', 'tape', 'coat', 'flat', 'hug'];
export const JOY = { small: ['five', 'under', 'dip', 'swap'], mid: ['lift', 'stars', 'ride'], big: ['solo', 'throw'] };
/** What some of them sound like in his language. */
const WORD = { toe: 'sorry', fall: 'spin', coat: 'huh', knock: 'huh', hug: 'phew', five: 'bravo', lift: 'bravo', dip: 'dance', stars: 'dance', alone: 'sing' };
const native = Element.prototype.animate, HALT = {};

/** A picture: tx ty rot skew sx sy = body · l r = hands · fl fr = feet · e = his face. flip: the same to the other side. */
const flip = ({ tx = 0, rot = 0, skew = 0, l = [0, 0], r = [0, 0], fl = [0, 0], fr = [0, 0], e = {}, ...o }) => { const m = ([a, b]) => [-a, b]; return { ...o, tx: -tx, rot: -rot, skew: -skew, l: m(r), r: m(l), fl: m(fr), fr: m(fl), e: { ...e, lx: -(e.lx || 0) } }; };
const LEFT = [
	{ rot: -15, tx: -3, l: [-9, -7], r: [-7, 7], fl: [-7, -5], e: { l: 'open', lx: -1, mouth: 'o' } },
	{ rot: -4, sx: 1.05, sy: 0.95, l: [-5, -13], r: [4, -7], e: { l: 'happy', mouth: 'smile' } },
];
const MOVE = {
	L: LEFT, R: LEFT.map(flip),
	U: [{ sx: 1.2, sy: 0.7, l: [0, 11], r: [0, 11], e: { l: 'open', ly: -1, mouth: 'flat' } }, { sx: 0.93, sy: 1.08, l: [7, -27], r: [-7, -27], fl: [-2, 3], fr: [2, 3], e: { l: 'happy', mouth: 'grin' } }],
	D: [{ sx: 0.88, sy: 1.2, l: [7, -31], r: [-7, -31], e: { l: 'open', ly: 1, bl: 'up', mouth: 'o' } }, { sx: 1.28, sy: 0.56, l: [-7, 14], r: [7, 14], e: { l: 'tight', mouth: 'smile' } }],
	T: [{ sx: 0.72, sy: 1.02, skew: 8, rot: 5, l: [16, 5], r: [5, 1], e: { l: 'open', lx: 1, mouth: 'smirk' } }, { l: [-5, -9], r: [5, -9], e: { l: 'shut', mouth: 'smile' } }],
	H: [{ sx: 1.1, sy: 1.08, l: [-10, -13], r: [10, -13], e: { l: 'wide', mouth: 'o' } }, { rot: -13, l: [-3, -25], r: [6, -8], fr: [5, -5], e: { l: 'shut', mouth: 'smirk' } }],
};
const css = ({ tx = 0, ty = 0, rot = 0, skew = 0, sx = 1, sy = 1 }) => `translate(${tx}px,${ty}px) rotate(${rot}deg) skewX(${skew}deg) scale(${sx},${sy})`;
const off = ([a, b] = [0, 0]) => `translate(${a}px,${b}px)`;

export function couple(scene, { snd, calm, after, rate = () => 1 }) {
	const twin = (cls, art) => `<span class="gd-tw ${cls}"><i><b>${art}</b></i></span>`;
	scene.innerHTML = `${WINDOW}${PLAN}${CHAIRS}${DOOR}<div class="gd-mirror"><div class="gd-in">${twin('is-him', BACK)}${twin('is-her', CARD_BACK + OTHER)}</div><i class="gd-shine"></i></div><div class="gd-bulbs"></div><div class="gd-lamps"><i class="is-him"></i><i class="is-her"></i></div>${TRACKS}${STANDER}
		<div class="gg-bibo gd-bibo"><div class="gg-him"><div class="gd-hop"><span class="kc-px gd-body" data-face="me">${FEET}<svg class="gm-face" viewBox="0 0 10 10" shape-rendering="crispEdges"></svg>${['a', 'b', 'c'].map((s) => `<svg class="is-${s}" viewBox="0 0 10 10"><use href="#kc-gapo-${s}"/></svg>`).join('')}<i class="gd-behind">${BACK}</i></span><span class="gd-hand is-l">${HAND}</span><span class="gd-hand is-r">${HAND}</span></div></div></div>
		<div class="gd-her"><div class="gd-x"><div class="gd-hop"><span class="gd-body">${CARD_FEET}${CARD}<i class="gd-behind">${CARD_BACK}</i><span class="gd-bow">${RIBBON}${TAPE}</span></span><span class="gd-hand is-l">${PAW}</span><span class="gd-hand is-r">${PAW}</span></div></div></div>
		<div class="gd-props"></div><span class="gd-point" hidden>${FINGER}</span><span class="gm-say" hidden></span>`;
	const $ = (q) => scene.querySelector(q), props = $('.gd-props'), say = $('.gm-say'), finger = $('.gd-point'), mirror = $('.gd-mirror'), coat = $('.gd-coat'), host = $('.gd-bibo'), skin = $('.gm-face');
	const pair = new Map(); // element → its picture in the mirror
	const figure = (root, el, tw, x) => {
		const t = $(`.gd-tw.${tw}`), q = (s) => root.querySelector(s), f = { root, el, hop: q('.gd-hop'), body: q('.gd-body'), L: q('.gd-hand.is-l'), R: q('.gd-hand.is-r'), fl: q('.gd-foot.is-l'), fr: q('.gd-foot.is-r'), behind: q('.gd-behind'), t, n: 0, x, home: x, at: 0 };
		pair.set(f.el, t); pair.set(f.hop, t.firstChild); pair.set(f.body, t.firstChild.firstChild);
		return f;
	};
	const him = figure(host, $('.gg-him'), 'is-him', HIM), her = figure($('.gd-her'), $('.gd-x'), 'is-her', HER), both = [him, her], bow = $('.gd-bow'), px = him.body;
	let gen = 0, cut = null, spb = 0.6, sayT = 0, dancing = false, seen = [], solos = ['step'], turn = 0;

	/* ---------- from one thing into the next ---------- */
	const joints = new Set([...both.flatMap((f) => [f.el, f.hop, f.body, f.L, f.R, f.fl, f.fr]), bow, coat]), ghosts = new Map(), top = new Map();
	const shown = (n) => new DOMMatrix(getComputedStyle(n).transform);
	const all = (n) => (pair.has(n) ? [n, pair.get(n)] : [n]);
	/**
	 * [[element, how it was seen a moment ago]]: the difference to what it shows now melts away, on top of whatever moves it. No CSS
	 * transitions here: the browser leaves them out as soon as another animation runs on the same part.
	 */
	const joinAll = (list, ms = 180) => {
		if (calm) return;
		list.forEach(([n]) => { (ghosts.get(n) || []).forEach((a) => a.cancel()); ghosts.delete(n); });
		list.map(([n, was]) => [n, was, shown(n)]).forEach(([n, was, is]) => {
			const m = is.inverse().multiply(was);
			let frames = [{ transform: m.toString() }, { transform: 'matrix(1,0,0,1,0,0)' }], composite = 'add';
			if (![m.a, m.b, m.c, m.d, m.e, m.f].every(Number.isFinite) || Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)) > 1.6) { // out of something flat or narrow: straight there
				if (top.has(n)) return;
				frames = [{ transform: was.toString() }, { transform: is.toString() }]; composite = 'replace';
			} else if (Math.abs(m.a - 1) + Math.abs(m.b) + Math.abs(m.c) + Math.abs(m.d - 1) + (Math.abs(m.e) + Math.abs(m.f)) / 20 < 0.02) return;
			const set = all(n).map((q) => native.call(q, frames, { duration: ms / rate(), easing: 'cubic-bezier(.3,0,.3,1)', composite }));
			ghosts.set(n, set);
			set[0].finished.then(() => ghosts.get(n) === set && ghosts.delete(n), () => {});
		});
	};
	const join = (n, was, ms) => joinAll([[n, was]], ms);

	/* ---------- pictures ---------- */
	const place = (n, t) => all(n).forEach((q) => { q.style.transform = t; });
	/** New resting places, all at once: [[element, transform]]. */
	const styles = (list, ms) => { const was = calm ? [] : list.map(([n]) => [n, shown(n)]); list.forEach(([n, t]) => place(n, t)); joinAll(was, ms); };
	const style = (n, t, ms) => styles([[n, t]], ms);
	const face = (o) => { px.dataset.face = 'me'; skin.innerHTML = paint({ ...o, feet: false }); };
	const put = (f) => style(f.el, `translate(${f.x}px,0)`);
	/** slow: in so many beats (a pose is reached fast, left without haste). */
	const pose = (f, o = {}, slow = 0) => {
		f.n++;
		styles([[f.body, css(o)], [f.L, off(o.l)], [f.R, off(o.r)], [f.fl, off(o.fl)], [f.fr, off(o.fr)]], slow ? slow * spb * 1000 : Math.min(170, spb * 240));
		if (f === him) face(o.e || {});
	};
	const prop = (rows, s, x, bottom) => { props.insertAdjacentHTML('beforeend', `<span style="left:${x}px;bottom:${bottom}px">${pic(rows, s)}</span>`); return props.lastElementChild; };
	const tidy = () => {
		if (dancing) { dancing = false; dance.stop(); hands(); }
		[...props.children].forEach((n) => { // put away, not gone
			if (n.dataset.out) return;
			n.dataset.out = 1;
			if (calm) return n.remove();
			const s = getComputedStyle(n), t = s.transform === 'none' ? '' : s.transform;
			native.call(n, [{ transform: t || 'none', opacity: s.opacity }, { transform: `${t} translateY(8px) scale(.3)`, opacity: 0 }], { duration: 180 / rate(), easing: 'ease-in', fill: 'forwards' }).finished.then(() => n.remove(), () => n.remove());
		});
		scene.classList.remove('is-solo');
		host.classList.remove('is-dancing');
		her.fl.classList.remove('is-flat');
		both.forEach((f) => { f.root.style.zIndex = ''; style(f.hop, 'none'); });
		style(coat, ''); style(bow, '', 140);
	};

	/* ---------- time ---------- */
	const halt = () => {
		gen++;
		const was = calm ? [] : [...joints].filter((n) => n.getAnimations().length).map((n) => [n, shown(n)]);
		if (dancing) { dancing = false; dance.stop(); hands(); }
		scene.querySelectorAll('.gd-bibo *, .gd-her *, .gd-tw, .gd-tw *, .gd-coat').forEach((n) => n.getAnimations().forEach((a) => a.animationName || a.transitionProperty || a.cancel()));
		ghosts.clear(); top.clear();
		joinAll(was, 210);
		if (cut) { const f = cut; cut = null; f(); }
		scene.dataset.act = '';
	};
	const hush = (q) => { q.catch(() => {}); return q; };
	const wait = (beats) => { const my = gen; return hush(new Promise((ok, no) => after(beats * spb * 1000, () => (my === gen ? ok() : no(HALT))))); };
	/** add: on top of the pose he is in (an accent), instead of in its place. */
	const play = (n, frames, beats, easing = 'ease-out', times = 1, add = false) => {
		if (calm) return wait(beats * times);
		const my = gen, own = joints.has(n) && !add, was = own && shown(n), list = frames.map((f) => (typeof f === 'string' ? { transform: f } : f));
		const set = all(n).map((q) => native.call(q, list, { duration: (beats * spb * 1000) / rate(), easing, iterations: times, composite: add ? 'add' : 'replace', fill: own ? 'forwards' : 'none' }));
		if (own) { top.set(n, set); join(n, was); }
		return hush(set[0].finished.then(() => {
			if (own) {
				const mine = top.get(n) === set, end = mine && shown(n);
				set.forEach((a) => a.cancel());
				if (mine) { top.delete(n); join(n, end, 200); }
			}
			if (my !== gen) throw HALT;
		}, () => { throw HALT; }));
	};
	/** Knees, up, knees. */
	const hopping = (f, h, beats, times = 1) => {
		play(f.body, [{ transform: 'none' }, { transform: `scale(${1 + h * 0.006},${1 - h * 0.009})`, offset: 0.13 }, { transform: `scale(${1 - h * 0.002},${1 + h * 0.003})`, offset: 0.4 }, { transform: `scale(${1 + h * 0.007},${1 - h * 0.011})`, offset: 0.86 }, { transform: 'none' }], beats, 'linear', times, true);
		return play(f.hop, [{ transform: 'none' }, { transform: 'none', offset: 0.12, easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: `translateY(${-h}px)`, offset: 0.46, easing: 'cubic-bezier(.5,0,.8,.4)' }, { transform: 'none', offset: 0.8 }, { transform: 'none' }], beats, 'linear', times, true);
	};
	/** The foot on that side goes first and stands, the other one closes up. */
	const walk = (f, d, beats) => {
		const s = Math.sign(d), n = Math.max(1, Math.min(Math.ceil(beats * 2.5), Math.round(Math.abs(d) / 16))), long = Math.min(9, Math.abs(d) / n / 1.6), at = (x, y, offset) => ({ transform: `translate(${x * s}px,${y}px)`, offset });
		const [first, second] = s < 0 ? [f.fl, f.fr] : [f.fr, f.fl];
		play(first, [at(0, 0, 0), at(long * 0.7, -4, 0.2), at(long, 0, 0.42), at(0, 0, 0.85), at(0, 0, 1)], beats / n, 'linear', n, true);
		play(second, [at(0, 0, 0), at(-long, 0, 0.45), at(-long * 0.4, -4, 0.74), at(0, 0, 1)], beats / n, 'linear', n, true);
		play(f.hop, ['none', 'translateY(-2px)', 'none'], beats / n / 2, 'ease-in-out', n * 2, true);
	};
	/** To a place in the room; hop: how high on the way. */
	const move = (f, x, beats, hop = 0, easing = 'cubic-bezier(.2,.7,.3,1)') => {
		const from = f.x;
		f.x = x; put(f);
		if (hop > 6) hopping(f, hop, beats); else if (Math.abs(x - from) > 2 && beats > 0.1 && f.hop.style.transform in { '': 1, none: 1 }) walk(f, x - from, beats);
		return from === x ? wait(beats) : play(f.el, [`translate(${from}px,0)`, `translate(${x}px,0)`], beats, easing);
	};
	const noise = (n, v, r = 1) => snd.play(n, v, { rate: r });
	const talk = (key, ms = 700) => {
		const list = PHRASE[key];
		if (!list) return;
		const [md, words] = list[Math.floor(Math.random() * list.length)], syl = syllables(words), at = snd.say(words, md) || syl.map((_, i) => i * 0.13), my = ++sayT, line = knows() && MEAN[key];
		say.innerHTML = `<span>${syl.map(letter).join('')}</span>` + (line ? `<small>${line}</small>` : '');
		hear(key);
		say.dataset.mood = md;
		say.hidden = false;
		const w = say.offsetWidth, l = Math.max(2, Math.min(WIDE - w - 2, him.x + 20 - w / 2));
		say.style.left = `${l}px`;
		say.style.setProperty('--tail', `${Math.max(6, Math.min(w - 10, him.x + 20 - l))}px`);
		at.forEach((t, i) => after(t * 1000, () => my === sayT && say.firstElementChild.children[i] && say.firstElementChild.children[i].classList.add('is-on')));
		after(at[at.length - 1] * 1000 + ms + (line ? 500 : 0), () => { if (my === sayT) say.hidden = true; });
	};

	/* ---------- the dances of the hub, at the speed of this song, and in the mirror too ---------- */
	const quick = (n) => { n.animate = (f, o) => { const a = native.call(n, f, o), p = pair.get(n), s = (BEAT / (spb * 1000)) * rate(); a.playbackRate = s; if (p) { const b = native.call(p, f, o); b.playbackRate = s; a.addEventListener('cancel', () => b.cancel()); } return a; }; };
	const dance = dancer({ el: him.el, px, face: (f) => { px.dataset.face = f || ''; }, get: () => him.x, set: (v) => { him.x = v; place(him.el, `translate(${v}px,0)`); }, room: () => HER - 44 });
	[him.el, px, ...px.querySelectorAll('.is-f path, .is-g path')].forEach(quick);

	/** After one of those his hands come out from where that figure had its arms. */
	const hands = () => { host.classList.remove('is-dancing'); if (!calm) [him.L, him.R].forEach((n, i) => { ghosts.delete(n); join(n, new DOMMatrix(`translate(${i ? -10 : 10}px,-1px)`), 260); }); };
	/** All the way round: from the side he is narrow, then comes his back. */
	const spin = (f, beats, turns = 1) => {
		const n = turns * 4, one = 1 / n;
		if (!calm) native.call(f.behind, Array.from({ length: n + 1 }, (_, i) => ({ opacity: i % 4 === 1 || i % 4 === 2 ? 1 : 0, offset: i * one, easing: 'steps(1,end)' })), { duration: (beats * spb * 1000) / rate() });
		[f.fl, f.fr].forEach((q, i) => play(q, ['none', `translateY(${i ? 0 : -3}px)`, 'none', `translateY(${i ? -3 : 0}px)`, 'none'], beats / turns, 'ease-in-out', turns, true));
		return play(f.body, Array.from({ length: n + 1 }, (_, i) => `scale(${i % 2 ? 0.1 : 1},${i % 2 ? 1.04 : 1})`), beats, 'linear');
	};
	const wobble = (f, a = 5) => play(f.body, ['none', `rotate(${a}deg)`, `rotate(${-a * 0.6}deg)`, 'none'], 0.6, 'ease-in-out', 1, true);
	/** The way out of a pose, unless something else has begun by then. */
	const later = (f, beats, fn) => { const k = f.n, my = gen; after(beats * spb * 1000, () => f.n === k && my === gen && fn()); };
	/** Something that shows for a moment and is gone. */
	const pop = (rows, s, x, y, frames, beats) => { const n = prop(rows, s, x, y); return hush(play(n, frames, beats).then(() => n.remove())); };
	const float = (rows, s, x, y, up, beats) => pop(rows, s, x, y, [{ transform: 'scale(.4)', opacity: 1 }, { transform: `translateY(${-up * 0.6}px) scale(1.1)`, opacity: 1, offset: 0.6 }, { transform: `translateY(${-up}px)`, opacity: 0 }], beats);
	const hearts = () => [-8, 14, 34].forEach((d, i) => float(PROP.heart, 2, (him.x + her.x) / 2 + d, 52 + i * 3, 22, 1.6 + i * 0.2));

	/** What went up is put down again: his knees bend, both hands stay on it until it stands. Then he goes back to his place. */
	const down = async (up) => {
		pose(him, { rot: 7, sx: 1.08, sy: 0.84, l: [18, -14], r: [8, -10], e: { l: 'open', lx: 1, mouth: 'flat' } }, 0.45);
		style(her.hop, 'none'); play(her.hop, [up, 'none'], 0.45, 'ease-in'); await move(her, HER, 0.45, 0, 'ease-in-out');
		pose(her); pose(him, { l: [2, -8], r: [2, -10], e: { l: 'happy', mouth: 'grin' } }, 0.25);
		await move(him, HIM, 0.6);
	};

	const ACT = {
		/* ----- nobody answered ----- */
		/** Dances on with his eyes shut. Something is missing. */
		async alone() {
			pose(her, { rot: 4 });
			for (const d of [-9, 5]) { pose(him, { rot: Math.sign(d) * 9, l: [0, -16], r: [0, -16], e: { l: 'shut', mouth: 'grin' } }); await move(him, him.x + d, 0.45, 7); }
			pose(him, { l: [-2, -4], r: [2, -4], e: { l: 'shut', r: 'open', lx: 1, mouth: 'flat' } });
			await wait(0.45);
			pose(him, { sx: 0.95, sy: 1.07, l: [-4, -14], r: [4, -14], e: { l: 'wide', lx: 1, mouth: 'o' } }); float(PROPS.bang, 2.4, him.x + 17, 50, 8, 0.9);
			await hopping(him, 7, 0.35);
			await wait(0.35);
		},
		/** Come on! Pulls at its arm, and gets all of it. */
		async tug() {
			pose(him, { rot: -14, r: [16, -2], l: [30, 0], e: { l: 'tight', mouth: 'flat' } }); pose(her, { rot: -6, l: [-12, 0] });
			await play(him.body, [css({ rot: -14 }), css({ rot: -20, tx: -3 }), css({ rot: -14 })], 0.4, 'ease-in-out', 2);
			her.root.style.zIndex = 4; noise('puck', 0.07, 0.7);
			pose(her, { rot: -38, tx: -14, l: [-10, 6], r: [-17, -20] }); pose(him, { sx: 1.12, sy: 0.8, rot: -4, l: [6, -12], r: [0, -14], e: { l: 'wide', lx: 1, ly: -1, mouth: 'o' } });
			await wait(0.75);
			pose(her); pose(him, { l: [2, 0], r: [10, -8], e: { l: 'half', mouth: 'smirk', blush: true } });
			await wait(0.6);
		},
		/** Is anybody in there? */
		async knock() {
			pose(him, { rot: 6, r: [6, -8], e: { l: 'open', bl: 'up', lx: 1, mouth: 'flat' } });
			await move(him, her.x - 46, 0.45, 4);
			for (let i = 0; i < 2; i++) { noise('n_wood', 0.09, 0.8); play(her.body, ['none', 'rotate(3deg)', 'none'], 0.25, 'ease-out', 1, true); await play(him.R, ['translate(-2px,-10px)', 'translate(5px,-8px)', 'translate(-2px,-10px)'], 0.28); }
			pose(him, { rot: 12, r: [-6, -14], e: { l: 'shut', r: 'open', lx: 1, mouth: 'o' } });
			await wait(0.85);
		},

		/* ----- a wrong step ----- */
		/** On its foot, with both of his. */
		async toe() {
			her.fl.classList.add('is-flat'); noise('squish', 0.05);
			pose(him, { l: [14, -8], r: [-14, -8], e: { l: 'wide', lx: 1, ly: 1, mouth: 'o', blush: true } }); pose(her, { rot: 14, fl: [-4, -7], l: [2, 6] });
			await hopping(her, 8, 0.4, 4);
			her.fl.classList.remove('is-flat');
			pose(her); pose(him, { rot: 5, l: [10, 2], r: [-2, -4], e: { l: 'open', bl: 'sad', lx: 1, mouth: 'smirk', blush: true } });
			await wait(0.5);
		},
		async fall() {
			pose(him, { rot: 9, tx: 2, l: [-4, -16], r: [6, -8], fl: [-6, -4], e: { l: 'wide', lx: 1, mouth: 'o' } }); pose(her, { rot: -8 }); if (her.x > HER) move(her, HER, 0.24); if (him.x < HIM) move(him, HIM, 0.24); // the foot goes away under him
			await wait(0.24);
			noise('puck', 0.1, 0.6);
			pose(him, { rot: -78, tx: 2, ty: -4, l: [6, 6], r: [-24, -8], e: { l: 'tight', mouth: 'o' } }); pose(her, { rot: 80, tx: -4, ty: -4, l: [18, -6], r: [-8, 10] });
			await wait(0.35);
			[2, 14, 26].forEach((d, i) => float(PROP.star, 1.6, him.x - 14 + d, 30, 10, 1 + i * 0.15));
			await wait(0.85);
			pose(him, { sx: 1.12, sy: 0.72, l: [2, 8], r: [-2, 8], e: { l: 'tight', mouth: 'flat' } }, 0.3); pose(her, { sx: 1.08, sy: 0.8 }, 0.3); // on his knees
			await wait(0.3);
			pose(him, { l: [2, -14], r: [-2, -14], e: { l: 'open', lx: 1, mouth: 'smirk', blush: true } }, 0.25); pose(her, {}, 0.25);
			await wait(0.6);
		},
		/** Both came to the middle. */
		async bump() {
			const m = (him.x + her.x) / 2;
			move(her, m + 21, 0.3); await move(him, m - 21, 0.3);
			noise('puck', 0.1, 0.8); pose(him, { sx: 0.7, sy: 1.1, l: [-4, -8], r: [-8, -8], e: { l: 'tight', mouth: 'o' } }); pose(her, { sx: 0.72, sy: 1.08 });
			await wait(0.18);
			pose(her, { rot: 7 }); move(her, HER + 6, 0.5, 7); pose(him, { rot: -8, l: [-6, -4], r: [6, 4], e: { l: 'half', r: 'open', lx: -1, mouth: 'wobble' } });
			await move(him, HIM - 8, 0.5);
			play(him.body, [css({ rot: -8 }), css({ rot: 8 }), css({ rot: -8 })], 1.1, 'ease-in-out');
			await play(prop(PROP.star, 1.8, him.x + 4, 48), ['translateX(-8px)', 'translate(18px,-5px)', 'translateX(28px)', 'translate(8px,4px)', 'translateX(-8px)'], 1.1, 'steps(10)');
		},
		/** The bow comes off. He has tape. He always has tape. */
		async tape() {
			noise('flip', 0.08); pose(him, { l: [2, -10], r: [-2, -10], e: { l: 'wide', lx: 1, ly: -1, mouth: 'o' } });
			const lost = play(bow, ['none', 'translate(2px,-20px) rotate(-60deg)', 'translate(-14px,34px) rotate(-160deg)'], 0.7, 'ease-in');
			place(bow, 'translate(-14px,34px) rotate(-160deg)'); // where it will lie
			await lost;
			pose(him, { rot: 5, sy: 0.92, r: [4, 0], e: { l: 'open', bl: 'angry', lx: 1, ly: 1, mouth: 'flat' } });
			const roll = prop(PROPS.roll, 2, her.x - 6, 24);
			await move(him, her.x - 44, 0.4, 3);
			roll.remove(); noise('card_ruff', 0.09, 0.8); pose(him, { rot: 8, r: [18, -24], e: { l: 'open', lx: 1, ly: -1, mouth: 'smirk' } });
			bow.style.setProperty('--a', `${Math.round(-40 + Math.random() * 70)}deg`); bow.classList.add('is-taped'); style(bow, '', 160);
			await play(her.body, ['none', 'rotate(5deg)', 'none'], 0.35, 'ease-out', 2, true);
			pose(him, { l: [2, -8], r: [2, -12], e: { l: 'happy', mouth: 'grin' } });
			await wait(0.55);
		},
		/** Takes the wrong one by the hand. */
		async coat() {
			pose(him, { rot: -8, l: [-6, -8], r: [-26, -6], e: { l: 'shut', mouth: 'grin' } });
			move(him, 20, 0.4, 5); style(coat, 'translateX(-1px)');
			await wait(0.45);
			await play(coat, ['rotate(0deg)', 'rotate(9deg)', 'rotate(0deg)', 'rotate(-7deg)', 'rotate(0deg)'], 0.9, 'ease-in-out');
			pose(him, { l: [0, -2], r: [2, 0], e: { l: 'shut', r: 'open', lx: -1, mouth: 'flat' } }); await wait(0.4);
			pose(him, { sy: 1.07, sx: 0.95, l: [6, -10], r: [4, -10], e: { l: 'wide', lx: -1, ly: -1, mouth: 'o', blush: true } });
			await wait(0.5);
		},
		/** Flat on its nose. He looks under it. */
		async flat() {
			pose(her, { sx: 1.18, sy: 0.12, l: [2, 14], r: [-2, 14] }); style(bow, 'scaleY(.4)', 120); noise('puck', 0.1, 0.5);
			pose(him, { l: [6, -8], r: [-6, -8], e: { l: 'wide', lx: 1, ly: 1, mouth: 'o' } });
			await wait(0.6);
			pose(him, { rot: 16, sy: 0.72, sx: 1.08, r: [4, 14], e: { l: 'open', bl: 'up', lx: 1, ly: 1, mouth: 'flat' } });
			await move(him, her.x - 44, 0.45, 3);
			await wait(0.4);
			pose(her); style(bow, '', 140); pose(him, { rot: -4, l: [8, -22], r: [4, -22], e: { l: 'happy', mouth: 'smile', blush: true } }, 0.25);
			await hopping(her, 10, 0.65);
		},
		/** It tips over, he catches it, and for a moment nobody lets go. */
		async hug() {
			her.root.style.zIndex = 2;
			pose(her, { rot: -26, tx: -10, l: [-2, 2], r: [-13, -14] }); pose(him, { rot: 10, l: [26, -2], r: [10, -4], e: { l: 'tight', mouth: 'o' } });
			await move(him, her.x - 38, 0.3);
			await wait(0.35);
			pose(him, { rot: 9, l: [28, 0], r: [10, 0], e: { l: 'shine', lx: 1, mouth: 'smile', blush: true } }); float(PROP.heart, 2.4, him.x + 32, 56, 14, 1.4);
			await wait(1.1);
			pose(her, {}, 0.35); pose(him, { l: [4, -4], r: [-2, -4], e: { l: 'open', lx: -1, ly: 1, mouth: 'smirk', blush: true } }, 0.35);
			await wait(0.5);
		},

		/* ----- it worked ----- */
		async five() {
			const m = (him.x + her.x) / 2;
			pose(him, { rot: 6, r: [4, -20], l: [-2, -4], e: { l: 'happy', mouth: 'grin' } }); pose(her, { rot: -6, l: [-4, -20] });
			move(her, m + 29, 0.5, 14); await move(him, m - 29, 0.5, 14);
			noise('clap', 0.12); pop(PROP.star, 3, m + 13, 42, ['scale(.3)', 'scale(1.3) rotate(45deg)', 'scale(0) rotate(90deg)'], 0.8);
			await wait(0.5);
			pose(him, { l: [4, -10], r: [-4, -10], e: { l: 'happy', mouth: 'smile' } }); pose(her); move(her, HER, 0.6);
			await move(him, HIM, 0.6);
		},
		/** The box turns under his arm. */
		async under() {
			pose(him, { rot: 3, r: [10, -30], l: [2, -4], e: { l: 'open', lx: 1, mouth: 'smile' } });
			await move(him, her.x - 48, 0.4, 5);
			pose(her, { l: [2, -26] }); noise('flip', 0.05, 1.2);
			await spin(her, 1.5, 2);
			pose(him, { l: [-6, -10], r: [4, -10], e: { l: 'happy', mouth: 'grin' } }); pose(her, { l: [-2, -10], r: [4, -10] });
			await wait(0.6);
		},
		async dip() {
			her.root.style.zIndex = 2;
			pose(him, { rot: 4, l: [24, -2], r: [8, -4], e: { l: 'half', lx: 1, mouth: 'smirk' } });
			move(her, HER, 0.45); await move(him, HER - 36, 0.45); // there is room for it to lean
			pose(her, { rot: 34, tx: 2, l: [-8, -2], r: [2, -14], fr: [6, -6] }); pose(him, { rot: 20, tx: 2, l: [32, 0], r: [16, 2], e: { l: 'shut', lx: 1, mouth: 'kiss', blush: true } });
			hearts();
			await wait(1.4);
			pose(her, {}, 0.4); pose(him, { rot: 4, l: [24, -2], r: [8, -4], e: { l: 'happy', mouth: 'smile', blush: true } }, 0.4); // and up again, together
			await wait(0.45);
			pose(him, { l: [2, -8], r: [2, -8], e: { l: 'happy', mouth: 'smile', blush: true } }, 0.3);
			await move(him, HIM, 0.65);
		},
		/** Around each other and back. */
		async swap() {
			const a = him.x, b = her.x;
			pose(him, { rot: 7, l: [0, -10], r: [4, -14], e: { l: 'happy', mouth: 'smile' } }); pose(her, { rot: -7, l: [-4, -14], r: [0, -10] }); her.root.style.zIndex = 2;
			move(her, a, 0.9, 0, 'ease-in-out'); await move(him, b, 0.9, 0, 'ease-in-out');
			her.root.style.zIndex = 4;
			spin(her, 0.6); await spin(him, 0.6);
			move(her, b, 0.9, 0, 'ease-in-out'); await move(him, a, 0.9, 0, 'ease-in-out');
		},
		/** Up with it! It weighs nothing, he shakes all the same. */
		async lift() {
			const up = 'translateY(-46px)';
			her.root.style.zIndex = 4;
			pose(him, { sy: 0.8, sx: 1.12, r: [6, 6], l: [6, 6], e: { l: 'open', lx: 1, mouth: 'flat' } });
			await move(him, 54, 0.45);
			pose(him, { l: [10, -26], r: [-10, -26], e: { l: 'tight', mouth: 'grin' } }); style(her.hop, up); pose(her, { l: [10, -4], r: [-10, -4] });
			play(her.hop, ['none', up], 0.45); await move(her, 54, 0.45, 0, 'linear');
			play(him.body, ['none', 'translateX(-1px)', 'translateX(1px)', 'none'], 0.2, 'linear', 7, true);
			await spin(her, 1.4, 2);
			await down(up);
		},
		/** Both jump, and where they land the floor lights up. */
		async stars() {
			for (let i = 0; i < 3; i++) {
				both.forEach((f) => { pose(f, { sx: 0.94, sy: 1.07, l: [6, -26], r: [-6, -26], e: { l: 'happy', mouth: 'grin' } }); hopping(f, 20, 0.8); });
				await wait(0.66);
				noise('n_glass', 0.05, 1.4 + i * 0.3);
				both.forEach((f) => { pose(f, { sx: 1.06, sy: 0.93, e: { l: 'happy', mouth: 'smile' } }); [-10, 38].forEach((d, j) => pop(PROP.star, 2, f.x + d, 6, [{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${j ? 7 : -7}px,-6px) scale(1.3)`, opacity: 1 }, { transform: `translate(${j ? 12 : -12}px,-2px)`, opacity: 0 }], 0.9)); });
				await wait(0.26);
			}
		},
		/** On his head, across the whole room. */
		async ride() {
			const up = 'translateY(-39px)';
			her.root.style.zIndex = 4;
			pose(him, { sy: 0.88, sx: 1.06, l: [-4, -2], r: [4, -2], e: { l: 'open', lx: 1, mouth: 'smile' } }); pose(her, { sx: 1.1, sy: 0.82 });
			await wait(0.3);
			style(her.hop, up); pose(her, { l: [-6, -14], r: [6, -14] }); play(her.hop, ['none', 'translateY(-54px)', up], 0.55); move(her, him.x, 0.55);
			pose(him, { sy: 0.86, sx: 1.08, l: [-4, -6], r: [4, -6], e: { l: 'open', ly: -1, mouth: 'smile' } });
			await wait(0.6);
			pose(him, { sy: 0.92, rot: -4, l: [-4, -10], r: [4, -10], e: { l: 'happy', mouth: 'grin' } });
			for (const x of [72, HIM]) { move(her, x, 0.8, 0, 'ease-in-out'); await move(him, x, 0.8, 0, 'ease-in-out'); }
			pose(him, { sx: 1.08, sy: 0.84, l: [-2, -4], r: [4, -4], e: { l: 'open', lx: 1, ly: -1, mouth: 'smile' } }, 0.2);
			style(her.hop, 'none'); play(her.hop, [up, 'translateY(-50px)', 'none'], 0.55, 'ease-in'); await move(her, HER, 0.55, 0, 'linear');
			pose(her, { sx: 1.14, sy: 0.8 }); await wait(0.15); pose(her, {}, 0.25);
		},
		/** The floor is his: one of the dances of the hub. The box keeps the time. */
		async solo() {
			if (calm) { pose(him, { l: [6, -24], r: [-6, -24], e: { l: 'happy', mouth: 'grin' } }); return wait(3); }
			const my = gen;
			scene.classList.add('is-solo');
			pose(her, { l: [2, -10], r: [-2, -10] });
			hopping(her, 4, 1, 6);
			pose(him, { sx: 1.1, sy: 0.84, l: [10, 2], r: [-10, 2], e: { l: 'happy', mouth: 'grin' } }, 0.4); // knees, hands to himself: here it comes
			await wait(0.98);
			host.classList.add('is-dancing');
			dancing = true;
			place(px, 'none');
			const was = music.at;
			music.at = performance.now() + 1; // on this beat, not on the next
			scene.dataset.solo = solos[turn++ % solos.length];
			const over = dance.move(scene.dataset.solo);
			music.at = was;
			await over; // four beats, and back on his feet
			if (my !== gen) throw HALT;
			dancing = false;
			hands();
			pose(him, { rot: him.x < 10 ? 5 : -5, l: [0, -21], r: [2, -15], e: { l: 'happy', mouth: 'grin', blush: true } });
			await wait(0.9);
		},
		/** Too much joy: it flies, and he is under it again just in time. */
		async throw() {
			her.root.style.zIndex = 4;
			pose(him, { sy: 0.8, sx: 1.1, r: [8, 6], l: [8, 6], e: { l: 'open', lx: 1, mouth: 'grin' } });
			await move(him, 56, 0.45);
			move(her, 56, 0.4, 0, 'linear'); pose(her, { l: [14, -4], r: [-14, -4] }); pose(him, { l: [8, -26], r: [-8, -26], e: { l: 'open', ly: -1, mouth: 'grin' } });
			noise('jump', 0.06);
			play(her.body, ['rotate(0deg)', 'rotate(360deg)', 'rotate(720deg)'], 1.6, 'linear');
			await play(her.hop, [{ transform: 'none', easing: 'ease-out' }, { transform: 'translateY(-84px)', easing: 'ease-in' }, { transform: 'translateY(-44px)' }], 1.6);
			style(her.hop, 'translateY(-44px)'); noise('puck', 0.07, 0.9); pose(him, { sy: 0.8, sx: 1.14, l: [8, -18], r: [-8, -18], e: { l: 'tight', mouth: 'grin' } });
			await wait(0.3);
			await down('translateY(-44px)');
		},

		/* ----- in between ----- */
		/** Not perfect. He blows the dust off the box; it is fine. */
		async dust() {
			pose(him, { rot: 6, r: [2, 2], e: { l: 'shut', mouth: 'kiss' } });
			await move(him, her.x - 46, 0.4, 4);
			float(PROP.puff, 2, her.x - 2, 28, 6, 0.9); play(her.body, ['none', 'rotate(3deg)', 'none'], 0.3, 'ease-out', 2, true);
			await wait(0.7);
			pose(him, { r: [2, -20], e: { l: 'happy', mouth: 'smile' } });
			await wait(0.7);
		},
		async cheer() { pose(him, { l: [16, 0], r: [-16, 0], e: { l: 'happy', mouth: 'grin' } }); for (let i = 0; i < 3; i++) { noise('clap', 0.06); await hopping(him, 5, 0.6); } },
	};

	const api = {
		scene, him, her, joints, place, pose, face, wait, play, move, prop, talk, halt, tidy, noise, hopping, spin, hearts, float,
		get now() { return scene.dataset.act || ''; }, get seen() { return seen; }, get spb() { return spb; },
		tempo(s) { spb = s; },
		set solos(a) { solos = a; },
		act(name) {
			halt(); tidy();
			scene.dataset.act = name;
			seen.push(name);
			const my = gen;
			if (WORD[name]) talk(WORD[name], 500);
			return new Promise((res) => {
				cut = () => res(false);
				const end = (ok) => { if (my !== gen) return; cut = null; scene.dataset.act = ''; tidy(); both.forEach((f) => pose(f, {}, 0.4)); res(ok); };
				ACT[name]().then(() => end(true), (e) => { if (e !== HALT) console.error(e); end(false); });
			});
		},
		/** Back to where the next step expects them (-1, 0, 1 steps from home). */
		settle(a = 0, b = 0, beats = 0.4) {
			halt(); tidy();
			him.at = a; her.at = b;
			both.forEach((f) => { pose(f, {}, Math.min(0.4, beats)); const to = f.home + f.at * STEP; if (f.x !== to) move(f, to, Math.max(beats, Math.abs(f.x - to) / 75)); });
		},
		/** The beat before: his whole body leans into what is coming. */
		tell(m) { pose(him, MOVE[m][0]); },
		/** One of them does it. to: where that ends (-1, 0, 1). */
		step(f, m, to = 0) {
			pose(f, MOVE[m][1]);
			f.at = to;
			const x = f.home + to * STEP;
			if (m === 'L' || m === 'R') { if (x === f.x) hopping(f, 6, 0.45); else move(f, x, 0.48); }
			if (m === 'U') { // the knees were in the beat before; now up, and down into the knees
				play(f.hop, [{ transform: 'none', easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: 'translateY(-24px)', easing: 'cubic-bezier(.5,0,.8,.4)' }, 'none'], 0.56, 'linear', 1, true);
				later(f, 0.52, () => { pose(f, { sx: 1.14, sy: 0.8, l: [-2, 4], r: [2, 4], e: { l: 'happy', mouth: 'smile' } }, 0.14); later(f, 0.17, () => pose(f, {}, 0.26)); });
			}
			if (m === 'T') spin(f, 0.7, 1);
			if (m !== 'U' && m !== 'H') later(f, m === 'T' ? 0.66 : 0.54, () => pose(f, {}, 0.36));
			if (m === 'H') pop(PROP.star, 2.4, f.x + (f === him ? -12 : 40), 46, [{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(1.4) rotate(45deg)', opacity: 1 }, { transform: 'scale(0) rotate(90deg)', opacity: 0 }], 0.9);
			if (f === her && m !== 'H' && m !== 'T') wobble(f);
		},
		/** Standing still is hard; the closer to the end, the more he shakes. */
		shake(hard) { play(him.hop, ['none', `translateX(${-hard}px)`, `translateX(${hard}px)`, 'none'], 0.25, 'linear', 4, true); if (hard > 1) face({ l: 'tight', mouth: 'wobble' }); },
		/** Two steps ago he still knew it. */
		forget() { pose(him, { rot: 5, l: [18, -22], r: [2, 2], e: { l: 'open', bl: 'up', lx: 1, mouth: 'o' } }); float(PROP.ask, 3, him.x + 12, 50, 10, 1.7); play(him.L, ['translate(18px,-22px)', 'translate(23px,-22px)', 'translate(18px,-22px)'], 0.4, 'ease-in-out', 3); },
		watch() { pose(him, { rot: 6, l: [14, 2], r: [-14, 2], e: { l: 'open', lx: 1, mouth: 'smile' } }); },
		/** Every beat: both breathe with the music. */
		pulse() { if (calm || scene.dataset.act) return; both.forEach((f) => { if (!f.hop.getAnimations().length) play(f.body, ['none', 'scale(1.015,.965)', 'none'], 0.6, 'ease-in-out', 1, true); }); },
		/** The player's own hand on the box: what a finger does for this move, over and over, until point(). */
		point(m) {
			finger.hidden = !m;
			finger.getAnimations().forEach((a) => a.cancel());
			if (!m) return;
			const x = her.x + 16, a = off([x, -8]), d = { L: [-30, 0], R: [26, 0], U: [0, -34], D: [0, 14], T: [0, 0], H: [0, 0] }[m], b = off([x + d[0], d[1] - 8]), high = off([x, 3]), s = (o, transform, offset) => ({ opacity: o, transform, offset });
			finger.dataset.how = m;
			finger.style.transform = a;
			native.call(finger, m === 'T' || m === 'H' ? [s(0.3, high, 0), s(1, a, 0.25), s(1, a, m === 'H' ? 0.85 : 0.45), s(0.3, high, 1)] : [s(0, a, 0), s(1, a, 0.2), s(1, b, 0.65), s(0, b, 0.85), s(0, b, 1)], { duration: (m === 'H' ? 2200 : 1300) / rate(), iterations: Infinity, easing: 'ease-in-out' });
		},
		/** For a blink the mirror shows somebody else in its place. */
		blink() { mirror.classList.add('is-other'); after(420, () => mirror.classList.remove('is-other')); },
		mend() { bow.classList.remove('is-taped'); bow.style.removeProperty('--a'); },
		draw: (() => { const d = {}; return (id, all) => (d[id] ||= deck()).next(all); })(),
	};
	api.tempo(0.6);
	both.forEach((f) => { put(f); pose(f); });
	return api;
}
