/**
 * «معماهای خاله ریزبین» — an original detective game. Things vanish from a theatre street in old Tehran. The player asks the
 * people of the street, notes what they saw, picks a photo and either arrests or strikes it out. Cases and solver: laleh/cases.js · witnesses and their
 * voices: laleh/cast.js · «خاله ریزبین», who leads the game: laleh/khaleh.js · stolen things and clue pictures: laleh/props.js · the street: laleh/street.js.
 */
import { cine, seg, box, text, clamp } from './cine-kit.js';
import { fa, pick, shuffle, esc, loadFont } from '../lib/util.js';
import { COATS, HATS, ITEMS } from './cine-people.js';
import { makeCase, solve, plan, PLACES, TOPICS } from './laleh/cases.js';
import { CAST, ROLE_KEYS, witness } from './laleh/cast.js';
import { LOOT, cluePic } from './laleh/props.js';
import { mug } from './laleh/mug.js';
import { khaleh, SAYS } from './laleh/khaleh.js';
import { street, lay, lights } from './laleh/street.js';

const COST = 4, NEED = 'مقصر با همه سرنخ‌ها جور است';
const BADGE = { liar: 'یک شاهد هر چه بگوید دروغ است', mask: 'یک چیز ظاهرش عوض شده', duo: 'دو نفر بودند؛ هر دو را پیدا کن' };
const INTRO = {
	liar: ['شاهد دروغ‌گو', 'یکی از این‌ها رفیق مقصر است جانم؛ <b>همه</b> حرف‌هایش دروغ است. ببین حرف کدامشان با بقیه نمی‌خواند.<br>به هر که شک کردی، روی حرفش در دفترچه بزن تا خط بخورد.'],
	mask: ['چهره عوضی', 'ناقلا بعد از دزدی <b>یک چیز</b> ظاهرش را عوض کرده: کلاه، عینک، پالتو یا وسیله دستش. شاهدها قیافه قبلی‌اش را یادشان است.'],
	duo: ['دست‌به‌یکی', 'این کار یک نفر نیست جانم؛ <b>دو نفر</b> با هم بودند. شاهدها از هر دو حرف می‌زنند؛ هر دو را دستگیر کن.'],
};
const NEWS = {
	ask: 'این بار بعضی‌ها بیشتر می‌دانند. هر سؤال ۴ ثانیه وقت می‌برد، پس خوب انتخاب کن',
	or: 'بعضی‌ها مطمئن نیستند: «یا این یا آن» یعنی دست‌کم یکی‌اش درست است',
	where: 'زیر هر عکس نوشته آن شب کجا و ساعت چند دیده شده',
	with: 'حالا حرف شاهدها به آدم‌های دیگر هم ربط دارد؛ جا و ساعت کارت‌ها را مقایسه کن',
	mix: 'یک نفر حواس‌پرت است: از دو حرفش یکی درست است و یکی غلط',
};
const changed = (c) => { const k = c.was.changed, p = c.was; return k === 'hat' ? (p.hat === 'none' ? 'چیزی سرش نبود' : `${HATS[p.hat]} سرش بود`) : k === 'glasses' ? (p.glasses ? 'عینک داشت' : 'عینک نداشت') : k === 'coatK' ? `پالتویش ${COATS[p.coatK][1]} بود` : p.item === 'none' ? 'چیزی دستش نبود' : `${ITEMS[p.item]} دستش بود`; };

