/**
 * Reactions of an online match: six faces of «بیبو» that the others see for a moment beside your picture.
 * Few on purpose: one per GAP seconds and MAX in a match (the server counts too), and whoever wants quiet switches them off
 * for good: then nothing is shown or heard.
 *
 * const rx = reactions({ api, stage, side: (mine, seat) => element with the picture, room: () => ui.room });
 * rx.button → put it beside my picture · createMatchUI({ onReact: rx.on }) · rx.show(bool) · rx.destroy()
 * Server: handler flag `react` (inc/games-online.php); the drawings: template-parts/games/gapo-symbols.php (player.php prints them).
 */
import { h } from './util.js';

const GAP = 8; // KMPR_RE_GAP
const MAX = 10; // KMPR_RE_MAX
const KEY = 'kmpr_reactions'; // '0' = off
const tear = '<path class="rx-tear" fill="#7fd4ff" d="M1.6 7h1v1.4h-1z"/>';
const stars = '<path class="rx-star" fill="#ffd23f" d="M-.6 .6h.8v-.8h.8v.8h.8v.8h-.8v.8h-.8v-.8h-.8z"/><path class="rx-star is-b" fill="#ffd23f" d="M8.6 .2h.7v-.7h.7v.7h.7v.7h-.7v.7h-.7v-.7h-.7z"/>';
const zed = '<path class="rx-z" fill="#fff" d="M7.4 -1.4h2v.5l-1.1 1h1.1v.5h-2v-.5l1.1-1h-1.1z"/>';
/** key → [symbol, name, extra drawing] */
export const FACES = {
	laugh: ['i', 'خنده', ''],
	bravo: ['c', 'آفرین', stars],
	wow: ['l', 'وای!', ''],
	sad: ['m', 'حیف شد', tear],
	sly: ['j', 'دیدی؟', ''],
	sleepy: ['sleep', 'خوابم برد', zed],
};
const draw = (k) => `<svg class="rx-face rx-${k}" viewBox="-1 -1.5 12 12.5" aria-hidden="true"><g><use href="#kc-gapo-${FACES[k][0]}" width="10" height="10"/>${FACES[k][2]}</g></svg>`;
/** The player's own switch, for every match; also on «پروفایل من» (profile.js). */
export const reactionsOn = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } };
export const setReactions = (on) => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* private mode: for this page only */ } };

