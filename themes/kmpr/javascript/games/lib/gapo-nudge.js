/**
 * «بیبو» asks for the music, for somebody who already knows where it is: he does not run to the button any more. He turns to
 * the player and points at it from where he stands: you know what I mean. Nothing happens? Then one of MOOD, never the same twice in a row.
 * h = the hands of gapo.js (see lib/gapo-story.js) + dance, leak(on): the hub's song as it comes out of somebody else's headphones.
 */
import { ARMS, worn } from './gapo-acts.js';
import { BEAT, deck } from './gapo-dance.js';

const HEADSET = ['..oooooooo..', '.oo......oo.', 'oo........oo', 'kk........kk', 'kk........kk'];
const FINGER = ['...kkkkk', 'kkkttttk', 'kttttttk', 'kkkttttk', '...kkkkk'];
const PLEAD = `<svg class="is-plead" style="position:absolute;left:-20px;top:-20px;overflow:visible" width="40" height="40" viewBox="0 0 10 10" shape-rendering="crispEdges"><path fill="#ff4d5a" d="M0.4 2.4h9.2v0.7h-9.2zM4 6.6h2v1.9h-2z"/><path fill="#05070f" d="M2 3.6h2v2h-2zM6 3.6h2v2h-2zM0.6 2.7h1.3v0.4h-1.3zM1.9 2.3h1.3v0.4h-1.3zM3.2 1.9h1v0.4h-1zM8.1 2.7h1.3v0.4h-1.3zM6.8 2.3h1.3v0.4h-1.3zM5.8 1.9h1v0.4h-1z"/><path fill="#fff" d="M2.2 3.8h0.8v0.8h-0.8zM6.2 3.8h0.8v0.8h-0.8z"/><path class="is-water" fill="#8fd3ff" d="M1 5.7h3v0.8h-3zM6 5.7h3v0.8h-3z"/><path class="is-lip" fill="#7c1220" d="M3.9 7.5h0.5v0.5h-0.5zM4.4 7.1h1.2v0.5h-1.2zM5.6 7.5h0.5v0.5h-0.5z"/><path class="is-drop" fill="#8fd3ff" d="M8 6.6h0.7v1.1h-0.7zM7.8 7h1.1v0.6h-1.1z" opacity="0"/><g class="is-hands"><path fill="#05070f" d="M3.3 8.1h3.4v2.1h-3.4z"/><path fill="#38e0c8" d="M3.6 8.4h1.3v1.5h-1.3zM5.1 8.4h1.3v1.5h-1.3z"/></g></svg>`;
const ASKED = 'kmpr_gapo_asked', get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };

/** He has shown the button twice, or this visitor has pressed it before. */
export const known = () => get('kmpr_hub_music') !== null || Number(get(ASKED)) >= 2;
export const showed = () => { try { localStorage.setItem(ASKED, String((Number(get(ASKED)) || 0) + 1)); } catch (e) { /* private mode */ } };

