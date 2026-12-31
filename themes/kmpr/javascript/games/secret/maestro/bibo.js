/**
 * «بیبو» as a teacher: glasses, two hands and a baton on the figure of the hub. Everything he does when the player is right (GLAD)
 * or wrong (UPSET) lives here, small to big; each is over within two seconds. Works in the space of the scene: his body is 40 × 40,
 * the scene 152 wide; the picture is scaled as a whole. act(name) resolves true when it is over, false when something cut it short.
 */
import { BEAT, dancer, deck, music } from '../../lib/gapo-dance.js';
import { letter, PHRASE, syllables } from '../../lib/gapo-tongue.js';
import { hear, knows, MEAN } from '../../lib/gapo-words.js';
import { BATON, BOW, HAND, LOST, paint, pic, PROP, SPECS, SPECS_SIDE } from './face.js';

export const HOME = 34, BY_STAND = 98, WIDE = 152;
const T = (s) => ({ transform: s }), native = Element.prototype.animate, HALT = {};
export const GLAD = { small: ['nod', 'twirl', 'kiss', 'glint', 'wink'], mid: ['hop', 'clap', 'bow', 'bang', 'hearts'], big: ['joy', 'toss', 'whirl'] };
export const UPSET = { small: ['squint', 'stare', 'tap', 'ears', 'chew'], mid: ['droop', 'hide', 'upside', 'palm', 'melt'], big: ['throw'] };
/** These need glasses on his nose. */
const SEES = ['glint', 'squint', 'stare', 'palm', 'throw', 'joy'];
/** What some of them sound like in his language. */
const WORD = { hop: 'bravo', bang: 'bravo', whirl: 'bravo', joy: 'moved', bow: 'thanks', squint: 'wrong', stare: 'wrong', palm: 'oops', throw: 'fed', droop: 'cry', ears: 'loud', forget: 'forgot', find: 'found' };