export function reactions({ api, stage, side, room }) {
	let off = !reactionsOn();
	let seen = null; // per seat: time of the newest one
	let mine = [0, 0]; // when (this clock), how many
	let timer = 0;
	let busy = false;
	const button = h(`<button type="button" class="rx-btn" data-rx aria-haspopup="true" aria-expanded="false" aria-label="ری‌اکشن" hidden><svg viewBox="-1 -1.5 12 12.5" aria-hidden="true"><use href="#kc-gapo-i" width="10" height="10"/></svg><i></i></button>`);
	const tray = h(`<div class="rx-tray" role="group" aria-label="ری‌اکشن‌ها" hidden>
		<div class="rx-list">${Object.keys(FACES).map((k) => `<button type="button" data-rx-k="${k}" aria-label="${FACES[k][1]}" title="${FACES[k][1]}">${draw(k)}</button>`).join('')}</div>
		<p class="rx-note" data-rx-note aria-live="polite"></p>
		<button type="button" class="rx-sw" role="switch" data-rx-sw><span>ری‌اکشن‌ها</span><i></i></button>
	</div>`);
	const note = tray.querySelector('[data-rx-note]');
	const wait = () => Math.max(0, GAP - (Date.now() - mine[0]) / 1000);
	const paint = () => {
		const rest = wait();
		const none = mine[1] >= MAX;
		button.classList.toggle('is-off', off);
		button.classList.toggle('is-rest', !off && (rest > 0 || none));
		tray.classList.toggle('is-off', off);
		tray.querySelector('[data-rx-sw]').setAttribute('aria-checked', String(!off));
		tray.querySelectorAll('[data-rx-k]').forEach((b) => (b.disabled = off || rest > 0 || none));
		note.textContent = off ? 'خاموش است؛ نه می‌بینی و نه می‌فرستی.' : none ? 'برای این بازی بس است.' : rest > 0 ? 'چند لحظه صبر کن…' : '';
		note.hidden = !note.textContent;
		clearTimeout(timer);
		if (rest > 0 && !none) timer = setTimeout(paint, rest * 1000 + 60);
	};
	/** A phone on its side has a narrow column with no room above it: the tray opens downwards then and moves inside the screen. */
	const place = () => {
		tray.classList.remove('is-down');
		tray.style.translate = '';
		tray.style.animation = 'none'; // measured where it ends, not where its entrance starts
		if (tray.getBoundingClientRect().top < 4) tray.classList.add('is-down');
		const r = tray.getBoundingClientRect(), w = document.documentElement.clientWidth;
		const x = r.left < 6 ? 6 - r.left : r.right > w - 6 ? w - 6 - r.right : 0, y = Math.min(0, window.innerHeight - 6 - r.bottom);
		if (x || y) tray.style.translate = `${x}px ${y}px`;
		tray.style.animation = '';
	};
	const open = (on) => {
		if (on === !tray.hidden) return;
		if (on) paint();
		else if (tray.contains(document.activeElement)) button.focus({ preventScroll: true });
		tray.hidden = !on;
		button.setAttribute('aria-expanded', String(on));
		if (on) place();
	};
	const bubble = (k, own, seat) => {
		const at = side(own, seat);
		if (!at || !FACES[k]) return;
		at.querySelectorAll('.rx-say').forEach((x) => x.remove());
		const el = h(`<span class="rx-say${own ? ' is-own' : ''}" role="img" aria-label="${FACES[k][1]}">${draw(k)}</span>`);
		at.appendChild(el);
		setTimeout(() => el.classList.add('is-gone'), 2500);
		setTimeout(() => el.remove(), 2850);
		if (!own) api.sfx([['sine', 520, 700, 0.09, 0.05, 0], ['sine', 700, 880, 0.1, 0.04, 0.08]]);
	};
	const send = async (k) => {
		if (busy || off || wait() > 0 || mine[1] >= MAX || !room()) return;
		busy = true;
		open(false);
		const was = mine;
		mine = [Date.now(), mine[1] + 1];
		paint();
		bubble(k, true);
		const res = await room().react(k);
		busy = false;
		if (!res || (!res.ok && res.code !== 'rate')) {
			mine = was; // it did not get there
			paint();
		}
	};
	const onTap = (e) => {
		if (button.contains(e.target)) return open(tray.hidden);
		if (tray.hidden) return;
		const b = e.target.closest('[data-rx-k]');
		if (b) return send(b.dataset.rxK);
		if (e.target.closest('[data-rx-sw]')) {
			off = !off;
			setReactions(!off);
			if (off) stage.querySelectorAll('.rx-say').forEach((x) => x.remove());
			return paint();
		}
		if (!tray.contains(e.target)) open(false);
	};
	const onKey = (e) => {
		if (e.key !== 'Escape' || tray.hidden) return;
		e.stopPropagation();
		open(false);
	};
	stage.addEventListener('click', onTap);
	stage.addEventListener('keydown', onKey, true);
	paint();
	return {
		button,
		tray,
		/** every answer of the server: re = [[key, time, count] | null, …] */
		on(re, now, seat) {
			const first = !seen;
			seen = seen || [];
			re.forEach((r, s) => {
				const t = r ? r[1] : 0;
				if (s === seat) {
					// a reload, or a new match: how many are left
					if (first && r) mine = [Date.now() - (now - t) * 1000, r[2]];
					else if (!busy && !r && mine[1]) mine = [0, 0];
					if (first) paint();
				} else if (r && t > (seen[s] || 0) && !off && now - t < 6) bubble(r[0], false, s);
				seen[s] = t;
			});
		},
		show(on) {
			button.hidden = !on;
			if (!on) open(false);
		},
		destroy() {
			clearTimeout(timer);
			stage.removeEventListener('click', onTap);
			stage.removeEventListener('keydown', onKey, true);
		},
	};
}
