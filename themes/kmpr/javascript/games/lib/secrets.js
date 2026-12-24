/**
 * Secret games. None is shown or hinted at until its achievement is earned somewhere on the site; from then on it has a card
 * in the poster wall. A new one: add it to LIST (in the order they should be found) and call unlock(id) where it is earned.
 */
import { api } from './api.js';
import { store } from './store.js';
import { fa, h } from './util.js';

const KEY = 'kmpr_secrets';
const face = (f) => `<svg viewBox="0 0 10 10" aria-hidden="true"><use href="#kc-gapo-${f}"/></svg>`;
const LIST = [
	{
		id: 'guard',
		title: 'بادیگارد بیبو',
		line: 'خیلی اذیتش کردی، حالا مراقبش باش',
		ach: 'روحیهٔ زخمی',
		why: 'آن‌قدر بیبو را اذیت کردی که روحیه‌اش آسیب دید. از این به بعد خودت باید مراقبش باشی.',
		go: 'مراقبش می‌شوم',
		best: 'kmpr_gapo_guard',
		face: 'e',
		load: () => import('../secret/gapo-guard.js'),
		// a street at night, rain, and an umbrella over him
		art: `<svg class="kc-secret__art" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true"><path fill="#1b2a6b" d="M0 0h160v100H0z"/><path fill="#24378a" d="M0 34h18v50H0zM22 20h20v64H22zM46 42h16v42H46zM66 26h22v58H66zM92 38h18v46H92zM114 16h20v68h-20zM138 32h22v52h-22z"/><path fill="#f5a524" d="M26 26h4v4h-4zM34 34h4v4h-4zM72 32h4v4h-4zM80 48h4v4h-4zM118 24h4v4h-4zM126 40h4v4h-4zM6 42h4v4H6z"/><path fill="#8fb4ff" d="M8 8h1v8H8zM20 58h1v8h-1zM50 12h1v8h-1zM88 10h1v8h-1zM104 24h1v8h-1zM146 10h1v8h-1zM152 60h1v8h-1zM98 62h1v8h-1z"/><path fill="#05070f" d="M0 84h160v16H0z"/><path fill="#38e0c8" d="M0 84h160v2H0z"/><path fill="#05070f" d="M18 40h42v3H18zM22 36h34v4H22zM28 32h22v4H28zM38 28h3v4h-3z"/><path fill="#f5a524" d="M20 38h38v3H20zM24 35h30v3H24zM30 33h18v2H30z"/><path fill="#fff" d="M29 36h4v5h-4zM45 36h4v5h-4z"/><path fill="#05070f" d="M38 41h2v14h-2z"/><svg x="25" y="54" width="30" height="30" viewBox="0 0 10 10"><use href="#kc-gapo-e"/></svg></svg>`,
	},
];

const read = () => {
	try {
		const a = JSON.parse(localStorage.getItem(KEY) || '[]');
		if (localStorage.getItem('kmpr_gapo_found') === '1' && !a.includes('guard')) a.push('guard'); // key of the first test version
		return a;
	} catch (e) { return []; }
};
export const has = (id) => read().includes(id);

/** Tells the owner's panel (inc/games-secrets.php). Never waited for; a find that could not be sent is sent on the next visit. */
const SENT = 'kmpr_secrets_sent';
const sent = () => { try { return JSON.parse(localStorage.getItem(SENT) || '[]'); } catch (e) { return []; } };
async function note(id, ev, more) {
	try {
		const r = await api.secret({ id, ev, player_id: store.player.id, nickname: store.player.nickname || '', ...more });
		if (r.ok && !sent().includes(id)) localStorage.setItem(SENT, JSON.stringify([...sent(), id]));
	} catch (e) { /* offline or private mode */ }
}

/** Opens a secret game; the music of the hub waits outside. Resolves when it is closed. */
let open = false;
export async function play(id) {
	const g = LIST.find((x) => x.id === id), hush = (on) => dispatchEvent(new CustomEvent('kmpr:hub-hush', { detail: on }));
	if (!g || open) return;
	open = true;
	hush(true);
	try {
		const m = await g.load();
		note(id, 'play');
		await new Promise((done, no) => m.open({ onClose: done, report: (r) => note(id, 'end', r) }).catch(no));
	} catch (e) { /* offline: the card stays, the next click tries again */ }
	open = false;
	hush(false);
}

