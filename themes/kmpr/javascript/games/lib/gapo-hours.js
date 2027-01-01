/**
 * «بیبو» and the hour of the day: a small scene for the morning, noon, the afternoon, the evening and late at night, with a line
 * that fits (the words: gapo-tongue.js, their meaning: gapo-words.js). Now and then between his moods or dances (gapo.js).
 * h = the hands of gapo.js (see lib/gapo-story.js) + dance.
 */
import { worn } from './gapo-acts.js';
import { part } from './gapo-clock.js';
import { deck } from './gapo-dance.js';

const STEAM = worn(['.w.', 'w..', '.w.', '..w'], 'is-steam', 26, -26);
const ART = {
	coffee: () => worn(['kkkkkk..', 'kddddkkk', 'kwwwwk.k', 'kwrrwkkk', 'kwwwwk..', '.kkkk...'], 'is-it', 18, -6) + STEAM,
	tea: () => worn(['w....w', 'wmmmmw', '.wmmw.', '.wmmw.', 'wmmmmw', '.wwww.', 'ssssss'], 'is-it', 20, -8) + STEAM,
	sun: () => worn(['o..o..o', '.ooooo.', '.oyyyo.', 'ooyyyoo', '.oyyyo.', '.ooooo.', 'o..o..o'], 'is-sun', -46, -58) + worn(['t.', 'tt', 'tt'], 'is-drop', -30, -14) + worn(['.wwwww.', 'wrwrwrw', 'wrwrwrw', '.wrwrw.', '...k...', '...k...'], 'is-it', 20, -8),
	pizza: () => worn(['ddddddddd', '.oyyyryo.', '.yryyyyy.', '..yyyry..', '..yryyy..', '...yyy...', '...yry...', '....y....'], 'is-it', 18, -16),
	stars: () => worn(['..k..', '.kyk.', 'kyyyk', '.kyk.', '..k..'], 'is-1st', -48, -40) + worn(['..k..', '.kyk.', 'kyyyk', '.kyk.', '..k..'], 'is-it', -10, -62) + worn(['..k..', '.kyk.', 'kyyyk', '.kyk.', '..k..'], 'is-3rd', 30, -44),
	yawn: () => worn(['..yy..', '.yy...', 'yyy...', 'yyy...', '.yyy.y', '..yyy.'], 'is-moon', 24, -46) + worn(['rrr..rrr', 'rrr..rrr', 'kkk..kkk'], 'is-lids', -16, -8) + worn(['.mm.', 'mmmm', 'mppm', '.mm.'], 'is-mouth', -8, 2),
	hush: () => worn(['..yy..', '.yy...', 'yyy...', 'yyy...', '.yyy.y', '..yyy.'], 'is-moon', 24, -46) + worn(['rrrr', 'rmmr'], 'is-lips', -8, 4) + worn(['w..w..w'], 'is-it', 24, 6),
};
/** scene → its lines */
const DAY = {
	morning: { coffee: ['am1', 'am2', 'am3', 'am4'] },
	noon: { sun: ['noon1', 'noon2'], pizza: ['noon3', 'noon4'] },
	afternoon: { tea: ['pm1', 'pm2', 'pm3', 'pm4'] },
	evening: { stars: ['eve1', 'eve2', 'eve3', 'eve4'] },
	night: { yawn: ['late1', 'late2'], hush: ['late3', 'late4'] },
};
const LAST = 'kmpr_gapo_hour_said';

