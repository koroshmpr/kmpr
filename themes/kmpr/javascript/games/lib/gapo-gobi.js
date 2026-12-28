/**
 * «گوبی», the pear, Bibo's best friend (javascript/games/BIBO-STORY.md; every face on one sheet: tools/game-qc/new-games/gobi.sheet.js).
 * He looks in from the far edge of the running board and waves: come and play. Bibo drops whatever he holds, tells you on the
 * way that the music is yours now, and is gone. Some seconds later he is back, happy, and has forgotten what he said about the music.
 * h = the hands of gapo.js (see lib/gapo-story.js) + edges() → [left, right] of the visible page, point() → shows a finger towards the music button.
 */
import { ARMS, pix } from './gapo-acts.js';
import { GUITAR } from './gapo-moves.js';
import { deck, music } from './gapo-dance.js';

/* the same pixel as Bibo: 10 wide = 40px, three rows taller */
const C = { b: '#c9dc4e', l: '#e6f08f', s: '#8fa02c', k: '#05070f', w: '#fff', t: '#38e0c8', st: '#8b5a3c', ch: '#f7a94a', m: '#4d5a10', to: '#ff8f98' };
const r = (c, ...a) => `<path fill="${C[c]}" d="${a.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join('')}"/>`;
const BODY = r('b', [3, 2, 4, 1], [2, 3, 6, 3], [1, 6, 8, 1], [0, 7, 10, 4]) + r('l', [2.5, 3, 2, 0.5], [0.5, 9, 0.5, 1.5]) + r('s', [0.5, 11, 9, 1], [9.5, 8, 0.5, 3]) + r('s', [1.5, 10, 0.5, 0.5], [4, 10.5, 0.5, 0.5], [7.5, 10, 0.5, 0.5]) + r('st', [4.5, 0.5, 1, 1.5]) + r('t', [5.5, 0, 2.2, 1], [6.2, 1, 1, 0.5]);
const FEET = r('t', [1, 12, 2, 1], [7, 12, 2, 1]), CHEEK = r('ch', [0.8, 7.7, 1.5, 0.8], [7.7, 7.7, 1.5, 0.8]);
const SIDE = r('w', [5, 4, 2.7, 2.4]) + r('k', [6.5, 5, 1.1, 1.1]) + r('s', [5, 4, 2.7, 0.7]) + r('ch', [4.2, 7.6, 1.6, 0.8]) + r('m', [6.4, 7.9, 0.5, 0.6], [6.9, 8.5, 2.2, 0.5], [9.1, 7.9, 0.5, 0.6]) + r('w', [7.6, 9, 0.8, 0.7]); // one tooth, Bibo has two
const LOOK = {
	calm: BODY + FEET + r('w', [2.3, 4, 2.4, 2.4], [5.3, 4, 2.4, 2.4]) + r('k', [3.2, 5, 1, 1.1], [5.9, 5, 1, 1.1]) + r('s', [2.3, 4, 2.4, 0.7], [5.3, 4, 2.4, 0.7]) + CHEEK + r('m', [3.2, 7.9, 0.5, 0.6], [3.7, 8.5, 2.6, 0.5], [6.3, 7.9, 0.5, 0.6]) + r('w', [4.6, 9, 0.9, 0.7]),
	laugh: BODY + FEET + r('k', [2.6, 4.3, 1.6, 0.5], [2.2, 4.8, 0.6, 0.8], [4, 4.8, 0.6, 0.8], [5.9, 4.3, 1.6, 0.5], [5.5, 4.8, 0.6, 0.8], [7.3, 4.8, 0.6, 0.8]) + CHEEK + r('m', [3.2, 7.7, 3.6, 0.8], [3.6, 8.5, 2.8, 1], [4.1, 9.5, 1.8, 0.4]) + r('w', [4.6, 7.7, 0.9, 0.7]) + r('to', [4.2, 9, 1.6, 0.6]),
	a: BODY + r('t', [0.5, 12, 2, 1], [5.5, 12, 2, 1]) + SIDE,
	b: BODY + r('t', [2.5, 12, 2, 1], [7.5, 12, 2, 1]) + SIDE,
};
/** His hand, waving somebody over; drawn beside him on the side of the page. */
const HAND = `<svg class="is-hand" viewBox="0 0 6 6" width="24" height="24" shape-rendering="crispEdges">${r('k', [0, 2, 3, 3], [2, 0, 4, 5], [1, 0, 2, 2])}${r('b', [0, 3, 3, 1], [2.5, 0.5, 3, 4], [1.5, 0.5, 1, 1])}${r('s', [2.5, 1.5, 0.5, 1], [3.5, 0.5, 0.5, 1.5], [4.5, 0.5, 0.5, 1.5])}</svg>`;
const PAD = '<svg class="is-on" viewBox="0 0 13 8" width="52" height="32" shape-rendering="crispEdges"><path d="M2 0h3v1h3V0h3v1h1v1h1v5h-1v1h-2V7H9V6H4v1H3v1H1V7H0V2h1V1h1z"/><path fill="#fff" d="M3 2h1v1h1v1H4v1H3V4H2V3h1z"/><path fill="#ff4d5a" d="M10 2h1v1h-1z"/><path fill="#38e0c8" d="M9 4h1v1H9z"/></svg>';
const SPARK = [['..o..', '.oyo.', 'oywyo', '.oyo.', '..o..'], ['.t.', 'twt', '.t.'], ['r.r', '.w.', 'r.r']];