export function actor(scene, { snd, calm, after, rate = () => 1 }) {
	scene.insertAdjacentHTML('beforeend', `<div class="gg-bibo gm-bibo" data-specs="on"><div class="gm-y"><div class="gg-him"><span class="kc-px" data-face="me"><svg class="gm-face" viewBox="0 0 10 10" shape-rendering="crispEdges"></svg>${['a', 'b', 'c'].map((s) => `<svg class="is-${s}" viewBox="0 0 10 10"><use href="#kc-gapo-${s}"/></svg>`).join('')}</span><span class="gm-hand is-l">${HAND}</span><span class="gm-hand is-r"><i>${BATON}</i>${HAND}</span><span class="gm-hold"></span></div></div></div><div class="gm-lostbox" hidden>${LOST}</div><div class="gm-props"></div><span class="gm-say" hidden></span>`);
	const $ = (q) => scene.querySelector(q), host = $('.gm-bibo'), lift = $('.gm-y'), btn = $('.gg-him'), px = $('.kc-px'), skin = $('.gm-face'), L = $('.gm-hand.is-l'), R = $('.gm-hand.is-r'), wand = R.firstElementChild, hold = $('.gm-hold'), lost = $('.gm-lostbox'), props = $('.gm-props'), say = $('.gm-say');
	let x = HOME, gen = 0, cut = null, mood = {}, dancing = false, sayT = 0, seen = [], blinkT = 0, bare = false;
	const decks = {};

	/* ---------- his parts ---------- */
	const face = (f) => { px.dataset.face = f || ''; if (f !== 'me') px.toggleAttribute('data-joy', false); };
	const me = (o = {}) => { mood = o; px.dataset.face = 'me'; skin.innerHTML = paint(o); };
	const look = (lx, ly = 0) => me({ ...mood, lx, ly });
	const put = () => { btn.style.transform = `translate(${x}px,0)`; };
	/** Hands: distance from their place beside him; aim: degrees, 0 = to the right, 90 = down. */
	const left = (a = 0, b = 0) => { L.style.transform = `translate(${a}px,${b}px)`; };
	let ry = 0, turn = -58, low = 0;
	/** The baton never goes through the floor. */
	const tilt = () => { const s = Math.max(0, Math.min(1, (28 - ry - low) / 31)); let a = turn; if (Math.sin((a * Math.PI) / 180) > s) { const m = (Math.asin(s) * 180) / Math.PI; a = a > 90 ? 180 - m : m; } wand.style.transform = `rotate(${a}deg)`; };
	const right = (a = 0, b = 0) => { ry = b; R.style.transform = `translate(${a}px,${b}px)`; tilt(); };
	const aim = (deg = -58) => { turn = deg; tilt(); };
	const specs = (how = 'none') => { host.toggleAttribute('data-off', how !== 'none'); px.querySelectorAll('.gm-specs').forEach((s) => { s.style.transform = how; }); };
	const wear = (on) => { host.dataset.specs = on ? 'on' : 'off'; };
	const TOP = 'translateY(-17px)';
	const down = (on) => { low = on ? 14 : 0; tilt(); lift.style.transform = on ? 'translateY(14px)' : ''; };
	const rest = () => {
		x = HOME; put(); down(false); left(); right();
		wand.style.transition = 'none'; aim(); void wand.offsetWidth; wand.style.transition = ''; // or it would swing through the floor on its way back
		 wear(true); specs(bare ? TOP : 'none');
		px.style.transform = 'none'; px.style.transformOrigin = '';
		host.classList.remove('is-behind', 'is-hands-off', 'is-leaf');
		hold.innerHTML = ''; props.innerHTML = ''; lost.hidden = true;
		me(bare ? { l: 'thin' } : {});
	};
	px.insertAdjacentHTML('beforeend', SPECS + SPECS_SIDE);

	/* ---------- time: all of it stops when somebody cuts in ---------- */
	const halt = () => {
		gen++;
		if (dancing) { dancing = false; dance.stop(); }
		[host, ...host.querySelectorAll('*'), lost, ...lost.querySelectorAll('*')].forEach((n) => n.getAnimations().forEach((a) => a.animationName || a.transitionProperty || a.cancel()));
		if (cut) { const f = cut; cut = null; f(); }
		px.classList.remove('is-bob');
		host.dataset.act = '';
	};
	/** An act may start several things and wait for one of them: the others are cut off without a word. */
	const hush = (q) => { q.catch(() => {}); return q; };
	const wait = (ms) => { const my = gen; return hush(new Promise((ok, no) => after(ms, () => (my === gen ? ok() : no(HALT))))); };
	const play = (el, frames, ms, easing = 'ease-out', times = 1) => {
		const my = gen;
		if (calm) return wait(ms * times);
		return hush(native.call(el, frames.map((f) => (typeof f === 'string' ? T(f) : f)), { duration: ms / rate(), easing, iterations: times }).finished.then(() => { if (my !== gen) throw HALT; }, () => { throw HALT; }));
	};
	const go = async (to, ms) => { // walks there, seen from the side
		const from = x, dir = Math.sign(to - from) || 1;
		host.classList.add('is-hands-off');
		px.style.transform = `scaleX(${dir})`;
		face('walk');
		x = to; put();
		await play(btn, [`translate(${from}px,0)`, `translate(${to}px,0)`], ms, 'linear');
		px.style.transform = 'none';
		host.classList.remove('is-hands-off');
	};
	const prop = (rows, s, px0, bottom) => { props.insertAdjacentHTML('beforeend', `<span style="left:${px0}px;bottom:${bottom}px">${typeof rows === 'string' ? rows : pic(rows, s)}</span>`); return props.lastElementChild; };
	const noise = (n, vol, rate = 1) => snd.play(n, vol, { rate });
	const talk = (key, ms = 700) => {
		const list = PHRASE[key];
		if (!list) return;
		const [md, words] = list[Math.floor(Math.random() * list.length)], syl = syllables(words), at = snd.say(words, md) || syl.map((_, i) => i * 0.13);
		const my = ++sayT;
		const line = knows() && MEAN[key]; // who has been to his class understands him
		say.innerHTML = `<span>${syl.map(letter).join('')}</span>` + (line ? `<small>${line}</small>` : '');
		hear(key);
		say.dataset.mood = md;
		say.hidden = false;
		const w = say.offsetWidth, l = Math.max(4, Math.min(WIDE - w - 4, x + 20 - w / 2));
		say.style.left = `${l}px`;
		say.style.setProperty('--tail', `${Math.max(6, Math.min(w - 10, x + 20 - l))}px`);
		at.forEach((t, i) => after(t * 1000, () => my === sayT && say.firstElementChild.children[i] && say.firstElementChild.children[i].classList.add('is-on')));
		after(at[at.length - 1] * 1000 + ms + (line ? 700 : 0), () => { if (my === sayT) say.hidden = true; });
	};

	/* ---------- the dance: the same moves as on the hub, at the speed of the song ---------- */
	let bpm = 88;
	const quick = (node) => { node.animate = (f, o) => { const a = native.call(node, f, o); a.playbackRate = (BEAT * bpm) / 60000; return a; }; };
	const dance = dancer({ el: btn, px, face: (f) => face(f), get: () => x, set: (v) => { x = v; put(); }, room: () => WIDE - 44 });
	[btn, px, ...px.querySelectorAll('.is-f path, .is-g path')].forEach(quick);

	const ACT = {
		/* ----- he is happy ----- */
		async nod() { me({ l: 'happy', mouth: 'smile' }); right(0, -4); await play(px, ['none', 'translateY(4px) scale(1.05,.9)', 'none'], 330, 'ease-in-out', 2); },
		async twirl() { me({ l: 'open', mouth: 'smirk', lx: 1, ly: -1 }); right(0, -14); noise('flip', 0.05, 1.3); await play(wand, ['rotate(-58deg)', 'rotate(662deg)'], 620, 'cubic-bezier(.4,0,.3,1)'); me({ l: 'happy', mouth: 'grin' }); await wait(260); },
		/** Kisses his fingers: perfect. */
		async kiss() {
			me({ l: 'shut', mouth: 'kiss' }); left(26, 6);
			await wait(330);
			left(-6, -18); me({ l: 'happy', mouth: 'grin' });
			const s = prop(PROP.star, 2.5, x - 24, 62);
			await play(s, ['scale(.2)', 'scale(1.4) rotate(45deg)', 'scale(1) rotate(90deg)'], 380, 'steps(6)');
			await wait(160);
		},
		/** Pushes his glasses up; they flash. */
		async glint() {
			me({ l: 'shut', mouth: 'smirk' }); left(22, -4); specs('translateY(2px)');
			await wait(170);
			specs(); left(22, -9);
			const s = prop(PROP.star, 3, x + 27, 42);
			noise('n_glass', 0.05, 2.4);
			await play(s, [{ ...T('scale(0) rotate(0)'), opacity: 1 }, T('scale(1.5) rotate(90deg)'), T('scale(0) rotate(180deg)')], 560, 'steps(9)');
			me({ l: 'happy', mouth: 'smirk' });
			await wait(170);
		},
		async wink() { me({ l: 'open', r: 'happy', mouth: 'smirk', lx: 0 }); right(2, -10); aim(-80); await play(px, ['none', 'rotate(7deg)', 'rotate(7deg)', 'none'], 620); },
		async hop() { me({ l: 'happy', mouth: 'grin' }); left(2, -20); right(-2, -20); aim(-90); noise('jump', 0.05, 1.2); await play(px, ['none', 'scale(1.12,.84)', 'translateY(-12px) scale(.94,1.08)', 'none'], 420, 'ease-in-out', 2); },
		async clap() {
			me({ l: 'happy', mouth: 'grin' }); aim(-110);
			for (let i = 0; i < 4; i++) { left(18, 4); right(-18, 4); noise('clap', 0.06); await wait(105); left(4, 2); right(-4, 2); await wait(105); }
		},
		/** A deep bow; the leaf follows late. */
		async bow() {
			me({ l: 'shut', mouth: 'smile' }); left(24, 10); right(6, -6); aim(-20); host.classList.add('is-leaf');
			await play(px, ['none', { ...T('scale(1.06,.68)'), offset: 0.3 }, { ...T('scale(1.06,.68)'), offset: 0.7 }, 'none'], 1050, 'ease-in-out');
		},
		async bang() {
			me({ l: 'tight', mouth: 'grin' }); left(6, 6); right(-2, -4); aim(-40);
			await play(px, ['none', 'translateY(5px) scale(1.08,.8) rotate(-5deg)', 'translateY(-3px) scale(.97,1.06) rotate(4deg)', 'none'], 260, 'ease-in-out', 5);
		},
		async hearts() {
			me({ l: 'happy', mouth: 'smile', blush: true }); left(16, 4); right(-16, 4); aim(-120);
			const all = [-10, 14, 34].map((d, i) => { const s = prop(PROP.heart, 2, x + d, 60); return play(s, [{ ...T('translateY(8px) scale(.3)'), opacity: 1 }, { ...T(`translate(${[-3, 2, 4][i]}px,-10px) scale(1.2)`), opacity: 1 }, { ...T(`translate(${[3, -2, -3][i]}px,-24px) scale(1)`), opacity: 0 }], 1150 + i * 110, 'ease-out'); });
			play(px, ['none', 'rotate(-5deg)', 'none', 'rotate(5deg)', 'none'], 600, 'ease-in-out', 2).catch(() => {});
			await Promise.all(all);
		},
		/** It was too beautiful: a tear, wiped away under the glasses. */
		async joy() {
			me({ l: 'shine', mouth: 'wobble', blush: true }); left(14, 4); right(-14, 4); aim(-100);
			const t = prop(PROP.tear, 2.5, x + 5, 34);
			await play(t, ['none', 'translateY(12px)'], 620, 'steps(5)');
			t.remove(); specs('translateY(-7px)'); left(24, -4); me({ l: 'shut', mouth: 'wobble', blush: true });
			await play(L, ['translate(24px,-4px)', 'translate(30px,-4px)', 'translate(24px,-4px)'], 240, 'ease-in-out', 2);
			specs(); left(-2, -14); me({ l: 'happy', mouth: 'grin', blush: true });
			await play(px, ['none', 'translateY(-7px)', 'none'], 300);
			await wait(140);
		},
		/** The baton goes up, turns, and comes back into his hand. */
		async toss() {
			me({ l: 'open', mouth: 'o', ly: -1, lx: 1 }); right(0, -12); noise('flip', 0.06);
			await play(wand, [T('rotate(-58deg)'), { ...T('translateY(-30px) rotate(300deg)'), easing: 'ease-in' }, T('rotate(662deg)')], 820, 'ease-out');
			me({ l: 'happy', mouth: 'grin' }); right(0, -18); aim(-90);
			await play(px, ['none', 'scale(1.1,.86)', 'translateY(-9px)', 'none'], 460);
		},
		async whirl() {
			me({ l: 'happy', mouth: 'grin' }); left(4, -14); right(-4, -14); aim(-90);
			await play(px, ['scaleX(1)', 'scaleX(-1)', 'scaleX(1)', 'scaleX(-1)', 'scaleX(1)'], 640, 'linear');
			[-16, 48].forEach((d, i) => play(prop(PROP.note, 3, x + d, 50), [{ ...T('scale(.3)'), opacity: 1 }, { ...T(`translate(${i ? 5 : -3}px,-14px)`), opacity: 0 }], 800).catch(() => {}));
			await play(px, ['none', 'translateY(-11px) rotate(-6deg)', 'none', 'translateY(-11px) rotate(6deg)', 'none'], 760);
		},

		/* ----- he is not ----- */
		/** Takes the glasses off, makes one eye narrow and looks at you. */
		async squint() {
			me({ l: 'half', mouth: 'flat' }); left(16, 0);
			await wait(190);
			left(-6, 6); specs('translate(-22px,13px) rotate(-16deg) scale(.75)');
			me({ l: 'open', r: 'thin', bl: 'up', br: '', mouth: 'smirk' }); right(-2, 8); aim(60);
			await wait(260);
			await play(px, ['none', { ...T('scale(1.13) rotate(-5deg)'), offset: 0.18 }, { ...T('scale(1.13) rotate(-5deg)'), offset: 0.85 }, 'none'], 1050);
			left(16, 0); specs();
			await wait(200);
		},
		/** Pushes them up on his forehead and cannot believe it. */
		async stare() {
			left(20, -4);
			await wait(130);
			specs('translateY(-13px)'); left(20, -16); me({ l: 'wide', mouth: 'o' }); aim(80);
			await wait(170);
			left(0, 6);
			await play(px, ['none', { ...T('scale(1.1,1.1)'), offset: 0.12 }, { ...T('scale(1.1,1.1)'), offset: 0.9 }, 'none'], 620);
			me({ l: 'shut', mouth: 'o' }); await wait(110);
			me({ l: 'wide', mouth: 'o' }); await wait(300);
			specs(); noise('click', 0.08, 0.9); // they fall back by themselves
			me({ l: 'half', mouth: 'flat' });
			await play(px, ['translateY(3px)', 'none'], 150);
			await wait(120);
		},
		/** Baton on the stand: attention, please. */
		async tap() {
			me({ l: 'half', bl: 'angry', mouth: 'flat', lx: 1 }); left(-2, 8); right(8, -4);
			for (let i = 0; i < 3; i++) { aim(-30); await wait(130); aim(12); noise('n_wood', 0.1, 1.25); await wait(150); }
			me({ l: 'half', bl: 'angry', mouth: 'flat' });
			await wait(330);
		},
		async ears() {
			me({ l: 'tight', mouth: 'wobble' }); left(12, -10); right(-12, -10); aim(-90);
			await play(px, ['none', 'translateX(-2px) scale(1.03,.94)', 'translateX(2px) scale(1.03,.94)', 'none'], 190, 'steps(3)', 5);
			me({ l: 'open', r: 'tight', mouth: 'sad' });
			await wait(300);
		},
		/** Bites on the baton, eyes everywhere but on you. */
		async chew() {
			me({ l: 'open', bl: 'sad', mouth: 'bite', lx: -1, ly: 1 }); right(-10, 6); left(4, 10); aim(182);
			for (let i = 0; i < 4; i++) {
				noise('type', 0.05, 0.7);
				play(prop(PROP.crumb, 1.5, x + 17 + i * 2, 30), [{ opacity: 1, ...T('none') }, { opacity: 0, ...T(`translate(${i % 2 ? 4 : -4}px,16px)`) }], 420, 'ease-in').catch(() => {});
				await play(px, ['none', 'scale(1.04,.95)', 'none'], 250, 'steps(3)');
				if (i === 1) me({ l: 'open', bl: 'sad', mouth: 'bite', lx: 1, ly: 1 });
			}
		},
		/** The leaf falls over, a sigh. */
		async droop() {
			me({ l: 'half', bl: 'sad', mouth: 'sad', ly: 1 }); host.classList.add('is-leaf'); left(2, 12); right(-2, 12); aim(80);
			await wait(260);
			play(prop(PROP.puff, 2, x + 40, 34), [{ opacity: 0.9, ...T('scale(.5)') }, { opacity: 0, ...T('translate(14px,-3px) scale(1.3)') }], 900).catch(() => {});
			await play(px, ['none', { ...T('scale(1.05,.86)'), offset: 0.4 }, { ...T('scale(1.05,.86)'), offset: 0.8 }, 'none'], 1200, 'ease-in-out');
		},
		/** Behind the note stand: only the leaf, the feet and then two eyes. */
		async hide() {
			host.classList.add('is-behind'); down(true);
			await go(BY_STAND, 330);
			host.classList.add('is-hands-off');
			me({ l: 'wide', mouth: 'o' }); px.style.transform = 'translateY(-8px)';
			await play(px, ['translateY(-8px)', 'translate(1px,-8px)', 'translate(-1px,-8px)', 'translateY(-8px)'], 130, 'steps(2)', 3);
			px.style.transform = 'translateY(-31px)'; // peeks over the edge
			me({ l: 'open', bl: 'up', mouth: 'o', lx: -1 });
			await play(px, ['translateY(-8px)', 'translateY(-31px)'], 180);
			await wait(290);
			me({ l: 'open', bl: 'up', mouth: 'o', lx: 0, ly: 1 });
			await wait(290);
			await go(HOME, 310);
			host.classList.remove('is-behind'); down(false);
		},
		/** Was it written like that? He turns the sheet, and then his head. */
		async upside() {
			hold.innerHTML = pic(PROP.sheet, 4.4);
			const s = hold.firstElementChild;
			host.classList.add('is-reading');
			me({ l: 'open', bl: 'angry', br: 'up', mouth: 'flat', ly: 1 }); left(12, 12); right(-12, 12); aim(-60);
			await wait(380);
			s.style.transform = 'rotate(180deg)'; noise('flip', 0.06);
			await play(s, ['none', 'rotate(180deg)'], 260, 'steps(5)');
			me({ l: 'wide', mouth: 'o', ly: 1 });
			await wait(260);
			await play(px, ['none', { ...T('rotate(-24deg)'), offset: 0.25 }, { ...T('rotate(-24deg)'), offset: 0.8 }, 'none'], 760);
			hold.innerHTML = '';
		},
		async palm() {
			me({ l: 'shut', mouth: 'flat' }); left(24, -6); right(0, 10); aim(70); specs('translateY(3px) rotate(-9deg)');
			await play(px, ['none', { ...T('translateY(3px) rotate(-5deg)'), offset: 0.15 }, 'translateY(3px) rotate(4deg)', 'translateY(3px) rotate(-5deg)', 'translateY(3px) rotate(4deg)', 'none'], 1050, 'ease-in-out');
			left(12, -2); me({ l: 'shut', r: 'open', mouth: 'flat' });
			await wait(320);
			specs();
		},
		/** Melts on the podium. */
		async melt() {
			me({ l: 'half', bl: 'sad', mouth: 'wobble', ly: 1 }); left(-6, 18); right(6, 18); aim(20); host.classList.add('is-leaf');
			px.style.transform = 'scale(1.28,.42)';
			await play(px, ['none', 'scale(1.28,.42)'], 520, 'ease-in');
			await wait(520);
			px.style.transform = 'none'; left(); right(); aim();
			await play(px, ['scale(1.28,.42)', 'scale(.93,1.1)', 'none'], 330);
			await wait(120);
		},
		/** Enough! The glasses fly. Then he misses them, fetches them, wipes them and is ashamed. */
		async throw() {
			me({ l: 'open', bl: 'angry', mouth: 'bite' }); left(18, -6);
			await play(px, ['none', 'translateX(-2px)', 'translateX(2px)', 'none'], 110, 'steps(3)', 4);
			wear(false); left(-10, 12); lost.hidden = false; noise('flip', 0.08, 0.8);
			const land = 'translate(0,0) rotate(0) scale(.8)';
			me({ l: 'tight', mouth: 'grin', bl: 'angry' });
			await play(lost, [{ ...T('translate(28px,-34px) rotate(0) scale(1)'), easing: 'ease-out' }, { ...T('translate(12px,-52px) rotate(-200deg) scale(.9)'), easing: 'ease-in' }, { ...T('translate(3px,0) rotate(-360deg) scale(.8)'), easing: 'ease-out' }, { ...T('translate(1px,-9px) rotate(-375deg) scale(.8)'), easing: 'ease-in' }, T(land.replace('rotate(0)', 'rotate(-360deg)'))], 640, 'linear');
			noise('puck', 0.09, 1.3);
			me({ l: 'thin', mouth: 'flat', lx: -1 }); left(); // everything is blurred now
			await wait(300);
			me({ l: 'thin', mouth: 'o', lx: 1, blush: true });
			await wait(260);
			down(true);
			await go(18, 330);
			me({ l: 'thin', mouth: 'flat', lx: -1, ly: 1, blush: true }); left(6, 4);
			await play(px, ['none', 'scale(1.06,.74)', 'none'], 340);
			lost.hidden = true; wear(true);
			hold.innerHTML = ''; specs('translate(4px,17px) scale(.75)'); left(18, 10); right(-22, 10); me({ l: 'thin', mouth: 'kiss', ly: 1, blush: true });
			await play(L, ['translate(18px,10px)', 'translate(26px,10px)', 'translate(18px,10px)'], 210, 'ease-in-out', 3); // wipes them
			specs(); left(); right();
			await go(HOME, 300);
			down(false);
			me({ l: 'open', mouth: 'smirk', blush: true, lx: -1, ly: 1 }); left(8, -12);
			await play(px, ['none', 'rotate(-4deg)', 'none'], 460);
		},

		/* ----- moments of the lessons ----- */
		async ready() { me({ l: 'open', mouth: 'smile', lx: 1 }); right(8, -4); for (let i = 0; i < 2; i++) { aim(-30); await wait(140); aim(12); noise('n_wood', 0.09, 1.4); await wait(150); } me({}); left(-2, -14); right(2, -14); aim(-75); await wait(240); },
		/** Two notes ago he still knew it. */
		async forget() {
			me({ l: 'open', bl: 'up', mouth: 'o', lx: 1, ly: -1 }); left(16, -20); aim(70);
			const s = prop(PROP.ask, 3, x + 32, 58);
			play(s, ['scale(.2)', 'scale(1.3)', 'none'], 240, 'steps(4)').catch(() => {});
			for (let i = 0; i < 40; i++) { await play(L, ['translate(16px,-20px)', 'translate(21px,-20px)', 'translate(16px,-20px)'], 190, 'ease-in-out', 2); me({ l: 'open', bl: 'up', mouth: 'o', lx: i % 2 ? 1 : -1, ly: -1 }); await wait(240); }
		},
		/** They were on his head all the time. */
		async find() {
			me({ l: 'thin', mouth: 'o' }); left(14, -26);
			await play(L, ['translate(14px,-26px)', 'translate(20px,-26px)', 'translate(14px,-26px)'], 200, 'ease-in-out', 2);
			me({ l: 'wide', mouth: 'o', ly: -1 });
			await wait(340);
			bare = false; specs(); left(18, -6); noise('click', 0.08);
			me({ l: 'open', mouth: 'grin', blush: true });
			await play(px, ['none', 'scale(1.08,.88)', 'translateY(-6px)', 'none'], 460);
		},
		/** Somebody touched him. */
		async poke() { me({ l: 'wide', mouth: 'o' }); left(2, -10); right(-2, -10); await play(px, ['none', 'scale(1.12,.86)', 'scale(.95,1.06)', 'none'], 300); me({ l: 'half', mouth: 'smirk' }); await wait(260); },
		async bored() { me({ l: 'half', mouth: 'flat', lx: 1 }); right(4, 10); aim(30); await play(wand, ['rotate(30deg)', 'rotate(10deg)', 'rotate(30deg)'], 260, 'ease-in-out', 3); me({ l: 'open', bl: 'up', mouth: 'o' }); left(14, -12); await wait(620); },
		async thanks() { await ACT.bow(); },
	};

	const api = {
		host, scene, me, look, left, right, aim, specs, wait, play, go, prop, talk, halt, rest, down,
		get x() { return x; }, get bare() { return bare; }, get seen() { return seen; }, get now() { return host.dataset.act || ''; },
		/** Lost glasses: they sit on his head, and he looks for them. */
		blind(on) { bare = on; specs(on ? TOP : 'none'); },
		act(name, keep) {
			halt(); rest();
			host.dataset.act = name;
			seen.push(name);
			const my = gen, w = WORD[name];
			if (w) talk(w);
			return new Promise((res) => {
				cut = () => res(false);
				const end = (ok) => { if (my !== gen) return; cut = null; host.dataset.act = ''; if (!keep) rest(); res(ok); };
				ACT[name]().then(() => end(true), (e) => { if (e !== HALT) console.error(e); end(false); });
			});
		},
		/** The next one of a shuffled deck; nothing twice before all were seen, never the same twice in a row. */
		draw(set, size) {
			const id = (set === GLAD ? 'g' : 'u') + size, all = set[size].filter((q) => !bare || !SEES.includes(q));
			return (decks[id] ||= deck()).next(all);
		},
		/** Points at a key; to: 0 (far left) … 1 (far right). His side, his eyes and the baton go there. */
		point(to, ms) {
			px.dataset.face = 'me';
			const l = to < 0.5;
			me({ l: bare ? 'thin' : 'open', mouth: 'sing', lx: (to - 0.5) * 2, ly: 1 });
			right(l ? -53 : 0, -9);
			aim(150 - to * 124);
			left(l ? 58 : 0, 0);
			if (!calm) native.call(px, [T('none'), T(`translate(${(to - 0.5) * 6}px,2px) scale(1.05,.93)`), T('none')], { duration: Math.max(160, ms), easing: 'ease-out' });
		},
		/** The player's turn: he listens, one hand behind the ear, and rocks with it. */
		listen() { rest(); me({ l: bare ? 'thin' : 'open', mouth: 'smile' }); left(10, -9); px.classList.add('is-bob'); },
		/** A right note while he listens. */
		heard(to) { if (host.dataset.act) return; me({ l: bare ? 'thin' : 'open', mouth: 'smile', lx: (to - 0.5) * 2, ly: 1 }); aim(-80 + to * 40); right(0, -6); after(120, () => { if (!host.dataset.act && !dancing) right(); }); },
		blink() { if (host.dataset.act || dancing || px.dataset.face !== 'me' || (mood.l || 'open') !== 'open') return; const was = mood, my = ++blinkT; me({ ...mood, l: 'shut', r: 'shut' }); after(110, () => { if (my === blinkT && mood.l === 'shut' && !host.dataset.act) me(was); }); },
		tempo(b) { bpm = b; host.style.setProperty('--beat', `${60 / b}s`); },
		/** On beats of the song: one move, now. */
		groove() {
			if (calm) return;
			if (!dancing) { halt(); rest(); down(true); dancing = true; host.classList.add('is-hands-off'); }
			dance.stop();
			const was = music.at;
			music.at = performance.now() + 1;
			dance.move();
			music.at = was;
		},
		bowtie(where) { return prop(BOW, 0, ...where); },
	};
	rest();
	return api;
}
