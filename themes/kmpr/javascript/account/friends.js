/**
 * Friends: panel on /account/#friends, invite toasts in the game center (piggybacks on the presence heartbeat
 * event `kmpr:presence`), and a small public API for games:
 *
 *   window.kmprFriends.invite(game, roomCode)  → friend picker → invites (game = post id or engine slug)
 *   window.dispatchEvent(new CustomEvent('kmpr:friends-invite', { detail: { game, code } }))  (same thing)
 *   window.kmprFriends.available               → true when the visitor is logged in and friends are on
 *   window.kmprFriends.slot(publicId, opts)    → place for «دوست شویم» (doors.js; games: lib/friend-button.js)
 *   window.kmprFriends.box({ game, code })     → my friends beside the link of a waiting room (invites.js; same file)
 */
import { C, call } from './sync.js';
import { esc, fa, openAuth } from './ui.js';
import { toast } from './toast.js';
import { slot, initDoors, badge, learn } from './doors.js';
import { show, sheet, choose, box, asks, start, missed, initInvites } from './invites.js';
import { keepPush, offerPush, pushSettings } from './push.js';

const ok = () => !!(C.friends && C.user && C.visitor);
let data = null;

/** A fresh answer: the badge and the buttons of the page know it too. */
function took(r) {
	data = r;
	badge((r.incoming || []).length);
	[['friends', 'friends'], ['incoming', 'asked'], ['outgoing', 'sent']].forEach(([list, state]) => (r[list] || []).forEach((f) => learn(f.id, state)));
}

async function load() {
	const r = await call('/friends', null, { method: 'GET' });
	if (r.ok) took(r);
	return r;
}

/* ---------- /account/#friends panel ---------- */
function card(f, actions, cls = '') {
	const best = (f.best || []).map((b) => `<a class="ka-chip" href="${esc(b.url)}">${esc(b.title)}: <b>${fa(b.score)}</b></a>`).join('');
	return `<li class="ka-fr${cls}">
		<span class="ka-av ka-av--s ${f.online ? 'is-on' : ''}" aria-hidden="true">${esc(f.initials)}</span>
		<div class="ka-fr__b"><p class="ka-fr__n">${esc(f.name)} <small dir="ltr">@${esc(f.handle)}</small></p>
			<p class="ka-fr__s ${f.online ? 'is-on' : ''}">${f.online ? esc(f.status) : esc(f.seen || 'آفلاین')}${f.mute ? '، بی‌صدا' : ''}</p>
			${best ? `<div class="ka-chips">${best}</div>` : ''}</div>
		<div class="ka-fr__a">${actions}</div></li>`;
}

const pic = (d) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const DOTS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
/** Nobody here yet: the three ways, each with its door. */
const empty = () => `<div class="ka-ways"><p>هنوز دوستی نداری. سه راه دارد:</p><ul>
	<li>${pic('<rect x="2.500" y="7" width="19" height="11" rx="2"/><path d="M7 10.500v4M5 12.500h4M15.500 12.500h.01M18 11h.01"/>')}<span><b>از بازی</b>آخر هر مسابقهٔ آنلاین، «دوست شویم» را کنار اسم حریفت بزن.</span><a class="ka-btn ka-btn--ghost" href="${esc(C.games)}#lobby">لابی</a></li>
	<li>${pic('<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>')}<span><b>از رتبه‌ها</b>کنار اسم هر عضو همین دکمه هست.</span><a class="ka-btn ka-btn--ghost" href="${esc(C.games)}ranks/">رتبه‌ها</a></li>
	<li>${pic('<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>')}<span><b>با لینک</b>لینک دعوتت را برای هر کس بفرستی، می‌تواند درخواست بدهد.</span><button type="button" class="ka-btn ka-btn--ghost" data-share>فرستادن</button></li>
</ul></div>`;