export const { achievements, mount, destroy } = cine('laleh-zar', (k) => {
	let s = null, board = null, back = null, L = null, byKey = false;
	const $ = (q) => board && board.querySelector(q);
	/** «خاله ریزبین» on a small canvas; her lines come from shuffled decks, so none comes back before all were heard. */
	const aunt = (cv, mood) => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const g = cv.getContext('2d'), z = w / 100; cv.width = w * 2; cv.height = h * 2; g.scale(2 * z, 2 * z); g.translate(3, 5); g.scale(0.94, 0.94); khaleh(g, { mood }); };
	const decks = {}, line = (kind) => { if (!decks[kind] || !decks[kind].length) decks[kind] = shuffle(SAYS[kind]); return decks[kind].pop(); };
	const remark = (text, mood) => { k.tip(text, 4.5); const el = k.ui.querySelector('.cn__tip'), cv = document.createElement('canvas'); el.prepend(cv); aunt(cv, mood); };
	/** What it cost, in the head line where nobody stands. */
	const cost = (text, long) => { const f = $('.lz__cost'); f.textContent = text; f.classList.remove('is-on', 'is-long'); void f.offsetWidth; f.classList.add('is-on'); f.classList.toggle('is-long', !!long); };
	const left = () => s.c.people.filter((p) => !s.out.has(p.i) && !s.got.has(p.i));
	const hud = () => k.api.hud({ level: s.n + 1, levelLabel: 'پرونده', lives: s.lives, extra: fa(Math.max(0, Math.ceil(s.time))), extraLabel: 'ثانیه' });
	const bar = () => { const u = $('u'); if (u) { u.style.transform = `scaleX(${clamp(s.time / s.c.time, 0, 1)})`; u.parentNode.classList.toggle('is-low', s.time < 15); } };

	/* ---------- a new case ---------- */
	const open = (n, quiet) => {
		Object.assign(s, { n, c: null, sel: -1, still: 0, hint: '', glow: null, hints: 0, out: new Set(), got: new Set(), wrong: new Set(), used: new Set(), doubt: new Set(), asked: 0, real: 0, done: false, talk: null, loot: LOOT[(n + s.seed) % LOOT.length] });
		while (!s.c) s.c = makeCase(n);
		s.time = s.c.time;
		k.close();
		build();
		hud();
		if (INTRO[s.c.mode] && !quiet && (s.c.special || !s.seen.has(s.c.mode))) {
			s.seen.add(s.c.mode);
			const [t, d] = INTRO[s.c.mode];
			k.panel(`<div class="lz-intro"><canvas aria-hidden="true"></canvas><header><canvas aria-hidden="true"></canvas><div><small>${s.c.special ? 'خاله ریزبین: پرونده ویژه!' : 'خاله ریزبین: حواست باشد!'}</small><h3>${t}</h3></div></header><p>${d}</p><button type="button" class="cn__go" data-do="go" data-main>برویم سراغش</button></div>`, () => k.close());
			intro(k.ui.querySelector('.lz-intro > canvas'));
			aunt(k.ui.querySelector('.lz-intro header canvas'), 'look');
		}
	};
	const build = () => {
		const c = s.c, root = k.pad(`<div class="lz" data-size="${c.people.length}" data-mode="${c.mode}">
			<header class="lz__top"><canvas aria-hidden="true"></canvas><p><small>گم شده</small><b>${esc(s.loot.t)}</b></p><i class="lz__time"><u></u></i><p class="lz__hint" aria-live="polite" hidden><canvas aria-hidden="true"></canvas><span></span></p><span class="lz__cost" aria-hidden="true"></span></header>
			<section class="lz__street" aria-label="شاهدها">${c.witnesses.map((w, i) => `<button type="button" class="lz__wit" data-ask="${i}"><i aria-hidden="true">؟</i><canvas aria-hidden="true"></canvas><b>${CAST[w].n}</b></button>`).join('')}</section>
			<section class="lz__book" aria-label="دفترچه"><h4>دفترچه کارآگاه</h4><p>هنوز چیزی ننوشته‌ای</p><ul></ul><canvas class="lz__sit" aria-hidden="true"></canvas></section>
			<ul class="lz__who">${c.people.map((p) => `<li><button type="button" data-face="${p.i}" aria-pressed="false"><canvas aria-hidden="true"></canvas><b>${p.name}</b>${c.tags ? `<small>${PLACES[p.place]}، ${fa(p.hour)}</small>` : ''}</button></li>`).join('')}</ul>
			<p class="lz__foot">${NEWS[c.news] || BADGE[c.mode] || NEED}</p>
			<div class="lz__pick" hidden></div>
			<div class="lz__say" hidden aria-live="polite"></div>
			<p class="lz__coach" hidden aria-live="polite"><canvas aria-hidden="true"></canvas><span></span></p>
		</div>`);
		board = root.firstElementChild;
		paintAll();
		sync();
		bar();
	};
	/** Suspect in front of the height lines of the police station; fills whatever size the card has. */
	const face = (cv, p) => {
		const w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext('2d'), z = Math.min(w, h) / 100;
		if (!w || !h) return;
		cv.width = w * 2; cv.height = h * 2;
		g.setTransform(2, 0, 0, 2, 0, 0);
		g.fillStyle = '#525a70'; g.fillRect(0, 0, w, h);
		g.fillStyle = 'rgba(255,255,255,.09)';
		for (let y = h - 12 * z; y > 0; y -= 17 * z) g.fillRect(0, y, w, 1.4);
		g.translate((w - 100 * z) / 2, h - 100 * z);
		g.scale(z, z);
		mug(g, p, { edge: 50 + w / 2 / z });
	};
	const stand = (i, m = {}) => {
		const cv = board && board.querySelectorAll('.lz__wit canvas')[i];
		if (!cv) return;
		const w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext('2d'), look = i < s.c.witnesses.length / 2 ? -0.7 : 0.7;
		if (!w || !h) return;
		if (cv.width !== w * 2 || cv.height !== h * 2) { cv.width = w * 2; cv.height = h * 2; }
		g.setTransform(2, 0, 0, 2, 0, 0);
		g.clearRect(0, 0, w, h);
		// a low street (many clues in the notebook on a phone) shows them from the waist up instead of tiny
		const fit = Math.min(h - 4, w * 1.6), bust = fit < 62, fig = bust ? Math.min(w * 1.5, h * 2.1) : fit, kid = { shoe: 0.17, news: 0.06 }[s.c.witnesses[i]] || 0;
		witness(g, s.c.witnesses[i], w / 2, bust ? fig * (0.96 - kid) : h - 3, fig, { look, ...m });
	};
	const paintAll = () => {
		if (!board) return;
		board.querySelectorAll('[data-face] canvas').forEach((cv, i) => face(cv, s.c.people[i]));
		s.c.witnesses.forEach((_, i) => stand(i));
		board.querySelectorAll('[data-note] canvas').forEach((cv) => cluePic(cv, s.c.clues[+cv.dataset.c].pics));
		loot($('.lz__top canvas'));
		room(true);
		back = null;
	};
	/** The notebook takes the height its notes need, the street gives it (`--book`): every clue stays in sight, the photos never move. */
	const room = (painted) => {
		const bk = $('.lz__book'), ul = bk.querySelector('ul'), st = $('.lz__street'), was = st.offsetHeight, wide = board.offsetWidth > board.offsetHeight && board.offsetHeight > 480;
		const low = () => Math.max(0, ...[...ul.children].map((li) => li.offsetTop + li.offsetHeight)) + 7;
		const set = () => { board.style.setProperty('--book', `${Math.ceil(low())}px`); const more = bk.offsetHeight - low(); if (more > 1) board.style.setProperty('--book', `${Math.ceil(low() - more)}px`); };
		bk.classList.remove('is-tight');
		bk.classList.toggle('is-list', wide);
		if (wide && low() > bk.clientHeight) bk.classList.remove('is-list');
		set();
		if (low() > bk.clientHeight + 4) { bk.classList.add('is-tight'); set(); }
		bk.classList.toggle('is-more', ul.scrollHeight > ul.clientHeight + 3);
		// «خاله ریزبین» knits on the empty end of a big notebook and leaves as soon as the notes need the place
		bk.classList.toggle('is-free', wide && bk.clientHeight - low() > 165);
		if (painted) aunt(bk.lastElementChild, 'think');
		if (st.offsetHeight !== was || painted) { s.c.witnesses.forEach((_, i) => stand(i)); back = null; }
	};
	const loot = (cv) => { const g = cv.getContext('2d'), w = cv.clientWidth || 40; cv.width = cv.height = w * 2; g.scale(w / 50, w / 50); s.loot.d(g); };
	/** Classes, button texts and everything that changes while a case runs. */
	const sync = () => {
		const c = s.c, rest = left(), last = rest.length === need();
		if (last && !s.done && (s.sel < 0 || !live1(s.sel))) s.sel = rest[0].i;
		board.querySelectorAll('[data-ask]').forEach((b, i) => {
			const more = c.clues.filter((q) => q.w === i && !q.open).length;
			b.classList.toggle('is-done', !more);
			b.classList.toggle('is-doubt', s.doubt.has(i));
			b.classList.toggle('is-on', !!s.talk && s.talk.w === i);
			b.setAttribute('aria-label', `${CAST[c.witnesses[i]].n}${more ? '، بپرس' : '، همه‌چیز را گفته'}`);
		});
		board.querySelectorAll('[data-face]').forEach((b, i) => {
			const p = c.people[i], out = s.out.has(i);
			b.classList.toggle('is-sel', s.sel === i || (last && !s.done && rest.includes(p)));
			b.classList.toggle('is-fit', !!s.glow && fits(s.glow.i, p));
			b.classList.toggle('is-out', out);
			b.classList.toggle('is-got', s.got.has(i));
			b.classList.toggle('is-free', s.wrong.has(i));
			b.setAttribute('aria-pressed', s.sel === i);
			b.setAttribute('aria-label', `${p.name}${c.tags ? `، ${PLACES[p.place]} ساعت ${fa(p.hour)}` : ''}${out ? '، خط خورده' : ''}`);
		});
		board.querySelectorAll('[data-note]').forEach((b) => { const q = c.clues[+b.dataset.note], on = c.mode === 'liar' ? s.doubt.has(q.w) : s.used.has(+b.dataset.note); b.classList.toggle(c.mode === 'liar' ? 'is-lie' : 'is-used', on); b.setAttribute('aria-pressed', on); });
		board.querySelectorAll('[data-note]').forEach((b) => b.classList.toggle('is-glow', !!s.glow && s.glow.i === +b.dataset.note));
		const h = $('.lz__hint');
		h.hidden = !s.hint;
		if (s.hint && h.textContent !== s.hint) { h.lastChild.textContent = s.hint; aunt(h.firstChild, 'look'); }
		choose(last);
		coach();
	};

	/* ---------- the picked photo, hints, first lessons ---------- */
	const need = () => s.c.who.length - s.got.size;
	/** Can something be done with this photo? (not arrested already, rightly or wrongly) */
	const live1 = (i) => !s.got.has(i) && !s.wrong.has(i);
	const fits = (q, p) => s.c.clues[q].f([p]);
	/** Two buttons right under the picked photo. The last photo left can only be arrested. */
	const choose = (last) => {
		const b = $('.lz__pick'), i = s.sel, foot = $('.lz__foot');
		if (i < 0 || s.done) { b.hidden = true; b.dataset.k = ''; foot.classList.remove('is-off'); return; }
		const out = s.out.has(i), n = s.c.people[i].name, kind = `${i}${out ? 'o' : last ? 'l' : 'p'}${need()}`;
		if (b.dataset.k !== kind) {
			b.dataset.k = kind;
			b.innerHTML = out ? `<button type="button" data-act2="back" aria-label="${n} را برگردان">برگردان</button>`
				: last ? `<button type="button" class="is-main" data-act2="catch">${need() > 1 ? 'فقط همین دو مانده‌اند: دستگیرشان کن' : 'فقط همین مانده: دستگیرش کن'}</button>`
					: `<button type="button" class="is-main" data-act2="catch" aria-label="${n} را دستگیر کن">دستگیرش کن</button><button type="button" data-act2="out" aria-label="${n} این نیست، خطش بزن">این نیست</button>`;
		}
		b.hidden = false;
		const li = board.querySelectorAll('.lz__who li')[i], cx = li.offsetLeft + li.offsetWidth / 2, bw = b.offsetWidth, x = clamp(cx - bw / 2, 6, board.offsetWidth - bw - 6);
		b.style.left = `${x}px`;
		b.style.top = `${Math.min(li.offsetTop + li.offsetHeight + 5, board.clientHeight - b.offsetHeight - 3)}px`;
		b.style.setProperty('--tail', `${clamp(cx - x, 14, bw - 14)}px`);
		// under the lowest row the buttons take the place of the rule line, never cut through it
		foot.classList.toggle('is-off', b.offsetTop + b.offsetHeight > foot.offsetTop && b.offsetTop < foot.offsetTop + foot.offsetHeight);
	};
	/** Every step of the player: hints go away and the clock for the next one starts again. */
	const step = () => { s.still = 0; s.hint = ''; s.glow = null; };
	const known = () => s.c.clues.map((q, i) => i).filter((i) => s.c.clues[i].open);
	/** The answers that fit what was heard and are not struck out (from the player's knowledge only, no secret given away). */
	const open1 = (free = true) => solve(s.c, known().map((i) => s.c.clues[i]), [...s.wrong]).filter((a) => !free || a.who.every((i) => !s.out.has(i)));
	const hint = (t) => {
		const all = known();
		s.still = 0;
		s.glow = null;
		if (!t && !all.length) s.hint = 'از آدم‌های خیابان بپرس جانم، همه یک چیزی دیده‌اند';
		else {
			const lost = !open1().length, more = all.length < s.c.clues.length;
			s.hint = t || (lost ? 'شاید یکی را زود خط زده‌ای جانم؛ سرنخ‌ها را دوباره با عکس‌ها مقایسه کن' : more && open1().length > 1 ? 'هنوز همه حرف نزده‌اند؛ از شاهد بعدی بپرس' : 'سرنخ‌ها را دوباره با عکس‌ها مقایسه کن');
			// first the clue that still rules somebody out
			const use = all.filter((i) => left().some((p) => !fits(i, p))), from = use.length && !lost ? use : all;
			if (from.length && (lost || !more)) s.glow = { i: from[s.hints++ % from.length], end: k.t + 6 };
		}
		sync();
	};
	/** Case 1 teaches by doing: one short line beside the thing it means, never again once the case is solved. */
	const coach = () => {
		const b = $('.lz__coach'), more = s.c.clues.findIndex((q) => !q.open);
		let t = '', at = null, id = 0;
		if (s.teach && !s.done) {
			if (!s.asked) { t = 'از این شاهد بپرس چه دیده'; at = board.querySelectorAll('.lz__wit')[0]; } else if (!s.tried) { t = 'سرنخ را با عکس‌ها مقایسه کن: هر که جور نیست، رویش بزن'; at = $('.lz__who'); id = 1; } else if (more >= 0) { t = 'حالا از این یکی هم بپرس'; at = board.querySelectorAll('.lz__wit')[s.c.clues[more].w]; } else { t = 'کسی که با همه سرنخ‌ها جور است، مقصر است: دستگیرش کن'; at = $('.lz__who'); id = 1; }
			// one thing at a time: not while somebody speaks there or the buttons of a photo are open
			if (id ? s.sel >= 0 : s.talk) t = '';
		}
		b.hidden = !t;
		board.classList.toggle('is-teach', !!s.teach);
		if (!t) return;
		if (b.textContent !== t) { b.lastChild.textContent = t; aunt(b.firstChild, s.asked ? 'think' : 'glad'); }
		const st = $('.lz__street'), cx = at.offsetLeft + at.offsetWidth / 2 + (id ? 0 : st.offsetLeft), bw = b.offsetWidth, x = clamp(cx - bw / 2, 6, board.offsetWidth - bw - 6);
		b.style.left = `${x}px`;
		b.style.top = `${id ? at.offsetTop + at.offsetHeight + 6 : st.offsetTop + st.offsetHeight + 6}px`;
		b.style.setProperty('--tail', `${cx - x}px`);
	};

	/* ---------- talking ---------- */
	const hush = () => { s.talk = null; const b = $('.lz__say'); if (b) b.hidden = true; board && sync(); };
	const speak = (w, line, note) => {
		const role = s.c.witnesses[w], more = s.c.clues.map((q, i) => ({ q, i })).filter((x) => x.q.w === w && !x.q.open), b = $('.lz__say');
		if (s.talk && s.talk.w !== w) stand(s.talk.w);
		s.talk = { w, end: k.t + Math.min(2.6, 0.7 + line.length * 0.035), hide: more.length ? 1e9 : k.t + 5, f: 0 };
		b.innerHTML = `<p><small>${CAST[role].n}</small>${esc(line)}</p>${more.length ? `<div>${more.map((x) => `<button type="button" data-q="${x.i}">${TOPICS[x.q.q]}</button>`).join('')}</div>` : ''}`;
		b.hidden = false;
		if (note !== undefined) write(note);
		place(b, w);
		sync();
	};
	/** The balloon: over the speaker's head in a tall street, beside it when there is no room; under the street on phones. */
	const place = (b, w) => {
		const wits = [...board.querySelectorAll('.lz__wit')], wit = wits[w], st = $('.lz__street'), cv = wit.querySelector('canvas');
		let up = st.offsetHeight > 215 && board.offsetWidth > 700, cx = wit.offsetLeft + wit.offsetWidth / 2 + st.offsetLeft;
		const lo = up ? 8 : st.offsetLeft + 6, hi = up ? board.offsetWidth - 8 : st.offsetLeft + st.offsetWidth - 6;
		b.style.maxWidth = `${Math.min(hi - lo, 460)}px`;
		let bw = b.offsetWidth, bh = b.offsetHeight;
		const fig = Math.min(cv.offsetHeight - 4, cv.offsetWidth * 1.6), top = st.offsetTop + wit.offsetTop + cv.offsetTop + cv.offsetHeight - fig * 0.98;
		let side = up && top - bh - 10 < st.offsetTop - 6, right = true;
		if (side) {
			// only as wide as the gap: the face of the next witness stays in sight
			const mids = wits.map((e) => e.offsetLeft + e.offsetWidth / 2 + st.offsetLeft), gap = (d) => Math.min(d > 0 ? hi - cx : cx - lo, ...mids.map((m) => (m - cx) * d - fig * 0.22).filter((m) => m > 0)) - fig * 0.27 - 4;
			right = gap(1) >= Math.min(bw, gap(-1));
			const room = gap(right ? 1 : -1);
			if (room < 150) side = up = false; // people stand close (tablets): under the street, as on phones
			else { b.style.maxWidth = `${Math.min(460, room)}px`; bw = b.offsetWidth; bh = b.offsetHeight; }
		}
		const x = side ? (right ? cx + fig * 0.27 : cx - fig * 0.27 - bw) : clamp(cx - bw / 2, lo, hi - bw);
		b.className = `lz__say${side ? (right ? ' is-right' : ' is-left') : up ? ' is-up' : ''}`;
		b.style.left = `${Math.max(lo, x)}px`;
		b.style.top = `${side ? Math.max(st.offsetTop + 4, Math.min(top + fig * 0.24 - bh / 2, st.offsetTop + st.offsetHeight - bh - 4)) : up ? Math.max(st.offsetTop + 3, top - bh - 9) : st.offsetTop + st.offsetHeight + 7}px`;
		b.style.setProperty('--tail', `${clamp(cx - x, 18, bw - 18)}px`);
	};
	const write = (i) => {
		const q = s.c.clues[i], li = document.createElement('li'), who = CAST[s.c.witnesses[q.w]].n, [half, t] = q.kind === 'mix' ? q.t.split(': ') : ['', q.t];
		li.innerHTML = `<button type="button" data-note="${i}"><canvas data-c="${i}" class="${q.pics.length > 1 ? 'is-two' : ''}" aria-hidden="true"></canvas><span>${half ? '<em>یکی‌اش غلط:</em> ' : ''}${esc(t)}<small>${who}</small></span></button>`;
		const ul = $('.lz__book ul');
		$('.lz__book').classList.add('has');
		ul.appendChild(li);
		room();
		ul.scrollTop = ul.scrollHeight;
		cluePic(li.querySelector('canvas'), q.pics);
	};
	const ask = (w) => {
		const all = s.c.clues.map((q, i) => ({ q, i })).filter((x) => x.q.w === w), more = all.filter((x) => !x.q.open);
		if (more.length) step();
		if (!more.length) { k.fx('click'); return speak(w, `${all.map((x) => x.q.t).join('. ')}. همین!`); }
		if (all.length === 1) return answer(all[0].i);
		if (s.talk && s.talk.w === w) return hush();
		k.fx('click');
		speak(w, CAST[s.c.witnesses[w]].hi);
	};
	const answer = (i) => {
		const q = s.c.clues[i], v = CAST[s.c.witnesses[q.w]];
		if (q.open) return;
		q.open = true;
		step();
		if (s.teach && !s.asked) s.glow = { i, end: 1e9 };
		s.asked++;
		k.fx('slide');
		if (s.n) {
			s.time = Math.max(3, s.time - COST);
			cost(`${fa(COST)} ثانیه رفت`);
			hud(); bar();
		}
		speak(q.w, (q.kind === 'or' ? v.may : q.kind === 'mix' ? v.mix : pick(v.say)).replace('%', q.t), i);
	};

	/* ---------- suspects ---------- */
	const lose = (kind, price) => {
		s.lives--;
		k.fx('bad');
		hud();
		if (s.lives <= 0) {
			s.done = true;
			k.tip('');
			return k.end(false, `${fa(s.solved)} پرونده را بستی. کار ${s.c.who.map((i) => s.c.people[i].name).join(' و ')} بود. خاله ریزبین: «${line('over')}»`, { level: s.n + 1 });
		}
		cost(price, true);
		remark(line(kind), 'no');
	};
	const accuse = (i) => {
		if (s.done || s.got.has(i) || s.wrong.has(i)) return;
		const p = s.c.people[i];
		step();
		s.sel = -1;
		s.tried = true;
		if (!s.c.who.includes(i)) {
			s.out.add(i);
			s.wrong.add(i);
			s.time = Math.max(12, s.time - 15);
			bar();
			if (left().length < need()) { s.out = new Set(s.wrong); hint('بقیه عکس‌ها برگشتند؛ سرنخ‌ها را دوباره مقایسه کن'); } else sync();
			return lose('wrong', 'یک جان و ۱۵ ثانیه رفت');
		}
		s.got.add(i);
		s.out.delete(i);
		if (s.got.size < s.c.who.length) {
			k.fx('metal');
			sync();
			return k.tip(`${p.name} گیر افتاد! همدستش کجاست؟`, 4);
		}
		win();
	};
	const win = () => {
		const c = s.c, names = c.who.map((i) => c.people[i].name).join(' و '), p = c.people[c.who[0]], clean = !s.wrong.size, saved = c.clues.length - s.asked;
		s.done = true;
		if (s.teach) { s.teach = false; k.store.set('taught', 1); }
		s.solved++;
		s.clean = clean ? s.clean + 1 : 0;
		const pts = 300 + s.n * 40 + Math.round(s.time * 4) + saved * 60 + (clean ? 150 : 0) + (c.special ? 250 : 0);
		k.score += pts;
		k.fx('good');
		k.unlock('first');
		if (c.mode === 'liar') k.unlock('liar');
		if (s.real < 25) k.unlock('fast');
		if (saved) k.unlock('few');
		if (s.clean === 5) k.unlock('clean');
		if (s.solved === 5) k.unlock('five');
		if (s.solved === 10) k.unlock('ten');
		hush();
		const more = c.mode === 'liar' ? `شاهد دروغ‌گو <b>${CAST[c.witnesses[c.liar]].n}</b> بود.` : c.mode === 'mask' ? `آن شب ${changed(c)}، بعد عوضش کرد.` : c.mode === 'duo' ? 'هر دو همدست بودند.' : `${esc(s.loot.t)} در وسایل این ${p.job} پیدا شد.`;
		k.panel(`<div class="lz-reel" aria-hidden="true"><canvas></canvas><b>${c.who.length > 1 ? 'گیر افتادند!' : 'گیر افتاد!'}</b></div>
			<article class="lz-news"><header><b>شب‌نامه لاله‌زار</b><span>شماره ${fa(s.n + 1)}</span></header><h3>${esc(s.loot.head)}</h3>
			<div><canvas aria-hidden="true"></canvas><p><strong>کار ${names} بود!</strong>«${esc(s.loot.why)}»<br>${more}</p></div>
			<p class="lz-news__aunt"><canvas aria-hidden="true"></canvas><span><b>خاله ریزبین</b>${esc(line('won'))}</span></p>
			<footer><span>${[clean ? 'بدون تهمت اشتباه' : '', saved ? `${fa(saved)} سؤال کمتر` : '', c.special ? 'پرونده ویژه' : ''].filter(Boolean).join('، ')}</span><b>${fa(pts)} امتیاز</b></footer></article>
			<button type="button" class="cn__go" data-do="n" data-main>پرونده بعدی</button>`, () => open(s.n + 1));
		scene(k.ui.querySelector('.lz-reel canvas'), false);
		scene(k.ui.querySelector('.lz-news canvas'), true);
		aunt(k.ui.querySelector('.lz-news__aunt canvas'), 'glad');
	};
	/** The caught one(s) with the stolen thing: in colour under the torch, or as a printed photo behind bars. */
	const scene = (cv, print) => {
		const w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext('2d'), who = s.c.who.map((i) => s.c.people[i]), z = h / 100, one = who.length < 2;
		cv.width = w * 2; cv.height = h * 2;
		g.setTransform(2, 0, 0, 2, 0, 0);
		g.fillStyle = print ? '#cbbd9d' : '#ffe9ae'; g.fillRect(0, 0, w, h);
		g.fillStyle = 'rgba(80,50,30,.12)';
		for (let y = 8 * z; y < h; y += 15 * z) g.fillRect(0, y, w, 1.5);
		who.forEach((p, i) => { const m = one ? 0.96 : 0.72; g.save(); g.translate(w * (one ? 0.33 : 0.2 + i * 0.35) - 50 * z * m, h - 100 * z * m); g.scale(z * m, z * m); mug(g, p, { sad: true, item: false }); g.restore(); });
		if (print) for (let i = 0; i < 6; i++) { const x = (w * (i + 0.5)) / 6; seg(g, [x, -4, x, h + 4], '#3b322a', 4 * Math.max(0.8, z)); }
		g.save(); { const m = one ? 0.37 : 0.27; g.translate(w - (m * 100 + 4) * z, h - (m * 100 + 5) * z); g.scale(z * m, z * m); } box(g, -6, -6, 112, 112, 4, print ? '#e9dfc4' : '#fff7df', 5); s.loot.d(g); g.restore();
	};
	/** Picture of the rule card: who we are looking for, still in the dark. */
	const intro = (cv) => {
		const w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext('2d'), z = h / 100;
		cv.width = w * 2; cv.height = h * 2;
		g.setTransform(2, 0, 0, 2, 0, 0);
		if (s.c.mode === 'liar') { const W = s.c.witnesses, st = w / W.length; W.forEach((r, i) => { witness(g, r, st * (i + 0.5), h - 2, h * 0.86, { look: i % 2 ? -1 : 1 }); text(g, '؟', st * (i + 0.5) + 20 * z, 12 * z, 22 * z, '#ffd23f'); }); return; }
		const n = s.c.mode === 'duo' ? 2 : 1, people = s.c.people.slice(0, n);
		people.forEach((p, i) => { g.save(); g.translate(w / 2 + (i - n / 2) * 100 * z, 0); g.scale(z, z); mug(g, p, { item: false }); g.restore(); });
		g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#120d1c'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-over';
		const q = g.createRadialGradient(w / 2, h * 0.5, 4, w / 2, h * 0.5, h * 0.9); q.addColorStop(0, '#ffdf94'); q.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
		people.forEach((_, i) => text(g, '؟', w / 2 + (i - n / 2 + 0.5) * 100 * z, 47 * z, 34 * z, '#ffd23f'));
		if (s.c.mode === 'mask') ['brim', 'glasses', 'umbrella', 'red'].forEach((id, i) => { const c = document.createElement('canvas'); c.width = c.height = 40; cluePic(c, [[id, true]]); g.drawImage(c, w / 2 + [-104, -88, 62, 74][i] * z, [6, 54, 4, 52][i] * z, 38 * z, 38 * z); });
	};

	const cover = (W, H) => { const h = Math.min(H * 0.5, W * 0.5), n = Math.min(ROLE_KEYS.length, Math.max(2, Math.round(W / (h * 0.9)))); return ROLE_KEYS.slice(0, n).map((role, i) => ({ role, h, x: ((i + 0.5) * W) / n })); };

	/* ---------- input ---------- */
	const live = () => s && s.c && !s.done && !k.open && !k.ended && k.api.running;
	const tap = (e) => {
		const b = e.target.closest('button');
		if (!live() || (b && b.closest('.cn__panel'))) return;
		if (!b) {
			if (e.target.closest('.lz__say, .lz__book, .lz__pick')) return undefined;
			s.sel = -1;
			return hush();
		}
		const d = b.dataset;
		if (d.ask !== undefined) return ask(+d.ask);
		if (d.q !== undefined) return answer(+d.q);
		if (d.note !== undefined) {
			const i = +d.note, set = s.c.mode === 'liar' ? s.doubt : s.used, v = s.c.mode === 'liar' ? s.c.clues[i].w : i;
			set.has(v) ? set.delete(v) : set.add(v);
			k.fx('click');
			return sync();
		}
		if (d.act2) {
			const i = s.sel;
			if (i < 0 || !live1(i)) return undefined;
			if (d.act2 === 'catch') {
				const rest = left(), all = need() > 1 && rest.length === need() ? rest.map((p) => p.i) : [i];
				for (const j of all) { const lives = s.lives; accuse(j); if (s.lives < lives) break; }
				return undefined;
			}
			step();
			s.tried = true;
			k.fx('step');
			if (d.act2 === 'back') s.out.delete(i);
			else if (left().length > need()) { s.out.add(i); s.sel = -1; }
			sync();
			if (left().length === need() && known().length && !open1().length) hint();
			if (byKey) focusIn(d.act2 === 'back' || s.sel >= 0 ? '.lz__pick button' : `[data-face="${i}"]`);
			return undefined;
		}
		if (d.face !== undefined) {
			const i = +d.face;
			if (!live1(i)) return undefined;
			s.sel = s.sel === i ? -1 : i;
			step();
			k.tip('');
			k.fx('click');
			if (s.talk) hush(); else sync();
			if (byKey && s.sel >= 0) focusIn('.lz__pick button');
		}
		return undefined;
	};
	const focusIn = (q) => { const b = $(q); if (b) b.focus({ preventScroll: true }); };
	k.L.on(k.ui, 'click', tap);
	loadFont().then(() => { back = null; });

	return {
		get s() { return s; }, makeCase, solve, plan, open, tap, ask, answer, accuse,
		reset(idle) {
			s = { lives: 3, solved: 0, clean: 0, tried: false, teach: !idle && !k.store.get('taught', 0), seen: new Set(), seed: Math.floor(Math.random() * LOOT.length) };
			back = null;
			if (idle) { s.idle = true; board = null; k.pad(''); return; }
			open(0);
		},
		resize() { back = null; if (board && s && s.c) { paintAll(); sync(); if (s.talk) place($('.lz__say'), s.talk.w); } },
		key(c) {
			const a = document.activeElement;
			if (c === 'go') { if (k.ui.contains(a) && a.tagName === 'BUTTON') { byKey = true; a.click(); byKey = false; } return; }
			if (!live()) return;
			if (/^[1-5]$/.test(c)) { if (s.c.witnesses[c - 1]) ask(c - 1); return; }
			if (c === 'x') { const b = $('.lz__pick:not([hidden]) [data-act2="out"]'); if (b) { byKey = true; b.click(); byKey = false; } return; }
			const own = [...board.querySelectorAll('.lz__pick button')];
			if (own.includes(a)) {
				if (c === 'left' || c === 'right') own[(own.indexOf(a) + 1) % own.length].focus();
				else focusIn(`[data-face="${s.sel}"]`);
				return;
			}
			const all = [...board.querySelectorAll('[data-face]')], i = all.indexOf(a), cols = all.filter((b) => b.offsetTop === all[0].offsetTop).length;
			const n = i < 0 ? 0 : i + ({ left: 1, right: -1, up: -cols, down: cols }[c] || 0);
			if (all[n]) all[n].focus({ preventScroll: true });
		},
		update(dt) {
			if (s.done || !s.c) return;
			const a = Math.ceil(s.time);
			if (s.n || s.asked) s.time -= dt; // the first clock waits for the first question
			s.real += dt;
			if (!s.teach || s.tried) s.still += dt;
			if (s.glow && k.t > s.glow.end) { s.glow = null; sync(); }
			if (s.still > (s.n < 3 ? 12 : 25)) hint();
			bar();
			if (s.talk) {
				const t = s.talk;
				if (k.t < t.end) { if (!k.calm && Math.floor(k.t * 9) !== t.f) { t.f = Math.floor(k.t * 9); stand(t.w, { look: 0, up: 2, talk: 0.25 + 0.75 * Math.abs(Math.sin(t.f * 2.3)) }); } } else if (t.f !== -1) { t.f = -1; stand(t.w, { look: 0 }); }
				if (k.t > t.hide) { stand(t.w); hush(); }
			}
			if (Math.ceil(s.time) !== a) { hud(); if (s.time < 10) k.fx('tick'); }
			if (s.time <= 0) { s.time = 45; s.clean = 0; lose('late', 'یک جان رفت، ۴۵ ثانیه دیگر داری'); bar(); }
		},
		draw(g) {
			const v = k.view, W = v.w, H = v.h;
			if (!W) return;
			if (!back || back.W !== W || back.H !== H) {
				back = document.createElement('canvas');
				Object.assign(back, { W, H, width: Math.round(W * v.dpr), height: Math.round(H * v.dpr) });
				const c = back.getContext('2d'), st = $('.lz__street');
				c.scale(v.dpr, v.dpr);
				// the detective's desk under the street
				c.fillStyle = '#2a1a22'; c.fillRect(0, 0, W, H);
				for (let y = 0, i = 0; y < H; y += 46, i++) { c.fillStyle = i % 2 ? '#2f1e26' : '#281820'; c.fillRect(0, y, W, 45); c.fillStyle = 'rgba(255,220,180,.035)'; for (let j = 0; j < 5; j++) c.fillRect(((i * 211 + j * 397) % 1000) * 0.001 * W, y + 7 + j * 8, W * 0.22, 1.2); }
				back.rect = s.idle || !st ? [0, 0, W, H] : st.offsetWidth > W * 0.6 ? [0, 0, W, st.offsetTop + st.offsetHeight] : [st.offsetLeft - 5, 0, W - st.offsetLeft + 5, st.offsetTop + st.offsetHeight];
				const [x, y, w, h] = back.rect;
				const folk = s.idle || !st ? cover(W, H).map((f) => ({ x: f.x, half: f.h * 0.3 })) : [...board.querySelectorAll('.lz__wit')].map((b) => { const cv = b.querySelector('canvas'); return { x: st.offsetLeft - x + b.offsetLeft + b.offsetWidth / 2, half: Math.min(cv.offsetHeight, cv.offsetWidth * 1.6) * 0.3 }; });
				L = { ...lay(w, h, folk), dpr: v.dpr };
				c.drawImage(street(L, v.dpr), x, y, w, h);
			}
			g.save();
			g.scale(1 / v.scale, 1 / v.scale);
			g.drawImage(back, 0, 0, W, H);
			const [x, y, w, h] = back.rect;
			g.beginPath(); g.rect(x, y, w, h); g.clip();
			g.translate(x, y);
			lights(g, L, k.t, k.calm);
			if (s.idle) { cover(W, H).forEach((f) => witness(g, f.role, f.x, H * 0.86, f.h * 0.86, { look: f.x < W / 2 ? 0.7 : -0.7 })); const z = (Math.min(H * 0.62, W * 0.7)) / 160; g.translate(W / 2 - 50 * z, H * 0.97 - 156 * z); g.scale(z, z); khaleh(g, { mood: 'look', whole: true }); }
			g.restore();
		},
		// at the newspaper the case is closed: going on starts with the next one, not with the same points again
		save() { return s.done && s.lives > 0 ? { n: s.n + 1, lives: s.lives, solved: s.solved, clean: s.clean } : s.n ? { n: s.n, lives: s.lives, solved: s.solved, clean: s.clean } : null; },
		load(d) { s = { lives: d.lives, solved: d.solved, clean: d.clean || 0, tried: true, teach: false, seen: new Set(), seed: Math.floor(Math.random() * LOOT.length) }; open(d.n, true); },
	};
}, {
	ratio: ['16/10', '2/3'], label: 'خیابان لاله‌زار، شب',
	music: { bpm: 84, root: 48, scale: [0, 2, 3, 5, 7, 8, 11], drum: 'D.k.t.k.', bassOn: [0, 4], bass: [0, 3, 4, 0, 5, 3, 4, 4], form: [0, 1, 2, 0, 3, 1, 2, 3], wave: 'triangle', vol: 0.07, hold: 2.2, lead: [[4, null, null, 3, 2, null, 0, null], [2, null, 3, null, 5, null, 4, null], [6, null, null, 4, null, 3, 1, null], [7, null, 6, 4, null, null, 2, null]] },
});
