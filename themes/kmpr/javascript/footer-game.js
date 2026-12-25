/**
 * Footer card of the game center: a different game on every page. The picture is asked for only when the footer comes near;
 * the page itself is cached, so the choice is made here. Without scripts the card simply leads to the game center.
 */
const KEY = 'kmpr_kf_seen';

export default function initFooterGame() {
	const card = document.querySelector('[data-kf-game]');
	if (!card || !('IntersectionObserver' in window)) return;
	const io = new IntersectionObserver((en) => {
		if (!en.some((e) => e.isIntersecting)) return;
		io.disconnect();
		let pool = [], seen = [];
		try { pool = JSON.parse(card.dataset.kfGame) || []; } catch (e) { return; }
		try { seen = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { /* private window */ }
		const rest = pool.filter((g) => !seen.includes(g[2]) && g[2] !== location.pathname), from = rest.length ? rest : pool;
		const g = from[Math.floor(Math.random() * from.length)];
		if (!g) return;
		const img = new Image();
		img.alt = '';
		img.decoding = 'async';
		img.className = 'kf-game__img';
		img.onload = () => {
			card.querySelector('[data-kf-art]').append(img);
			card.querySelector('[data-kf-title]').textContent = g[1];
			card.querySelector('[data-kf-go]').textContent = 'همین را بازی کن';
			card.setAttribute('aria-label', `بازی ${g[1]}`);
			card.href = g[2];
			try { localStorage.setItem(KEY, JSON.stringify([...seen.filter((x) => x !== g[2]), g[2]].slice(-30))); } catch (e) { /* private window */ }
		};
		img.src = g[0];
	}, { rootMargin: '350px 0px' });
	io.observe(card);
}
