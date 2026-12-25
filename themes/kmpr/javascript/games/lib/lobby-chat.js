/**
 * «گپ لابی»: the public chat of the lobby (server: inc/games-chat.php, 24 hours, 200 messages).
 * Asks for new messages only while it is on screen: every 4 s, slower when nothing happens.
 */
import { online } from './api.js';
import { store } from './store.js';
import { avatarSvg } from './avatar.js';
import { esc, h } from './util.js';
import { friendSlot } from './friend-button.js';

const clock = (at) => new Date(at * 1000).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });

export function lobbyChat() {
	const box = document.querySelector('[data-chat]');
	if (!box) return;
	const $ = (s) => box.querySelector(s);
	const log = $('[data-chat-log]'), form = $('[data-chat-form]'), err = $('[data-chat-err]'), fresh = $('[data-chat-new]'), gate = $('[data-chat-toggle]');
	const input = form.elements.text, send = form.querySelector('button');
	let last = 0, timer = 0, seen = false, loaded = false, calm = 0, mod = false, open = true, menu = null, errT = 0;

	const say = (t) => {
		clearTimeout(errT);
		err.textContent = t || '';
		if (t) errT = setTimeout(() => (err.textContent = ''), 6000);
	};
	const atEnd = () => log.scrollHeight - log.scrollTop - log.clientHeight < 60;
	const toEnd = (smooth) => {
		log.scrollTo({ top: log.scrollHeight, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
		fresh.hidden = true;
	};
	/** Messages of one person in a row stand together: name and picture once. */
	const join = () => {
		let prev = null;
		log.querySelectorAll('.lb-msg').forEach((m) => {
			const same = prev && prev.dataset.p === m.dataset.p && Number(m.dataset.at) - Number(prev.dataset.at) < 300;
			m.classList.toggle('is-next', !!same);
			prev = m;
		});
	};
	const row = (r) => {
		const mine = r.player === store.player.hash;
		const el = h(`<article class="lb-msg${mine ? ' is-me' : ''}${r.own ? ' is-own' : ''}" data-id="${r.id}" data-p="${esc(r.player)}" data-at="${r.at}"><span class="lb-msg__av">${avatarSvg(r.player, r.avatar || {}, 34)}</span><div class="lb-msg__b"><p class="lb-msg__n"><b>${esc(r.nick)}</b>${r.own ? '<em>سازندهٔ اینجا</em>' : ''}<time>${clock(r.at)}</time></p><p class="lb-msg__t" dir="auto">${esc(r.text)}</p></div>${mine && !mod ? '' : `<button type="button" class="lb-msg__m" data-msg aria-label="کارهای این پیام" aria-expanded="false"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button>`}</article>`);
		return el;
	};
	const take = (res, sent) => {
		if (!res || !res.ok) return;
		mod = !!res.mod;
		open = res.open;
		const stay = !loaded || sent || atEnd();
		const rows = (res.rows || []).filter((r) => r.id > last);
		if (!loaded || (rows.length && log.querySelector('.lb-empty'))) log.innerHTML = '';
		rows.forEach((r) => {
			const el = row(r);
			if (loaded) el.classList.add('is-new');
			log.append(el);
			last = r.id;
		});
		(res.gone || []).forEach((id) => log.querySelector(`[data-id="${id}"]`)?.remove());
		while (log.querySelectorAll('.lb-msg').length > 120) log.querySelector('.lb-msg').remove();
		if (!log.querySelector('.lb-msg')) log.innerHTML = '<p class="lb-empty">هنوز کسی چیزی نگفته. سلام کن؛ شاید همین حالا یکی دنبال هم‌بازی باشد.</p>';
		join();
		if (rows.length || !loaded) stay ? toEnd(loaded) : (fresh.hidden = false);
		calm = rows.length ? 0 : calm + 1;
		loaded = true;
		box.classList.toggle('is-shut', !open);
		input.disabled = send.disabled = !open && !mod;
		input.placeholder = open || mod ? 'یک چیزی بگو…' : 'گپ لابی فعلاً بسته است';
		gate.hidden = !mod;
		gate.textContent = open ? 'بستن گپ' : 'باز کردن گپ';
	};
	const load = async () => {
		clearTimeout(timer);
		if (!seen || document.hidden) return;
		let bad = false;
		try {
			const res = await online.chat(last);
			bad = !res || !res.ok;
			take(res);
		} catch (e) {
			bad = true;
		}
		if (bad && !loaded) log.innerHTML = '<p class="lb-empty">پیام‌ها نیامد؛ دوباره امتحان می‌کنم.</p>';
		clearTimeout(timer);
		timer = setTimeout(load, bad ? 12000 : calm > 20 ? 12000 : 4000);
	};

	form.addEventListener('submit', async (e) => {
		e.preventDefault();
		const text = input.value.trim();
		if (!text || send.disabled) return;
		say('');
		send.disabled = true;
		box.classList.add('is-sending');
		let res = null;
		const p = store.player;
		try {
			res = await online.chatSend({ player_id: p.id, nickname: p.nickname || '', avatar: p.avatar || {}, text, after: last });
		} catch (e2) {
			res = { ok: false, message: 'به اینترنت وصل نیستی؛ دوباره بفرست.' };
		}
		box.classList.remove('is-sending');
		send.disabled = false;
		if (res && res.ok) {
			input.value = '';
			calm = 0;
			take(res, true);
			load();
		} else say((res && res.message) || 'پیام فرستاده نشد؛ دوباره بزن.');
	});
	fresh.addEventListener('click', () => toEnd(true));
	log.addEventListener('scroll', () => atEnd() && (fresh.hidden = true), { passive: true });

	const shut = () => {
		menu?.remove();
		menu = null;
		log.querySelectorAll('[data-msg][aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
	};
	log.addEventListener('click', async (e) => {
		const b = e.target.closest('[data-msg]'), act = e.target.closest('[data-do]');
		if (b) {
			const was = b.getAttribute('aria-expanded') === 'true', m = b.closest('.lb-msg');
			shut();
			if (was) return;
			b.setAttribute('aria-expanded', 'true');
			menu = h(`<div class="lb-msg__menu">${mod ? '<button type="button" data-do="delete">پاک کن</button><button type="button" data-do="mute">یک روز ساکتش کن</button>' : '<button type="button" data-do="report">این پیام بد است</button>'}${m.classList.contains('is-me') ? '' : friendSlot(m.dataset.p, { name: m.querySelector('.lb-msg__n b').textContent })}</div>`);
			m.append(menu);
			return menu.scrollIntoView({ block: 'nearest' });
		}
		if (!act) return e.target.closest('[data-friend]') ? undefined : shut();
		const m = act.closest('.lb-msg'), id = Number(m.dataset.id), what = act.dataset.do;
		shut();
		try {
			if (what === 'report') {
				const r = await online.chatReport({ id, player_id: store.player.id });
				if (!r.ok) return say(r.message);
				m.remove(); // for this person it is gone at once
				join();
			} else take(await online.chatAdmin({ do: what, id, after: last }));
		} catch (err2) {
			say('نشد؛ دوباره بزن.');
		}
	});
	gate.addEventListener('click', async () => {
		try {
			take(await online.chatAdmin({ do: open ? 'close' : 'open', after: last }));
		} catch (e) {
			say('نشد؛ دوباره بزن.');
		}
	});

	new IntersectionObserver((en) => {
		seen = en[en.length - 1].isIntersecting;
		if (seen) load();
		else clearTimeout(timer);
	}, { rootMargin: '120px' }).observe(box);
	document.addEventListener('visibilitychange', () => !document.hidden && load());
}