export function nudge(h) {
	const { px, arm, face, look, play, wait, sign, talk, sound, dance, leak } = h, bag = deck('kmpr_gapo_nudge');
	const at = (t) => ({ transform: t });
	const front = (joy) => { px.style.transform = 'none'; face('front', joy); };
	const hold = (html) => { arm.innerHTML = html; arm.dataset.kind = 'nudge'; arm.style.transform = 'none'; arm.hidden = false; };
	const huff = () => { look(); face(''); px.setAttribute('data-lips', ''); px.setAttribute('data-huff', ''); };
	const nod = (ms = BEAT, d = 5) => play(px, [at('none'), at(`translateY(3px) rotate(${d}deg) scaleY(.95)`), at('none')], ms, 'ease-in-out');

	const MOOD = {
		/** Fine, then not: turns away, puts his own headphones on. If you listen, you hear them. */
		*headset() {
			yield () => { h.dir = h.away(); huff(); return wait(1100); };
			yield () => { front(true); hold(worn(HEADSET, 'is-set', -24, -18)); return play(arm, [{ ...at('translateY(-14px)'), opacity: 0 }, { ...at('none'), opacity: 1 }], 200); };
			yield () => leak(true);
			for (let i = 0; i < 10; i++) yield () => nod(BEAT, i % 2 ? 6 : -6);
			yield () => { front(); return wait(900); }; // are you still looking? he is not enjoying this at all
			yield () => { h.dir = h.away(); huff(); return wait(700); };
			yield () => front(true);
			for (let i = 0; i < 8; i++) yield () => nod(BEAT, i % 2 ? 6 : -6);
			yield () => { leak(false); return wait(200); };
		},
		/** Then he sings it himself, and looks how you like it. */
		*sing() {
			yield () => { front(true); talk('sing'); return nod(420, 6); };
			for (let i = 0; i < 4; i++) yield () => nod(420, i % 2 ? 6 : -6);
			yield () => { front(); return wait(900); };
			yield () => { face('front', true); talk('sing'); return nod(420, -6); };
			for (let i = 0; i < 4; i++) yield () => nod(420, i % 2 ? 6 : -6);
			yield () => { front(); return wait(500); };
		},
		/** Big eyes, closer and closer. */
		*beg() {
			yield () => { front(); px.setAttribute('data-wow', ''); sign('note', 5200); return wait(700); };
			for (const s of [1.08, 1.16, 1.24]) yield async () => { await play(px, [{}, at(`scale(${s})`)], 260); px.style.transform = `scale(${s})`; await wait(760); };
			yield () => play(px, Array.from({ length: 9 }, (_, i) => at(`scale(1.24) translateX(${i % 2 ? 1.5 : -1.5}px)`)), 700, 'linear');
			yield () => { px.style.transform = 'none'; return play(px, [at('scale(1.24)'), at('none')], 200); };
			yield () => { px.removeAttribute('data-wow'); return wait(500); };
		},
		/** Close to tears: please. */
		*plead() {
			let s;
			const both = (frames, ms, e) => { play(arm, frames, ms, e); return play(px, frames, ms, e); };
			yield () => { front(); px.setAttribute('data-wow', ''); hold(PLEAD); arm.style.transformOrigin = '0 20px'; s = (q) => arm.querySelector(q); return wait(500); };
			yield () => { talk('please'); play(s('.is-hands'), Array.from({ length: 9 }, (_, i) => at(`translateY(${i % 2 ? -0.5 : 0}px)`)), 1900, 'linear'); return both([at('none'), at('rotate(-6deg)'), at('rotate(-6deg)'), at('none')], 1900, 'ease-in-out'); };
			yield () => { play(s('.is-water'), [at('none'), at('translateY(-.5px)'), at('none')], 1500, 'steps(3)'); return play(s('.is-lip'), Array.from({ length: 13 }, (_, i) => at(`translateX(${i % 2 ? 0.25 : -0.25}px)`)), 1500, 'linear'); };
			yield () => play(s('.is-drop'), [{ ...at('scaleY(.2)'), opacity: 1 }, { ...at('none'), opacity: 1, offset: 0.35 }, { ...at('none'), opacity: 1, offset: 0.55 }, { ...at('translateY(3px)'), opacity: 0 }], 1500, 'ease-in');
			yield () => { play(s('.is-hands'), Array.from({ length: 7 }, (_, i) => at(`translateY(${i % 2 ? -0.5 : 0}px)`)), 1300, 'linear'); return both([at('none'), at('rotate(6deg) scaleY(1.05)'), at('rotate(6deg) scaleY(1.05)'), at('none')], 1700, 'ease-in-out'); };
			yield () => wait(1100);
			yield () => { arm.hidden = true; px.removeAttribute('data-wow'); return play(px, [at('none'), at('translateY(-3px) scaleY(1.05)'), at('translateY(2px) scale(1.04,.88)'), at('translateY(2px) scale(1.04,.88)'), at('none')], 1700, 'ease-in-out'); }; // no… a sigh. The hanging head and data-blue belong to «نینو» alone
		},
		/** Waits, foot tapping. */
		*tap() {
			yield () => { front(); return wait(300); };
			yield () => { face('bop'); return wait(100); };
			for (let i = 0; i < 9; i++) yield () => { sound('n_wood', { vol: 0.03, rate: 1.3 }); return dance.parts.footR.animate([{ transform: 'none' }, { transform: 'translate(.4px,-1.2px)' }, { transform: 'none' }], { duration: 330 }).finished.catch(() => {}); };
			yield () => { front(); return play(px, [at('none'), at('translateY(-3px) scaleY(1.06)'), at('translateY(2px) scaleY(.9)'), at('none')], 1300, 'ease-in-out'); }; // a deep sigh
			yield () => { h.dir = h.away(); huff(); return wait(900); };
		},
		/** Dances without music, until he hears how quiet it is. */
		*alone() {
			yield () => dance.move('step');
			yield () => dance.move('wave');
			yield () => { front(); px.setAttribute('data-wow', ''); return wait(800); };
			yield () => play(px, [at('none'), at('rotate(-8deg)'), at('rotate(-8deg)'), at('rotate(8deg)'), at('rotate(8deg)'), at('none')], 1300);
			yield () => { px.removeAttribute('data-wow'); talk('huh', false); return wait(1500); };
		},
	};

	return {
		names: Object.keys(MOOD),
		/** The finger towards the button. side: -1 = it is on his left, 1 = on his right, 0 = under him; hand = the side of his body a finger pointing down is on. */
		finger(side, hand = 1) {
			if (side) hold(worn(FINGER, 'is-1', -56, -8));
			else { hold(ARMS.point()); arm.dataset.kind = 'point'; }
			arm.dataset.way = side; // for tests
			arm.style.transform = `scaleX(${side ? -side : hand})`;
		},
		/** The whole scene, as steps; side and hand: see finger(). */
		*scene(side, name, hand) {
			const in0 = side ? 'translateX(16px)' : 'translateY(-14px)', jab = side ? 'translateX(-9px)' : 'translateY(5px)', back = side ? 'none' : 'translateY(-6px)';
			yield () => { h.dir = side || hand; look(); face(''); return wait(650); }; // no music. He looks over there…
			yield () => { front(); return wait(750); }; // …and at you
			yield () => { this.finger(side, hand); sign('note', 4600); return play(arm.firstChild, [{ ...at(in0), opacity: 0 }, { ...at('none'), opacity: 1 }], 200); };
			for (let i = 0; i < 3; i++) {
				yield () => { play(arm.firstChild, [at(back), at(jab), at(back)], 380); return play(px, [at('none'), at(`translateX(${side * 4}px) rotate(${side * 7}deg)`), at('none')], 380); };
				yield () => wait(i ? 300 : 700);
			}
			yield () => play(px, [at('none'), at('translateY(-5px)'), at('none'), at('translateY(-5px)'), at('none')], 520); // come on
			yield () => wait(1300);
			yield () => { arm.hidden = true; return wait(2200); };
			yield () => { h.root.dataset.nudge = name || bag.next(Object.keys(MOOD)); };
			yield* { [Symbol.iterator]: () => MOOD[h.root.dataset.nudge]() };
		},
	};
}
