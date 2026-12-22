/**
 * Player → maker feedback: a small dialog (bug / idea / thanks) and the one-tap mood after a run.
 * Lazy chunk: loaded on the first tap. Server: inc/games-feedback.php.
 */
import { store } from './store.js';
import { esc, h } from './util.js';

const TITLES = { bug: ['چه مشکلی دیدی؟', 'مثلاً: بعد از مرحله ۳ دکمه پرش کار نکرد'], idea: ['ایده‌ات چیست؟', 'مثلاً: یک حالت دونفره اضافه کن'], love: ['نظرت درباره بازی', 'هر چه دوست داری بگو'] };

async function post(body) {
	const c = window.kmprGames || {};
	const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
	if (c.nonce) headers['X-WP-Nonce'] = c.nonce;
	const r = await fetch((c.rest || '/wp-json/kmpr/v1/games').replace(/\/$/, '') + '/feedback', { method: 'POST', headers, body: JSON.stringify(body), credentials: 'same-origin' });
	const d = await r.json().catch(() => ({}));
	return { ...d, ok: r.ok && d.ok };
}

export const sendMood = (game, mood) => post({ game, mood }).catch(() => ({ ok: false }));

/** host: element the dialog lives in (the game frame while playing, so it also shows in fullscreen). */
export function openFeedback({ game, title, kind = 'love', host = document.body, context = '' }) {
	host.querySelector(':scope > dialog.gfb')?.remove();
	const [head, ph] = TITLES[kind] || TITLES.love;
	const d = h(`<dialog class="gfb" aria-labelledby="gfb-t">
		<form class="gfb__in" novalidate>
			<div class="gfb__head"><p id="gfb-t" class="gfb__t">${head}</p><button type="button" class="gfb__x" data-x aria-label="بستن"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
			<label class="gfb__l"><span>درباره «${esc(title)}»</span><textarea name="text" rows="4" maxlength="1200" placeholder="${ph}"></textarea></label>
			<label class="gfb__l"><span>اگر جواب می‌خواهی: ایمیل، موبایل یا آیدی تلگرام (اختیاری)</span><input name="contact" maxlength="80" autocomplete="off" dir="auto"></label>
			<input type="text" name="website" tabindex="-1" autocomplete="off" class="game-hp" aria-hidden="true">
			<p class="gfb__s" role="status" aria-live="polite"></p>
			<button type="submit" class="game-btn game-btn--primary">فرستادن</button>
		</form>
	</dialog>`);
	host.appendChild(d);
	const f = d.querySelector('form');
	const say = (t) => (d.querySelector('.gfb__s').textContent = t);
	const close = () => d.close();
	d.addEventListener('close', () => d.remove());
	d.addEventListener('click', (e) => (e.target === d || e.target.closest('[data-x]')) && close());
	d.addEventListener('keydown', (e) => e.stopPropagation()); // typing must never reach the game
	f.addEventListener('submit', async (e) => {
		e.preventDefault();
		const text = f.text.value.trim();
		if (text.length < 3) {
			say('پیامت را بنویس.');
			f.text.focus();
			return;
		}
		const b = f.querySelector('[type=submit]');
		b.disabled = true;
		say('در حال فرستادن…');
		const env = `${window.innerWidth}x${window.innerHeight} ${navigator.maxTouchPoints ? 'touch' : 'mouse'} ${(navigator.userAgent.match(/(Android [\d.]+|iPhone OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_]+)/) || [''])[0]} ${(navigator.userAgent.match(/(Chrome|Firefox|Version)\/[\d]+/) || [''])[0]} ${context}`.trim();
		const r = await post({ game, kind, text, contact: f.contact.value.trim(), nickname: store.player.nickname || '', env, website: f.website.value }).catch(() => ({ ok: false }));
		if (!r.ok) {
			b.disabled = false;
			say(r.message || 'فرستاده نشد؛ اینترنت را چک کن و دوباره بزن.');
			return;
		}
		f.innerHTML = '<p class="gfb__done">رسید؛ ممنون که وقت گذاشتی.</p><button type="button" class="game-btn game-btn--primary" data-x>بستن</button>';
		f.querySelector('[data-x]').focus();
	});
	d.showModal();
	return d;
}
