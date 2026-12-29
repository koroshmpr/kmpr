/**
 * Game Center hub: "your best" on cards, continue playing, daily challenge, online lobby; also the header
 * of every game page. The player's own page is profile.js.
 * The lobby lives on the presence heartbeat of pwa.js (every 5 s there): who is here, who waits, requests for me (lib/ask.js).
 */
import { busy, leave } from './lib/going.js';
import { store } from './lib/store.js';
import { api as rest, online } from './lib/api.js';
import { avatarSvg } from './lib/avatar.js';
import { dayKey, playDays } from './lib/streak.js';
import { fa, esc } from './lib/util.js';
import { wallLight } from './lib/wall-light.js';
import { foundCount, secrets } from './lib/secrets.js';
import { friendSlot } from './lib/friend-button.js';
import { askButton, initAsks } from './lib/ask.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let games = [];

const gameByEngine = (e) => games.find((g) => g.engine === e);

function bests() {
	$$('[data-game-best]').forEach((el) => {
		const g = store.game(el.dataset.gameBest);
		el.textContent = g.best > 0 ? fa(g.best) : '—';
		const chip = el.closest('[data-best-wrap]');
		if (chip) chip.hidden = !(g.best > 0);
	});
}

/* ---------- game header: player chip + global sound ---------- */
const SOUND_ON = '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
const SOUND_OFF = '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="m22 9-6 6M16 9l6 6"/></svg>';

function headerBar() {
	const p = store.player;
	$$('[data-gh-avatar]').forEach((av) => (av.innerHTML = avatarSvg(p.hash || p.id, p.avatar || {}, 36)));
	const n = $('[data-gh-name]');
	if (n) n.textContent = p.nickname || 'بازیکن مهمان';
	const list = $$('[data-gh-sound]');
	const paint = () => {
		const on = !!store.player.sound;
		list.forEach((b) => {
			b.setAttribute('aria-pressed', String(on));
			b.setAttribute('aria-label', on ? 'قطع صدای بازی‌ها' : 'روشن کردن صدای بازی‌ها');
			const ic = b.querySelector('[data-ic]');
			if (ic) ic.innerHTML = on ? SOUND_ON : SOUND_OFF;
			const t = b.querySelector('[data-t]');
			if (t) t.textContent = on ? 'صدا: روشن' : 'صدا: خاموش';
		});
	};
	if (list.length && !list[0].dataset.bound) {
		list[0].dataset.bound = '1';
		list.forEach((b) =>
			b.addEventListener('click', () => {
				store.set('sound', !store.player.sound);
				paint();
				window.dispatchEvent(new CustomEvent('kmpr:sound', { detail: !!store.player.sound }));
			})
		);
		window.addEventListener('kmpr:sound-changed', paint);
	}
	paint();
}

/* The hero's games go to the end of cookie `kc_seen`; the server shows the others first (kmpr_games_hero_picks). */
function noteSeen(ids) {
	const was = ((document.cookie.match(/(?:^|; )kc_seen=([\d.]*)/) || [])[1] || '').split('.');
	const list = [...was.filter((id) => id && !ids.includes(id)), ...ids].slice(-150);
	document.cookie = `kc_seen=${list.join('.')}; path=/; max-age=15552000; samesite=lax`;
}

