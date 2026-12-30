/**
 * The one form for nickname and picture: dialog [data-profile-dialog] (template-parts/games/me.php), opened by every
 * [data-profile-edit]. Saves through POST games/profile, which also names a member's account.
 */
import { store } from './store.js';
import { api as rest, online } from './api.js';
import { avatarSvg, avatarId, AVATARS, AVATAR_GROUPS, AVATAR_HUES } from './avatar.js';
import { esc } from './util.js';
import { watchKeyboard } from './keyboard.js';
import { freeNamesHtml } from './identity.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** @param onSaved gets the public profile the server answered with */
export function profileEditor(onSaved) {
	const dlg = $('[data-profile-dialog]');
	const btns = $$('[data-profile-edit]');
	if (!dlg || !dlg.showModal) return void btns.forEach((b) => (b.disabled = true));
	let draft = {}, group = '';
	const seed = () => store.player.hash || store.player.id;
	const box = $('[data-edit-styles]', dlg);
	const preview = () => {
		$('[data-edit-preview]', dlg).innerHTML = avatarSvg(seed(), draft, 88);
		$('[data-edit-name]', dlg).textContent = AVATARS.find((x) => x.id === draft.style).label;
		$$('[data-style]', dlg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === draft.style)));
		$$('[data-hue]', dlg).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.hue) === draft.hue)));
	};
	/** One group of twelve faces at a time: no long scroll, and each one large enough to see. */
	const faces = (g) => {
		const at = (k) => AVATAR_GROUPS.findIndex((x) => x.id === k), side = at(g) > at(group) ? -1 : 1;
		const fresh = group && g !== group && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		group = g;
		$$('[data-group]', dlg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.group === g)));
		box.innerHTML = AVATARS.filter((x) => x.group === g).map((x) => `<button type="button" class="pf-face" data-style="${x.id}" aria-label="${esc(x.label)}">${avatarSvg('', { style: x.id, hue: draft.hue }, 64)}</button>`).join('');
		if (fresh && box.animate) box.animate([{ opacity: 0, transform: `translateX(${side * 28}%)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.32,.72,0,1)' });
	};
	$('[data-edit-groups]', dlg).innerHTML = AVATAR_GROUPS.map((g) => `<button type="button" data-group="${g.id}">${esc(g.label)}</button>`).join('');
	$('[data-edit-hues]', dlg).innerHTML = AVATAR_HUES.map((x) => `<button type="button" class="pf-hue" data-hue="${x.h}" aria-label="${esc(x.label)}"><i style="background:hsl(${x.h} 78% 60%)"></i></button>`).join('');
	const save = $('[data-profile-save]', dlg), err = $('[data-profile-err]', dlg), calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	let busy = false;
	/** Goes down like a sheet (phones) or steps back (desktop). */
	const shut = () => {
		if (!dlg.open || dlg.classList.contains('is-closing')) return;
		if (calm) return dlg.close('cancel');
		dlg.classList.add('is-closing');
		setTimeout(() => {
			dlg.classList.remove('is-closing');
			dlg.close('cancel');
		}, 230);
	};
	const open = () => {
		err.textContent = '';
		save.dataset.state = '';
		const now = store.player.avatar || {};
		draft = { style: avatarId(seed(), now.style), hue: Number.isFinite(+now.hue) ? +now.hue : 40 };
		dlg.querySelector('[name="nickname"]').value = store.player.nickname || rest.userName || '';
		group = '';
		faces(AVATARS.find((x) => x.id === draft.style).group);
		preview();
		dlg.showModal();
	};
	btns.forEach((b) => b.addEventListener('click', open));
	watchKeyboard();
	dlg.addEventListener('click', (e) => {
		const s = e.target.closest('[data-style]');
		const h = e.target.closest('[data-hue]');
		const g = e.target.closest('[data-group]');
		const n = e.target.closest('[data-nick]'); // a free name
		if (n) {
			dlg.querySelector('[name="nickname"]').value = n.dataset.nick;
			err.textContent = '';
		}
		if (e.target.closest('[data-acct-link]')) shut();
		if (g && g.dataset.group !== group) {
			faces(g.dataset.group);
			preview();
		}
		if (s) draft.style = s.dataset.style;
		if (h) {
			draft.hue = Number(h.dataset.hue);
			faces(group);
		}
		if (s || h) preview();
		if (s || h) {
			const face = $('[data-edit-preview]', dlg);
			if (!calm && face.animate) face.animate([{ transform: 'scale(.86)' }, { transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.4,.5,1)' });
		}
		if ((e.target === dlg || e.target.closest('button[value="cancel"]')) && !busy) {
			e.preventDefault();
			shut();
		}
	});
	dlg.addEventListener('cancel', (e) => {
		e.preventDefault();
		if (!busy) shut();
	});
	// Phones: the sheet follows the finger from its top bar and closes when it is let go low enough.
	const head = $('[data-pf-grab]', dlg);
	let from = null;
	head.addEventListener('pointerdown', (e) => {
		if (e.target.closest('button') || busy || window.innerWidth >= 640) return;
		from = { y: e.clientY, t: e.timeStamp };
		head.setPointerCapture(e.pointerId);
	});
	head.addEventListener('pointermove', (e) => from && (dlg.style.transform = `translateY(${Math.max(0, e.clientY - from.y)}px)`));
	const letGo = (e) => {
		if (!from) return;
		const dy = Math.max(0, e.clientY - from.y), fast = dy / Math.max(1, e.timeStamp - from.t) > 0.6;
		from = null;
		dlg.style.transform = '';
		if (e.type === 'pointerup' && (dy > 110 || (fast && dy > 30))) {
			if (calm || !dlg.animate) return dlg.close('cancel');
			dlg.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(100%)' }], { duration: 200, easing: 'ease-out' }).onfinish = () => dlg.close('cancel');
		} else if (dy && !calm && dlg.animate) dlg.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' });
	};
	head.addEventListener('pointerup', letGo);
	head.addEventListener('pointercancel', letGo);
	// Saving: dots → tick → the sheet goes down → the new face lands in the header, the dock and the player bar.
	const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
	$('[data-profile-form]', dlg).addEventListener('submit', async (e) => {
		e.preventDefault();
		if (busy) return;
		const nick = dlg.querySelector('[name="nickname"]').value.trim().replace(/\s+/g, ' ').slice(0, 24);
		if (nick.length < 2) {
			err.textContent = 'اسمت دست‌کم دو حرف باشد.';
			return;
		}
		busy = true;
		err.textContent = '';
		save.dataset.state = 'busy';
		const [res] = await Promise.all([online.profile({ player_id: store.player.id, nickname: nick, avatar: draft }).catch(() => null), wait(450)]);
		busy = false;
		if (!res || !res.ok) {
			save.dataset.state = '';
			err.textContent = (res && res.message) || 'ذخیره نشد؛ اینترنتت را نگاه کن و دوباره بزن.';
			if (res && res.code === 'name_taken') err.insertAdjacentHTML('beforeend', `<span class="pf-free">${freeNamesHtml(res.suggest)}</span>`);
			return;
		}
		store.set('nickname', (res.profile && res.profile.nickname) || nick);
		store.set('avatar', { ...draft, at: res.at || Date.now() }); // `at`: the newest choice wins on every device (account/sync.js)
		if (res.profile && res.profile.player) store.set('hash', res.profile.player);
		save.dataset.state = 'done';
		if (navigator.vibrate) navigator.vibrate(12);
		await wait(620);
		shut();
		await wait(200);
		onSaved(res.profile || {});
		window.dispatchEvent(new CustomEvent('kmpr:profile-changed')); // header and dock (hub.js)
		if (!calm) $$('[data-gh-avatar], [data-profile="avatar"]').forEach((a) => {
			a.classList.remove('is-fresh');
			void a.offsetWidth;
			a.classList.add('is-fresh');
		});
	});
}
