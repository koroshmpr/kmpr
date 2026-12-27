/**
 * A page that was left open (installed app, a tab in the background) takes the newest version by itself when somebody comes back to it.
 * jsData.stamp = state of code and content when the page was made; /games/ver.json = the state now (inc/page-cache/serve.php, no WordPress).
 */
const mine = (window.jsData || {}).stamp;
const AWAY = 5 * 6e4;
let asked = Date.now();

/** Something here would be lost: a game or a room, a half-written form, an open window. */
const busy = () => {
	const shell = document.querySelector('[data-game-shell]');
	if ((shell && !['idle', 'loading', 'error'].includes(shell.dataset.state)) || /[?&]room=/.test(location.search)) return true;
	if (document.querySelector('dialog[open]')) return true;
	return [...document.querySelectorAll('input:not([type=hidden]):not([type=search]), textarea')].some((i) => i.value !== i.defaultValue && !['checkbox', 'radio'].includes(i.type));
};

/** One reload per version: a copy that is still old must not turn into a loop. */
export function reloadOnce(stamp) {
	try {
		if (sessionStorage.getItem('kmpr_fresh') === stamp) return false;
		sessionStorage.setItem('kmpr_fresh', stamp);
	} catch (e) {
		return false;
	}
	location.reload();
	return true;
}

async function look() {
	if (!mine || document.hidden || Date.now() - asked < AWAY || navigator.onLine === false) return;
	asked = Date.now();
	try {
		const { s } = await (await fetch('/games/ver.json', { cache: 'no-store', credentials: 'omit' })).json();
		if (s && s !== mine) {
			if (busy()) asked = 0; // looks again the next time somebody comes back
			else reloadOnce(s);
		}
	} catch (e) {
		/* no connection: the next time */
	}
}
export function watchFresh() {
	document.addEventListener('visibilitychange', look);
	window.addEventListener('pageshow', (e) => e.persisted && look());
}
