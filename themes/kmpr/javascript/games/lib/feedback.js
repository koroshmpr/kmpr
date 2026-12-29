/**
 * Player → maker: stars, criticism / suggestions of a game, and «which game should I build?».
 *   initFeedback()   the card on a game page ([data-fbx]) and the form on the hub ([data-suggest])
 *   openFeedback()   the same form in a dialog, for the pause / end screens (also works in fullscreen) and, without a game,
 *                    about the whole game center ([data-hub-say], template-parts/games/hub-feedback.php)
 *   answers()        the maker answered: a toast (never during a game), then the answer in a dialog; comes with the heartbeat
 *   rate() / myStars() / countEnd()   used by the end screen in shell.js
 * Server: inc/games-feedback.php.
 */
import { store } from './store.js';
import { esc, fa, h } from './util.js';
import { gentle } from './windows.js';

const KEY = 'kmpr_rate'; // {v: {gameId: stars}, e: {engine: finished rounds}}
const MIN = 3; // the average is shown from this many votes on (KMPR_GR_MIN)
const read = () => {
	try {
		return { v: {}, e: {}, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
	} catch (e) {
		return { v: {}, e: {} };
	}
};
const write = (d) => {
	try {
		localStorage.setItem(KEY, JSON.stringify(d));
	} catch (e) {
		/* storage blocked */
	}
};
export const myStars = (game) => Number(read().v[game]) || 0;

const OFFLINE = 'فرستاده نشد؛ اینترنت را چک کن و دوباره بزن.';
async function post(path, body) {
	const c = window.kmprGames || {};
	const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
	if (c.nonce) headers['X-WP-Nonce'] = c.nonce;
	const url = (c.rest || '/wp-json/kmpr/v1/games').replace(/\/$/, '') + path;
	try {
		let r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), credentials: 'same-origin' });
		if (r.status === 403 && headers['X-WP-Nonce']) {
			// The page was open longer than the nonce lives; these routes work without one.
			delete headers['X-WP-Nonce'];
			r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), credentials: 'omit' });
		}
		const d = await r.json().catch(() => ({}));
		return { ...d, ok: r.ok && !!d.ok, message: d.message || OFFLINE };
	} catch (e) {
		return { ok: false, message: OFFLINE };
	}
}

export async function rate(game, stars) {
	const r = await post('/rate', { game, stars, player_id: store.player.id });
	if (r.ok) {
		const d = read();
		d.v[game] = stars;
		write(d);
		window.dispatchEvent(new CustomEvent('kmpr:rated', { detail: { game: Number(game), stars, n: r.n, avg: r.avg } }));
	}
	return r;
}

const env = (extra = '') => {
	const ua = navigator.userAgent;
	const os = (ua.match(/(Android [\d.]+|iPhone OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_]+)/) || [''])[0].replace(/_/g, '.');
	const br = (ua.match(/(Chrome|Firefox|Version)\/\d+/) || [''])[0];
	return [`${window.innerWidth}x${window.innerHeight}`, navigator.maxTouchPoints ? 'touch' : 'mouse', os, br, extra].filter(Boolean).join(' ');
};

/** Wire one form. `build(form)` → request body or {error, field}; `done` = text shown instead of the form. */
function bind(form, build, done, onDone) {
	const say = (t, bad = false) => {
		const s = form.querySelector('[data-say]');
		s.textContent = t;
		s.classList.toggle('is-bad', bad);
	};
	const btn = form.querySelector('[type=submit]');
	form.addEventListener('input', () => say(''));
	form.addEventListener('submit', async (e) => {
		e.preventDefault();
		if (btn.disabled) return;
		const b = build(form);
		if (b.error) {
			say(b.error, true);
			b.field.focus();
			return;
		}
		btn.disabled = true;
		say('در حال فرستادن…');
		const r = await post('/feedback', { ...b, contact: form.elements.contact.value.trim(), nickname: store.player.nickname || '', player_id: store.player.id, website: form.elements.website.value });
		btn.disabled = false;
		if (!r.ok) {
			say(r.message, true);
			return;
		}
		say('');
		form.reset();
		form.querySelector('[name=kind]:checked')?.dispatchEvent(new Event('change', { bubbles: true }));
		const box = h(`<div class="fbx-done" tabindex="-1"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><p role="status">${done}</p></div>`);
		const again = h(`<button type="button" class="kc-btn kc-btn--g kc-btn--sm">${onDone ? 'بستن' : 'یک پیام دیگر'}</button>`);
		box.append(again);
		again.addEventListener('click', () => {
			if (onDone) return onDone();
			box.replaceWith(form);
			form.querySelector('textarea, input:not([type=radio])').focus();
		});
		form.replaceWith(box);
		box.focus({ preventScroll: true });
	});
}