/* ---------- spotlight carousel ---------- */
function spotlight() {
	const root = $('[data-gc-spot]');
	if (!root) return;
	const slides = $$('[data-gc-slide]', root);
	const dots = $$('[data-gc-dot]', root);
	noteSeen(slides.map((s) => s.dataset.id));
	if (slides.length < 2) return;
	let i = 0;
	let timer = 0;
	const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	/** Only the open slide has its picture in the page; the next one gets it two seconds before its turn, or when a finger comes near. */
	const load = (s) => s && s.querySelectorAll('img[data-src]').forEach((img) => {
		if (img.dataset.srcset) img.srcset = img.dataset.srcset;
		img.src = img.dataset.src;
		delete img.dataset.src;
	});
	const show = (n) => {
		i = (n + slides.length) % slides.length;
		slides.forEach((s, k) => {
			const on = k === i;
			s.classList.toggle('is-active', on);
			s.toggleAttribute('aria-hidden', !on);
			const a = s.querySelector('.gc-play');
			if (a) a.tabIndex = on ? 0 : -1;
			if (on) load(s);
		});
		dots.forEach((d, k) => d.setAttribute('aria-selected', String(k === i)));
		// phones: the card of the game on show comes into view, the page itself never moves
		const row = $('.kc-picks', root), card = dots[i];
		if (row && card && row.scrollWidth > row.clientWidth + 4) {
			const a = row.getBoundingClientRect(), c = card.getBoundingClientRect();
			row.scrollBy({ left: c.left + c.width / 2 - (a.left + a.width / 2), behavior: reduce ? 'instant' : 'smooth' });
		}
	};
	const play = () => {
		clearTimeout(timer);
		if (reduce || document.hidden) return;
		timer = setTimeout(() => {
			load(slides[(i + 1) % slides.length]);
			timer = setTimeout(() => {
				show(i + 1);
				play();
			}, 2500);
		}, 4500);
	};
	// Karcade picks are links: hover / focus previews the game in the hero, click opens it.
	dots.forEach((d) => {
		const pick = () => {
			if (Number(d.dataset.gcDot) !== i) show(Number(d.dataset.gcDot));
			clearTimeout(timer);
		};
		if (d.tagName === 'A') {
			d.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && pick());
			// a finger first brings the game up into the hero; a tap on the one already there opens it
			let was = -1;
			d.addEventListener('pointerdown', (e) => (was = e.pointerType === 'mouse' ? -1 : i));
			d.addEventListener('focus', () => was < 0 && pick());
			d.addEventListener('click', (e) => {
				const n = Number(d.dataset.gcDot), other = was >= 0 && was !== n;
				was = -1;
				if (!other || e.metaKey || e.ctrlKey) return;
				e.preventDefault();
				show(n);
				play();
			});
		} else {
			d.addEventListener('click', () => {
				show(Number(d.dataset.gcDot));
				play();
			});
		}
	});
	root.addEventListener('pointerenter', () => {
		clearTimeout(timer);
		root.classList.add('is-paused');
	});
	// the device and its sticker lean a little towards the mouse
	const feat = $('.kc-feat', root);
	root.addEventListener('pointerdown', () => slides.forEach(load), { once: true, passive: true });
	root.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && slides.forEach(load), { once: true });
	if (!reduce) feat.addEventListener('pointermove', (e) => {
		if (e.pointerType !== 'mouse') return;
		const r = feat.getBoundingClientRect();
		feat.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(2));
		feat.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(2));
	});
	// a swipe over the hero turns to the next game (right to left page: the next one waits on the left)
	let from = null, swiped = false;
	feat.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; swiped = false; }, { passive: true });
	feat.addEventListener('touchend', (e) => {
		if (!from) return;
		const dx = e.changedTouches[0].clientX - from[0], dy = e.changedTouches[0].clientY - from[1];
		from = null;
		if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
		swiped = true;
		show(i + (dx > 0 ? 1 : -1));
		play();
	}, { passive: true });
	feat.addEventListener('click', (e) => { if (swiped) { e.preventDefault(); swiped = false; } }, true);
	root.addEventListener('pointerleave', () => {
		root.classList.remove('is-paused');
		play();
	});
	root.addEventListener('focusin', () => clearTimeout(timer));
	document.addEventListener('visibilitychange', play);
	new IntersectionObserver((en) => { root.classList.toggle('is-off', !en[0].isIntersecting); en[0].isIntersecting ? play() : clearTimeout(timer); }).observe(root);
}

/* ---------- rails: arrow buttons ---------- */
function rails() {
	$$('[data-gc-rail]').forEach((rail) => {
		const track = rail.querySelector('.gc-rail__track');
		const btns = $$('[data-rail-dir]', rail);
		const nav = rail.querySelector('.gc-rail__nav');
		const update = () => {
			const max = track.scrollWidth - track.clientWidth;
			const pos = Math.abs(track.scrollLeft);
			btns.forEach((b) => (b.disabled = Number(b.dataset.railDir) < 0 ? pos < 4 : pos > max - 4));
			if (nav) nav.style.visibility = max < 8 ? 'hidden' : '';
		};
		btns.forEach((b) =>
			b.addEventListener('click', () => {
				// RTL: "next" scrolls toward the inline end (negative scrollLeft).
				track.scrollBy({ left: -Number(b.dataset.railDir) * track.clientWidth * 0.85, behavior: 'smooth' });
			})
		);
		track.addEventListener('scroll', update, { passive: true });
		window.addEventListener('resize', update, { passive: true });
		update();
	});
}

/* ---------- starfield (cheap canvas; paused offscreen / hidden / reduced motion) ---------- */
function starfield() {
	const c = $('[data-gc-stars]');
	if (!c) return;
	const ctx = c.getContext('2d');
	const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	let w = 0;
	let h = 0;
	let stars = [];
	let raf = 0;
	let visible = true;
	let last = 0;
	const draw = (dt) => {
		ctx.clearRect(0, 0, w, h);
		for (const s of stars) {
			s.y += s.z * 12 * dt;
			s.t += dt * 2;
			if (s.y > h) {
				s.y = 0;
				s.x = Math.random() * w;
			}
			ctx.globalAlpha = Math.max(0.1, 0.25 + s.z * 0.5 + Math.sin(s.t) * 0.15);
			ctx.fillStyle = s.z > 0.85 ? '#fde68a' : '#e2e8f0';
			const r = s.z * 1.6;
			ctx.fillRect(s.x, s.y, r, r);
		}
		ctx.globalAlpha = 1;
	};
	const fit = () => {
		const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
		w = c.clientWidth;
		h = c.clientHeight;
		c.width = Math.round(w * dpr);
		c.height = Math.round(h * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const n = Math.min(140, Math.round((w * h) / 9000));
		stars = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, z: 0.2 + Math.random() * 0.8, t: Math.random() * 6 }));
		draw(0);
	};
	const loop = (t) => {
		const dt = Math.min(0.05, (t - last) / 1000 || 0);
		last = t;
		draw(dt);
		raf = requestAnimationFrame(loop);
	};
	const start = () => {
		cancelAnimationFrame(raf);
		if (reduce || !visible || document.hidden) return;
		last = performance.now();
		raf = requestAnimationFrame(loop);
	};
	fit();
	new ResizeObserver(() => fit()).observe(c);
	new IntersectionObserver((en) => {
		visible = en[0].isIntersecting;
		if (visible) start();
		else cancelAnimationFrame(raf);
	}).observe(c);
	document.addEventListener('visibilitychange', start);
}


