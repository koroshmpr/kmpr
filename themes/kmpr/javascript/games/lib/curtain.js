/**
 * The way from a card into a secret game: its picture leaves the card, grows into the middle of the screen, and the game appears
 * out of it. Nothing of the page behind may change before the curtain covers it (`covered`), and it goes only when the window of
 * the game stands over it (`off`). Styles: `.kc-cur` in tailwind/custom/motion.css.
 */
const GROW = 380, FADE = 260;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const seen = (r) => r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
const frame = () => new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); r(); }); }); // a hidden tab draws nothing

export function curtain(g, from) {
	const el = document.createElement('div');
	el.className = 'kc-cur';
	el.setAttribute('role', 'status');
	el.innerHTML = `<i class="kc-cur__bg"></i><span class="kc-cur__in"><span class="kc-cur__p">${g.art}</span><b>${g.title}</b><span class="kc-cur__d" aria-hidden="true"><i></i><i></i><i></i></span><span class="sr-only">دارد باز می‌شود…</span></span>`;
	document.body.append(el);
	const pic = el.querySelector('.kc-cur__p'), bg = el.querySelector('.kc-cur__bg'), a = from && from.getBoundingClientRect(), b = pic.getBoundingClientRect();
	const o = { duration: GROW, easing: 'cubic-bezier(0.22, 0.8, 0.2, 1)', fill: 'backwards' };
	let ready;
	if (a && seen(a) && !calm()) {
		const k = Math.min(a.width / b.width, a.height / b.height);
		ready = pic.animate([{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${k})` }, { transform: 'none' }], o);
		bg.animate([{ opacity: 0 }, { opacity: 1 }], { ...o, easing: 'ease-out' });
	} else ready = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out', fill: 'backwards' });
	const gone = () => { const f = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); setTimeout(() => el.remove(), 200); return f; };
	return {
		/** The page behind cannot be seen any more. */
		covered: Promise.race([ready.finished.catch(() => {}), new Promise((r) => setTimeout(r, GROW + 200))]),
		/** The game is on its way: wait until its window is there and has come in, then the curtain is not needed. */
		async off(open) {
			const end = Date.now() + 8000;
			while (!open() && Date.now() < end) await frame();
			if (!open()) return gone();
			await frame();
			await frame(); // its first picture is drawn: the fade starts now
			setTimeout(() => el.remove(), FADE + 80);
		},
		drop: gone,
	};
}
