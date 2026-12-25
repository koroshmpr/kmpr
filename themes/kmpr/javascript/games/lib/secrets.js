/**
 * Secret games. None is shown or hinted at until its achievement is earned somewhere on the site; from then on it has a card
 * in the poster wall. A new one: add it to LIST (in the order they should be found) and call unlock(id) where it is earned.
 */
import { api } from './api.js';
import { going } from './going.js';
import { store } from './store.js';
import { fa, h } from './util.js';

const KEY = 'kmpr_secrets';
const face = (f) => `<svg viewBox="0 0 10 10" aria-hidden="true"><use href="#kc-gapo-${f}"/></svg>`;
/** His past and his house (/games/bibo/): off until both are published. */
export const WORLD = true;
export const LIST = [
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
	{
		id: 'dream',
		title: 'خواب بیبو',
		line: 'هیچ‌چیز سر جایش نیست',
		ach: 'پاورچین',
		why: 'پنج مرحله مراقبش بودی و بالاخره با خیال راحت خوابش برد. آن‌قدر آرام دست زدی که بیدار نشد؛ حالا توی خوابش هستی.',
		go: 'برویم تو',
		best: 'kmpr_gapo_dream',
		unit: 'ستاره‌هایت',
		face: 'sleep',
		load: () => import('../secret/gapo-dream.js'),
		// a room turned on its side, a moon, and him asleep on the wall
		art: `<svg class="kc-secret__art" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true"><path fill="#2b1a55" d="M0 0h160v100H0z"/><path fill="#3a2470" d="M0 60h160v40H0z"/><path fill="#fff" d="M14 12h2v2h-2zM52 20h2v2h-2zM96 10h2v2h-2zM144 40h2v2h-2zM22 48h2v2h-2zM84 34h1v1h-1zM66 8h1v1h-1zM8 30h1v1H8zM150 14h1v1h-1z"/><path transform="translate(-66 -2)" fill="#ffe1a0" d="M118 10h14v2h4v2h2v4h2v12h-2v4h-2v2h-4v2h-14v-2h-4v-2h8v-2h4v-4h2V18h-2v-4h-4v-2h-8v-2h4z"/><path fill="#05070f" d="M14 78h62v22H14zM14 40h8v38h-8z"/><path fill="#8f7bff" d="M22 78h54v3H22zM22 44h3v34h-3z"/><path fill="#fff" d="M52 70h20v8H52z"/><path fill="#c9bcff" d="M52 76h20v2H52z"/><svg x="25" y="44" width="30" height="30" viewBox="0 0 10 10"><use href="#kc-gapo-sleep" transform="rotate(90 5 5)"/></svg></svg>`,
	},
	...(WORLD ? [{
		id: 'origin',
		title: 'شبی که سیب فرار کرد',
		line: 'همان شبی که همه‌چیز عوض شد',
		ach: 'یادش آمد',
		why: 'وقتی از خواب پرید، یک لحظه گذشته‌اش یادش آمد: یک دستگاه بازی قدیمی، یک مار، و یک سیب قرمز. می‌خواهی ببینی؟',
		go: 'نشانم بده',
		face: 'c',
		story: true, // no box, no score: its place is his own house
		load: () => import('../secret/gapo-origin.js'),
		art: `<svg class="kc-secret__art" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true"><path fill="#081410" d="M0 0h160v100H0z"/><path fill="#0d2018" d="M0 0h10v10H0zM20 0h10v10H20zM40 0h10v10H40zM10 10h10v10H10zM30 10h10v10H30zM50 10h10v10H50zM0 20h10v10H0zM20 20h10v10H20zM40 20h10v10H40zM10 30h10v10H10zM30 30h10v10H30zM0 40h10v10H0zM20 40h10v10H20zM40 40h10v10H40zM10 70h10v10H10zM30 70h10v10H30zM50 70h10v10H50zM0 80h10v10H0zM20 80h10v10H20zM40 80h10v10H40zM60 80h10v10H60z"/><path fill="#44b858" d="M0 54h10v12H0z"/><path fill="#58d66a" d="M10 54h12v12H10z"/><path fill="#8cf59a" d="M22 54h12v12H22z"/><path fill="#05070f" d="M30 56h2v2h-2zM30 62h2v2h-2z"/><svg x="46" y="44" width="24" height="24" viewBox="0 0 10 10"><path fill="#38e0c8" d="M4 0h2v2H4z"/><path fill="#ff4d5a" d="M0 2h10v6H0z"/><path fill="#b3202f" d="M0 8h10v1H0z"/></svg></svg>`,
	}, {
		id: 'versus',
		title: 'بیبو علیه تو',
		line: 'جاها عوض شده: حالا او بازی‌ات می‌دهد',
		ach: 'مزاحم شبانه',
		why: 'سه بار به دری زدی که یکی از سوراخ کلیدش نگاهت می‌کرد. در باز شد، دستت را کشید تو و خودش نشست پشت دستگاه.',
		go: 'بازی می‌کنم',
		best: 'kmpr_gapo_versus',
		face: 'd',
		load: () => import('../secret/gapo-versus.js'),
		// his face behind the glass, and a finger in the screen under it
		art: `<svg class="kc-secret__art" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true"><path fill="#5a2415" d="M0 0h160v50H0z"/><path fill="#6d2f1b" d="M12 0h12v50H12zM36 0h12v50H36zM60 0h12v50H60zM84 0h12v50H84zM108 0h12v50h-12zM132 0h12v50h-12z"/><svg x="48" y="8" width="36" height="36" viewBox="0 0 10 10"><use href="#kc-gapo-d"/></svg><path fill="#05070f" d="M0 44h160v56H0z"/><path fill="#04161a" d="M0 48h160v52H0z"/><path fill="#0d3a3f" d="M8 88h26v7H8zM37 88h26v7H37zM66 88h26v7H66z"/><path fill="#38e0c8" d="M19 90h4v3h-4z"/><path fill="#f5a524" d="M48 90h4v3h-4z"/><path fill="#c08cff" d="M77 90h4v3h-4z"/><path fill="#fff" d="M43 58h5v12h-5zM48 64h12v14H46v-6h-6v-5h8z"/><path fill="#f5a524" d="M47 78h12v10H47z"/></svg>`,
	}, {
		id: 'maestro',
		title: 'استاد بیبو',
		line: 'عینکش را زده و منتظر شاگردش است',
		ach: 'همدم',
		why: 'دلش شکسته بود و تو تنهایش نگذاشتی. بیبو هم چیزی را نشانت داد که به کسی نشان نمی‌دهد: پیانویش.',
		go: 'یادم بده',
		best: 'kmpr_gapo_maestro',
		unit: 'ستاره‌هایت',
		face: 'c',
		load: () => import('../secret/gapo-maestro.js'),
		// he on his podium with glasses and baton, the keys at his feet
		art: `<svg class="kc-secret__art" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true"><path fill="#4a2a1a" d="M0 0h160v100H0z"/><path fill="#5a3421" d="M20 0h16v72H20zM52 0h16v72H52zM84 0h16v72H84zM116 0h16v72h-16z"/><path fill="#a07a45" d="M36 0h14l22 72H14z"/><path fill="#8f5530" d="M0 72h160v28H0z"/><path fill="#05070f" d="M0 70h160v2H0zM16 74h54v12H16z"/><path fill="#c07a3c" d="M18 76h50v3H18z"/><path fill="#8f5224" d="M18 80h50v4H18z"/><svg x="28" y="44" width="30" height="30" viewBox="0 0 10 10"><use href="#kc-gapo-c"/><path fill="#0b0d14" d="M1.1 2.2h2.8v0.6h-2.8zM1.1 6.2h2.8v0.5h-2.8zM0.3 3h0.6v3h-0.6zM4.1 3h0.6v3h-0.6zM0.7 2.6h0.5v0.5h-0.5zM3.8 2.6h0.5v0.5h-0.5zM0.7 5.9h0.5v0.5h-0.5zM3.8 5.9h0.5v0.5h-0.5zM6.1 2.2h2.8v0.6h-2.8zM6.1 6.2h2.8v0.5h-2.8zM5.3 3h0.6v3h-0.6zM9.1 3h0.6v3h-0.6zM5.7 2.6h0.5v0.5h-0.5zM8.8 2.6h0.5v0.5h-0.5zM5.7 5.9h0.5v0.5h-0.5zM8.8 5.9h0.5v0.5h-0.5zM4.6 3.5h0.8v0.5h-0.8z"/></svg><path fill="#0e5f57" d="M58 54h12v12H58z"/><path fill="#38e0c8" d="M60 56h8v8h-8z"/><path fill="#05070f" d="M62 50h5v6h-5zM65 46h5v6h-5zM68 41h5v7h-5zM71 36h5v7h-5zM74 31h5v7h-5z"/><path fill="#fff" d="M63.5 50h2v5h-2zM66.5 46h2v5h-2zM69.5 41h2v6h-2zM72.5 36h2v6h-2zM75.5 32h2v5h-2z"/><path fill="#05070f" d="M0 88h160v12H0z"/><path fill="#e5484d" d="M2 90h24v10H2z"/><path fill="#f28a30" d="M28 90h24v10H28z"/><path fill="#f0bd2c" d="M54 90h24v10H54z"/><path fill="#6fb544" d="M80 90h24v10H80z"/><path fill="#1fa893" d="M106 90h24v10h-24z"/><path fill="#3f86e0" d="M132 90h26v10h-26z"/><path fill="#1d5b52" d="M0 0h10v72H0zM150 0h10v72h-10z"/><path fill="#174a44" d="M4 0h3v72H4zM153 0h3v72h-3z"/></svg>`,
	}, {
		id: 'dance',
		title: 'هم‌پای بیبو',
		line: 'یک رقص تمرین می‌کند و دنبال هم‌پا می‌گردد',
		ach: 'هم‌پا',
		why: 'وسط رقصش چهار بار سر ضرب همراهش شدی. دستت را گرفت و برد وسط اتاقش: دارد رقصی را تمرین می‌کند و یک جفت کم دارد.',
		go: 'برقصیم',
		best: 'kmpr_gapo_dance',
		unit: 'ستاره‌هایت',
		face: 'i',
		load: () => import('../secret/gapo-dance-game.js'),
		// he and his cardboard partner under a ball of kitchen foil
		art: `<svg class="kc-secret__art" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true"><path fill="#31215a" d="M0 0h160v72H0z"/><path fill="#3b2a68" d="M12 0h16v72H12zM44 0h16v72H44zM76 0h16v72H76zM108 0h16v72h-16zM140 0h16v72h-16z"/><path fill="#8a5a4a" d="M0 72h160v28H0z"/><path fill="#05070f" d="M0 70h160v2H0zM79 0h2v10h-2z"/><path fill="#ffe9a8" opacity=".7" d="M30 82h100v3H30zM22 85h116v6H22zM30 91h100v3H30z"/><path fill="#05070f" d="M74 8h12v3h4v4h3v12h-3v4h-4v3H74v-3h-4v-4h-3V15h3v-4h4z"/><path fill="#8fa0c4" d="M74 11h12v3h4v14h-4v3H74v-3h-4V14h4z"/><path fill="#fff" d="M74 13h4v4h-4zM82 13h4v4h-4zM70 17h4v4h-4zM78 21h4v4h-4zM86 21h4v4h-4zM74 26h4v4h-4z"/><path fill="#ffe9a8" d="M20 20h3v3h-3zM46 34h3v3h-3zM116 18h3v3h-3zM140 36h3v3h-3zM106 44h2v2h-2z"/><path fill="#ff8ac2" d="M34 12h3v3h-3zM128 30h3v3h-3zM12 44h3v3h-3z"/><path fill="#38e0c8" d="M54 18h2v2h-2zM100 26h2v2h-2zM148 14h3v3h-3z"/><g transform="rotate(-9 52 88)"><svg x="34" y="52" width="36" height="36" viewBox="0 0 10 10"><use href="#kc-gapo-i"/></svg></g><path fill="#0e5f57" d="M20 46h12v12H20zM72 58h10v12H72z"/><path fill="#38e0c8" d="M22 48h8v8h-8zM74 60h8v8h-8z"/><g transform="rotate(-7 106 88)"><path fill="#05070f" d="M86 52h40v36H86z"/><path fill="#c98f55" d="M88 54h36v32H88z"/><path fill="#ff8ac2" d="M89 55h33v26H89z"/><path fill="#fff" d="M92 62h9v8h-9zM109 61h10v9h-10z"/><path fill="#2a1b2e" d="M95 64h4v5h-4zM111 63h4v5h-4zM91 60h10v2H91zM108 59h12v2h-12zM90 57h2v3h-2zM95 57h2v3h-2zM100 57h2v3h-2zM109 56h2v3h-2zM114 55h2v4h-2zM119 56h2v3h-2zM100 73h2v2h-2zM102 75h8v2h-8zM110 73h2v2h-2z"/><path fill="#05070f" d="M106 42h8v3h4v-3h8v13h-8v-3h-4v3h-8z"/><path fill="#e0246f" d="M108 44h4v3h2v4h-2v2h-4zM120 44h4v9h-4v-2h-2v-4h2z"/><path fill="#fff" d="M114 47h4v3h-4z"/></g><path fill="#05070f" d="M128 60h11v11h-11z"/><path fill="#ff8ac2" d="M130 62h7v7h-7z"/></svg>`,
	}] : []),
];
const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
/** When he was freed (ms), 0 before that. From then on his house stands open. */
const FREE = 'kmpr_bibo_free', DREAMT = 'kmpr_gapo_dreamt';
export const freed = () => (WORLD && Number(get(FREE))) || 0;
export const houseUrl = () => new URL('/games/bibo/', location.origin).href;
/** He was guarded through all five levels and is tired now: he naps on the board until somebody finds the way into his dream. */
export function tired() {
	if (has('dream') || !has('guard')) return false;
	try { return !!JSON.parse(localStorage.getItem('kmpr_gapo_story') || '{}').done; } catch (e) { return false; }
}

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
	const stop = [...document.querySelectorAll(`[data-secret="${id}"], [data-secret-box="${id}"]`)].map((el) => going(el, 'دارد باز می‌شود…'));
	try {
		const m = await g.load().finally(() => stop.forEach((f) => f()));
		note(id, 'play');
		const to = await new Promise((done, no) => m.open({
			onClose: done,
			house: g.story && !document.querySelector('[data-bibo-world]'),
			report: (r) => {
				note(id, 'end', r);
				if (id === 'dream' && r.stage >= 12) set(DREAMT, '1');
				if (id === 'origin' && r.stage >= 2 && !freed()) { set(FREE, String(Date.now())); dispatchEvent(new Event('kmpr:bibo-free')); }
			},
		}).catch(no));
		if (to === 'house') location.href = houseUrl();
	} catch (e) { /* offline: the card stays, the next click tries again */ }
	open = false;
	hush(false);
	if (WORLD && id === 'dream' && get(DREAMT) && !has('origin')) await unlock('origin'); // the last dream brought it back
}

