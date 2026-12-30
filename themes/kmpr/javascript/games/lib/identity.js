/**
 * One name = one player (inc/player-names.php). The server decides who holds a name; here is what the player sees of it:
 * a taken name in a form (free ones to tap, «خودمم»), and the news that the browser's name belongs to somebody else.
 */
import { store } from './store.js';
import { online } from './api.js';
import { esc } from './util.js';
import { gentle } from './windows.js';

const TOLD = 'kmpr_name_told';
const accounts = () => window.kmprAccounts;

/**
 * Ask for a name. → { ok: true } taken over (also without a connection: the heartbeat settles it later) or
 * { ok: false, message, suggest } and nothing has changed.
 */
export async function claimName(nick, avatar) {
	const slow = new Promise((r) => setTimeout(r, 5000, null));
	const res = await Promise.race([online.profile({ player_id: store.player.id, nickname: nick, ...(avatar ? { avatar } : {}) }).catch(() => null), slow]);
	if (res && !res.ok && /^name_/.test(res.code || '')) return { ok: false, message: res.message, suggest: res.suggest || [] };
	store.set('nickname', (res && res.ok && res.profile && res.profile.nickname) || nick);
	if (avatar) store.set('avatar', { ...avatar, at: (res && res.at) || Date.now() });
	window.dispatchEvent(new CustomEvent('kmpr:profile-changed'));
	return { ok: true };
}

/** Free names and the way in for whoever it really is. Taps: [data-nick], [data-acct-link] (javascript/account/link.js). */
export const freeNamesHtml = (list = []) =>
	`${list.map((n) => `<button type="button" data-nick="${esc(n)}">${esc(n)}</button>`).join('')}${accounts() && !accounts().user ? '<button type="button" class="is-me" data-acct-link="enter">خودمم؛ وصل می‌شوم</button>' : ''}`;

/** «Which name then?» */
export function askName(taken) {
	const d = document.createElement('dialog');
	d.className = 'gc-hello';
	d.setAttribute('aria-labelledby', 'gc-name-t');
	d.innerHTML = `<form method="dialog" class="gc-hello__card">
		<h2 id="gc-name-t" class="gc-hello__t" tabindex="-1" autofocus>یک اسم فقط برای خودت</h2>
		<p class="gc-hello__x">«${esc(taken)}» مال بازیکن دیگری است. رکوردهایت سر جایشان‌اند، فقط اسمت عوض می‌شود.</p>
		<div class="gc-hello__row"><input class="gc-hello__in" name="nick" maxlength="24" required autocomplete="nickname" enterkeyhint="go" placeholder="اسم یا لقب" aria-labelledby="gc-name-t"><button type="submit" class="gc-hello__go">همین</button></div>
		<p class="gc-hello__err" data-err aria-live="polite"></p>
		<div class="gc-hello__sug" data-sug>${freeNamesHtml()}</div>
		<button type="button" class="gc-hello__no" data-no>با «${esc(store.player.nickname)}» راحتم</button>
	</form>`;
	document.body.appendChild(d);
	const err = d.querySelector('[data-err]'), sug = d.querySelector('[data-sug]'), input = d.querySelector('input'), go = d.querySelector('[type=submit]');
	const close = () => {
		d.close();
	};
	d.addEventListener('click', (e) => {
		const b = e.target.closest('[data-nick]');
		if (b) {
			input.value = b.dataset.nick;
			d.querySelector('form').requestSubmit();
		} else if (e.target.closest('[data-no],[data-acct-link]')) close();
	});
	d.addEventListener('close', () => d.remove());
	d.querySelector('form').addEventListener('submit', async (e) => {
		e.preventDefault();
		const nick = input.value.trim().replace(/\s+/g, ' ').slice(0, 24);
		if (nick.length < 2) return void (err.textContent = 'حداقل دو حرف بنویس.');
		go.disabled = true;
		const r = await claimName(nick);
		go.disabled = false;
		if (r.ok) return close();
		err.textContent = r.message;
		sug.innerHTML = freeNamesHtml(r.suggest);
	});
	gentle(d).showModal();
	// free names close to it; and should the other one have left it meanwhile, it is simply theirs
	claimName(taken).then((r) => (r.ok ? close() : input.value || (sug.innerHTML = freeNamesHtml(r.suggest))));
}

/** The heartbeat's `name`: { now, taken }. The browser follows at once; the message waits for a quiet moment and comes once. */
let news = '';
export function nameNews(n, busy) {
	if (n && n.now && n.now !== store.player.nickname) {
		const was = store.player.nickname;
		store.set('nickname', n.now);
		window.dispatchEvent(new CustomEvent('kmpr:profile-changed'));
		if (n.taken) news = was;
	}
	if (!news || busy || document.hidden || !accounts() || document.querySelector('dialog[open], .ka-toast')) return;
	const taken = news;
	news = '';
	try {
		if (localStorage.getItem(TOLD) === taken) return;
		localStorage.setItem(TOLD, taken);
	} catch (e) {
		/* private mode: told again next time */
	}
	const me = accounts().user;
	accounts().toast(`یک بازیکن دیگر هم «<bdi>${esc(taken)}</bdi>» بود؛ حالا در بازی‌ها «<bdi>${esc(n?.now || store.player.nickname)}</bdi>» هستی. رکوردهایت سر جایشان‌اند.`, [
		{ label: 'اسم دیگر', run: () => askName(taken) },
		...(me ? [] : [{ label: 'هر دو خودمم', ghost: true, run: () => accounts().link('enter') }]),
	], 30000);
}
