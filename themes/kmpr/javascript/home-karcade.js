/**
 * Home — Karcade film (template-parts/home/games-video.php).
 * Loads only near the viewport, plays muted while visible, pauses off screen or when the player pauses it.
 * Reduced motion / data saver: nothing starts by itself. «پخش با صدا» starts the film from the beginning with sound.
 */
export default function initHomeKarcade() {
	const root = document.querySelector('[data-kf]');
	const video = root && root.querySelector('[data-kf-video]');
	if (!video) return;
	const $ = (s) => root.querySelector(s);
	const [toggle, sound, label, bar] = ['[data-kf-toggle]', '[data-kf-sound]', '[data-kf-label]', '[data-kf-bar]'].map($);
	const links = [...document.querySelectorAll('[data-kf-now] a[data-t]')].map((el) => ({ el, t: el.dataset.t.split('-').map(Number) }));
	const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
	let wanted = !calm; // the visitor's choice; scrolling away never changes it
	let visible = false;

	const load = () => {
		if (!video.src) video.src = video.dataset.src;
	};
	const play = () => {
		load();
		const p = video.play();
		if (p) p.catch(() => {
			// autoplay refused (low-power mode …): show the play button
			if (visible) { wanted = false; paint(); }
		});
	};
	const paint = () => {
		const on = !video.paused;
		root.classList.toggle('is-playing', on);
		root.classList.toggle('is-loud', !video.muted);
		toggle.setAttribute('aria-label', on ? 'توقف فیلم' : 'پخش فیلم');
		sound.setAttribute('aria-pressed', String(!video.muted));
		label.textContent = video.muted ? 'پخش با صدا' : 'بی‌صدا';
	};
	const sync = () => {
		if (visible && wanted) play();
		else video.pause();
	};

	toggle.addEventListener('click', () => {
		wanted = video.paused;
		sync();
	});
	sound.addEventListener('click', () => {
		if (video.muted) {
			load();
			video.muted = false;
			video.currentTime = 0;
			wanted = true;
			play();
		} else video.muted = true;
		paint();
	});
	['play', 'pause', 'volumechange'].forEach((e) => video.addEventListener(e, paint));
	video.addEventListener('timeupdate', () => {
		const t = video.currentTime;
		if (video.duration) bar.style.transform = `scaleX(${t / video.duration})`;
		links.forEach(({ el, t: [a, b] }) => el.classList.toggle('is-now', t >= a && t < b));
	});

	if (!('IntersectionObserver' in window)) return;
	new IntersectionObserver((es, io) => {
		if (!es.some((e) => e.isIntersecting)) return;
		io.disconnect();
		if (!calm) { video.preload = 'metadata'; load(); }
	}, { rootMargin: '300px 0px' }).observe(video);
	new IntersectionObserver((es) => {
		visible = es[es.length - 1].isIntersecting;
		sync();
	}, { threshold: 0.35 }).observe(video);
	document.addEventListener('visibilitychange', () => (document.hidden ? video.pause() : sync()));
}