/** He is free: one door to his house stands where the boxes of his games were. */
function house() {
	const board = document.querySelector('.kc-board');
	if (!board || !freed() || document.querySelector('[data-house]')) return;
	document.querySelector('.kc-sboxes')?.remove();
	board.after(h(`<div class="kc-sboxes"><a class="kc-sbox" data-house href="${houseUrl()}"><span class="kc-sbox__sky" aria-hidden="true"><i></i><i></i></span><span class="kc-sbox__home" aria-hidden="true"><svg viewBox="0 0 24 22" shape-rendering="crispEdges"><path fill="#05070f" d="M10 0h4v2h4v2h3v3h3v3h-2v12H2V10H0V7h3V4h3V2h4z"/><path fill="#b3404f" d="M10 2h4v2h4v2h2v3H4V6h2V4h4z"/><path fill="#5b3a8c" d="M4 10h16v11H4z"/><path fill="#ffd98a" d="M6 12h4v4H6zM14 12h4v4h-4z"/><path fill="#05070f" d="M11 15h2v6h-2z"/></svg></span><span class="kc-sbox__t"><small>خانه‌اش را پیدا کرد</small><b>دنیای بیبو</b><span>بازی‌هایش، گذشته‌اش، زبانش و درهایی که هنوز قفل است</span></span><span class="kc-sbox__go"><span class="kc-btn kc-btn--p">در بزن</span></span></a></div>`));
}
addEventListener('kmpr:bibo-free', house);
const HEADSET = `${face('h')}<svg viewBox="0 0 10 10" shape-rendering="crispEdges"><path fill="#38e0c8" d="M1 9h2v1H1zM6 9h2v1H6z"/><path fill="#05070f" d="M1 2h2v2H1zM0 4h4v3H0z"/><path fill="#f5a524" d="M1 4h2v3H1z"/></svg>`;
/** Its own place under the running board, where he walks: a street at night with him in it. */
function box(g) {
	if (g.story || freed()) return house();
	const board = document.querySelector('.kc-board');
	if (!board || document.querySelector(`[data-secret-box="${g.id}"]`)) return;
	const el = h(`<button type="button" class="kc-sbox" data-secret-box="${g.id}"><span class="kc-sbox__sky" aria-hidden="true"><i></i><i></i></span><span class="kc-sbox__me" aria-hidden="true">${g.id === 'guard' ? HEADSET : face(g.face)}</span><span class="kc-sbox__t"><small>بازی مخفی تو</small><b>${g.title}</b><span data-line></span></span><span class="kc-sbox__go"><em data-best hidden></em><span class="kc-btn kc-btn--p">بازی کن</span></span></button>`);
	el.addEventListener('click', () => play(g.id).then(score));
	const score = () => {
		let n = 0;
		try { n = Number(localStorage.getItem(g.best)) || 0; } catch (e) { /* private mode */ }
		el.querySelector('[data-line]').textContent = g.id === 'guard' && tired() ? 'حسابی خسته شده و همان بالا چرتش می‌برد. هیس! فقط آرام دستت را رویش نگه دار.' : g.line;
		const b = el.querySelector('[data-best]');
		b.hidden = !n;
		b.textContent = `${g.unit || 'رکورد تو'}: ${fa(n)}`;
	};
	score();
	addEventListener('kmpr:secret-found', score);
	let boxes = document.querySelector('.kc-sboxes');
	if (!boxes) board.after(boxes = h('<div class="kc-sboxes"></div>'));
	boxes.prepend(el); // the newest first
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
	dispatchEvent(new Event('kmpr:secret-found'));
	note(id, 'open');
	const d = h(`<dialog class="kc-found" data-of="${g.id}" dir="rtl" aria-labelledby="kc-found-t"><div class="kc-found__top"><span class="kc-found__f">${face(g.face)}</span></div><div class="kc-found__b"><p class="kc-found__k">دستاورد مخفی: ${g.ach}</p><h2 id="kc-found-t">${g.title}</h2><p>${g.why}</p><p class="kc-found__n">از حالا بین بقیهٔ بازی‌هاست.</p><div><button type="button" class="kc-btn kc-btn--p" data-go>${g.go}</button><button type="button" class="kc-btn kc-btn--g" data-no>بعداً</button></div></div></dialog>`);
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

/**
 * The medals of the secret games on «رتبه‌ها». Unfound ones are dark with two eyes in them; only the next one gives a hint,
 * in the order they are found. No names, no way in.
 */
const HINT = {
	guard: 'یکی بالای بازی‌ها راه می‌رود. اگر دست از سرش برنداری چه می‌شود؟',
	dream: 'وقتی خسته شد و چرتش برد، این بار آرام باش.',
	origin: 'بعضی خواب‌ها را باید تا آخر دید.',
	versus: 'توی خانه‌اش، یکی از درها دارد نگاهت می‌کند.',
	maestro: 'وقتی دلش شکست، تنهایش نگذار.',
	dance: 'وقتی می‌رقصد، با ضرب آهنگ همراهش شو.',
};
export function medals(frame) {
	const n = LIST.filter((g) => has(g.id)).length, next = LIST.find((g) => !has(g.id));
	const pic = (g, on) => (on ? `<svg x="14" y="26" width="20" height="20" viewBox="0 0 10 10"><use href="#kc-gapo-${g.face}"/></svg>` : '<g class="ab-eyes" fill="#fff"><rect x="17" y="33" width="4.5" height="6"/><rect x="26.5" y="33" width="4.5" height="6"/></g>');
	const one = (g) => {
		const on = has(g.id);
		return `<li class="arcade-badge ab-secret${on ? ' is-on' : ''}">${frame(pic(g, on), on)}<span class="ab-name">${on ? g.ach : '؟؟؟'}</span><span class="sr-only">${on ? '(باز شده)' : '(پنهان)'}</span></li>`;
	};
	return `<li class="ab-game ab-game--secret"><p class="ab-game__t">کاسه‌ای زیر نیم‌کاسه است <span>${fa(n)} از ${fa(LIST.length)}</span></p><ul class="ab-row">${LIST.map(one).join('')}</ul><p class="ab-hint">${next ? HINT[next.id] || 'یک جای گیم‌سنتر چیزی پنهان است.' : 'همه را پیدا کردی. فعلاً!'}</p></li>`;
}

/** Cards of what was found on earlier visits; after the filter, which counts them. */
export const secrets = () => {
	if (WORLD && get(DREAMT) && !has('origin')) set(KEY, JSON.stringify([...read(), 'origin'])); // the page was closed before he could tell
	LIST.filter((g) => has(g.id)).forEach((g) => {
		card(g);
		if (!sent().includes(g.id)) note(g.id, 'open');
	});
};
