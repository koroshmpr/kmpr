/**
 * «استایل روز» — the catwalk: curtain, lights, an audience with faces, a relaxed walk to the front, applause.
 * The doll walks like somebody who enjoys her clothes: feet lift, a small bob, a wave at the end; no hips, no close-ups.
 * One frame = one picture (three in all: standing, left foot, right foot), so the soft material is drawn once and only moved.
 *
 *   people(n, seed) → audience svgs · walk(root, looks, opts) → { skip }  (looks: one = daily look, two = duel, side by side)
 */
import { figure } from './style-art.js';
import { fa } from '../lib/util.js';

let uid = 0;
const SKIN = ['#fbd9c6', '#edbf9f', '#d9a27f', '#b57b5a', '#f6cdb4'];
const HAIR = ['#4b3340', '#6d4a3c', '#a4744f', '#e3bd86', '#5a4a78', '#b8604f', '#8d8796'];
const SHIRT = ['#f9a9b8', '#a9b8ec', '#fbd984', '#a9dccf', '#c9b8ee', '#f7c2a2', '#9fcdea', '#f58f9d'];
/** One guest: round, friendly, arms up beside the head, waving in time. */
const guest = (k) => {
	const sk = SKIN[(k * 3 + 1) % 5], hc = HAIR[(k * 5 + 2) % 7], sh = SHIRT[(k * 3) % 8], g = `sg${++uid}`;
	const hair = [
		`<path d="M13 27C11 8 49 8 47 27 44 17 34 15 30 16S16 17 13 27Z"/>`,
		`<path d="M11 40C6 6 54 6 49 40L44 38C46 22 40 17 30 17S14 22 16 38Z"/>`,
		`<circle cx="30" cy="6" r="7"/><path d="M13 27C11 8 49 8 47 27 42 18 36 16 30 16S18 18 13 27Z"/>`,
		`<path d="M12 28C12 6 48 6 48 28 40 26 34 20 30 14 26 20 20 26 12 28Z"/>`,
		`<circle cx="16" cy="18" r="7"/><circle cx="24" cy="11" r="7.500"/><circle cx="35" cy="11" r="7.500"/><circle cx="44" cy="18" r="7"/>`,
	][k % 5];
	const beard = k % 5 === 3 && k % 2 ? `<path d="M17 32Q18 46 30 46T43 32Q38 39 30 38T17 32Z" fill="${hc}" opacity=".85"/>` : '';
	const specs = k % 7 === 4 ? '<g fill="none" stroke="#6d5a86" stroke-width="1.500"><circle cx="24" cy="29" r="5"/><circle cx="36" cy="29" r="5"/><path d="M29 28h2"/></g>' : '';
	return `<svg class="st-guest" viewBox="-6 0 72 78" style="--n:${k % 5}" aria-hidden="true"><defs><radialGradient id="${g}" cx=".35" cy=".25" r=".9"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#7b4a8f" stop-opacity=".34"/></radialGradient></defs>
		<path d="M6 78C5 56 16 49 30 49S55 56 54 78Z" fill="${sh}"/><path d="M6 78C5 56 16 49 30 49S55 56 54 78Z" fill="url(#${g})"/><path d="M25 42h10v8q-5 4-10 0z" fill="${sk}"/><path d="M14 26C14 12 46 12 46 26 46 40 38 46 30 46S14 40 14 26Z" fill="${sk}"/><path d="M14 26C14 12 46 12 46 26 46 40 38 46 30 46S14 40 14 26Z" fill="url(#${g})"/>${beard}
		<g fill="#4b3340"><circle cx="24" cy="29" r="1.900"/><circle cx="36" cy="29" r="1.900"/></g><circle cx="20" cy="34" r="2.600" fill="#ff7f93" opacity=".4"/><circle cx="40" cy="34" r="2.600" fill="#ff7f93" opacity=".4"/><path d="${k % 3 ? 'M25.500 35q4.500 4.500 9 0' : 'M26 34.500q4 8 8 0z'}" fill="${k % 3 ? 'none' : '#a8475e'}" stroke="#a8475e" stroke-width="1.500" stroke-linecap="round"/><g fill="${hc}">${hair}</g>${specs}
		<g class="h1"><path d="M12 60Q2 54 2 40" fill="none" stroke="${sh}" stroke-width="9" stroke-linecap="round"/><circle cx="2" cy="34" r="5.500" fill="${sk}"/></g><g class="h2"><path d="M48 60Q58 54 58 40" fill="none" stroke="${sh}" stroke-width="9" stroke-linecap="round"/><circle cx="58" cy="34" r="5.500" fill="${sk}"/></g></svg>`;
};
export const people = (n, from = 0) => Array.from({ length: n }, (_, i) => guest(from + i)).join('');

