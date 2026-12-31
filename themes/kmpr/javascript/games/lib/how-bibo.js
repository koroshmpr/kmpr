/**
 * «بیبو» tells the rules (template-parts/games/how-bibo.php): he hops from step to step and mumbles in his own language beside
 * each one. In the guide window the steps come up as he gets to them, on the page they are simply there. A tap on a step calls him
 * back to it. What the mumbling means is not said (BIBO-STORY.md). Only transform and opacity; still for reduced motion.
 */
import { PHRASE, syllables } from './gapo-tongue.js';
import { reducedMotion } from './util.js';
import { voice } from './voice.js';

const TALK = ['like', 'found', 'dodge', 'dance', 'tune', 'yum'], GAP = 720;

function tell(ol) {
	const me = ol.querySelector('.hb__me'), steps = [...ol.querySelectorAll('[data-hb-step]')], calm = reducedMotion();
	let y = 0, turn = 0, timers = [], k = 0;
	const later = (fn, ms) => timers.push(setTimeout(fn, ms));
	const quiet = () => {
		timers.forEach(clearTimeout);
		timers = [];
		me.classList.remove('is-talk');
	};
	const say = (loud) => {
		const [mood, words] = PHRASE[TALK[k++ % TALK.length]][0];
		if (loud) voice((f) => f.say(syllables(words).slice(0, 4), { mood, vol: 0.2 }));
		me.classList.add('is-talk');
		later(() => me.classList.remove('is-talk'), 460);
	};
	const go = (i, loud) => {
		const from = y, el = steps[i];
		y = el.offsetTop + 2;
		steps.forEach((s, n) => s.classList.toggle('is-now', n === i));
		el.classList.remove('is-wait');
		me.style.transform = `translateY(${y}px)`;
		if (!calm) me.animate(
			from === y
				? [{ transform: `translateY(${y}px)` }, { transform: `translateY(${y - 9}px)` }, { transform: `translateY(${y}px)` }]
				: [{ transform: `translateY(${from}px)` }, { transform: `translate(4px, ${(from + y) / 2 - 10}px)`, offset: 0.55 }, { transform: `translateY(${y}px) scale(1.12, 0.86)`, offset: 0.85 }, { transform: `translateY(${y}px)` }],
			{ duration: 300, easing: 'ease-out' }
		);
		say(loud);
	};
	const start = (loud, hide) => {
		quiet();
		const t = ++turn;
		if (calm) return void go(0, false);
		y = 0;
		steps.forEach((s, i) => s.classList.toggle('is-wait', hide && i > 0));
		steps.forEach((_, i) => later(() => t === turn && go(i, loud), 180 + i * GAP));
	};
	ol.addEventListener('click', (e) => {
		const i = steps.indexOf(e.target.closest('[data-hb-step]'));
		if (i < 0) return;
		quiet();
		turn++;
		steps.forEach((s) => s.classList.remove('is-wait'));
		go(i, true);
	});
	return { start, stop: () => { turn++; quiet(); steps.forEach((s) => s.classList.remove('is-wait')); } };
}

export function howBibo() {
	document.querySelectorAll('[data-how-bibo]').forEach((ol) => {
		const pop = ol.closest('[popover]'), he = tell(ol);
		if (pop) return void pop.addEventListener('toggle', (e) => {
			if (e.newState !== 'open') return he.stop();
			pop.scrollTop = 0;
			he.start(true, true);
		});
		const io = new IntersectionObserver((es) => {
			if (!es[0].isIntersecting) return;
			io.disconnect();
			he.start(false, false);
		}, { rootMargin: '0px 0px -35% 0px' });
		io.observe(ol);
	});
}