const FEW = 8;
let all = false; // the whole list of friends is open
function panel(root) {
	const d = data;
	const friends = [...(d.friends || [])].sort((a, b) => !!b.online - !!a.online); // who can play now stands first
	const gameOpts = (d.games || []).map((g) => `<option value="${g.id}">${esc(g.title)}</option>`).join('');
	root.innerHTML = `
	<section class="ka-card" aria-labelledby="ka-fr-t">
		<h2 id="ka-fr-t" class="ka-h2">دوستان</h2>
		${(d.invites || []).length ? `<ul class="ka-list">${d.invites.map((i) => `<li class="ka-inv"><span><b>${esc(i.name)}</b> دعوتت کرد به «${esc(i.title)}»</span><a class="ka-btn" href="${esc(i.url)}">بریم</a><button type="button" class="ka-mini" data-notnow="${esc(i.id)}">الان نمی‌توانم</button></li>`).join('')}</ul>` : ''}
		<form class="ka-form ka-add" data-add novalidate>
			<label class="ka-f"><span class="ka-f__l">افزودن دوست با شناسه</span>
				<span class="ka-row"><input class="ka-in" name="handle" dir="ltr" placeholder="@player123" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="21"><button type="submit" class="ka-btn">درخواست</button></span></label>
			<p class="ka-err" data-err role="alert"></p>
		</form>
		${(d.incoming || []).length ? `<h3 class="ka-h3">درخواست‌های دوستی</h3><ul class="ka-list">${d.incoming.map((f) => card(f, `<button type="button" class="ka-btn" data-acc="${f.id}">قبول</button><button type="button" class="ka-btn ka-btn--ghost" data-dec="${f.id}">رد</button><button type="button" class="ka-mini" data-block="${f.id}">مسدود</button>`)).join('')}</ul>` : ''}
		<h3 class="ka-h3">دوستانم (${fa((d.friends || []).length)})</h3>
		${friends.length ? `<ul class="ka-list">${(all ? friends : friends.slice(0, FEW)).map((f) => card(f, `${gameOpts ? `<button type="button" class="ka-btn" data-inv="${f.id}" aria-label="دعوت ${esc(f.name)} به بازی">دعوت به بازی</button>` : ''}<details class="ka-menu"><summary class="ka-mini" aria-label="گزینه‌های بیشتر">${DOTS}</summary><div class="ka-menu__l"><button type="button" class="ka-mini" data-mute="${f.id}">${f.mute ? 'دعوت‌هایش باصدا' : 'دعوت‌هایش بی‌صدا'}</button><button type="button" class="ka-mini" data-rm="${f.id}">حذف از دوستان</button><button type="button" class="ka-mini" data-block="${f.id}">مسدود کردن</button></div></details>`, ' is-friend')).join('')}</ul>${friends.length > FEW && !all ? `<button type="button" class="ka-btn ka-btn--ghost" data-all>همهٔ دوستان (${fa(friends.length)})</button>` : ''}` : empty()}
		${(d.outgoing || []).length ? `<h3 class="ka-h3">در انتظار قبول</h3><ul class="ka-list">${d.outgoing.map((f) => card(f, `<button type="button" class="ka-mini" data-rm="${f.id}">لغو</button>`)).join('')}</ul>` : ''}
	</section>
	<section class="ka-card" aria-labelledby="ka-share-t">
		<h2 id="ka-share-t" class="ka-h2">لینک دعوت من</h2>
		<p class="ka-fine">شناسه‌ات: <b dir="ltr">@${esc(d.me.handle)}</b> — هر کس این لینک را باز کند می‌تواند درخواست دوستی بدهد.</p>
		<div class="ka-row"><input class="ka-in" dir="ltr" readonly value="${esc(d.me.link)}" data-link aria-label="لینک دعوت"><button type="button" class="ka-btn" data-share>اشتراک</button></div>
		<form class="ka-form" data-settings novalidate>
			<label class="ka-f"><span class="ka-f__l">تغییر شناسه</span><span class="ka-row"><input class="ka-in" name="handle" dir="ltr" value="${esc(d.me.handle)}" maxlength="20" autocapitalize="off" spellcheck="false"><button type="submit" class="ka-btn ka-btn--ghost">ذخیره</button></span></label>
			<label class="ka-check"><input type="checkbox" name="findable" ${d.me.findable ? 'checked' : ''}> <span>دیگران بتوانند پیدایم کنند و درخواست دوستی بفرستند</span></label>
			<button type="button" class="ka-mini" data-newlink>ساخت لینک دعوت تازه (لینک قبلی باطل می‌شود)</button>
			<p class="ka-err" data-err role="alert"></p>
		</form>
		${(d.blocked || []).length ? `<details class="ka-more"><summary>مسدودشده‌ها (${fa(d.blocked.length)})</summary><ul class="ka-list">${d.blocked.map((f) => `<li class="ka-row">${esc(f.name)} <button type="button" class="ka-mini" data-unblock="${f.id}">رفع مسدودی</button></li>`).join('')}</ul></details>` : ''}
	</section>`;
}