function continuePlaying() {
	const el = $('[data-continue]');
	if (!el) return;
	const played = Object.entries(store.player.games)
		.filter(([slug, g]) => g.at && gameByEngine(slug))
		.sort((a, b) => b[1].at - a[1].at)
		.slice(0, 6);
	const rail = el.closest('[data-continue-rail]');
	if (!played.length) {
		if (rail) rail.hidden = true;
		return;
	}
	if (rail) rail.hidden = false;
	el.innerHTML = played
		.map(([slug, g]) => {
			const gm = gameByEngine(slug);
			return `<li class="gc-rail__item"><a href="${esc(gm.url)}" class="gc-card group" style="--accent:${esc(gm.accent)}">
				<span class="gc-card__chips">${g.best ? `<span class="gc-chip gc-chip--best">★ ${fa(g.best)}</span>` : ''}</span>
				<span class="gc-card__icon">${gm.icon || ''}</span>
				<span class="gc-card__title">${esc(gm.title)}</span>
				<span class="gc-card__meta">${fa(g.plays)} بار بازی کرده‌اید</span>
				<span class="gc-card__play"><svg width="14" height="14" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 7 5.5Z"/></svg>ادامه</span>
			</a></li>`;
		})
		.join('');
}


function daily() {
	const today = dayKey();
	const d = store.player.daily && store.player.daily.date === today ? store.player.daily : {};
	$$('[data-daily]').forEach((el) => {
		const best = d[el.dataset.engine] || 0;
		const most = $('[data-daily-best]', el), line = most.dataset.dailyBest; // the hub says it in words, the profile page as a number
		if (!line) most.textContent = best ? fa(best) : '—';
		else if (best) most.textContent = line.replace('{n}', fa(best));
		$('[data-daily-done]', el).hidden = best < Number(el.dataset.target);
		el.classList.toggle('is-done', best >= Number(el.dataset.target));
		const bar = $('[data-daily-bar]', el), need = $('.kc-td__need', el), left = $('[data-daily-left]', el);
		const ring = $('[data-daily-ring]', el);
		if (ring) ring.style.strokeDashoffset = 100 - Math.min(100, (best / Number(el.dataset.target)) * 100);
		if (bar) bar.style.width = `${Math.min(100, Math.round((best / Number(el.dataset.target)) * 100))}%`;
		const cta = $('[data-daily-cta]', el);
		if (cta && best >= Number(el.dataset.target)) cta.textContent = 'باز هم بازی کن';
		if (need) need.hidden = best >= Number(el.dataset.target);
		if (left) {
			const now = new Date(), h = 23 - now.getHours();
			left.textContent = (left.dataset.dailyLeft ? '' : '، ') + (h > 0 ? `${fa(h)} ساعت مانده` : `${fa(60 - now.getMinutes())} دقیقه مانده`);
		}
	});
}

/* ---------- «یک بازی شانسی»: prefers games never played on this device ---------- */
function quickPlay() {
	const a = $('[data-quick-play]');
	if (!a || !games.length) return;
	const fresh = games.filter((g) => !(store.player.games[g.engine] && store.player.games[g.engine].plays));
	const label = $('[data-quick-label]', a);
	if (label) label.textContent = fresh.length ? `${fa(fresh.length)} بازی هنوز امتحان نکرده‌ای` : 'همه را امتحان کرده‌ای؛ این بار شانسی!';
	a.addEventListener('click', (e) => {
		if (e.metaKey || e.ctrlKey || e.shiftKey) return;
		const pool = fresh.length ? fresh : games;
		const g = pool[Math.floor(Math.random() * pool.length)];
		if (!g || !g.url) return;
		e.preventDefault();
		if (a.classList.contains('is-rolling')) return;
		a.classList.add('is-rolling');
		const t = $('.gc-now__t', a), reel = $('[data-quick-reel]', a);
		const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!reel || calm) return leave(a, g.url);
		// a drum of posters that slows down and stops on the pick
		const stops = [...Array(7)].map(() => pool[Math.floor(Math.random() * pool.length)]).concat(g);
		reel.innerHTML = `<span class="kc-reel__drum">${stops.map((x) => `<img src="${esc(x.shot || x.cover)}" width="800" height="500" alt="">`).join('')}</span>`;
		if (label) label.textContent = 'ببینیم چه درمی‌آید…';
		requestAnimationFrame(() => requestAnimationFrame(() => reel.firstChild.classList.add('is-go')));
		setTimeout(() => t && (t.textContent = g.title), 1150);
		setTimeout(() => leave(a, g.url), 1750);
	});
}

