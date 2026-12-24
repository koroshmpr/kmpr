/**
 * «پرونده لاله‌زار» — an original detective game. Things vanish from a theatre street in old Tehran; Banoo Mehr hears the
 * witnesses and strikes out faces. From the fourth case one witness lies: the guilty one fits every statement but one.
 */
import { cine, box, disc, seg, text, INK, paintAll, clamp } from './cine-kit.js';
import { fa, pick, shuffle, esc } from '../lib/util.js';
import { crowd, COATS, HATS, ITEMS } from './cine-people.js';

const STOLEN = ['گرامافون تماشاخانه', 'تاج مقوایی نمایش', 'صندوق بلیت‌ها', 'ساعت جیبی کارگردان', 'پرده مخمل سالن', 'نسخه دست‌نویس نمایش', 'گردنبند بازیگر اول', 'تار استاد', 'عروسک خیمه‌شب‌بازی', 'کلید اتاق گریم'];
const WHO = ['دربان', 'گل‌فروش', 'واکسی', 'بچه محل', 'درشکه‌چی', 'روزنامه‌فروش', 'صاحب کافه', 'همسایه', 'پاسبان'];
const TIME = 80;

/** Every true or false sentence about a person: { t: text, f: test }. */
const lines = () => [
	...['brim', 'cap', 'scarf'].flatMap((x) => [{ k: 'hat', t: `${HATS[x]} سرش بود`, f: (p) => p.hat === x }, { k: 'hat', t: `${HATS[x]} نداشت`, f: (p) => p.hat !== x }]),
	{ k: 'hat', t: 'هیچ چیز سرش نبود', f: (p) => p.hat === 'none' },
	{ k: 'gl', t: 'عینک داشت', f: (p) => p.glasses }, { k: 'gl', t: 'عینک نداشت', f: (p) => !p.glasses },
	{ k: 'st', t: 'سبیل داشت', f: (p) => p.stache }, { k: 'st', t: 'سبیل نداشت', f: (p) => !p.stache },
	...Object.keys(COATS).flatMap((c) => [{ k: 'c', t: `پالتویش ${COATS[c][1]} بود`, f: (p) => p.coatK === c }, { k: 'c', t: `پالتویش ${COATS[c][1]} نبود`, f: (p) => p.coatK !== c }]),
	...['flower', 'umbrella', 'bag'].flatMap((i) => [{ k: 'i', t: `${ITEMS[i]} همراهش بود`, f: (p) => p.item === i }, { k: 'i', t: `${ITEMS[i]} همراهش نبود`, f: (p) => p.item !== i }]),
];

/** A case with exactly one answer. liar: the guilty person fits all statements except one, nobody else does (or fits all). */
export function makeCase(n) {
	const size = Math.min(6 + n, 12), liar = n >= 3 && n % 2 === 1, count = liar ? 5 : Math.min(3 + Math.floor(n / 3), 5);
	for (let tries = 0; tries < 6000; tries++) {
		const people = crowd(size), guilty = Math.floor(Math.random() * size), g = people[guilty];
		const all = shuffle(lines()), good = all.filter((l) => l.f(g)), bad = all.filter((l) => !l.f(g));
		for (let z = 0; z < 60; z++) {
			const set = shuffle(good).slice(0, liar ? count - 1 : count);
			if (liar) set.push(pick(bad));
			if (new Set(set.map((c) => c.k + c.t.replace(/ن(بود|داشت)$/, '$1'))).size < count) continue;
			const need = liar ? count - 1 : count;
			const fit = people.map((p) => set.filter((c) => c.f(p)).length);
			if (fit.filter((x) => x >= need).length !== 1 || fit[guilty] !== need) continue;
			// no statement may be useless, and the answer must need at least two statements
			if (!liar && set.some((c) => people.filter((p) => c.f(p)).length < 2)) continue;
			return { people, guilty, liar, clues: shuffle(set).map((c, i) => ({ ...c, who: shuffle(WHO)[i], open: false })) };
		}
	}
	return null;
}

