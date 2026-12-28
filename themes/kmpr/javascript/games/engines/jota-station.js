/**
 * «سفر فضانورد» — the space station between two stages (idea of a player, feedback desk, 2026-12).
 * The player may give one life for a piece of gear, or fly on without it. Free of charge: the first visit, and
 * every visit after a stage without a hit. Each piece shows on the astronaut for the rest of the run.
 */
import { fa } from '../lib/util.js';

/** Order = order of the first visits' offers. `say` = what it does, in one short line. */
export const GEAR = [
	{ id: 'armor', name: 'لباس زرهی', say: 'در هر مرحله یک ضربه را می‌گیرد' },
	{ id: 'twin', name: 'تفنگ دولول', say: 'هر بار دو تیر کنار هم می‌زند' },
	{ id: 'buddy', name: 'ربات همراه', say: 'کنارت پرواز و شلیک می‌کند' },
	{ id: 'wings', name: 'بال جت‌پک', say: 'از فاصله‌های تنگ راحت‌تر رد می‌شوی' },
	{ id: 'radar', name: 'کلاه رادار', say: 'شهاب را زودتر خبر می‌دهد و قدرت‌ها بیشتر می‌مانند' },
	{ id: 'magnet', name: 'آهنربا', say: 'ستاره و کپسول را از دور می‌کشد' },
];
export const gearName = (id) => GEAR.find((x) => x.id === id).name;

/** Three pieces the astronaut does not have yet; the first visit always offers the three that are felt at once. */
export function offers(have, first) {
	const left = GEAR.filter((x) => !have.has(x.id));
	if (first) return left.slice(0, 3);
	for (let i = left.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[left[i], left[j]] = [left[j], left[i]];
	}
	return left.slice(0, 3);
}

/**
 * Opens the station over the stage. `paint(canvas, id)` draws the astronaut with that piece on.
 * `done(id | null)` is called once; `close()` removes it without an answer.
 */
export function openStation(stage, { list, lives, free, touch, paint, done }) {
	const el = document.createElement('div');
	el.className = 'jt';
	el.setAttribute('role', 'dialog');
	el.setAttribute('aria-label', 'ایستگاه فضایی');
	const why = { first: 'اولین ارتقا مهمان ایستگاه است؛ یکی را بردار', flawless: 'مرحله را بدون ضربه رد کردی؛ این ارتقا مهمان ایستگاه است' }[free];
	const price = free ? '<em class="is-free">رایگان</em>' : '<em><i aria-hidden="true">♥</i> یک جان</em>';
	el.innerHTML = `<p class="jt-t">ایستگاه فضایی</p><p class="jt-s">${why || `هر ارتقا یک جان می‌گیرد؛ الان ${fa(lives)} جان داری`}</p>
		<div class="jt-row">${list.map((x) => `<button type="button" class="jt-card" data-gear="${x.id}"><canvas aria-hidden="true"></canvas><b>${x.name}</b><span>${x.say}</span>${price}</button>`).join('')}</div>
		<button type="button" class="jt-skip" data-gear="">بدون ارتقا ادامه می‌دهم</button>`;
	const fit = () => {
		// the stage is anything from a small landscape phone to a wide screen: one unit scales the whole board
		const u = Math.min(stage.clientWidth / 660, stage.clientHeight / 372);
		el.style.setProperty('--jt', Math.max(0.6, Math.min(1.7, u)).toFixed(3));
	};
	fit();
	stage.appendChild(el);
	const btns = [...el.querySelectorAll('button')];
	btns.forEach((b) => b.dataset.gear && paint(b.querySelector('canvas'), b.dataset.gear));
	const born = performance.now();
	let open = true;
	const close = () => {
		open = false;
		el.remove();
	};
	const choose = (b) => {
		// a finger or key that was still steering must not buy anything
		if (!open || performance.now() - born < 450) return;
		close();
		done(b.dataset.gear || null);
	};
	btns.forEach((b) => b.addEventListener('click', () => choose(b)));
	if (!touch) btns[0].focus({ preventScroll: true });
	return {
		el,
		fit,
		close,
		/** Arrow keys walk, digits choose; Enter and Space stay with the focused button. */
		key(e) {
			const digit = +(/^(?:Digit|Numpad)([1-9])$/.exec(e.code) || [])[1];
			const step = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[e.key];
			if (digit && btns[digit - 1] && digit <= list.length) choose(btns[digit - 1]);
			else if (step && !e.repeat) btns[(Math.max(0, btns.indexOf(document.activeElement)) + step + btns.length) % btns.length].focus({ preventScroll: true });
			if (step) e.preventDefault();
		},
	};
}
