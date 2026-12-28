/**
 * «استایل روز» — the shop, the main way to play: three customers a day, each with a story and three wishes she does not say.
 *   talk (what happened to her) → studio of style.js (she reacts to every piece) → curtain (before / after, hearts, tip)
 *   → message a few hours later → next customer … → the best outfit walks, the day is counted.
 * The words and rules are in style-people.js; this file only shows them. Everything is kept in `mem.shop`, so a day can be left anywhere.
 */
import { fa, esc, h } from '../lib/util.js';
import { DATA as D } from './style-data.js';
import { encode, parse, score } from './style-rules.js';
import { figure } from './style-art.js';
import { PEOPLE, RANKS, YAY, NAH, MEH, LOST, ask, dayOfShop, odd, offer, strangerVisit, verdict } from './style-people.js';
import { BIBO, NINO } from './style-bibo.js';

const HEART = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 20.500C3 14 2 8.500 5 5.500 7.500 3 10.500 4 12 7 13.500 4 16.500 3 19 5.500 22 8.500 21 14 12 20.500Z" stroke-width="1.800" stroke-linejoin="round"/></svg>';
const COIN = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="9.500" fill="#f7c04a"/><circle cx="12" cy="12" r="6.800" fill="#ffe08a"/><path d="M12 8.200l1.200 2.500 2.700.3-2 1.900.5 2.700-2.400-1.300-2.400 1.300.5-2.700-2-1.900 2.700-.3z" fill="#d98a1f"/></svg>';