export const { achievements, mount, destroy } = cine('laleh-zar', (k) => {
	let s = null, board = null;
	const hud = () => k.api.hud({ level: s.n + 1, levelLabel: 'پرونده', lives: s.lives, extra: fa(Math.max(0, Math.ceil(s.time))), extraLabel: 'ثانیه' });
	const open = (n) => {
		Object.assign(s, { n, c: null, time: TIME, sel: -1, out: new Set(), asked: 0, wrong: false, done: false, what: STOLEN[n % STOLEN.length] });
		while (!s.c) s.c = makeCase(n);
		k.close();
		render();
		hud();
		k.tip(s.c.liar ? 'حواست باشد: یکی از شاهدها دروغ می‌گوید!' : n ? `گم شده: ${s.what}` : 'روی شاهدها بزن تا حرف بزنند، بعد صاحب همه نشانه‌ها را پیدا کن', 4.5);
	};
	const render = () => {
		const root = k.ui.querySelector('.cn__pads');
		if (!s.c) return;
		root.innerHTML = `<div class="lz">
			<div class="lz__top"><p>گم شده: <b>${esc(s.what)}</b>${s.c.liar ? '<em>یک شاهد دروغ می‌گوید</em>' : ''}</p><i class="lz__time"><u></u></i></div>
			<ul class="lz__say">${s.c.clues.map((c, i) => `<li><button type="button" data-ask="${i}" class="${c.open ? 'is-open' : ''}">${c.open ? `<small>${c.who}</small><b>${c.t}</b>` : `<small>${c.who}</small><b>بپرس</b>`}</button></li>`).join('')}</ul>
			<ul class="lz__who" data-n="${s.c.people.length}">${s.c.people.map((p, i) => `<li><button type="button" data-face="${i}" class="${s.out.has(i) ? 'is-out' : ''}${s.sel === i ? ' is-sel' : ''}" aria-pressed="${s.sel === i}"><canvas data-p="${i}" aria-hidden="true"></canvas><b>${p.name}</b></button></li>`).join('')}</ul>
			<div class="lz__act">${s.sel < 0 ? '<span>یک نفر را انتخاب کن</span>' : `<button type="button" data-act2="out">${s.out.has(s.sel) ? 'برگردان' : 'خط بزن'}</button><button type="button" class="is-main" data-act2="catch">کار ${s.c.people[s.sel].name} است!</button>`}</div>
		</div>`;
		board = root.firstElementChild;
		paintAll(board, (i) => s.c.people[i]);
		bar();
	};
	const bar = () => { const u = board && board.querySelector('u'); if (u) u.style.transform = `scaleX(${clamp(s.time / TIME, 0, 1)})`; };
	const lose = (why) => {
		s.lives--;
		k.fx('bad');
		hud();
		if (s.lives <= 0) {
			s.done = true;
			return k.end(false, `${fa(s.solved)} پرونده را بستی. کار ${s.c.people[s.c.guilty].name} بود. اول حرف همه شاهدها را بشنو، بعد خط بزن.`, { level: s.n + 1 });
		}
		k.tip(why);
	};
	const tap = (e) => {
		const b = e.target.closest('button');
		if (!b || !s || s.done || k.open || k.ended || !k.api.running) return;
		if (b.dataset.ask !== undefined) {
			const c = s.c.clues[+b.dataset.ask];
			if (!c.open) { c.open = true; s.asked++; k.fx('click'); }
		} else if (b.dataset.face !== undefined) {
			const i = +b.dataset.face;
			s.sel = s.sel === i ? -1 : i;
			k.fx('click');
		} else if (b.dataset.act2 === 'out') {
			s.out.has(s.sel) ? s.out.delete(s.sel) : s.out.add(s.sel);
			s.sel = -1;
			k.fx('slide');
		} else if (b.dataset.act2 === 'catch') return accuse();
		const id = b.dataset.face !== undefined ? `[data-face="${b.dataset.face}"]` : b.dataset.ask !== undefined ? `[data-ask="${b.dataset.ask}"]` : '';
		render();
		if (id && !k.touch) board.querySelector(id).focus({ preventScroll: true });
	};
	const accuse = () => {
		const p = s.c.people[s.sel];
		if (s.sel !== s.c.guilty) {
			s.out.add(s.sel);
			s.sel = -1;
			s.wrong = true;
			render();
			return lose(`${p.name} بی‌گناه است! یک قلب از دست رفت.`);
		}
		s.done = true;
		s.solved++;
		const quick = Math.round(s.time * 6), few = (s.c.clues.length - s.asked) * 60, clean = s.wrong ? 0 : 150, pts = 300 + s.n * 40 + quick + few + clean;
		k.score += pts;
		k.fx('good');
		k.unlock('first');
		if (s.c.liar) k.unlock('liar');
		if (s.time > 55) k.unlock('fast');
		if (few) k.unlock('few');
		if (s.solved === 5) k.unlock('five');
		if (s.solved === 10) k.unlock('ten');
		const lie = s.c.liar ? s.c.clues.find((c) => !c.f(p)) : null;
		k.panel(`<canvas data-p="${s.c.guilty}" class="lz__face" aria-hidden="true"></canvas><h3>کار ${p.name} بود!</h3><p class="cn__note">${esc(s.what)} در وسایل ${p.job} پیدا شد.${lie ? `<br>دروغ‌گو <b>${lie.who}</b> بود.` : ''}<br><b>${fa(pts)}</b> امتیاز</p><button type="button" class="cn__go" data-do="n" data-main>پرونده بعدی</button>`, () => open(s.n + 1));
		paintAll(k.ui.querySelector('.cn__panel'), (i) => s.c.people[i]);
	};
	k.L.on(k.ui, 'click', tap);
	return {
		get s() { return s; }, makeCase, open, tap, render,
		reset(idle) { s = { lives: 3, solved: 0 }; if (idle) { s.idle = true; board = null; k.pad(''); return; } open(0); },
		update(dt) {
			if (s.done || !s.c) return;
			const a = Math.ceil(s.time);
			s.time -= dt;
			bar();
			if (Math.ceil(s.time) !== a) { hud(); if (s.time < 10) k.fx('tick'); }
			if (s.time <= 0) { s.time = 40; s.wrong = true; lose('وقت گذشت! ۴۰ ثانیه دیگر داری.'); }
		},
		draw(g) {
			const W = k.W;
			g.fillStyle = '#241a2e';
			g.fillRect(0, 0, W, 600);
			// the street at dusk behind the board
			for (let i = 0; i * 120 < W + 120; i++) {
				const hh = 190 + ((i * 67) % 110);
				g.fillStyle = i % 2 ? '#33243f' : '#2d2039';
				g.fillRect(i * 120 - 20, 600 - hh, 118, hh);
				g.fillStyle = 'rgba(255,205,112,.35)';
				for (let j = 0; j < 6; j++) if ((i + j) % 3) g.fillRect(i * 120 - 2 + (j % 3) * 34, 622 - hh + Math.floor(j / 3) * 46, 18, 26);
			}
			if (s.idle) {
				g.save();
				g.translate(W / 2, 270);
				disc(g, 0, 0, 78, 78, '#cfe9ff', 9);
				seg(g, [56, 56, 122, 122], INK, 26);
				seg(g, [58, 58, 120, 120], '#b5713a', 15);
				text(g, '؟', 0, 4, 96, '#7a2036');
				g.restore();
			}
		},
		save() { return s.n ? { n: s.n, lives: s.lives, solved: s.solved } : null; },
		load(d) { s = { lives: d.lives, solved: d.solved }; open(d.n); },
	};
}, {
	ratio: ['16/10', '2/3'], label: 'تخته پرونده کارآگاه',
	music: { bpm: 84, root: 48, scale: [0, 2, 3, 5, 7, 8, 11], drum: 'D.k.t.k.', bassOn: [0, 4], bass: [0, 3, 4, 0, 5, 3, 4, 4], form: [0, 1, 2, 0, 3, 1, 2, 3], wave: 'triangle', vol: 0.07, hold: 2.2, lead: [[4, null, null, 3, 2, null, 0, null], [2, null, 3, null, 5, null, 4, null], [6, null, null, 4, null, 3, 1, null], [7, null, 6, 4, null, null, 2, null]] },
});