const img = (s) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.replace('<svg ', '<svg width="612" height="1320" '))}`;
const frames = (l) => {
	const s = figure(l, { shadow: false }), up = (k) => s.replace(`class="ft ft${k}"`, `class="ft ft${k}" transform="translate(0 -11)"`);
	return [s, up(0), up(1), figure(l, { shadow: false, mood: 1 })].map(img);
};

/**
 * opts: { scene: html, names?: [a, b], score: number (loudness of the applause), sfx(name), later(fn, ms), extra?: html of a front row guest,
 *         done(), tap?() }
 */
export function walk(root, looks, { scene, names, score, sfx, later, extra = '', done }) {
	const two = looks.length > 1;
	const T0 = 750, STEP = two ? 300 : 340, N = two ? 8 : 9, WALK = STEP * N;
	// four rows on each side, nearer ones larger and lower
	const row = (side, k) => {
		const near = k / 3;
		return `<div class="st-seat is-${side}" style="--x:${(3 + (1 - near) * 21).toFixed(1)}%;--y:${(33 - near * 31).toFixed(1)}%;--s:${(0.5 + near * 0.62).toFixed(2)};z-index:${k + 1}">${guest(k * 2 + (side === 'r' ? 1 : 0) + looks.length * 3)}${k < 3 ? guest(k * 3 + (side === 'r' ? 9 : 4)) : ''}${k === 2 && side === 'r' ? extra : ''}</div>`;
	};
	root.innerHTML = `${scene}<div class="st-dim"></div><div class="st-beams" aria-hidden="true"><i></i><i></i></div><div class="st-lane" aria-hidden="true"></div>
		<div class="st-aud" aria-hidden="true">${[0, 1, 2, 3].map((k) => row('l', k) + row('r', k)).join('')}</div>
		${looks.map((l, i) => `<div class="st-doll${two ? ` is-${i ? 'b' : 'a'}` : ''}"><div class="st-sway">${frames(l).map((s, k) => `<img src="${s}" alt="" class="${k ? '' : 'on'}">`).join('')}</div>${names ? `<b>${names[i]}</b>` : ''}</div>`).join('')}
		<div class="st-curt is-r" aria-hidden="true"></div><div class="st-curt is-l" aria-hidden="true"></div><div class="st-fx" aria-hidden="true"></div>
		<p class="st-cheer" aria-live="polite">${two ? '' : '<span>بزن روی صفحه و تشویقش کن!</span>'}</p>
		<button type="button" class="st-btn st-skip" data-do="skip">رد کن</button>`;
	const q = (s) => root.querySelector(s);
	const dolls = [...root.querySelectorAll('.st-doll')], fx = q('.st-fx');
	let over = false, claps = 0;
	const face = (k) => dolls.forEach((d) => d.querySelectorAll('img').forEach((m, i) => m.classList.toggle('on', i === k)));
	const end = () => {
		if (over) return;
		over = true;
		done(claps);
	};
	const at = (ms, fn) => later(() => !over && root.isConnected && root.contains(fx) && fn(), ms);
	const beat = () => {
		root.classList.remove('is-beat');
		void root.offsetWidth; // the hands start again on every step
		root.classList.add('is-beat');
	};
	sfx('whoosh');
	at(60, () => root.classList.add('is-open'));
	dolls.forEach((d, i) => {
		const x = two ? (i ? 1 : -1) : 0;
		d.animate([{ transform: `translate(${x * -14}%, -39%) scale(.36)` }, { transform: `translate(${x * 2}%, 0) scale(1)` }], { duration: WALK, delay: T0, fill: 'both', easing: 'cubic-bezier(.4,.1,.7,1)' });
	});
	for (let k = 0; k < N; k++) at(T0 + k * STEP, () => {
		face(1 + (k % 2));
		root.classList.toggle('is-left', k % 2 === 0);
		sfx(k % 2 ? 'clap' : 'step');
		if (k % 2) beat();
	});
	const flash = (k) => {
		const e = document.createElement('i');
		e.className = 'st-flash';
		e.style.cssText = `left:${[12, 86, 24, 78, 8, 92][k % 6]}%;bottom:${[20, 24, 34, 12, 30, 36][k % 6]}%`;
		fx.appendChild(e);
		later(() => e.remove(), 420);
		sfx('shutter');
	};
	const stop = T0 + WALK;
	at(stop - STEP * 2, () => flash(0));
	at(stop, () => {
		face(3);
		root.classList.add('is-pose');
		root.classList.remove('is-left');
		flash(1);
		sfx(score >= 78 ? 'ovation' : 'applause');
		const n = two ? 26 : 14 + Math.round(score / 3);
		fx.insertAdjacentHTML('beforeend', Array.from({ length: n }, (_, i) => `<u style="left:${(i * 37) % 100}%;--c:${SHIRT[i % 8]};--d:${((i * 13) % 10) / 14}s;--r:${(i * 97) % 360}deg;--w:${((i * 29) % 30) - 15}cqw"></u>`).join(''));
	});
	[260, 520, 900].forEach((ms, k) => at(stop + ms, () => flash(k + 2)));
	if (!two) at(stop + 350, () => {
		const p = q('.st-cheer');
		p.innerHTML = `<b>${fa(0)}</b>`;
		const b = p.firstChild;
		const t0 = performance.now();
		const up = () => {
			if (over || !b.isConnected) return;
			const u = Math.min(1, (performance.now() - t0) / 750);
			b.textContent = fa(Math.round(score * (1 - (1 - u) ** 3)));
			if (u < 1) requestAnimationFrame(up);
		};
		up();
	});
	at(stop + (two ? 1500 : 2300), end);
	return {
		skip: end,
		/** The player cheers along: a heart where the finger was, hands in the audience. */
		cheer(x, y) {
			if (over) return;
			claps++;
			const r = root.getBoundingClientRect(), e = document.createElement('em');
			e.style.cssText = `left:${x - r.left}px;top:${y - r.top}px;--c:${SHIRT[(claps * 3) % 8]}`;
			fx.appendChild(e);
			later(() => e.remove(), 900);
			sfx('clap');
			beat();
		},
	};
}
