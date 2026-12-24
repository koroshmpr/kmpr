/**
 * «رمزنامه» — an original cipher game. Letters of the resistance arrive locked; turn the wheel (every letter moves a few places
 * in the Persian alphabet), switch the mirror when needed, read the note and point at the right messenger.
 */
import { cine, box, disc, seg, text, INK, TAU, paintAll, clamp } from './cine-kit.js';
import { fa, pick, shuffle, rand } from '../lib/util.js';
import { crowd, COATS, HATS } from './cine-people.js';

export const ABC = 'ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی';
const N = ABC.length, TIME = 95;
const map = (t, f) => [...t].map((c) => { const i = ABC.indexOf(c); return i < 0 ? c : ABC[((f(i) % N) + N) % N]; }).join('');
/** lock: mirror first (when used), then shift. unlock is the exact inverse. */
export const lock = (t, by, mir) => map(t, (i) => (mir ? N - 1 - i : i) + by);
export const unlock = (t, by, mir) => map(t, (i) => (mir ? N - 1 - (((i - by) % N) + N) % N : i - by));
const plain = (t) => t.replace(/آ/g, 'ا').replace(/\u200c/g, ' ');

const traits = (p) => [
	{ t: `پالتوی ${COATS[p.coatK][1]} پوشیده`, f: (q) => q.coatK === p.coatK },
	p.glasses ? { t: 'عینک دارد', f: (q) => q.glasses } : { t: 'عینک ندارد', f: (q) => !q.glasses },
	p.hat === 'none' ? { t: 'بدون کلاه و روسری است', f: (q) => q.hat === 'none' } : { t: `${HATS[p.hat]} دارد`, f: (q) => q.hat === p.hat },
	...(p.item === 'none' ? [] : [{ t: `با ${{ flower: 'گل', umbrella: 'چتر', bag: 'کیف' }[p.item]} می اید`, f: (q) => q.item === p.item }]),
	...(p.stache ? [{ t: 'سبیل دارد', f: (q) => q.stache }] : []),
];
const OPEN = ['پیک ما', 'دوست ما', 'همراه امشب', 'نامه رسان', 'مهمان فردا'];

/** A note whose traits fit exactly one of the people. */
export function makeNote(n) {
	for (;;) {
		const people = crowd(6), who = Math.floor(Math.random() * 6), need = n < 2 ? 1 : n < 7 ? 2 : 3;
		const t = shuffle(traits(people[who])).slice(0, need);
		if (t.length < need || people.filter((p) => t.every((x) => x.f(p))).length !== 1) continue;
		if (need > 1 && t.some((x, i) => people.filter((p) => t.every((y, j) => j === i || y.f(p))).length === 1)) continue;
		const note = plain(`${pick(OPEN)} ${t.map((x) => x.t).join(' و ')}`), mir = n >= 4 && n % 2 === 0, by = (n < 2 ? pick([2, 3, 4, N - 3, N - 2]) : 3 + Math.floor(Math.random() * (N - 6)));
		return { people, who, note, by, mir, code: lock(note, by, mir) };
	}
}

