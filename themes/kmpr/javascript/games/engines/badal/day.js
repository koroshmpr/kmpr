/**
 * «بدلکار» — «صحنهٔ روز»: one scene for everybody, five takes a day, the best one counts. The server plays every take again
 * (inc/games-badal.php); a take that could not be sent waits on this device and goes with the next visit of the same day.
 */
import { api as rest } from '../../lib/api.js';
import { store } from '../../lib/store.js';
import { playerAvatar } from '../../lib/match.js';
import { fa, esc } from '../../lib/util.js';
import { FILMS } from './films.js';
import { DIRECTORS } from './people.js';
import { MOODS } from './sets.js';
import { POOL } from './pool.js';
import { CALL, wishText } from './talk.js';
import { today, sceneOf } from './duel.js';

const TAKES = 5;
async function call(path, body = {}) {
	const g = window.kmprGames || {}, p = store.player;
	try {
		const r = await fetch(`${(g.rest || '/wp-json/kmpr/v1/games').replace(/\/$/, '')}/badal/${path}`, {
			method: 'POST', cache: 'no-store', credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json', ...(g.nonce ? { 'X-WP-Nonce': g.nonce } : {}) },
			body: JSON.stringify({ player_id: p.id, nickname: p.nickname || rest.userName || '', avatar: p.avatar, ...body }),
		});
		return (await r.json()) || { ok: false };
	} catch (e) {
		return { ok: false, code: 'net', message: 'اینترنت وصل نیست. برداشتت همین‌جا می‌ماند و بعد فرستاده می‌شود.' };
	}
}

