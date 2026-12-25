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
		if (ac.state === 'suspended') ac.resume();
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
	return at[at.length - 1] * 1000 + (line ? 900 : 0);
}

/** Which of his reactions this visitor has seen; the museum on his own page hangs only those. */
const SEEN = 'kmpr_gapo_seen';
export const seenActs = () => { try { return JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch (e) { return []; } };
const learn = (k) => { const a = seenActs(); if (a.includes(k)) return; try { localStorage.setItem(SEEN, JSON.stringify([...a, k])); } catch (e) { return; } dispatchEvent(new CustomEvent('kmpr:gapo-seen', { detail: k })); };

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

	const sound = (n, o) => voice((f) => f.play(n, o));
	const face = (f, joy = false) => { px.dataset.face = f || ''; px.toggleAttribute('data-joy', joy); px.removeAttribute('data-huff'); px.removeAttribute('data-wow'); px.removeAttribute('data-blue'); };
	const look = () => { px.style.transform = `scaleX(${dir})`; };
	const here = () => new DOMMatrixReadOnly(getComputedStyle(btn).transform).m41;
	const put = () => { btn.style.transform = `translateX(${x}px)`; };
	const arm = document.createElement('span'); // what he holds
	arm.className = 'kc-arm';
	arm.hidden = true;
	btn.append(arm);
	/** Walks on until the edge, turns there, and so on. speed: times the normal pace. */
	const go = (speed = 1, edge = 0) => {
		acting = false;
		if (calm) { put(); return doze(); }
		if (music.on && speed === 1) return groove();
		look();
		px.toggleAttribute('data-lips', Math.random() < 0.55);
		face('walk');
		if (!qT) qT = setTimeout(quirk, tired() ? 2500 : 5000 + Math.random() * 7000);
		const W = root.clientWidth, to = dir > 0 ? W + edge : -SIZE - edge;
		// no fill: a finished walk that still holds would throw him to that edge at the next click
		btn.style.transform = `translateX(${to}px)`;
		walk = btn.animate([{ transform: `translateX(${x}px)` }, { transform: `translateX(${to}px)` }], { duration: (Math.abs(to - x) / (SPEED * speed)) * 1000 });
		if (!seen) walk.pause();
		walk.onfinish = () => { x = to; dir = -dir; go(); };
	};
	let acting = false, plea = false; // in the middle of a mood of his own · he has just asked for silence
	const halt = () => { turn++; leak(false); napping = false; root.classList.remove('is-doze', 'is-held', 'is-low'); clearTimeout(qT); qT = 0; dance.stop(); x = calm ? x : here(); if (walk) { walk.onfinish = null; walk = null; } [...btn.getAnimations(), ...px.getAnimations({ subtree: true }), ...arm.getAnimations({ subtree: true })].forEach((a) => a.animationName || a.cancel()); px.style.opacity = px.style.transformOrigin = arm.style.transformOrigin = ''; arm.hidden = true; acting = plea = false; put(); };
	/** Half outside the edge: steps in first, so what he does and holds is always seen whole. */
	const enter = async () => { const from = x, to = inside(x); if (calm || Math.abs(to - from) < 1) return; x = to; put(); await play(btn, [{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], 60 + Math.abs(to - from) * 5); };
	/** The hub's music: he dances to it, asks for it, and minds when it is switched off. */
	let turn = 0;
	const dance = dancer({ el: btn, px, face, get: () => x, set: (v) => { x = v; put(); }, room: () => root.clientWidth - SIZE });
	const groove = async () => {
		const me = ++turn;
		x = Math.max(0, Math.min(root.clientWidth - SIZE, x));
		put();
		while (me === turn && music.on) {
			if (!seen) { await wait(300); continue; }
			if (tale.due()) return meet();
			if (tale.pang()) return remember();
			if (due()) return doze();
			await dance.move();
		}
		if (me === turn) go();
	};
	/** Somebody who knows the button: he only turns to the player and points, and has his ways when nothing happens. */
	const hint = async (name) => {
		const b = root.parentElement.querySelector('.kc-board [data-kc-music]');
		if (!b || b.hidden || busy || napping || music.on || calm || !seen) return;
		halt();
		const me = turn;
		acting = true;
		root.dataset.quirk = 'nudge'; // for tests
		await enter();
		const r = b.getBoundingClientRect(), side = r.left + r.width / 2 < root.getBoundingClientRect().left + x + SIZE / 2 ? -1 : 1;
		for (const step of wink.scene(side, name)) { if (me !== turn) return; await step(); }
		if (me !== turn) return;
		halt();
		face('front');
		go();
	};
	/** Goes and stands over the play button, and points at it. */
	const invite = async (notice) => {
		const b = root.parentElement.querySelector('.kc-board [data-kc-music]');
		if (!b || b.hidden || busy || napping || music.on || calm || !seen) return;
		halt();
		const me = turn;
		if (notice) {
			// strolling along, and then it strikes him: no music?!
			await enter();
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
		const r = b.getBoundingClientRect(), to = inside(r.left + r.width / 2 - root.getBoundingClientRect().left - SIZE / 2);
		dir = to > x ? 1 : -1;
		look();
		face('walk');
		const from = x;
		x = to;
		put();
		walk = btn.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration: (Math.abs(to - from) / (SPEED * 2.6)) * 1000 });
		await walk.finished.catch(() => {});
		for (let i = 0; i < 3 && me === turn; i++) {
			px.style.transform = 'none';
			face('front');
			sign('play', 2300);
			arm.innerHTML = ARMS.point();
			arm.dataset.kind = 'point';
			arm.style.transform = 'none';
			arm.hidden = false;
			// one hand points down at the button, jab by jab
			play(px, [{ transform: 'none' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'none' }], 2300);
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
	addEventListener('kmpr:hub-music', async ({ detail: d }) => {
		if (!d.on && d.user) later(0); // switched off by hand: he starts asking again
		if (busy || calm || (plea && d.user && !d.on)) return; // silence, as he asked: blue() goes on
		const phones = d.on && !arm.hidden && arm.querySelector('.is-set') && arm.innerHTML; // he was listening to it by himself
		halt();
		if (!d.on && !d.user) { say.hidden = true; return go(); }
		busy = true;
		await enter();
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
	const talk = (k, loud) => hang(bubble(say, k, loud) + 1500);
	/** The bubble hangs on him, so it goes where he goes. */
	const hang = (ms) => {
		clearTimeout(sayT);
		const w = say.offsetWidth;
		cancelAnimationFrame(sayF);
		// on his head all the time, but never past the edge of the screen; the tail keeps pointing at him
		const hold = () => {
			if (say.hidden) return;
			const mid = here() + SIZE / 2;
			say.style.visibility = mid < 0 || mid > root.clientWidth ? 'hidden' : '';
			const left = Math.max(6, Math.min(root.clientWidth - w - 10, mid - w / 2));
			say.style.transform = `translateX(${left - mid + SIZE / 2}px)`;
			say.style.setProperty('--tail', `${Math.max(12, Math.min(w - 16, mid - left))}px`);
			sayF = requestAnimationFrame(hold);
		};
		hold();
		sayT = setTimeout(() => (say.hidden = true), ms);
	};
	const play = (el, frames, ms, easing = 'ease-out') => el.animate(frames, { duration: ms, easing }).finished.catch(() => {});
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	const inside = (v) => Math.max(8, Math.min(root.clientWidth - SIZE - 8, v));

	// what he does to somebody who touches him; most of it he also does in his own game
	const c = { btn, px, arm, tok, dance, face, look, put, play, wait, inside, sound, get x() { return x; }, set x(v) { x = v; }, get dir() { return dir; }, set dir(v) { dir = v; }, room: (d) => { if (x + dir * d < 8 || x + dir * d > root.clientWidth - SIZE - 8) dir = -dir; }, side: () => (x > root.clientWidth / 2 ? -1 : 1) };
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
				const W = root.clientWidth, a = dir > 0 ? W + 8 : -SIZE - 8, b = dir > 0 ? W - 17 : 17 - SIZE;
				px.style.transform = 'none';
				face('angry');
				await play(btn, [{ transform: `translateX(${a}px)` }, { transform: `translateX(${b}px)`, offset: 0.25 }, { transform: `translateX(${b}px)`, offset: 0.75 }, { transform: `translateX(${a}px)` }], 1700);
			}
			const sly = gone();
			dir = -dir;
			x = dir > 0 ? 24 : root.clientWidth - SIZE - 24;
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
			napAt = Date.now() - 37000; // tired: he drops off again soon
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
		if (!calm) speed = (await ACT[kind]()) || 1;
		busy = false;
		go(speed);
	});
	/** The museum of faces on his own page asks him to do one of them. */
	root.addEventListener('kmpr:gapo-do', async ({ detail: kind }) => {
		if (busy || calm || !ACT[kind]) return;
		busy = true;
		halt();
		await enter();
		talk(kind);
		const speed = (await ACT[kind]()) || 1;
		busy = false;
		go(speed);
	});
	/* ---------- his second game: he has been guarded for five levels, now he is tired. While he naps, a soft long touch
	   leads into his dream; the first tap wakes him, a second one on his next nap leads in as well. Holding Enter or Space does the same. ---------- */
	const HOLD = 650;
	let napping = false, napAt = Date.now() - 41000, held = 0, slept = 0, woken = 0;
	const due = () => tired() && Date.now() - napAt > 45000;
	const doze = async () => {
		if (calm && !tired()) return;
		halt();
		const me = turn;
		await enter();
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
	const shift = (d, ms, e) => () => { if (x + dir * d < 8 || x + dir * d > root.clientWidth - SIZE - 8) dir = -dir; look(); const a = x; x = inside(x + dir * d); put(); return play(btn, [{ transform: `translateX(${a}px)` }, { transform: `translateX(${x}px)` }], ms, e || 'linear'); };
	const QUIRK = {
		mime,
		nap: () => [as('front'), hold(500), () => draw('lids', 'front'), () => sign('z', 3600), ...[1, 2, 3].map(() => to(['none', 'scale(1.03,.97)', 'none'], 1200, 'ease-in-out')), () => { arm.hidden = true; }, as('front'), to(['none', 'translateY(-16px)', 'none'], 260), hold(500)],
		stare: () => [as('front'), hold(700), () => talk('huh', false), hold(900), to(['none', 'rotate(-10deg)', 'rotate(-10deg)', 'none', 'rotate(10deg)', 'rotate(10deg)', 'none'], 2000), hold(200)],
		tiptoe: () => [() => { px.setAttribute('data-lips', ''); face('walk'); }, ...[1, 2, 3].flatMap(() => [shift(24, 420), hold(260)]), as('front'), hold(900)],
		trip: () => [() => { px.removeAttribute('data-lips'); look(); face('open'); play(px, [{ transform: `scaleX(${dir}) rotate(0)` }, { transform: `translateY(6px) scaleX(${dir}) rotate(88deg)` }], 320); }, shift(34, 320, 'ease-out'), as('dizzy'), hold(800), as('angry'), () => talk('oops', false), hold(1500)],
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
	const meet = async () => {
		if (busy || calm || !seen || x < 0) return;
		busy = true;
		halt();
		await enter();
		await tale.nino();
		busy = false;
		blue();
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
		const b = root.parentElement.querySelector('.kc-board [data-kc-music]');
		halt();
		const me = turn, off = () => me !== turn;
		acting = true;
		root.dataset.quirk = 'blue'; // for tests
		if (b && !b.hidden) {
			const r = b.getBoundingClientRect(), from = x, to = inside(r.left + r.width / 2 - root.getBoundingClientRect().left - SIZE / 2);
			dir = to > x ? 1 : -1;
			look();
			face('walk');
			px.setAttribute('data-lips', '');
			tale.sad();
			x = to;
			put();
			await play(btn, [{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], (Math.abs(to - from) / (SPEED * 0.8)) * 1000, 'linear');
			if (off()) return;
			if (music.on) {
				plea = true;
				px.style.transform = 'none';
				face('front');
				px.setAttribute('data-blue', '');
				sign('hush', 6200);
				arm.innerHTML = ARMS.point();
				arm.dataset.kind = 'point';
				arm.style.transform = 'none';
				arm.hidden = false;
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
		if (!music.on && b && !b.hidden && seen) return invite(false);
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
	if (!calm) root.addEventListener('kmpr:gapo-stage', () => { moods = 2; clearTimeout(qT); quirk(); }); // for tests
	const quirk = async () => {
		qT = 0;
		if (busy || music.on || calm || !seen || document.hidden || x < 0) { if (!music.on && !busy) qT = setTimeout(quirk, 3000); return; }
		if (tale.due()) return meet();
		if (tale.pang()) return remember();
		if (due()) return doze();
		halt();
		const own = ++moods % 3 === 0 && tale.quirk(), me = turn, name = own ? 'stage' : quirks.next(Object.keys(QUIRK));
		root.dataset.quirk = name; // for tests
		acting = true;
		await enter();
		for (const step of own ? own() : QUIRK[name]()) { if (me !== turn) return; await step(); }
		if (me === turn) go();
	};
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
	new IntersectionObserver((e) => { shown = e[0].isIntersecting; rest(); }, { rootMargin: '60px' }).observe(btn.closest('[data-parade]'));
	// a new width: carry on from where he is
	let W = root.clientWidth;
	addEventListener('resize', () => { if (root.clientWidth === W || busy) return; W = root.clientWidth; halt(); x = inside(x); go(); }, { passive: true });
}