/** The machine at the end of the wall gives a game never played here. */
function machine() {
	const b = $('[data-kc-machine]');
	const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (b && games.length) b.addEventListener('click', () => {
		if (b.classList.contains('is-go')) return;
		const fresh = games.filter((g) => !(store.player.games[g.engine] || {}).plays), pool = fresh.length ? fresh : games, g = pool[Math.floor(Math.random() * pool.length)];
		b.classList.add('is-go');
		$('b', b).textContent = g.title;
		$('small', b).textContent = 'این یکی مال تو؛ برویم!';
		setTimeout(() => leave(b, g.url), calm ? 0 : 1100);
	});
}

/* ---------- play streak (lib/streak.js) ---------- */
function streak() {
	const el = $('[data-gc-streak]');
	if (!el) return;
	const p = store.player;
	const { day, has, today, n } = playDays();
	let played = 0;
	let records = 0;
	games.forEach((g) => {
		const s = p.games[g.engine];
		if (s && s.plays) played++;
		if (s && s.best > 0) records++;
	});
	if (!played) return; // keep the friendly first-time copy
	const title = $('[data-streak-title]', el);
	const sub = $('[data-streak-sub]', el);
	const bar = $('[data-streak-bar]', el);
	el.classList.toggle('is-hot', n >= 2);
	// «ادامه بده»: the last game played on this device.
	const last = Object.entries(p.games || {})
		.filter(([slug, g]) => g && g.at && gameByEngine(slug))
		.sort((a, b) => b[1].at - a[1].at)[0];
	if (last && el.tagName === 'A') {
		const gm = gameByEngine(last[0]);
		el.href = gm.url;
		const k = $('[data-resume-k]', el);
		if (k) k.textContent = 'ادامه بده';
		const img = $('[data-resume-img]', el);
		if (img && (gm.shot || gm.cover)) img.src = gm.shot || gm.cover;
		title.textContent = gm.title;
		(gm.look || []).forEach((c, i) => el.style.setProperty(i ? '--b' : '--a', c));
		sub.textContent = last[1].best > 0 ? `رکوردت ${fa(last[1].best)} است؛ یک دست دیگر بزن و بشکنش` : `${fa(last[1].plays || 1)} بار بازی کرده‌ای؛ هنوز تمام نشده`;
		const cta = $('[data-resume-cta]', el);
		if (cta) cta.textContent = last[1].best > 0 ? 'رکوردت را بزن' : 'یک دست دیگر';
		// the last seven days, today at the end
		const week = $('[data-streak-days]', el);
		if (week) {
			week.innerHTML = [6, 5, 4, 3, 2, 1, 0].map((i) => { const x = new Date(); x.setDate(x.getDate() - i); return `<i class="${has.has(day(x)) ? 'is-on' : ''}${i ? '' : ' is-now'}">${'یدسچپجش'[x.getDay()]}</i>`; }).join('') + `<span>${n > 1 ? `${fa(n)} روز پشت‌سرهم` : has.has(today) ? 'امروز بازی کردی' : 'امروز را هم روشن کن'}</span>`;
			week.hidden = false;
		}
	} else {
		title.textContent = n > 1 ? `${fa(n)} روز پشت‌سرهم بازی!` : has.has(today) ? 'امروز بازی کردی' : 'امروز یک دست بزن';
		sub.textContent = `${fa(played)} از ${fa(games.length)} بازی امتحان شده، ${fa(records)} رکورد`;
	}
	if (bar) bar.style.width = `${Math.round((played / Math.max(1, games.length)) * 100)}%`;
}

async function sync() {
	try {
		const res = await rest.player(store.player.id);
		if (!res || !res.ok) return;
		if (res.player) store.set('hash', res.player);
		(res.games || []).forEach((g) => g.engine && store.merge(g.engine, g));
		if (res.profile) {
			if (!store.player.nickname && res.profile.nickname) store.set('nickname', res.profile.nickname);
			if (!store.player.avatar && res.profile.avatar) store.set('avatar', res.profile.avatar);
		}
		renderAll();
	} catch (e) {
		/* offline */
	}
}

function renderAll() {
	headerBar();
	bests();
	continuePlaying();
	daily();
	streak();
}

/**
 * Changes a list the way an app does: rows that stay keep their element (and focus), the ones that move slide to their
 * place and new ones come up softly. Rows carry data-k.
 */
function soft(ul, html) {
	if (ul._html === html) return;
	ul._html = html;
	const lively = ul.offsetParent && ul.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const old = new Map([...ul.children].filter((el) => el.dataset.k).map((el) => [el.dataset.k, { el, y: el.offsetTop }]));
	const tpl = document.createElement('template'), focus = document.activeElement;
	tpl.innerHTML = html;
	const rows = [...tpl.content.children].map((el) => {
		const was = old.get(el.dataset.k), src = el.outerHTML;
		if (was && was.el._src === src) return was.el;
		el._src = src;
		return el;
	});
	ul.replaceChildren(...rows);
	if (focus && ul.contains(focus)) focus.focus({ preventScroll: true });
	if (!lively) return;
	let i = 0;
	rows.forEach((el) => {
		const was = old.get(el.dataset.k), dy = was ? was.y - el.offsetTop : 0;
		if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' });
		else if (!was) el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: Math.min(i++, 6) * 35, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
	});
}