/** x: { menu, go(kind, scene, left), watch(scene, takes, back), face, open(html, cb), later(f): not under a finger } of cut-scene.js */
export function createDay(k, x) {
	let D = null, on = false, note = '', sending = null;
	const day = () => (D ? D.day : today());
	const mem = () => { const m = k.store.get('day', null); return m && m.d === day() ? m : { d: day(), n: 0, best: 0, q: [] }; };
	const gone = () => Math.min(TAKES, Math.max(D ? D.tries : 0, mem().n));
	const left = () => TAKES - gone();
	const scene = () => (D && POOL[D.scene] ? D.scene : sceneOf(day()));

	/** Send what waits, then take the newest table. */
	const sync = () => (sending ||= (async () => {
		let res = null;
		for (let q = mem().q; q.length; q = mem().q) {
			res = await call('take', q[0]);
			if (!res.ok && ['net', 'rate', 'db', undefined].includes(res.code)) break;
			const m = mem();
			m.q.shift();
			k.store.set('day', m);
			if (res.ok) D = res;
		}
		if (!res || (!res.ok && res.code !== 'net')) res = await call('day');
		if (res.ok) D = res;
		note = res.ok ? '' : res.message || 'جدول امروز نرسید. کمی بعد دوباره سر بزن.';
		sending = null;
		x.later(() => on && page(true));
	})());

	function page(again = false) {
		const c = scene(), p = POOL[c], f = FILMS.find((q) => q.id === p.f), d = DIRECTORS[p.f], m = MOODS[f.mood], n = left(), best = Math.max(D ? D.best : 0, mem().best), nick = store.player.nickname || rest.userName || '';
		const typed = again && k.ui.querySelector('[data-nick]'), was = typed ? typed.value : nick, busy = typed && document.activeElement === typed;
		const top = D && D.top.length ? `<ol class="bd__top">${D.top.map((r, i) => `<li${r.me ? ' class="is-me"' : ''}><b>${fa(i + 1)}</b>${playerAvatar(r, 30)}<span>${esc(r.nick)}</span><i>${'★'.repeat(r.stars)}</i><strong>${fa(r.pts)}</strong></li>`).join('')}${D.rank > 10 ? `<li class="is-me"><b>${fa(D.rank)}</b>${playerAvatar('me', 30)}<span>${esc(nick || 'تو')}</span><i>${'★'.repeat(D.stars)}</i><strong>${fa(D.best)}</strong></li>` : ''}</ol>` : `<p class="bd__none">${note || (D ? 'هنوز کسی نپریده. اولین نفر باش!' : 'جدول امروز دارد می‌رسد…')}</p>`;
		const html = `<div class="bd__card bd__day" style="--a:${m.sky[1]};--b:${m.sky[3]}"><div class="bd__head"><canvas width="240" height="208"></canvas><div><small>${f.name} · ${d.name}</small><h3>صحنهٔ روز</h3><p>«${CALL[p.f][0]}»</p></div></div>
			<p class="bd__goal">${wishText(f, p.wish, fa)}، سه حلقه را بگیر و درست وسط فرود بیا</p>
			<div class="bd__sum"><span aria-label="${fa(n)} برداشت مانده">${Array.from({ length: TAKES }, (_, i) => `<i${i < n ? ' class="is-on"' : ''}></i>`).join('')}<em>${n ? `${fa(n)} برداشت مانده` : 'برداشت‌ها تمام شد'}</em></span>${best ? `<span><b>${fa(best)}</b> بهترین تو${D && D.rank ? `، رتبهٔ ${fa(D.rank)} از ${fa(D.of)}` : ''}</span>` : ''}</div>
			${n && !store.player.nickname ? `<label class="bd__nick">اسمت در جدول<input data-nick maxlength="24" placeholder="مهمان" value="${esc(was)}" autocomplete="nickname"></label>` : ''}
			${n ? `<button type="button" class="cn__go" data-do="go" data-main>${gone() ? 'یک برداشت دیگر' : 'فیلم‌برداری!'}</button>` : `${D && D.top.some((r) => r.take) ? '<button type="button" class="cn__go" data-do="watch" data-main>تماشای بهترین‌های امروز</button>' : ''}<p class="bd__none">صحنهٔ بعدی نیمه‌شب می‌آید.</p>`}
			${top}
			${D && D.was && D.was.take ? `<button type="button" class="bd__was" data-do="was">${playerAvatar(D.was, 30)}<span>برندهٔ دیروز: <b>${esc(D.was.nick)}</b> با ${fa(D.was.pts)}</span><em>ببین</em></button>` : ''}
			<div class="bd__foot">${best ? '<button type="button" class="bd__back" data-do="share">به دوستت بگو</button>' : ''}<button type="button" class="bd__back" data-do="back">برگشت</button></div></div>`;
		on = true;
		const y = again ? k.ui.querySelector('.cn__panel').scrollTop : 0;
		const el = x.open(html, (v, b) => {
			const i = el.querySelector('[data-nick]'), t = i ? i.value.trim().slice(0, 24) : '';
			if (t) store.set('nickname', t);
			if (v === 'share') return share(best, b);
			on = false;
			if (v === 'go') return x.go('day', scene(), left());
			if (v === 'watch') return x.watch(scene(), D.top.filter((r) => r.take).slice(0, 3).map((r) => ({ ...r.take, name: r.me ? 'تو' : r.nick })), () => page());
			if (v === 'was') return x.watch(D.was.scene, [{ ...D.was.take, name: D.was.nick }], () => page());
			return x.menu();
		}, again);
		x.face(el.querySelector('canvas'), d, 'shout', 1.05);
		el.scrollTop = y;
		if (busy) { const i = el.querySelector('[data-nick]'); i && i.focus({ preventScroll: true }); }
		if (!again) sync();
	}
	const share = async (best, b) => {
		const url = k.api.sendUrl, t = `در «صحنهٔ روز» بدلکار ${fa(best)} امتیاز گرفتم. تو چند می‌گیری؟`;
		try {
			if (navigator.share) await navigator.share({ text: t, url });
			else {
				await navigator.clipboard.writeText(`${t} ${url}`);
				b.textContent = 'کپی شد';
			}
			k.api.sent();
		} catch (e) { /* closed */ }
	};
	return {
		page, left,
		leave() { on = false; },
		/** A take begins: from now on it is gone, whatever happens to the page. */
		began() { const m = mem(); m.n = gone() + 1; k.store.set('day', m); return m.n - 1; },
		took(no, t, pts) { const m = mem(); m.best = Math.max(m.best, pts); m.q.push({ day: m.d, k: no, ...t }); k.store.set('day', m); sync(); },
		get data() { return D; },
		/** For the first page. */
		line() { const n = left(), r = D && D.day === today() && D.rank; return r ? `رتبهٔ ${fa(r)} از ${fa(D.of)}${n ? `، ${fa(n)} برداشت مانده` : ''}` : n ? `${fa(n)} برداشت، یک جدول` : 'امروز تمام شد'; },
		scene,
	};
}