export const { achievements, mount, destroy } = cine('ramz-name', (k) => {
	let s = null, el = null, dial = null;
	const hud = () => k.api.hud({ level: s.n + 1, levelLabel: 'نامه', lives: s.lives, extra: fa(Math.max(0, Math.ceil(s.time))), extraLabel: 'ثانیه' });
	const read = () => unlock(s.q.code, s.by, s.mir);
	const wheel = () => {
		const c = el.querySelector('.rz__dial'), g = c.getContext('2d'), R = 200;
		if (c.width !== 400) c.width = c.height = 400;
		g.setTransform(1, 0, 0, 1, 0, 0);
		g.clearRect(0, 0, 400, 400);
		g.translate(R, R);
		disc(g, 0, 0, 194, 194, '#7a4a2b', 6);
		disc(g, 0, 0, 142, 142, '#e9d3a8', 5);
		for (let i = 0; i < N; i++) {
			const a = (i / N) * TAU - Math.PI / 2, b = a + (s.turn / N) * TAU;
			text(g, ABC[i], Math.cos(a) * 168, Math.sin(a) * 168, 25, '#ffe9bd');
			text(g, ABC[s.mir ? N - 1 - i : i], Math.cos(b) * 119, Math.sin(b) * 119, 22, '#5a3218');
		}
		for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + (s.turn / N) * TAU; seg(g, [Math.cos(a) * 44, Math.sin(a) * 44, Math.cos(a) * 88, Math.sin(a) * 88], '#c9a467', 9); }
		disc(g, 0, 0, 44, 44, '#b5713a', 5);
		text(g, fa(s.by), 0, 2, 38, '#fff');
	};
	const show = () => {
		if (!el) return;
		el.querySelector('.rz__plain').textContent = read();
		el.querySelector('[data-mir]').setAttribute('aria-pressed', String(s.mir));
		const inp = el.querySelector('input');
		inp.value = s.by;
		inp.setAttribute('aria-valuetext', `${fa(s.by)} خانه`);
		wheel();
	};
	const render = () => {
		const root = k.ui.querySelector('.cn__pads');
		root.innerHTML = `<div class="rz">
			<div class="rz__note"><p class="rz__code" dir="rtl">${s.q.code}</p><p class="rz__plain" dir="rtl" aria-live="off"></p></div>
			<div class="rz__tools"><button type="button" data-turn="-1" aria-label="یک خانه کمتر"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>
				<canvas class="rz__dial" aria-hidden="true"></canvas>
				<button type="button" data-turn="1" aria-label="یک خانه بیشتر"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>
				<input type="range" min="0" max="${N - 1}" step="1" value="0" dir="ltr" aria-label="چرخش چرخ رمز">
				<button type="button" class="rz__mir" data-mir aria-pressed="false"${s.n < 4 ? ' hidden' : ''}>آینه</button></div>
			<p class="rz__ask">نامه از چه کسی حرف می‌زند؟</p>
			<ul class="rz__who">${s.q.people.map((p, i) => `<li><button type="button" data-man="${i}"><canvas data-p="${i}" aria-hidden="true"></canvas><b>${p.name}</b></button></li>`).join('')}</ul>
			<i class="lz__time"><u></u></i></div>`;
		el = root.firstElementChild;
		paintAll(el, (i) => s.q.people[i]);
		const inp = el.querySelector('input');
		inp.addEventListener('input', () => set(+inp.value));
		dial = null;
		const c = el.querySelector('.rz__dial');
		const ang = (e) => { const r = c.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
		c.addEventListener('pointerdown', (e) => { e.preventDefault(); dial = { a: ang(e), v: s.by }; try { c.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } });
		c.addEventListener('pointermove', (e) => {
			if (!dial) return;
			const d = ((((ang(e) - dial.a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
			dial.v += (d / TAU) * N;
			dial.a = ang(e);
			set(((Math.round(dial.v) % N) + N) % N);
		});
		for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => (dial = null));
		show();
		bar();
	};
	const bar = () => { const u = el && el.querySelector('.lz__time u'); if (u) u.style.transform = `scaleX(${clamp(s.time / TIME, 0, 1)})`; };
	const set = (v) => {
		if (s.done || !k.api.running || v === s.by) return;
		s.by = v;
		s.turn = v;
		k.fx('tick');
		show();
	};
	const open = (n) => {
		Object.assign(s, { n, q: makeNote(n), by: 0, turn: 0, mir: false, time: TIME, done: false, wrong: false });
		k.close();
		render();
		hud();
		k.tip(n === 4 ? 'رمز تازه: اگر با چرخاندن خوانا نشد، «آینه» را بزن' : n ? `نامه ${fa(n + 1)} رسید` : 'چرخ را بچرخان تا نوشته خوانا شود، بعد صاحب نشانه‌ها را انتخاب کن', 5);
	};
	const lose = (t) => {
		s.lives--;
		s.wrong = true;
		k.fx('bad');
		hud();
		if (s.lives <= 0) { s.done = true; return k.end(false, `${fa(s.read)} نامه را خواندی. نوشته این نامه: «${s.q.note}». دنبال کلمه کوتاه «و» بگرد؛ زود نشانت می‌دهد چرخ درست است.`, { level: s.n + 1 }); }
		k.tip(t);
	};
	const click = (e) => {
		const b = e.target.closest('button');
		if (!b || !s || s.done || k.open || k.ended || !k.api.running || !s.q) return;
		if (b.dataset.turn) set((s.by + +b.dataset.turn + N) % N);
		else if (b.dataset.mir !== undefined) { s.mir = !s.mir; k.fx('slide'); show(); } else if (b.dataset.man !== undefined) {
			const i = +b.dataset.man;
			if (b.classList.contains('is-out')) return;
			if (i !== s.q.who) { b.classList.add('is-out'); return lose(`${s.q.people[i].name} نبود! نامه را دوباره بخوان.`); }
			s.done = true;
			s.read++;
			const solved = s.by === s.q.by && s.mir === s.q.mir, pts = 250 + s.n * 35 + Math.round(s.time * 5) + (s.wrong ? 0 : 120);
			k.score += pts;
			k.fx('good');
			k.unlock('first');
			if (s.time > TIME - 25) k.unlock('fast');
			if (s.q.mir) k.unlock('mirror');
			if (!solved) k.unlock('guess');
			if (s.read === 5) k.unlock('five');
			if (s.read === 10) k.unlock('ten');
			k.panel(`<canvas data-p="${i}" class="lz__face" aria-hidden="true"></canvas><h3>درست است؛ ${s.q.people[i].name}</h3><p class="cn__note">«${s.q.note}»<br><b>${fa(pts)}</b> امتیاز</p><button type="button" class="cn__go" data-do="n" data-main>نامه بعدی</button>`, () => open(s.n + 1));
			paintAll(k.ui.querySelector('.cn__panel'), (j) => s.q.people[j]);
		}
	};
	k.L.on(k.ui, 'click', click);
	return {
		get s() { return s; }, set, makeNote, lock, unlock, open,
		reset(idle) { s = { lives: 3, read: 0, idle: !!idle }; el = null; k.pad(''); if (!idle) open(0); },
		key(c) { if (c === 'left' || c === 'down') set((s.by - 1 + N) % N); if (c === 'right' || c === 'up') set((s.by + 1) % N); if (c === 'x' && s.n >= 4) { s.mir = !s.mir; show(); } },
		update(dt) {
			if (s.done || !s.q) return;
			const a = Math.ceil(s.time);
			s.time -= dt;
			bar();
			if (a !== Math.ceil(s.time)) { hud(); if (s.time < 10) k.fx('tick'); }
			if (s.time <= 0) { s.time = 45; lose('وقت گذشت! ۴۵ ثانیه دیگر داری.'); }
		},
		draw(g) {
			const W = k.W;
			g.fillStyle = '#3a2a22';
			g.fillRect(0, 0, W, 600);
			for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#443127' : '#3f2d24'; g.fillRect(0, i * 90, W, 88); }
			g.globalAlpha = 0.16;
			disc(g, W * 0.12, 90, 120, 120, '#ffd58a', 0);
			g.globalAlpha = 1;
			if (s.idle) {
				g.save();
				g.translate(W / 2, 260);
				g.rotate(-0.07);
				box(g, -120, -78, 240, 156, 10, '#f6e7c6', 5);
				seg(g, [-116, -74, 0, 14, 116, -74], INK, 5);
				disc(g, 0, 16, 27, 27, '#c0392b', 5);
				text(g, 'ر', 0, 14, 30, '#ffe3df');
				g.restore();
			}
		},
		save() { return s.n ? { n: s.n, lives: s.lives, read: s.read } : null; },
		load(d) { s = { lives: d.lives, read: d.read }; open(d.n); },
	};
}, {
	ratio: ['16/10', '2/3'], label: 'میز رمزخوان',
	music: { bpm: 96, root: 50, scale: [0, 1, 4, 5, 7, 8, 11], drum: 'D.kkt.k.', bassOn: [0, 4, 6], bass: [0, 1, 0, 4, 0, 3, 1, 0], form: [0, 1, 0, 2, 3, 2, 1, 0], wave: 'triangle', vol: 0.065, hold: 1.4, lead: [[0, 1, null, 2, null, 1, 0, null], [4, null, 3, 2, null, 1, null, null], [2, null, 4, null, 5, 4, null, null], [7, null, 6, null, 4, null, 5, null]] },
});