/* ---------- lobby + top players ---------- */
let waiting = new Set(); // players with an open room: they stand in the list above, not twice
function lobbyStart() {
	const box = $('[data-lb-start]');
	if (!box) return;
	const KEY = 'kmpr_lb_game';
	const sync = () => {
		const r = box.querySelector('input[name="lb-game"]:checked');
		if (!r) return;
		$('[data-lb-find]').href = `${r.dataset.url}?find=1`;
		$('[data-lb-invite]').href = `${r.dataset.url}?create=1`;
	};
	try {
		const last = localStorage.getItem(KEY);
		const r = last && [...box.querySelectorAll('input[name="lb-game"]')].find((x) => x.value === last);
		if (r) r.checked = true;
	} catch (e) {
		/* ignore */
	}
	sync();
	box.addEventListener('change', (e) => {
		if (e.target.name !== 'lb-game') return;
		sync();
		try {
			localStorage.setItem(KEY, e.target.value);
		} catch (err) {
			/* ignore */
		}
	});
	const form = $('[data-lb-code]');
	const err = $('[data-lb-err]');
	const opener = $('[data-lb-code-open]');
	opener.addEventListener('click', () => {
		const on = form.hidden;
		form.hidden = !on;
		opener.setAttribute('aria-expanded', String(on));
		if (on) form.code.focus({ preventScroll: true }); // asked for by this tap
	});
	form.addEventListener('submit', async (e) => {
		e.preventDefault();
		const code = form.code.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
		err.textContent = '';
		if (code.length !== 6) {
			err.textContent = 'کد دعوت ۶ حرف است؛ چیزی که نوشتی کامل نیست.';
			form.code.focus();
			return;
		}
		const btn = form.querySelector('button');
		btn.disabled = true;
		const done = busy(btn);
		let res = null;
		try {
			res = await online.state(code);
		} catch (e2) {
			res = { net: true };
		}
		btn.disabled = false;
		done();
		if (res && res.ok && res.status === 'waiting' && res.share) leave(btn, res.share);
		else err.textContent = res && res.net ? 'به سرور وصل نشدم. اینترنتت را نگاه کن و دوباره بزن.' : res && res.ok ? 'این اتاق پر است یا بسته شده. از دوستت یک کد تازه بگیر.' : 'اتاقی با این کد پیدا نشد. کد را دوباره نگاه کن.';
	});
}

/** The server sends whoever moved last first. Under a finger nobody may change places: known ones stay, new ones come at the end. */
function steady(turn, list, key) {
	list.forEach((x) => turn.has(key(x)) || turn.set(key(x), turn.size));
	return [...list].sort((a, b) => turn.get(key(a)) - turn.get(key(b)));
}

/** «درخواست‌های بازی»: whoever waits for anybody. The rooms come with the heartbeat; until there is one (no name yet) they are asked for. */
function lobby() {
	const el = $('[data-lobby]');
	if (!el) return;
	const turn = new Map();
	let timer = 0, visible = false, beats = false;
	const paint = (rooms) => {
		const rows = steady(turn, rooms.filter((r) => !r.player || r.player !== store.player.hash), (r) => r.code);
		document.querySelectorAll('.lb-start [data-lb-wait]').forEach((w) => {
			const n = rows.filter((r) => r.engine === w.dataset.lbWait).length;
			w.hidden = !n;
			w.textContent = n ? `${fa(n)} نفر منتظر` : '';
		});
		const html = rows.map((r) => `<li class="lb-row is-wait" data-k="${esc(r.code)}">${avatarSvg(r.player || r.code, r.avatar || {}, 44)}<span><b>${esc(r.host)}</b><small>بیا «${esc(r.title)}»</small></span><a href="${esc(r.url)}" class="lb-btn lb-btn--main" rel="nofollow" aria-label="قبول: بازی ${esc(r.title)} با ${esc(r.host)}">قبول</a></li>`).join('');
		el.hidden = !html;
		waiting = new Set(rows.map((r) => r.player));
		soft(el, html);
	};
	window.addEventListener('kmpr:presence', (e) => {
		beats = true;
		paint((e.detail || {}).waiting || []);
	});
	const load = async () => {
		clearTimeout(timer);
		if (document.hidden || !visible || beats) return;
		const res = await online.lobby().catch(() => null);
		if (res && res.ok && !beats) paint(res.rooms);
		timer = setTimeout(load, 6000);
	};
	new IntersectionObserver((en) => {
		visible = en[en.length - 1].isIntersecting; // several entries can arrive together: the last one is now
		if (visible) {
			setTimeout(load, 1500);
			window.dispatchEvent(new Event('kmpr:lobby-open')); // who is here: now, not at the next beat
		} else clearTimeout(timer);
	}).observe(el.closest('.lb') || el); // the whole pane
	document.addEventListener('visibilitychange', () => !document.hidden && visible && load());
	$('[data-req-start]')?.addEventListener('click', () => {
		const to = $('.lb-start');
		to.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
		to.classList.remove('is-hint');
		void to.offsetWidth;
		to.classList.add('is-hint');
	});
}