export function createShop(x) {
	const { api, root, go, scene, place, mem, save, later, btn, backBtn, studio, catwalk, calm, home, photo } = x;
	const M = (mem.shop = { done: {}, hearts: {}, ends: {}, tips: 0, days: 0, last: [], cur: null, ...(mem.shop || {}) });
	const $ = (q) => root.querySelector(q);
	let said = ''; // the last general sentence, never twice in a row
	const pick = (l) => {
		const y = l.filter((t) => t !== said);
		return (said = y[Math.floor(Math.random() * y.length)]);
	};

	/* ---------- the day ---------- */
	const day = () => {
		// a day saved by an older version of the stories may name somebody who is gone
		if (M.cur && !M.cur.q.every((c) => c.s || PEOPLE.some((p) => p.id === c.id && p.visits[c.v]))) M.cur = null;
		if (!M.cur) {
			M.cur = { q: dayOfShop(M.done, M.days, M.last), k: 0, step: 'talk', res: [] };
			save();
		}
		return M.cur;
	};
	/** The customer in front of us: person, visit, clothes she came in with. */
	const guest = (c = day().q[Math.min(day().k, 2)]) => {
		if (c.s) return { id: '', name: c.s.name, about: 'اولین بار است می‌آید', tone: c.s.tone, visit: strangerVisit(c.s), before: c.s.look, v: -1 };
		const p = PEOPLE.find((y) => y.id === c.id), visit = p.visits[c.v];
		return { id: p.id, name: p.name, about: p.about, tone: p.tone, visit, before: visit.look(), v: c.v };
	};
	const step = (s) => {
		day().step = s;
		save();
	};
	/** A few soft notes in her own pitch: talking without words. */
	const babble = (g, text) => api.sfx(Array.from({ length: Math.min(7, Math.ceil(text.length / 7)) }, (_, i) => { const f = g.tone * (1 + (((i * 7 + text.length) % 5) - 2) * 0.07); return ['triangle', f, f * 1.04, 0.07, 0.028, i * 0.085]; }));
	const hearts = (n, of = 3) => `<span class="st-hs" role="img" aria-label="${fa(n)} از ${fa(of)} خواسته">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'is-on' : ''}">${HEART}</i>`).join('')}</span>`;
	const rankOf = (t) => RANKS.filter(([n]) => t >= n).pop();
	const nextRank = (t) => RANKS.find(([n]) => t < n);
	const dots = (k) => `<span class="st-day" aria-label="مشتری ${fa(k + 1)} از ${fa(3)}">${[0, 1, 2].map((i) => `<i class="${i < k ? 'is-past' : i === k ? 'is-now' : ''}"></i>`).join('')}</span>`;

	/** Picture and words of the first page. */
	const front = () => {
		const c = day(), g = guest(), r = rankOf(M.tips), nx = nextRank(M.tips);
		const end = c.step === 'end';
		return {
			pic: `${place('shop')}${figure(end ? parse(c.res[0].l) : c.step === 'dress' && c.look ? parse(c.look) : g.before, { cls: 'st-fig', mood: end ? 1 : 2 })}${end ? '' : `<p class="st-say1">${esc(g.visit.say[0])}</p>`}`,
			kick: `${r[1]}${nx ? `<small>${fa(nx[0] - M.tips)} انعام تا «${nx[1]}»</small>` : ''}`,
			title: end ? 'مغازه را ببند' : c.k || c.step !== 'talk' ? `${esc(g.name)} منتظر است` : M.days ? 'سه مشتری دم درند' : 'اولین روز مغازه‌ات',
			hint: end ? 'روز تمام شد؛ حساب امروز را ببین.' : 'هر کدام یک ماجرا دارد و سه خواسته که راحت نمی‌گوید. از حرف‌هایش بفهم و لباسش را عوض کن.',
			main: end ? 'حساب امروز' : c.k || c.step !== 'talk' ? 'ادامه روز' : 'مغازه را باز کن',
		};
	};

	let began = 0;
	const open = () => {
		const c = day();
		began = performance.now();
		api.setMode({ type: 'shop' });
		api.begin();
		if (c.step === 'dress') return dress();
		if (c.step === 'show' || c.step === 'after') return c.res[c.k] ? show(true) : talk();
		if (c.step === 'end') return total();
		return talk();
	};

	/* ---------- she comes in ---------- */
	const talk = () => {
		const c = day(), g = guest();
		step('talk');
		go(`shop:talk:${c.k}`, `<div class="st-pic st-in">${place('shop')}${figure(g.before, { cls: 'st-fig', mood: 2 })}</div>
			<div class="st-side st-talk">
				<div class="st-who">${backBtn}<div><b>${esc(g.name)}</b><span>${esc(g.about)}</span></div>${dots(c.k)}</div>
				<p class="st-kick">${g.v > 0 ? `دیدار ${['', 'دوم', 'سوم'][g.v]}: ` : ''}${g.visit.theme[0]}</p>
				<div class="st-lines" data-lines aria-live="polite"></div>
				${btn('s-dress', 'بیا، درستش می‌کنیم', 'is-main')}
			</div>`, 'st-split st-shop');
		api.sfx([['sine', 1320, 1320, 0.3, 0.05], ['sine', 1050, 1050, 0.4, 0.05, 0.16]]); // the bell over the door
		const key = `shop:talk:${c.k}`;
		let at = calm() ? 0 : 550;
		g.visit.say.forEach((t) => {
			later(() => {
				if (x.scr() !== key) return;
				$('[data-lines]').appendChild(h(`<p>${esc(t)}</p>`));
				babble(g, t);
				const f = $('.st-pic .st-fig');
				f.classList.remove('is-says');
				void f.getBoundingClientRect();
				f.classList.add('is-says');
			}, at);
			at += calm() ? 0 : 650 + t.length * 26;
		});
	};

	/* ---------- the studio with her in it ---------- */
	let W = null; // { g, open: [bool], last score, n changes, base mood, off: offer on the table }
	const dress = () => {
		const c = day(), g = guest();
		if (c.step !== 'dress') Object.assign(c, { look: encode(g.before), asked: [], off: 0 });
		step('dress');
		const look = parse(c.look) || g.before, q = ask(look);
		W = { g, open: g.visit.wishes.map((w) => !!w.ok(q)), s: score(look, g.visit.theme).total, n: 0, at: 4 + Math.floor(Math.random() * 3), off: null, t: 0 };
		studio(`shop:${c.k}`, g.visit.theme, look, {
			done: 'نشانش بده',
			pic: place('shop'),
			mood: mood(),
			head: `${backBtn}<button type="button" class="st-theme" data-do="s-again" aria-label="دوباره حرفش را بشنو"><b>${esc(g.name)}، ${g.visit.theme[0]}</b><span data-quote>${esc(g.visit.say[1] || g.visit.say[0])}</span></button>`,
			extra: `<div class="st-wishes" data-wishes></div>`,
			changed,
		});
		wishes();
		tell(M.days || c.k ? g.visit.say[g.visit.say.length - 1] : 'سه تا خواسته دارم. یا از حرفام بفهم، یا بزن روی قلب‌ها و بپرس.');
	};
	const mood = () => {
		const n = W.open.filter(Boolean).length;
		return n === 3 ? 1 : n === 2 || W.s >= 72 ? 4 : n === 0 && W.s < 45 ? 2 : 0;
	};
	const wishes = (fresh = -1) => {
		const c = day(), el = $('[data-wishes]');
		if (!el) return;
		el.innerHTML = W.g.visit.wishes.map((w, i) => {
			const on = W.open[i], known = on || c.asked.includes(i);
			return `<button type="button" class="st-wish${on ? ' is-on' : ''}${known ? ' is-known' : ''}${i === fresh ? ' is-new' : ''}" data-do="s-ask" data-k="${i}" ${on ? 'disabled' : ''} aria-label="${known ? `${w.n}${on ? '، انجام شد' : '، هنوز نه'}` : `خواسته ${fa(i + 1)}: بپرس`}">${HEART}<span>${known ? w.n : 'بپرس'}</span></button>`;
		}).join('');
		const b = $('.st-done');
		if (b) b.classList.toggle('is-ready', W.open.every(Boolean));
	};
	/** Her sentence beside her head. */
	const tell = (t, quiet) => {
		const el = $('[data-live]');
		if (!el) return;
		el.innerHTML = `<span>${esc(t)}</span>`;
		el.classList.remove('is-new');
		void el.offsetWidth;
		el.classList.add('is-new');
		if (!quiet) babble(W.g, t);
	};
	const move = (cls) => {
		const f = $('[data-fig]');
		f.classList.remove('is-yay', 'is-nah');
		void f.offsetWidth;
		if (cls) f.classList.add(cls);
	};
	/** After every change of clothes: what does she think? */
	function changed(look, slot) {
		const c = day(), v = W.g.visit, q = ask(look);
		c.look = encode(look);
		save();
		const now = v.wishes.map((w) => !!w.ok(q)), s = score(look, v.theme).total;
		const got = now.findIndex((y, i) => y && !W.open[i]), lost = now.findIndex((y, i) => !y && W.open[i]), d = s - W.s;
		W.open = now;
		W.s = s;
		W.n++;
		const funny = got < 0 && slot ? odd(slot, look, v.theme) : '';
		let face = mood();
		let act = '';
		if (got >= 0) {
			tell(v.wishes[got].y);
			api.sfx('coin');
			[face, act] = [1, 'is-yay'];
		} else if (lost >= 0) {
			tell(pick(LOST));
			[face, act] = [2, 'is-nah'];
		} else if (funny) {
			tell(funny);
			face = 3;
		} else if (d >= 5) {
			tell(pick(YAY));
			[face, act] = [4, 'is-yay'];
		} else if (d <= -5) {
			tell(pick(NAH));
			[face, act] = [2, 'is-nah'];
		} else if (Math.random() < 0.3) tell(pick(MEH));
		wishes(got);
		x.face(face);
		move(act);
		// the face of the moment, then the face of how it stands
		const t = ++W.t;
		later(() => W && W.t === t && x.scr().startsWith('studio:shop') && face !== mood() && x.face(mood(), true), 1900);
		if (!c.off && W.n >= W.at && !now.every(Boolean)) later(() => W && x.scr().startsWith('studio:shop') && bibo(look), 1300);
	}
	const question = (i) => {
		const c = day();
		if (W.open[i]) return;
		if (!c.asked.includes(i)) c.asked.push(i);
		save();
		tell(W.g.visit.wishes[i].a);
		wishes();
	};
	/** Bibo comes with a box, once per customer. */
	const bibo = () => {
		const c = day();
		if (c.off || $('.st-offer')) return;
		const o = offer(x.look(), W.g.visit);
		if (!o) return;
		c.off = 1;
		save();
		W.off = o;
		const pic = figure({ [o.s]: o.x, A: [] }, { zoom: o.s });
		root.appendChild(h(`<div class="st-offer" role="group" aria-label="بیبو یک چیز آورده"><span class="st-bb is-talk is-b">${BIBO}</span><p>${o.say}</p><i class="st-box">${pic}</i>${o.nino ? `<span class="st-bb is-n">${NINO}</span><p class="is-nino">${o.nino}</p>` : ''}<div>${btn('s-take', 'بپوشانش', 'is-main')}${btn('s-leave', 'بگذار سر جایش')}</div></div>`));
		api.sfx('laugh_tiny');
	};
	const answer = (yes) => {
		const o = W.off, el = $('.st-offer');
		W.off = null;
		if (el) {
			el.classList.add('is-out');
			later(() => el.remove(), 260);
		}
		if (!o) return;
		if (yes) x.put(o.s, o.x);
		else tell(o.good ? 'حیف شد، بد هم نبود‌ها.' : 'ممنون. نجاتم دادی.');
	};

	/* ---------- the curtain opens ---------- */
	const ready = () => {
		const c = day(), g = guest(), l = x.look(), r = verdict(l, g.visit, c.asked);
		c.res[c.k] = { l: encode(l), b: encode(g.before), ...r, name: g.name, title: g.visit.theme[0] };
		M.tips += r.tip;
		if (g.id) {
			M.done[g.id] = Math.max(M.done[g.id] || 0, g.v + 1);
			(M.hearts[g.id] ||= [])[g.v] = r.n;
			(M.ends[g.id] ||= [])[g.v] = r.end;
		}
		c.step = 'show';
		save();
		api.unlock('first_client');
		if (r.n === 3 && !c.asked.length) api.unlock('mind_reader');
		if (g.id && g.v === 2) api.unlock('whole_story');
		if (rankOf(M.tips)[0] >= 2000) api.unlock('maison');
		show();
	};
	const OPEN = [['وای. این منم؟', 'صبر کن، گریه نکنم.', 'از این در با غرور می‌رم بیرون.'], ['خوبه. آره… خوبه.', 'دستت درد نکنه، به دردم می‌خوره.', 'نزدیک شدیم. واقعاً نزدیک.'], ['اممم… ممنون؟', 'خب، حداقل تمیزه.', 'یه راه پشتی دارین از اینجا؟']];
	const show = (again) => {
		const c = day(), g = guest(), r = c.res[c.k], look = parse(r.l), key = `shop:show:${c.k}`;
		const fast = again || calm();
		const missed = g.visit.wishes.map((w, i) => `<li class="${r.got[i] ? 'is-on' : ''}" style="--i:${i}">${HEART}<span>${w.n}</span>${r.got[i] ? '' : '<small>این را نفهمیدی</small>'}</li>`).join('');
		go(key, `<div class="st-pic st-reveal">${place('shop')}${figure(look, { cls: 'st-fig', mood: [1, 4, 2][r.end] })}
				<figure class="st-before">${figure(parse(r.b), { cls: 'st-fig', shadow: false, mood: 2 })}<figcaption>قبل</figcaption></figure>
				<div class="st-curt is-r" aria-hidden="true"></div><div class="st-curt is-l" aria-hidden="true"></div><div class="st-fx" aria-hidden="true"></div>
				<p class="st-say1">${pick(OPEN[r.end])}</p></div>
			<div class="st-side st-result">
				<p class="st-kick">${esc(g.name)}، ${g.visit.theme[0]}</p>
				<ul class="st-got">${missed}</ul>
				<p class="st-tip">${COIN}<b data-tip>${fa(r.tip)}</b><span>انعام</span><em>استایل ${fa(r.s)} از ${fa(100)}</em></p>
				<div class="st-acts">${btn('s-after', 'بعدش چی شد؟', 'is-main')}${btn('s-photo', 'عکس قبل و بعد')}</div>
			</div>`, `st-split st-shop${fast ? ' is-open is-shown' : ''}`);
		if (fast) return;
		const on = (ms, fn) => later(() => x.scr() === key && fn(), ms);
		api.sfx('whoosh');
		on(700, () => {
			root.classList.add('is-open');
			api.sfx('flip');
		});
		on(1150, () => {
			root.classList.add('is-shown');
			babble(g, 'آخ جون همینه');
			api.sfx(r.end === 0 ? 'ovation' : r.end === 1 ? 'applause' : 'flip');
			if (r.end < 2) $('.st-fx').innerHTML = Array.from({ length: r.end ? 14 : 34 }, (_, i) => `<u style="left:${(i * 37) % 100}%;--c:${['#f9a9b8', '#fbd984', '#a9dccf', '#c9b8ee', '#ffffff'][i % 5]};--d:${((i * 13) % 10) / 14}s;--r:${(i * 97) % 360}deg;--w:${((i * 29) % 30) - 15}cqw"></u>`).join('');
		});
		r.got.forEach((y, i) => y && on(1500 + i * 260, () => api.sfx([['sine', 660 + i * 170, 660 + i * 170, 0.2, 0.05]])));
		on(2400, () => api.sfx('coin'));
	};

	/* ---------- a message, a few hours later ---------- */
	const after = () => {
		const c = day(), g = guest(), r = c.res[c.k], key = `shop:after:${c.k}`, t = g.visit.after[r.end];
		step('after');
		go(key, `<div class="st-pic">${scene(g.visit.theme, 'st-scene')}${figure(parse(r.l), { cls: 'st-fig', mood: [1, 4, 3][r.end] })}</div>
			<div class="st-side st-phone">
				<p class="st-kick">چند ساعت بعد<span>${g.visit.theme[0]}</span></p>
				<div class="st-msg"><i>${figure({ ...parse(r.l) }, { zoom: 'face' })}</i><div><b>${esc(g.name)}</b><p data-msg><span class="mx-dots" aria-label="در حال نوشتن"><i></i><i></i><i></i></span></p></div></div>
				${g.id && g.v < 2 ? `<p class="st-hint">${esc(g.name)} باز هم می‌آید.</p>` : g.id ? `<p class="st-hint">قصه ${esc(g.name)} تمام شد. ${hearts((M.hearts[g.id] || []).reduce((a, b) => a + (b || 0), 0), 9)}</p>` : ''}
				${btn('s-next', c.k < 2 ? 'مشتری بعدی' : 'بستن مغازه', 'is-main')}
			</div>`, 'st-split st-shop');
		later(() => {
			if (x.scr() !== key) return;
			$('[data-msg]').textContent = t;
			$('[data-msg]').classList.add('is-in');
			api.sfx([['sine', 880, 880, 0.12, 0.05], ['sine', 1180, 1180, 0.2, 0.05, 0.1]]);
		}, calm() ? 0 : 1100);
	};
	const next = () => {
		const c = day();
		if (c.k < 2) {
			Object.assign(c, { k: c.k + 1, step: 'talk', look: '', asked: [], off: 0 });
			save();
			return talk();
		}
		M.days++;
		M.last = c.q.filter((q) => q.id).map((q) => q.id);
		step('end');
		// the best outfit of the day walks
		const best = top(c);
		return catwalk('shop', [parse(best.l)], guest(c.q[c.res.indexOf(best)]).visit.theme, best.s, total);
	};
	const top = (c) => [...c.res].sort((a, b) => b.pts - a.pts)[0];

	/* ---------- the till ---------- */
	const total = () => {
		const c = day(), sum = c.res.reduce((a, r) => a + r.pts, 0), tips = c.res.reduce((a, r) => a + r.tip, 0), r = rankOf(M.tips), nx = nextRank(M.tips), up = rankOf(M.tips - tips)[1] !== r[1];
		go('shop:end', `<div class="st-shead"><p class="st-kick">حساب روز ${fa(M.days)}</p><h2 class="st-title">${up ? `شدی «${r[1]}»!` : c.res.every((y) => !y.end) ? 'هر سه با لبخند رفتند' : 'مغازه بسته شد'}</h2></div>
			<div class="st-cat st-trio">${c.res.map((y) => `<div class="st-cand">${place('shop')}${figure(parse(y.l), { cls: 'st-fig', mood: [1, 4, 2][y.end] })}<div class="st-by"><b>${esc(y.name)}</b>${hearts(y.n)}</div></div>`).join('')}</div>
			<div class="st-till"><p>${COIN}<b>${fa(tips)}</b><span>انعام امروز</span></p><div><b>${r[1]}</b><i><u style="--p:${nx ? ((M.tips - r[0]) / (nx[0] - r[0])).toFixed(3) : 1}"></u></i><small>${nx ? `${fa(nx[0] - M.tips)} انعام تا «${nx[1]}»` : 'بالاتر از این نداریم'}</small></div></div>
			<div class="st-acts">${btn('s-over', `ثبت ${fa(sum)} امتیاز و پایان روز`, 'is-main')}${btn('s-photo', 'عکس قبل و بعد')}${btn('s-people', 'مشتری‌ها')}</div>`, 'st-rw st-shop st-end');
		api.sfx(up ? 'level' : 'coin');
	};
	const over = (b) => {
		// coming back to a finished day: the server does not believe in games shorter than a moment
		const wait = 2200 - (performance.now() - began);
		if (wait > 0) {
			if (b) b.disabled = true;
			return later(() => x.scr() === 'shop:end' && over(), wait);
		}
		const c = day(), sum = c.res.reduce((a, r) => a + r.pts, 0), n = c.res.reduce((a, r) => a + r.n, 0);
		M.cur = null;
		save();
		return api.over({ score: Math.min(800, sum), meta: { result: 'win', summary: `${fa(3)} مشتری، ${fa(n)} خواسته از ${fa(9)}` } });
	};

	/* ---------- the people you know ---------- */
	const people = () => {
		const t = Object.values(M.done).reduce((a, b) => a + b, 0), known = 4 + Math.floor(t / 2);
		go('shop:people', `<div class="st-rwtop">${backBtn}<h2 class="st-title">مشتری‌ها</h2></div><div class="st-list"><ul class="st-album">${PEOPLE.map((p, i) => {
			const n = M.done[p.id] || 0, e = (M.ends[p.id] || [])[n - 1];
			if (i >= known) return '<li class="is-off"><i>؟</i><div><b>هنوز نیامده</b><span>مغازه‌ات که شناخته‌تر شود، سر می‌زند.</span></div></li>';
			return `<li><i>${figure({ ...p.visits[0].look(), T: { i: 2, c: 1, p: 0 }, D: null, O: null, A: [] }, { zoom: 'face', mood: n ? [1, 4, 2][e] : 0 })}</i><div><b>${p.name}</b><span>${n ? esc(p.visits[n - 1].after[e]) : p.about}</span><em>${p.visits.map((_, k) => (k < n ? hearts((M.hearts[p.id] || [])[k] || 0) : '<span class="st-hs is-wait">…</span>')).join('')}</em></div></li>`;
		}).join('')}</ul></div>`, 'st-rw st-shop');
	};

	/** Buttons of these screens; true when it was one of them. */
	const act = (a, k, b) => {
		if (a === 'shop') open();
		else if (a === 's-dress') dress();
		else if (a === 's-ask') question(k);
		else if (a === 's-again') {
			const s = W.g.visit.say;
			tell(s[(W.say = ((W.say ?? -1) + 1) % s.length)]);
		} else if (a === 's-take' || a === 's-leave') answer(a === 's-take');
		else if (a === 's-after') after();
		else if (a === 's-next') next();
		else if (a === 's-over') over(b);
		else if (a === 's-people') people();
		else if (a === 's-photo') {
			const c = day(), r = c.step === 'end' ? top(c) : c.res[c.k];
			photo(b, r);
		} else return false;
		return true;
	};
	return { front, open, ready, act, people, known: () => M.days > 0 || M.tips > 0, get M() { return M; }, get W() { return W; } };
}