/** Its own place under the running board, where he walks: a street at night with him in it. */
function box(g) {
	const board = document.querySelector('.kc-board');
	if (!board || document.querySelector(`[data-secret-box="${g.id}"]`)) return;
	const el = h(`<button type="button" class="kc-sbox" data-secret-box="${g.id}"><span class="kc-sbox__sky" aria-hidden="true"><i></i><i></i></span><span class="kc-sbox__me" aria-hidden="true">${face('h')}<svg viewBox="0 0 10 10" shape-rendering="crispEdges"><path fill="#38e0c8" d="M1 9h2v1H1zM6 9h2v1H6z"/><path fill="#05070f" d="M1 2h2v2H1zM0 4h4v3H0z"/><path fill="#f5a524" d="M1 4h2v3H1z"/></svg></span><span class="kc-sbox__t"><small>بازی مخفی تو</small><b>${g.title}</b><span>${g.line}</span></span><span class="kc-sbox__go"><em data-best hidden></em><span class="kc-btn kc-btn--p">بازی کن</span></span></button>`);
	el.addEventListener('click', () => play(g.id).then(score));
	const score = () => {
		let n = 0;
		try { n = Number(localStorage.getItem(g.best)) || 0; } catch (e) { /* private mode */ }
		const b = el.querySelector('[data-best]');
		b.hidden = !n;
		b.textContent = `رکورد تو: ${fa(n)}`;
	};
	score();
	board.after(el);
}

/** Puts the card of a found game into the wall, and its box under the board. */
function card(g) {
	box(g);
	const wall = document.querySelector('.kc-flow .kc-wall');
	if (!wall || wall.querySelector(`[data-secret="${g.id}"]`)) return;
	const li = h(`<li class="kc-wall__item" data-cats="secret" hidden><button type="button" class="kc-card kc-card--wall kc-secret" data-secret="${g.id}"><span class="kc-card__im">${g.art}<span class="kc-secret__t"><b>${g.title}</b><small>${g.line}</small></span><span class="kc-secret__tag">مخفی</span><span class="kc-card__play" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24"><path d="M7 4v16l13-8z" fill="currentColor"/></svg></span></span></button></li>`);
	li.firstElementChild.addEventListener('click', () => play(g.id));
	wall.insertBefore(li, wall.children[1] || null);
	li.hidden = false; // a change the light line notices
	dispatchEvent(new Event('kmpr:wall-changed'));
}

/** The achievement is earned: tells the story once, then goes into the game if the player wants. */
export async function unlock(id) {
	const g = LIST.find((x) => x.id === id);
	if (!g) return;
	if (has(id)) return play(id);
	try { localStorage.setItem(KEY, JSON.stringify([...read(), id])); } catch (e) { /* private mode: open until the page is left */ }
	card(g);
	note(id, 'open');
	const d = h(`<dialog class="kc-found" dir="rtl" aria-labelledby="kc-found-t"><div class="kc-found__top"><span class="kc-found__f">${face(g.face)}</span></div><div class="kc-found__b"><p class="kc-found__k">دستاورد مخفی: ${g.ach}</p><h2 id="kc-found-t">${g.title}</h2><p>${g.why}</p><p class="kc-found__n">از حالا بین بقیهٔ بازی‌هاست.</p><div><button type="button" class="kc-btn kc-btn--p" data-go>${g.go}</button><button type="button" class="kc-btn kc-btn--g" data-no>بعداً</button></div></div></dialog>`);
	document.body.append(d);
	d.showModal();
	const yes = await new Promise((r) => {
		d.querySelector('[data-go]').onclick = () => r(true);
		d.querySelector('[data-no]').onclick = () => r(false);
		d.addEventListener('close', () => r(false));
	});
	d.close();
	d.remove();
	if (yes) await play(id);
}

/** Cards of what was found on earlier visits; after the filter, which counts them. */
export const secrets = () => LIST.filter((g) => has(g.id)).forEach((g) => {
	card(g);
	if (!sent().includes(g.id)) note(g.id, 'open');
});
