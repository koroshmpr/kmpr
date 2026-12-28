/**
 * The story of «بیبو» on the running board (scenario: javascript/games/BIBO-STORY.md).
 * - stage(): where this player stands in the secret games. In between his ordinary moods he shows what that place feels like:
 *   a hint for who is stuck, never a sentence that gives it away.
 * - «نینو»: somebody of his own kind who runs past, very rarely and only for people who stay long. He runs after her and
 *   comes back alone, asks for silence, forgets why, and now and then it comes back to him (gapo.js: blue, remember). None of that
 *   may play unless this visitor has really seen her on this visit: nino() watches that the board is in view the whole time (gapo.js guest), saw() remembers it. Nothing on the site explains her: keep it so until her game exists.
 */
import { pix, worn } from './gapo-acts.js';
import { freed, has } from './secrets.js';

const json = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };

/** [chapter, step in it]: the first thing in his story this player has not done yet. */
export function stage() {
	if (!has('guard')) return ['poke', 0];
	const g = json('kmpr_gapo_story');
	if (!g.done) return ['guard', Math.max(0, Math.min(4, (Number(g.open) || 1) - 1))];
	if (!has('dream')) return ['tired', 0]; // he naps: gapo.js
	const stars = json('kmpr_gapo_dream_p').stars, at = Array.isArray(stars) ? stars.findIndex((n) => !n) : 0;
	if (!freed() && !has('origin')) return ['dream', at < 0 ? 11 : at];
	if (!freed()) return ['origin', 0];
	if (!has('versus')) return ['knock', 0];
	const v = Math.max(0, Number(json('kmpr_gapo_versus_p').open) || 0);
	if (v < 5) return ['versus', v];
	return has('maestro') ? ['end', 0] : ['alone', 0];
}

const HEADSET = ['..oooooooo..', '.oo......oo.', 'oo........oo', 'kk........kk', 'kk........kk'];
const ART = {
	poke: () => worn(['..kkk...', '.krrrkkk', 'krrrrrrk', 'krrrrkkk', '.kkkk...'], 'is-hand', -60, -6),
	hole: () => worn(HEADSET, 'is-set', -24, -18) + worn(['kkkkkkkkkkkkk', '.kkkkkkkkkkk.'], 'is-it', 34, 12),
	melon: () => worn(HEADSET, 'is-set', -24, -18) + worn(['..glgg..', '.glgglg.', 'gglgglgg', 'gglgglgg', 'gglgglgg', 'gglgglgg', '.glgglg.', '..glgg..'], 'is-it', 40, -12),
	rain: () => worn(HEADSET, 'is-set', -24, -18) + worn(['...ssss....', '.ssssssss..', 'sssssssssss', '...........', 't...t...t..', '..t...t...t', 't...t...t..'], 'is-it', -22, -56),
	bat: () => worn(HEADSET, 'is-set', -24, -18) + worn(['s..s.s..s', 'sssssssss', 'sssksksss', '..sssss..', '...s.s...'], 'is-it', 50, -40),
	crab: () => worn(HEADSET, 'is-set', -24, -18) + worn(['r........r', 'rr.k..k.rr', '.rrrrrrrr.', '..rrrrrr..', '.r.r..r.r.'], 'is-it', 50, 0),
	lids: () => worn(['.rrr..rrr.', '.rrr..rrr.', '.kkk..kkk.'], 'is-lids', -20, -8),
	snake: () => worn(['ggggggggg...', 'glglglgkgg..', 'gggggggggrr.', '.ggggggg....'], 'is-it', -110, 4),
	screen: () => worn(['kkkkkkkkkkkkk', 'k...........k', 'k.gggg......k', 'k....g..r...k', 'k....g......k', 'k...........k', 'kkkkkkkkkkkkk'].map((l, y) => (y && y < 6 ? l.replace(/\./g, 'n') : l)), 'is-it', -26, -56),
	door: () => worn(['kkkkkkkkk', 'kbbbbbbbk', 'kbdddddbk', 'kbdkwkdbk', 'kbdkkkdbk', 'kbdddddbk', 'kbbbbbobk', 'kbbbbbbbk', 'kbdddddbk', 'kbbbbbbbk', 'kkkkkkkkk'], 'is-it', 30, -24) + worn(['.kkk.', 'krrrk', 'krrrk', '.kkk.'], 'is-hand', 12, -4),
	pad: () => worn(['....rr.....', '....kk.....', '....kk.....', 'kkkkkkkkkkk', 'koyokkktktk', 'kkkkkkkkkkk'], 'is-it', -22, -4),
	/** Drawn over his side: the lid hangs, the brow hurts, no smile, a tear. */
	sad: () => `<svg class="is-sad" style="position:absolute;left:-20px;top:-20px" width="40" height="40" viewBox="0 0 10 10" shape-rendering="crispEdges"><path fill="#ff4d5a" d="M5 3h3v1.1h-3zM5.4 6.3h4.3v1.7h-4.3z"/><path fill="#05070f" d="M7 2.4h1.4v0.45h-1.4zM5.9 2.8h1.4v0.45h-1.4zM4.8 3.2h1.4v0.45h-1.4z"/><path fill="#7c1220" d="M6.1 7.3h0.5v0.45h-0.5zM6.6 6.85h1.9v0.45h-1.9zM8.5 7.3h0.5v0.45h-0.5z"/><path fill="#9fd8ff" d="M5.1 6.1h0.6v1h-0.6z"/></svg>`,
};
/** What each mood needs beside him, left and right (gapo.js REACH). */
const REACH = { poke: [78, 10], guard: [16, 78], dream: [118, 36], origin: [18, 18], knock: [18, 54], versus: [18, 18] };
const HAZARD = ['hole', 'melon', 'rain', 'bat', 'crab'];