async function mountPanel(root) {
	if (!ok()) return;
	root.innerHTML = '<div class="ka-card"><p class="ka-fine">در حال بارگذاری دوستان…</p></div>';
	const r = await load();
	if (!r.ok) {
		root.innerHTML = `<div class="ka-card"><p class="ka-note">${esc(r.message || 'دوستان بارگذاری نشد.')}</p><button type="button" class="ka-btn ka-btn--ghost" data-again>دوباره</button></div>`;
		root.querySelector('[data-again]').addEventListener('click', () => mountPanel(root), { once: true });
		return;
	}
	const q = new URLSearchParams(window.location.search);
	if (q.get('add')) {
		const res = await call('/friends/request', { code: q.get('add') });
		history.replaceState(null, '', window.location.pathname + (document.querySelector('[data-acct-page]') ? '#friends' : ''));
		await load();
		panel(root);
		const err = root.querySelector('[data-add] [data-err]');
		err.textContent = res.message || '';
		err.classList.toggle('is-ok', !!res.ok);
		if (res.ok) offerPush();
	} else panel(root);
	show(data.invites, true);

	const act = async (path, body, b) => {
		if (b) b.disabled = true; // one tap, one answer
		if (b) b.classList.add('is-busy');
		const res = await call(path, body);
		if (res.ok && res.friends) took(res);
		panel(root);
		if (!res.ok && b) toast(esc(res.message || 'نشد؛ اینترنتت را نگاه کن و دوباره بزن.'), [], 3500);
		return res;
	};
	root.addEventListener('click', async (e) => {
		root.querySelectorAll('.ka-menu[open]').forEach((m) => !m.contains(e.target) && (m.open = false));
		const b = e.target.closest('button');
		if (!b) return;
		const id = (k) => b.dataset[k];
		if (b.dataset.acc) act('/friends/respond', { id: id('acc'), accept: true }, b).then((r) => r.ok && offerPush());
		else if (b.dataset.dec) act('/friends/respond', { id: id('dec'), accept: false }, b);
		else if (b.dataset.rm && confirm('مطمئنی؟')) act('/friends/remove', { id: id('rm') }, b);
		else if (b.dataset.block && confirm('این بازیکن مسدود شود؟ دیگر نمی‌تواند به تو درخواست یا دعوت بدهد.')) act('/friends/block', { id: id('block') }, b);
		else if (b.dataset.unblock) act('/friends/block', { id: id('unblock'), unblock: true }, b);
		else if (b.dataset.notnow) {
			await call('/friends/invite/ack', { inv: id('notnow'), s: 'no' });
			await load();
			panel(root);
		} else if (b.dataset.mute) {
			const f = data.friends.find((x) => x.id === id('mute'));
			const res = await call('/friends/push/settings', { mute: f.id, muted: !f.mute });
			if (res.ok) f.mute = !f.mute;
			panel(root);
			toast(res.ok ? (f.mute ? `دعوت‌های <b>${esc(f.name)}</b> بی‌صدا می‌آید؛ فقط همین‌جا می‌بینی.` : `از دعوت‌های <b>${esc(f.name)}</b> باخبر می‌شوی.`) : esc(res.message), [], 4000);
		}
		else if ('all' in b.dataset) {
			all = true;
			panel(root);
			root.querySelectorAll('.is-friend')[FEW]?.querySelector('button')?.focus({ preventScroll: true });
		} else if (b.dataset.newlink !== undefined) confirm('لینک قبلی دیگر کار نمی‌کند. لینک تازه ساخته شود؟') && act('/friends/settings', { new_link: true }, b);
		else if (b.dataset.share !== undefined) {
			const link = data.me.link;
			if (navigator.share) navigator.share({ title: 'با من دوست شو', text: 'در گیم‌سنتر با من دوست شو و با هم بازی کنیم:', url: link }).catch(() => {});
			else navigator.clipboard?.writeText(link).then(() => toast('لینک کپی شد.', [], 2500));
		} else if (b.dataset.inv) {
			const f = (data.friends || []).find((x) => x.id === id('inv'));
			if (f) choose(f, data.games || []);
		}
	});
	root.addEventListener('submit', async (e) => {
		e.preventDefault();
		const form = e.target;
		if (form.matches('[data-add]')) {
			const res = await call('/friends/request', { handle: form.elements.handle.value });
			if (res.ok) {
				await load();
				offerPush();
			}
			panel(root);
			const err = root.querySelector('[data-add] [data-err]');
			err.textContent = res.message || '';
			err.classList.toggle('is-ok', !!res.ok);
		} else if (form.matches('[data-settings]')) {
			const res = await act('/friends/settings', { handle: form.elements.handle.value, findable: form.elements.findable.checked });
			const err = root.querySelector('[data-settings] [data-err]');
			err.textContent = res.ok ? 'ذخیره شد.' : res.message;
			err.classList.toggle('is-ok', !!res.ok);
		}
	});
	root.addEventListener('change', (e) => {
		if (e.target.name === 'findable') e.target.form.requestSubmit();
	});
	// Light poll while the page is visible (status + new requests/invites); at once when the heartbeat brought news.
	const again = async () => {
		if (document.hidden || root.querySelector(':focus, details[open]') || document.querySelector('dialog[open]')) return;
		const r = await load();
		if (r.ok) {
			panel(root);
			show(r.invites, true);
		}
	};
	setInterval(again, 30000);
	window.addEventListener('kmpr:friends-changed', again);
}

/** The API stands before the page is ready: the games module may draw first. */
if (C.rest) {
	window.kmprFriends = {
		get available() {
			return ok();
		},
		invite: (game, code) => sheet(game, code),
		slot,
		box,
		asks,
		start,
		missed,
		list: () => (ok() ? load() : Promise.resolve({ ok: false })),
		open: () => (C.user ? (window.location.href = C.friendsPage || C.page + '#friends') : openAuth('login', 'برای دوست شدن وارد شو.')),
	};
}

export function initFriends() {
	initDoors();
	window.addEventListener('kmpr:friends-invite', (e) => sheet(e.detail?.game, e.detail?.code));
	if (!ok()) return;
	initInvites();
	keepPush();
	pushSettings();
	const root = document.querySelector('[data-friends-root]');
	if (!root) return;
	if (!root.closest('[hidden]')) return void mountPanel(root);
	// a closed section («پروفایل من»): asked for when it is opened
	const io = new IntersectionObserver((en) => {
		if (!en.some((x) => x.isIntersecting)) return;
		io.disconnect();
		mountPanel(root);
	});
	io.observe(root);
}