/* ---------------- tabs: games / lobby (hash-addressable, both slide) ---------------- */
function tabs() {
	const bar = $('[data-gc-tabs]');
	if (!bar) return;
	const tabsEls = [...bar.querySelectorAll('[data-tab]')];
	const panes = [...document.querySelectorAll('[data-pane]')];
	const ink = bar.querySelector('.gc-tabs__ink');
	const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	let current = 'games';
	let running = [];
	const moveInk = () => {
		const t = tabsEls.find((x) => x.dataset.tab === current);
		if (!t || !ink) return;
		ink.style.width = `${t.offsetWidth}px`;
		ink.style.transform = `translateX(${t.offsetLeft}px)`;
	};
	const reach = {}; // where every tab was scrolled to
	const dock = $('[data-gdock-ink]');
	const moveDock = () => {
		if (!dock) return;
		const t = document.querySelector(`.gdock [data-gh-tab="${current}"]`);
		if (t && t.offsetWidth) dock.style.cssText = `width:${t.offsetWidth}px;transform:translateX(${t.offsetLeft}px)`;
	};
	const line = $('[data-gh-ink]');
	const moveLine = () => {
		const t = line && document.querySelector(`.gh__nav [data-gh-tab="${current}"]`);
		if (t && t.offsetWidth) line.style.cssText = `width:${t.offsetWidth}px;transform:translateX(${t.getBoundingClientRect().left - line.parentElement.getBoundingClientRect().left}px)`;
	};
	const slide = 'cubic-bezier(0.32, 0.72, 0, 1)';
	const show = (name, animate = true) => {
		if (!panes.some((p) => p.dataset.pane === name)) name = 'games';
		if (name === current && animate) return;
		const from = panes.find((p) => p.dataset.pane === current), to = panes.find((p) => p.dataset.pane === name);
		const order = tabsEls.map((t) => t.dataset.tab);
		const dir = order.indexOf(name) > order.indexOf(current) ? -1 : 1; // right to left: the next tab stands on the left
		const y = window.scrollY, box = from.getBoundingClientRect();
		const lively = animate && !reduced && from !== to && from.animate;
		if (lively) {
			running.forEach((a) => a.finish());
			// the old tab stays where it is seen while the new one comes in; both move on the GPU
			from.style.cssText = `position:fixed;top:${box.top}px;left:${box.left}px;width:${box.width}px;margin:0;pointer-events:none;z-index:0`;
			document.documentElement.classList.add('gc-slide');
		}
		if (animate) reach[current] = y;
		current = name;
		panes.forEach((p) => p !== (lively ? from : null) && (p.hidden = p !== to));
		// a tab shown again starts its entrances again (words of the hero): straight to their end, only the slide is to be seen
		if (lively) to.querySelectorAll('.kc-feat').forEach((f) => f.getAnimations({ subtree: true }).forEach((x) => x.animationName && x.effect.getComputedTiming().iterations !== Infinity && x.finish()));
		tabsEls.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
		document.querySelectorAll('[data-gh-tab]').forEach((a) => (a.dataset.ghTab === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
		moveInk();
		moveDock();
		moveLine();
		if (animate) window.scrollTo({ top: reach[name] || 0, behavior: 'instant' });
		window.dispatchEvent(new CustomEvent('kmpr:hub-tab', { detail: { tab: name } }));
		if (!lively) return;
		const w = window.innerWidth; // like a pager: both move together, the whole way, no fading
		const out = from.animate([{ transform: 'none' }, { transform: `translateX(${-dir * w}px)` }], { duration: 420, easing: slide, fill: 'forwards' });
		const come = to.animate([{ transform: `translateX(${dir * w}px)` }, { transform: 'none' }], { duration: 420, easing: slide });
		running = [out, come];
		const tidy = () => {
			out.cancel();
			from.style.cssText = '';
			from.hidden = from.dataset.pane !== current;
			if (running.includes(come)) running = [];
			if (!running.length) document.documentElement.classList.remove('gc-slide');
		};
		come.finished.then(tidy, tidy);
	};
	// The lobby = a real history entry (back works); «بازی‌ها» goes back to the hub entry when it can.
	const go = (name) => {
		if (name === current) return;
		if (name === 'games' && history.state && history.state.gcTab) history.back();
		else if (name === 'games') {
			history.replaceState(null, '', '#games');
			show(name);
		} else {
			if (history.state && history.state.gcTab) history.replaceState({ gcTab: name }, '', `#${name}`);
			else history.pushState({ gcTab: name }, '', `#${name}`);
			show(name);
		}
	};
	bar.addEventListener('click', (e) => {
		const t = e.target.closest('[data-tab]');
		if (!t) return;
		e.preventDefault();
		go(t.dataset.tab);
	});
	bar.addEventListener('keydown', (e) => {
		const i = tabsEls.findIndex((x) => x.dataset.tab === current);
		const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
		if (d === undefined) return;
		const n = tabsEls[(i + d + tabsEls.length) % tabsEls.length];
		n.focus();
		n.click();
	});
	// Links to old anchors open the right tab or page.
	const fromHash = () => {
		const h = location.hash.slice(1);
		const page = { ranks: 'ranks/', leaders: 'ranks/', profile: 'me/', medals: 'me/medals/', badges: 'me/medals/', friends: 'me/friends/' }[h]; // pages of their own since 2026-12-25
		if (page) return location.replace(new URL(page, location.href.split('#')[0]));
		const pane = panes.find((p) => p.dataset.pane === h || (h && p.querySelector(`#${CSS.escape(h)}`)));
		if (pane) show(pane.dataset.pane, false);
	};
	window.addEventListener('hashchange', () => {
		const h = location.hash.slice(1);
		if (panes.some((p) => p.dataset.pane === h)) show(h);
		else fromHash();
	});
	// Header / dock shortcuts on the hub itself: animated switch, no jump.
	document.querySelectorAll('[data-gh-tab]').forEach((a) =>
		a.addEventListener('click', (e) => {
			const k = a.dataset.ghTab;
			if (!panes.some((p) => p.dataset.pane === k)) return;
			e.preventDefault();
			if (k === current) return window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' }); // like an app: the open tab again = to its top
			go(k);
		})
	);
	// Browser/phone back returns to the previous tab instead of leaving the hub.
	window.addEventListener('popstate', () => {
		const h = location.hash.slice(1);
		show(panes.some((p) => p.dataset.pane === h) ? h : 'games');
	});
	window.addEventListener('resize', () => (moveInk(), moveDock(), moveLine()));
	fromHash();
	moveInk();
	moveDock();
	moveLine();
	document.fonts?.ready.then(moveLine);
	// the number of players online arrives later and widens «لابی»: whatever changes a row, its line is measured again
	const ro = new ResizeObserver(() => (moveInk(), moveDock(), moveLine()));
	[...tabsEls, ...document.querySelectorAll('.gh__nav a, .gdock [data-gh-tab]')].forEach((x) => ro.observe(x));
}

/* ---------------- phones: one game grid filtered by the sticky genre chips (no reload, #cat-<slug>) ---------------- */
/** How many games there are for this visitor: the published ones and the secret ones already found. The same number everywhere. */
function gamesCount() {
	$$('[data-games-n]').forEach((el) => {
		const n = fa(Number(el.dataset.gamesN) + foundCount());
		if ('placeholder' in el) el.placeholder = `اسم بازی، بین ${n} بازی`;
		else el.textContent = n;
	});
}

function gridFilter() {
	const all = $('[data-gc-all]');
	const bar = $('[data-gc-chips]');
	if (!all || !bar) return;
	const list = () => $$('[data-cats]', all);
	let now = 'all';
	const wrap = $('#all-games');
	const count = $('[data-gc-all-count]', all);
	const title = $('[data-gc-all-title]', all);
	const empty = $('[data-gc-all-empty]', all);
	const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const pills = $$('[data-gc-filter]', bar);
	if (!pills.length) return;
	const apply = (cat, animate) => {
		const pill = pills.find((p) => p.dataset.gcFilter === cat) || pills[0];
		now = cat = pill.dataset.gcFilter;
		const shown = list().filter((li) => {
			li.hidden = cat !== 'all' && !li.dataset.cats.split(' ').includes(cat);
			li.classList.remove('is-in');
			return !li.hidden;
		});
		const n = shown.length;
		if (!reduced && animate) {
			void all.offsetWidth; // once for the whole wall, so that the entrance starts again
			shown.forEach((li, i) => {
				li.style.setProperty('--i', String(Math.min(i, 12)));
				li.classList.add('is-in');
			});
		}
		pills.forEach((p) => {
			const on = p === pill;
			p.classList.toggle('is-on', on);
			if (on) p.setAttribute('aria-current', 'true');
			else p.removeAttribute('aria-current');
		});
		if (count) count.textContent = fa(n);
		if (title) title.textContent = cat === 'all' ? 'همه بازی‌ها' : pill.dataset.gcName || pill.textContent.trim();
		if (empty) empty.hidden = n > 0;
		if (wrap) wrap.classList.toggle('is-filtered', cat !== 'all');
		const track = pill.closest('.gc-chips');
		if (track) {
			const tr = track.getBoundingClientRect();
			const pr = pill.getBoundingClientRect();
			track.scrollBy({ left: pr.left + pr.width / 2 - (tr.left + tr.width / 2), behavior: reduced || !animate ? 'instant' : 'smooth' });
		}
		if (animate) {
			// after the wall has settled (its light line and machine are laid out again)
			setTimeout(() => {
				const head = Math.max(bar.getBoundingClientRect().bottom, (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight), top = all.getBoundingClientRect().top;
				if (top < head || top > window.innerHeight * 0.55) window.scrollTo({ top: window.scrollY + top - head - 6, behavior: reduced ? 'instant' : 'smooth' });
			}, 60);
		}
	};
	bar.addEventListener('click', (e) => {
		const p = e.target.closest('[data-gc-filter]');
		if (!p || e.metaKey || e.ctrlKey || e.shiftKey) return; // a new tab gets the real genre page
		e.preventDefault();
		const cat = p.dataset.gcFilter;
		history.replaceState(null, '', cat === 'all' ? '#games' : `#cat-${cat}`);
		apply(cat, true);
	});
	addEventListener('kmpr:wall-changed', () => apply(now, false));
	const m = /^#cat-(.+)$/.exec(location.hash);
	if (m) apply(decodeURIComponent(m[1]), false);
}

/* ---------------- who is here and what they play (data comes from pwa.js heartbeats): players of a game first ---------------- */
const SHORT = 6;
function presence() {
	const list = $('[data-online]');
	const more = $('[data-online-more]');
	const counts = document.querySelectorAll('[data-online-count]');
	const label = $('[data-online-label]');
	const turn = new Map();
	let d = null, all = false;
	const paint = () => {
		if (!d) return;
		counts.forEach((c) => {
			c.textContent = fa(d.count || 0);
			c.hidden = false;
		});
		const rest = (d.online || []).filter((u) => !waiting.has(u.id));
		const others = (d.online || []).filter((u) => !u.me).length;
		if (label) label.textContent = others ? `${fa(d.count || 0)} نفر اینجاست` : 'الان فقط تو اینجایی';
		if (!list) return;
		const rank = (u) => (u.me ? 2 : u.where === 'hub' ? 1 : 0);
		const group = (u) => (u.me ? 2 : window.kmprFriends?.state?.(u.id) === 'friends' ? 0 : 1); // friends are never behind «نفر دیگر»
		const rows = steady(turn, [...rest].sort((a, b) => rank(a) - rank(b)), (u) => u.id).sort((a, b) => group(a) - group(b));
		const html = rows.slice(0, all ? 40 : SHORT).map((u) => {
			const g = u.where !== 'hub' && games.find((x) => x.engine === u.where);
			return `<li class="lb-row${g ? ' is-play' : ''}" data-k="${esc(u.id)}">${avatarSvg(u.id, u.avatar || {}, 44)}<span><b>${esc(u.nick)}${u.me ? ' (تو)' : ''}</b><small>${u.where === 'hub' ? 'توی لابی می‌چرخد' : `مشغول «${esc(u.title)}»`}</small></span>${g && !u.me ? `<a href="${esc(g.url)}" class="lb-row__g" aria-label="بازی ${esc(g.title)} را باز کن">${g.cover || g.shot ? `<img src="${esc(g.cover || g.shot)}" width="80" height="50" alt="" loading="lazy" decoding="async">` : ''}<i>من هم</i></a>` : ''}${u.me ? '' : friendSlot(u.id, { name: u.nick, mini: true }) + askButton(u)}</li>`;
		}).join('') + (others ? '' : '<li class="lb-empty">هنوز کس دیگری نیامده. یک بازی انتخاب کن و دوستت را بیاور، یا توی گپ پیام بگذار.</li>');
		soft(list, html);
		more.hidden = rows.length <= SHORT;
		more.textContent = all ? 'کمتر' : `${fa(rows.length - SHORT)} نفر دیگر`;
	};
	more?.addEventListener('click', () => {
		all = !all;
		paint();
	});
	window.addEventListener('kmpr:presence', (e) => {
		d = e.detail || {};
		paint();
	});
}

const later = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 150));

export function initHub() {
	try {
		games = JSON.parse(($('[data-arcade-games]') || {}).textContent || '[]');
	} catch (e) {
		games = [];
	}
	renderAll();
	spotlight();
	rails();
	starfield();
	lobbyStart();
	lobby(); // before initAsks: it says whether the list is empty
	initAsks(soft);
	tabs();
	presence();
	quickPlay();
	gridFilter();
	secrets();
	gamesCount();
	addEventListener('kmpr:secret-found', gamesCount);
	machine();
	// what nobody sees or needs in the first moment comes in pieces of its own, so the page answers in between
	later(() => $$('.kc-wall').forEach(wallLight));
	// «بیبو», the music and the chat are only on the hub (and in his house): not in the core that every game page loads
	if ($('[data-parade], [data-chat], [data-ask-stage], [data-kc-music]')) later(() => import('./hub-stage.js').then(({ initStage }) => initStage()).catch(() => {}));
	// nothing of the hub moves or paints behind a secret game
	window.addEventListener('kmpr:hub-hush', (e) => $('[data-arcade-hub]').classList.toggle('is-hushed', e.detail));
	window.addEventListener('kmpr:profile-changed', () => renderAll());
	if (!$('[data-me]')) sync(); // the profile page asks for more and merges it itself (profile.js)
}