export function hours(h) {
	const { root, px, arm, face, play, wait, sign, talk, sound, dance } = h;
	const at = (t) => ({ transform: t }), front = (joy) => { px.style.transform = 'none'; face('front', joy); };
	const show = (k) => { arm.innerHTML = ART[k](); arm.dataset.kind = 'hour'; arm.style.transform = 'none'; arm.hidden = false; return (q) => arm.querySelector(q); };
	const pop = (e, ms = 200) => play(e, [{ ...at('translateY(10px) scale(.2)'), opacity: 0 }, { ...at('none'), opacity: 1 }], ms, 'steps(4)');
	const away = async () => { await play(arm, [{ opacity: 1 }, { opacity: 0 }], 160); arm.hidden = true; };
	const steam = (e) => play(e, [{ ...at('translateY(4px)'), opacity: 0 }, { ...at('none'), opacity: 0.9 }, { ...at('translateY(-6px)'), opacity: 0 }, { ...at('translateY(4px)'), opacity: 0 }, { ...at('none'), opacity: 0.9 }, { ...at('translateY(-6px)'), opacity: 0 }], 2000, 'steps(12)');
	const swig = (e, x) => play(e, [at('none'), at(`translate(${x}px,3px) rotate(-24deg)`), at(`translate(${x}px,3px) rotate(-32deg)`), at('none')], 900, 'ease-in-out');
	const decks = {};
	/** The next line of this scene, never the one he said last (also not the one of the last visit). */
	const line = (lines, key) => { let last = ''; try { last = localStorage.getItem(LAST); } catch (e) { /* private mode */ } const bag = (decks[key] ||= deck(`kmpr_gapo_h_${key}`)); let k = bag.next(lines); if (k === last) k = bag.next(lines); try { localStorage.setItem(LAST, k); } catch (e) { /* private mode */ } return k; };

	const SCENE = {
		/** Stretches, a mug, one sip: eyes wide open. */
		*coffee(say) {
			let g;
			yield () => { px.style.transform = 'none'; face('bop'); const up = [at('none'), at('translateY(-4px)'), at('translateY(-4px)'), at('none')]; play(dance.parts.armL, up, 1300); play(dance.parts.armR, up, 1300); return play(px, [at('none'), at('scale(.9,1.16)'), at('scale(.9,1.16)'), at('none')], 1300); };
			yield () => { front(); g = show('coffee'); g('.is-steam').style.opacity = 0; return pop(g('.is-it')); };
			yield () => steam(g('.is-steam'));
			yield () => { px.toggleAttribute('data-joy', true); return swig(g('.is-it'), -22); };
			yield () => { px.removeAttribute('data-joy'); px.setAttribute('data-wow', ''); return play(px, [at('none'), at('translateY(-14px)'), at('none')], 260); };
			yield () => wait(500);
			yield () => { front(true); return say(); };
			yield away;
		},
		/** The sun stands right over him, a drop runs down, he fans himself. */
		*sun(say) {
			let g;
			yield () => { front(); g = show('sun'); g('.is-drop').style.opacity = 0; return Promise.all([pop(g('.is-sun'), 320), pop(g('.is-it'))]); };
			yield () => { play(g('.is-it'), Array.from({ length: 11 }, (_, i) => at(`rotate(${i % 2 ? 16 : -16}deg)`)), 2200, 'ease-in-out'); play(g('.is-drop'), [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { ...at('translateY(20px)'), opacity: 0 }], 2200, 'steps(10)'); return play(px, [at('none'), at('scale(1.06,.9)'), at('none'), at('scale(1.06,.9)'), at('none')], 2200, 'ease-in-out'); };
			yield () => { g('.is-sun').style.opacity = 0; return play(g('.is-sun'), [{ opacity: 1 }, { opacity: 0 }], 160); };
			yield () => { play(g('.is-it'), Array.from({ length: 11 }, (_, i) => at(`rotate(${i % 2 ? 16 : -16}deg)`)), 2200, 'ease-in-out'); return say(); };
			yield away;
		},
		/** Lunch: a slice as big as himself, gone in three bites. */
		*pizza(say) {
			let g;
			yield () => { front(); px.setAttribute('data-wow', ''); g = show('pizza'); return pop(g('.is-it'), 260); };
			yield () => { px.removeAttribute('data-wow'); return wait(420); };
			for (const [i, cut] of [72, 40, 0].entries()) {
				yield () => { face('bop'); g('.is-it').style.transform = 'translateX(-16px)'; return play(g('.is-it'), [at(i ? 'translateX(-16px)' : 'none'), at('translateX(-24px)'), at('translateX(-16px)')], 260); };
				yield () => { g('.is-it').style.clipPath = `inset(0 0 0 ${100 - cut}%)`; sound('n_wood', { vol: 0.04, rate: 1.4 }); return play(px, [at('none'), at('scale(1.1,.86)'), at('none'), at('scale(1.1,.86)'), at('none')], 420); };
			}
			yield () => { arm.hidden = true; front(true); return say(); };
		},
		/** A small glass of tea: blows on it, sips, all is well. */
		*tea(say) {
			let g;
			yield () => { front(); g = show('tea'); g('.is-steam').style.opacity = 0; return pop(g('.is-it')); };
			yield () => { play(px, [at('none'), at('rotate(5deg)'), at('rotate(5deg)'), at('none')], 1900); return steam(g('.is-steam')); };
			yield () => { face('front', true); return swig(g('.is-it'), -24); };
			for (const r of [6, -6]) yield () => play(px, [at('none'), at(`rotate(${r}deg)`), at('none')], 520, 'ease-in-out');
			yield say;
			yield away;
		},
		/** Stars come out over him; he jumps for the nearest one. */
		*stars(say) {
			let g;
			yield () => { front(); g = show('stars'); ['.is-it', '.is-3rd'].forEach((q) => { g(q).style.opacity = 0; }); return pop(g('.is-1st'), 260); };
			for (const q of ['.is-3rd', '.is-it']) yield () => { g(q).style.opacity = ''; return pop(g(q), 260); };
			yield () => { px.setAttribute('data-wow', ''); ['.is-1st', '.is-it', '.is-3rd'].forEach((q, i) => play(g(q), [{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], 700 + i * 160, 'steps(4)')); return wait(1000); };
			for (const y of [-18, -26]) yield () => play(px, [at('none'), at('scale(1.1,.86)'), at(`translateY(${y}px)`), at('scale(1.12,.84)'), at('none')], 520);
			yield () => { px.removeAttribute('data-wow'); return away(); };
			yield () => { front(true); return say(); };
		},
		/** A long yawn, he drops off on his feet, tips over, and was never asleep. */
		*yawn(say) {
			let g;
			yield () => { front(); g = show('yawn'); g('.is-mouth').style.opacity = 0; return pop(g('.is-moon'), 320); };
			yield () => { g('.is-mouth').style.opacity = ''; const f = [at('none'), at('scale(.95,1.12)'), at('scale(.95,1.12)'), at('none')]; play(g('.is-mouth'), [at('scaleY(.25)'), at('none'), at('none'), at('scaleY(.25)')], 1600); return play(px, f, 1600, 'ease-in-out'); };
			yield () => { g('.is-mouth').style.opacity = 0; g('.is-moon').style.opacity = 0; sign('z', 1900); arm.style.transformOrigin = '0 20px'; const f = [at('none'), at('rotate(9deg)'), at('rotate(7deg)'), at('rotate(16deg)')]; play(arm, f, 1900, 'ease-in-out'); return play(px, f, 1900, 'ease-in-out'); };
			yield () => { arm.hidden = true; arm.style.transformOrigin = ''; front(); px.setAttribute('data-wow', ''); return play(px, [at('rotate(16deg)'), at('translateY(-14px)'), at('none')], 260); };
			yield () => wait(420);
			yield () => { px.removeAttribute('data-wow'); return say(); };
		},
		/** Looks around, purses his lips, «shh», and whispers. Never a single raised finger: on his square fist it reads as an insult. */
		*hush(say) {
			let g;
			yield () => { front(); return play(px, [at('none'), at('rotate(-7deg)'), at('rotate(-7deg)'), at('rotate(7deg)'), at('rotate(7deg)'), at('none')], 1500); };
			yield () => { g = show('hush'); return Promise.all([pop(g('.is-moon'), 260), pop(g('.is-it'), 200)]); };
			yield () => play(g('.is-it'), [at('none'), at('translateX(5px)'), at('none'), at('translateX(5px)'), at('none')], 900);
			yield () => { g('.is-moon').style.opacity = 0; return play(g('.is-moon'), [{ opacity: 1 }, { opacity: 0 }], 160); };
			yield say;
			yield away;
		},
	};
	const bags = {};
	let next = Date.now() + 12e3 + Math.random() * 10e3, was = part();
	return {
		/** First some seconds after you came, then about once in a minute or two; and when the day has moved on meanwhile. */
		due: () => Date.now() >= next || (part() !== was && Date.now() >= next - 45e3),
		/** The scene for this very hour, as steps. */
		*scene() {
			const p = (was = part()), all = Object.keys(DAY[p]), name = (bags[p] ||= deck(`kmpr_gapo_d_${p}`)).next(all);
			next = Date.now() + 70e3 + Math.random() * 60e3;
			root.dataset.hour = `${p}/${name}`; // for tests
			yield* SCENE[name](() => { const k = line(DAY[p][name], name); root.dataset.line = k; return wait(talk(k, false)); }); // nobody asked him: only his bubble, no voice
		},
	};
}
