/**
 * «بیبو» on the running board of the hub. He walks from edge to edge; a click makes him react, never the same way twice in
 * a row, and too many clicks make him sulk and leave for a while. He speaks his own language, letter by letter. Movement is Web Animations on transform only.
 * Frames are the symbols kc-gapo-a … -e in template-parts/games/hub.php.
 */
import { store } from './store.js';
import { foley } from './foley.js';
import { BEAT, dancer, deck, music } from './gapo-dance.js';
import { acts, ARMS, FIGHTS } from './gapo-acts.js';
import { has, LIST, tired, unlock } from './secrets.js';
import { story } from './gapo-story.js';
import { known, nudge, showed } from './gapo-nudge.js';
import { gobi } from './gapo-gobi.js';
import { hours } from './gapo-hours.js';
import { clock, lasts } from './gapo-clock.js';
import { band, cue } from './hub-music.js';
import { letter, PHRASE } from './gapo-tongue.js';
import { hear, knows, MEAN } from './gapo-words.js';

const any = (a) => a[Math.floor(Math.random() * a.length)];

/** Runs fn with the instruments, if the site's sound is on. One context for him, wherever he is. */
let ac = null, fol = null;
export const voice = (fn, force = false) => { // force: the visitor asked to hear him
	if (!force && !store.player.sound) return null;
	try {
		if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); fol = foley(ac, ac.destination); }
		if (ac.state !== 'running') ac.resume();
		return fn(fol);
	} catch (e) { return null; }
};
/** The hub's song out of somebody's headphones: only the hiss and the tinny top of it, very soft. on = false stops it. */
let tin = null, asked = 0;
export function leak(on) {
	const me = ++asked;
	cue.take = null;
	if (tin) { const t = tin; tin = null; clearInterval(t.timer); try { t.out.gain.setTargetAtTime(0, ac.currentTime, 0.05); setTimeout(() => t.out.disconnect(), 400); } catch (e) { /* the sound was never open */ } }
	if (!on || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return; // nobody has touched the page yet: he listens, we do not
	voice(() => ac.resume().then(() => {
		if (me !== asked || tin) return;
		const out = ac.createGain(), hp = ac.createBiquadFilter(), bp = ac.createBiquadFilter(), b = band(ac, hp);
		hp.type = 'highpass'; hp.frequency.value = 1500;
		bp.type = 'peaking'; bp.frequency.value = 3400; bp.gain.value = 7;
		out.gain.setValueAtTime(0.0001, ac.currentTime);
		out.gain.linearRampToValueAtTime(0.055, ac.currentTime + 0.5);
		hp.connect(bp).connect(out).connect(ac.destination);
		let step = 16 * 8, next = ac.currentTime + 0.06; // from the first verse
		const tick = () => { while (next < ac.currentTime + 0.25) { b.play(step++, next); next += b.step; } };
		tin = { out, timer: setInterval(tick, 60) };
		tick();
		cue.take = () => { clearInterval(tin.timer); cue.take = null; return { step, wait: next - ac.currentTime }; };
	}, () => {}), true);
}
/** Fills a speech bubble letter by letter, in time with the voice; returns how long he speaks (ms). */
export function bubble(say, k, loud = true) {
	const [mood, words] = any(PHRASE[k]), syl = words.split(' ');
	const heard = loud && voice((f) => f.say(syl, { mood, vol: 0.32 }));
	const at = heard && heard[0] < 0.8 ? heard : syl.map((_, i) => i * 0.13); // sound still locked by the browser: the letters do not wait for it
	say.innerHTML = syl.map(letter).join('');
	say.hidden = false;
	say.dataset.mood = mood;
	const mine = [...say.children], line = knows() && say.matches('.kc-parade__say') && MEAN[k]; // who has been to his class understands him
	if (line) say.insertAdjacentHTML('beforeend', `<small dir="rtl">${line}</small>`);
	hear(k);
	at.forEach((t, i) => setTimeout(() => mine[i].classList.add('is-on'), t * 1000));
	return at[at.length - 1] * 1000 + (line ? Math.max(900, line.length * 45) : 0); // time to read it
}

/** Which of his reactions this visitor has seen; the museum on his own page hangs only those. */
const SEEN = 'kmpr_gapo_seen';
export const seenActs = () => { try { return JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch (e) { return []; } };
const learn = (k) => { const a = seenActs(); if (a.includes(k)) return; try { localStorage.setItem(SEEN, JSON.stringify([...a, k])); } catch (e) { return; } dispatchEvent(new CustomEvent('kmpr:gapo-seen', { detail: k })); };

/** What a scene needs beside him, left and right (px beyond his own 40 + 8 to the edge): he first steps in so far that nothing he holds is cut off by the edge of the page. */
const REACH = {
	boxer: [22, 22], karate: [28, 24], crane: [24, 24], sumo: [20, 20], ninja: [24, 34], mime: [16, 28], punch: [12, 12], faint: [0, 26], box: [12, 12], cry: [14, 14], bow: [10, 10], sulk: [4, 4], bite: [4, 4], spin: [4, 4],
	trip: [26, 26], hum: [6, 6], stretch: [10, 10], balloon: [4, 4], snack: [18, 18], jog: [4, 4], nap: [12, 12],
	hour: [40, 40], nudge: [20, 20], dance: [30, 34], held: [30, 40],
};

export function gapo(root) {
	const btn = root && root.querySelector('[data-gapo]');
	if (!btn) return;
	const px = btn.querySelector('.kc-px'), say = root.querySelector('[data-gapo-say]'), tok = root.querySelector('[data-gapo-tok]');
	const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const SIZE = 40, SPEED = 58;
	const bag = deck('kmpr_gapo_acts'), quirks = deck('kmpr_gapo_quirks'), fights = deck('kmpr_gapo_fights');
	let touches = Math.random() < 0.5 ? 1 : 0; // every other touch he puts up a fight
	let beats = 0, tapped = 0; // taps in time with the music
	let qT = 0, x = 40, dir = 1, walk = null, busy = false, hits = [], sayT = 0, sayF = 0, taps = 0, seen = true;
	let out = false; // gone from the page on purpose (he sulks, he runs after somebody)
	/** What he can use of the board: only what is on the page (on a desktop the board is a scroll bar wider), minus the reach of the scene. */
	let L = 0, R = 0, reach = [0, 0];
	const measure = () => { const z = root.getBoundingClientRect(); L = Math.max(0, -z.left); R = Math.min(root.clientWidth, document.documentElement.clientWidth - z.left); };
	const low = () => L + 8 + reach[0], high = () => Math.max(low(), R - SIZE - 8 - reach[1]);

	const sound = (n, o) => voice((f) => f.play(n, o));
	const face = (f, joy = false) => { px.dataset.face = f || ''; px.toggleAttribute('data-joy', joy); px.removeAttribute('data-huff'); px.removeAttribute('data-wow'); px.removeAttribute('data-blue'); };
	const look = () => { px.style.transform = `scaleX(${dir})`; };
	const here = () => new DOMMatrixReadOnly(getComputedStyle(btn).transform).m41;
	const put = () => { btn.style.transform = `translateX(${x}px)`; };
	const arm = document.createElement('span'); // what he holds
	arm.className = 'kc-arm';
	arm.hidden = true;
	btn.append(arm);
	/** Walks on until the edge, turns there, and so on; the whole of him stays on the page. speed: times the normal pace. */
	const go = (speed = 1) => {
		acting = false;
		reach = [0, 0];
		if (calm) { put(); return doze(); }
		if (music.on && speed === 1) return groove();
		const a = low(), z = high();
		if (x <= a + 1) dir = 1; else if (x >= z - 1) dir = -1;
		look();
		px.toggleAttribute('data-lips', Math.random() < 0.55);
		face('walk');
		if (!qT) qT = setTimeout(() => quirk(), due() ? 2500 : 5000 + Math.random() * 7000);
		const to = dir > 0 ? z : a;
		// no fill: a finished walk that still holds would throw him to that edge at the next click
		btn.style.transform = `translateX(${to}px)`;
		walk = btn.animate([{ transform: `translateX(${x}px)` }, { transform: `translateX(${to}px)` }], { duration: Math.max(300, (Math.abs(to - x) / (SPEED * speed)) * 1000) });
		if (!seen) walk.pause();
		walk.onfinish = () => { x = to; dir = -dir; go(); };
	};
	let acting = false, asking = false, plea = false; // in the middle of a mood of his own · he points at the music button · he has just asked for silence
	const halt = () => { turn++; asking = false; reach = [0, 0]; measure(); leak(false); napping = false; root.classList.remove('is-doze', 'is-held', 'is-low'); clearTimeout(qT); qT = 0; dance.stop(); x = calm ? x : here(); if (walk) { walk.onfinish = null; walk = null; } [...btn.getAnimations(), ...px.getAnimations({ subtree: true }), ...arm.getAnimations({ subtree: true })].forEach((a) => a.animationName || a.cancel()); px.style.opacity = px.style.transformOrigin = arm.style.transformOrigin = ''; arm.hidden = true; acting = plea = false; put(); };
	/** Too near the edge for what he is going to do (REACH): steps in first, so what he does and holds is always seen whole. */
	const enter = async (k) => { reach = REACH[k] || (Array.isArray(k) ? k : [0, 0]); const from = x, to = inside(x); if (calm || Math.abs(to - from) < 1) return; x = to; put(); await play(btn, [{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], 60 + Math.abs(to - from) * 5); };
	/** The hub's music: he dances to it, asks for it, and minds when it is switched off. */
	let turn = 0;
	const dance = dancer({ el: btn, px, face, get: () => x, set: (v) => { x = v; put(); }, low, room: high });
	const groove = async () => {
		const me = ++turn;
		measure();
		await enter('dance');
		if (me !== turn) return;
		while (me === turn && music.on) {
			if (!seen) { await wait(300); continue; }
			if (tale.due() && clear()) return meet();
			if (friendly()) return outing();
			if (day.due()) return daytime();
			if (tale.pang()) return remember();
			if (due()) return doze();
			await dance.move();
		}
		if (me === turn) go();
	};
	/** The music button as it really lies now, on his own scale: { c: its middle, h: half its width }; null = there is none. */
	const button = () => { const b = root.parentElement.querySelector('.kc-board [data-kc-music]'); if (!b || b.hidden) return null; const r = b.getBoundingClientRect(); return { c: r.left + r.width / 2 - root.getBoundingClientRect().left, h: r.width / 2 }; };
	/** Which way he has to point from where he stands: -1 left, 1 right, 0 = down. His finger reaches 78 px from his middle; if that is already over the button, only down is right. */
	const towards = (s) => { const d = s.c - x - SIZE / 2; return Math.abs(d) < s.h + 82 ? 0 : Math.sign(d); };
	/** The side of his body a finger that points down is on: the outer one, so there is room for both of them over a button in the corner. */
	const handSide = (s) => (s.c < (L + R) / 2 ? -1 : 1);
	/** Walks until that finger is right over the button. dress(): what he wears on the way. */
	const over = async (s, speed, dress) => {
		const from = x, to = inside(s.c - handSide(s) * 30 - SIZE / 2);
		if (Math.abs(to - from) > 1) {
			dir = to > x ? 1 : -1;
			look();
			face('walk');
			if (dress) dress();
			x = to;
			put();
			walk = btn.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration: (Math.abs(to - from) / (SPEED * speed)) * 1000 });
			await walk.finished.catch(() => {});
		}
		return handSide(s);
	};
	/** Somebody who knows the button: he only turns to the player and points, and has his ways when nothing happens. */
	const hint = async (name) => {
		const s = button();
		if (!s || busy || napping || music.on || calm || !seen) return;
		halt();
		const me = turn;
		acting = asking = true;
		root.dataset.quirk = 'nudge'; // for tests
		await enter('nudge');
		if (me !== turn) return;
		const side = towards(s);
		if (!side) { reach = [0, 0]; await over(s, 1.6); }
		for (const step of wink.scene(side, name, handSide(s))) { if (me !== turn) return; await step(); }
		if (me !== turn) return;
		halt();
		face('front');
		go();
	};
	/** Goes and stands over the play button, and points at it. */
	const invite = async (notice) => {
		const s = button();
		if (!s || busy || napping || music.on || calm || !seen) return;
		halt();
		const me = turn;
		asking = true;
		if (notice) {
			// strolling along, and then it strikes him: no music?!
			await enter();
			if (me !== turn) return;
			px.style.transform = 'none';
			face('front');
			px.setAttribute('data-wow', '');
			sign('note', 2100);
			await play(px, [{ transform: 'none' }, { transform: 'translateY(-14px)' }, { transform: 'none' }], 280);
			await wait(650);
			for (const d of [1, -1, 1, -1]) { // where did it go? this way, that way
				if (me !== turn) return;
				px.style.transform = `translateX(${d * 3}px) rotate(${d * 7}deg)`;
				await wait(290);
			}
			if (me !== turn) return;
			say.hidden = true;
		}
		const hand = await over(s, 2.6);
		for (let i = 0; i < 3 && me === turn; i++) {
			px.style.transform = 'none';
			face('front');
			sign('play', 2300);
			wink.finger(0, hand);
			// one hand points down at the button, jab by jab
			play(px, [{ transform: 'none' }, { transform: `rotate(${hand * 5}deg)` }, { transform: `rotate(${hand * 5}deg)` }, { transform: 'none' }], 2300);
			for (let j = 0; j < 5 && me === turn; j++) await play(arm.firstChild, [{ transform: 'translateY(-7px)' }, { transform: 'translateY(2px)' }, { transform: 'translateY(-7px)' }], 460, 'ease-in-out');
			if (me !== turn) return;
			arm.hidden = true;
			await wait(700);
		}
		// nobody pressed: eyes shut, brows down, he paces up and down in tiny steps
		const mid = x;
		for (let i = 0; i < 6 && me === turn; i++) {
			dir = i % 2 ? -1 : 1;
			look();
			face('walk');
			px.setAttribute('data-huff', '');
			const a = x;
			x = inside(mid + dir * 26);
			put();
			await play(btn, [{ transform: `translateX(${a}px)` }, { transform: `translateX(${x}px)` }], Math.abs(x - a) * 26, `steps(${Math.max(1, Math.round(Math.abs(x - a) / 5))})`);
			if (me === turn) await wait(260);
		}
		if (me === turn) { walk = null; go(); }
	};
	let quiet = false; // the visitor has switched the music off by hand
	addEventListener('kmpr:hub-music', async ({ detail: d }) => {
		quiet = !d.on && d.user;
		if (!d.on && d.user) later(0); // switched off by hand: he starts asking again
		if (busy || calm || (plea && d.user && !d.on)) return; // silence, as he asked: blue() goes on
		const phones = d.on && !arm.hidden && arm.querySelector('.is-set') && arm.innerHTML; // he was listening to it by himself
		halt();
		if (!d.on && !d.user) { say.hidden = true; return go(); }
		busy = true;
		await enter(d.on ? 'nudge' : '');
		px.style.transform = 'none';
		if (phones) { // off with them: the whole room has it now
			face('front');
			px.setAttribute('data-wow', '');
			arm.innerHTML = phones;
			arm.style.transform = 'none';
			arm.hidden = false;
			await wait(260);
			const d2 = x > root.clientWidth / 2 ? -1 : 1;
			play(px, [{ transform: 'none' }, { transform: 'scale(1.08,.9)' }, { transform: 'translateY(-8px)' }, { transform: 'none' }], 420);
			await play(arm, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-26px)', opacity: 1, offset: 0.35 }, { transform: `translate(${d2 * 70}px,-46px) rotate(${d2 * 200}deg)`, opacity: 1, offset: 0.75 }, { transform: `translate(${d2 * 104}px,6px) rotate(${d2 * 330}deg)`, opacity: 0 }], 620, 'ease-in-out');
			arm.hidden = true;
		}
		if (d.on) {
			root.dataset.phones = phones ? 'off' : ''; // for tests
			face('front', true);
			talk('tune', false);
			for (let i = 0; i < 2; i++) await play(px, [{ transform: 'none' }, { transform: 'translateY(-22px)' }, { transform: 'scale(1.2,.75)' }, { transform: 'none' }], 480);
		} else {
			face('angry');
			talk('mute');
			await play(px, [{ transform: 'none' }, { transform: 'scale(1.1,.9)' }, { transform: 'none' }], 200);
			await wait(1700);
		}
		busy = false;
		go();
	});
	const ICON = {
		broken: '<svg class="is-on" viewBox="-1 0 9 7" width="36" height="28" shape-rendering="crispEdges"><path class="is-l" fill="#ff4d5a" d="M1 0h2v1h1v1H3v1h1v1H3v1H2V4H1V3H0V1h1z"/><path class="is-r" fill="#ff4d5a" d="M4 0h2v1h1v2H6v1H5v1H4v1H3V4h1V3H3V2h1z"/></svg>',
		hush: '<svg class="is-on" viewBox="0 0 11 7" width="44" height="28" shape-rendering="crispEdges"><path d="M2 0h3v2H3v4H2v1H0V5h2zM7 0h3v1h1v2h-1v1H9v1H8V3h1V2h1V1H8v1H7zM8 6h1v1H8z"/><path fill="#e01f3d" d="M0 6h2v1H0zM1 5h2v1H1zM3 4h2v1H3zM5 3h2v1H5zM7 2h2v1H7zM9 1h2v1H9zM10 0h1v1h-1z"/></svg>',
		heart: '<svg class="is-on" viewBox="0 0 7 6" width="28" height="24" shape-rendering="crispEdges"><path fill="#ff4d5a" d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z"/></svg>',
		note: '<svg class="is-on" viewBox="0 0 11 7" width="44" height="28" shape-rendering="crispEdges"><path d="M2 0h3v2H3v4H2v1H0V5h2zM7 0h3v1h1v2h-1v1H9v1H8V3h1V2h1V1H8v1H7zM8 6h1v1H8z"/></svg>',
		z: '<svg class="is-on" viewBox="0 0 9 7" width="36" height="28" shape-rendering="crispEdges"><path d="M0 2h5v1H4v1H3v1H2v1h3v1H0V6h1V5h1V4h1V3H0zM6 0h3v1H8v1H7v1h2v1H6V3h1V2h1V1H6z"/></svg>', play: '<svg class="is-on" viewBox="0 0 7 7" width="28" height="28" shape-rendering="crispEdges"><path d="M1 0h2v1h1v1h1v1h1v1H5v1H4v1H3v1H1z"/></svg>' };
	const sign = (icon, ms) => { say.innerHTML = ICON[icon]; say.dataset.mood = 'sly'; say.hidden = false; hang(ms); };
	const talk = (k, loud) => { const ms = bubble(say, k, loud) + 1500; hang(ms); return ms; };
	/** The bubble hangs on him, so it goes where he goes. */
	const hang = (ms) => {
		clearTimeout(sayT);
		const w = say.offsetWidth;
		cancelAnimationFrame(sayF);
		// on his head all the time, but never past the edge of the screen; the tail keeps pointing at him
		const hold = () => {
			if (say.hidden) return;
			const mid = here() + SIZE / 2;
			say.style.visibility = mid < L || mid > R ? 'hidden' : '';
			const left = Math.max(L + 6, Math.min(R - w - 10, mid - w / 2));
			say.style.transform = `translateX(${left - mid + SIZE / 2}px)`;
			say.style.setProperty('--tail', `${Math.max(12, Math.min(w - 16, mid - left))}px`);
			sayF = requestAnimationFrame(hold);
		};
		hold();
		sayT = setTimeout(() => (say.hidden = true), ms);
	};
	const play = (el, frames, ms, easing = 'ease-out') => el.animate(frames, { duration: ms, easing }).finished.catch(() => {});
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	const inside = (v) => Math.max(low(), Math.min(high(), v));

	// what he does to somebody who touches him; most of it he also does in his own game
	const c = { btn, px, arm, tok, dance, face, look, put, play, wait, inside, sound, get x() { return x; }, set x(v) { x = v; }, get dir() { return dir; }, set dir(v) { dir = v; }, room: (d) => { if (x + dir * d < low() || x + dir * d > high()) dir = high() - x > x - low() ? 1 : -1; }, side: () => (x > root.clientWidth / 2 ? -1 : 1) };
	const { ACT: SHARED, draw, mime } = acts(c);
	const ACT = {
		...SHARED,
		/** Turns on the spot and runs. */
		async turn() { dir = -dir; look(); return 3.6; },
		/** Drops behind the board, peeps out, and comes up somewhere else. */
		async hide() {
			px.style.transform = 'none';
			face('angry');
			root.classList.add('is-low');
			const at = (y) => ({ transform: `translate(${x}px,${y}px)` });
			btn.style.transform = `translate(${x}px,46px)`;
			await play(btn, [at(0), at(46)], 200, 'ease-in');
			await wait(500);
			btn.style.transform = `translate(${x}px,24px)`;
			await play(btn, [at(46), at(24)], 260);
			await wait(800);
			btn.style.transform = `translate(${x}px,46px)`;
			await play(btn, [at(24), at(46)], 140);
			x = inside(Math.random() * root.clientWidth);
			put();
			await play(btn, [at(46), at(-16), at(0)], 340);
			root.classList.remove('is-low');
		},
		/** Five clicks in four seconds: he leaves, and comes back after a while. */
		async sulk() {
			px.style.transform = 'none';
			face('angry');
			await play(px, Array.from({ length: 11 }, (_, i) => ({ transform: `translateX(${i % 10 ? (i % 2 ? 3 : -3) : 0}px)` })), 520, 'linear');
			await wait(700);
			dir = x > root.clientWidth / 2 ? 1 : -1;
			look();
			face('walk');
			const to = dir > 0 ? root.clientWidth + SIZE : -SIZE * 2;
			out = true;
			btn.style.transform = `translateX(${to}px)`;
			await play(btn, [{ transform: `translateX(${x}px)` }, { transform: `translateX(${to}px)` }], (Math.abs(to - x) / (SPEED * 4)) * 1000, 'linear');
			// He sulks until you look away: once the board is out of sight he sneaks back in. If you stay, he peeps from the
			// edge now and then, and gives in after half a minute.
			const left = Date.now(), gone = () => !seen;
			let peep = 6000;
			while (!gone() && Date.now() - left < 30000) {
				await wait(250);
				if (gone() || Date.now() - left < peep) continue;
				peep += 9000;
				const a = dir > 0 ? R + 8 : L - SIZE - 8, b = dir > 0 ? R - 17 : L + 17 - SIZE;
				px.style.transform = 'none';
				face('angry');
				await play(btn, [{ transform: `translateX(${a}px)` }, { transform: `translateX(${b}px)`, offset: 0.25 }, { transform: `translateX(${b}px)`, offset: 0.75 }, { transform: `translateX(${a}px)` }], 1700);
			}
			const sly = gone();
			dir = -dir;
			measure();
			x = dir > 0 ? L + 24 : R - SIZE - 24;
			out = false;
			look();
			if (sly) {
				put();
				face('front');
				while (!seen) await wait(200); // caught when you come back up
				px.style.transform = 'none';
				await wait(500);
			} else {
				face('walk');
				put();
				await play(btn, [{ transform: `translateX(${to}px)` }, { transform: `translateX(${x}px)` }], 2600, 'linear');
				px.style.transform = 'none';
				face('front');
			}
			talk('back');
			await wait(1500);
		},
	};
	/* ---------- the secret door: whoever keeps poking him falls into his own game ---------- */
	const secret = async () => {
		px.style.transform = 'none';
		face('angry');
		talk('sulk');
		root.classList.add('is-low');
		btn.style.transform = `translate(${x}px,60px)`;
		await play(btn, [{ transform: `translate(${x}px,0)` }, { transform: `translate(${x}px,-26px)`, offset: 0.55 }, { transform: `translate(${x}px,60px)` }], 900, 'ease-in');
		say.hidden = true;
		root.classList.remove('is-low');
		await unlock('guard');
		put();
	};
	btn.addEventListener('click', async () => {
		taps++;
		if (busy) return;
		if (Date.now() - slept < 700) return; // the end of the long press that led into his dream
		const woke = napping, hurt = px.hasAttribute('data-blue');
		if (woke && woken++) return dive(); // woken once already: the second time any touch leads into his dream
		busy = true;
		halt();
		await enter();
		if (hurt) { // somebody stays with him while his heart is broken: no fight now, and one day he shows his piano
			taps = 0;
			root.dataset.act = 'comfort';
			px.style.transform = 'none';
			face('front', true);
			sign('heart', 1700);
			if (!calm) await play(px, [{ transform: 'none' }, { transform: 'rotate(-7deg)' }, { transform: 'rotate(5deg)' }, { transform: 'none' }], 1100, 'ease-in-out');
			await wait(500);
			if (has('versus') && LIST.some((g) => g.id === 'maestro')) await unlock('maestro');
			busy = false;
			return go();
		}
		if (woke) { // a quick tap: he starts up and grumbles; only a soft, long touch leaves him asleep
			taps = 0;
			root.dataset.act = 'woke';
			px.style.transform = 'none';
			face('angry');
			talk('mute');
			if (!calm) await play(px, [{ transform: 'none' }, { transform: 'translateY(-20px)' }, { transform: 'scale(1.12,.84)' }, { transform: 'none' }], 360);
			await wait(1300);
			napAt = Date.now() - lasts('napAgain') + lasts('napWoken'); // tired: he drops off again soon
			busy = false;
			return go();
		}
		if (music.on && has('maestro') && !has('dance') && LIST.some((g) => g.id === 'dance')) { // with him, on the beat, four times: he takes your hand
			const off = (((performance.now() - music.at) % BEAT) + BEAT) % BEAT, now = Date.now();
			beats = Math.min(off, BEAT - off) < 140 && now - tapped < 4500 ? beats + 1 : 1;
			tapped = now;
			face('front', true);
			await play(px, [{ transform: 'none' }, { transform: 'translateY(-14px)' }, { transform: 'none' }], 220);
			if (beats >= 4) { beats = 0; taps = 0; await unlock('dance'); }
			busy = false;
			return go();
		}
		if (taps >= 12) { taps = 0; await (calm ? unlock('guard') : secret()); busy = false; return go(); }
		const now = Date.now();
		hits = [...hits.filter((t) => now - t < 9000), now];
		const kind = hits.length >= 5 ? 'sulk' : touches++ % 2 ? fights.next(FIGHTS) : bag.next(Object.keys(ACT).filter((k) => k !== 'sulk' && !FIGHTS.includes(k)));
		if (kind === 'sulk') hits = [];
		root.dataset.act = kind; // for tests
		learn(kind);
		talk(kind);
		let speed = 1;
		if (!calm) { await enter(kind); speed = (await ACT[kind]()) || 1; }
		busy = false;
		go(speed);
	});
	/** The museum of faces on his own page asks him to do one of them. */
	root.addEventListener('kmpr:gapo-do', async ({ detail: kind }) => {
		if (busy || calm || !ACT[kind]) return;
		busy = true;
		halt();
		await enter(kind);
		talk(kind);
		const speed = (await ACT[kind]()) || 1;
		busy = false;
		go(speed);
	});
	/* ---------- his second game: he has been guarded for five levels, now he is tired. While he naps, a soft long touch
	   leads into his dream; the first tap wakes him, a second one on his next nap leads in as well. Holding Enter or Space does the same. ---------- */
	const HOLD = 650;
	let napping = false, napAt = Date.now() - lasts('napAgain') + lasts('napFirst'), held = 0, slept = 0, woken = 0;
	const due = () => tired() && Date.now() - napAt > lasts('napAgain');
	const doze = async () => {
		if (calm && !tired()) return;
		halt();
		const me = turn;
		await enter('nap');
		if (me !== turn) return;
		px.style.transform = 'none';
		draw('lids', 'front');
		napping = true;
		root.classList.add('is-doze');
		root.dataset.quirk = 'doze'; // for tests
		sign('z', calm ? 864e5 : 13500);
		if (calm) return;
		for (let i = 0; me === turn && (i < 10 || held); i++) await play(px, [{ transform: 'none' }, { transform: 'scale(1.03,.97)' }, { transform: 'none' }], 1300, 'ease-in-out');
		if (me !== turn) return;
		napAt = Date.now();
		say.hidden = true;
		halt(); // lids off: he walks on awake
		face('front');
		await play(px, [{ transform: 'none' }, { transform: 'translateY(-16px)' }, { transform: 'none' }], 260);
		if (turn === me + 1) go();
	};
	const letGo = () => { clearTimeout(held); held = 0; root.classList.remove('is-held'); };
	const press = () => {
		if (!napping || busy || held) return;
		root.classList.add('is-held');
		held = setTimeout(dive, HOLD);
	};
	const dive = async () => {
		busy = true;
		slept = Infinity; // the click that ends this press is not a tap
		say.hidden = true;
		voice((f) => f.say(['mu', 'mu'], { mood: 'calm', vol: 0.2 }));
		if (!calm) await play(px, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-10px)', opacity: 1, offset: 0.4 }, { transform: 'translateY(-34px)', opacity: 0 }], 700, 'ease-in');
		letGo();
		halt();
		await unlock('dream');
		slept = Date.now();
		napAt = Date.now();
		busy = false;
		go();
	};
	btn.addEventListener('pointerdown', (e) => { if (e.button === 0) press(); });
	for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) btn.addEventListener(t, () => busy || letGo());
	btn.addEventListener('contextmenu', (e) => { if (napping || held || busy) e.preventDefault(); });
	btn.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && napping) { e.preventDefault(); if (!e.repeat) press(); } });
	btn.addEventListener('keyup', (e) => { if ((e.key === 'Enter' || e.key === ' ') && held && !busy) { e.preventDefault(); letGo(); btn.click(); } });
	/* ---------- on his own: small things between two walks; a click cuts any of them short ---------- */
	const to = (frames, ms, e) => () => play(px, frames.map((t) => ({ transform: t })), ms, e), hold = (ms) => () => wait(ms), as = (f) => () => { px.style.transform = 'none'; face(f); };
	const shift = (d, ms, e) => () => { c.room(d); look(); const a = x; x = inside(x + dir * d); put(); return play(btn, [{ transform: `translateX(${a}px)` }, { transform: `translateX(${x}px)` }], ms, e || 'linear'); };
	const QUIRK = {
		mime,
		nap: () => [as('front'), hold(500), () => draw('lids', 'front'), () => sign('z', 3600), ...[1, 2, 3].map(() => to(['none', 'scale(1.03,.97)', 'none'], 1200, 'ease-in-out')), () => { arm.hidden = true; }, as('front'), to(['none', 'translateY(-16px)', 'none'], 260), hold(500)],
		stare: () => [as('front'), hold(700), () => talk('huh', false), hold(900), to(['none', 'rotate(-10deg)', 'rotate(-10deg)', 'none', 'rotate(10deg)', 'rotate(10deg)', 'none'], 2000), hold(200)],
		tiptoe: () => [() => { px.setAttribute('data-lips', ''); face('walk'); }, ...[1, 2, 3].flatMap(() => [shift(24, 420), hold(260)]), as('front'), hold(900)],
		trip: () => [() => { px.removeAttribute('data-lips'); look(); face('open'); play(px, [{ transform: `translateY(0) scaleX(${dir}) rotate(0)` }, { transform: `translateY(-20px) scaleX(${dir}) rotate(88deg)` }], 320); }, shift(34, 320, 'ease-out'), as('dizzy'), hold(800), as('angry'), () => talk('oops', false), hold(1500)],
		snack: () => [() => draw('snack', 'front'), hold(500), () => { face('bop'); return play(arm.firstChild, [{ transform: 'none' }, { transform: 'translate(-26px,2px) scale(.4)' }], 300); }, () => { arm.hidden = true; }, ...[1, 2, 3].map(() => to(['none', 'scale(1.1,.86)', 'none'], 260)), () => { face('front', true); talk('yum', false); }, hold(1200)],
		balloon: () => [() => draw('ball', 'front'), hold(400), () => play(btn, [0, -14, -26, -22, -28, -28].map((y) => ({ transform: `translate(${x}px,${y}px)` })), 2600, 'ease-in-out'), () => { arm.hidden = true; face('dizzy'); return play(btn, [{ transform: `translate(${x}px,-28px)` }, { transform: `translate(${x}px,0)` }], 220, 'ease-in'); }, to(['scale(1.15,.7)', 'scale(.95,1.06)', 'none'], 360), as('angry'), hold(1000)],
		jog: () => [() => { px.setAttribute('data-lips', ''); face('walk'); }, shift(150, 900), shift(150, 900), as('open'), ...[1, 2, 3, 4].map(() => to(['none', 'scale(1.08,.9)', 'none'], 330))],
		hum: () => [() => face('front', true), ...[1, 2, 3, 4].map((i) => to(['none', `rotate(${i % 2 ? 9 : -9}deg)`, 'none'], 620, 'ease-in-out')), hold(300)],
		stretch: () => [as('bop'), () => { const { armL, armR } = dance.parts; play(armL, [{ transform: 'none' }, { transform: 'translateY(-4px)' }, { transform: 'translateY(-4px)' }, { transform: 'none' }], 1500); play(armR, [{ transform: 'none' }, { transform: 'translateY(-4px)' }, { transform: 'translateY(-4px)' }, { transform: 'none' }], 1500); return to(['none', 'scale(.9,1.2)', 'scale(.9,1.2)', 'none'], 1500)(); }, hold(200)],
		back: () => [as('front'), hold(300), () => { dir = -dir; look(); px.setAttribute('data-lips', ''); face(''); }, hold(900), () => { dir = -dir; look(); }, hold(700)],
	};
	// his story: what the stage this player is in feels like (every third mood), and once in a long while «نینو»
	const tale = story({ root, btn, px, arm, face, look, put, play, wait, inside, sign, talk, sound, size: SIZE, seen: () => seen, get x() { return x; }, set x(v) { x = v; }, get dir() { return dir; }, set dir(v) { dir = v; } });
	const wink = nudge({ root, px, arm, face, look, play, wait, sign, talk, sound, dance, leak, away: () => (x > root.clientWidth / 2 ? 1 : -1), get dir() { return dir; }, set dir(v) { dir = v; } });
	if (!calm) root.addEventListener('kmpr:gapo-nudge', (e) => hint(e.detail)); // for tests
	let moods = 1;
	const came = Date.now();
	const day = hours({ root, px, arm, face, play, wait, sign, talk, sound, dance });
	const friend = root.parentElement.querySelector('.kc-board') && gobi({ root, btn, px, arm, face, look, put, sign, talk, sound, size: SIZE, edges: () => [L, R], fit: inside, get x() { return x; }, set x(v) { x = v; }, get dir() { return dir; }, set dir(v) { dir = v; },
		/** Shows his finger towards the music button, whichever way that is. */
		point() { const s = button(); if (s) wink.finger(towards(s), handSide(s)); },
		/** Where he stops on his way out (d): half-way, but not so near the button that he could not point at it. */
		half(d) { const s = button(), a = x + (d > 0 ? R - SIZE - x : L - x) / 2; if (!s) return inside(a); const m = s.h + 84 + SIZE / 2; return inside(s.c < (L + R) / 2 ? Math.max(a, s.c + m - SIZE) : Math.min(a, s.c - m)); } });
	/** Is the board really before the eyes of the visitor: on the screen as a whole, with nothing lying over it (header, dock, dialog)? */
	const clear = () => {
		if (!seen || document.hidden || document.querySelector('dialog[open]')) return false;
		const z = root.getBoundingClientRect(), b = root.parentElement.querySelector('.kc-board'), at = (v, y) => document.elementFromPoint(z.left + v, y);
		if (z.top < 0 || z.bottom > innerHeight - 24) return false;
		if (!b) return true;
		const top = at((L + R) / 2, z.top + 2);
		return !!top && (root.parentElement.contains(top) || top.contains(root)) && [L + 24, (L + R) / 2, R - 24].every((v) => b.contains(at(v, z.bottom + 14)));
	};
	/**
	 * A scene with somebody else on the board. run(g) plays with g.play / g.wait / g.live(): when the board leaves the screen, the tab
	 * goes to the back, a game or a dialog opens or the page gets another width, everything stops at once, the guest is
	 * gone and he walks on. Touches wait meanwhile (busy). Resolves with what run() says, false = broken off.
	 */
	let cut = null;
	const guest = async (run) => {
		busy = true;
		halt();
		let on = true, end;
		const over = new Promise((ok) => { end = ok; }), stop = () => { if (on) { on = false; end(); } };
		const eye = setInterval(() => clear() || stop(), 200), back = () => document.hidden && stop();
		document.addEventListener('visibilitychange', back);
		cut = stop;
		const r = await run({ live: () => on, play: (...a) => (on ? Promise.race([play(...a), over]) : over), wait: (ms) => Promise.race([wait(ms), over]) });
		clearInterval(eye);
		document.removeEventListener('visibilitychange', back);
		cut = null;
		root.querySelectorAll('.kc-nino, .kc-gobi, .kc-drop').forEach((e) => e.remove());
		root.classList.remove('is-chase', 'is-low');
		if (!on) { say.hidden = true; halt(); }
		busy = false;
		return on && r;
	};
	const meet = async () => {
		if (busy || calm) return;
		if (!clear()) return go();
		if (await guest(async (g) => { await enter(); return tale.nino(g); })) return blue();
		go();
	};
	/** His friend is due: not in the first half minute of a visit, and not while «نینو» is still on his mind. */
	const friendly = () => { const [t, here] = tale.time(); return !!friend && here >= 25 && friend.due(t) && !tale.fresh() && clear(); };
	const outing = async () => {
		if (busy || calm || !friend) return;
		if (!clear()) return go();
		root.dataset.quirk = 'gobi'; // for tests
		quiet = false;
		const r = await guest(async (g) => { await enter('held'); return friend.visit(g, tale.time()[0]); });
		root.dataset.gobi = ''; // for tests
		if (r === 'off' && !music.on && quiet) return miss();
		go();
	};
	/** He said the music was yours, and has forgotten it: why is it off? */
	const miss = async () => {
		halt();
		const me = turn;
		acting = true;
		root.dataset.quirk = 'miss'; // for tests
		px.style.transform = 'none';
		face('front');
		px.setAttribute('data-wow', '');
		await play(px, [{ transform: 'none' }, { transform: 'translateY(-14px)' }, { transform: 'none' }], 280);
		for (const d of [1, -1]) { if (me !== turn) return; px.style.transform = `translateX(${d * 3}px) rotate(${d * 7}deg)`; await wait(360); }
		if (me !== turn) return;
		px.style.transform = 'none';
		px.removeAttribute('data-wow');
		await wait(talk('whyoff'));
		if (me === turn) (seen && button() ? invite(false) : go());
	};
	/** A small scene of this hour of the day. */
	const daytime = async () => {
		if (busy || calm || !seen) return;
		halt();
		const me = turn;
		acting = true;
		root.dataset.quirk = 'hour'; // for tests
		await enter('hour');
		for (const step of day.scene()) { if (me !== turn) return; await step(); }
		if (me === turn) go();
	};
	/** Head down, and over him a heart that breaks. */
	const ache = async (ms) => {
		const me = turn;
		px.style.transform = 'none';
		face('front');
		px.setAttribute('data-blue', '');
		sign('broken', ms);
		play(px, [{ transform: 'translateY(-4px)' }, { transform: 'none' }], 420, 'steps(3)');
		await wait(ms);
		return me === turn;
	};
	/** After she is gone he cannot bear the music and asks for silence. But he forgets quickly: seconds later he wants it back. */
	const blue = async () => {
		const b = button();
		halt();
		const me = turn, off = () => me !== turn;
		acting = true;
		root.dataset.quirk = 'blue'; // for tests
		if (b) {
			const hand = await over(b, 0.8, () => { px.setAttribute('data-lips', ''); tale.sad(); });
			if (off()) return;
			if (music.on) {
				plea = true;
				px.style.transform = 'none';
				face('front');
				px.setAttribute('data-blue', '');
				sign('hush', 6200);
				wink.finger(0, hand);
				for (let j = 0; j < 7 && !off() && music.on; j++) await play(arm.firstChild, [{ transform: 'translateY(-5px)' }, { transform: 'translateY(2px)' }, { transform: 'translateY(-5px)' }], 860, 'ease-in-out');
				if (off()) return;
				arm.hidden = true;
			}
		}
		arm.hidden = true;
		if (!(await ache(music.on ? 2600 : 5200))) return;
		// …what was he sad about?
		plea = false;
		face('front');
		say.hidden = true;
		await play(px, [{ transform: 'none' }, { transform: 'translateY(-10px)' }, { transform: 'none' }], 260);
		for (const d of [1, -1]) { if (off()) return; px.style.transform = `rotate(${d * 7}deg)`; await wait(340); }
		if (off()) return;
		px.style.transform = 'none';
		if (!music.on && b && seen) return invite(false);
		go();
	};
	/** Now and then, in the middle of a walk or a dance, it comes back to him; then it is gone again. */
	const remember = async () => {
		if (busy || calm || !seen) return;
		halt();
		tale.hurt();
		root.dataset.quirk = 'pang'; // for tests
		acting = true;
		const me = turn;
		await enter();
		if (me !== turn || !(await ache(3000))) return;
		face('front');
		await play(px, [-6, 6, -4, 4, 0].map((d) => ({ transform: d ? `translateX(${d}px)` : 'none' })), 380); // shakes it off
		if (me === turn) go();
	};
	if (!calm) root.addEventListener('kmpr:gapo-pang', remember); // for tests
	if (!calm) root.addEventListener('kmpr:gapo-nino', meet); // for tests
	if (!calm) root.addEventListener('kmpr:gapo-gobi', outing); // for tests
	if (!calm) root.addEventListener('kmpr:gapo-hour', (e) => { clock.fake = e.detail ?? null; if (e.detail != null) daytime(); }); // for tests: it is so many o'clock (0 to 23); nothing = the real hour again
	if (!calm) root.addEventListener('kmpr:gapo-at', (e) => { if (busy) return; halt(); x = inside(e.detail); go(); }); // for tests: stands there
	if (!calm) root.addEventListener('kmpr:gapo-stage', () => { moods = 2; clearTimeout(qT); quirk('stage'); }); // for tests
	if (!calm) root.addEventListener('kmpr:gapo-quirk', (e) => { moods = 0; clearTimeout(qT); quirk(e.detail); }); // for tests: one mood by name
	if (!calm) root.addEventListener('kmpr:gapo-move', async (e) => { if (busy) return; halt(); const me = turn; acting = true; await enter('dance'); await dance.move(e.detail); if (me === turn) go(); }); // for tests: one dance by name
	const quirk = async (want) => {
		qT = 0;
		if (busy || music.on || calm || !seen || document.hidden) { if (!music.on && !busy) qT = setTimeout(() => quirk(), 3000); return; }
		if (!want) {
			if (tale.due() && clear()) return meet();
			if (friendly()) return outing();
			if (tale.pang()) return remember();
			if (due()) return doze();
			if (day.due() && moods % 3 !== 2) return daytime();
		}
		halt();
		const own = ++moods % 3 === 0 && tale.quirk(), me = turn, name = own ? 'stage' : (want in QUIRK && want) || quirks.next(Object.keys(QUIRK).filter((k) => k !== 'nap' || Date.now() - came > lasts('napMood')));
		root.dataset.quirk = name; // for tests
		acting = true;
		await enter(own ? own.reach : name);
		for (const step of own ? own() : QUIRK[name]()) { if (me !== turn) return; await step(); }
		if (me === turn) go();
	};
	measure();
	put();
	go();
	// No music: he asks for it, soon after you arrive and half a minute after you switched it off, then more and more seldom,
	// but as long as it is quiet he never quite gives up.
	const GAPS = [30, 60, 120, 180];
	let askT = 0, nth = 0, first = true;
	const later = (from = nth, ms = GAPS[Math.min(from, GAPS.length - 1)] * 1000) => { nth = from; clearTimeout(askT); askT = setTimeout(ask, ms); };
	const ask = () => {
		if (music.on) return; // switched off again: the event above starts it anew
		if (busy || acting || napping || tired() || !seen || document.hidden) return later(nth, 4000);
		later(nth + 1);
		if (known()) return hint();
		showed();
		invite(first);
		first = false;
	};
	later(0, known() ? 9000 : 3400);
	document.addEventListener('visibilitychange', () => document.hidden && leak(false));
	// a secret game is open: he waits, like the rest of the page
	let shown = true, hushed = false;
	const rest = () => { seen = shown && !hushed; if (walk) seen ? walk.play() : walk.pause(); root.classList.toggle('is-still', !seen); };
	addEventListener('kmpr:hub-hush', (e) => { hushed = e.detail; if (hushed) { say.hidden = true; leak(false); } rest(); });
	// the last entry: when the phone is turned, «gone» and «back» arrive together
	new IntersectionObserver((e) => { shown = e[e.length - 1].isIntersecting; rest(); }, { rootMargin: '60px' }).observe(btn.closest('[data-parade]'));
	// a new width (the phone is turned): carry on from where he is, or from the nearest place that is still on the page; a finger that pointed at the button points anew from there
	let W = root.clientWidth;
	addEventListener('resize', () => {
		if (root.clientWidth === W) return;
		W = root.clientWidth;
		measure();
		if (cut) return cut();
		if (busy) { if (!out) { x = inside(x); put(); } return; }
		const again = asking;
		halt();
		x = inside(x);
		go();
		if (again) later(nth, 1200);
	}, { passive: true });
}
