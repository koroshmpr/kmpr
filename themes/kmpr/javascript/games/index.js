/**
 * KMPR Arcade entry. The core (shell, hub, app layer) is one file; one engine or one page module comes beside it.
 * inc/games-pwa.php preloads exactly those files, so nothing waits for another file to name it.
 */
import { loaderHTML, initPwa, ENGINE_LOADERS, createShell, initHub, initFeedback } from './core.js';

const boot = () => {
	const has = (sel) => document.querySelector(sel);
	const shells = document.querySelectorAll('[data-game-shell]');
	shells.forEach((el) => {
		const f = el.querySelector('[data-frame]');
		if (f && !f.querySelector('.kl')) f.insertAdjacentHTML('beforeend', loaderHTML());
		if (ENGINE_LOADERS[el.dataset.engine]) ENGINE_LOADERS[el.dataset.engine]().catch(() => {});
	});
	initPwa(); // service worker, install prompt, app bar, prefetch, page loader
	shells.forEach((el) => createShell(el));
	if (has('[data-me]')) import('./profile.js').then(({ initProfile }) => initProfile());
	if (has('[data-ranks]')) import('./ranks.js').then(({ initRanks }) => initRanks());
	if (has('[data-fbx], [data-suggest]')) initFeedback();
	if (has('[data-bibo-world]')) import('./bibo-world.js').then(({ initWorld }) => initWorld());
	if (has('[data-arcade-hub], [data-game-best], [data-arcade-profile], [data-gh]')) initHub();
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
