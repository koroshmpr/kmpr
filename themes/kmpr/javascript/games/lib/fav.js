/**
 * «بازی‌های من»: favourite games. localStorage `kmpr_fav` = { engine: ms * 2 + (1 = in, 0 = taken out) }.
 * The account keeps the larger number per key (accounts.php, sync.js), so the last change wins, removals too.
 * Any `<button data-fav="engine">` works by itself; `kmpr:fav` on window after every change.
 */
const KEY = 'kmpr_fav', TOLD = 'kmpr_fav_told';
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let mem = null; // storage blocked: until the page is left

function read() {
	if (mem) return mem;
	try {
		const o = JSON.parse(localStorage.getItem(KEY) || '{}');
		return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
	} catch (e) {
		return {};
	}
}
const val = (o, engine) => (Object.prototype.hasOwnProperty.call(o, engine) && Number(o[engine])) || 0;

export const isFav = (engine) => val(read(), engine) % 2 === 1;
/** Engines, newest first. */
export const favs = () => {
	const o = read();
	return Object.keys(o).filter((e) => val(o, e) % 2 === 1).sort((a, b) => val(o, b) - val(o, a));
};
export function toggleFav(engine) {
	const o = { ...read() }, was = val(o, engine), on = was % 2 !== 1;
	o[engine] = Math.max(Date.now(), Math.floor(was / 2) + 1) * 2 + (on ? 1 : 0); // later than the last change, also when that device's clock is ahead
	try {
		localStorage.setItem(KEY, JSON.stringify(o));
	} catch (e) {
		mem = o;
	}
	changed();
	return on;
}

export const HEART = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.300 4.300 12.700a4.900 4.900 0 0 1 0-7 4.950 4.950 0 0 1 7 0l.7.7.7-.7a4.950 4.950 0 0 1 7 0 4.900 4.900 0 0 1 0 7Z" stroke-width="2" stroke-linejoin="round"/></svg>';
const word = (on) => (on ? 'در بازی‌های من' : 'به بازی‌های من');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** A heart without words beside a game's name. */
export const favButton = (engine, title) => `<button type="button" class="fav" data-fav="${esc(engine)}" data-fav-of="${esc(title)}" aria-pressed="${isFav(engine)}" aria-label="${esc(title)}، ${word(isFav(engine))}">${HEART}</button>`;

function paint() {
	document.querySelectorAll('[data-fav]').forEach((b) => {
		const on = isFav(b.dataset.fav), t = b.querySelector('[data-fav-t]');
		b.setAttribute('aria-pressed', String(on));
		if (t) t.textContent = word(on);
		else b.setAttribute('aria-label', `${b.dataset.favOf}، ${word(on)}`);
	});
}
const changed = () => {
	window.dispatchEvent(new CustomEvent('kmpr:fav')); // the lists first, then every button
	paint();
};

/** Once on this device: where the game went. */
function tell(url) {
	try {
		if (localStorage.getItem(TOLD)) return;
		localStorage.setItem(TOLD, '1');
	} catch (e) {
		return;
	}
	const p = document.createElement('p');
	p.className = 'fav-say';
	p.setAttribute('role', 'status');
	document.body.append(p);
	requestAnimationFrame(() => (p.innerHTML = `<span>این بازی حالا بالای پروفایلت است.</span><a href="${esc(url)}">ببین</a>`));
	const out = () => {
		if (p.matches(':hover, :focus-within')) return void setTimeout(out, 1500);
		p.classList.add('is-out');
		setTimeout(() => p.remove(), 250);
	};
	setTimeout(out, 7000);
}

document.addEventListener('click', (e) => {
	const b = e.target.closest('[data-fav]');
	if (!b) return;
	const on = toggleFav(b.dataset.fav), s = b.isConnected && b.querySelector('svg');
	if (s && s.animate && !calm()) {
		s.animate(on ? [{ transform: 'scale(0.6)' }, { transform: 'scale(1.35)', offset: 0.45 }, { transform: 'none' }] : [{ transform: 'scale(1)' }, { transform: 'scale(0.75)' }, { transform: 'none' }], { duration: on ? 420 : 220, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
	}
	if (on && b.dataset.favMe) tell(b.dataset.favMe);
});
window.addEventListener('storage', (e) => (e.key === KEY || e.key === null) && changed());
window.addEventListener('kmpr:profile-reload', changed); // the account brought news
window.addEventListener('pageshow', (e) => e.persisted && changed());
paint();