/** What he happens to hold when his friend comes: [picture, left and top from his middle, width, height]. */
const THING = { snack: [ARMS.snack, 18, -4, 20, 20], horn: [ARMS.horn, 16, -14, 36, 28], sword: [ARMS.sword, 14, -14, 56, 32], guitar: [() => pix(GUITAR), -26, -14, 64, 40] };
const KEY = 'kmpr_gapo_gobi', FIRST = 75, AGAIN = [300, 540]; // seconds with the board in view, added up over visits

export function gobi(h) {
	const { root, btn, px, arm, face, look, put, sign, talk, sound } = h;
	const at = (t) => ({ transform: t }), X = (v, more = '') => at(`translateX(${v}px)${more}`);
	const front = (joy) => { px.style.transform = 'none'; face('front', joy); };
	const bag = deck('kmpr_gapo_thing');
	let s = { next: FIRST }; try { s = { ...s, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) { /* his first time */ }

	/** Plays the whole visit with g = { play, wait, live } of gapo.js guest(). Resolves true, 'off' (the music was switched off meanwhile), or false when it broke off. */
	const visit = async (g, t) => {
		const { play, wait, live } = g, S = h.size, [L, R] = h.edges();
		s.next = t + AGAIN[0] + Math.random() * (AGAIN[1] - AGAIN[0]);
		try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ }
		const step = (n) => { root.dataset.gobi = n; }; // for tests
		const d = h.x + S / 2 > (L + R) / 2 ? -1 : 1; // the far edge: that way he looks in, and that way they go
		const out = d < 0 ? L - S - 34 : R + 34, peep = d < 0 ? L - 16 : R - S + 16, there = d < 0 ? L + 2 : R - S - 2;

		/* he is busy with something of his own */
		const kind = bag.next(music.on ? ['guitar', 'snack'] : ['snack', 'horn', 'sword']), [art, ox, oy, w, tall] = THING[kind], flip = kind === 'guitar' ? 1 : d;
		front(true);
		arm.innerHTML = art().replace('<svg ', `<svg style="position:absolute;left:${ox}px;top:${oy}px" `);
		arm.dataset.kind = 'held';
		arm.style.transform = `scaleX(${flip})`;
		arm.hidden = false;
		const hum = async () => { for (let i = 0; i < 9 && !glad && live(); i++) { const f = [at('none'), at(`rotate(${i % 2 ? 6 : -6}deg)`), at('none')]; play(arm.firstChild, f, 560, 'ease-in-out'); await play(px, f, 560, 'ease-in-out'); } };
		let glad = false;
		hum();
		await wait(700);
		if (!live()) return false;

		/* a head comes in at the far edge, on the same board */
		const el = document.createElement('span');
		el.className = 'kc-gobi';
		el.setAttribute('aria-hidden', 'true');
		el.innerHTML = `<span class="kc-gobi__b">${Object.entries(LOOK).map(([k, v]) => `<svg class="is-${k}" viewBox="0 0 10 13" shape-rendering="crispEdges">${v}</svg>`).join('')}</span><span class="kc-gobi__h">${HAND}</span><span class="kc-parade__say" hidden>${PAD}</span>`;
		el.style.setProperty('--d', -d); // his side view looks to the right
		root.append(el);
		const [body, hand, says] = el.children;
		const move = (a, b, ms, e = 'linear') => { el.style.transform = `translateX(${b}px)`; return play(el, [X(a), X(b)], ms, e); };
		const beckon = (n) => play(hand.firstChild, Array.from({ length: n * 2 + 1 }, (_, i) => at(`rotate(${i % 2 ? 24 : -26}deg)`)), n * 420, 'ease-in-out');
		const lean = (a, ms = 260) => { body.style.transform = `rotate(${a}deg)`; return play(body, [at(body.dataset.a ? `rotate(${body.dataset.a}deg)` : 'none'), at(`rotate(${a}deg)`)], ms).then(() => { body.dataset.a = a; }); };
		step('peek');
		el.dataset.f = 'calm';
		hand.style.opacity = 0;
		lean(-d * 12);
		await move(out, peep, 520, 'steps(9)');
		await wait(380);
		if (!live()) return false;
		await move(peep, there, 300, 'steps(5)'); // is he here? he is
		hand.style.opacity = '';
		says.hidden = false; // «come and play»
		const tw = says.offsetWidth || 74;
		says.style.left = d < 0 ? '4px' : `${S - tw - 6}px`;
		says.style.setProperty('--tail', d < 0 ? '16px' : `${tw - 22}px`);
		step('wave');
		await beckon(3);
		if (!live()) return false;

		/* who is that? */
		h.dir = d;
		look();
		face('');
		beckon(5);
		await wait(420);
		if (!live()) return false;
		glad = true;
		step('glad');
		front();
		px.setAttribute('data-wow', '');
		px.getAnimations().forEach((a) => a.animationName || a.cancel());
		// everything falls out of his hands
		const fallen = document.createElement('span'), up = 20 - oy - tall;
		fallen.className = 'kc-drop';
		fallen.innerHTML = art();
		fallen.firstChild.style.cssText = `transform:scaleX(${flip})`;
		const fx = h.x + S / 2 + (flip < 0 ? -ox - w : ox), rest = Math.max(L + 4, Math.min(R - w - 4, d > 0 ? Math.max(fx + 16, h.x + S + 6) : Math.min(fx - 16, h.x - w - 6))); // beside him, not in front of him
		fallen.style.transform = `translateX(${rest}px)`;
		root.append(fallen);
		arm.hidden = true;
		const F = (x, y, a, o = {}) => ({ ...at(`translate(${x}px,${y}px) rotate(${a}deg)`), ...o });
		play(fallen, [F(fx, -up, 0), F(fx + (rest - fx) * 0.4, -up - 16, d * 12, { easing: 'ease-in' }), F(rest, 0, d * 6, { offset: 0.5 }), F(rest, -10, -d * 5, { easing: 'ease-in' }), F(rest, 0, 0, { offset: 0.84 }), F(rest, -3, 0), F(rest, 0, 0)], 900, 'ease-out')
			.then(() => live() && sound('n_wood', { vol: 0.08, rate: 0.9 }));
		await play(px, [at('none'), at('translateY(-12px)'), at('none')], 240);
		await wait(240);
		if (!live()) return false;
		front(true);
		el.dataset.f = 'laugh';
		talk('gobi');
		for (let i = 0; i < 3; i++) await play(px, [at('none'), at('translateY(-24px) scale(.96,1.05)'), at('scale(1.16,.8)'), at('none')], 400);
		await wait(620);
		says.hidden = true;
		if (!live()) return false;

		/* off he goes; half-way he remembers you */
		const run = async (to, v, ease = 'linear') => { const a = h.x; h.dir = d; look(); face('walk'); px.setAttribute('data-lips', ''); h.x = to; put(); await play(btn, [X(a), X(to)], (Math.abs(to - a) / v) * 1000, ease); };
		play(fallen, [{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }, { opacity: 0 }, { opacity: 1 }, { opacity: 0 }], 1100, 'steps(1)').then(() => fallen.remove()); // blinks and is gone, like things in old games
		root.classList.add('is-chase');
		await run(h.half(d), 190);
		root.classList.remove('is-chase');
		if (!live()) return false;
		step('tell');
		front();
		await play(px, [at(`rotate(${d * 14}deg)`), at(`rotate(${-d * 5}deg)`), at('none')], 300); // brakes
		const was = music.on;
		h.point();
		sign('note', 1300);
		await wait(1300);
		if (!live()) return false;
		await wait(talk(was ? 'keep' : 'start') - 200);
		if (!live()) return false;
		arm.hidden = true;
		front(true);
		await play(px, [at('none'), at('translateY(-14px)'), at('none')], 240);
		hand.style.opacity = 0;
		el.dataset.f = 'walk';
		el.style.setProperty('--d', d);
		lean(0, 120);
		const gone = move(there, out, 620);
		root.classList.add('is-chase');
		await run(out, 215);
		await gone;
		root.classList.remove('is-chase');
		if (!live()) return false;

		/* nobody on the board; only at the edge something flies up now and then */
		step('away');
		el.hidden = true;
		for (let i = 0; i < 5; i++) {
			await wait(900 + Math.random() * 500);
			if (!live()) return false;
			const p = document.createElement('span'), x = d < 0 ? L + 4 : R - 24, k = d < 0 ? 1 : -1;
			p.className = 'kc-drop';
			p.innerHTML = pix(SPARK[i % 3]);
			root.append(p);
			sound(i % 2 ? 'n_wood' : 'coin', { vol: 0.03, rate: 1.3 });
			play(p, [{ ...at(`translate(${x - k * 26}px,-6px)`), opacity: 1 }, { ...at(`translate(${x + k * 8}px,-40px)`), opacity: 1, easing: 'ease-in' }, { ...at(`translate(${x + k * 22}px,-14px)`), opacity: 0 }], 760).then(() => p.remove());
		}
		await wait(1300);
		if (!live()) return false;

		/* back, out of breath with joy; his friend waves after him */
		step('back');
		const a = h.x, to = h.fit(d < 0 ? L + Math.min(170, (R - L) * 0.42) : R - S - Math.min(170, (R - L) * 0.42));
		h.dir = -d;
		look();
		face('walk');
		px.setAttribute('data-lips', '');
		h.x = to;
		put();
		el.hidden = false;
		el.dataset.f = 'laugh';
		el.style.setProperty('--d', -d);
		lean(-d * 10, 60);
		const n = Math.max(3, Math.round(Math.abs(to - a) / 34));
		wait(500).then(() => live() && move(out, peep, 360, 'steps(6)').then(() => { hand.style.opacity = ''; return live() && beckon(3); }));
		await play(btn, Array.from({ length: n * 2 + 1 }, (_, i) => at(`translate(${a + ((to - a) * i) / (n * 2)}px,${i % 2 ? -13 : 0}px)`)), n * 300);
		if (!live()) return false;
		front(true);
		await play(px, [at('scale(1.16,.8)'), at('translateY(-18px)'), at('scale(1.12,.86)'), at('none')], 460);
		if (was && !music.on) { move(peep, out, 420, 'steps(7)'); await wait(450); return live() && 'off'; }
		talk('fun');
		await wait(1100);
		hand.style.opacity = 0;
		await move(peep, out, 420, 'steps(7)');
		await wait(900);
		return live();
	};
	return { due: (t) => t >= s.next, visit };
}
