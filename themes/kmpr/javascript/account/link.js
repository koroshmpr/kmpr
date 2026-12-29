/**
 * One player on several devices (inc/player-link.php): show a code / QR here, type or scan it there. The one who shows gives,
 * the one who types receives. Also: the hand-over from an app's browser (?carry=), the guest whose browser forgot them, and the
 * session of an account without e-mail. Opened by any [data-acct-link="show" | "enter"] and window.kmprAccounts.link(…).
 */
import { C, call, collect, readProfile, writeProfile, adopt, push } from './sync.js';
import { esc, fa, openAuth, forgetPages } from './ui.js';
import { toast } from './toast.js';
import { qrSvg } from './qr.js';
import { gentle } from '../games/lib/windows.js';

const WAIT = 'kmpr_link_wait'; // this guest has shown a code or handed over: maybe the server made an account of it meanwhile
const TOKEN = /^[0-9a-f]{40}$/;
const X = '<svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const ls = (fn) => {
	try {
		return fn(window.localStorage);
	} catch (e) {
		return null;
	}
};
const played = () => Object.values(readProfile().games || {}).some((g) => g && g.plays > 0);

/** Signed in meanwhile: the page has to come again with it. Never twice in a row (a browser without cookies would go round in circles). */
async function reload() {
	try {
		if (Date.now() - Number(sessionStorage.getItem('kmpr_resumed') || 0) < 60000) return false;
		sessionStorage.setItem('kmpr_resumed', String(Date.now()));
	} catch (e) {
		return false;
	}
	await forgetPages();
	window.location.reload();
	return true;
}

/* ---------- sheet ---------- */
let dlg = null;
function sheet(title, html, onClose) {
	dlg?.remove();
	const d = (dlg = document.createElement('dialog'));
	d.className = 'ka-dlg ka-link-dlg';
	d.setAttribute('aria-labelledby', 'ka-link-t');
	d.innerHTML = `<div class="ka-sheet"><div class="ka-sheet__hd"><span class="ka-sheet__grab" aria-hidden="true"></span>
		<p class="ka-sheet__t" id="ka-link-t" tabindex="-1" autofocus>${title}</p><button type="button" class="ka-x" data-close aria-label="بستن">${X}</button></div><div data-body>${html}</div></div>`;
	d.addEventListener('click', (e) => (e.target === d || e.target.closest('[data-close]')) && d.close());
	d.addEventListener('close', () => {
		onClose?.();
		setTimeout(() => d.remove(), 200);
	});
	document.body.appendChild(d);
	gentle(d).showModal();
	return { d, body: d.querySelector('[data-body]') };
}
const busy = (b, on) => {
	b.disabled = on;
	b.classList.toggle('is-busy', on);
};

/* ---------- this device shows the code ---------- */
export async function show() {
	const { d, body } = sheet('وصل کردن گوشی یا کامپیوتر دیگر', '<p class="ka-fine">یک لحظه…</p>');
	const p = readProfile();
	const r = await call('/link/new', { pid: p.id, data: collect() });
	if (!d.open) return;
	if (!r.ok) {
		body.innerHTML = `<p class="ka-note">${esc(r.message || 'نشد؛ دوباره امتحان کن.')}</p>`;
		return;
	}
	if (!C.user) ls((s) => s.setItem(WAIT, String(Date.now() + 864e5)));
	const url = `${C.games}#link=${r.token}`;
	const digits = r.code.replace(/\d/g, (x) => '۰۱۲۳۴۵۶۷۸۹'[x]);
	body.innerHTML = `<div class="ka-code">
			<div class="ka-code__qr">${qrSvg(url, 'QR برای وصل کردن دستگاه دیگر')}</div>
			<div class="ka-code__t"><p>در دستگاه دیگر دوربین را روی این بگیر؛ یا در پروفایل، تنظیمات، <b>«کد دارم»</b> را بزن و بنویس:</p>
			<p class="ka-code__n" dir="ltr" aria-label="کد ${esc(r.code.split('').join(' '))}"><span>${digits.slice(0, 4)}</span><span>${digits.slice(4)}</span></p></div>
		</div>
		<p class="ka-code__s" data-state role="status"><i aria-hidden="true"></i><span>منتظر دستگاه دیگر…</span></p>
		<button type="button" class="ka-btn ka-btn--ghost ka-btn--wide" data-copy>کپی لینک برای مرورگر دیگر همین گوشی</button>
		<p class="ka-fine">تا ده دقیقه و فقط یک بار کار می‌کند. به کس دیگری نده؛ هر که آن را بزند، به رکوردهای تو وصل می‌شود.</p>`;
	const state = body.querySelector('[data-state]'), copy = body.querySelector('[data-copy]');
	copy.addEventListener('click', async () => {
		let ok = true;
		await navigator.clipboard.writeText(url).catch(() => (ok = false));
		copy.textContent = ok ? 'کپی شد؛ در مرورگر دیگر بچسبان' : 'کپی نشد؛ از کد استفاده کن';
	});
	const say = (t, tone) => {
		state.className = `ka-code__s is-${tone}`;
		state.querySelector('span').textContent = t;
	};
	let timer = 0;
	const ask = async () => {
		clearTimeout(timer);
		if (!d.open) return;
		if (!document.hidden) {
			const q = await call('/link/state', { token: r.token });
			if (q.ok && q.state === 'done') {
				say('وصل شد ✓ از این به بعد همه‌چیز در هر دو یکی است.', 'ok');
				if (C.user) return void push('', true);
				await resume();
				return;
			}
			if (q.ok && q.state === 'gone') return say('وقت این کد تمام شد. پنجره را ببند و یک کد تازه بگیر.', 'end');
		}
		timer = setTimeout(ask, 2500);
	};
	document.addEventListener('visibilitychange', ask); // the link was opened in another tab of this phone
	d.addEventListener('close', () => {
		clearTimeout(timer);
		document.removeEventListener('visibilitychange', ask);
	});
	timer = setTimeout(ask, 2500);
}