/** Exactly his own shape in pink, with a small smile, long lashes and a small bow by the leaf: from the side (two steps) and from the front. */
const BOW = (x) => `<path fill="#e0246f" d="M${x} .1h1v.4h.5v.3h.6v-.3h.5v-.4h1v2h-1v-.4h-.5v-.3h-.6v.3h-.5v.4h-1z"/><path fill="#fff" d="M${x + 1.5} .7h.6v.7h-.6z"/>`;
const LASH = (x, d) => `<path fill="#05070f" d="M${x} 2.75h3v.45h-3zM${d > 0 ? x + 3 : x - 0.6} 2.3h.6v.6h-.6zM${d > 0 ? x + 1.9 : x + 0.65} 2.1h.45v.7h-.45zM${x + 1.27 - d * 0.6} 2.25h.45v.55h-.45z"/>`;
const SIDE = ['.tt.......', '.tt.......', 'pppppppppp', 'pppppwwwpp', 'pppppwkkpp', 'pppppwkkpp', 'pppppppppp', 'pppppppppp', 'qqqqqqqqqq'];
const LIPS = '<path fill="#ffc4df" d="M3.4 6.2h1.5v.8h-1.5z"/><path fill="#8a1f55" d="M5.8 6.4h.5v.5h-.5zM6.3 6.9h2.2v.5h-2.2zM8.5 6.4h.5v.5h-.5z"/>';
const NINO = {
	a: [[...SIDE, '.tt...tt..'], BOW(3.4) + LASH(5, 1) + LIPS],
	b: [[...SIDE, '...tt...tt'], BOW(3.4) + LASH(5, 1) + LIPS],
	c: [['....tt....', '....tt....', 'pppppppppp', 'pwwwppwwwp', 'pwkwppwkwp', 'pwwwppwwwp', 'pppppppppp', 'pppppppppp', 'qqqqqqqqqq', '.tt....tt.'], BOW(6.3) + LASH(1, -1) + LASH(6, 1) + '<path fill="#ffc4df" d="M.5 6.3h1.6v.8H.5zM7.9 6.3h1.6v.8H7.9z"/><path fill="#8a1f55" d="M3.7 6.4h.5v.5h-.5zM4.2 6.9h1.6v.5H4.2zM5.8 6.4h.5v.5h-.5z"/>'],
};

/**
 * h = the hands of gapo.js: root, btn, px, arm, face, look, put, play, wait, inside, sign, talk, sound, here(), x, dir, size.
 * Returns { quirk, due, nino, pang, hurt, sad, time }.
 */