const message = (game, extra) => (f) => {
	const text = f.elements.text.value.trim();
	if (text.length < 3) return { error: 'پیامت را بنویس.', field: f.elements.text };
	return { ...(game ? { game, stars: myStars(game) } : { hub: 1 }), kind: f.querySelector('[name=kind]:checked').value, text, env: env(extra) };
};
const THANKS = 'پیامت رسید. ممنون که وقت گذاشتی!';

/** The placeholder follows the chosen kind. */
const kinds = (form) =>
	form.addEventListener('change', (e) => {
		if (e.target.name === 'kind') form.elements.text.placeholder = e.target.dataset.ph || '';
	});
const setKind = (form, kind) => {
	const i = form && form.querySelector(`[name=kind][value="${kind}"]`);
	if (!i || i.checked) return;
	i.checked = true;
	i.dispatchEvent(new Event('change', { bubbles: true }));
};

/* ---------------- stars ---------------- */
const paint = (box, n) =>
	box.querySelectorAll('[data-star]').forEach((b) => {
		const v = Number(b.dataset.star);
		b.classList.toggle('is-on', v <= n);
		b.setAttribute('aria-pressed', String(v === n));
	});

function card(root) {
	const game = Number(root.dataset.game);
	const form = root.querySelector('[data-fb-form]');
	const box = root.querySelector('[data-rate]');
	if (form) {
		kinds(form);
		bind(form, message(game), THANKS);
	}
	if (!box) return;
	const say = root.querySelector('[data-rate-say]');
	const q = root.querySelector('[data-rate-q]');
	const mine = () => {
		const n = myStars(game);
		paint(box, n);
		if (n) q.textContent = `امتیاز تو: ${fa(n)} از ۵`;
	};
	mine();
	let busy = false;
	box.addEventListener('click', async (e) => {
		const b = e.target.closest('[data-star]');
		if (!b || busy) return;
		const n = Number(b.dataset.star);
		busy = true;
		paint(box, n);
		const r = await rate(game, n);
		busy = false;
		if (!r.ok) {
			mine();
			say.textContent = r.message;
			return;
		}
		say.textContent = n <= 2 ? `${fa(n)} از ۵ ثبت شد. اگر اشتباهی خورد، ستاره درست را بزن.${form ? ' وگرنه بنویس چه چیزی بهترش می‌کند.' : ''}` : !form ? 'ثبت شد، ممنون!' : n >= 4 ? 'ثبت شد، دمت گرم! اگر پیشنهادی هم داری همین پایین بنویس.' : 'ثبت شد، ممنون. بنویس چه چیزی بهترش می‌کند.';
		if (n <= 3 && form && !form.elements.text.value) setKind(form, 'crit');
	});
	window.addEventListener('kmpr:rated', ({ detail: d }) => {
		if (d.game !== game) return;
		mine();
		const avg = root.querySelector('[data-rate-avg]');
		avg.hidden = d.n < MIN;
		root.querySelector('[data-rate-v]').textContent = Number(d.avg).toLocaleString('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
		root.querySelector('[data-rate-n]').textContent = fa(d.n);
	});
}

/* ---------------- answers of the maker ---------------- */
const told = new Set();
function readAnswer(r) {
	const d = h(`<dialog class="gfb gfb--re" aria-labelledby="gfb-r">
		<div class="gfb__head"><p id="gfb-r" class="gfb__t">جواب کوروش درباره «${esc(r.about)}»</p><button type="button" class="gfb__x" data-x aria-label="بستن"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
		<div class="gfb__re">${r.text ? `<p class="gfb__q"><b>تو نوشته بودی</b>${esc(r.text)}</p>` : ''}<p class="gfb__a" tabindex="-1" autofocus>${esc(r.reply)}</p><button type="button" class="kc-btn kc-btn--p" data-x>خواندم</button></div>
	</dialog>`);
	document.body.append(d);
	d.addEventListener('close', () => d.remove());
	d.addEventListener('click', (e) => (e.target === d || e.target.closest('[data-x]')) && d.close());
	gentle(d).showModal();
	post('/feedback/read', { player_id: store.player.id, id: r.id });
}
function answers({ detail }) {
	const f = window.kmprFriends;
	if (!detail.replies?.length || document.querySelector('dialog[open]') || f?.playing?.()) return;
	const r = detail.replies.find((x) => !told.has(x.id));
	if (!r) return;
	told.add(r.id);
	if (f?.toast) f.toast(`کوروش به پیامت درباره «${esc(r.about)}» جواب داد.`, [{ label: 'بخوان', run: () => readAnswer(r) }, { label: 'بعداً', ghost: true }], 0);
	else readAnswer(r);
}

export function initFeedback() {
	window.addEventListener('kmpr:presence', answers);
	// Typing here must never steer a game that is still on the page (engines listen on window, some in the capture phase).
	const own = (e) => e.target.closest && e.target.closest('[data-fbx], [data-suggest], .gfb') && e.stopImmediatePropagation();
	['keydown', 'keyup', 'keypress'].forEach((t) => window.addEventListener(t, own, true));
	document.querySelectorAll('[data-fbx]').forEach(card);
	document.querySelector('[data-hub-say]')?.addEventListener('click', (e) => {
		const b = e.target.closest('[data-say-kind]');
		if (b) openFeedback({ title: 'گیم‌سنتر', kind: b.dataset.sayKind, context: `hub ${location.hash}`, opts: e.currentTarget.querySelector('[data-say-kinds]').innerHTML });
	});
	document.querySelectorAll('[data-suggest]').forEach((f) =>
		bind(
			f,
			() => {
				const title = f.elements.title.value.trim();
				if (title.length < 2) return { error: 'اسم بازی یا ایده‌ات را بنویس.', field: f.elements.title };
				return { kind: 'game', title, text: f.elements.text.value.trim(), mode: f.querySelector('[name=mode]:checked')?.value || '', env: env() };
			},
			'پیشنهادت رسید. ممنون!'
		)
	);
}

/** host: element the dialog lives in (the game frame while playing, so it also shows in fullscreen). */
export function openFeedback({ game = 0, title, kind = 'idea', host = document.body, context = '', opts = document.querySelector('[data-fbx] .fbx-kinds')?.outerHTML || '' }) {
	host.querySelector(':scope > dialog.gfb')?.remove();
	const d = h(`<dialog class="gfb" aria-labelledby="gfb-t">
		<div class="gfb__head"><p id="gfb-t" class="gfb__t">درباره «${esc(title)}»</p><button type="button" class="gfb__x" data-x aria-label="بستن"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
		<form class="fbx-form" novalidate>
			${opts}
			<label class="fbx-l"><span class="sr-only">متن پیام</span><textarea name="text" rows="4" maxlength="1200"></textarea></label>
			<label class="fbx-l"><span>جواب همین‌جا در گیم‌سنتر می‌آید. جای دیگری می‌خواهی؟ موبایل، ایمیل یا آیدی تلگرام (اختیاری)</span><input name="contact" maxlength="80" autocomplete="off" dir="auto"></label>
			<input type="text" name="website" tabindex="-1" autocomplete="off" class="game-hp" aria-hidden="true">
			<div class="fbx-end"><button type="submit" class="kc-btn kc-btn--p">فرستادن پیام</button><p class="fbx-say" role="status" aria-live="polite" data-say></p></div>
		</form>
	</dialog>`);
	host.appendChild(d);
	const f = d.querySelector('form');
	kinds(f);
	f.querySelector('[name=kind]:checked')?.dispatchEvent(new Event('change', { bubbles: true }));
	setKind(f, kind);
	bind(f, message(game, context), THANKS, () => d.close());
	d.addEventListener('close', () => d.remove());
	d.addEventListener('click', (e) => (e.target === d || e.target.closest('[data-x]')) && d.close());
	gentle(d).showModal();
	f.elements.text.focus();
	return d;
}

/* ---------------- end screen ---------------- */
const STAR = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.3l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8Z"/></svg>';

/** Asked once per game, from the second finished round on (nobody can judge a game after one try). */
export function endStars(engine, game) {
	const d = read();
	d.e[engine] = (d.e[engine] || 0) + 1;
	write(d);
	if (d.v[game] || (d.e[engine] < 2 && (store.game(engine).plays || 0) < 2)) return '';
	return `<div class="gx-mood" data-rate-end>${endPick()}</div>`;
}

/** The number under each star says which side is the good one (not everybody expects right to left). */
const endPick = () =>
	`<span>به این بازی چند می‌دهی؟</span><div class="fbx-stars" role="group" aria-label="امتیاز به بازی">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-pressed="false" aria-label="${fa(n)} ستاره از ۵">${STAR}<small aria-hidden="true">${fa(n)}${n === 1 ? ' بد' : n === 5 ? ' عالی' : ''}</small></button>`).join('')}</div>`;

export async function endVote(btn, game, canWrite) {
	const box = btn.closest('[data-rate-end]');
	const n = Number(btn.dataset.star);
	paint(box, n);
	box.querySelectorAll('button').forEach((b) => (b.disabled = true));
	const r = await rate(game, n);
	if (!r.ok) {
		box.innerHTML = `<span>${esc(r.message)}</span>`;
		return;
	}
	const more = canWrite ? `<button type="button" class="gx-say" data-feedback="${n >= 4 ? 'idea' : 'crit'}">${n >= 4 ? 'پیشنهادی داری؟' : 'بنویس چرا'}</button>` : '';
	box.innerHTML = `<span role="status">${fa(n)} از ۵ ثبت شد. ${n >= 4 ? 'دمت گرم!' : 'ممنون که گفتی.'}</span><div><button type="button" class="gx-say" data-rate-redo>عوض کردن</button>${more}</div>`;
	box.querySelector('[data-rate-redo]').addEventListener('click', () => {
		box.innerHTML = endPick();
		paint(box, n);
		box.querySelector(`[data-star="${n}"]`).focus({ preventScroll: true });
	});
}