/* ---------- this device types it ---------- */
export function enter(message = '') {
	return new Promise((done) => {
		const { body } = sheet('وصل شدن به بازیکن خودت', `<form class="ka-form" novalidate>
			<p class="ka-note">در دستگاه دیگرت برو به <b>پروفایل، تنظیمات، «دستگاه دیگرم را وصل کن»</b> و کدی را که می‌بینی این‌جا بنویس.</p>
			<input class="ka-in ka-in--code" name="code" inputmode="numeric" autocomplete="off" maxlength="11" dir="ltr" aria-label="کد هشت‌رقمی" placeholder="۱۲۳۴ ۵۶۷۸">
			<p class="ka-err" data-err role="alert">${esc(message)}</p>
			<button type="submit" class="ka-btn">پیدا کن</button>
			${C.user && !C.user.light ? '' : '<button type="button" class="ka-link" data-mail>با ایمیل حساب دارم</button>'}
		</form>`, done);
		const form = body.querySelector('form'), err = body.querySelector('[data-err]'), go = form.querySelector('[type=submit]');
		form.elements.code.addEventListener('input', () => (err.textContent = ''));
		form.addEventListener('submit', async (e) => {
			e.preventDefault();
			const code = form.elements.code.value;
			if (code.replace(/[^\d۰-۹٠-٩]/g, '').length !== 8) return void (err.textContent = 'کد هشت رقم دارد.');
			busy(go, true);
			const r = await call('/link/look', { code, pid: readProfile().id });
			busy(go, false);
			if (!r.ok) return void (err.textContent = r.message);
			if (r.same) return void (err.textContent = 'این کد مال همین بازیکن است؛ آن را در دستگاه دیگر بنویس.');
			who(body, r.who, { code });
		});
		body.addEventListener('click', (e) => {
			if (!e.target.closest('[data-mail]')) return;
			dlg.close();
			openAuth('login');
		});
	});
}

/** «Is this you?» Nothing happens before this yes. */
function who(body, w, by, carried = false) {
	const more = C.user || played();
	body.innerHTML = `<div class="ka-who"><span class="ka-av" aria-hidden="true">${esc(w.nickname.slice(0, 1))}</span><div><b>${esc(w.nickname)}</b><small>${w.plays ? `${fa(w.plays)} دست بازی` : 'تازه شروع کرده'}</small></div></div>
		<p class="ka-note">${carried ? 'با همین بازیکن ادامه می‌دهی؟' : 'این بازیکن خودت هستی؟'} ${more ? 'رکوردها و مدال‌های این دستگاه هم به آن اضافه می‌شود.' : 'رکوردها، مدال‌ها و مرحله‌هایت این‌جا هم می‌آید.'}</p>
		<p class="ka-err" data-err role="alert"></p>
		<div class="ka-who__a"><button type="button" class="ka-btn" data-yes>بله، خودمم</button><button type="button" class="ka-btn ka-btn--ghost" data-close>نه</button></div>
		<p class="ka-fine">اگر این اسم را نمی‌شناسی یا لینک را کس دیگری فرستاده، «نه» را بزن.</p>`;
	const err = body.querySelector('[data-err]');
	body.querySelector('[data-yes]').addEventListener('click', async (e) => {
		const b = e.currentTarget;
		busy(b, true);
		const r = await call('/link/join', { ...by, pid: readProfile().id, data: collect() });
		if (r.ok && r.user) {
			adopt(r.user, r.pid, r.data);
			ls((s) => s.removeItem(WAIT));
			err.textContent = 'وصل شد ✓';
			err.classList.add('is-ok');
			await forgetPages();
			return void setTimeout(() => window.location.reload(), 350);
		}
		busy(b, false);
		err.textContent = r.message || 'وصل نشد؛ دوباره امتحان کن.';
		if (r.code === 'turn') {
			b.replaceWith(Object.assign(document.createElement('button'), { type: 'button', className: 'ka-btn', textContent: 'این‌جا کد بگیر', onclick: show }));
		}
	});
}