export function story(h) {
	const { root, btn, px, arm, face, look, put, play, wait, inside, sign, talk, sound } = h;
	const show = (kind) => {
		arm.innerHTML = ART[kind]();
		arm.dataset.kind = 'story';
		arm.style.transform = 'none';
		arm.hidden = false;
		return { it: arm.querySelector('.is-it'), hand: arm.querySelector('.is-hand') };
	};
	const away = async () => { await play(arm, [{ opacity: 1 }, { opacity: 0 }], 180); arm.hidden = true; };
	const at = (t) => ({ transform: t });
	const hop = (y = -14, ms = 280) => play(px, [at('none'), at(`translateY(${y}px)`), at('none')], ms);
	const front = (joy) => { px.style.transform = 'none'; face('front', joy); };
	const step = async (d, ms, ease = 'linear') => { const a = h.x; h.x = inside(a + d); put(); await play(btn, [at(`translateX(${a}px)`), at(`translateX(${h.x}px)`)], ms, ease); };

	const MOOD = {
		/** Nobody has poked him enough yet: he shows how it is done, and what it does to him. */
		*poke() {
			yield () => { front(); return wait(500); };
			let g;
			yield () => { g = show('poke'); return play(g.hand, [at('translateX(-26px)'), at('none')], 260); };
			for (let i = 0; i < 3; i++) {
				yield () => play(g.hand, [at('none'), { ...at('translateX(18px)'), offset: 0.35 }, at('none')], 300);
				yield () => { face(['front', 'angry', 'dizzy'][i]); return play(px, [at('none'), at(`translateX(${4 + i * 3}px) rotate(${4 + i * 4}deg)`), at('none')], 260); };
			}
			yield () => wait(500);
			yield away;
			yield () => { front(); talk('huh', false); return wait(1500); };
		},
		/** Headphones on, eyes shut, and the thing that keeps beating this player walks right into him. */
		*guard(n) {
			const kind = HAZARD[n];
			let g;
			yield () => { front(true); g = show(kind); return play(arm, [{ opacity: 0 }, { opacity: 1 }], 160); };
			for (let i = 0; i < 4; i++) { const r = `rotate(${i % 2 ? 7 : -7}deg)`; yield () => { play(arm, [at('none'), at(r), at('none')], 460, 'ease-in-out'); return play(px, [at('none'), at(r), at('none')], 460, 'ease-in-out'); }; }
			if (kind === 'hole') {
				yield () => play(g.it, [at('none'), at('translateX(-54px)')], 700, 'linear');
				yield () => { g.it.style.transform = 'translateX(-54px)'; face('dizzy'); root.classList.add('is-low'); arm.querySelector('.is-set').style.opacity = 0; return play(px, [at('none'), at('translateY(34px)'), at('translateY(34px)'), at('none')], 1300, 'ease-in'); };
				yield () => { root.classList.remove('is-low'); return wait(300); };
			} else if (kind === 'rain') {
				yield () => { face('angry'); play(g.it, Array.from({ length: 9 }, (_, i) => at(`translateY(${i % 2 ? 4 : 0}px)`)), 1700, 'steps(8)'); return play(px, Array.from({ length: 17 }, (_, i) => at(i % 16 ? `translateX(${i % 2 ? 2 : -2}px)` : 'none')), 1700, 'linear'); };
			} else {
				const to = kind === 'bat' ? 'translate(-48px,14px)' : 'translateX(-46px)';
				yield () => play(g.it, kind === 'bat' ? [at('none'), at('translate(-12px,10px)'), at('translate(-26px,-6px)'), at(to)] : kind === 'melon' ? [at('none'), at(`${to} rotate(-360deg)`)] : [at('none'), at(to)], 800, 'linear');
				yield () => { g.it.style.transform = to; face('dizzy'); sound('n_wood', { vol: 0.07, rate: 0.6 }); play(g.it, [at(to), at('translate(20px,-30px)')], 500); return hop(-12, 420); };
			}
			yield () => wait(500);
			yield () => { face('angry'); return away(); };
			yield () => { talk('oops', false); return wait(1300); };
		},
		/** Still in the dream: he walks in his sleep and the floor turns under him. From the seventh dream on, something follows. */
		*dream(n) {
			yield () => { front(); show('lids'); sign('z', 3600); return wait(700); };
			if (n > 5) {
				let s;
				yield () => { arm.insertAdjacentHTML('beforeend', ART.snake()); s = arm.lastElementChild; return play(s, [{ ...at('translateX(-40px)'), opacity: 0 }, { ...at('none'), opacity: 1 }], 500, 'steps(6)'); };
				for (let i = 0; i < 3; i++) { const x = `translateX(${(i + 1) * 12}px)`; yield () => play(s, [at(`translateX(${i * 12}px)`), at(x)], 380, 'steps(3)'); yield () => { s.style.transform = x; return wait(160); }; }
				yield () => { arm.querySelector('.is-lids').remove(); front(); px.setAttribute('data-wow', ''); s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).onfinish = () => s.remove(); return play(px, Array.from({ length: 13 }, (_, i) => at(i % 12 ? `translateX(${i % 2 ? 2 : -2}px)` : 'none')), 900, 'linear'); }; // shivers, and there is nothing
				yield () => { arm.hidden = true; px.removeAttribute('data-wow'); h.dir = -1; look(); face(''); return wait(1100); };
				return;
			}
			for (const r of [90, 180, 270, 360]) yield async () => { arm.style.transformOrigin = '0 0'; px.style.transformOrigin = '50% 50%'; const t = (a) => `translateY(${[0, -4, 0, -4][(a / 90) % 4]}px) rotate(${a}deg)`; play(arm, [at(`rotate(${r - 90}deg)`), at(`rotate(${r}deg)`)], 420, 'ease-in-out'); await play(px, [at(t(r - 90)), at(t(r))], 420, 'ease-in-out'); arm.style.transform = `rotate(${r}deg)`; px.style.transform = t(r); await wait(420); };
			yield () => { arm.style.transform = px.style.transform = 'none'; px.style.transformOrigin = arm.style.transformOrigin = ''; arm.hidden = true; front(); return hop(-16); };
			yield () => wait(500);
		},
		/** A memory comes up: a small old screen, a snake, a red apple. He looks from it to himself. */
		*origin() {
			let g;
			yield () => { front(); return wait(300); };
			yield () => { g = show('screen'); return play(g.it, [{ ...at('scale(.2)'), opacity: 0 }, { ...at('none'), opacity: 1 }], 320, 'steps(4)'); };
			yield () => play(g.it, [{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], 1500, 'steps(5)');
			yield () => { px.setAttribute('data-wow', ''); return play(px, [at('none'), at('rotate(-9deg)'), at('rotate(-9deg)'), at('rotate(9deg)'), at('none')], 1500); };
			yield away;
			yield () => { px.removeAttribute('data-wow'); talk('bored', false); return wait(1600); };
		},
		/** The locked door in his house: three knocks, and an eye. */
		*knock() {
			let g;
			yield () => { front(); g = show('door'); return play(g.it, [{ ...at('translateY(12px)'), opacity: 0 }, { ...at('none'), opacity: 1 }], 260); };
			for (let i = 0; i < 3; i++) yield async () => { play(g.hand, [at('none'), at('translateX(16px)'), at('none')], 240); await wait(110); sound('n_wood', { vol: 0.09, rate: 0.8 }); await wait(330); };
			yield () => wait(600);
			yield () => { face('front', true); return play(g.it, [at('none'), at('translateX(2px)'), at('none')], 200); };
			yield away;
			yield () => { front(); sign('play', 1400); return wait(1200); };
		},
		/** He holds the machine now: looks one way, means the other, and enjoys it. */
		*versus() {
			yield () => { front(); show('pad'); return play(arm, [{ ...at('translateY(8px)'), opacity: 0 }, { ...at('none'), opacity: 1 }], 220); };
			for (const d of [-1, 1, -1]) yield () => { play(arm, [at('none'), at(`translateX(${-d * 3}px)`), at('none')], 420); return play(px, [at('none'), at(`translateX(${d * 5}px) rotate(${d * 8}deg)`), at('none')], 420); };
			yield () => { face('front', true); return hop(-10, 240); };
			yield () => hop(-10, 240);
			yield () => { front(); talk('punch', false); return wait(1500); };
			yield away;
		},
	};

	/* ---- نینو: seconds on this page add up over visits. The first time after five minutes, then after 25 to 45 more. ---- */
	const KEY = 'kmpr_gapo_nino', n = { t: 0, next: 300, met: 0, ...json(KEY) };
	const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(n)); } catch (e) { /* private mode */ } };
	let i = 0;
	const t0 = n.t;
	setInterval(() => { if (document.hidden || !h.seen()) return; n.t += 5; if (++i % 6 === 0) keep(); }, 5000);
	// two tabs share one story: whoever comes to the front goes on from what the other one has written
	document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); else { const o = json(KEY); if (o.t > n.t) Object.assign(n, o); } });
	/** Has she run past before the eyes of this visitor, and he after her, in this tab within the last three quarters of an hour? */
	const SAW = 'kmpr_gapo_saw';
	let sawAt = 0; try { sawAt = Number(sessionStorage.getItem(SAW)) || 0; } catch (e) { /* private mode */ }
	const saw = () => Date.now() - sawAt < 27e5;

	/** Her visit, with g = { play, wait, live } of gapo.js guest(): true = she was seen, he ran after her and came back alone; false = it broke off. */
	const nino = async (g) => {
		const { play, wait, live } = g, W = root.clientWidth, S = h.size, x0 = h.x, d = x0 > W / 2 ? 1 : -1, from = d > 0 ? -S : W, out = d > 0 ? W + S : -S * 2;
		const hop = (y, ms) => play(px, [at('none'), at(`translateY(${y}px)`), at('none')], ms);
		n.next = n.t + 120; // broken off before anybody saw her: another time, soon
		root.dataset.quirk = 'nino'; // for tests
		const el = document.createElement('span');
		el.className = 'kc-nino';
		el.setAttribute('aria-hidden', 'true');
		el.innerHTML = Object.entries(NINO).map(([k, [rows, more]]) => pix(rows, `is-${k}`).replace('</svg>', `${more}</svg>`)).join('');
		el.style.setProperty('--d', d);
		el.style.transform = `translateX(${from}px)`;
		root.append(el);
		const run = async (a, b, v) => { el.dataset.f = 'run'; el.style.transform = `translateX(${b}px)`; await play(el, [at(`translateX(${a}px)`), at(`translateX(${b}px)`)], (Math.abs(b - a) / v) * 1000, 'linear'); };
		front();
		// she is there before he has understood it; right past him she stops, looks at him once, and is gone
		const stop = Math.max(6, Math.min(W - S - 6, x0 + d * 62));
		const past = run(from, stop, Math.max(250, Math.abs(stop - from) / 2.2));
		await wait(250);
		h.dir = -d;
		look();
		face('');
		await past;
		if (!live()) return false;
		h.dir = d;
		px.style.transform = 'none';
		face('front');
		px.setAttribute('data-wow', '');
		el.dataset.f = 'look';
		await wait(260);
		sign('heart', 1500);
		await play(el, [at(`translateX(${stop}px)`), at(`translate(${stop}px,-9px)`), at(`translateX(${stop}px)`)], 240);
		await wait(420);
		if (!live()) return false;
		const gone = run(stop, out, 300);
		await wait(330);
		if (!live()) return false;
		px.removeAttribute('data-wow');
		look();
		face('open');
		await hop(-12, 220);
		if (!live()) return false;
		look();
		face('walk');
		root.classList.add('is-chase');
		btn.style.transform = `translateX(${out}px)`;
		await play(btn, [at(`translateX(${h.x}px)`), at(`translateX(${out}px)`)], (Math.abs(out - h.x) / 235) * 1000, 'ease-in');
		await gone;
		root.classList.remove('is-chase');
		el.remove();
		if (!live()) return false;
		// she was here, she was seen, and he ran after her: from now on it may hurt
		sawAt = Date.now();
		try { sessionStorage.setItem(SAW, String(sawAt)); } catch (e) { /* private mode */ }
		n.met++;
		n.next = n.t + 1500 + Math.random() * 1200;
		n.ache = n.t + 40;
		n.gap = 80;
		keep();
		await wait(2600); // nobody on the board
		if (!live()) return false;
		// alone again, slowly, and he keeps looking back
		h.dir = -d;
		h.x = d > 0 ? W - Math.min(190, W * 0.45) : Math.min(150, W * 0.36);
		look();
		face('walk');
		px.setAttribute('data-lips', '');
		const sad = () => { show('sad'); arm.style.transform = `scaleX(${h.dir})`; };
		sad();
		put();
		await play(btn, [at(`translateX(${out}px)`), at(`translateX(${h.x}px)`)], (Math.abs(out - h.x) / 34) * 1000, 'linear');
		if (!live()) return false;
		face('');
		await wait(700);
		if (!live()) return false;
		h.dir = d;
		look();
		sad();
		talk('nino', false);
		await wait(2300);
		return live();
	};

	return {
		/** Now and then instead of an ordinary mood: what the place he is stuck in with this player feels like; null = nothing. */
		quirk() {
			const [k, at2] = stage();
			root.dataset.stage = k; // for tests
			return MOOD[k] ? Object.assign(() => MOOD[k](at2), { reach: REACH[k] }) : null;
		},
		/** Her usual rhythm; who still has to find him with a broken heart (it opens the next secret) sees her after five minutes of this visit as well. */
		due: () => n.t >= n.next || (stage()[0] === 'alone' && !saw() && n.t - t0 >= 300),
		/** Seconds with the board in view: over all visits, and in this one. */
		time: () => [n.t, n.t - t0],
		/** Was she here just now? */
		fresh: () => Date.now() - sawAt < 9e4,
		sad: () => { show('sad'); arm.style.transform = `scaleX(${h.dir})`; },
		/** He thinks of her: 40 seconds after she left, then each time twice as long as before, up to a quarter of an hour (sooner for who still has to find him like that: it opens the next secret). Never for somebody who has not seen her on this visit. */
		pang: () => saw() && n.ache > 0 && n.t >= n.ache,
		hurt() { n.ache = n.t + (n.gap || 80); n.gap = Math.min(stage()[0] === 'alone' ? 200 : 900, (n.gap || 80) * 2); keep(); },
		nino,
	};
}
