/**
 * The poster beside «بازی بعدی را تو بگو»: the name being typed becomes the title of a game card, the way of playing sets its
 * colour, and «بیبو» lives on top of the card and plays pranks: he borrows the last letter of the TITLE ON THE CARD (never of
 * the field), hides while you write how to reach you, and eats the card when it is sent. He is silent unless you touch him.
 */
import { dancer, music } from './gapo-dance.js';
import { bubble } from './gapo.js';

const any = (a) => a[Math.floor(Math.random() * a.length)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZE = 52;

export function askStage(sec) {
	const stage = sec && sec.querySelector('[data-ask-stage]'), form = sec && sec.querySelector('[data-suggest]');
	if (!stage || !form) return;
	const $ = (s) => stage.querySelector(s), card = $('[data-ask-card]'), name = $('[data-ask-name]'), how = $('[data-ask-how]'), loot = $('[data-ask-loot]');
	const bibo = $('[data-ask-bibo]'), px = bibo.querySelector('.kc-px'), say = $('[data-ask-say]'), track = bibo.parentElement;
	const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, title = form.elements.title;
	let x = 12, dir = 1, busy = false, seen = false, text = '', robbed = '', idle = 0, shy = false, sayT = 0;

	const face = (f, joy = false) => { px.dataset.face = f; px.toggleAttribute('data-joy', joy); };
	const anim = (el, frames, ms, easing = 'ease-out') => (calm ? Promise.resolve() : el.animate(frames, { duration: ms, easing }).finished.catch(() => {}));
	const at = (a, y = 0) => ({ transform: `translate(${a}px,${y}px)` });
	const put = (y = 0) => { bibo.style.transform = at(x, y).transform; };
	const room = () => Math.max(0, track.clientWidth - SIZE);
	const look = () => { px.style.transform = `scaleX(${dir})`; };
	const front = (f, joy) => { px.style.transform = 'none'; face(f, joy); };
	const talk = (k, loud) => {
		clearTimeout(sayT);
		const ms = bubble(say, k, loud);
		say.style.transform = `translateX(${Math.max(0, Math.min(track.clientWidth - say.offsetWidth, x + SIZE / 2 - say.offsetWidth / 2))}px)`;
		say.style.setProperty('--tail', `${x + SIZE / 2 - new DOMMatrixReadOnly(getComputedStyle(say).transform).m41}px`);
		sayT = setTimeout(() => (say.hidden = true), ms + 1300);
	};
	const paint = (t) => {
		name.textContent = t || 'اسمش با تو';
		name.style.setProperty('--n', Math.max(7, Math.min(24, [...(t || 'اسمش با تو')].length)));
		card.classList.toggle('is-empty', !t);
	};
	const walk = async (to, speed = 90) => {
		to = Math.max(0, Math.min(room(), to));
		if (Math.abs(to - x) < 4) return;
		dir = to > x ? 1 : -1;
		look();
		face('walk');
		const from = x;
		x = to;
		put();
		await anim(bibo, [at(from), at(to)], (Math.abs(to - from) / speed) * 1000, 'linear');
	};
	const hop = (y = -14, ms = 260) => anim(bibo, [at(x), at(x, y), at(x)], ms);
	/** One thing at a time; what comes in between is dropped. */
	const act = async (fn) => {
		if (busy) return;
		busy = true;
		try { await fn(); } finally { busy = false; idle = Date.now(); }
	};

	const rob = () => act(async () => {
		const letters = [...text];
		robbed = text;
		await walk(0, 240); // the end of a Persian word is on the left
		face('open');
		loot.textContent = letters.pop();
		loot.hidden = false;
		paint(letters.join(''));
		await hop(-18, 220);
		await walk(room(), 260);
		front('front');
		talk('rob');
		await wait(1500);
		await walk(0, 170);
		await hop(-10, 200);
		loot.hidden = true;
		paint(text);
		front('angry');
		await wait(600);
	});
	/** With the hub's music on he dances on the card. */
	const dance = dancer({ el: bibo, px, face, get: () => x, set: (v) => { x = v; put(shy ? SIZE * 0.72 : 0); }, room });
	const freed = async () => { dance.stop(); for (let i = 0; busy && i < 80; i++) await wait(30); };
	addEventListener('kmpr:hub-music', ({ detail: d }) => {
		dance.stop();
		if (seen && !d.on && d.user) freed().then(() => act(async () => { front('angry'); talk('mute'); await wait(1600); front('front'); }));
	});
	const PRANK = [
		async () => { await walk(Math.random() * room()); front('front'); await wait(900); },
		async () => { front('angry'); for (let i = 0; i < 3; i++) await anim(card, [{ translate: '0 0' }, { translate: '0 5px' }, { translate: '0 0' }], 190); await wait(400); },
		async () => { await walk(Math.random() * room()); for (let i = 0; i < 3; i++) await anim(px, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(-1)' }, { transform: 'scaleX(1)' }], 200, 'linear'); front('dizzy'); await wait(900); },
		async () => { await walk(dir > 0 ? room() : 0); front('front'); talk('bored'); await wait(1800); },
	];
	const tick = () => {
		if (!seen || busy || shy || calm || form.parentNode !== sec) return;
		const typing = Date.now() - idle < 1800;
		if (!typing && [...text].length > 2 && text !== robbed) { dance.stop(); rob(); }
		else if (music.on && !typing) act(() => dance.move());
		else if (Date.now() - idle > 3200) act(any(PRANK));
	};
	title.addEventListener('input', () => {
		text = title.value.trim();
		idle = Date.now();
		if (loot.hidden) paint(text);
		if (!busy) { front('open'); hop(-7, 130); clearTimeout(title.t); title.t = setTimeout(() => !busy && front('front'), 160); }
	});
	form.addEventListener('change', (e) => {
		if (e.target.name !== 'mode') return;
		stage.dataset.mode = e.target.value;
		how.textContent = e.target.nextElementSibling.textContent;
		act(async () => { front('front'); await hop(-26, 380); });
	});
	// how to reach you is none of his business: down behind the card, one eye over the edge
	const contact = form.elements.contact;
	contact.addEventListener('focus', () => { shy = true; dance.stop(); front('front'); put(SIZE * 0.72); anim(bibo, [at(x), at(x, SIZE * 0.72)], 220); });
	contact.addEventListener('blur', () => { shy = false; put(); anim(bibo, [at(x, SIZE * 0.72), at(x, -10), at(x)], 300); idle = Date.now(); });
	form.addEventListener('submit', () => { if (title.value.trim().length < 2) act(async () => { front('angry'); talk('glare'); await wait(1200); }); });
	bibo.addEventListener('click', () => freed().then(() => act(async () => {
		const k = any(['glare', 'bite', 'dodge', 'spin']);
		front(k === 'glare' ? 'angry' : k === 'spin' ? 'dizzy' : 'open');
		talk(k, true);
		await hop(-30, 420);
		await wait(900);
	})));
	// sent: he eats the card, and a blank one comes up
	new MutationObserver(async () => {
		if (!sec.querySelector('.fbx-done')) { text = robbed = ''; paint(''); how.textContent = 'چندنفره؟'; stage.dataset.mode = ''; card.classList.remove('is-eaten'); return; }
		while (busy) await wait(120);
		act(async () => {
			front('open');
			await anim(px, [{ transform: 'none' }, { transform: 'translateY(-12px)' }, { transform: 'none' }], 420);
			card.classList.add('is-eaten');
			front('front', true);
			talk('ate', true);
			await wait(1500);
			paint((text = ''));
			name.textContent = 'بعدی چی؟';
			card.classList.remove('is-eaten');
		});
	}).observe(sec, { childList: true });
	new IntersectionObserver((e) => (seen = e[0].isIntersecting)).observe(stage);
	setInterval(tick, 120);
	front('front');
	put();
	paint('');
}