/* ---------- arriving with a link ---------- */
/** #link=TOKEN (QR, copied link) or ?carry=TOKEN (hand-over). The address is cleaned at once. Resolves when the question is answered. */
export async function arrive() {
	const u = new URL(window.location.href);
	const link = (u.hash.match(/^#link=([0-9a-f]{40})$/) || [])[1], carry = u.searchParams.get('carry') || '';
	if (!link && !carry) return;
	if (link) u.hash = '';
	// an app's own browser is where the ticket came from: there it stays in the address, so that «open in browser» takes it along
	const source = ls((s) => s.getItem('kmpr_carry_mine')) === carry && carry;
	if (carry && !source) u.searchParams.delete('carry');
	window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
	const token = link || carry;
	if (source || !TOKEN.test(token)) return;
	if (carry && ls((s) => s.getItem('kmpr_carried')) === carry) return; // the start address of the app says it on every start
	const r = await call('/link/look', { token, pid: readProfile().id });
	if (carry && !r.offline) ls((s) => s.setItem('kmpr_carried', carry));
	if (!r.ok) return carry ? undefined : enter(r.message);
	if (r.same) return void (link && toast('این لینک مال همین بازیکن است؛ در دستگاه دیگر بازش کن.', [], 6000));
	await new Promise((done) => who(sheet(carry ? 'خوش آمدی' : 'وصل شدن به بازیکن خودت', '', done).body, r.who, { token }, !!carry));
}

/** The ticket for the address that leaves an app's browser, '' when there is nothing to take along. */
let ticket = null;
export function carry() {
	const p = readProfile();
	if (!p.nickname || (C.user && C.owner)) return Promise.resolve('');
	return (ticket ||= call('/link/new', { pid: p.id, data: collect(), carry: 1 }).then((r) => {
		if (!r.ok) return '';
		ls((s) => {
			s.setItem('kmpr_carry_mine', r.token);
			if (!C.user) s.setItem(WAIT, String(Date.now() + 14 * 864e5));
		});
		return r.token;
	}));
}

/* ---------- the server knows this browser ---------- */
/** Opens the session of an account without e-mail again. true = the page reloads. */
export async function resume() {
	const r = await call('/device', { pid: readProfile().id });
	if (!r.ok || !r.signed) return r.member ? 'member' : false;
	ls((s) => s.removeItem(WAIT));
	return reload();
}

/** A browser without a name: did it play here before (Safari forgets after seven days)? true = it is somebody again. */
export async function known() {
	const r = await call('/device', {});
	if (r.ok && r.signed) return reload();
	if (!r.ok || !r.player) return false;
	const p = readProfile();
	if (p.nickname) return true;
	writeProfile({ ...p, id: r.player.id, nickname: r.player.nickname, avatar: r.player.avatar });
	window.dispatchEvent(new CustomEvent('kmpr:profile-reload'));
	window.dispatchEvent(new CustomEvent('kmpr:profile-changed'));
	return true;
}

export function initLink() {
	window.kmprArriving = arrive().catch(() => {});
	document.addEventListener('click', (e) => {
		const b = e.target.closest('[data-acct-link]');
		if (!b) return;
		e.preventDefault();
		document.querySelectorAll('dialog.ka-dlg[open]').forEach((x) => x.close());
		if (b.dataset.acctLink === 'show') show();
		else enter();
	});
	if (C.user) return;
	const until = Number(ls((s) => s.getItem(WAIT)) || 0);
	if (until > Date.now()) resume();
	else if (until) ls((s) => s.removeItem(WAIT));
}
